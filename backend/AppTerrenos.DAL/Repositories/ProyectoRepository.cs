using System.Data;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Configuration;
using AppTerrenos.DAL.ApplicationBlocks;
using AppTerrenos.DAL.Interfaces;
using AppTerrenos.Entities;

namespace AppTerrenos.DAL.Repositories;

public class ProyectoRepository : IProyectoRepository
{
    private readonly string _connectionString;

    public ProyectoRepository(IConfiguration configuration)
    {
        _connectionString = configuration.GetConnectionString("DefaultConnection") 
            ?? throw new InvalidOperationException("Cadena de conexión 'DefaultConnection' no encontrada en appsettings.json.");
    }

    public async Task<IEnumerable<Proyecto>> ListarTodosAsync()
    {
        var lista = new List<Proyecto>();

        using var reader = await SqlHelper.ExecuteReaderAsync(
            _connectionString, 
            CommandType.StoredProcedure, 
            "dbo.sp_Proyecto_Listar");

        while (await reader.ReadAsync())
        {
            lista.Add(MapReaderToProyecto(reader));
        }

        return lista;
    }

    public async Task<Proyecto?> ObtenerPorIdAsync(string id)
    {
        var parameters = new SqlParameter[]
        {
            new SqlParameter("@Id", SqlDbType.VarChar, 20) { Value = id }
        };

        using var reader = await SqlHelper.ExecuteReaderAsync(
            _connectionString, 
            CommandType.StoredProcedure, 
            "dbo.sp_Proyecto_ObtenerPorId", 
            parameters);

        if (await reader.ReadAsync())
        {
            return MapReaderToProyecto(reader);
        }

        return null;
    }

    public async Task<bool> InsertarAsync(Proyecto proyecto)
    {
        var parameters = new SqlParameter[]
        {
            new SqlParameter("@Id", SqlDbType.VarChar, 20) { Value = proyecto.Id },
            new SqlParameter("@Titulo", SqlDbType.NVarChar, 150) { Value = proyecto.Titulo },
            new SqlParameter("@Ubicacion", SqlDbType.NVarChar, 200) { Value = proyecto.Ubicacion },
            new SqlParameter("@Descripcion", SqlDbType.NVarChar, -1) { Value = (object?)proyecto.Descripcion ?? DBNull.Value },
            new SqlParameter("@TotalLotes", SqlDbType.Int) { Value = proyecto.TotalLotes },
            new SqlParameter("@RangoPrecio", SqlDbType.NVarChar, 50) { Value = (object?)proyecto.RangoPrecio ?? DBNull.Value },
            new SqlParameter("@ImagenUrl", SqlDbType.NVarChar, 500) { Value = (object?)proyecto.ImagenUrl ?? DBNull.Value },
            new SqlParameter("@AreaTotal", SqlDbType.NVarChar, 50) { Value = (object?)proyecto.AreaTotal ?? DBNull.Value },
            new SqlParameter("@ProvinciaId", SqlDbType.Int) { Value = (object?)proyecto.ProvinciaId ?? DBNull.Value },
            new SqlParameter("@DistritoId", SqlDbType.Int) { Value = (object?)proyecto.DistritoId ?? DBNull.Value },
            new SqlParameter("@CiudadId", SqlDbType.Int) { Value = (object?)proyecto.CiudadId ?? DBNull.Value },
            new SqlParameter("@Provincia", SqlDbType.NVarChar, 100) { Value = (object?)proyecto.Provincia ?? DBNull.Value },
            new SqlParameter("@Distrito", SqlDbType.NVarChar, 100) { Value = (object?)proyecto.Distrito ?? DBNull.Value },
            new SqlParameter("@Ciudad", SqlDbType.NVarChar, 100) { Value = (object?)proyecto.Ciudad ?? DBNull.Value },
            new SqlParameter("@PartidaRegistral", SqlDbType.NVarChar, 100) { Value = (object?)proyecto.PartidaRegistral ?? DBNull.Value },
            new SqlParameter("@Perimetro", SqlDbType.NVarChar, 50) { Value = (object?)proyecto.Perimetro ?? DBNull.Value }
        };

        int filasAfectadas = await SqlHelper.ExecuteNonQueryAsync(
            _connectionString, 
            CommandType.StoredProcedure, 
            "dbo.sp_Proyecto_Insertar", 
            parameters);

        return filasAfectadas != 0;
    }

