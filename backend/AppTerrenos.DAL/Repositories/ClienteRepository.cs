using System.Data;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Configuration;
using AppTerrenos.DAL.ApplicationBlocks;
using AppTerrenos.DAL.Interfaces;
using AppTerrenos.Entities;

namespace AppTerrenos.DAL.Repositories;

public class ClienteRepository : IClienteRepository
{
    private readonly string _connectionString;
    private static bool _tableEnsured = false;
    private static readonly object _lock = new();

    public ClienteRepository(IConfiguration configuration)
    {
        _connectionString = configuration.GetConnectionString("DefaultConnection") 
            ?? throw new InvalidOperationException("Cadena de conexión 'DefaultConnection' no encontrada.");
    }

    private async Task EnsureTableExistsAsync()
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
            Console.WriteLine($"[AVISO EnsureTableExistsAsync Clientes]: {ex.Message}");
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

    public async Task<IEnumerable<Cliente>> ListarTodosAsync(string? asesorId = null)
    {
        await EnsureTableExistsAsync();
        var lista = new List<Cliente>();

        var parameters = new SqlParameter[]
        {
            new SqlParameter("@AsesorId", SqlDbType.VarChar, 50) { Value = (object?)asesorId ?? DBNull.Value }
        };

        using var reader = await SqlHelper.ExecuteReaderAsync(
            _connectionString, 
            CommandType.StoredProcedure, 
            "dbo.sp_Cliente_Listar",
            parameters);

        while (await reader.ReadAsync())
        {
            lista.Add(new Cliente
            {
                Id = reader["Id"].ToString() ?? string.Empty,
                Nombre = reader["Nombre"].ToString() ?? string.Empty,
                Telefono = reader["Telefono"] != DBNull.Value ? reader["Telefono"].ToString() : null,
                Email = reader["Email"] != DBNull.Value ? reader["Email"].ToString() : null,
                Dni = HasColumn(reader, "Dni") && reader["Dni"] != DBNull.Value ? reader["Dni"].ToString() : null,
                Direccion = HasColumn(reader, "Direccion") && reader["Direccion"] != DBNull.Value ? reader["Direccion"].ToString() : null,
                ProyectoInteresadoId = reader["ProyectoInteresadoId"] != DBNull.Value ? reader["ProyectoInteresadoId"].ToString() : null,
                ProyectoInteresadoTitulo = reader["ProyectoInteresadoTitulo"] != DBNull.Value ? reader["ProyectoInteresadoTitulo"].ToString() : null,
                LoteInteresado = reader["LoteInteresado"] != DBNull.Value ? reader["LoteInteresado"].ToString() : null,
                Estado = reader["Estado"] != DBNull.Value && !string.IsNullOrWhiteSpace(reader["Estado"].ToString())
                    ? reader["Estado"].ToString()!
                    : "Interesado",
                AsesorId = HasColumn(reader, "AsesorId") && reader["AsesorId"] != DBNull.Value ? reader["AsesorId"].ToString() : null,
                FechaRegistro = Convert.ToDateTime(reader["FechaRegistro"]),
                EmpresaId = HasColumn(reader, "EmpresaId") && reader["EmpresaId"] != DBNull.Value ? Convert.ToInt32(reader["EmpresaId"]) : null,
                EmpresaNombre = HasColumn(reader, "EmpresaNombre") && reader["EmpresaNombre"] != DBNull.Value ? reader["EmpresaNombre"].ToString() : (HasColumn(reader, "Empresa") && reader["Empresa"] != DBNull.Value ? reader["Empresa"].ToString() : null),
                Empresa = HasColumn(reader, "Empresa") && reader["Empresa"] != DBNull.Value ? reader["Empresa"].ToString() : null
            });
        }

        return lista;
    }

