using System.Data;
using System.Text.RegularExpressions;
using Microsoft.Data.SqlClient;

namespace AppTerrenos.DAL.Database;

public static class DbInitializer
{
    public static async Task<(bool Success, string Message)> InicializarBaseDeDatosAsync(string connectionString, string? sqlScriptPath = null)
    {
        try
        {
            if (string.IsNullOrWhiteSpace(connectionString))
            {
                return (false, "La cadena de conexión es requerida.");
            }

            // 1. Conectar primero a 'master' para asegurar que la base de datos AppTerrenosDB exista
            var builder = new SqlConnectionStringBuilder(connectionString);
            string targetDatabase = string.IsNullOrWhiteSpace(builder.InitialCatalog) ? "AppTerrenosDB" : builder.InitialCatalog;

            // Una base existente solo recibe migraciones pendientes. Reejecutar el
            // esquema principal podria restaurar procedimientos viejos o datos demo.
            await using (var existing = new SqlConnection(connectionString))
            {
                try
                {
                    await existing.OpenAsync();
                    await using var check = new SqlCommand("SELECT OBJECT_ID(N'dbo.Usuarios',N'U')", existing);
                    if (await check.ExecuteScalarAsync() is int)
                    {
                        await existing.CloseAsync();
                        await DbMigrations.ApplyAsync(connectionString, sqlScriptPath is null ? null : Path.GetDirectoryName(Path.GetFullPath(sqlScriptPath)));
                        return (true, "Base existente actualizada mediante migraciones; datos y credenciales conservados.");
                    }
                }
                catch (SqlException ex) when (ex.Number == 4060) { /* Base aun no creada. */ }
            }

            builder.InitialCatalog = "master";
            string masterConnectionString = builder.ConnectionString;

            Console.WriteLine($"[DbInitializer] Conectando a {builder.DataSource} (master)...");

            await using (var masterConn = new SqlConnection(masterConnectionString))
            {
                await masterConn.OpenAsync();
                Console.WriteLine($"[DbInitializer] Conectado exitosamente a SQL Server {masterConn.ServerVersion}.");

                string checkDbQuery = $@"
IF NOT EXISTS (SELECT name FROM sys.databases WHERE name = N'{targetDatabase}')
BEGIN
    CREATE DATABASE [{targetDatabase}];
    PRINT 'Base de datos {targetDatabase} creada con éxito.';
END";
                await using var createCmd = new SqlCommand(checkDbQuery, masterConn);
                await createCmd.ExecuteNonQueryAsync();
            }

            // 2. Conectar a la base de datos de destino para ejecutar el esquema y Stored Procedures
            builder.InitialCatalog = targetDatabase;
            string targetConnectionString = builder.ConnectionString;

            Console.WriteLine($"[DbInitializer] Conectando a '{targetDatabase}' para aplicar tablas y Stored Procedures...");

            // Localizar el archivo SQL si no se especificó ruta
            if (string.IsNullOrWhiteSpace(sqlScriptPath) || !File.Exists(sqlScriptPath))
            {
                var posiblesRutas = new[]
                {
                    Path.Combine(Directory.GetCurrentDirectory(), "Database", "AppTerrenos_Schema_SP.sql"),
                    Path.Combine(Directory.GetCurrentDirectory(), "..", "Database", "AppTerrenos_Schema_SP.sql"),
                    Path.Combine(AppContext.BaseDirectory, "Database", "AppTerrenos_Schema_SP.sql"),
                    Path.Combine(AppContext.BaseDirectory, "..", "..", "..", "..", "Database", "AppTerrenos_Schema_SP.sql"),
                    @"D:\AppTerrenos\backend\Database\AppTerrenos_Schema_SP.sql"
                };

                sqlScriptPath = posiblesRutas.FirstOrDefault(File.Exists);
            }

            if (string.IsNullOrWhiteSpace(sqlScriptPath) || !File.Exists(sqlScriptPath))
            {
                return (false, "No se encontró el archivo de script 'AppTerrenos_Schema_SP.sql'.");
            }

            string scriptText = await File.ReadAllTextAsync(sqlScriptPath);

            // Separar el script por lotes 'GO'
            var batches = Regex.Split(scriptText, @"^\s*GO\s*$", RegexOptions.Multiline | RegexOptions.IgnoreCase);

            await using (var dbConn = new SqlConnection(targetConnectionString))
            {
                await dbConn.OpenAsync();

                int lotesEjecutados = 0;
                foreach (var batch in batches)
                {
                    string sql = batch.Trim();
                    if (string.IsNullOrWhiteSpace(sql) || sql.StartsWith("USE [", StringComparison.OrdinalIgnoreCase))
                    {
                        continue;
                    }

                    try
                    {
                        await using var cmd = new SqlCommand(sql, dbConn);
                        await cmd.ExecuteNonQueryAsync();
                        lotesEjecutados++;
                    }
                    catch (Exception ex)
                    {
                        return (false, $"Error en el bloque {lotesEjecutados + 1} del script SQL: {ex.Message}");
                    }
                }

                Console.WriteLine($"[DbInitializer] Se ejecutaron {lotesEjecutados} bloques de comandos SQL correctamente.");
            }

            await DbMigrations.ApplyAsync(targetConnectionString, Path.GetDirectoryName(Path.GetFullPath(sqlScriptPath)));

            // Aplicar migraciones correctivas de Clientes, Asesores y Lotes
            var directorioScripts = Path.GetDirectoryName(Path.GetFullPath(sqlScriptPath))!;
            foreach (var nombreScript in new[] { "22_Fix_FechaRegistro_SystemDate.sql", "23_Fix_Clientes_ForeignKey_Proyecto.sql", "24_Fix_Clientes_Empresa.sql", "25_Fix_Asesores_Empresa.sql", "28_Fix_Asesores_Empresa_Final.sql", "29_Fix_Lotes_Empresa.sql" })
            {
                var rutaScript = Path.Combine(directorioScripts, nombreScript);
                if (!File.Exists(rutaScript)) continue;

                var textoScript = await File.ReadAllTextAsync(rutaScript);
                var lotesScript = Regex.Split(textoScript, @"^\s*GO\s*$", RegexOptions.Multiline | RegexOptions.IgnoreCase);
                await using var migracionConn = new SqlConnection(targetConnectionString);
                await migracionConn.OpenAsync();
                foreach (var loteScript in lotesScript)
                {
                    if (string.IsNullOrWhiteSpace(loteScript)) continue;
                    await using var migracionCmd = new SqlCommand(loteScript, migracionConn);
                    await migracionCmd.ExecuteNonQueryAsync();
                }
                Console.WriteLine($"[DbInitializer] Se aplicó {nombreScript}.");
            }

            return (true, $"Base de datos '{targetDatabase}' creada/actualizada exitosamente con tablas, CRUD y datos iniciales.");
        }
        catch (Exception ex)
        {
            return (false, $"Error al inicializar la base de datos: {ex.Message}");
        }
    }
}
