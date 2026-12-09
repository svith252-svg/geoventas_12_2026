using AppTerrenos.BLL.Interfaces;
using AppTerrenos.DAL.Interfaces;
using AppTerrenos.Entities;
using AppTerrenos.Entities.Common;
using AppTerrenos.Entities.DTOs;

namespace AppTerrenos.BLL.Services;

public class PlanillaComisionService : IPlanillaComisionService
{
    private readonly IPlanillaComisionRepository _repository;
    private readonly IProyectoRepository _proyectoRepository;
    private readonly IAsesorRepository _asesorRepository;
    private readonly IAuditoriaService _auditoriaService;

    public PlanillaComisionService(
        IPlanillaComisionRepository repository,
        IProyectoRepository proyectoRepository,
        IAsesorRepository asesorRepository,
        IAuditoriaService auditoriaService)
    {
        _repository = repository;
        _proyectoRepository = proyectoRepository;
        _asesorRepository = asesorRepository;
        _auditoriaService = auditoriaService;
    }

    public async Task<ApiResponse<IEnumerable<PlanillaComision>>> ListarTodosAsync(string? proyectoId = null, string? asesorId = null, string? estado = null)
    {
        try
        {
            var registros = await _repository.ListarTodosAsync(proyectoId, asesorId, estado);
            return ApiResponse<IEnumerable<PlanillaComision>>.Ok(registros, "Planilla de comisiones obtenida correctamente.");
        }
        catch (Exception ex)
        {
            return ApiResponse<IEnumerable<PlanillaComision>>.Fail($"Error al obtener la planilla de comisiones: {ex.Message}");
        }
    }

    public async Task<ApiResponse<PlanillaComision>> ObtenerPorIdAsync(int id)
    {
        try
        {
            var item = await _repository.ObtenerPorIdAsync(id);
            if (item == null)
            {
                return ApiResponse<PlanillaComision>.Fail("Registro de planilla de comisión no encontrado.");
            }
            return ApiResponse<PlanillaComision>.Ok(item);
        }
        catch (Exception ex)
        {
            return ApiResponse<PlanillaComision>.Fail($"Error al obtener registro: {ex.Message}");
        }
    }

    public async Task<ApiResponse<PlanillaComision>> RegistrarAsync(RegistrarPlanillaComisionDto dto, string? usuarioOperador = null, string? ipAddress = null)
    {
        try
        {
            if (string.IsNullOrWhiteSpace(dto.ProyectoId))
                return ApiResponse<PlanillaComision>.Fail("El proyecto es obligatorio.");

            if (string.IsNullOrWhiteSpace(dto.AsesorId))
                return ApiResponse<PlanillaComision>.Fail("El asesor es obligatorio.");

            if (dto.MontoComision <= 0)
                return ApiResponse<PlanillaComision>.Fail("El monto de comisión debe ser mayor a cero.");

            // Si los nombres no vienen completos, completarlos desde sus respectivos repositorios
            var proyectoNombre = dto.ProyectoNombre;
            if (string.IsNullOrWhiteSpace(proyectoNombre))
            {
                var proyecto = await _proyectoRepository.ObtenerPorIdAsync(dto.ProyectoId);
                proyectoNombre = proyecto?.Titulo ?? $"Proyecto {dto.ProyectoId}";
            }

            var asesorNombre = dto.AsesorNombre;
            if (string.IsNullOrWhiteSpace(asesorNombre))
            {
                var asesor = await _asesorRepository.ObtenerPorIdAsync(dto.AsesorId);
                asesorNombre = asesor?.Nombre ?? $"Asesor {dto.AsesorId}";
            }

            // Calcular porcentaje si no viene explícito
            var pct = dto.PorcentajeComision;
            if (pct <= 0 && dto.MontoLote > 0)
            {
                pct = Math.Round((dto.MontoComision / dto.MontoLote) * 100m, 2);
            }

            var entity = new PlanillaComision
            {
                ProyectoId = dto.ProyectoId,
                ProyectoNombre = proyectoNombre,
                AsesorId = dto.AsesorId,
                AsesorNombre = asesorNombre,
                ManzanaId = dto.ManzanaId,
                ManzanaNombre = dto.ManzanaNombre,
                LoteId = dto.LoteId,
                NumeroLote = dto.NumeroLote,
                MontoLote = dto.MontoLote,
                PorcentajeComision = pct,
                MontoComision = dto.MontoComision,
                FechaVenta = dto.FechaVenta,
                FechaPago = dto.FechaPago,
                MetodoPago = string.IsNullOrWhiteSpace(dto.MetodoPago) ? "Transferencia" : dto.MetodoPago,
                NroOperacion = dto.NroOperacion,
                Estado = string.IsNullOrWhiteSpace(dto.Estado) ? "Pagado" : dto.Estado,
                Observaciones = dto.Observaciones,
                UsuarioRegistro = usuarioOperador ?? "Sistema",
                FechaRegistro = DateTime.UtcNow,
                Activo = true
            };

            var guardado = await _repository.InsertarAsync(entity);

            await _auditoriaService.RegistrarOperacionFinancieraAsync(
                "PlanillaComision",
                guardado.Id.ToString(),
                "REGISTRAR",
                usuarioOperador ?? "Operador",
                "Operador",
                ipAddress,
                null,
                guardado
            );

            return ApiResponse<PlanillaComision>.Ok(guardado, "Comisión registrada en planilla exitosamente.");
        }
        catch (Exception ex)
        {
            return ApiResponse<PlanillaComision>.Fail($"Error al registrar comisión: {ex.Message}");
        }
    }

