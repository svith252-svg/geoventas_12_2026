using System.Collections.Concurrent;
using System.Security;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using System.IO.Compression;
using System.Xml.Linq;
using AppTerrenos.BLL.Interfaces;
using AppTerrenos.DAL.Interfaces;
using AppTerrenos.Entities;
using AppTerrenos.Entities.Common;
using AppTerrenos.Entities.DTOs;

namespace AppTerrenos.BLL.Services;

public class PlanoService : IPlanoService
{
    public const long TamanoMaximoBytes = 50 * 1024 * 1024; // 50 MB
    private static readonly ConcurrentDictionary<string, EstadoProcesamientoPlanoDto> _estadosEnMemoria = new();
    private static readonly ConcurrentDictionary<string, SemaphoreSlim> _procesamientos = new();

    private readonly IArchivoPlanoRepository _archivoPlanoRepo;
    private readonly IImportacionLotesRepository _importacionLotesRepo;
    private readonly ConversorCadService _conversorCad;
    private readonly LectorDxfService _lectorDxf;
    private readonly IGeoJsonService _geoJsonService;
    private readonly string _storageDir;

    public PlanoService(
        IArchivoPlanoRepository archivoPlanoRepo,
        IImportacionLotesRepository importacionLotesRepo,
        ConversorCadService conversorCad,
        LectorDxfService lectorDxf,
        IGeoJsonService geoJsonService)
    {
        _archivoPlanoRepo = archivoPlanoRepo;
        _importacionLotesRepo = importacionLotesRepo;
        _conversorCad = conversorCad;
        _lectorDxf = lectorDxf;
        _geoJsonService = geoJsonService;

        var configuredStorage = Environment.GetEnvironmentVariable("BLUEPRINTS_STORAGE_PATH");
        _storageDir = !string.IsNullOrWhiteSpace(configuredStorage)
            ? Path.GetFullPath(configuredStorage)
            : Path.GetFullPath(Path.Combine(AppContext.BaseDirectory, "App_Data", "ArchivosPlanos"));

        if (!Directory.Exists(_storageDir))
        {
            Directory.CreateDirectory(_storageDir);
        }
    }

