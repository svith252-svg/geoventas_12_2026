using AppTerrenos.BLL.Interfaces;
using AppTerrenos.BLL.Security;
using AppTerrenos.DAL.Interfaces;
using AppTerrenos.Entities;
using AppTerrenos.Entities.Common;
using AppTerrenos.Entities.DTOs;

namespace AppTerrenos.BLL.Services;

public class UsuarioService : IUsuarioService
{
    private readonly IUsuarioRepository _usuarioRepository;

    public UsuarioService(IUsuarioRepository usuarioRepository)
    {
        _usuarioRepository = usuarioRepository;
    }

    public async Task<ApiResponse<IEnumerable<Usuario>>> ListarUsuariosAsync()
    {
        try
        {
            var usuarios = await _usuarioRepository.ListarTodosAsync();
            // OWASP: Ocultar hashes de contraseñas de las respuestas al cliente
            foreach (var u in usuarios)
            {
                u.Clave = string.Empty;
            }
            return ApiResponse<IEnumerable<Usuario>>.Ok(usuarios);
        }
        catch (Exception ex)
        {
            return ApiResponse<IEnumerable<Usuario>>.Fail($"Error al obtener la lista de usuarios: {ex.Message}");
        }
    }

    public async Task<ApiResponse<Usuario>> ObtenerUsuarioPorIdAsync(int usuarioId)
    {
        try
        {
            var usuario = await _usuarioRepository.ObtenerPorIdAsync(usuarioId);
            if (usuario == null)
            {
                return ApiResponse<Usuario>.Fail($"No se encontró ningún usuario con el ID {usuarioId}.");
            }
            usuario.Clave = string.Empty; // Nunca exponer la clave o hash
            return ApiResponse<Usuario>.Ok(usuario);
        }
        catch (Exception ex)
        {
            return ApiResponse<Usuario>.Fail($"Error al obtener el usuario: {ex.Message}");
        }
    }

    public async Task<ApiResponse<Usuario>> RegistrarUsuarioAsync(CrearUsuarioDto dto)
    {
        try
        {
            if (string.IsNullOrWhiteSpace(dto.Correo))
            {
                return ApiResponse<Usuario>.Fail("El correo electrónico es obligatorio.");
            }
            if (!dto.Correo.Contains("@") || !dto.Correo.Contains("."))
            {
                return ApiResponse<Usuario>.Fail("El formato del correo electrónico no es válido.");
            }
            if (string.IsNullOrWhiteSpace(dto.Nombres))
            {
                return ApiResponse<Usuario>.Fail("El nombre es obligatorio.");
            }
            if (string.IsNullOrWhiteSpace(dto.Apellidos))
            {
                return ApiResponse<Usuario>.Fail("Los apellidos son obligatorios.");
            }

            // Validación de política de contraseñas estricta (no permitir '123' ni vacíos)
            if (string.IsNullOrWhiteSpace(dto.Clave))
            {
                return ApiResponse<Usuario>.Fail("La contraseña es obligatoria.");
            }

            var (esValida, errorPolitica) = PasswordSecurity.ValidarPoliticaPassword(dto.Clave.Trim());
            if (!esValida)
            {
                return ApiResponse<Usuario>.Fail(errorPolitica ?? "Contraseña no válida.");
            }

            var existe = await _usuarioRepository.ObtenerPorCorreoAsync(dto.Correo.Trim().ToLowerInvariant());
            if (existe != null)
            {
                return ApiResponse<Usuario>.Fail("El correo electrónico ya se encuentra registrado.");
            }

            // Hashing robusto con BCrypt (Work Factor 12)
            var passwordHash = PasswordSecurity.HashPassword(dto.Clave.Trim());

            var usuario = new Usuario
            {
                Correo = dto.Correo.Trim().ToLowerInvariant(),
                Celular = dto.Celular?.Trim(),
                Nombres = InputSanitizer.Sanitize(dto.Nombres.Trim()),
                Apellidos = InputSanitizer.Sanitize(dto.Apellidos.Trim()),
                Clave = passwordHash,
                Activo = true,
                FechaRegistro = DateTime.Now,
                Perfil = !string.IsNullOrWhiteSpace(dto.Perfil) ? dto.Perfil.Trim() : "Asesor de Ventas",
                EmpresaId = dto.EmpresaId ?? 1
            };

            var idGenerado = await _usuarioRepository.CrearAsync(usuario);
            usuario.UsuarioId = idGenerado;
            usuario.Clave = string.Empty; // Sanitizar respuesta

            return ApiResponse<Usuario>.Ok(usuario, "Usuario registrado exitosamente en el sistema.");
        }
        catch (Exception ex)
        {
            return ApiResponse<Usuario>.Fail($"Error al registrar el usuario: {ex.Message}");
        }
    }