    public async Task<Cliente?> ObtenerPorIdAsync(string id)
    {
        await EnsureTableExistsAsync();

        var parameters = new SqlParameter[]
        {
            new SqlParameter("@Id", SqlDbType.VarChar, 20) { Value = id }
        };

        using var reader = await SqlHelper.ExecuteReaderAsync(
            _connectionString, 
            CommandType.StoredProcedure, 
            "dbo.sp_Cliente_ObtenerPorId", 
            parameters);

        if (await reader.ReadAsync())
        {
            return new Cliente
            {
                Id = reader["Id"].ToString() ?? string.Empty,
                Nombre = reader["Nombre"].ToString() ?? string.Empty,
                Telefono = reader["Telefono"] != DBNull.Value ? reader["Telefono"].ToString() : null,
                Email = reader["Email"] != DBNull.Value ? reader["Email"].ToString() : null,
                Dni = HasColumn(reader, "Dni") && reader["Dni"] != DBNull.Value ? reader["Dni"].ToString() : null,
                Direccion = HasColumn(reader, "Direccion") && reader["Direccion"] != DBNull.Value ? reader["Direccion"].ToString() : null,
                ProyectoInteresadoId = reader["ProyectoInteresadoId"] != DBNull.Value ? reader["ProyectoInteresadoId"].ToString() : null,
                ProyectoInteresadoTitulo = reader["ProyectoInteresadoTitulo"] != DBNull.Value ? reader["ProyectoInteresadoTitulo"].ToString() : null,
                LoteInteresado = reader["LoteInteresado"] != DBNull.Value ? reader["LoteInteresado"].ToString() : null,
                Estado = reader["Estado"] != DBNull.Value && !string.IsNullOrWhiteSpace(reader["Estado"].ToString())
                    ? reader["Estado"].ToString()!
                    : "Interesado",
                AsesorId = HasColumn(reader, "AsesorId") && reader["AsesorId"] != DBNull.Value ? reader["AsesorId"].ToString() : null,
                FechaRegistro = Convert.ToDateTime(reader["FechaRegistro"]),
                EmpresaId = HasColumn(reader, "EmpresaId") && reader["EmpresaId"] != DBNull.Value ? Convert.ToInt32(reader["EmpresaId"]) : null,
                EmpresaNombre = HasColumn(reader, "EmpresaNombre") && reader["EmpresaNombre"] != DBNull.Value ? reader["EmpresaNombre"].ToString() : (HasColumn(reader, "Empresa") && reader["Empresa"] != DBNull.Value ? reader["Empresa"].ToString() : null),
                Empresa = HasColumn(reader, "Empresa") && reader["Empresa"] != DBNull.Value ? reader["Empresa"].ToString() : null
            };
        }

        return null;
    }

    public async Task<bool> InsertarAsync(Cliente cliente)
    {
        await EnsureTableExistsAsync();

        // Validar que si ProyectoInteresadoId no existe en dbo.Proyectos, se establezca en null para prevenir conflicto FK
        if (!string.IsNullOrWhiteSpace(cliente.ProyectoInteresadoId))
        {
            try
            {
                var checkCmd = "SELECT COUNT(1) FROM dbo.Proyectos WHERE Id = @PId";
                var existe = await SqlHelper.ExecuteScalarAsync(_connectionString, CommandType.Text, checkCmd,
                    new[] { new SqlParameter("@PId", SqlDbType.VarChar, 20) { Value = cliente.ProyectoInteresadoId } });
                if (Convert.ToInt32(existe) == 0)
                {
                    cliente.ProyectoInteresadoId = null;
                }
            }
            catch
            {
                cliente.ProyectoInteresadoId = null;
            }
        }

        // Validar que si AsesorId no existe en dbo.Asesores, se establezca en null para prevenir conflicto FK_Clientes_AsesorEmpresa
        if (!string.IsNullOrWhiteSpace(cliente.AsesorId))
        {
            try
            {
                var checkAsesorCmd = "SELECT COUNT(1) FROM dbo.Asesores WHERE Id = @AId AND (EmpresaId = @EId OR @EId IS NULL)";
                var existeAsesor = await SqlHelper.ExecuteScalarAsync(_connectionString, CommandType.Text, checkAsesorCmd,
                    new[] { 
                        new SqlParameter("@AId", SqlDbType.VarChar, 50) { Value = cliente.AsesorId },
                        new SqlParameter("@EId", SqlDbType.Int) { Value = (object?)cliente.EmpresaId ?? DBNull.Value }
                    });
                if (Convert.ToInt32(existeAsesor) == 0)
                {
                    cliente.AsesorId = null;
                }
            }
            catch
            {
                cliente.AsesorId = null;
            }
        }

        var parameters = new SqlParameter[]
        {
            new SqlParameter("@Id", SqlDbType.VarChar, 20) { Value = cliente.Id },
            new SqlParameter("@Nombre", SqlDbType.NVarChar, 150) { Value = cliente.Nombre },
            new SqlParameter("@Telefono", SqlDbType.NVarChar, 30) { Value = (object?)cliente.Telefono ?? DBNull.Value },
            new SqlParameter("@Email", SqlDbType.NVarChar, 150) { Value = (object?)cliente.Email ?? DBNull.Value },
            new SqlParameter("@Dni", SqlDbType.NVarChar, 30) { Value = (object?)cliente.Dni ?? DBNull.Value },
            new SqlParameter("@Direccion", SqlDbType.NVarChar, 250) { Value = (object?)cliente.Direccion ?? DBNull.Value },
            new SqlParameter("@ProyectoInteresadoId", SqlDbType.VarChar, 20) { Value = (object?)cliente.ProyectoInteresadoId ?? DBNull.Value },
            new SqlParameter("@LoteInteresado", SqlDbType.NVarChar, 50) { Value = (object?)cliente.LoteInteresado ?? DBNull.Value },
            new SqlParameter("@Estado", SqlDbType.NVarChar, 50) { Value = cliente.Estado },
            new SqlParameter("@AsesorId", SqlDbType.VarChar, 50) { Value = (object?)cliente.AsesorId ?? DBNull.Value },
            new SqlParameter("@EmpresaId", SqlDbType.Int) { Value = (object?)cliente.EmpresaId ?? 1 },
            new SqlParameter("@Empresa", SqlDbType.NVarChar, 150) { Value = (object?)cliente.Empresa ?? DBNull.Value }
        };

        int filas = await SqlHelper.ExecuteNonQueryAsync(
            _connectionString, 
            CommandType.StoredProcedure, 
            "dbo.sp_Cliente_Insertar", 
            parameters);

        return filas != 0;
    }