    public async Task<ApiResponse<ArchivoPlanoDto>> SubirArchivoAsync(
        Stream stream, 
        string nombreOriginal, 
        long tamanioBytes, 
        string? usuarioSubio, 
        string? proyectoId)
    {
        string? tempFilePath = null;
        try
        {
            if (string.IsNullOrWhiteSpace(nombreOriginal))
            {
                return ApiResponse<ArchivoPlanoDto>.Fail("El nombre del archivo no puede estar vacío.");
            }

            // Path Traversal Defense en nombre original
            var nombreLimpio = Path.GetFileName(nombreOriginal).Trim();
            if (string.IsNullOrWhiteSpace(nombreLimpio) || nombreLimpio.Contains(".."))
            {
                return ApiResponse<ArchivoPlanoDto>.Fail("Nombre de archivo inválido o sospechoso de path traversal.");
            }

            if (tamanioBytes <= 0)
            {
                return ApiResponse<ArchivoPlanoDto>.Fail("El archivo seleccionado está vacío (0 bytes).");
            }

            if (tamanioBytes > TamanoMaximoBytes)
            {
                return ApiResponse<ArchivoPlanoDto>.Fail($"El archivo supera el tamaño máximo permitido de {TamanoMaximoBytes / (1024 * 1024)} MB.");
            }

            var extension = Path.GetExtension(nombreLimpio).ToLowerInvariant();
            if (string.IsNullOrEmpty(extension))
            {
                return ApiResponse<ArchivoPlanoDto>.Fail("El archivo no posee una extensión válida.");
            }

            // Almacenar temporalmente en ruta aislada con GUID
            tempFilePath = Path.Combine(Path.GetTempPath(), $"upload_{Guid.NewGuid():N}.tmp");
            string hashSha256;

            await using (var fileStream = new FileStream(tempFilePath, FileMode.Create, FileAccess.Write, FileShare.None))
            {
                var buffer = new byte[81920];
                long recibidos = 0;
                int leidos;
                while ((leidos = await stream.ReadAsync(buffer)) > 0)
                {
                    recibidos += leidos;
                    if (recibidos > TamanoMaximoBytes) throw new InvalidDataException("El archivo supera los 50 MB.");
                    await fileStream.WriteAsync(buffer.AsMemory(0, leidos));
                }
                if (recibidos != tamanioBytes) throw new InvalidDataException("La carga está incompleta: el tamaño recibido no coincide con el archivo seleccionado.");
            }

            byte[] cabecera = new byte[Math.Min(512, (int)new FileInfo(tempFilePath).Length)];
            await using (var fs = new FileStream(tempFilePath, FileMode.Open, FileAccess.Read))
            {
                _ = await fs.ReadAsync(cabecera.AsMemory(0, cabecera.Length));
                fs.Position = 0;
                using var sha256 = SHA256.Create();
                var hashBytes = await sha256.ComputeHashAsync(fs);
                hashSha256 = Convert.ToHexString(hashBytes).ToLowerInvariant();
            }

            // Validación estricta por firma binaria (magic bytes) y contenido malicioso
            var (firmaValida, mensajeFirma) = ValidarFirmaBinaria(extension, cabecera, tempFilePath);
            if (!firmaValida)
            {
                return ApiResponse<ArchivoPlanoDto>.Fail(mensajeFirma);
            }

            // Verificar si el archivo ya fue subido en este proyecto
            var archivoPrevio = await _archivoPlanoRepo.BuscarPorHashProyectoAsync(hashSha256, proyectoId);
            bool yaExistia = archivoPrevio != null;

            var idInterno = Guid.NewGuid().ToString("N");
            var nombreInterno = $"{idInterno}{extension}";
            
            // Verificación rigurosa de destino dentro del directorio permitido (Defense in Depth)
            var rutaDestino = Path.GetFullPath(Path.Combine(_storageDir, nombreInterno));
            if (!rutaDestino.StartsWith(_storageDir, StringComparison.OrdinalIgnoreCase))
            {
                throw new SecurityException("Intento de path traversal detectado en la ruta de almacenamiento.");
            }

            // Mover archivo temporal al almacenamiento seguro
            File.Move(tempFilePath, rutaDestino, true);
            tempFilePath = null;

            var nuevoArchivo = new ArchivoPlano
            {
                Id = idInterno,
                ProyectoId = string.IsNullOrWhiteSpace(proyectoId) ? null : proyectoId,
                NombreOriginal = nombreLimpio,
                NombreInterno = nombreInterno,
                Extension = extension,
                TamanioBytes = tamanioBytes,
                HashSha256 = hashSha256,
                UsuarioSubio = usuarioSubio,
                FechaSubida = DateTime.UtcNow,
                Estado = "Pendiente",
                MensajeError = yaExistia ? "Este archivo ya fue importado previamente en este proyecto." : null
            };

            try
            {
                if (!await _archivoPlanoRepo.InsertarAsync(nuevoArchivo)) throw new IOException("No se pudo registrar el archivo.");
            }
            catch { File.Delete(rutaDestino); throw; }

            var dto = new ArchivoPlanoDto
            {
                Id = nuevoArchivo.Id,
                ProyectoId = nuevoArchivo.ProyectoId,
                NombreOriginal = nuevoArchivo.NombreOriginal,
                NombreInterno = nuevoArchivo.NombreInterno,
                Extension = nuevoArchivo.Extension,
                TamanioBytes = nuevoArchivo.TamanioBytes,
                HashSha256 = nuevoArchivo.HashSha256,
                UsuarioSubio = nuevoArchivo.UsuarioSubio,
                FechaSubida = nuevoArchivo.FechaSubida.ToString("yyyy-MM-ddTHH:mm:ssZ"),
                Estado = nuevoArchivo.Estado,
                MensajeError = nuevoArchivo.MensajeError,
                YaExistia = yaExistia
            };

            _estadosEnMemoria[idInterno] = new EstadoProcesamientoPlanoDto
            {
                ArchivoId = idInterno,
                Estado = "Pendiente",
                ProgresoPorcentaje = 10,
                EtapaActual = "Archivo recibido y en cola para procesamiento seguro."
            };

            return ApiResponse<ArchivoPlanoDto>.Ok(dto, "Archivo subido y validado exitosamente.");
        }
        catch (Exception ex)
        {
            return ApiResponse<ArchivoPlanoDto>.Fail($"Error al subir archivo: {ex.Message}");
        }
        finally
        {
            if (tempFilePath != null && File.Exists(tempFilePath))
            {
                try { File.Delete(tempFilePath); } catch { }
            }
        }
    }

