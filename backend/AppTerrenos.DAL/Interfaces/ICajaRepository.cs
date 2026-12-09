using AppTerrenos.Entities;

namespace AppTerrenos.DAL.Interfaces;

public interface ICajaRepository
{
    Task EnsureTableExistsAsync();
    Task<IEnumerable<Caja>> ListarHistorialAsync();
    Task<Caja?> ObtenerPorIdAsync(int id);
    Task<Caja?> ObtenerCajaAbiertaAsync();
    Task<int> AbrirCajaAsync(Caja caja);
    Task<bool> CerrarCajaAsync(Caja caja);
    Task<bool> EliminarAsync(int id);
}
