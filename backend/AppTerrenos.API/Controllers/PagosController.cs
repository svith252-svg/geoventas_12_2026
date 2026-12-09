using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using AppTerrenos.BLL.Interfaces;
using AppTerrenos.Entities;
using AppTerrenos.Entities.Common;
using AppTerrenos.Entities.DTOs;

namespace AppTerrenos.API.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class PagosController : ControllerBase
{
    private readonly IPagoService _pagoService;

    public PagosController(IPagoService pagoService)
    {
        _pagoService = pagoService;
    }

    private (string Usuario, string Ip) ObtenerContextoOperacion()
    {
        var usuario = User.Identity?.Name 
                   ?? User.FindFirstValue(ClaimTypes.Email) 
                   ?? User.FindFirstValue(ClaimTypes.NameIdentifier) 
                   ?? "UsuarioAutenticado";

        var ip = HttpContext.Connection.RemoteIpAddress?.ToString() ?? "127.0.0.1";
        return (usuario, ip);
    }

    /// <summary>
    /// Obtiene el historial de pagos y transacciones registradas (con aislamiento estricto para Clientes).
    /// </summary>
    [HttpGet]
    [ProducesResponseType(typeof(ApiResponse<IEnumerable<Pago>>), StatusCodes.Status200OK)]
    public async Task<IActionResult> Listar()
    {
        var respuesta = await _pagoService.ListarPagosAsync();
        if (!respuesta.Success || respuesta.Data == null)
            return Ok(respuesta);

        var rol = User.FindFirstValue(ClaimTypes.Role) ?? User.FindFirstValue("role");
        var esAdminOGerenteOCajero = User.IsInRole("Owner") || 
                                     User.IsInRole("Propietario") || 
                                     User.IsInRole("Administrador") || 
                                     User.IsInRole("Gerente") || 
                                     User.IsInRole("Cajero");

        // BOLA / IDOR Defense: Si es rol Cliente, filtrar para retornar unicamente los pagos de su titularidad
        if (!esAdminOGerenteOCajero && string.Equals(rol, "Cliente", StringComparison.OrdinalIgnoreCase))
        {
            var usuarioId = User.FindFirstValue(ClaimTypes.NameIdentifier);
            var pagosFiltrados = respuesta.Data.Where(p => 
                !string.IsNullOrWhiteSpace(p.ClienteId) &&
                string.Equals(p.ClienteId, usuarioId, StringComparison.OrdinalIgnoreCase)
            );
            return Ok(ApiResponse<IEnumerable<Pago>>.Ok(pagosFiltrados, "Historial de pagos personales del cliente."));
        }

        return Ok(respuesta);
    }

    /// <summary>
    /// Registra un nuevo pago (cuota inicial, reserva o cuota mensual) con auditoría financiera y rate limiting.
    /// </summary>
    [HttpPost]
    [Authorize(Roles = "Owner,Propietario,Administrador,Cajero")]
    [EnableRateLimiting("payments")]
    [ProducesResponseType(typeof(ApiResponse<Pago>), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ApiResponse<Pago>), StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> Registrar([FromBody] RegistrarPagoDto dto)
    {
        if (dto == null)
        {
            return BadRequest(ApiResponse<Pago>.Fail("Datos de pago inválidos."));
        }

        var (usuario, ip) = ObtenerContextoOperacion();
        var respuesta = await _pagoService.RegistrarPagoAsync(dto, usuario,
            rol: User.FindFirstValue(ClaimTypes.Role), ipAddress: ip);
        if (!respuesta.Success)
        {
            return BadRequest(respuesta);
        }
        return Ok(respuesta);
    }

    /// <summary>
    /// Obtiene los detalles de un pago específico por ID.
    /// </summary>
    [HttpGet("{id}")]
    public async Task<IActionResult> ObtenerPorId(string id)
    {
        var respuesta = await _pagoService.ObtenerPagoPorIdAsync(id);
        if (!respuesta.Success)
            return NotFound(respuesta);
        return Ok(respuesta);
    }

    /// <summary>
    /// Modifica los datos de un pago/ingreso existente.
    /// </summary>
    [HttpPut("{id}")]
    [Authorize(Roles = "Owner,Propietario,Administrador,Cajero")]
    public async Task<IActionResult> Modificar(string id, [FromBody] RegistrarPagoDto dto)
    {
        if (dto == null)
            return BadRequest(ApiResponse<Pago>.Fail("Datos de pago inválidos."));

        var (usuario, ip) = ObtenerContextoOperacion();
        var respuesta = await _pagoService.ActualizarPagoAsync(id, dto, usuario, rol: User.FindFirstValue(ClaimTypes.Role), ipAddress: ip);
        if (!respuesta.Success)
            return BadRequest(respuesta);

        return Ok(respuesta);
    }
}