    public async Task<ApiResponse<ResultadoProcesamientoPlanoDto>> ProcesarPlanoAsync(
        string archivoId, 
        ProcesarPlanoRequestDto request, 
        CancellationToken cancellationToken = default)
    {
        var bloqueo = _procesamientos.GetOrAdd(archivoId, _ => new SemaphoreSlim(1, 1));
        await bloqueo.WaitAsync(cancellationToken);
        try
        {
            var archivo = await _archivoPlanoRepo.ObtenerPorIdAsync(archivoId);
            if (archivo == null)
            {
                return ApiResponse<ResultadoProcesamientoPlanoDto>.Fail($"No se encontró el archivo con ID '{archivoId}'.");
            }

            var nombreSeguro = Path.GetFileName(archivo.NombreInterno);
            var rutaFisica = Path.GetFullPath(Path.Combine(_storageDir, nombreSeguro));
            if (!rutaFisica.StartsWith(_storageDir, StringComparison.OrdinalIgnoreCase))
            {
                return ApiResponse<ResultadoProcesamientoPlanoDto>.Fail("Acceso no autorizado a la ruta del archivo.");
            }

            if (!File.Exists(rutaFisica))
            {
                return ApiResponse<ResultadoProcesamientoPlanoDto>.Fail("El archivo físico no se encuentra en el almacenamiento del servidor.");
            }

            var estadoActual = _estadosEnMemoria.GetOrAdd(archivoId, new EstadoProcesamientoPlanoDto { ArchivoId = archivoId });
            estadoActual.Resultado = null;
            estadoActual.MensajeError = null;

            // Lectura de Geometría
            estadoActual.Estado = "Leyendo";
            estadoActual.ProgresoPorcentaje = 70;
            estadoActual.EtapaActual = "Extrayendo capas, polígonos perimétricos y asociando lotes...";
            await _archivoPlanoRepo.ActualizarEstadoAsync(archivoId, "Leyendo", null);

            ResultadoProcesamientoPlanoDto resultado;

            if (archivo.Extension.Equals(".dwg", StringComparison.OrdinalIgnoreCase) ||
                archivo.Extension.Equals(".dxf", StringComparison.OrdinalIgnoreCase))
            {
                resultado = _lectorDxf.LeerPlanoCad(rutaFisica, archivoId, request);
            }
            else if (archivo.Extension.Equals(".geojson", StringComparison.OrdinalIgnoreCase) ||
                     archivo.Extension.Equals(".json", StringComparison.OrdinalIgnoreCase))
            {
                resultado = LectorDatosPlano.GeoJson(rutaFisica, archivoId);
            }
            else if (archivo.Extension.Equals(".kml", StringComparison.OrdinalIgnoreCase))
            {
                resultado = LectorDatosPlano.Kml(File.ReadAllText(rutaFisica), archivoId);
            }
            else if (archivo.Extension.Equals(".kmz", StringComparison.OrdinalIgnoreCase))
            {
                using var archive = ZipFile.OpenRead(rutaFisica);
                var entries = archive.Entries.Where(e => e.FullName.EndsWith(".kml", StringComparison.OrdinalIgnoreCase)).ToList();
                if (entries.Count != 1) throw new InvalidDataException("El KMZ debe contener un unico KML para evitar omitir capas.");
                using var kmlBytes = new MemoryStream(LectorShapePlano.LeerEntrada(entries[0]));
                using var kmlReader = new StreamReader(kmlBytes, Encoding.UTF8, detectEncodingFromByteOrderMarks: true);
                resultado = LectorDatosPlano.Kml(await kmlReader.ReadToEndAsync(cancellationToken), archivoId);
            }
            else if (archivo.Extension.Equals(".zip", StringComparison.OrdinalIgnoreCase))
            {
                resultado = LectorShapePlano.Leer(rutaFisica, archivoId);
            }
            else if (archivo.Extension.Equals(".csv", StringComparison.OrdinalIgnoreCase) || archivo.Extension.Equals(".txt", StringComparison.OrdinalIgnoreCase))
            {
                resultado = LectorDatosPlano.Csv(rutaFisica, archivoId);
            }
            else
            {
                // PDF o imágenes de fondo
                var dimensiones = ObtenerDimensionesReferencia(rutaFisica, archivo.Extension);
                resultado = new ResultadoProcesamientoPlanoDto
                {
                    ArchivoId = archivoId,
                    AnchoPixeles = dimensiones.Ancho,
                    AltoPixeles = dimensiones.Alto,
                    UnidadDibujo = "Píxeles / Referencia",
                    SistemaCoordenadas = "Plano de Referencia",
                    CapasDisponibles = new List<string> { "PLANO_FONDO" },
                    Advertencias = new List<string> { "Este formato se guardará como plano de fondo referencial, sin extracción vectorial de polígonos." }
                };
            }

            resultado.GeoJson = _geoJsonService.ConvertirResultadoAGeoJson(resultado);

            foreach (var lote in resultado.Lotes) lote.ArchivoId = archivoId;
            resultado.Advertencias = resultado.Advertencias.Distinct().ToList();
            if (resultado.Lotes.Count == 0 && (archivo.Extension.Equals(".dxf", StringComparison.OrdinalIgnoreCase) || archivo.Extension.Equals(".dwg", StringComparison.OrdinalIgnoreCase)))
                resultado.Advertencias.Add("No hay parcelas importables. Seleccione las capas correctas o exporte los límites como polilíneas cerradas.");
            estadoActual.Estado = "Completado";
            estadoActual.ProgresoPorcentaje = 100;
            estadoActual.EtapaActual = "Plano procesado con éxito y convertido a GeoJSON. Listo para revisión.";
            estadoActual.Resultado = resultado;
            await GuardarEstadoAsync(archivo, estadoActual, cancellationToken);

            await _archivoPlanoRepo.ActualizarEstadoAsync(archivoId, archivo.Estado == "Listo" ? "Listo" : "Completado", null);

            return ApiResponse<ResultadoProcesamientoPlanoDto>.Ok(resultado, "Plano procesado correctamente.");
        }
        catch (Exception ex)
        {
            var msg = $"Fallo al procesar plano: {ex.Message}";
            if (_estadosEnMemoria.TryGetValue(archivoId, out var est))
            {
                est.Estado = "Error";
                est.ProgresoPorcentaje = 0;
                est.MensajeError = msg;
                var archivo = await _archivoPlanoRepo.ObtenerPorIdAsync(archivoId);
                if (archivo != null) await GuardarEstadoAsync(archivo, est, CancellationToken.None);
            }
            await _archivoPlanoRepo.ActualizarEstadoAsync(archivoId, "Error", msg);
            return ApiResponse<ResultadoProcesamientoPlanoDto>.Fail(msg);
        }
        finally { bloqueo.Release(); }
    }

