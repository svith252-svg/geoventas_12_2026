using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Data;
using System.Security.Claims;
using Microsoft.Data.SqlClient;
using AppTerrenos.Entities;
using AppTerrenos.Entities.Common;

namespace AppTerrenos.API.Controllers;

[ApiController]
[Route("api/[controller]")]
[AllowAnonymous]
public class ComprobantesController : ControllerBase
{
    private readonly IConfiguration _configuration;
    private static bool _tableEnsured = false;
    private static readonly object _lock = new();

    public ComprobantesController(IConfiguration configuration)
    {
        _configuration = configuration;
    }

    private string GetConnectionString()
    {
        return _configuration.GetConnectionString("DefaultConnection") 
            ?? throw new InvalidOperationException("Cadena de conexión 'DefaultConnection' no encontrada.");
    }

    private async Task EnsureTableAsync()
    {
        if (_tableEnsured) return;

        try
        {
            var cs = GetConnectionString();
            using var conn = new SqlConnection(cs);
            await conn.OpenAsync();
            using var cmd = conn.CreateCommand();
            cmd.CommandText = @"
            IF OBJECT_ID(N'dbo.ComprobantesPago', N'U') IS NULL
            BEGIN
                CREATE TABLE dbo.ComprobantesPago (
                    Id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
                    TipoComprobante NVARCHAR(20) NOT NULL,
                    Serie NVARCHAR(10) NOT NULL,
                    Numero INT NOT NULL,
                    NumeroComprobante NVARCHAR(30) NOT NULL,
                    TipoDocumento NVARCHAR(10) NOT NULL,
                    NumeroDocumento NVARCHAR(20) NOT NULL,
                    NombreCliente NVARCHAR(200) NOT NULL,
                    Direccion NVARCHAR(300) NULL,
                    Concepto NVARCHAR(500) NOT NULL,
                    Moneda NVARCHAR(10) NOT NULL DEFAULT 'PEN',
                    MontoTotal DECIMAL(18,2) NOT NULL DEFAULT 0.00,
                    Subtotal DECIMAL(18,2) NOT NULL DEFAULT 0.00,
                    Igv DECIMAL(18,2) NOT NULL DEFAULT 0.00,
                    PorcentajeIgv DECIMAL(5,2) NOT NULL DEFAULT 18.00,
                    VentaAfectaIgv BIT NOT NULL DEFAULT 1,
                    MetodoPago NVARCHAR(50) NULL,
                    NroOperacion NVARCHAR(50) NULL,
                    FechaEmision DATETIME NOT NULL DEFAULT GETDATE(),
                    PagoId VARCHAR(50) NULL,
                    ClienteId VARCHAR(50) NULL,
                    ProyectoId VARCHAR(50) NULL,
                    ProyectoNombre NVARCHAR(150) NULL,
                    ManzanaNombre NVARCHAR(50) NULL,
                    NumeroLote NVARCHAR(50) NULL,
                    AsesorId VARCHAR(50) NULL,
                    AsesorNombre NVARCHAR(150) NULL,
                    Estado NVARCHAR(20) NOT NULL DEFAULT 'Emitido',
                    Observaciones NVARCHAR(500) NULL,
                    EmpresaId INT NULL,
                    Empresa NVARCHAR(150) NULL,
                    CreadoPor NVARCHAR(150) NULL
                );
            END;

            IF OBJECT_ID(N'dbo.ClienteEmpresa', N'U') IS NULL
            BEGIN
                CREATE TABLE dbo.ClienteEmpresa (
                    Id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
                    Ruc NVARCHAR(20) NOT NULL,
                    RazonSocial NVARCHAR(250) NOT NULL,
                    Direccion NVARCHAR(300) NULL,
                    ClienteId NVARCHAR(50) NULL,
                    FechaRegistro DATETIME NOT NULL DEFAULT GETDATE(),
                    FechaModificacion DATETIME NULL,
                    Activo BIT NOT NULL DEFAULT 1
                );
                CREATE NONCLUSTERED INDEX IX_ClienteEmpresa_Ruc ON dbo.ClienteEmpresa(Ruc);
            END;";
            await cmd.ExecuteNonQueryAsync();
            lock (_lock)
            {
                _tableEnsured = true;
            }
        }
        catch (Exception ex)
        {
            Console.WriteLine($"[AVISO EnsureTableAsync ComprobantesPago]: {ex.Message}");
        }
    }

