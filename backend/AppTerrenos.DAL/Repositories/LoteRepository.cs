using System.Data;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Configuration;
using AppTerrenos.DAL.ApplicationBlocks;
using AppTerrenos.DAL.Interfaces;
using AppTerrenos.Entities;

namespace AppTerrenos.DAL.Repositories;

public class LoteRepository : ILoteRepository
{
    private readonly string _connectionString;

    public LoteRepository(IConfiguration configuration)
    {
        _connectionString = configuration.GetConnectionString("DefaultConnection") 
            ?? throw new InvalidOperationException("Cadena de conexión 'DefaultConnection' no encontrada.");
    }

    public async Task<IEnumerable<Lote>> ListarPorProyectoAsync(string proyectoId)
    {
        var lista = new List<Lote>();
        var parameters = new SqlParameter[]
        {
            new SqlParameter("@ProyectoId", SqlDbType.VarChar, 20) { Value = proyectoId }
        };

        using var reader = await SqlHelper.ExecuteReaderAsync(
            _connectionString, 
            CommandType.StoredProcedure, 
            "dbo.sp_Lote_ListarPorProyecto", 
            parameters);

        while (await reader.ReadAsync())
        {
            lista.Add(new Lote
            {
                Id = reader["Id"].ToString() ?? string.Empty,
                ProyectoId = reader["ProyectoId"].ToString() ?? string.Empty,
                ManzanaId = reader["ManzanaId"].ToString() ?? string.Empty,
                NombreManzana = reader["NombreManzana"] != DBNull.Value ? reader["NombreManzana"].ToString() : null,
                Numero = reader["Numero"].ToString() ?? string.Empty,
                Area = Convert.ToDecimal(reader["Area"]),
                Precio = Convert.ToDecimal(reader["Precio"]),
                Estado = reader["Estado"].ToString() ?? "Disponible",
                CoordX = Convert.ToInt32(reader["CoordX"]),
                CoordY = Convert.ToInt32(reader["CoordY"]),
                Agua = Convert.ToBoolean(reader["Agua"]),
                Luz = Convert.ToBoolean(reader["Luz"]),
                Desague = Convert.ToBoolean(reader["Desague"]),
                Internet = Convert.ToBoolean(reader["Internet"]),
                FechaRegistro = Convert.ToDateTime(reader["FechaRegistro"]),
                EmpresaId = reader["EmpresaId"] != DBNull.Value ? Convert.ToInt32(reader["EmpresaId"]) : null,
                EmpresaNombre = reader["Empresa"] != DBNull.Value ? reader["Empresa"].ToString() : null,
                Empresa = reader["Empresa"] != DBNull.Value ? reader["Empresa"].ToString() : null
            });
        }

        await GeometriaLotesPlano.CompletarAsync(lista, _connectionString);
        return lista;
    }

    public async Task<Lote?> ObtenerPorIdAsync(string id)
    {
        var parameters = new SqlParameter[]
        {
            new SqlParameter("@Id", SqlDbType.VarChar, 20) { Value = id }
        };

        using var reader = await SqlHelper.ExecuteReaderAsync(
            _connectionString, 
            CommandType.StoredProcedure, 
            "dbo.sp_Lote_ObtenerPorId", 
            parameters);

        if (await reader.ReadAsync())
        {
            var lote = new Lote
            {
                Id = reader["Id"].ToString() ?? string.Empty,
                ProyectoId = reader["ProyectoId"].ToString() ?? string.Empty,
                ManzanaId = reader["ManzanaId"].ToString() ?? string.Empty,
                NombreManzana = reader["NombreManzana"] != DBNull.Value ? reader["NombreManzana"].ToString() : null,
                Numero = reader["Numero"].ToString() ?? string.Empty,
                Area = Convert.ToDecimal(reader["Area"]),
                Precio = Convert.ToDecimal(reader["Precio"]),
                Estado = reader["Estado"].ToString() ?? "Disponible",
                CoordX = Convert.ToInt32(reader["CoordX"]),
                CoordY = Convert.ToInt32(reader["CoordY"]),
                Agua = Convert.ToBoolean(reader["Agua"]),
                Luz = Convert.ToBoolean(reader["Luz"]),
                Desague = Convert.ToBoolean(reader["Desague"]),
                Internet = Convert.ToBoolean(reader["Internet"]),
                FechaRegistro = Convert.ToDateTime(reader["FechaRegistro"]),
                EmpresaId = reader["EmpresaId"] != DBNull.Value ? Convert.ToInt32(reader["EmpresaId"]) : null,
                EmpresaNombre = reader["Empresa"] != DBNull.Value ? reader["Empresa"].ToString() : null,
                Empresa = reader["Empresa"] != DBNull.Value ? reader["Empresa"].ToString() : null
            };
            await GeometriaLotesPlano.CompletarAsync(new[] { lote }, _connectionString);
            return lote;
        }

        return null;
    }