    public async Task<ApiResponse<EstadoProcesamientoPlanoDto>> ObtenerEstadoAsync(string archivoId)
    {
        if (_estadosEnMemoria.TryGetValue(archivoId, out var estado))
        {
            return ApiResponse<EstadoProcesamientoPlanoDto>.Ok(estado);
        }
        var archivo = await _archivoPlanoRepo.ObtenerPorIdAsync(archivoId);
        if (archivo != null)
        {
            var ruta = RutaEstado(archivo);
            if (File.Exists(ruta))
            {
                await using var input = File.OpenRead(ruta);
                var opciones = new JsonSerializerOptions { PropertyNameCaseInsensitive = true };
                var guardado = await JsonSerializer.DeserializeAsync<EstadoProcesamientoPlanoDto>(input, opciones);
                if (guardado != null && guardado.ArchivoId == archivoId)
                {
                    _estadosEnMemoria[archivoId] = guardado;
                    return ApiResponse<EstadoProcesamientoPlanoDto>.Ok(guardado);
                }
            }
        }
        return ApiResponse<EstadoProcesamientoPlanoDto>.Fail("No se encontró el resultado. Vuelva a procesar el archivo para recuperar la vista previa.");
    }

    public async Task<ApiResponse<GeoJsonFeatureCollectionDto>> ObtenerGeoJsonAsync(string archivoId)
    {
        var respuesta = await ObtenerEstadoAsync(archivoId);
        var estado = respuesta.Data;
        if (estado?.Resultado != null)
        {
            var geoJson = estado.Resultado.GeoJson ?? _geoJsonService.ConvertirResultadoAGeoJson(estado.Resultado);
            return ApiResponse<GeoJsonFeatureCollectionDto>.Ok(geoJson, "GeoJSON obtenido exitosamente.");
        }

        return ApiResponse<GeoJsonFeatureCollectionDto>.Fail("No se encontró el resultado de procesamiento para este plano o aún no ha sido procesado.");
    }