    public async Task<ApiResponse<PlanillaComision>> ActualizarAsync(ActualizarPlanillaComisionDto dto, string? usuarioOperador = null, string? ipAddress = null)
    {
        try
        {
            var existente = await _repository.ObtenerPorIdAsync(dto.Id);
            if (existente == null)
            {
                return ApiResponse<PlanillaComision>.Fail("El registro de comisión que intenta editar no existe.");
            }

            var proyectoNombre = !string.IsNullOrWhiteSpace(dto.ProyectoNombre) ? dto.ProyectoNombre : existente.ProyectoNombre;
            var asesorNombre = !string.IsNullOrWhiteSpace(dto.AsesorNombre) ? dto.AsesorNombre : existente.AsesorNombre;

            var pct = dto.PorcentajeComision;
            if (pct <= 0 && dto.MontoLote > 0)
            {
                pct = Math.Round((dto.MontoComision / dto.MontoLote) * 100m, 2);
            }

            existente.ProyectoId = dto.ProyectoId;
            existente.ProyectoNombre = proyectoNombre;
            existente.AsesorId = dto.AsesorId;
            existente.AsesorNombre = asesorNombre;
            existente.ManzanaId = dto.ManzanaId;
            existente.ManzanaNombre = dto.ManzanaNombre;
            existente.LoteId = dto.LoteId;
            existente.NumeroLote = dto.NumeroLote;
            existente.MontoLote = dto.MontoLote;
            existente.PorcentajeComision = pct;
            existente.MontoComision = dto.MontoComision;
            existente.FechaVenta = dto.FechaVenta;
            existente.FechaPago = dto.FechaPago;
            existente.MetodoPago = dto.MetodoPago;
            existente.NroOperacion = dto.NroOperacion;
            existente.Estado = dto.Estado;
            existente.Observaciones = dto.Observaciones;

            var ok = await _repository.ActualizarAsync(existente);
            if (!ok)
            {
                return ApiResponse<PlanillaComision>.Fail("No se pudo actualizar el registro de comisión.");
            }

            await _auditoriaService.RegistrarOperacionFinancieraAsync(
                "PlanillaComision",
                existente.Id.ToString(),
                "ACTUALIZAR",
                usuarioOperador ?? "Operador",
                "Operador",
                ipAddress,
                null,
                existente
            );

            return ApiResponse<PlanillaComision>.Ok(existente, "Registro de comisión actualizado exitosamente.");
        }
        catch (Exception ex)
        {
            return ApiResponse<PlanillaComision>.Fail($"Error al actualizar comisión: {ex.Message}");
        }
    }

    public async Task<ApiResponse<bool>> EliminarLogicoAsync(int id, string? usuarioOperador = null, string? ipAddress = null)
    {
        try
        {
            var existente = await _repository.ObtenerPorIdAsync(id);
            if (existente == null)
            {
                return ApiResponse<bool>.Fail("El registro de comisión no fue encontrado.");
            }

            var ok = await _repository.EliminarLogicoAsync(id, usuarioOperador);
            if (!ok)
            {
                return ApiResponse<bool>.Fail("No fue posible anular o eliminar el registro de comisión.");
            }

            await _auditoriaService.RegistrarOperacionFinancieraAsync(
                "PlanillaComision",
                id.ToString(),
                "ELIMINAR",
                usuarioOperador ?? "Administrador",
                "Administrador",
                ipAddress,
                existente,
                null
            );

            return ApiResponse<bool>.Ok(true, "Comisión eliminada correctamente.");
        }
        catch (Exception ex)
        {
            return ApiResponse<bool>.Fail($"Error al anular comisión: {ex.Message}");
        }
    }

    public async Task<ApiResponse<PlanillaComisionResumenDto>> ObtenerResumenAsync()
    {
        try
        {
            var resumen = await _repository.ObtenerResumenAsync();
            return ApiResponse<PlanillaComisionResumenDto>.Ok(resumen);
        }
        catch (Exception ex)
        {
            return ApiResponse<PlanillaComisionResumenDto>.Fail($"Error al obtener resumen de comisiones: {ex.Message}");
        }
    }
}
