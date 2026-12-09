using AppTerrenos.BLL.Interfaces;
using AppTerrenos.BLL.Security;
using AppTerrenos.DAL.Interfaces;
using AppTerrenos.Entities;
using AppTerrenos.Entities.Common;
using AppTerrenos.Entities.DTOs;

namespace AppTerrenos.BLL.Services;

public class PrestamoService : IPrestamoService
{
    private readonly IPrestamoRepository _prestamoRepository;
    private readonly IAuditoriaService _auditoriaService;

    public PrestamoService(IPrestamoRepository prestamoRepository, IAuditoriaService auditoriaService)
    {
        _prestamoRepository = prestamoRepository;
        _auditoriaService = auditoriaService;
    }

    public async Task<ApiResponse<IEnumerable<PrestamoResponseDto>>> ListarPrestamosAsync()
    {
        try
        {
            var prestamos = await _prestamoRepository.ListarTodosAsync();
            var dtos = prestamos.Select(MapToResponseDto);
            return ApiResponse<IEnumerable<PrestamoResponseDto>>.Ok(dtos, "Préstamos listados correctamente.");
        }
        catch (Exception ex)
        {
            return ApiResponse<IEnumerable<PrestamoResponseDto>>.Fail($"Error al listar préstamos: {ex.Message}");
        }
    }

    public async Task<ApiResponse<PrestamoResponseDto>> ObtenerPrestamoPorIdAsync(int id)
    {
        try
        {
            var p = await _prestamoRepository.ObtenerPorIdAsync(id);
            if (p == null)
            {
                return ApiResponse<PrestamoResponseDto>.Fail("Préstamo no encontrado.");
            }
            return ApiResponse<PrestamoResponseDto>.Ok(MapToResponseDto(p));
        }
        catch (Exception ex)
        {
            return ApiResponse<PrestamoResponseDto>.Fail($"Error al obtener el préstamo: {ex.Message}");
        }
    }

    public async Task<ApiResponse<PrestamoResponseDto>> CrearPrestamoAsync(
        PrestamoCreateDto dto, 
        string? usuarioOperador = null, 
        string? rol = null, 
        string? ipAddress = null)
    {
        try
        {
            if (dto.Monto <= 0)
            {
                return ApiResponse<PrestamoResponseDto>.Fail("El monto del préstamo debe ser mayor a cero.");
            }

            if (dto.Monto > 100_000_000m)
            {
                return ApiResponse<PrestamoResponseDto>.Fail("El monto del préstamo excede el límite permitido.");
            }

            if (string.IsNullOrWhiteSpace(dto.Concepto))
            {
                return ApiResponse<PrestamoResponseDto>.Fail("El concepto del préstamo es obligatorio.");
            }

            var prestamo = new Prestamo
            {
                Fecha = dto.Fecha,
                Concepto = InputSanitizer.SanitizeText(dto.Concepto.Trim()) ?? string.Empty,
                Monto = dto.Monto,
                EsEfectivo = dto.EsEfectivo,
                EsTransferencia = dto.EsTransferencia,
                FechaTransferencia = dto.FechaTransferencia,
                EsCheque = dto.EsCheque,
                NumeroCheque = InputSanitizer.StripHtml(dto.NumeroCheque?.Trim()),
                NumeroOperacion = InputSanitizer.StripHtml(dto.NumeroOperacion?.Trim()),
                Observaciones = InputSanitizer.SanitizeText(dto.Observaciones?.Trim()),
                Activo = true,
                FechaRegistro = DateTime.UtcNow,
                UsuarioEmail = usuarioOperador,
                UsuarioRol = rol
            };

            int nuevoId = await _prestamoRepository.CrearAsync(prestamo);
            if (nuevoId <= 0)
            {
                return ApiResponse<PrestamoResponseDto>.Fail("No se pudo registrar el préstamo en la base de datos.");
            }

            prestamo.Id = nuevoId;

            // Bitácora de auditoría financiera
            if (AppTerrenos.DAL.ApplicationBlocks.SqlHelper.ActiveProvider.Engine != AppTerrenos.DAL.Providers.DatabaseEngine.SqlServer)
                await _auditoriaService.RegistrarOperacionFinancieraAsync(
                "Prestamo",
                nuevoId.ToString(),
                "REGISTRAR",
                usuarioOperador ?? "Asesor",
                rol ?? "Asesor",
                ipAddress,
                null,
                prestamo);

            return ApiResponse<PrestamoResponseDto>.Ok(MapToResponseDto(prestamo), "Préstamo registrado exitosamente con trazabilidad financiera.");
        }
        catch (Exception ex)
        {
            return ApiResponse<PrestamoResponseDto>.Fail($"Error al crear el préstamo: {ex.Message}");
        }
    }