    public async Task<ApiResponse<ResultadoImportacionFinalDto>> ConfirmarImportacionAsync(
        string archivoId, 
        ConfirmarImportacionRequestDto request)
    {
        try
        {
            var ids = request.ArchivoIds.Append(archivoId).Distinct(StringComparer.Ordinal).ToList();
            foreach (var id in ids)
            {
                var origen = await _archivoPlanoRepo.ObtenerPorIdAsync(id);
                if (origen == null) return ApiResponse<ResultadoImportacionFinalDto>.Fail("Uno de los archivos de la importación ya no existe.");
                if (origen.ProyectoId != null && origen.ProyectoId != request.ProyectoId)
                    return ApiResponse<ResultadoImportacionFinalDto>.Fail("Un plano pertenece a otro proyecto.");
                var estado = await ObtenerEstadoAsync(id);
                if (estado.Data?.Estado != "Completado")
                    return ApiResponse<ResultadoImportacionFinalDto>.Fail("Todos los archivos deben terminar de procesarse antes de guardar.");
                if (estado.Data.Resultado?.RequiereConfirmacionEscala == true)
                    return ApiResponse<ResultadoImportacionFinalDto>.Fail("El CAD no declara unidades. Indique los metros por unidad y vuelva a leer el plano antes de guardar.");
                if (estado.Data.Resultado?.RequiereSeleccionCapas == true)
                    return ApiResponse<ResultadoImportacionFinalDto>.Fail("Seleccione explícitamente la capa de lotes y vuelva a leer el CAD antes de guardar.");
            }
            request.ArchivoIds = ids;
            if (!new[] { "actualizar_disponibles", "omitir", "error" }.Contains(request.PoliticaColision))
                return ApiResponse<ResultadoImportacionFinalDto>.Fail("Política de colisiones desconocida.");
            if (request.Lotes.GroupBy(l => (l.ManzanaNombre.Trim().ToUpperInvariant(), l.Numero.Trim().ToUpperInvariant())).Any(g => g.Count() > 1))
                return ApiResponse<ResultadoImportacionFinalDto>.Fail("Hay números de lote duplicados dentro de una misma manzana. Corrija los identificadores antes de guardar.");
            foreach (var lote in request.Lotes)
            {
                lote.ArchivoId ??= archivoId;
                var procesado = await ObtenerEstadoAsync(lote.ArchivoId);
                if (procesado.Data?.Resultado == null) return ApiResponse<ResultadoImportacionFinalDto>.Fail("No se pudo recuperar el sistema de coordenadas del lote.");
                lote.SistemaCoordenadas = procesado.Data.Resultado.SistemaCoordenadas;
                if (decimal.Round(lote.PrecioSoles, 2) != lote.PrecioSoles)
                    return ApiResponse<ResultadoImportacionFinalDto>.Fail("El precio tiene más de dos decimales. Revíselo en el archivo para evitar un redondeo automático.");
                if (!ids.Contains(lote.ArchivoId) || string.IsNullOrWhiteSpace(lote.Numero) || string.IsNullOrWhiteSpace(lote.ManzanaNombre) ||
                    lote.AreaM2 <= 0 || lote.PrecioSoles < 0 || !double.IsFinite(lote.CoordX) || !double.IsFinite(lote.CoordY) ||
                    !double.IsFinite(lote.PerimetroM) || lote.PerimetroM < 0)
                    return ApiResponse<ResultadoImportacionFinalDto>.Fail("Hay lotes con origen, identificador, área o coordenadas inválidos.");
                if (!new[] { "Disponible", "Reservado", "Vendido" }.Contains(lote.Estado))
                    return ApiResponse<ResultadoImportacionFinalDto>.Fail("Hay un estado de lote desconocido.");
                GeometriaPlano.ValidarPuntos(lote.Vertices ?? new());
                GeometriaPlano.ValidarPuntos(lote.VerticesOriginales ?? new());
                foreach (var hueco in lote.Huecos) GeometriaPlano.ValidarPuntos(hueco);
                foreach (var parte in lote.Partes)
                {
                    GeometriaPlano.ValidarPuntos(parte.Vertices);
                    foreach (var hueco in parte.Huecos) GeometriaPlano.ValidarPuntos(hueco);
                }
            }
            if (string.IsNullOrWhiteSpace(request.TituloProyecto))
            {
                return ApiResponse<ResultadoImportacionFinalDto>.Fail("El título del proyecto es obligatorio.");
            }

            if (string.IsNullOrWhiteSpace(request.UbicacionProyecto))
            {
                return ApiResponse<ResultadoImportacionFinalDto>.Fail("La ubicación del proyecto es obligatoria.");
            }

            if (request.Lotes == null) request.Lotes = new List<ImportarLoteItemDto>();
            if (request.Lotes.Count == 0)
            {
                var archivo = await _archivoPlanoRepo.ObtenerPorIdAsync(archivoId);
                var formatosReferencia = new[] { ".svg", ".png", ".jpg", ".jpeg", ".webp", ".tif", ".tiff", ".pdf" };
                if (archivo == null || !formatosReferencia.Contains(archivo.Extension, StringComparer.OrdinalIgnoreCase))
                    return ApiResponse<ResultadoImportacionFinalDto>.Fail("El archivo no contiene lotes para importar.");
            }

            var resultado = await _importacionLotesRepo.ImportarLotesTransaccionalAsync(request, archivoId);
            return ApiResponse<ResultadoImportacionFinalDto>.Ok(resultado, resultado.Mensaje);
        }
        catch (Exception ex)
        {
            return ApiResponse<ResultadoImportacionFinalDto>.Fail($"Error en guardado transaccional: {ex.Message}");
        }
    }

    public async Task<ApiResponse<ArchivoPlanoDto>> ObtenerArchivoAsync(string archivoId)
    {
        var archivo = await _archivoPlanoRepo.ObtenerPorIdAsync(archivoId);
        if (archivo == null)
        {
            return ApiResponse<ArchivoPlanoDto>.Fail("Archivo no encontrado.");
        }

        var dto = new ArchivoPlanoDto
        {
            Id = archivo.Id,
            ProyectoId = archivo.ProyectoId,
            NombreOriginal = archivo.NombreOriginal,
            NombreInterno = archivo.NombreInterno,
            Extension = archivo.Extension,
            TamanioBytes = archivo.TamanioBytes,
            HashSha256 = archivo.HashSha256,
            UsuarioSubio = archivo.UsuarioSubio,
            FechaSubida = archivo.FechaSubida.ToString("yyyy-MM-ddTHH:mm:ssZ"),
            Estado = archivo.Estado,
            MensajeError = archivo.MensajeError
        };

        return ApiResponse<ArchivoPlanoDto>.Ok(dto);
    }

