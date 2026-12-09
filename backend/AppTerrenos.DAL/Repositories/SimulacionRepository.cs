using System;
using System.Collections.Generic;
using System.Data;
using System.Data.Common;
using System.Threading.Tasks;
using Microsoft.Extensions.Configuration;
using AppTerrenos.DAL.ApplicationBlocks;
using AppTerrenos.DAL.Interfaces;
using AppTerrenos.Entities;
using AppTerrenos.Entities.DTOs;

namespace AppTerrenos.DAL.Repositories;

public class SimulacionRepository : ISimulacionRepository
{
    private readonly string _connectionString;

    public SimulacionRepository(IConfiguration configuration)
    {
        _connectionString = configuration.GetConnectionString("DefaultConnection")
            ?? throw new InvalidOperationException("Cadena de conexión 'DefaultConnection' no encontrada.");
    }

    public async Task<IEnumerable<SimulacionCredito>> ListarAsync(FiltroSimulacionesDto? filtro = null)
    {
        var lista = new List<SimulacionCredito>();
        var parameters = new List<DbParameter>
        {
            SqlHelper.CreateParameter("@ProyectoId", (object?)filtro?.ProyectoId ?? DBNull.Value, DbType.String),
            SqlHelper.CreateParameter("@AsesorId", (object?)filtro?.AsesorId ?? DBNull.Value, DbType.String),
            SqlHelper.CreateParameter("@Manzana", (object?)filtro?.Manzana ?? DBNull.Value, DbType.String),
            SqlHelper.CreateParameter("@LoteNumero", (object?)filtro?.LoteNumero ?? DBNull.Value, DbType.String),
            SqlHelper.CreateParameter("@EmpresaId", (object?)filtro?.EmpresaId ?? 1, DbType.Int32)
        };

        using var reader = await SqlHelper.ExecuteReaderAsync(
            _connectionString,
            CommandType.StoredProcedure,
            "dbo.sp_Simulacion_Listar",
            parameters.ToArray());

        while (await reader.ReadAsync())
        {
            lista.Add(MapearSimulacion(reader, incluirCronograma: false));
        }

        return lista;
    }

    public async Task<SimulacionCredito?> ObtenerPorIdAsync(int id)
    {
        var param = SqlHelper.CreateParameter("@Id", id, DbType.Int32);

        using var reader = await SqlHelper.ExecuteReaderAsync(
            _connectionString,
            CommandType.StoredProcedure,
            "dbo.sp_Simulacion_ObtenerPorId",
            new[] { param });

        if (await reader.ReadAsync())
        {
            return MapearSimulacion(reader, incluirCronograma: true);
        }

        return null;
    }

    public async Task<(int Id, string Codigo)> GuardarAsync(SimulacionCredito s)
    {
        var parameters = new List<DbParameter>
        {
            SqlHelper.CreateParameter("@Codigo", string.IsNullOrWhiteSpace(s.Codigo) ? (object)DBNull.Value : s.Codigo, DbType.String),
            SqlHelper.CreateParameter("@ProyectoId", string.IsNullOrWhiteSpace(s.ProyectoId) ? (object)DBNull.Value : s.ProyectoId, DbType.String),
            SqlHelper.CreateParameter("@ProyectoTitulo", string.IsNullOrWhiteSpace(s.ProyectoTitulo) ? (object)DBNull.Value : s.ProyectoTitulo, DbType.String),
            SqlHelper.CreateParameter("@AsesorId", string.IsNullOrWhiteSpace(s.AsesorId) ? (object)DBNull.Value : s.AsesorId, DbType.String),
            SqlHelper.CreateParameter("@AsesorNombre", string.IsNullOrWhiteSpace(s.AsesorNombre) ? (object)DBNull.Value : s.AsesorNombre, DbType.String),
            SqlHelper.CreateParameter("@LoteId", string.IsNullOrWhiteSpace(s.LoteId) ? (object)DBNull.Value : s.LoteId, DbType.String),
            SqlHelper.CreateParameter("@Manzana", string.IsNullOrWhiteSpace(s.Manzana) ? (object)DBNull.Value : s.Manzana, DbType.String),
            SqlHelper.CreateParameter("@LoteNumero", string.IsNullOrWhiteSpace(s.LoteNumero) ? (object)DBNull.Value : s.LoteNumero, DbType.String),
            SqlHelper.CreateParameter("@ClienteNombre", string.IsNullOrWhiteSpace(s.ClienteNombre) ? (object)DBNull.Value : s.ClienteNombre, DbType.String),
            SqlHelper.CreateParameter("@ClienteDocumento", string.IsNullOrWhiteSpace(s.ClienteDocumento) ? (object)DBNull.Value : s.ClienteDocumento, DbType.String),
            SqlHelper.CreateParameter("@PrecioLote", s.PrecioLote, DbType.Decimal),
            SqlHelper.CreateParameter("@CuotaInicial", s.CuotaInicial, DbType.Decimal),
            SqlHelper.CreateParameter("@SaldoFinanciar", s.SaldoFinanciar, DbType.Decimal),
            SqlHelper.CreateParameter("@TasaInteresAnual", s.TasaInteresAnual, DbType.Decimal),
            SqlHelper.CreateParameter("@FechaPagoCuota", string.IsNullOrWhiteSpace(s.FechaPagoCuota) ? (object)DBNull.Value : s.FechaPagoCuota, DbType.String),
            SqlHelper.CreateParameter("@NumeroMeses", s.NumeroMeses, DbType.Int32),
            SqlHelper.CreateParameter("@FrecuenciaPago", string.IsNullOrWhiteSpace(s.FrecuenciaPago) ? "mensual" : s.FrecuenciaPago, DbType.String),
            SqlHelper.CreateParameter("@CuotaPeriodica", s.CuotaPeriodica, DbType.Decimal),
            SqlHelper.CreateParameter("@TotalCuotas", s.TotalCuotas, DbType.Int32),
            SqlHelper.CreateParameter("@TotalIntereses", s.TotalIntereses, DbType.Decimal),
            SqlHelper.CreateParameter("@TotalAmortizacion", s.TotalAmortizacion, DbType.Decimal),
            SqlHelper.CreateParameter("@TotalPagar", s.TotalPagar, DbType.Decimal),
            SqlHelper.CreateParameter("@CronogramaJson", string.IsNullOrWhiteSpace(s.CronogramaJson) ? (object)DBNull.Value : s.CronogramaJson, DbType.String),
            SqlHelper.CreateParameter("@Observaciones", string.IsNullOrWhiteSpace(s.Observaciones) ? (object)DBNull.Value : s.Observaciones, DbType.String),
            SqlHelper.CreateParameter("@UsuarioCreacion", string.IsNullOrWhiteSpace(s.UsuarioCreacion) ? (object)DBNull.Value : s.UsuarioCreacion, DbType.String),
            SqlHelper.CreateParameter("@EmpresaId", (object?)s.EmpresaId ?? 1, DbType.Int32)
        };

        using var reader = await SqlHelper.ExecuteReaderAsync(
            _connectionString,
            CommandType.StoredProcedure,
            "dbo.sp_Simulacion_Guardar",
            parameters.ToArray());

        if (await reader.ReadAsync())
        {
            int id = Convert.ToInt32(reader["Id"]);
            string codigo = reader["Codigo"]?.ToString() ?? string.Empty;
            return (id, codigo);
        }

        return (0, string.Empty);
    }

