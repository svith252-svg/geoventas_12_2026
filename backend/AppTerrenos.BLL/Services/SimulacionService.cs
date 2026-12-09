using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using AppTerrenos.BLL.Interfaces;
using AppTerrenos.DAL.Interfaces;
using AppTerrenos.Entities;
using AppTerrenos.Entities.Common;
using AppTerrenos.Entities.DTOs;

namespace AppTerrenos.BLL.Services;

public class SimulacionService : ISimulacionService
{
    private readonly ISimulacionRepository _simulacionRepository;
    private readonly IAuditoriaService? _auditoriaService;

    public SimulacionService(ISimulacionRepository simulacionRepository, IAuditoriaService? auditoriaService = null)
    {
        _simulacionRepository = simulacionRepository;
        _auditoriaService = auditoriaService;
    }

    public async Task<ApiResponse<IEnumerable<SimulacionCredito>>> ListarSimulacionesAsync(FiltroSimulacionesDto? filtro = null)
    {
        try
        {
            var list = await _simulacionRepository.ListarAsync(filtro);
            return ApiResponse<IEnumerable<SimulacionCredito>>.Ok(list, "Simulaciones listadas correctamente.");
        }
        catch (Exception ex)
        {
            return ApiResponse<IEnumerable<SimulacionCredito>>.Fail($"Error al listar simulaciones: {ex.Message}");
        }
    }

    public async Task<ApiResponse<SimulacionCredito>> ObtenerSimulacionPorIdAsync(int id)
    {
        try
        {
            var sim = await _simulacionRepository.ObtenerPorIdAsync(id);
            if (sim == null)
            {
                return ApiResponse<SimulacionCredito>.Fail("Simulación no encontrada.");
            }
            return ApiResponse<SimulacionCredito>.Ok(sim);
        }
        catch (Exception ex)
        {
            return ApiResponse<SimulacionCredito>.Fail($"Error al obtener simulación: {ex.Message}");
        }
    }

    public async Task<ApiResponse<SimulacionCredito>> GuardarSimulacionAsync(RegistrarSimulacionDto dto, string? usuarioOperador = null, string? ipAddress = null)
    {
        try
        {
            if (dto.PrecioLote <= 0)
            {
                return ApiResponse<SimulacionCredito>.Fail("El precio de lote debe ser mayor a 0.");
            }

            var entity = new SimulacionCredito
            {
                EmpresaId = dto.EmpresaId ?? 1,
                Codigo = dto.Codigo ?? string.Empty,
                ProyectoId = dto.ProyectoId,
                ProyectoTitulo = dto.ProyectoTitulo,
                AsesorId = dto.AsesorId,
                AsesorNombre = dto.AsesorNombre,
                LoteId = dto.LoteId,
                Manzana = dto.Manzana,
                LoteNumero = dto.LoteNumero,
                ClienteNombre = dto.ClienteNombre,
                ClienteDocumento = dto.ClienteDocumento,
                PrecioLote = dto.PrecioLote,
                CuotaInicial = dto.CuotaInicial,
                SaldoFinanciar = dto.SaldoFinanciar > 0 ? dto.SaldoFinanciar : Math.Max(0, dto.PrecioLote - dto.CuotaInicial),
                TasaInteresAnual = dto.TasaInteresAnual,
                FechaPagoCuota = dto.FechaPagoCuota,
                NumeroMeses = dto.NumeroMeses,
                FrecuenciaPago = string.IsNullOrWhiteSpace(dto.FrecuenciaPago) ? "mensual" : dto.FrecuenciaPago,
                CuotaPeriodica = dto.CuotaPeriodica,
                TotalCuotas = dto.TotalCuotas,
                TotalIntereses = dto.TotalIntereses,
                TotalAmortizacion = dto.TotalAmortizacion,
                TotalPagar = dto.TotalPagar,
                CronogramaJson = dto.CronogramaJson,
                Observaciones = dto.Observaciones,
                UsuarioCreacion = usuarioOperador ?? "UsuarioSistema",
                FechaCreacion = DateTime.Now,
                Activo = true
            };

            var (id, codigo) = await _simulacionRepository.GuardarAsync(entity);
            if (id <= 0)
            {
                return ApiResponse<SimulacionCredito>.Fail("No se pudo guardar la simulación en la base de datos.");
            }

            entity.Id = id;
            entity.Codigo = codigo;

            if (_auditoriaService != null && !string.IsNullOrWhiteSpace(usuarioOperador))
            {
                try
                {
                    await _auditoriaService.RegistrarOperacionFinancieraAsync(
                        "SimulacionesCredito",
                        id.ToString(),
                        "CREAR",
                        usuarioOperador,
                        "Usuario",
                        ipAddress ?? "127.0.0.1",
                        null,
                        new { entity.Codigo, entity.ProyectoTitulo, entity.Manzana, entity.LoteNumero, entity.PrecioLote, entity.CuotaPeriodica }
                    );
                }
                catch
                {
                    // No bloquear por auditoría
                }
            }

            return ApiResponse<SimulacionCredito>.Ok(entity, "Simulación guardada exitosamente.");
        }
        catch (Exception ex)
        {
            return ApiResponse<SimulacionCredito>.Fail($"Error al guardar simulación: {ex.Message}");
        }
    }

    public async Task<ApiResponse<bool>> EliminarSimulacionAsync(int id, string? usuarioOperador = null, string? ipAddress = null)
    {
        try
        {
            bool ok = await _simulacionRepository.EliminarAsync(id);
            if (!ok)
            {
                return ApiResponse<bool>.Fail("No se encontró la simulación o no se pudo eliminar.");
            }

            if (_auditoriaService != null && !string.IsNullOrWhiteSpace(usuarioOperador))
            {
                try
                {
                    await _auditoriaService.RegistrarOperacionFinancieraAsync(
                        "SimulacionesCredito",
                        id.ToString(),
                        "ELIMINAR",
                        usuarioOperador,
                        "Usuario",
                        ipAddress ?? "127.0.0.1",
                        new { Id = id },
                        null
                    );
                }
                catch
                {
                    // No bloquear por auditoría
                }
            }

            return ApiResponse<bool>.Ok(true, "Simulación eliminada correctamente.");
        }
        catch (Exception ex)
        {
            return ApiResponse<bool>.Fail($"Error al eliminar simulación: {ex.Message}");
        }
    }
}
