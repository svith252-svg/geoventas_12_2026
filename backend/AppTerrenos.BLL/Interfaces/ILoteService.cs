using AppTerrenos.Entities;
using AppTerrenos.Entities.Common;
using AppTerrenos.Entities.DTOs;

namespace AppTerrenos.BLL.Interfaces;

public interface ILoteService
{
    Task<ApiResponse<IEnumerable<Lote>>> ListarLotesPorProyectoAsync(string proyectoId);
    Task<ApiResponse<Lote>> ObtenerLotePorIdAsync(string id);
    Task<ApiResponse<Lote>> CrearLoteAsync(CrearLoteDto dto);
    Task<ApiResponse<bool>> ActualizarLoteAsync(string id, ActualizarLoteDto dto);
    Task<ApiResponse<bool>> ActualizarEstadoLoteAsync(string id, ActualizarEstadoLoteDto dto);
    Task<ApiResponse<bool>> EliminarLoteAsync(string id);
    Task<ApiResponse<IEnumerable<ReporteLoteImpresionDto>>> ObtenerReporteImpresionAsync(string? proyectoId, string? manzanaId, string? estado);
}
