// =================================================================================
// Microsoft Data Access Application Block for .NET
// Implementación adaptada para .NET 8 / Microsoft.Data.SqlClient
// =================================================================================

using System.Collections;
using System.Data;
using Microsoft.Data.SqlClient;

namespace AppTerrenos.DAL.ApplicationBlocks;

/// <summary>
/// Provee funciones para descubrir y almacenar en caché los parámetros de Stored Procedures
/// según la especificación de Microsoft Data Access Application Block.
/// </summary>
public sealed class SqlHelperParameterCache
{
    private static readonly Hashtable ParamCache = Hashtable.Synchronized(new Hashtable());

    private SqlHelperParameterCache() { }

    private static SqlParameter[] DiscoverSpParameterSet(SqlConnection connection, string spName, bool includeReturnValueParameter)
    {
        if (connection == null) throw new ArgumentNullException(nameof(connection));
        if (string.IsNullOrEmpty(spName)) throw new ArgumentNullException(nameof(spName));

        using var cmd = new SqlCommand(spName, connection) { CommandType = CommandType.StoredProcedure };
        
        bool mustCloseConnection = false;
        if (connection.State != ConnectionState.Open)
        {
            connection.Open();
            mustCloseConnection = true;
        }

        try
        {
            SqlCommandBuilder.DeriveParameters(cmd);
        }
        finally
        {
            if (mustCloseConnection)
            {
                connection.Close();
            }
        }

        if (!includeReturnValueParameter && cmd.Parameters.Count > 0 && cmd.Parameters[0].Direction == ParameterDirection.ReturnValue)
        {
            cmd.Parameters.RemoveAt(0);
        }

        var discoveredParameters = new SqlParameter[cmd.Parameters.Count];
        cmd.Parameters.CopyTo(discoveredParameters, 0);

        foreach (SqlParameter discoveredParameter in discoveredParameters)
        {
            discoveredParameter.Value = DBNull.Value;
        }

        return discoveredParameters;
    }

    private static SqlParameter[] CloneParameters(SqlParameter[] originalParameters)
    {
        var clonedParameters = new SqlParameter[originalParameters.Length];

        for (int i = 0, j = originalParameters.Length; i < j; i++)
        {
            clonedParameters[i] = (SqlParameter)((ICloneable)originalParameters[i]).Clone();
        }

        return clonedParameters;
    }

    public static void CacheParameterSet(string connectionString, string commandText, params SqlParameter[] commandParameters)
    {
        if (string.IsNullOrEmpty(connectionString)) throw new ArgumentNullException(nameof(connectionString));
        if (string.IsNullOrEmpty(commandText)) throw new ArgumentNullException(nameof(commandText));

        string hashKey = connectionString + ":" + commandText;
        ParamCache[hashKey] = commandParameters;
    }

    public static SqlParameter[]? GetCachedParameterSet(string connectionString, string commandText)
    {
        if (string.IsNullOrEmpty(connectionString)) throw new ArgumentNullException(nameof(connectionString));
        if (string.IsNullOrEmpty(commandText)) throw new ArgumentNullException(nameof(commandText));

        string hashKey = connectionString + ":" + commandText;
        var cachedParameters = (SqlParameter[]?)ParamCache[hashKey];

        if (cachedParameters == null)
        {
            return null;
        }

        return CloneParameters(cachedParameters);
    }

    public static SqlParameter[] GetSpParameterSet(string connectionString, string spName)
    {
        return GetSpParameterSet(connectionString, spName, false);
    }

    public static SqlParameter[] GetSpParameterSet(string connectionString, string spName, bool includeReturnValueParameter)
    {
        if (string.IsNullOrEmpty(connectionString)) throw new ArgumentNullException(nameof(connectionString));
        if (string.IsNullOrEmpty(spName)) throw new ArgumentNullException(nameof(spName));

        using var connection = new SqlConnection(connectionString);
        return GetSpParameterSet(connection, spName, includeReturnValueParameter);
    }

    public static SqlParameter[] GetSpParameterSet(SqlConnection connection, string spName)
    {
        return GetSpParameterSet(connection, spName, false);
    }

    public static SqlParameter[] GetSpParameterSet(SqlConnection connection, string spName, bool includeReturnValueParameter)
    {
        if (connection == null) throw new ArgumentNullException(nameof(connection));
        if (string.IsNullOrEmpty(spName)) throw new ArgumentNullException(nameof(spName));

        string hashKey = connection.ConnectionString + ":" + spName + (includeReturnValueParameter ? ":include ReturnValue Parameter" : "");

        var cachedParameters = (SqlParameter[]?)ParamCache[hashKey];

        if (cachedParameters == null)
        {
            SqlParameter[] spParameters = DiscoverSpParameterSet(connection, spName, includeReturnValueParameter);
            ParamCache[hashKey] = spParameters;
            cachedParameters = spParameters;
        }

        return CloneParameters(cachedParameters);
    }
}
