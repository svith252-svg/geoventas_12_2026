using System.Data;
using System.Data.Common;
using System.Text;
using Microsoft.Extensions.Configuration;
using AppTerrenos.DAL.ApplicationBlocks;
using AppTerrenos.DAL.Interfaces;
using AppTerrenos.DAL.Providers;
using AppTerrenos.Entities;
using AppTerrenos.Entities.DTOs;

namespace AppTerrenos.DAL.Repositories;

public class IngresoDiarioRepository : IIngresoDiarioRepository
{
    private readonly string _connectionString;
    private readonly IEmpresaContext _empresaContext;
    private static bool _tableEnsured = false;
    private static readonly object _lock = new();

    public IngresoDiarioRepository(IConfiguration configuration, IEmpresaContext empresaContext)
    {
        _empresaContext = empresaContext;
        _connectionString = configuration.GetConnectionString("DefaultConnection")
            ?? throw new InvalidOperationException("Cadena de conexión 'DefaultConnection' no encontrada.");
    }

    private DbParameter[] ConEmpresa(params DbParameter[] parameters) =>
        [.. parameters, SqlHelper.CreateParameter("@EmpresaId", _empresaContext.EmpresaId, DbType.Int32)];

    private static bool IsPostgres => SqlHelper.ActiveProvider.Engine == DatabaseEngine.PostgreSql;

    public async Task EnsureTableExistsAsync(CancellationToken ct = default)
    {
        if (_tableEnsured) return;

        try
        {
            if (IsPostgres)
            {
                await SqlHelper.ExecuteNonQueryAsync(_connectionString, CommandType.Text, GetEnsurePostgresSql(), cancellationToken: ct);
            }
            else
            {
                await SqlHelper.ExecuteNonQueryAsync(_connectionString, CommandType.StoredProcedure, "dbo.sp_System_EnsureTables", cancellationToken: ct);
            }

            lock (_lock)
            {
                _tableEnsured = true;
            }
        }
        catch (Exception ex)
        {
            Console.WriteLine($"[AVISO EnsureTableExistsAsync IngresosDiarios]: {ex.Message}");
        }
    }

    private static string GetEnsurePostgresSql() => @"
        CREATE TABLE IF NOT EXISTS ingresos_diarios (
            id SERIAL PRIMARY KEY,
            fecha TIMESTAMPTZ NOT NULL,
            descripcion VARCHAR(250) NOT NULL,
            monto NUMERIC(18,2) NOT NULL,
            metodo_pago VARCHAR(50) NOT NULL DEFAULT 'Efectivo',
            proyecto_id VARCHAR(20) NULL,
            manzana_id VARCHAR(20) NULL,
            lote_id VARCHAR(20) NULL,
            cliente_id VARCHAR(20) NULL,
            numero_operacion VARCHAR(50) NULL,
            usuario_registro VARCHAR(100) NOT NULL DEFAULT 'Sistema',
            fecha_creacion TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            es_eliminado BOOLEAN NOT NULL DEFAULT FALSE,
            fecha_eliminacion TIMESTAMPTZ NULL,
            usuario_eliminacion VARCHAR(100) NULL,
            motivo_eliminacion VARCHAR(250) NULL,
            CONSTRAINT ck_ingresos_monto CHECK (monto > 0)
        );

        CREATE INDEX IF NOT EXISTS ix_ingresos_fecha ON ingresos_diarios(fecha) WHERE es_eliminado = FALSE;
        CREATE INDEX IF NOT EXISTS ix_ingresos_proyecto ON ingresos_diarios(proyecto_id) WHERE es_eliminado = FALSE;
        CREATE INDEX IF NOT EXISTS ix_ingresos_cliente ON ingresos_diarios(cliente_id) WHERE es_eliminado = FALSE;
        CREATE INDEX IF NOT EXISTS ix_ingresos_operacion ON ingresos_diarios(metodo_pago, numero_operacion, fecha) WHERE es_eliminado = FALSE AND numero_operacion IS NOT NULL;
    ";

