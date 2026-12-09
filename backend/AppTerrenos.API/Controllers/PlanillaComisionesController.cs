using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using AppTerrenos.BLL.Interfaces;
using AppTerrenos.Entities;
using AppTerrenos.Entities.Common;
using AppTerrenos.Entities.DTOs;

namespace AppTerrenos.API.Controllers;

[ApiController]
[Authorize(Roles = "Owner,Propietario,Administrador,Gerente,Asesor,Asesor de Ventas,Vendedor")]
[Route("api/[controller]")]
[Route("api/planilla-comisiones")]
[Produces("application/json")]
public class PlanillaComisionesController : ControllerBase
{
    private readonly IPlanillaComisionService _service;
    private readonly ILogger<PlanillaComisionesController> _logger;

    public PlanillaComisionesController(
        IPlanillaComisionService service,
        ILogger<PlanillaComisionesController> logger)
    {
        _service = service;
        _logger = logger;
    }

    private (string Usuario, string Ip) ObtenerContextoOperacion()
    {
        var usuario = User?.Identity?.Name 
                   ?? User?.FindFirstValue(ClaimTypes.Email) 
                   ?? User?.FindFirstValue(ClaimTypes.NameIdentifier) 
                   ?? "UsuarioActual";

        var ip = HttpContext.Connection.RemoteIpAddress?.ToString() ?? "127.0.0.1";
        return (usuario, ip);
    }

    /// <summary>
    /// Lista los registros de la planilla de comisiones con filtros opcionales
    /// </summary>
    [HttpGet]
    [ProducesResponseType(typeof(ApiResponse<IEnumerable<PlanillaComision>>), StatusCodes.Status200OK)]
    public async Task<IActionResult> Listar(
        [FromQuery] string? proyectoId = null,
        [FromQuery] string? asesorId = null,
        [FromQuery] string? estado = null)
    {
        var res = await _service.ListarTodosAsync(proyectoId, asesorId, estado);
        return Ok(res);
    }

    /// <summary>
    /// Obtiene las métricas y resumen financiero de la planilla de comisiones
    /// </summary>
    [HttpGet("resumen")]
    [ProducesResponseType(typeof(ApiResponse<PlanillaComisionResumenDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> ObtenerResumen()
    {
        var res = await _service.ObtenerResumenAsync();
        return Ok(res);
    }

    /// <summary>
    /// Obtiene una comisión por su ID
    /// </summary>
    [HttpGet("{id:int}")]
    [ProducesResponseType(typeof(ApiResponse<PlanillaComision>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<PlanillaComision>), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> ObtenerPorId(int id)
    {
        var res = await _service.ObtenerPorIdAsync(id);
        if (!res.Success) return NotFound(res);
        return Ok(res);
    }

    /// <summary>
    /// Registra un nuevo pago / liquidación de comisión por venta de lote
    /// </summary>
    [HttpPost]
    [Authorize(Roles = "Owner,Propietario,Administrador")]
    [ProducesResponseType(typeof(ApiResponse<PlanillaComision>), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ApiResponse<PlanillaComision>), StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> Registrar([FromBody] RegistrarPlanillaComisionDto dto)
    {
        if (dto == null)
            return BadRequest(ApiResponse<PlanillaComision>.Fail("Datos de comisión inválidos."));

        var (usuario, ip) = ObtenerContextoOperacion();
        var res = await _service.RegistrarAsync(dto, usuario, ip);
        if (!res.Success) return BadRequest(res);

        return StatusCode(StatusCodes.Status201Created, res);
    }

    /// <summary>
    /// Registra en lote / masivo una lista de liquidaciones de comisiones (Hoja Excel)
    /// </summary>
    [HttpPost("masivo")]
    [Authorize(Roles = "Owner,Propietario,Administrador")]
    [ProducesResponseType(typeof(ApiResponse<IEnumerable<PlanillaComision>>), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ApiResponse<IEnumerable<PlanillaComision>>), StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> RegistrarMasivo([FromBody] List<RegistrarPlanillaComisionDto> dtos)
    {
        if (dtos == null || dtos.Count == 0)
            return BadRequest(ApiResponse<IEnumerable<PlanillaComision>>.Fail("Debe enviar al menos una liquidación de comisión."));

        var (usuario, ip) = ObtenerContextoOperacion();
        var guardados = new List<PlanillaComision>();
        foreach (var dto in dtos)
        {
            var res = await _service.RegistrarAsync(dto, usuario, ip);
            if (res.Success && res.Data != null)
            {
                guardados.Add(res.Data);
            }
        }

        return StatusCode(StatusCodes.Status201Created, ApiResponse<IEnumerable<PlanillaComision>>.Ok(guardados, $"{guardados.Count} liquidaciones de comisión registradas correctamente."));
    }

    /// <summary>
    /// Actualiza un registro existente de la planilla de comisiones
    /// </summary>
    [HttpPut("{id:int}")]
    [Authorize(Roles = "Owner,Propietario,Administrador")]
    [ProducesResponseType(typeof(ApiResponse<PlanillaComision>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<PlanillaComision>), StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> Actualizar(int id, [FromBody] ActualizarPlanillaComisionDto dto)
    {
        if (dto == null || dto.Id != id)
        {
            if (dto != null) dto.Id = id;
            else return BadRequest(ApiResponse<PlanillaComision>.Fail("Datos de comisión inválidos."));
        }

        var (usuario, ip) = ObtenerContextoOperacion();
        var res = await _service.ActualizarAsync(dto, usuario, ip);
        if (!res.Success) return BadRequest(res);

        return Ok(res);
    }

    /// <summary>
    /// Anula o elimina lógicamente una comisión registrada
    /// </summary>
    [HttpDelete("{id:int}")]
    [Authorize(Roles = "Owner,Propietario,Administrador")]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> Eliminar(int id)
    {
        var (usuario, ip) = ObtenerContextoOperacion();
        var res = await _service.EliminarLogicoAsync(id, usuario, ip);
        if (!res.Success) return BadRequest(res);

        return Ok(res);
    }
}
