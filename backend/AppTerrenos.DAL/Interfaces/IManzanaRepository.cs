using AppTerrenos.Entities;

namespace AppTerrenos.DAL.Interfaces;

public interface IManzanaRepository
{
    Task<IEnumerable<Manzana>> ListarPorProyectoAsync(string proyectoId);
    Task<bool> InsertarAsync(Manzana manzana);
    Task<bool> ActualizarAsync(Manzana manzana);
    Task<bool> EliminarAsync(string id);
}
