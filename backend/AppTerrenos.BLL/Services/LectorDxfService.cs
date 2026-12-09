using System.Text.RegularExpressions;
using netDxf;
using netDxf.Entities;
using netDxf.Header;
using netDxf.Units;
using AppTerrenos.Entities.DTOs;

namespace AppTerrenos.BLL.Services;

public class PoligonoVectorial
{
    public string Capa { get; set; } = string.Empty;
    public List<Punto2DDto> Vertices { get; set; } = new();
    public double AreaM2 { get; set; }
    public double PerimetroM { get; set; }
    public double CentroideX { get; set; }
    public double CentroideY { get; set; }
    public string TextoAsociado { get; set; } = string.Empty;
    public string NumeroLoteDetectado { get; set; } = string.Empty;
    public double? AreaDeclaradaM2 { get; set; }
    public List<Punto2DDto> VerticesOriginales { get; set; } = new();
}

public class TextoCadItem
{
    public string Texto { get; set; } = string.Empty;
    public double X { get; set; }
    public double Y { get; set; }
    public string Capa { get; set; } = string.Empty;
}

public class LectorDxfService
{
    private static IEnumerable<EntityObject> ExpandirEntidades(IEnumerable<EntityObject> entidades, List<string> advertencias, int profundidad = 0)
    {
        if (profundidad > 24) throw new InvalidDataException("El CAD contiene demasiados bloques anidados.");
        foreach (var entidad in entidades)
        {
            if (entidad is Insert bloque)
            {
                List<EntityObject> hijos;
                try { hijos = bloque.Explode(); }
                catch (Exception ex) { throw new InvalidDataException($"No se pudo transformar el bloque {bloque.Block.Name} sin alterar su geometría.", ex); }
                foreach (var hijo in hijos)
                    if (hijo.Layer.Name == "0") hijo.Layer = bloque.Layer;
                foreach (var hijo in ExpandirEntidades(hijos, advertencias, profundidad + 1)) yield return hijo;
            }
            else if (entidad is Polyline3D poly3)
            {
                var alturas = poly3.Vertexes.Select(v => v.Z).ToList();
                if (alturas.Count > 0 && alturas.Max() - alturas.Min() < 1e-10)
                {
                    yield return new Polyline2D(poly3.Vertexes.Select(v => new Vector2(v.X, v.Y)), poly3.IsClosed)
                        { Layer = poly3.Layer, Elevation = alturas[0] };
                }
                else advertencias.Add($"La polilínea 3D {poly3.Handle} no es horizontal y no se convierte en lote 2D.");
            }
            else
            {
                if (entidad is Spline or Hatch or Circle or Ellipse)
                    advertencias.Add($"Entidad {entidad.Type} en '{entidad.Layer.Name}' conservada en el original; no se interpreta como lote. Exporte sus límites como polilíneas cerradas.");
                yield return entidad;
            }
        }
    }

    public ResultadoProcesamientoPlanoDto LeerPlanoDxf(
        string rutaArchivoDxf, 
        string archivoId, 
        ProcesarPlanoRequestDto request)
    {
        return LeerPlanoCad(rutaArchivoDxf, archivoId, request);
    }

    public ResultadoProcesamientoPlanoDto LeerPlanoCad(
        string rutaArchivo,
        string archivoId,
        ProcesarPlanoRequestDto request)
    {
        if (!File.Exists(rutaArchivo))
        {
            throw new FileNotFoundException($"No se encontró el archivo CAD: {rutaArchivo}");
        }

        var req = request ?? new ProcesarPlanoRequestDto();
        var ext = Path.GetExtension(rutaArchivo).ToLowerInvariant();

        if (ext == ".dwg")
        {
            return LeerPlanoConACadSharp(rutaArchivo, archivoId, req);
        }

        // Para archivos DXF: probar primero el lector netDxf (que gestiona bloques anidados de netDxf)
        // y si falla o no detecta lotes, usar el motor nativo ACadSharp
        try
        {
            var resLegacy = LeerPlanoDxfLegacy(rutaArchivo, archivoId, req);
            if (resLegacy != null && resLegacy.Lotes.Count > 0)
            {
                return resLegacy;
            }
        }
        catch
        {
            // Continuar a ACadSharp
        }

        return LeerPlanoConACadSharp(rutaArchivo, archivoId, req);
    }

