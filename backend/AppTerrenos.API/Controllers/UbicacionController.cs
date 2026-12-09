using System.Data;
using System.Text.Json;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.SqlClient;
using AppTerrenos.Entities;
using AppTerrenos.Entities.Common;

namespace AppTerrenos.API.Controllers;

[ApiController]
[Route("api/ubicacion")]
[Produces("application/json")]
public class UbicacionController : ControllerBase
{
    private static readonly HttpClient CatalogoHttpClient = new() { Timeout = TimeSpan.FromSeconds(15) };
    private readonly string _connectionString;
    private readonly ILogger<UbicacionController> _logger;
    private static bool _initialized = false;
    private static readonly SemaphoreSlim _initLock = new(1, 1);

    public UbicacionController(IConfiguration configuration, ILogger<UbicacionController> logger)
    {
        _connectionString = configuration.GetConnectionString("DefaultConnection") 
            ?? throw new InvalidOperationException("Cadena de conexión 'DefaultConnection' no encontrada en appsettings.json.");
        _logger = logger;
    }

    private async Task EnsureTablesAsync()
    {
        if (_initialized) return;

        await _initLock.WaitAsync();
        try
        {
            if (_initialized) return;

            using var connection = new SqlConnection(_connectionString);
            await connection.OpenAsync();

            string ddlScript = @"
                IF OBJECT_ID('dbo.Provincias', 'U') IS NULL
                BEGIN
                    CREATE TABLE dbo.Provincias (
                        Id INT IDENTITY(1,1) PRIMARY KEY,
                        Nombre NVARCHAR(100) NOT NULL,
                        Codigo NVARCHAR(20) NULL,
                        Departamento NVARCHAR(100) NULL,
                        Activo BIT NOT NULL DEFAULT 1,
                        FechaRegistro DATETIME NOT NULL DEFAULT GETDATE()
                    );
                END;

                IF OBJECT_ID('dbo.Distritos', 'U') IS NULL
                BEGIN
                    CREATE TABLE dbo.Distritos (
                        Id INT IDENTITY(1,1) PRIMARY KEY,
                        ProvinciaId INT NOT NULL,
                        Nombre NVARCHAR(100) NOT NULL,
                        Codigo NVARCHAR(20) NULL,
                        Activo BIT NOT NULL DEFAULT 1,
                        FechaRegistro DATETIME NOT NULL DEFAULT GETDATE(),
                        CONSTRAINT FK_Distritos_Provincias FOREIGN KEY (ProvinciaId) REFERENCES dbo.Provincias(Id) ON DELETE CASCADE
                    );
                END;

                IF OBJECT_ID('dbo.Ciudades', 'U') IS NULL
                BEGIN
                    CREATE TABLE dbo.Ciudades (
                        Id INT IDENTITY(1,1) PRIMARY KEY,
                        DistritoId INT NOT NULL,
                        Nombre NVARCHAR(100) NOT NULL,
                        CodigoPostal NVARCHAR(20) NULL,
                        Activo BIT NOT NULL DEFAULT 1,
                        FechaRegistro DATETIME NOT NULL DEFAULT GETDATE(),
                        CONSTRAINT FK_Ciudades_Distritos FOREIGN KEY (DistritoId) REFERENCES dbo.Distritos(Id) ON DELETE CASCADE
                    );
                END;

                IF OBJECT_ID('dbo.Departamentos', 'U') IS NULL
                BEGIN
                    CREATE TABLE dbo.Departamentos (
                        Id INT IDENTITY(1,1) PRIMARY KEY,
                        Nombre NVARCHAR(100) NOT NULL,
                        Codigo NVARCHAR(20) NULL,
                        Activo BIT NOT NULL DEFAULT 1,
                        FechaRegistro DATETIME NOT NULL DEFAULT GETDATE()
                    );
                END;

                IF COL_LENGTH('dbo.Departamentos', 'Codigo') IS NULL
                    ALTER TABLE dbo.Departamentos ADD Codigo NVARCHAR(20) NULL;

                IF COL_LENGTH('dbo.Provincias', 'DepartamentoId') IS NULL
                    ALTER TABLE dbo.Provincias ADD DepartamentoId INT NULL;

                INSERT INTO dbo.Departamentos (Nombre, Activo, FechaRegistro)
                SELECT DISTINCT LTRIM(RTRIM(p.Departamento)), 1, GETDATE()
                FROM dbo.Provincias p
                WHERE NULLIF(LTRIM(RTRIM(p.Departamento)), '') IS NOT NULL
                    AND NOT EXISTS (
                        SELECT 1
                        FROM dbo.Departamentos d
                        WHERE LTRIM(RTRIM(d.Nombre)) = LTRIM(RTRIM(p.Departamento))
                    );

                UPDATE p
                SET DepartamentoId = d.Id
                FROM dbo.Provincias p
                INNER JOIN dbo.Departamentos d
                    ON LTRIM(RTRIM(d.Nombre)) = LTRIM(RTRIM(p.Departamento))
                WHERE p.DepartamentoId IS NULL
                    AND NULLIF(LTRIM(RTRIM(p.Departamento)), '') IS NOT NULL;

                IF NOT EXISTS (
                    SELECT 1 FROM sys.foreign_keys WHERE name = 'FK_Provincias_Departamentos'
                )
                BEGIN
                    ALTER TABLE dbo.Provincias
                    ADD CONSTRAINT FK_Provincias_Departamentos
                    FOREIGN KEY (DepartamentoId) REFERENCES dbo.Departamentos(Id);
                END;

                IF NOT EXISTS (
                    SELECT 1 FROM sys.indexes
                    WHERE name = 'UX_Departamentos_Nombre' AND object_id = OBJECT_ID('dbo.Departamentos')
                )
                BEGIN
                    CREATE UNIQUE INDEX UX_Departamentos_Nombre ON dbo.Departamentos(Nombre);
                END;
            ";

            using (var cmd = new SqlCommand(ddlScript, connection))
            {
                await cmd.ExecuteNonQueryAsync();
            }

            _initialized = true;
        }
        finally
        {
            _initLock.Release();
        }
    }

    private async Task<(int EmpresaId, string EmpresaNombre)> ObtenerEmpresaContextoAsync(
        SqlConnection connection,
        int? dtoEmpresaId,
        string? dtoEmpresaNombre = null)
    {
        if (dtoEmpresaId.HasValue && dtoEmpresaId.Value > 0)
        {
            if (!string.IsNullOrWhiteSpace(dtoEmpresaNombre))
                return (dtoEmpresaId.Value, dtoEmpresaNombre);

            using var cmd = new SqlCommand("SELECT TOP 1 Nombre FROM dbo.Empresa WHERE Id = @Id;", connection);
            cmd.Parameters.AddWithValue("@Id", dtoEmpresaId.Value);
            var nombre = (await cmd.ExecuteScalarAsync())?.ToString();
            if (!string.IsNullOrWhiteSpace(nombre))
                return (dtoEmpresaId.Value, nombre);
        }

        var claimEmpresaId = User.FindFirst("EmpresaId")?.Value ?? User.FindFirst("empresaId")?.Value;
        if (!string.IsNullOrWhiteSpace(claimEmpresaId) && int.TryParse(claimEmpresaId, out int cId) && cId > 0)
        {
            var claimEmpresaNom = User.FindFirst("EmpresaNombre")?.Value ?? User.FindFirst("empresa")?.Value;
            if (!string.IsNullOrWhiteSpace(claimEmpresaNom))
                return (cId, claimEmpresaNom);

            using var cmd = new SqlCommand("SELECT TOP 1 Nombre FROM dbo.Empresa WHERE Id = @Id;", connection);
            cmd.Parameters.AddWithValue("@Id", cId);
            var nombre = (await cmd.ExecuteScalarAsync())?.ToString();
            if (!string.IsNullOrWhiteSpace(nombre))
                return (cId, nombre);
        }

        using var cmdDef = new SqlCommand("SELECT TOP 1 Id, Nombre FROM dbo.Empresa WHERE Activo = 1 ORDER BY Id ASC;", connection);
        using var reader = await cmdDef.ExecuteReaderAsync();
        if (await reader.ReadAsync())
        {
            int id = Convert.ToInt32(reader["Id"]);
            string nom = reader["Nombre"]?.ToString() ?? "Inmobiliaria Geoventas";
            return (id, nom);
        }

        return (1, "Inmobiliaria Geoventas");
    }

