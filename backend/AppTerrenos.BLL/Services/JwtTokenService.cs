using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using Microsoft.Extensions.Configuration;
using Microsoft.IdentityModel.Tokens;
using AppTerrenos.BLL.Interfaces;
using AppTerrenos.DAL.Interfaces;
using AppTerrenos.Entities;
using AppTerrenos.Entities.DTOs;

namespace AppTerrenos.BLL.Services;

public class JwtTokenService : IJwtTokenService
{
    private readonly IConfiguration _configuration;
    private readonly IRefreshTokenRepository _refreshTokenRepository;
    private readonly IAuthRepository _authRepository;
    private readonly byte[] _keyBytes;
    private readonly string _issuer;
    private readonly string _audience;
    private readonly int _duracionTokenMinutos;

    public const int AccessTokenMinutes = 480; // 8 horas por defecto alineado a la duración de sesión
    public const int RefreshTokenDays = 7;     // Refresh token rotativo 7 días

    public JwtTokenService(
        IConfiguration configuration,
        IRefreshTokenRepository refreshTokenRepository,
        IAuthRepository authRepository)
    {
        _configuration = configuration;
        _refreshTokenRepository = refreshTokenRepository;
        _authRepository = authRepository;

        // Cargar clave secreta desde variables de entorno o configuración (mínimo 256 bits = 32 bytes)
        var secret = Environment.GetEnvironmentVariable("JWT_SECRET_KEY")
                  ?? _configuration["Jwt:Key"]
                  ?? "GeoVentas_AppSec_UltraSecure_FixedAlgorithm_HS256_SecretKey_2026_Minimum32Bytes!";

        _keyBytes = Encoding.UTF8.GetBytes(secret.PadRight(32));
        _issuer = Environment.GetEnvironmentVariable("JWT_ISSUER") ?? _configuration["Jwt:Issuer"] ?? "GeoVentasAPI";
        _audience = Environment.GetEnvironmentVariable("JWT_AUDIENCE") ?? _configuration["Jwt:Audience"] ?? "GeoVentasClients";

        if (!int.TryParse(_configuration["Jwt:AccessTokenMinutes"], out _duracionTokenMinutos) || _duracionTokenMinutos <= 0)
        {
            _duracionTokenMinutos = AccessTokenMinutes;
        }
    }

    public string GenerateAccessToken(string userId, string email, string name, string role, int? empresaId = null, string? empresaNombre = null, long? cuentaId = null)
    {
        var rolFinal = string.IsNullOrWhiteSpace(role) ? "Administrador" : role;
        var tokenHandler = new JwtSecurityTokenHandler();
        var claims = new List<Claim>
        {
            new Claim(ClaimTypes.NameIdentifier, userId),
            new Claim(ClaimTypes.Email, email),
            new Claim(ClaimTypes.Name, name),
            new Claim(ClaimTypes.Role, rolFinal),
            new Claim("role", rolFinal),
            new Claim(JwtRegisteredClaimNames.Jti, Guid.NewGuid().ToString("N")),
            new Claim(JwtRegisteredClaimNames.Iat, DateTimeOffset.UtcNow.ToUnixTimeSeconds().ToString(), ClaimValueTypes.Integer64)
        };

        if (rolFinal.Equals("Owner", StringComparison.OrdinalIgnoreCase) ||
            rolFinal.Equals("Propietario", StringComparison.OrdinalIgnoreCase) ||
            string.Equals(email, "elvisdelaguila@gmail.com", StringComparison.OrdinalIgnoreCase))
        {
            claims.Add(new Claim(ClaimTypes.Role, "Owner"));
            claims.Add(new Claim(ClaimTypes.Role, "Propietario"));
            claims.Add(new Claim(ClaimTypes.Role, "Administrador"));
            claims.Add(new Claim(ClaimTypes.Role, "Gerente"));
            claims.Add(new Claim(ClaimTypes.Role, "Asesor Principal"));
            claims.Add(new Claim("isOwner", "true"));
            claims.Add(new Claim("accesoTotal", "true"));
        }

        if (empresaId.HasValue)
        {
            claims.Add(new Claim("empresaId", empresaId.Value.ToString()));
        }
        if (cuentaId.HasValue)
        {
            claims.Add(new Claim("cuentaId", cuentaId.Value.ToString()));
        }
        if (!string.IsNullOrWhiteSpace(empresaNombre))
        {
            claims.Add(new Claim("empresaNombre", empresaNombre));
        }

        var tokenDescriptor = new SecurityTokenDescriptor
        {
            Subject = new ClaimsIdentity(claims),
            Expires = DateTime.UtcNow.AddMinutes(_duracionTokenMinutos),
            Issuer = _issuer,
            Audience = _audience,
            SigningCredentials = new SigningCredentials(
                new SymmetricSecurityKey(_keyBytes),
                SecurityAlgorithms.HmacSha256) // Algoritmo fijo HS256
        };

        var token = tokenHandler.CreateToken(tokenDescriptor);
        return tokenHandler.WriteToken(token);
    }