    public async Task<int> CrearAsync(IngresoDiario ingreso, DbTransaction? transaction = null, CancellationToken ct = default)
    {
        await EnsureTableExistsAsync(ct);

        if (!IsPostgres)
        {
            var parameters = new[]
            {
                SqlHelper.CreateParameter("@Fecha", ingreso.Fecha, DbType.DateTime),
                SqlHelper.CreateParameter("@Descripcion", ingreso.Descripcion, DbType.String),
                SqlHelper.CreateParameter("@Monto", ingreso.Monto, DbType.Decimal),
                SqlHelper.CreateParameter("@MetodoPago", ingreso.MetodoPago, DbType.String),
                SqlHelper.CreateParameter("@ProyectoId", (object?)ingreso.ProyectoId ?? DBNull.Value, DbType.String),
                SqlHelper.CreateParameter("@ManzanaId", (object?)ingreso.ManzanaId ?? DBNull.Value, DbType.String),
                SqlHelper.CreateParameter("@LoteId", (object?)ingreso.LoteId ?? DBNull.Value, DbType.String),
                SqlHelper.CreateParameter("@ClienteId", (object?)ingreso.ClienteId ?? DBNull.Value, DbType.String),
                SqlHelper.CreateParameter("@NumeroOperacion", (object?)ingreso.NumeroOperacion ?? DBNull.Value, DbType.String),
                SqlHelper.CreateParameter("@UsuarioRegistro", ingreso.UsuarioRegistro, DbType.String),
                SqlHelper.CreateParameter("@FechaCreacion", ingreso.FechaCreacion, DbType.DateTime)
            };

            if (transaction != null)
            {
                var cmd = transaction.Connection!.CreateCommand();
                SqlHelper.ActiveProvider.PrepareCommand(cmd, transaction.Connection, transaction, CommandType.StoredProcedure, "dbo.sp_IngresoDiario_Insertar", ConEmpresa(parameters));
                var result = await cmd.ExecuteScalarAsync(ct);
                return Convert.ToInt32(result);
            }
            else
            {
                await using var conn = SqlHelper.ActiveProvider.CreateConnection(_connectionString);
                await conn.OpenAsync(ct);
                await using var cmd = conn.CreateCommand();
                SqlHelper.ActiveProvider.PrepareCommand(cmd, conn, null, CommandType.StoredProcedure, "dbo.sp_IngresoDiario_Insertar", ConEmpresa(parameters));
                var result = await cmd.ExecuteScalarAsync(ct);
                return Convert.ToInt32(result);
            }
        }

        // Postgres fallback
        string sql = @"INSERT INTO ingresos_diarios 
                (fecha, descripcion, monto, metodo_pago, proyecto_id, manzana_id, lote_id, cliente_id, numero_operacion, usuario_registro, fecha_creacion, es_eliminado)
               VALUES 
                (@fecha, @descripcion, @monto, @metodo_pago, @proyecto_id, @manzana_id, @lote_id, @cliente_id, @numero_operacion, @usuario_registro, @fecha_creacion, FALSE)
               RETURNING id;";

        var pgParams = new[]
        {
            SqlHelper.CreateParameter("@Fecha", ingreso.Fecha, DbType.DateTime),
            SqlHelper.CreateParameter("@Descripcion", ingreso.Descripcion, DbType.String),
            SqlHelper.CreateParameter("@Monto", ingreso.Monto, DbType.Decimal),
            SqlHelper.CreateParameter("@MetodoPago", ingreso.MetodoPago, DbType.String),
            SqlHelper.CreateParameter("@ProyectoId", (object?)ingreso.ProyectoId ?? DBNull.Value, DbType.String),
            SqlHelper.CreateParameter("@ManzanaId", (object?)ingreso.ManzanaId ?? DBNull.Value, DbType.String),
            SqlHelper.CreateParameter("@LoteId", (object?)ingreso.LoteId ?? DBNull.Value, DbType.String),
            SqlHelper.CreateParameter("@ClienteId", (object?)ingreso.ClienteId ?? DBNull.Value, DbType.String),
            SqlHelper.CreateParameter("@NumeroOperacion", (object?)ingreso.NumeroOperacion ?? DBNull.Value, DbType.String),
            SqlHelper.CreateParameter("@UsuarioRegistro", ingreso.UsuarioRegistro, DbType.String),
            SqlHelper.CreateParameter("@FechaCreacion", ingreso.FechaCreacion, DbType.DateTime)
        };

        if (transaction != null)
        {
            var cmd = transaction.Connection!.CreateCommand();
            SqlHelper.ActiveProvider.PrepareCommand(cmd, transaction.Connection, transaction, CommandType.Text, sql, pgParams);
            var result = await cmd.ExecuteScalarAsync(ct);
            return Convert.ToInt32(result);
        }
        else
        {
            await using var conn = SqlHelper.ActiveProvider.CreateConnection(_connectionString);
            await conn.OpenAsync(ct);
            await using var cmd = conn.CreateCommand();
            SqlHelper.ActiveProvider.PrepareCommand(cmd, conn, null, CommandType.Text, sql, pgParams);
            var result = await cmd.ExecuteScalarAsync(ct);
            return Convert.ToInt32(result);
        }
    }

