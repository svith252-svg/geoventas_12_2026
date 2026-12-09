using AppTerrenos.Entities.DTOs;

namespace AppTerrenos.DAL.Interfaces;

public interface IDashboardRepository
{
    Task<DashboardResumenDto> ObtenerResumenAsync();
}
