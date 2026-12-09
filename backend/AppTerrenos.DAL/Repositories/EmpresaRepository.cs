using System.Data;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Configuration;
using AppTerrenos.DAL.ApplicationBlocks;
using AppTerrenos.DAL.Interfaces;
using AppTerrenos.Entities;
using AppTerrenos.Entities.Common;

namespace AppTerrenos.DAL.Repositories;

public class EmpresaRepository : IEmpresaRepository
{
    private readonly string _connectionString;
    private static bool _tableEnsured = false;
    private static readonly object _lock = new();

    public EmpresaRepository(IConfiguration configuration)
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
            Console.WriteLine($"[AVISO EnsureTableExistsAsync Empresa]: {ex.Message}");
        }
    }

    public async Task<IEnumerable<Empresa>> ListarTodosAsync()
    {
        await EnsureTableExistsAsync();
        var lista = new List<Empresa>();

        using var reader = await SqlHelper.ExecuteReaderAsync(
            _connectionString, 
            CommandType.StoredProcedure, 
            "dbo.sp_Empresa_Listar");

        while (await reader.ReadAsync())
        {
            lista.Add(MapearEmpresa(reader));
        }

        return lista;
    }

    public async Task<Empresa?> ObtenerPorIdAsync(int id)
    {
        await EnsureTableExistsAsync();

        var parameters = new[]
        {
            new SqlParameter("@Id", SqlDbType.Int) { Value = id }
        };

        using var reader = await SqlHelper.ExecuteReaderAsync(
            _connectionString, 
            CommandType.StoredProcedure, 
            "dbo.sp_Empresa_ObtenerPorId", 
            parameters);

        if (await reader.ReadAsync())
        {
            return MapearEmpresa(reader);
        }

        return null;
    }

    public async Task<Empresa?> ObtenerPrincipalAsync()
    {
        await EnsureTableExistsAsync();

        var parameters = new[]
        {
            new SqlParameter("@Activo", SqlDbType.Bit) { Value = 1 }
        };

        using var reader = await SqlHelper.ExecuteReaderAsync(
            _connectionString, 
            CommandType.StoredProcedure, 
            "dbo.sp_Empresa_Listar", 
            parameters);

        if (await reader.ReadAsync())
        {
            return MapearEmpresa(reader);
        }

        return null;
    }

    public async Task<int> CrearAsync(Empresa empresa)
    {
        await EnsureTableExistsAsync();

        var fechaReg = (empresa.FechaRegistro != default && empresa.FechaRegistro.Year <= 2030)
            ? empresa.FechaRegistro
            : DateTimeHelper.AhoraPeru();

        var parameters = new[]
        {
            new SqlParameter("@Nombre", SqlDbType.NVarChar, 150) { Value = empresa.Nombre },
            new SqlParameter("@Direccion", SqlDbType.NVarChar, 250) { Value = empresa.Direccion },
            new SqlParameter("@Telefono", SqlDbType.NVarChar, 50) { Value = empresa.Telefono },
            new SqlParameter("@ImagenUrl", SqlDbType.NVarChar, -1) { Value = (object?)empresa.ImagenUrl ?? DBNull.Value },
            new SqlParameter("@Ruc", SqlDbType.NVarChar, 30) { Value = (object?)empresa.Ruc ?? DBNull.Value },
            new SqlParameter("@Email", SqlDbType.NVarChar, 100) { Value = (object?)empresa.Email ?? DBNull.Value },
            new SqlParameter("@Activo", SqlDbType.Bit) { Value = empresa.Activo },
            new SqlParameter("@FechaRegistro", SqlDbType.DateTime2) { Value = fechaReg },
            new SqlParameter("@Suscripcion", SqlDbType.NVarChar, 150) { Value = (object?)empresa.Suscripcion ?? DBNull.Value }
        };

        var result = await SqlHelper.ExecuteScalarAsync(
            _connectionString, 
            CommandType.StoredProcedure, 
            "dbo.sp_Empresa_Insertar", 
            parameters);

        return Convert.ToInt32(result);
    }

    public async Task<bool> ActualizarAsync(Empresa empresa)
    {
        await EnsureTableExistsAsync();

        var fechaReg = (empresa.FechaRegistro != default && empresa.FechaRegistro.Year <= 2030)
            ? empresa.FechaRegistro
            : DateTimeHelper.AhoraPeru();

        var parameters = new[]
        {
            new SqlParameter("@Id", SqlDbType.Int) { Value = empresa.Id },
            new SqlParameter("@Nombre", SqlDbType.NVarChar, 150) { Value = empresa.Nombre },
            new SqlParameter("@Direccion", SqlDbType.NVarChar, 250) { Value = empresa.Direccion },
            new SqlParameter("@Telefono", SqlDbType.NVarChar, 50) { Value = empresa.Telefono },
            new SqlParameter("@ImagenUrl", SqlDbType.NVarChar, -1) { Value = (object?)empresa.ImagenUrl ?? DBNull.Value },
            new SqlParameter("@Ruc", SqlDbType.NVarChar, 30) { Value = (object?)empresa.Ruc ?? DBNull.Value },
            new SqlParameter("@Email", SqlDbType.NVarChar, 100) { Value = (object?)empresa.Email ?? DBNull.Value },
            new SqlParameter("@Activo", SqlDbType.Bit) { Value = empresa.Activo },
            new SqlParameter("@FechaRegistro", SqlDbType.DateTime2) { Value = fechaReg },
            new SqlParameter("@Suscripcion", SqlDbType.NVarChar, 150) { Value = (object?)empresa.Suscripcion ?? DBNull.Value }
        };

        int affected = await SqlHelper.ExecuteNonQueryAsync(
            _connectionString, 
            CommandType.StoredProcedure, 
            "dbo.sp_Empresa_Actualizar", 
            parameters);

        return affected != 0;
    }

    public async Task<bool> EliminarAsync(int id)
    {
        await EnsureTableExistsAsync();

        var parameters = new[]
        {
            new SqlParameter("@Id", SqlDbType.Int) { Value = id }
        };

        int affected = await SqlHelper.ExecuteNonQueryAsync(
            _connectionString, 
            CommandType.StoredProcedure, 
            "dbo.sp_Empresa_Eliminar", 
            parameters);

        return affected > 0;
    }

    private static Empresa MapearEmpresa(IDataRecord reader)
    {
        return new Empresa
        {
            Id = Convert.ToInt32(reader["Id"]),
            Nombre = reader["Nombre"]?.ToString() ?? string.Empty,
            Direccion = reader["Direccion"]?.ToString() ?? string.Empty,
            Telefono = reader["Telefono"]?.ToString() ?? string.Empty,
            ImagenUrl = reader["ImagenUrl"] != DBNull.Value ? reader["ImagenUrl"]?.ToString() : null,
            Ruc = reader["Ruc"] != DBNull.Value ? reader["Ruc"]?.ToString() : null,
            Email = reader["Email"] != DBNull.Value ? reader["Email"]?.ToString() : null,
            FechaRegistro = Convert.ToDateTime(reader["FechaRegistro"]),
            Activo = Convert.ToBoolean(reader["Activo"]),
            Suscripcion = HasColumn(reader, "Suscripcion") && reader["Suscripcion"] != DBNull.Value 
                ? reader["Suscripcion"]?.ToString() 
                : null
        };
    }

    private static bool HasColumn(IDataRecord record, string name)
    {
        for (var index = 0; index < record.FieldCount; index++)
        {
            if (string.Equals(record.GetName(index), name, StringComparison.OrdinalIgnoreCase)) 
                return true;
        }
        return false;
    }
}
