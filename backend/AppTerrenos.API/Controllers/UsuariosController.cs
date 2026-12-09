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
public class UsuariosController : ControllerBase
{
    private readonly IUsuarioService _usuarioService;

    public UsuariosController(IUsuarioService usuarioService)
    {
        _usuarioService = usuarioService;
    }

    private (string rol, string idStr, string email, bool esDuenio, bool esAdmin) ObtenerDatosSesion()
    {
        var rol = User.FindFirstValue(ClaimTypes.Role) ?? User.FindFirst("role")?.Value ?? "";
        var idStr = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? "";
        var email = User.FindFirstValue(ClaimTypes.Email) ?? "";

        var esDuenio = rol.Equals("Owner", StringComparison.OrdinalIgnoreCase) ||
                       rol.Equals("Propietario", StringComparison.OrdinalIgnoreCase) ||
                       rol.Equals("Dueño", StringComparison.OrdinalIgnoreCase) ||
                       User.HasClaim(c => c.Type == "isOwner" && c.Value == "true") ||
                       email.Equals("elvisdelaguila@gmail.com", StringComparison.OrdinalIgnoreCase) ||
                       email.Equals("edelaguila@gmail.com", StringComparison.OrdinalIgnoreCase);

        var esAdmin = rol.Equals("Administrador", StringComparison.OrdinalIgnoreCase);

        return (rol, idStr, email, esDuenio, esAdmin);
    }

    private static bool EsCuentaDuenio(Usuario usuario)
    {
        var perfil = usuario.Perfil ?? "";
        var correo = usuario.Correo ?? "";
        return perfil.Equals("Owner", StringComparison.OrdinalIgnoreCase) ||
               perfil.Equals("Propietario", StringComparison.OrdinalIgnoreCase) ||
               perfil.Equals("Dueño", StringComparison.OrdinalIgnoreCase) ||
               correo.Equals("elvisdelaguila@gmail.com", StringComparison.OrdinalIgnoreCase) ||
               correo.Equals("edelaguila@gmail.com", StringComparison.OrdinalIgnoreCase);
    }

    private static bool EsRolAdministrativo(string? perfil) =>
        string.Equals(perfil, "Administrador", StringComparison.OrdinalIgnoreCase) ||
        string.Equals(perfil, "Gerente", StringComparison.OrdinalIgnoreCase);

    private static bool RolTienePrivilegiosAltos(string? perfil) =>
        EsRolAdministrativo(perfil) ||
        string.Equals(perfil, "Owner", StringComparison.OrdinalIgnoreCase) ||
        string.Equals(perfil, "Propietario", StringComparison.OrdinalIgnoreCase) ||
        string.Equals(perfil, "Dueño", StringComparison.OrdinalIgnoreCase);

