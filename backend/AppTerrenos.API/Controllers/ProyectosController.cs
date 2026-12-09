using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using AppTerrenos.BLL.Interfaces;
using AppTerrenos.Entities;
using AppTerrenos.Entities.Common;
using AppTerrenos.Entities.DTOs;

namespace AppTerrenos.API.Controllers;

[ApiController]
[Route("api/[controller]")]
[Route("api/proyecto")]
[AllowAnonymous]
public class ProyectosController : ControllerBase
{
    private readonly IProyectoService _proyectoService;
    private readonly ILoteService _loteService;
    private readonly IAsesorService _asesorService;

    public ProyectosController(
        IProyectoService proyectoService,
        ILoteService loteService,
        IAsesorService asesorService)
    {
        _proyectoService = proyectoService;
        _loteService = loteService;
        _asesorService = asesorService;
    }

    /// <summary>
    /// Obtiene todos los proyectos inmobiliarios activos
    /// </summary>
    [HttpGet]
    [AllowAnonymous]
    [ProducesResponseType(typeof(ApiResponse<IEnumerable<Proyecto>>), StatusCodes.Status200OK)]
    public async Task<IActionResult> Listar()
    {
        var respuesta = await _proyectoService.ListarProyectosAsync();
        return Ok(respuesta);
    }

    /// <summary>
    /// Obtiene el detalle de un proyecto por su ID
    /// </summary>
    [HttpGet("{id}")]
    [AllowAnonymous]
    [ProducesResponseType(typeof(ApiResponse<Proyecto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<Proyecto>), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> ObtenerPorId(string id)
    {
        var respuesta = await _proyectoService.ObtenerProyectoPorIdAsync(id);
        if (!respuesta.Success)
        {
            return NotFound(respuesta);
        }
        return Ok(respuesta);
    }

    /// <summary>
    /// Obtiene información pública de un proyecto para el visor de clientes (solo lectura, sin precios ni datos sensibles)
    /// </summary>
    [HttpGet("{id}/publico")]
    [AllowAnonymous]
    [ProducesResponseType(typeof(ApiResponse<ProyectoPublicoDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<ProyectoPublicoDto>), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> ObtenerPublico(string id)
    {
        var proyectoRes = await _proyectoService.ObtenerProyectoPorIdAsync(id);
        if (!proyectoRes.Success || proyectoRes.Data == null)
        {
            return NotFound(ApiResponse<ProyectoPublicoDto>.Fail("Proyecto no encontrado."));
        }

        var lotesRes = await _loteService.ListarLotesPorProyectoAsync(id);
        var asesoresRes = await _asesorService.ListarAsesoresAsync();

        var lotes = lotesRes.Data ?? Enumerable.Empty<Lote>();
        var areas = lotes.Select(l => l.Area).Where(a => a > 0).OrderBy(a => a).ToList();

        var asesores = (asesoresRes.Data ?? Enumerable.Empty<Asesor>())
            .Where(a => a.Activo && !string.IsNullOrWhiteSpace(a.Telefono))
            .Select(a => new AsesorPublicoDto
            {
                Id = a.Id,
                Nombre = a.Nombre,
                Telefono = a.Telefono,
                Cargo = "Asesor Comercial"
            })
            .ToList();

        var dto = new ProyectoPublicoDto
        {
            Id = proyectoRes.Data.Id,
            Titulo = proyectoRes.Data.Titulo,
            Ubicacion = proyectoRes.Data.Ubicacion,
            Descripcion = proyectoRes.Data.Descripcion,
            AreaMinM2 = areas.Count > 0 ? areas.First() : 0,
            AreaMaxM2 = areas.Count > 0 ? areas.Last() : 0,
            AreasLotes = areas.Distinct().ToList(),
            Asesores = asesores
        };

        return Ok(ApiResponse<ProyectoPublicoDto>.Ok(dto));
    }

    /// <summary>
    /// Registra un nuevo proyecto inmobiliario. Restringido a Administradores, Gerentes y Asesores Principales.
    /// </summary>
    [HttpPost]
    [Authorize(Roles = "Owner,Propietario,Administrador,Gerente,Asesor Principal")]
    [ProducesResponseType(typeof(ApiResponse<Proyecto>), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ApiResponse<Proyecto>), StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> Crear([FromBody] CrearProyectoDto dto)
    {
        if (dto == null)
        {
            return BadRequest(ApiResponse<Proyecto>.Fail("Datos de proyecto inválidos."));
        }

        var respuesta = await _proyectoService.CrearProyectoAsync(dto);
        if (!respuesta.Success)
        {
            return BadRequest(respuesta);
        }
        return CreatedAtAction(nameof(ObtenerPorId), new { id = respuesta.Data?.Id }, respuesta);
    }

    /// <summary>
    /// Actualiza la información de un proyecto existente. Restringido a Administradores, Gerentes y Asesores Principales.
    /// </summary>
    [HttpPut("{id}")]
    [Authorize(Roles = "Owner,Propietario,Administrador,Gerente,Asesor Principal")]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> Actualizar(string id, [FromBody] ActualizarProyectoDto dto)
    {
        if (dto == null)
        {
            return BadRequest(ApiResponse<bool>.Fail("Datos de actualización inválidos."));
        }

        var respuesta = await _proyectoService.ActualizarProyectoAsync(id, dto);
        if (!respuesta.Success)
        {
            return BadRequest(respuesta);
        }
        return Ok(respuesta);
    }

    /// <summary>
    /// Elimina lógicamente un proyecto inmobiliario. Restringido a Administradores, Gerentes y Asesores Principales.
    /// </summary>
    [HttpDelete("{id}")]
    [Authorize(Roles = "Owner,Propietario,Administrador,Gerente,Asesor Principal")]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> Eliminar(string id)
    {
        var respuesta = await _proyectoService.EliminarProyectoAsync(id);
        if (!respuesta.Success)
        {
            return BadRequest(respuesta);
        }
        return Ok(respuesta);
    }
}
