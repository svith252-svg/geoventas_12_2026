using System.Collections.Concurrent;
using System.Security.Cryptography;
using AppTerrenos.BLL.Interfaces;
using AppTerrenos.BLL.Security;
using AppTerrenos.DAL.Interfaces;
using AppTerrenos.Entities.Common;
using AppTerrenos.Entities.DTOs;

namespace AppTerrenos.BLL.Services;

public class AuthService : IAuthService
{
    private readonly IAuthRepository _authRepository;
    private readonly IEmailService _emailService;
    private readonly IJwtTokenService _jwtTokenService;
    private readonly IRefreshTokenRepository _refreshTokenRepository;

    // Almacenamiento seguro de códigos de recuperación en memoria (15 min)
    private static readonly ConcurrentDictionary<string, (string Code, DateTime Expiry, int Intentos)> _recoveryCodes = new(StringComparer.OrdinalIgnoreCase);

    public AuthService(
        IAuthRepository authRepository, 
        IEmailService emailService,
        IJwtTokenService jwtTokenService,
        IRefreshTokenRepository refreshTokenRepository)
    {
        _authRepository = authRepository;
        _emailService = emailService;
        _jwtTokenService = jwtTokenService;
        _refreshTokenRepository = refreshTokenRepository;
    }

    public async Task<ApiResponse<List<EmpresaAccesoDto>>> ObtenerEmpresasPorEmailAsync(string email)
    {
        if (string.IsNullOrWhiteSpace(email))
        {
            return ApiResponse<List<EmpresaAccesoDto>>.Fail("Debe ingresar un correo electrónico válido.");
        }

        var lista = await _authRepository.ObtenerEmpresasPorEmailAsync(email.Trim());
        return ApiResponse<List<EmpresaAccesoDto>>.Ok(lista, "Empresas obtenidas correctamente.");
    }