    public async Task<ApiResponse<PrestamoResponseDto>> ActualizarPrestamoAsync(
        int id, 
        PrestamoUpdateDto dto, 
        string? usuarioOperador = null, 
        string? rol = null, 
        string? ipAddress = null)
    {
        try
        {
            var existente = await _prestamoRepository.ObtenerPorIdAsync(id);
            if (existente == null)
            {
                return ApiResponse<PrestamoResponseDto>.Fail("Préstamo no encontrado.");
            }

            if (dto.Monto <= 0)
            {
                return ApiResponse<PrestamoResponseDto>.Fail("El monto debe ser mayor a cero.");
            }

            var estadoPrevio = new
            {
                existente.Id,
                existente.Concepto,
                existente.Monto,
                existente.Fecha
            };

            existente.Fecha = dto.Fecha;
            existente.Concepto = InputSanitizer.SanitizeText(dto.Concepto.Trim()) ?? existente.Concepto;
            existente.Monto = dto.Monto;
            existente.EsEfectivo = dto.EsEfectivo;
            existente.EsTransferencia = dto.EsTransferencia;
            existente.FechaTransferencia = dto.FechaTransferencia;
            existente.EsCheque = dto.EsCheque;
            existente.NumeroCheque = InputSanitizer.StripHtml(dto.NumeroCheque?.Trim());
            existente.NumeroOperacion = InputSanitizer.StripHtml(dto.NumeroOperacion?.Trim());
            existente.Observaciones = InputSanitizer.SanitizeText(dto.Observaciones?.Trim());
            existente.Activo = dto.Activo;

            bool actualizado = await _prestamoRepository.ActualizarAsync(existente);
            if (!actualizado)
            {
                return ApiResponse<PrestamoResponseDto>.Fail("No se pudo actualizar el préstamo.");
            }

            // Bitácora de auditoría financiera
            if (AppTerrenos.DAL.ApplicationBlocks.SqlHelper.ActiveProvider.Engine != AppTerrenos.DAL.Providers.DatabaseEngine.SqlServer)
                await _auditoriaService.RegistrarOperacionFinancieraAsync(
                "Prestamo",
                id.ToString(),
                "ACTUALIZAR",
                usuarioOperador ?? "Asesor",
                rol ?? "Asesor",
                ipAddress,
                estadoPrevio,
                existente);

            return ApiResponse<PrestamoResponseDto>.Ok(MapToResponseDto(existente), "Préstamo actualizado exitosamente con registro en bitácora.");
        }
        catch (Exception ex)
        {
            return ApiResponse<PrestamoResponseDto>.Fail($"Error al actualizar el préstamo: {ex.Message}");
        }
    }

    public async Task<ApiResponse<bool>> EliminarPrestamoAsync(
        int id, 
        string? usuarioOperador = null, 
        string? rol = null, 
        string? ipAddress = null)
    {
        try
        {
            var existente = await _prestamoRepository.ObtenerPorIdAsync(id);
            if (existente == null)
            {
                return ApiResponse<bool>.Fail("Préstamo no encontrado.");
            }

            // Restricción de rol para anulación de préstamos
            if (rol != null && !rol.Equals("Administrador", StringComparison.OrdinalIgnoreCase))
            {
                return ApiResponse<bool>.Fail("Operación denegada: Se requieren privilegios de Administrador para anular un préstamo.");
            }

            // Borrado lógico
            bool eliminado = await _prestamoRepository.EliminarAsync(id);
            if (eliminado)
            {
                if (AppTerrenos.DAL.ApplicationBlocks.SqlHelper.ActiveProvider.Engine != AppTerrenos.DAL.Providers.DatabaseEngine.SqlServer)
                    await _auditoriaService.RegistrarOperacionFinancieraAsync(
                    "Prestamo",
                    id.ToString(),
                    "ELIMINAR_LOGICO",
                    usuarioOperador ?? "Administrador",
                    rol ?? "Administrador",
                    ipAddress,
                    existente,
                    null);
            }

            return ApiResponse<bool>.Ok(eliminado, "Préstamo anulado lógicamente con registro en bitácora de auditoría.");
        }
        catch (Exception ex)
        {
            return ApiResponse<bool>.Fail($"Error al eliminar el préstamo: {ex.Message}");
        }
    }

    public async Task<ApiResponse<IEnumerable<PrestamoPagoDto>>> ListarPagosAsync(int prestamoId)
    {
        try
        {
            var pagos = await _prestamoRepository.ListarPagosPorPrestamoIdAsync(prestamoId);
            var dtos = pagos.Select(p => new PrestamoPagoDto
            {
                Id = p.Id,
                PrestamoId = p.PrestamoId,
                NumeroPago = p.NumeroPago,
                Fecha = p.Fecha,
                Monto = p.Monto,
                MetodoPago = p.MetodoPago,
                NumeroOperacion = p.NumeroOperacion,
                Observaciones = p.Observaciones,
                FechaRegistro = p.FechaRegistro
            });
            return ApiResponse<IEnumerable<PrestamoPagoDto>>.Ok(dtos, "Pagos listados correctamente.");
        }
        catch (Exception ex)
        {
            return ApiResponse<IEnumerable<PrestamoPagoDto>>.Fail($"Error al listar los pagos: {ex.Message}");
        }
    }

