using AppTerrenos.Entities;

namespace AppTerrenos.DAL.Interfaces;

public interface IAuditoriaRepository
{
    Task EnsureTableExistsAsync();
    Task RegistrarAsync(AuditoriaFinanciera auditoria);
    Task<IEnumerable<AuditoriaFinanciera>> ListarPorEntidadAsync(string entidad, string entidadId);
}