    /// <summary>
    /// Devuelve el perfil y permisos vigentes del usuario autenticado actual.
    /// Permite sincronizar permisos en tiempo real cuando un administrador realiza cambios.
    /// </summary>
    [HttpGet("mi-perfil")]
    [ProducesResponseType(typeof(ApiResponse<Usuario>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<Usuario>), StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> ObtenerMiPerfil()
    {
        var (rolActual, idActualStr, emailActual, esDuenio, _) = ObtenerDatosSesion();

        // 1. Propietario / Owner principal (cuenta virtual garantizada sin requerir fila en dbo.Usuarios)
        if (esDuenio || string.Equals(emailActual, "elvisdelaguila@gmail.com", StringComparison.OrdinalIgnoreCase))
        {
            var nombreClaim = User.FindFirstValue(ClaimTypes.Name) ?? "Elvis del Aguila";
            var empresaIdClaim = int.TryParse(User.FindFirstValue("empresaId"), out var empId) ? empId : 1;
            var ownerPerfil = new Usuario
            {
                UsuarioId = int.TryParse(idActualStr, out var uid) ? uid : 1,
                Nombres = nombreClaim,
                Apellidos = string.Empty,
                Correo = string.IsNullOrWhiteSpace(emailActual) ? "elvisdelaguila@gmail.com" : emailActual,
                Perfil = "Owner",
                Activo = true,
                EmpresaId = empresaIdClaim,
                PermisosJson = null
            };
            return Ok(ApiResponse<Usuario>.Ok(ownerPerfil));
        }

        // 2. Buscar en dbo.Usuarios primero por correo electrónico (evita colisiones de ID tras limpiar tablas)
        if (!string.IsNullOrWhiteSpace(emailActual))
        {
            var todos = await _usuarioService.ListarUsuariosAsync();
            if (todos.Success && todos.Data != null)
            {
                var match = todos.Data.FirstOrDefault(u => string.Equals(u.Correo, emailActual, StringComparison.OrdinalIgnoreCase));
                if (match != null) return Ok(ApiResponse<Usuario>.Ok(match));
            }
        }

        // 3. Buscar por ID numérico verificando coincidencia de correo
        if (int.TryParse(idActualStr, out var idActual))
        {
            var res = await _usuarioService.ObtenerUsuarioPorIdAsync(idActual);
            if (res.Success && res.Data != null &&
                (string.IsNullOrWhiteSpace(emailActual) || string.Equals(res.Data.Correo, emailActual, StringComparison.OrdinalIgnoreCase)))
            {
                return Ok(res);
            }
        }

        // 4. Sesiones válidas de Asesores o Clientes (almacenados en dbo.Asesores / dbo.Clientes)
        if (!string.IsNullOrWhiteSpace(emailActual) || !string.IsNullOrWhiteSpace(idActualStr))
        {
            var nombreClaim = User.FindFirstValue(ClaimTypes.Name) ?? emailActual;
            var empresaIdClaim = int.TryParse(User.FindFirstValue("empresaId"), out var empId) ? empId : 1;
            var usuarioSesion = new Usuario
            {
                UsuarioId = int.TryParse(idActualStr, out var uid) ? uid : 0,
                Nombres = nombreClaim,
                Apellidos = string.Empty,
                Correo = emailActual,
                Perfil = string.IsNullOrWhiteSpace(rolActual) ? "Asesor" : rolActual,
                Activo = true,
                EmpresaId = empresaIdClaim,
                PermisosJson = null
            };
            return Ok(ApiResponse<Usuario>.Ok(usuarioSesion));
        }

        return Unauthorized(ApiResponse<Usuario>.Fail("No se encontró la identidad del usuario activo."));
    }

    /// <summary>
    /// Lista todos los usuarios del sistema. Restringido a roles administrativos.
    /// </summary>
    [HttpGet]
    [Authorize(Roles = "Owner,Propietario,Dueño,Administrador,Gerente")]
    [ProducesResponseType(typeof(ApiResponse<IEnumerable<Usuario>>), StatusCodes.Status200OK)]
    public async Task<IActionResult> Listar()
    {
        var res = await _usuarioService.ListarUsuariosAsync();
        return Ok(res);
    }

    /// <summary>
    /// Obtiene información de un usuario específico sin exponer credenciales ni hashes.
    /// </summary>
    [HttpGet("{id:int}")]
    [ProducesResponseType(typeof(ApiResponse<Usuario>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<Usuario>), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> ObtenerPorId(int id)
    {
        var res = await _usuarioService.ObtenerUsuarioPorIdAsync(id);
        if (!res.Success) return NotFound(res);
        return Ok(res);
    }

    /// <summary>
    /// Registra un nuevo usuario con hashing seguro de contraseñas (BCrypt).
    /// Restringido a roles autorizados (Dueño y Administrador).
    /// </summary>
    [HttpPost]
    [ProducesResponseType(typeof(ApiResponse<Usuario>), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ApiResponse<Usuario>), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ApiResponse<Usuario>), StatusCodes.Status403Forbidden)]
    public async Task<IActionResult> Crear([FromBody] CrearUsuarioDto dto)
    {
        var (_, _, _, esDuenio, esAdmin) = ObtenerDatosSesion();
        if (!esDuenio && !esAdmin)
        {
            return StatusCode(StatusCodes.Status403Forbidden,
                ApiResponse<Usuario>.Fail("No tienes permisos para registrar nuevos usuarios."));
        }

        if (dto == null)
            return BadRequest(ApiResponse<Usuario>.Fail("Datos de usuario inválidos."));

        if (!esDuenio && RolTienePrivilegiosAltos(dto.Perfil))
        {
            return StatusCode(StatusCodes.Status403Forbidden,
                ApiResponse<Usuario>.Fail("Solo el Dueño puede crear usuarios con roles administrativos o de propietario."));
        }

        var res = await _usuarioService.RegistrarUsuarioAsync(dto);
        if (!res.Success) return BadRequest(res);

        return StatusCode(StatusCodes.Status201Created, res);
    }

    /// <summary>
    /// Actualiza información de un usuario existente y opcionalmente su contraseña con BCrypt.
    /// Restringido a roles autorizados o al propio usuario editando su cuenta.
    /// </summary>
    [HttpPut("{id:int}")]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status403Forbidden)]
    public async Task<IActionResult> Actualizar(int id, [FromBody] ActualizarUsuarioDto dto)
    {
        var (_, idActualStr, emailActual, esDuenio, esAdmin) = ObtenerDatosSesion();
        var esPropio = int.TryParse(idActualStr, out var idActual) && idActual == id;
        var resObjetivo = await _usuarioService.ObtenerUsuarioPorIdAsync(id);
        if (!resObjetivo.Success || resObjetivo.Data == null) return NotFound(resObjetivo);
        var objetivo = resObjetivo.Data;
        esPropio |= !string.IsNullOrWhiteSpace(emailActual) &&
                    emailActual.Equals(objetivo.Correo, StringComparison.OrdinalIgnoreCase);

        if (!esPropio && !esDuenio && !esAdmin)
        {
            return StatusCode(StatusCodes.Status403Forbidden,
                ApiResponse<bool>.Fail("No tienes permisos para modificar otros usuarios."));
        }

        if (dto == null)
            return BadRequest(ApiResponse<bool>.Fail("Datos de actualización inválidos."));

        var objetivoEsDuenio = EsCuentaDuenio(objetivo);
        if (objetivoEsDuenio && !esPropio)
        {
            return StatusCode(StatusCodes.Status403Forbidden,
                ApiResponse<bool>.Fail("La cuenta del Dueño está protegida y no puede ser modificada por otros usuarios."));
        }

        if (esPropio)
        {
            dto.Perfil = objetivo.Perfil;
            dto.PermisosJson = objetivo.PermisosJson;
            dto.Activo = objetivo.Activo;
            dto.EmpresaId = objetivo.EmpresaId;
        }
        else if (!esDuenio)
        {
            if (objetivoEsDuenio || RolTienePrivilegiosAltos(objetivo.Perfil))
            {
                return StatusCode(StatusCodes.Status403Forbidden,
                    ApiResponse<bool>.Fail("Solo el Dueño puede modificar cuentas administrativas o protegidas."));
            }

            if (RolTienePrivilegiosAltos(dto.Perfil))
            {
                return StatusCode(StatusCodes.Status403Forbidden,
                    ApiResponse<bool>.Fail("Solo el Dueño puede asignar roles administrativos o de propietario."));
            }

            dto.PermisosJson = objetivo.PermisosJson;
        }

        var res = await _usuarioService.ActualizarUsuarioAsync(id, dto);
        if (!res.Success) return BadRequest(res);

        return Ok(res);
    }