    public ResultadoProcesamientoPlanoDto LeerPlanoConACadSharp(
        string rutaArchivo,
        string archivoId,
        ProcesarPlanoRequestDto request)
    {
        var ext = Path.GetExtension(rutaArchivo).ToLowerInvariant();
        ACadSharp.CadDocument doc;
        if (ext == ".dwg")
        {
            doc = ACadSharp.IO.DwgReader.Read(rutaArchivo);
        }
        else
        {
            doc = ACadSharp.IO.DxfReader.Read(rutaArchivo);
        }

        if (doc == null)
        {
            throw new InvalidOperationException("El archivo CAD no contiene información interpretable.");
        }

        // 1. Unidades de dibujo y factor de conversión a metros
        var (unidadNombre, factorMetros) = ObtenerUnidadYFactorCad(doc.Header.InsUnits.ToString());
        if (request.FactorConversionMetros is double escala)
        {
            if (!double.IsFinite(escala) || escala <= 0) throw new InvalidDataException("La escala debe ser positiva y finita.");
            factorMetros = escala;
            unidadNombre = "Escala indicada por el usuario";
        }
        if (!double.IsFinite(request.ToleranciaMetros) || request.ToleranciaMetros <= 0)
            throw new InvalidDataException("La tolerancia debe ser positiva y finita.");

        var advertencias = new List<string>();
        if (doc.Header.InsUnits.ToString().IndexOf("unitless", StringComparison.OrdinalIgnoreCase) >= 0 && request.FactorConversionMetros == null)
            advertencias.Add("El CAD no declara unidades. Se usa una unidad = un metro; confirme la escala antes de guardar.");

        // 2. Extraer polígonos
        int elementosDescartados = 0;
        var todosPoligonos = new List<PoligonoVectorial>();

        // Polilíneas LW (estándar AutoCAD moderno para manzanas y lotes)
        foreach (var lw in doc.Entities.OfType<ACadSharp.Entities.LwPolyline>())
        {
            var pts = lw.Vertices.Select(v => new Punto2DDto
            {
                X = v.Location.X * factorMetros,
                Y = v.Location.Y * factorMetros,
                Z = lw.Elevation * factorMetros,
                Bulge = v.Bulge
            }).ToList();

            if (pts.Count < 3)
            {
                elementosDescartados++;
                continue;
            }

            bool cerrado = lw.IsClosed;
            if (!cerrado && pts.Count >= 3)
            {
                double distCierre = Math.Sqrt(Math.Pow(pts[0].X - pts[^1].X, 2) + Math.Pow(pts[0].Y - pts[^1].Y, 2));
                if (distCierre <= Math.Max(request.ToleranciaMetros, 0.05))
                    cerrado = true;
            }

            if (!cerrado)
            {
                elementosDescartados++;
                continue;
            }

            try
            {
                var g = GeometriaPlano.LeerContorno(pts, Math.Min(request.ToleranciaMetros, 0.001));
                todosPoligonos.Add(new PoligonoVectorial
                {
                    Capa = lw.Layer?.Name ?? string.Empty,
                    Vertices = g.Puntos,
                    VerticesOriginales = pts,
                    AreaM2 = g.Area,
                    PerimetroM = g.Perimetro,
                    CentroideX = g.Cx,
                    CentroideY = g.Cy
                });
            }
            catch (Exception ex)
            {
                elementosDescartados++;
                advertencias.Add($"Polilínea LW {lw.Handle}: {ex.Message}");
            }
        }

        // Polilíneas 2D clásicas
        foreach (var p2 in doc.Entities.OfType<ACadSharp.Entities.Polyline2D>())
        {
            var pts = p2.Vertices.Select(v => new Punto2DDto
            {
                X = v.Location.X * factorMetros,
                Y = v.Location.Y * factorMetros,
                Bulge = v.Bulge
            }).ToList();

            if (pts.Count < 3) { elementosDescartados++; continue; }
            bool cerrado = p2.IsClosed;
            if (!cerrado && pts.Count >= 3)
            {
                double distCierre = Math.Sqrt(Math.Pow(pts[0].X - pts[^1].X, 2) + Math.Pow(pts[0].Y - pts[^1].Y, 2));
                if (distCierre <= Math.Max(request.ToleranciaMetros, 0.05)) cerrado = true;
            }
            if (!cerrado) { elementosDescartados++; continue; }

            try
            {
                var g = GeometriaPlano.LeerContorno(pts, Math.Min(request.ToleranciaMetros, 0.001));
                todosPoligonos.Add(new PoligonoVectorial
                {
                    Capa = p2.Layer?.Name ?? string.Empty,
                    Vertices = g.Puntos,
                    VerticesOriginales = pts,
                    AreaM2 = g.Area,
                    PerimetroM = g.Perimetro,
                    CentroideX = g.Cx,
                    CentroideY = g.Cy
                });
            }
            catch { elementosDescartados++; }
        }

        // 3. Extraer textos
        var textos = new List<TextoCadItem>();
        foreach (var t in doc.Entities.OfType<ACadSharp.Entities.TextEntity>())
        {
            if (!string.IsNullOrWhiteSpace(t.Value))
            {
                textos.Add(new TextoCadItem
                {
                    Texto = t.Value.Trim(),
                    X = t.InsertPoint.X * factorMetros,
                    Y = t.InsertPoint.Y * factorMetros,
                    Capa = t.Layer?.Name ?? string.Empty
                });
            }
        }

        foreach (var mt in doc.Entities.OfType<ACadSharp.Entities.MText>())
        {
            if (!string.IsNullOrWhiteSpace(mt.Value))
            {
                var limpio = Regex.Replace(mt.Value, @"\\[a-zA-Z0-9]+;?", "").Replace(@"\P", " ").Trim();
                if (!string.IsNullOrWhiteSpace(limpio))
                {
                    textos.Add(new TextoCadItem
                    {
                        Texto = limpio,
                        X = mt.InsertPoint.X * factorMetros,
                        Y = mt.InsertPoint.Y * factorMetros,
                        Capa = mt.Layer?.Name ?? string.Empty
                    });
                }
            }
        }

        // 4. Capas disponibles y resolución de capas activas
        var capasDisponibles = doc.Layers.Select(l => l.Name).OrderBy(n => n).ToList();
        var capasConPoligonos = todosPoligonos.Select(p => p.Capa).Distinct().ToList();
        var origenCapas = capasConPoligonos.Count > 0 ? capasConPoligonos : capasDisponibles;

        foreach (var seleccion in new[] { request.CapaLotes, request.CapaManzanas, request.CapaTextos, request.CapaVias }.Where(c => !string.IsNullOrWhiteSpace(c)))
        {
            if (!capasDisponibles.Any(c => c.Equals(seleccion, StringComparison.OrdinalIgnoreCase)))
                throw new InvalidDataException($"La capa '{seleccion}' no existe en este CAD.");
        }

        var capaManzanas = request.CapaManzanas ?? DetectarCapa(origenCapas, new[] { "MANZANA", "MZ", "MANZ", "BLOCK", "PERIMETRO" }, "MANZANAS");
        var capaLotes = request.CapaLotes ?? DetectarCapa(origenCapas, new[] { "LOTE", "PARCEL", "LOTES", "PREDIO" }, "LOTES");
        var capaTextos = request.CapaTextos ?? DetectarCapa(capasDisponibles, new[] { "LTEXT", "NUM", "ROTULO", "LABEL", "TEXT" }, "TEXTOS");
        var capaVias = request.CapaVias ?? DetectarCapa(capasDisponibles, new[] { "VIA", "CALLE", "AVENIDA", "PISTA", "ROAD", "STREET" }, "VIAS");

        if (MatchCapa(capaManzanas, capaLotes))
        {
            if (request.CapaManzanas != null && request.CapaLotes != null) throw new InvalidDataException("Las capas de manzanas y lotes deben ser distintas.");
            capaManzanas = string.Empty;
        }

        var requiereSeleccionCapas = false;

        // Asociar textos a polígonos de manzana
        foreach (var pol in todosPoligonos)
        {
            var rotulos = textos.Where(t => (string.IsNullOrEmpty(request.CapaTextos) || MatchCapa(t.Capa, request.CapaTextos)) &&
                EstaContenidoEn(t.X, t.Y, pol.Vertices) && Regex.IsMatch(t.Texto, @"^(?:MZ|MZA|MANZANA)\.?\s*\S+", RegexOptions.IgnoreCase)).ToList();
            if (rotulos.Count == 1) pol.TextoAsociado = rotulos[0].Texto;
        }

        // Clasificar polígonos en Manzanas y Lotes
        var poligonosManzanas = todosPoligonos.Where(p => MatchCapa(p.Capa, capaManzanas)).ToList();
        var poligonosLotes = todosPoligonos.Where(p => MatchCapa(p.Capa, capaLotes)).ToList();

        if (poligonosLotes.Count == 0 && todosPoligonos.Count > 0 && request.CapaLotes == null)
        {
            requiereSeleccionCapas = true;
            poligonosLotes = todosPoligonos.Where(p => !poligonosManzanas.Contains(p) && !MatchCapa(p.Capa, capaVias)).ToList();
            advertencias.Add("No se encontró una capa de lotes reconocible. Revise y seleccione explícitamente la capa de lotes.");
        }

        var capasLoteTextoPreferencia = capasDisponibles
            .Where(c => {
                var u = c.ToUpperInvariant();
                return u.Contains("LTEXT") || u.Contains("NUM_LOTE") || u.Contains("LOTES_NUM") ||
                       u.Contains("TEXT_LOTE") || u.Contains("LTEXTO") || (u.Contains("LOTE") && u.Contains("TEXT"));
            })
            .ToList();

        foreach (var lPol in poligonosLotes)
        {
            var (mejorNum, areaDec) = BuscarMejorTextoLote(lPol, textos.Where(t => string.IsNullOrEmpty(request.CapaTextos) || MatchCapa(t.Capa, request.CapaTextos)).ToList(), capasLoteTextoPreferencia);
            lPol.NumeroLoteDetectado = mejorNum;
            lPol.AreaDeclaradaM2 = areaDec;
        }

        // 5. Agrupar lotes en manzanas
        var poligonosManzanasOrdenados = poligonosManzanas.OrderBy(m => m.CentroideX).ToList();
        var manzanasDto = new List<ManzanaDetectadaDto>();
        var lotesDto = new List<LoteDetectadoDto>();
        var lotesAsignadosSet = new HashSet<PoligonoVectorial>();

        int mzIndice = 1;
        foreach (var mzPol in poligonosManzanasOrdenados)
        {
            var nombreMz = !string.IsNullOrWhiteSpace(mzPol.TextoAsociado) 
                ? LimpiarNombreManzana(mzPol.TextoAsociado, mzIndice)
                : $"Mz. {ObtenerLetraCorrelativa(mzIndice)}";

            var lotesDeEstaMz = poligonosLotes
                .Where(l => !lotesAsignadosSet.Contains(l) && (ContienePoligono(mzPol.Vertices, l.Vertices) || EstaContenidoEn(l.CentroideX, l.CentroideY, mzPol.Vertices)))
                .ToList();

            foreach (var l in lotesDeEstaMz) lotesAsignadosSet.Add(l);

            manzanasDto.Add(new ManzanaDetectadaDto
            {
                Nombre = nombreMz,
                TotalLotes = lotesDeEstaMz.Count,
                AreaM2 = mzPol.AreaM2,
                PerimetroM = mzPol.PerimetroM,
                CentroideX = mzPol.CentroideX,
                CentroideY = mzPol.CentroideY,
                Vertices = mzPol.Vertices,
                VerticesOriginales = mzPol.VerticesOriginales
            });

            ProcesarLotesDeManzana(lotesDeEstaMz, nombreMz, lotesDto);
            mzIndice++;
        }

        // Lotes fuera del contorno estricto: asignar a la manzana más cercana por proximidad de centroide
        var lotesRestantes = poligonosLotes.Where(l => !lotesAsignadosSet.Contains(l)).ToList();
        if (lotesRestantes.Count > 0)
        {
            if (manzanasDto.Count > 0)
            {
                foreach (var lPol in lotesRestantes)
                {
                    var mzCercana = manzanasDto
                        .OrderBy(m => Math.Sqrt(Math.Pow(lPol.CentroideX - m.CentroideX, 2) + Math.Pow(lPol.CentroideY - m.CentroideY, 2)))
                        .First();

                    ProcesarLotesDeManzana(new List<PoligonoVectorial> { lPol }, mzCercana.Nombre, lotesDto);
                    lotesAsignadosSet.Add(lPol);
                }
            }
            else
            {
                var nombreMzFallback = "Sin manzana";
                advertencias.Add("No se detectaron límites de manzana; los lotes se agrupan en Sin manzana para revisión.");
                manzanasDto.Add(new ManzanaDetectadaDto
                {
                    Nombre = nombreMzFallback,
                    TotalLotes = lotesRestantes.Count,
                    AreaM2 = lotesRestantes.Sum(l => l.AreaM2),
                    PerimetroM = 0,
                    CentroideX = lotesRestantes.Average(l => l.CentroideX),
                    CentroideY = lotesRestantes.Average(l => l.CentroideY),
                    Vertices = new List<Punto2DDto>()
                });
                ProcesarLotesDeManzana(lotesRestantes, nombreMzFallback, lotesDto);
            }
        }

        // Recalcular conteo exacto de lotes por manzana
        foreach (var mz in manzanasDto)
        {
            mz.TotalLotes = lotesDto.Count(l => l.ManzanaNombre.Equals(mz.Nombre, StringComparison.OrdinalIgnoreCase));
        }

        // 6. Extraer vías
        var viasDto = new List<ViaDetectadaDto>();
        int viaIdx = 1;
        foreach (var line in doc.Entities.OfType<ACadSharp.Entities.Line>().Where(l => MatchCapa(l.Layer?.Name ?? "", capaVias)))
        {
            viasDto.Add(new ViaDetectadaDto
            {
                Nombre = $"Vía {viaIdx++}",
                Puntos = new List<Punto2DDto>
                {
                    new() { X = line.StartPoint.X * factorMetros, Y = line.StartPoint.Y * factorMetros },
                    new() { X = line.EndPoint.X * factorMetros, Y = line.EndPoint.Y * factorMetros }
                }
            });
        }

        // 7. Sistema de Coordenadas
        var sistemaCoordenadas = request.SistemaCoordenadas ?? DetectarSistemaCoordenadas(lotesDto, manzanasDto);
        if (sistemaCoordenadas.Contains("sin definir")) advertencias.Add("La zona UTM y el datum no se deducen del dibujo. Indique el sistema WGS84 para georreferenciar; se conservan las coordenadas CAD sin desplazarlas.");

        if (lotesDto.Any(l => l.IdentificacionInferida)) advertencias.Add("Hay números de lote generados por falta de rótulos; revíselos antes de guardar.");
        foreach (var lote in lotesDto) lote.ArchivoId = archivoId;
        if (elementosDescartados > 0)
        {
            advertencias.Add($"Se descartaron {elementosDescartados} elementos geométricos no poligonales o con área cero.");
        }
        if (lotesDto.Count == 0)
        {
            advertencias.Add("No se detectaron polígonos cerrados en la capa de lotes. Verifique que las polilíneas estén cerradas.");
        }

        return new ResultadoProcesamientoPlanoDto
        {
            RequiereConfirmacionEscala = doc.Header.InsUnits.ToString().IndexOf("unitless", StringComparison.OrdinalIgnoreCase) >= 0 && request.FactorConversionMetros == null,
            RequiereSeleccionCapas = requiereSeleccionCapas,
            ArchivoId = archivoId,
            UnidadDibujo = unidadNombre,
            FactorConversionMetros = factorMetros,
            SistemaCoordenadas = sistemaCoordenadas,
            CapasDisponibles = capasDisponibles,
            CapaManzanasSeleccionada = capaManzanas,
            CapaLotesSeleccionada = capaLotes,
            CapaTextosSeleccionada = capaTextos,
            CapaViasSeleccionada = capaVias,
            TotalManzanas = manzanasDto.Count,
            TotalLotes = lotesDto.Count,
            TotalTextos = textos.Count,
            ElementosDescartados = elementosDescartados,
            AreaTotalM2 = lotesDto.Sum(l => l.AreaM2),
            Advertencias = advertencias.Distinct().ToList(),
            Manzanas = manzanasDto,
            Lotes = lotesDto,
            Vias = viasDto
        };
    }