    public RefreshToken GenerateRefreshToken(string userId, string email, string role, string? ipAddress, long? cuentaId = null, int? empresaId = null)
    {
        var randomBytes = new byte[64];
        using var rng = RandomNumberGenerator.Create();
        rng.GetBytes(randomBytes);
        var tokenString = Convert.ToBase64String(randomBytes)
            .Replace("+", "-")
            .Replace("/", "_")
            .TrimEnd('=');

        return new RefreshToken
        {
            Token = tokenString,
            UserId = userId,
            Email = email,
            Rol = role,
            CreatedAtUtc = DateTime.UtcNow,
            ExpiresAtUtc = DateTime.UtcNow.AddDays(RefreshTokenDays),
            CreatedByIp = ipAddress,
            CuentaId = cuentaId,
            EmpresaId = empresaId
        };
    }

    public ClaimsPrincipal? GetPrincipalFromToken(string token, bool validateLifetime = true)
    {
        var tokenHandler = new JwtSecurityTokenHandler();
        try
        {
            var principal = tokenHandler.ValidateToken(token, new TokenValidationParameters
            {
                ValidateIssuerSigningKey = true,
                IssuerSigningKey = new SymmetricSecurityKey(_keyBytes),
                ValidateIssuer = true,
                ValidIssuer = _issuer,
                ValidateAudience = true,
                ValidAudience = _audience,
                ValidateLifetime = validateLifetime,
                ClockSkew = TimeSpan.Zero // ClockSkew mínimo/cero para expiración estricta
            }, out SecurityToken securityToken);

            if (securityToken is not JwtSecurityToken jwtToken ||
                !jwtToken.Header.Alg.Equals(SecurityAlgorithms.HmacSha256, StringComparison.InvariantCultureIgnoreCase))
            {
                return null;
            }

            return principal;
        }
        catch
        {
            return null;
        }
    }

