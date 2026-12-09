using System.Data;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Configuration;
using AppTerrenos.DAL.ApplicationBlocks;
using AppTerrenos.DAL.Interfaces;
using AppTerrenos.Entities;

namespace AppTerrenos.DAL.Repositories;

public class AsesorRepository : IAsesorRepository
{
    private readonly string _connectionString;

    public AsesorRepository(IConfiguration configuration)
    {
        _connectionString = configuration.GetConnectionString("DefaultConnection") 
            ?? throw new InvalidOperationException("Cadena de conexión 'DefaultConnection' no encontrada.");
    }

    public async Task<IEnumerable<Asesor>> ListarTodosAsync()
    {
        var lista = new List<Asesor>();

        using var reader = await SqlHelper.ExecuteReaderAsync(
            _connectionString, 
            CommandType.StoredProcedure, 
            "dbo.sp_Asesor_Listar");

        while (await reader.ReadAsync())
        {
            var empId = reader["EmpresaId"] != DBNull.Value ? Convert.ToInt32(reader["EmpresaId"]) : (int?)1;
            var empNombre = reader["EmpresaNombre"] != DBNull.Value ? reader["EmpresaNombre"].ToString() : "Inmobiliaria Geoventas";
            var emp = reader["Empresa"] != DBNull.Value ? reader["Empresa"].ToString() : empNombre;

            lista.Add(new Asesor
            {
                Id = reader["Id"].ToString() ?? string.Empty,
                Nombre = reader["Nombre"].ToString() ?? string.Empty,
                Telefono = reader["Telefono"] != DBNull.Value ? reader["Telefono"].ToString() : null,
                Email = reader["Email"] != DBNull.Value ? reader["Email"].ToString() : null,
                Dni = reader["Dni"] != DBNull.Value ? reader["Dni"].ToString() : null,
                TotalVentas = Convert.ToInt32(reader["TotalVentas"]),
                Calificacion = Convert.ToDecimal(reader["Calificacion"]),
                Activo = Convert.ToBoolean(reader["Activo"]),
                FechaRegistro = Convert.ToDateTime(reader["FechaRegistro"]),
                EmpresaId = empId,
                EmpresaNombre = empNombre,
                Empresa = emp
            });
        }

        return lista;
    }

    public async Task<Asesor?> ObtenerPorIdAsync(string id)
    {
        var parameters = new SqlParameter[]
        {
            new SqlParameter("@Id", SqlDbType.VarChar, 20) { Value = id }
        };

        using var reader = await SqlHelper.ExecuteReaderAsync(
            _connectionString, 
            CommandType.StoredProcedure, 
            "dbo.sp_Asesor_ObtenerPorId", 
            parameters);

        if (await reader.ReadAsync())
        {
            var empId = reader["EmpresaId"] != DBNull.Value ? Convert.ToInt32(reader["EmpresaId"]) : (int?)1;
            var empNombre = reader["EmpresaNombre"] != DBNull.Value ? reader["EmpresaNombre"].ToString() : "Inmobiliaria Geoventas";
            var emp = reader["Empresa"] != DBNull.Value ? reader["Empresa"].ToString() : empNombre;

            return new Asesor
            {
                Id = reader["Id"].ToString() ?? string.Empty,
                Nombre = reader["Nombre"].ToString() ?? string.Empty,
                Telefono = reader["Telefono"] != DBNull.Value ? reader["Telefono"].ToString() : null,
                Email = reader["Email"] != DBNull.Value ? reader["Email"].ToString() : null,
                Dni = reader["Dni"] != DBNull.Value ? reader["Dni"].ToString() : null,
                TotalVentas = Convert.ToInt32(reader["TotalVentas"]),
                Calificacion = Convert.ToDecimal(reader["Calificacion"]),
                Activo = Convert.ToBoolean(reader["Activo"]),
                FechaRegistro = Convert.ToDateTime(reader["FechaRegistro"]),
                EmpresaId = empId,
                EmpresaNombre = empNombre,
                Empresa = emp
            };
        }

        return null;
    }

    public async Task<bool> InsertarAsync(Asesor asesor)
    {
        var parameters = new SqlParameter[]
        {
            new SqlParameter("@Id", SqlDbType.VarChar, 20) { Value = asesor.Id },
            new SqlParameter("@Nombre", SqlDbType.NVarChar, 150) { Value = asesor.Nombre },
            new SqlParameter("@Telefono", SqlDbType.NVarChar, 30) { Value = (object?)asesor.Telefono ?? DBNull.Value },
            new SqlParameter("@Email", SqlDbType.NVarChar, 150) { Value = (object?)asesor.Email ?? DBNull.Value },
            new SqlParameter("@AvatarUrl", SqlDbType.NVarChar, 500) { Value = DBNull.Value },
            new SqlParameter("@EmpresaId", SqlDbType.Int) { Value = (object?)asesor.EmpresaId ?? 1 },
            new SqlParameter("@Empresa", SqlDbType.NVarChar, 150) { Value = (object?)asesor.Empresa ?? (object?)asesor.EmpresaNombre ?? "Inmobiliaria Geoventas" },
            new SqlParameter("@Dni", SqlDbType.NVarChar, 30) { Value = (object?)asesor.Dni ?? DBNull.Value }
        };

        int filas = await SqlHelper.ExecuteNonQueryAsync(
            _connectionString, 
            CommandType.StoredProcedure, 
            "dbo.sp_Asesor_Insertar", 
            parameters);

        return filas != 0;
    }

    public async Task<bool> ActualizarAsync(Asesor asesor)
    {
        var parameters = new SqlParameter[]
        {
            new SqlParameter("@Id", SqlDbType.VarChar, 20) { Value = asesor.Id },
            new SqlParameter("@Nombre", SqlDbType.NVarChar, 150) { Value = asesor.Nombre },
            new SqlParameter("@Telefono", SqlDbType.NVarChar, 30) { Value = (object?)asesor.Telefono ?? DBNull.Value },
            new SqlParameter("@Email", SqlDbType.NVarChar, 150) { Value = (object?)asesor.Email ?? DBNull.Value },
            new SqlParameter("@Activo", SqlDbType.Bit) { Value = asesor.Activo },
            new SqlParameter("@EmpresaId", SqlDbType.Int) { Value = (object?)asesor.EmpresaId ?? 1 },
            new SqlParameter("@Empresa", SqlDbType.NVarChar, 150) { Value = (object?)asesor.Empresa ?? (object?)asesor.EmpresaNombre ?? "Inmobiliaria Geoventas" },
            new SqlParameter("@Dni", SqlDbType.NVarChar, 30) { Value = (object?)asesor.Dni ?? DBNull.Value }
        };

        int filas = await SqlHelper.ExecuteNonQueryAsync(
            _connectionString, 
            CommandType.StoredProcedure, 
            "dbo.sp_Asesor_Actualizar", 
            parameters);

        return filas != 0;
    }

    public async Task<bool> CambiarEstadoAsync(string id, bool activo)
    {
        var parameters = new SqlParameter[]
        {
            new SqlParameter("@Id", SqlDbType.VarChar, 20) { Value = id },
            new SqlParameter("@Activo", SqlDbType.Bit) { Value = activo }
        };

        int filas = await SqlHelper.ExecuteNonQueryAsync(
            _connectionString, 
            CommandType.StoredProcedure, 
            "dbo.sp_Asesor_CambiarEstado", 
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
            "dbo.sp_Asesor_Eliminar", 
            parameters);

        return filas != 0;
    }
}
