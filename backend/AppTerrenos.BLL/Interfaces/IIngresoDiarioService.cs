using AppTerrenos.Entities.Common;
using AppTerrenos.Entities.DTOs;

namespace AppTerrenos.BLL.Interfaces;

public interface IIngresoDiarioService
{
    Task<ApiResponse<IngresoDiarioResponseDto>> CrearAsync(IngresoDiarioRequestDto dto, string usuario, CancellationToken ct = default);

    Task<ApiResponse<IngresoDiarioResponseDto>> ActualizarAsync(int id, IngresoDiarioRequestDto dto, string usuario, CancellationToken ct = default);

    Task<ApiResponse<bool>> EliminarAsync(int id, string usuario, string? motivo, CancellationToken ct = default);

    Task<ApiResponse<IngresoDiarioResponseDto>> ObtenerPorIdAsync(int id, CancellationToken ct = default);

    Task<ApiResponse<IngresoDiarioPaginadoDto>> ListarAsync(IngresoDiarioFiltroDto filtro, CancellationToken ct = default);

    Task<ApiResponse<IngresoDiarioTotalesDto>> ObtenerTotalesAsync(string? fecha = null, string? proyectoId = null, CancellationToken ct = default);

    Task<byte[]> ExportarExcelAsync(IngresoDiarioFiltroDto filtro, CancellationToken ct = default);

    Task<byte[]> ExportarPdfAsync(IngresoDiarioFiltroDto filtro, CancellationToken ct = default);
}