    public async Task<bool> InsertarAsync(Lote lote)
    {
        if (lote.Area <= 0) lote.Area = 120.00m;
        if (lote.Precio <= 5000.00m) lote.Precio = Math.Max(25000.00m, lote.Area * 380.00m);

        var parameters = new SqlParameter[]
        {
            new SqlParameter("@Id", SqlDbType.VarChar, 20) { Value = lote.Id },
            new SqlParameter("@ProyectoId", SqlDbType.VarChar, 20) { Value = lote.ProyectoId },
            new SqlParameter("@ManzanaId", SqlDbType.VarChar, 20) { Value = lote.ManzanaId },
            new SqlParameter("@Numero", SqlDbType.NVarChar, 20) { Value = lote.Numero },
            new SqlParameter("@Area", SqlDbType.Decimal) { Value = lote.Area, Precision = 10, Scale = 2 },
            new SqlParameter("@Precio", SqlDbType.Decimal) { Value = lote.Precio, Precision = 12, Scale = 2 },
            new SqlParameter("@Estado", SqlDbType.NVarChar, 30) { Value = lote.Estado },
            new SqlParameter("@CoordX", SqlDbType.Int) { Value = lote.CoordX },
            new SqlParameter("@CoordY", SqlDbType.Int) { Value = lote.CoordY },
            new SqlParameter("@Agua", SqlDbType.Bit) { Value = lote.Agua },
            new SqlParameter("@Luz", SqlDbType.Bit) { Value = lote.Luz },
            new SqlParameter("@Desague", SqlDbType.Bit) { Value = lote.Desague },
            new SqlParameter("@Internet", SqlDbType.Bit) { Value = lote.Internet },
            new SqlParameter("@EmpresaId", SqlDbType.Int) { Value = (object?)lote.EmpresaId ?? DBNull.Value },
            new SqlParameter("@Empresa", SqlDbType.NVarChar, 150) { Value = (object?)lote.EmpresaNombre ?? (object?)lote.Empresa ?? DBNull.Value }
        };

        int filas = await SqlHelper.ExecuteNonQueryAsync(
            _connectionString, 
            CommandType.StoredProcedure, 
            "dbo.sp_Lote_Insertar", 
            parameters);

        return filas != 0;
    }

    public async Task<bool> ActualizarAsync(Lote lote)
    {
        if (lote.Area <= 0) lote.Area = 120.00m;
        if (lote.Precio <= 5000.00m) lote.Precio = Math.Max(25000.00m, lote.Area * 380.00m);

        var identity = DatabaseRequestContext.Current;
        var parameters = new SqlParameter[]
        {
            new SqlParameter("@Id", SqlDbType.VarChar, 20) { Value = lote.Id },
            new SqlParameter("@Numero", SqlDbType.NVarChar, 20) { Value = lote.Numero },
            new SqlParameter("@Area", SqlDbType.Decimal) { Value = lote.Area, Precision = 10, Scale = 2 },
            new SqlParameter("@Precio", SqlDbType.Decimal) { Value = lote.Precio, Precision = 12, Scale = 2 },
            new SqlParameter("@Agua", SqlDbType.Bit) { Value = lote.Agua },
            new SqlParameter("@Luz", SqlDbType.Bit) { Value = lote.Luz },
            new SqlParameter("@Desague", SqlDbType.Bit) { Value = lote.Desague },
            new SqlParameter("@Internet", SqlDbType.Bit) { Value = lote.Internet },
            new SqlParameter("@ManzanaId", SqlDbType.VarChar, 20) { Value = (object?)lote.ManzanaId ?? DBNull.Value },
            new SqlParameter("@CoordX", SqlDbType.Int) { Value = (int)lote.CoordX },
            new SqlParameter("@CoordY", SqlDbType.Int) { Value = (int)lote.CoordY },
            new SqlParameter("@EmpresaId", SqlDbType.Int) { Value = (object?)lote.EmpresaId ?? (object?)identity?.EmpresaId ?? DBNull.Value },
            new SqlParameter("@Empresa", SqlDbType.NVarChar, 150) { Value = (object?)lote.EmpresaNombre ?? (object?)lote.Empresa ?? DBNull.Value },
            new SqlParameter("@Estado", SqlDbType.NVarChar, 30) { Value = (object?)lote.Estado ?? DBNull.Value },
            new SqlParameter("@Usuario", SqlDbType.NVarChar, 150) { Value = (object?)identity?.Usuario ?? DBNull.Value },
            new SqlParameter("@Rol", SqlDbType.NVarChar, 50) { Value = (object?)identity?.Rol ?? DBNull.Value }
        };

        int filas = await SqlHelper.ExecuteNonQueryAsync(
            _connectionString, 
            CommandType.StoredProcedure, 
            "dbo.sp_Lote_Actualizar", 
            parameters);

        return filas != 0;
    }