    public async Task<bool> ActualizarAsync(Proyecto proyecto)
    {
        var parameters = new SqlParameter[]
        {
            new SqlParameter("@Id", SqlDbType.VarChar, 20) { Value = proyecto.Id },
            new SqlParameter("@Titulo", SqlDbType.NVarChar, 150) { Value = proyecto.Titulo },
            new SqlParameter("@Ubicacion", SqlDbType.NVarChar, 200) { Value = proyecto.Ubicacion },
            new SqlParameter("@Descripcion", SqlDbType.NVarChar, -1) { Value = (object?)proyecto.Descripcion ?? DBNull.Value },
            new SqlParameter("@RangoPrecio", SqlDbType.NVarChar, 50) { Value = (object?)proyecto.RangoPrecio ?? DBNull.Value },
            new SqlParameter("@ImagenUrl", SqlDbType.NVarChar, 500) { Value = (object?)proyecto.ImagenUrl ?? DBNull.Value },
            new SqlParameter("@AreaTotal", SqlDbType.NVarChar, 50) { Value = (object?)proyecto.AreaTotal ?? DBNull.Value },
            new SqlParameter("@ProvinciaId", SqlDbType.Int) { Value = (object?)proyecto.ProvinciaId ?? DBNull.Value },
            new SqlParameter("@DistritoId", SqlDbType.Int) { Value = (object?)proyecto.DistritoId ?? DBNull.Value },
            new SqlParameter("@CiudadId", SqlDbType.Int) { Value = (object?)proyecto.CiudadId ?? DBNull.Value },
            new SqlParameter("@Provincia", SqlDbType.NVarChar, 100) { Value = (object?)proyecto.Provincia ?? DBNull.Value },
            new SqlParameter("@Distrito", SqlDbType.NVarChar, 100) { Value = (object?)proyecto.Distrito ?? DBNull.Value },
            new SqlParameter("@Ciudad", SqlDbType.NVarChar, 100) { Value = (object?)proyecto.Ciudad ?? DBNull.Value },
            new SqlParameter("@PartidaRegistral", SqlDbType.NVarChar, 100) { Value = (object?)proyecto.PartidaRegistral ?? DBNull.Value },
            new SqlParameter("@Perimetro", SqlDbType.NVarChar, 50) { Value = (object?)proyecto.Perimetro ?? DBNull.Value }
        };

        int filas = await SqlHelper.ExecuteNonQueryAsync(
            _connectionString, 
            CommandType.StoredProcedure, 
            "dbo.sp_Proyecto_Actualizar", 
            parameters);

        return filas != 0;
    }

    private static Proyecto MapReaderToProyecto(System.Data.Common.DbDataReader reader)
    {
        return new Proyecto
        {
            Id = reader["Id"].ToString() ?? string.Empty,
            EmpresaId = reader["EmpresaId"] == DBNull.Value ? null : Convert.ToInt32(reader["EmpresaId"]),
            Titulo = reader["Titulo"].ToString() ?? string.Empty,
            Ubicacion = reader["Ubicacion"].ToString() ?? string.Empty,
            Descripcion = reader["Descripcion"] != DBNull.Value ? reader["Descripcion"].ToString() : null,
            TotalLotes = Convert.ToInt32(reader["TotalLotes"]),
            LotesVendidos = Convert.ToInt32(reader["LotesVendidos"]),
            LotesReservados = Convert.ToInt32(reader["LotesReservados"]),
            LotesDisponibles = Convert.ToInt32(reader["LotesDisponibles"]),
            RangoPrecio = reader["RangoPrecio"] != DBNull.Value ? reader["RangoPrecio"].ToString() : null,
            ImagenUrl = reader["ImagenUrl"] != DBNull.Value ? reader["ImagenUrl"].ToString() : null,
            AreaTotal = reader["AreaTotal"] != DBNull.Value ? reader["AreaTotal"].ToString() : null,
            ProvinciaId = reader["ProvinciaId"] != DBNull.Value ? Convert.ToInt32(reader["ProvinciaId"]) : null,
            DistritoId = reader["DistritoId"] != DBNull.Value ? Convert.ToInt32(reader["DistritoId"]) : null,
            CiudadId = reader["CiudadId"] != DBNull.Value ? Convert.ToInt32(reader["CiudadId"]) : null,
            Provincia = reader["Provincia"] != DBNull.Value ? reader["Provincia"].ToString() : null,
            Distrito = reader["Distrito"] != DBNull.Value ? reader["Distrito"].ToString() : null,
            Ciudad = reader["Ciudad"] != DBNull.Value ? reader["Ciudad"].ToString() : null,
            PartidaRegistral = reader["PartidaRegistral"] != DBNull.Value ? reader["PartidaRegistral"].ToString() : null,
            Perimetro = reader["Perimetro"] != DBNull.Value ? reader["Perimetro"].ToString() : null,
            FechaRegistro = Convert.ToDateTime(reader["FechaRegistro"]),
            Activo = Convert.ToBoolean(reader["Activo"])
        };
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
            "dbo.sp_Proyecto_Eliminar", 
            parameters);

        return filas != 0;
    }
}
