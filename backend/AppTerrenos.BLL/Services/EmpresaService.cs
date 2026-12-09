using Microsoft.Extensions.Configuration;
using AppTerrenos.BLL.Interfaces;
using AppTerrenos.DAL.Interfaces;
using AppTerrenos.Entities;
using AppTerrenos.Entities.Common;
using AppTerrenos.Entities.DTOs;

namespace AppTerrenos.BLL.Services;

public class EmpresaService : IEmpresaService
{
    private readonly IEmpresaRepository _empresaRepository;
    private readonly IConfiguration _configuration;

    public EmpresaService(IEmpresaRepository empresaRepository, IConfiguration configuration)
    {
        _empresaRepository = empresaRepository;
        _configuration = configuration;
    }

    private bool EsClaveOwnerValida(string? claveOwner)
    {
        var clave = claveOwner?.Trim();
        if (string.IsNullOrEmpty(clave)) return false;

        // 1. Clave configurada en appsettings o variable de entorno
        var claveConfig = Environment.GetEnvironmentVariable("DATABASE_SECURITY_KEY")
            ?? _configuration["DatabaseSecurity:ClaveOperacion"];

        if (!string.IsNullOrEmpty(claveConfig) && string.Equals(clave, claveConfig.Trim(), StringComparison.Ordinal))
            return true;

        return false;
    }

    public async Task<ApiResponse<IEnumerable<Empresa>>> ListarEmpresasAsync()
    {
        try
        {
            var empresas = await _empresaRepository.ListarTodosAsync();
            return ApiResponse<IEnumerable<Empresa>>.Ok(empresas, "Empresas obtenidas exitosamente.");
        }
        catch (Exception ex)
        {
            return ApiResponse<IEnumerable<Empresa>>.Fail($"Error al obtener empresas: {ex.Message}");
        }
    }

    public async Task<ApiResponse<Empresa>> ObtenerEmpresaPorIdAsync(int id)
    {
        try
        {
            var empresa = await _empresaRepository.ObtenerPorIdAsync(id);
            if (empresa == null)
            {
                return ApiResponse<Empresa>.Fail("Empresa no encontrada.");
            }
            return ApiResponse<Empresa>.Ok(empresa, "Empresa obtenida exitosamente.");
        }
        catch (Exception ex)
        {
            return ApiResponse<Empresa>.Fail($"Error al obtener la empresa: {ex.Message}");
        }
    }

    public async Task<ApiResponse<Empresa>> ObtenerEmpresaPrincipalAsync()
    {
        try
        {
            var empresa = await _empresaRepository.ObtenerPrincipalAsync();
            if (empresa == null)
            {
                // Si aún no hay registros, crear una por defecto
                var defaultEmpresa = new Empresa
                {
                    Nombre = "GeoVentas Inmobiliaria S.A.C.",
                    Direccion = "Av. La Molina 1250, Urb. Residencial, Lima - Perú",
                    Telefono = "+51 987 654 321",
                    ImagenUrl = "https://images.unsplash.com/photo-1560518883-ce09059eeffa?auto=format&fit=crop&w=400&q=80",
                    Ruc = "20601234567",
                    Email = "contacto@geoventas.pe",
                    Activo = true,
                    Suscripcion = "GEO-PRO-2026-TITANIUM"
                };
                int newId = await _empresaRepository.CrearAsync(defaultEmpresa);
                defaultEmpresa.Id = newId;
                return ApiResponse<Empresa>.Ok(defaultEmpresa, "Empresa principal por defecto obtenida.");
            }
            return ApiResponse<Empresa>.Ok(empresa, "Empresa principal obtenida exitosamente.");
        }
        catch (Exception ex)
        {
            return ApiResponse<Empresa>.Fail($"Error al obtener la empresa principal: {ex.Message}");
        }
    }

