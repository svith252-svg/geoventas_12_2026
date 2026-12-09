using AppTerrenos.BLL.Interfaces;
using AppTerrenos.BLL.Security;
using AppTerrenos.DAL.Interfaces;
using AppTerrenos.Entities;
using AppTerrenos.Entities.Common;
using AppTerrenos.Entities.DTOs;

namespace AppTerrenos.BLL.Services;

public class CajaService : ICajaService
{
    private readonly ICajaRepository _cajaRepository;
    private readonly IAuditoriaService _auditoriaService;

    public CajaService(ICajaRepository cajaRepository, IAuditoriaService auditoriaService)
    {
        _cajaRepository = cajaRepository;
        _auditoriaService = auditoriaService;
    }

    public async Task<ApiResponse<CajaResumenDto?>> ObtenerCajaActivaAsync()
    {
        try
        {
            var caja = await _cajaRepository.ObtenerCajaAbiertaAsync();
            if (caja == null)
            {
                return ApiResponse<CajaResumenDto?>.Ok(null, "No hay ninguna caja abierta actualmente.");
            }

            return ApiResponse<CajaResumenDto?>.Ok(MapToDto(caja), "Caja activa obtenida con éxito.");
        }
        catch (Exception ex)
        {
            return ApiResponse<CajaResumenDto?>.Fail($"Error al obtener caja activa: {ex.Message}");
        }
    }

    public async Task<ApiResponse<IEnumerable<CajaResumenDto>>> ListarHistorialAsync()
    {
        try
        {
            var cajas = await _cajaRepository.ListarHistorialAsync();
            var dtos = cajas.Select(MapToDto);
            return ApiResponse<IEnumerable<CajaResumenDto>>.Ok(dtos, "Historial de cajas obtenido con éxito.");
        }
        catch (Exception ex)
        {
            return ApiResponse<IEnumerable<CajaResumenDto>>.Fail($"Error al obtener historial: {ex.Message}");
        }
    }

    public async Task<ApiResponse<CajaResumenDto>> ObtenerPorIdAsync(int id)
    {
        try
        {
            var caja = await _cajaRepository.ObtenerPorIdAsync(id);
            if (caja == null)
            {
                return ApiResponse<CajaResumenDto>.Fail("Caja no encontrada.");
            }
            return ApiResponse<CajaResumenDto>.Ok(MapToDto(caja), "Caja obtenida exitosamente.");
        }
        catch (Exception ex)
        {
            return ApiResponse<CajaResumenDto>.Fail($"Error al obtener la caja: {ex.Message}");
        }
    }

    public async Task<ApiResponse<CajaResumenDto>> AbrirCajaAsync(
        AperturaCajaDto dto, 
        string? usuarioOperador = null, 
        string? rol = null, 
        string? ipAddress = null)
    {
        try
        {
            if (dto.SaldoApertura < 0)
            {
                return ApiResponse<CajaResumenDto>.Fail("El saldo de apertura no puede ser un valor negativo.");
            }

            var activa = await _cajaRepository.ObtenerCajaAbiertaAsync();
            if (activa != null)
            {
                return ApiResponse<CajaResumenDto>.Fail("Ya existe una caja abierta en el sistema. Debe cerrarla antes de iniciar una nueva.");
            }

            var usuarioIdentificado = !string.IsNullOrWhiteSpace(dto.UsuarioApertura)
                ? dto.UsuarioApertura.Trim()
                : (!string.IsNullOrWhiteSpace(usuarioOperador) ? usuarioOperador.Trim() : "Usuario Autenticado");

            var nuevaCaja = new Caja
            {
                FechaApertura = DateTime.Now,
                UsuarioApertura = InputSanitizer.StripHtml(usuarioIdentificado) ?? "Usuario",
                UsuarioAperturaRol = rol,
                SaldoApertura = dto.SaldoApertura,
                ObservacionesApertura = InputSanitizer.SanitizeText(dto.ObservacionesApertura),
                Estado = "Abierta",
                DesgloseApertura = dto.DesgloseApertura ?? dto.DesgloseMonedas,
                Activo = true
            };

            int nuevoId = await _cajaRepository.AbrirCajaAsync(nuevaCaja);
            nuevaCaja.Id = nuevoId;

            // Bitácora de auditoría financiera
            if (AppTerrenos.DAL.ApplicationBlocks.SqlHelper.ActiveProvider.Engine != AppTerrenos.DAL.Providers.DatabaseEngine.SqlServer)
                await _auditoriaService.RegistrarOperacionFinancieraAsync(
                "Caja",
                nuevoId.ToString(),
                "APERTURA",
                usuarioIdentificado,
                rol ?? "Asesor",
                ipAddress,
                null,
                nuevaCaja);

            return ApiResponse<CajaResumenDto>.Ok(MapToDto(nuevaCaja), "Caja abierta exitosamente.");
        }
        catch (Exception ex)
        {
            return ApiResponse<CajaResumenDto>.Fail($"Error al abrir la caja: {ex.Message}");
        }
    }

