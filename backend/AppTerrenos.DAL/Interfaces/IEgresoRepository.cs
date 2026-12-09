using AppTerrenos.Entities;

namespace AppTerrenos.DAL.Interfaces;

public interface IEgresoRepository
{
    Task EnsureTableExistsAsync();
    Task<IEnumerable<Egreso>> ListarTodosAsync();
    Task<Egreso?> ObtenerPorIdAsync(int id);
    Task<int> CrearAsync(Egreso egreso);
    Task<bool> EliminarAsync(int id);
}