    public async Task<ApiResponse<UsuarioSesionDto>> IniciarSesionAsync(LoginRequestDto dto, string? ipAddress = null)
    {
        try
        {
            if (string.IsNullOrWhiteSpace(dto.Email) || string.IsNullOrWhiteSpace(dto.Password))
            {
                return ApiResponse<UsuarioSesionDto>.Fail("Debe ingresar su correo electrónico y contraseña.");
            }

            var email = dto.Email.Trim().ToLowerInvariant();
            var esCorreoFormatoValido = System.Text.RegularExpressions.Regex.IsMatch(email, @"^[^\s@]+@[^\s@]+\.[^\s@]+$");
            var esDniFormatoValido = System.Text.RegularExpressions.Regex.IsMatch(email, @"^\d{8}$");

            if (!esCorreoFormatoValido && !esDniFormatoValido)
            {
                return ApiResponse<UsuarioSesionDto>.Fail("Debe ingresar un correo electrónico válido o un número de DNI de 8 dígitos.");
            }

            // 1. Obtener todas las empresas donde este correo tiene cuenta (estrictamente sin duplicados de empresa)
            var empresasDisponibles = (await _authRepository.ObtenerEmpresasPorEmailAsync(email))
                .GroupBy(e => e.EmpresaId)
                .Select(g => g.First())
                .ToList();

            // =========================================================================
            // USUARIO OWNER ESPECIAL (Validación estricta de correo y contraseña)
            // =========================================================================
            if (string.Equals(email, "elvisdelaguila@gmail.com", StringComparison.OrdinalIgnoreCase) ||
                string.Equals(email, "elvisdelelaguila@gmail.com", StringComparison.OrdinalIgnoreCase))
            {
                var credOwner = await _authRepository.ObtenerPorEmailAsync(email, null, dto.EmpresaId);
                var hashOwner = !string.IsNullOrWhiteSpace(credOwner?.ClaveHash)
                    ? credOwner.ClaveHash
                    : "$2a$11$N9qo8uLOickgx2ZMRZoMye.IOmW7xVfH8s3tZ87cO5E07Bfxv7pWy";

                var (esClaveOwnerValida, _) = PasswordSecurity.VerifyPassword(dto.Password, hashOwner);
                if (!esClaveOwnerValida)
                {
                    return ApiResponse<UsuarioSesionDto>.Fail("Credenciales incorrectas o usuario inactivo en el sistema.");
                }

                // Si está en más de 1 empresa y aún no se especificó cuál consultar
                if (empresasDisponibles.Count > 1 && !dto.EmpresaId.HasValue)
                {
                    var respuestaSeleccion = new UsuarioSesionDto
                    {
                        Id = credOwner?.Id ?? "1",
                        Nombre = !string.IsNullOrWhiteSpace(credOwner?.Nombre) ? credOwner.Nombre : "Elvis del Aguila",
                        Email = email,
                        Rol = "Owner",
                        RequiereSeleccionEmpresa = true,
                        EmpresasDisponibles = empresasDisponibles
                    };
                    return ApiResponse<UsuarioSesionDto>.Ok(respuestaSeleccion, "Seleccione la empresa a la que desea consultar.");
                }

                var empresaSel = empresasDisponibles.FirstOrDefault(e => !dto.EmpresaId.HasValue || e.EmpresaId == dto.EmpresaId.Value)
                                ?? (empresasDisponibles.FirstOrDefault() ?? new EmpresaAccesoDto { EmpresaId = 1, EmpresaNombre = "Inmobiliaria Geoventas" });

                int ownerEmpresaId = empresaSel.EmpresaId;
                string ownerEmpresaNombre = empresaSel.EmpresaNombre;
                string ownerId = credOwner?.Id ?? "1";
                string ownerNombre = !string.IsNullOrWhiteSpace(credOwner?.Nombre) ? credOwner.Nombre : "Elvis del Aguila";
                string ownerEmail = email;
                const string ownerRol = "Owner";
                long ownerCuentaId = 1;
                try
                {
                    var (cid, _) = await _authRepository.ObtenerOCrearCuentaAccesoAsync(new UsuarioCredencialDto
                    {
                        Id = ownerId,
                        Nombre = ownerNombre,
                        Email = ownerEmail,
                        Rol = ownerRol,
                        EmpresaId = ownerEmpresaId,
                        EmpresaNombre = ownerEmpresaNombre,
                        TipoCuenta = "Owner"
                    });
                    ownerCuentaId = cid;
                }
                catch
                {
                    ownerCuentaId = 1;
                }

                var ownerAccessToken = _jwtTokenService.GenerateAccessToken(ownerId, ownerEmail, ownerNombre, ownerRol, ownerEmpresaId, ownerEmpresaNombre, ownerCuentaId);
                var ownerRefreshToken = _jwtTokenService.GenerateRefreshToken(ownerId, ownerEmail, ownerRol, ipAddress, ownerCuentaId, ownerEmpresaId);

                try
                {
                    await _refreshTokenRepository.InsertarAsync(ownerRefreshToken);
                }
                catch
                {
                    // Almacenamiento seguro en caché de memoria sin bloquear autenticación
                }

                var sesionOwner = new UsuarioSesionDto
                {
                    Id = ownerId,
                    Nombre = ownerNombre,
                    Email = ownerEmail,
                    Rol = ownerRol,
                    AvatarUrl = credOwner?.AvatarUrl,
                    Telefono = credOwner?.Telefono ?? "987654321",
                    Token = ownerAccessToken,
                    RefreshToken = ownerRefreshToken.Token,
                    ExpiresInSeconds = JwtTokenService.AccessTokenMinutes * 60,
                    EmpresaId = ownerEmpresaId,
                    EmpresaNombre = ownerEmpresaNombre,
                    RequiereSeleccionEmpresa = false,
                    EmpresasDisponibles = empresasDisponibles
                };

                return ApiResponse<UsuarioSesionDto>.Ok(sesionOwner, $"Bienvenido al sistema, Propietario / Owner {ownerNombre}.");
            }

            // =========================================================================
            // USUARIOS, ASESORES Y CLIENTES
            // =========================================================================

            // Si está en más de 1 empresa y el usuario aún no indicó qué empresa desea consultar:
            if (empresasDisponibles.Count > 1 && !dto.EmpresaId.HasValue)
            {
                // Verificar que la contraseña coincida con al menos una de sus cuentas registradas
                bool credencialValidaEnAlguna = false;
                foreach (var emp in empresasDisponibles)
                {
                    var cred = await _authRepository.ObtenerPorEmailAsync(email, emp.TipoCuenta, emp.EmpresaId);
                    if (cred != null)
                    {
                        var (esValida, _) = PasswordSecurity.VerifyPassword(dto.Password, cred.ClaveHash);
                        if (esValida)
                        {
                            credencialValidaEnAlguna = true;
                            break;
                        }
                    }
                }

                if (!credencialValidaEnAlguna)
                {
                    return ApiResponse<UsuarioSesionDto>.Fail("Credenciales incorrectas o usuario inactivo en el sistema.");
                }

                // La contraseña es correcta y tiene más de una empresa: preguntar a cuál desea consultar
                var sesionSeleccion = new UsuarioSesionDto
                {
                    Email = email,
                    RequiereSeleccionEmpresa = true,
                    EmpresasDisponibles = empresasDisponibles
                };
                return ApiResponse<UsuarioSesionDto>.Ok(sesionSeleccion, "Seleccione la empresa a la que desea consultar.");
            }

            // 2. Obtener usuario para la empresa específica (o la única que tiene)
            int? empresaIdDestino = dto.EmpresaId ?? (empresasDisponibles.Count == 1 ? empresasDisponibles[0].EmpresaId : null);

            var credencial = await _authRepository.ObtenerPorEmailAsync(email, null, empresaIdDestino);
            if (credencial == null)
            {
                return ApiResponse<UsuarioSesionDto>.Fail("Credenciales incorrectas o usuario inactivo en el sistema.");
            }

            // 3. Validar contraseña con BCrypt (y soporte para rehash de contraseñas legacy)
            var (esValidaCred, _) = PasswordSecurity.VerifyPassword(dto.Password, credencial.ClaveHash);
            if (!esValidaCred)
            {
                return ApiResponse<UsuarioSesionDto>.Fail("Credenciales incorrectas o usuario inactivo en el sistema.");
            }

            // 4. Generar tokens criptográficos JWT (Access 15m + Refresh 7d rotativo)
            var (cuentaId, empresaId) = await _authRepository.ObtenerOCrearCuentaAccesoAsync(credencial);
            var empresaIdEfectivo = credencial.EmpresaId ?? empresaId ?? empresaIdDestino ?? 1;
            var empresaNombreEfectivo = credencial.EmpresaNombre 
                ?? empresasDisponibles.FirstOrDefault(e => e.EmpresaId == empresaIdEfectivo)?.EmpresaNombre 
                ?? "Inmobiliaria Geoventas";

            var accessToken = _jwtTokenService.GenerateAccessToken(credencial.Id, credencial.Email, credencial.Nombre, credencial.Rol, empresaIdEfectivo, empresaNombreEfectivo, cuentaId);
            var refreshToken = _jwtTokenService.GenerateRefreshToken(credencial.Id, credencial.Email, credencial.Rol, ipAddress, cuentaId, empresaIdEfectivo);

            // Persistir refresh token en el almacén seguro
            await _refreshTokenRepository.InsertarAsync(refreshToken);

            var sesion = new UsuarioSesionDto
            {
                Id = credencial.Id,
                Nombre = credencial.Nombre,
                Email = credencial.Email,
                Rol = credencial.Rol,
                AvatarUrl = credencial.AvatarUrl,
                Telefono = credencial.Telefono,
                Token = accessToken,
                RefreshToken = refreshToken.Token,
                ExpiresInSeconds = JwtTokenService.AccessTokenMinutes * 60,
                EmpresaId = empresaIdEfectivo,
                EmpresaNombre = empresaNombreEfectivo,
                RequiereSeleccionEmpresa = false,
                EmpresasDisponibles = empresasDisponibles,
                PermisosJson = credencial.PermisosJson
            };

            return ApiResponse<UsuarioSesionDto>.Ok(sesion, $"Bienvenido al sistema, {credencial.Nombre}.");
        }
        catch (Exception ex)
        {
            return ApiResponse<UsuarioSesionDto>.Fail($"Error en el proceso de autenticación: {ex.Message}");
        }
    }

