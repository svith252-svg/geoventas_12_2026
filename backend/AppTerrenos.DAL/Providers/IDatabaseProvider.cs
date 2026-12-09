using System.Data;
using System.Data.Common;

namespace AppTerrenos.DAL.Providers;

public interface IDatabaseProvider
{
    DatabaseEngine Engine { get; }
    string ConnectionString { get; }

    DbConnection CreateConnection();
    DbConnection CreateConnection(string connectionString);

    DbParameter CreateParameter(string name, object? value, DbType? dbType = null);

    void PrepareCommand(
        DbCommand command,
        DbConnection connection,
        DbTransaction? transaction,
        CommandType commandType,
        string commandText,
        DbParameter[]? parameters);

    string MapProcedure(string canonicalName);

    Task<(bool Success, string Message)> InitializeDatabaseAsync(string connectionString);
}