    public async Task<ApiResponse<bool>> ActualizarUsuarioAsync(int usuarioId, ActualizarUsuarioDto dto)
    {
        try
        {
            var existente = await _usuarioRepository.ObtenerPorIdAsync(usuarioId);
            if (existente == null)
            {
                return ApiResponse<bool>.Fail($"No se encontró el usuario con ID {usuarioId}.");
            }

            if (string.IsNullOrWhiteSpace(dto.Correo))
            {
                return ApiResponse<bool>.Fail("El correo electrónico es obligatorio.");
            }
            if (string.IsNullOrWhiteSpace(dto.Nombres))
            {
                return ApiResponse<bool>.Fail("El nombre es obligatorio.");
            }
            if (string.IsNullOrWhiteSpace(dto.Apellidos))
            {
                return ApiResponse<bool>.Fail("Los apellidos son obligatorios.");
            }

            var correoNormalizado = dto.Correo.Trim().ToLowerInvariant();
            if (!correoNormalizado.Equals(existente.Correo, StringComparison.OrdinalIgnoreCase))
            {
                var otro = await _usuarioRepository.ObtenerPorCorreoAsync(correoNormalizado);
                if (otro != null && otro.UsuarioId != usuarioId)
                {
                    return ApiResponse<bool>.Fail("El correo electrónico ya está en uso por otro usuario.");
                }
            }

            existente.Correo = correoNormalizado;
            existente.Celular = dto.Celular?.Trim();
            existente.Nombres = InputSanitizer.Sanitize(dto.Nombres.Trim());
            existente.Apellidos = InputSanitizer.Sanitize(dto.Apellidos.Trim());

            // Actualización segura de contraseña con BCrypt si se suministra una nueva
            if (!string.IsNullOrWhiteSpace(dto.Clave))
            {
                var (esValida, errorPolitica) = PasswordSecurity.ValidarPoliticaPassword(dto.Clave.Trim());
                if (!esValida)
                {
                    return ApiResponse<bool>.Fail(errorPolitica ?? "Contraseña no válida.");
                }
                existente.Clave = PasswordSecurity.HashPassword(dto.Clave.Trim());
            }

            if (dto.Activo.HasValue)
            {
                existente.Activo = dto.Activo.Value;
            }
            if (!string.IsNullOrWhiteSpace(dto.Perfil))
            {
                existente.Perfil = dto.Perfil.Trim();
            }
            if (dto.PermisosJson != null)
            {
                existente.PermisosJson = dto.PermisosJson;
            }
            if (dto.EmpresaId.HasValue)
            {
                existente.EmpresaId = dto.EmpresaId.Value;
            }

            var exito = await _usuarioRepository.ActualizarAsync(existente);
            return exito 
                ? ApiResponse<bool>.Ok(true, "Usuario actualizado exitosamente.")
                : ApiResponse<bool>.Fail("No se pudo actualizar el registro del usuario.");
        }
        catch (Exception ex)
        {
            return ApiResponse<bool>.Fail($"Error al actualizar el usuario: {ex.Message}");
        }
    }

    public async Task<ApiResponse<bool>> EliminarUsuarioAsync(int usuarioId)
    {
        try
        {
            var existente = await _usuarioRepository.ObtenerPorIdAsync(usuarioId);
            if (existente == null)
            {
                return ApiResponse<bool>.Fail($"No se encontró el usuario con ID {usuarioId}.");
            }

            var esDuenio = existente.UsuarioId == 1 ||
                           (existente.Perfil ?? "").Equals("Owner", StringComparison.OrdinalIgnoreCase) ||
                           (existente.Perfil ?? "").Equals("Propietario", StringComparison.OrdinalIgnoreCase) ||
                           (existente.Perfil ?? "").Equals("Dueño", StringComparison.OrdinalIgnoreCase) ||
                           (existente.Correo ?? "").Equals("elvisdelaguila@gmail.com", StringComparison.OrdinalIgnoreCase) ||
                           (existente.Correo ?? "").Equals("edelaguila@gmail.com", StringComparison.OrdinalIgnoreCase);

            if (esDuenio)
            {
                return ApiResponse<bool>.Fail("Los usuarios con rol Dueño / Propietario están protegidos y no pueden ser eliminados.");
            }

            var exito = await _usuarioRepository.EliminarAsync(usuarioId);
            return exito 
                ? ApiResponse<bool>.Ok(true, "Usuario eliminado correctamente del sistema.")
                : ApiResponse<bool>.Fail("No se pudo eliminar el usuario.");
        }
        catch (Exception ex)
        {
            return ApiResponse<bool>.Fail($"Error al eliminar el usuario: {ex.Message}");
        }
    }
}
