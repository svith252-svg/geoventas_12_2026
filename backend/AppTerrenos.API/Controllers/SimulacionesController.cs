using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using AppTerrenos.BLL.Interfaces;
using AppTerrenos.Entities;
using AppTerrenos.Entities.Common;
using AppTerrenos.Entities.DTOs;

namespace AppTerrenos.API.Controllers;

[ApiController]
[AllowAnonymous]
[Route("api/[controller]")]
public class SimulacionesController : ControllerBase
{
    private readonly ISimulacionService _simulacionService;

    public SimulacionesController(ISimulacionService simulacionService)
    {
        _simulacionService = simulacionService;
    }

    private (string Usuario, string Ip, int? EmpresaId) ObtenerContextoOperacion()
    {
        var usuario = User.Identity?.Name 
                   ?? User.FindFirstValue(ClaimTypes.Email) 
                   ?? User.FindFirstValue(ClaimTypes.NameIdentifier) 
                   ?? "UsuarioSimulador";

        var ip = HttpContext.Connection.RemoteIpAddress?.ToString() ?? "127.0.0.1";

        int? empresaId = null;
        var empClaim = User.FindFirstValue("empresaId") ?? User.FindFirstValue("EmpresaId");
        if (int.TryParse(empClaim, out var emp) && emp > 0)
        {
            empresaId = emp;
        }

        return (usuario, ip, empresaId);
    }

    /// <summary>
    /// Lista las simulaciones de crédito registradas, con filtros opcionales por asesor, proyecto, manzana y lote.
    /// </summary>
    [HttpGet]
    [ProducesResponseType(typeof(ApiResponse<IEnumerable<SimulacionCredito>>), StatusCodes.Status200OK)]
    public async Task<IActionResult> Listar(
        [FromQuery] string? proyectoId = null,
        [FromQuery] string? asesorId = null,
        [FromQuery] string? manzana = null,
        [FromQuery] string? loteNumero = null)
    {
        var (usuario, ip, empresaId) = ObtenerContextoOperacion();
        var filtro = new FiltroSimulacionesDto
        {
            EmpresaId = empresaId ?? 1,
            ProyectoId = proyectoId,
            AsesorId = asesorId,
            Manzana = manzana,
            LoteNumero = loteNumero
        };

        var res = await _simulacionService.ListarSimulacionesAsync(filtro);
        return Ok(res);
    }

    /// <summary>
    /// Obtiene una simulación específica por su ID, incluyendo el cronograma completo serializado.
    /// </summary>
    [HttpGet("{id:int}")]
    [ProducesResponseType(typeof(ApiResponse<SimulacionCredito>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<SimulacionCredito>), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> ObtenerPorId(int id)
    {
        var res = await _simulacionService.ObtenerSimulacionPorIdAsync(id);
        if (!res.Success) return NotFound(res);
        return Ok(res);
    }

    /// <summary>
    /// Guarda una nueva simulación de crédito con todos sus parámetros y cronograma.
    /// </summary>
    [HttpPost]
    [ProducesResponseType(typeof(ApiResponse<SimulacionCredito>), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ApiResponse<SimulacionCredito>), StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> Guardar([FromBody] RegistrarSimulacionDto dto)
    {
        var (usuario, ip, empresaId) = ObtenerContextoOperacion();
        if (!dto.EmpresaId.HasValue || dto.EmpresaId <= 0)
        {
            dto.EmpresaId = empresaId ?? 1;
        }
        var res = await _simulacionService.GuardarSimulacionAsync(dto, usuario, ip);
        if (!res.Success) return BadRequest(res);
        return StatusCode(StatusCodes.Status201Created, res);
    }

    /// <summary>
    /// Elimina (lógicamente) una simulación por su ID.
    /// </summary>
    [HttpDelete("{id:int}")]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Eliminar(int id)
    {
        var (usuario, ip, _) = ObtenerContextoOperacion();
        var res = await _simulacionService.EliminarSimulacionAsync(id, usuario, ip);
        if (!res.Success) return NotFound(res);
        return Ok(res);
    }
}
