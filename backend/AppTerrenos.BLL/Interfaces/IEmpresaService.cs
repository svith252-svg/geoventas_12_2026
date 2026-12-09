using AppTerrenos.Entities;
using AppTerrenos.Entities.Common;
using AppTerrenos.Entities.DTOs;

namespace AppTerrenos.BLL.Interfaces;

public interface IEmpresaService
{
    Task<ApiResponse<IEnumerable<Empresa>>> ListarEmpresasAsync();
    Task<ApiResponse<Empresa>> ObtenerEmpresaPorIdAsync(int id);
    Task<ApiResponse<Empresa>> ObtenerEmpresaPrincipalAsync();
    Task<ApiResponse<Empresa>> CrearEmpresaAsync(CrearEmpresaDto dto);
    Task<ApiResponse<Empresa>> ActualizarEmpresaAsync(int id, ActualizarEmpresaDto dto);
    Task<ApiResponse<bool>> EliminarEmpresaAsync(int id);
}
