using System.Globalization;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using System.Xml.Linq;
using AppTerrenos.Entities.DTOs;
using NetTopologySuite.Geometries;
using ProjNet.CoordinateSystems;
using ProjNet.CoordinateSystems.Transformations;

namespace AppTerrenos.BLL.Services;

/// <summary>Readers reject incomplete geometry instead of reporting a partial import as successful.</summary>
public static class LectorDatosPlano
{
    private static readonly CultureInfo Cultura = CultureInfo.InvariantCulture;

    public static ResultadoProcesamientoPlanoDto GeoJson(string ruta, string archivoId)
    {
        using var doc = JsonDocument.Parse(File.ReadAllText(ruta));
        var root = doc.RootElement;
        var resultado = new ResultadoProcesamientoPlanoDto { ArchivoId = archivoId, CapasDisponibles = new() { "GEOJSON" } };
        var crs = root.TryGetProperty("crs", out var c) ? c.GetRawText() : "";
        var geografico = crs.Length == 0 || crs.Contains("4326") || crs.Contains("CRS84");
        var utm = Regex.Match(crs, @"(326|327)(\d{2})");
        if (!geografico && utm.Success)
        {
            resultado.SistemaCoordenadas = $"UTM_{int.Parse(utm.Groups[2].Value)}{(utm.Groups[1].Value == "327" ? "S" : "N")}";
            _ = CoordenadasPlano.Transformacion(resultado.SistemaCoordenadas, true);
        }
        else if (!geografico && !crs.Contains("LOCAL", StringComparison.OrdinalIgnoreCase))
            throw new InvalidDataException("El CRS del GeoJSON no está admitido. Use WGS84 (EPSG:4326), UTM WGS84 (EPSG:326xx/327xx) o LOCAL para coordenadas métricas.");
        if (root.GetProperty("type").GetString() == "FeatureCollection")
        {
            foreach (var feature in root.GetProperty("features").EnumerateArray()) LeerFeature(feature);
        }
        else LeerFeature(root);
        return Finalizar(resultado);

        void LeerFeature(JsonElement feature)
        {
            var esFeature = feature.GetProperty("type").GetString() == "Feature";
            var geometry = esFeature ? feature.GetProperty("geometry") : feature;
            if (geometry.ValueKind == JsonValueKind.Null) throw new InvalidDataException("El GeoJSON contiene una geometría nula.");
            var properties = esFeature && feature.TryGetProperty("properties", out var props) && props.ValueKind == JsonValueKind.Object ? props : default;
            string? Campo(params string[] names)
            {
                if (properties.ValueKind == JsonValueKind.Object)
                    foreach (var property in properties.EnumerateObject())
                        if (names.Any(n => n.Equals(property.Name, StringComparison.OrdinalIgnoreCase)))
                            return property.Value.ValueKind == JsonValueKind.String ? property.Value.GetString() : property.Value.ToString();
                return null;
            }
            var tipo = geometry.GetProperty("type").GetString();
            if (tipo == "GeometryCollection")
                throw new InvalidDataException("Exporte GeometryCollection como elementos independientes antes de importar.");
            var coordinates = geometry.GetProperty("coordinates");
            if (tipo is not ("Polygon" or "MultiPolygon"))
                throw new InvalidDataException($"La geometría {tipo} no es una parcela poligonal. Exporte únicamente las parcelas.");
            var polygons = tipo == "Polygon" ? new[] { coordinates } : coordinates.EnumerateArray().ToArray();
            var partesLote = new List<LoteDetectadoDto>();
            var numero = Campo("numero", "lote", "name", "nombre") ?? (resultado.Lotes.Count + 1).ToString(Cultura);
            foreach (var polygon in polygons)
            {
                var rings = polygon.EnumerateArray().Select(r => r.EnumerateArray().Select(PuntoJson).ToList()).ToList();
                var lote = AgregarPoligono(resultado, rings, geografico, numero, Campo("manzana", "manzanaNombre", "block") ?? "Sin manzana");
                partesLote.Add(lote);
                lote.IdentificacionInferida = Campo("numero", "lote", "name", "nombre") == null;
                if (Campo("precioSoles", "precio", "price") is string textoPrecio)
                {
                    if (!decimal.TryParse(textoPrecio, NumberStyles.Float, Cultura, out var precio)) throw new InvalidDataException("Precio inválido en GeoJSON.");
                    lote.PrecioSoles = precio; lote.PrecioDefinido = true;
                }
                var estado = Campo("estado", "status");
                if (estado != null) lote.Estado = ValidarEstado(estado);
                if (properties.ValueKind == JsonValueKind.Object)
                    lote.PropiedadesOriginales = properties.EnumerateObject().ToDictionary(p => p.Name, p => p.Value.Clone());
            }
            UnirPartes(resultado, partesLote);
        }
    }

