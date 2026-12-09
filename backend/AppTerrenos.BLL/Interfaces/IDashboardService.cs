using AppTerrenos.Entities.Common;
using AppTerrenos.Entities.DTOs;

namespace AppTerrenos.BLL.Interfaces;

public interface IDashboardService
{
    Task<ApiResponse<DashboardResumenDto>> ObtenerResumenAsync();
}
