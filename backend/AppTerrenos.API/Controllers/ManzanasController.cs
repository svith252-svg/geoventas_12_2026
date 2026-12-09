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
public class ManzanasController : ControllerBase
{
    private readonly IManzanaService _manzanaService;

    public ManzanasController(IManzanaService manzanaService)
    {
        _manzanaService = manzanaService;
    }

    /// <summary>
    /// Lista todas las manzanas asociadas a un proyecto
    /// </summary>
    [HttpGet("proyecto/{proyectoId}")]
    [AllowAnonymous]
    [ProducesResponseType(typeof(ApiResponse<IEnumerable<Manzana>>), StatusCodes.Status200OK)]
    public async Task<IActionResult> ListarPorProyecto(string proyectoId)
    {
        var res = await _manzanaService.ListarPorProyectoAsync(proyectoId);
        return Ok(res);
    }

    /// <summary>
    /// Registra una nueva manzana en el proyecto. Restringido a Administradores, Gerentes y Asesores Principales.
    /// </summary>
    [HttpPost]
    [Authorize(Roles = "Owner,Propietario,Administrador,Gerente,Asesor Principal")]
    [ProducesResponseType(typeof(ApiResponse<Manzana>), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ApiResponse<Manzana>), StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> Crear([FromBody] CrearManzanaDto dto)
    {
        if (dto == null)
            return BadRequest(ApiResponse<Manzana>.Fail("Datos de manzana inválidos."));

        var res = await _manzanaService.CrearManzanaAsync(dto);
        if (!res.Success) return BadRequest(res);
        return StatusCode(StatusCodes.Status201Created, res);
    }

    /// <summary>
    /// Actualiza los datos de una manzana existente. Restringido a Administradores, Gerentes y Asesores Principales.
    /// </summary>
    [HttpPut("{id}")]
    [Authorize(Roles = "Owner,Propietario,Administrador,Gerente,Asesor Principal")]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> Actualizar(string id, [FromBody] ActualizarManzanaDto dto)
    {
        if (dto == null)
            return BadRequest(ApiResponse<bool>.Fail("Datos de manzana inválidos."));

        var res = await _manzanaService.ActualizarManzanaAsync(id, dto);
        if (!res.Success) return BadRequest(res);
        return Ok(res);
    }

    /// <summary>
    /// Elimina una manzana del proyecto. Restringido a Administradores, Gerentes y Asesores Principales.
    /// </summary>
    [HttpDelete("{id}")]
    [Authorize(Roles = "Owner,Propietario,Administrador,Gerente,Asesor Principal")]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> Eliminar(string id)
    {
        var res = await _manzanaService.EliminarManzanaAsync(id);
        if (!res.Success) return BadRequest(res);
        return Ok(res);
    }
}
