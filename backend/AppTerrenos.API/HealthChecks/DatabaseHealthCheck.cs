using System.Data;
using Microsoft.Extensions.Diagnostics.HealthChecks;
using AppTerrenos.DAL.ApplicationBlocks;
using AppTerrenos.DAL.Providers;

namespace AppTerrenos.API.HealthChecks;

public class DatabaseHealthCheck : IHealthCheck
{
    private readonly IConfiguration _configuration;

    public DatabaseHealthCheck(IConfiguration configuration)
    {
        _configuration = configuration;
    }

    public async Task<HealthCheckResult> CheckHealthAsync(HealthCheckContext context, CancellationToken cancellationToken = default)
    {
        string? connStr = _configuration.GetConnectionString("DefaultConnection");
        if (string.IsNullOrWhiteSpace(connStr))
        {
            return HealthCheckResult.Unhealthy("Cadena de conexión 'DefaultConnection' no configurada.");
        }

        try
        {
            var sw = System.Diagnostics.Stopwatch.StartNew();

            await using var conn = SqlHelper.ActiveProvider.CreateConnection(connStr);
            await conn.OpenAsync(cancellationToken);

            await using var cmd = conn.CreateCommand();
            if (SqlHelper.ActiveProvider.Engine == DatabaseEngine.SqlServer)
            {
                cmd.CommandText = "dbo.sp_Database_HealthCheck";
                cmd.CommandType = CommandType.StoredProcedure;
            }
            else
            {
                cmd.CommandText = "SELECT 1;";
                cmd.CommandType = CommandType.Text;
            }
            cmd.CommandTimeout = 5;

            var result = await cmd.ExecuteScalarAsync(cancellationToken);
            sw.Stop();

            var data = new Dictionary<string, object>
            {
                ["Engine"] = SqlHelper.ActiveProvider.Engine.ToString(),
                ["LatencyMs"] = sw.ElapsedMilliseconds,
                ["Database"] = conn.Database
            };

            return HealthCheckResult.Healthy($"Base de datos ({SqlHelper.ActiveProvider.Engine}) conectada y operativa.", data);
        }
        catch (Exception ex)
        {
            return HealthCheckResult.Unhealthy($"Error al conectar a la base de datos ({SqlHelper.ActiveProvider.Engine}): {ex.Message}", ex);
        }
    }
}
