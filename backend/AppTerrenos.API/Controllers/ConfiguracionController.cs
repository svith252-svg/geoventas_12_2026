using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Data;
using System.Security.Claims;
using Microsoft.Data.SqlClient;
using AppTerrenos.DAL.ApplicationBlocks;
using AppTerrenos.Entities;
using AppTerrenos.Entities.Common;

namespace AppTerrenos.API.Controllers;

[ApiController]
[Route("api/[controller]")]
[Route("api/configuraciones")]
[Route("api/otras-configuraciones")]
[AllowAnonymous]
public class ConfiguracionController : ControllerBase
{
    private readonly IConfiguration _configuration;
    private static bool _tableEnsured = false;
    private static readonly object _lock = new();

    public ConfiguracionController(IConfiguration configuration)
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
            string sql = @"
            SET QUOTED_IDENTIFIER ON;
            SET ANSI_NULLS ON;
            IF OBJECT_ID(N'dbo.ConfiguracionSistema', N'U') IS NULL
            BEGIN
                CREATE TABLE dbo.ConfiguracionSistema (
                    Id INT NOT NULL PRIMARY KEY DEFAULT 1,
                    NumeroCuotas INT NOT NULL DEFAULT 12,
                    PorcentajeInicial DECIMAL(5,2) NOT NULL DEFAULT 10.00,
                    PorcentajeFinanciamiento DECIMAL(5,2) NOT NULL DEFAULT 90.00,
                    TasaInteresAnual DECIMAL(5,2) NOT NULL DEFAULT 0.00,
                    DiaPagoMensual INT NOT NULL DEFAULT 15,
                    DiasVigenciaSeparacion INT NOT NULL DEFAULT 15,
                    FechaActualizacion DATETIME NOT NULL DEFAULT GETDATE(),
                    EmpresaId INT NULL,
                    Empresa NVARCHAR(150) NULL
                );

                INSERT INTO dbo.ConfiguracionSistema (Id, NumeroCuotas, PorcentajeInicial, PorcentajeFinanciamiento, TasaInteresAnual, DiaPagoMensual, DiasVigenciaSeparacion, FechaActualizacion, EmpresaId, Empresa)
                VALUES (1, 12, 10.00, 90.00, 0.00, 15, 15, GETDATE(), 1, N'Inmobiliaria Geoventas');
            END
            ELSE
            BEGIN
                IF COL_LENGTH('dbo.ConfiguracionSistema', 'PorcentajeFinanciamiento') IS NULL
                BEGIN
                    ALTER TABLE dbo.ConfiguracionSistema ADD PorcentajeFinanciamiento DECIMAL(5,2) NULL;
                    UPDATE dbo.ConfiguracionSistema SET PorcentajeFinanciamiento = 100.00 - PorcentajeInicial WHERE PorcentajeFinanciamiento IS NULL;
                END;

                IF COL_LENGTH('dbo.ConfiguracionSistema', 'EmpresaId') IS NULL
                    ALTER TABLE dbo.ConfiguracionSistema ADD EmpresaId INT NULL;

                IF COL_LENGTH('dbo.ConfiguracionSistema', 'Empresa') IS NULL
                    ALTER TABLE dbo.ConfiguracionSistema ADD Empresa NVARCHAR(150) NULL;

                IF COL_LENGTH('dbo.ConfiguracionSistema', 'VentaAfectaIgv') IS NULL
                    ALTER TABLE dbo.ConfiguracionSistema ADD VentaAfectaIgv BIT NOT NULL DEFAULT 1;

                IF COL_LENGTH('dbo.ConfiguracionSistema', 'PorcentajeIgv') IS NULL
                    ALTER TABLE dbo.ConfiguracionSistema ADD PorcentajeIgv DECIMAL(5,2) NOT NULL DEFAULT 18.00;

                IF COL_LENGTH('dbo.ConfiguracionSistema', 'TipoImpresion') IS NULL
                    ALTER TABLE dbo.ConfiguracionSistema ADD TipoImpresion NVARCHAR(50) NOT NULL DEFAULT 'A4';
            END;

            IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = 'FK_ConfiguracionSistema_Empresa')
            BEGIN
                BEGIN TRY
                    ALTER TABLE dbo.ConfiguracionSistema WITH CHECK ADD CONSTRAINT FK_ConfiguracionSistema_Empresa FOREIGN KEY (EmpresaId) REFERENCES dbo.Empresa(Id);
                END TRY
                BEGIN CATCH END CATCH;
            END;
            ";

            await SqlHelper.ExecuteNonQueryAsync(cs, CommandType.Text, sql);
            lock (_lock)
            {
                _tableEnsured = true;
            }
        }
        catch (Exception ex)
        {
            Console.WriteLine($"[AVISO EnsureTableAsync ConfiguracionSistema]: {ex.Message}");
        }
    }

    private async Task<(int EmpresaId, string EmpresaNombre)> ResolverEmpresaAsync(int? dtoEmpresaId)
    {
        // 1. Dto si viene especificado
        if (dtoEmpresaId.HasValue && dtoEmpresaId.Value > 0)
        {
            try
            {
                var cs = GetConnectionString();
                var nombreObj = await SqlHelper.ExecuteScalarAsync(cs, CommandType.Text, 
                    "SELECT TOP 1 Nombre FROM dbo.Empresa WHERE Id = @Id;", 
                    new[] { new SqlParameter("@Id", dtoEmpresaId.Value) });
                if (nombreObj != null && nombreObj != DBNull.Value)
                    return (dtoEmpresaId.Value, nombreObj.ToString() ?? "Inmobiliaria Geoventas");
            }
            catch {}
            return (dtoEmpresaId.Value, "Inmobiliaria Geoventas");
        }

        // 2. Claims de usuario en el token JWT
        var claimEmpresaId = User.FindFirst("EmpresaId")?.Value 
                          ?? User.FindFirst("empresaId")?.Value 
                          ?? User.FindFirst(ClaimTypes.PrimaryGroupSid)?.Value;
        if (!string.IsNullOrWhiteSpace(claimEmpresaId) && int.TryParse(claimEmpresaId, out int cId) && cId > 0)
        {
            var claimEmpresaNom = User.FindFirst("EmpresaNombre")?.Value ?? User.FindFirst("empresa")?.Value;
            if (!string.IsNullOrWhiteSpace(claimEmpresaNom))
                return (cId, claimEmpresaNom);

            try
            {
                var cs = GetConnectionString();
                var nombreObj = await SqlHelper.ExecuteScalarAsync(cs, CommandType.Text, 
                    "SELECT TOP 1 Nombre FROM dbo.Empresa WHERE Id = @Id;", 
                    new[] { new SqlParameter("@Id", cId) });
                if (nombreObj != null && nombreObj != DBNull.Value)
                    return (cId, nombreObj.ToString() ?? "Inmobiliaria Geoventas");
            }
            catch {}
            return (cId, "Inmobiliaria Geoventas");
        }

        // 3. Primera empresa activa en base de datos
        try
        {
            var cs = GetConnectionString();
            string sqlEmp = "SELECT TOP 1 Id, Nombre FROM dbo.Empresa WHERE Activo = 1 ORDER BY Id ASC;";
            await using var reader = await SqlHelper.ExecuteReaderAsync(cs, CommandType.Text, sqlEmp);
            if (await reader.ReadAsync())
            {
                int id = Convert.ToInt32(reader["Id"]);
                string nom = reader["Nombre"]?.ToString() ?? "Inmobiliaria Geoventas";
                return (id, nom);
            }
        }
        catch {}

        return (1, "Inmobiliaria Geoventas");
    }

    /// <summary>
    /// Obtiene la configuración general del sistema (Número de cuotas, Porcentaje de Inicial, Porcentaje de Financiamiento, etc.)
    /// </summary>
    [HttpGet]
    [AllowAnonymous]
    [ProducesResponseType(typeof(ApiResponse<ConfiguracionSistema>), StatusCodes.Status200OK)]
    public async Task<IActionResult> ObtenerConfiguracion()
    {
        await EnsureTableAsync();
        var (empresaId, _) = await ResolverEmpresaAsync(null);

        var config = new ConfiguracionSistema
        {
            Id = 1,
            EmpresaId = empresaId,
            NumeroCuotas = 12,
            PorcentajeInicial = 10.00m,
            PorcentajeFinanciamiento = 90.00m,
            TasaInteresAnual = 0.00m,
            DiaPagoMensual = 15,
            DiasVigenciaSeparacion = 15,
            VentaAfectaIgv = true,
            PorcentajeIgv = 18.00m,
            FechaActualizacion = DateTime.Now
        };

        try
        {
            var cs = GetConnectionString();
            string sql = @"SELECT TOP 1 Id, NumeroCuotas, PorcentajeInicial,
                                  ISNULL(PorcentajeFinanciamiento, 100.00 - PorcentajeInicial) AS PorcentajeFinanciamiento,
                                  TasaInteresAnual, DiaPagoMensual, DiasVigenciaSeparacion,
                                  ISNULL(VentaAfectaIgv, 1) AS VentaAfectaIgv,
                                  ISNULL(PorcentajeIgv, 18.00) AS PorcentajeIgv,
                                  ISNULL(TipoImpresion, 'A4') AS TipoImpresion,
                                  FechaActualizacion, EmpresaId
                           FROM dbo.ConfiguracionSistema
                           ORDER BY CASE WHEN EmpresaId=@EmpresaId THEN 0 ELSE 1 END, Id ASC;";
            var parameters = new[] { new SqlParameter("@EmpresaId", SqlDbType.Int) { Value = empresaId } };
            await using var reader = await SqlHelper.ExecuteReaderAsync(cs, CommandType.Text, sql, parameters);
            if (await reader.ReadAsync())
            {
                config.Id = Convert.ToInt32(reader["Id"]);
                config.EmpresaId = reader["EmpresaId"] != DBNull.Value ? Convert.ToInt32(reader["EmpresaId"]) : empresaId;
                config.NumeroCuotas = Convert.ToInt32(reader["NumeroCuotas"]);
                config.PorcentajeInicial = Convert.ToDecimal(reader["PorcentajeInicial"]);
                config.PorcentajeFinanciamiento = reader["PorcentajeFinanciamiento"] != DBNull.Value 
                    ? Convert.ToDecimal(reader["PorcentajeFinanciamiento"]) 
                    : (100.00m - config.PorcentajeInicial);
                config.TasaInteresAnual = reader["TasaInteresAnual"] != DBNull.Value ? Convert.ToDecimal(reader["TasaInteresAnual"]) : 0.00m;
                config.DiaPagoMensual = reader["DiaPagoMensual"] != DBNull.Value ? Convert.ToInt32(reader["DiaPagoMensual"]) : 15;
                config.DiasVigenciaSeparacion = reader["DiasVigenciaSeparacion"] != DBNull.Value ? Convert.ToInt32(reader["DiasVigenciaSeparacion"]) : 15;
                config.VentaAfectaIgv = reader["VentaAfectaIgv"] != DBNull.Value ? Convert.ToBoolean(reader["VentaAfectaIgv"]) : true;
                config.PorcentajeIgv = reader["PorcentajeIgv"] != DBNull.Value ? Convert.ToDecimal(reader["PorcentajeIgv"]) : 18.00m;
                config.TipoImpresion = reader["TipoImpresion"] != DBNull.Value ? (reader["TipoImpresion"].ToString() ?? "A4") : "A4";
                config.FechaActualizacion = reader["FechaActualizacion"] != DBNull.Value ? Convert.ToDateTime(reader["FechaActualizacion"]) : DateTime.Now;
            }
        }
        catch (Exception ex)
        {
            Console.WriteLine($"[ConfiguracionController.ObtenerConfiguracion error]: {ex.Message}");
        }

        return Ok(ApiResponse<ConfiguracionSistema>.Ok(config, "Configuración obtenida correctamente."));
    }

    /// <summary>
    /// Guarda o actualiza los parámetros generales (Número de cuotas, Porcentaje de Inicial, Porcentaje de Financiamiento)
    /// </summary>
    [HttpPost]
    [HttpPut]
    [AllowAnonymous]
    [ProducesResponseType(typeof(ApiResponse<ConfiguracionSistema>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GuardarConfiguracion([FromBody] ConfiguracionSistema dto)
    {
        if (dto == null)
            dto = new ConfiguracionSistema();

        if (dto.NumeroCuotas <= 0)
        {
            dto.NumeroCuotas = 12;
        }

        if (dto.PorcentajeInicial <= 0 || dto.PorcentajeInicial > 100)
        {
            if (dto.PorcentajeFinanciamiento > 0 && dto.PorcentajeFinanciamiento < 100)
            {
                dto.PorcentajeInicial = 100.00m - dto.PorcentajeFinanciamiento;
            }
            else
            {
                dto.PorcentajeInicial = 10.00m;
            }
        }

        if (dto.PorcentajeFinanciamiento <= 0 || dto.PorcentajeFinanciamiento > 100)
        {
            dto.PorcentajeFinanciamiento = 100.00m - dto.PorcentajeInicial;
        }

        if (dto.PorcentajeIgv < 0 || dto.PorcentajeIgv > 100)
        {
            dto.PorcentajeIgv = 18.00m;
        }

        if (string.IsNullOrWhiteSpace(dto.TipoImpresion))
        {
            dto.TipoImpresion = "A4";
        }

        await EnsureTableAsync();
        var (empresaId, empresaNombre) = await ResolverEmpresaAsync(dto.EmpresaId);
        dto.EmpresaId = empresaId;

        try
        {
            var cs = GetConnectionString();
            string sql = @"
            SET QUOTED_IDENTIFIER ON;
            SET ANSI_NULLS ON;
            SET XACT_ABORT ON;
            BEGIN TRANSACTION;
            IF EXISTS (SELECT 1 FROM dbo.ConfiguracionSistema WHERE EmpresaId = @EmpresaId)
            BEGIN
                UPDATE dbo.ConfiguracionSistema
                SET NumeroCuotas = @NumeroCuotas,
                    PorcentajeInicial = @PorcentajeInicial,
                    PorcentajeFinanciamiento = @PorcentajeFinanciamiento,
                    TasaInteresAnual = @TasaInteresAnual,
                    DiaPagoMensual = @DiaPagoMensual,
                    DiasVigenciaSeparacion = @DiasVigenciaSeparacion,
                    VentaAfectaIgv = @VentaAfectaIgv,
                    PorcentajeIgv = @PorcentajeIgv,
                    TipoImpresion = @TipoImpresion,
                    FechaActualizacion = GETDATE(),
                    Empresa = @EmpresaNombre
                WHERE EmpresaId = @EmpresaId;
            END
            ELSE IF EXISTS (SELECT 1 FROM dbo.ConfiguracionSistema WHERE EmpresaId IS NULL)
            BEGIN
                UPDATE TOP (1) dbo.ConfiguracionSistema
                SET NumeroCuotas = @NumeroCuotas,
                    PorcentajeInicial = @PorcentajeInicial,
                    PorcentajeFinanciamiento = @PorcentajeFinanciamiento,
                    TasaInteresAnual = @TasaInteresAnual,
                    DiaPagoMensual = @DiaPagoMensual,
                    DiasVigenciaSeparacion = @DiasVigenciaSeparacion,
                    VentaAfectaIgv = @VentaAfectaIgv,
                    PorcentajeIgv = @PorcentajeIgv,
                    TipoImpresion = @TipoImpresion,
                    FechaActualizacion = GETDATE(),
                    EmpresaId = @EmpresaId,
                    Empresa = @EmpresaNombre;
            END
            ELSE
            BEGIN
                DECLARE @NuevoId INT;
                SELECT @NuevoId = ISNULL(MAX(Id), 0) + 1 FROM dbo.ConfiguracionSistema WITH (UPDLOCK, HOLDLOCK);
                INSERT INTO dbo.ConfiguracionSistema (Id, NumeroCuotas, PorcentajeInicial, PorcentajeFinanciamiento, TasaInteresAnual, DiaPagoMensual, DiasVigenciaSeparacion, VentaAfectaIgv, PorcentajeIgv, TipoImpresion, FechaActualizacion, EmpresaId, Empresa)
                VALUES (@NuevoId, @NumeroCuotas, @PorcentajeInicial, @PorcentajeFinanciamiento, @TasaInteresAnual, @DiaPagoMensual, @DiasVigenciaSeparacion, @VentaAfectaIgv, @PorcentajeIgv, @TipoImpresion, GETDATE(), @EmpresaId, @EmpresaNombre);
            END;
            COMMIT TRANSACTION;
            ";

            var parameters = new[]
            {
                new SqlParameter("@EmpresaId", SqlDbType.Int) { Value = empresaId },
                new SqlParameter("@EmpresaNombre", SqlDbType.NVarChar, 150) { Value = (object?)empresaNombre ?? DBNull.Value },
                new SqlParameter("@NumeroCuotas", SqlDbType.Int) { Value = dto.NumeroCuotas },
                new SqlParameter("@PorcentajeInicial", SqlDbType.Decimal) { Precision = 5, Scale = 2, Value = dto.PorcentajeInicial },
                new SqlParameter("@PorcentajeFinanciamiento", SqlDbType.Decimal) { Precision = 5, Scale = 2, Value = dto.PorcentajeFinanciamiento },
                new SqlParameter("@TasaInteresAnual", SqlDbType.Decimal) { Precision = 5, Scale = 2, Value = dto.TasaInteresAnual },
                new SqlParameter("@DiaPagoMensual", SqlDbType.Int) { Value = dto.DiaPagoMensual },
                new SqlParameter("@DiasVigenciaSeparacion", SqlDbType.Int) { Value = dto.DiasVigenciaSeparacion },
                new SqlParameter("@VentaAfectaIgv", SqlDbType.Bit) { Value = dto.VentaAfectaIgv },
                new SqlParameter("@PorcentajeIgv", SqlDbType.Decimal) { Precision = 5, Scale = 2, Value = dto.PorcentajeIgv },
                new SqlParameter("@TipoImpresion", SqlDbType.NVarChar, 50) { Value = dto.TipoImpresion },
            };

            await SqlHelper.ExecuteNonQueryAsync(cs, CommandType.Text, sql, parameters);
            dto.FechaActualizacion = DateTime.Now;
        }
        catch (Exception ex)
        {
            Console.WriteLine($"[ConfiguracionController.GuardarConfiguracion error]: {ex.Message}");
            return StatusCode(500, ApiResponse<string>.Fail($"Error al guardar en base de datos: {ex.Message}"));
        }

        return Ok(ApiResponse<ConfiguracionSistema>.Ok(dto, "Configuración guardada correctamente en el sistema."));
    }
}