    public async Task<bool> EliminarAsync(int id)
    {
        var param = SqlHelper.CreateParameter("@Id", id, DbType.Int32);
        int rows = await SqlHelper.ExecuteNonQueryAsync(
            _connectionString,
            CommandType.StoredProcedure,
            "dbo.sp_Simulacion_Eliminar",
            new[] { param });

        return rows > 0;
    }

    private static SimulacionCredito MapearSimulacion(IDataRecord r, bool incluirCronograma)
    {
        var s = new SimulacionCredito
        {
            Id = Convert.ToInt32(r["Id"]),
            EmpresaId = r["EmpresaId"] == DBNull.Value ? 1 : Convert.ToInt32(r["EmpresaId"]),
            Codigo = r["Codigo"]?.ToString() ?? string.Empty,
            ProyectoId = r["ProyectoId"] == DBNull.Value ? null : r["ProyectoId"].ToString(),
            ProyectoTitulo = r["ProyectoTitulo"] == DBNull.Value ? null : r["ProyectoTitulo"].ToString(),
            AsesorId = r["AsesorId"] == DBNull.Value ? null : r["AsesorId"].ToString(),
            AsesorNombre = r["AsesorNombre"] == DBNull.Value ? null : r["AsesorNombre"].ToString(),
            LoteId = r["LoteId"] == DBNull.Value ? null : r["LoteId"].ToString(),
            Manzana = r["Manzana"] == DBNull.Value ? null : r["Manzana"].ToString(),
            LoteNumero = r["LoteNumero"] == DBNull.Value ? null : r["LoteNumero"].ToString(),
            ClienteNombre = r["ClienteNombre"] == DBNull.Value ? null : r["ClienteNombre"].ToString(),
            ClienteDocumento = r["ClienteDocumento"] == DBNull.Value ? null : r["ClienteDocumento"].ToString(),
            PrecioLote = Convert.ToDecimal(r["PrecioLote"]),
            CuotaInicial = Convert.ToDecimal(r["CuotaInicial"]),
            SaldoFinanciar = Convert.ToDecimal(r["SaldoFinanciar"]),
            TasaInteresAnual = Convert.ToDecimal(r["TasaInteresAnual"]),
            FechaPagoCuota = r["FechaPagoCuota"] == DBNull.Value ? null : r["FechaPagoCuota"].ToString(),
            NumeroMeses = Convert.ToInt32(r["NumeroMeses"]),
            FrecuenciaPago = r["FrecuenciaPago"]?.ToString() ?? "mensual",
            CuotaPeriodica = Convert.ToDecimal(r["CuotaPeriodica"]),
            TotalCuotas = Convert.ToInt32(r["TotalCuotas"]),
            TotalIntereses = Convert.ToDecimal(r["TotalIntereses"]),
            TotalAmortizacion = Convert.ToDecimal(r["TotalAmortizacion"]),
            TotalPagar = Convert.ToDecimal(r["TotalPagar"]),
            Observaciones = r["Observaciones"] == DBNull.Value ? null : r["Observaciones"].ToString(),
            UsuarioCreacion = r["UsuarioCreacion"] == DBNull.Value ? null : r["UsuarioCreacion"].ToString(),
            FechaCreacion = Convert.ToDateTime(r["FechaCreacion"]),
            Activo = Convert.ToBoolean(r["Activo"])
        };

        if (incluirCronograma)
        {
            s.CronogramaJson = r["CronogramaJson"] == DBNull.Value ? null : r["CronogramaJson"].ToString();
            s.TieneCronograma = !string.IsNullOrWhiteSpace(s.CronogramaJson);
        }
        else
        {
            try
            {
                s.TieneCronograma = Convert.ToInt32(r["TieneCronograma"]) == 1;
            }
            catch
            {
                s.TieneCronograma = false;
            }
        }

        return s;
    }
}
