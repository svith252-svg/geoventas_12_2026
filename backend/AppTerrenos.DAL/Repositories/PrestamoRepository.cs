using System.Data;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Configuration;
using AppTerrenos.DAL.ApplicationBlocks;
using AppTerrenos.DAL.Interfaces;
using AppTerrenos.Entities;

namespace AppTerrenos.DAL.Repositories;

public class PrestamoRepository : IPrestamoRepository
{
    private readonly string _connectionString;
    private readonly IEmpresaContext _empresaContext;
    private static bool _tableEnsured = false;
    private static readonly object _lock = new();

    public PrestamoRepository(IConfiguration configuration, IEmpresaContext empresaContext)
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
            Console.WriteLine($"[AVISO EnsureTableExistsAsync Prestamos]: {ex.Message}");
        }
    }

    public async Task<IEnumerable<Prestamo>> ListarTodosAsync()
    {
        await EnsureTableExistsAsync();
        var lista = new List<Prestamo>();

        using var reader = await SqlHelper.ExecuteReaderAsync(
            _connectionString, 
            CommandType.StoredProcedure, 
            "dbo.sp_Prestamo_Listar", ConEmpresa());

        while (await reader.ReadAsync())
        {
            lista.Add(MapearPrestamo(reader));
        }

        return lista;
    }

    public async Task<Prestamo?> ObtenerPorIdAsync(int id)
    {
        await EnsureTableExistsAsync();

        var parameters = new[]
        {
            new SqlParameter("@Id", SqlDbType.Int) { Value = id }
        };

        using var reader = await SqlHelper.ExecuteReaderAsync(
            _connectionString, 
            CommandType.StoredProcedure, 
            "dbo.sp_Prestamo_ObtenerPorId",
            ConEmpresa(parameters));

        if (await reader.ReadAsync())
        {
            return MapearPrestamo(reader);
        }

        return null;
    }

    public async Task<int> CrearAsync(Prestamo prestamo)
    {
        await EnsureTableExistsAsync();

        var parameters = new[]
        {
            new SqlParameter("@Fecha", SqlDbType.DateTime2) { Value = prestamo.Fecha },
            new SqlParameter("@Concepto", SqlDbType.NVarChar, 250) { Value = prestamo.Concepto },
            new SqlParameter("@Monto", SqlDbType.Decimal) { Precision = 18, Scale = 2, Value = prestamo.Monto },
            new SqlParameter("@EsEfectivo", SqlDbType.Bit) { Value = prestamo.EsEfectivo },
            new SqlParameter("@EsTransferencia", SqlDbType.Bit) { Value = prestamo.EsTransferencia },
            new SqlParameter("@FechaTransferencia", SqlDbType.DateTime2) { Value = (object?)prestamo.FechaTransferencia ?? DBNull.Value },
            new SqlParameter("@EsCheque", SqlDbType.Bit) { Value = prestamo.EsCheque },
            new SqlParameter("@NumeroCheque", SqlDbType.NVarChar, 50) { Value = (object?)prestamo.NumeroCheque ?? DBNull.Value },
            new SqlParameter("@NumeroOperacion", SqlDbType.NVarChar, 50) { Value = (object?)prestamo.NumeroOperacion ?? DBNull.Value },
            new SqlParameter("@Observaciones", SqlDbType.NVarChar, 500) { Value = (object?)prestamo.Observaciones ?? DBNull.Value },
            new SqlParameter("@Activo", SqlDbType.Bit) { Value = prestamo.Activo },
            new SqlParameter("@UsuarioEmail", SqlDbType.NVarChar, 150) { Value = (object?)prestamo.UsuarioEmail ?? DBNull.Value },
            new SqlParameter("@Rol", SqlDbType.NVarChar, 50) { Value = (object?)prestamo.UsuarioRol ?? DBNull.Value }
        };

        var result = await SqlHelper.ExecuteScalarAsync(
            _connectionString, 
            CommandType.StoredProcedure, 
            "dbo.sp_Prestamo_Insertar",
            ConEmpresa(parameters));

        return Convert.ToInt32(result);
    }

    public async Task<bool> ActualizarAsync(Prestamo prestamo)
    {
        await EnsureTableExistsAsync();

        var parameters = new[]
        {
            new SqlParameter("@Id", SqlDbType.Int) { Value = prestamo.Id },
            new SqlParameter("@Fecha", SqlDbType.DateTime2) { Value = prestamo.Fecha },
            new SqlParameter("@Concepto", SqlDbType.NVarChar, 250) { Value = prestamo.Concepto },
            new SqlParameter("@Monto", SqlDbType.Decimal) { Precision = 18, Scale = 2, Value = prestamo.Monto },
            new SqlParameter("@EsEfectivo", SqlDbType.Bit) { Value = prestamo.EsEfectivo },
            new SqlParameter("@EsTransferencia", SqlDbType.Bit) { Value = prestamo.EsTransferencia },
            new SqlParameter("@FechaTransferencia", SqlDbType.DateTime2) { Value = (object?)prestamo.FechaTransferencia ?? DBNull.Value },
            new SqlParameter("@EsCheque", SqlDbType.Bit) { Value = prestamo.EsCheque },
            new SqlParameter("@NumeroCheque", SqlDbType.NVarChar, 50) { Value = (object?)prestamo.NumeroCheque ?? DBNull.Value },
            new SqlParameter("@NumeroOperacion", SqlDbType.NVarChar, 50) { Value = (object?)prestamo.NumeroOperacion ?? DBNull.Value },
            new SqlParameter("@Observaciones", SqlDbType.NVarChar, 500) { Value = (object?)prestamo.Observaciones ?? DBNull.Value },
            new SqlParameter("@Activo", SqlDbType.Bit) { Value = prestamo.Activo }
        };

        var filas = await SqlHelper.ExecuteNonQueryAsync(
            _connectionString, 
            CommandType.StoredProcedure, 
            "dbo.sp_Prestamo_Actualizar",
            ConEmpresa(parameters));

        return filas > 0;
    }

    public async Task<bool> EliminarAsync(int id)
    {
        await EnsureTableExistsAsync();

        var parameters = new[]
        {
            new SqlParameter("@Id", SqlDbType.Int) { Value = id }
        };

        var filas = await SqlHelper.ExecuteNonQueryAsync(
            _connectionString, 
            CommandType.StoredProcedure, 
            "dbo.sp_Prestamo_Eliminar",
            ConEmpresa(parameters));

        return filas > 0;
    }

    public async Task<bool> ToggleCanceladoAsync(int prestamoId, bool cancelado)
    {
        await EnsureTableExistsAsync();

        var parameters = new[]
        {
            new SqlParameter("@Id", SqlDbType.Int) { Value = prestamoId },
            new SqlParameter("@Cancelado", SqlDbType.Bit) { Value = cancelado }
        };

        var filas = await SqlHelper.ExecuteNonQueryAsync(
            _connectionString,
            CommandType.StoredProcedure,
            "dbo.sp_Prestamo_ToggleCancelado",
            ConEmpresa(parameters));

        return filas > 0;
    }

    public async Task<IEnumerable<PrestamoPago>> ListarPagosPorPrestamoIdAsync(int prestamoId)
    {
        await EnsureTableExistsAsync();
        var lista = new List<PrestamoPago>();

        var parameters = new[]
        {
            new SqlParameter("@PrestamoId", SqlDbType.Int) { Value = prestamoId }
        };

        using var reader = await SqlHelper.ExecuteReaderAsync(
            _connectionString,
            CommandType.StoredProcedure,
            "dbo.sp_PrestamoPago_ListarPorPrestamoId",
            ConEmpresa(parameters));

        while (await reader.ReadAsync())
        {
            lista.Add(new PrestamoPago
            {
                Id = Convert.ToInt32(reader["Id"]),
                PrestamoId = Convert.ToInt32(reader["PrestamoId"]),
                NumeroPago = HasColumn(reader, "NumeroPago") ? Convert.ToInt32(reader["NumeroPago"]) : 0,
                Fecha = Convert.ToDateTime(reader["Fecha"]),
                Monto = Convert.ToDecimal(reader["Monto"]),
                MetodoPago = reader["MetodoPago"].ToString() ?? "Efectivo",
                NumeroOperacion = reader["NumeroOperacion"] == DBNull.Value ? null : reader["NumeroOperacion"].ToString(),
                Observaciones = reader["Observaciones"] == DBNull.Value ? null : reader["Observaciones"].ToString(),
                FechaRegistro = Convert.ToDateTime(reader["FechaRegistro"]),
                Activo = Convert.ToBoolean(reader["Activo"])
            });
        }

        return lista;
    }

    public async Task<int> RegistrarPagoAsync(PrestamoPago pago)
    {
        await EnsureTableExistsAsync();

        var parameters = new[]
        {
            new SqlParameter("@PrestamoId", SqlDbType.Int) { Value = pago.PrestamoId },
            new SqlParameter("@Fecha", SqlDbType.DateTime2) { Value = pago.Fecha },
            new SqlParameter("@Monto", SqlDbType.Decimal) { Precision = 18, Scale = 2, Value = pago.Monto },
            new SqlParameter("@MetodoPago", SqlDbType.NVarChar, 50) { Value = pago.MetodoPago },
            new SqlParameter("@NumeroOperacion", SqlDbType.NVarChar, 50) { Value = (object?)pago.NumeroOperacion ?? DBNull.Value },
            new SqlParameter("@Observaciones", SqlDbType.NVarChar, 250) { Value = (object?)pago.Observaciones ?? DBNull.Value }
        };

        var result = await SqlHelper.ExecuteScalarAsync(
            _connectionString,
            CommandType.StoredProcedure,
            "dbo.sp_PrestamoPago_Insertar",
            ConEmpresa(parameters));

        return Convert.ToInt32(result);
    }

    public async Task<bool> EliminarPagoAsync(int pagoId)
    {
        await EnsureTableExistsAsync();

        var parameters = new[]
        {
            new SqlParameter("@Id", SqlDbType.Int) { Value = pagoId }
        };

        var filas = await SqlHelper.ExecuteNonQueryAsync(
            _connectionString,
            CommandType.StoredProcedure,
            "dbo.sp_PrestamoPago_Eliminar",
            ConEmpresa(parameters));

        return filas > 0;
    }

    private static bool HasColumn(IDataRecord reader, string columnName)
    {
        for (int i = 0; i < reader.FieldCount; i++)
        {
            if (reader.GetName(i).Equals(columnName, StringComparison.OrdinalIgnoreCase))
                return true;
        }
        return false;
    }

    private static Prestamo MapearPrestamo(IDataRecord record)
    {
        return new Prestamo
        {
            Id = Convert.ToInt32(record["Id"]),
            Fecha = Convert.ToDateTime(record["Fecha"]),
            Concepto = record["Concepto"].ToString() ?? string.Empty,
            Monto = Convert.ToDecimal(record["Monto"]),
            EsEfectivo = Convert.ToBoolean(record["EsEfectivo"]),
            EsTransferencia = Convert.ToBoolean(record["EsTransferencia"]),
            FechaTransferencia = record["FechaTransferencia"] == DBNull.Value ? null : Convert.ToDateTime(record["FechaTransferencia"]),
            EsCheque = Convert.ToBoolean(record["EsCheque"]),
            NumeroCheque = record["NumeroCheque"] == DBNull.Value ? null : record["NumeroCheque"].ToString(),
            NumeroOperacion = record["NumeroOperacion"] == DBNull.Value ? null : record["NumeroOperacion"].ToString(),
            Observaciones = record["Observaciones"] == DBNull.Value ? null : record["Observaciones"].ToString(),
            FechaRegistro = Convert.ToDateTime(record["FechaRegistro"]),
            Activo = Convert.ToBoolean(record["Activo"]),
            EmpresaId = HasColumn(record, "EmpresaId") && record["EmpresaId"] != DBNull.Value ? Convert.ToInt32(record["EmpresaId"]) : null,
            CajaId = HasColumn(record, "CajaId") && record["CajaId"] != DBNull.Value ? Convert.ToInt32(record["CajaId"]) : null,
            RegistradoPorCuentaId = HasColumn(record, "RegistradoPorCuentaId") && record["RegistradoPorCuentaId"] != DBNull.Value ? Convert.ToInt64(record["RegistradoPorCuentaId"]) : null,
            EmpresaNombre = HasColumn(record, "EmpresaNombre") && record["EmpresaNombre"] != DBNull.Value ? record["EmpresaNombre"].ToString() : null,
            Cancelado = HasColumn(record, "Cancelado") && record["Cancelado"] != DBNull.Value && Convert.ToBoolean(record["Cancelado"]),
            FechaCancelacion = HasColumn(record, "FechaCancelacion") && record["FechaCancelacion"] != DBNull.Value ? Convert.ToDateTime(record["FechaCancelacion"]) : null,
            CantidadPagos = HasColumn(record, "CantidadPagos") && record["CantidadPagos"] != DBNull.Value ? Convert.ToInt32(record["CantidadPagos"]) : 0,
            TotalAbonado = HasColumn(record, "TotalAbonado") && record["TotalAbonado"] != DBNull.Value ? Convert.ToDecimal(record["TotalAbonado"]) : 0m,
            SaldoPendiente = HasColumn(record, "SaldoPendiente") && record["SaldoPendiente"] != DBNull.Value ? Convert.ToDecimal(record["SaldoPendiente"]) : Convert.ToDecimal(record["Monto"]),
            UltimaFechaPago = HasColumn(record, "UltimaFechaPago") && record["UltimaFechaPago"] != DBNull.Value ? Convert.ToDateTime(record["UltimaFechaPago"]) : null
        };
    }
}
