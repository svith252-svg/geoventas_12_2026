using System.Data;
using System.Data.Common;
using System.Text.RegularExpressions;
using Npgsql;

namespace AppTerrenos.DAL.Providers;

public class PostgreSqlProvider : IDatabaseProvider
{
    public DatabaseEngine Engine => DatabaseEngine.PostgreSql;
    public string ConnectionString { get; }

    public PostgreSqlProvider(string connectionString)
    {
        ConnectionString = connectionString ?? string.Empty;
    }

    public DbConnection CreateConnection() => new NpgsqlConnection(ConnectionString);
    public DbConnection CreateConnection(string connectionString) => new NpgsqlConnection(connectionString);

    public string MapProcedure(string canonicalName)
    {
        var clean = canonicalName.Replace("dbo.", "", StringComparison.OrdinalIgnoreCase).Trim();

        // Mapeo exacto según AppTerrenos_Schema_PG.sql
        return clean.ToLowerInvariant() switch
        {
            "sp_proyecto_listar" => "sp_proyecto_listar",
            "sp_proyecto_obtenerporid" => "sp_proyecto_obtenerporiid",
            "sp_proyecto_obtenerporiid" => "sp_proyecto_obtenerporiid",
            "sp_proyecto_insertar" => "sp_proyecto_insertar",
            "sp_proyecto_actualizar" => "sp_proyecto_actualizar",
            "sp_proyecto_eliminar" => "sp_proyecto_eliminar",

            "sp_manzana_listarporproyecto" => "sp_manzana_listarporproyecto",
            "sp_manzana_insertar" => "sp_manzana_insertar",
            "sp_manzana_actualizar" => "sp_manzana_actualizar",
            "sp_manzana_eliminar" => "sp_manzana_eliminar",

            "sp_lote_listarporproyecto" => "sp_lote_listarporproyecto",
            "sp_lote_obtenerporid" => "sp_lote_obtenerporiid",
            "sp_lote_obtenerporiid" => "sp_lote_obtenerporiid",
            "sp_lote_insertar" => "sp_lote_insertar",
            "sp_lote_actualizar" => "sp_lote_actualizar",
            "sp_lote_actualizarestado" => "sp_lote_actualizarestado",
            "sp_lote_eliminar" => "sp_lote_eliminar",

            "sp_cliente_listar" => "sp_cliente_listar",
            "sp_cliente_obtenerporid" => "sp_cliente_obtenerporiid",
            "sp_cliente_obtenerporiid" => "sp_cliente_obtenerporiid",
            "sp_cliente_insertar" => "sp_cliente_insertar",
            "sp_cliente_actualizar" => "sp_cliente_actualizar",
            "sp_cliente_eliminar" => "sp_cliente_eliminar",

            "sp_asesor_listar" => "sp_asesor_listar",
            "sp_asesor_obtenerporid" => "sp_asesor_obtenerporiid",
            "sp_asesor_obtenerporiid" => "sp_asesor_obtenerporiid",
            "sp_asesor_insertar" => "sp_asesor_insertar",
            "sp_asesor_cambiarestado" => "sp_asesor_cambiarestado",
            "sp_asesor_eliminar" => "sp_asesor_eliminar",

            "sp_pago_listar" => "sp_pago_listar",
            "sp_pago_registrar" => "sp_pago_registrar",
            "sp_pago_eliminar" => "sp_pago_eliminar",

            "sp_dashboard_resumen" => "sp_dashboard_resumen",
            "sp_usuario_login" => "sp_usuario_login",

            _ => clean.ToLowerInvariant()
        };
    }

    public DbParameter CreateParameter(string name, object? value, DbType? dbType = null)
    {
        string paramName = NormalizeParamName(name);
        var param = new NpgsqlParameter(paramName, value ?? DBNull.Value);
        if (dbType.HasValue)
        {
            param.DbType = dbType.Value;
        }
        return param;
    }