    public async Task<ApiResponse<PrestamoPagoDto>> RegistrarPagoAsync(
        int prestamoId,
        RegistrarPrestamoPagoDto dto,
        string? usuarioOperador = null,
        string? ipAddress = null)
    {
        try
        {
            if (dto.Monto <= 0)
            {
                return ApiResponse<PrestamoPagoDto>.Fail("El monto del abono debe ser mayor a 0.");
            }

            var prestamo = await _prestamoRepository.ObtenerPorIdAsync(prestamoId);
            if (prestamo == null)
            {
                return ApiResponse<PrestamoPagoDto>.Fail("El préstamo especificado no existe.");
            }

            var pago = new PrestamoPago
            {
                PrestamoId = prestamoId,
                Fecha = dto.Fecha,
                Monto = dto.Monto,
                MetodoPago = string.IsNullOrWhiteSpace(dto.MetodoPago) ? "Efectivo" : dto.MetodoPago.Trim(),
                NumeroOperacion = InputSanitizer.StripHtml(dto.NumeroOperacion?.Trim()),
                Observaciones = InputSanitizer.SanitizeText(dto.Observaciones?.Trim()),
                FechaRegistro = DateTime.Now,
                Activo = true
            };

            int nuevoId = await _prestamoRepository.RegistrarPagoAsync(pago);
            if (nuevoId <= 0)
            {
                return ApiResponse<PrestamoPagoDto>.Fail("No se pudo registrar el pago en la base de datos.");
            }

            pago.Id = nuevoId;

            return ApiResponse<PrestamoPagoDto>.Ok(new PrestamoPagoDto
            {
                Id = pago.Id,
                PrestamoId = pago.PrestamoId,
                NumeroPago = prestamo.CantidadPagos + 1,
                Fecha = pago.Fecha,
                Monto = pago.Monto,
                MetodoPago = pago.MetodoPago,
                NumeroOperacion = pago.NumeroOperacion,
                Observaciones = pago.Observaciones,
                FechaRegistro = pago.FechaRegistro
            }, "Pago registrado correctamente.");
        }
        catch (Exception ex)
        {
            return ApiResponse<PrestamoPagoDto>.Fail($"Error al registrar el pago: {ex.Message}");
        }
    }

    public async Task<ApiResponse<bool>> EliminarPagoAsync(
        int prestamoId,
        int pagoId,
        string? usuarioOperador = null,
        string? ipAddress = null)
    {
        try
        {
            bool ok = await _prestamoRepository.EliminarPagoAsync(pagoId);
            if (!ok)
            {
                return ApiResponse<bool>.Fail("No se pudo eliminar el abono.");
            }
            return ApiResponse<bool>.Ok(true, "Abono eliminado correctamente.");
        }
        catch (Exception ex)
        {
            return ApiResponse<bool>.Fail($"Error al eliminar el pago: {ex.Message}");
        }
    }

    public async Task<ApiResponse<bool>> ToggleCanceladoAsync(
        int prestamoId,
        bool cancelado,
        string? usuarioOperador = null,
        string? ipAddress = null)
    {
        try
        {
            bool ok = await _prestamoRepository.ToggleCanceladoAsync(prestamoId, cancelado);
            if (!ok)
            {
                return ApiResponse<bool>.Fail("No se pudo actualizar el estado del préstamo.");
            }
            return ApiResponse<bool>.Ok(true, cancelado ? "Préstamo marcado como CANCELADO." : "Préstamo marcado como PENDIENTE.");
        }
        catch (Exception ex)
        {
            return ApiResponse<bool>.Fail($"Error al cambiar estado: {ex.Message}");
        }
    }

    private static PrestamoResponseDto MapToResponseDto(Prestamo p)
    {
        return new PrestamoResponseDto
        {
            Id = p.Id,
            Fecha = p.Fecha,
            Concepto = p.Concepto,
            Monto = p.Monto,
            EsEfectivo = p.EsEfectivo,
            EsTransferencia = p.EsTransferencia,
            FechaTransferencia = p.FechaTransferencia,
            EsCheque = p.EsCheque,
            NumeroCheque = p.NumeroCheque,
            NumeroOperacion = p.NumeroOperacion,
            Observaciones = p.Observaciones,
            FechaRegistro = p.FechaRegistro,
            Activo = p.Activo,
            Cancelado = p.Cancelado,
            FechaCancelacion = p.FechaCancelacion,
            CantidadPagos = p.CantidadPagos,
            TotalAbonado = p.TotalAbonado,
            SaldoPendiente = p.SaldoPendiente,
            UltimaFechaPago = p.UltimaFechaPago
        };
    }
}
