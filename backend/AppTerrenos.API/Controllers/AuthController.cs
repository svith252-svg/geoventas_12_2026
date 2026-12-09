using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using AppTerrenos.BLL.Interfaces;
using AppTerrenos.Entities.Common;
using AppTerrenos.Entities.DTOs;

namespace AppTerrenos.API.Controllers;

[ApiController]
[Route("api/[controller]")]
public class AuthController : ControllerBase
{
    private readonly IAuthService _authService;

    public AuthController(IAuthService authService)
    {
        _authService = authService;
    }

    private string ObtenerIpCliente()
    {
        if (Request.Headers.TryGetValue("X-Forwarded-For", out var forwarded))
        {
            var ip = forwarded.FirstOrDefault()?.Split(',').FirstOrDefault()?.Trim();
            if (!string.IsNullOrWhiteSpace(ip)) return ip;
        }

        return HttpContext.Connection.RemoteIpAddress?.ToString() ?? "127.0.0.1";
    }

    [HttpGet("validate")]
    [Authorize]
    public IActionResult ValidarSesion()
    {
        return Ok(ApiResponse<bool>.Ok(true, "Sesión válida."));
    }

    /// <summary>
    /// Consulta las empresas a las que un correo tiene acceso (Usuario, Asesor, Cliente u Owner).
    /// </summary>
    [HttpPost("empresas-por-email")]
    [EnableRateLimiting("auth")]
    [ProducesResponseType(typeof(ApiResponse<List<EmpresaAccesoDto>>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<List<EmpresaAccesoDto>>), StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> ObtenerEmpresasPorEmail([FromBody] ConsultaEmpresasEmailDto dto)
    {
        if (dto == null || string.IsNullOrWhiteSpace(dto.Email))
        {
            return BadRequest(ApiResponse<List<EmpresaAccesoDto>>.Fail("Debe ingresar un correo electrónico válido."));
        }

        var res = await _authService.ObtenerEmpresasPorEmailAsync(dto.Email);
        return Ok(res);
    }

    /// <summary>
    /// Autentica a un usuario con email y contraseña, emitiendo JWT corto y Refresh Token rotativo.
    /// Si el usuario está registrado en más de 1 empresa y no seleccionó una, devuelve la lista de empresas.
    /// Protegido con límite de intentos y bloqueo temporal tras fallos reiterados.
    /// </summary>
    [HttpPost("login")]
    [EnableRateLimiting("auth")]
    [ProducesResponseType(typeof(ApiResponse<UsuarioSesionDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<UsuarioSesionDto>), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ApiResponse<UsuarioSesionDto>), StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> Login([FromBody] LoginRequestDto dto)
    {
        if (dto == null)
        {
            return BadRequest(ApiResponse<UsuarioSesionDto>.Fail("Datos de solicitud inválidos."));
        }

        var ip = ObtenerIpCliente();
        var res = await _authService.IniciarSesionAsync(dto, ip);
        if (!res.Success)
        {
            return Unauthorized(res);
        }

        return Ok(res);
    }

    /// <summary>
    /// Renueva el token de acceso JWT utilizando un Refresh Token válido y no revocado.
    /// Detecta y mitiga la reutilización fraudulenta de tokens.
    /// </summary>
    [HttpPost("refresh")]
    [EnableRateLimiting("auth")]
    [ProducesResponseType(typeof(ApiResponse<UsuarioSesionDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<UsuarioSesionDto>), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ApiResponse<UsuarioSesionDto>), StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> RefreshToken([FromBody] RefreshTokenRequestDto dto)
    {
        if (dto == null || string.IsNullOrWhiteSpace(dto.RefreshToken))
        {
            return BadRequest(ApiResponse<UsuarioSesionDto>.Fail("El Refresh Token es obligatorio."));
        }

        var ip = ObtenerIpCliente();
        var res = await _authService.RefreshTokenAsync(dto.RefreshToken, ip);
        if (!res.Success)
        {
            return Unauthorized(res);
        }

        return Ok(res);
    }

    /// <summary>
    /// Cierra la sesión activa en el servidor invalidando el Refresh Token proporcionado.
    /// </summary>
    [HttpPost("logout")]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status200OK)]
    public async Task<IActionResult> Logout([FromBody] RefreshTokenRequestDto dto)
    {
        if (dto != null && !string.IsNullOrWhiteSpace(dto.RefreshToken))
        {
            var ip = ObtenerIpCliente();
            await _authService.LogoutAsync(dto.RefreshToken, null, ip);
        }

        return Ok(ApiResponse<bool>.Ok(true, "Sesión cerrada correctamente en el servidor."));
    }

    /// <summary>
    /// Genera y envía un código de verificación criptográfico por correo para recuperación de contraseña.
    /// </summary>
    [HttpPost("recuperar-clave/solicitar")]
    [EnableRateLimiting("auth")]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> SolicitarRecuperacion([FromBody] SolicitarRecuperacionDto dto)
    {
        if (dto == null || string.IsNullOrWhiteSpace(dto.Email))
        {
            return BadRequest(ApiResponse<object>.Fail("Debe ingresar un correo electrónico válido."));
        }

        var res = await _authService.SolicitarCodigoRecuperacionAsync(dto);
        if (!res.Success)
        {
            return BadRequest(res);
        }

        return Ok(res);
    }

    /// <summary>
    /// Valida el código de verificación con expiración y actualiza la contraseña con hashing BCrypt.
    /// </summary>
    [HttpPost("recuperar-clave/cambiar")]
    [EnableRateLimiting("auth")]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> CambiarClaveRecuperacion([FromBody] CambiarClaveRecuperacionDto dto)
    {
        if (dto == null)
        {
            return BadRequest(ApiResponse<object>.Fail("Datos de solicitud inválidos."));
        }

        var res = await _authService.CambiarClaveRecuperacionAsync(dto);
        if (!res.Success)
        {
            return BadRequest(res);
        }

        return Ok(res);
    }
}
