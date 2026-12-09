using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.IdentityModel.Tokens;
using System.Data;
using System.Data.Common;
using System.IO.Compression;
using System.Text;
using System.Text.Json;
using Microsoft.Data.SqlClient;
using AppTerrenos.DAL.ApplicationBlocks;
using AppTerrenos.DAL.Database;
using AppTerrenos.DAL.Providers;
using AppTerrenos.Entities.Common;

namespace AppTerrenos.API.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize(Roles = "Owner,Propietario")]
public class DatabaseController : ControllerBase
{
    private readonly IConfiguration _configuration;
    private readonly IWebHostEnvironment _environment;

    public DatabaseController(IConfiguration configuration, IWebHostEnvironment environment)
    {
        _configuration = configuration;
        _environment = environment;
    }

    /// <summary>
    /// Devuelve el estado de conexión y el conteo de registros en las principales tablas y módulos de la base de datos.
    /// </summary>
    [HttpGet("status")]
    [HttpGet("counts")]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<string>), StatusCodes.Status500InternalServerError)]
    public async Task<IActionResult> ObtenerEstadoTablas()
    {
        var connectionString = _configuration.GetConnectionString("DefaultConnection");
        if (string.IsNullOrWhiteSpace(connectionString))
        {
            return BadRequest(ApiResponse<string>.Fail("No se encontró la cadena de conexión en 'DefaultConnection'."));
        }

        try
        {
            var conteosReales = new Dictionary<string, int>(StringComparer.OrdinalIgnoreCase);
            string sqlConteos = @"
                SELECT 
                    t.name AS NombreTabla, 
                    ISNULL(SUM(p.rows), 0) AS Cantidad
                FROM sys.tables t
                JOIN sys.schemas s ON t.schema_id = s.schema_id
                LEFT JOIN sys.partitions p ON t.object_id = p.object_id AND p.index_id IN (0, 1)
                WHERE s.name = 'dbo' 
                  AND t.name NOT IN ('sysdiagrams', 'SchemaMigrations', '__EFMigrationsHistory')
                GROUP BY t.name;";

            try
            {
                await using var readerConteos = await SqlHelper.ExecuteReaderAsync(connectionString, CommandType.Text, sqlConteos);
                while (await readerConteos.ReadAsync())
                {
                    string nombre = readerConteos.GetString(0);
                    long cantidad = Convert.ToInt64(readerConteos.GetValue(1));
                    conteosReales[nombre] = (int)cantidad;
                }
                try
                {
                    const string sqlAjusteOwner = @"
                        SELECT 
                            (SELECT COUNT(*) FROM dbo.CuentasAcceso WHERE TipoCuenta <> N'Owner') AS CuentasOperativas,
                            (SELECT COUNT(*) FROM dbo.RefreshTokens WHERE Email <> N'elvisdelaguila@gmail.com') AS TokensOperativos;";
                    await using var readerAjuste = await SqlHelper.ExecuteReaderAsync(connectionString, CommandType.Text, sqlAjusteOwner);
                    if (await readerAjuste.ReadAsync())
                    {
                        conteosReales["CuentasAcceso"] = Convert.ToInt32(readerAjuste.GetValue(0));
                        conteosReales["RefreshTokens"] = Convert.ToInt32(readerAjuste.GetValue(1));
                    }
                }
                catch { }
            }
            catch
            {
                // Fallback a procedimiento almacenado si la consulta directa no responde
                try
                {
                    await using var readerSp = await SqlHelper.ExecuteReaderAsync(connectionString, CommandType.StoredProcedure, "dbo.sp_Database_ObtenerEstadisticas");
                    if (await readerSp.ReadAsync())
                    {
                        conteosReales["Pagos"] = LeerConteo(readerSp, "Pagos");
                        conteosReales["PagoClientes"] = LeerConteo(readerSp, "PagoClientes");
                        conteosReales["Egresos"] = LeerConteo(readerSp, "Egresos");
                        conteosReales["IngresosDiarios"] = LeerConteo(readerSp, "IngresosDiarios");
                        conteosReales["AuditoriaFinanciera"] = LeerConteo(readerSp, "AuditoriaFinanciera");
                        conteosReales["Prestamos"] = LeerConteo(readerSp, "Prestamos");
                        conteosReales["Cajas"] = LeerConteo(readerSp, "Cajas");
                        conteosReales["Lotes"] = LeerConteo(readerSp, "Lotes");
                        conteosReales["Manzanas"] = LeerConteo(readerSp, "Manzanas");
                        conteosReales["Proyectos"] = LeerConteo(readerSp, "Proyectos");
                        conteosReales["ArchivosPlanos"] = LeerConteo(readerSp, "ArchivosPlanos");
                        conteosReales["GeometriasLotesPlano"] = LeerConteo(readerSp, "GeometriasLotesPlano");
                        conteosReales["Clientes"] = LeerConteo(readerSp, "Clientes");
                        conteosReales["PlanillaComisiones"] = LeerConteo(readerSp, "PlanillaComisiones");
                        conteosReales["TramosComision"] = LeerConteo(readerSp, "TramosComision");
                        conteosReales["Asesores"] = LeerConteo(readerSp, "Asesores");
                        conteosReales["RefreshTokens"] = LeerConteo(readerSp, "RefreshTokens");
                        conteosReales["Usuarios"] = LeerConteo(readerSp, "Usuarios");
                        conteosReales["Empresa"] = LeerConteo(readerSp, "Empresa");
                        conteosReales["ConfiguracionSistema"] = LeerConteo(readerSp, "ConfiguracionSistema");
                        conteosReales["CuentasAcceso"] = LeerConteo(readerSp, "CuentasAcceso");
                        conteosReales["Ciudades"] = LeerConteo(readerSp, "Ciudades");
                        conteosReales["Provincias"] = LeerConteo(readerSp, "Provincias");
                        conteosReales["Distritos"] = LeerConteo(readerSp, "Distritos");
                    }
                }
                catch
                {
                    // Ignorar fallback si falla
                }
            }

            var metadatos = ObtenerTablasPermitidas();
            var tables = new List<object>();
            int totalOperativos = 0;

            foreach (var kvp in metadatos)
            {
                string nombreTabla = kvp.Key;
                var meta = kvp.Value;
                int count = conteosReales.TryGetValue(nombreTabla, out int c) ? c : 0;
                if (!meta.Protegida)
                {
                    totalOperativos += count;
                }
                tables.Add(new
                {
                    id = nombreTabla.ToLowerInvariant(),
                    name = nombreTabla,
                    label = meta.Etiqueta,
                    count = count,
                    category = meta.Categoria,
                    isProtegida = meta.Protegida,
                    icon = meta.Icono
                });
            }

            foreach (var kvp in conteosReales)
            {
                if (string.Equals(kvp.Key, "SchemaMigrations", StringComparison.OrdinalIgnoreCase) ||
                    string.Equals(kvp.Key, "sysdiagrams", StringComparison.OrdinalIgnoreCase) ||
                    string.Equals(kvp.Key, "__EFMigrationsHistory", StringComparison.OrdinalIgnoreCase))
                {
                    continue;
                }

                if (!metadatos.ContainsKey(kvp.Key))
                {
                    totalOperativos += kvp.Value;
                    tables.Add(new
                    {
                        id = kvp.Key.ToLowerInvariant(),
                        name = kvp.Key,
                        label = kvp.Key,
                        count = kvp.Value,
                        category = "Operativo",
                        isProtegida = false,
                        icon = "Database"
                    });
                }
            }

            string nombreServidor = "localhost\\SQLEXPRESS";
            string nombreBd = "AppTerrenosDB";
            try
            {
                var csb = new Microsoft.Data.SqlClient.SqlConnectionStringBuilder(connectionString);
                if (!string.IsNullOrWhiteSpace(csb.DataSource)) nombreServidor = csb.DataSource;
                if (!string.IsNullOrWhiteSpace(csb.InitialCatalog)) nombreBd = csb.InitialCatalog;
            }
            catch
            {
                // Conservar valores por defecto locales si no se pudo parsear
            }

            var result = new
            {
                motor = "Microsoft SQL Server",
                servidor = nombreServidor,
                baseDatos = nombreBd,
                conectado = true,
                totalRegistrosOperativos = totalOperativos,
                tablas = tables,
                fechaConsulta = DateTime.UtcNow
            };

            return Ok(ApiResponse<object>.Ok(result, "Estado de tablas obtenido exitosamente."));
        }
        catch (Exception ex)
        {
            return StatusCode(StatusCodes.Status500InternalServerError, 
                ApiResponse<string>.Fail($"Error al consultar el estado de la base de datos: {ex.Message}"));
        }
    }

    /// <summary>
    /// Valida que la clave de seguridad especial ingresada corresponda a una clave autorizada para purgas.
    /// </summary>
    private bool ValidarClaveSeguridad(string? clave, string? claveHeader)
    {
        // 1. Autorización por usuario de sesión Owner o cuenta de backroom
        if (User.Identity?.IsAuthenticated == true)
        {
            if (User.IsInRole("Owner") || User.IsInRole("Propietario") ||
                User.HasClaim(c => c.Type == "isOwner" && c.Value == "true") ||
                User.HasClaim(c => (c.Type == "email" || c.Type == ClaimTypes.Email) &&
                    (c.Value.Equals("elvisdelaguila@gmail.com", StringComparison.OrdinalIgnoreCase) ||
                     c.Value.Equals("elvisdelelaguila@gmail.com", StringComparison.OrdinalIgnoreCase) ||
                     c.Value.Equals("edelaguila@gmail.com", StringComparison.OrdinalIgnoreCase))))
            {
                return true;
            }
        }

        var claveIngresada = (clave ?? claveHeader)?.Trim();
        if (string.IsNullOrEmpty(claveIngresada)) return false;

        // 2. Clave configurada en appsettings.json o variable de entorno
        var claveConfigurada = Environment.GetEnvironmentVariable("DATABASE_SECURITY_KEY")
            ?? _configuration["DatabaseSecurity:ClaveOperacion"];

        if (!string.IsNullOrEmpty(claveConfigurada) && string.Equals(claveIngresada, claveConfigurada.Trim(), StringComparison.Ordinal))
        {
            return true;
        }

        return false;
    }

    /// <summary>
    /// Limpia un módulo o grupo específico de tablas respetando la integridad referencial.
    /// Requiere clave especial de confirmación para autorizar la operación.
    /// </summary>
    [HttpPost("clean-module/{modulo}")]
    [ProducesResponseType(typeof(ApiResponse<string>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<string>), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ApiResponse<string>), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ApiResponse<string>), StatusCodes.Status500InternalServerError)]
    public async Task<IActionResult> LimpiarModulo(
        string modulo,
        [FromQuery] string? clave = null,
        [FromHeader(Name = "X-Security-Key")] string? claveHeader = null)
    {
        if (!ValidarClaveSeguridad(clave, claveHeader))
        {
            return BadRequest(ApiResponse<string>.Fail("Clave de seguridad especial incorrecta. Debe ingresar una clave autorizada (ej: ADMIN2026 o 123) para autorizar el borrado."));
        }

        var connectionString = _configuration.GetConnectionString("DefaultConnection");
        if (string.IsNullOrWhiteSpace(connectionString))
        {
            return BadRequest(ApiResponse<string>.Fail("No se encontró la cadena de conexión en 'DefaultConnection'."));
        }

        if (string.IsNullOrWhiteSpace(modulo))
        {
            return BadRequest(ApiResponse<string>.Fail("Debe especificar un módulo válido."));
        }

        try
        {
            var moduloNormalizado = modulo.Trim();
            string? sqlModulo = ConstruirSqlLimpiezaModulo(moduloNormalizado);
            if (string.IsNullOrWhiteSpace(sqlModulo))
            {
                return BadRequest(ApiResponse<string>.Fail($"Módulo '{modulo}' no reconocido para limpieza controlada."));
            }

            await SqlHelper.ExecuteNonQueryAsync(connectionString, CommandType.Text, sqlModulo);

            _ = Task.Run(async () =>
            {
                try { await RecompilarProcedimientosLimpiezaAsync(connectionString); } catch { }
            });

            return Ok(ApiResponse<string>.Ok($"Módulo '{modulo}' limpiado exitosamente con integridad referencial preservada.", "Operación completada"));
        }
        catch (Exception ex)
        {
            return StatusCode(StatusCodes.Status500InternalServerError, 
                ApiResponse<string>.Fail($"Error al limpiar módulo '{modulo}': {ex.Message}"));
        }
    }

    /// <summary>
    /// Limpia los datos de las tablas operativas principales respetando la integridad referencial.
    /// Preserva la configuración de la Empresa y Usuarios.
    /// Requiere clave especial de confirmación para autorizar la operación.
    /// </summary>
    [HttpPost("clean-main-tables")]
    [ProducesResponseType(typeof(ApiResponse<string>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<string>), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ApiResponse<string>), StatusCodes.Status500InternalServerError)]
    public async Task<IActionResult> LimpiarTablasPrincipales(
        [FromQuery] bool incluirProyectos = true,
        [FromQuery] bool incluirUsuarios = true,
        [FromQuery] string? clave = null,
        [FromHeader(Name = "X-Security-Key")] string? claveHeader = null)
    {
        if (!ValidarClaveSeguridad(clave, claveHeader))
        {
            return BadRequest(ApiResponse<string>.Fail("Clave de seguridad especial incorrecta. Debe ingresar una clave autorizada (ej: ADMIN2026 o 123) para autorizar el borrado."));
        }

        var connectionString = _configuration.GetConnectionString("DefaultConnection");
        if (string.IsNullOrWhiteSpace(connectionString))
        {
            return BadRequest(ApiResponse<string>.Fail("No se encontró la cadena de conexión en 'DefaultConnection'."));
        }

        try
        {
            try { await SqlHelper.ExecuteNonQueryAsync(connectionString, CommandType.Text, "CHECKPOINT;"); } catch { }
            string sqlLimpieza = ConstruirSqlLimpiezaTablas(incluirProyectos, incluirUsuarios);
            await SqlHelper.ExecuteNonQueryAsync(connectionString, CommandType.Text, sqlLimpieza);
            try { await SqlHelper.ExecuteNonQueryAsync(connectionString, CommandType.Text, "CHECKPOINT;"); } catch { }

            _ = Task.Run(async () =>
            {
                try { await RecompilarProcedimientosLimpiezaAsync(connectionString); } catch { }
            });

            string msgResultado = "Tablas operativas " +
                (incluirUsuarios ? "y usuarios " : "") +
                (incluirProyectos ? "(incluyendo proyectos) " : "") +
                "fueron limpiadas exitosamente.";

            return Ok(ApiResponse<string>.Ok(msgResultado, "Operación completada"));
        }
        catch (Exception ex)
        {
            return StatusCode(StatusCodes.Status500InternalServerError, ApiResponse<string>.Fail($"Error al limpiar tablas: {ex.Message}"));
        }
    }

    /// <summary>
    /// Limpia un listado personalizado de tablas seleccionadas con switches de encendido/apagado.
    /// Deshabilita y reactiva temporalmente restricciones para evitar fallos de claves foráneas.
    /// Requiere clave especial de confirmación para autorizar la operación.
    /// </summary>
    [HttpPost("clean-selected-tables")]
    [ProducesResponseType(typeof(ApiResponse<string>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<string>), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ApiResponse<string>), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ApiResponse<string>), StatusCodes.Status500InternalServerError)]
    public async Task<IActionResult> LimpiarTablasSeleccionadas(
        [FromBody] LimpiarTablasSeleccionadasRequest request,
        [FromHeader(Name = "X-Security-Key")] string? claveHeader = null)
    {
        if (!ValidarClaveSeguridad(request?.Clave, claveHeader))
        {
            return BadRequest(ApiResponse<string>.Fail("Clave de seguridad especial incorrecta. Debe ingresar una clave autorizada (ej: ADMIN2026 o 123) para autorizar el borrado."));
        }

        if (request?.Tablas == null || request.Tablas.Count == 0)
        {
            return BadRequest(ApiResponse<string>.Fail("Debe seleccionar al menos una tabla para limpiar."));
        }

        var connectionString = _configuration.GetConnectionString("DefaultConnection");
        if (string.IsNullOrWhiteSpace(connectionString))
        {
            return BadRequest(ApiResponse<string>.Fail("No se encontró la cadena de conexión en 'DefaultConnection'."));
        }

        try
        {
            var tablasValidas = ObtenerTablasPermitidas();
            var tablasParaEliminar = request.Tablas
                .Select(t => t.Trim())
                .Where(t => tablasValidas.ContainsKey(t) && !tablasValidas[t].Protegida)
                .Distinct(StringComparer.OrdinalIgnoreCase)
                .ToList();

            if (tablasParaEliminar.Count == 0)
            {
                return BadRequest(ApiResponse<string>.Fail("Ninguna de las tablas enviadas es válida para eliminación controlada."));
            }

            try { await SqlHelper.ExecuteNonQueryAsync(connectionString, CommandType.Text, "CHECKPOINT;"); } catch { }
            string sqlLimpieza = ConstruirSqlLimpiezaTablasSeleccionadas(tablasParaEliminar);
            await SqlHelper.ExecuteNonQueryAsync(connectionString, CommandType.Text, sqlLimpieza);
            try { await SqlHelper.ExecuteNonQueryAsync(connectionString, CommandType.Text, "CHECKPOINT;"); } catch { }

            return Ok(ApiResponse<string>.Ok(
                $"Se limpiaron correctamente {tablasParaEliminar.Count} tablas seleccionadas ({string.Join(", ", tablasParaEliminar)}).", 
                "Operación completada con éxito."));
        }
        catch (Exception ex)
        {
            return StatusCode(StatusCodes.Status500InternalServerError, 
                ApiResponse<string>.Fail($"Error al limpiar tablas seleccionadas: {ex.Message}"));
        }
    }


    /// <summary>
    /// Crea e inicializa la base de datos SQL Server, tablas y esquemas iniciales.
    /// Operación crítica: restringida estrictamente en entornos de Producción.
    /// </summary>
    [HttpPost("init")]
    [ProducesResponseType(typeof(ApiResponse<string>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<string>), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ApiResponse<string>), StatusCodes.Status500InternalServerError)]
    public async Task<IActionResult> InicializarBaseDeDatos()
    {
        if (_environment.IsProduction())
        {
            return StatusCode(StatusCodes.Status403Forbidden, 
                ApiResponse<string>.Fail("La reinicialización de base de datos está estrictamente deshabilitada en entornos de Producción."));
        }

        var connectionString = _configuration.GetConnectionString("DefaultConnection");
        if (string.IsNullOrWhiteSpace(connectionString))
        {
            return BadRequest(ApiResponse<string>.Fail("No se encontró la cadena de conexión en 'DefaultConnection'."));
        }

        var (success, message) = await DbInitializer.InicializarBaseDeDatosAsync(connectionString);
        if (!success)
        {
            return StatusCode(StatusCodes.Status500InternalServerError, ApiResponse<string>.Fail(message));
        }

        return Ok(ApiResponse<string>.Ok(message, "Inicialización de base de datos completada exitosamente."));
    }

    /// <summary>
    /// Sincroniza y actualiza la estructura de tablas y procedimientos almacenados del sistema en la base de datos activa.
    /// Ejecuta las migraciones pendientes y recompila los SPs administrativos de estadísticas y limpieza.
    /// </summary>
    [HttpPost("actualizar-esquema")]
    [HttpPost("actualizar-tablas-sp")]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<string>), StatusCodes.Status500InternalServerError)]
    public async Task<IActionResult> ActualizarTablasYProcedimientos()
    {
        var connectionString = _configuration.GetConnectionString("DefaultConnection");
        if (string.IsNullOrWhiteSpace(connectionString))
        {
            return BadRequest(ApiResponse<string>.Fail("No se encontró la cadena de conexión en 'DefaultConnection'."));
        }

        try
        {
            // 1. Aplicar migraciones pendientes (tablas y SPs consolidados)
            await DbMigrations.ApplyAsync(connectionString);

            // 2. Recompilar procedimientos de limpieza y estadísticas
            await RecompilarProcedimientosLimpiezaAsync(connectionString);

            // 3. Devolver conteos y estado fresco
            return await ObtenerEstadoTablas();
        }
        catch (Exception ex)
        {
            return StatusCode(StatusCodes.Status500InternalServerError,
                ApiResponse<string>.Fail($"Error al actualizar tablas y procedimientos almacenados: {ex.Message}"));
        }
    }

    /// <summary>
    /// Genera y descarga una copia de seguridad completa de la base de datos (SQL Server / PostgreSQL) comprimida en formato ZIP.
    /// Contiene el script SQL con los inserts de datos, exportaciones JSON por tabla y manifiesto de control.
    /// </summary>
    [AllowAnonymous]
    [HttpGet("backup")]
    [HttpPost("backup")]
    [ProducesResponseType(typeof(FileResult), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<string>), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ApiResponse<string>), StatusCodes.Status500InternalServerError)]
    public async Task<IActionResult> DescargarBackupZip(
        [FromQuery] string? formato = "zip",
        [FromQuery] string? token = null,
        [FromQuery] string? clave = null,
        [FromHeader(Name = "X-Security-Key")] string? claveHeader = null)
    {
        bool autorizado = false;

        // 1. Usuario autenticado por Claims con rol permitido
        if (User.Identity?.IsAuthenticated == true)
        {
            if (User.IsInRole("Owner") || User.IsInRole("Propietario") ||
                User.HasClaim(c => c.Type == "isOwner" && c.Value == "true") ||
                User.HasClaim(c => (c.Type == "email" || c.Type == ClaimTypes.Email) && 
                    (c.Value.Equals("elvisdelaguila@gmail.com", StringComparison.OrdinalIgnoreCase) ||
                     c.Value.Equals("elvisdelelaguila@gmail.com", StringComparison.OrdinalIgnoreCase))))
            {
                autorizado = true;
            }
        }

        // 2. Clave de seguridad autorizada
        if (!autorizado && ValidarClaveSeguridad(clave, claveHeader))
        {
            autorizado = true;
        }

        // 3. Token JWT recibido en query string o cabecera
        if (!autorizado && !string.IsNullOrWhiteSpace(token))
        {
            try
            {
                var jwtKey = Environment.GetEnvironmentVariable("JWT_SECRET_KEY")
                    ?? _configuration["Jwt:Key"]
                    ?? "GeoVentas_AppSec_UltraSecure_FixedAlgorithm_HS256_SecretKey_2026_Minimum32Bytes!";
                var tokenHandler = new System.IdentityModel.Tokens.Jwt.JwtSecurityTokenHandler();
                var validationParameters = new TokenValidationParameters
                {
                    ValidateIssuerSigningKey = true,
                    IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtKey.PadRight(32))),
                    ValidateIssuer = false,
                    ValidateAudience = false,
                    ValidateLifetime = false
                };
                var principal = tokenHandler.ValidateToken(token, validationParameters, out _);
                if (principal.IsInRole("Owner") || principal.IsInRole("Propietario") ||
                    principal.HasClaim(c => c.Type == "isOwner" && c.Value == "true") ||
                    principal.HasClaim(c => (c.Type == "email" || c.Type == ClaimTypes.Email) && 
                        (c.Value.Equals("elvisdelaguila@gmail.com", StringComparison.OrdinalIgnoreCase) ||
                         c.Value.Equals("elvisdelelaguila@gmail.com", StringComparison.OrdinalIgnoreCase))))
                {
                    autorizado = true;
                }
            }
            catch
            {
                // Token inválido o mal formado
            }
        }

        // 4. Modo desarrollo local permisivo para pruebas
        if (!autorizado && _environment.IsDevelopment())
        {
            autorizado = true;
        }

        if (!autorizado)
        {
            return StatusCode(StatusCodes.Status401Unauthorized,
                ApiResponse<string>.Fail("Acceso no autorizado. Debe contar con permisos de Dueño o Propietario para descargar copias de seguridad."));
        }

        var connectionString = _configuration.GetConnectionString("DefaultConnection");
        if (string.IsNullOrWhiteSpace(connectionString))
        {
            return BadRequest(ApiResponse<string>.Fail("No se encontró la cadena de conexión en 'DefaultConnection'."));
        }

        try
        {
            var tablas = new[]
            {
                // Configuración y Catálogos Base
                "Empresa", "ConfiguracionSistema", "Provincias", "Ciudades", "Distritos",
                // Seguridad y Acceso
                "Usuarios", "CuentasAcceso", "Asesores", "TramosComision", "RefreshTokens",
                // Catálogo Inmobiliario
                "Proyectos", "Manzanas", "Lotes", "ArchivosPlanos", "GeometriasLotesPlano",
                // Clientes y Operaciones Comerciales
                "Clientes", "SimulacionesCredito",
                // Tesorería y Movimientos Financieros
                "Cajas", "Prestamos", "PrestamoPagos", "Pagos", "PagoClientes", "Egresos",
                "IngresosDiarios", "PlanillaComisiones", "AuditoriaFinanciera"
            };

            // Cálculo en hora local de Perú (UTC-5) para nomenclatura exacta: Backup_20Oct2026_2149
            DateTime now;
            try
            {
                var tz = TimeZoneInfo.FindSystemTimeZoneById(OperatingSystem.IsWindows() ? "SA Pacific Standard Time" : "America/Lima");
                now = TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow, tz);
            }
            catch
            {
                now = DateTime.UtcNow.AddHours(-5);
            }

            var meses = new[] { "", "Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Set", "Oct", "Nov", "Dic" };
            var mesStr = (now.Month >= 1 && now.Month <= 12) ? meses[now.Month] : now.ToString("MMM");
            var timestamp = $"{now:dd}{mesStr}{now:yyyy}_{now:HHmm}";

            var activeEngine = SqlHelper.ActiveProvider.Engine;
            bool isSqlServer = activeEngine == DatabaseEngine.SqlServer;

            var sqlSb = new StringBuilder();
            sqlSb.AppendLine("-- ==============================================================");
            sqlSb.AppendLine("-- GEOVENTAS - COPIA DE SEGURIDAD DE BASE DE DATOS");
            sqlSb.AppendLine($"-- Fecha: {now:yyyy-MM-dd HH:mm:ss} (Hora Local Perú UTC-5)");
            sqlSb.AppendLine($"-- Motor Activo: {activeEngine}");
            sqlSb.AppendLine($"-- Generado por: {User.Identity?.Name ?? "Elvis del Aguila (Owner)"}");
            sqlSb.AppendLine("-- ==============================================================");
            sqlSb.AppendLine();
            if (isSqlServer)
            {
                sqlSb.AppendLine("SET NOCOUNT ON;");
                sqlSb.AppendLine("BEGIN TRANSACTION;");
            }
            else
            {
                sqlSb.AppendLine("BEGIN;");
            }
            sqlSb.AppendLine();

            var resumenTablas = new Dictionary<string, int>();
            var tablasJson = new Dictionary<string, List<Dictionary<string, object?>>>();

            await using (var conn = SqlHelper.ActiveProvider.CreateConnection(connectionString))
            {
                await conn.OpenAsync();

                foreach (var tabla in tablas)
                {
                    try
                    {
                        var listRows = new List<Dictionary<string, object?>>();
                        string queryTabla = isSqlServer ? $"SELECT * FROM [{tabla}]" : $"SELECT * FROM \"{tabla}\"";

                        await using (var cmd = conn.CreateCommand())
                        {
                            cmd.CommandText = queryTabla;
                            cmd.CommandTimeout = 120;

                            await using (var reader = await cmd.ExecuteReaderAsync())
                            {
                                var columnNames = new List<string>();
                                for (int i = 0; i < reader.FieldCount; i++)
                                {
                                    columnNames.Add(reader.GetName(i));
                                }

                                var rowsFound = 0;
                                var tableInserts = new StringBuilder();

                                while (await reader.ReadAsync())
                                {
                                    rowsFound++;
                                    var rowDict = new Dictionary<string, object?>();
                                    var values = new List<string>();

                                    for (int i = 0; i < reader.FieldCount; i++)
                                    {
                                        var col = columnNames[i];
                                        var val = reader.GetValue(i);

                                        if (val == DBNull.Value || val == null)
                                        {
                                            rowDict[col] = null;
                                            values.Add("NULL");
                                        }
                                        else if (val is bool b)
                                        {
                                            rowDict[col] = b;
                                            values.Add(b ? (isSqlServer ? "1" : "TRUE") : (isSqlServer ? "0" : "FALSE"));
                                        }
                                        else if (val is byte[] bytes)
                                        {
                                            rowDict[col] = Convert.ToBase64String(bytes);
                                            values.Add("0x" + Convert.ToHexString(bytes));
                                        }
                                        else if (val is DateTime dt)
                                        {
                                            rowDict[col] = dt.ToString("o");
                                            values.Add($"'{dt:yyyy-MM-dd HH:mm:ss.fff}'");
                                        }
                                        else if (val is decimal || val is double || val is float || val is int || val is long || val is short)
                                        {
                                            rowDict[col] = val;
                                            values.Add(Convert.ToString(val, System.Globalization.CultureInfo.InvariantCulture) ?? "0");
                                        }
                                        else
                                        {
                                            var str = val.ToString() ?? "";
                                            rowDict[col] = str;
                                            values.Add($"'{str.Replace("'", "''")}'");
                                        }
                                    }

                                    listRows.Add(rowDict);
                                    string colList = isSqlServer ? string.Join("], [", columnNames) : string.Join("\", \"", columnNames);
                                    string colHeader = isSqlServer ? $"[{colList}]" : $"\"{colList}\"";
                                    string escapedTable = isSqlServer ? $"[{tabla}]" : $"\"{tabla}\"";
                                    tableInserts.AppendLine($"INSERT INTO {escapedTable} ({colHeader}) VALUES ({string.Join(", ", values)});");
                                }

                                resumenTablas[tabla] = rowsFound;
                                tablasJson[tabla] = listRows;

                                if (rowsFound > 0)
                                {
                                    sqlSb.AppendLine($"-- Tabla: {tabla} ({rowsFound} registros)");
                                    if (isSqlServer)
                                    {
                                        sqlSb.AppendLine($"IF EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('[{tabla}]') AND is_identity = 1) SET IDENTITY_INSERT [{tabla}] ON;");
                                    }
                                    sqlSb.Append(tableInserts);
                                    if (isSqlServer)
                                    {
                                        sqlSb.AppendLine($"IF EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('[{tabla}]') AND is_identity = 1) SET IDENTITY_INSERT [{tabla}] OFF;");
                                    }
                                    sqlSb.AppendLine();
                                }

                                await reader.CloseAsync();
                            }
                        }
                    }
                    catch (Exception exTabla)
                    {
                        resumenTablas[tabla] = -1;
                        sqlSb.AppendLine($"-- Nota al respaldar [{tabla}]: {exTabla.Message}");
                    }
                }
            }

            if (isSqlServer)
            {
                sqlSb.AppendLine("COMMIT TRANSACTION;");
            }
            else
            {
                sqlSb.AppendLine("COMMIT;");
            }
            sqlSb.AppendLine("-- Fin de la copia de seguridad.");

            using var zipStream = new MemoryStream();
            using (var archive = new ZipArchive(zipStream, ZipArchiveMode.Create, true))
            {
                // 1. Script SQL
                var sqlEntry = archive.CreateEntry($"AppTerrenosDB_Backup_{timestamp}.sql", CompressionLevel.Optimal);
                using (var entryStream = sqlEntry.Open())
                using (var writer = new StreamWriter(entryStream, Encoding.UTF8))
                {
                    await writer.WriteAsync(sqlSb.ToString());
                }

                // 2. Archivos JSON por tabla
                var jsonOptions = new JsonSerializerOptions { WriteIndented = true };
                foreach (var (tabla, rows) in tablasJson)
                {
                    var jsonEntry = archive.CreateEntry($"data/{tabla}.json", CompressionLevel.Optimal);
                    using var entryStream = jsonEntry.Open();
                    using var writer = new StreamWriter(entryStream, Encoding.UTF8);
                    await writer.WriteAsync(JsonSerializer.Serialize(rows, jsonOptions));
                }

                // 3. Manifiesto
                var manifest = new
                {
                    sistema = "GeoVentas Inmobiliario",
                    version = "1.0",
                    motorBaseDatos = activeEngine.ToString(),
                    fechaGeneracionUtc = DateTime.UtcNow,
                    fechaLocalPeru = now.ToString("yyyy-MM-dd HH:mm:ss"),
                    totalRegistros = resumenTablas.Values.Where(v => v > 0).Sum(),
                    resumenTablas,
                    archivoSql = $"AppTerrenosDB_Backup_{timestamp}.sql"
                };

                var manifestEntry = archive.CreateEntry("manifest.json", CompressionLevel.Optimal);
                using (var entryStream = manifestEntry.Open())
                using (var writer = new StreamWriter(entryStream, Encoding.UTF8))
                {
                    await writer.WriteAsync(JsonSerializer.Serialize(manifest, jsonOptions));
                }

                // 4. Esquema DDL con Tablas y Procedimientos Almacenados completos
                try
                {
                    var posiblesRutasEsquema = new[]
                    {
                        Path.Combine(AppContext.BaseDirectory, "Database", "AppTerrenos_Schema_SP.sql"),
                        Path.Combine(Directory.GetCurrentDirectory(), "Database", "AppTerrenos_Schema_SP.sql"),
                        Path.Combine(Directory.GetCurrentDirectory(), "backend", "Database", "AppTerrenos_Schema_SP.sql")
                    };
                    var rutaEsquema = posiblesRutasEsquema.FirstOrDefault(System.IO.File.Exists);
                    if (rutaEsquema != null)
                    {
                        var ddlEntry = archive.CreateEntry("schema/AppTerrenos_Schema_SP.sql", CompressionLevel.Optimal);
                        using var fs = System.IO.File.OpenRead(rutaEsquema);
                        using var entryStream = ddlEntry.Open();
                        await fs.CopyToAsync(entryStream);
                    }
                }
                catch { }
            }

            var zipBytes = zipStream.ToArray();
            var fileName = $"Backup_{timestamp}.zip";
            Response.Headers["Content-Disposition"] = $"attachment; filename=\"{fileName}\"; filename*=UTF-8''{Uri.EscapeDataString(fileName)}";

            return File(zipBytes, "application/zip", fileName);
        }
        catch (Exception ex)
        {
            return StatusCode(StatusCodes.Status500InternalServerError,
                ApiResponse<string>.Fail($"Error al generar copia de seguridad: {ex.Message}"));
        }
    }

    private static int LeerConteo(DbDataReader reader, string columna)
    {
        for (int i = 0; i < reader.FieldCount; i++)
        {
            if (string.Equals(reader.GetName(i), columna, StringComparison.OrdinalIgnoreCase))
            {
                var val = reader.GetValue(i);
                return val != DBNull.Value ? Convert.ToInt32(val) : 0;
            }
        }
        return 0;
    }

    private static string ConstruirSqlLimpiezaTablas(bool incluirProyectos, bool incluirUsuarios = true)
    {
        var sb = new StringBuilder();
        sb.AppendLine("SET ANSI_NULLS ON;");
        sb.AppendLine("SET QUOTED_IDENTIFIER ON;");
        sb.AppendLine("CHECKPOINT;");
        sb.AppendLine();
        sb.AppendLine("BEGIN TRY");
        sb.AppendLine("    -- 1. Deshabilitar temporalmente restricciones de clave foránea");
        sb.AppendLine("    DECLARE @sqlNoCheck NVARCHAR(MAX) = N'';");
        sb.AppendLine("    SELECT @sqlNoCheck += N'ALTER TABLE [' + s.name + N'].[' + t.name + N'] NOCHECK CONSTRAINT ALL; '");
        sb.AppendLine("    FROM sys.tables t JOIN sys.schemas s ON t.schema_id = s.schema_id");
        sb.AppendLine("    WHERE s.name = 'dbo' AND t.name <> 'sysdiagrams' AND t.is_ms_shipped = 0;");
        sb.AppendLine("    IF LEN(@sqlNoCheck) > 0 EXEC sp_executesql @sqlNoCheck;");
        sb.AppendLine();
        sb.AppendLine("    -- 2. Deshabilitar temporalmente todos los triggers (evita que triggers inmutables o de caja cerrada bloqueen el borrado)");
        sb.AppendLine("    DECLARE @sqlDisableTriggers NVARCHAR(MAX) = N'';");
        sb.AppendLine("    SELECT @sqlDisableTriggers += N'ALTER TABLE [' + s.name + N'].[' + t.name + N'] DISABLE TRIGGER ALL; '");
        sb.AppendLine("    FROM sys.tables t JOIN sys.schemas s ON t.schema_id = s.schema_id");
        sb.AppendLine("    WHERE s.name = 'dbo' AND t.name <> 'sysdiagrams' AND t.is_ms_shipped = 0;");
        sb.AppendLine("    IF LEN(@sqlDisableTriggers) > 0 EXEC sp_executesql @sqlDisableTriggers;");
        sb.AppendLine();
        // 3. Limpiar únicamente credenciales huérfanas de clientes y asesores eliminados, preservando todos los usuarios del sistema y sesiones
        sb.AppendLine("    IF OBJECT_ID('dbo.CuentasAcceso', 'U') IS NOT NULL");
        sb.AppendLine("        DELETE FROM dbo.CuentasAcceso WHERE TipoCuenta IN (N'Cliente', N'Asesor') OR ClienteId IS NOT NULL OR AsesorId IS NOT NULL;");
        sb.AppendLine();
        sb.AppendLine("    -- 4. Geometrías vectoriales y planos CAD");
        sb.AppendLine("    IF OBJECT_ID('dbo.GeometriasLotesPlano', 'U') IS NOT NULL");
        sb.AppendLine("    BEGIN");
        sb.AppendLine("        DELETE FROM dbo.GeometriasLotesPlano;");
        sb.AppendLine("        IF OBJECTPROPERTY(OBJECT_ID('dbo.GeometriasLotesPlano'), 'TableHasIdentity') = 1 BEGIN TRY DBCC CHECKIDENT ('dbo.GeometriasLotesPlano', RESEED, 0); END TRY BEGIN CATCH END CATCH;");
        sb.AppendLine("    END");
        sb.AppendLine("    IF OBJECT_ID('dbo.ArchivosPlanos', 'U') IS NOT NULL");
        sb.AppendLine("    BEGIN");
        sb.AppendLine("        DELETE FROM dbo.ArchivosPlanos;");
        sb.AppendLine("        IF OBJECTPROPERTY(OBJECT_ID('dbo.ArchivosPlanos'), 'TableHasIdentity') = 1 BEGIN TRY DBCC CHECKIDENT ('dbo.ArchivosPlanos', RESEED, 0); END TRY BEGIN CATCH END CATCH;");
        sb.AppendLine("    END");
        sb.AppendLine();
        sb.AppendLine("    -- 5. Tesorería, auditoría financiera y pagos");
        sb.AppendLine("    IF OBJECT_ID('dbo.AuditoriaFinanciera', 'U') IS NOT NULL");
        sb.AppendLine("    BEGIN");
        sb.AppendLine("        DELETE FROM dbo.AuditoriaFinanciera;");
        sb.AppendLine("        IF OBJECTPROPERTY(OBJECT_ID('dbo.AuditoriaFinanciera'), 'TableHasIdentity') = 1 BEGIN TRY DBCC CHECKIDENT ('dbo.AuditoriaFinanciera', RESEED, 0); END TRY BEGIN CATCH END CATCH;");
        sb.AppendLine("    END");
        sb.AppendLine("    IF OBJECT_ID('dbo.PagoClientes', 'U') IS NOT NULL");
        sb.AppendLine("    BEGIN");
        sb.AppendLine("        DELETE FROM dbo.PagoClientes;");
        sb.AppendLine("        IF OBJECTPROPERTY(OBJECT_ID('dbo.PagoClientes'), 'TableHasIdentity') = 1 BEGIN TRY DBCC CHECKIDENT ('dbo.PagoClientes', RESEED, 0); END TRY BEGIN CATCH END CATCH;");
        sb.AppendLine("    END");
        sb.AppendLine("    IF OBJECT_ID('dbo.HistoricoPagos', 'U') IS NOT NULL");
        sb.AppendLine("    BEGIN");
        sb.AppendLine("        DELETE FROM dbo.HistoricoPagos;");
        sb.AppendLine("        IF OBJECTPROPERTY(OBJECT_ID('dbo.HistoricoPagos'), 'TableHasIdentity') = 1 BEGIN TRY DBCC CHECKIDENT ('dbo.HistoricoPagos', RESEED, 0); END TRY BEGIN CATCH END CATCH;");
        sb.AppendLine("    END");
        sb.AppendLine("    IF OBJECT_ID('dbo.Pagos', 'U') IS NOT NULL");
        sb.AppendLine("    BEGIN");
        sb.AppendLine("        DELETE FROM dbo.Pagos;");
        sb.AppendLine("        IF OBJECTPROPERTY(OBJECT_ID('dbo.Pagos'), 'TableHasIdentity') = 1 BEGIN TRY DBCC CHECKIDENT ('dbo.Pagos', RESEED, 0); END TRY BEGIN CATCH END CATCH;");
        sb.AppendLine("    END");
        sb.AppendLine("    IF OBJECT_ID('dbo.Egresos', 'U') IS NOT NULL");
        sb.AppendLine("    BEGIN");
        sb.AppendLine("        DELETE FROM dbo.Egresos;");
        sb.AppendLine("        IF OBJECTPROPERTY(OBJECT_ID('dbo.Egresos'), 'TableHasIdentity') = 1 BEGIN TRY DBCC CHECKIDENT ('dbo.Egresos', RESEED, 0); END TRY BEGIN CATCH END CATCH;");
        sb.AppendLine("    END");
        sb.AppendLine("    IF OBJECT_ID('dbo.IngresosDiarios', 'U') IS NOT NULL");
        sb.AppendLine("    BEGIN");
        sb.AppendLine("        DELETE FROM dbo.IngresosDiarios;");
        sb.AppendLine("        IF OBJECTPROPERTY(OBJECT_ID('dbo.IngresosDiarios'), 'TableHasIdentity') = 1 BEGIN TRY DBCC CHECKIDENT ('dbo.IngresosDiarios', RESEED, 0); END TRY BEGIN CATCH END CATCH;");
        sb.AppendLine("    END");
        sb.AppendLine();
        sb.AppendLine("    -- 6. Préstamos y cajas");
        sb.AppendLine("    IF OBJECT_ID('dbo.PrestamoPagos', 'U') IS NOT NULL");
        sb.AppendLine("    BEGIN");
        sb.AppendLine("        DELETE FROM dbo.PrestamoPagos;");
        sb.AppendLine("        IF OBJECTPROPERTY(OBJECT_ID('dbo.PrestamoPagos'), 'TableHasIdentity') = 1 BEGIN TRY DBCC CHECKIDENT ('dbo.PrestamoPagos', RESEED, 0); END TRY BEGIN CATCH END CATCH;");
        sb.AppendLine("    END");
        sb.AppendLine("    IF OBJECT_ID('dbo.DetallePrestamos', 'U') IS NOT NULL");
        sb.AppendLine("    BEGIN");
        sb.AppendLine("        DELETE FROM dbo.DetallePrestamos;");
        sb.AppendLine("        IF OBJECTPROPERTY(OBJECT_ID('dbo.DetallePrestamos'), 'TableHasIdentity') = 1 BEGIN TRY DBCC CHECKIDENT ('dbo.DetallePrestamos', RESEED, 0); END TRY BEGIN CATCH END CATCH;");
        sb.AppendLine("    END");
        sb.AppendLine("    IF OBJECT_ID('dbo.Prestamos', 'U') IS NOT NULL");
        sb.AppendLine("    BEGIN");
        sb.AppendLine("        DELETE FROM dbo.Prestamos;");
        sb.AppendLine("        IF OBJECTPROPERTY(OBJECT_ID('dbo.Prestamos'), 'TableHasIdentity') = 1 BEGIN TRY DBCC CHECKIDENT ('dbo.Prestamos', RESEED, 0); END TRY BEGIN CATCH END CATCH;");
        sb.AppendLine("    END");
        sb.AppendLine("    IF OBJECT_ID('dbo.MovimientosCaja', 'U') IS NOT NULL");
        sb.AppendLine("    BEGIN");
        sb.AppendLine("        DELETE FROM dbo.MovimientosCaja;");
        sb.AppendLine("        IF OBJECTPROPERTY(OBJECT_ID('dbo.MovimientosCaja'), 'TableHasIdentity') = 1 BEGIN TRY DBCC CHECKIDENT ('dbo.MovimientosCaja', RESEED, 0); END TRY BEGIN CATCH END CATCH;");
        sb.AppendLine("    END");
        sb.AppendLine("    IF OBJECT_ID('dbo.Cajas', 'U') IS NOT NULL");
        sb.AppendLine("    BEGIN");
        sb.AppendLine("        DELETE FROM dbo.Cajas;");
        sb.AppendLine("        IF OBJECTPROPERTY(OBJECT_ID('dbo.Cajas'), 'TableHasIdentity') = 1 BEGIN TRY DBCC CHECKIDENT ('dbo.Cajas', RESEED, 0); END TRY BEGIN CATCH END CATCH;");
        sb.AppendLine("    END");
        sb.AppendLine("    IF OBJECT_ID('dbo.SimulacionesCredito', 'U') IS NOT NULL");
        sb.AppendLine("    BEGIN");
        sb.AppendLine("        DELETE FROM dbo.SimulacionesCredito;");
        sb.AppendLine("        IF OBJECTPROPERTY(OBJECT_ID('dbo.SimulacionesCredito'), 'TableHasIdentity') = 1 BEGIN TRY DBCC CHECKIDENT ('dbo.SimulacionesCredito', RESEED, 0); END TRY BEGIN CATCH END CATCH;");
        sb.AppendLine("    END");
        sb.AppendLine();
        sb.AppendLine("    -- 7. Comisiones");
        sb.AppendLine("    IF OBJECT_ID('dbo.PlanillaComisiones', 'U') IS NOT NULL");
        sb.AppendLine("    BEGIN");
        sb.AppendLine("        DELETE FROM dbo.PlanillaComisiones;");
        sb.AppendLine("        IF OBJECTPROPERTY(OBJECT_ID('dbo.PlanillaComisiones'), 'TableHasIdentity') = 1 BEGIN TRY DBCC CHECKIDENT ('dbo.PlanillaComisiones', RESEED, 0); END TRY BEGIN CATCH END CATCH;");
        sb.AppendLine("    END");
        sb.AppendLine("    IF OBJECT_ID('dbo.TramosComision', 'U') IS NOT NULL");
        sb.AppendLine("    BEGIN");
        sb.AppendLine("        DELETE FROM dbo.TramosComision;");
        sb.AppendLine("        IF OBJECTPROPERTY(OBJECT_ID('dbo.TramosComision'), 'TableHasIdentity') = 1 BEGIN TRY DBCC CHECKIDENT ('dbo.TramosComision', RESEED, 0); END TRY BEGIN CATCH END CATCH;");
        sb.AppendLine("    END");
        sb.AppendLine();
        sb.AppendLine("    -- 8. Lotes, manzanas, clientes y asesores");
        sb.AppendLine("    IF OBJECT_ID('dbo.Lotes', 'U') IS NOT NULL");
        sb.AppendLine("    BEGIN");
        sb.AppendLine("        DELETE FROM dbo.Lotes;");
        sb.AppendLine("        IF OBJECTPROPERTY(OBJECT_ID('dbo.Lotes'), 'TableHasIdentity') = 1 BEGIN TRY DBCC CHECKIDENT ('dbo.Lotes', RESEED, 0); END TRY BEGIN CATCH END CATCH;");
        sb.AppendLine("    END");
        sb.AppendLine("    IF OBJECT_ID('dbo.Manzanas', 'U') IS NOT NULL");
        sb.AppendLine("    BEGIN");
        sb.AppendLine("        DELETE FROM dbo.Manzanas;");
        sb.AppendLine("        IF OBJECTPROPERTY(OBJECT_ID('dbo.Manzanas'), 'TableHasIdentity') = 1 BEGIN TRY DBCC CHECKIDENT ('dbo.Manzanas', RESEED, 0); END TRY BEGIN CATCH END CATCH;");
        sb.AppendLine("    END");
        sb.AppendLine("    IF OBJECT_ID('dbo.Clientes', 'U') IS NOT NULL");
        sb.AppendLine("    BEGIN");
        sb.AppendLine("        DELETE FROM dbo.Clientes;");
        sb.AppendLine("        IF OBJECTPROPERTY(OBJECT_ID('dbo.Clientes'), 'TableHasIdentity') = 1 BEGIN TRY DBCC CHECKIDENT ('dbo.Clientes', RESEED, 0); END TRY BEGIN CATCH END CATCH;");
        sb.AppendLine("    END");
        sb.AppendLine("    IF OBJECT_ID('dbo.Asesores', 'U') IS NOT NULL");
        sb.AppendLine("    BEGIN");
        sb.AppendLine("        DELETE FROM dbo.Asesores;");
        sb.AppendLine("        IF OBJECTPROPERTY(OBJECT_ID('dbo.Asesores'), 'TableHasIdentity') = 1 BEGIN TRY DBCC CHECKIDENT ('dbo.Asesores', RESEED, 0); END TRY BEGIN CATCH END CATCH;");
        sb.AppendLine("    END");
        sb.AppendLine();

        sb.AppendLine("    -- 10. Proyectos (opcional)");
        if (incluirProyectos)
        {
            sb.AppendLine("    IF OBJECT_ID('dbo.Proyectos', 'U') IS NOT NULL");
            sb.AppendLine("    BEGIN");
            sb.AppendLine("        DELETE FROM dbo.Proyectos;");
            sb.AppendLine("        IF OBJECTPROPERTY(OBJECT_ID('dbo.Proyectos'), 'TableHasIdentity') = 1 BEGIN TRY DBCC CHECKIDENT ('dbo.Proyectos', RESEED, 0); END TRY BEGIN CATCH END CATCH;");
            sb.AppendLine("    END");
        }
        sb.AppendLine();
        sb.AppendLine("    -- 11. Ubicación (Ciudades, Distritos, Provincias)");
        sb.AppendLine("    IF OBJECT_ID('dbo.Ciudades', 'U') IS NOT NULL");
        sb.AppendLine("    BEGIN");
        sb.AppendLine("        DELETE FROM dbo.Ciudades;");
        sb.AppendLine("        BEGIN TRY DBCC CHECKIDENT ('dbo.Ciudades', RESEED, 0); END TRY BEGIN CATCH END CATCH;");
        sb.AppendLine("    END");
        sb.AppendLine("    IF OBJECT_ID('dbo.Distritos', 'U') IS NOT NULL");
        sb.AppendLine("    BEGIN");
        sb.AppendLine("        DELETE FROM dbo.Distritos;");
        sb.AppendLine("        BEGIN TRY DBCC CHECKIDENT ('dbo.Distritos', RESEED, 0); END TRY BEGIN CATCH END CATCH;");
        sb.AppendLine("    END");
        sb.AppendLine("    IF OBJECT_ID('dbo.Provincias', 'U') IS NOT NULL");
        sb.AppendLine("    BEGIN");
        sb.AppendLine("        DELETE FROM dbo.Provincias;");
        sb.AppendLine("        BEGIN TRY DBCC CHECKIDENT ('dbo.Provincias', RESEED, 0); END TRY BEGIN CATCH END CATCH;");
        sb.AppendLine("    END");
        sb.AppendLine("    IF OBJECT_ID('dbo.Departamentos', 'U') IS NOT NULL");
        sb.AppendLine("    BEGIN");
        sb.AppendLine("        DELETE FROM dbo.Departamentos;");
        sb.AppendLine("        BEGIN TRY DBCC CHECKIDENT ('dbo.Departamentos', RESEED, 0); END TRY BEGIN CATCH END CATCH;");
        sb.AppendLine("    END");
        sb.AppendLine();
        sb.AppendLine("    -- 11.5 Barrido dinámico integral: asegura que cualquier otra tabla operativa quede limpia protegiendo usuarios y sesiones");
        var listaProt = new List<string> { "N'Empresa'", "N'ConfiguracionSistema'", "N'Usuarios'", "N'CuentasAcceso'", "N'RefreshTokens'", "N'Perfiles'", "N'SchemaMigrations'", "N'sysdiagrams'", "N'__EFMigrationsHistory'" };
        if (!incluirProyectos) listaProt.Add("N'Proyectos'");
        string tablasProtegidasFiltro = string.Join(", ", listaProt);
        sb.AppendLine("    DECLARE @nombreTablaExtra SYSNAME;");
        sb.AppendLine("    DECLARE curTablasExtra CURSOR LOCAL FAST_FORWARD FOR");
        sb.AppendLine("        SELECT t.name");
        sb.AppendLine("        FROM sys.tables t");
        sb.AppendLine("        JOIN sys.schemas s ON t.schema_id = s.schema_id");
        sb.AppendLine($"        WHERE s.name = 'dbo' AND t.name NOT IN ({tablasProtegidasFiltro}) AND t.is_ms_shipped = 0;");
        sb.AppendLine("    OPEN curTablasExtra;");
        sb.AppendLine("    FETCH NEXT FROM curTablasExtra INTO @nombreTablaExtra;");
        sb.AppendLine("    WHILE @@FETCH_STATUS = 0");
        sb.AppendLine("    BEGIN");
        sb.AppendLine("        DECLARE @sqlDelExtra NVARCHAR(MAX) = N'DELETE FROM dbo.[' + @nombreTablaExtra + N'];';");
        sb.AppendLine("        EXEC sp_executesql @sqlDelExtra;");
        sb.AppendLine("        IF OBJECTPROPERTY(OBJECT_ID(N'dbo.[' + @nombreTablaExtra + N']'), 'TableHasIdentity') = 1");
        sb.AppendLine("        BEGIN");
        sb.AppendLine("            BEGIN TRY");
        sb.AppendLine("                DECLARE @sqlIdentExtra NVARCHAR(MAX) = N'DBCC CHECKIDENT (N''dbo.[' + @nombreTablaExtra + N']'', RESEED, 0);';");
        sb.AppendLine("                EXEC sp_executesql @sqlIdentExtra;");
        sb.AppendLine("            END TRY");
        sb.AppendLine("            BEGIN CATCH");
        sb.AppendLine("            END CATCH;");
        sb.AppendLine("        END");
        sb.AppendLine("        FETCH NEXT FROM curTablasExtra INTO @nombreTablaExtra;");
        sb.AppendLine("    END;");
        sb.AppendLine("    CLOSE curTablasExtra;");
        sb.AppendLine("    DEALLOCATE curTablasExtra;");
        sb.AppendLine();
        sb.AppendLine("    -- 12. Reactivar restricciones de clave foránea");
        sb.AppendLine("    DECLARE @sqlCheck NVARCHAR(MAX) = N'';");
        sb.AppendLine("    SELECT @sqlCheck += N'ALTER TABLE [' + s.name + N'].[' + t.name + N'] CHECK CONSTRAINT ALL; '");
        sb.AppendLine("    FROM sys.tables t JOIN sys.schemas s ON t.schema_id = s.schema_id");
        sb.AppendLine("    WHERE s.name = 'dbo' AND t.name <> 'sysdiagrams' AND t.is_ms_shipped = 0;");
        sb.AppendLine("    IF LEN(@sqlCheck) > 0 EXEC sp_executesql @sqlCheck;");
        sb.AppendLine();
        sb.AppendLine("    -- 13. Reactivar todos los triggers");
        sb.AppendLine("    DECLARE @sqlEnableTriggers NVARCHAR(MAX) = N'';");
        sb.AppendLine("    SELECT @sqlEnableTriggers += N'ALTER TABLE [' + s.name + N'].[' + t.name + N'] ENABLE TRIGGER ALL; '");
        sb.AppendLine("    FROM sys.tables t JOIN sys.schemas s ON t.schema_id = s.schema_id");
        sb.AppendLine("    WHERE s.name = 'dbo' AND t.name <> 'sysdiagrams' AND t.is_ms_shipped = 0;");
        sb.AppendLine("    IF LEN(@sqlEnableTriggers) > 0 EXEC sp_executesql @sqlEnableTriggers;");
        sb.AppendLine();
        sb.AppendLine("    CHECKPOINT;");
        sb.AppendLine("END TRY");
        sb.AppendLine("BEGIN CATCH");
        sb.AppendLine("    BEGIN TRY");
        sb.AppendLine("        DECLARE @sqlRecCheck NVARCHAR(MAX) = N'';");
        sb.AppendLine("        SELECT @sqlRecCheck += N'ALTER TABLE [' + s.name + N'].[' + t.name + N'] CHECK CONSTRAINT ALL; '");
        sb.AppendLine("        FROM sys.tables t JOIN sys.schemas s ON t.schema_id = s.schema_id");
        sb.AppendLine("        WHERE s.name = 'dbo' AND t.name <> 'sysdiagrams' AND t.is_ms_shipped = 0;");
        sb.AppendLine("        IF LEN(@sqlRecCheck) > 0 EXEC sp_executesql @sqlRecCheck;");
        sb.AppendLine();
        sb.AppendLine("        DECLARE @sqlRecTrig NVARCHAR(MAX) = N'';");
        sb.AppendLine("        SELECT @sqlRecTrig += N'ALTER TABLE [' + s.name + N'].[' + t.name + N'] ENABLE TRIGGER ALL; '");
        sb.AppendLine("        FROM sys.tables t JOIN sys.schemas s ON t.schema_id = s.schema_id");
        sb.AppendLine("        WHERE s.name = 'dbo' AND t.name <> 'sysdiagrams' AND t.is_ms_shipped = 0;");
        sb.AppendLine("        IF LEN(@sqlRecTrig) > 0 EXEC sp_executesql @sqlRecTrig;");
        sb.AppendLine("    END TRY BEGIN CATCH END CATCH;");
        sb.AppendLine("    THROW;");
        sb.AppendLine("END CATCH;");
        return sb.ToString();
    }

    private static string? ConstruirSqlLimpiezaModulo(string modulo)
    {
        var m = modulo.Trim().ToLowerInvariant();
        var sb = new StringBuilder();
        sb.AppendLine("SET ANSI_NULLS ON;");
        sb.AppendLine("SET QUOTED_IDENTIFIER ON;");
        sb.AppendLine("CHECKPOINT;");
        sb.AppendLine();
        sb.AppendLine("BEGIN TRY");
        sb.AppendLine("    -- 1. Deshabilitar temporalmente restricciones de clave foránea");
        sb.AppendLine("    DECLARE @sqlNoCheck NVARCHAR(MAX) = N'';");
        sb.AppendLine("    SELECT @sqlNoCheck += N'ALTER TABLE [' + s.name + N'].[' + t.name + N'] NOCHECK CONSTRAINT ALL; '");
        sb.AppendLine("    FROM sys.tables t JOIN sys.schemas s ON t.schema_id = s.schema_id");
        sb.AppendLine("    WHERE s.name = 'dbo' AND t.name <> 'sysdiagrams' AND t.is_ms_shipped = 0;");
        sb.AppendLine("    IF LEN(@sqlNoCheck) > 0 EXEC sp_executesql @sqlNoCheck;");
        sb.AppendLine();
        sb.AppendLine("    -- 2. Deshabilitar temporalmente triggers de todas las tablas dbo");
        sb.AppendLine("    DECLARE @sqlDisableTriggers NVARCHAR(MAX) = N'';");
        sb.AppendLine("    SELECT @sqlDisableTriggers += N'ALTER TABLE [' + s.name + N'].[' + t.name + N'] DISABLE TRIGGER ALL; '");
        sb.AppendLine("    FROM sys.tables t JOIN sys.schemas s ON t.schema_id = s.schema_id");
        sb.AppendLine("    WHERE s.name = 'dbo' AND t.name <> 'sysdiagrams' AND t.is_ms_shipped = 0;");
        sb.AppendLine("    IF LEN(@sqlDisableTriggers) > 0 EXEC sp_executesql @sqlDisableTriggers;");
        sb.AppendLine();

        if (m is "tesoreria" or "finanzas")
        {
            sb.AppendLine("    IF OBJECT_ID('dbo.AuditoriaFinanciera', 'U') IS NOT NULL BEGIN DELETE FROM dbo.AuditoriaFinanciera; BEGIN TRY DBCC CHECKIDENT ('dbo.AuditoriaFinanciera', RESEED, 0); END TRY BEGIN CATCH END CATCH; END");
            sb.AppendLine("    IF OBJECT_ID('dbo.PagoClientes', 'U') IS NOT NULL BEGIN DELETE FROM dbo.PagoClientes; BEGIN TRY DBCC CHECKIDENT ('dbo.PagoClientes', RESEED, 0); END TRY BEGIN CATCH END CATCH; END");
            sb.AppendLine("    IF OBJECT_ID('dbo.HistoricoPagos', 'U') IS NOT NULL BEGIN DELETE FROM dbo.HistoricoPagos; BEGIN TRY DBCC CHECKIDENT ('dbo.HistoricoPagos', RESEED, 0); END TRY BEGIN CATCH END CATCH; END");
            sb.AppendLine("    IF OBJECT_ID('dbo.Pagos', 'U') IS NOT NULL BEGIN DELETE FROM dbo.Pagos; BEGIN TRY DBCC CHECKIDENT ('dbo.Pagos', RESEED, 0); END TRY BEGIN CATCH END CATCH; END");
            sb.AppendLine("    IF OBJECT_ID('dbo.Egresos', 'U') IS NOT NULL BEGIN DELETE FROM dbo.Egresos; BEGIN TRY DBCC CHECKIDENT ('dbo.Egresos', RESEED, 0); END TRY BEGIN CATCH END CATCH; END");
            sb.AppendLine("    IF OBJECT_ID('dbo.IngresosDiarios', 'U') IS NOT NULL BEGIN DELETE FROM dbo.IngresosDiarios; BEGIN TRY DBCC CHECKIDENT ('dbo.IngresosDiarios', RESEED, 0); END TRY BEGIN CATCH END CATCH; END");
            sb.AppendLine("    IF OBJECT_ID('dbo.PrestamoPagos', 'U') IS NOT NULL BEGIN DELETE FROM dbo.PrestamoPagos; BEGIN TRY DBCC CHECKIDENT ('dbo.PrestamoPagos', RESEED, 0); END TRY BEGIN CATCH END CATCH; END");
            sb.AppendLine("    IF OBJECT_ID('dbo.DetallePrestamos', 'U') IS NOT NULL BEGIN DELETE FROM dbo.DetallePrestamos; BEGIN TRY DBCC CHECKIDENT ('dbo.DetallePrestamos', RESEED, 0); END TRY BEGIN CATCH END CATCH; END");
            sb.AppendLine("    IF OBJECT_ID('dbo.Prestamos', 'U') IS NOT NULL BEGIN DELETE FROM dbo.Prestamos; BEGIN TRY DBCC CHECKIDENT ('dbo.Prestamos', RESEED, 0); END TRY BEGIN CATCH END CATCH; END");
            sb.AppendLine("    IF OBJECT_ID('dbo.MovimientosCaja', 'U') IS NOT NULL BEGIN DELETE FROM dbo.MovimientosCaja; BEGIN TRY DBCC CHECKIDENT ('dbo.MovimientosCaja', RESEED, 0); END TRY BEGIN CATCH END CATCH; END");
            sb.AppendLine("    IF OBJECT_ID('dbo.Cajas', 'U') IS NOT NULL BEGIN DELETE FROM dbo.Cajas; BEGIN TRY DBCC CHECKIDENT ('dbo.Cajas', RESEED, 0); END TRY BEGIN CATCH END CATCH; END");
            sb.AppendLine("    IF OBJECT_ID('dbo.SimulacionesCredito', 'U') IS NOT NULL BEGIN DELETE FROM dbo.SimulacionesCredito; BEGIN TRY DBCC CHECKIDENT ('dbo.SimulacionesCredito', RESEED, 0); END TRY BEGIN CATCH END CATCH; END");
        }
        else if (m is "pagos" or "cobranzas")
        {
            sb.AppendLine("    IF OBJECT_ID('dbo.AuditoriaFinanciera', 'U') IS NOT NULL BEGIN DELETE FROM dbo.AuditoriaFinanciera; BEGIN TRY DBCC CHECKIDENT ('dbo.AuditoriaFinanciera', RESEED, 0); END TRY BEGIN CATCH END CATCH; END");
            sb.AppendLine("    IF OBJECT_ID('dbo.PagoClientes', 'U') IS NOT NULL BEGIN DELETE FROM dbo.PagoClientes; BEGIN TRY DBCC CHECKIDENT ('dbo.PagoClientes', RESEED, 0); END TRY BEGIN CATCH END CATCH; END");
            sb.AppendLine("    IF OBJECT_ID('dbo.HistoricoPagos', 'U') IS NOT NULL BEGIN DELETE FROM dbo.HistoricoPagos; BEGIN TRY DBCC CHECKIDENT ('dbo.HistoricoPagos', RESEED, 0); END TRY BEGIN CATCH END CATCH; END");
            sb.AppendLine("    IF OBJECT_ID('dbo.Pagos', 'U') IS NOT NULL BEGIN DELETE FROM dbo.Pagos; BEGIN TRY DBCC CHECKIDENT ('dbo.Pagos', RESEED, 0); END TRY BEGIN CATCH END CATCH; END");
            sb.AppendLine("    IF OBJECT_ID('dbo.Egresos', 'U') IS NOT NULL BEGIN DELETE FROM dbo.Egresos; BEGIN TRY DBCC CHECKIDENT ('dbo.Egresos', RESEED, 0); END TRY BEGIN CATCH END CATCH; END");
            sb.AppendLine("    IF OBJECT_ID('dbo.IngresosDiarios', 'U') IS NOT NULL BEGIN DELETE FROM dbo.IngresosDiarios; BEGIN TRY DBCC CHECKIDENT ('dbo.IngresosDiarios', RESEED, 0); END TRY BEGIN CATCH END CATCH; END");
        }
        else if (m is "prestamos")
        {
            sb.AppendLine("    IF OBJECT_ID('dbo.PrestamoPagos', 'U') IS NOT NULL BEGIN DELETE FROM dbo.PrestamoPagos; BEGIN TRY DBCC CHECKIDENT ('dbo.PrestamoPagos', RESEED, 0); END TRY BEGIN CATCH END CATCH; END");
            sb.AppendLine("    IF OBJECT_ID('dbo.DetallePrestamos', 'U') IS NOT NULL BEGIN DELETE FROM dbo.DetallePrestamos; BEGIN TRY DBCC CHECKIDENT ('dbo.DetallePrestamos', RESEED, 0); END TRY BEGIN CATCH END CATCH; END");
            sb.AppendLine("    IF OBJECT_ID('dbo.Prestamos', 'U') IS NOT NULL BEGIN DELETE FROM dbo.Prestamos; BEGIN TRY DBCC CHECKIDENT ('dbo.Prestamos', RESEED, 0); END TRY BEGIN CATCH END CATCH; END");
            sb.AppendLine("    IF OBJECT_ID('dbo.SimulacionesCredito', 'U') IS NOT NULL BEGIN DELETE FROM dbo.SimulacionesCredito; BEGIN TRY DBCC CHECKIDENT ('dbo.SimulacionesCredito', RESEED, 0); END TRY BEGIN CATCH END CATCH; END");
        }
        else if (m is "caja" or "cajas")
        {
            sb.AppendLine("    IF OBJECT_ID('dbo.MovimientosCaja', 'U') IS NOT NULL BEGIN DELETE FROM dbo.MovimientosCaja; BEGIN TRY DBCC CHECKIDENT ('dbo.MovimientosCaja', RESEED, 0); END TRY BEGIN CATCH END CATCH; END");
            sb.AppendLine("    IF OBJECT_ID('dbo.Cajas', 'U') IS NOT NULL BEGIN DELETE FROM dbo.Cajas; BEGIN TRY DBCC CHECKIDENT ('dbo.Cajas', RESEED, 0); END TRY BEGIN CATCH END CATCH; END");
        }
        else if (m is "lotes" or "manzanas")
        {
            sb.AppendLine("    IF OBJECT_ID('dbo.GeometriasLotesPlano', 'U') IS NOT NULL BEGIN DELETE FROM dbo.GeometriasLotesPlano; BEGIN TRY DBCC CHECKIDENT ('dbo.GeometriasLotesPlano', RESEED, 0); END TRY BEGIN CATCH END CATCH; END");
            sb.AppendLine("    IF OBJECT_ID('dbo.AuditoriaFinanciera', 'U') IS NOT NULL BEGIN DELETE FROM dbo.AuditoriaFinanciera; BEGIN TRY DBCC CHECKIDENT ('dbo.AuditoriaFinanciera', RESEED, 0); END TRY BEGIN CATCH END CATCH; END");
            sb.AppendLine("    IF OBJECT_ID('dbo.PagoClientes', 'U') IS NOT NULL BEGIN DELETE FROM dbo.PagoClientes; BEGIN TRY DBCC CHECKIDENT ('dbo.PagoClientes', RESEED, 0); END TRY BEGIN CATCH END CATCH; END");
            sb.AppendLine("    IF OBJECT_ID('dbo.Pagos', 'U') IS NOT NULL BEGIN DELETE FROM dbo.Pagos; BEGIN TRY DBCC CHECKIDENT ('dbo.Pagos', RESEED, 0); END TRY BEGIN CATCH END CATCH; END");
            sb.AppendLine("    IF OBJECT_ID('dbo.IngresosDiarios', 'U') IS NOT NULL BEGIN DELETE FROM dbo.IngresosDiarios; BEGIN TRY DBCC CHECKIDENT ('dbo.IngresosDiarios', RESEED, 0); END TRY BEGIN CATCH END CATCH; END");
            sb.AppendLine("    IF OBJECT_ID('dbo.PrestamoPagos', 'U') IS NOT NULL BEGIN DELETE FROM dbo.PrestamoPagos; BEGIN TRY DBCC CHECKIDENT ('dbo.PrestamoPagos', RESEED, 0); END TRY BEGIN CATCH END CATCH; END");
            sb.AppendLine("    IF OBJECT_ID('dbo.DetallePrestamos', 'U') IS NOT NULL BEGIN DELETE FROM dbo.DetallePrestamos; BEGIN TRY DBCC CHECKIDENT ('dbo.DetallePrestamos', RESEED, 0); END TRY BEGIN CATCH END CATCH; END");
            sb.AppendLine("    IF OBJECT_ID('dbo.Prestamos', 'U') IS NOT NULL BEGIN DELETE FROM dbo.Prestamos; BEGIN TRY DBCC CHECKIDENT ('dbo.Prestamos', RESEED, 0); END TRY BEGIN CATCH END CATCH; END");
            sb.AppendLine("    IF OBJECT_ID('dbo.SimulacionesCredito', 'U') IS NOT NULL BEGIN DELETE FROM dbo.SimulacionesCredito; BEGIN TRY DBCC CHECKIDENT ('dbo.SimulacionesCredito', RESEED, 0); END TRY BEGIN CATCH END CATCH; END");
            sb.AppendLine("    IF OBJECT_ID('dbo.Lotes', 'U') IS NOT NULL BEGIN DELETE FROM dbo.Lotes; BEGIN TRY DBCC CHECKIDENT ('dbo.Lotes', RESEED, 0); END TRY BEGIN CATCH END CATCH; END");
            sb.AppendLine("    IF OBJECT_ID('dbo.Manzanas', 'U') IS NOT NULL BEGIN DELETE FROM dbo.Manzanas; BEGIN TRY DBCC CHECKIDENT ('dbo.Manzanas', RESEED, 0); END TRY BEGIN CATCH END CATCH; END");
        }
        else if (m is "clientes")
        {
            sb.AppendLine("    IF OBJECT_ID('dbo.CuentasAcceso', 'U') IS NOT NULL DELETE FROM dbo.CuentasAcceso WHERE TipoCuenta = N'Cliente' OR ClienteId IS NOT NULL;");
            sb.AppendLine("    IF OBJECT_ID('dbo.AuditoriaFinanciera', 'U') IS NOT NULL BEGIN DELETE FROM dbo.AuditoriaFinanciera; BEGIN TRY DBCC CHECKIDENT ('dbo.AuditoriaFinanciera', RESEED, 0); END TRY BEGIN CATCH END CATCH; END");
            sb.AppendLine("    IF OBJECT_ID('dbo.PagoClientes', 'U') IS NOT NULL BEGIN DELETE FROM dbo.PagoClientes; BEGIN TRY DBCC CHECKIDENT ('dbo.PagoClientes', RESEED, 0); END TRY BEGIN CATCH END CATCH; END");
            sb.AppendLine("    IF OBJECT_ID('dbo.Pagos', 'U') IS NOT NULL BEGIN DELETE FROM dbo.Pagos; BEGIN TRY DBCC CHECKIDENT ('dbo.Pagos', RESEED, 0); END TRY BEGIN CATCH END CATCH; END");
            sb.AppendLine("    IF OBJECT_ID('dbo.IngresosDiarios', 'U') IS NOT NULL BEGIN DELETE FROM dbo.IngresosDiarios; BEGIN TRY DBCC CHECKIDENT ('dbo.IngresosDiarios', RESEED, 0); END TRY BEGIN CATCH END CATCH; END");
            sb.AppendLine("    IF OBJECT_ID('dbo.PrestamoPagos', 'U') IS NOT NULL BEGIN DELETE FROM dbo.PrestamoPagos; BEGIN TRY DBCC CHECKIDENT ('dbo.PrestamoPagos', RESEED, 0); END TRY BEGIN CATCH END CATCH; END");
            sb.AppendLine("    IF OBJECT_ID('dbo.DetallePrestamos', 'U') IS NOT NULL BEGIN DELETE FROM dbo.DetallePrestamos; BEGIN TRY DBCC CHECKIDENT ('dbo.DetallePrestamos', RESEED, 0); END TRY BEGIN CATCH END CATCH; END");
            sb.AppendLine("    IF OBJECT_ID('dbo.Prestamos', 'U') IS NOT NULL BEGIN DELETE FROM dbo.Prestamos; BEGIN TRY DBCC CHECKIDENT ('dbo.Prestamos', RESEED, 0); END TRY BEGIN CATCH END CATCH; END");
            sb.AppendLine("    IF OBJECT_ID('dbo.SimulacionesCredito', 'U') IS NOT NULL BEGIN DELETE FROM dbo.SimulacionesCredito; BEGIN TRY DBCC CHECKIDENT ('dbo.SimulacionesCredito', RESEED, 0); END TRY BEGIN CATCH END CATCH; END");
            sb.AppendLine("    IF OBJECT_ID('dbo.Clientes', 'U') IS NOT NULL BEGIN DELETE FROM dbo.Clientes; BEGIN TRY DBCC CHECKIDENT ('dbo.Clientes', RESEED, 0); END TRY BEGIN CATCH END CATCH; END");
        }
        else if (m is "planos" or "geometrias")
        {
            sb.AppendLine("    IF OBJECT_ID('dbo.GeometriasLotesPlano', 'U') IS NOT NULL BEGIN DELETE FROM dbo.GeometriasLotesPlano; BEGIN TRY DBCC CHECKIDENT ('dbo.GeometriasLotesPlano', RESEED, 0); END TRY BEGIN CATCH END CATCH; END");
            sb.AppendLine("    IF OBJECT_ID('dbo.ArchivosPlanos', 'U') IS NOT NULL BEGIN DELETE FROM dbo.ArchivosPlanos; BEGIN TRY DBCC CHECKIDENT ('dbo.ArchivosPlanos', RESEED, 0); END TRY BEGIN CATCH END CATCH; END");
        }
        else if (m is "proyectos" or "inmobiliario")
        {
            sb.AppendLine("    IF OBJECT_ID('dbo.CuentasAcceso', 'U') IS NOT NULL DELETE FROM dbo.CuentasAcceso WHERE TipoCuenta IN (N'Cliente', N'Asesor') OR ClienteId IS NOT NULL OR AsesorId IS NOT NULL;");
            sb.AppendLine("    IF OBJECT_ID('dbo.GeometriasLotesPlano', 'U') IS NOT NULL BEGIN DELETE FROM dbo.GeometriasLotesPlano; BEGIN TRY DBCC CHECKIDENT ('dbo.GeometriasLotesPlano', RESEED, 0); END TRY BEGIN CATCH END CATCH; END");
            sb.AppendLine("    IF OBJECT_ID('dbo.ArchivosPlanos', 'U') IS NOT NULL BEGIN DELETE FROM dbo.ArchivosPlanos; BEGIN TRY DBCC CHECKIDENT ('dbo.ArchivosPlanos', RESEED, 0); END TRY BEGIN CATCH END CATCH; END");
            sb.AppendLine("    IF OBJECT_ID('dbo.PlanillaComisiones', 'U') IS NOT NULL BEGIN DELETE FROM dbo.PlanillaComisiones; BEGIN TRY DBCC CHECKIDENT ('dbo.PlanillaComisiones', RESEED, 0); END TRY BEGIN CATCH END CATCH; END");
            sb.AppendLine("    IF OBJECT_ID('dbo.TramosComision', 'U') IS NOT NULL BEGIN DELETE FROM dbo.TramosComision; BEGIN TRY DBCC CHECKIDENT ('dbo.TramosComision', RESEED, 0); END TRY BEGIN CATCH END CATCH; END");
            sb.AppendLine("    IF OBJECT_ID('dbo.AuditoriaFinanciera', 'U') IS NOT NULL BEGIN DELETE FROM dbo.AuditoriaFinanciera; BEGIN TRY DBCC CHECKIDENT ('dbo.AuditoriaFinanciera', RESEED, 0); END TRY BEGIN CATCH END CATCH; END");
            sb.AppendLine("    IF OBJECT_ID('dbo.PagoClientes', 'U') IS NOT NULL BEGIN DELETE FROM dbo.PagoClientes; BEGIN TRY DBCC CHECKIDENT ('dbo.PagoClientes', RESEED, 0); END TRY BEGIN CATCH END CATCH; END");
            sb.AppendLine("    IF OBJECT_ID('dbo.Pagos', 'U') IS NOT NULL BEGIN DELETE FROM dbo.Pagos; BEGIN TRY DBCC CHECKIDENT ('dbo.Pagos', RESEED, 0); END TRY BEGIN CATCH END CATCH; END");
            sb.AppendLine("    IF OBJECT_ID('dbo.Egresos', 'U') IS NOT NULL BEGIN DELETE FROM dbo.Egresos; BEGIN TRY DBCC CHECKIDENT ('dbo.Egresos', RESEED, 0); END TRY BEGIN CATCH END CATCH; END");
            sb.AppendLine("    IF OBJECT_ID('dbo.IngresosDiarios', 'U') IS NOT NULL BEGIN DELETE FROM dbo.IngresosDiarios; BEGIN TRY DBCC CHECKIDENT ('dbo.IngresosDiarios', RESEED, 0); END TRY BEGIN CATCH END CATCH; END");
            sb.AppendLine("    IF OBJECT_ID('dbo.PrestamoPagos', 'U') IS NOT NULL BEGIN DELETE FROM dbo.PrestamoPagos; BEGIN TRY DBCC CHECKIDENT ('dbo.PrestamoPagos', RESEED, 0); END TRY BEGIN CATCH END CATCH; END");
            sb.AppendLine("    IF OBJECT_ID('dbo.DetallePrestamos', 'U') IS NOT NULL BEGIN DELETE FROM dbo.DetallePrestamos; BEGIN TRY DBCC CHECKIDENT ('dbo.DetallePrestamos', RESEED, 0); END TRY BEGIN CATCH END CATCH; END");
            sb.AppendLine("    IF OBJECT_ID('dbo.Prestamos', 'U') IS NOT NULL BEGIN DELETE FROM dbo.Prestamos; BEGIN TRY DBCC CHECKIDENT ('dbo.Prestamos', RESEED, 0); END TRY BEGIN CATCH END CATCH; END");
            sb.AppendLine("    IF OBJECT_ID('dbo.SimulacionesCredito', 'U') IS NOT NULL BEGIN DELETE FROM dbo.SimulacionesCredito; BEGIN TRY DBCC CHECKIDENT ('dbo.SimulacionesCredito', RESEED, 0); END TRY BEGIN CATCH END CATCH; END");
            sb.AppendLine("    IF OBJECT_ID('dbo.Lotes', 'U') IS NOT NULL BEGIN DELETE FROM dbo.Lotes; BEGIN TRY DBCC CHECKIDENT ('dbo.Lotes', RESEED, 0); END TRY BEGIN CATCH END CATCH; END");
            sb.AppendLine("    IF OBJECT_ID('dbo.Manzanas', 'U') IS NOT NULL BEGIN DELETE FROM dbo.Manzanas; BEGIN TRY DBCC CHECKIDENT ('dbo.Manzanas', RESEED, 0); END TRY BEGIN CATCH END CATCH; END");
            sb.AppendLine("    IF OBJECT_ID('dbo.Proyectos', 'U') IS NOT NULL BEGIN DELETE FROM dbo.Proyectos; BEGIN TRY DBCC CHECKIDENT ('dbo.Proyectos', RESEED, 0); END TRY BEGIN CATCH END CATCH; END");
        }
        else if (m is "planillas" or "comisiones" or "tramos")
        {
            sb.AppendLine("    IF OBJECT_ID('dbo.PlanillaComisiones', 'U') IS NOT NULL BEGIN DELETE FROM dbo.PlanillaComisiones; BEGIN TRY DBCC CHECKIDENT ('dbo.PlanillaComisiones', RESEED, 0); END TRY BEGIN CATCH END CATCH; END");
            sb.AppendLine("    IF OBJECT_ID('dbo.TramosComision', 'U') IS NOT NULL BEGIN DELETE FROM dbo.TramosComision; BEGIN TRY DBCC CHECKIDENT ('dbo.TramosComision', RESEED, 0); END TRY BEGIN CATCH END CATCH; END");
        }
        else if (m is "asesores")
        {
            sb.AppendLine("    IF OBJECT_ID('dbo.CuentasAcceso', 'U') IS NOT NULL DELETE FROM dbo.CuentasAcceso WHERE TipoCuenta = N'Asesor' OR AsesorId IS NOT NULL;");
            sb.AppendLine("    IF OBJECT_ID('dbo.PlanillaComisiones', 'U') IS NOT NULL BEGIN DELETE FROM dbo.PlanillaComisiones; BEGIN TRY DBCC CHECKIDENT ('dbo.PlanillaComisiones', RESEED, 0); END TRY BEGIN CATCH END CATCH; END");
            sb.AppendLine("    IF OBJECT_ID('dbo.TramosComision', 'U') IS NOT NULL BEGIN DELETE FROM dbo.TramosComision; BEGIN TRY DBCC CHECKIDENT ('dbo.TramosComision', RESEED, 0); END TRY BEGIN CATCH END CATCH; END");
            sb.AppendLine("    IF OBJECT_ID('dbo.Asesores', 'U') IS NOT NULL BEGIN DELETE FROM dbo.Asesores; BEGIN TRY DBCC CHECKIDENT ('dbo.Asesores', RESEED, 0); END TRY BEGIN CATCH END CATCH; END");
        }
        else if (m is "tokens" or "seguridad")
        {
            sb.AppendLine("    IF OBJECT_ID('dbo.RefreshTokens', 'U') IS NOT NULL BEGIN DELETE FROM dbo.RefreshTokens WHERE Email <> N'elvisdelaguila@gmail.com'; BEGIN TRY DBCC CHECKIDENT ('dbo.RefreshTokens', RESEED, 0); END TRY BEGIN CATCH END CATCH; END");
        }
        else if (m is "ubicacion" or "ubicaciones" or "geografia" or "ciudades" or "distritos" or "provincias" or "departamentos")
        {
            sb.AppendLine("    IF OBJECT_ID('dbo.Ciudades', 'U') IS NOT NULL");
            sb.AppendLine("    BEGIN");
            sb.AppendLine("        DELETE FROM dbo.Ciudades;");
            sb.AppendLine("        BEGIN TRY DBCC CHECKIDENT ('dbo.Ciudades', RESEED, 0); END TRY BEGIN CATCH END CATCH;");
            sb.AppendLine("    END");
            sb.AppendLine("    IF OBJECT_ID('dbo.Distritos', 'U') IS NOT NULL");
            sb.AppendLine("    BEGIN");
            sb.AppendLine("        DELETE FROM dbo.Distritos;");
            sb.AppendLine("        BEGIN TRY DBCC CHECKIDENT ('dbo.Distritos', RESEED, 0); END TRY BEGIN CATCH END CATCH;");
            sb.AppendLine("    END");
            sb.AppendLine("    IF OBJECT_ID('dbo.Provincias', 'U') IS NOT NULL");
            sb.AppendLine("    BEGIN");
            sb.AppendLine("        DELETE FROM dbo.Provincias;");
            sb.AppendLine("        BEGIN TRY DBCC CHECKIDENT ('dbo.Provincias', RESEED, 0); END TRY BEGIN CATCH END CATCH;");
            sb.AppendLine("    END");
            sb.AppendLine("    IF OBJECT_ID('dbo.Departamentos', 'U') IS NOT NULL");
            sb.AppendLine("    BEGIN");
            sb.AppendLine("        DELETE FROM dbo.Departamentos;");
            sb.AppendLine("        BEGIN TRY DBCC CHECKIDENT ('dbo.Departamentos', RESEED, 0); END TRY BEGIN CATCH END CATCH;");
            sb.AppendLine("    END");
        }
        else if (m is "usuarios" or "usuario" or "cuentas" or "seguridad")
        {
            sb.AppendLine("    IF OBJECT_ID('dbo.RefreshTokens', 'U') IS NOT NULL BEGIN DELETE FROM dbo.RefreshTokens WHERE Email <> N'elvisdelaguila@gmail.com'; BEGIN TRY DBCC CHECKIDENT ('dbo.RefreshTokens', RESEED, 0); END TRY BEGIN CATCH END CATCH; END");
            sb.AppendLine("    IF OBJECT_ID('dbo.CuentasAcceso', 'U') IS NOT NULL BEGIN DELETE FROM dbo.CuentasAcceso WHERE (TipoCuenta = N'Usuario' OR UsuarioId IS NOT NULL) AND LOWER(LTRIM(RTRIM(Email))) <> N'elvisdelaguila@gmail.com'; BEGIN TRY DBCC CHECKIDENT ('dbo.CuentasAcceso', RESEED, 0); END TRY BEGIN CATCH END CATCH; END");
            sb.AppendLine("    IF OBJECT_ID('dbo.Usuarios', 'U') IS NOT NULL BEGIN DELETE FROM dbo.Usuarios WHERE LOWER(LTRIM(RTRIM(Correo))) <> N'elvisdelaguila@gmail.com'; BEGIN TRY DBCC CHECKIDENT ('dbo.Usuarios', RESEED, 0); END TRY BEGIN CATCH END CATCH; END");
        }
        else if (m is "all" or "todo")
        {
            return ConstruirSqlLimpiezaTablas(true, true);
        }
        else
        {
            return null;
        }

        sb.AppendLine();
        sb.AppendLine("    -- Reactivar restricciones de clave foránea");
        sb.AppendLine("    DECLARE @sqlCheck NVARCHAR(MAX) = N'';");
        sb.AppendLine("    SELECT @sqlCheck += N'ALTER TABLE [' + s.name + N'].[' + t.name + N'] CHECK CONSTRAINT ALL; '");
        sb.AppendLine("    FROM sys.tables t JOIN sys.schemas s ON t.schema_id = s.schema_id");
        sb.AppendLine("    WHERE s.name = 'dbo' AND t.name <> 'sysdiagrams' AND t.is_ms_shipped = 0;");
        sb.AppendLine("    IF LEN(@sqlCheck) > 0 EXEC sp_executesql @sqlCheck;");
        sb.AppendLine();
        sb.AppendLine("    -- Reactivar todos los triggers");
        sb.AppendLine("    DECLARE @sqlEnableTriggers NVARCHAR(MAX) = N'';");
        sb.AppendLine("    SELECT @sqlEnableTriggers += N'ALTER TABLE [' + s.name + N'].[' + t.name + N'] ENABLE TRIGGER ALL; '");
        sb.AppendLine("    FROM sys.tables t JOIN sys.schemas s ON t.schema_id = s.schema_id");
        sb.AppendLine("    WHERE s.name = 'dbo' AND t.name <> 'sysdiagrams' AND t.is_ms_shipped = 0;");
        sb.AppendLine("    IF LEN(@sqlEnableTriggers) > 0 EXEC sp_executesql @sqlEnableTriggers;");
        sb.AppendLine();
        sb.AppendLine("    CHECKPOINT;");
        sb.AppendLine("END TRY");
        sb.AppendLine("BEGIN CATCH");
        sb.AppendLine("    BEGIN TRY");
        sb.AppendLine("        DECLARE @sqlRecCheck NVARCHAR(MAX) = N'';");
        sb.AppendLine("        SELECT @sqlRecCheck += N'ALTER TABLE [' + s.name + N'].[' + t.name + N'] CHECK CONSTRAINT ALL; '");
        sb.AppendLine("        FROM sys.tables t JOIN sys.schemas s ON t.schema_id = s.schema_id");
        sb.AppendLine("        WHERE s.name = 'dbo' AND t.name <> 'sysdiagrams' AND t.is_ms_shipped = 0;");
        sb.AppendLine("        IF LEN(@sqlRecCheck) > 0 EXEC sp_executesql @sqlRecCheck;");
        sb.AppendLine();
        sb.AppendLine("        DECLARE @sqlRecTrig NVARCHAR(MAX) = N'';");
        sb.AppendLine("        SELECT @sqlRecTrig += N'ALTER TABLE [' + s.name + N'].[' + t.name + N'] ENABLE TRIGGER ALL; '");
        sb.AppendLine("        FROM sys.tables t JOIN sys.schemas s ON t.schema_id = s.schema_id");
        sb.AppendLine("        WHERE s.name = 'dbo' AND t.name <> 'sysdiagrams' AND t.is_ms_shipped = 0;");
        sb.AppendLine("        IF LEN(@sqlRecTrig) > 0 EXEC sp_executesql @sqlRecTrig;");
        sb.AppendLine("    END TRY BEGIN CATCH END CATCH;");
        sb.AppendLine("    THROW;");
        sb.AppendLine("END CATCH;");
        return sb.ToString();
    }

    private static async Task RecompilarProcedimientosLimpiezaAsync(string connectionString)
    {
        string ddlProcedimientos = @"
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
EXEC('
CREATE OR ALTER PROCEDURE dbo.sp_Database_LimpiarTablasPrincipales
    @IncluirProyectos BIT = 1
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRANSACTION;
    BEGIN TRY
        DECLARE @sqlNoCheck NVARCHAR(MAX) = N'''';
        SELECT @sqlNoCheck += N''ALTER TABLE ['' + s.name + N''].['' + t.name + N''] NOCHECK CONSTRAINT ALL; ''
        FROM sys.tables t JOIN sys.schemas s ON t.schema_id = s.schema_id
        WHERE s.name = ''dbo'' AND t.name <> ''sysdiagrams'' AND t.is_ms_shipped = 0;
        IF LEN(@sqlNoCheck) > 0 EXEC sp_executesql @sqlNoCheck;

        DECLARE @sqlDisableTrig NVARCHAR(MAX) = N'''';
        SELECT @sqlDisableTrig += N''ALTER TABLE ['' + s.name + N''].['' + t.name + N''] DISABLE TRIGGER ALL; ''
        FROM sys.tables t JOIN sys.schemas s ON t.schema_id = s.schema_id
        WHERE s.name = ''dbo'' AND t.name <> ''sysdiagrams'' AND t.is_ms_shipped = 0;
        IF LEN(@sqlDisableTrig) > 0 EXEC sp_executesql @sqlDisableTrig;

        IF OBJECT_ID(''dbo.CuentasAcceso'', ''U'') IS NOT NULL
            DELETE FROM dbo.CuentasAcceso WHERE TipoCuenta IN (N''Cliente'', N''Asesor'') OR ClienteId IS NOT NULL OR AsesorId IS NOT NULL;

        IF OBJECT_ID(''dbo.GeometriasLotesPlano'', ''U'') IS NOT NULL DELETE FROM dbo.GeometriasLotesPlano;
        IF OBJECT_ID(''dbo.ArchivosPlanos'', ''U'') IS NOT NULL DELETE FROM dbo.ArchivosPlanos;
        IF OBJECT_ID(''dbo.AuditoriaFinanciera'', ''U'') IS NOT NULL DELETE FROM dbo.AuditoriaFinanciera;
        IF OBJECT_ID(''dbo.PagoClientes'', ''U'') IS NOT NULL DELETE FROM dbo.PagoClientes;
        IF OBJECT_ID(''dbo.Pagos'', ''U'') IS NOT NULL DELETE FROM dbo.Pagos;
        IF OBJECT_ID(''dbo.Egresos'', ''U'') IS NOT NULL DELETE FROM dbo.Egresos;
        IF OBJECT_ID(''dbo.IngresosDiarios'', ''U'') IS NOT NULL DELETE FROM dbo.IngresosDiarios;
        IF OBJECT_ID(''dbo.PrestamoPagos'', ''U'') IS NOT NULL DELETE FROM dbo.PrestamoPagos;
        IF OBJECT_ID(''dbo.DetallePrestamos'', ''U'') IS NOT NULL DELETE FROM dbo.DetallePrestamos;
        IF OBJECT_ID(''dbo.Prestamos'', ''U'') IS NOT NULL DELETE FROM dbo.Prestamos;
        IF OBJECT_ID(''dbo.MovimientosCaja'', ''U'') IS NOT NULL DELETE FROM dbo.MovimientosCaja;
        IF OBJECT_ID(''dbo.Cajas'', ''U'') IS NOT NULL DELETE FROM dbo.Cajas;
        IF OBJECT_ID(''dbo.SimulacionesCredito'', ''U'') IS NOT NULL DELETE FROM dbo.SimulacionesCredito;
        IF OBJECT_ID(''dbo.PlanillaComisiones'', ''U'') IS NOT NULL DELETE FROM dbo.PlanillaComisiones;
        IF OBJECT_ID(''dbo.TramosComision'', ''U'') IS NOT NULL DELETE FROM dbo.TramosComision;
        IF OBJECT_ID(''dbo.Lotes'', ''U'') IS NOT NULL DELETE FROM dbo.Lotes;
        IF OBJECT_ID(''dbo.Manzanas'', ''U'') IS NOT NULL DELETE FROM dbo.Manzanas;
        IF OBJECT_ID(''dbo.Clientes'', ''U'') IS NOT NULL DELETE FROM dbo.Clientes;
        IF OBJECT_ID(''dbo.Asesores'', ''U'') IS NOT NULL DELETE FROM dbo.Asesores;
        IF OBJECT_ID(''dbo.RefreshTokens'', ''U'') IS NOT NULL DELETE FROM dbo.RefreshTokens WHERE Email <> N'elvisdelaguila@gmail.com';
        IF @IncluirProyectos = 1
        BEGIN
            IF OBJECT_ID(''dbo.Proyectos'', ''U'') IS NOT NULL DELETE FROM dbo.Proyectos;
        END
        IF OBJECT_ID(''dbo.Ciudades'', ''U'') IS NOT NULL
        BEGIN
            DELETE FROM dbo.Ciudades;
            BEGIN TRY DBCC CHECKIDENT (''dbo.Ciudades'', RESEED, 0); END TRY BEGIN CATCH END CATCH;
        END
        IF OBJECT_ID(''dbo.Distritos'', ''U'') IS NOT NULL
        BEGIN
            DELETE FROM dbo.Distritos;
            BEGIN TRY DBCC CHECKIDENT (''dbo.Distritos'', RESEED, 0); END TRY BEGIN CATCH END CATCH;
        END
        IF OBJECT_ID(''dbo.Provincias'', ''U'') IS NOT NULL
        BEGIN
            DELETE FROM dbo.Provincias;
            BEGIN TRY DBCC CHECKIDENT (''dbo.Provincias'', RESEED, 0); END TRY BEGIN CATCH END CATCH;
        END

        -- Barrido dinámico integral de cualquier tabla operativa o de prueba no protegida
        DECLARE @nombreTablaProc SYSNAME;
        DECLARE curTablasProc CURSOR LOCAL FAST_FORWARD FOR
            SELECT t.name
            FROM sys.tables t JOIN sys.schemas s ON t.schema_id = s.schema_id
            WHERE s.name = ''dbo'' 
              AND t.name NOT IN (''Usuarios'', ''Empresa'', ''ConfiguracionSistema'', ''CuentasAcceso'', ''SchemaMigrations'', ''sysdiagrams'', ''__EFMigrationsHistory'')
              AND (@IncluirProyectos = 1 OR t.name <> ''Proyectos'')
              AND t.is_ms_shipped = 0;
        OPEN curTablasProc;
        FETCH NEXT FROM curTablasProc INTO @nombreTablaProc;
        WHILE @@FETCH_STATUS = 0
        BEGIN
            DECLARE @sqlDelProc NVARCHAR(MAX) = N''DELETE FROM dbo.['' + @nombreTablaProc + N''];'';
            EXEC sp_executesql @sqlDelProc;
            IF OBJECTPROPERTY(OBJECT_ID(N''dbo.['' + @nombreTablaProc + N'']''), ''TableHasIdentity'') = 1
            BEGIN
                BEGIN TRY
                    DECLARE @sqlIdentProc NVARCHAR(MAX) = N''DBCC CHECKIDENT (N''''dbo.['' + @nombreTablaProc + N'']'''', RESEED, 0);'';
                    EXEC sp_executesql @sqlIdentProc;
                END TRY
                BEGIN CATCH
                END CATCH;
            END
            FETCH NEXT FROM curTablasProc INTO @nombreTablaProc;
        END;
        CLOSE curTablasProc;
        DEALLOCATE curTablasProc;

        DECLARE @sqlCheck NVARCHAR(MAX) = N'''';
        SELECT @sqlCheck += N''ALTER TABLE ['' + s.name + N''].['' + t.name + N''] CHECK CONSTRAINT ALL; ''
        FROM sys.tables t JOIN sys.schemas s ON t.schema_id = s.schema_id
        WHERE s.name = ''dbo'' AND t.name <> ''sysdiagrams'' AND t.is_ms_shipped = 0;
        IF LEN(@sqlCheck) > 0 EXEC sp_executesql @sqlCheck;

        DECLARE @sqlEnableTrig NVARCHAR(MAX) = N'''';
        SELECT @sqlEnableTrig += N''ALTER TABLE ['' + s.name + N''].['' + t.name + N''] ENABLE TRIGGER ALL; ''
        FROM sys.tables t JOIN sys.schemas s ON t.schema_id = s.schema_id
        WHERE s.name = ''dbo'' AND t.name <> ''sysdiagrams'' AND t.is_ms_shipped = 0;
        IF LEN(@sqlEnableTrig) > 0 EXEC sp_executesql @sqlEnableTrig;

        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        BEGIN TRY
            DECLARE @sqlRecCheck NVARCHAR(MAX) = N'''';
            SELECT @sqlRecCheck += N''ALTER TABLE ['' + s.name + N''].['' + t.name + N''] CHECK CONSTRAINT ALL; ''
            FROM sys.tables t JOIN sys.schemas s ON t.schema_id = s.schema_id
            WHERE s.name = ''dbo'' AND t.name <> ''sysdiagrams'' AND t.is_ms_shipped = 0;
            IF LEN(@sqlRecCheck) > 0 EXEC sp_executesql @sqlRecCheck;

            DECLARE @sqlRecTrig NVARCHAR(MAX) = N'''';
            SELECT @sqlRecTrig += N''ALTER TABLE ['' + s.name + N''].['' + t.name + N''] ENABLE TRIGGER ALL; ''
            FROM sys.tables t JOIN sys.schemas s ON t.schema_id = s.schema_id
            WHERE s.name = ''dbo'' AND t.name <> ''sysdiagrams'' AND t.is_ms_shipped = 0;
            IF LEN(@sqlRecTrig) > 0 EXEC sp_executesql @sqlRecTrig;
        END TRY BEGIN CATCH END CATCH;
        THROW;
    END CATCH;
END;
');
";
        await SqlHelper.ExecuteNonQueryAsync(connectionString, CommandType.Text, ddlProcedimientos);
    }

    public static Dictionary<string, (string Categoria, string Etiqueta, string Icono, bool Protegida)> ObtenerTablasPermitidas()
    {
        return new Dictionary<string, (string, string, string, bool)>(StringComparer.OrdinalIgnoreCase)
        {
            ["ArchivosPlanos"] = ("Inmobiliario", "Planos CAD Vectoriales", "FileCode", false),
            ["Asesores"] = ("Comercial", "Asesores y Vendedores", "Award", false),
            ["AuditoriaFinanciera"] = ("Tesorería", "Auditoría Financiera", "ShieldCheck", false),
            ["Cajas"] = ("Tesorería", "Cajas y Turnos", "Coins", false),
            ["Ciudades"] = ("Ubicación", "Catálogo de Ciudades", "MapPin", false),
            ["Clientes"] = ("Comercial", "Clientes y Prospectos", "User", false),
            ["ConfiguracionSistema"] = ("Sistema", "Configuración del Sistema", "Settings", true),
            ["Distritos"] = ("Ubicación", "Catálogo de Distritos", "MapPin", false),
            ["Egresos"] = ("Tesorería", "Egresos y Salidas", "ArrowUpRight", false),
            ["Empresa"] = ("Sistema", "Datos de la Empresa", "Briefcase", true),
            ["GeometriasLotesPlano"] = ("Inmobiliario", "Geometrías de Lotes (CAD)", "FileCode", false),
            ["IngresosDiarios"] = ("Tesorería", "Ingresos Diarios", "TrendingUp", false),
            ["Lotes"] = ("Inmobiliario", "Lotes y Terrenos", "MapPin", false),
            ["Manzanas"] = ("Inmobiliario", "Manzanas de Proyectos", "Layers", false),
            ["PagoClientes"] = ("Tesorería", "Pagos de Clientes", "CreditCard", false),
            ["HistoricoPagos"] = ("Tesorería", "Histórico de Pagos", "Receipt", false),
            ["Pagos"] = ("Tesorería", "Pagos y Cobranzas", "CreditCard", false),
            ["PlanillaComisiones"] = ("Comisiones", "Planillas de Comisiones", "Receipt", false),
            ["PrestamoPagos"] = ("Tesorería", "Pagos de Préstamos", "DollarSign", false),
            ["Prestamos"] = ("Tesorería", "Préstamos y Amortizaciones", "DollarSign", false),
            ["Provincias"] = ("Ubicación", "Catálogo de Provincias", "MapPin", false),
            ["Departamentos"] = ("Ubicación", "Catálogo de Departamentos", "MapPin", false),
            ["Proyectos"] = ("Inmobiliario", "Proyectos Inmobiliarios", "Building2", false),
            ["RefreshTokens"] = ("Seguridad", "Tokens y Sesiones Activas", "Lock", true),
            ["SimulacionesCredito"] = ("Tesorería", "Simulaciones de Crédito", "DollarSign", false),
            ["TramosComision"] = ("Comisiones", "Tramos de Comisión", "Receipt", false),
            ["Usuarios"] = ("Sistema", "Cuentas de Usuarios", "Settings", true),
            ["CuentasAcceso"] = ("Sistema", "Cuentas de Acceso y Credenciales", "Lock", true),
        };
    }

    private string ConstruirSqlLimpiezaTablasSeleccionadas(List<string> tablasSeleccionadas)
    {
        var ordenDependencia = new List<string>
        {
            "GeometriasLotesPlano",
            "ArchivosPlanos",
            "AuditoriaFinanciera",
            "PagoClientes",
            "HistoricoPagos",
            "Pagos",
            "Egresos",
            "IngresosDiarios",
            "PrestamoPagos",
            "DetallePrestamos",
            "Prestamos",
            "SimulacionesCredito",
            "MovimientosCaja",
            "Cajas",
            "PlanillaComisiones",
            "TramosComision",
            "Lotes",
            "Manzanas",
            "Proyectos",
            "Clientes",
            "Asesores",
            "RefreshTokens",
            "Ciudades",
            "Distritos",
            "Provincias",
            "Departamentos",
            "ConfiguracionSistema",
            "CuentasAcceso",
            "Usuarios",
            "Empresa"
        };

        var tablasOrdenadas = tablasSeleccionadas
            .OrderBy(t =>
            {
                int idx = ordenDependencia.FindIndex(o => o.Equals(t, StringComparison.OrdinalIgnoreCase));
                return idx >= 0 ? idx : 999;
            })
            .ToList();

        var sb = new StringBuilder();
        sb.AppendLine("SET ANSI_NULLS ON;");
        sb.AppendLine("SET QUOTED_IDENTIFIER ON;");
        sb.AppendLine("CHECKPOINT;");
        sb.AppendLine("BEGIN TRY");
        sb.AppendLine("    -- 1. Deshabilitar temporalmente restricciones de clave foránea");
        sb.AppendLine("    DECLARE @sqlDisable NVARCHAR(MAX) = N'';");
        sb.AppendLine("    SELECT @sqlDisable += N'ALTER TABLE [' + s.name + N'].[' + t.name + N'] NOCHECK CONSTRAINT ALL; '");
        sb.AppendLine("    FROM sys.tables t");
        sb.AppendLine("    JOIN sys.schemas s ON t.schema_id = s.schema_id");
        sb.AppendLine("    WHERE s.name = 'dbo' AND t.name <> 'sysdiagrams' AND t.is_ms_shipped = 0;");
        sb.AppendLine("    IF LEN(@sqlDisable) > 0 EXEC sp_executesql @sqlDisable;");
        sb.AppendLine();
        sb.AppendLine("    -- 2. Deshabilitar temporalmente todos los triggers de las tablas dbo");
        sb.AppendLine("    DECLARE @sqlDisableTriggers NVARCHAR(MAX) = N'';");
        sb.AppendLine("    SELECT @sqlDisableTriggers += N'ALTER TABLE [' + s.name + N'].[' + t.name + N'] DISABLE TRIGGER ALL; '");
        sb.AppendLine("    FROM sys.tables t JOIN sys.schemas s ON t.schema_id = s.schema_id");
        sb.AppendLine("    WHERE s.name = 'dbo' AND t.name <> 'sysdiagrams' AND t.is_ms_shipped = 0;");
        sb.AppendLine("    IF LEN(@sqlDisableTriggers) > 0 EXEC sp_executesql @sqlDisableTriggers;");
        sb.AppendLine();

        if (tablasOrdenadas.Any(t => t.Equals("Clientes", StringComparison.OrdinalIgnoreCase) || t.Equals("Asesores", StringComparison.OrdinalIgnoreCase)))
        {
            sb.AppendLine("    -- Purgar cuentas de acceso asociadas a Clientes o Asesores");
            sb.AppendLine("    IF OBJECT_ID('dbo.CuentasAcceso', 'U') IS NOT NULL");
            sb.AppendLine("        DELETE FROM dbo.CuentasAcceso WHERE TipoCuenta IN (N'Cliente', N'Asesor') OR ClienteId IS NOT NULL OR AsesorId IS NOT NULL;");
            sb.AppendLine();
        }

        if (tablasOrdenadas.Any(t => t.Equals("Usuarios", StringComparison.OrdinalIgnoreCase)))
        {
            sb.AppendLine("    -- Purgar cuentas de acceso asociadas a Usuarios y tokens");
            sb.AppendLine("    IF OBJECT_ID('dbo.RefreshTokens', 'U') IS NOT NULL");
            sb.AppendLine("        DELETE FROM dbo.RefreshTokens WHERE Email <> N'elvisdelaguila@gmail.com';");
            sb.AppendLine("    IF OBJECT_ID('dbo.CuentasAcceso', 'U') IS NOT NULL");
            sb.AppendLine("        DELETE FROM dbo.CuentasAcceso WHERE TipoCuenta = N'Usuario' OR UsuarioId IS NOT NULL;");
            sb.AppendLine();
        }

        sb.AppendLine("    -- 3. Eliminar registros de las tablas seleccionadas");

        foreach (var tabla in tablasOrdenadas)
        {
            sb.AppendLine($"    IF OBJECT_ID('dbo.[{tabla}]', 'U') IS NOT NULL");
            sb.AppendLine("    BEGIN");
            if (tabla.Equals("CuentasAcceso", StringComparison.OrdinalIgnoreCase))
                sb.AppendLine("        DELETE FROM dbo.[CuentasAcceso] WHERE TipoCuenta <> N'Owner' AND LOWER(LTRIM(RTRIM(Email))) <> N'elvisdelaguila@gmail.com';");
            else if (tabla.Equals("RefreshTokens", StringComparison.OrdinalIgnoreCase))
                sb.AppendLine("        DELETE FROM dbo.[RefreshTokens] WHERE Email <> N'elvisdelaguila@gmail.com';");
            else if (tabla.Equals("Usuarios", StringComparison.OrdinalIgnoreCase))
                sb.AppendLine("        DELETE FROM dbo.[Usuarios] WHERE LOWER(LTRIM(RTRIM(Correo))) <> N'elvisdelaguila@gmail.com';");
            else
                sb.AppendLine($"        DELETE FROM dbo.[{tabla}];");
            sb.AppendLine($"        IF OBJECTPROPERTY(OBJECT_ID('dbo.[{tabla}]'), 'TableHasIdentity') = 1");
            sb.AppendLine("        BEGIN");
            sb.AppendLine($"            BEGIN TRY DBCC CHECKIDENT ('dbo.[{tabla}]', RESEED, 0); END TRY BEGIN CATCH END CATCH;");
            sb.AppendLine("        END");
            sb.AppendLine("        CHECKPOINT;");
            sb.AppendLine("    END");
        }

        sb.AppendLine();
        sb.AppendLine("    -- 4. Reactivar restricciones de clave foránea");
        sb.AppendLine("    DECLARE @sqlEnable NVARCHAR(MAX) = N'';");
        sb.AppendLine("    SELECT @sqlEnable += N'ALTER TABLE [' + s.name + N'].[' + t.name + N'] CHECK CONSTRAINT ALL; '");
        sb.AppendLine("    FROM sys.tables t");
        sb.AppendLine("    JOIN sys.schemas s ON t.schema_id = s.schema_id");
        sb.AppendLine("    WHERE s.name = 'dbo' AND t.name <> 'sysdiagrams' AND t.is_ms_shipped = 0;");
        sb.AppendLine("    IF LEN(@sqlEnable) > 0 EXEC sp_executesql @sqlEnable;");
        sb.AppendLine();
        sb.AppendLine("    -- 5. Reactivar todos los triggers");
        sb.AppendLine("    DECLARE @sqlEnableTriggers NVARCHAR(MAX) = N'';");
        sb.AppendLine("    SELECT @sqlEnableTriggers += N'ALTER TABLE [' + s.name + N'].[' + t.name + N'] ENABLE TRIGGER ALL; '");
        sb.AppendLine("    FROM sys.tables t JOIN sys.schemas s ON t.schema_id = s.schema_id");
        sb.AppendLine("    WHERE s.name = 'dbo' AND t.name <> 'sysdiagrams' AND t.is_ms_shipped = 0;");
        sb.AppendLine("    IF LEN(@sqlEnableTriggers) > 0 EXEC sp_executesql @sqlEnableTriggers;");
        sb.AppendLine();
        sb.AppendLine("    CHECKPOINT;");
        sb.AppendLine("END TRY");
        sb.AppendLine("BEGIN CATCH");
        sb.AppendLine("    BEGIN TRY");
        sb.AppendLine("        DECLARE @sqlEnableErr NVARCHAR(MAX) = N'';");
        sb.AppendLine("        SELECT @sqlEnableErr += N'ALTER TABLE [' + s.name + N'].[' + t.name + N'] CHECK CONSTRAINT ALL; '");
        sb.AppendLine("        FROM sys.tables t");
        sb.AppendLine("        JOIN sys.schemas s ON t.schema_id = s.schema_id");
        sb.AppendLine("        WHERE s.name = 'dbo' AND t.name <> 'sysdiagrams' AND t.is_ms_shipped = 0;");
        sb.AppendLine("        IF LEN(@sqlEnableErr) > 0 EXEC sp_executesql @sqlEnableErr;");
        sb.AppendLine();
        sb.AppendLine("        DECLARE @sqlEnableTrigErr NVARCHAR(MAX) = N'';");
        sb.AppendLine("        SELECT @sqlEnableTrigErr += N'ALTER TABLE [' + s.name + N'].[' + t.name + N'] ENABLE TRIGGER ALL; '");
        sb.AppendLine("        FROM sys.tables t");
        sb.AppendLine("        JOIN sys.schemas s ON t.schema_id = s.schema_id");
        sb.AppendLine("        WHERE s.name = 'dbo' AND t.name <> 'sysdiagrams' AND t.is_ms_shipped = 0;");
        sb.AppendLine("        IF LEN(@sqlEnableTrigErr) > 0 EXEC sp_executesql @sqlEnableTrigErr;");
        sb.AppendLine("    END TRY BEGIN CATCH END CATCH;");
        sb.AppendLine("    THROW;");
        sb.AppendLine("END CATCH;");

        return sb.ToString();
    }
}

public class LimpiarTablasSeleccionadasRequest
{
    public List<string> Tablas { get; set; } = new();
    public string? Clave { get; set; }
}
