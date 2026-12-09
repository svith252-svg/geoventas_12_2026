using AppTerrenos.Entities;
using AppTerrenos.Entities.Common;
using AppTerrenos.Entities.DTOs;

namespace AppTerrenos.BLL.Interfaces;

public interface IEgresoService
{
    Task<ApiResponse<IEnumerable<Egreso>>> ListarEgresosAsync();
    Task<ApiResponse<Egreso>> ObtenerEgresoPorIdAsync(int id);
    Task<ApiResponse<Egreso>> RegistrarEgresoAsync(RegistrarEgresoDto dto, string? usuarioOperador = null, string? rol = null, string? ipAddress = null);
    Task<ApiResponse<bool>> EliminarEgresoAsync(int id, string? usuarioOperador = null, string? rol = null, string? ipAddress = null);
}
