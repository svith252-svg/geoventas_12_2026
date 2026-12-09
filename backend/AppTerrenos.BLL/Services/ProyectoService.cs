using AppTerrenos.BLL.Interfaces;
using AppTerrenos.DAL.Interfaces;
using AppTerrenos.Entities;
using AppTerrenos.Entities.Common;
using AppTerrenos.Entities.DTOs;

namespace AppTerrenos.BLL.Services;

public class ProyectoService : IProyectoService
{
    private readonly IProyectoRepository _proyectoRepository;

    public ProyectoService(IProyectoRepository proyectoRepository)
    {
        _proyectoRepository = proyectoRepository;
    }

    public async Task<ApiResponse<IEnumerable<Proyecto>>> ListarProyectosAsync()
    {
        try
        {
            var proyectos = (await _proyectoRepository.ListarTodosAsync())
                .OrderBy(p => p.Titulo ?? string.Empty, StringComparer.CurrentCultureIgnoreCase);
            return ApiResponse<IEnumerable<Proyecto>>.Ok(proyectos, "Proyectos recuperados correctamente.");
        }
        catch (Exception ex)
        {
            return ApiResponse<IEnumerable<Proyecto>>.Fail($"Error al obtener proyectos: {ex.Message}");
        }
    }

    public async Task<ApiResponse<Proyecto>> ObtenerProyectoPorIdAsync(string id)
    {
        try
        {
            if (string.IsNullOrWhiteSpace(id))
            {
                return ApiResponse<Proyecto>.Fail("El ID del proyecto es obligatorio.");
            }

            var proyecto = await _proyectoRepository.ObtenerPorIdAsync(id);
            if (proyecto == null)
            {
                return ApiResponse<Proyecto>.Fail($"No se encontró el proyecto con ID '{id}'.");
            }

            return ApiResponse<Proyecto>.Ok(proyecto, "Proyecto encontrado con éxito.");
        }
        catch (Exception ex)
        {
            return ApiResponse<Proyecto>.Fail($"Error al consultar proyecto: {ex.Message}");
        }
    }

    public async Task<ApiResponse<Proyecto>> CrearProyectoAsync(CrearProyectoDto dto)
    {
        try
        {
            if (string.IsNullOrWhiteSpace(dto.Titulo))
            {
                return ApiResponse<Proyecto>.Fail("El título del proyecto es obligatorio.");
            }

            var ubicacion = !string.IsNullOrWhiteSpace(dto.Ubicacion)
                ? dto.Ubicacion.Trim()
                : string.Join(", ", new[] { dto.Ciudad, dto.Distrito, dto.Provincia }.Where(s => !string.IsNullOrWhiteSpace(s)));

            if (string.IsNullOrWhiteSpace(ubicacion))
            {
                ubicacion = "Ubicación pendiente";
            }

            if (dto.TotalLotes < 0)
            {
                return ApiResponse<Proyecto>.Fail("El número total de lotes no puede ser negativo.");
            }

            var id = string.IsNullOrWhiteSpace(dto.Id) ? $"p{DateTime.UtcNow.Ticks % 100000}" : dto.Id;

            var nuevoProyecto = new Proyecto
            {
                Id = id,
                Titulo = dto.Titulo.Trim(),
                Ubicacion = ubicacion,
                Descripcion = dto.Descripcion?.Trim(),
                TotalLotes = dto.TotalLotes,
                LotesDisponibles = dto.TotalLotes,
                LotesReservados = 0,
                LotesVendidos = 0,
                RangoPrecio = dto.RangoPrecio,
                ImagenUrl = dto.ImagenUrl,
                AreaTotal = dto.AreaTotal,
                ProvinciaId = dto.ProvinciaId,
                DistritoId = dto.DistritoId,
                CiudadId = dto.CiudadId,
                Provincia = dto.Provincia,
                Distrito = dto.Distrito,
                Ciudad = dto.Ciudad,
                PartidaRegistral = dto.PartidaRegistral,
                Perimetro = dto.Perimetro,
                FechaRegistro = DateTime.UtcNow,
                Activo = true
            };

            bool insertado = await _proyectoRepository.InsertarAsync(nuevoProyecto);
            if (!insertado)
            {
                return ApiResponse<Proyecto>.Fail("No se pudo registrar el proyecto en la base de datos.");
            }

            return ApiResponse<Proyecto>.Ok(nuevoProyecto, "Proyecto creado exitosamente.");
        }
        catch (Exception ex)
        {
            return ApiResponse<Proyecto>.Fail($"Error al registrar proyecto: {ex.Message}");
        }
    }

    public async Task<ApiResponse<bool>> ActualizarProyectoAsync(string id, ActualizarProyectoDto dto)
    {
        try
        {
            if (string.IsNullOrWhiteSpace(id))
            {
                return ApiResponse<bool>.Fail("El ID del proyecto es obligatorio.");
            }

            if (string.IsNullOrWhiteSpace(dto.Titulo))
            {
                return ApiResponse<bool>.Fail("El título no puede estar vacío.");
            }

            var existente = await _proyectoRepository.ObtenerPorIdAsync(id);
            if (existente == null)
            {
                return ApiResponse<bool>.Fail($"No se encontró el proyecto '{id}'.");
            }

            var ubicacion = !string.IsNullOrWhiteSpace(dto.Ubicacion)
                ? dto.Ubicacion.Trim()
                : string.Join(", ", new[] { dto.Ciudad, dto.Distrito, dto.Provincia }.Where(s => !string.IsNullOrWhiteSpace(s)));

            existente.Titulo = dto.Titulo.Trim();
            if (!string.IsNullOrWhiteSpace(ubicacion))
            {
                existente.Ubicacion = ubicacion;
            }
            existente.Descripcion = dto.Descripcion?.Trim();
            existente.RangoPrecio = dto.RangoPrecio;
            existente.ImagenUrl = dto.ImagenUrl;
            existente.AreaTotal = dto.AreaTotal;
            existente.ProvinciaId = dto.ProvinciaId;
            existente.DistritoId = dto.DistritoId;
            existente.CiudadId = dto.CiudadId;
            existente.Provincia = dto.Provincia;
            existente.Distrito = dto.Distrito;
            existente.Ciudad = dto.Ciudad;
            existente.PartidaRegistral = dto.PartidaRegistral;
            existente.Perimetro = dto.Perimetro;

            bool actualizado = await _proyectoRepository.ActualizarAsync(existente);
            return actualizado 
                ? ApiResponse<bool>.Ok(true, "Proyecto actualizado con éxito.") 
                : ApiResponse<bool>.Fail("No se pudo actualizar el proyecto.");
        }
        catch (Exception ex)
        {
            return ApiResponse<bool>.Fail($"Error al actualizar proyecto: {ex.Message}");
        }
    }

    public async Task<ApiResponse<bool>> EliminarProyectoAsync(string id)
    {
        try
        {
            if (string.IsNullOrWhiteSpace(id))
            {
                return ApiResponse<bool>.Fail("El ID del proyecto es obligatorio.");
            }

            bool eliminado = await _proyectoRepository.EliminarAsync(id);
            return eliminado 
                ? ApiResponse<bool>.Ok(true, "Proyecto eliminado lógicamente.") 
                : ApiResponse<bool>.Fail("No se pudo eliminar el proyecto.");
        }
        catch (Exception ex)
        {
            return ApiResponse<bool>.Fail($"Error al eliminar proyecto: {ex.Message}");
        }
    }
}