    public async Task<bool> ActualizarAsync(IngresoDiario ingreso, DbTransaction? transaction = null, CancellationToken ct = default)
    {
        await EnsureTableExistsAsync(ct);

        if (!IsPostgres)
        {
            var parameters = new[]
            {
                SqlHelper.CreateParameter("@Id", ingreso.Id, DbType.Int32),
                SqlHelper.CreateParameter("@Fecha", ingreso.Fecha, DbType.DateTime),
                SqlHelper.CreateParameter("@Descripcion", ingreso.Descripcion, DbType.String),
                SqlHelper.CreateParameter("@Monto", ingreso.Monto, DbType.Decimal),
                SqlHelper.CreateParameter("@MetodoPago", ingreso.MetodoPago, DbType.String),
                SqlHelper.CreateParameter("@ProyectoId", (object?)ingreso.ProyectoId ?? DBNull.Value, DbType.String),
                SqlHelper.CreateParameter("@ManzanaId", (object?)ingreso.ManzanaId ?? DBNull.Value, DbType.String),
                SqlHelper.CreateParameter("@LoteId", (object?)ingreso.LoteId ?? DBNull.Value, DbType.String),
                SqlHelper.CreateParameter("@ClienteId", (object?)ingreso.ClienteId ?? DBNull.Value, DbType.String),
                SqlHelper.CreateParameter("@NumeroOperacion", (object?)ingreso.NumeroOperacion ?? DBNull.Value, DbType.String)
            };

            if (transaction != null)
            {
                var cmd = transaction.Connection!.CreateCommand();
                SqlHelper.ActiveProvider.PrepareCommand(cmd, transaction.Connection, transaction, CommandType.StoredProcedure, "dbo.sp_IngresoDiario_Actualizar", ConEmpresa(parameters));
                int rows = await cmd.ExecuteNonQueryAsync(ct);
                return rows > 0;
            }
            else
            {
                int rows = await SqlHelper.ExecuteNonQueryAsync(_connectionString, CommandType.StoredProcedure, "dbo.sp_IngresoDiario_Actualizar", ConEmpresa(parameters), ct);
                return rows > 0;
            }
        }

        // Postgres fallback
        string sql = @"UPDATE ingresos_diarios SET 
                fecha = @fecha,
                descripcion = @descripcion,
                monto = @monto,
                metodo_pago = @metodo_pago,
                proyecto_id = @proyecto_id,
                manzana_id = @manzana_id,
                lote_id = @lote_id,
                cliente_id = @cliente_id,
                numero_operacion = @numero_operacion
               WHERE id = @id AND es_eliminado = FALSE;";

        var pgParams = new[]
        {
            SqlHelper.CreateParameter("@Id", ingreso.Id, DbType.Int32),
            SqlHelper.CreateParameter("@Fecha", ingreso.Fecha, DbType.DateTime),
            SqlHelper.CreateParameter("@Descripcion", ingreso.Descripcion, DbType.String),
            SqlHelper.CreateParameter("@Monto", ingreso.Monto, DbType.Decimal),
            SqlHelper.CreateParameter("@MetodoPago", ingreso.MetodoPago, DbType.String),
            SqlHelper.CreateParameter("@ProyectoId", (object?)ingreso.ProyectoId ?? DBNull.Value, DbType.String),
            SqlHelper.CreateParameter("@ManzanaId", (object?)ingreso.ManzanaId ?? DBNull.Value, DbType.String),
            SqlHelper.CreateParameter("@LoteId", (object?)ingreso.LoteId ?? DBNull.Value, DbType.String),
            SqlHelper.CreateParameter("@ClienteId", (object?)ingreso.ClienteId ?? DBNull.Value, DbType.String),
            SqlHelper.CreateParameter("@NumeroOperacion", (object?)ingreso.NumeroOperacion ?? DBNull.Value, DbType.String)
        };

        if (transaction != null)
        {
            var cmd = transaction.Connection!.CreateCommand();
            SqlHelper.ActiveProvider.PrepareCommand(cmd, transaction.Connection, transaction, CommandType.Text, sql, pgParams);
            int rows = await cmd.ExecuteNonQueryAsync(ct);
            return rows > 0;
        }
        else
        {
            int rows = await SqlHelper.ExecuteNonQueryAsync(_connectionString, CommandType.Text, sql, pgParams, ct);
            return rows > 0;
        }
    }

