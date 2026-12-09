using System.Data;
using Microsoft.Extensions.Configuration;
using AppTerrenos.DAL.ApplicationBlocks;
using AppTerrenos.DAL.Interfaces;
using AppTerrenos.Entities.DTOs;

namespace AppTerrenos.DAL.Repositories;

public class DashboardRepository : IDashboardRepository
{
    private readonly string _connectionString;

    public DashboardRepository(IConfiguration configuration)
    {
        _connectionString = configuration.GetConnectionString("DefaultConnection") 
            ?? throw new InvalidOperationException("Cadena de conexión 'DefaultConnection' no encontrada.");
    }

    public async Task<DashboardResumenDto> ObtenerResumenAsync()
    {
        var resumen = new DashboardResumenDto();

        using var reader = await SqlHelper.ExecuteReaderAsync(
            _connectionString, 
            CommandType.StoredProcedure, 
            "dbo.sp_Dashboard_Resumen");

        if (await reader.ReadAsync())
        {
            resumen.TotalProyectos = Convert.ToInt32(reader["TotalProyectos"]);
            resumen.TotalLotes = Convert.ToInt32(reader["TotalLotes"]);
            resumen.LotesDisponibles = Convert.ToInt32(reader["LotesDisponibles"]);
            resumen.LotesReservados = Convert.ToInt32(reader["LotesReservados"]);
            resumen.LotesVendidos = Convert.ToInt32(reader["LotesVendidos"]);
            resumen.TotalClientes = Convert.ToInt32(reader["TotalClientes"]);
            resumen.TotalRecaudado = Convert.ToDecimal(reader["TotalRecaudado"]);
        }

        return resumen;
    }
}
