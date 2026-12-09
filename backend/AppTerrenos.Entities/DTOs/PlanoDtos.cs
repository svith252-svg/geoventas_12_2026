using System.Text.Json;

namespace AppTerrenos.Entities.DTOs;

public class ArchivoPlanoDto
{
    public string Id { get; set; } = string.Empty;
    public string? ProyectoId { get; set; }
    public string NombreOriginal { get; set; } = string.Empty;
    public string NombreInterno { get; set; } = string.Empty;
    public string Extension { get; set; } = string.Empty;
    public long TamanioBytes { get; set; }
    public string HashSha256 { get; set; } = string.Empty;
    public string? UsuarioSubio { get; set; }
    public string FechaSubida { get; set; } = string.Empty;
    public string Estado { get; set; } = "Pendiente"; // 'Pendiente', 'Procesando', 'Completado', 'Error'
    public string? MensajeError { get; set; }
    public bool YaExistia { get; set; } = false;
}

public class ProcesarPlanoRequestDto
{
    public double ToleranciaMetros { get; set; } = 0.05;
    public string? CapaManzanas { get; set; }
    public string? CapaLotes { get; set; }
    public string? CapaTextos { get; set; }
    public string? CapaVias { get; set; }
    public bool ForzarReemplazo { get; set; } = false;
    public string? SistemaCoordenadas { get; set; }
    public double? FactorConversionMetros { get; set; }
}

public class EstadoProcesamientoPlanoDto
{
    public string ArchivoId { get; set; } = string.Empty;
    public string Estado { get; set; } = "Pendiente"; // 'Pendiente', 'Procesando', 'Completado', 'Error'
    public int ProgresoPorcentaje { get; set; }
    public string EtapaActual { get; set; } = string.Empty;
    public string? MensajeError { get; set; }
    public ResultadoProcesamientoPlanoDto? Resultado { get; set; }
}

public class Punto2DDto
{
    public double X { get; set; }
    public double Y { get; set; }
    public double Z { get; set; }
    public double Bulge { get; set; }
}

public class ManzanaDetectadaDto
{
    public string Nombre { get; set; } = string.Empty;
    public int TotalLotes { get; set; }
    public double AreaM2 { get; set; }
    public double PerimetroM { get; set; }
    public double CentroideX { get; set; }
    public double CentroideY { get; set; }
    public List<Punto2DDto> Vertices { get; set; } = new();
    public List<Punto2DDto>? VerticesOriginales { get; set; }
}

public class LoteDetectadoDto
{
    public bool PrecioDefinido { get; set; }
    public List<PartePlanoDto> Partes { get; set; } = new();
    public string? ArchivoId { get; set; }
    public string Numero { get; set; } = string.Empty;
    public string ManzanaNombre { get; set; } = string.Empty;
    public double AreaM2 { get; set; }
    public double PerimetroM { get; set; }
    public double CentroideX { get; set; }
    public double CentroideY { get; set; }
    public string Estado { get; set; } = "Disponible";
    public decimal PrecioSoles { get; set; }
    public List<Punto2DDto> Vertices { get; set; } = new();
    public List<Punto2DDto>? VerticesOriginales { get; set; }
    public List<List<Punto2DDto>> Huecos { get; set; } = new();
    public double? AreaDeclaradaM2 { get; set; }
    public bool IdentificacionInferida { get; set; }
    public Dictionary<string, JsonElement>? PropiedadesOriginales { get; set; }
    public List<List<Punto2DDto>>? AnillosOriginales { get; set; }
}

public class ViaDetectadaDto
{
    public string Nombre { get; set; } = string.Empty;
    public List<Punto2DDto> Puntos { get; set; } = new();
}

