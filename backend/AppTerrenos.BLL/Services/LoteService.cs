using AppTerrenos.BLL.Interfaces;
using AppTerrenos.DAL.Interfaces;
using AppTerrenos.Entities;
using AppTerrenos.Entities.Common;
using AppTerrenos.Entities.DTOs;

namespace AppTerrenos.BLL.Services;

public class LoteService : ILoteService
{
    private static readonly HashSet<string> EstadosValidos = new(StringComparer.OrdinalIgnoreCase)
    {
        "Disponible", "Reservado", "En Financiamiento", "Vendido", "Liberado", "Libre"
    };

    private readonly ILoteRepository _loteRepository;

    public LoteService(ILoteRepository loteRepository)
    {
        _loteRepository = loteRepository;
    }

    public async Task<ApiResponse<IEnumerable<Lote>>> ListarLotesPorProyectoAsync(string proyectoId)
    {
        try
        {
            if (string.IsNullOrWhiteSpace(proyectoId))
            {
                return ApiResponse<IEnumerable<Lote>>.Fail("El ID del proyecto es requerido.");
            }

            var lotes = await _loteRepository.ListarPorProyectoAsync(proyectoId);
            return ApiResponse<IEnumerable<Lote>>.Ok(lotes, $"Lotes del proyecto '{proyectoId}' obtenidos exitosamente.");
        }
        catch (Exception ex)
        {
            return ApiResponse<IEnumerable<Lote>>.Fail($"Error al listar lotes: {ex.Message}");
        }
    }

    public async Task<ApiResponse<Lote>> ObtenerLotePorIdAsync(string id)
    {
        try
        {
            if (string.IsNullOrWhiteSpace(id))
            {
                return ApiResponse<Lote>.Fail("El ID del lote es requerido.");
            }

            var lote = await _loteRepository.ObtenerPorIdAsync(id);
            if (lote == null)
            {
                return ApiResponse<Lote>.Fail($"Lote con ID '{id}' no encontrado.");
            }

            return ApiResponse<Lote>.Ok(lote, "Lote obtenido correctamente.");
        }
        catch (Exception ex)
        {
            return ApiResponse<Lote>.Fail($"Error al obtener lote: {ex.Message}");
        }
    }

    public async Task<ApiResponse<Lote>> CrearLoteAsync(CrearLoteDto dto)
    {
        try
        {
            if (string.IsNullOrWhiteSpace(dto.ProyectoId))
            {
                return ApiResponse<Lote>.Fail("El ID del proyecto es obligatorio.");
            }

            if (string.IsNullOrWhiteSpace(dto.ManzanaId))
            {
                return ApiResponse<Lote>.Fail("El ID de la manzana es obligatorio.");
            }

            if (string.IsNullOrWhiteSpace(dto.Numero))
            {
                return ApiResponse<Lote>.Fail("El número de lote es obligatorio.");
            }

            if (dto.Precio < 0)
            {
                return ApiResponse<Lote>.Fail("El precio del lote no puede ser negativo.");
            }

            // The database column is VARCHAR(20); use a collision-resistant ID that fits it.
            var id = string.IsNullOrWhiteSpace(dto.Id) ? Guid.NewGuid().ToString("N")[..20] : dto.Id.Trim();

            var nuevo = new Lote
            {
                Id = id,
                ProyectoId = dto.ProyectoId,
                ManzanaId = dto.ManzanaId,
                Numero = dto.Numero.Trim(),
                Area = dto.Area,
                Precio = dto.Precio,
                Estado = string.IsNullOrWhiteSpace(dto.Estado) ? "Disponible" : dto.Estado,
                CoordX = dto.CoordX,
                CoordY = dto.CoordY,
                Agua = dto.Agua,
                Luz = dto.Luz,
                Desague = dto.Desague,
                Internet = dto.Internet,
                EmpresaId = dto.EmpresaId,
                EmpresaNombre = dto.Empresa,
                Empresa = dto.Empresa,
                FechaRegistro = DateTime.UtcNow
            };

            bool insertado = await _loteRepository.InsertarAsync(nuevo);
            return insertado 
                ? ApiResponse<Lote>.Ok(nuevo, "Lote registrado exitosamente.") 
                : ApiResponse<Lote>.Fail("No se pudo registrar el lote.");
        }
        catch (Exception ex)
        {
            return ApiResponse<Lote>.Fail($"Error al registrar lote: {ex.Message}");
        }
    }

