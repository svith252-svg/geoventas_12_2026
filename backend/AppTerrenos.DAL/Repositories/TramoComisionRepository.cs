using System.Data;
using System.Data.Common;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Configuration;
using AppTerrenos.DAL.ApplicationBlocks;
using AppTerrenos.DAL.Interfaces;
using AppTerrenos.Entities;

namespace AppTerrenos.DAL.Repositories;

public class TramoComisionRepository : ITramoComisionRepository
{
    private readonly string _connectionString;
    private static bool _tableEnsured = false;
    private static readonly object _lock = new();

    public TramoComisionRepository(IConfiguration configuration)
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
            Console.WriteLine($"[AVISO EnsureTableExistsAsync TramosComision]: {ex.Message}");
        }
    }

    private static bool HasColumn(DbDataReader reader, string columnName)
    {
        for (int i = 0; i < reader.FieldCount; i++)
        {
            if (reader.GetName(i).Equals(columnName, StringComparison.OrdinalIgnoreCase))
                return true;
        }
        return false;
    }

    private static TramoComision MapTramo(DbDataReader reader)
    {
        return new TramoComision
        {
            Id = Convert.ToInt32(reader["Id"]),
            Nombre = reader["Nombre"].ToString() ?? string.Empty,
            MontoMinimo = Convert.ToDecimal(reader["MontoMinimo"]),
            MontoMaximo = reader["MontoMaximo"] != DBNull.Value ? Convert.ToDecimal(reader["MontoMaximo"]) : null,
            Porcentaje = Convert.ToDecimal(reader["Porcentaje"]),
            ProyectoId = HasColumn(reader, "ProyectoId") && reader["ProyectoId"] != DBNull.Value ? reader["ProyectoId"].ToString() : null,
            ProyectoNombre = HasColumn(reader, "ProyectoNombre") && reader["ProyectoNombre"] != DBNull.Value ? reader["ProyectoNombre"].ToString() : null,
            AsesorId = HasColumn(reader, "AsesorId") && reader["AsesorId"] != DBNull.Value ? reader["AsesorId"].ToString() : null,
            AsesorNombre = HasColumn(reader, "AsesorNombre") && reader["AsesorNombre"] != DBNull.Value ? reader["AsesorNombre"].ToString() : null,
            Descripcion = HasColumn(reader, "Descripcion") && reader["Descripcion"] != DBNull.Value ? reader["Descripcion"].ToString() : null,
            Orden = Convert.ToInt32(reader["Orden"]),
            Activo = Convert.ToBoolean(reader["Activo"]),
            FechaRegistro = Convert.ToDateTime(reader["FechaRegistro"])
        };
    }

    public async Task<IEnumerable<TramoComision>> ListarTodosAsync(string? proyectoId = null, string? asesorId = null)
    {
        await EnsureTableExistsAsync();
        var lista = new List<TramoComision>();

        var parameters = new DbParameter[]
        {
            new SqlParameter("@ProyectoId", SqlDbType.VarChar, 20) { Value = (object?)proyectoId ?? DBNull.Value },
            new SqlParameter("@AsesorId", SqlDbType.VarChar, 50) { Value = (object?)asesorId ?? DBNull.Value }
        };

        using var reader = await SqlHelper.ExecuteReaderAsync(
            _connectionString, 
            CommandType.StoredProcedure, 
            "dbo.sp_TramoComision_Listar", 
            parameters);

        while (await reader.ReadAsync())
        {
            lista.Add(MapTramo(reader));
        }

        return lista;
    }

    public async Task<TramoComision?> ObtenerPorIdAsync(int id)
    {
        await EnsureTableExistsAsync();

        var parameters = new DbParameter[]
        {
            new SqlParameter("@Id", SqlDbType.Int) { Value = id }
        };

        using var reader = await SqlHelper.ExecuteReaderAsync(
            _connectionString, 
            CommandType.StoredProcedure, 
            "dbo.sp_TramoComision_ObtenerPorId", 
            parameters);

        if (await reader.ReadAsync())
        {
            return MapTramo(reader);
        }

        return null;
    }

    public async Task<TramoComision?> ObtenerTramoParaMontoAsync(decimal monto, string? proyectoId = null, string? asesorId = null)
    {
        await EnsureTableExistsAsync();

        var parameters = new DbParameter[]
        {
            new SqlParameter("@Monto", SqlDbType.Decimal) { Value = monto, Precision = 18, Scale = 2 },
            new SqlParameter("@ProyectoId", SqlDbType.VarChar, 20) { Value = (object?)proyectoId ?? DBNull.Value },
            new SqlParameter("@AsesorId", SqlDbType.VarChar, 50) { Value = (object?)asesorId ?? DBNull.Value }
        };

        using var reader = await SqlHelper.ExecuteReaderAsync(
            _connectionString, 
            CommandType.StoredProcedure, 
            "dbo.sp_TramoComision_ObtenerParaMonto", 
            parameters);

        if (await reader.ReadAsync())
        {
            return MapTramo(reader);
        }

        return null;
    }

    public async Task<TramoComision> InsertarAsync(TramoComision tramo)
    {
        await EnsureTableExistsAsync();

        var parameters = new DbParameter[]
        {
            new SqlParameter("@Nombre", SqlDbType.NVarChar, 100) { Value = tramo.Nombre },
            new SqlParameter("@MontoMinimo", SqlDbType.Decimal) { Value = tramo.MontoMinimo, Precision = 18, Scale = 2 },
            new SqlParameter("@MontoMaximo", SqlDbType.Decimal) { Value = (object?)tramo.MontoMaximo ?? DBNull.Value, Precision = 18, Scale = 2 },
            new SqlParameter("@Porcentaje", SqlDbType.Decimal) { Value = tramo.Porcentaje, Precision = 6, Scale = 2 },
            new SqlParameter("@ProyectoId", SqlDbType.VarChar, 20) { Value = (object?)tramo.ProyectoId ?? DBNull.Value },
            new SqlParameter("@ProyectoNombre", SqlDbType.NVarChar, 150) { Value = (object?)tramo.ProyectoNombre ?? DBNull.Value },
            new SqlParameter("@AsesorId", SqlDbType.VarChar, 50) { Value = (object?)tramo.AsesorId ?? DBNull.Value },
            new SqlParameter("@AsesorNombre", SqlDbType.NVarChar, 150) { Value = (object?)tramo.AsesorNombre ?? DBNull.Value },
            new SqlParameter("@Descripcion", SqlDbType.NVarChar, 300) { Value = (object?)tramo.Descripcion ?? DBNull.Value },
            new SqlParameter("@Orden", SqlDbType.Int) { Value = tramo.Orden },
            new SqlParameter("@Activo", SqlDbType.Bit) { Value = 1 }
        };

        var newId = Convert.ToInt32(await SqlHelper.ExecuteScalarAsync(
            _connectionString, 
            CommandType.StoredProcedure, 
            "dbo.sp_TramoComision_Insertar", 
            parameters));

        tramo.Id = newId;
        return tramo;
    }

    public async Task<bool> ActualizarAsync(TramoComision tramo)
    {
        await EnsureTableExistsAsync();

        var parameters = new DbParameter[]
        {
            new SqlParameter("@Id", SqlDbType.Int) { Value = tramo.Id },
            new SqlParameter("@Nombre", SqlDbType.NVarChar, 100) { Value = tramo.Nombre },
            new SqlParameter("@MontoMinimo", SqlDbType.Decimal) { Value = tramo.MontoMinimo, Precision = 18, Scale = 2 },
            new SqlParameter("@MontoMaximo", SqlDbType.Decimal) { Value = (object?)tramo.MontoMaximo ?? DBNull.Value, Precision = 18, Scale = 2 },
            new SqlParameter("@Porcentaje", SqlDbType.Decimal) { Value = tramo.Porcentaje, Precision = 6, Scale = 2 },
            new SqlParameter("@ProyectoId", SqlDbType.VarChar, 20) { Value = (object?)tramo.ProyectoId ?? DBNull.Value },
            new SqlParameter("@ProyectoNombre", SqlDbType.NVarChar, 150) { Value = (object?)tramo.ProyectoNombre ?? DBNull.Value },
            new SqlParameter("@AsesorId", SqlDbType.VarChar, 50) { Value = (object?)tramo.AsesorId ?? DBNull.Value },
            new SqlParameter("@AsesorNombre", SqlDbType.NVarChar, 150) { Value = (object?)tramo.AsesorNombre ?? DBNull.Value },
            new SqlParameter("@Descripcion", SqlDbType.NVarChar, 300) { Value = (object?)tramo.Descripcion ?? DBNull.Value },
            new SqlParameter("@Orden", SqlDbType.Int) { Value = tramo.Orden },
            new SqlParameter("@Activo", SqlDbType.Bit) { Value = tramo.Activo }
        };

        var affected = await SqlHelper.ExecuteNonQueryAsync(
            _connectionString, 
            CommandType.StoredProcedure, 
            "dbo.sp_TramoComision_Actualizar", 
            parameters);

        return affected > 0;
    }

    public async Task<bool> EliminarLogicoAsync(int id)
    {
        await EnsureTableExistsAsync();

        var parameters = new DbParameter[]
        {
            new SqlParameter("@Id", SqlDbType.Int) { Value = id }
        };

        var affected = await SqlHelper.ExecuteNonQueryAsync(
            _connectionString, 
            CommandType.StoredProcedure, 
            "dbo.sp_TramoComision_Eliminar", 
            parameters);

        return affected > 0;
    }
}
