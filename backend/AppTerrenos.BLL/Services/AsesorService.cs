using AppTerrenos.BLL.Interfaces;
using AppTerrenos.DAL.Interfaces;
using AppTerrenos.Entities;
using AppTerrenos.Entities.Common;
using AppTerrenos.Entities.DTOs;

namespace AppTerrenos.BLL.Services;

public class AsesorService : IAsesorService
{
    private readonly IAsesorRepository _asesorRepository;

    public AsesorService(IAsesorRepository asesorRepository)
    {
        _asesorRepository = asesorRepository;
    }

    public async Task<ApiResponse<IEnumerable<Asesor>>> ListarAsesoresAsync()
    {
        try
        {
            var asesores = await _asesorRepository.ListarTodosAsync();
            return ApiResponse<IEnumerable<Asesor>>.Ok(asesores, "Asesores obtenidos correctamente.");
        }
        catch (Exception ex)
        {
            return ApiResponse<IEnumerable<Asesor>>.Fail($"Error al listar asesores: {ex.Message}");
        }
    }

    public async Task<ApiResponse<Asesor>> ObtenerAsesorPorIdAsync(string id)
    {
        try
        {
            if (string.IsNullOrWhiteSpace(id))
            {
                return ApiResponse<Asesor>.Fail("El ID del asesor es obligatorio.");
            }

            var asesor = await _asesorRepository.ObtenerPorIdAsync(id);
            if (asesor == null)
            {
                return ApiResponse<Asesor>.Fail($"No se encontró el asesor con ID '{id}'.");
            }

            return ApiResponse<Asesor>.Ok(asesor, "Asesor encontrado.");
        }
        catch (Exception ex)
        {
            return ApiResponse<Asesor>.Fail($"Error al obtener asesor: {ex.Message}");
        }
    }

    public async Task<ApiResponse<Asesor>> CrearAsesorAsync(CrearAsesorDto dto)
    {
        try
        {
            if (string.IsNullOrWhiteSpace(dto.Nombre))
            {
                return ApiResponse<Asesor>.Fail("El nombre del asesor es obligatorio.");
            }

            var id = string.IsNullOrWhiteSpace(dto.Id) ? $"a{Guid.NewGuid().ToString("N")[..8]}" : dto.Id;
            var empId = dto.EmpresaId ?? 1;
            var empNombre = !string.IsNullOrWhiteSpace(dto.EmpresaNombre) ? dto.EmpresaNombre : (!string.IsNullOrWhiteSpace(dto.Empresa) ? dto.Empresa : "Inmobiliaria Geoventas");
            var emp = !string.IsNullOrWhiteSpace(dto.Empresa) ? dto.Empresa : empNombre;

            var nuevo = new Asesor
            {
                Id = id,
                Nombre = dto.Nombre.Trim(),
                Telefono = dto.Telefono?.Trim(),
                Email = dto.Email?.Trim(),
                Dni = dto.Dni?.Trim(),
                TotalVentas = 0,
                Calificacion = 5.0m,
                Activo = true,
                FechaRegistro = DateTime.UtcNow,
                EmpresaId = empId,
                EmpresaNombre = empNombre,
                Empresa = emp
            };

            bool insertado = await _asesorRepository.InsertarAsync(nuevo);
            return insertado 
                ? ApiResponse<Asesor>.Ok(nuevo, "Asesor registrado exitosamente.") 
                : ApiResponse<Asesor>.Fail("No se pudo registrar el asesor.");
        }
        catch (Exception ex)
        {
            return ApiResponse<Asesor>.Fail($"Error al registrar asesor: {ex.Message}");
        }
    }

    public async Task<ApiResponse<Asesor>> ActualizarAsesorAsync(string id, ActualizarAsesorDto dto)
    {
        try
        {
            if (string.IsNullOrWhiteSpace(id))
            {
                return ApiResponse<Asesor>.Fail("El ID del asesor es obligatorio.");
            }

            var existente = await _asesorRepository.ObtenerPorIdAsync(id);
            if (existente == null)
            {
                return ApiResponse<Asesor>.Fail($"No se encontró el asesor con ID '{id}'.");
            }

            if (!string.IsNullOrWhiteSpace(dto.Nombre))
            {
                existente.Nombre = dto.Nombre.Trim();
            }

            if (dto.Telefono != null)
            {
                existente.Telefono = dto.Telefono.Trim();
            }

            if (dto.Email != null)
            {
                existente.Email = dto.Email.Trim();
            }

            if (dto.Dni != null)
            {
                existente.Dni = dto.Dni.Trim();
            }

            if (dto.Activo.HasValue)
            {
                existente.Activo = dto.Activo.Value;
            }

            if (dto.EmpresaId.HasValue)
            {
                existente.EmpresaId = dto.EmpresaId.Value;
            }

            if (!string.IsNullOrWhiteSpace(dto.Empresa))
            {
                existente.Empresa = dto.Empresa.Trim();
                existente.EmpresaNombre = dto.Empresa.Trim();
            }
            else if (!string.IsNullOrWhiteSpace(dto.EmpresaNombre))
            {
                existente.Empresa = dto.EmpresaNombre.Trim();
                existente.EmpresaNombre = dto.EmpresaNombre.Trim();
            }

            bool actualizado = await _asesorRepository.ActualizarAsync(existente);
            return actualizado
                ? ApiResponse<Asesor>.Ok(existente, "Datos del asesor actualizados exitosamente en la base de datos.")
                : ApiResponse<Asesor>.Fail("No se pudo actualizar los datos del asesor.");
        }
        catch (Exception ex)
        {
            return ApiResponse<Asesor>.Fail($"Error al actualizar asesor: {ex.Message}");
        }
    }

    public async Task<ApiResponse<bool>> CambiarEstadoAsesorAsync(string id, CambiarEstadoAsesorDto dto)
    {
        try
        {
            if (string.IsNullOrWhiteSpace(id))
            {
                return ApiResponse<bool>.Fail("El ID del asesor es obligatorio.");
            }

            bool cambiado = await _asesorRepository.CambiarEstadoAsync(id, dto.Activo);
            return cambiado 
                ? ApiResponse<bool>.Ok(true, $"Estado del asesor '{id}' actualizado a {(dto.Activo ? "Activo" : "Inactivo")}.") 
                : ApiResponse<bool>.Fail("No se pudo cambiar el estado del asesor.");
        }
        catch (Exception ex)
        {
            return ApiResponse<bool>.Fail($"Error al cambiar estado del asesor: {ex.Message}");
        }
    }

    public async Task<ApiResponse<bool>> EliminarAsesorAsync(string id)
    {
        try
        {
            if (string.IsNullOrWhiteSpace(id))
            {
                return ApiResponse<bool>.Fail("El ID del asesor es obligatorio.");
            }

            bool eliminado = await _asesorRepository.EliminarAsync(id);
            return eliminado 
                ? ApiResponse<bool>.Ok(true, "Asesor eliminado exitosamente.") 
                : ApiResponse<bool>.Fail("No se pudo eliminar el asesor.");
        }
        catch (Exception ex)
        {
            return ApiResponse<bool>.Fail($"Error al eliminar asesor: {ex.Message}");
        }
    }
}