    public async Task<ApiResponse<List<ArchivoPlanoDto>>> ListarPorProyectoAsync(string proyectoId)
    {
        if (string.IsNullOrWhiteSpace(proyectoId))
            return ApiResponse<List<ArchivoPlanoDto>>.Fail("El identificador del proyecto es obligatorio.");
        var archivos = await _archivoPlanoRepo.ListarPorProyectoAsync(proyectoId);
        return ApiResponse<List<ArchivoPlanoDto>>.Ok(archivos.Select(a => new ArchivoPlanoDto
        {
            Id = a.Id, ProyectoId = a.ProyectoId, NombreOriginal = a.NombreOriginal,
            NombreInterno = a.NombreInterno, Extension = a.Extension, TamanioBytes = a.TamanioBytes,
            HashSha256 = a.HashSha256, UsuarioSubio = a.UsuarioSubio,
            FechaSubida = a.FechaSubida.ToString("yyyy-MM-ddTHH:mm:ssZ"), Estado = a.Estado,
            MensajeError = a.MensajeError
        }).ToList());
    }

    private string RutaEstado(ArchivoPlano archivo) => Path.Combine(_storageDir, Path.GetFileName(archivo.NombreInterno) + ".resultado.json");

    public async Task<ContenidoPlano?> AbrirContenidoAsync(string archivoId)
    {
        var archivo = await _archivoPlanoRepo.ObtenerPorIdAsync(archivoId);
        if (archivo == null) return null;
        var ruta = Path.Combine(_storageDir, Path.GetFileName(archivo.NombreInterno));
        if (!File.Exists(ruta)) return null;
        var tipo = archivo.Extension.ToLowerInvariant() switch
        {
            ".png" => "image/png", ".jpg" or ".jpeg" => "image/jpeg", ".webp" => "image/webp",
            ".tif" or ".tiff" => "image/tiff", ".svg" => "image/svg+xml", ".pdf" => "application/pdf",
            _ => "application/octet-stream"
        };
        return new ContenidoPlano(File.OpenRead(ruta), archivo.NombreOriginal, tipo);
    }

    private async Task GuardarEstadoAsync(ArchivoPlano archivo, EstadoProcesamientoPlanoDto estado, CancellationToken token)
    {
        var destino = RutaEstado(archivo);
        var temporal = destino + $".{Guid.NewGuid():N}.tmp";
        try
        {
            var opciones = new JsonSerializerOptions { PropertyNamingPolicy = JsonNamingPolicy.CamelCase, WriteIndented = false };
            await using (var output = File.Create(temporal))
                await JsonSerializer.SerializeAsync(output, estado, opciones, cancellationToken: token);
            File.Move(temporal, destino, true);
        }
        finally { if (File.Exists(temporal)) File.Delete(temporal); }
    }

