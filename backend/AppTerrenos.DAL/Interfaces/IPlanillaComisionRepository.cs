using AppTerrenos.Entities;
using AppTerrenos.Entities.DTOs;

namespace AppTerrenos.DAL.Interfaces;

public interface IPlanillaComisionRepository
{
    Task EnsureTableExistsAsync();
    Task<IEnumerable<PlanillaComision>> ListarTodosAsync(string? proyectoId = null, string? asesorId = null, string? estado = null);
    Task<PlanillaComision?> ObtenerPorIdAsync(int id);
    Task<PlanillaComision> InsertarAsync(PlanillaComision item);
    Task<bool> ActualizarAsync(PlanillaComision item);
    Task<bool> EliminarLogicoAsync(int id, string? usuarioElimino = null);
    Task<PlanillaComisionResumenDto> ObtenerResumenAsync();
}
