using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using AppTerrenos.BLL.Interfaces;
using AppTerrenos.Entities.Common;
using AppTerrenos.Entities.DTOs;

namespace AppTerrenos.API.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class CajaController : ControllerBase
{
    private readonly ICajaService _cajaService;

    public CajaController(ICajaService cajaService)
    {
        _cajaService = cajaService;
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
    /// Obtiene la caja que actualmente se encuentra abierta en el sistema
    /// </summary>
    [HttpGet("activa")]
    [ProducesResponseType(typeof(ApiResponse<CajaResumenDto?>), StatusCodes.Status200OK)]
    public async Task<IActionResult> ObtenerCajaActiva()
    {
        var respuesta = await _cajaService.ObtenerCajaActivaAsync();
        return Ok(respuesta);
    }

    /// <summary>
    /// Obtiene el historial completo de cajas activas (abiertas y cerradas)
    /// </summary>
    [HttpGet("historial")]
    [ProducesResponseType(typeof(ApiResponse<IEnumerable<CajaResumenDto>>), StatusCodes.Status200OK)]
    public async Task<IActionResult> ListarHistorial()
    {
        var respuesta = await _cajaService.ListarHistorialAsync();
        return Ok(respuesta);
    }

    /// <summary>
    /// Obtiene los detalles de una caja específica por su Id
    /// </summary>
    [HttpGet("{id:int}")]
    [ProducesResponseType(typeof(ApiResponse<CajaResumenDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<CajaResumenDto>), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> ObtenerPorId(int id)
    {
        var respuesta = await _cajaService.ObtenerPorIdAsync(id);
        if (!respuesta.Success)
        {
            return NotFound(respuesta);
        }
        return Ok(respuesta);
    }

    /// <summary>
    /// Realiza la apertura de un nuevo turno de caja con registro de auditoría financiera
    /// </summary>
    [HttpPost("apertura")]
    [Authorize(Roles = "Owner,Propietario,Dueño,Administrador,Cajero,Cajera")]
    [ProducesResponseType(typeof(ApiResponse<CajaResumenDto>), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ApiResponse<CajaResumenDto>), StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> AbrirCaja([FromBody] AperturaCajaDto dto)
    {
        if (dto == null)
        {
            return BadRequest(ApiResponse<CajaResumenDto>.Fail("Datos de apertura inválidos."));
        }

        var (usuario, ip) = ObtenerContextoOperacion();
        var rol = User.FindFirstValue(ClaimTypes.Role) ?? "Administrador";
        if (rol.Equals("Owner", StringComparison.OrdinalIgnoreCase) || rol.Equals("Propietario", StringComparison.OrdinalIgnoreCase))
        {
            rol = "Administrador";
        }
        var respuesta = await _cajaService.AbrirCajaAsync(dto, usuario,
            rol: rol, ipAddress: ip);
        if (!respuesta.Success)
        {
            return BadRequest(respuesta);
        }
        return CreatedAtAction(nameof(ObtenerPorId), new { id = respuesta.Data?.Id }, respuesta);
    }

    /// <summary>
    /// Realiza el cierre de caja con arqueo y registro inmutable en auditoría
    /// </summary>
    [HttpPost("cierre")]
    [Authorize(Roles = "Owner,Propietario,Dueño,Administrador,Cajero,Cajera")]
    [ProducesResponseType(typeof(ApiResponse<CajaResumenDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<CajaResumenDto>), StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> CerrarCaja([FromBody] CierreCajaDto dto)
    {
        if (dto == null)
        {
            return BadRequest(ApiResponse<CajaResumenDto>.Fail("Datos de cierre inválidos."));
        }

        var (usuario, ip) = ObtenerContextoOperacion();
        var rol = User.FindFirstValue(ClaimTypes.Role) ?? "Administrador";
        if (rol.Equals("Owner", StringComparison.OrdinalIgnoreCase) || rol.Equals("Propietario", StringComparison.OrdinalIgnoreCase))
        {
            rol = "Administrador";
        }
        var respuesta = await _cajaService.CerrarCajaAsync(dto, usuario,
            rol: rol, ipAddress: ip);
        if (!respuesta.Success)
        {
            return BadRequest(respuesta);
        }
        return Ok(respuesta);
    }

    /// <summary>
    /// Borrado lógico de turno de caja. Restringido a Administradores, Gerentes y Asesores Principales.
    /// Cajas cerradas son inmutables y no se pueden eliminar.
    /// </summary>
    [HttpDelete("{id:int}")]
    [Authorize(Roles = "Owner,Propietario,Administrador,Gerente,Asesor Principal")]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> Eliminar(int id)
    {
        var (usuario, ip) = ObtenerContextoOperacion();
        var respuesta = await _cajaService.EliminarCajaAsync(id, usuario,
            rol: User.FindFirstValue(ClaimTypes.Role), ipAddress: ip);
        if (!respuesta.Success)
        {
            return BadRequest(respuesta);
        }
        return Ok(respuesta);
    }
}
