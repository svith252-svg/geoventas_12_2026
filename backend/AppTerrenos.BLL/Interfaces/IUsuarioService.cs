using AppTerrenos.Entities;
using AppTerrenos.Entities.Common;
using AppTerrenos.Entities.DTOs;

namespace AppTerrenos.BLL.Interfaces;

public interface IUsuarioService
{
    Task<ApiResponse<IEnumerable<Usuario>>> ListarUsuariosAsync();
    Task<ApiResponse<Usuario>> ObtenerUsuarioPorIdAsync(int usuarioId);
    Task<ApiResponse<Usuario>> RegistrarUsuarioAsync(CrearUsuarioDto dto);
    Task<ApiResponse<bool>> ActualizarUsuarioAsync(int usuarioId, ActualizarUsuarioDto dto);
    Task<ApiResponse<bool>> EliminarUsuarioAsync(int usuarioId);
}
