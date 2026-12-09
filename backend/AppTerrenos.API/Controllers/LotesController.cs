using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using AppTerrenos.BLL.Interfaces;
using AppTerrenos.Entities;
using AppTerrenos.Entities.Common;
using AppTerrenos.Entities.DTOs;

namespace AppTerrenos.API.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class LotesController : ControllerBase
{
    private readonly ILoteService _loteService;

    public LotesController(ILoteService loteService)
    {
        _loteService = loteService;
    }

    /// <summary>
    /// Lista todos los lotes pertenecientes a un proyecto
    /// </summary>
    [HttpGet("proyecto/{proyectoId}")]
    [AllowAnonymous]
    [ProducesResponseType(typeof(ApiResponse<IEnumerable<Lote>>), StatusCodes.Status200OK)]
    public async Task<IActionResult> ListarPorProyecto(string proyectoId)
    {
        var respuesta = await _loteService.ListarLotesPorProyectoAsync(proyectoId);
        return Ok(respuesta);
    }

    /// <summary>
    /// Obtiene la información detallada de un lote específico
    /// </summary>
    [HttpGet("{id}")]
    [AllowAnonymous]
    [ProducesResponseType(typeof(ApiResponse<Lote>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<Lote>), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> ObtenerPorId(string id)
    {
        var respuesta = await _loteService.ObtenerLotePorIdAsync(id);
        if (!respuesta.Success)
        {
            return NotFound(respuesta);
        }
        return Ok(respuesta);
    }

    /// <summary>
    /// Registra un nuevo lote en un proyecto y manzana.
    /// </summary>
    [HttpPost]
    [Authorize(Roles = "Owner,Propietario,Dueño,Administrador,Gerente,Asesor Principal")]
    [ProducesResponseType(typeof(ApiResponse<Lote>), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ApiResponse<Lote>), StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> Crear([FromBody] CrearLoteDto dto)
    {
        if (dto == null)
        {
            return BadRequest(ApiResponse<Lote>.Fail("Datos de lote inválidos."));
        }

        var respuesta = await _loteService.CrearLoteAsync(dto);
        if (!respuesta.Success)
        {
            return BadRequest(respuesta);
        }
        return CreatedAtAction(nameof(ObtenerPorId), new { id = respuesta.Data?.Id }, respuesta);
    }

    /// <summary>
    /// Actualiza los atributos de un lote (área, precio, servicios).
    /// </summary>
    [HttpPut("{id}")]
    [Authorize(Roles = "Owner,Propietario,Dueño,Administrador,SuperAdmin,Gerente")]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> Actualizar(string id, [FromBody] ActualizarLoteDto dto)
    {
        if (dto == null)
        {
            return BadRequest(ApiResponse<bool>.Fail("Datos de actualización inválidos."));
        }

        var respuesta = await _loteService.ActualizarLoteAsync(id, dto);
        if (!respuesta.Success)
        {
            return BadRequest(respuesta);
        }
        return Ok(respuesta);
    }

    /// <summary>
    /// Actualiza el estado comercial de un lote (Disponible, Reservado, Vendido). Restringido a Administradores, Gerentes y Asesores Principales.
    /// </summary>
    [HttpPut("{id}/estado")]
    [Authorize(Roles = "Owner,Propietario,Dueño,Administrador,SuperAdmin,Gerente")]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> ActualizarEstado(string id, [FromBody] ActualizarEstadoLoteDto dto)
    {
        if (dto == null)
        {
            return BadRequest(ApiResponse<bool>.Fail("Datos de estado inválidos."));
        }

        var respuesta = await _loteService.ActualizarEstadoLoteAsync(id, dto);
        if (!respuesta.Success)
        {
            return BadRequest(respuesta);
        }
        return Ok(respuesta);
    }

    /// <summary>
    /// Elimina un lote de la base de datos. Restringido a Administradores, Gerentes y Asesores Principales.
    /// </summary>
    [HttpDelete("{id}")]
    [Authorize(Roles = "Owner,Propietario,Administrador,Gerente,Asesor Principal")]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> Eliminar(string id)
    {
        var respuesta = await _loteService.EliminarLoteAsync(id);
        if (!respuesta.Success)
        {
            return BadRequest(respuesta);
        }
        return Ok(respuesta);
    }

    /// <summary>
    /// Genera la data detallada para la pantalla e impresión de lotes
    /// </summary>
    [HttpGet("reporte-impresion")]
    [ProducesResponseType(typeof(ApiResponse<IEnumerable<ReporteLoteImpresionDto>>), StatusCodes.Status200OK)]
    public async Task<IActionResult> ObtenerReporteImpresion(
        [FromQuery] string? proyectoId = null, 
        [FromQuery] string? manzanaId = null, 
        [FromQuery] string? estado = null)
    {
        var respuesta = await _loteService.ObtenerReporteImpresionAsync(proyectoId, manzanaId, estado);
        return Ok(respuesta);
    }
}