    public static (bool Valido, string Mensaje) ValidarFirmaBinaria(string extension, byte[] bytes, string rutaTemp = "")
    {
        if (bytes.Length < 4)
        {
            return (false, "El archivo no contiene suficientes bytes para validar su cabecera.");
        }

        switch (extension)
        {
            case ".dwg":
                // Los archivos DWG de AutoCAD inician siempre con 'AC10' (AC1015, AC1018, AC1021, AC1024, AC1027, AC1032)
                var strDwg = Encoding.ASCII.GetString(bytes.Take(6).ToArray());
                if (!strDwg.StartsWith("AC10"))
                {
                    return (false, "El archivo tiene extensión .dwg pero su firma binaria no coincide con un dibujo AutoCAD válido (esperado 'AC10').");
                }
                return (true, string.Empty);

            case ".dxf":
                var strDxf = Encoding.ASCII.GetString(bytes);
                bool esDxfTexto = strDxf.Contains("SECTION") || strDxf.Contains("HEADER") || Regex.IsMatch(strDxf.TrimStart(), @"^(?:0|999)\s*[\r\n]");
                bool esDxfBinario = strDxf.StartsWith("AutoCAD Binary DXF");
                if (!esDxfTexto && !esDxfBinario)
                {
                    return (false, "El archivo tiene extensión .dxf pero no presenta la cabecera estándar de AutoCAD DXF.");
                }
                return (true, string.Empty);

            case ".pdf":
                var strPdf = Encoding.ASCII.GetString(bytes.Take(5).ToArray());
                if (!strPdf.StartsWith("%PDF"))
                {
                    return (false, "El archivo tiene extensión .pdf pero no corresponde a un documento PDF válido.");
                }
                return (true, string.Empty);

            case ".png":
                if (bytes.Length < 8 || bytes[0] != 0x89 || bytes[1] != 0x50 || bytes[2] != 0x4E || bytes[3] != 0x47)
                {
                    return (false, "El archivo tiene extensión .png pero no es una imagen PNG válida.");
                }
                return (true, string.Empty);

            case ".jpg":
            case ".jpeg":
                if (bytes[0] != 0xFF || bytes[1] != 0xD8 || bytes[2] != 0xFF)
                {
                    return (false, "El archivo tiene extensión .jpg/.jpeg pero no es una imagen JPEG válida.");
                }
                return (true, string.Empty);

            case ".webp":
                var strRiff = Encoding.ASCII.GetString(bytes.Take(4).ToArray());
                if (bytes.Length < 12 || !strRiff.Equals("RIFF", StringComparison.OrdinalIgnoreCase) || Encoding.ASCII.GetString(bytes, 8, 4) != "WEBP")
                {
                    return (false, "El archivo no posee la firma de formato WebP.");
                }
                return (true, string.Empty);

            case ".tif":
            case ".tiff":
                bool littleTiff = bytes[0] == 0x49 && bytes[1] == 0x49 && bytes[2] == 0x2A && bytes[3] == 0x00;
                bool bigTiff = bytes[0] == 0x4D && bytes[1] == 0x4D && bytes[2] == 0x00 && bytes[3] == 0x2A;
                return littleTiff || bigTiff ? (true, string.Empty) : (false, "El archivo no tiene una firma TIFF válida.");

            case ".kmz":
            case ".zip":
                if (bytes[0] != 0x50 || bytes[1] != 0x4B) return (false, "El archivo comprimido no tiene una firma ZIP válida.");
                try
                {
                    using var zip = ZipFile.OpenRead(rutaTemp);
                    if (zip.Entries.Count > 1000 || zip.Entries.Sum(e => e.Length) > 250L * 1024 * 1024)
                        return (false, "El archivo comprimido excede los límites de componentes descomprimidos.");
                    var names = zip.Entries.Select(e => Path.GetFileName(e.FullName).ToLowerInvariant()).ToHashSet();
                    if (extension == ".kmz" && !names.Any(n => n.EndsWith(".kml"))) return (false, "El KMZ debe contener un archivo .kml válido.");
                    if (extension == ".zip" && !(names.Any(n => n.EndsWith(".shp")) && names.Any(n => n.EndsWith(".shx")) && names.Any(n => n.EndsWith(".dbf")) && names.Any(n => n.EndsWith(".prj"))))
                        return (false, "El ZIP debe contener los componentes .shp, .shx, .dbf y .prj del shapefile.");
                }
                catch { return (false, "El archivo comprimido está dañado o no se puede leer."); }
                return (true, string.Empty);

            case ".kml":
                try
                {
                    var kml = XDocument.Parse(rutaTemp.Length > 0 ? File.ReadAllText(rutaTemp) : Encoding.UTF8.GetString(bytes));
                    return kml.Root?.Name.LocalName == "kml" ? (true, string.Empty) : (false, "El archivo no contiene XML/KML válido.");
                }
                catch { return (false, "El archivo KML está dañado."); }

            case ".svg":
                var strSvg = (rutaTemp.Length > 0 ? File.ReadAllText(rutaTemp) : Encoding.UTF8.GetString(bytes)).ToLowerInvariant();
                // Protección contra XXE y Stored XSS en SVG
                if (strSvg.Contains("<!doctype") || strSvg.Contains("<!entity") || strSvg.Contains("<script") || strSvg.Contains("javascript:") ||
                    Regex.IsMatch(strSvg, @"\son[a-z]+\s*=") || Regex.IsMatch(strSvg, @"(?:href|src)\s*=\s*['""]\s*(?:https?:|data:|//)"))
                {
                    return (false, "El archivo SVG contiene directivas DTD/XML no permitidas o scripts potencialmente maliciosos.");
                }
                try
                {
                    if (XDocument.Parse(strSvg).Root?.Name.LocalName != "svg") return (false, "El XML no contiene un documento SVG.");
                }
                catch { return (false, "El SVG está dañado."); }
                if (!strSvg.Contains("<svg") && !strSvg.Contains("<?xml"))
                {
                    return (false, "El archivo no contiene etiquetas XML/SVG válidas.");
                }
                return (true, string.Empty);

            case ".geojson":
            case ".json":
                var strJson = Encoding.UTF8.GetString(bytes.Take(Math.Min(bytes.Length, 256)).ToArray()).TrimStart('\uFEFF', ' ', '\r', '\n', '\t');
                if (!strJson.StartsWith("{") && !strJson.StartsWith("["))
                {
                    return (false, "El archivo no posee una estructura JSON válida.");
                }
                return (true, string.Empty);

            case ".csv":
            case ".txt":
                var tabular = rutaTemp.Length > 0 ? File.ReadAllText(rutaTemp) : Encoding.UTF8.GetString(bytes);
                return tabular.Contains(',') || tabular.Contains(';') || tabular.Contains('\t')
                    ? (true, string.Empty) : (false, "El archivo de coordenadas no contiene separadores de columnas válidos.");

            default:
                return (false, $"La extensión '{extension}' no está admitida. Use DWG, DXF, GeoJSON, KML, KMZ, SHP ZIP, SVG, PDF, imágenes o CSV/TXT.");
        }
    }