    /// <summary>
    /// Elimina un usuario del sistema bajo reglas estrictas de permisos y protección de cuentas.
    /// Reglas:
    /// 1. Nadie puede eliminarse a sí mismo (retorna 403 Forbidden).
    /// 2. Solo Dueño y Administrador pueden eliminar usuarios (retorna 403 para otros roles).
    /// 3. Nadie puede eliminar a un usuario con rol Dueño (retorna 403 Forbidden).
    /// </summary>
    [HttpDelete("{id:int}")]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Eliminar(int id)
    {
        var (_, idActualStr, emailActual, esDuenio, esAdmin) = ObtenerDatosSesion();

        // 1. Solo roles autorizados pueden eliminar usuarios (Dueño y Administrador/Gerente)
        if (!esDuenio && !esAdmin)
        {
            return StatusCode(StatusCodes.Status403Forbidden,
                ApiResponse<bool>.Fail("No tienes permisos para eliminar usuarios. Los roles asesor y cliente no pueden realizar esta acción."));
        }

        // 2. Nadie puede eliminarse a sí mismo
        if (int.TryParse(idActualStr, out var idActual) && idActual == id)
        {
            return StatusCode(StatusCodes.Status403Forbidden,
                ApiResponse<bool>.Fail("No puedes eliminar tu propia cuenta."));
        }

        // Buscar el usuario objetivo para comprobar identidad y rol
        var objetivoRes = await _usuarioService.ObtenerUsuarioPorIdAsync(id);
        if (!objetivoRes.Success || objetivoRes.Data == null)
        {
            return NotFound(ApiResponse<bool>.Fail($"No se encontró el usuario con ID {id}."));
        }

        var usuarioObjetivo = objetivoRes.Data;

        // Validar también por correo electrónico de la cuenta activa
        if (!string.IsNullOrWhiteSpace(emailActual) &&
            emailActual.Equals(usuarioObjetivo.Correo, StringComparison.OrdinalIgnoreCase))
        {
            return StatusCode(StatusCodes.Status403Forbidden,
                ApiResponse<bool>.Fail("No puedes eliminar tu propia cuenta."));
        }

        // 3. Nadie puede eliminar a un dueño (ni dueño a dueño, ni admin a dueño)
        var objetivoEsDuenio = EsCuentaDuenio(usuarioObjetivo);

        if (objetivoEsDuenio)
        {
            return StatusCode(StatusCodes.Status403Forbidden,
                ApiResponse<bool>.Fail("Los usuarios con rol Dueño / Propietario están protegidos y no pueden ser eliminados."));
        }

        if (!esDuenio && RolTienePrivilegiosAltos(usuarioObjetivo.Perfil))
        {
            return StatusCode(StatusCodes.Status403Forbidden,
                ApiResponse<bool>.Fail("Solo el Dueño puede eliminar cuentas administrativas."));
        }

        var res = await _usuarioService.EliminarUsuarioAsync(id);
        if (!res.Success) return BadRequest(res);

        return Ok(res);
    }
}