    public async Task<ApiResponse<Empresa>> CrearEmpresaAsync(CrearEmpresaDto dto)
    {
        try
        {
            if (string.IsNullOrWhiteSpace(dto.Nombre))
            {
                return ApiResponse<Empresa>.Fail("El nombre de la empresa es obligatorio.");
            }

            // El Owner está autorizado a crear múltiples empresas
            var nuevaEmpresa = new Empresa
            {
                Nombre = dto.Nombre.Trim(),
                Direccion = dto.Direccion.Trim(),
                Telefono = dto.Telefono.Trim(),
                ImagenUrl = dto.ImagenUrl?.Trim(),
                Ruc = dto.Ruc?.Trim(),
                Email = dto.Email?.Trim(),
                Activo = true,
                FechaRegistro = DateTimeHelper.AhoraPeru(),
                Suscripcion = string.IsNullOrWhiteSpace(dto.Suscripcion) ? "GEO-PRO-2026-TITANIUM" : dto.Suscripcion.Trim()
            };

            int idGenerado = await _empresaRepository.CrearAsync(nuevaEmpresa);
            nuevaEmpresa.Id = idGenerado;

            return ApiResponse<Empresa>.Ok(nuevaEmpresa, "Empresa registrada exitosamente.");
        }
        catch (Exception ex)
        {
            return ApiResponse<Empresa>.Fail($"Error al registrar la empresa: {ex.Message}");
        }
    }

    public async Task<ApiResponse<Empresa>> ActualizarEmpresaAsync(int id, ActualizarEmpresaDto dto)
    {
        try
        {
            var existente = await _empresaRepository.ObtenerPorIdAsync(id);
            if (existente == null)
            {
                return ApiResponse<Empresa>.Fail("Empresa no encontrada.");
            }

            // Si se ingresa o modifica la suscripción manualmente, validar la clave del owner
            if (dto.Suscripcion != null && !string.Equals(dto.Suscripcion.Trim(), (existente.Suscripcion ?? "").Trim(), StringComparison.OrdinalIgnoreCase))
            {
                if (!EsClaveOwnerValida(dto.ClaveOwner))
                {
                    return ApiResponse<Empresa>.Fail("Para ingresar o modificar manualmente la clave de suscripción se requiere la clave autorizada del Owner o Propietario.");
                }
                existente.Suscripcion = dto.Suscripcion.Trim();
            }

            existente.Nombre = dto.Nombre.Trim();
            existente.Direccion = dto.Direccion.Trim();
            existente.Telefono = dto.Telefono.Trim();
            existente.ImagenUrl = dto.ImagenUrl?.Trim();
            existente.Ruc = dto.Ruc?.Trim();
            existente.Email = dto.Email?.Trim();
            existente.Activo = dto.Activo;
            existente.FechaRegistro = DateTimeHelper.AhoraPeru();

            bool actualizado = await _empresaRepository.ActualizarAsync(existente);
            if (!actualizado)
            {
                return ApiResponse<Empresa>.Fail("No se pudo actualizar la empresa.");
            }

            return ApiResponse<Empresa>.Ok(existente, "Empresa actualizada exitosamente.");
        }
        catch (Exception ex)
        {
            return ApiResponse<Empresa>.Fail($"Error al actualizar la empresa: {ex.Message}");
        }
    }

    public async Task<ApiResponse<bool>> EliminarEmpresaAsync(int id)
    {
        try
        {
            var existente = await _empresaRepository.ObtenerPorIdAsync(id);
            if (existente == null)
            {
                return ApiResponse<bool>.Fail("Empresa no encontrada.");
            }

            bool eliminado = await _empresaRepository.EliminarAsync(id);
            if (!eliminado)
            {
                return ApiResponse<bool>.Fail("No se pudo eliminar la empresa.");
            }

            return ApiResponse<bool>.Ok(true, "Empresa eliminada exitosamente.");
        }
        catch (Exception ex)
        {
            return ApiResponse<bool>.Fail($"Error al eliminar la empresa: {ex.Message}");
        }
    }
}
