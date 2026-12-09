using AppTerrenos.Entities;
using AppTerrenos.Entities.Common;
using AppTerrenos.Entities.DTOs;

namespace AppTerrenos.BLL.Interfaces;

public interface ITramoComisionService
{
    Task<ApiResponse<IEnumerable<TramoComision>>> ListarTodosAsync(string? proyectoId = null, string? asesorId = null);
    Task<ApiResponse<TramoComision>> ObtenerPorIdAsync(int id);
    Task<ApiResponse<CalcularComisionResponseDto>> CalcularComisionAsync(CalcularComisionRequestDto dto);
    Task<ApiResponse<TramoComision>> RegistrarAsync(RegistrarTramoComisionDto dto);
    Task<ApiResponse<TramoComision>> ActualizarAsync(ActualizarTramoComisionDto dto);
    Task<ApiResponse<bool>> EliminarLogicoAsync(int id);
}
