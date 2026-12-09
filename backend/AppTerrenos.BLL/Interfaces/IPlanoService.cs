using AppTerrenos.Entities.Common;
using AppTerrenos.Entities.DTOs;

namespace AppTerrenos.BLL.Interfaces;

public interface IPlanoService
{
    Task<ContenidoPlano?> AbrirContenidoAsync(string archivoId);
    Task<ApiResponse<ArchivoPlanoDto>> SubirArchivoAsync(
        Stream stream, 
        string nombreOriginal, 
        long tamanioBytes, 
        string? usuarioSubio, 
        string? proyectoId);

    Task<ApiResponse<ResultadoProcesamientoPlanoDto>> ProcesarPlanoAsync(
        string archivoId, 
        ProcesarPlanoRequestDto request, 
        CancellationToken cancellationToken = default);

    Task<ApiResponse<EstadoProcesamientoPlanoDto>> ObtenerEstadoAsync(string archivoId);

    Task<ApiResponse<ResultadoImportacionFinalDto>> ConfirmarImportacionAsync(
        string archivoId, 
        ConfirmarImportacionRequestDto request);

    Task<ApiResponse<ArchivoPlanoDto>> ObtenerArchivoAsync(string archivoId);

    Task<ApiResponse<List<ArchivoPlanoDto>>> ListarPorProyectoAsync(string proyectoId);

    Task<ApiResponse<GeoJsonFeatureCollectionDto>> ObtenerGeoJsonAsync(string archivoId);
}

public record ContenidoPlano(Stream Archivo, string Nombre, string Tipo);
