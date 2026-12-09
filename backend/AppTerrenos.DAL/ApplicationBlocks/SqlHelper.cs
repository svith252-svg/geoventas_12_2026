// =================================================================================
// Universal Data Access Application Block for .NET
// Implementación híbrida para PostgreSQL (Npgsql) y Microsoft SQL Server (SqlClient)
// =================================================================================

using System.Data;
using System.Data.Common;
using AppTerrenos.DAL.Providers;

namespace AppTerrenos.DAL.ApplicationBlocks;

/// <summary>
/// La clase SqlHelper provee métodos de acceso a datos de alto rendimiento
/// compatibles tanto con PostgreSQL como con Microsoft SQL Server.
/// </summary>
public sealed class SqlHelper
{
    private static IDatabaseProvider? _activeProvider;

    /// <summary>
    /// Proveedor de base de datos activo (PostgreSQL o SQL Server).
    /// </summary>
    public static IDatabaseProvider ActiveProvider
    {
        get => _activeProvider ??= DatabaseProviderFactory.CreateProvider(
            DatabaseEngine.PostgreSql, 
            Environment.GetEnvironmentVariable("DB_CONNECTION_STRING") ?? string.Empty);
        set => _activeProvider = value ?? throw new ArgumentNullException(nameof(value));
    }

    private SqlHelper() { }

    /// <summary>
    /// Crea un parámetro seguro y adaptado automáticamente a la sintaxis del motor activo
    /// (p_ en PostgreSQL, @ en SQL Server).
    /// </summary>
    public static DbParameter CreateParameter(string name, object? value, DbType? dbType = null)
    {
        return ActiveProvider.CreateParameter(name, value, dbType);
    }

    #region ExecuteNonQuery

    public static int ExecuteNonQuery(string connectionString, CommandType commandType, string commandText, params DbParameter[]? commandParameters)
    {
        if (string.IsNullOrEmpty(connectionString)) throw new ArgumentNullException(nameof(connectionString));

        using var connection = ActiveProvider.CreateConnection(connectionString);
        connection.Open();
        using var cmd = connection.CreateCommand();
        ActiveProvider.PrepareCommand(cmd, connection, null, commandType, commandText, commandParameters);
        int retval = cmd.ExecuteNonQuery();
        cmd.Parameters.Clear();
        return retval;
    }

    public static async Task<int> ExecuteNonQueryAsync(
        string connectionString, 
        CommandType commandType, 
        string commandText,
        DbParameter[]? commandParameters = null, 
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrEmpty(connectionString)) throw new ArgumentNullException(nameof(connectionString));

        await using var connection = ActiveProvider.CreateConnection(connectionString);
        await connection.OpenAsync(cancellationToken);

        await using var cmd = connection.CreateCommand();
        ActiveProvider.PrepareCommand(cmd, connection, null, commandType, commandText, commandParameters);
        int retval = await cmd.ExecuteNonQueryAsync(cancellationToken);
        cmd.Parameters.Clear();
        return retval;
    }

    #endregion

    #region ExecuteReader

    public static DbDataReader ExecuteReader(string connectionString, CommandType commandType, string commandText, params DbParameter[]? commandParameters)
    {
        if (string.IsNullOrEmpty(connectionString)) throw new ArgumentNullException(nameof(connectionString));

        var connection = ActiveProvider.CreateConnection(connectionString);
        connection.Open();
        var cmd = connection.CreateCommand();
        ActiveProvider.PrepareCommand(cmd, connection, null, commandType, commandText, commandParameters);
        return cmd.ExecuteReader(CommandBehavior.CloseConnection);
    }

    public static async Task<DbDataReader> ExecuteReaderAsync(
        string connectionString, 
        CommandType commandType, 
        string commandText,
        DbParameter[]? commandParameters = null, 
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrEmpty(connectionString)) throw new ArgumentNullException(nameof(connectionString));

        var connection = ActiveProvider.CreateConnection(connectionString);
        await connection.OpenAsync(cancellationToken);

        var cmd = connection.CreateCommand();
        ActiveProvider.PrepareCommand(cmd, connection, null, commandType, commandText, commandParameters);
        return await cmd.ExecuteReaderAsync(CommandBehavior.CloseConnection, cancellationToken);
    }

    #endregion

    #region ExecuteScalar

    public static object? ExecuteScalar(string connectionString, CommandType commandType, string commandText, params DbParameter[]? commandParameters)
    {
        if (string.IsNullOrEmpty(connectionString)) throw new ArgumentNullException(nameof(connectionString));

        using var connection = ActiveProvider.CreateConnection(connectionString);
        connection.Open();
        using var cmd = connection.CreateCommand();
        ActiveProvider.PrepareCommand(cmd, connection, null, commandType, commandText, commandParameters);
        object? retval = cmd.ExecuteScalar();
        cmd.Parameters.Clear();
        return retval;
    }

    public static async Task<object?> ExecuteScalarAsync(
        string connectionString, 
        CommandType commandType, 
        string commandText,
        DbParameter[]? commandParameters = null, 
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrEmpty(connectionString)) throw new ArgumentNullException(nameof(connectionString));

        await using var connection = ActiveProvider.CreateConnection(connectionString);
        await connection.OpenAsync(cancellationToken);

        await using var cmd = connection.CreateCommand();
        ActiveProvider.PrepareCommand(cmd, connection, null, commandType, commandText, commandParameters);
        object? retval = await cmd.ExecuteScalarAsync(cancellationToken);
        cmd.Parameters.Clear();
        return retval;
    }

    #endregion

    #region ExecuteDataTable & ExecuteDataset

    public static DataTable ExecuteDataTable(string connectionString, CommandType commandType, string commandText, params DbParameter[]? commandParameters)
    {
        var dt = new DataTable();
        using var reader = ExecuteReader(connectionString, commandType, commandText, commandParameters);
        dt.Load(reader);
        return dt;
    }

    public static DataSet ExecuteDataset(string connectionString, CommandType commandType, string commandText, params DbParameter[]? commandParameters)
    {
        var ds = new DataSet();
        var dt = ExecuteDataTable(connectionString, commandType, commandText, commandParameters);
        ds.Tables.Add(dt);
        return ds;
    }

    #endregion
}
