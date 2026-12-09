using AppTerrenos.Entities;

namespace AppTerrenos.DAL.Interfaces;

public interface IAsesorRepository
{
    Task<IEnumerable<Asesor>> ListarTodosAsync();
    Task<Asesor?> ObtenerPorIdAsync(string id);
    Task<bool> InsertarAsync(Asesor asesor);
    Task<bool> ActualizarAsync(Asesor asesor);
    Task<bool> CambiarEstadoAsync(string id, bool activo);
    Task<bool> EliminarAsync(string id);
}