    private static (string Nombre, double Factor) ObtenerUnidadYFactorCad(string unitStr)
    {
        var u = (unitStr ?? string.Empty).ToLowerInvariant();
        if (u.Contains("meter") || u.Contains("metro")) return ("Metros", 1.0);
        if (u.Contains("milli") || u.Contains("mili")) return ("Milímetros", 0.001);
        if (u.Contains("centi")) return ("Centímetros", 0.01);
        if (u.Contains("feet") || u.Contains("pie")) return ("Pies", 0.3048);
        if (u.Contains("inch") || u.Contains("pulga")) return ("Pulgadas", 0.0254);
        if (u.Contains("unitless") || u.Contains("sin")) return ("Sin unidades (confirmar escala)", 1.0);
        return (unitStr ?? "Metros", 1.0);
    }

    private ResultadoProcesamientoPlanoDto LeerPlanoDxfLegacy(
        string rutaArchivoDxf, 
        string archivoId, 
        ProcesarPlanoRequestDto request)
    {
        if (!File.Exists(rutaArchivoDxf))
        {
            throw new FileNotFoundException($"No se encontró el archivo DXF: {rutaArchivoDxf}");
        }

        var dxf = DxfDocument.Load(rutaArchivoDxf);
        if (dxf == null)
        {
            throw new InvalidOperationException("El archivo DXF está corrupto o tiene un formato no reconocible.");
        }

        // 1. Unidades de dibujo y factor de conversión a metros
        var (unidadNombre, factorMetros) = ObtenerUnidadYFactor(dxf.DrawingVariables.InsUnits);
        if (request.FactorConversionMetros is double escala)
        {
            if (!double.IsFinite(escala) || escala <= 0) throw new InvalidDataException("La escala debe ser positiva y finita.");
            factorMetros = escala;
            unidadNombre = "Escala indicada por el usuario";
        }
        if (!double.IsFinite(request.ToleranciaMetros) || request.ToleranciaMetros <= 0)
            throw new InvalidDataException("La tolerancia debe ser positiva y finita.");
        var advertencias = new List<string>();
        if (dxf.DrawingVariables.InsUnits == DrawingUnits.Unitless && request.FactorConversionMetros == null)
            advertencias.Add("El CAD no declara unidades. Se usa una unidad = un metro; confirme la escala antes de guardar.");
        var entidades = ExpandirEntidades(dxf.Entities.All, advertencias).ToList();

        // 2. Extraer lista de capas disponibles
        var capasDisponibles = dxf.Layers.Select(l => l.Name).OrderBy(n => n).ToList();
        foreach (var seleccion in new[] { request.CapaLotes, request.CapaManzanas, request.CapaTextos, request.CapaVias }.Where(c => !string.IsNullOrWhiteSpace(c)))
            if (!capasDisponibles.Any(c => c.Equals(seleccion, StringComparison.OrdinalIgnoreCase)))
                throw new InvalidDataException($"La capa '{seleccion}' no existe en este CAD.");
        if (request.SistemaCoordenadas != null && request.SistemaCoordenadas != "Local" && CoordenadasPlano.Transformacion(request.SistemaCoordenadas, true) == null)
            throw new InvalidDataException("Indique Local o una zona UTM WGS84 explícita, por ejemplo UTM_18S.");

        // 3. Resolver capas por sugerencia o parámetro
        var capaManzanas = request.CapaManzanas ?? DetectarCapa(capasDisponibles, new[] { "MANZANA", "MZ", "MANZ", "BLOCK", "PERIMETRO" }, "MANZANAS");
        var capaLotes = request.CapaLotes ?? DetectarCapa(capasDisponibles, new[] { "LOTE", "PARCEL", "LOTES", "PREDIO" }, "LOTES");
        var capaTextos = request.CapaTextos ?? DetectarCapa(capasDisponibles, new[] { "LTEXT", "NUM", "ROTULO", "LABEL", "TEXT" }, "TEXTOS");
        var capaVias = request.CapaVias ?? DetectarCapa(capasDisponibles, new[] { "VIA", "CALLE", "AVENIDA", "PISTA", "ROAD", "STREET" }, "VIAS");
        if (MatchCapa(capaManzanas, capaLotes))
        {
            if (request.CapaManzanas != null && request.CapaLotes != null) throw new InvalidDataException("Las capas de manzanas y lotes deben ser distintas.");
            capaManzanas = "";
        }
        var requiereSeleccionCapas = false;

        // 4. Extraer textos
        var textos = ExtraerTextos(entidades, factorMetros);

        // 5. Extraer polígonos
        int elementosDescartados = 0;
        var todosPoligonos = ExtraerPoligonos(entidades, factorMetros, request.ToleranciaMetros, ref elementosDescartados, advertencias);
        foreach (var pol in todosPoligonos)
        {
            var rotulos = textos.Where(t => (string.IsNullOrEmpty(request.CapaTextos) || MatchCapa(t.Capa, request.CapaTextos)) &&
                EstaContenidoEn(t.X, t.Y, pol.Vertices) && Regex.IsMatch(t.Texto, @"^(?:MZ|MZA|MANZANA)\.?\s*\S+", RegexOptions.IgnoreCase)).ToList();
            if (rotulos.Count == 1) pol.TextoAsociado = rotulos[0].Texto;
        }

        // 6. Clasificar polígonos en Manzanas y Lotes
        var poligonosManzanas = todosPoligonos
            .Where(p => MatchCapa(p.Capa, capaManzanas))
            .ToList();

        var poligonosLotes = todosPoligonos
            .Where(p => MatchCapa(p.Capa, capaLotes))
            .ToList();

        // Si no hubo coincidencia por capa estricta, usar clasificación por área:
        // Never classify a parcel as a block from its area alone.

        // Si los lotes aún están vacíos y hay polígonos, asignar todos los polígonos como lotes
        if (poligonosLotes.Count == 0 && todosPoligonos.Count > 0 && request.CapaLotes == null)
        {
            requiereSeleccionCapas = true;
            poligonosLotes = todosPoligonos.Where(p => !poligonosManzanas.Contains(p) && !MatchCapa(p.Capa, capaVias)).ToList();
            advertencias.Add("No se encontró una capa de lotes reconocible. Revise y seleccione explícitamente la capa de lotes.");
        }

        // Detectar si existe una capa dedicada a textos de lotes (ej. C_LTEXTO, LOTES_TEXTO, NUM, etc.)
        var capasLoteTextoPreferencia = capasDisponibles
            .Where(c => {
                var u = c.ToUpperInvariant();
                return u.Contains("LTEXT") || u.Contains("NUM_LOTE") || u.Contains("LOTES_NUM") ||
                       u.Contains("TEXT_LOTE") || u.Contains("LTEXTO") || (u.Contains("LOTE") && u.Contains("TEXT"));
            })
            .ToList();

        // Extraer número de lote y área declarada para cada polígono de lote evitando confundir con cotas
        foreach (var lPol in poligonosLotes)
        {
            var (mejorNum, areaDec) = BuscarMejorTextoLote(lPol, textos.Where(t => string.IsNullOrEmpty(request.CapaTextos) || MatchCapa(t.Capa, request.CapaTextos)).ToList(), capasLoteTextoPreferencia);
            lPol.NumeroLoteDetectado = mejorNum;
            lPol.AreaDeclaradaM2 = areaDec;
        }

        // 7. Agrupar lotes dentro de manzanas por contención geométrica y proximidad
        var manzanasDto = new List<ManzanaDetectadaDto>();
        var lotesDto = new List<LoteDetectadoDto>();

        // Ordenar manzanas geográficamente (de Oeste a Este por CentroideX) para rotulación natural Mz A, B, C...
        var poligonosManzanasOrdenados = poligonosManzanas
            .OrderBy(m => m.CentroideX)
            .ToList();

        var lotesAsignadosSet = new HashSet<PoligonoVectorial>();

        int mzIndice = 1;
        foreach (var mzPol in poligonosManzanasOrdenados)
        {
            var nombreMz = !string.IsNullOrWhiteSpace(mzPol.TextoAsociado) 
                ? LimpiarNombreManzana(mzPol.TextoAsociado, mzIndice)
                : $"Mz. {ObtenerLetraCorrelativa(mzIndice)}";

            var lotesDeEstaMz = poligonosLotes
                .Where(l => !lotesAsignadosSet.Contains(l) && (ContienePoligono(mzPol.Vertices, l.Vertices) || EstaContenidoEn(l.CentroideX, l.CentroideY, mzPol.Vertices)))
                .ToList();

            foreach (var l in lotesDeEstaMz) lotesAsignadosSet.Add(l);

            manzanasDto.Add(new ManzanaDetectadaDto
            {
                Nombre = nombreMz,
                TotalLotes = lotesDeEstaMz.Count,
                AreaM2 = mzPol.AreaM2,
                PerimetroM = mzPol.PerimetroM,
                CentroideX = mzPol.CentroideX,
                CentroideY = mzPol.CentroideY,
                Vertices = mzPol.Vertices,
                VerticesOriginales = mzPol.VerticesOriginales
            });

            ProcesarLotesDeManzana(lotesDeEstaMz, nombreMz, lotesDto);

            mzIndice++;
        }

        // Si quedaron lotes fuera de los polígonos estrictos de manzana (por tolerancia de vértices)
        var lotesRestantes = poligonosLotes.Where(l => !lotesAsignadosSet.Contains(l)).ToList();
        if (lotesRestantes.Count > 0)
        {
            if (manzanasDto.Count > 0)
            {
                foreach (var lPol in lotesRestantes)
                {
                    var mzCercana = manzanasDto.FirstOrDefault(m => m.Nombre == "Sin manzana");
                    if (mzCercana == null)
                    {
                        mzCercana = new ManzanaDetectadaDto { Nombre = "Sin manzana" };
                        manzanasDto.Add(mzCercana);
                        advertencias.Add("Hay lotes fuera de las manzanas. Se mantienen en 'Sin manzana' sin asignarlos por proximidad.");
                    }

                    var numLote = !string.IsNullOrWhiteSpace(lPol.NumeroLoteDetectado)
                        ? LimpiarNumeroLote(lPol.NumeroLoteDetectado, lotesDto.Count + 1)
                        : (lotesDto.Count + 1).ToString();

                    if (lotesDto.Any(l => l.ManzanaNombre.Equals(mzCercana.Nombre, StringComparison.OrdinalIgnoreCase) && l.Numero.Equals(numLote, StringComparison.OrdinalIgnoreCase)))
                    {
                        int sufijo = 2;
                        string candidato = $"{numLote}-{sufijo}";
                        while (lotesDto.Any(l => l.ManzanaNombre.Equals(mzCercana.Nombre, StringComparison.OrdinalIgnoreCase) && l.Numero.Equals(candidato, StringComparison.OrdinalIgnoreCase)))
                        {
                            sufijo++;
                            candidato = $"{numLote}-{sufijo}";
                        }
                        numLote = candidato;
                    }

                    var areaFinal = lPol.AreaM2;

                    lotesDto.Add(new LoteDetectadoDto
                    {
                        Numero = numLote,
                        VerticesOriginales = lPol.VerticesOriginales,
                        AreaDeclaradaM2 = lPol.AreaDeclaradaM2,
                        IdentificacionInferida = string.IsNullOrWhiteSpace(lPol.NumeroLoteDetectado),
                        ManzanaNombre = mzCercana.Nombre,
                        AreaM2 = areaFinal,
                        PerimetroM = lPol.PerimetroM,
                        CentroideX = lPol.CentroideX,
                        CentroideY = lPol.CentroideY,
                        Estado = "Disponible",
                        PrecioSoles = CalcularPrecioSolesEstimado(areaFinal),
                        Vertices = lPol.Vertices
                    });
                }
            }
            else
            {
                var nombreMzFallback = "Sin manzana";
                advertencias.Add("No se detectaron l?mites de manzana; los lotes se agrupan en Sin manzana para revisi?n.");
                manzanasDto.Add(new ManzanaDetectadaDto
                {
                    Nombre = nombreMzFallback,
                    TotalLotes = lotesRestantes.Count,
                    AreaM2 = lotesRestantes.Sum(l => l.AreaM2),
                    PerimetroM = 0,
                    CentroideX = lotesRestantes.Average(l => l.CentroideX),
                    CentroideY = lotesRestantes.Average(l => l.CentroideY),
                    Vertices = new List<Punto2DDto>()
                });
                ProcesarLotesDeManzana(lotesRestantes, nombreMzFallback, lotesDto);
            }
        }

        // Actualizar contadores de lotes en manzanas
        foreach (var mz in manzanasDto)
        {
            mz.TotalLotes = lotesDto.Count(l => l.ManzanaNombre.Equals(mz.Nombre, StringComparison.OrdinalIgnoreCase));
        }

        // 8. Extraer vías (líneas de eje o polilíneas en capa de vías)
        var viasDto = ExtraerVias(entidades, factorMetros, capaVias);

        // 9. Detección de Sistema de Coordenadas (UTM Perú vs Local)
        var sistemaCoordenadas = request.SistemaCoordenadas ?? DetectarSistemaCoordenadas(lotesDto, manzanasDto);
        if (sistemaCoordenadas.Contains("sin definir")) advertencias.Add("La zona UTM y el datum no se deducen del dibujo. Indique el sistema WGS84 para georreferenciar; se conservan las coordenadas CAD sin desplazarlas.");

        // 10. Validar advertencias
        if (lotesDto.Any(l => l.IdentificacionInferida)) advertencias.Add("Hay números de lote generados por falta de rótulos; revíselos antes de guardar.");
        foreach (var lote in lotesDto) lote.ArchivoId = archivoId;
        if (elementosDescartados > 0)
        {
            advertencias.Add($"Se descartaron {elementosDescartados} elementos geométricos no poligonales o con área cero.");
        }
        if (lotesDto.Count == 0)
        {
            advertencias.Add("No se detectaron polígonos cerrados en la capa de lotes. Verifique que las polilíneas estén cerradas.");
        }
        var lotesDuplicados = lotesDto
            .GroupBy(l => $"{l.ManzanaNombre}_{l.Numero}")
            .Where(g => g.Count() > 1)
            .Select(g => g.Key)
            .ToList();
        if (lotesDuplicados.Count > 0)
        {
            advertencias.Add($"Se detectaron {lotesDuplicados.Count} códigos de lote duplicados en una misma manzana.");
        }

        return new ResultadoProcesamientoPlanoDto
        {
            RequiereConfirmacionEscala = dxf.DrawingVariables.InsUnits == DrawingUnits.Unitless && request.FactorConversionMetros == null,
            RequiereSeleccionCapas = requiereSeleccionCapas,
            ArchivoId = archivoId,
            UnidadDibujo = unidadNombre,
            FactorConversionMetros = factorMetros,
            SistemaCoordenadas = sistemaCoordenadas,
            CapasDisponibles = capasDisponibles,
            CapaManzanasSeleccionada = capaManzanas,
            CapaLotesSeleccionada = capaLotes,
            CapaTextosSeleccionada = capaTextos,
            CapaViasSeleccionada = capaVias,
            TotalManzanas = manzanasDto.Count,
            TotalLotes = lotesDto.Count,
            TotalTextos = textos.Count,
            ElementosDescartados = elementosDescartados,
            AreaTotalM2 = lotesDto.Sum(l => l.AreaM2),
            Advertencias = advertencias.Distinct().ToList(),
            Manzanas = manzanasDto,
            Lotes = lotesDto,
            Vias = viasDto
        };
    }