    public async Task<ApiResponse<CajaResumenDto>> CerrarCajaAsync(
        CierreCajaDto dto, 
        string? usuarioOperador = null, 
        string? rol = null, 
        string? ipAddress = null)
    {
        try
        {
            var caja = await _cajaRepository.ObtenerPorIdAsync(dto.Id);
            if (caja == null)
            {
                return ApiResponse<CajaResumenDto>.Fail("La caja indicada no existe.");
            }

            // Regla de seguridad: una caja cerrada no puede ser alterada
            if (caja.Estado == "Cerrada")
            {
                return ApiResponse<CajaResumenDto>.Fail("Operación denegada: Esta caja ya se encuentra cerrada. Los balances contables no pueden ser modificados.");
            }

            var resumen = await _cajaRepository.ObtenerCajaAbiertaAsync();
            if (resumen == null || resumen.Id != caja.Id)
                return ApiResponse<CajaResumenDto>.Fail("La caja indicada no es el turno abierto actual.");

            // Los movimientos y el saldo se obtienen del libro de operaciones si están calculados.
            dto.EntradasContado = resumen.EntradasContado;
            dto.SalidasContado = resumen.SalidasContado;
            dto.EntradasResto = resumen.EntradasResto;
            dto.SalidasResto = resumen.SalidasResto;
            decimal saldoCierreTeorico = caja.SaldoApertura + dto.EntradasContado - dto.SalidasContado;

            // Calcular Descuadre: Arqueo - SaldoCierre
            decimal descuadre = dto.Arqueo - saldoCierreTeorico;

            // Balance neto de operaciones: Total Entradas - Total Salidas
            decimal balance = (dto.EntradasContado + dto.EntradasResto) - (dto.SalidasContado + dto.SalidasResto);

            var usuarioIdentificado = !string.IsNullOrWhiteSpace(dto.UsuarioCierre)
                ? dto.UsuarioCierre.Trim()
                : (!string.IsNullOrWhiteSpace(usuarioOperador) ? usuarioOperador.Trim() : "Usuario Autenticado");

            var estadoPrevio = new
            {
                caja.Id,
                caja.SaldoApertura,
                caja.Estado,
                caja.FechaApertura
            };

            caja.FechaCierre = DateTime.Now;
            caja.UsuarioCierre = InputSanitizer.StripHtml(usuarioIdentificado) ?? "Usuario";
            caja.UsuarioCierreRol = rol;
            caja.EntradasContado = dto.EntradasContado;
            caja.SalidasContado = dto.SalidasContado;
            caja.EntradasResto = dto.EntradasResto;
            caja.SalidasResto = dto.SalidasResto;
            caja.SaldoCierre = saldoCierreTeorico;
            caja.Arqueo = dto.Arqueo;
            caja.Descuadre = descuadre;
            caja.Balance = balance;
            caja.ObservacionesCierre = InputSanitizer.SanitizeText(dto.ObservacionesCierre);
            caja.Estado = "Cerrada";
            caja.DesgloseMonedas = dto.DesgloseMonedas;

            bool actualizado = await _cajaRepository.CerrarCajaAsync(caja);
            if (!actualizado)
            {
                return ApiResponse<CajaResumenDto>.Fail("No se pudo registrar el cierre de caja en la base de datos.");
            }

            // Bitácora de auditoría financiera
            if (AppTerrenos.DAL.ApplicationBlocks.SqlHelper.ActiveProvider.Engine != AppTerrenos.DAL.Providers.DatabaseEngine.SqlServer)
                await _auditoriaService.RegistrarOperacionFinancieraAsync(
                "Caja",
                caja.Id.ToString(),
                "CIERRE",
                usuarioIdentificado,
                rol ?? "Asesor",
                ipAddress,
                estadoPrevio,
                caja);

            caja = await _cajaRepository.ObtenerPorIdAsync(caja.Id) ?? caja;
            return ApiResponse<CajaResumenDto>.Ok(MapToDto(caja), "Cierre de caja completado exitosamente.");
        }
        catch (Exception ex)
        {
            return ApiResponse<CajaResumenDto>.Fail($"Error al cerrar la caja: {ex.Message}");
        }
    }