    public async Task<bool> EliminarLogicoAsync(int id, string usuario, string motivo, DbTransaction? transaction = null, CancellationToken ct = default)
    {
        await EnsureTableExistsAsync(ct);

        if (!IsPostgres)
        {
            var parameters = new[]
            {
                SqlHelper.CreateParameter("@Id", id, DbType.Int32),
                SqlHelper.CreateParameter("@FechaEliminacion", DateTime.UtcNow, DbType.DateTime),
                SqlHelper.CreateParameter("@UsuarioEliminacion", usuario, DbType.String),
                SqlHelper.CreateParameter("@MotivoEliminacion", (object?)motivo ?? DBNull.Value, DbType.String)
            };

            if (transaction != null)
            {
                var cmd = transaction.Connection!.CreateCommand();
                SqlHelper.ActiveProvider.PrepareCommand(cmd, transaction.Connection, transaction, CommandType.StoredProcedure, "dbo.sp_IngresoDiario_EliminarLogico", ConEmpresa(parameters));
                int rows = await cmd.ExecuteNonQueryAsync(ct);
                return rows > 0;
            }
            else
            {
                int rows = await SqlHelper.ExecuteNonQueryAsync(_connectionString, CommandType.StoredProcedure, "dbo.sp_IngresoDiario_EliminarLogico", ConEmpresa(parameters), ct);
                return rows > 0;
            }
        }

        // Postgres fallback
        string sql = @"UPDATE ingresos_diarios SET 
                es_eliminado = TRUE,
                fecha_eliminacion = @fecha_eliminacion,
                usuario_eliminacion = @usuario_eliminacion,
                motivo_eliminacion = @motivo_eliminacion
               WHERE id = @id AND es_eliminado = FALSE;";

        var pgParams = new[]
        {
            SqlHelper.CreateParameter("@Id", id, DbType.Int32),
            SqlHelper.CreateParameter("@FechaEliminacion", DateTime.UtcNow, DbType.DateTime),
            SqlHelper.CreateParameter("@UsuarioEliminacion", usuario, DbType.String),
            SqlHelper.CreateParameter("@MotivoEliminacion", (object?)motivo ?? DBNull.Value, DbType.String)
        };

        if (transaction != null)
        {
            var cmd = transaction.Connection!.CreateCommand();
            SqlHelper.ActiveProvider.PrepareCommand(cmd, transaction.Connection, transaction, CommandType.Text, sql, pgParams);
            int rows = await cmd.ExecuteNonQueryAsync(ct);
            return rows > 0;
        }
        else
        {
            int rows = await SqlHelper.ExecuteNonQueryAsync(_connectionString, CommandType.Text, sql, pgParams, ct);
            return rows > 0;
        }
    }

    public async Task<IngresoDiario?> ObtenerPorIdAsync(int id, CancellationToken ct = default)
    {
        await EnsureTableExistsAsync(ct);

        if (!IsPostgres)
        {
            var param = SqlHelper.CreateParameter("@Id", id, DbType.Int32);
            await using var conn = SqlHelper.ActiveProvider.CreateConnection(_connectionString);
            await conn.OpenAsync(ct);
            await using var cmd = conn.CreateCommand();
            SqlHelper.ActiveProvider.PrepareCommand(cmd, conn, null, CommandType.StoredProcedure, "dbo.sp_IngresoDiario_ObtenerPorId", ConEmpresa(new[] { param }));
            await using var reader = await cmd.ExecuteReaderAsync(ct);

            if (await reader.ReadAsync(ct))
            {
                return MapearIngreso(reader);
            }
            return null;
        }

        // Postgres fallback
        string sql = @"SELECT i.id, i.fecha, i.descripcion, i.monto, i.metodo_pago, i.proyecto_id, i.manzana_id, i.lote_id, 
                   i.cliente_id, i.numero_operacion, i.usuario_registro, i.fecha_creacion, i.es_eliminado,
                   p.titulo AS proyecto_titulo,
                   m.nombre AS manzana_nombre,
                   l.numero AS numero_lote,
                   c.nombre AS cliente_nombre
            FROM ingresos_diarios i
            LEFT JOIN proyectos p ON p.id = i.proyecto_id
            LEFT JOIN manzanas m ON m.id = i.manzana_id
            LEFT JOIN lotes l ON l.id = i.lote_id
            LEFT JOIN clientes c ON c.id = i.cliente_id
            WHERE i.id = @id AND i.es_eliminado = FALSE;";

        var pParam = SqlHelper.CreateParameter("@Id", id, DbType.Int32);

        await using var pConn = SqlHelper.ActiveProvider.CreateConnection(_connectionString);
        await pConn.OpenAsync(ct);
        await using var pCmd = pConn.CreateCommand();
        SqlHelper.ActiveProvider.PrepareCommand(pCmd, pConn, null, CommandType.Text, sql, new[] { pParam });
        await using var pReader = await pCmd.ExecuteReaderAsync(ct);

        if (await pReader.ReadAsync(ct))
        {
            return MapearIngreso(pReader);
        }

        return null;
    }

