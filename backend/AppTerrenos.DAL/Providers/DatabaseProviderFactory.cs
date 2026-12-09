namespace AppTerrenos.DAL.Providers;

public static class DatabaseProviderFactory
{
    public static IDatabaseProvider CreateProvider(DatabaseEngine engine, string connectionString)
    {
        return engine switch
        {
            DatabaseEngine.SqlServer => new SqlServerProvider(connectionString),
            DatabaseEngine.PostgreSql => new PostgreSqlProvider(connectionString),
            _ => throw new ArgumentOutOfRangeException(nameof(engine), $"Motor de base de datos no soportado: {engine}")
        };
    }

    public static DatabaseEngine ParseEngine(string? engineName)
    {
        if (string.IsNullOrWhiteSpace(engineName))
            return DatabaseEngine.PostgreSql;

        var clean = engineName.Trim().ToLowerInvariant();
        if (clean is "mssql" or "sqlserver" or "sql" or "microsoft")
            return DatabaseEngine.SqlServer;

        return DatabaseEngine.PostgreSql;
    }
}
