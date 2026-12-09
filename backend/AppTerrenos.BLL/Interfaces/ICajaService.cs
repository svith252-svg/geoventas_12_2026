using AppTerrenos.Entities.Common;
using AppTerrenos.Entities.DTOs;

namespace AppTerrenos.BLL.Interfaces;

public interface ICajaService
{
    Task<ApiResponse<CajaResumenDto?>> ObtenerCajaActivaAsync();
    Task<ApiResponse<IEnumerable<CajaResumenDto>>> ListarHistorialAsync();
    Task<ApiResponse<CajaResumenDto>> ObtenerPorIdAsync(int id);
    Task<ApiResponse<CajaResumenDto>> AbrirCajaAsync(AperturaCajaDto dto, string? usuarioOperador = null, string? rol = null, string? ipAddress = null);
    Task<ApiResponse<CajaResumenDto>> CerrarCajaAsync(CierreCajaDto dto, string? usuarioOperador = null, string? rol = null, string? ipAddress = null);
    Task<ApiResponse<bool>> EliminarCajaAsync(int id, string? usuarioOperador = null, string? rol = null, string? ipAddress = null);
}
