using System.Security.Claims;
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
public class EgresosController : ControllerBase
{
    private readonly IEgresoService _egresoService;

    public EgresosController(IEgresoService egresoService)
    {
        _egresoService = egresoService;
    }

    private (string Usuario, string Ip) ObtenerContextoOperacion()
    {
        var usuario = User.FindFirstValue(ClaimTypes.Email)
                   ?? User.Identity?.Name 
                   ?? User.FindFirstValue(ClaimTypes.NameIdentifier) 
                   ?? "UsuarioAutenticado";

        var ip = HttpContext.Connection.RemoteIpAddress?.ToString() ?? "127.0.0.1";
        return (usuario, ip);
    }

    /// <summary>
    /// Lista todos los egresos activos del sistema
    /// </summary>
    [HttpGet]
    [ProducesResponseType(typeof(ApiResponse<IEnumerable<Egreso>>), StatusCodes.Status200OK)]
    public async Task<IActionResult> Listar()
    {
        var res = await _egresoService.ListarEgresosAsync();
        return Ok(res);
    }

    /// <summary>
    /// Obtiene un egreso específico por su ID
    /// </summary>
    [HttpGet("{id:int}")]
    [ProducesResponseType(typeof(ApiResponse<Egreso>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<Egreso>), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> ObtenerPorId(int id)
    {
        var res = await _egresoService.ObtenerEgresoPorIdAsync(id);
        if (!res.Success) return NotFound(res);
        return Ok(res);
    }

    /// <summary>
    /// Registra una salida de dinero / egreso con trazabilidad y auditoría
    /// </summary>
    [HttpPost]
    [Authorize(Roles = "Owner,Propietario,Dueño,Administrador,Cajero,Cajera")]
    [ProducesResponseType(typeof(ApiResponse<Egreso>), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ApiResponse<Egreso>), StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> Registrar([FromBody] RegistrarEgresoDto dto)
    {
        if (dto == null)
            return BadRequest(ApiResponse<Egreso>.Fail("Datos de egreso inválidos."));

        var (usuario, ip) = ObtenerContextoOperacion();
        var res = await _egresoService.RegistrarEgresoAsync(dto, usuario,
            rol: User.FindFirstValue(ClaimTypes.Role), ipAddress: ip);
        if (!res.Success) return BadRequest(res);

        return StatusCode(StatusCodes.Status201Created, res);
    }

    /// <summary>
    /// Borrado lógico de un egreso. Restringido a Administradores, Gerentes y Asesores Principales con bitácora de auditoría.
    /// </summary>
    [HttpDelete("{id:int}")]
    [Authorize(Roles = "Owner,Propietario,Administrador,Gerente,Asesor Principal")]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> Eliminar(int id)
    {
        var (usuario, ip) = ObtenerContextoOperacion();
        var res = await _egresoService.EliminarEgresoAsync(id, usuario,
            rol: User.FindFirstValue(ClaimTypes.Role), ipAddress: ip);
        if (!res.Success) return BadRequest(res);
        return Ok(res);
    }
}
