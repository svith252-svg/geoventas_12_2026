using System.Data;
using System.Data.Common;
using Microsoft.Extensions.Configuration;
using AppTerrenos.DAL.ApplicationBlocks;
using AppTerrenos.DAL.Interfaces;
using AppTerrenos.Entities;

namespace AppTerrenos.DAL.Repositories;

public class ArchivoPlanoRepository : IArchivoPlanoRepository
{
    private readonly string _connectionString;

    public ArchivoPlanoRepository(IConfiguration configuration)
    {
        _connectionString = configuration.GetConnectionString("DefaultConnection")
            ?? throw new InvalidOperationException("Cadena de conexión 'DefaultConnection' no encontrada.");
    }

    private static ArchivoPlano MapArchivoPlano(IDataReader reader) => new()
    {
        Id             = reader["Id"].ToString() ?? string.Empty,
        ProyectoId     = reader["ProyectoId"] != DBNull.Value ? reader["ProyectoId"].ToString() : null,
        NombreOriginal = reader["NombreOriginal"].ToString() ?? string.Empty,
        NombreInterno  = reader["NombreInterno"].ToString() ?? string.Empty,
        Extension      = reader["Extension"].ToString() ?? string.Empty,
        TamanioBytes   = Convert.ToInt64(reader["TamanioBytes"]),
        HashSha256     = reader["HashSha256"].ToString() ?? string.Empty,
        UsuarioSubio   = reader["UsuarioSubio"] != DBNull.Value ? reader["UsuarioSubio"].ToString() : null,
        FechaSubida    = Convert.ToDateTime(reader["FechaSubida"]),
        Estado         = reader["Estado"].ToString() ?? "En cola",
        MensajeError   = reader["MensajeError"] != DBNull.Value ? reader["MensajeError"].ToString() : null
    };

    public async Task<bool> InsertarAsync(ArchivoPlano archivo)
    {
        var parameters = new DbParameter[]
        {
            SqlHelper.CreateParameter("id",              archivo.Id, DbType.String),
            SqlHelper.CreateParameter("proyecto_id",     archivo.ProyectoId ?? (object)DBNull.Value, DbType.String),
            SqlHelper.CreateParameter("nombre_original", archivo.NombreOriginal, DbType.String),
            SqlHelper.CreateParameter("nombre_interno",  archivo.NombreInterno, DbType.String),
            SqlHelper.CreateParameter("extension",       archivo.Extension, DbType.String),
            SqlHelper.CreateParameter("tamanio_bytes",   archivo.TamanioBytes, DbType.Int64),
            SqlHelper.CreateParameter("hash_sha256",     archivo.HashSha256, DbType.String),
            SqlHelper.CreateParameter("usuario_subio",   archivo.UsuarioSubio ?? (object)DBNull.Value, DbType.String),
            SqlHelper.CreateParameter("estado",          archivo.Estado, DbType.String),
            SqlHelper.CreateParameter("mensaje_error",   archivo.MensajeError ?? (object)DBNull.Value, DbType.String)
        };

        await SqlHelper.ExecuteNonQueryAsync(
            _connectionString, CommandType.StoredProcedure, "sp_archivoplano_insertar", parameters);

        return true;
    }

    public async Task<bool> ActualizarEstadoAsync(string id, string estado, string? mensajeError)
    {
        var parameters = new DbParameter[]
        {
            SqlHelper.CreateParameter("id",            id, DbType.String),
            SqlHelper.CreateParameter("estado",        estado, DbType.String),
            SqlHelper.CreateParameter("mensaje_error", mensajeError ?? (object)DBNull.Value, DbType.String)
        };

        await SqlHelper.ExecuteNonQueryAsync(
            _connectionString, CommandType.StoredProcedure, "sp_archivoplano_actualizarestado", parameters);

        return true;
    }

    public async Task<ArchivoPlano?> ObtenerPorIdAsync(string id)
    {
        var parameters = new DbParameter[]
        {
            SqlHelper.CreateParameter("id", id, DbType.String)
        };

        using var reader = await SqlHelper.ExecuteReaderAsync(
            _connectionString,
            CommandType.StoredProcedure,
            "sp_archivoplano_obtenerporid",
            parameters);

        if (await reader.ReadAsync())
        {
            return MapArchivoPlano(reader);
        }

        return null;
    }

    public async Task<ArchivoPlano?> BuscarPorHashProyectoAsync(string hashSha256, string? proyectoId)
    {
        var parameters = new DbParameter[]
        {
            SqlHelper.CreateParameter("hash_sha256",  hashSha256, DbType.String),
            SqlHelper.CreateParameter("proyecto_id",  proyectoId ?? (object)DBNull.Value, DbType.String)
        };

        using var reader = await SqlHelper.ExecuteReaderAsync(
            _connectionString,
            CommandType.StoredProcedure,
            "sp_archivoplano_buscarporhashproyecto",
            parameters);

        if (await reader.ReadAsync())
        {
            return MapArchivoPlano(reader);
        }

        return null;
    }

    public async Task<IEnumerable<ArchivoPlano>> ListarPorProyectoAsync(string proyectoId)
    {
        var lista = new List<ArchivoPlano>();
        var parameters = new DbParameter[]
        {
            SqlHelper.CreateParameter("proyecto_id", proyectoId, DbType.String)
        };

        using var reader = await SqlHelper.ExecuteReaderAsync(
            _connectionString,
            CommandType.StoredProcedure,
            "sp_archivoplano_listarporproyecto",
            parameters);

        while (await reader.ReadAsync())
        {
            lista.Add(MapArchivoPlano(reader));
        }

        return lista;
    }
}
