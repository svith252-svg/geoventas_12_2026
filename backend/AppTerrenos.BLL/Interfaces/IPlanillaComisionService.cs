using AppTerrenos.Entities;
using AppTerrenos.Entities.Common;
using AppTerrenos.Entities.DTOs;

namespace AppTerrenos.BLL.Interfaces;

public interface IPlanillaComisionService
{
    Task<ApiResponse<IEnumerable<PlanillaComision>>> ListarTodosAsync(string? proyectoId = null, string? asesorId = null, string? estado = null);
    Task<ApiResponse<PlanillaComision>> ObtenerPorIdAsync(int id);
    Task<ApiResponse<PlanillaComision>> RegistrarAsync(RegistrarPlanillaComisionDto dto, string? usuarioOperador = null, string? ipAddress = null);
    Task<ApiResponse<PlanillaComision>> ActualizarAsync(ActualizarPlanillaComisionDto dto, string? usuarioOperador = null, string? ipAddress = null);
    Task<ApiResponse<bool>> EliminarLogicoAsync(int id, string? usuarioOperador = null, string? ipAddress = null);
    Task<ApiResponse<PlanillaComisionResumenDto>> ObtenerResumenAsync();
}
