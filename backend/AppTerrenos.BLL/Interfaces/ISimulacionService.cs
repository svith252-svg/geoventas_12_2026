using System.Collections.Generic;
using System.Threading.Tasks;
using AppTerrenos.Entities;
using AppTerrenos.Entities.Common;
using AppTerrenos.Entities.DTOs;

namespace AppTerrenos.BLL.Interfaces;

public interface ISimulacionService
{
    Task<ApiResponse<IEnumerable<SimulacionCredito>>> ListarSimulacionesAsync(FiltroSimulacionesDto? filtro = null);
    Task<ApiResponse<SimulacionCredito>> ObtenerSimulacionPorIdAsync(int id);
    Task<ApiResponse<SimulacionCredito>> GuardarSimulacionAsync(RegistrarSimulacionDto dto, string? usuarioOperador = null, string? ipAddress = null);
    Task<ApiResponse<bool>> EliminarSimulacionAsync(int id, string? usuarioOperador = null, string? ipAddress = null);
}