    public async Task<UsuarioSesionDto?> RefreshTokenAsync(string refreshTokenString, string? ipAddress)
    {
        if (string.IsNullOrWhiteSpace(refreshTokenString)) return null;

        var storedToken = await _refreshTokenRepository.ObtenerPorTokenAsync(refreshTokenString.Trim());
        if (storedToken == null)
        {
            return null;
        }

        // Detección de Reutilización de Refresh Token (Compromiso de sesión)
        if (storedToken.IsRevoked)
        {
            Console.ForegroundColor = ConsoleColor.Red;
            Console.WriteLine($"[ALERTA DE SEGURIDAD] Detección de reutilización de refresh token para usuario '{storedToken.UserId}'. Revocando todos sus tokens activos.");
            Console.ResetColor();

            // Revocación masiva inmediata
            await _refreshTokenRepository.RevocarTodosPorUsuarioAsync(storedToken.UserId);
            return null;
        }

        if (storedToken.IsExpired)
        {
            return null;
        }

        // Si es el usuario Owner especial garantizado:
        if (string.Equals(storedToken.Email, "elvisdelaguila@gmail.com", StringComparison.OrdinalIgnoreCase))
        {
            int empId = storedToken.EmpresaId ?? 1;
            long ownerCuentaId = storedToken.CuentaId ?? 1;
            try
            {
                var (cid, _) = await _authRepository.ObtenerOCrearCuentaAccesoAsync(new UsuarioCredencialDto
                {
                    Id = "1",
                    Nombre = "Elvis del Aguila",
                    Email = "elvisdelaguila@gmail.com",
                    Rol = "Owner",
                    EmpresaId = empId,
                    TipoCuenta = "Owner"
                });
                ownerCuentaId = cid;
            }
            catch
            {
                // Conservar CuentaId del token previo
            }

            var ownerRefreshToken = GenerateRefreshToken("1", "elvisdelaguila@gmail.com", "Owner", ipAddress, ownerCuentaId, empId);
            await _refreshTokenRepository.RevocarAsync(storedToken.Token, ownerRefreshToken.Token);
            await _refreshTokenRepository.InsertarAsync(ownerRefreshToken);

            var ownerAccessToken = GenerateAccessToken("1", "elvisdelaguila@gmail.com", "Elvis del Aguila", "Owner", empId, "Inmobiliaria Geoventas", ownerCuentaId);

            return new UsuarioSesionDto
            {
                Id = "1",
                Nombre = "Elvis del Aguila",
                Email = "elvisdelaguila@gmail.com",
                Rol = "Owner",
                Telefono = "987654321",
                Token = ownerAccessToken,
                RefreshToken = ownerRefreshToken.Token,
                ExpiresInSeconds = _duracionTokenMinutos * 60,
                EmpresaId = empId,
                EmpresaNombre = "Inmobiliaria Geoventas"
            };
        }

        // Obtener datos actualizados del usuario en base de datos
        var user = storedToken.CuentaId.HasValue
            ? await _authRepository.ObtenerPorCuentaIdAsync(storedToken.CuentaId.Value)
            : await _authRepository.ObtenerPorEmailAsync(storedToken.Email);
        if (user == null)
        {
            return null;
        }

        // Rotar: generar nuevo refresh token y revocar el anterior
        var (cuentaId, empresaId) = await _authRepository.ObtenerOCrearCuentaAccesoAsync(user);
        var newRefreshToken = GenerateRefreshToken(user.Id, user.Email, user.Rol, ipAddress, cuentaId, user.EmpresaId ?? empresaId);
        await _refreshTokenRepository.RevocarAsync(storedToken.Token, newRefreshToken.Token);
        await _refreshTokenRepository.InsertarAsync(newRefreshToken);

        var newAccessToken = GenerateAccessToken(user.Id, user.Email, user.Nombre, user.Rol, user.EmpresaId ?? empresaId, user.EmpresaNombre, cuentaId);

        return new UsuarioSesionDto
        {
            Id = user.Id,
            Nombre = user.Nombre,
            Email = user.Email,
            Rol = user.Rol,
            AvatarUrl = user.AvatarUrl,
            Telefono = user.Telefono,
            Token = newAccessToken,
            RefreshToken = newRefreshToken.Token,
            ExpiresInSeconds = _duracionTokenMinutos * 60,
            EmpresaId = user.EmpresaId ?? empresaId,
            EmpresaNombre = user.EmpresaNombre,
            PermisosJson = user.PermisosJson
        };
    }

    public async Task<bool> RevokeRefreshTokenAsync(string refreshTokenString, string? ipAddress)
    {
        if (string.IsNullOrWhiteSpace(refreshTokenString)) return false;

        var storedToken = await _refreshTokenRepository.ObtenerPorTokenAsync(refreshTokenString.Trim());
        if (storedToken == null || storedToken.IsRevoked) return false;

        await _refreshTokenRepository.RevocarAsync(storedToken.Token);
        return true;
    }

    public async Task RevokeAllUserTokensAsync(string userId, string reason)
    {
        if (!string.IsNullOrWhiteSpace(userId))
        {
            Console.WriteLine($"[SEGURIDAD] Revocando todos los tokens de sesión de '{userId}'. Motivo: {reason}");
            await _refreshTokenRepository.RevocarTodosPorUsuarioAsync(userId);
        }
    }
}
