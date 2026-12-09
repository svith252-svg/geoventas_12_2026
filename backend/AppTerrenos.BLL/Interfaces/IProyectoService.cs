using AppTerrenos.Entities;
using AppTerrenos.Entities.Common;
using AppTerrenos.Entities.DTOs;

namespace AppTerrenos.BLL.Interfaces;

public interface IProyectoService
{
    Task<ApiResponse<IEnumerable<Proyecto>>> ListarProyectosAsync();
    Task<ApiResponse<Proyecto>> ObtenerProyectoPorIdAsync(string id);
    Task<ApiResponse<Proyecto>> CrearProyectoAsync(CrearProyectoDto dto);
    Task<ApiResponse<bool>> ActualizarProyectoAsync(string id, ActualizarProyectoDto dto);
    Task<ApiResponse<bool>> EliminarProyectoAsync(string id);
}
