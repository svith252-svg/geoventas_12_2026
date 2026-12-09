using System.Data;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Configuration;
using AppTerrenos.DAL.ApplicationBlocks;
using AppTerrenos.DAL.Interfaces;
using AppTerrenos.Entities;

namespace AppTerrenos.DAL.Repositories;

public class ManzanaRepository : IManzanaRepository
{
    private readonly string _connectionString;

    public ManzanaRepository(IConfiguration configuration)
    {
        _connectionString = configuration.GetConnectionString("DefaultConnection") 
            ?? throw new InvalidOperationException("Cadena de conexión 'DefaultConnection' no encontrada.");
    }

    public async Task<IEnumerable<Manzana>> ListarPorProyectoAsync(string proyectoId)
    {
        var lista = new List<Manzana>();
        var parameters = new SqlParameter[]
        {
            new SqlParameter("@ProyectoId", SqlDbType.VarChar, 20) { Value = proyectoId }
        };

        using var reader = await SqlHelper.ExecuteReaderAsync(
            _connectionString, 
            CommandType.StoredProcedure, 
            "dbo.sp_Manzana_ListarPorProyecto", 
            parameters);

        while (await reader.ReadAsync())
        {
            lista.Add(new Manzana
            {
                Id = reader["Id"].ToString() ?? string.Empty,
                ProyectoId = reader["ProyectoId"].ToString() ?? string.Empty,
                Nombre = reader["Nombre"].ToString() ?? string.Empty,
                TotalLotes = Convert.ToInt32(reader["TotalLotes"])
            });
        }

        return lista;
    }

    public async Task<bool> InsertarAsync(Manzana manzana)
    {
        var parameters = new SqlParameter[]
        {
            new SqlParameter("@Id", SqlDbType.VarChar, 20) { Value = manzana.Id },
            new SqlParameter("@ProyectoId", SqlDbType.VarChar, 20) { Value = manzana.ProyectoId },
            new SqlParameter("@Nombre", SqlDbType.NVarChar, 100) { Value = manzana.Nombre },
            new SqlParameter("@TotalLotes", SqlDbType.Int) { Value = manzana.TotalLotes }
        };

        int filas = await SqlHelper.ExecuteNonQueryAsync(
            _connectionString, 
            CommandType.StoredProcedure, 
            "dbo.sp_Manzana_Insertar", 
            parameters);

        return filas != 0;
    }

    public async Task<bool> ActualizarAsync(Manzana manzana)
    {
        var parameters = new SqlParameter[]
        {
            new SqlParameter("@Id", SqlDbType.VarChar, 20) { Value = manzana.Id },
            new SqlParameter("@Nombre", SqlDbType.NVarChar, 100) { Value = manzana.Nombre },
            new SqlParameter("@TotalLotes", SqlDbType.Int) { Value = manzana.TotalLotes }
        };

        int filas = await SqlHelper.ExecuteNonQueryAsync(
            _connectionString, 
            CommandType.StoredProcedure, 
            "dbo.sp_Manzana_Actualizar", 
            parameters);

        return filas != 0;
    }

    public async Task<bool> EliminarAsync(string id)
    {
        var parameters = new SqlParameter[]
        {
            new SqlParameter("@Id", SqlDbType.VarChar, 20) { Value = id }
        };

        int filas = await SqlHelper.ExecuteNonQueryAsync(
            _connectionString, 
            CommandType.StoredProcedure, 
            "dbo.sp_Manzana_Eliminar", 
            parameters);

        return filas != 0;
    }
}