    public async Task<bool> ActualizarAsync(Cliente cliente)
    {
        await EnsureTableExistsAsync();

        // Validar que si ProyectoInteresadoId no existe en dbo.Proyectos, se establezca en null para prevenir conflicto FK
        if (!string.IsNullOrWhiteSpace(cliente.ProyectoInteresadoId))
        {
            try
            {
                var checkCmd = "SELECT COUNT(1) FROM dbo.Proyectos WHERE Id = @PId";
                var existe = await SqlHelper.ExecuteScalarAsync(_connectionString, CommandType.Text, checkCmd,
                    new[] { new SqlParameter("@PId", SqlDbType.VarChar, 20) { Value = cliente.ProyectoInteresadoId } });
                if (Convert.ToInt32(existe) == 0)
                {
                    cliente.ProyectoInteresadoId = null;
                }
            }
            catch
            {
                cliente.ProyectoInteresadoId = null;
            }
        }

        // Validar que si AsesorId no existe en dbo.Asesores, se establezca en null para prevenir conflicto FK_Clientes_AsesorEmpresa
        if (!string.IsNullOrWhiteSpace(cliente.AsesorId))
        {
            try
            {
                var checkAsesorCmd = "SELECT COUNT(1) FROM dbo.Asesores WHERE Id = @AId AND (EmpresaId = @EId OR @EId IS NULL)";
                var existeAsesor = await SqlHelper.ExecuteScalarAsync(_connectionString, CommandType.Text, checkAsesorCmd,
                    new[] { 
                        new SqlParameter("@AId", SqlDbType.VarChar, 50) { Value = cliente.AsesorId },
                        new SqlParameter("@EId", SqlDbType.Int) { Value = (object?)cliente.EmpresaId ?? DBNull.Value }
                    });
                if (Convert.ToInt32(existeAsesor) == 0)
                {
                    cliente.AsesorId = null;
                }
            }
            catch
            {
                cliente.AsesorId = null;
            }
        }

        var parameters = new SqlParameter[]
        {
            new SqlParameter("@Id", SqlDbType.VarChar, 20) { Value = cliente.Id },
            new SqlParameter("@Nombre", SqlDbType.NVarChar, 150) { Value = cliente.Nombre },
            new SqlParameter("@Telefono", SqlDbType.NVarChar, 30) { Value = (object?)cliente.Telefono ?? DBNull.Value },
            new SqlParameter("@Email", SqlDbType.NVarChar, 150) { Value = (object?)cliente.Email ?? DBNull.Value },
            new SqlParameter("@Dni", SqlDbType.NVarChar, 30) { Value = (object?)cliente.Dni ?? DBNull.Value },
            new SqlParameter("@Direccion", SqlDbType.NVarChar, 250) { Value = (object?)cliente.Direccion ?? DBNull.Value },
            new SqlParameter("@ProyectoInteresadoId", SqlDbType.VarChar, 20) { Value = (object?)cliente.ProyectoInteresadoId ?? DBNull.Value },
            new SqlParameter("@LoteInteresado", SqlDbType.NVarChar, 50) { Value = (object?)cliente.LoteInteresado ?? DBNull.Value },
            new SqlParameter("@Estado", SqlDbType.NVarChar, 50) { Value = cliente.Estado },
            new SqlParameter("@AsesorId", SqlDbType.VarChar, 50) { Value = (object?)cliente.AsesorId ?? DBNull.Value },
            new SqlParameter("@EmpresaId", SqlDbType.Int) { Value = (object?)cliente.EmpresaId ?? 1 },
            new SqlParameter("@Empresa", SqlDbType.NVarChar, 150) { Value = (object?)cliente.Empresa ?? DBNull.Value }
        };

        int filas = await SqlHelper.ExecuteNonQueryAsync(
            _connectionString, 
            CommandType.StoredProcedure, 
            "dbo.sp_Cliente_Actualizar", 
            parameters);

        return filas != 0;
    }

    public async Task<bool> EliminarAsync(string id)
    {
        await EnsureTableExistsAsync();

        var parameters = new SqlParameter[]
        {
            new SqlParameter("@Id", SqlDbType.VarChar, 20) { Value = id }
        };

        int filas = await SqlHelper.ExecuteNonQueryAsync(
            _connectionString, 
            CommandType.StoredProcedure, 
            "dbo.sp_Cliente_Eliminar", 
            parameters);

        return filas != 0;
    }
}
