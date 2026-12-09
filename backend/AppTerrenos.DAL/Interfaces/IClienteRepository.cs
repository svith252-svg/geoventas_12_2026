using AppTerrenos.Entities;

namespace AppTerrenos.DAL.Interfaces;

public interface IClienteRepository
{
    Task<IEnumerable<Cliente>> ListarTodosAsync(string? asesorId = null);
    Task<Cliente?> ObtenerPorIdAsync(string id);
    Task<bool> InsertarAsync(Cliente cliente);
    Task<bool> ActualizarAsync(Cliente cliente);
    Task<bool> EliminarAsync(string id);
}