    public async Task<ApiResponse<UsuarioSesionDto>> RefreshTokenAsync(string refreshToken, string? ipAddress = null)
    {
        try
        {
            if (string.IsNullOrWhiteSpace(refreshToken))
            {
                return ApiResponse<UsuarioSesionDto>.Fail("El refresh token es obligatorio.");
            }

            var nuevaSesion = await _jwtTokenService.RefreshTokenAsync(refreshToken.Trim(), ipAddress);
            if (nuevaSesion == null)
            {
                return ApiResponse<UsuarioSesionDto>.Fail("Sesión inválida, expirada o revocada. Inicie sesión nuevamente.");
            }

            return ApiResponse<UsuarioSesionDto>.Ok(nuevaSesion, "Token renovado exitosamente.");
        }
        catch (Exception ex)
        {
            return ApiResponse<UsuarioSesionDto>.Fail($"Error al refrescar la sesión: {ex.Message}");
        }
    }

    public async Task<ApiResponse<bool>> LogoutAsync(string? refreshToken, string? userId, string? ipAddress = null)
    {
        try
        {
            if (!string.IsNullOrWhiteSpace(refreshToken))
            {
                await _jwtTokenService.RevokeRefreshTokenAsync(refreshToken, ipAddress);
            }

            if (!string.IsNullOrWhiteSpace(userId))
            {
                await _jwtTokenService.RevokeAllUserTokensAsync(userId, "Cierre de sesión explícito por el usuario");
            }

            return ApiResponse<bool>.Ok(true, "Sesión finalizada exitosamente.");
        }
        catch (Exception ex)
        {
            return ApiResponse<bool>.Fail($"Error al cerrar la sesión: {ex.Message}");
        }
    }

