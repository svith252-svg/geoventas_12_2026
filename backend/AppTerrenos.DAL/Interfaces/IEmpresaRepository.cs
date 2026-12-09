using AppTerrenos.Entities;

namespace AppTerrenos.DAL.Interfaces;

public interface IEmpresaRepository
{
    Task EnsureTableExistsAsync();
    Task<IEnumerable<Empresa>> ListarTodosAsync();
    Task<Empresa?> ObtenerPorIdAsync(int id);
    Task<Empresa?> ObtenerPrincipalAsync();
    Task<int> CrearAsync(Empresa empresa);
    Task<bool> ActualizarAsync(Empresa empresa);
    Task<bool> EliminarAsync(int id);
}