    public static ResultadoProcesamientoPlanoDto Kml(string xml, string archivoId)
    {
        xml = xml.TrimStart('\uFEFF');
        if (xml.Contains("<!DOCTYPE", StringComparison.OrdinalIgnoreCase) || xml.Contains("<!ENTITY", StringComparison.OrdinalIgnoreCase))
            throw new InvalidDataException("El KML contiene entidades XML no admitidas.");
        var doc = XDocument.Parse(xml);
        if (doc.Root?.Name.LocalName != "kml") throw new InvalidDataException("El XML no contiene un documento KML.");
        var result = new ResultadoProcesamientoPlanoDto { ArchivoId = archivoId, CapasDisponibles = new() { "KML" } };
        foreach (var placemark in doc.Descendants().Where(e => e.Name.LocalName == "Placemark"))
        {
            var polygons = placemark.Descendants().Where(e => e.Name.LocalName == "Polygon").ToList();
            if (polygons.Count == 0) { result.Advertencias.Add("Un Placemark sin polígono se conserva solo en el archivo original."); continue; }
            var nombre = placemark.Elements().FirstOrDefault(e => e.Name.LocalName == "name")?.Value;
            var partesLote = new List<LoteDetectadoDto>();
            var numero = string.IsNullOrWhiteSpace(nombre) ? (result.Lotes.Count + 1).ToString(Cultura) : nombre;
            for (var parte = 0; parte < polygons.Count; parte++)
            {
                var polygon = polygons[parte];
                var boundaries = polygon.Elements().Where(e => e.Name.LocalName is "outerBoundaryIs" or "innerBoundaryIs")
                    .OrderBy(e => e.Name.LocalName == "outerBoundaryIs" ? 0 : 1).ToList();
                if (boundaries.Count(e => e.Name.LocalName == "outerBoundaryIs") != 1) throw new InvalidDataException("Polígono KML sin un único límite exterior.");
                var rings = boundaries.Select(b =>
                {
                    var coords = b.Descendants().Single(e => e.Name.LocalName == "coordinates");
                    return coords.Value.Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries).Select(v =>
                    {
                        var p = v.Split(',');
                        if (p.Length < 2) throw new InvalidDataException("Coordenada KML incompleta.");
                        return new Punto2DDto { X = Numero(p[0]), Y = Numero(p[1]), Z = p.Length > 2 ? Numero(p[2]) : 0 };
                    }).ToList();
                }).ToList();
                var lote = AgregarPoligono(result, rings, true, numero, "Sin manzana");
                partesLote.Add(lote);
                lote.IdentificacionInferida = string.IsNullOrWhiteSpace(nombre);
            }
            UnirPartes(result, partesLote);
        }
        return Finalizar(result);
    }

    public static ResultadoProcesamientoPlanoDto Csv(string ruta, string archivoId)
    {
        var rows = FilasCsv(File.ReadAllText(ruta));
        if (rows.Count < 1) throw new InvalidDataException("La tabla está vacía.");
        var header = rows[0].Select(Normalizar).ToList();
        var hasHeader = header.Any(h => new[] { "x", "y", "este", "norte", "longitud", "latitud", "lote", "numero", "area", "manzana", "precio", "coord_x", "coord_y", "easting", "northing", "lon", "lat", "longitude", "latitude" }.Contains(h));
        int Col(params string[] names) => hasHeader ? header.FindIndex(h => names.Contains(h)) : -1;
        var xi = Col("x", "este", "easting", "coord_x", "lon", "longitud", "longitude");
        var yi = Col("y", "norte", "northing", "coord_y", "lat", "latitud", "latitude");
        var geografico = Col("lon", "longitud", "longitude") >= 0 && Col("lat", "latitud", "latitude") >= 0;
        var li = Col("numero", "lote", "codigo", "id");
        var mi = Col("manzana", "mz", "block");
        var ai = Col("area", "area_m2", "aream2"); var pi = Col("precio", "price", "preciosoles"); var ei = Col("estado", "status");
        var result = new ResultadoProcesamientoPlanoDto { ArchivoId = archivoId, CapasDisponibles = new() { "CSV" } };
        var grupos = new Dictionary<(string Mz, string Lote), List<Punto2DDto>>();
        if (hasHeader && ((xi >= 0) != (yi >= 0))) throw new InvalidDataException("La tabla debe incluir ambas coordenadas X/Y o longitud/latitud.");
        for (var i = hasHeader ? 1 : 0; i < rows.Count; i++)
        {
            var row = rows[i];
            string Val(int col, int fallback = -1) => row.ElementAtOrDefault(col >= 0 ? col : hasHeader ? -1 : fallback)?.Trim() ?? "";
            var numero = Val(li, 0); var mz = Val(mi, 1);
            if (string.IsNullOrWhiteSpace(numero)) throw new InvalidDataException($"Fila {i + 1}: falta el número de lote.");
            if (mz.Length == 0) mz = "Sin manzana";
            if (xi >= 0 && yi >= 0)
            {
                var key = (mz, numero);
                if (!grupos.TryGetValue(key, out var pts)) grupos[key] = pts = new();
                pts.Add(new Punto2DDto { X = Numero(Val(xi)), Y = Numero(Val(yi)), Z = Col("z", "elevacion", "altura") is var zi && zi >= 0 ? Numero(Val(zi)) : 0 });
            }
            else
            {
                var area = Numero(Val(ai, 2));
                if (area <= 0) throw new InvalidDataException($"Fila {i + 1}: el área debe ser positiva.");
                var precio = Val(pi, 3);
                result.Lotes.Add(new LoteDetectadoDto { ArchivoId = archivoId, Numero = numero, ManzanaNombre = mz, AreaM2 = area,
                    PrecioSoles = precio.Length == 0 ? 0 : decimal.Parse(precio.Replace(',', '.'), NumberStyles.Float, Cultura), PrecioDefinido = precio.Length > 0,
                    Estado = Val(ei, 4) is { Length: > 0 } estado ? ValidarEstado(estado) : "Disponible" });
            }
        }
        foreach (var (key, pts) in grupos) AgregarPoligono(result, new() { pts }, geografico, key.Lote, key.Mz, exigirCierre: false);
        return Finalizar(result);
    }

    public static LoteDetectadoDto AgregarPoligono(ResultadoProcesamientoPlanoDto result, List<List<Punto2DDto>> rings,
        bool geografico, string numero, string manzana, bool exigirCierre = true)
    {
        if (rings.Count == 0 || rings.Any(r => r.Count < 3)) throw new InvalidDataException("Polígono incompleto.");
        foreach (var ring in rings)
        {
            GeometriaPlano.ValidarPuntos(ring);
            if (exigirCierre && (ring.Count < 4 || ring[0].X != ring[^1].X || ring[0].Y != ring[^1].Y))
                throw new InvalidDataException("El anillo está abierto; no se cierra automáticamente.");
        }
        var anillosOriginales = rings.Select(r => r.Select(p => new Punto2DDto { X = p.X, Y = p.Y, Z = p.Z }).ToList()).ToList();
        var originals = anillosOriginales[0];
        if (geografico)
        {
            foreach (var p in rings.SelectMany(r => r)) _ = CoordenadasPlano.UtmPara(p.X, p.Y);
            if (result.SistemaCoordenadas == "Local") result.SistemaCoordenadas = CoordenadasPlano.UtmPara(rings[0][0].X, rings[0][0].Y);
            var t = CoordenadasPlano.Transformacion(result.SistemaCoordenadas, false)!;
            rings = rings.Select(r => r.Select(p => CoordenadasPlano.Proyectar(p, t)).ToList()).ToList();
        }
        LinearRing Ring(List<Punto2DDto> points)
        {
            var coords = points.Select(p => new Coordinate(p.X, p.Y)).ToList();
            if (!coords[0].Equals2D(coords[^1])) coords.Add(coords[0].Copy());
            return new LinearRing(coords.ToArray());
        }
        var polygon = new Polygon(Ring(rings[0]), rings.Skip(1).Select(Ring).ToArray());
        if (!polygon.IsValid || polygon.Area <= 0) throw new InvalidDataException("El polígono contiene cruces, huecos inválidos o área cero.");
        var lote = new LoteDetectadoDto { ArchivoId = result.ArchivoId, Numero = numero, ManzanaNombre = manzana,
            Vertices = rings[0], VerticesOriginales = originals, AnillosOriginales = anillosOriginales, Huecos = rings.Skip(1).ToList(),
            AreaM2 = polygon.Area, PerimetroM = polygon.Length, CentroideX = polygon.Centroid.X, CentroideY = polygon.Centroid.Y };
        result.Lotes.Add(lote);
        return lote;
    }

    public static ResultadoProcesamientoPlanoDto Finalizar(ResultadoProcesamientoPlanoDto result)
    {
        if (result.Lotes.Count == 0) throw new InvalidDataException("El archivo no contiene parcelas válidas para importar.");
        if (result.Lotes.Any(l => l.PrecioSoles < 0)) throw new InvalidDataException("El precio no puede ser negativo.");
        if (result.Lotes.GroupBy(l => (l.ManzanaNombre.ToUpperInvariant(), l.Numero.ToUpperInvariant())).Any(g => g.Count() > 1))
            throw new InvalidDataException("El archivo contiene identificadores de lote duplicados dentro de una manzana.");
        result.Manzanas = result.Lotes.GroupBy(l => l.ManzanaNombre).Select(g => new ManzanaDetectadaDto
        { Nombre = g.Key, TotalLotes = g.Count(), AreaM2 = g.Sum(l => l.AreaM2), CentroideX = g.Average(l => l.CentroideX), CentroideY = g.Average(l => l.CentroideY) }).ToList();
        result.TotalManzanas = result.Manzanas.Count; result.TotalLotes = result.Lotes.Count;
        result.AreaTotalM2 = result.Lotes.Sum(l => l.AreaM2);
        if (result.Lotes.Any(l => l.IdentificacionInferida)) result.Advertencias.Add("Hay identificadores generados por falta de nombres; revíselos.");
        return result;
    }

    public static void UnirPartes(ResultadoProcesamientoPlanoDto resultado, List<LoteDetectadoDto> partes)
    {
        if (partes.Count < 2) return;
        LinearRing Ring(List<Punto2DDto> points)
        {
            var coords = points.Select(p => new Coordinate(p.X, p.Y)).ToList();
            if (!coords[0].Equals2D(coords[^1])) coords.Add(coords[0].Copy());
            return new LinearRing(coords.ToArray());
        }
        var multi = new MultiPolygon(partes.Select(p => new Polygon(Ring(p.Vertices), p.Huecos.Select(Ring).ToArray())).ToArray());
        if (!multi.IsValid) throw new InvalidDataException("Las partes del mismo lote se cruzan o superponen.");
        var primero = partes[0];
        var area = partes.Sum(p => p.AreaM2);
        primero.CentroideX = partes.Sum(p => p.CentroideX * p.AreaM2) / area;
        primero.CentroideY = partes.Sum(p => p.CentroideY * p.AreaM2) / area;
        primero.PerimetroM = partes.Sum(p => p.PerimetroM);
        primero.AreaM2 = area;
        primero.Partes = partes.Select(p => new PartePlanoDto { Vertices = p.Vertices, Huecos = p.Huecos, AnillosOriginales = p.AnillosOriginales }).ToList();
        foreach (var extra in partes.Skip(1)) resultado.Lotes.Remove(extra);
    }

    private static Punto2DDto PuntoJson(JsonElement p)
    {
        var values = p.EnumerateArray().ToArray();
        if (values.Length < 2 || values.Length > 3) throw new InvalidDataException("Cada posición debe tener dos o tres coordenadas.");
        return new Punto2DDto { X = values[0].GetDouble(), Y = values[1].GetDouble(), Z = values.Length == 3 ? values[2].GetDouble() : 0 };
    }

    public static double Numero(string value)
    {
        if (!double.TryParse(value.Trim().Replace(',', '.'), NumberStyles.Float, Cultura, out var number) || !double.IsFinite(number))
            throw new InvalidDataException($"Valor numérico inválido: '{value}'.");
        return number;
    }

    private static string Normalizar(string value) => new string(value.Trim().ToLowerInvariant().Normalize(NormalizationForm.FormD)
        .Where(c => CharUnicodeInfo.GetUnicodeCategory(c) != UnicodeCategory.NonSpacingMark).ToArray());

    public static string ValidarEstado(string estado)
    {
        var val = new[] { "Disponible", "Reservado", "Vendido" }.FirstOrDefault(e => e.Equals(estado.Trim(), StringComparison.OrdinalIgnoreCase));
        return val ?? throw new InvalidDataException($"Estado de lote desconocido: '{estado}'.");
    }

    private static List<List<string>> FilasCsv(string text)
    {
        var first = text.Split('\n')[0];
        var delimiter = first.Contains(';') ? ';' : first.Contains('\t') ? '\t' : ',';
        var rows = new List<List<string>>(); var row = new List<string>(); var field = new StringBuilder(); var quoted = false;
        for (var i = 0; i < text.Length; i++)
        {
            var c = text[i];
            if (c == '"')
            {
                if (quoted && i + 1 < text.Length && text[i + 1] == '"') { field.Append('"'); i++; }
                else quoted = !quoted;
            }
            else if (!quoted && (c == delimiter || c is '\r' or '\n'))
            {
                row.Add(field.ToString()); field.Clear();
                if (c != delimiter)
                {
                    if (row.Any(v => !string.IsNullOrWhiteSpace(v))) rows.Add(row);
                    row = new(); if (c == '\r' && i + 1 < text.Length && text[i + 1] == '\n') i++;
                }
            }
            else field.Append(c);
        }
        if (quoted) throw new InvalidDataException("La tabla contiene comillas sin cerrar.");
        row.Add(field.ToString()); if (row.Any(v => !string.IsNullOrWhiteSpace(v))) rows.Add(row);
        return rows;
    }
}
