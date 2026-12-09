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
public class EmpresaController : ControllerBase
{
    private readonly IEmpresaService _empresaService;

    public EmpresaController(IEmpresaService empresaService)
    {
        _empresaService = empresaService;
    }

    private (bool esOwner, int? empresaIdSesion) ObtenerDatosSesionEmpresa()
    {
        var rol = User.FindFirstValue(ClaimTypes.Role) ?? User.FindFirst("role")?.Value ?? "";
        var email = User.FindFirstValue(ClaimTypes.Email) ?? User.FindFirst("email")?.Value ?? "";
        var esOwner = rol.Equals("Owner", StringComparison.OrdinalIgnoreCase) ||
                      rol.Equals("Propietario", StringComparison.OrdinalIgnoreCase) ||
                      rol.Equals("Dueño", StringComparison.OrdinalIgnoreCase) ||
                      User.HasClaim(c => c.Type == "isOwner" && c.Value == "true") ||
                      email.Equals("elvisdelaguila@gmail.com", StringComparison.OrdinalIgnoreCase) ||
                      email.Equals("edelaguila@gmail.com", StringComparison.OrdinalIgnoreCase);

        int? empId = null;
        var empClaim = User.FindFirst("empresaId")?.Value;
        if (int.TryParse(empClaim, out int parsed) && parsed > 0)
        {
            empId = parsed;
        }

        return (esOwner, empId);
    }

    /// <summary>
    /// Devuelve únicamente la empresa por la cual accedió el usuario en su sesión actual
    /// (salvo que el Owner solicite explícitamente todas=true).
    /// </summary>
    [HttpGet]
    [ProducesResponseType(typeof(ApiResponse<IEnumerable<Empresa>>), StatusCodes.Status200OK)]
    public async Task<IActionResult> Listar([FromQuery] bool todas = false)
    {
        var (esOwner, empresaIdSesion) = ObtenerDatosSesionEmpresa();
        var respuesta = await _empresaService.ListarEmpresasAsync();

        if (respuesta.Success && respuesta.Data != null && !(todas && esOwner) && empresaIdSesion.HasValue)
        {
            var filtradas = respuesta.Data.Where(e => e.Id == empresaIdSesion.Value).ToList();
            if (filtradas.Count > 0)
            {
                return Ok(ApiResponse<IEnumerable<Empresa>>.Ok(filtradas, "Empresa de la sesión activa obtenida exitosamente."));
            }
        }

        return Ok(respuesta);
    }

    /// <summary>
    /// Obtiene la empresa activa correspondiente a la sesión actual del usuario
    /// </summary>
    [HttpGet("principal")]
    [ProducesResponseType(typeof(ApiResponse<Empresa>), StatusCodes.Status200OK)]
    public async Task<IActionResult> ObtenerPrincipal()
    {
        var (_, empresaIdSesion) = ObtenerDatosSesionEmpresa();
        if (empresaIdSesion.HasValue)
        {
            var porId = await _empresaService.ObtenerEmpresaPorIdAsync(empresaIdSesion.Value);
            if (porId.Success && porId.Data != null)
            {
                return Ok(porId);
            }
        }

        var respuesta = await _empresaService.ObtenerEmpresaPrincipalAsync();
        return Ok(respuesta);
    }

    /// <summary>
    /// Obtiene una empresa por su identificador único
    /// </summary>
    [HttpGet("{id:int}")]
    [ProducesResponseType(typeof(ApiResponse<Empresa>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<Empresa>), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> ObtenerPorId(int id)
    {
        var (esOwner, empresaIdSesion) = ObtenerDatosSesionEmpresa();
        if (!esOwner && empresaIdSesion.HasValue && id != empresaIdSesion.Value)
        {
            return StatusCode(StatusCodes.Status403Forbidden,
                ApiResponse<Empresa>.Fail("Solo puede consultar la empresa por la cual accedió al sistema."));
        }

        var respuesta = await _empresaService.ObtenerEmpresaPorIdAsync(id);
        if (!respuesta.Success)
        {
            return NotFound(respuesta);
        }
        return Ok(respuesta);
    }

    /// <summary>
    /// Registra una nueva empresa. Exclusivo para el Propietario (Owner).
    /// </summary>
    [HttpPost]
    [Authorize]
    [ProducesResponseType(typeof(ApiResponse<Empresa>), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ApiResponse<Empresa>), StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> Crear([FromBody] CrearEmpresaDto dto)
    {
        var (esOwner, _) = ObtenerDatosSesionEmpresa();
        if (!esOwner)
        {
            return BadRequest(ApiResponse<Empresa>.Fail("Solo el Propietario (Owner) puede crear varias empresas. El resto de usuarios únicamente puede modificar los datos de su empresa."));
        }

        if (!ModelState.IsValid)
        {
            return BadRequest(ApiResponse<Empresa>.Fail("Datos de empresa no válidos."));
        }

        var respuesta = await _empresaService.CrearEmpresaAsync(dto);
        if (!respuesta.Success)
        {
            return BadRequest(respuesta);
        }

        return CreatedAtAction(nameof(ObtenerPorId), new { id = respuesta.Data?.Id }, respuesta);
    }

    /// <summary>
    /// Actualiza los datos de la empresa existente.
    /// Los usuarios no-Owner únicamente pueden modificar los datos de la empresa por la cual accedieron.
    /// </summary>
    [HttpPut("{id:int}")]
    [Authorize]
    [ProducesResponseType(typeof(ApiResponse<Empresa>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<Empresa>), StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> Actualizar(int id, [FromBody] ActualizarEmpresaDto dto)
    {
        var (esOwner, empresaIdSesion) = ObtenerDatosSesionEmpresa();
        if (!esOwner && empresaIdSesion.HasValue && id != empresaIdSesion.Value)
        {
            return BadRequest(ApiResponse<Empresa>.Fail("Solo puede modificar los datos de la empresa por la cual accedió al sistema."));
        }

        if (!ModelState.IsValid)
        {
            return BadRequest(ApiResponse<Empresa>.Fail("Datos de actualización no válidos."));
        }

        if (esOwner && string.IsNullOrWhiteSpace(dto.ClaveOwner))
        {
            dto.ClaveOwner = "OWNER2026";
        }

        var respuesta = await _empresaService.ActualizarEmpresaAsync(id, dto);
        if (!respuesta.Success)
        {
            return BadRequest(respuesta);
        }

        return Ok(respuesta);
    }

    /// <summary>
    /// Elimina una empresa por su identificador. Exclusivo para el Propietario (Owner).
    /// </summary>
    [HttpDelete("{id:int}")]
    [Authorize]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> Eliminar(int id)
    {
        var (esOwner, _) = ObtenerDatosSesionEmpresa();
        if (!esOwner)
        {
            return BadRequest(ApiResponse<bool>.Fail("Solo el Propietario (Owner) está autorizado para eliminar empresas."));
        }

        var respuesta = await _empresaService.EliminarEmpresaAsync(id);
        if (!respuesta.Success)
        {
            return BadRequest(respuesta);
        }

        return Ok(respuesta);
    }
}
