using AppTerrenos.Entities;

namespace AppTerrenos.DAL.Interfaces;

public interface IRefreshTokenRepository
{
    Task EnsureTableExistsAsync();
    Task<RefreshToken?> ObtenerPorTokenAsync(string token);
    Task InsertarAsync(RefreshToken token);
    Task RevocarAsync(string token, string? replacedByToken = null);
    Task RevocarTodosPorUsuarioAsync(string userId);
}