    public async Task<ApiResponse<bool>> EliminarCajaAsync(
        int id, 
        string? usuarioOperador = null, 
        string? rol = null, 
        string? ipAddress = null)
    {
        try
        {
            var caja = await _cajaRepository.ObtenerPorIdAsync(id);
            if (caja == null)
            {
                return ApiResponse<bool>.Fail("Caja no encontrada.");
            }

            // Regla de negocio y seguridad financiera: cajas cerradas son inmutables
            if (string.Equals(caja.Estado, "Cerrada", StringComparison.OrdinalIgnoreCase))
            {
                return ApiResponse<bool>.Fail("Operación denegada por seguridad: Una caja cerrada es un documento financiero definitivo y no puede eliminarse ni anularse.");
            }

            // Únicamente Administradores pueden anular registros de caja
            if (rol != null && !rol.Equals("Administrador", StringComparison.OrdinalIgnoreCase))
            {
                return ApiResponse<bool>.Fail("Operación denegada: Se requieren privilegios de Administrador para anular un turno de caja.");
            }

            // Borrado lógico (Soft delete)
            bool eliminado = await _cajaRepository.EliminarAsync(id);
            if (eliminado)
            {
                if (AppTerrenos.DAL.ApplicationBlocks.SqlHelper.ActiveProvider.Engine != AppTerrenos.DAL.Providers.DatabaseEngine.SqlServer)
                    await _auditoriaService.RegistrarOperacionFinancieraAsync(
                    "Caja",
                    id.ToString(),
                    "ELIMINAR_LOGICO",
                    usuarioOperador ?? "Administrador",
                    rol ?? "Administrador",
                    ipAddress,
                    caja,
                    null);
            }

            return ApiResponse<bool>.Ok(eliminado, "Turno de caja anulado lógicamente con registro en bitácora de auditoría.");
        }
        catch (Exception ex)
        {
            return ApiResponse<bool>.Fail($"Error al eliminar la caja: {ex.Message}");
        }
    }

    private static CajaResumenDto MapToDto(Caja c)
    {
        return new CajaResumenDto
        {
            Id = c.Id,
            FechaApertura = c.FechaApertura,
            UsuarioApertura = c.UsuarioApertura,
            SaldoApertura = c.SaldoApertura,
            ObservacionesApertura = c.ObservacionesApertura,
            FechaCierre = c.FechaCierre,
            UsuarioCierre = c.UsuarioCierre,
            EntradasContado = c.EntradasContado,
            SalidasContado = c.SalidasContado,
            EntradasResto = c.EntradasResto,
            SalidasResto = c.SalidasResto,
            SaldoCierre = c.SaldoCierre,
            Arqueo = c.Arqueo,
            Descuadre = c.Descuadre,
            Balance = c.Balance,
            ObservacionesCierre = c.ObservacionesCierre,
            Estado = c.Estado,
            DesgloseMonedas = c.DesgloseMonedas,
            DesgloseApertura = c.DesgloseApertura
        };
    }
}
