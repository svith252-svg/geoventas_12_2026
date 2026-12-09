using System.Text.Json;
using AppTerrenos.BLL.Interfaces;
using AppTerrenos.DAL.Interfaces;
using AppTerrenos.Entities;

namespace AppTerrenos.BLL.Services;

public class AuditoriaService : IAuditoriaService
{
    private readonly IAuditoriaRepository _auditoriaRepository;

    public AuditoriaService(IAuditoriaRepository auditoriaRepository)
    {
        _auditoriaRepository = auditoriaRepository;
    }

    public async Task RegistrarOperacionFinancieraAsync(
        string entidad,
        string entidadId,
        string accion,
        string usuario,
        string rol,
        string? ipAddress,
        object? valoresAntes = null,
        object? valoresDespues = null)
    {
        try
        {
            var antesJson = valoresAntes != null ? JsonSerializer.Serialize(valoresAntes) : null;
            var despuesJson = valoresDespues != null ? JsonSerializer.Serialize(valoresDespues) : null;

            var log = new AuditoriaFinanciera
            {
                Entidad = entidad,
                EntidadId = entidadId,
                Accion = accion,
                Usuario = string.IsNullOrWhiteSpace(usuario) ? "Sistema" : usuario,
                Rol = string.IsNullOrWhiteSpace(rol) ? "Sistema" : rol,
                IpAddress = ipAddress,
                ValoresAntesJson = antesJson,
                ValoresDespuesJson = despuesJson,
                Fecha = DateTime.UtcNow
            };

            await _auditoriaRepository.RegistrarAsync(log);
        }
        catch (Exception ex)
        {
            Console.WriteLine($"[ERROR AuditoriaService.RegistrarOperacionFinancieraAsync]: {ex.Message}");
        }
    }

    public async Task<IEnumerable<AuditoriaFinanciera>> ListarHistorialAsync(string entidad, string entidadId)
    {
        try
        {
            return await _auditoriaRepository.ListarPorEntidadAsync(entidad, entidadId);
        }
        catch (Exception ex)
        {
            Console.WriteLine($"[ERROR AuditoriaService.ListarHistorialAsync]: {ex.Message}");
            return Enumerable.Empty<AuditoriaFinanciera>();
        }
    }
}
