using System.Data;
using System.Data.Common;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Configuration;
using AppTerrenos.DAL.ApplicationBlocks;
using AppTerrenos.DAL.Interfaces;
using AppTerrenos.Entities;

namespace AppTerrenos.DAL.Repositories;

public class PagoRepository : IPagoRepository
{
    private readonly string _connectionString;
    private readonly IEmpresaContext _empresaContext;
    private static bool _tableEnsured = false;
    private static readonly object _lock = new();

    public PagoRepository(IConfiguration configuration, IEmpresaContext empresaContext)
    {
        _empresaContext = empresaContext;
        _connectionString = configuration.GetConnectionString("DefaultConnection") 
            ?? throw new InvalidOperationException("Cadena de conexión 'DefaultConnection' no encontrada.");
    }

    private async Task EnsurePagoExtensionsAsync()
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
            Console.WriteLine($"[AVISO EnsurePagoExtensionsAsync]: {ex.Message}");
        }
    }

    private static bool HasColumn(DbDataReader reader, string columnName)
    {
        for (int i = 0; i < reader.FieldCount; i++)
        {
            if (reader.GetName(i).Equals(columnName, StringComparison.OrdinalIgnoreCase))
                return true;
        }
        return false;
    }

    public async Task<IEnumerable<Pago>> ListarTodosAsync()
    {
        await EnsurePagoExtensionsAsync();
        var lista = new List<Pago>();

        using var reader = await SqlHelper.ExecuteReaderAsync(
            _connectionString, 
            CommandType.StoredProcedure, 
            "dbo.sp_Pago_Listar", new[] { new SqlParameter("@EmpresaId", SqlDbType.Int) { Value = _empresaContext.EmpresaId } });

        while (await reader.ReadAsync())
        {
            lista.Add(new Pago
            {
                Id = reader["Id"].ToString() ?? string.Empty,
                ClienteId = reader["ClienteId"].ToString() ?? string.Empty,
                ClienteNombre = HasColumn(reader, "ClientesNombres") && reader["ClientesNombres"] != DBNull.Value
                    ? reader["ClientesNombres"].ToString()
                    : null,
                ClientesIds = HasColumn(reader, "ClientesIds") && reader["ClientesIds"] != DBNull.Value ? reader["ClientesIds"].ToString() : null,
                ClientesNombres = HasColumn(reader, "ClientesNombres") && reader["ClientesNombres"] != DBNull.Value ? reader["ClientesNombres"].ToString() : null,
                AsesorId = HasColumn(reader, "AsesorId") && reader["AsesorId"] != DBNull.Value ? reader["AsesorId"].ToString() : null,
                AsesorNombre = HasColumn(reader, "AsesorNombre") && reader["AsesorNombre"] != DBNull.Value ? reader["AsesorNombre"].ToString() : null,
                ProyectoId = HasColumn(reader, "ProyectoId") && reader["ProyectoId"] != DBNull.Value ? reader["ProyectoId"].ToString() : null,
                ProyectoNombre = HasColumn(reader, "ProyectoNombre") && reader["ProyectoNombre"] != DBNull.Value ? reader["ProyectoNombre"].ToString() : null,
                ManzanaNombre = HasColumn(reader, "ManzanaNombre") && reader["ManzanaNombre"] != DBNull.Value ? reader["ManzanaNombre"].ToString() : null,
                NumeroLote = reader["NumeroLote"].ToString() ?? string.Empty,
                Monto = Convert.ToDecimal(reader["Monto"]),
                FechaPago = Convert.ToDateTime(reader["FechaPago"]),
                MetodoPago = reader["MetodoPago"].ToString() ?? string.Empty,
                Concepto = reader["Concepto"].ToString() ?? string.Empty,
                EmpresaId = Convert.ToInt32(reader["EmpresaId"]),
                NroOperacion = reader["NroOperacion"] != DBNull.Value ? reader["NroOperacion"].ToString() : null,
                NumeroRecibo = HasColumn(reader, "NumeroRecibo") && reader["NumeroRecibo"] != DBNull.Value ? Convert.ToInt32(reader["NumeroRecibo"]) : 1,
                Activo = !HasColumn(reader, "Activo") || reader["Activo"] == DBNull.Value || Convert.ToBoolean(reader["Activo"]),
                EsHistorico = HasColumn(reader, "EsHistorico") && reader["EsHistorico"] != DBNull.Value && Convert.ToBoolean(reader["EsHistorico"])
            });
        }

        return lista;
    }

    public async Task<bool> RegistrarAsync(Pago pago)
    {
        await EnsurePagoExtensionsAsync();

        var parameters = new SqlParameter[]
        {
            new SqlParameter("@EmpresaId", SqlDbType.Int) { Value = _empresaContext.EmpresaId },
            new SqlParameter("@Id", SqlDbType.VarChar, 20) { Value = pago.Id },
            new SqlParameter("@ClienteId", SqlDbType.VarChar, 20) { Value = pago.ClienteId },
            new SqlParameter("@NumeroLote", SqlDbType.NVarChar, 50) { Value = pago.NumeroLote },
            new SqlParameter("@Monto", SqlDbType.Decimal) { Value = pago.Monto, Precision = 12, Scale = 2 },
            new SqlParameter("@FechaPago", SqlDbType.DateTime2) { Value = pago.FechaPago == default ? DateTime.UtcNow : pago.FechaPago },
            new SqlParameter("@MetodoPago", SqlDbType.NVarChar, 50) { Value = pago.MetodoPago },
            new SqlParameter("@Concepto", SqlDbType.NVarChar, 100) { Value = pago.Concepto },
            new SqlParameter("@NroOperacion", SqlDbType.NVarChar, 50) { Value = (object?)pago.NroOperacion ?? DBNull.Value },
            new SqlParameter("@ClientesIds", SqlDbType.NVarChar, 500) { Value = (object?)pago.ClientesIds ?? DBNull.Value },
            new SqlParameter("@ClientesNombres", SqlDbType.NVarChar, 500) { Value = (object?)pago.ClientesNombres ?? DBNull.Value },
            new SqlParameter("@AsesorId", SqlDbType.VarChar, 50) { Value = (object?)pago.AsesorId ?? DBNull.Value },
            new SqlParameter("@AsesorNombre", SqlDbType.NVarChar, 150) { Value = (object?)pago.AsesorNombre ?? DBNull.Value },
            new SqlParameter("@ProyectoId", SqlDbType.VarChar, 20) { Value = (object?)pago.ProyectoId ?? DBNull.Value },
            new SqlParameter("@ProyectoNombre", SqlDbType.NVarChar, 150) { Value = (object?)pago.ProyectoNombre ?? DBNull.Value },
            new SqlParameter("@ManzanaNombre", SqlDbType.NVarChar, 50) { Value = (object?)pago.ManzanaNombre ?? DBNull.Value }
        };

        var resultado = await SqlHelper.ExecuteScalarAsync(
            _connectionString, 
            CommandType.StoredProcedure, 
            "dbo.sp_Pago_Registrar", 
            parameters);

        int nroRecibo = Convert.ToInt32(resultado);
        pago.NumeroRecibo = nroRecibo > 0 ? nroRecibo : 1;

        return nroRecibo > 0;
    }

    public async Task<Pago?> ObtenerPorIdAsync(string id)
    {
        await EnsurePagoExtensionsAsync();
        var sql = @"
        SELECT TOP 1 * FROM dbo.Pagos 
        WHERE Id = @Id AND (EmpresaId = @EmpresaId OR @EmpresaId = 0);";

        var parameters = new SqlParameter[]
        {
            new("@Id", SqlDbType.VarChar, 50) { Value = id },
            new("@EmpresaId", SqlDbType.Int) { Value = _empresaContext.EmpresaId }
        };

        using var reader = await SqlHelper.ExecuteReaderAsync(_connectionString, CommandType.Text, sql, parameters);
        if (await reader.ReadAsync())
        {
            return new Pago
            {
                Id = reader["Id"].ToString() ?? string.Empty,
                ClienteId = reader["ClienteId"].ToString() ?? string.Empty,
                ClienteNombre = HasColumn(reader, "ClientesNombres") && reader["ClientesNombres"] != DBNull.Value 
                    ? reader["ClientesNombres"].ToString() 
                    : null,
                ClientesIds = HasColumn(reader, "ClientesIds") && reader["ClientesIds"] != DBNull.Value ? reader["ClientesIds"].ToString() : null,
                ClientesNombres = HasColumn(reader, "ClientesNombres") && reader["ClientesNombres"] != DBNull.Value ? reader["ClientesNombres"].ToString() : null,
                AsesorId = HasColumn(reader, "AsesorId") && reader["AsesorId"] != DBNull.Value ? reader["AsesorId"].ToString() : null,
                AsesorNombre = HasColumn(reader, "AsesorNombre") && reader["AsesorNombre"] != DBNull.Value ? reader["AsesorNombre"].ToString() : null,
                ProyectoId = HasColumn(reader, "ProyectoId") && reader["ProyectoId"] != DBNull.Value ? reader["ProyectoId"].ToString() : null,
                ProyectoNombre = HasColumn(reader, "ProyectoNombre") && reader["ProyectoNombre"] != DBNull.Value ? reader["ProyectoNombre"].ToString() : null,
                ManzanaNombre = HasColumn(reader, "ManzanaNombre") && reader["ManzanaNombre"] != DBNull.Value ? reader["ManzanaNombre"].ToString() : null,
                NumeroLote = reader["NumeroLote"].ToString() ?? string.Empty,
                Monto = Convert.ToDecimal(reader["Monto"]),
                FechaPago = Convert.ToDateTime(reader["FechaPago"]),
                MetodoPago = reader["MetodoPago"].ToString() ?? string.Empty,
                Concepto = reader["Concepto"].ToString() ?? string.Empty,
                EmpresaId = reader["EmpresaId"] != DBNull.Value ? Convert.ToInt32(reader["EmpresaId"]) : 1,
                NroOperacion = reader["NroOperacion"] != DBNull.Value ? reader["NroOperacion"].ToString() : null,
                NumeroRecibo = HasColumn(reader, "NumeroRecibo") && reader["NumeroRecibo"] != DBNull.Value ? Convert.ToInt32(reader["NumeroRecibo"]) : 1,
                Activo = !HasColumn(reader, "Activo") || reader["Activo"] == DBNull.Value || Convert.ToBoolean(reader["Activo"]),
                EsHistorico = HasColumn(reader, "EsHistorico") && reader["EsHistorico"] != DBNull.Value && Convert.ToBoolean(reader["EsHistorico"])
            };
        }
        return null;
    }

    public async Task<bool> ActualizarAsync(Pago pago)
    {
        await EnsurePagoExtensionsAsync();
        var sql = @"
        UPDATE dbo.Pagos
        SET Monto = @Monto,
            FechaPago = @FechaPago,
            MetodoPago = @MetodoPago,
            Concepto = @Concepto,
            NroOperacion = @NroOperacion,
            ClienteId = @ClienteId,
            ClientesNombres = @ClientesNombres,
            AsesorId = @AsesorId,
            AsesorNombre = @AsesorNombre,
            ProyectoId = @ProyectoId,
            ProyectoNombre = @ProyectoNombre,
            ManzanaNombre = @ManzanaNombre,
            NumeroLote = @NumeroLote
        WHERE Id = @Id;";

        var parameters = new SqlParameter[]
        {
            new("@Id", SqlDbType.VarChar, 50) { Value = pago.Id },
            new("@Monto", SqlDbType.Decimal) { Value = pago.Monto, Precision = 12, Scale = 2 },
            new("@FechaPago", SqlDbType.DateTime2) { Value = pago.FechaPago == default ? DateTime.UtcNow : pago.FechaPago },
            new("@MetodoPago", SqlDbType.NVarChar, 50) { Value = pago.MetodoPago },
            new("@Concepto", SqlDbType.NVarChar, 100) { Value = pago.Concepto },
            new("@NroOperacion", SqlDbType.NVarChar, 50) { Value = (object?)pago.NroOperacion ?? DBNull.Value },
            new("@ClienteId", SqlDbType.VarChar, 20) { Value = pago.ClienteId },
            new("@ClientesNombres", SqlDbType.NVarChar, 500) { Value = (object?)pago.ClientesNombres ?? (object?)pago.ClienteNombre ?? DBNull.Value },
            new("@AsesorId", SqlDbType.VarChar, 50) { Value = (object?)pago.AsesorId ?? DBNull.Value },
            new("@AsesorNombre", SqlDbType.NVarChar, 150) { Value = (object?)pago.AsesorNombre ?? DBNull.Value },
            new("@ProyectoId", SqlDbType.VarChar, 20) { Value = (object?)pago.ProyectoId ?? DBNull.Value },
            new("@ProyectoNombre", SqlDbType.NVarChar, 150) { Value = (object?)pago.ProyectoNombre ?? DBNull.Value },
            new("@ManzanaNombre", SqlDbType.NVarChar, 50) { Value = (object?)pago.ManzanaNombre ?? DBNull.Value },
            new("@NumeroLote", SqlDbType.NVarChar, 50) { Value = pago.NumeroLote }
        };

        var filas = await SqlHelper.ExecuteNonQueryAsync(_connectionString, CommandType.Text, sql, parameters);
        return filas > 0;
    }
}
