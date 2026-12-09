using AppTerrenos.Entities;

namespace AppTerrenos.DAL.Interfaces;

public interface IPagoRepository
{
    Task<IEnumerable<Pago>> ListarTodosAsync();
    Task<Pago?> ObtenerPorIdAsync(string id);
    Task<bool> RegistrarAsync(Pago pago);
    Task<bool> ActualizarAsync(Pago pago);
}