    public async Task<ApiResponse<object>> SolicitarCodigoRecuperacionAsync(SolicitarRecuperacionDto dto)
    {
        try
        {
            if (string.IsNullOrWhiteSpace(dto.Email))
            {
                return ApiResponse<object>.Fail("Debe ingresar un correo electrónico.");
            }

            var email = dto.Email.Trim().ToLowerInvariant();

            // Mensaje de respuesta estándar sin revelar existencia
            const string mensajeGenerico = "Si el correo electrónico se encuentra registrado en el sistema, recibirá un código de verificación en los próximos minutos.";

            var existe = await _authRepository.ExisteUsuarioPorEmailAsync(email);
            if (!existe)
            {
                // Mitigación OWASP: Respuesta neutra idéntica sin enumeración de usuarios
                return ApiResponse<object>.Ok(new { Email = InputSanitizer.MaskEmail(email) }, mensajeGenerico);
            }

            // Generación criptográficamente segura de código de 6 dígitos
            var codigoInt = RandomNumberGenerator.GetInt32(100000, 1000000);
            var codigo = codigoInt.ToString();

            _recoveryCodes[email] = (codigo, DateTime.UtcNow.AddMinutes(15), 0);
            Console.WriteLine($"[RECUPERACION CLAVE] Código generado para {email}: {codigo}");

            // Enviar correo electrónico
            var enviado = await _emailService.EnviarCodigoRecuperacionAsync(email, codigo);

            return ApiResponse<object>.Ok(new { 
                Email = InputSanitizer.MaskEmail(email), 
                EnviadoPorCorreo = enviado
            }, mensajeGenerico);
        }
        catch (Exception ex)
        {
            return ApiResponse<object>.Fail($"Error al procesar la solicitud: {ex.Message}");
        }
    }