    public async Task<bool> ActualizarEstadoAsync(string id, string nuevoEstado)
    {
        var identity = DatabaseRequestContext.Current;
        var parameters = new SqlParameter[]
        {
            new SqlParameter("@Id", SqlDbType.VarChar, 20) { Value = id },
            new SqlParameter("@NuevoEstado", SqlDbType.NVarChar, 30) { Value = nuevoEstado },
            new SqlParameter("@Usuario", SqlDbType.NVarChar, 150) { Value = (object?)identity?.Usuario ?? DBNull.Value },
            new SqlParameter("@Rol", SqlDbType.NVarChar, 50) { Value = (object?)identity?.Rol ?? DBNull.Value }
        };

        int filas = await SqlHelper.ExecuteNonQueryAsync(
            _connectionString, 
            CommandType.StoredProcedure, 
            "dbo.sp_Lote_ActualizarEstado", 
            parameters);

        return filas != 0;
    }

    public async Task<bool> EliminarAsync(string id)
    {
        var parameters = new SqlParameter[]
        {
            new SqlParameter("@Id", SqlDbType.VarChar, 20) { Value = id }
        };

        int filas = await SqlHelper.ExecuteNonQueryAsync(
            _connectionString, 
            CommandType.StoredProcedure, 
            "dbo.sp_Lote_Eliminar", 
            parameters);

        return filas != 0;
    }

    public async Task<IEnumerable<AppTerrenos.Entities.DTOs.ReporteLoteImpresionDto>> ObtenerReporteImpresionAsync(string? proyectoId, string? manzanaId, string? estado)
    {
        var lista = new List<AppTerrenos.Entities.DTOs.ReporteLoteImpresionDto>();

        var parameters = new SqlParameter[]
        {
            new SqlParameter("@ProyectoId", SqlDbType.VarChar, 50) { Value = (object?)proyectoId ?? DBNull.Value },
            new SqlParameter("@ManzanaId", SqlDbType.VarChar, 50) { Value = (object?)manzanaId ?? DBNull.Value },
            new SqlParameter("@Estado", SqlDbType.NVarChar, 50) { Value = (object?)estado ?? DBNull.Value }
        };

        using var reader = await SqlHelper.ExecuteReaderAsync(
            _connectionString, 
            CommandType.StoredProcedure, 
            "dbo.sp_Lote_ReporteImpresion", 
            parameters);
        while (await reader.ReadAsync())
        {
            lista.Add(new AppTerrenos.Entities.DTOs.ReporteLoteImpresionDto
            {
                LoteId = reader["LoteId"]?.ToString() ?? string.Empty,
                ProyectoId = reader["ProyectoId"]?.ToString() ?? string.Empty,
                ProyectoTitulo = reader["ProyectoTitulo"]?.ToString() ?? string.Empty,
                ManzanaId = reader["ManzanaId"]?.ToString() ?? string.Empty,
                ManzanaNombre = reader["ManzanaNombre"]?.ToString() ?? string.Empty,
                LoteNumero = reader["LoteNumero"]?.ToString() ?? string.Empty,
                Precio = reader["Precio"] != DBNull.Value ? Convert.ToDecimal(reader["Precio"]) : 0,
                Area = reader["Area"] != DBNull.Value ? Convert.ToDecimal(reader["Area"]) : null,
                Estado = reader["Estado"]?.ToString() ?? "Disponible",
                FechaRegistro = reader["FechaRegistro"] != DBNull.Value ? Convert.ToDateTime(reader["FechaRegistro"]) : null,
                SumaPagos = reader["SumaPagos"] != DBNull.Value ? Convert.ToDecimal(reader["SumaPagos"]) : 0,
                Resto = reader["Resto"] != DBNull.Value ? Convert.ToDecimal(reader["Resto"]) : 0,
                ClienteId = reader["ClienteId"]?.ToString() ?? string.Empty,
                ClienteNombre = reader["ClienteNombre"]?.ToString() ?? string.Empty,
                AsesorId = reader["AsesorId"]?.ToString() ?? string.Empty,
                AsesorNombre = reader["AsesorNombre"]?.ToString() ?? string.Empty
            });
        }

        return lista;
    }
}

