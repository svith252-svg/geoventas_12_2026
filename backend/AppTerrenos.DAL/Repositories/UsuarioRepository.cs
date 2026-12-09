using System.Data;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Configuration;
using AppTerrenos.DAL.ApplicationBlocks;
using AppTerrenos.DAL.Interfaces;
using AppTerrenos.Entities;

namespace AppTerrenos.DAL.Repositories;

public class UsuarioRepository : IUsuarioRepository
{
    private readonly string _connectionString;
    private static bool _tableEnsured = false;
    private static readonly object _lock = new();

    public UsuarioRepository(IConfiguration configuration)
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
            Console.WriteLine($"[AVISO EnsureTableExistsAsync]: {ex.Message}");
        }
    }

    public async Task<IEnumerable<Usuario>> ListarTodosAsync()
    {
        await EnsureTableExistsAsync();
        var lista = new List<Usuario>();

        using var reader = await SqlHelper.ExecuteReaderAsync(
            _connectionString, 
            CommandType.StoredProcedure, 
            "dbo.sp_Usuario_Listar");

        while (await reader.ReadAsync())
        {
            lista.Add(new Usuario
            {
                UsuarioId = Convert.ToInt32(reader["UsuarioId"]),
                Correo = reader["Correo"].ToString() ?? string.Empty,
                Celular = reader["Celular"] != DBNull.Value ? reader["Celular"].ToString() : null,
                Nombres = reader["Nombres"].ToString() ?? string.Empty,
                Apellidos = reader["Apellidos"].ToString() ?? string.Empty,
                Clave = reader["Clave"].ToString() ?? "123",
                FechaRegistro = Convert.ToDateTime(reader["FechaRegistro"]),
                Activo = Convert.ToBoolean(reader["Activo"]),
                Perfil = reader["Perfil"] != DBNull.Value ? reader["Perfil"].ToString() ?? "Administrador" : "Administrador",
                PermisosJson = HasColumn(reader, "PermisosJson") && reader["PermisosJson"] != DBNull.Value ? reader["PermisosJson"].ToString() : null,
                EmpresaId = reader["EmpresaId"] != DBNull.Value ? Convert.ToInt32(reader["EmpresaId"]) : null,
                EmpresaNombre = reader["EmpresaNombre"] != DBNull.Value ? reader["EmpresaNombre"].ToString() : null
            });
        }

        return lista;
    }

    public async Task<Usuario?> ObtenerPorIdAsync(int usuarioId)
    {
        await EnsureTableExistsAsync();

        var parameters = new SqlParameter[]
        {
            new SqlParameter("@UsuarioId", SqlDbType.Int) { Value = usuarioId }
        };

        using var reader = await SqlHelper.ExecuteReaderAsync(
            _connectionString, 
            CommandType.StoredProcedure, 
            "dbo.sp_Usuario_ObtenerPorId", 
            parameters);

        if (await reader.ReadAsync())
        {
            return new Usuario
            {
                UsuarioId = Convert.ToInt32(reader["UsuarioId"]),
                Correo = reader["Correo"].ToString() ?? string.Empty,
                Celular = reader["Celular"] != DBNull.Value ? reader["Celular"].ToString() : null,
                Nombres = reader["Nombres"].ToString() ?? string.Empty,
                Apellidos = reader["Apellidos"].ToString() ?? string.Empty,
                Clave = reader["Clave"].ToString() ?? "123",
                FechaRegistro = Convert.ToDateTime(reader["FechaRegistro"]),
                Activo = Convert.ToBoolean(reader["Activo"]),
                Perfil = reader["Perfil"] != DBNull.Value ? reader["Perfil"].ToString() ?? "Administrador" : "Administrador",
                PermisosJson = HasColumn(reader, "PermisosJson") && reader["PermisosJson"] != DBNull.Value ? reader["PermisosJson"].ToString() : null,
                EmpresaId = reader["EmpresaId"] != DBNull.Value ? Convert.ToInt32(reader["EmpresaId"]) : null,
                EmpresaNombre = reader["EmpresaNombre"] != DBNull.Value ? reader["EmpresaNombre"].ToString() : null
            };
        }

        return null;
    }

    public async Task<Usuario?> ObtenerPorCorreoAsync(string correo)
    {
        await EnsureTableExistsAsync();

        var parameters = new SqlParameter[]
        {
            new SqlParameter("@Correo", SqlDbType.NVarChar, 100) { Value = correo.Trim() }
        };

        using var reader = await SqlHelper.ExecuteReaderAsync(
            _connectionString, 
            CommandType.StoredProcedure, 
            "dbo.sp_Usuario_ObtenerPorEmail", 
            parameters);

        if (await reader.ReadAsync())
        {
            return new Usuario
            {
                UsuarioId = Convert.ToInt32(reader["UsuarioId"]),
                Correo = reader["Correo"].ToString() ?? string.Empty,
                Celular = reader["Celular"] != DBNull.Value ? reader["Celular"].ToString() : null,
                Nombres = reader["Nombres"].ToString() ?? string.Empty,
                Apellidos = reader["Apellidos"].ToString() ?? string.Empty,
                Clave = reader["Clave"].ToString() ?? "123",
                FechaRegistro = Convert.ToDateTime(reader["FechaRegistro"]),
                Activo = Convert.ToBoolean(reader["Activo"]),
                Perfil = reader["Perfil"] != DBNull.Value ? reader["Perfil"].ToString() ?? "Administrador" : "Administrador",
                PermisosJson = HasColumn(reader, "PermisosJson") && reader["PermisosJson"] != DBNull.Value ? reader["PermisosJson"].ToString() : null,
                EmpresaId = reader["EmpresaId"] != DBNull.Value ? Convert.ToInt32(reader["EmpresaId"]) : null,
                EmpresaNombre = reader["EmpresaNombre"] != DBNull.Value ? reader["EmpresaNombre"].ToString() : null
            };
        }

        return null;
    }

    public async Task<int> CrearAsync(Usuario usuario)
    {
        await EnsureTableExistsAsync();

        var empresaId = usuario.EmpresaId;
        if (!empresaId.HasValue)
        {
            var empresaPorDefecto = await SqlHelper.ExecuteScalarAsync(
                _connectionString, CommandType.Text,
                "SELECT CASE WHEN COUNT(*)=1 THEN MIN(Id) ELSE NULL END FROM dbo.Empresa WHERE Activo=1");
            if (empresaPorDefecto == null || empresaPorDefecto == DBNull.Value)
                throw new InvalidOperationException("Seleccione una empresa para crear la cuenta.");
            empresaId = Convert.ToInt32(empresaPorDefecto);
        }

        var parameters = new SqlParameter[]
        {
            new SqlParameter("@Correo", SqlDbType.NVarChar, 100) { Value = usuario.Correo.Trim() },
            new SqlParameter("@Celular", SqlDbType.NVarChar, 20) { Value = (object?)usuario.Celular?.Trim() ?? DBNull.Value },
            new SqlParameter("@Nombres", SqlDbType.NVarChar, 100) { Value = usuario.Nombres.Trim() },
            new SqlParameter("@Apellidos", SqlDbType.NVarChar, 100) { Value = usuario.Apellidos.Trim() },
            new SqlParameter("@Clave", SqlDbType.NVarChar, 255) { Value = string.IsNullOrWhiteSpace(usuario.Clave) ? "123" : usuario.Clave.Trim() },
            new SqlParameter("@Perfil", SqlDbType.NVarChar, 50) { Value = string.IsNullOrWhiteSpace(usuario.Perfil) ? "Administrador" : usuario.Perfil.Trim() },
            new SqlParameter("@Activo", SqlDbType.Bit) { Value = usuario.Activo },
            new SqlParameter("@EmpresaId", SqlDbType.Int) { Value = empresaId.Value },
            new SqlParameter("@FechaRegistro", SqlDbType.DateTime2) { Value = usuario.FechaRegistro != default ? usuario.FechaRegistro : DateTime.Now }
        };

        var newId = await SqlHelper.ExecuteScalarAsync(
            _connectionString, 
            CommandType.StoredProcedure, 
            "dbo.sp_Usuario_Insertar", 
            parameters);

        int generatedId = newId != null && int.TryParse(newId.ToString(), out int id) ? id : 0;
        return generatedId;
    }

    public async Task<bool> ActualizarAsync(Usuario usuario)
    {
        await EnsureTableExistsAsync();

        var parameters = new SqlParameter[]
        {
            new SqlParameter("@UsuarioId", SqlDbType.Int) { Value = usuario.UsuarioId },
            new SqlParameter("@Correo", SqlDbType.NVarChar, 100) { Value = usuario.Correo.Trim() },
            new SqlParameter("@Celular", SqlDbType.NVarChar, 20) { Value = (object?)usuario.Celular?.Trim() ?? DBNull.Value },
            new SqlParameter("@Nombres", SqlDbType.NVarChar, 100) { Value = usuario.Nombres.Trim() },
            new SqlParameter("@Apellidos", SqlDbType.NVarChar, 100) { Value = usuario.Apellidos.Trim() },
            new SqlParameter("@Perfil", SqlDbType.NVarChar, 50) { Value = (object?)usuario.Perfil?.Trim() ?? "Administrador" },
            new SqlParameter("@Activo", SqlDbType.Bit) { Value = usuario.Activo },
            new SqlParameter("@EmpresaId", SqlDbType.Int) { Value = (object?)usuario.EmpresaId ?? DBNull.Value },
            new SqlParameter("@PermisosJson", SqlDbType.NVarChar, -1) { Value = (object?)usuario.PermisosJson ?? DBNull.Value }
        };

        int rows = await SqlHelper.ExecuteNonQueryAsync(
            _connectionString, 
            CommandType.StoredProcedure, 
            "dbo.sp_Usuario_Actualizar", 
            parameters);

        if (!string.IsNullOrWhiteSpace(usuario.Clave))
        {
            var pClave = new SqlParameter[]
            {
                new SqlParameter("@UsuarioId", SqlDbType.Int) { Value = usuario.UsuarioId },
                new SqlParameter("@Clave", SqlDbType.NVarChar, 255) { Value = usuario.Clave.Trim() }
            };
            await SqlHelper.ExecuteNonQueryAsync(
                _connectionString, 
                CommandType.StoredProcedure, 
                "dbo.sp_Usuario_ActualizarClave", 
                pClave);
        }

        return rows > 0;
    }

    private static bool HasColumn(IDataRecord record, string name)
    {
        for (var index = 0; index < record.FieldCount; index++)
            if (string.Equals(record.GetName(index), name, StringComparison.OrdinalIgnoreCase)) return true;
        return false;
    }

    public async Task<bool> EliminarAsync(int usuarioId)
    {
        await EnsureTableExistsAsync();

        var parameters = new SqlParameter[]
        {
            new SqlParameter("@UsuarioId", SqlDbType.Int) { Value = usuarioId }
        };

        int rows = await SqlHelper.ExecuteNonQueryAsync(
            _connectionString, 
            CommandType.StoredProcedure, 
            "dbo.sp_Usuario_Eliminar", 
            parameters);

        return rows > 0;
    }
}