    private static (string Nombre, double Factor) ObtenerUnidadYFactor(DrawingUnits units)
    {
        return units switch
        {
            DrawingUnits.Meters => ("Metros", 1.0),
            DrawingUnits.Millimeters => ("Milímetros", 0.001),
            DrawingUnits.Centimeters => ("Centímetros", 0.01),
            DrawingUnits.Feet => ("Pies", 0.3048),
            DrawingUnits.Inches => ("Pulgadas", 0.0254),
            DrawingUnits.Unitless => ("Sin unidades (confirmar escala)", 1.0),
            _ => (units.ToString(), UnitHelper.ConversionFactor(units, DrawingUnits.Meters))
        };
    }

    private static string DetectarCapa(List<string> capas, string[] terminos, string fallback)
    {
        foreach (var c in capas)
        {
            var upper = c.ToUpperInvariant();
            if (terminos.Any(t => upper.Contains(t)) &&
                !new[] { "TEXT", "TEXTO", "COTA", "DIM", "NUM", "ROTULO" }.Any(upper.Contains) &&
                !upper.Contains("_ID") &&
                !upper.StartsWith("ID_", StringComparison.Ordinal) &&
                !upper.EndsWith("ID", StringComparison.Ordinal)) return c;
        }
        return capas.FirstOrDefault(c => c.Equals(fallback, StringComparison.OrdinalIgnoreCase)) 
            ?? fallback;
    }