    /// <summary>
    /// Sembrado explícito y manual de catálogo de Provincias, Distritos y Ciudades con Empresa asignada.
    /// Solo se ejecuta si se invoca manualmente (no se autoejecuta al limpiar o consultar).
    /// </summary>
    [HttpPost("sembrar")]
    public async Task<IActionResult> SembrarUbicacionesManual([FromQuery] bool forzar = false)
    {
        await EnsureTablesAsync();
        using var connection = new SqlConnection(_connectionString);
        await connection.OpenAsync();

        if (!forzar)
        {
            using var countCmd = new SqlCommand("SELECT COUNT(1) FROM dbo.Provincias;", connection);
            int count = Convert.ToInt32(await countCmd.ExecuteScalarAsync());
            if (count > 0)
            {
                return Ok(ApiResponse<string>.Ok("El catálogo de ubicaciones ya cuenta con datos.", "Operación no requerida"));
            }
        }

        string seedScript = @"
            DECLARE @EmpId INT = (SELECT TOP 1 Id FROM dbo.Empresa WHERE Activo = 1 ORDER BY Id ASC);
            DECLARE @EmpNom NVARCHAR(150) = (SELECT TOP 1 Nombre FROM dbo.Empresa WHERE Id = @EmpId);
            IF @EmpId IS NULL BEGIN SET @EmpId = 1; SET @EmpNom = N'Inmobiliaria Geoventas'; END;

            -- Semillas de Provincias
            INSERT INTO dbo.Provincias (Nombre, Codigo, Departamento, Activo, FechaRegistro, EmpresaId, Empresa)
            VALUES 
            (N'Lima', N'LIM', N'Lima', 1, dbo.fn_GetSystemDate(), @EmpId, @EmpNom),
            (N'Cañete', N'CAN', N'Lima Provincias', 1, dbo.fn_GetSystemDate(), @EmpId, @EmpNom),
            (N'Huaral', N'HRL', N'Lima Provincias', 1, dbo.fn_GetSystemDate(), @EmpId, @EmpNom),
            (N'Trujillo', N'TRU', N'La Libertad', 1, dbo.fn_GetSystemDate(), @EmpId, @EmpNom),
            (N'Arequipa', N'AQP', N'Arequipa', 1, dbo.fn_GetSystemDate(), @EmpId, @EmpNom),
            (N'Ica', N'ICA', N'Ica', 1, dbo.fn_GetSystemDate(), @EmpId, @EmpNom);

            DECLARE @IdLima INT = (SELECT Id FROM dbo.Provincias WHERE Nombre = N'Lima');
            DECLARE @IdCanete INT = (SELECT Id FROM dbo.Provincias WHERE Nombre = N'Cañete');
            DECLARE @IdHuaral INT = (SELECT Id FROM dbo.Provincias WHERE Nombre = N'Huaral');
            DECLARE @IdTrujillo INT = (SELECT Id FROM dbo.Provincias WHERE Nombre = N'Trujillo');
            DECLARE @IdArequipa INT = (SELECT Id FROM dbo.Provincias WHERE Nombre = N'Arequipa');
            DECLARE @IdIca INT = (SELECT Id FROM dbo.Provincias WHERE Nombre = N'Ica');

            -- Distritos de Lima
            INSERT INTO dbo.Distritos (ProvinciaId, Nombre, Codigo, Activo, FechaRegistro, EmpresaId, Empresa)
            VALUES 
            (@IdLima, N'Cieneguilla', N'150109', 1, dbo.fn_GetSystemDate(), @EmpId, @EmpNom),
            (@IdLima, N'Lurín', N'150119', 1, dbo.fn_GetSystemDate(), @EmpId, @EmpNom),
            (@IdLima, N'Pachacámac', N'150123', 1, dbo.fn_GetSystemDate(), @EmpId, @EmpNom),
            (@IdLima, N'Miraflores', N'150122', 1, dbo.fn_GetSystemDate(), @EmpId, @EmpNom),
            (@IdLima, N'Santiago de Surco', N'150140', 1, dbo.fn_GetSystemDate(), @EmpId, @EmpNom),
            (@IdLima, N'La Molina', N'150114', 1, dbo.fn_GetSystemDate(), @EmpId, @EmpNom),
            (@IdLima, N'Ate', N'150103', 1, dbo.fn_GetSystemDate(), @EmpId, @EmpNom);

            -- Distritos de Cañete
            INSERT INTO dbo.Distritos (ProvinciaId, Nombre, Codigo, Activo, FechaRegistro, EmpresaId, Empresa)
            VALUES 
            (@IdCanete, N'Asia', N'150502', 1, dbo.fn_GetSystemDate(), @EmpId, @EmpNom),
            (@IdCanete, N'Mala', N'150509', 1, dbo.fn_GetSystemDate(), @EmpId, @EmpNom),
            (@IdCanete, N'Chilca', N'150504', 1, dbo.fn_GetSystemDate(), @EmpId, @EmpNom),
            (@IdCanete, N'Cerro Azul', N'150503', 1, dbo.fn_GetSystemDate(), @EmpId, @EmpNom),
            (@IdCanete, N'San Vicente de Cañete', N'150501', 1, dbo.fn_GetSystemDate(), @EmpId, @EmpNom);

            -- Distritos de Huaral
            INSERT INTO dbo.Distritos (ProvinciaId, Nombre, Codigo, Activo, FechaRegistro, EmpresaId, Empresa)
            VALUES 
            (@IdHuaral, N'Huaral', N'150601', 1, dbo.fn_GetSystemDate(), @EmpId, @EmpNom),
            (@IdHuaral, N'Chancay', N'150605', 1, dbo.fn_GetSystemDate(), @EmpId, @EmpNom),
            (@IdHuaral, N'Aucallama', N'150604', 1, dbo.fn_GetSystemDate(), @EmpId, @EmpNom);

            -- Distritos de Trujillo
            INSERT INTO dbo.Distritos (ProvinciaId, Nombre, Codigo, Activo, FechaRegistro, EmpresaId, Empresa)
            VALUES 
            (@IdTrujillo, N'Trujillo', N'130101', 1, dbo.fn_GetSystemDate(), @EmpId, @EmpNom),
            (@IdTrujillo, N'Huanchaco', N'130104', 1, dbo.fn_GetSystemDate(), @EmpId, @EmpNom),
            (@IdTrujillo, N'Víctor Larco Herrera', N'130111', 1, dbo.fn_GetSystemDate(), @EmpId, @EmpNom);

            -- Distritos de Arequipa
            INSERT INTO dbo.Distritos (ProvinciaId, Nombre, Codigo, Activo, FechaRegistro, EmpresaId, Empresa)
            VALUES 
            (@IdArequipa, N'Arequipa', N'040101', 1, dbo.fn_GetSystemDate(), @EmpId, @EmpNom),
            (@IdArequipa, N'Cayma', N'040103', 1, dbo.fn_GetSystemDate(), @EmpId, @EmpNom),
            (@IdArequipa, N'Yanahuara', N'040126', 1, dbo.fn_GetSystemDate(), @EmpId, @EmpNom);

            -- Distritos de Ica
            INSERT INTO dbo.Distritos (ProvinciaId, Nombre, Codigo, Activo, FechaRegistro, EmpresaId, Empresa)
            VALUES 
            (@IdIca, N'Ica', N'110101', 1, dbo.fn_GetSystemDate(), @EmpId, @EmpNom),
            (@IdIca, N'Paracas', N'110505', 1, dbo.fn_GetSystemDate(), @EmpId, @EmpNom),
            (@IdIca, N'Chincha Alta', N'110201', 1, dbo.fn_GetSystemDate(), @EmpId, @EmpNom);

            -- Ciudades / Localidades
            DECLARE @IdCieneguilla INT = (SELECT Id FROM dbo.Distritos WHERE Nombre = N'Cieneguilla' AND ProvinciaId = @IdLima);
            DECLARE @IdLurin INT = (SELECT Id FROM dbo.Distritos WHERE Nombre = N'Lurín' AND ProvinciaId = @IdLima);
            DECLARE @IdPachacamac INT = (SELECT Id FROM dbo.Distritos WHERE Nombre = N'Pachacámac' AND ProvinciaId = @IdLima);
            DECLARE @IdAsia INT = (SELECT Id FROM dbo.Distritos WHERE Nombre = N'Asia' AND ProvinciaId = @IdCanete);
            DECLARE @IdMala INT = (SELECT Id FROM dbo.Distritos WHERE Nombre = N'Mala' AND ProvinciaId = @IdCanete);
            DECLARE @IdChilca INT = (SELECT Id FROM dbo.Distritos WHERE Nombre = N'Chilca' AND ProvinciaId = @IdCanete);
            DECLARE @IdHuaralDist INT = (SELECT Id FROM dbo.Distritos WHERE Nombre = N'Huaral' AND ProvinciaId = @IdHuaral);
            DECLARE @IdChancay INT = (SELECT Id FROM dbo.Distritos WHERE Nombre = N'Chancay' AND ProvinciaId = @IdHuaral);
            DECLARE @IdTrujilloDist INT = (SELECT Id FROM dbo.Distritos WHERE Nombre = N'Trujillo' AND ProvinciaId = @IdTrujillo);

            IF @IdCieneguilla IS NOT NULL
            BEGIN
                INSERT INTO dbo.Ciudades (DistritoId, Nombre, CodigoPostal, Activo, FechaRegistro, EmpresaId, Empresa)
                VALUES 
                (@IdCieneguilla, N'Cieneguilla Cercado', N'15593', 1, dbo.fn_GetSystemDate(), @EmpId, @EmpNom),
                (@IdCieneguilla, N'Valle Hermoso', N'15593', 1, dbo.fn_GetSystemDate(), @EmpId, @EmpNom),
                (@IdCieneguilla, N'Tambo Viejo', N'15593', 1, dbo.fn_GetSystemDate(), @EmpId, @EmpNom),
                (@IdCieneguilla, N'San José', N'15593', 1, dbo.fn_GetSystemDate(), @EmpId, @EmpNom);
            END;

            IF @IdLurin IS NOT NULL
            BEGIN
                INSERT INTO dbo.Ciudades (DistritoId, Nombre, CodigoPostal, Activo, FechaRegistro, EmpresaId, Empresa)
                VALUES 
                (@IdLurin, N'Lurín Centro', N'15823', 1, dbo.fn_GetSystemDate(), @EmpId, @EmpNom),
                (@IdLurin, N'Mamacona', N'15823', 1, dbo.fn_GetSystemDate(), @EmpId, @EmpNom),
                (@IdLurin, N'Las Virreinas', N'15823', 1, dbo.fn_GetSystemDate(), @EmpId, @EmpNom);
            END;

            IF @IdPachacamac IS NOT NULL
            BEGIN
                INSERT INTO dbo.Ciudades (DistritoId, Nombre, CodigoPostal, Activo, FechaRegistro, EmpresaId, Empresa)
                VALUES 
                (@IdPachacamac, N'Pachacámac Pueblo', N'15594', 1, dbo.fn_GetSystemDate(), @EmpId, @EmpNom),
                (@IdPachacamac, N'Manchay', N'15594', 1, dbo.fn_GetSystemDate(), @EmpId, @EmpNom),
                (@IdPachacamac, N'Cardal', N'15594', 1, dbo.fn_GetSystemDate(), @EmpId, @EmpNom);
            END;

            IF @IdAsia IS NOT NULL
            BEGIN
                INSERT INTO dbo.Ciudades (DistritoId, Nombre, CodigoPostal, Activo, FechaRegistro, EmpresaId, Empresa)
                VALUES 
                (@IdAsia, N'Asia Boulevard', N'15690', 1, dbo.fn_GetSystemDate(), @EmpId, @EmpNom),
                (@IdAsia, N'Playa del Sol', N'15690', 1, dbo.fn_GetSystemDate(), @EmpId, @EmpNom),
                (@IdAsia, N'Playa Bonita', N'15690', 1, dbo.fn_GetSystemDate(), @EmpId, @EmpNom),
                (@IdAsia, N'Asia Central', N'15690', 1, dbo.fn_GetSystemDate(), @EmpId, @EmpNom);
            END;

            IF @IdMala IS NOT NULL
            BEGIN
                INSERT INTO dbo.Ciudades (DistritoId, Nombre, CodigoPostal, Activo, FechaRegistro, EmpresaId, Empresa)
                VALUES 
                (@IdMala, N'Mala Cercado', N'15685', 1, dbo.fn_GetSystemDate(), @EmpId, @EmpNom),
                (@IdMala, N'Bujama', N'15685', 1, dbo.fn_GetSystemDate(), @EmpId, @EmpNom);
            END;

            IF @IdChilca IS NOT NULL
            BEGIN
                INSERT INTO dbo.Ciudades (DistritoId, Nombre, CodigoPostal, Activo, FechaRegistro, EmpresaId, Empresa)
                VALUES 
                (@IdChilca, N'Chilca Pueblo', N'15490', 1, dbo.fn_GetSystemDate(), @EmpId, @EmpNom),
                (@IdChilca, N'Salinas de Chilca', N'15490', 1, dbo.fn_GetSystemDate(), @EmpId, @EmpNom);
            END;

            IF @IdHuaralDist IS NOT NULL
            BEGIN
                INSERT INTO dbo.Ciudades (DistritoId, Nombre, CodigoPostal, Activo, FechaRegistro, EmpresaId, Empresa)
                VALUES 
                (@IdHuaralDist, N'Huaral Centro', N'15200', 1, dbo.fn_GetSystemDate(), @EmpId, @EmpNom),
                (@IdHuaralDist, N'Huando', N'15200', 1, dbo.fn_GetSystemDate(), @EmpId, @EmpNom);
            END;

            IF @IdChancay IS NOT NULL
            BEGIN
                INSERT INTO dbo.Ciudades (DistritoId, Nombre, CodigoPostal, Activo, FechaRegistro, EmpresaId, Empresa)
                VALUES 
                (@IdChancay, N'Puerto Chancay', N'15280', 1, dbo.fn_GetSystemDate(), @EmpId, @EmpNom),
                (@IdChancay, N'Pampa Libre', N'15280', 1, dbo.fn_GetSystemDate(), @EmpId, @EmpNom);
            END;

            IF @IdTrujilloDist IS NOT NULL
            BEGIN
                INSERT INTO dbo.Ciudades (DistritoId, Nombre, CodigoPostal, Activo, FechaRegistro, EmpresaId, Empresa)
                VALUES 
                (@IdTrujilloDist, N'Trujillo Histórico', N'13001', 1, dbo.fn_GetSystemDate(), @EmpId, @EmpNom),
                (@IdTrujilloDist, N'El Golf', N'13009', 1, dbo.fn_GetSystemDate(), @EmpId, @EmpNom),
                (@IdTrujilloDist, N'California', N'13008', 1, dbo.fn_GetSystemDate(), @EmpId, @EmpNom);
            END;
        ";

        using var seedCmd = new SqlCommand(seedScript, connection);
        await seedCmd.ExecuteNonQueryAsync();
        await SincronizarDepartamentosAsync(connection);

        return Ok(ApiResponse<string>.Ok("Catálogo de provincias, distritos y ciudades sembrado exitosamente.", "Sembrado completado"));
    }

