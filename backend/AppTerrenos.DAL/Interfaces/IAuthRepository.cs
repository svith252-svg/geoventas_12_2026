using AppTerrenos.Entities.DTOs;

namespace AppTerrenos.DAL.Interfaces;

public interface IAuthRepository
{
    Task<UsuarioCredencialDto?> ObtenerPorEmailAsync(string email, string? tipoCuenta = null, int? empresaId = null);
    Task<List<EmpresaAccesoDto>> ObtenerEmpresasPorEmailAsync(string email);
    Task<UsuarioCredencialDto?> ObtenerPorCuentaIdAsync(long cuentaId);
    Task<(long CuentaId, int? EmpresaId)> ObtenerOCrearCuentaAccesoAsync(UsuarioCredencialDto credencial);
    Task<UsuarioSesionDto?> IniciarSesionAsync(string email, string password);
    Task<bool> ExisteUsuarioPorEmailAsync(string email);
    Task<bool> ActualizarClaveAsync(string email, string nuevaClave, string? nuevoEmail = null);
}