    [HttpGet]
    public async Task<IActionResult> Listar([FromQuery] string? desde, [FromQuery] string? hasta, [FromQuery] string? tipo, [FromQuery] string? pagoId)
    {
        await EnsureTableAsync();
        try
        {
            var lista = new List<ComprobantePago>();
            var cs = GetConnectionString();
            using var conn = new SqlConnection(cs);
            await conn.OpenAsync();

            var query = "SELECT * FROM dbo.ComprobantesPago WHERE 1=1";
            using var cmd = conn.CreateCommand();

            if (!string.IsNullOrWhiteSpace(tipo))
            {
                query += " AND TipoComprobante = @Tipo";
                cmd.Parameters.Add(new SqlParameter("@Tipo", SqlDbType.NVarChar, 20) { Value = tipo });
            }

            if (!string.IsNullOrWhiteSpace(pagoId))
            {
                query += " AND PagoId = @PagoId";
                cmd.Parameters.Add(new SqlParameter("@PagoId", SqlDbType.VarChar, 50) { Value = pagoId });
            }

            if (DateTime.TryParse(desde, out var fDesde))
            {
                query += " AND FechaEmision >= @Desde";
                cmd.Parameters.Add(new SqlParameter("@Desde", SqlDbType.DateTime) { Value = fDesde.Date });
            }

            if (DateTime.TryParse(hasta, out var fHasta))
            {
                query += " AND FechaEmision <= @Hasta";
                cmd.Parameters.Add(new SqlParameter("@Hasta", SqlDbType.DateTime) { Value = fHasta.Date.AddDays(1).AddSeconds(-1) });
            }

            query += " ORDER BY FechaEmision DESC, Id DESC";
            cmd.CommandText = query;

            using var reader = await cmd.ExecuteReaderAsync();
            while (await reader.ReadAsync())
            {
                lista.Add(new ComprobantePago
                {
                    Id = Convert.ToInt32(reader["Id"]),
                    TipoComprobante = reader["TipoComprobante"].ToString() ?? "Boleta",
                    Serie = reader["Serie"].ToString() ?? "",
                    Numero = Convert.ToInt32(reader["Numero"]),
                    NumeroComprobante = reader["NumeroComprobante"].ToString() ?? "",
                    TipoDocumento = reader["TipoDocumento"].ToString() ?? "DNI",
                    NumeroDocumento = reader["NumeroDocumento"].ToString() ?? "",
                    NombreCliente = reader["NombreCliente"].ToString() ?? "",
                    Direccion = reader["Direccion"] != DBNull.Value ? reader["Direccion"].ToString() : null,
                    Concepto = reader["Concepto"].ToString() ?? "",
                    Moneda = reader["Moneda"].ToString() ?? "PEN",
                    MontoTotal = Convert.ToDecimal(reader["MontoTotal"]),
                    Subtotal = Convert.ToDecimal(reader["Subtotal"]),
                    Igv = Convert.ToDecimal(reader["Igv"]),
                    PorcentajeIgv = reader["PorcentajeIgv"] != DBNull.Value ? Convert.ToDecimal(reader["PorcentajeIgv"]) : 18.00m,
                    VentaAfectaIgv = reader["VentaAfectaIgv"] == DBNull.Value || Convert.ToBoolean(reader["VentaAfectaIgv"]),
                    MetodoPago = reader["MetodoPago"] != DBNull.Value ? reader["MetodoPago"].ToString() : null,
                    NroOperacion = reader["NroOperacion"] != DBNull.Value ? reader["NroOperacion"].ToString() : null,
                    FechaEmision = Convert.ToDateTime(reader["FechaEmision"]),
                    PagoId = reader["PagoId"] != DBNull.Value ? reader["PagoId"].ToString() : null,
                    ClienteId = reader["ClienteId"] != DBNull.Value ? reader["ClienteId"].ToString() : null,
                    ProyectoId = reader["ProyectoId"] != DBNull.Value ? reader["ProyectoId"].ToString() : null,
                    ProyectoNombre = reader["ProyectoNombre"] != DBNull.Value ? reader["ProyectoNombre"].ToString() : null,
                    ManzanaNombre = reader["ManzanaNombre"] != DBNull.Value ? reader["ManzanaNombre"].ToString() : null,
                    NumeroLote = reader["NumeroLote"] != DBNull.Value ? reader["NumeroLote"].ToString() : null,
                    AsesorId = reader["AsesorId"] != DBNull.Value ? reader["AsesorId"].ToString() : null,
                    AsesorNombre = reader["AsesorNombre"] != DBNull.Value ? reader["AsesorNombre"].ToString() : null,
                    Estado = reader["Estado"].ToString() ?? "Emitido",
                    Observaciones = reader["Observaciones"] != DBNull.Value ? reader["Observaciones"].ToString() : null,
                    EmpresaId = reader["EmpresaId"] != DBNull.Value ? Convert.ToInt32(reader["EmpresaId"]) : null,
                    Empresa = reader["Empresa"] != DBNull.Value ? reader["Empresa"].ToString() : null,
                    CreadoPor = reader["CreadoPor"] != DBNull.Value ? reader["CreadoPor"].ToString() : null
                });
            }

            return Ok(ApiResponse<IEnumerable<ComprobantePago>>.Ok(lista, "Comprobantes obtenidos exitosamente."));
        }
        catch (Exception ex)
        {
            return StatusCode(500, ApiResponse<IEnumerable<ComprobantePago>>.Fail($"Error al listar comprobantes: {ex.Message}"));
        }
    }

