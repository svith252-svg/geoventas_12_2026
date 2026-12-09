using System.Data;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Configuration;
using AppTerrenos.DAL.ApplicationBlocks;
using AppTerrenos.DAL.Interfaces;
using AppTerrenos.Entities;

namespace AppTerrenos.DAL.Repositories;

public class CajaRepository : ICajaRepository
{
    private readonly string _connectionString;
    private readonly IEmpresaContext _empresaContext;
    private static bool _tableEnsured = false;
    private static readonly object _lock = new();

    public CajaRepository(IConfiguration configuration, IEmpresaContext empresaContext)
    {
        _empresaContext = empresaContext;
        _connectionString = configuration.GetConnectionString("DefaultConnection")
            ?? throw new InvalidOperationException("Cadena de conexión 'DefaultConnection' no encontrada.");
    }

    private SqlParameter[] ConEmpresa(params SqlParameter[] parameters) =>
        [.. parameters, new SqlParameter("@EmpresaId", SqlDbType.Int) { Value = _empresaContext.EmpresaId }];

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
            Console.WriteLine($"[AVISO EnsureTableExistsAsync Cajas]: {ex.Message}");
        }
    }

    public async Task<IEnumerable<Caja>> ListarHistorialAsync()
    {
        await EnsureTableExistsAsync();
        var lista = new List<Caja>();

        using var reader = await SqlHelper.ExecuteReaderAsync(
            _connectionString,
            CommandType.StoredProcedure,
            "dbo.sp_Caja_ListarHistorial", ConEmpresa());

        while (await reader.ReadAsync())
        {
            lista.Add(MapearCaja(reader));
        }

        return lista;
    }

    public async Task<Caja?> ObtenerPorIdAsync(int id)
    {
        await EnsureTableExistsAsync();

        var parameters = new[]
        {
            new SqlParameter("@Id", SqlDbType.Int) { Value = id }
        };

        using var reader = await SqlHelper.ExecuteReaderAsync(
            _connectionString,
            CommandType.StoredProcedure,
            "dbo.sp_Caja_ObtenerPorId",
            ConEmpresa(parameters));

        if (await reader.ReadAsync())
        {
            return MapearCaja(reader);
        }

        return null;
    }

    public async Task<Caja?> ObtenerCajaAbiertaAsync()
    {
        await EnsureTableExistsAsync();

        using var reader = await SqlHelper.ExecuteReaderAsync(
            _connectionString,
            CommandType.StoredProcedure,
            "dbo.sp_Caja_ObtenerAbierta", ConEmpresa());

        if (await reader.ReadAsync())
        {
            return MapearCaja(reader);
        }

        return null;
    }

    public async Task<int> AbrirCajaAsync(Caja caja)
    {
        await EnsureTableExistsAsync();

        var parameters = new[]
        {
            new SqlParameter("@UsuarioApertura", SqlDbType.NVarChar, 100) { Value = caja.UsuarioApertura },
            new SqlParameter("@SaldoApertura", SqlDbType.Decimal) { Precision = 18, Scale = 2, Value = caja.SaldoApertura },
            new SqlParameter("@ObservacionesApertura", SqlDbType.NVarChar, 250) { Value = (object?)caja.ObservacionesApertura ?? DBNull.Value },
            new SqlParameter("@Rol", SqlDbType.NVarChar, 50) { Value = (object?)caja.UsuarioAperturaRol ?? DBNull.Value },
            new SqlParameter("@DesgloseApertura", SqlDbType.NVarChar, -1) { Value = (object?)caja.DesgloseApertura ?? DBNull.Value }
        };

        var result = await SqlHelper.ExecuteScalarAsync(
            _connectionString,
            CommandType.StoredProcedure,
            "dbo.sp_Caja_Abrir",
            ConEmpresa(parameters));

        return Convert.ToInt32(result);
    }

    public async Task<bool> CerrarCajaAsync(Caja caja)
    {
        await EnsureTableExistsAsync();

        var parameters = new[]
        {
            new SqlParameter("@Id", SqlDbType.Int) { Value = caja.Id },
            new SqlParameter("@FechaCierre", SqlDbType.DateTime2) { Value = caja.FechaCierre ?? DateTime.UtcNow },
            new SqlParameter("@UsuarioCierre", SqlDbType.NVarChar, 100) { Value = caja.UsuarioCierre },
            new SqlParameter("@EntradasContado", SqlDbType.Decimal) { Precision = 18, Scale = 2, Value = caja.EntradasContado },
            new SqlParameter("@SalidasContado", SqlDbType.Decimal) { Precision = 18, Scale = 2, Value = caja.SalidasContado },
            new SqlParameter("@EntradasResto", SqlDbType.Decimal) { Precision = 18, Scale = 2, Value = caja.EntradasResto },
            new SqlParameter("@SalidasResto", SqlDbType.Decimal) { Precision = 18, Scale = 2, Value = caja.SalidasResto },
            new SqlParameter("@SaldoCierre", SqlDbType.Decimal) { Precision = 18, Scale = 2, Value = caja.SaldoCierre },
            new SqlParameter("@Arqueo", SqlDbType.Decimal) { Precision = 18, Scale = 2, Value = caja.Arqueo },
            new SqlParameter("@Descuadre", SqlDbType.Decimal) { Precision = 18, Scale = 2, Value = caja.Descuadre },
            new SqlParameter("@Balance", SqlDbType.Decimal) { Precision = 18, Scale = 2, Value = caja.Balance },
            new SqlParameter("@ObservacionesCierre", SqlDbType.NVarChar, 500) { Value = (object?)caja.ObservacionesCierre ?? DBNull.Value },
            new SqlParameter("@DesgloseMonedas", SqlDbType.NVarChar, -1) { Value = (object?)caja.DesgloseMonedas ?? DBNull.Value },
            new SqlParameter("@Rol", SqlDbType.NVarChar, 50) { Value = (object?)caja.UsuarioCierreRol ?? DBNull.Value }
        };

        var result = await SqlHelper.ExecuteScalarAsync(
            _connectionString,
            CommandType.StoredProcedure,
            "dbo.sp_Caja_Cerrar",
            ConEmpresa(parameters));

        return result != null && result != DBNull.Value && Convert.ToInt32(result) > 0;
    }

    public async Task<bool> EliminarAsync(int id)
    {
        await EnsureTableExistsAsync();

        var parameters = new[]
        {
            new SqlParameter("@Id", SqlDbType.Int) { Value = id }
        };

        var result = await SqlHelper.ExecuteScalarAsync(
            _connectionString,
            CommandType.StoredProcedure,
            "dbo.sp_Caja_Eliminar",
            ConEmpresa(parameters));

        return result != null && result != DBNull.Value && Convert.ToInt32(result) > 0;
    }

    private static Caja MapearCaja(IDataRecord record)
    {
        bool hasActivo = false;
        for (int i = 0; i < record.FieldCount; i++)
        {
            if (record.GetName(i).Equals("Activo", StringComparison.OrdinalIgnoreCase))
            {
                hasActivo = true;
                break;
            }
        }

        return new Caja
        {
            Id = Convert.ToInt32(record["Id"]),
            FechaApertura = Convert.ToDateTime(record["FechaApertura"]),
            UsuarioApertura = record["UsuarioApertura"].ToString() ?? string.Empty,
            SaldoApertura = Convert.ToDecimal(record["SaldoApertura"]),
            ObservacionesApertura = record["ObservacionesApertura"] == DBNull.Value ? null : record["ObservacionesApertura"].ToString(),
            FechaCierre = record["FechaCierre"] == DBNull.Value ? null : Convert.ToDateTime(record["FechaCierre"]),
            UsuarioCierre = record["UsuarioCierre"] == DBNull.Value ? null : record["UsuarioCierre"].ToString(),
            EntradasContado = Convert.ToDecimal(record["EntradasContado"]),
            SalidasContado = Convert.ToDecimal(record["SalidasContado"]),
            EntradasResto = Convert.ToDecimal(record["EntradasResto"]),
            SalidasResto = Convert.ToDecimal(record["SalidasResto"]),
            SaldoCierre = Convert.ToDecimal(record["SaldoCierre"]),
            Arqueo = Convert.ToDecimal(record["Arqueo"]),
            Descuadre = Convert.ToDecimal(record["Descuadre"]),
            Balance = Convert.ToDecimal(record["Balance"]),
            ObservacionesCierre = record["ObservacionesCierre"] == DBNull.Value ? null : record["ObservacionesCierre"].ToString(),
            Estado = record["Estado"].ToString() ?? "Abierta",
            DesgloseMonedas = HasColumn(record, "DesgloseMonedas") && record["DesgloseMonedas"] != DBNull.Value ? record["DesgloseMonedas"].ToString() : null,
            DesgloseApertura = HasColumn(record, "DesgloseApertura") && record["DesgloseApertura"] != DBNull.Value ? record["DesgloseApertura"].ToString() : null,
            FechaRegistro = Convert.ToDateTime(record["FechaRegistro"]),
            Activo = !hasActivo || record["Activo"] == DBNull.Value || Convert.ToBoolean(record["Activo"]),
            EmpresaId = HasColumn(record, "EmpresaId") && record["EmpresaId"] != DBNull.Value ? Convert.ToInt32(record["EmpresaId"]) : null,
            UsuarioAperturaCuentaId = HasColumn(record, "UsuarioAperturaCuentaId") && record["UsuarioAperturaCuentaId"] != DBNull.Value ? Convert.ToInt64(record["UsuarioAperturaCuentaId"]) : null,
            UsuarioCierreCuentaId = HasColumn(record, "UsuarioCierreCuentaId") && record["UsuarioCierreCuentaId"] != DBNull.Value ? Convert.ToInt64(record["UsuarioCierreCuentaId"]) : null
        };
    }

    private static bool HasColumn(IDataRecord record, string name)
    {
        for (var index = 0; index < record.FieldCount; index++)
            if (string.Equals(record.GetName(index), name, StringComparison.OrdinalIgnoreCase)) return true;
        return false;
    }
}