    public async Task<(List<IngresoDiario> Items, int TotalRegistros, decimal TotalMonto)> ListarFiltradoAsync(
        IngresoDiarioFiltroDto filtro, 
        CancellationToken ct = default)
    {
        await EnsureTableExistsAsync(ct);

        var items = new List<IngresoDiario>();

        if (!IsPostgres)
        {
            int page = Math.Max(1, filtro.Page);
            int pageSize = Math.Clamp(filtro.PageSize, 1, 100);
            int offset = (page - 1) * pageSize;

            DateTime? fDesde = null;
            if (filtro.FechaDesde != null && DateTime.TryParse(filtro.FechaDesde, out var fd)) fDesde = fd;

            DateTime? fHasta = null;
            if (filtro.FechaHasta != null && DateTime.TryParse(filtro.FechaHasta, out var fh)) fHasta = fh;

            var spParams = new[]
            {
                SqlHelper.CreateParameter("@Texto", (object?)filtro.Texto ?? DBNull.Value, DbType.String),
                SqlHelper.CreateParameter("@MetodoPago", (object?)filtro.MetodoPago ?? DBNull.Value, DbType.String),
                SqlHelper.CreateParameter("@ProyectoId", (object?)filtro.ProyectoId ?? DBNull.Value, DbType.String),
                SqlHelper.CreateParameter("@FechaDesde", (object?)fDesde ?? DBNull.Value, DbType.DateTime),
                SqlHelper.CreateParameter("@FechaHasta", (object?)fHasta ?? DBNull.Value, DbType.DateTime),
                SqlHelper.CreateParameter("@OrdenPor", (object?)filtro.OrdenPor ?? DBNull.Value, DbType.String),
                SqlHelper.CreateParameter("@OrdenDireccion", (object?)filtro.OrdenDireccion ?? DBNull.Value, DbType.String),
                SqlHelper.CreateParameter("@Offset", offset, DbType.Int32),
                SqlHelper.CreateParameter("@PageSize", pageSize, DbType.Int32)
            };

            await using var conn = SqlHelper.ActiveProvider.CreateConnection(_connectionString);
            await conn.OpenAsync(ct);
            await using var cmd = conn.CreateCommand();
            SqlHelper.ActiveProvider.PrepareCommand(cmd, conn, null, CommandType.StoredProcedure, "dbo.sp_IngresoDiario_ListarFiltrado", ConEmpresa(spParams));
            await using var reader = await cmd.ExecuteReaderAsync(ct);

            int totalRegistros = 0;
            decimal totalMonto = 0m;
            if (await reader.ReadAsync(ct))
            {
                totalRegistros = Convert.ToInt32(reader[0]);
                totalMonto = Convert.ToDecimal(reader[1]);
            }

            if (await reader.NextResultAsync(ct))
            {
                while (await reader.ReadAsync(ct))
                {
                    items.Add(MapearIngreso(reader));
                }
            }

            return (items, totalRegistros, totalMonto);
        }

        // Postgres fallback
        var parameters = new List<DbParameter>();
        var whereClauses = new List<string> { "i.es_eliminado = FALSE" };

        if (!string.IsNullOrWhiteSpace(filtro.Texto))
        {
            string textoParam = $"%{filtro.Texto.Trim()}%";
            parameters.Add(SqlHelper.CreateParameter("@Texto", textoParam, DbType.String));
            whereClauses.Add(@"(i.descripcion ILIKE @Texto 
                             OR c.nombre ILIKE @Texto 
                             OR l.numero ILIKE @Texto 
                             OR i.numero_operacion ILIKE @Texto)");
        }

        if (!string.IsNullOrWhiteSpace(filtro.MetodoPago))
        {
            parameters.Add(SqlHelper.CreateParameter("@MetodoPago", filtro.MetodoPago.Trim(), DbType.String));
            whereClauses.Add("i.metodo_pago = @MetodoPago");
        }

        if (!string.IsNullOrWhiteSpace(filtro.ProyectoId))
        {
            parameters.Add(SqlHelper.CreateParameter("@ProyectoId", filtro.ProyectoId.Trim(), DbType.String));
            whereClauses.Add("i.proyecto_id = @ProyectoId");
        }

        if (filtro.FechaDesde != null && DateTime.TryParse(filtro.FechaDesde, out var pgFDesde))
        {
            parameters.Add(SqlHelper.CreateParameter("@FechaDesde", pgFDesde, DbType.DateTime));
            whereClauses.Add("i.fecha >= @FechaDesde");
        }

        if (filtro.FechaHasta != null && DateTime.TryParse(filtro.FechaHasta, out var pgFHasta))
        {
            parameters.Add(SqlHelper.CreateParameter("@FechaHasta", pgFHasta, DbType.DateTime));
            whereClauses.Add("i.fecha <= @FechaHasta");
        }

        string whereSql = string.Join(" AND ", whereClauses);

        string colOrden = (filtro.OrdenPor?.ToLowerInvariant()) switch
        {
            "monto" => "i.monto",
            "id" => "i.id",
            _ => "i.fecha"
        };
        string dirOrden = (filtro.OrdenDireccion?.ToLowerInvariant() == "asc") ? "ASC" : "DESC";

        int pgPage = Math.Max(1, filtro.Page);
        int pgPageSize = Math.Clamp(filtro.PageSize, 1, 100);
        int pgOffset = (pgPage - 1) * pgPageSize;

        parameters.Add(SqlHelper.CreateParameter("@Offset", pgOffset, DbType.Int32));
        parameters.Add(SqlHelper.CreateParameter("@PageSize", pgPageSize, DbType.Int32));

        string selectSql = $@"
            SELECT i.id, i.fecha, i.descripcion, i.monto, i.metodo_pago, i.proyecto_id, i.manzana_id, i.lote_id, 
                   i.cliente_id, i.numero_operacion, i.usuario_registro, i.fecha_creacion, i.es_eliminado,
                   p.titulo AS proyecto_titulo,
                   m.nombre AS manzana_nombre,
                   l.numero AS numero_lote,
                   c.nombre AS cliente_nombre
            FROM ingresos_diarios i
            LEFT JOIN proyectos p ON p.id = i.proyecto_id
            LEFT JOIN manzanas m ON m.id = i.manzana_id
            LEFT JOIN lotes l ON l.id = i.lote_id
            LEFT JOIN clientes c ON c.id = i.cliente_id
            WHERE {whereSql}
            ORDER BY {colOrden} {dirOrden}, i.id DESC
            OFFSET @Offset LIMIT @PageSize;";

        string countSql = $@"
            SELECT COUNT(*), COALESCE(SUM(i.monto), 0)
            FROM ingresos_diarios i
            LEFT JOIN proyectos p ON p.id = i.proyecto_id
            LEFT JOIN manzanas m ON m.id = i.manzana_id
            LEFT JOIN lotes l ON l.id = i.lote_id
            LEFT JOIN clientes c ON c.id = i.cliente_id
            WHERE {whereSql};";

        await using var pgConn = SqlHelper.ActiveProvider.CreateConnection(_connectionString);
        await pgConn.OpenAsync(ct);

        int pgTotalRegistros = 0;
        decimal pgTotalMonto = 0m;
        await using (var cmdCount = pgConn.CreateCommand())
        {
            var countParams = parameters
                .Where(p => !p.ParameterName.Equals("@Offset", StringComparison.OrdinalIgnoreCase) && 
                            !p.ParameterName.Equals("@PageSize", StringComparison.OrdinalIgnoreCase))
                .Select(CloneParameter)
                .ToArray();

            SqlHelper.ActiveProvider.PrepareCommand(cmdCount, pgConn, null, CommandType.Text, countSql, countParams);
            await using var countReader = await cmdCount.ExecuteReaderAsync(ct);
            if (await countReader.ReadAsync(ct))
            {
                pgTotalRegistros = Convert.ToInt32(countReader[0]);
                pgTotalMonto = Convert.ToDecimal(countReader[1]);
            }
        }

        await using (var cmdSelect = pgConn.CreateCommand())
        {
            var selectParams = parameters.Select(CloneParameter).ToArray();
            SqlHelper.ActiveProvider.PrepareCommand(cmdSelect, pgConn, null, CommandType.Text, selectSql, selectParams);
            await using var reader = await cmdSelect.ExecuteReaderAsync(ct);
            while (await reader.ReadAsync(ct))
            {
                items.Add(MapearIngreso(reader));
            }
        }

        return (items, pgTotalRegistros, pgTotalMonto);
    }