    [HttpGet("siguiente-numero")]
    public async Task<IActionResult> SiguienteNumero([FromQuery] string tipo = "Boleta")
    {
        await EnsureTableAsync();
        try
        {
            var tipoNormalizado = tipo.Equals("Factura", StringComparison.OrdinalIgnoreCase) ? "Factura" : "Boleta";
            var serie = tipoNormalizado == "Factura" ? "F001" : "B001";

            var cs = GetConnectionString();
            using var conn = new SqlConnection(cs);
            await conn.OpenAsync();

            var query = "SELECT ISNULL(MAX(Numero), 0) + 1 FROM dbo.ComprobantesPago WHERE TipoComprobante = @Tipo AND Serie = @Serie";
            using var cmd = new SqlCommand(query, conn);
            cmd.Parameters.Add(new SqlParameter("@Tipo", SqlDbType.NVarChar, 20) { Value = tipoNormalizado });
            cmd.Parameters.Add(new SqlParameter("@Serie", SqlDbType.NVarChar, 10) { Value = serie });

            var result = await cmd.ExecuteScalarAsync();
            var siguienteNumero = Convert.ToInt32(result);
            var numeroComprobante = $"{serie}-{siguienteNumero.ToString().PadLeft(8, '0')}";

            return Ok(ApiResponse<object>.Ok(new
            {
                tipo = tipoNormalizado,
                serie = serie,
                numero = siguienteNumero,
                numeroComprobante = numeroComprobante
            }, "Siguiente correlativo obtenido."));
        }
        catch (Exception ex)
        {
            return StatusCode(500, ApiResponse<object>.Fail($"Error al obtener correlativo: {ex.Message}"));
        }
    }

