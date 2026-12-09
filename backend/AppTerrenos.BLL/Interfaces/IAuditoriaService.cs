using AppTerrenos.Entities;

namespace AppTerrenos.BLL.Interfaces;

public interface IAuditoriaService
{
    Task RegistrarOperacionFinancieraAsync(
        string entidad,
        string entidadId,
        string accion,
        string usuario,
        string rol,
        string? ipAddress,
        object? valoresAntes = null,
        object? valoresDespues = null);

    Task<IEnumerable<AuditoriaFinanciera>> ListarHistorialAsync(string entidad, string entidadId);
}
