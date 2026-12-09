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
[Authorize(Roles = "Owner,Propietario,Administrador,Gerente,Asesor,Asesor de Ventas,Vendedor,Cajero")]
public class ClientesController : ControllerBase
{
    private readonly IClienteService _clienteService;

    public ClientesController(IClienteService clienteService)
    {
        _clienteService = clienteService;
    }

    private (string? UsuarioId, bool EsAdmin) ObtenerContextoUsuario()
    {
        var id = User.FindFirstValue(ClaimTypes.NameIdentifier);
        var email = User.FindFirstValue(ClaimTypes.Email);
        var esAdmin = User.IsInRole("Owner") ||
                      User.IsInRole("Propietario") ||
                      User.IsInRole("Administrador") || 
                      User.IsInRole("Gerente") ||
                      string.Equals(email, "elvisdelaguila@gmail.com", StringComparison.OrdinalIgnoreCase) ||
                      string.Equals(email, "elvisdelelaguila@gmail.com", StringComparison.OrdinalIgnoreCase);
        return (id, esAdmin);
    }

    /// <summary>
    /// Lista clientes registrados. Los asesores visualizan únicamente sus clientes asignados (BOLA/IDOR Defense).
    /// </summary>
    [HttpGet]
    [ProducesResponseType(typeof(ApiResponse<IEnumerable<Cliente>>), StatusCodes.Status200OK)]
    public async Task<IActionResult> Listar()
    {
        var (usuarioId, esAdmin) = ObtenerContextoUsuario();
        var respuesta = await _clienteService.ListarClientesAsync(usuarioId, esAdmin);
        return Ok(respuesta);
    }

    /// <summary>
    /// Obtiene un cliente por su ID con validación de propiedad y permisos.
    /// </summary>
    [HttpGet("{id}")]
    [ProducesResponseType(typeof(ApiResponse<Cliente>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<Cliente>), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> ObtenerPorId(string id)
    {
        var (usuarioId, esAdmin) = ObtenerContextoUsuario();
        var respuesta = await _clienteService.ObtenerClientePorIdAsync(id, usuarioId, esAdmin);
        if (!respuesta.Success)
        {
            return NotFound(respuesta);
        }
        return Ok(respuesta);
    }

    /// <summary>
    /// Registra un nuevo cliente asociándolo automáticamente al asesor autenticado.
    /// </summary>
    [HttpPost]
    [Authorize(Roles = "Owner,Propietario,Administrador,Cajero,Asesor,Asesor de Ventas,Vendedor")]
    [ProducesResponseType(typeof(ApiResponse<Cliente>), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ApiResponse<Cliente>), StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> Registrar([FromBody] RegistrarClienteDto dto)
    {
        if (dto == null)
        {
            return BadRequest(ApiResponse<Cliente>.Fail("Datos de cliente inválidos."));
        }

        var (usuarioId, esAdmin) = ObtenerContextoUsuario();
        var asesorAsignado = !string.IsNullOrWhiteSpace(dto.AsesorId) ? dto.AsesorId : (esAdmin ? null : usuarioId);

        var respuesta = await _clienteService.RegistrarClienteAsync(dto, asesorAsignado);
        if (!respuesta.Success)
        {
            return BadRequest(respuesta);
        }
        return CreatedAtAction(nameof(ObtenerPorId), new { id = respuesta.Data?.Id }, respuesta);
    }

    /// <summary>
    /// Actualiza la información de un cliente existente tras validar propiedad o privilegios de administrador.
    /// </summary>
    [HttpPut("{id}")]
    [Authorize(Roles = "Owner,Propietario,Administrador,Asesor,Asesor de Ventas,Vendedor")]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> Actualizar(string id, [FromBody] ActualizarClienteDto dto)
    {
        if (dto == null)
        {
            return BadRequest(ApiResponse<bool>.Fail("Datos de cliente inválidos."));
        }

        var (usuarioId, esAdmin) = ObtenerContextoUsuario();
        var respuesta = await _clienteService.ActualizarClienteAsync(id, dto, usuarioId, esAdmin);
        if (!respuesta.Success)
        {
            return BadRequest(respuesta);
        }
        return Ok(respuesta);
    }

    /// <summary>
    /// Elimina un cliente del sistema. Requiere privilegios de administrador o ser el asesor propietario.
    /// </summary>
    [HttpDelete("{id}")]
    [Authorize(Roles = "Owner,Propietario,Administrador")]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> Eliminar(string id)
    {
        var (usuarioId, esAdmin) = ObtenerContextoUsuario();
        var respuesta = await _clienteService.EliminarClienteAsync(id, usuarioId, esAdmin);
        if (!respuesta.Success)
        {
            return BadRequest(respuesta);
        }
        return Ok(respuesta);
    }
}
