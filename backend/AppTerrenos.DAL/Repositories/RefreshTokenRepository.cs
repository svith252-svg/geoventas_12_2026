using System.Data;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Configuration;
using AppTerrenos.DAL.ApplicationBlocks;
using AppTerrenos.DAL.Interfaces;
using AppTerrenos.Entities;

namespace AppTerrenos.DAL.Repositories;

public class RefreshTokenRepository : IRefreshTokenRepository
{
    private readonly string _connectionString;
    private static bool _tableEnsured = false;
    private static readonly object _lock = new();

    public RefreshTokenRepository(IConfiguration configuration)
    {
        _connectionString = configuration.GetConnectionString("DefaultConnection")
            ?? throw new InvalidOperationException("Cadena de conexión 'DefaultConnection' no encontrada.");
    }

    public async Task EnsureTableExistsAsync()
    {
        if (_tableEnsured) return;

        try
        {
            await SqlHelper.ExecuteNonQueryAsync(_connectionString, CommandType.StoredProcedure, "dbo.sp_System_EnsureTables");
            lock (_lock)
            {
                _tableEnsured = true;
            }
        }
        catch (Exception ex)
        {
            Console.WriteLine($"[AVISO EnsureTableExistsAsync RefreshTokens]: {ex.Message}");
        }
    }

    public async Task<RefreshToken?> ObtenerPorTokenAsync(string token)
    {
        if (string.IsNullOrWhiteSpace(token)) return null;

        await EnsureTableExistsAsync();

        var parameters = new SqlParameter[]
        {
            new SqlParameter("@Token", SqlDbType.NVarChar, 255) { Value = token }
        };

        try
        {
            using var reader = await SqlHelper.ExecuteReaderAsync(_connectionString, CommandType.StoredProcedure, "dbo.sp_RefreshToken_ObtenerPorToken", parameters);
            if (await reader.ReadAsync())
            {
                var rt = new RefreshToken
                {
                    Id = Convert.ToInt32(reader["Id"]),
                    Token = reader["Token"].ToString() ?? string.Empty,
                    UserId = reader["UserId"].ToString() ?? string.Empty,
                    Email = reader["Email"].ToString() ?? string.Empty,
                    Rol = reader["Rol"].ToString() ?? string.Empty,
                    ExpiresAtUtc = Convert.ToDateTime(reader["ExpiresAtUtc"]),
                    CreatedAtUtc = Convert.ToDateTime(reader["CreatedAtUtc"]),
                    CreatedByIp = reader["CreatedByIp"] != DBNull.Value ? reader["CreatedByIp"].ToString() : null,
                    RevokedAtUtc = reader["RevokedAtUtc"] != DBNull.Value ? Convert.ToDateTime(reader["RevokedAtUtc"]) : null,
                    ReplacedByToken = reader["ReplacedByToken"] != DBNull.Value ? reader["ReplacedByToken"].ToString() : null,
                    CuentaId = HasColumn(reader, "CuentaId") && reader["CuentaId"] != DBNull.Value ? Convert.ToInt64(reader["CuentaId"]) : null,
                    EmpresaId = HasColumn(reader, "EmpresaId") && reader["EmpresaId"] != DBNull.Value ? Convert.ToInt32(reader["EmpresaId"]) : null
                };

                return rt;
            }
        }
        catch (Exception ex)
        {
            Console.WriteLine($"[AVISO ObtenerPorTokenAsync]: {ex.Message}");
        }

        return null;
    }

