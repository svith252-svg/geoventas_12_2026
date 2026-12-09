using System.Data.Common;
using System.Text.Json;
using AppTerrenos.DAL.ApplicationBlocks;
using AppTerrenos.DAL.Providers;
using AppTerrenos.Entities;
using AppTerrenos.Entities.DTOs;

namespace AppTerrenos.DAL.Repositories;

/// <summary>Lossless import data is kept separately from the legacy integer/map columns.</summary>
public static class GeometriaLotesPlano
{
    public static async Task PrepararAsync(DbConnection connection, DbTransaction transaction, bool pg)
    {
        await using var cmd = connection.CreateCommand();
        cmd.Transaction = transaction;
        cmd.CommandText = pg
            ? "SELECT pg_advisory_xact_lock(731819); CREATE TABLE IF NOT EXISTS geometrias_lotes_plano (lote_id VARCHAR(20) PRIMARY KEY, archivo_id VARCHAR(64) NOT NULL, datos TEXT NOT NULL);"
            : "DECLARE @r int; EXEC @r = sp_getapplock @Resource='ImportacionGeometriaPlanos', @LockMode='Exclusive', @LockOwner='Transaction', @LockTimeout=30000; IF @r < 0 THROW 50001, 'No se pudo bloquear la importacion de planos.', 1; IF OBJECT_ID('dbo.GeometriasLotesPlano', 'U') IS NULL CREATE TABLE dbo.GeometriasLotesPlano (LoteId VARCHAR(20) PRIMARY KEY, ArchivoId VARCHAR(64) NOT NULL, Datos NVARCHAR(MAX) NOT NULL);";
        await cmd.ExecuteNonQueryAsync();
    }

    public static async Task GuardarAsync(DbConnection connection, DbTransaction transaction, bool pg, string loteId, string archivoId, ImportarLoteItemDto lote)
    {
        await using var cmd = connection.CreateCommand(); cmd.Transaction = transaction;
        cmd.CommandText = pg
            ? "INSERT INTO geometrias_lotes_plano(lote_id, archivo_id, datos) VALUES(@id,@archivo,@datos) ON CONFLICT(lote_id) DO UPDATE SET archivo_id=EXCLUDED.archivo_id, datos=EXCLUDED.datos"
            : "UPDATE dbo.GeometriasLotesPlano SET ArchivoId=@archivo, Datos=@datos WHERE LoteId=@id; IF @@ROWCOUNT=0 INSERT INTO dbo.GeometriasLotesPlano(LoteId,ArchivoId,Datos) VALUES(@id,@archivo,@datos);";
        Param(cmd, "@id", loteId); Param(cmd, "@archivo", archivoId); Param(cmd, "@datos", JsonSerializer.Serialize(lote));
        await cmd.ExecuteNonQueryAsync();
    }

    public static async Task CompletarAsync(IReadOnlyList<Lote> lotes, string connectionString)
    {
        if (lotes.Count == 0) return;
        var provider = SqlHelper.ActiveProvider; var pg = provider.Engine == DatabaseEngine.PostgreSql;
        await using var connection = provider.CreateConnection(connectionString); await connection.OpenAsync();
        await using (var check = connection.CreateCommand())
        {
            check.CommandText = pg ? "SELECT to_regclass('geometrias_lotes_plano') IS NOT NULL" : "SELECT CASE WHEN OBJECT_ID('dbo.GeometriasLotesPlano','U') IS NULL THEN 0 ELSE 1 END";
            if (!Convert.ToBoolean(await check.ExecuteScalarAsync())) return;
        }
        var mapa = lotes.ToDictionary(l => l.Id);
        foreach (var chunk in lotes.Chunk(500))
        {
            await using var cmd = connection.CreateCommand();
            var args = chunk.Select((l, i) => { var arg = "@id" + i; Param(cmd, arg, l.Id); return arg; });
            cmd.CommandText = $"SELECT {(pg ? "lote_id, datos" : "LoteId, Datos")} FROM {(pg ? "geometrias_lotes_plano" : "dbo.GeometriasLotesPlano")} WHERE {(pg ? "lote_id" : "LoteId")} IN ({string.Join(',', args)})";
            await using var reader = await cmd.ExecuteReaderAsync();
            while (await reader.ReadAsync())
            {
                var saved = JsonSerializer.Deserialize<ImportarLoteItemDto>(reader.GetString(1))
                    ?? throw new InvalidDataException("La geometría guardada del lote no se puede leer.");
                var lote = mapa[reader.GetString(0)];
                lote.CoordX = saved.CoordX; lote.CoordY = saved.CoordY;
                lote.Area = saved.AreaM2; lote.PerimetroM = saved.PerimetroM;
                lote.Vertices = saved.Vertices; lote.VerticesOriginales = saved.VerticesOriginales;
                lote.Huecos = saved.Huecos; lote.ArchivoPlanoId = saved.ArchivoId;
                lote.Partes = saved.Partes;
                lote.SistemaCoordenadas = saved.SistemaCoordenadas;
                lote.AreaDeclaradaM2 = saved.AreaDeclaradaM2;
            }
        }
    }

    private static void Param(DbCommand cmd, string name, object value)
    {
        var p = cmd.CreateParameter(); p.ParameterName = name; p.Value = value; cmd.Parameters.Add(p);
    }
}
