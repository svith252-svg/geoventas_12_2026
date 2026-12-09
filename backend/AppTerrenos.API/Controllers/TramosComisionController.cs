using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using AppTerrenos.BLL.Interfaces;
using AppTerrenos.Entities;
using AppTerrenos.Entities.Common;
using AppTerrenos.Entities.DTOs;

namespace AppTerrenos.API.Controllers;

[ApiController]
[Authorize(Roles = "Owner,Propietario,Administrador,Gerente")]
[Route("api/[controller]")]
[Route("api/tramos-comision")]
[Produces("application/json")]
public class TramosComisionController : ControllerBase
{
    private readonly ITramoComisionService _service;

    public TramosComisionController(ITramoComisionService service)
    {
        _service = service;
    }

    /// <summary>
    /// Lista los tramos de comisión configurados
    /// </summary>
    [HttpGet]
    [ProducesResponseType(typeof(ApiResponse<IEnumerable<TramoComision>>), StatusCodes.Status200OK)]
    public async Task<IActionResult> Listar([FromQuery] string? proyectoId = null, [FromQuery] string? asesorId = null)
    {
        var res = await _service.ListarTodosAsync(proyectoId, asesorId);
        return Ok(res);
    }

    /// <summary>
    /// Obtiene un tramo por su ID
    /// </summary>
    [HttpGet("{id:int}")]
    [ProducesResponseType(typeof(ApiResponse<TramoComision>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<TramoComision>), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> ObtenerPorId(int id)
    {
        var res = await _service.ObtenerPorIdAsync(id);
        if (!res.Success) return NotFound(res);
        return Ok(res);
    }

    /// <summary>
    /// Calcula el porcentaje y monto de comisión según los tramos configurados
    /// </summary>
    [HttpPost("calcular")]
    [ProducesResponseType(typeof(ApiResponse<CalcularComisionResponseDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> CalcularComision([FromBody] CalcularComisionRequestDto dto)
    {
        var res = await _service.CalcularComisionAsync(dto);
        return Ok(res);
    }

    /// <summary>
    /// Registra un nuevo tramo de comisión
    /// </summary>
    [HttpPost]
    [ProducesResponseType(typeof(ApiResponse<TramoComision>), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ApiResponse<TramoComision>), StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> Registrar([FromBody] RegistrarTramoComisionDto dto)
    {
        var res = await _service.RegistrarAsync(dto);
        if (!res.Success) return BadRequest(res);
        return StatusCode(StatusCodes.Status201Created, res);
    }

    /// <summary>
    /// Actualiza un tramo de comisión existente
    /// </summary>
    [HttpPut("{id:int}")]
    [ProducesResponseType(typeof(ApiResponse<TramoComision>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<TramoComision>), StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> Actualizar(int id, [FromBody] ActualizarTramoComisionDto dto)
    {
        if (dto.Id != id) dto.Id = id;
        var res = await _service.ActualizarAsync(dto);
        if (!res.Success) return BadRequest(res);
        return Ok(res);
    }

    /// <summary>
    /// Elimina lógicamente un tramo de comisión
    /// </summary>
    [HttpDelete("{id:int}")]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> Eliminar(int id)
    {
        var res = await _service.EliminarLogicoAsync(id);
        if (!res.Success) return BadRequest(res);
        return Ok(res);
    }
}