    private static bool MatchCapa(string capaReal, string capaObjetivo)
    {
        if (string.IsNullOrWhiteSpace(capaObjetivo)) return false;
        return capaReal.Trim().Equals(capaObjetivo.Trim(), StringComparison.OrdinalIgnoreCase);
    }

    private static List<TextoCadItem> ExtraerTextos(List<EntityObject> entidades, double factor)
    {
        var lista = new List<TextoCadItem>();

        foreach (var t in entidades.OfType<Text>())
        {
            if (!string.IsNullOrWhiteSpace(t.Value))
            {
                lista.Add(new TextoCadItem
                {
                    Texto = t.Value.Trim(),
                    X = t.Position.X * factor,
                    Y = t.Position.Y * factor,
                    Capa = t.Layer.Name
                });
            }
        }

        foreach (var mt in entidades.OfType<MText>())
        {
            var limpio = mt.PlainText().Trim();
            if (!string.IsNullOrWhiteSpace(limpio))
            {
                lista.Add(new TextoCadItem
                {
                    Texto = limpio,
                    X = mt.Position.X * factor,
                    Y = mt.Position.Y * factor,
                    Capa = mt.Layer.Name
                });
            }
        }

        return lista;
    }

    private static List<PoligonoVectorial> ExtraerPoligonos(
        List<EntityObject> entidades, 
        double factor, 
        double tolerancia, 
        ref int elementosDescartados, List<string> advertencias)
    {
        var poligonos = new List<PoligonoVectorial>();

        // Polilíneas 2D (incluye LWPolyline y Polyline2D en netDxf)
        foreach (var poly in entidades.OfType<Polyline2D>())
        {
            if (!poly.IsClosed)
            {
                elementosDescartados++;
                continue;
            }
            if (Math.Abs(poly.Normal.X) > 1e-10 || Math.Abs(poly.Normal.Y) > 1e-10 || poly.SmoothType != PolylineSmoothType.NoSmooth)
            {
                elementosDescartados++;
                advertencias.Add($"La polilínea {poly.Handle} de '{poly.Layer.Name}' está inclinada o suavizada. No se aplana para evitar alterar sus medidas.");
                continue;
            }
            var pts = poly.Vertexes.Select(v => new Punto2DDto
            {
                X = v.Position.X * factor * Math.Sign(poly.Normal.Z),
                Y = v.Position.Y * factor,
                Z = poly.Elevation * factor * Math.Sign(poly.Normal.Z),
                Bulge = v.Bulge * Math.Sign(poly.Normal.Z)
            }).ToList();

            if (pts.Count < 2)
            {
                elementosDescartados++;
                continue;
            }

            try
            {
                var g = GeometriaPlano.LeerContorno(pts, Math.Min(tolerancia, 0.001));
                poligonos.Add(new PoligonoVectorial
                {
                    Capa = poly.Layer.Name, Vertices = g.Puntos, VerticesOriginales = pts,
                    AreaM2 = g.Area, PerimetroM = g.Perimetro, CentroideX = g.Cx, CentroideY = g.Cy
                });
            }
            catch (InvalidDataException ex) { elementosDescartados++; advertencias.Add($"Polilínea {poly.Handle}: {ex.Message}"); }
        }

        return poligonos;
    }