    [HttpPost]
    public async Task<IActionResult> Guardar([FromBody] ComprobantePago dto)
    {
        await EnsureTableAsync();
        if (dto == null)
            return BadRequest(ApiResponse<ComprobantePago>.Fail("Datos de comprobante inválidos."));

        if (string.IsNullOrWhiteSpace(dto.NombreCliente))
            return BadRequest(ApiResponse<ComprobantePago>.Fail("El nombre o razón social es obligatorio."));

        if (string.IsNullOrWhiteSpace(dto.NumeroDocumento))
            return BadRequest(ApiResponse<ComprobantePago>.Fail("El número de documento (DNI o RUC) es obligatorio."));

        try
        {
            var tipoNormalizado = dto.TipoComprobante?.Equals("Factura", StringComparison.OrdinalIgnoreCase) == true ? "Factura" : "Boleta";
            var defaultSerie = tipoNormalizado == "Factura" ? "F001" : "B001";
            var serie = !string.IsNullOrWhiteSpace(dto.Serie) ? dto.Serie.Trim().ToUpper() : defaultSerie;

            var cs = GetConnectionString();
            using var conn = new SqlConnection(cs);
            await conn.OpenAsync();

            // Calcular número correlativo si no viene especificado
            int numero = dto.Numero;
            if (numero <= 0)
            {
                var queryNum = "SELECT ISNULL(MAX(Numero), 0) + 1 FROM dbo.ComprobantesPago WHERE TipoComprobante = @Tipo AND Serie = @Serie";
                using var cmdNum = new SqlCommand(queryNum, conn);
                cmdNum.Parameters.Add(new SqlParameter("@Tipo", SqlDbType.NVarChar, 20) { Value = tipoNormalizado });
                cmdNum.Parameters.Add(new SqlParameter("@Serie", SqlDbType.NVarChar, 10) { Value = serie });
                numero = Convert.ToInt32(await cmdNum.ExecuteScalarAsync());
            }

            var numeroComprobante = $"{serie}-{numero.ToString().PadLeft(8, '0')}";
            var tipoDoc = tipoNormalizado == "Factura" ? "RUC" : "DNI";

            // Cálculo económico
            var montoTotal = dto.MontoTotal;
            var afectaIgv = dto.VentaAfectaIgv;
            var pctIgv = dto.PorcentajeIgv > 0 ? dto.PorcentajeIgv : 18.00m;
            decimal subtotal = montoTotal;
            decimal igv = 0.00m;

            if (afectaIgv)
            {
                subtotal = Math.Round(montoTotal / (1m + (pctIgv / 100m)), 2);
                igv = montoTotal - subtotal;
            }

            var insertSql = @"
            INSERT INTO dbo.ComprobantesPago (
                TipoComprobante, Serie, Numero, NumeroComprobante, TipoDocumento, NumeroDocumento,
                NombreCliente, Direccion, Concepto, Moneda, MontoTotal, Subtotal, Igv,
                PorcentajeIgv, VentaAfectaIgv, MetodoPago, NroOperacion, FechaEmision,
                PagoId, ClienteId, ProyectoId, ProyectoNombre, ManzanaNombre, NumeroLote,
                AsesorId, AsesorNombre, Estado, Observaciones, EmpresaId, Empresa, CreadoPor
            )
            OUTPUT INSERTED.Id
            VALUES (
                @TipoComprobante, @Serie, @Numero, @NumeroComprobante, @TipoDocumento, @NumeroDocumento,
                @NombreCliente, @Direccion, @Concepto, @Moneda, @MontoTotal, @Subtotal, @Igv,
                @PorcentajeIgv, @VentaAfectaIgv, @MetodoPago, @NroOperacion, @FechaEmision,
                @PagoId, @ClienteId, @ProyectoId, @ProyectoNombre, @ManzanaNombre, @NumeroLote,
                @AsesorId, @AsesorNombre, @Estado, @Observaciones, @EmpresaId, @Empresa, @CreadoPor
            );";

            using var cmdInsert = new SqlCommand(insertSql, conn);
            cmdInsert.Parameters.Add(new SqlParameter("@TipoComprobante", SqlDbType.NVarChar, 20) { Value = tipoNormalizado });
            cmdInsert.Parameters.Add(new SqlParameter("@Serie", SqlDbType.NVarChar, 10) { Value = serie });
            cmdInsert.Parameters.Add(new SqlParameter("@Numero", SqlDbType.Int) { Value = numero });
            cmdInsert.Parameters.Add(new SqlParameter("@NumeroComprobante", SqlDbType.NVarChar, 30) { Value = numeroComprobante });
            cmdInsert.Parameters.Add(new SqlParameter("@TipoDocumento", SqlDbType.NVarChar, 10) { Value = tipoDoc });
            cmdInsert.Parameters.Add(new SqlParameter("@NumeroDocumento", SqlDbType.NVarChar, 20) { Value = dto.NumeroDocumento.Trim() });
            cmdInsert.Parameters.Add(new SqlParameter("@NombreCliente", SqlDbType.NVarChar, 200) { Value = dto.NombreCliente.Trim() });
            cmdInsert.Parameters.Add(new SqlParameter("@Direccion", SqlDbType.NVarChar, 300) { Value = (object?)dto.Direccion?.Trim() ?? DBNull.Value });
            cmdInsert.Parameters.Add(new SqlParameter("@Concepto", SqlDbType.NVarChar, 500) { Value = dto.Concepto.Trim() });
            cmdInsert.Parameters.Add(new SqlParameter("@Moneda", SqlDbType.NVarChar, 10) { Value = "PEN" });
            cmdInsert.Parameters.Add(new SqlParameter("@MontoTotal", SqlDbType.Decimal) { Value = montoTotal, Precision = 18, Scale = 2 });
            cmdInsert.Parameters.Add(new SqlParameter("@Subtotal", SqlDbType.Decimal) { Value = subtotal, Precision = 18, Scale = 2 });
            cmdInsert.Parameters.Add(new SqlParameter("@Igv", SqlDbType.Decimal) { Value = igv, Precision = 18, Scale = 2 });
            cmdInsert.Parameters.Add(new SqlParameter("@PorcentajeIgv", SqlDbType.Decimal) { Value = pctIgv, Precision = 5, Scale = 2 });
            cmdInsert.Parameters.Add(new SqlParameter("@VentaAfectaIgv", SqlDbType.Bit) { Value = afectaIgv });
            cmdInsert.Parameters.Add(new SqlParameter("@MetodoPago", SqlDbType.NVarChar, 50) { Value = (object?)dto.MetodoPago ?? "Efectivo" });
            cmdInsert.Parameters.Add(new SqlParameter("@NroOperacion", SqlDbType.NVarChar, 50) { Value = (object?)dto.NroOperacion ?? DBNull.Value });
            cmdInsert.Parameters.Add(new SqlParameter("@FechaEmision", SqlDbType.DateTime) { Value = dto.FechaEmision == default ? DateTime.UtcNow : dto.FechaEmision });
            cmdInsert.Parameters.Add(new SqlParameter("@PagoId", SqlDbType.VarChar, 50) { Value = (object?)dto.PagoId ?? DBNull.Value });
            cmdInsert.Parameters.Add(new SqlParameter("@ClienteId", SqlDbType.VarChar, 50) { Value = (object?)dto.ClienteId ?? DBNull.Value });
            cmdInsert.Parameters.Add(new SqlParameter("@ProyectoId", SqlDbType.VarChar, 50) { Value = (object?)dto.ProyectoId ?? DBNull.Value });
            cmdInsert.Parameters.Add(new SqlParameter("@ProyectoNombre", SqlDbType.NVarChar, 150) { Value = (object?)dto.ProyectoNombre ?? DBNull.Value });
            cmdInsert.Parameters.Add(new SqlParameter("@ManzanaNombre", SqlDbType.NVarChar, 50) { Value = (object?)dto.ManzanaNombre ?? DBNull.Value });
            cmdInsert.Parameters.Add(new SqlParameter("@NumeroLote", SqlDbType.NVarChar, 50) { Value = (object?)dto.NumeroLote ?? DBNull.Value });
            cmdInsert.Parameters.Add(new SqlParameter("@AsesorId", SqlDbType.VarChar, 50) { Value = (object?)dto.AsesorId ?? DBNull.Value });
            cmdInsert.Parameters.Add(new SqlParameter("@AsesorNombre", SqlDbType.NVarChar, 150) { Value = (object?)dto.AsesorNombre ?? DBNull.Value });
            cmdInsert.Parameters.Add(new SqlParameter("@Estado", SqlDbType.NVarChar, 20) { Value = "Emitido" });
            cmdInsert.Parameters.Add(new SqlParameter("@Observaciones", SqlDbType.NVarChar, 500) { Value = (object?)dto.Observaciones ?? DBNull.Value });
            cmdInsert.Parameters.Add(new SqlParameter("@EmpresaId", SqlDbType.Int) { Value = (object?)dto.EmpresaId ?? 1 });
            cmdInsert.Parameters.Add(new SqlParameter("@Empresa", SqlDbType.NVarChar, 150) { Value = (object?)dto.Empresa ?? "Inmobiliaria Geoventas" });
            cmdInsert.Parameters.Add(new SqlParameter("@CreadoPor", SqlDbType.NVarChar, 150) { Value = (object?)User.Identity?.Name ?? "Usuario" });

            var newId = Convert.ToInt32(await cmdInsert.ExecuteScalarAsync());

            // Si es Factura, guardar o actualizar automáticamente en la tabla ClienteEmpresa
            if (tipoNormalizado == "Factura" && !string.IsNullOrWhiteSpace(dto.NumeroDocumento))
            {
                try
                {
                    var sqlEmpresa = @"
                    SET QUOTED_IDENTIFIER ON;
                    SET ANSI_NULLS ON;
                    IF EXISTS (SELECT 1 FROM dbo.ClienteEmpresa WHERE Ruc = @Ruc)
                    BEGIN
                        UPDATE dbo.ClienteEmpresa
                        SET RazonSocial = @RazonSocial,
                            Direccion = @Direccion,
                            ClienteId = ISNULL(@ClienteId, ClienteId),
                            FechaModificacion = GETDATE(),
                            Activo = 1
                        WHERE Ruc = @Ruc;
                    END
                    ELSE
                    BEGIN
                        INSERT INTO dbo.ClienteEmpresa (Ruc, RazonSocial, Direccion, ClienteId, FechaRegistro, Activo)
                        VALUES (@Ruc, @RazonSocial, @Direccion, @ClienteId, GETDATE(), 1);
                    END";
                    using var cmdEmp = new SqlCommand(sqlEmpresa, conn);
                    cmdEmp.Parameters.Add(new SqlParameter("@Ruc", SqlDbType.NVarChar, 20) { Value = dto.NumeroDocumento.Trim() });
                    cmdEmp.Parameters.Add(new SqlParameter("@RazonSocial", SqlDbType.NVarChar, 250) { Value = dto.NombreCliente.Trim() });
                    cmdEmp.Parameters.Add(new SqlParameter("@Direccion", SqlDbType.NVarChar, 300) { Value = (object?)dto.Direccion?.Trim() ?? DBNull.Value });
                    cmdEmp.Parameters.Add(new SqlParameter("@ClienteId", SqlDbType.NVarChar, 50) { Value = (object?)dto.ClienteId ?? DBNull.Value });
                    await cmdEmp.ExecuteNonQueryAsync();
                }
                catch (Exception exEmp)
                {
                    Console.WriteLine($"[AVISO Guardar ClienteEmpresa]: {exEmp.Message}");
                }
            }

            dto.Id = newId;
            dto.TipoComprobante = tipoNormalizado;
            dto.Serie = serie;
            dto.Numero = numero;
            dto.NumeroComprobante = numeroComprobante;
            dto.TipoDocumento = tipoDoc;
            dto.Subtotal = subtotal;
            dto.Igv = igv;
            dto.MontoTotal = montoTotal;

            return Ok(ApiResponse<ComprobantePago>.Ok(dto, "Comprobante emitido y guardado exitosamente."));
        }
        catch (Exception ex)
        {
            return StatusCode(500, ApiResponse<ComprobantePago>.Fail($"Error al guardar comprobante: {ex.Message}"));
        }
    }

