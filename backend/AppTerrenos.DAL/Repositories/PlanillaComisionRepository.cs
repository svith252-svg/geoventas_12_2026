using System.Data;
using System.Data.Common;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Configuration;
using AppTerrenos.DAL.ApplicationBlocks;
using AppTerrenos.DAL.Interfaces;
using AppTerrenos.Entities;
using AppTerrenos.Entities.DTOs;

namespace AppTerrenos.DAL.Repositories;

public class PlanillaComisionRepository : IPlanillaComisionRepository
{
    private readonly string _connectionString;
    private static bool _tableEnsured = false;
    private static readonly object _lock = new();

    public PlanillaComisionRepository(IConfiguration configuration)
    {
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
            Console.WriteLine($"[AVISO EnsureTableExistsAsync PlanillaComisiones]: {ex.Message}");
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

    private static PlanillaComision MapPlanillaComision(DbDataReader reader)
    {
        return new PlanillaComision
        {
            Id = Convert.ToInt32(reader["Id"]),
            ProyectoId = reader["ProyectoId"].ToString() ?? string.Empty,
            ProyectoNombre = reader["ProyectoNombre"].ToString() ?? string.Empty,
            AsesorId = reader["AsesorId"].ToString() ?? string.Empty,
            AsesorNombre = reader["AsesorNombre"].ToString() ?? string.Empty,
            ClienteId = HasColumn(reader, "ClienteId") && reader["ClienteId"] != DBNull.Value ? reader["ClienteId"].ToString() : null,
            ClienteNombre = HasColumn(reader, "ClienteNombre") && reader["ClienteNombre"] != DBNull.Value ? reader["ClienteNombre"].ToString() : null,
            ManzanaId = HasColumn(reader, "ManzanaId") && reader["ManzanaId"] != DBNull.Value ? reader["ManzanaId"].ToString() : null,
            ManzanaNombre = HasColumn(reader, "ManzanaNombre") && reader["ManzanaNombre"] != DBNull.Value ? reader["ManzanaNombre"].ToString() : null,
            LoteId = HasColumn(reader, "LoteId") && reader["LoteId"] != DBNull.Value ? reader["LoteId"].ToString() : null,
            NumeroLote = HasColumn(reader, "NumeroLote") && reader["NumeroLote"] != DBNull.Value ? reader["NumeroLote"].ToString() : null,
            MontoLote = Convert.ToDecimal(reader["MontoLote"]),
            PorcentajeComision = Convert.ToDecimal(reader["PorcentajeComision"]),
            MontoComision = Convert.ToDecimal(reader["MontoComision"]),
            FechaVenta = Convert.ToDateTime(reader["FechaVenta"]),
            FechaPago = Convert.ToDateTime(reader["FechaPago"]),
            MetodoPago = reader["MetodoPago"].ToString() ?? "Transferencia",
            NroOperacion = HasColumn(reader, "NroOperacion") && reader["NroOperacion"] != DBNull.Value ? reader["NroOperacion"].ToString() : null,
            Estado = reader["Estado"].ToString() ?? "Pagado",
            Observaciones = HasColumn(reader, "Observaciones") && reader["Observaciones"] != DBNull.Value ? reader["Observaciones"].ToString() : null,
            UsuarioRegistro = HasColumn(reader, "UsuarioRegistro") && reader["UsuarioRegistro"] != DBNull.Value ? reader["UsuarioRegistro"].ToString() : null,
            FechaRegistro = Convert.ToDateTime(reader["FechaRegistro"]),
            Activo = !HasColumn(reader, "Activo") || reader["Activo"] == DBNull.Value || Convert.ToBoolean(reader["Activo"]),
            EmpresaId = HasColumn(reader, "EmpresaId") && reader["EmpresaId"] != DBNull.Value ? Convert.ToInt32(reader["EmpresaId"]) : null,
            EmpresaNombre = HasColumn(reader, "Empresa") && reader["Empresa"] != DBNull.Value ? reader["Empresa"].ToString() : (HasColumn(reader, "EmpresaNombre") && reader["EmpresaNombre"] != DBNull.Value ? reader["EmpresaNombre"].ToString() : null)
        };
    }
    public async Task<IEnumerable<PlanillaComision>> ListarTodosAsync(string? proyectoId = null, string? asesorId = null, string? estado = null)
    {
        await EnsureTableExistsAsync();
        var lista = new List<PlanillaComision>();

        var parameters = new DbParameter[]
        {
            new SqlParameter("@ProyectoId", SqlDbType.VarChar, 20) { Value = (object?)proyectoId ?? DBNull.Value },
            new SqlParameter("@AsesorId", SqlDbType.VarChar, 50) { Value = (object?)asesorId ?? DBNull.Value },
            new SqlParameter("@Estado", SqlDbType.NVarChar, 30) { Value = (object?)estado ?? DBNull.Value }
        };

        using var reader = await SqlHelper.ExecuteReaderAsync(
            _connectionString, 
            CommandType.StoredProcedure, 
            "dbo.sp_PlanillaComision_Listar", 
            parameters);

        while (await reader.ReadAsync())
        {
            lista.Add(MapPlanillaComision(reader));
        }

        return lista;
    }

    public async Task<PlanillaComision?> ObtenerPorIdAsync(int id)
    {
        await EnsureTableExistsAsync();

        var parameters = new DbParameter[]
        {
            new SqlParameter("@Id", SqlDbType.Int) { Value = id }
        };

        using var reader = await SqlHelper.ExecuteReaderAsync(
            _connectionString, 
            CommandType.StoredProcedure, 
            "dbo.sp_PlanillaComision_ObtenerPorId", 
            parameters);

        if (await reader.ReadAsync())
        {
            return MapPlanillaComision(reader);
        }

        return null;
    }

    public async Task<PlanillaComision> InsertarAsync(PlanillaComision item)
    {
        await EnsureTableExistsAsync();

        var parameters = new DbParameter[]
        {
            new SqlParameter("@ProyectoId", SqlDbType.VarChar, 20) { Value = item.ProyectoId },
            new SqlParameter("@ProyectoNombre", SqlDbType.NVarChar, 150) { Value = item.ProyectoNombre },
            new SqlParameter("@AsesorId", SqlDbType.VarChar, 50) { Value = item.AsesorId },
            new SqlParameter("@AsesorNombre", SqlDbType.NVarChar, 150) { Value = item.AsesorNombre },
            new SqlParameter("@ClienteId", SqlDbType.VarChar, 50) { Value = (object?)item.ClienteId ?? DBNull.Value },
            new SqlParameter("@ClienteNombre", SqlDbType.NVarChar, 250) { Value = (object?)item.ClienteNombre ?? DBNull.Value },
            new SqlParameter("@ManzanaId", SqlDbType.VarChar, 20) { Value = (object?)item.ManzanaId ?? DBNull.Value },
            new SqlParameter("@ManzanaNombre", SqlDbType.NVarChar, 100) { Value = (object?)item.ManzanaNombre ?? DBNull.Value },
            new SqlParameter("@LoteId", SqlDbType.VarChar, 20) { Value = (object?)item.LoteId ?? DBNull.Value },
            new SqlParameter("@NumeroLote", SqlDbType.NVarChar, 50) { Value = (object?)item.NumeroLote ?? DBNull.Value },
            new SqlParameter("@MontoLote", SqlDbType.Decimal) { Value = item.MontoLote, Precision = 18, Scale = 2 },
            new SqlParameter("@PorcentajeComision", SqlDbType.Decimal) { Value = item.PorcentajeComision, Precision = 6, Scale = 2 },
            new SqlParameter("@MontoComision", SqlDbType.Decimal) { Value = item.MontoComision, Precision = 18, Scale = 2 },
            new SqlParameter("@FechaVenta", SqlDbType.DateTime2) { Value = item.FechaVenta },
            new SqlParameter("@FechaPago", SqlDbType.DateTime2) { Value = item.FechaPago },
            new SqlParameter("@MetodoPago", SqlDbType.NVarChar, 50) { Value = item.MetodoPago },
            new SqlParameter("@NroOperacion", SqlDbType.NVarChar, 50) { Value = (object?)item.NroOperacion ?? DBNull.Value },
            new SqlParameter("@Estado", SqlDbType.NVarChar, 30) { Value = item.Estado },
            new SqlParameter("@Observaciones", SqlDbType.NVarChar, 500) { Value = (object?)item.Observaciones ?? DBNull.Value },
            new SqlParameter("@UsuarioRegistro", SqlDbType.NVarChar, 100) { Value = (object?)item.UsuarioRegistro ?? DBNull.Value },
            new SqlParameter("@EmpresaId", SqlDbType.Int) { Value = (object?)item.EmpresaId ?? DBNull.Value },
            new SqlParameter("@Empresa", SqlDbType.NVarChar, 150) { Value = (object?)item.EmpresaNombre ?? DBNull.Value }
        };

        var newId = Convert.ToInt32(await SqlHelper.ExecuteScalarAsync(
            _connectionString, 
            CommandType.StoredProcedure, 
            "dbo.sp_PlanillaComision_Insertar", 
            parameters));

        item.Id = newId;
        return item;
    }

    public async Task<bool> ActualizarAsync(PlanillaComision item)
    {
        await EnsureTableExistsAsync();

        var parameters = new DbParameter[]
        {
            new SqlParameter("@Id", SqlDbType.Int) { Value = item.Id },
            new SqlParameter("@ProyectoId", SqlDbType.VarChar, 20) { Value = item.ProyectoId },
            new SqlParameter("@ProyectoNombre", SqlDbType.NVarChar, 150) { Value = item.ProyectoNombre },
            new SqlParameter("@AsesorId", SqlDbType.VarChar, 50) { Value = item.AsesorId },
            new SqlParameter("@AsesorNombre", SqlDbType.NVarChar, 150) { Value = item.AsesorNombre },
            new SqlParameter("@ClienteId", SqlDbType.VarChar, 50) { Value = (object?)item.ClienteId ?? DBNull.Value },
            new SqlParameter("@ClienteNombre", SqlDbType.NVarChar, 250) { Value = (object?)item.ClienteNombre ?? DBNull.Value },
            new SqlParameter("@ManzanaId", SqlDbType.VarChar, 20) { Value = (object?)item.ManzanaId ?? DBNull.Value },
            new SqlParameter("@ManzanaNombre", SqlDbType.NVarChar, 100) { Value = (object?)item.ManzanaNombre ?? DBNull.Value },
            new SqlParameter("@LoteId", SqlDbType.VarChar, 20) { Value = (object?)item.LoteId ?? DBNull.Value },
            new SqlParameter("@NumeroLote", SqlDbType.NVarChar, 50) { Value = (object?)item.NumeroLote ?? DBNull.Value },
            new SqlParameter("@MontoLote", SqlDbType.Decimal) { Value = item.MontoLote, Precision = 18, Scale = 2 },
            new SqlParameter("@PorcentajeComision", SqlDbType.Decimal) { Value = item.PorcentajeComision, Precision = 6, Scale = 2 },
            new SqlParameter("@MontoComision", SqlDbType.Decimal) { Value = item.MontoComision, Precision = 18, Scale = 2 },
            new SqlParameter("@FechaVenta", SqlDbType.DateTime2) { Value = item.FechaVenta },
            new SqlParameter("@FechaPago", SqlDbType.DateTime2) { Value = item.FechaPago },
            new SqlParameter("@MetodoPago", SqlDbType.NVarChar, 50) { Value = item.MetodoPago },
            new SqlParameter("@NroOperacion", SqlDbType.NVarChar, 50) { Value = (object?)item.NroOperacion ?? DBNull.Value },
            new SqlParameter("@Estado", SqlDbType.NVarChar, 30) { Value = item.Estado },
            new SqlParameter("@Observaciones", SqlDbType.NVarChar, 500) { Value = (object?)item.Observaciones ?? DBNull.Value }
        };

        var affected = await SqlHelper.ExecuteNonQueryAsync(
            _connectionString, 
            CommandType.StoredProcedure, 
            "dbo.sp_PlanillaComision_Actualizar", 
            parameters);

        return affected > 0;
    }

    public async Task<bool> EliminarLogicoAsync(int id, string? usuarioElimino = null)
    {
        await EnsureTableExistsAsync();

        var parameters = new DbParameter[]
        {
            new SqlParameter("@Id", SqlDbType.Int) { Value = id }
        };

        var affected = await SqlHelper.ExecuteNonQueryAsync(
            _connectionString, 
            CommandType.StoredProcedure, 
            "dbo.sp_PlanillaComision_Eliminar", 
            parameters);

        return affected > 0;
    }

    public async Task<PlanillaComisionResumenDto> ObtenerResumenAsync()
    {
        await EnsureTableExistsAsync();

        var parameters = new DbParameter[]
        {
            new SqlParameter("@ProyectoId", SqlDbType.VarChar, 20) { Value = DBNull.Value },
            new SqlParameter("@AsesorId", SqlDbType.VarChar, 50) { Value = DBNull.Value }
        };

        using var reader = await SqlHelper.ExecuteReaderAsync(
            _connectionString, 
            CommandType.StoredProcedure, 
            "dbo.sp_PlanillaComision_Resumen", 
            parameters);

        if (await reader.ReadAsync())
        {
            return new PlanillaComisionResumenDto
            {
                TotalComisionesPagadas = Convert.ToDecimal(reader["TotalComisionesPagadas"]),
                TotalComisionesPendientes = Convert.ToDecimal(reader["TotalComisionesPendientes"]),
                TotalMontoVentasLotes = Convert.ToDecimal(reader["TotalMontoVentasLotes"]),
                TotalRegistros = Convert.ToInt32(reader["TotalRegistros"]),
                TotalAsesoresBeneficiados = Convert.ToInt32(reader["TotalAsesoresBeneficiados"])
            };
        }

        return new PlanillaComisionResumenDto();
    }
}

