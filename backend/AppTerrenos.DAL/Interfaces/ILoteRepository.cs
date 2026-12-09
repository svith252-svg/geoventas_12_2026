using AppTerrenos.Entities;

namespace AppTerrenos.DAL.Interfaces;

public interface ILoteRepository
{
    Task<IEnumerable<Lote>> ListarPorProyectoAsync(string proyectoId);
    Task<Lote?> ObtenerPorIdAsync(string id);
    Task<bool> InsertarAsync(Lote lote);
    Task<bool> ActualizarAsync(Lote lote);
    Task<bool> ActualizarEstadoAsync(string id, string nuevoEstado);
    Task<bool> EliminarAsync(string id);
    Task<IEnumerable<AppTerrenos.Entities.DTOs.ReporteLoteImpresionDto>> ObtenerReporteImpresionAsync(string? proyectoId, string? manzanaId, string? estado);
}
