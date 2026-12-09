using System.Data;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Configuration;
using AppTerrenos.DAL.ApplicationBlocks;
using AppTerrenos.DAL.Interfaces;
using AppTerrenos.Entities;

namespace AppTerrenos.DAL.Repositories;

public class AuditoriaRepository : IAuditoriaRepository
{
    private readonly string _connectionString;
    private readonly IEmpresaContext _empresaContext;
    private static bool _tableEnsured = false;
    private static readonly object _lock = new();

    public AuditoriaRepository(IConfiguration configuration, IEmpresaContext empresaContext)
    {
        _empresaContext = empresaContext;
        _connectionString = configuration.GetConnectionString("DefaultConnection")
            ?? throw new InvalidOperationException("Cadena de conexión 'DefaultConnection' no encontrada.");
    }

    public async Task EnsureTableExistsAsync()
    {
        if (_tableEnsured) return;

        try
        {
            await SqlHelper.ExecuteNonQueryAsync(_connectionString, CommandType.StoredProcedure, "dbo.sp_System_EnsureTables");
            lock (_lock)
            {
                _tableEnsured = true;
            }
        }
        catch (Exception ex)
        {
            Console.WriteLine($"[AVISO EnsureTableExistsAsync AuditoriaFinanciera]: {ex.Message}");
        }
    }

    public async Task RegistrarAsync(AuditoriaFinanciera auditoria)
    {
        await EnsureTableExistsAsync();

        var parameters = new SqlParameter[]
        {
            new SqlParameter("@Entidad", SqlDbType.NVarChar, 50) { Value = auditoria.Entidad },
            new SqlParameter("@EntidadId", SqlDbType.NVarChar, 50) { Value = auditoria.EntidadId },
            new SqlParameter("@Accion", SqlDbType.NVarChar, 50) { Value = auditoria.Accion },
            new SqlParameter("@Usuario", SqlDbType.NVarChar, 150) { Value = auditoria.Usuario },
            new SqlParameter("@Rol", SqlDbType.NVarChar, 50) { Value = auditoria.Rol },
            new SqlParameter("@IpAddress", SqlDbType.NVarChar, 50) { Value = (object?)auditoria.IpAddress ?? DBNull.Value },
            new SqlParameter("@ValoresAntesJson", SqlDbType.NVarChar, -1) { Value = (object?)auditoria.ValoresAntesJson ?? DBNull.Value },
            new SqlParameter("@ValoresDespuesJson", SqlDbType.NVarChar, -1) { Value = (object?)auditoria.ValoresDespuesJson ?? DBNull.Value },
            new SqlParameter("@Fecha", SqlDbType.DateTime2) { Value = auditoria.Fecha }
        };

        try
        {
            await SqlHelper.ExecuteNonQueryAsync(_connectionString, CommandType.StoredProcedure, "dbo.sp_Auditoria_Insertar", parameters);
        }
        catch (Exception ex)
        {
            Console.WriteLine($"[ERROR AuditoriaFinanciera]: {ex.Message}");
        }
    }

    public async Task<IEnumerable<AuditoriaFinanciera>> ListarPorEntidadAsync(string entidad, string entidadId)
    {
        await EnsureTableExistsAsync();
        var lista = new List<AuditoriaFinanciera>();

        var parameters = new SqlParameter[]
        {
            new SqlParameter("@Entidad", SqlDbType.NVarChar, 50) { Value = entidad },
            new SqlParameter("@EntidadId", SqlDbType.NVarChar, 50) { Value = entidadId },
            new SqlParameter("@EmpresaId", SqlDbType.Int) { Value = _empresaContext.EmpresaId }
        };

        try
        {
            using var reader = await SqlHelper.ExecuteReaderAsync(_connectionString, CommandType.StoredProcedure, "dbo.sp_Auditoria_Listar", parameters);
            while (await reader.ReadAsync())
            {
                lista.Add(new AuditoriaFinanciera
                {
                    Id = Convert.ToInt32(reader["Id"]),
                    Entidad = reader["Entidad"].ToString() ?? string.Empty,
                    EntidadId = reader["EntidadId"].ToString() ?? string.Empty,
                    Accion = reader["Accion"].ToString() ?? string.Empty,
                    Usuario = reader["Usuario"].ToString() ?? string.Empty,
                    Rol = reader["Rol"].ToString() ?? string.Empty,
                    IpAddress = reader["IpAddress"] != DBNull.Value ? reader["IpAddress"].ToString() : null,
                    ValoresAntesJson = reader["ValoresAntesJson"] != DBNull.Value ? reader["ValoresAntesJson"].ToString() : null,
                    ValoresDespuesJson = reader["ValoresDespuesJson"] != DBNull.Value ? reader["ValoresDespuesJson"].ToString() : null,
                    Fecha = Convert.ToDateTime(reader["Fecha"])
                });
            }
        }
        catch (Exception ex)
        {
            Console.WriteLine($"[ERROR ListarPorEntidadAsync]: {ex.Message}");
        }

        return lista;
    }
}
