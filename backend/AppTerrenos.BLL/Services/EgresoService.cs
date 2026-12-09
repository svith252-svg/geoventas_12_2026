using AppTerrenos.BLL.Interfaces;
using AppTerrenos.BLL.Security;
using AppTerrenos.DAL.Interfaces;
using AppTerrenos.Entities;
using AppTerrenos.Entities.Common;
using AppTerrenos.Entities.DTOs;

namespace AppTerrenos.BLL.Services;

public class EgresoService : IEgresoService
{
    private readonly IEgresoRepository _egresoRepository;
    private readonly IAuditoriaService _auditoriaService;

    public EgresoService(IEgresoRepository egresoRepository, IAuditoriaService auditoriaService)
    {
        _egresoRepository = egresoRepository;
        _auditoriaService = auditoriaService;
    }

    public async Task<ApiResponse<IEnumerable<Egreso>>> ListarEgresosAsync()
    {
        try
        {
            var egresos = await _egresoRepository.ListarTodosAsync();
            return ApiResponse<IEnumerable<Egreso>>.Ok(egresos, "Historial de egresos obtenido correctamente.");
        }
        catch (Exception ex)
        {
            return ApiResponse<IEnumerable<Egreso>>.Fail($"Error al listar egresos: {ex.Message}");
        }
    }

    public async Task<ApiResponse<Egreso>> ObtenerEgresoPorIdAsync(int id)
    {
        try
        {
            var egreso = await _egresoRepository.ObtenerPorIdAsync(id);
            if (egreso == null)
            {
                return ApiResponse<Egreso>.Fail("Egreso no encontrado.");
            }
            return ApiResponse<Egreso>.Ok(egreso);
        }
        catch (Exception ex)
        {
            return ApiResponse<Egreso>.Fail($"Error al obtener egreso: {ex.Message}");
        }
    }

    public async Task<ApiResponse<Egreso>> RegistrarEgresoAsync(
        RegistrarEgresoDto dto, 
        string? usuarioOperador = null, 
        string? rol = null, 
        string? ipAddress = null)
    {
        try
        {
            if (dto.Monto <= 0)
            {
                return ApiResponse<Egreso>.Fail("El monto del egreso debe ser mayor a cero.");
            }

            if (dto.Monto > 100_000_000m)
            {
                return ApiResponse<Egreso>.Fail("El monto del egreso excede el límite permitido.");
            }

            if (string.IsNullOrWhiteSpace(dto.Descripcion))
            {
                return ApiResponse<Egreso>.Fail("La descripción del egreso es obligatoria.");
            }

            if (string.IsNullOrWhiteSpace(dto.NombreReceptor))
            {
                return ApiResponse<Egreso>.Fail("El nombre del receptor es obligatorio.");
            }

            var egreso = new Egreso
            {
                Fecha = dto.Fecha ?? DateTime.UtcNow,
                Monto = dto.Monto,
                Descripcion = InputSanitizer.SanitizeText(dto.Descripcion) ?? string.Empty,
                TipoPago = InputSanitizer.StripHtml(dto.TipoPago) ?? "Efectivo",
                NumeroOperacion = InputSanitizer.StripHtml(dto.NumeroOperacion),
                NombreReceptor = InputSanitizer.StripHtml(dto.NombreReceptor) ?? string.Empty,
                DniReceptor = InputSanitizer.StripHtml(dto.DniReceptor),
                CelularReceptor = InputSanitizer.StripHtml(dto.CelularReceptor),
                ComprobanteUrl = dto.ComprobanteUrl,
                FechaRegistro = DateTime.UtcNow,
                Activo = true,
                UsuarioEmail = usuarioOperador,
                UsuarioRol = rol
            };

            int nuevoId = await _egresoRepository.CrearAsync(egreso);
            if (nuevoId <= 0)
            {
                return ApiResponse<Egreso>.Fail("No se pudo registrar el egreso en la base de datos.");
            }

            egreso.Id = nuevoId;

            // Bitácora de auditoría financiera
            if (AppTerrenos.DAL.ApplicationBlocks.SqlHelper.ActiveProvider.Engine != AppTerrenos.DAL.Providers.DatabaseEngine.SqlServer)
                await _auditoriaService.RegistrarOperacionFinancieraAsync(
                "Egreso",
                nuevoId.ToString(),
                "REGISTRAR",
                usuarioOperador ?? "Asesor",
                rol ?? "Asesor",
                ipAddress,
                null,
                egreso);

            return ApiResponse<Egreso>.Ok(egreso, "Egreso registrado correctamente con trazabilidad financiera.");
        }
        catch (Exception ex)
        {
            return ApiResponse<Egreso>.Fail($"Error al registrar egreso: {ex.Message}");
        }
    }

    public async Task<ApiResponse<bool>> EliminarEgresoAsync(
        int id, 
        string? usuarioOperador = null, 
        string? rol = null, 
        string? ipAddress = null)
    {
        try
        {
            var previo = await _egresoRepository.ObtenerPorIdAsync(id);
            if (previo == null)
            {
                return ApiResponse<bool>.Fail("Egreso no encontrado.");
            }

            // Restricción de rol para anulación de movimientos de dinero
            if (rol != null && !rol.Equals("Administrador", StringComparison.OrdinalIgnoreCase))
            {
                return ApiResponse<bool>.Fail("Operación denegada: Se requieren permisos de Administrador para anular un egreso de dinero.");
            }

            // Borrado lógico
            bool eliminado = await _egresoRepository.EliminarAsync(id);
            if (eliminado)
            {
                if (AppTerrenos.DAL.ApplicationBlocks.SqlHelper.ActiveProvider.Engine != AppTerrenos.DAL.Providers.DatabaseEngine.SqlServer)
                    await _auditoriaService.RegistrarOperacionFinancieraAsync(
                    "Egreso",
                    id.ToString(),
                    "ELIMINAR_LOGICO",
                    usuarioOperador ?? "Administrador",
                    rol ?? "Administrador",
                    ipAddress,
                    previo,
                    null);
            }

            return ApiResponse<bool>.Ok(eliminado, "Egreso anulado lógicamente con registro en bitácora de auditoría.");
        }
        catch (Exception ex)
        {
            return ApiResponse<bool>.Fail($"Error al eliminar egreso: {ex.Message}");
        }
    }
}
