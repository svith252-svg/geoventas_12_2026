using AppTerrenos.BLL.Interfaces;
using AppTerrenos.DAL.Interfaces;
using AppTerrenos.Entities;
using AppTerrenos.Entities.Common;
using AppTerrenos.Entities.DTOs;

namespace AppTerrenos.BLL.Services;

public class ManzanaService : IManzanaService
{
    private readonly IManzanaRepository _manzanaRepository;
    private readonly ILoteRepository _loteRepository;

    public ManzanaService(IManzanaRepository manzanaRepository, ILoteRepository loteRepository)
    {
        _manzanaRepository = manzanaRepository;
        _loteRepository = loteRepository;
    }

    public async Task<ApiResponse<IEnumerable<Manzana>>> ListarPorProyectoAsync(string proyectoId)
    {
        try
        {
            if (string.IsNullOrWhiteSpace(proyectoId))
            {
                return ApiResponse<IEnumerable<Manzana>>.Fail("El ID del proyecto es obligatorio.");
            }

            var lista = await _manzanaRepository.ListarPorProyectoAsync(proyectoId);
            return ApiResponse<IEnumerable<Manzana>>.Ok(lista, "Manzanas obtenidas correctamente.");
        }
        catch (Exception ex)
        {
            return ApiResponse<IEnumerable<Manzana>>.Fail($"Error al obtener manzanas: {ex.Message}");
        }
    }

    public async Task<ApiResponse<Manzana>> CrearManzanaAsync(CrearManzanaDto dto)
    {
        try
        {
            if (string.IsNullOrWhiteSpace(dto.ProyectoId))
            {
                return ApiResponse<Manzana>.Fail("El ID del proyecto es obligatorio.");
            }

            if (string.IsNullOrWhiteSpace(dto.Nombre))
            {
                return ApiResponse<Manzana>.Fail("El nombre de la manzana es obligatorio.");
            }

            // The database column is VARCHAR(20); use a collision-resistant ID that fits it.
            var id = string.IsNullOrWhiteSpace(dto.Id) ? Guid.NewGuid().ToString("N")[..20] : dto.Id.Trim();

            var nueva = new Manzana
            {
                Id = id,
                ProyectoId = dto.ProyectoId,
                Nombre = dto.Nombre.Trim(),
                TotalLotes = dto.TotalLotes
            };

            bool insertado = await _manzanaRepository.InsertarAsync(nueva);
            if (!insertado)
            {
                return ApiResponse<Manzana>.Fail("No se pudo registrar la manzana.");
            }

            if (nueva.TotalLotes > 0)
            {
                await CrearLotesPredeterminadosAsync(nueva.ProyectoId, nueva.Id, nueva.Nombre, nueva.TotalLotes);
            }

            return ApiResponse<Manzana>.Ok(nueva, "Manzana creada exitosamente.");
        }
        catch (Exception ex)
        {
            return ApiResponse<Manzana>.Fail($"Error al registrar manzana: {ex.Message}");
        }
    }

    public async Task<ApiResponse<bool>> ActualizarManzanaAsync(string id, ActualizarManzanaDto dto)
    {
        try
        {
            if (string.IsNullOrWhiteSpace(id))
            {
                return ApiResponse<bool>.Fail("El ID de la manzana es obligatorio.");
            }

            var manzana = new Manzana
            {
                Id = id,
                Nombre = dto.Nombre.Trim(),
                TotalLotes = dto.TotalLotes
            };

            bool actualizado = await _manzanaRepository.ActualizarAsync(manzana);
            return actualizado 
                ? ApiResponse<bool>.Ok(true, "Manzana actualizada correctamente.") 
                : ApiResponse<bool>.Fail("No se pudo actualizar la manzana.");
        }
        catch (Exception ex)
        {
            return ApiResponse<bool>.Fail($"Error al actualizar manzana: {ex.Message}");
        }
    }

    public async Task<ApiResponse<bool>> EliminarManzanaAsync(string id)
    {
        try
        {
            if (string.IsNullOrWhiteSpace(id))
            {
                return ApiResponse<bool>.Fail("El ID de la manzana es obligatorio.");
            }

            bool eliminado = await _manzanaRepository.EliminarAsync(id);
            return eliminado 
                ? ApiResponse<bool>.Ok(true, "Manzana eliminada con éxito.") 
                : ApiResponse<bool>.Fail("No se pudo eliminar la manzana.");
        }
        catch (Exception ex)
        {
            return ApiResponse<bool>.Fail($"Error al eliminar manzana: {ex.Message}");
        }
    }

    private async Task CrearLotesPredeterminadosAsync(string proyectoId, string manzanaId, string nombreManzana, int cantidadLotes)
    {
        var prefijo = ObtenerPrefijoManzana(nombreManzana);

        for (int i = 1; i <= cantidadLotes; i++)
        {
            var loteId = Guid.NewGuid().ToString("N")[..20];
            var numeroLote = $"{prefijo}-{i:D2}";

            var nuevoLote = new Lote
            {
                Id = loteId,
                ProyectoId = proyectoId,
                ManzanaId = manzanaId,
                NombreManzana = nombreManzana,
                Numero = numeroLote,
                Area = 0,
                Precio = 0,
                Estado = "Disponible",
                Agua = true,
                Luz = true,
                Desague = true,
                Internet = true,
                FechaRegistro = DateTime.UtcNow
            };

            try
            {
                await _loteRepository.InsertarAsync(nuevoLote);
            }
            catch
            {
                // Silenciosamente continuar para asegurar que los demás lotes se creen
            }
        }
    }

    private static string ObtenerPrefijoManzana(string nombreManzana)
    {
        if (string.IsNullOrWhiteSpace(nombreManzana)) return "L";
        var clean = nombreManzana.Trim();
        var match = System.Text.RegularExpressions.Regex.Match(clean, @"(?i)(?:manzana|mz\.?|sector|etapa)?\s*([A-Za-z0-9]+)$");
        if (match.Success && !string.IsNullOrWhiteSpace(match.Groups[1].Value))
        {
            return match.Groups[1].Value.ToUpperInvariant();
        }
        return clean.Length <= 4 ? clean.ToUpperInvariant() : clean[..3].ToUpperInvariant();
    }
}