    private static async Task SincronizarDepartamentosAsync(SqlConnection connection)
    {
        var departamentosOficiales = new (string Codigo, string Nombre)[]
        {
            ("01", "AMAZONAS"),
            ("02", "ANCASH"),
            ("03", "APURIMAC"),
            ("04", "AREQUIPA"),
            ("05", "AYACUCHO"),
            ("06", "CAJAMARCA"),
            ("07", "CALLAO"),
            ("08", "CUSCO"),
            ("09", "HUANCAVELICA"),
            ("10", "HUANUCO"),
            ("11", "ICA"),
            ("12", "JUNIN"),
            ("13", "LA LIBERTAD"),
            ("14", "LAMBAYEQUE"),
            ("15", "LIMA"),
            ("16", "LORETO"),
            ("17", "MADRE DE DIOS"),
            ("18", "MOQUEGUA"),
            ("19", "PASCO"),
            ("20", "PIURA"),
            ("21", "PUNO"),
            ("22", "SAN MARTIN"),
            ("23", "TACNA"),
            ("24", "TUMBES"),
            ("25", "UCAYALI")
        };

        foreach (var dep in departamentosOficiales)
        {
            using var cmd = new SqlCommand(@"
                IF NOT EXISTS (SELECT 1 FROM dbo.Departamentos WHERE Codigo = @Codigo OR UPPER(LTRIM(RTRIM(Nombre))) = UPPER(@Nombre))
                BEGIN
                    INSERT INTO dbo.Departamentos (Nombre, Codigo, Activo, FechaRegistro)
                    VALUES (@Nombre, @Codigo, 1, GETDATE());
                END
                ELSE
                BEGIN
                    UPDATE dbo.Departamentos 
                    SET Codigo = @Codigo, Activo = 1 
                    WHERE Codigo = @Codigo OR UPPER(LTRIM(RTRIM(Nombre))) = UPPER(@Nombre);
                END;", connection);
            cmd.Parameters.AddWithValue("@Codigo", dep.Codigo);
            cmd.Parameters.AddWithValue("@Nombre", dep.Nombre);
            await cmd.ExecuteNonQueryAsync();
        }

        const string sql = @"
            UPDATE p
            SET DepartamentoId = d.Id
            FROM dbo.Provincias p
            INNER JOIN dbo.Departamentos d
                ON UPPER(LTRIM(RTRIM(d.Nombre))) = UPPER(LTRIM(RTRIM(p.Departamento)))
                OR (d.Codigo = '15' AND UPPER(LTRIM(RTRIM(p.Departamento))) = 'LIMA PROVINCIAS')
            WHERE p.DepartamentoId IS NULL
                AND NULLIF(LTRIM(RTRIM(p.Departamento)), '') IS NOT NULL;";
        using var updateCmd = new SqlCommand(sql, connection);
        await updateCmd.ExecuteNonQueryAsync();
    }

    #region DEPARTAMENTOS CRUD

    [HttpGet("catalogo/departamentos")]
    public async Task<IActionResult> ListarCatalogoOficialDepartamentos(CancellationToken cancellationToken)
    {
        const string url = "https://geoespacial.inei.gob.pe/geoserver/Interoperabilidad/ows"
            + "?service=WFS&version=1.0.0&request=GetFeature"
            + "&typeName=Interoperabilidad%3Aig_departamento"
            + "&outputFormat=application%2Fjson&propertyName=ccdd,nombdep&maxFeatures=50";

        try
        {
            using var response = await CatalogoHttpClient.GetAsync(url, cancellationToken);
            if (!response.IsSuccessStatusCode)
            {
                _logger.LogWarning("INEI WFS respondió con HTTP {StatusCode} al solicitar departamentos.", (int)response.StatusCode);
                return StatusCode(StatusCodes.Status502BadGateway,
                    ApiResponse<IEnumerable<DepartamentoCatalogoOficialDto>>.Fail("El catálogo oficial del INEI no está disponible."));
            }

            await using var stream = await response.Content.ReadAsStreamAsync(cancellationToken);
            using var document = await JsonDocument.ParseAsync(stream, cancellationToken: cancellationToken);
            if (!document.RootElement.TryGetProperty("features", out var features) || features.ValueKind != JsonValueKind.Array)
            {
                _logger.LogWarning("INEI WFS devolvió una respuesta sin la lista de departamentos esperada.");
                return StatusCode(StatusCodes.Status502BadGateway,
                    ApiResponse<IEnumerable<DepartamentoCatalogoOficialDto>>.Fail("El catálogo oficial del INEI devolvió un formato inválido."));
            }

            var departamentos = features.EnumerateArray()
                .Select(feature => feature.TryGetProperty("properties", out var properties)
                    ? properties
                    : default)
                .Where(properties => properties.ValueKind == JsonValueKind.Object
                    && properties.TryGetProperty("ccdd", out _)
                    && properties.TryGetProperty("nombdep", out _))
                .Select(properties => new DepartamentoCatalogoOficialDto
                {
                    Codigo = properties.GetProperty("ccdd").GetString() ?? string.Empty,
                    Nombre = properties.GetProperty("nombdep").GetString() ?? string.Empty
                })
                .Where(departamento => !string.IsNullOrWhiteSpace(departamento.Codigo)
                    && !string.IsNullOrWhiteSpace(departamento.Nombre))
                .OrderBy(departamento => departamento.Nombre, StringComparer.CurrentCultureIgnoreCase)
                .ToList();

            if (departamentos.Count == 0)
            {
                _logger.LogWarning("INEI WFS devolvió un catálogo de departamentos vacío.");
                return StatusCode(StatusCodes.Status502BadGateway,
                    ApiResponse<IEnumerable<DepartamentoCatalogoOficialDto>>.Fail("El catálogo oficial del INEI no contiene departamentos."));
            }

            return Ok(ApiResponse<IEnumerable<DepartamentoCatalogoOficialDto>>.Ok(
                departamentos, "Catálogo oficial del INEI obtenido exitosamente."));
        }
        catch (HttpRequestException exception)
        {
            _logger.LogError(exception, "No se pudo consultar el catálogo oficial de departamentos del INEI.");
            return StatusCode(StatusCodes.Status502BadGateway,
                ApiResponse<IEnumerable<DepartamentoCatalogoOficialDto>>.Fail("No se pudo conectar con el catálogo oficial del INEI."));
        }
        catch (TaskCanceledException exception) when (!cancellationToken.IsCancellationRequested)
        {
            _logger.LogError(exception, "La consulta al catálogo oficial de departamentos del INEI agotó el tiempo de espera.");
            return StatusCode(StatusCodes.Status504GatewayTimeout,
                ApiResponse<IEnumerable<DepartamentoCatalogoOficialDto>>.Fail("El catálogo oficial del INEI tardó demasiado en responder."));
        }
        catch (JsonException exception)
        {
            _logger.LogError(exception, "El catálogo oficial de departamentos del INEI devolvió JSON inválido.");
            return StatusCode(StatusCodes.Status502BadGateway,
                ApiResponse<IEnumerable<DepartamentoCatalogoOficialDto>>.Fail("El catálogo oficial del INEI devolvió datos inválidos."));
        }
    }

    [HttpGet("catalogo/provincias")]
    public async Task<IActionResult> ListarCatalogoOficialProvincias(
        [FromQuery] string departamentoCodigo,
        CancellationToken cancellationToken)
    {
        if (departamentoCodigo.Length != 2 || !departamentoCodigo.All(char.IsDigit))
            return BadRequest(ApiResponse<IEnumerable<UbicacionCatalogoOficialDto>>.Fail("El código del departamento debe tener dos dígitos."));

        try
        {
            using var document = await ObtenerJsonCatalogoUbicacionAsync(
                "ig_provincia", "ccdd,ccpp,nombprov", $"ccdd='{departamentoCodigo}'", 500, cancellationToken);
            var provincias = document.RootElement.GetProperty("features").EnumerateArray()
                .Select(feature => feature.GetProperty("properties"))
                .Select(properties => new UbicacionCatalogoOficialDto
                {
                    Codigo = LeerPropiedad(properties, "ccdd") + LeerPropiedad(properties, "ccpp"),
                    DepartamentoCodigo = LeerPropiedad(properties, "ccdd"),
                    ProvinciaCodigo = LeerPropiedad(properties, "ccpp"),
                    Nombre = LeerPropiedad(properties, "nombprov")
                })
                .Where(provincia => provincia.Codigo.Length == 4 && !string.IsNullOrWhiteSpace(provincia.Nombre))
                .OrderBy(provincia => provincia.Nombre, StringComparer.CurrentCultureIgnoreCase)
                .ToList();

            return Ok(ApiResponse<IEnumerable<UbicacionCatalogoOficialDto>>.Ok(provincias, "Catálogo oficial de provincias obtenido."));
        }
        catch (HttpRequestException exception)
        {
            _logger.LogError(exception, "No se pudo consultar el catálogo oficial de provincias del INEI.");
            return StatusCode(StatusCodes.Status502BadGateway,
                ApiResponse<IEnumerable<UbicacionCatalogoOficialDto>>.Fail("No se pudo consultar el catálogo oficial de provincias."));
        }
        catch (TaskCanceledException exception) when (!cancellationToken.IsCancellationRequested)
        {
            _logger.LogError(exception, "La consulta al catálogo oficial de provincias agotó el tiempo de espera.");
            return StatusCode(StatusCodes.Status504GatewayTimeout,
                ApiResponse<IEnumerable<UbicacionCatalogoOficialDto>>.Fail("El catálogo de provincias tardó demasiado en responder."));
        }
        catch (JsonException exception)
        {
            _logger.LogError(exception, "El catálogo oficial de provincias devolvió JSON inválido.");
            return StatusCode(StatusCodes.Status502BadGateway,
                ApiResponse<IEnumerable<UbicacionCatalogoOficialDto>>.Fail("El catálogo oficial de provincias devolvió datos inválidos."));
        }
    }

    [HttpGet("catalogo/distritos")]
    public async Task<IActionResult> ListarCatalogoOficialDistritos(
        [FromQuery] string provinciaCodigo,
        CancellationToken cancellationToken)
    {
        if (provinciaCodigo.Length != 4 || !provinciaCodigo.All(char.IsDigit))
            return BadRequest(ApiResponse<IEnumerable<UbicacionCatalogoOficialDto>>.Fail("El código UBIGEO de la provincia debe tener cuatro dígitos."));

        var departamentoCodigo = provinciaCodigo[..2];
        var codigoProvincia = provinciaCodigo[2..];
        try
        {
            using var document = await ObtenerJsonCatalogoUbicacionAsync(
                "ig_distrito",
                "ccdd,ccpp,ccdi,ubigeo,nombdist",
                $"ccdd='{departamentoCodigo}' AND ccpp='{codigoProvincia}'",
                1000,
                cancellationToken);
            var distritos = document.RootElement.GetProperty("features").EnumerateArray()
                .Select(feature => feature.GetProperty("properties"))
                .Select(properties => new UbicacionCatalogoOficialDto
                {
                    Codigo = LeerPropiedad(properties, "ubigeo"),
                    DepartamentoCodigo = LeerPropiedad(properties, "ccdd"),
                    ProvinciaCodigo = LeerPropiedad(properties, "ccdd") + LeerPropiedad(properties, "ccpp"),
                    DistritoCodigo = LeerPropiedad(properties, "ccdi"),
                    Nombre = LeerPropiedad(properties, "nombdist")
                })
                .Where(distrito => distrito.Codigo.Length == 6 && !string.IsNullOrWhiteSpace(distrito.Nombre))
                .OrderBy(distrito => distrito.Nombre, StringComparer.CurrentCultureIgnoreCase)
                .ToList();

            return Ok(ApiResponse<IEnumerable<UbicacionCatalogoOficialDto>>.Ok(distritos, "Catálogo oficial de distritos obtenido."));
        }
        catch (HttpRequestException exception)
        {
            _logger.LogError(exception, "No se pudo consultar el catálogo oficial de distritos del INEI.");
            return StatusCode(StatusCodes.Status502BadGateway,
                ApiResponse<IEnumerable<UbicacionCatalogoOficialDto>>.Fail("No se pudo consultar el catálogo oficial de distritos."));
        }
        catch (TaskCanceledException exception) when (!cancellationToken.IsCancellationRequested)
        {
            _logger.LogError(exception, "La consulta al catálogo oficial de distritos agotó el tiempo de espera.");
            return StatusCode(StatusCodes.Status504GatewayTimeout,
                ApiResponse<IEnumerable<UbicacionCatalogoOficialDto>>.Fail("El catálogo de distritos tardó demasiado en responder."));
        }
        catch (JsonException exception)
        {
            _logger.LogError(exception, "El catálogo oficial de distritos devolvió JSON inválido.");
            return StatusCode(StatusCodes.Status502BadGateway,
                ApiResponse<IEnumerable<UbicacionCatalogoOficialDto>>.Fail("El catálogo oficial de distritos devolvió datos inválidos."));
        }
    }

    [HttpGet("catalogo/centros-poblados")]
    public async Task<IActionResult> ListarCatalogoOficialCentrosPoblados(
        [FromQuery] string distritoCodigo,
        CancellationToken cancellationToken)
    {
        if (distritoCodigo.Length != 6 || !distritoCodigo.All(char.IsDigit))
            return BadRequest(ApiResponse<IEnumerable<UbicacionCatalogoOficialDto>>.Fail("El código UBIGEO del distrito debe tener seis dígitos."));

        try
        {
            using var document = await ObtenerJsonCatalogoUbicacionAsync(
                "ig_centropoblado", "idccpp,nombccpp,ubigeo", $"ubigeo='{distritoCodigo}'", 10000, cancellationToken);
            var centrosPoblados = document.RootElement.GetProperty("features").EnumerateArray()
                .Select(feature => feature.GetProperty("properties"))
                .Select(properties => new UbicacionCatalogoOficialDto
                {
                    Codigo = LeerPropiedad(properties, "idccpp"),
                    DepartamentoCodigo = distritoCodigo[..2],
                    ProvinciaCodigo = distritoCodigo[..4],
                    DistritoCodigo = distritoCodigo,
                    Nombre = LeerPropiedad(properties, "nombccpp")
                })
                .Where(centro => !string.IsNullOrWhiteSpace(centro.Codigo) && !string.IsNullOrWhiteSpace(centro.Nombre))
                .OrderBy(centro => centro.Nombre, StringComparer.CurrentCultureIgnoreCase)
                .ToList();

            return Ok(ApiResponse<IEnumerable<UbicacionCatalogoOficialDto>>.Ok(centrosPoblados, "Catálogo oficial de centros poblados obtenido."));
        }
        catch (HttpRequestException exception)
        {
            _logger.LogError(exception, "No se pudo consultar el catálogo oficial de centros poblados del INEI.");
            return StatusCode(StatusCodes.Status502BadGateway,
                ApiResponse<IEnumerable<UbicacionCatalogoOficialDto>>.Fail("No se pudo consultar el catálogo oficial de centros poblados."));
        }
        catch (TaskCanceledException exception) when (!cancellationToken.IsCancellationRequested)
        {
            _logger.LogError(exception, "La consulta al catálogo oficial de centros poblados agotó el tiempo de espera.");
            return StatusCode(StatusCodes.Status504GatewayTimeout,
                ApiResponse<IEnumerable<UbicacionCatalogoOficialDto>>.Fail("El catálogo de centros poblados tardó demasiado en responder."));
        }
        catch (JsonException exception)
        {
            _logger.LogError(exception, "El catálogo oficial de centros poblados devolvió JSON inválido.");
            return StatusCode(StatusCodes.Status502BadGateway,
                ApiResponse<IEnumerable<UbicacionCatalogoOficialDto>>.Fail("El catálogo oficial de centros poblados devolvió datos inválidos."));
        }
    }

    private static async Task<JsonDocument> ObtenerJsonCatalogoUbicacionAsync(
        string layer,
        string propertyNames,
        string cqlFilter,
        int maxFeatures,
        CancellationToken cancellationToken)
    {
        var url = "https://geoespacial.inei.gob.pe/geoserver/Interoperabilidad/ows"
            + "?service=WFS&version=1.0.0&request=GetFeature"
            + $"&typeName=Interoperabilidad%3A{Uri.EscapeDataString(layer)}"
            + "&outputFormat=application%2Fjson"
            + $"&propertyName={Uri.EscapeDataString(propertyNames)}"
            + $"&CQL_FILTER={Uri.EscapeDataString(cqlFilter)}"
            + $"&maxFeatures={maxFeatures}";
        using var response = await CatalogoHttpClient.GetAsync(url, cancellationToken);
        if (!response.IsSuccessStatusCode)
            throw new HttpRequestException($"INEI WFS respondió con HTTP {(int)response.StatusCode}.", null, response.StatusCode);

        await using var stream = await response.Content.ReadAsStreamAsync(cancellationToken);
        var document = await JsonDocument.ParseAsync(stream, cancellationToken: cancellationToken);
        if (!document.RootElement.TryGetProperty("features", out var features) || features.ValueKind != JsonValueKind.Array)
        {
            document.Dispose();
            throw new JsonException("La respuesta WFS no contiene una lista de features.");
        }

        return document;
    }

    private static string LeerPropiedad(JsonElement properties, string name) =>
        properties.TryGetProperty(name, out var value) && value.ValueKind == JsonValueKind.String
            ? value.GetString() ?? string.Empty
            : string.Empty;

    [HttpGet("departamentos")]
    public async Task<IActionResult> ListarDepartamentos([FromQuery] bool? activo = null)
    {
        await EnsureTablesAsync();
        var lista = new List<Departamento>();

        using var connection = new SqlConnection(_connectionString);
        await connection.OpenAsync();
        using var cmd = new SqlCommand(@"
            SELECT d.Id, d.Nombre, d.Codigo, d.Activo, d.FechaRegistro,
                (SELECT COUNT(1) FROM dbo.Provincias p WHERE p.DepartamentoId = d.Id) AS TotalProvincias
            FROM dbo.Departamentos d
            WHERE @Activo IS NULL OR d.Activo = @Activo
            ORDER BY ISNULL(d.Codigo, '99'), d.Nombre;", connection);
        cmd.Parameters.AddWithValue("@Activo", (object?)activo ?? DBNull.Value);

        using var reader = await cmd.ExecuteReaderAsync();
        while (await reader.ReadAsync())
        {
            lista.Add(new Departamento
            {
                Id = Convert.ToInt32(reader["Id"]),
                Nombre = reader["Nombre"].ToString() ?? string.Empty,
                Codigo = reader["Codigo"] != DBNull.Value ? reader["Codigo"].ToString() : null,
                Activo = Convert.ToBoolean(reader["Activo"]),
                FechaRegistro = Convert.ToDateTime(reader["FechaRegistro"]),
                TotalProvincias = Convert.ToInt32(reader["TotalProvincias"])
            });
        }

        return Ok(ApiResponse<IEnumerable<Departamento>>.Ok(lista, "Departamentos obtenidos exitosamente."));
    }

    [HttpPost("departamentos")]
    public async Task<IActionResult> CrearDepartamento([FromBody] CrearDepartamentoDto dto)
    {
        if (!ModelState.IsValid) return BadRequest(ApiResponse<Departamento>.Fail("Datos inválidos."));
        await EnsureTablesAsync();

        using var connection = new SqlConnection(_connectionString);
        await connection.OpenAsync();
        using var cmd = new SqlCommand(@"
            IF EXISTS (SELECT 1 FROM dbo.Departamentos WHERE UPPER(LTRIM(RTRIM(Nombre))) = UPPER(LTRIM(RTRIM(@Nombre))))
                SELECT CAST(0 AS INT);
            ELSE
            BEGIN
                INSERT INTO dbo.Departamentos (Nombre, Codigo, Activo, FechaRegistro)
                VALUES (@Nombre, @Codigo, @Activo, GETDATE());
                SELECT CAST(SCOPE_IDENTITY() AS INT);
            END;", connection);
        cmd.Parameters.AddWithValue("@Nombre", dto.Nombre.Trim());
        cmd.Parameters.AddWithValue("@Codigo", (object?)dto.Codigo?.Trim() ?? DBNull.Value);
        cmd.Parameters.AddWithValue("@Activo", dto.Activo);
        var nuevoId = Convert.ToInt32(await cmd.ExecuteScalarAsync());
        if (nuevoId == 0)
            return Conflict(ApiResponse<Departamento>.Fail("Ya existe un departamento con ese nombre."));

        return StatusCode(StatusCodes.Status201Created, ApiResponse<Departamento>.Ok(
            new Departamento { Id = nuevoId, Nombre = dto.Nombre.Trim(), Codigo = dto.Codigo?.Trim(), Activo = dto.Activo, FechaRegistro = DateTime.Now },
            "Departamento creado exitosamente."));
    }

    [HttpPut("departamentos/{id:int}")]
    public async Task<IActionResult> ActualizarDepartamento(int id, [FromBody] ActualizarDepartamentoDto dto)
    {
        if (!ModelState.IsValid) return BadRequest(ApiResponse<Departamento>.Fail("Datos inválidos."));
        await EnsureTablesAsync();

        using var connection = new SqlConnection(_connectionString);
        await connection.OpenAsync();
        using var cmd = new SqlCommand(@"
            IF EXISTS (SELECT 1 FROM dbo.Departamentos WHERE UPPER(LTRIM(RTRIM(Nombre))) = UPPER(LTRIM(RTRIM(@Nombre))) AND Id <> @Id)
                SELECT CAST(-1 AS INT);
            ELSE
            BEGIN
                UPDATE dbo.Departamentos SET Nombre = @Nombre, Codigo = @Codigo, Activo = @Activo WHERE Id = @Id;
                SELECT @@ROWCOUNT;
            END;", connection);
        cmd.Parameters.AddWithValue("@Id", id);
        cmd.Parameters.AddWithValue("@Nombre", dto.Nombre.Trim());
        cmd.Parameters.AddWithValue("@Codigo", (object?)dto.Codigo?.Trim() ?? DBNull.Value);
        cmd.Parameters.AddWithValue("@Activo", dto.Activo);
        var result = Convert.ToInt32(await cmd.ExecuteScalarAsync());
        if (result == -1)
            return Conflict(ApiResponse<Departamento>.Fail("Ya existe otro departamento con ese nombre."));
        if (result == 0)
            return NotFound(ApiResponse<Departamento>.Fail("Departamento no encontrado."));

        using var getCmd = new SqlCommand(@"
            SELECT d.Id, d.Nombre, d.Codigo, d.Activo, d.FechaRegistro,
                (SELECT COUNT(1) FROM dbo.Provincias p WHERE p.DepartamentoId = d.Id) AS TotalProvincias
            FROM dbo.Departamentos d WHERE d.Id = @Id;", connection);
        getCmd.Parameters.AddWithValue("@Id", id);
        using var reader = await getCmd.ExecuteReaderAsync();
        if (!await reader.ReadAsync())
            return NotFound(ApiResponse<Departamento>.Fail("Departamento no encontrado."));

        return Ok(ApiResponse<Departamento>.Ok(new Departamento
        {
            Id = Convert.ToInt32(reader["Id"]),
            Nombre = reader["Nombre"].ToString() ?? string.Empty,
            Codigo = reader["Codigo"] != DBNull.Value ? reader["Codigo"].ToString() : null,
            Activo = Convert.ToBoolean(reader["Activo"]),
            FechaRegistro = Convert.ToDateTime(reader["FechaRegistro"]),
            TotalProvincias = Convert.ToInt32(reader["TotalProvincias"])
        }, "Departamento actualizado exitosamente."));
    }

    [HttpPost("departamentos/poblar-oficial")]
    public async Task<IActionResult> PoblarDepartamentosOficial()
    {
        await EnsureTablesAsync();
        using var connection = new SqlConnection(_connectionString);
        await connection.OpenAsync();

        var departamentosOficiales = new (string Codigo, string Nombre)[]
        {
            ("01", "AMAZONAS"),
            ("02", "ANCASH"),
            ("03", "APURIMAC"),
            ("04", "AREQUIPA"),
            ("05", "AYACUCHO"),
            ("06", "CAJAMARCA"),
            ("07", "CALLAO"),
            ("08", "CUSCO"),
            ("09", "HUANCAVELICA"),
            ("10", "HUANUCO"),
            ("11", "ICA"),
            ("12", "JUNIN"),
            ("13", "LA LIBERTAD"),
            ("14", "LAMBAYEQUE"),
            ("15", "LIMA"),
            ("16", "LORETO"),
            ("17", "MADRE DE DIOS"),
            ("18", "MOQUEGUA"),
            ("19", "PASCO"),
            ("20", "PIURA"),
            ("21", "PUNO"),
            ("22", "SAN MARTIN"),
            ("23", "TACNA"),
            ("24", "TUMBES"),
            ("25", "UCAYALI")
        };

        var listaInsertados = new List<Departamento>();

        foreach (var dep in departamentosOficiales)
        {
            using var cmd = new SqlCommand(@"
                DECLARE @DepId INT;
                SELECT @DepId = Id FROM dbo.Departamentos 
                WHERE Codigo = @Codigo OR UPPER(LTRIM(RTRIM(Nombre))) = UPPER(@Nombre);

                IF @DepId IS NULL
                BEGIN
                    INSERT INTO dbo.Departamentos (Nombre, Codigo, Activo, FechaRegistro)
                    VALUES (@Nombre, @Codigo, 1, GETDATE());
                    SET @DepId = SCOPE_IDENTITY();
                END
                ELSE
                BEGIN
                    UPDATE dbo.Departamentos 
                    SET Codigo = @Codigo, Activo = 1, Nombre = @Nombre
                    WHERE Id = @DepId;
                END;

                SELECT d.Id, d.Nombre, d.Codigo, d.Activo, d.FechaRegistro,
                    (SELECT COUNT(1) FROM dbo.Provincias p WHERE p.DepartamentoId = d.Id) AS TotalProvincias
                FROM dbo.Departamentos d WHERE d.Id = @DepId;", connection);

            cmd.Parameters.AddWithValue("@Codigo", dep.Codigo);
            cmd.Parameters.AddWithValue("@Nombre", dep.Nombre);

            using var reader = await cmd.ExecuteReaderAsync();
            if (await reader.ReadAsync())
            {
                listaInsertados.Add(new Departamento
                {
                    Id = Convert.ToInt32(reader["Id"]),
                    Nombre = reader["Nombre"].ToString() ?? dep.Nombre,
                    Codigo = reader["Codigo"] != DBNull.Value ? reader["Codigo"].ToString() : dep.Codigo,
                    Activo = Convert.ToBoolean(reader["Activo"]),
                    FechaRegistro = Convert.ToDateTime(reader["FechaRegistro"]),
                    TotalProvincias = Convert.ToInt32(reader["TotalProvincias"])
                });
            }
        }

        using (var updateProvCmd = new SqlCommand(@"
            UPDATE p
            SET DepartamentoId = d.Id
            FROM dbo.Provincias p
            INNER JOIN dbo.Departamentos d
                ON UPPER(LTRIM(RTRIM(d.Nombre))) = UPPER(LTRIM(RTRIM(p.Departamento)))
                OR (d.Codigo = '15' AND UPPER(LTRIM(RTRIM(p.Departamento))) = 'LIMA PROVINCIAS')
            WHERE p.DepartamentoId IS NULL;", connection))
        {
            await updateProvCmd.ExecuteNonQueryAsync();
        }

        return Ok(ApiResponse<IEnumerable<Departamento>>.Ok(listaInsertados, "Los 25 departamentos oficiales con su Ubigeo fueron sincronizados exitosamente."));
    }

    [HttpDelete("departamentos/{id:int}")]
    public async Task<IActionResult> EliminarDepartamento(int id)
    {
        await EnsureTablesAsync();

        using var connection = new SqlConnection(_connectionString);
        await connection.OpenAsync();
        using var cmd = new SqlCommand(@"
            IF NOT EXISTS (SELECT 1 FROM dbo.Departamentos WHERE Id = @Id)
                SELECT -1;
            ELSE IF EXISTS (SELECT 1 FROM dbo.Provincias WHERE DepartamentoId = @Id)
                SELECT -2;
            ELSE
            BEGIN
                DELETE FROM dbo.Departamentos WHERE Id = @Id;
                SELECT @@ROWCOUNT;
            END;", connection);
        cmd.Parameters.AddWithValue("@Id", id);
        var result = Convert.ToInt32(await cmd.ExecuteScalarAsync());
        if (result == -1)
            return NotFound(ApiResponse<bool>.Fail("Departamento no encontrado."));
        if (result == -2)
            return Conflict(ApiResponse<bool>.Fail("No se puede eliminar un departamento con provincias asociadas."));

        return Ok(ApiResponse<bool>.Ok(true, "Departamento eliminado exitosamente."));
    }

    #endregion

    #region PROVINCIAS CRUD

    private static async Task<(int Id, string Nombre)?> ObtenerDepartamentoActivoAsync(
        SqlConnection connection,
        int departamentoId,
        string? nombreDepartamento)
    {
        const string sql = @"
            SELECT TOP 1 Id, Nombre
            FROM dbo.Departamentos
            WHERE Activo = 1
                AND ((@Id > 0 AND Id = @Id) OR (@Id <= 0 AND Nombre = @Nombre));";
        using var cmd = new SqlCommand(sql, connection);
        cmd.Parameters.AddWithValue("@Id", departamentoId);
        cmd.Parameters.AddWithValue("@Nombre", (object?)nombreDepartamento?.Trim() ?? DBNull.Value);
        using var reader = await cmd.ExecuteReaderAsync();
        if (!await reader.ReadAsync()) return null;
        return (Convert.ToInt32(reader["Id"]), reader["Nombre"].ToString() ?? string.Empty);
    }

    [HttpGet("provincias")]
    public async Task<IActionResult> ListarProvincias([FromQuery] bool? activo = null, [FromQuery] int? empresaId = null)
    {
        await EnsureTablesAsync();
        var lista = new List<Provincia>();

        using var connection = new SqlConnection(_connectionString);
        await connection.OpenAsync();

        using var cmd = new SqlCommand("dbo.sp_Provincia_Listar", connection)
        {
            CommandType = CommandType.StoredProcedure
        };
        cmd.Parameters.AddWithValue("@Activo", (object?)activo ?? DBNull.Value);
        cmd.Parameters.AddWithValue("@EmpresaId", (object?)empresaId ?? DBNull.Value);

        using var reader = await cmd.ExecuteReaderAsync();
        while (await reader.ReadAsync())
        {
            lista.Add(new Provincia
            {
                Id = Convert.ToInt32(reader["Id"]),
                Nombre = reader["Nombre"].ToString() ?? string.Empty,
                Codigo = reader["Codigo"] != DBNull.Value ? reader["Codigo"].ToString() : null,
                Departamento = reader["Departamento"] != DBNull.Value ? reader["Departamento"].ToString() : null,
                TotalDistritos = Convert.ToInt32(reader["TotalDistritos"]),
                Activo = Convert.ToBoolean(reader["Activo"]),
                FechaRegistro = Convert.ToDateTime(reader["FechaRegistro"]),
                EmpresaId = reader["EmpresaId"] != DBNull.Value ? Convert.ToInt32(reader["EmpresaId"]) : null,
                Empresa = reader["Empresa"] != DBNull.Value ? reader["Empresa"].ToString() : null,
                EmpresaNombre = reader["Empresa"] != DBNull.Value ? reader["Empresa"].ToString() : null
            });
        }

        return Ok(ApiResponse<IEnumerable<Provincia>>.Ok(lista, "Provincias obtenidas exitosamente."));
    }

    [HttpGet("provincias/{id:int}")]
    public async Task<IActionResult> ObtenerProvinciaPorId(int id)
    {
        await EnsureTablesAsync();
        using var connection = new SqlConnection(_connectionString);
        await connection.OpenAsync();

        using var cmd = new SqlCommand("dbo.sp_Provincia_ObtenerPorId", connection)
        {
            CommandType = CommandType.StoredProcedure
        };
        cmd.Parameters.AddWithValue("@Id", id);

        using var reader = await cmd.ExecuteReaderAsync();
        if (await reader.ReadAsync())
        {
            var p = new Provincia
            {
                Id = Convert.ToInt32(reader["Id"]),
                Nombre = reader["Nombre"].ToString() ?? string.Empty,
                Codigo = reader["Codigo"] != DBNull.Value ? reader["Codigo"].ToString() : null,
                Departamento = reader["Departamento"] != DBNull.Value ? reader["Departamento"].ToString() : null,
                TotalDistritos = Convert.ToInt32(reader["TotalDistritos"]),
                Activo = Convert.ToBoolean(reader["Activo"]),
                FechaRegistro = Convert.ToDateTime(reader["FechaRegistro"]),
                EmpresaId = reader["EmpresaId"] != DBNull.Value ? Convert.ToInt32(reader["EmpresaId"]) : null,
                Empresa = reader["Empresa"] != DBNull.Value ? reader["Empresa"].ToString() : null,
                EmpresaNombre = reader["Empresa"] != DBNull.Value ? reader["Empresa"].ToString() : null
            };
            return Ok(ApiResponse<Provincia>.Ok(p));
        }

        return NotFound(ApiResponse<Provincia>.Fail("Provincia no encontrada."));
    }

    [HttpPost("provincias")]
    public async Task<IActionResult> CrearProvincia([FromBody] CrearProvinciaDto dto)
    {
        if (!ModelState.IsValid) return BadRequest(ApiResponse<Provincia>.Fail("Datos inválidos."));
        await EnsureTablesAsync();

        using var connection = new SqlConnection(_connectionString);
        await connection.OpenAsync();

        var departamento = await ObtenerDepartamentoActivoAsync(connection, dto.DepartamentoId, dto.Departamento);
        if (departamento is null)
            return BadRequest(ApiResponse<Provincia>.Fail("Seleccione un departamento activo antes de registrar la provincia."));

        var (empresaId, empresaNombre) = await ObtenerEmpresaContextoAsync(connection, dto.EmpresaId, dto.Empresa);

        int nuevoId = 0;
        using (var cmd = new SqlCommand("dbo.sp_Provincia_Insertar", connection)
        {
            CommandType = CommandType.StoredProcedure
        })
        {
            cmd.Parameters.AddWithValue("@Nombre", dto.Nombre.Trim());
            cmd.Parameters.AddWithValue("@Codigo", (object?)dto.Codigo?.Trim() ?? DBNull.Value);
            cmd.Parameters.AddWithValue("@Departamento", departamento.Value.Nombre);
            cmd.Parameters.AddWithValue("@Activo", dto.Activo);
            cmd.Parameters.AddWithValue("@EmpresaId", (object?)empresaId ?? DBNull.Value);
            cmd.Parameters.AddWithValue("@Empresa", (object?)empresaNombre ?? DBNull.Value);

            var res = await cmd.ExecuteScalarAsync();
            nuevoId = Convert.ToInt32(res);
        }

        if (nuevoId > 0)
        {
            using (var linkCmd = new SqlCommand(
                "UPDATE dbo.Provincias SET DepartamentoId = @DepartamentoId WHERE Id = @Id;", connection))
            {
                linkCmd.Parameters.AddWithValue("@DepartamentoId", departamento.Value.Id);
                linkCmd.Parameters.AddWithValue("@Id", nuevoId);
                await linkCmd.ExecuteNonQueryAsync();
            }

            using var getCmd = new SqlCommand("dbo.sp_Provincia_ObtenerPorId", connection)
            {
                CommandType = CommandType.StoredProcedure
            };
            getCmd.Parameters.AddWithValue("@Id", nuevoId);
            using var reader = await getCmd.ExecuteReaderAsync();
            if (await reader.ReadAsync())
            {
                var p = new Provincia
                {
                    Id = Convert.ToInt32(reader["Id"]),
                    Nombre = reader["Nombre"].ToString() ?? string.Empty,
                    Codigo = reader["Codigo"] != DBNull.Value ? reader["Codigo"].ToString() : null,
                    Departamento = reader["Departamento"] != DBNull.Value ? reader["Departamento"].ToString() : null,
                    TotalDistritos = 0,
                    Activo = Convert.ToBoolean(reader["Activo"]),
                    FechaRegistro = Convert.ToDateTime(reader["FechaRegistro"]),
                    EmpresaId = reader["EmpresaId"] != DBNull.Value ? Convert.ToInt32(reader["EmpresaId"]) : null,
                    Empresa = reader["Empresa"] != DBNull.Value ? reader["Empresa"].ToString() : null,
                    EmpresaNombre = reader["Empresa"] != DBNull.Value ? reader["Empresa"].ToString() : null
                };
                return StatusCode(StatusCodes.Status201Created, ApiResponse<Provincia>.Ok(p, "Provincia creada exitosamente."));
            }
        }

        return StatusCode(StatusCodes.Status500InternalServerError, ApiResponse<Provincia>.Fail("No se pudo registrar la provincia."));
    }

    [HttpPut("provincias/{id:int}")]
    public async Task<IActionResult> ActualizarProvincia(int id, [FromBody] ActualizarProvinciaDto dto)
    {
        if (!ModelState.IsValid) return BadRequest(ApiResponse<Provincia>.Fail("Datos inválidos."));
        await EnsureTablesAsync();

        using var connection = new SqlConnection(_connectionString);
        await connection.OpenAsync();

        var departamento = await ObtenerDepartamentoActivoAsync(connection, dto.DepartamentoId, dto.Departamento);
        if (departamento is null)
            return BadRequest(ApiResponse<Provincia>.Fail("Seleccione un departamento activo antes de actualizar la provincia."));

        var (empresaId, empresaNombre) = await ObtenerEmpresaContextoAsync(connection, dto.EmpresaId, dto.Empresa);

        using (var cmd = new SqlCommand("dbo.sp_Provincia_Actualizar", connection)
        {
            CommandType = CommandType.StoredProcedure
        })
        {
            cmd.Parameters.AddWithValue("@Id", id);
            cmd.Parameters.AddWithValue("@Nombre", dto.Nombre.Trim());
            cmd.Parameters.AddWithValue("@Codigo", (object?)dto.Codigo?.Trim() ?? DBNull.Value);
            cmd.Parameters.AddWithValue("@Departamento", departamento.Value.Nombre);
            cmd.Parameters.AddWithValue("@Activo", dto.Activo);
            cmd.Parameters.AddWithValue("@EmpresaId", (object?)empresaId ?? DBNull.Value);
            cmd.Parameters.AddWithValue("@Empresa", (object?)empresaNombre ?? DBNull.Value);

            await cmd.ExecuteNonQueryAsync();
        }

        using (var linkCmd = new SqlCommand(
            "UPDATE dbo.Provincias SET DepartamentoId = @DepartamentoId WHERE Id = @Id;", connection))
        {
            linkCmd.Parameters.AddWithValue("@DepartamentoId", departamento.Value.Id);
            linkCmd.Parameters.AddWithValue("@Id", id);
            await linkCmd.ExecuteNonQueryAsync();
        }

        using var getCmd = new SqlCommand("dbo.sp_Provincia_ObtenerPorId", connection)
        {
            CommandType = CommandType.StoredProcedure
        };
        getCmd.Parameters.AddWithValue("@Id", id);
        using var reader = await getCmd.ExecuteReaderAsync();
        if (await reader.ReadAsync())
        {
            var p = new Provincia
            {
                Id = Convert.ToInt32(reader["Id"]),
                Nombre = reader["Nombre"].ToString() ?? string.Empty,
                Codigo = reader["Codigo"] != DBNull.Value ? reader["Codigo"].ToString() : null,
                Departamento = reader["Departamento"] != DBNull.Value ? reader["Departamento"].ToString() : null,
                TotalDistritos = Convert.ToInt32(reader["TotalDistritos"]),
                Activo = Convert.ToBoolean(reader["Activo"]),
                FechaRegistro = Convert.ToDateTime(reader["FechaRegistro"]),
                EmpresaId = reader["EmpresaId"] != DBNull.Value ? Convert.ToInt32(reader["EmpresaId"]) : null,
                Empresa = reader["Empresa"] != DBNull.Value ? reader["Empresa"].ToString() : null,
                EmpresaNombre = reader["Empresa"] != DBNull.Value ? reader["Empresa"].ToString() : null
            };
            return Ok(ApiResponse<Provincia>.Ok(p, "Provincia actualizada exitosamente."));
        }

        return NotFound(ApiResponse<Provincia>.Fail("Provincia no encontrada para actualizar."));
    }

    [HttpDelete("provincias/{id:int}")]
    public async Task<IActionResult> EliminarProvincia(int id)
    {
        await EnsureTablesAsync();
        using var connection = new SqlConnection(_connectionString);
        await connection.OpenAsync();

        using var cmd = new SqlCommand("dbo.sp_Provincia_Eliminar", connection)
        {
            CommandType = CommandType.StoredProcedure
        };
        cmd.Parameters.AddWithValue("@Id", id);

        int rows = await cmd.ExecuteNonQueryAsync();
        if (rows > 0)
        {
            return Ok(ApiResponse<bool>.Ok(true, "Provincia y sus dependencias eliminadas exitosamente."));
        }

        return NotFound(ApiResponse<bool>.Fail("Provincia no encontrada para eliminar."));
    }

    #endregion

    #region DISTRITOS CRUD (Depende de Provincia)

    [HttpGet("distritos")]
    public async Task<IActionResult> ListarDistritos([FromQuery] int? provinciaId = null, [FromQuery] bool? activo = null, [FromQuery] int? empresaId = null)
    {
        await EnsureTablesAsync();
        var lista = new List<Distrito>();

        using var connection = new SqlConnection(_connectionString);
        await connection.OpenAsync();

        using var cmd = new SqlCommand("dbo.sp_Distrito_Listar", connection)
        {
            CommandType = CommandType.StoredProcedure
        };
        cmd.Parameters.AddWithValue("@ProvinciaId", (object?)provinciaId ?? DBNull.Value);
        cmd.Parameters.AddWithValue("@Activo", (object?)activo ?? DBNull.Value);
        cmd.Parameters.AddWithValue("@EmpresaId", (object?)empresaId ?? DBNull.Value);

        using var reader = await cmd.ExecuteReaderAsync();
        while (await reader.ReadAsync())
        {
            lista.Add(new Distrito
            {
                Id = Convert.ToInt32(reader["Id"]),
                ProvinciaId = Convert.ToInt32(reader["ProvinciaId"]),
                ProvinciaNombre = reader["ProvinciaNombre"].ToString() ?? string.Empty,
                Nombre = reader["Nombre"].ToString() ?? string.Empty,
                Codigo = reader["Codigo"] != DBNull.Value ? reader["Codigo"].ToString() : null,
                TotalCiudades = Convert.ToInt32(reader["TotalCiudades"]),
                Activo = Convert.ToBoolean(reader["Activo"]),
                FechaRegistro = Convert.ToDateTime(reader["FechaRegistro"]),
                EmpresaId = reader["EmpresaId"] != DBNull.Value ? Convert.ToInt32(reader["EmpresaId"]) : null,
                Empresa = reader["Empresa"] != DBNull.Value ? reader["Empresa"].ToString() : null,
                EmpresaNombre = reader["Empresa"] != DBNull.Value ? reader["Empresa"].ToString() : null
            });
        }

        return Ok(ApiResponse<IEnumerable<Distrito>>.Ok(lista, "Distritos obtenidos exitosamente."));
    }

    [HttpGet("distritos/{id:int}")]
    public async Task<IActionResult> ObtenerDistritoPorId(int id)
    {
        await EnsureTablesAsync();
        using var connection = new SqlConnection(_connectionString);
        await connection.OpenAsync();

        using var cmd = new SqlCommand("dbo.sp_Distrito_ObtenerPorId", connection)
        {
            CommandType = CommandType.StoredProcedure
        };
        cmd.Parameters.AddWithValue("@Id", id);

        using var reader = await cmd.ExecuteReaderAsync();
        if (await reader.ReadAsync())
        {
            var d = new Distrito
            {
                Id = Convert.ToInt32(reader["Id"]),
                ProvinciaId = Convert.ToInt32(reader["ProvinciaId"]),
                ProvinciaNombre = reader["ProvinciaNombre"].ToString() ?? string.Empty,
                Nombre = reader["Nombre"].ToString() ?? string.Empty,
                Codigo = reader["Codigo"] != DBNull.Value ? reader["Codigo"].ToString() : null,
                TotalCiudades = Convert.ToInt32(reader["TotalCiudades"]),
                Activo = Convert.ToBoolean(reader["Activo"]),
                FechaRegistro = Convert.ToDateTime(reader["FechaRegistro"]),
                EmpresaId = reader["EmpresaId"] != DBNull.Value ? Convert.ToInt32(reader["EmpresaId"]) : null,
                Empresa = reader["Empresa"] != DBNull.Value ? reader["Empresa"].ToString() : null,
                EmpresaNombre = reader["Empresa"] != DBNull.Value ? reader["Empresa"].ToString() : null
            };
            return Ok(ApiResponse<Distrito>.Ok(d));
        }

        return NotFound(ApiResponse<Distrito>.Fail("Distrito no encontrado."));
    }

    [HttpPost("distritos")]
    public async Task<IActionResult> CrearDistrito([FromBody] CrearDistritoDto dto)
    {
        if (!ModelState.IsValid) return BadRequest(ApiResponse<Distrito>.Fail("Datos inválidos."));
        await EnsureTablesAsync();

        using var connection = new SqlConnection(_connectionString);
        await connection.OpenAsync();

        var (empresaId, empresaNombre) = await ObtenerEmpresaContextoAsync(connection, dto.EmpresaId, dto.Empresa);

        int nuevoId = 0;
        using (var cmd = new SqlCommand("dbo.sp_Distrito_Insertar", connection)
        {
            CommandType = CommandType.StoredProcedure
        })
        {
            cmd.Parameters.AddWithValue("@ProvinciaId", dto.ProvinciaId);
            cmd.Parameters.AddWithValue("@Nombre", dto.Nombre.Trim());
            cmd.Parameters.AddWithValue("@Codigo", (object?)dto.Codigo?.Trim() ?? DBNull.Value);
            cmd.Parameters.AddWithValue("@Activo", dto.Activo);
            cmd.Parameters.AddWithValue("@EmpresaId", (object?)empresaId ?? DBNull.Value);
            cmd.Parameters.AddWithValue("@Empresa", (object?)empresaNombre ?? DBNull.Value);

            var res = await cmd.ExecuteScalarAsync();
            nuevoId = Convert.ToInt32(res);
        }

        if (nuevoId > 0)
        {
            using var getCmd = new SqlCommand("dbo.sp_Distrito_ObtenerPorId", connection)
            {
                CommandType = CommandType.StoredProcedure
            };
            getCmd.Parameters.AddWithValue("@Id", nuevoId);
            using var reader = await getCmd.ExecuteReaderAsync();
            if (await reader.ReadAsync())
            {
                var d = new Distrito
                {
                    Id = Convert.ToInt32(reader["Id"]),
                    ProvinciaId = Convert.ToInt32(reader["ProvinciaId"]),
                    ProvinciaNombre = reader["ProvinciaNombre"].ToString() ?? string.Empty,
                    Nombre = reader["Nombre"].ToString() ?? string.Empty,
                    Codigo = reader["Codigo"] != DBNull.Value ? reader["Codigo"].ToString() : null,
                    TotalCiudades = 0,
                    Activo = Convert.ToBoolean(reader["Activo"]),
                    FechaRegistro = Convert.ToDateTime(reader["FechaRegistro"]),
                    EmpresaId = reader["EmpresaId"] != DBNull.Value ? Convert.ToInt32(reader["EmpresaId"]) : null,
                    Empresa = reader["Empresa"] != DBNull.Value ? reader["Empresa"].ToString() : null,
                    EmpresaNombre = reader["Empresa"] != DBNull.Value ? reader["Empresa"].ToString() : null
                };
                return StatusCode(StatusCodes.Status201Created, ApiResponse<Distrito>.Ok(d, "Distrito registrado exitosamente."));
            }
        }

        return StatusCode(StatusCodes.Status500InternalServerError, ApiResponse<Distrito>.Fail("No se pudo registrar el distrito."));
    }

    [HttpPut("distritos/{id:int}")]
    public async Task<IActionResult> ActualizarDistrito(int id, [FromBody] ActualizarDistritoDto dto)
    {
        if (!ModelState.IsValid) return BadRequest(ApiResponse<Distrito>.Fail("Datos inválidos."));
        await EnsureTablesAsync();

        using var connection = new SqlConnection(_connectionString);
        await connection.OpenAsync();

        var (empresaId, empresaNombre) = await ObtenerEmpresaContextoAsync(connection, dto.EmpresaId, dto.Empresa);

        using (var cmd = new SqlCommand("dbo.sp_Distrito_Actualizar", connection)
        {
            CommandType = CommandType.StoredProcedure
        })
        {
            cmd.Parameters.AddWithValue("@Id", id);
            cmd.Parameters.AddWithValue("@ProvinciaId", dto.ProvinciaId);
            cmd.Parameters.AddWithValue("@Nombre", dto.Nombre.Trim());
            cmd.Parameters.AddWithValue("@Codigo", (object?)dto.Codigo?.Trim() ?? DBNull.Value);
            cmd.Parameters.AddWithValue("@Activo", dto.Activo);
            cmd.Parameters.AddWithValue("@EmpresaId", (object?)empresaId ?? DBNull.Value);
            cmd.Parameters.AddWithValue("@Empresa", (object?)empresaNombre ?? DBNull.Value);

            await cmd.ExecuteNonQueryAsync();
        }

        using var getCmd = new SqlCommand("dbo.sp_Distrito_ObtenerPorId", connection)
        {
            CommandType = CommandType.StoredProcedure
        };
        getCmd.Parameters.AddWithValue("@Id", id);
        using var reader = await getCmd.ExecuteReaderAsync();
        if (await reader.ReadAsync())
        {
            var d = new Distrito
            {
                Id = Convert.ToInt32(reader["Id"]),
                ProvinciaId = Convert.ToInt32(reader["ProvinciaId"]),
                ProvinciaNombre = reader["ProvinciaNombre"].ToString() ?? string.Empty,
                Nombre = reader["Nombre"].ToString() ?? string.Empty,
                Codigo = reader["Codigo"] != DBNull.Value ? reader["Codigo"].ToString() : null,
                TotalCiudades = Convert.ToInt32(reader["TotalCiudades"]),
                Activo = Convert.ToBoolean(reader["Activo"]),
                FechaRegistro = Convert.ToDateTime(reader["FechaRegistro"]),
                EmpresaId = reader["EmpresaId"] != DBNull.Value ? Convert.ToInt32(reader["EmpresaId"]) : null,
                Empresa = reader["Empresa"] != DBNull.Value ? reader["Empresa"].ToString() : null,
                EmpresaNombre = reader["Empresa"] != DBNull.Value ? reader["Empresa"].ToString() : null
            };
            return Ok(ApiResponse<Distrito>.Ok(d, "Distrito actualizado exitosamente."));
        }

        return NotFound(ApiResponse<Distrito>.Fail("Distrito no encontrado para actualizar."));
    }

    [HttpDelete("distritos/{id:int}")]
    public async Task<IActionResult> EliminarDistrito(int id)
    {
        await EnsureTablesAsync();
        using var connection = new SqlConnection(_connectionString);
        await connection.OpenAsync();

        using var cmd = new SqlCommand("dbo.sp_Distrito_Eliminar", connection)
        {
            CommandType = CommandType.StoredProcedure
        };
        cmd.Parameters.AddWithValue("@Id", id);

        int rows = await cmd.ExecuteNonQueryAsync();
        if (rows > 0)
        {
            return Ok(ApiResponse<bool>.Ok(true, "Distrito eliminado exitosamente."));
        }

        return NotFound(ApiResponse<bool>.Fail("Distrito no encontrado para eliminar."));
    }

    #endregion

    #region CIUDADES CRUD (Depende de Distrito)

    [HttpGet("ciudades")]
    public async Task<IActionResult> ListarCiudades([FromQuery] int? distritoId = null, [FromQuery] int? provinciaId = null, [FromQuery] bool? activo = null, [FromQuery] int? empresaId = null)
    {
        await EnsureTablesAsync();
        var lista = new List<Ciudad>();

        using var connection = new SqlConnection(_connectionString);
        await connection.OpenAsync();

        using var cmd = new SqlCommand("dbo.sp_Ciudad_Listar", connection)
        {
            CommandType = CommandType.StoredProcedure
        };
        cmd.Parameters.AddWithValue("@DistritoId", (object?)distritoId ?? DBNull.Value);
        cmd.Parameters.AddWithValue("@ProvinciaId", (object?)provinciaId ?? DBNull.Value);
        cmd.Parameters.AddWithValue("@Activo", (object?)activo ?? DBNull.Value);
        cmd.Parameters.AddWithValue("@EmpresaId", (object?)empresaId ?? DBNull.Value);

        using var reader = await cmd.ExecuteReaderAsync();
        while (await reader.ReadAsync())
        {
            lista.Add(new Ciudad
            {
                Id = Convert.ToInt32(reader["Id"]),
                DistritoId = Convert.ToInt32(reader["DistritoId"]),
                DistritoNombre = reader["DistritoNombre"].ToString() ?? string.Empty,
                ProvinciaId = Convert.ToInt32(reader["ProvinciaId"]),
                ProvinciaNombre = reader["ProvinciaNombre"].ToString() ?? string.Empty,
                Nombre = reader["Nombre"].ToString() ?? string.Empty,
                CodigoPostal = reader["CodigoPostal"] != DBNull.Value ? reader["CodigoPostal"].ToString() : null,
                Activo = Convert.ToBoolean(reader["Activo"]),
                FechaRegistro = Convert.ToDateTime(reader["FechaRegistro"]),
                EmpresaId = reader["EmpresaId"] != DBNull.Value ? Convert.ToInt32(reader["EmpresaId"]) : null,
                Empresa = reader["Empresa"] != DBNull.Value ? reader["Empresa"].ToString() : null,
                EmpresaNombre = reader["Empresa"] != DBNull.Value ? reader["Empresa"].ToString() : null
            });
        }

        return Ok(ApiResponse<IEnumerable<Ciudad>>.Ok(lista, "Ciudades obtenidas exitosamente."));
    }

    [HttpGet("ciudades/{id:int}")]
    public async Task<IActionResult> ObtenerCiudadPorId(int id)
    {
        await EnsureTablesAsync();
        using var connection = new SqlConnection(_connectionString);
        await connection.OpenAsync();

        using var cmd = new SqlCommand("dbo.sp_Ciudad_ObtenerPorId", connection)
        {
            CommandType = CommandType.StoredProcedure
        };
        cmd.Parameters.AddWithValue("@Id", id);

        using var reader = await cmd.ExecuteReaderAsync();
        if (await reader.ReadAsync())
        {
            var c = new Ciudad
            {
                Id = Convert.ToInt32(reader["Id"]),
                DistritoId = Convert.ToInt32(reader["DistritoId"]),
                DistritoNombre = reader["DistritoNombre"].ToString() ?? string.Empty,
                ProvinciaId = Convert.ToInt32(reader["ProvinciaId"]),
                ProvinciaNombre = reader["ProvinciaNombre"].ToString() ?? string.Empty,
                Nombre = reader["Nombre"].ToString() ?? string.Empty,
                CodigoPostal = reader["CodigoPostal"] != DBNull.Value ? reader["CodigoPostal"].ToString() : null,
                Activo = Convert.ToBoolean(reader["Activo"]),
                FechaRegistro = Convert.ToDateTime(reader["FechaRegistro"]),
                EmpresaId = reader["EmpresaId"] != DBNull.Value ? Convert.ToInt32(reader["EmpresaId"]) : null,
                Empresa = reader["Empresa"] != DBNull.Value ? reader["Empresa"].ToString() : null,
                EmpresaNombre = reader["Empresa"] != DBNull.Value ? reader["Empresa"].ToString() : null
            };
            return Ok(ApiResponse<Ciudad>.Ok(c));
        }

        return NotFound(ApiResponse<Ciudad>.Fail("Ciudad no encontrada."));
    }

    [HttpPost("ciudades")]
    public async Task<IActionResult> CrearCiudad([FromBody] CrearCiudadDto dto)
    {
        if (!ModelState.IsValid) return BadRequest(ApiResponse<Ciudad>.Fail("Datos inválidos."));
        await EnsureTablesAsync();

        using var connection = new SqlConnection(_connectionString);
        await connection.OpenAsync();

        var (empresaId, empresaNombre) = await ObtenerEmpresaContextoAsync(connection, dto.EmpresaId, dto.Empresa);

        int nuevoId = 0;
        using (var cmd = new SqlCommand("dbo.sp_Ciudad_Insertar", connection)
        {
            CommandType = CommandType.StoredProcedure
        })
        {
            cmd.Parameters.AddWithValue("@DistritoId", dto.DistritoId);
            cmd.Parameters.AddWithValue("@Nombre", dto.Nombre.Trim());
            cmd.Parameters.AddWithValue("@CodigoPostal", (object?)dto.CodigoPostal?.Trim() ?? DBNull.Value);
            cmd.Parameters.AddWithValue("@Activo", dto.Activo);
            cmd.Parameters.AddWithValue("@EmpresaId", (object?)empresaId ?? DBNull.Value);
            cmd.Parameters.AddWithValue("@Empresa", (object?)empresaNombre ?? DBNull.Value);

            var res = await cmd.ExecuteScalarAsync();
            nuevoId = Convert.ToInt32(res);
        }

        if (nuevoId > 0)
        {
            using var getCmd = new SqlCommand("dbo.sp_Ciudad_ObtenerPorId", connection)
            {
                CommandType = CommandType.StoredProcedure
            };
            getCmd.Parameters.AddWithValue("@Id", nuevoId);
            using var reader = await getCmd.ExecuteReaderAsync();
            if (await reader.ReadAsync())
            {
                var c = new Ciudad
                {
                    Id = Convert.ToInt32(reader["Id"]),
                    DistritoId = Convert.ToInt32(reader["DistritoId"]),
                    DistritoNombre = reader["DistritoNombre"].ToString() ?? string.Empty,
                    ProvinciaId = Convert.ToInt32(reader["ProvinciaId"]),
                    ProvinciaNombre = reader["ProvinciaNombre"].ToString() ?? string.Empty,
                    Nombre = reader["Nombre"].ToString() ?? string.Empty,
                    CodigoPostal = reader["CodigoPostal"] != DBNull.Value ? reader["CodigoPostal"].ToString() : null,
                    Activo = Convert.ToBoolean(reader["Activo"]),
                    FechaRegistro = Convert.ToDateTime(reader["FechaRegistro"]),
                    EmpresaId = reader["EmpresaId"] != DBNull.Value ? Convert.ToInt32(reader["EmpresaId"]) : null,
                    Empresa = reader["Empresa"] != DBNull.Value ? reader["Empresa"].ToString() : null,
                    EmpresaNombre = reader["Empresa"] != DBNull.Value ? reader["Empresa"].ToString() : null
                };
                return StatusCode(StatusCodes.Status201Created, ApiResponse<Ciudad>.Ok(c, "Ciudad registrada exitosamente."));
            }
        }

        return StatusCode(StatusCodes.Status500InternalServerError, ApiResponse<Ciudad>.Fail("No se pudo registrar la ciudad."));
    }

    [HttpPut("ciudades/{id:int}")]
    public async Task<IActionResult> ActualizarCiudad(int id, [FromBody] ActualizarCiudadDto dto)
    {
        if (!ModelState.IsValid) return BadRequest(ApiResponse<Ciudad>.Fail("Datos inválidos."));
        await EnsureTablesAsync();

        using var connection = new SqlConnection(_connectionString);
        await connection.OpenAsync();

        var (empresaId, empresaNombre) = await ObtenerEmpresaContextoAsync(connection, dto.EmpresaId, dto.Empresa);

        using (var cmd = new SqlCommand("dbo.sp_Ciudad_Actualizar", connection)
        {
            CommandType = CommandType.StoredProcedure
        })
        {
            cmd.Parameters.AddWithValue("@Id", id);
            cmd.Parameters.AddWithValue("@DistritoId", dto.DistritoId);
            cmd.Parameters.AddWithValue("@Nombre", dto.Nombre.Trim());
            cmd.Parameters.AddWithValue("@CodigoPostal", (object?)dto.CodigoPostal?.Trim() ?? DBNull.Value);
            cmd.Parameters.AddWithValue("@Activo", dto.Activo);
            cmd.Parameters.AddWithValue("@EmpresaId", (object?)empresaId ?? DBNull.Value);
            cmd.Parameters.AddWithValue("@Empresa", (object?)empresaNombre ?? DBNull.Value);

            await cmd.ExecuteNonQueryAsync();
        }

        using var getCmd = new SqlCommand("dbo.sp_Ciudad_ObtenerPorId", connection)
        {
            CommandType = CommandType.StoredProcedure
        };
        getCmd.Parameters.AddWithValue("@Id", id);
        using var reader = await getCmd.ExecuteReaderAsync();
        if (await reader.ReadAsync())
        {
            var c = new Ciudad
            {
                Id = Convert.ToInt32(reader["Id"]),
                DistritoId = Convert.ToInt32(reader["DistritoId"]),
                DistritoNombre = reader["DistritoNombre"].ToString() ?? string.Empty,
                ProvinciaId = Convert.ToInt32(reader["ProvinciaId"]),
                ProvinciaNombre = reader["ProvinciaNombre"].ToString() ?? string.Empty,
                Nombre = reader["Nombre"].ToString() ?? string.Empty,
                CodigoPostal = reader["CodigoPostal"] != DBNull.Value ? reader["CodigoPostal"].ToString() : null,
                Activo = Convert.ToBoolean(reader["Activo"]),
                FechaRegistro = Convert.ToDateTime(reader["FechaRegistro"]),
                EmpresaId = reader["EmpresaId"] != DBNull.Value ? Convert.ToInt32(reader["EmpresaId"]) : null,
                Empresa = reader["Empresa"] != DBNull.Value ? reader["Empresa"].ToString() : null,
                EmpresaNombre = reader["Empresa"] != DBNull.Value ? reader["Empresa"].ToString() : null
            };
            return Ok(ApiResponse<Ciudad>.Ok(c, "Ciudad actualizada exitosamente."));
        }

        return NotFound(ApiResponse<Ciudad>.Fail("Ciudad no encontrada para actualizar."));
    }

    [HttpDelete("ciudades/{id:int}")]
    public async Task<IActionResult> EliminarCiudad(int id)
    {
        await EnsureTablesAsync();
        using var connection = new SqlConnection(_connectionString);
        await connection.OpenAsync();

        using var cmd = new SqlCommand("dbo.sp_Ciudad_Eliminar", connection)
        {
            CommandType = CommandType.StoredProcedure
        };
        cmd.Parameters.AddWithValue("@Id", id);

        int rows = await cmd.ExecuteNonQueryAsync();
        if (rows > 0)
        {
            return Ok(ApiResponse<bool>.Ok(true, "Ciudad eliminada exitosamente."));
        }

        return NotFound(ApiResponse<bool>.Fail("Ciudad no encontrada para eliminar."));
    }

    #endregion
}