    private static List<ViaDetectadaDto> ExtraerVias(List<EntityObject> entidades, double factor, string capaVias)
    {
        var vias = new List<ViaDetectadaDto>();
        int idx = 1;

        foreach (var line in entidades.OfType<Line>().Where(l => MatchCapa(l.Layer.Name, capaVias)))
        {
            vias.Add(new ViaDetectadaDto
            {
                Nombre = $"Vía {idx++}",
                Puntos = new List<Punto2DDto>
                {
                    new() { X = line.StartPoint.X * factor, Y = line.StartPoint.Y * factor },
                    new() { X = line.EndPoint.X * factor, Y = line.EndPoint.Y * factor }
                }
            });
        }

        foreach (var poly in entidades.OfType<Polyline2D>().Where(p => MatchCapa(p.Layer.Name, capaVias)))
        {
            vias.Add(new ViaDetectadaDto
            {
                Nombre = $"Vía {idx++}",
                Puntos = poly.PolygonalVertexes(1440).Select(v => MathHelper.Transform(new Vector3(v.X, v.Y, poly.Elevation), poly.Normal, CoordinateSystem.Object, CoordinateSystem.World))
                    .Select(v => new Punto2DDto { X = v.X * factor, Y = v.Y * factor, Z = v.Z * factor }).ToList()
            });
        }

        return vias;
    }

