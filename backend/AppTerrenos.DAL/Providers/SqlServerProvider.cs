using System.Data;
using System.Data.Common;
using System.Text.RegularExpressions;
using Microsoft.Data.SqlClient;
using AppTerrenos.DAL.ApplicationBlocks;

namespace AppTerrenos.DAL.Providers;

public class SqlServerProvider : IDatabaseProvider
{
    public DatabaseEngine Engine => DatabaseEngine.SqlServer;
    public string ConnectionString { get; }

    public SqlServerProvider(string connectionString)
    {
        ConnectionString = connectionString ?? string.Empty;
    }

    public DbConnection CreateConnection() => new SqlConnection(ConnectionString);
    public DbConnection CreateConnection(string connectionString) => new SqlConnection(connectionString);

    public string MapProcedure(string canonicalName)
    {
        var clean = canonicalName.Replace("dbo.", "", StringComparison.OrdinalIgnoreCase).Trim();

        return clean.ToLowerInvariant() switch
        {
            "sp_proyecto_listar" => "dbo.sp_Proyecto_Listar",
            "sp_proyecto_obtenerporid" => "dbo.sp_Proyecto_ObtenerPorId",
            "sp_proyecto_obtenerporiid" => "dbo.sp_Proyecto_ObtenerPorId",
            "sp_proyecto_insertar" => "dbo.sp_Proyecto_Insertar",
            "sp_proyecto_actualizar" => "dbo.sp_Proyecto_Actualizar",
            "sp_proyecto_eliminar" => "dbo.sp_Proyecto_Eliminar",

            "sp_manzana_listarporproyecto" => "dbo.sp_Manzana_ListarPorProyecto",
            "sp_manzana_insertar" => "dbo.sp_Manzana_Insertar",
            "sp_manzana_actualizar" => "dbo.sp_Manzana_Actualizar",
            "sp_manzana_eliminar" => "dbo.sp_Manzana_Eliminar",

            "sp_lote_listarporproyecto" => "dbo.sp_Lote_ListarPorProyecto",
            "sp_lote_obtenerporid" => "dbo.sp_Lote_ObtenerPorId",
            "sp_lote_obtenerporiid" => "dbo.sp_Lote_ObtenerPorId",
            "sp_lote_insertar" => "dbo.sp_Lote_Insertar",
            "sp_lote_actualizar" => "dbo.sp_Lote_Actualizar",
            "sp_lote_actualizarestado" => "dbo.sp_Lote_ActualizarEstado",
            "sp_lote_eliminar" => "dbo.sp_Lote_Eliminar",

            "sp_cliente_listar" => "dbo.sp_Cliente_Listar",
            "sp_cliente_obtenerporid" => "dbo.sp_Cliente_ObtenerPorId",
            "sp_cliente_obtenerporiid" => "dbo.sp_Cliente_ObtenerPorId",
            "sp_cliente_insertar" => "dbo.sp_Cliente_Insertar",
            "sp_cliente_actualizar" => "dbo.sp_Cliente_Actualizar",
            "sp_cliente_eliminar" => "dbo.sp_Cliente_Eliminar",

            "sp_asesor_listar" => "dbo.sp_Asesor_Listar",
            "sp_asesor_obtenerporid" => "dbo.sp_Asesor_ObtenerPorId",
            "sp_asesor_obtenerporiid" => "dbo.sp_Asesor_ObtenerPorId",
            "sp_asesor_insertar" => "dbo.sp_Asesor_Insertar",
            "sp_asesor_cambiarestado" => "dbo.sp_Asesor_CambiarEstado",
            "sp_asesor_eliminar" => "dbo.sp_Asesor_Eliminar",

            "sp_pago_listar" => "dbo.sp_Pago_Listar",
            "sp_pago_registrar" => "dbo.sp_Pago_Registrar",

            "sp_dashboard_resumen" => "dbo.sp_Dashboard_Resumen",
            "sp_usuario_login" => "dbo.sp_Usuario_Login",

            _ => canonicalName.StartsWith("dbo.", StringComparison.OrdinalIgnoreCase) 
                ? canonicalName 
                : $"dbo.{canonicalName}"
        };
    }

    public DbParameter CreateParameter(string name, object? value, DbType? dbType = null)
    {
        string paramName = NormalizeParamName(name);
        var param = new SqlParameter(paramName, value ?? DBNull.Value);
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
            clean = clean[2..]; // Quitar prefijo p_
        }

        // Convertir snake_case a PascalCase (ej: proyecto_id -> ProyectoId)
        var parts = clean.Split('_', StringSplitOptions.RemoveEmptyEntries);
        var pascal = string.Concat(parts.Select(p => char.ToUpperInvariant(p[0]) + p[1..].ToLowerInvariant()));

        return $"@{pascal}";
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

        // Inicializar todos los valores, incluso NULL, en cada comando para evitar
        // heredar identidad al reutilizar una conexi?n del pool.
        var identity = DatabaseRequestContext.Current;
        using var session = connection.CreateCommand();
        session.Transaction = transaction;
        session.CommandText = "EXEC sys.sp_set_session_context @key=N'EmpresaId', @value=@Empresa; " +
            "EXEC sys.sp_set_session_context @key=N'CuentaId', @value=@Cuenta; " +
            "EXEC sys.sp_set_session_context @key=N'Usuario', @value=@Usuario; " +
            "EXEC sys.sp_set_session_context @key=N'Rol', @value=@Rol; " +
            "EXEC sys.sp_set_session_context @key=N'IpAddress', @value=@Ip;";
        session.Parameters.Add(new SqlParameter("@Empresa", SqlDbType.Int) { Value = (object?)identity?.EmpresaId ?? DBNull.Value });
        session.Parameters.Add(new SqlParameter("@Cuenta", SqlDbType.BigInt) { Value = (object?)identity?.CuentaId ?? DBNull.Value });
        session.Parameters.Add(new SqlParameter("@Usuario", SqlDbType.NVarChar, 150) { Value = (object?)identity?.Usuario ?? DBNull.Value });
        session.Parameters.Add(new SqlParameter("@Rol", SqlDbType.NVarChar, 50) { Value = (object?)identity?.Rol ?? DBNull.Value });
        session.Parameters.Add(new SqlParameter("@Ip", SqlDbType.NVarChar, 50) { Value = (object?)identity?.IpAddress ?? DBNull.Value });
        session.ExecuteNonQuery();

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
            command.CommandText = MapProcedure(commandText);
            command.CommandType = CommandType.StoredProcedure;
        }
        else
        {
            command.CommandText = commandText;
            command.CommandType = commandType;
        }
    }

    public Task<(bool Success, string Message)> InitializeDatabaseAsync(string connectionString) =>
        AppTerrenos.DAL.Database.DbInitializer.InicializarBaseDeDatosAsync(connectionString);
}
