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
public class PrestamosController : ControllerBase
{
    private readonly IPrestamoService _prestamoService;

    public PrestamosController(IPrestamoService prestamoService)
    {
        _prestamoService = prestamoService;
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
    /// Lista todos los préstamos activos registrados en el sistema
    /// </summary>
    [HttpGet]
    [ProducesResponseType(typeof(ApiResponse<IEnumerable<PrestamoResponseDto>>), StatusCodes.Status200OK)]
    public async Task<IActionResult> Listar()
    {
        var respuesta = await _prestamoService.ListarPrestamosAsync();
        return Ok(respuesta);
    }

    /// <summary>
    /// Obtiene un préstamo por su identificador único
    /// </summary>
    [HttpGet("{id:int}")]
    [ProducesResponseType(typeof(ApiResponse<PrestamoResponseDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<PrestamoResponseDto>), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> ObtenerPorId(int id)
    {
        var respuesta = await _prestamoService.ObtenerPrestamoPorIdAsync(id);
        if (!respuesta.Success)
        {
            return NotFound(respuesta);
        }
        return Ok(respuesta);
    }

    /// <summary>
    /// Registra un nuevo préstamo con validación financiera estricta y bitácora de auditoría
    /// </summary>
    [HttpPost]
    [ProducesResponseType(typeof(ApiResponse<PrestamoResponseDto>), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ApiResponse<PrestamoResponseDto>), StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> Crear([FromBody] PrestamoCreateDto dto)
    {
        if (dto == null)
        {
            return BadRequest(ApiResponse<PrestamoResponseDto>.Fail("Datos de formulario inválidos."));
        }

        var (usuario, ip) = ObtenerContextoOperacion();
        var respuesta = await _prestamoService.CrearPrestamoAsync(dto, usuario, ip);
        if (!respuesta.Success)
        {
            return BadRequest(respuesta);
        }

        return CreatedAtAction(nameof(ObtenerPorId), new { id = respuesta.Data?.Id }, respuesta);
    }

    /// <summary>
    /// Actualiza un préstamo existente con registro de auditoría de valores previos y modificados
    /// </summary>
    [HttpPut("{id:int}")]
    [ProducesResponseType(typeof(ApiResponse<PrestamoResponseDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<PrestamoResponseDto>), StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> Actualizar(int id, [FromBody] PrestamoUpdateDto dto)
    {
        if (dto == null)
        {
            return BadRequest(ApiResponse<PrestamoResponseDto>.Fail("Datos de solicitud inválidos."));
        }

        dto.Id = id;
        var (usuario, ip) = ObtenerContextoOperacion();
        var respuesta = await _prestamoService.ActualizarPrestamoAsync(id, dto, usuario, ip);
        if (!respuesta.Success)
        {
            return BadRequest(respuesta);
        }

        return Ok(respuesta);
    }

    /// <summary>
    /// Borrado lógico de un préstamo financiero. Restringido a Administradores, Gerentes y Asesores Principales.
    /// </summary>
    [HttpDelete("{id:int}")]
    [Authorize(Roles = "Owner,Propietario,Administrador,Gerente,Asesor Principal")]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> Eliminar(int id)
    {
        var (usuario, ip) = ObtenerContextoOperacion();
        var respuesta = await _prestamoService.EliminarPrestamoAsync(id, usuario, ip);
        if (!respuesta.Success)
        {
            return BadRequest(respuesta);
        }
        return Ok(respuesta);
    }

    /// <summary>
    /// Lista el historial de abonos / pagos efectuados a un préstamo
    /// </summary>
    [HttpGet("{id:int}/pagos")]
    [ProducesResponseType(typeof(ApiResponse<IEnumerable<PrestamoPagoDto>>), StatusCodes.Status200OK)]
    public async Task<IActionResult> ListarPagos(int id)
    {
        var respuesta = await _prestamoService.ListarPagosAsync(id);
        return Ok(respuesta);
    }

    /// <summary>
    /// Registra un abono / pago efectuado a un préstamo
    /// </summary>
    [HttpPost("{id:int}/pagos")]
    [ProducesResponseType(typeof(ApiResponse<PrestamoPagoDto>), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ApiResponse<PrestamoPagoDto>), StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> RegistrarPago(int id, [FromBody] RegistrarPrestamoPagoDto dto)
    {
        if (dto == null)
        {
            return BadRequest(ApiResponse<PrestamoPagoDto>.Fail("Datos de pago inválidos."));
        }

        var (usuario, ip) = ObtenerContextoOperacion();
        var respuesta = await _prestamoService.RegistrarPagoAsync(id, dto, usuario, ip);
        if (!respuesta.Success)
        {
            return BadRequest(respuesta);
        }

        return StatusCode(StatusCodes.Status201Created, respuesta);
    }

    /// <summary>
    /// Elimina o anula un abono efectuado
    /// </summary>
    [HttpDelete("{id:int}/pagos/{pagoId:int}")]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> EliminarPago(int id, int pagoId)
    {
        var (usuario, ip) = ObtenerContextoOperacion();
        var respuesta = await _prestamoService.EliminarPagoAsync(id, pagoId, usuario, ip);
        if (!respuesta.Success)
        {
            return BadRequest(respuesta);
        }

        return Ok(respuesta);
    }

    /// <summary>
    /// Botón prende y apaga / switch para marcar o alternar estado CANCELADO vs PENDIENTE
    /// </summary>
    [HttpPut("{id:int}/toggle-cancelado")]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> ToggleCancelado(int id, [FromBody] ToggleCanceladoDto dto)
    {
        var (usuario, ip) = ObtenerContextoOperacion();
        var respuesta = await _prestamoService.ToggleCanceladoAsync(id, dto.Cancelado, usuario, ip);
        if (!respuesta.Success)
        {
            return BadRequest(respuesta);
        }

        return Ok(respuesta);
    }
}
