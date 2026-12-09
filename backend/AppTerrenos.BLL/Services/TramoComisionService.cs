using AppTerrenos.BLL.Interfaces;
using AppTerrenos.DAL.Interfaces;
using AppTerrenos.Entities;
using AppTerrenos.Entities.Common;
using AppTerrenos.Entities.DTOs;

namespace AppTerrenos.BLL.Services;

public class TramoComisionService : ITramoComisionService
{
    private readonly ITramoComisionRepository _repository;
    private readonly IProyectoRepository _proyectoRepository;

    public TramoComisionService(
        ITramoComisionRepository repository,
        IProyectoRepository proyectoRepository)
    {
        _repository = repository;
        _proyectoRepository = proyectoRepository;
    }

    public async Task<ApiResponse<IEnumerable<TramoComision>>> ListarTodosAsync(string? proyectoId = null, string? asesorId = null)
    {
        try
        {
            var tramos = await _repository.ListarTodosAsync(proyectoId, asesorId);
            return ApiResponse<IEnumerable<TramoComision>>.Ok(tramos, "Tramos de comisión obtenidos correctamente.");
        }
        catch (Exception ex)
        {
            return ApiResponse<IEnumerable<TramoComision>>.Fail($"Error al obtener tramos de comisión: {ex.Message}");
        }
    }

    public async Task<ApiResponse<TramoComision>> ObtenerPorIdAsync(int id)
    {
        try
        {
            var tramo = await _repository.ObtenerPorIdAsync(id);
            if (tramo == null)
            {
                return ApiResponse<TramoComision>.Fail("Tramo de comisión no encontrado.");
            }
            return ApiResponse<TramoComision>.Ok(tramo);
        }
        catch (Exception ex)
        {
            return ApiResponse<TramoComision>.Fail($"Error al obtener tramo: {ex.Message}");
        }
    }

    public async Task<ApiResponse<CalcularComisionResponseDto>> CalcularComisionAsync(CalcularComisionRequestDto dto)
    {
        try
        {
            if (dto.MontoLote <= 0)
            {
                return ApiResponse<CalcularComisionResponseDto>.Ok(new CalcularComisionResponseDto
                {
                    MontoLote = 0,
                    PorcentajeAplicado = 0,
                    MontoComisionCalculado = 0,
                    TramoNombre = "Monto en cero",
                    ProyectoId = dto.ProyectoId,
                    AsesorId = dto.AsesorId
                });
            }

            var tramo = await _repository.ObtenerTramoParaMontoAsync(dto.MontoLote, dto.ProyectoId, dto.AsesorId);
            if (tramo == null)
            {
                // Fallback por defecto si no calza en ningún tramo: escala estándar (5%, 10%, 12%)
                var porcDefault = dto.MontoLote > 80000 ? 12.0m : dto.MontoLote > 30000 ? 10.0m : 5.0m;
                var comisionDefault = Math.Round((dto.MontoLote * porcDefault) / 100m, 2);
                return ApiResponse<CalcularComisionResponseDto>.Ok(new CalcularComisionResponseDto
                {
                    MontoLote = dto.MontoLote,
                    PorcentajeAplicado = porcDefault,
                    MontoComisionCalculado = comisionDefault,
                    TramoNombre = $"Tramo Estándar ({porcDefault}%)",
                    ProyectoId = dto.ProyectoId,
                    AsesorId = dto.AsesorId
                });
            }

            var comisionCalculada = Math.Round((dto.MontoLote * tramo.Porcentaje) / 100m, 2);

            return ApiResponse<CalcularComisionResponseDto>.Ok(new CalcularComisionResponseDto
            {
                MontoLote = dto.MontoLote,
                PorcentajeAplicado = tramo.Porcentaje,
                MontoComisionCalculado = comisionCalculada,
                TramoNombre = tramo.Nombre,
                ProyectoId = dto.ProyectoId,
                AsesorId = dto.AsesorId
            });
        }
        catch (Exception ex)
        {
            return ApiResponse<CalcularComisionResponseDto>.Fail($"Error al calcular comisión por tramo: {ex.Message}");
        }
    }

