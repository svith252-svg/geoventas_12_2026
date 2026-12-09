using AppTerrenos.Entities.Common;
using AppTerrenos.Entities.DTOs;

namespace AppTerrenos.BLL.Interfaces;

public interface IAuthService
{
    Task<ApiResponse<UsuarioSesionDto>> IniciarSesionAsync(LoginRequestDto dto, string? ipAddress = null);
    Task<ApiResponse<List<EmpresaAccesoDto>>> ObtenerEmpresasPorEmailAsync(string email);
    Task<ApiResponse<UsuarioSesionDto>> RefreshTokenAsync(string refreshToken, string? ipAddress = null);
    Task<ApiResponse<bool>> LogoutAsync(string? refreshToken, string? userId, string? ipAddress = null);
    bool ValidarToken(string token, out string? error);
    Task<ApiResponse<object>> SolicitarCodigoRecuperacionAsync(SolicitarRecuperacionDto dto);
    Task<ApiResponse<object>> CambiarClaveRecuperacionAsync(CambiarClaveRecuperacionDto dto);
}