    public static double CalcularAreaGauss(List<Punto2DDto> puntos)
    {
        int n = puntos.Count;
        if (n < 3) return 0;

        double area = 0;
        var x0 = puntos[0].X;
        var y0 = puntos[0].Y;
        for (int i = 0; i < n; i++)
        {
            int j = (i + 1) % n;
            area += (puntos[i].X - x0) * (puntos[j].Y - y0);
            area -= (puntos[j].X - x0) * (puntos[i].Y - y0);
        }

        return Math.Abs(area / 2.0);
    }

    public static double CalcularPerimetro(List<Punto2DDto> puntos, bool cerrado = true)
    {
        int n = puntos.Count;
        if (n < 2) return 0;

        double perimetro = 0;
        int limite = cerrado ? n : n - 1;

        for (int i = 0; i < limite; i++)
        {
            int j = (i + 1) % n;
            double dx = puntos[j].X - puntos[i].X;
            double dy = puntos[j].Y - puntos[i].Y;
            perimetro += Math.Sqrt(dx * dx + dy * dy);
        }

        return perimetro;
    }

    public static (double Cx, double Cy) CalcularCentroide(List<Punto2DDto> puntos)
    {
        int n = puntos.Count;
        if (n == 0) return (0, 0);
        if (n < 3) return (puntos.Average(p => p.X), puntos.Average(p => p.Y));

        // Para evitar problemas de cancelación catastrófica en coordenadas grandes (ej. UTM con 7 u 8 cifras),
        // trasladamos temporalmente los puntos a un origen local relativo al primer vértice:
        double x0 = puntos[0].X;
        double y0 = puntos[0].Y;

        double cx = 0, cy = 0;
        double signedArea = 0;

        for (int i = 0; i < n; i++)
        {
            int j = (i + 1) % n;
            double xi = puntos[i].X - x0;
            double yi = puntos[i].Y - y0;
            double xj = puntos[j].X - x0;
            double yj = puntos[j].Y - y0;

            double factor = (xi * yj) - (xj * yi);
            signedArea += factor;
            cx += (xi + xj) * factor;
            cy += (yi + yj) * factor;
        }

        signedArea *= 0.5;
        if (Math.Abs(signedArea) < 0.000001)
        {
            return (puntos.Average(p => p.X), puntos.Average(p => p.Y));
        }

        cx /= (6.0 * signedArea);
        cy /= (6.0 * signedArea);

        cx += x0;
        cy += y0;

        // Comprobación de seguridad: el centroide debe estar dentro del cuadro delimitador
        double minX = puntos.Min(p => p.X), maxX = puntos.Max(p => p.X);
        double minY = puntos.Min(p => p.Y), maxY = puntos.Max(p => p.Y);
        if (cx < minX || cx > maxX || cy < minY || cy > maxY)
        {
            return (puntos.Average(p => p.X), puntos.Average(p => p.Y));
        }

        return (cx, cy);
    }

    public static bool EstaContenidoEn(double px, double py, List<Punto2DDto> vertices)
    {
        // Algoritmo Ray Casting (Punto en Polígono)
        int n = vertices.Count;
        if (n < 3) return false;

        bool adentro = false;
        for (int i = 0, j = n - 1; i < n; j = i++)
        {
            if (((vertices[i].Y > py) != (vertices[j].Y > py)) &&
                (px < (vertices[j].X - vertices[i].X) * (py - vertices[i].Y) / (vertices[j].Y - vertices[i].Y) + vertices[i].X))
            {
                adentro = !adentro;
            }
        }

        return adentro;
    }

    private static bool ContienePoligono(List<Punto2DDto> exterior, List<Punto2DDto> interior)
    {
        NetTopologySuite.Geometries.Polygon Poligono(List<Punto2DDto> pts)
        {
            var coords = pts.Select(p => new NetTopologySuite.Geometries.Coordinate(p.X, p.Y)).ToList();
            if (!coords[0].Equals2D(coords[^1])) coords.Add(coords[0].Copy());
            return new NetTopologySuite.Geometries.Polygon(new NetTopologySuite.Geometries.LinearRing(coords.ToArray()));
        }
        return Poligono(exterior).Covers(Poligono(interior));
    }

    private static (string NumeroLote, double? AreaDeclarada) BuscarMejorTextoLote(
        PoligonoVectorial poligono, 
        List<TextoCadItem> todosTextos,
        List<string> capasLoteTextoPreferencia)
    {
        var textosDentro = todosTextos.Where(t => EstaContenidoEn(t.X, t.Y, poligono.Vertices)).ToList();

        double? areaDeclarada = null;
        string mejorNumero = string.Empty;
        double mejorPuntaje = double.MinValue;

        foreach (var t in textosDentro)
        {
            var textoLimpio = t.Texto.Trim();

            // Detectar si es área declarada (ej. "160.00 m2", "136.73 m2", "120 m²")
            var matchArea = Regex.Match(textoLimpio, @"^(\d+(?:\.\d+)?)\s*(?:m2|m²|ha|has)$", RegexOptions.IgnoreCase);
            if (matchArea.Success && double.TryParse(matchArea.Groups[1].Value, System.Globalization.NumberStyles.Any, System.Globalization.CultureInfo.InvariantCulture, out var areaVal))
            {
                areaDeclarada = Regex.IsMatch(textoLimpio, @"has?$", RegexOptions.IgnoreCase) ? areaVal * 10000 : areaVal;
                continue;
            }

            // Descartar textos de manzana
            if (Regex.IsMatch(textoLimpio, @"^(?:MZ|MZA|MANZANA)\.?\s*", RegexOptions.IgnoreCase))
            {
                continue;
            }

            // Descartar coordenadas
            if (Regex.IsMatch(textoLimpio, @"^[NE]:\s*\d+", RegexOptions.IgnoreCase))
            {
                continue;
            }

            bool esCapaLoteDedicada = EsCapaDeNumeroLote(t.Capa, capasLoteTextoPreferencia);
            bool esCapaCotas = EsCapaDeCotas(t.Capa);
            bool pareceCotaNumerica = Regex.IsMatch(textoLimpio, @"^\d+\.\d{2}$");
            if (esCapaCotas || pareceCotaNumerica || EsTextoDeCotaOArea(textoLimpio)) continue;
            if (!esCapaLoteDedicada && !Regex.IsMatch(textoLimpio, @"^(?:(?:LOTE|LT|L)[\s.\-_]*)?(?:\d+[A-Z]?|[A-Z][\-_]?\d+)$", RegexOptions.IgnoreCase)) continue;

            double puntaje = 0;

            if (esCapaLoteDedicada)
            {
                puntaje += 1000.0;
            }

            if (Regex.IsMatch(textoLimpio, @"^\d{1,4}$"))
            {
                puntaje += 300.0;
            }
            else if (Regex.IsMatch(textoLimpio, @"^(?:LOTE|LT|L)[\s\.\-_]*\d+", RegexOptions.IgnoreCase))
            {
                puntaje += 250.0;
            }

            if (esCapaCotas)
            {
                puntaje -= 800.0;
            }

            if (pareceCotaNumerica)
            {
                puntaje -= 500.0;
            }

            // Penalización por distancia al centroide (el número de lote está en el centro; las cotas en los extremos)
            double distCentroide = Math.Sqrt(Math.Pow(t.X - poligono.CentroideX, 2) + Math.Pow(t.Y - poligono.CentroideY, 2));
            puntaje -= distCentroide * 15.0;

            if (puntaje > mejorPuntaje)
            {
                mejorPuntaje = puntaje;
                mejorNumero = textoLimpio;
            }
        }

        // Si el mejor puntaje es muy negativo, solo había cotas perimétricas
        if (mejorPuntaje == double.MinValue)
        {
            mejorNumero = string.Empty;
        }

        return (mejorNumero, areaDeclarada);
    }

