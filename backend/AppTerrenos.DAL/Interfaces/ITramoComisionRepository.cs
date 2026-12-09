using AppTerrenos.Entities;

namespace AppTerrenos.DAL.Interfaces;

public interface ITramoComisionRepository
{
    Task EnsureTableExistsAsync();
    Task<IEnumerable<TramoComision>> ListarTodosAsync(string? proyectoId = null, string? asesorId = null);
    Task<TramoComision?> ObtenerPorIdAsync(int id);
    Task<TramoComision?> ObtenerTramoParaMontoAsync(decimal monto, string? proyectoId = null, string? asesorId = null);
    Task<TramoComision> InsertarAsync(TramoComision tramo);
    Task<bool> ActualizarAsync(TramoComision tramo);
    Task<bool> EliminarLogicoAsync(int id);
}
