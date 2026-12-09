using AppTerrenos.Entities;
using AppTerrenos.Entities.Common;
using AppTerrenos.Entities.DTOs;

namespace AppTerrenos.BLL.Interfaces;

public interface IClienteService
{
    Task<ApiResponse<IEnumerable<Cliente>>> ListarClientesAsync(string? asesorId = null, bool esAdmin = true);
    Task<ApiResponse<Cliente>> ObtenerClientePorIdAsync(string id, string? asesorId = null, bool esAdmin = true);
    Task<ApiResponse<Cliente>> RegistrarClienteAsync(RegistrarClienteDto dto, string? asesorId = null);
    Task<ApiResponse<bool>> ActualizarClienteAsync(string id, ActualizarClienteDto dto, string? asesorId = null, bool esAdmin = true);
    Task<ApiResponse<bool>> EliminarClienteAsync(string id, string? asesorId = null, bool esAdmin = true);
}