    public async Task<IngresoDiarioTotalesDto> ObtenerTotalesAsync(
        DateTime fechaInicioUtc, 
        DateTime fechaFinUtc, 
        string? proyectoId = null, 
        CancellationToken ct = default)
    {
        await EnsureTableExistsAsync(ct);

        var dto = new IngresoDiarioTotalesDto();

        if (!IsPostgres)
        {
            var spParams = new[]
            {
                SqlHelper.CreateParameter("@FechaInicio", fechaInicioUtc, DbType.DateTime),
                SqlHelper.CreateParameter("@FechaFin", fechaFinUtc, DbType.DateTime),
                SqlHelper.CreateParameter("@ProyectoId", (object?)proyectoId ?? DBNull.Value, DbType.String)
            };

            await using var conn = SqlHelper.ActiveProvider.CreateConnection(_connectionString);
            await conn.OpenAsync(ct);
            await using var cmd = conn.CreateCommand();
            SqlHelper.ActiveProvider.PrepareCommand(cmd, conn, null, CommandType.StoredProcedure, "dbo.sp_IngresoDiario_ObtenerTotales", ConEmpresa(spParams));
            await using var reader = await cmd.ExecuteReaderAsync(ct);

            // Result set 1: Totales Generales
            if (await reader.ReadAsync(ct))
            {
                dto.CantidadRegistrosTotal = Convert.ToInt32(reader[0]);
                dto.TotalGeneral = Convert.ToDecimal(reader[1]);
            }

            // Result set 2: Totales del Día
            if (await reader.NextResultAsync(ct) && await reader.ReadAsync(ct))
            {
                dto.CantidadRegistrosDia = Convert.ToInt32(reader[0]);
                dto.TotalDia = Convert.ToDecimal(reader[1]);
            }

            // Result set 3: Desglose por Método de Pago
            if (await reader.NextResultAsync(ct))
            {
                while (await reader.ReadAsync(ct))
                {
                    string metodo = reader[0]?.ToString() ?? "Otro";
                    int cantidad = Convert.ToInt32(reader[1]);
                    decimal monto = Convert.ToDecimal(reader[2]);

                    dto.TotalPorMetodoPago[metodo] = monto;
                    dto.CantidadPorMetodoPago[metodo] = cantidad;
                }
            }

            return dto;
        }

        // Postgres fallback
        string whereProyecto = string.IsNullOrWhiteSpace(proyectoId) ? "" : " AND i.proyecto_id = @ProyectoId";

        string sql = $@"
            -- Totales Generales
            SELECT COUNT(*), COALESCE(SUM(i.monto), 0)
            FROM ingresos_diarios i
            WHERE i.es_eliminado = FALSE {whereProyecto};

            -- Totales del Día
            SELECT COUNT(*), COALESCE(SUM(i.monto), 0)
            FROM ingresos_diarios i
            WHERE i.es_eliminado = FALSE 
              AND i.fecha >= @FechaInicio AND i.fecha <= @FechaFin {whereProyecto};

            -- Desglose por Método de Pago (Rango del Día)
            SELECT i.metodo_pago, COUNT(*), COALESCE(SUM(i.monto), 0)
            FROM ingresos_diarios i
            WHERE i.es_eliminado = FALSE 
              AND i.fecha >= @FechaInicio AND i.fecha <= @FechaFin {whereProyecto}
            GROUP BY i.metodo_pago;";

        var parameters = new List<DbParameter>
        {
            SqlHelper.CreateParameter("@FechaInicio", fechaInicioUtc, DbType.DateTime),
            SqlHelper.CreateParameter("@FechaFin", fechaFinUtc, DbType.DateTime)
        };
        if (!string.IsNullOrWhiteSpace(proyectoId))
        {
            parameters.Add(SqlHelper.CreateParameter("@ProyectoId", proyectoId.Trim(), DbType.String));
        }

        await using var pgConn = SqlHelper.ActiveProvider.CreateConnection(_connectionString);
        await pgConn.OpenAsync(ct);
        await using var pgCmd = pgConn.CreateCommand();
        SqlHelper.ActiveProvider.PrepareCommand(pgCmd, pgConn, null, CommandType.Text, sql, parameters.ToArray());
        await using var pgReader = await pgCmd.ExecuteReaderAsync(ct);

        if (await pgReader.ReadAsync(ct))
        {
            dto.CantidadRegistrosTotal = Convert.ToInt32(pgReader[0]);
            dto.TotalGeneral = Convert.ToDecimal(pgReader[1]);
        }

        if (await pgReader.NextResultAsync(ct) && await pgReader.ReadAsync(ct))
        {
            dto.CantidadRegistrosDia = Convert.ToInt32(pgReader[0]);
            dto.TotalDia = Convert.ToDecimal(pgReader[1]);
        }

        if (await pgReader.NextResultAsync(ct))
        {
            while (await pgReader.ReadAsync(ct))
            {
                string metodo = pgReader[0]?.ToString() ?? "Otro";
                int cantidad = Convert.ToInt32(pgReader[1]);
                decimal monto = Convert.ToDecimal(pgReader[2]);

                dto.TotalPorMetodoPago[metodo] = monto;
                dto.CantidadPorMetodoPago[metodo] = cantidad;
            }
        }

        return dto;
    }

