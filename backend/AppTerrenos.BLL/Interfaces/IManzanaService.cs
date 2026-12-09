using AppTerrenos.Entities;
using AppTerrenos.Entities.Common;
using AppTerrenos.Entities.DTOs;

namespace AppTerrenos.BLL.Interfaces;

public interface IManzanaService
{
    Task<ApiResponse<IEnumerable<Manzana>>> ListarPorProyectoAsync(string proyectoId);
    Task<ApiResponse<Manzana>> CrearManzanaAsync(CrearManzanaDto dto);
    Task<ApiResponse<bool>> ActualizarManzanaAsync(string id, ActualizarManzanaDto dto);
    Task<ApiResponse<bool>> EliminarManzanaAsync(string id);
}
