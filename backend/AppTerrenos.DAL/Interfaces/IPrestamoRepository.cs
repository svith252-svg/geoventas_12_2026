using AppTerrenos.Entities;

namespace AppTerrenos.DAL.Interfaces;

public interface IPrestamoRepository
{
    Task EnsureTableExistsAsync();
    Task<IEnumerable<Prestamo>> ListarTodosAsync();
    Task<Prestamo?> ObtenerPorIdAsync(int id);
    Task<int> CrearAsync(Prestamo prestamo);
    Task<bool> ActualizarAsync(Prestamo prestamo);
    Task<bool> EliminarAsync(int id);
    Task<IEnumerable<PrestamoPago>> ListarPagosPorPrestamoIdAsync(int prestamoId);
    Task<int> RegistrarPagoAsync(PrestamoPago pago);
    Task<bool> EliminarPagoAsync(int pagoId);
    Task<bool> ToggleCanceladoAsync(int prestamoId, bool cancelado);
}