public class ResultadoProcesamientoPlanoDto
{
    public bool RequiereConfirmacionEscala { get; set; }
    public bool RequiereSeleccionCapas { get; set; }
    public string ArchivoId { get; set; } = string.Empty;
    public int? AnchoPixeles { get; set; }
    public int? AltoPixeles { get; set; }
    public string UnidadDibujo { get; set; } = "Metros";
    public double FactorConversionMetros { get; set; } = 1.0;
    public string SistemaCoordenadas { get; set; } = "Local"; // 'Local', 'UTM_17S', 'UTM_18S', 'UTM_19S'
    public List<string> CapasDisponibles { get; set; } = new();
    public string CapaManzanasSeleccionada { get; set; } = string.Empty;
    public string CapaLotesSeleccionada { get; set; } = string.Empty;
    public string CapaTextosSeleccionada { get; set; } = string.Empty;
    public string CapaViasSeleccionada { get; set; } = string.Empty;
    public int TotalManzanas { get; set; }
    public int TotalLotes { get; set; }
    public int TotalTextos { get; set; }
    public int ElementosDescartados { get; set; }
    public double AreaTotalM2 { get; set; }
    public List<string> Advertencias { get; set; } = new();
    public List<ManzanaDetectadaDto> Manzanas { get; set; } = new();
    public List<LoteDetectadoDto> Lotes { get; set; } = new();
    public List<ViaDetectadaDto> Vias { get; set; } = new();
    public GeoJsonFeatureCollectionDto? GeoJson { get; set; }
}

public class GeoJsonFeatureCollectionDto
{
    public string Type { get; set; } = "FeatureCollection";
    public List<GeoJsonFeatureDto> Features { get; set; } = new();
    public Dictionary<string, object> Properties { get; set; } = new();
}

public class GeoJsonFeatureDto
{
    public string Type { get; set; } = "Feature";
    public GeoJsonGeometryDto Geometry { get; set; } = new();
    public Dictionary<string, object?> Properties { get; set; } = new();
}

public class GeoJsonGeometryDto
{
    public string Type { get; set; } = "Polygon"; // 'Polygon', 'LineString', 'Point'
    public object Coordinates { get; set; } = new List<List<List<double>>>();
}

public class ImportarManzanaItemDto
{
    public string Nombre { get; set; } = string.Empty;
    public int TotalLotes { get; set; }
}

public class ImportarLoteItemDto
{
    public string SistemaCoordenadas { get; set; } = "Local";
    public List<PartePlanoDto> Partes { get; set; } = new();
    public string? ArchivoId { get; set; }
    public string Numero { get; set; } = string.Empty;
    public string ManzanaNombre { get; set; } = string.Empty;
    public decimal AreaM2 { get; set; }
    public decimal PrecioSoles { get; set; }
    public string Estado { get; set; } = "Disponible";
    public double CoordX { get; set; }
    public double CoordY { get; set; }
    public double CentroideX { get => CoordX; set => CoordX = value; }
    public double CentroideY { get => CoordY; set => CoordY = value; }
    public double PerimetroM { get; set; }
    public List<Punto2DDto>? Vertices { get; set; }
    public List<Punto2DDto>? VerticesOriginales { get; set; }
    public List<List<Punto2DDto>> Huecos { get; set; } = new();
    public double? AreaDeclaradaM2 { get; set; }
    public Dictionary<string, JsonElement>? PropiedadesOriginales { get; set; }
    public List<List<Punto2DDto>>? AnillosOriginales { get; set; }
}

public class PartePlanoDto
{
    public List<Punto2DDto> Vertices { get; set; } = new();
    public List<List<Punto2DDto>> Huecos { get; set; } = new();
    public List<List<Punto2DDto>>? AnillosOriginales { get; set; }
}

public class ConfirmarImportacionRequestDto
{
    public List<string> ArchivoIds { get; set; } = new();
    public string? ProyectoId { get; set; }
    public string TituloProyecto { get; set; } = string.Empty;
    public string UbicacionProyecto { get; set; } = string.Empty;
    public string? DescripcionProyecto { get; set; }
    public string? RangoPrecioProyecto { get; set; }
    public string PoliticaColision { get; set; } = "actualizar_disponibles"; // 'omitir', 'actualizar_disponibles', 'error'
    public List<ImportarManzanaItemDto> Manzanas { get; set; } = new();
    public List<ImportarLoteItemDto> Lotes { get; set; } = new();
}

public class ResultadoImportacionFinalDto
{
    public string ProyectoId { get; set; } = string.Empty;
    public string TituloProyecto { get; set; } = string.Empty;
    public int TotalManzanasCreadas { get; set; }
    public int TotalLotesCreados { get; set; }
    public int TotalLotesActualizados { get; set; }
    public int TotalLotesOmitidos { get; set; }
    public double AreaTotalM2 { get; set; }
    public string Mensaje { get; set; } = string.Empty;
}
