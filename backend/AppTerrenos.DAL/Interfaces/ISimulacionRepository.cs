using System.Collections.Generic;
using System.Threading.Tasks;
using AppTerrenos.Entities;
using AppTerrenos.Entities.DTOs;

namespace AppTerrenos.DAL.Interfaces;

public interface ISimulacionRepository
{
    Task<IEnumerable<SimulacionCredito>> ListarAsync(FiltroSimulacionesDto? filtro = null);
    Task<SimulacionCredito?> ObtenerPorIdAsync(int id);
    Task<(int Id, string Codigo)> GuardarAsync(SimulacionCredito simulacion);
    Task<bool> EliminarAsync(int id);
}