    [HttpGet("cliente-empresa/{ruc}")]
    public async Task<IActionResult> ObtenerClienteEmpresa(string ruc)
    {
        await EnsureTableAsync();
        if (string.IsNullOrWhiteSpace(ruc))
            return BadRequest(ApiResponse<ClienteEmpresa>.Fail("El RUC es requerido."));

        try
        {
            var cs = GetConnectionString();
            using var conn = new SqlConnection(cs);
            await conn.OpenAsync();
            var sql = "SELECT TOP 1 Id, Ruc, RazonSocial, Direccion, ClienteId, FechaRegistro, FechaModificacion, Activo FROM dbo.ClienteEmpresa WHERE Ruc = @Ruc AND Activo = 1";
            using var cmd = new SqlCommand(sql, conn);
            cmd.Parameters.Add(new SqlParameter("@Ruc", SqlDbType.NVarChar, 20) { Value = ruc.Trim() });
            using var reader = await cmd.ExecuteReaderAsync();
            if (await reader.ReadAsync())
            {
                var emp = new ClienteEmpresa
                {
                    Id = Convert.ToInt32(reader["Id"]),
                    Ruc = reader["Ruc"].ToString() ?? "",
                    RazonSocial = reader["RazonSocial"].ToString() ?? "",
                    Direccion = reader["Direccion"] != DBNull.Value ? reader["Direccion"].ToString() : null,
                    ClienteId = reader["ClienteId"] != DBNull.Value ? reader["ClienteId"].ToString() : null,
                    FechaRegistro = Convert.ToDateTime(reader["FechaRegistro"]),
                    FechaModificacion = reader["FechaModificacion"] != DBNull.Value ? Convert.ToDateTime(reader["FechaModificacion"]) : null,
                    Activo = Convert.ToBoolean(reader["Activo"])
                };
                return Ok(ApiResponse<ClienteEmpresa>.Ok(emp, "Empresa encontrada."));
            }
            return NotFound(ApiResponse<ClienteEmpresa>.Fail("Empresa no registrada con este RUC."));
        }
        catch (Exception ex)
        {
            return StatusCode(500, ApiResponse<ClienteEmpresa>.Fail($"Error al consultar empresa: {ex.Message}"));
        }
    }