    public async Task<ApiResponse<TramoComision>> RegistrarAsync(RegistrarTramoComisionDto dto)
    {
        try
        {
            if (string.IsNullOrWhiteSpace(dto.Nombre))
                return ApiResponse<TramoComision>.Fail("El nombre del tramo es obligatorio.");

            if (dto.Porcentaje <= 0 || dto.Porcentaje > 100)
                return ApiResponse<TramoComision>.Fail("El porcentaje debe estar entre 0.01% y 100%.");

            if (dto.MontoMaximo.HasValue && dto.MontoMaximo.Value <= dto.MontoMinimo)
                return ApiResponse<TramoComision>.Fail("El monto máximo debe ser mayor al monto mínimo.");

            string? proyectoNombre = dto.ProyectoNombre;
            if (!string.IsNullOrWhiteSpace(dto.ProyectoId) && string.IsNullOrWhiteSpace(proyectoNombre))
            {
                var p = await _proyectoRepository.ObtenerPorIdAsync(dto.ProyectoId);
                proyectoNombre = p?.Titulo;
            }

            var entity = new TramoComision
            {
                Nombre = dto.Nombre,
                MontoMinimo = dto.MontoMinimo,
                MontoMaximo = dto.MontoMaximo,
                Porcentaje = dto.Porcentaje,
                ProyectoId = dto.ProyectoId,
                ProyectoNombre = proyectoNombre,
                AsesorId = dto.AsesorId,
                AsesorNombre = dto.AsesorNombre,
                Descripcion = dto.Descripcion,
                Orden = dto.Orden,
                Activo = true,
                FechaRegistro = DateTime.UtcNow
            };

            var guardado = await _repository.InsertarAsync(entity);
            return ApiResponse<TramoComision>.Ok(guardado, "Tramo de comisión registrado exitosamente.");
        }
        catch (Exception ex)
        {
            return ApiResponse<TramoComision>.Fail($"Error al registrar tramo: {ex.Message}");
        }
    }

    public async Task<ApiResponse<TramoComision>> ActualizarAsync(ActualizarTramoComisionDto dto)
    {
        try
        {
            var existente = await _repository.ObtenerPorIdAsync(dto.Id);
            if (existente == null)
                return ApiResponse<TramoComision>.Fail("Tramo de comisión no encontrado.");

            if (dto.Porcentaje <= 0 || dto.Porcentaje > 100)
                return ApiResponse<TramoComision>.Fail("El porcentaje debe estar entre 0.01% y 100%.");

            if (dto.MontoMaximo.HasValue && dto.MontoMaximo.Value <= dto.MontoMinimo)
                return ApiResponse<TramoComision>.Fail("El monto máximo debe ser mayor al monto mínimo.");

            existente.Nombre = dto.Nombre;
            existente.MontoMinimo = dto.MontoMinimo;
            existente.MontoMaximo = dto.MontoMaximo;
            existente.Porcentaje = dto.Porcentaje;
            existente.ProyectoId = dto.ProyectoId;
            existente.ProyectoNombre = dto.ProyectoNombre;
            existente.AsesorId = dto.AsesorId;
            existente.AsesorNombre = dto.AsesorNombre;
            existente.Descripcion = dto.Descripcion;
            existente.Orden = dto.Orden;

            var ok = await _repository.ActualizarAsync(existente);
            if (!ok)
                return ApiResponse<TramoComision>.Fail("No se pudo actualizar el tramo.");

            return ApiResponse<TramoComision>.Ok(existente, "Tramo de comisión actualizado correctamente.");
        }
        catch (Exception ex)
        {
            return ApiResponse<TramoComision>.Fail($"Error al actualizar tramo: {ex.Message}");
        }
    }

    public async Task<ApiResponse<bool>> EliminarLogicoAsync(int id)
    {
        try
        {
            var ok = await _repository.EliminarLogicoAsync(id);
            if (!ok)
                return ApiResponse<bool>.Fail("No se pudo eliminar el tramo de comisión.");

            return ApiResponse<bool>.Ok(true, "Tramo de comisión eliminado correctamente.");
        }
        catch (Exception ex)
        {
            return ApiResponse<bool>.Fail($"Error al eliminar tramo: {ex.Message}");
        }
    }
}
