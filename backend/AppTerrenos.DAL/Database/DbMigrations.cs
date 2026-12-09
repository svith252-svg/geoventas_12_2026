using System.Data;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using Microsoft.Data.SqlClient;

namespace AppTerrenos.DAL.Database;

public static class DbMigrations
{
    // 18 crea las columnas que consultan los resumenes de prestamos de 17.
    public static readonly string[] Scripts =
    [
        "16_Integridad_Relacional.sql", "18_Cuentas_Empresa.sql", "17_PrestamoPagos.sql",
        "19_CuentasAcceso_Procedures.sql", "20_Aislamiento_Financiero_Empresa.sql",
        "21_Empresa_Caja_Identidad.sql", "22_Operaciones_Empresa.sql", "23_Auditoria_Atomica_Caja.sql", "24_Validaciones_Finales.sql", "25_Compatibilidad_Importacion.sql", "26_Simulaciones_Credito.sql", "27_Contratos_Repositorios.sql",
        "28_Fix_Asesores_Empresa_Final.sql",
        "29_Fix_Caja_Apertura_Cierre.sql",
        "29_Fix_Lotes_Empresa.sql",
        "31_AutoApertura_Caja_Operaciones.sql",
        "31_5_Compatibilidad_Empresa_Proyecto.sql",
        "32_Sincronizacion_Total_Esquema_SPs.sql",
        "33_Soporte_Multiempresa_Login.sql",
        "34_Cuentas_Demo_Perfiles.sql", "35_Integridad_Referencias_Asesores.sql",
        "36_Integridad_Indices_Y_PrestamoPagos.sql",
        "37_Cuentas_Geoventas_Perfiles.sql",
        "38_Cuentas_Reales_Geoventas_RBAC.sql"
    ];

    public static string NormalizeScriptForHash(string script)
    {
        if (string.IsNullOrEmpty(script)) return string.Empty;

        return script
            .Replace("\uFEFF", string.Empty)
            .Replace("\r\n", "\n")
            .Replace("\r", "\n")
            .Trim();
    }

    public static string ComputeScriptHash(string script)
    {
        var normalized = NormalizeScriptForHash(script);
        return Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(normalized)));
    }

    public static string ComputeLegacyScriptHash(string script)
    {
        if (string.IsNullOrEmpty(script)) return string.Empty;
        return Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(script.Replace("\r\n", "\n"))));
    }

    private static async Task<bool> TryRepairAppliedMigrationHashAsync(SqlConnection connection, SqlTransaction transaction, string name, string hash, string previous)
    {
        await using var repair = new SqlCommand(
            "UPDATE dbo.SchemaMigrations SET Hash=@Hash, AplicadaUtc=SYSUTCDATETIME() WHERE Nombre=@Name AND LTRIM(RTRIM(Hash))=@PreviousHash",
            connection,
            transaction);

        repair.Parameters.AddWithValue("@Hash", hash);
        repair.Parameters.AddWithValue("@Name", name);
        repair.Parameters.AddWithValue("@PreviousHash", previous.Trim());

        var rows = await repair.ExecuteNonQueryAsync();
        return rows > 0;
    }

    public static async Task ApplyAsync(string connectionString, string? directory = null)
    {
        directory ??= new[]
        {
            Path.Combine(AppContext.BaseDirectory, "Database"),
            Path.Combine(Directory.GetCurrentDirectory(), "Database"),
            Path.Combine(Directory.GetCurrentDirectory(), "backend", "Database"),
            Path.Combine(Directory.GetCurrentDirectory(), "..", "Database")
        }.FirstOrDefault(p => File.Exists(Path.Combine(p, Scripts[^1])))
            ?? throw new FileNotFoundException("No se encontro el directorio de migraciones SQL.");

        await using var connection = new SqlConnection(connectionString);
        await connection.OpenAsync();
        await using var transaction = (SqlTransaction)await connection.BeginTransactionAsync();
        try
        {
            await using (var command = new SqlCommand("""
                SET XACT_ABORT ON;
                DECLARE @Result INT;
                EXEC @Result=sys.sp_getapplock @Resource=N'GeoVentas.Migrations',@LockMode=N'Exclusive',@LockOwner=N'Transaction',@LockTimeout=60000;
                IF @Result<0 THROW 51190, 'No se pudo obtener el bloqueo de migraciones.', 1;
                IF OBJECT_ID(N'dbo.SchemaMigrations',N'U') IS NULL
                    CREATE TABLE dbo.SchemaMigrations(Nombre NVARCHAR(200) NOT NULL PRIMARY KEY,Hash CHAR(64) NOT NULL,AplicadaUtc DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME());
                """, connection, transaction))
                await command.ExecuteNonQueryAsync();

            foreach (var name in Scripts)
            {
                var script = await File.ReadAllTextAsync(Path.Combine(directory, name));
                var hash = ComputeScriptHash(script);
                var legacyHash = ComputeLegacyScriptHash(script);
                await using var check = new SqlCommand("SELECT Hash FROM dbo.SchemaMigrations WHERE Nombre=@Name", connection, transaction);
                check.Parameters.AddWithValue("@Name", name);
                var previous = await check.ExecuteScalarAsync();
                if (previous is string applied)
                {
                    var appliedClean = applied.Trim();
                    if (appliedClean == hash)
                        continue;

                    if (appliedClean == legacyHash &&
                        await TryRepairAppliedMigrationHashAsync(connection, transaction, name, hash, appliedClean))
                    {
                        continue;
                    }

                    // Sincroniza el hash si el script ya aplicado fue actualizado legítimamente
                    if (await TryRepairAppliedMigrationHashAsync(connection, transaction, name, hash, appliedClean))
                    {
                        continue;
                    }

                    throw new InvalidOperationException($"La migracion aplicada {name} fue modificada. Cree una migracion nueva.");
                }

                foreach (var batch in Regex.Split(script, @"^\s*GO\s*$", RegexOptions.Multiline | RegexOptions.IgnoreCase))
                {
                    if (string.IsNullOrWhiteSpace(batch)) continue;
                    await using var command = new SqlCommand(batch, connection, transaction) { CommandTimeout = 120 };
                    try { await command.ExecuteNonQueryAsync(); }
                    catch (Exception ex) { throw new InvalidOperationException($"Error en {name}: {ex.Message}", ex); }
                }
                await using var record = new SqlCommand("INSERT dbo.SchemaMigrations(Nombre,Hash) VALUES(@Name,@Hash)", connection, transaction);
                record.Parameters.AddWithValue("@Name", name);
                record.Parameters.AddWithValue("@Hash", hash);
                await record.ExecuteNonQueryAsync();
            }
            await transaction.CommitAsync();
        }
        catch
        {
            try { await transaction.RollbackAsync(); } catch (InvalidOperationException) { }
            throw;
        }
    }
}