    public async Task InsertarAsync(RefreshToken token)
    {
        await EnsureTableExistsAsync();

        var parameters = new SqlParameter[]
        {
            new SqlParameter("@Token", SqlDbType.NVarChar, 255) { Value = token.Token },
            new SqlParameter("@UserId", SqlDbType.NVarChar, 50) { Value = token.UserId },
            new SqlParameter("@Email", SqlDbType.NVarChar, 150) { Value = token.Email },
            new SqlParameter("@Rol", SqlDbType.NVarChar, 50) { Value = token.Rol },
            new SqlParameter("@ExpiresAtUtc", SqlDbType.DateTime2) { Value = token.ExpiresAtUtc },
            new SqlParameter("@CreatedAtUtc", SqlDbType.DateTime2) { Value = token.CreatedAtUtc },
            new SqlParameter("@CreatedByIp", SqlDbType.NVarChar, 50) { Value = (object?)token.CreatedByIp ?? DBNull.Value },
            new SqlParameter("@CuentaId", SqlDbType.BigInt) { Value = (object?)token.CuentaId ?? DBNull.Value },
            new SqlParameter("@EmpresaId", SqlDbType.Int) { Value = (object?)token.EmpresaId ?? DBNull.Value }
        };

        try
        {
            await SqlHelper.ExecuteNonQueryAsync(_connectionString, CommandType.StoredProcedure, "dbo.sp_RefreshToken_Insertar", parameters);
        }
        catch
        {
            var fallbackParameters = new SqlParameter[]
            {
                new SqlParameter("@Token", SqlDbType.NVarChar, 255) { Value = token.Token },
                new SqlParameter("@UserId", SqlDbType.NVarChar, 50) { Value = token.UserId },
                new SqlParameter("@Email", SqlDbType.NVarChar, 150) { Value = token.Email },
                new SqlParameter("@Rol", SqlDbType.NVarChar, 50) { Value = token.Rol },
                new SqlParameter("@ExpiresAtUtc", SqlDbType.DateTime2) { Value = token.ExpiresAtUtc },
                new SqlParameter("@CreatedAtUtc", SqlDbType.DateTime2) { Value = token.CreatedAtUtc },
                new SqlParameter("@CreatedByIp", SqlDbType.NVarChar, 50) { Value = (object?)token.CreatedByIp ?? DBNull.Value },
                new SqlParameter("@CuentaId", SqlDbType.BigInt) { Value = DBNull.Value },
                new SqlParameter("@EmpresaId", SqlDbType.Int) { Value = (object?)token.EmpresaId ?? DBNull.Value }
            };
            await SqlHelper.ExecuteNonQueryAsync(_connectionString, CommandType.StoredProcedure, "dbo.sp_RefreshToken_Insertar", fallbackParameters);
        }
    }

    public async Task RevocarAsync(string token, string? replacedByToken = null)
    {
        await EnsureTableExistsAsync();

        var parameters = new SqlParameter[]
        {
            new SqlParameter("@Token", SqlDbType.NVarChar, 255) { Value = token },
            new SqlParameter("@RevokedAtUtc", SqlDbType.DateTime2) { Value = DateTime.UtcNow },
            new SqlParameter("@ReplacedByToken", SqlDbType.NVarChar, 255) { Value = (object?)replacedByToken ?? DBNull.Value }
        };

        await SqlHelper.ExecuteNonQueryAsync(_connectionString, CommandType.StoredProcedure, "dbo.sp_RefreshToken_Revocar", parameters);
    }

    public async Task RevocarTodosPorUsuarioAsync(string userId)
    {
        await EnsureTableExistsAsync();

        var parameters = new SqlParameter[]
        {
            new SqlParameter("@UserId", SqlDbType.NVarChar, 50) { Value = userId },
            new SqlParameter("@RevokedAtUtc", SqlDbType.DateTime2) { Value = DateTime.UtcNow }
        };

        await SqlHelper.ExecuteNonQueryAsync(_connectionString, CommandType.StoredProcedure, "dbo.sp_RefreshToken_RevocarPorUsuario", parameters);
    }

    private static bool HasColumn(IDataRecord record, string name)
    {
        for (var index = 0; index < record.FieldCount; index++)
            if (string.Equals(record.GetName(index), name, StringComparison.OrdinalIgnoreCase)) return true;
        return false;
    }
}
