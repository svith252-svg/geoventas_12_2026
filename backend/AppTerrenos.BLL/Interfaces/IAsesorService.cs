using AppTerrenos.Entities;
using AppTerrenos.Entities.Common;
using AppTerrenos.Entities.DTOs;

namespace AppTerrenos.BLL.Interfaces;

public interface IAsesorService
{
    Task<ApiResponse<IEnumerable<Asesor>>> ListarAsesoresAsync();
    Task<ApiResponse<Asesor>> ObtenerAsesorPorIdAsync(string id);
    Task<ApiResponse<Asesor>> CrearAsesorAsync(CrearAsesorDto dto);
    Task<ApiResponse<Asesor>> ActualizarAsesorAsync(string id, ActualizarAsesorDto dto);
    Task<ApiResponse<bool>> CambiarEstadoAsesorAsync(string id, CambiarEstadoAsesorDto dto);
    Task<ApiResponse<bool>> EliminarAsesorAsync(string id);
}