    [HttpPost("cliente-empresa")]
    public async Task<IActionResult> GuardarClienteEmpresa([FromBody] ClienteEmpresa dto)
    {
        await EnsureTableAsync();
        if (dto == null || string.IsNullOrWhiteSpace(dto.Ruc) || string.IsNullOrWhiteSpace(dto.RazonSocial))
            return BadRequest(ApiResponse<ClienteEmpresa>.Fail("RUC y Razón Social son requeridos."));

        try
        {
            var cs = GetConnectionString();
            using var conn = new SqlConnection(cs);
            await conn.OpenAsync();
            var sql = @"
            SET QUOTED_IDENTIFIER ON;
            SET ANSI_NULLS ON;
            IF EXISTS (SELECT 1 FROM dbo.ClienteEmpresa WHERE Ruc = @Ruc)
            BEGIN
                UPDATE dbo.ClienteEmpresa
                SET RazonSocial = @RazonSocial,
                    Direccion = @Direccion,
                    ClienteId = ISNULL(@ClienteId, ClienteId),
                    FechaModificacion = GETDATE(),
                    Activo = 1
                WHERE Ruc = @Ruc;
                SELECT TOP 1 Id, Ruc, RazonSocial, Direccion, ClienteId, FechaRegistro, FechaModificacion, Activo FROM dbo.ClienteEmpresa WHERE Ruc = @Ruc;
            END
            ELSE
            BEGIN
                INSERT INTO dbo.ClienteEmpresa (Ruc, RazonSocial, Direccion, ClienteId, FechaRegistro, Activo)
                OUTPUT INSERTED.Id, INSERTED.Ruc, INSERTED.RazonSocial, INSERTED.Direccion, INSERTED.ClienteId, INSERTED.FechaRegistro, INSERTED.FechaModificacion, INSERTED.Activo
                VALUES (@Ruc, @RazonSocial, @Direccion, @ClienteId, GETDATE(), 1);
            END";
            using var cmd = new SqlCommand(sql, conn);
            cmd.Parameters.Add(new SqlParameter("@Ruc", SqlDbType.NVarChar, 20) { Value = dto.Ruc.Trim() });
            cmd.Parameters.Add(new SqlParameter("@RazonSocial", SqlDbType.NVarChar, 250) { Value = dto.RazonSocial.Trim() });
            cmd.Parameters.Add(new SqlParameter("@Direccion", SqlDbType.NVarChar, 300) { Value = (object?)dto.Direccion?.Trim() ?? DBNull.Value });
            cmd.Parameters.Add(new SqlParameter("@ClienteId", SqlDbType.NVarChar, 50) { Value = (object?)dto.ClienteId ?? DBNull.Value });
            using var reader = await cmd.ExecuteReaderAsync();
            if (await reader.ReadAsync())
            {
                dto.Id = Convert.ToInt32(reader["Id"]);
                dto.Ruc = reader["Ruc"].ToString() ?? dto.Ruc;
                dto.RazonSocial = reader["RazonSocial"].ToString() ?? dto.RazonSocial;
                dto.Direccion = reader["Direccion"] != DBNull.Value ? reader["Direccion"].ToString() : null;
                dto.ClienteId = reader["ClienteId"] != DBNull.Value ? reader["ClienteId"].ToString() : null;
                dto.FechaRegistro = Convert.ToDateTime(reader["FechaRegistro"]);
                dto.Activo = Convert.ToBoolean(reader["Activo"]);
            }
            return Ok(ApiResponse<ClienteEmpresa>.Ok(dto, "Empresa registrada o actualizada correctamente."));
        }
        catch (Exception ex)
        {
            return StatusCode(500, ApiResponse<ClienteEmpresa>.Fail($"Error al guardar empresa: {ex.Message}"));
        }
    }
}

