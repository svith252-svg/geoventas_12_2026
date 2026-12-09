using AppTerrenos.BLL.Interfaces;
using AppTerrenos.DAL.Interfaces;
using AppTerrenos.Entities.Common;
using AppTerrenos.Entities.DTOs;

namespace AppTerrenos.BLL.Services;

public class DashboardService : IDashboardService
{
    private readonly IDashboardRepository _dashboardRepository;

    public DashboardService(IDashboardRepository dashboardRepository)
    {
        _dashboardRepository = dashboardRepository;
    }

    public async Task<ApiResponse<DashboardResumenDto>> ObtenerResumenAsync()
    {
        try
        {
            var resumen = await _dashboardRepository.ObtenerResumenAsync();
            return ApiResponse<DashboardResumenDto>.Ok(resumen, "Resumen del dashboard obtenido correctamente.");
        }
        catch (Exception ex)
        {
            return ApiResponse<DashboardResumenDto>.Fail($"Error al obtener métricas del dashboard: {ex.Message}");
        }
    }
}
