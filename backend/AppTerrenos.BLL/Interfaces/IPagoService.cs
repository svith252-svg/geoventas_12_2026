using AppTerrenos.Entities;
using AppTerrenos.Entities.Common;
using AppTerrenos.Entities.DTOs;

namespace AppTerrenos.BLL.Interfaces;

public interface IPagoService
{
    Task<ApiResponse<IEnumerable<Pago>>> ListarPagosAsync();
    Task<ApiResponse<Pago>> ObtenerPagoPorIdAsync(string id);
    Task<ApiResponse<Pago>> RegistrarPagoAsync(RegistrarPagoDto dto, string? usuarioOperador = null, string? rol = null, string? ipAddress = null);
    Task<ApiResponse<Pago>> ActualizarPagoAsync(string id, RegistrarPagoDto dto, string? usuarioOperador = null, string? rol = null, string? ipAddress = null);
}