    public async Task<bool> ExisteOperacionDuplicadaAsync(
        string metodoPago, 
        string numeroOperacion, 
        DateTime fechaInicioUtc, 
        DateTime fechaFinUtc, 
        int? ignorarId = null, 
        CancellationToken ct = default)
    {
        await EnsureTableExistsAsync(ct);

        if (string.IsNullOrWhiteSpace(numeroOperacion)) return false;

        if (!IsPostgres)
        {
            var spParams = new[]
            {
                SqlHelper.CreateParameter("@MetodoPago", metodoPago.Trim(), DbType.String),
                SqlHelper.CreateParameter("@NumeroOperacion", numeroOperacion.Trim(), DbType.String),
                SqlHelper.CreateParameter("@FechaInicio", fechaInicioUtc, DbType.DateTime),
                SqlHelper.CreateParameter("@FechaFin", fechaFinUtc, DbType.DateTime),
                SqlHelper.CreateParameter("@IgnorarId", (object?)ignorarId ?? DBNull.Value, DbType.Int32)
            };

            await using var conn = SqlHelper.ActiveProvider.CreateConnection(_connectionString);
            await conn.OpenAsync(ct);
            await using var cmd = conn.CreateCommand();
            SqlHelper.ActiveProvider.PrepareCommand(cmd, conn, null, CommandType.StoredProcedure, "dbo.sp_IngresoDiario_ExisteOperacionDuplicada", ConEmpresa(spParams));
            var result = await cmd.ExecuteScalarAsync(ct);

            return result != null && result != DBNull.Value;
        }

        // Postgres fallback
        string sql = @"SELECT 1 FROM ingresos_diarios 
            WHERE es_eliminado = FALSE 
              AND LOWER(metodo_pago) = LOWER(@metodo_pago)
              AND LOWER(numero_operacion) = LOWER(@numero_operacion)
              AND fecha >= @fecha_inicio AND fecha <= @fecha_fin
              AND (@ignorar_id IS NULL OR id <> @ignorar_id)
            LIMIT 1;";

        var parameters = new[]
        {
            SqlHelper.CreateParameter("@MetodoPago", metodoPago.Trim(), DbType.String),
            SqlHelper.CreateParameter("@NumeroOperacion", numeroOperacion.Trim(), DbType.String),
            SqlHelper.CreateParameter("@FechaInicio", fechaInicioUtc, DbType.DateTime),
            SqlHelper.CreateParameter("@FechaFin", fechaFinUtc, DbType.DateTime),
            SqlHelper.CreateParameter("@IgnorarId", (object?)ignorarId ?? DBNull.Value, DbType.Int32)
        };

        await using var pgConn = SqlHelper.ActiveProvider.CreateConnection(_connectionString);
        await pgConn.OpenAsync(ct);
        await using var pgCmd = pgConn.CreateCommand();
        SqlHelper.ActiveProvider.PrepareCommand(pgCmd, pgConn, null, CommandType.Text, sql, parameters);
        var res = await pgCmd.ExecuteScalarAsync(ct);

        return res != null && res != DBNull.Value;
    }

