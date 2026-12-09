using System.Security.Claims;
using AppTerrenos.Entities;
using AppTerrenos.Entities.DTOs;

namespace AppTerrenos.BLL.Interfaces;

public interface IJwtTokenService
{
    string GenerateAccessToken(string userId, string email, string name, string role, int? empresaId = null, string? empresaNombre = null, long? cuentaId = null);
    RefreshToken GenerateRefreshToken(string userId, string email, string role, string? ipAddress, long? cuentaId = null, int? empresaId = null);
    ClaimsPrincipal? GetPrincipalFromToken(string token, bool validateLifetime = true);
    Task<UsuarioSesionDto?> RefreshTokenAsync(string refreshToken, string? ipAddress);
    Task<bool> RevokeRefreshTokenAsync(string refreshToken, string? ipAddress);
    Task RevokeAllUserTokensAsync(string userId, string reason);
}