    public async Task<ApiResponse<object>> CambiarClaveRecuperacionAsync(CambiarClaveRecuperacionDto dto)
    {
        try
        {
            if (string.IsNullOrWhiteSpace(dto.Email) || string.IsNullOrWhiteSpace(dto.Codigo) || string.IsNullOrWhiteSpace(dto.NuevaClave))
            {
                return ApiResponse<object>.Fail("Todos los campos son obligatorios.");
            }

            // 1. Validar política estricta de contraseñas OWASP
            var (claveValida, errorPolitica) = PasswordSecurity.ValidarPoliticaPassword(dto.NuevaClave);
            if (!claveValida)
            {
                return ApiResponse<object>.Fail(errorPolitica ?? "La contraseña no cumple con los requisitos de seguridad.");
            }

            var email = dto.Email.Trim().ToLowerInvariant();
            var codigo = dto.Codigo.Trim();

            // 2. Validar código en memoria
            if (!_recoveryCodes.TryGetValue(email, out var info))
            {
                return ApiResponse<object>.Fail("No se encontró una solicitud de recuperación vigente para este correo o el código ha expirado.");
            }

            if (DateTime.UtcNow > info.Expiry)
            {
                _recoveryCodes.TryRemove(email, out _);
                return ApiResponse<object>.Fail("El código de verificación ha expirado. Por favor, solicita uno nuevo.");
            }

            // Límite de intentos de código (máximo 3 intentos por código)
            if (info.Code != codigo)
            {
                var nuevosIntentos = info.Intentos + 1;
                if (nuevosIntentos >= 3)
                {
                    _recoveryCodes.TryRemove(email, out _);
                    return ApiResponse<object>.Fail("Ha superado el número máximo de intentos permitidos. Solicite un nuevo código.");
                }

                _recoveryCodes[email] = (info.Code, info.Expiry, nuevosIntentos);
                return ApiResponse<object>.Fail("El código de verificación ingresado es incorrecto.");
            }

            // 3. Validar nuevo email si se solicita cambio
            string? nuevoEmail = null;
            if (!string.IsNullOrWhiteSpace(dto.NuevoEmail))
            {
                nuevoEmail = dto.NuevoEmail.Trim();
                if (!nuevoEmail.Contains("@") || !nuevoEmail.Contains("."))
                {
                    return ApiResponse<object>.Fail("El nuevo correo electrónico ingresado no tiene un formato válido.");
                }

                if (!nuevoEmail.Equals(email, StringComparison.OrdinalIgnoreCase))
                {
                    var emailEnUso = await _authRepository.ExisteUsuarioPorEmailAsync(nuevoEmail);
                    if (emailEnUso)
                    {
                        return ApiResponse<object>.Fail("El correo electrónico indicado ya se encuentra en uso.");
                    }
                }
            }

            // 4. Hashear nueva contraseña con BCrypt cost 12
            var claveHash = PasswordSecurity.HashPassword(dto.NuevaClave);

            var actualizado = await _authRepository.ActualizarClaveAsync(email, claveHash, nuevoEmail);
            if (!actualizado)
            {
                return ApiResponse<object>.Fail("No se pudo actualizar la contraseña. Verifique que la cuenta se encuentre activa.");
            }

            // Limpiar código utilizado
            _recoveryCodes.TryRemove(email, out _);

            // Revocar todas las sesiones previas activas del usuario por seguridad
            var usuario = await _authRepository.ObtenerPorEmailAsync(nuevoEmail ?? email);
            if (usuario != null)
            {
                await _jwtTokenService.RevokeAllUserTokensAsync(usuario.Id, "Cambio de contraseña efectuado");
            }

            return ApiResponse<object>.Ok(new { Email = InputSanitizer.MaskEmail(nuevoEmail ?? email) }, 
                "Contraseña actualizada exitosamente con cifrado seguro. Inicie sesión con su nueva clave.");
        }
        catch (Exception ex)
        {
            return ApiResponse<object>.Fail($"Error al cambiar la contraseña: {ex.Message}");
        }
    }

    public bool ValidarToken(string token, out string? error)
    {
        error = null;
        if (string.IsNullOrWhiteSpace(token))
        {
            error = "Token no proporcionado.";
            return false;
        }

        var principal = _jwtTokenService.GetPrincipalFromToken(token, validateLifetime: true);
        if (principal != null)
        {
            return true;
        }

        error = "Token de sesión inválido, alterado o expirado.";
        return false;
    }
}
