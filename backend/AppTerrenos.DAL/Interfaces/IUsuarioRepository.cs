using AppTerrenos.Entities;

namespace AppTerrenos.DAL.Interfaces;

public interface IUsuarioRepository
{
    Task EnsureTableExistsAsync();
    Task<IEnumerable<Usuario>> ListarTodosAsync();
    Task<Usuario?> ObtenerPorIdAsync(int usuarioId);
    Task<Usuario?> ObtenerPorCorreoAsync(string correo);
    Task<int> CrearAsync(Usuario usuario);
    Task<bool> ActualizarAsync(Usuario usuario);
    Task<bool> EliminarAsync(int usuarioId);
}