    public async Task<ApiResponse<bool>> ActualizarLoteAsync(string id, ActualizarLoteDto dto)
    {
        try
        {
            if (string.IsNullOrWhiteSpace(id))
            {
                return ApiResponse<bool>.Fail("El ID del lote es obligatorio.");
            }

            var lote = new Lote
            {
                Id = id,
                Numero = dto.Numero.Trim(),
                Area = dto.Area,
                Precio = dto.Precio,
                Agua = dto.Agua,
                Luz = dto.Luz,
                Desague = dto.Desague,
                Internet = dto.Internet,
                ManzanaId = string.IsNullOrWhiteSpace(dto.ManzanaId) ? null! : dto.ManzanaId.Trim(),
                CoordX = dto.CoordX ?? 0,
                CoordY = dto.CoordY ?? 0,
                EmpresaId = dto.EmpresaId,
                EmpresaNombre = dto.Empresa,
                Empresa = dto.Empresa
            };

            bool actualizado = await _loteRepository.ActualizarAsync(lote);

            if (!string.IsNullOrWhiteSpace(dto.Estado))
            {
                await ActualizarEstadoLoteAsync(id, new ActualizarEstadoLoteDto { NuevoEstado = dto.Estado });
            }

            return actualizado 
                ? ApiResponse<bool>.Ok(true, "Lote actualizado exitosamente.") 
                : ApiResponse<bool>.Fail("No se pudo actualizar el lote.");
        }
        catch (Exception ex)
        {
            return ApiResponse<bool>.Fail($"Error al actualizar lote: {ex.Message}");
        }
    }

    public async Task<ApiResponse<bool>> ActualizarEstadoLoteAsync(string id, ActualizarEstadoLoteDto dto)
    {
        try
        {
            if (string.IsNullOrWhiteSpace(id))
            {
                return ApiResponse<bool>.Fail("El ID del lote es obligatorio.");
            }

            if (string.IsNullOrWhiteSpace(dto.NuevoEstado) || !EstadosValidos.Contains(dto.NuevoEstado))
            {
                return ApiResponse<bool>.Fail($"Estado inválido. Los estados permitidos son: {string.Join(", ", EstadosValidos)}");
            }

            // Normalizar "Libre" a "Disponible" según el modelo canónico del sistema
            var estadoNormalizado = string.Equals(dto.NuevoEstado.Trim(), "Libre", StringComparison.OrdinalIgnoreCase)
                ? "Disponible"
                : (string.Equals(dto.NuevoEstado.Trim(), "disponible", StringComparison.OrdinalIgnoreCase) ? "Disponible"
                : (string.Equals(dto.NuevoEstado.Trim(), "reservado", StringComparison.OrdinalIgnoreCase) ? "Reservado"
                : (string.Equals(dto.NuevoEstado.Trim(), "en financiamiento", StringComparison.OrdinalIgnoreCase) ? "En Financiamiento"
                : (string.Equals(dto.NuevoEstado.Trim(), "vendido", StringComparison.OrdinalIgnoreCase) ? "Vendido"
                : (string.Equals(dto.NuevoEstado.Trim(), "liberado", StringComparison.OrdinalIgnoreCase) ? "Liberado" : dto.NuevoEstado.Trim())))));

            var loteActual = await _loteRepository.ObtenerPorIdAsync(id);
            if (loteActual == null)
            {
                return ApiResponse<bool>.Fail($"El lote con ID '{id}' no existe.");
            }

            bool actualizado = await _loteRepository.ActualizarEstadoAsync(id, estadoNormalizado);
            return actualizado
                ? ApiResponse<bool>.Ok(true, $"El estado del lote '{id}' se actualizó a '{estadoNormalizado}'.")
                : ApiResponse<bool>.Fail("No se pudo actualizar el estado del lote en la base de datos.");
        }
        catch (Exception ex)
        {
            return ApiResponse<bool>.Fail($"Error al actualizar estado del lote: {ex.Message}");
        }
    }

    public async Task<ApiResponse<bool>> EliminarLoteAsync(string id)
    {
        try
        {
            if (string.IsNullOrWhiteSpace(id))
            {
                return ApiResponse<bool>.Fail("El ID del lote es obligatorio.");
            }

            bool eliminado = await _loteRepository.EliminarAsync(id);
            return eliminado 
                ? ApiResponse<bool>.Ok(true, "Lote eliminado con éxito.") 
                : ApiResponse<bool>.Fail("No se pudo eliminar el lote.");
        }
        catch (Exception ex)
        {
            return ApiResponse<bool>.Fail($"Error al eliminar lote: {ex.Message}");
        }
    }

    public async Task<ApiResponse<IEnumerable<ReporteLoteImpresionDto>>> ObtenerReporteImpresionAsync(string? proyectoId, string? manzanaId, string? estado)
    {
        try
        {
            var datos = await _loteRepository.ObtenerReporteImpresionAsync(proyectoId, manzanaId, estado);
            return ApiResponse<IEnumerable<ReporteLoteImpresionDto>>.Ok(datos, "Reporte de impresión de lotes generado exitosamente.");
        }
        catch (Exception ex)
        {
            return ApiResponse<IEnumerable<ReporteLoteImpresionDto>>.Fail($"Error al generar reporte de impresión de lotes: {ex.Message}");
        }
    }
}
