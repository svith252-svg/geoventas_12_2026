using System.Data;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Configuration;
using AppTerrenos.DAL.ApplicationBlocks;
using AppTerrenos.DAL.Interfaces;
using AppTerrenos.Entities;

namespace AppTerrenos.DAL.Repositories;

public class EgresoRepository : IEgresoRepository
{
    private readonly string _connectionString;
    private readonly IEmpresaContext _empresaContext;
    private static bool _tableEnsured = false;
    private static readonly object _lock = new();

    public EgresoRepository(IConfiguration configuration, IEmpresaContext empresaContext)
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
            Console.WriteLine($"[AVISO EnsureTableExistsAsync Egresos]: {ex.Message}");
        }
    }

    private static bool HasColumn(System.Data.Common.DbDataReader reader, string columnName)
    {
        for (int i = 0; i < reader.FieldCount; i++)
        {
            if (reader.GetName(i).Equals(columnName, StringComparison.OrdinalIgnoreCase))
                return true;
        }
        return false;
    }

    public async Task<IEnumerable<Egreso>> ListarTodosAsync()
    {
        await EnsureTableExistsAsync();
        var lista = new List<Egreso>();

        using var reader = await SqlHelper.ExecuteReaderAsync(
            _connectionString, 
            CommandType.StoredProcedure, 
            "dbo.sp_Egreso_Listar", ConEmpresa());

        while (await reader.ReadAsync())
        {
            lista.Add(new Egreso
            {
                Id = Convert.ToInt32(reader["Id"]),
                Fecha = Convert.ToDateTime(reader["Fecha"]),
                Monto = Convert.ToDecimal(reader["Monto"]),
                Descripcion = reader["Descripcion"].ToString() ?? string.Empty,
                TipoPago = reader["TipoPago"].ToString() ?? "Efectivo",
                NumeroOperacion = reader["NumeroOperacion"] != DBNull.Value ? reader["NumeroOperacion"].ToString() : null,
                NombreReceptor = reader["NombreReceptor"].ToString() ?? string.Empty,
                DniReceptor = reader["DniReceptor"] != DBNull.Value ? reader["DniReceptor"].ToString() : null,
                CelularReceptor = reader["CelularReceptor"] != DBNull.Value ? reader["CelularReceptor"].ToString() : null,
                ComprobanteUrl = HasColumn(reader, "ComprobanteUrl") && reader["ComprobanteUrl"] != DBNull.Value ? reader["ComprobanteUrl"].ToString() : null,
                FechaRegistro = Convert.ToDateTime(reader["FechaRegistro"]),
                Activo = !HasColumn(reader, "Activo") || reader["Activo"] == DBNull.Value || Convert.ToBoolean(reader["Activo"]),
                EmpresaId = HasColumn(reader, "EmpresaId") && reader["EmpresaId"] != DBNull.Value ? Convert.ToInt32(reader["EmpresaId"]) : null,
                CajaId = HasColumn(reader, "CajaId") && reader["CajaId"] != DBNull.Value ? Convert.ToInt32(reader["CajaId"]) : null,
                RegistradoPorCuentaId = HasColumn(reader, "RegistradoPorCuentaId") && reader["RegistradoPorCuentaId"] != DBNull.Value ? Convert.ToInt64(reader["RegistradoPorCuentaId"]) : null
            });
        }

        return lista;
    }

    public async Task<Egreso?> ObtenerPorIdAsync(int id)
    {
        await EnsureTableExistsAsync();

        var parameters = new SqlParameter[]
        {
            new SqlParameter("@Id", SqlDbType.Int) { Value = id }
        };

        using var reader = await SqlHelper.ExecuteReaderAsync(
            _connectionString, 
            CommandType.StoredProcedure, 
            "dbo.sp_Egreso_ObtenerPorId",
            ConEmpresa(parameters));

        if (await reader.ReadAsync())
        {
            return new Egreso
            {
                Id = Convert.ToInt32(reader["Id"]),
                Fecha = Convert.ToDateTime(reader["Fecha"]),
                Monto = Convert.ToDecimal(reader["Monto"]),
                Descripcion = reader["Descripcion"].ToString() ?? string.Empty,
                TipoPago = reader["TipoPago"].ToString() ?? "Efectivo",
                NumeroOperacion = reader["NumeroOperacion"] != DBNull.Value ? reader["NumeroOperacion"].ToString() : null,
                NombreReceptor = reader["NombreReceptor"].ToString() ?? string.Empty,
                DniReceptor = reader["DniReceptor"] != DBNull.Value ? reader["DniReceptor"].ToString() : null,
                CelularReceptor = reader["CelularReceptor"] != DBNull.Value ? reader["CelularReceptor"].ToString() : null,
                ComprobanteUrl = HasColumn(reader, "ComprobanteUrl") && reader["ComprobanteUrl"] != DBNull.Value ? reader["ComprobanteUrl"].ToString() : null,
                FechaRegistro = Convert.ToDateTime(reader["FechaRegistro"]),
                Activo = !HasColumn(reader, "Activo") || reader["Activo"] == DBNull.Value || Convert.ToBoolean(reader["Activo"]),
                EmpresaId = HasColumn(reader, "EmpresaId") && reader["EmpresaId"] != DBNull.Value ? Convert.ToInt32(reader["EmpresaId"]) : null,
                CajaId = HasColumn(reader, "CajaId") && reader["CajaId"] != DBNull.Value ? Convert.ToInt32(reader["CajaId"]) : null,
                RegistradoPorCuentaId = HasColumn(reader, "RegistradoPorCuentaId") && reader["RegistradoPorCuentaId"] != DBNull.Value ? Convert.ToInt64(reader["RegistradoPorCuentaId"]) : null
            };
        }

        return null;
    }

    public async Task<int> CrearAsync(Egreso egreso)
    {
        await EnsureTableExistsAsync();

        var parameters = new SqlParameter[]
        {
            new SqlParameter("@Fecha", SqlDbType.DateTime2) { Value = egreso.Fecha },
            new SqlParameter("@Monto", SqlDbType.Decimal) { Precision = 18, Scale = 2, Value = egreso.Monto },
            new SqlParameter("@Descripcion", SqlDbType.NVarChar, 250) { Value = egreso.Descripcion.Trim() },
            new SqlParameter("@TipoPago", SqlDbType.NVarChar, 50) { Value = egreso.TipoPago.Trim() },
            new SqlParameter("@NumeroOperacion", SqlDbType.NVarChar, 50) { Value = (object?)egreso.NumeroOperacion?.Trim() ?? DBNull.Value },
            new SqlParameter("@NombreReceptor", SqlDbType.NVarChar, 150) { Value = egreso.NombreReceptor.Trim() },
            new SqlParameter("@DniReceptor", SqlDbType.NVarChar, 20) { Value = (object?)egreso.DniReceptor?.Trim() ?? DBNull.Value },
            new SqlParameter("@CelularReceptor", SqlDbType.NVarChar, 30) { Value = (object?)egreso.CelularReceptor?.Trim() ?? DBNull.Value },
            new SqlParameter("@ComprobanteUrl", SqlDbType.NVarChar, -1) { Value = (object?)egreso.ComprobanteUrl ?? DBNull.Value },
            new SqlParameter("@Activo", SqlDbType.Bit) { Value = 1 },
            new SqlParameter("@UsuarioEmail", SqlDbType.NVarChar, 150) { Value = (object?)egreso.UsuarioEmail ?? DBNull.Value },
            new SqlParameter("@Rol", SqlDbType.NVarChar, 50) { Value = (object?)egreso.UsuarioRol ?? DBNull.Value }
        };

        var newId = await SqlHelper.ExecuteScalarAsync(
            _connectionString, 
            CommandType.StoredProcedure, 
            "dbo.sp_Egreso_Insertar",
            ConEmpresa(parameters));

        return newId != null && int.TryParse(newId.ToString(), out int id) ? id : 0;
    }

    public async Task<bool> EliminarAsync(int id)
    {
        await EnsureTableExistsAsync();

        var parameters = new SqlParameter[]
        {
            new SqlParameter("@Id", SqlDbType.Int) { Value = id }
        };

        int rows = await SqlHelper.ExecuteNonQueryAsync(
            _connectionString, 
            CommandType.StoredProcedure, 
            "dbo.sp_Egreso_Eliminar",
            ConEmpresa(parameters));

        return rows > 0;
    }
}