    private static int ReadInt32Big(byte[] bytes, int offset) => System.Buffers.Binary.BinaryPrimitives.ReadInt32BigEndian(bytes.AsSpan(offset, 4));

    private static (int? Ancho, int? Alto) ObtenerDimensionesReferencia(string ruta, string extension)
    {
        if (extension.Equals(".svg", StringComparison.OrdinalIgnoreCase))
        {
            var svg = File.ReadAllText(ruta);
            var box = Regex.Match(svg, @"viewBox\s*=\s*['""]\s*[-0-9.]+[ ,]+[-0-9.]+[ ,]+([-0-9.]+)[ ,]+([-0-9.]+)", RegexOptions.IgnoreCase);
            if (box.Success && double.TryParse(box.Groups[1].Value, System.Globalization.NumberStyles.Float, System.Globalization.CultureInfo.InvariantCulture, out var sw) && double.TryParse(box.Groups[2].Value, System.Globalization.NumberStyles.Float, System.Globalization.CultureInfo.InvariantCulture, out var sh)) return ((int)sw, (int)sh);
        }
        var data = File.ReadAllBytes(ruta);
        if (extension.Equals(".png", StringComparison.OrdinalIgnoreCase) && data.Length >= 24) return (ReadInt32Big(data, 16), ReadInt32Big(data, 20));
        if (extension.Equals(".webp", StringComparison.OrdinalIgnoreCase) && data.Length >= 30 && data[12] == (byte)'V' && data[13] == (byte)'P' && data[14] == (byte)'8' && data[15] == (byte)'X')
            return (1 + data[24] + (data[25] << 8) + (data[26] << 16), 1 + data[27] + (data[28] << 8) + (data[29] << 16));
        if ((extension.Equals(".tif", StringComparison.OrdinalIgnoreCase) || extension.Equals(".tiff", StringComparison.OrdinalIgnoreCase)) && data.Length >= 8)
        {
            var little = data[0] == 0x49;
            uint U32(int o) => little ? BitConverter.ToUInt32(data, o) : (uint)ReadInt32Big(data, o);
            ushort U16(int o) => little ? BitConverter.ToUInt16(data, o) : (ushort)((data[o] << 8) | data[o + 1]);
            var ifd = (int)U32(4);
            if (ifd + 2 <= data.Length)
            {
                int? width = null, height = null; var count = U16(ifd);
                for (var i = 0; i < count; i++)
                {
                    var o = ifd + 2 + i * 12; if (o + 12 > data.Length) break;
                    var tag = U16(o); if (tag is not (256 or 257)) continue;
                    var type = U16(o + 2); var n = U32(o + 4); var value = n == 1 ? U32(o + 8) : U32((int)U32(o + 8));
                    if (type == 3 && n == 1) value = U16(o + 8);
                    if (tag == 256) width = (int)value; else height = (int)value;
                }
                if (width.HasValue && height.HasValue) return (width, height);
            }
        }
        if ((extension.Equals(".jpg", StringComparison.OrdinalIgnoreCase) || extension.Equals(".jpeg", StringComparison.OrdinalIgnoreCase)))
        {
            for (var i = 2; i + 9 < data.Length;)
            {
                if (data[i] != 0xFF) { i++; continue; }
                var marker = data[i + 1];
                if (marker is 0xC0 or 0xC1 or 0xC2 or 0xC3) return (data[i + 7] * 256 + data[i + 8], data[i + 5] * 256 + data[i + 6]);
                var length = data[i + 2] * 256 + data[i + 3]; if (length < 2) break; i += 2 + length;
            }
        }
        if (extension.Equals(".pdf", StringComparison.OrdinalIgnoreCase))
        {
            var match = Regex.Match(Encoding.ASCII.GetString(data), @"/MediaBox\s*\[\s*[-0-9.]+\s+[-0-9.]+\s+([-0-9.]+)\s+([-0-9.]+)");
            if (match.Success && double.TryParse(match.Groups[1].Value, System.Globalization.NumberStyles.Float, System.Globalization.CultureInfo.InvariantCulture, out var pw) && double.TryParse(match.Groups[2].Value, System.Globalization.NumberStyles.Float, System.Globalization.CultureInfo.InvariantCulture, out var ph)) return ((int)pw, (int)ph);
        }
        return (null, null);
    }

}