    private static bool EsCapaDeNumeroLote(string capa, List<string> capasPreferencia)
    {
        if (capasPreferencia != null && capasPreferencia.Any(p => capa.Equals(p, StringComparison.OrdinalIgnoreCase)))
            return true;

        var upper = capa.ToUpperInvariant();
        return upper.Contains("LTEXT") || upper.Contains("NUM_LOTE") || upper.Contains("LOTES_NUM") ||
               upper.Contains("TEXT_LOTE") || upper.Contains("ROTULO_LOTE") || upper.Contains("LTEXTO");
    }

    private static bool EsCapaDeCotas(string capa)
    {
        var upper = capa.ToUpperInvariant();
        return upper.Contains("COTA") || upper.Contains("DIM") || upper.Contains("MEDIDA") || upper.Contains("DISTANCIA");
    }

    private static bool EsTextoDeCotaOArea(string texto)
    {
        var t = texto.Trim();
        if (Regex.IsMatch(t, @"(?:m2|m²|ha|has)$", RegexOptions.IgnoreCase)) return true;
        if (Regex.IsMatch(t, @"^\d+\.\d{2}$")) return true;
        return false;
    }

    private static void ProcesarLotesDeManzana(
        List<PoligonoVectorial> lotesDeEstaMz, 
        string nombreMz, 
        List<LoteDetectadoDto> resultadoLotes)
    {
        var numerosAsignados = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var numerosOcupados = lotesDeEstaMz.Where(l => !string.IsNullOrWhiteSpace(l.NumeroLoteDetectado))
            .Select(l => LimpiarNumeroLote(l.NumeroLoteDetectado, 0)).ToHashSet(StringComparer.OrdinalIgnoreCase);
        int siguienteNumero = 1;
        foreach (var lPol in lotesDeEstaMz)
        {
            while (numerosOcupados.Contains(siguienteNumero.ToString()) || numerosAsignados.Contains(siguienteNumero.ToString()))
            {
                siguienteNumero++;
            }
            var inferido = string.IsNullOrWhiteSpace(lPol.NumeroLoteDetectado);
            var numero = inferido ? siguienteNumero.ToString() : LimpiarNumeroLote(lPol.NumeroLoteDetectado, siguienteNumero);

            if (numerosAsignados.Contains(numero))
            {
                int sufijo = 2;
                string candidato = $"{numero}-{sufijo}";
                while (numerosAsignados.Contains(candidato) || numerosOcupados.Contains(candidato))
                {
                    sufijo++;
                    candidato = $"{numero}-{sufijo}";
                }
                numero = candidato;
            }

            numerosAsignados.Add(numero);
            numerosOcupados.Add(numero);

            var areaFinal = lPol.AreaM2;
            resultadoLotes.Add(new LoteDetectadoDto
            {
                Numero = numero,
                IdentificacionInferida = inferido,
                AreaDeclaradaM2 = lPol.AreaDeclaradaM2,
                VerticesOriginales = lPol.VerticesOriginales,
                ManzanaNombre = nombreMz,
                AreaM2 = areaFinal,
                PerimetroM = lPol.PerimetroM,
                CentroideX = lPol.CentroideX,
                CentroideY = lPol.CentroideY,
                Estado = "Disponible",
                PrecioSoles = CalcularPrecioSolesEstimado(areaFinal),
                Vertices = lPol.Vertices
            });
            siguienteNumero++;
        }
    }

    private static string LimpiarNombreManzana(string raw, int indice)
    {
        var clean = raw.Trim();
        if (Regex.IsMatch(clean, @"^(MZ|MZA|MANZANA)\.?\s*[A-Z0-9]+", RegexOptions.IgnoreCase))
        {
            return clean;
        }
        if (clean.Length <= 4 && char.IsLetter(clean[0]))
        {
            return $"Mz. {clean.ToUpperInvariant()}";
        }
        return $"Mz. {ObtenerLetraCorrelativa(indice)}";
    }

    private static string LimpiarNumeroLote(string raw, int indice)
    {
        var clean = raw.Trim();
        var match = Regex.Match(clean, @"^(?:LOTE|LT)\s*[.\-_]?\s*(\S+)$", RegexOptions.IgnoreCase);
        return match.Success ? match.Groups[1].Value : (clean.Length > 0 ? clean : indice.ToString());
    }

    private static string ObtenerLetraCorrelativa(int indice)
    {
        if (indice <= 0) indice = 1;
        var resultado = string.Empty;
        while (indice > 0)
        {
            indice--;
            resultado = (char)('A' + (indice % 26)) + resultado;
            indice /= 26;
        }
        return resultado;
    }

    private static decimal CalcularPrecioSolesEstimado(double areaM2)
    {
        // Estimación paramétrica de referencia: S/ 300 por m²
        return 0m;
    }

    private static string DetectarSistemaCoordenadas(List<LoteDetectadoDto> lotes, List<ManzanaDetectadaDto> manzanas)
    {
        var todosX = lotes.Select(l => l.CentroideX).Concat(manzanas.Select(m => m.CentroideX)).ToList();
        var todosY = lotes.Select(l => l.CentroideY).Concat(manzanas.Select(m => m.CentroideY)).ToList();

        if (todosX.Count == 0 || todosY.Count == 0) return "Local";

        var minX = todosX.Min();
        var maxX = todosX.Max();
        var minY = todosY.Min();
        var maxY = todosY.Max();

        // Rango aproximado UTM Perú (Hemisferio Sur):
        // X: 150,000 a 900,000
        // Y: 7,500,000 a 10,000,000
        if (minX >= 100000 && maxX <= 950000 && minY >= 7000000 && maxY <= 10000000)
        {
            // Determinar zona por longitud central aproximada
            return "UTM (zona y datum sin definir)";
        }

        return "Local";
    }

}