    private static string NormalizeParamName(string name)
    {
        var clean = name.Trim().TrimStart('@');
        if (clean.StartsWith("p_", StringComparison.OrdinalIgnoreCase))
        {
            return clean.ToLowerInvariant();
        }

        // Convertir PascalCase a snake_case con prefijo p_
        var snake = Regex.Replace(clean, @"([a-z0-9])([A-Z])", "$1_$2").ToLowerInvariant();
        return $"p_{snake}";
    }

    public void PrepareCommand(
        DbCommand command,
        DbConnection connection,
        DbTransaction? transaction,
        CommandType commandType,
        string commandText,
        DbParameter[]? parameters)
    {
        command.Connection = connection;
        if (transaction != null) command.Transaction = transaction;

        command.Parameters.Clear();
        if (parameters != null)
        {
            foreach (var p in parameters)
            {
                if (p != null)
                {
                    if (p.Value == null) p.Value = DBNull.Value;
                    command.Parameters.Add(p);
                }
            }
        }

        if (commandType == CommandType.StoredProcedure)
        {
            string mappedSp = MapProcedure(commandText);
            if (parameters == null || parameters.Length == 0)
            {
                command.CommandText = $"SELECT * FROM {mappedSp}()";
            }
            else
            {
                var placeholders = string.Join(", ", parameters.Select(p =>
                    p.ParameterName.StartsWith("@") || p.ParameterName.StartsWith(":")
                        ? p.ParameterName
                        : "@" + p.ParameterName));
                command.CommandText = $"SELECT * FROM {mappedSp}({placeholders})";
            }
            command.CommandType = CommandType.Text;
        }
        else
        {
            command.CommandText = commandText;
            command.CommandType = commandType;
        }
    }

    public async Task<(bool Success, string Message)> InitializeDatabaseAsync(string connectionString)
    {
        try
        {
            var builder = new NpgsqlConnectionStringBuilder(connectionString);
            string targetDatabase = string.IsNullOrWhiteSpace(builder.Database) ? "venta_lotes" : builder.Database;

            // 1. Conectar a 'postgres' admin para asegurar base de datos
            builder.Database = "postgres";
            await using (var adminConn = new NpgsqlConnection(builder.ConnectionString))
            {
                await adminConn.OpenAsync();
                await using var checkCmd = new NpgsqlCommand(
                    $"SELECT 1 FROM pg_database WHERE datname = '{targetDatabase.ToLower()}'", adminConn);
                var exists = await checkCmd.ExecuteScalarAsync();
                if (exists == null)
                {
                    await using var createCmd = new NpgsqlCommand(
                        $"CREATE DATABASE \"{targetDatabase.ToLower()}\"", adminConn);
                    await createCmd.ExecuteNonQueryAsync();
                }
            }

            // 2. Aplicar script de esquema
            builder.Database = targetDatabase.ToLower();
            var scriptPath = FindScriptPath("AppTerrenos_Schema_PG.sql");
            if (string.IsNullOrWhiteSpace(scriptPath) || !File.Exists(scriptPath))
            {
                return (false, "No se encontró el script 'AppTerrenos_Schema_PG.sql'.");
            }

            string scriptText = await File.ReadAllTextAsync(scriptPath);
            await using (var dbConn = new NpgsqlConnection(builder.ConnectionString))
            {
                await dbConn.OpenAsync();
                await using var cmd = new NpgsqlCommand(scriptText, dbConn) { CommandTimeout = 120 };
                await cmd.ExecuteNonQueryAsync();
            }

            return (true, $"Base de datos PostgreSQL '{targetDatabase}' inicializada exitosamente con tablas y funciones.");
        }
        catch (Exception ex)
        {
            return (false, $"Error al inicializar PostgreSQL: {ex.Message}");
        }
    }

    private static string? FindScriptPath(string fileName)
    {
        var paths = new[]
        {
            Path.Combine(Directory.GetCurrentDirectory(), "Database", fileName),
            Path.Combine(Directory.GetCurrentDirectory(), "..", "Database", fileName),
            Path.Combine(AppContext.BaseDirectory, "Database", fileName),
            Path.Combine(AppContext.BaseDirectory, "..", "..", "..", "..", "Database", fileName),
        };
        return paths.FirstOrDefault(File.Exists);
    }
}