    private static IngresoDiario MapearIngreso(DbDataReader reader)
    {
        return new IngresoDiario
        {
            Id = GetValue<int>(reader, "Id", "id"),
            EmpresaId = GetValue<int>(reader, "EmpresaId", "empresa_id"),
            CajaId = GetValue<int>(reader, "CajaId", "caja_id"),
            Fecha = GetValue<DateTime>(reader, "Fecha", "fecha"),
            Descripcion = GetValue<string>(reader, "Descripcion", "descripcion") ?? string.Empty,
            Monto = GetValue<decimal>(reader, "Monto", "monto"),
            MetodoPago = GetValue<string>(reader, "MetodoPago", "metodo_pago") ?? "Efectivo",
            ProyectoId = GetNullableValue<string>(reader, "ProyectoId", "proyecto_id"),
            ManzanaId = GetNullableValue<string>(reader, "ManzanaId", "manzana_id"),
            LoteId = GetNullableValue<string>(reader, "LoteId", "lote_id"),
            ClienteId = GetNullableValue<string>(reader, "ClienteId", "cliente_id"),
            NumeroOperacion = GetNullableValue<string>(reader, "NumeroOperacion", "numero_operacion"),
            UsuarioRegistro = GetValue<string>(reader, "UsuarioRegistro", "usuario_registro") ?? "Sistema",
            FechaCreacion = GetValue<DateTime>(reader, "FechaCreacion", "fecha_creacion"),
            EsEliminado = GetValue<bool>(reader, "EsEliminado", "es_eliminado"),
            ProyectoTitulo = GetNullableValue<string>(reader, "ProyectoTitulo", "proyecto_titulo", "ProyectoNombre"),
            ManzanaNombre = GetNullableValue<string>(reader, "ManzanaNombre", "manzana_nombre"),
            NumeroLote = GetNullableValue<string>(reader, "NumeroLote", "numero_lote", "LoteNumero"),
            ClienteNombre = GetNullableValue<string>(reader, "ClienteNombre", "cliente_nombre")
        };
    }

    private static T GetValue<T>(DbDataReader reader, params string[] columnNames)
    {
        for (int i = 0; i < reader.FieldCount; i++)
        {
            string name = reader.GetName(i);
            if (columnNames.Any(c => c.Equals(name, StringComparison.OrdinalIgnoreCase)))
            {
                var val = reader.GetValue(i);
                if (val != DBNull.Value)
                {
                    return (T)Convert.ChangeType(val, typeof(T));
                }
            }
        }
        return default!;
    }

    private static T? GetNullableValue<T>(DbDataReader reader, params string[] columnNames) where T : class
    {
        for (int i = 0; i < reader.FieldCount; i++)
        {
            string name = reader.GetName(i);
            if (columnNames.Any(c => c.Equals(name, StringComparison.OrdinalIgnoreCase)))
            {
                var val = reader.GetValue(i);
                if (val != DBNull.Value)
                {
                    return (T)Convert.ChangeType(val, typeof(T));
                }
            }
        }
        return null;
    }

    private static DbParameter CloneParameter(DbParameter original)
    {
        return SqlHelper.CreateParameter(original.ParameterName, original.Value, original.DbType);
    }
}
