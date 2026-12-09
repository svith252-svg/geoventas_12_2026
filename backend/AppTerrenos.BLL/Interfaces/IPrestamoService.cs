using AppTerrenos.Entities.Common;
using AppTerrenos.Entities.DTOs;

namespace AppTerrenos.BLL.Interfaces;

public interface IPrestamoService
{
    Task<ApiResponse<IEnumerable<PrestamoResponseDto>>> ListarPrestamosAsync();
    Task<ApiResponse<PrestamoResponseDto>> ObtenerPrestamoPorIdAsync(int id);
    Task<ApiResponse<PrestamoResponseDto>> CrearPrestamoAsync(PrestamoCreateDto dto, string? usuarioOperador = null, string? rol = null, string? ipAddress = null);
    Task<ApiResponse<PrestamoResponseDto>> ActualizarPrestamoAsync(int id, PrestamoUpdateDto dto, string? usuarioOperador = null, string? rol = null, string? ipAddress = null);
    Task<ApiResponse<bool>> EliminarPrestamoAsync(int id, string? usuarioOperador = null, string? rol = null, string? ipAddress = null);
    Task<ApiResponse<IEnumerable<PrestamoPagoDto>>> ListarPagosAsync(int prestamoId);
    Task<ApiResponse<PrestamoPagoDto>> RegistrarPagoAsync(int prestamoId, RegistrarPrestamoPagoDto dto, string? usuarioOperador = null, string? ipAddress = null);
    Task<ApiResponse<bool>> EliminarPagoAsync(int prestamoId, int pagoId, string? usuarioOperador = null, string? ipAddress = null);
    Task<ApiResponse<bool>> ToggleCanceladoAsync(int prestamoId, bool cancelado, string? usuarioOperador = null, string? ipAddress = null);
}
