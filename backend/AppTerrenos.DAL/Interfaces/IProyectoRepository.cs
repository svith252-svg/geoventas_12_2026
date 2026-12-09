using AppTerrenos.Entities;

namespace AppTerrenos.DAL.Interfaces;

public interface IProyectoRepository
{
    Task<IEnumerable<Proyecto>> ListarTodosAsync();
    Task<Proyecto?> ObtenerPorIdAsync(string id);
    Task<bool> InsertarAsync(Proyecto proyecto);
    Task<bool> ActualizarAsync(Proyecto proyecto);
    Task<bool> EliminarAsync(string id);
}
