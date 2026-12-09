using AppTerrenos.Entities;

namespace AppTerrenos.DAL.Interfaces;

public interface IArchivoPlanoRepository
{
    Task<bool> InsertarAsync(ArchivoPlano archivo);
    Task<bool> ActualizarEstadoAsync(string id, string estado, string? mensajeError);
    Task<ArchivoPlano?> ObtenerPorIdAsync(string id);
    Task<ArchivoPlano?> BuscarPorHashProyectoAsync(string hashSha256, string? proyectoId);
    Task<IEnumerable<ArchivoPlano>> ListarPorProyectoAsync(string proyectoId);
}
