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
public class AsesoresController : ControllerBase
{
    private readonly IAsesorService _asesorService;

    public AsesoresController(IAsesorService asesorService)
    {
        _asesorService = asesorService;
    }

    /// <summary>
    /// Lista todos los asesores y usuarios comerciales del sistema
    /// </summary>
    [HttpGet]
    [AllowAnonymous]
    [ProducesResponseType(typeof(ApiResponse<IEnumerable<Asesor>>), StatusCodes.Status200OK)]
    public async Task<IActionResult> Listar()
    {
        var res = await _asesorService.ListarAsesoresAsync();
        return Ok(res);
    }

    /// <summary>
    /// Obtiene los datos de un asesor por su ID
    /// </summary>
    [HttpGet("{id}")]
    [Authorize(Roles = "Owner,Propietario,Administrador,Gerente,Asesor,Asesor de Ventas,Vendedor,Cajero")]
    [ProducesResponseType(typeof(ApiResponse<Asesor>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<Asesor>), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> ObtenerPorId(string id)
    {
        var res = await _asesorService.ObtenerAsesorPorIdAsync(id);
        if (!res.Success) return NotFound(res);
        return Ok(res);
    }

    /// <summary>
    /// Registra un nuevo asesor comercial.
    /// </summary>
    [HttpPost]
    [Authorize(Roles = "Owner,Propietario,Administrador")]
    [ProducesResponseType(typeof(ApiResponse<Asesor>), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ApiResponse<Asesor>), StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> Crear([FromBody] CrearAsesorDto dto)
    {
        if (dto == null)
            return BadRequest(ApiResponse<Asesor>.Fail("Datos de asesor inválidos."));

        var res = await _asesorService.CrearAsesorAsync(dto);
        if (!res.Success) return BadRequest(res);
        return CreatedAtAction(nameof(ObtenerPorId), new { id = res.Data?.Id }, res);
    }

    /// <summary>
    /// Actualiza los datos de un asesor.
    /// </summary>
    [HttpPut("{id}")]
    [Authorize(Roles = "Owner,Propietario,Administrador")]
    [ProducesResponseType(typeof(ApiResponse<Asesor>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<Asesor>), StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> Actualizar(string id, [FromBody] ActualizarAsesorDto dto)
    {
        if (dto == null)
            return BadRequest(ApiResponse<Asesor>.Fail("Datos de actualización inválidos."));

        var res = await _asesorService.ActualizarAsesorAsync(id, dto);
        if (!res.Success) return BadRequest(res);
        return Ok(res);
    }

    /// <summary>
    /// Activa o desactiva a un asesor.
    /// </summary>
    [HttpPatch("{id}/estado")]
    [Authorize(Roles = "Owner,Propietario,Administrador")]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> CambiarEstado(string id, [FromBody] CambiarEstadoAsesorDto dto)
    {
        if (dto == null)
            return BadRequest(ApiResponse<bool>.Fail("Datos de estado inválidos."));

        var res = await _asesorService.CambiarEstadoAsesorAsync(id, dto);
        if (!res.Success) return BadRequest(res);
        return Ok(res);
    }

    /// <summary>
    /// Elimina a un asesor del sistema.
    /// </summary>
    [HttpDelete("{id}")]
    [Authorize(Roles = "Owner,Propietario,Administrador")]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> Eliminar(string id)
    {
        var res = await _asesorService.EliminarAsesorAsync(id);
        if (!res.Success) return BadRequest(res);
        return Ok(res);
    }
}
