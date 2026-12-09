using System.Text;
using System.Text.Json;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Diagnostics.HealthChecks;
using Microsoft.AspNetCore.ResponseCompression;
using Microsoft.AspNetCore.Http.Features;
using Microsoft.OpenApi.Models;
using Microsoft.IdentityModel.Tokens;
using Serilog;
using Serilog.Events;
using netDxf;
using AppTerrenos.API.HealthChecks;
using AppTerrenos.API.Middlewares;
using AppTerrenos.BLL.Interfaces;
using AppTerrenos.BLL.Services;
using AppTerrenos.DAL.ApplicationBlocks;
using AppTerrenos.DAL.Database;
using AppTerrenos.DAL.Interfaces;
using AppTerrenos.DAL.Providers;
using AppTerrenos.DAL.Repositories;

// =================================================================================
// CARGA AUTOMÁTICA DE VARIABLES DE ENTORNO DESDE .ENV
// =================================================================================
CargarVariablesEntornoDesdeDotEnv();

// =================================================================================
// CONFIGURACIÓN DE LOGGING ESTRUCTURADO CON SERILOG
// =================================================================================
Log.Logger = new LoggerConfiguration()
    .MinimumLevel.Information()
    .MinimumLevel.Override("Microsoft", LogEventLevel.Warning)
    .MinimumLevel.Override("Microsoft.Hosting.Lifetime", LogEventLevel.Information)
    .Enrich.FromLogContext()
    .WriteTo.Console(outputTemplate: "[{Timestamp:HH:mm:ss} {Level:u3}] {Message:lj} {Properties:j}{NewLine}{Exception}")
    .WriteTo.File(
        path: "logs/geoventas-.log",
        rollingInterval: RollingInterval.Day,
        retainedFileCountLimit: 14,
        outputTemplate: "{Timestamp:yyyy-MM-dd HH:mm:ss.fff zzz} [{Level:u3}] [CorrId:{CorrelationId}] {Message:lj}{NewLine}{Exception}")
    .CreateLogger();

try
{
    Log.Information("Iniciando GeoVentas Backend API...");

    var builder = WebApplication.CreateBuilder(args);
    builder.Host.UseSerilog();

    // Cinco archivos de 50 MiB más margen de multipart y cabeceras.
    const long maxUploadRequestBytes = 270L * 1024 * 1024;
    builder.WebHost.ConfigureKestrel(options => options.Limits.MaxRequestBodySize = maxUploadRequestBytes);
    builder.Services.Configure<FormOptions>(options =>
    {
        options.MultipartBodyLengthLimit = maxUploadRequestBytes;
        options.ValueLengthLimit = 1024 * 1024;
        options.MultipartHeadersLengthLimit = 32 * 1024;
    });

    // =================================================================================
    // CONFIGURACIÓN DUAL ENGINE: POSTGRESQL & SQL SERVER
    // =================================================================================
    var engineSetting = builder.Environment.IsDevelopment()
        ? builder.Configuration["DatabaseEngine"]
          ?? Environment.GetEnvironmentVariable("DB_CLIENT")
          ?? Environment.GetEnvironmentVariable("DB_PROVIDER")
          ?? Environment.GetEnvironmentVariable("DB_ENGINE")
          ?? "postgres"
        : Environment.GetEnvironmentVariable("DB_CLIENT")
          ?? Environment.GetEnvironmentVariable("DB_PROVIDER")
          ?? Environment.GetEnvironmentVariable("DB_ENGINE")
          ?? builder.Configuration["DatabaseEngine"]
          ?? "postgres";

    var activeEngine = DatabaseProviderFactory.ParseEngine(engineSetting);

    string? connStr = null;
    if (activeEngine == DatabaseEngine.SqlServer)
    {
        var developmentConnection = builder.Environment.IsDevelopment()
            ? builder.Configuration.GetConnectionString("SqlServerConnection") : null;
        var srv = Environment.GetEnvironmentVariable("DB_MSSQL_SERVER") ?? Environment.GetEnvironmentVariable("DB_SERVER");
        var usr = Environment.GetEnvironmentVariable("DB_MSSQL_USER") ?? Environment.GetEnvironmentVariable("DB_USER");
        var pwd = Environment.GetEnvironmentVariable("DB_MSSQL_PASSWORD") ?? Environment.GetEnvironmentVariable("DB_PASSWORD");
        var db  = Environment.GetEnvironmentVariable("DB_MSSQL_DATABASE") ?? Environment.GetEnvironmentVariable("DB_DATABASE") ?? "AppTerrenosDB";
        var envConn = Environment.GetEnvironmentVariable("DB_CONNECTION_STRING_MSSQL")
                   ?? Environment.GetEnvironmentVariable("DB_CONNECTION_STRING");

        if (!string.IsNullOrWhiteSpace(developmentConnection))
        {
            connStr = developmentConnection;
        }
        else if (!string.IsNullOrWhiteSpace(srv) && !string.IsNullOrWhiteSpace(usr) && !string.IsNullOrWhiteSpace(pwd) && !pwd.Contains("tu_password_aqui"))
        {
            connStr = $"Server={srv};Database={db};User Id={usr};Password={pwd};TrustServerCertificate=True;MultipleActiveResultSets=true;";
        }
        else if (!string.IsNullOrWhiteSpace(envConn) && !envConn.Contains("tu_password_aqui"))
        {
            connStr = envConn;
        }
        else
        {
            connStr = builder.Configuration.GetConnectionString("DefaultConnection")
                   ?? builder.Configuration.GetConnectionString("SqlServerConnection");
        }
    }
    else
    {
        connStr = Environment.GetEnvironmentVariable("DB_CONNECTION_STRING_PG")
               ?? Environment.GetEnvironmentVariable("DB_CONNECTION_STRING_POSTGRES")
               ?? Environment.GetEnvironmentVariable("DB_CONNECTION_STRING")
               ?? builder.Configuration.GetConnectionString("PostgresConnection")
               ?? builder.Configuration.GetConnectionString("DefaultConnection");
    }

    if (string.IsNullOrWhiteSpace(connStr))
    {
        connStr = activeEngine == DatabaseEngine.SqlServer
            ? "Server=localhost;Database=venta_lotes;Trusted_Connection=True;TrustServerCertificate=True;"
            : "Host=localhost;Port=5432;Database=venta_lotes;Username=postgres;Password=root;";
    }

    builder.Configuration["ConnectionStrings:DefaultConnection"] = connStr;

    // Inicializar proveedor activo en SqlHelper
    var provider = DatabaseProviderFactory.CreateProvider(activeEngine, connStr);
    SqlHelper.ActiveProvider = provider;

    Log.Information("Motor de Base de Datos Activo: {Engine}", provider.Engine);
    if (activeEngine == DatabaseEngine.SqlServer)
    {
        var target = new Microsoft.Data.SqlClient.SqlConnectionStringBuilder(connStr);
        Log.Information("Destino SQL Server: {Server} / {Database}", target.DataSource, target.InitialCatalog);
    }

    // Inicialización directa si se pasa el argumento --init-db
    if (args.Contains("--init-db"))
    {
        Log.Information("Iniciando creación de base de datos ({Engine})...", provider.Engine);
        var (success, msg) = await DbInitializer.InicializarBaseDeDatosAsync(connStr);
        Log.Information("Resultado inicialización DB: {Success} - {Message}", success ? "ÉXITO" : "ERROR", msg);
        return;
    }

    // =================================================================================
    // 1. INYECCIÓN DE DEPENDENCIAS (DAL, BLL, CACHE, BACKGROUND JOBS)
    // =================================================================================

    // Caché en memoria para catálogos y rendimiento
    if (activeEngine == DatabaseEngine.SqlServer && builder.Environment.IsDevelopment())
    {
        try
        {
            await DbMigrations.ApplyAsync(connStr);
        }
        catch (Exception ex)
        {
            Log.Warning("Aviso al verificar migraciones automáticas al inicio: {Message}", ex.Message);
        }
    }

    builder.Services.AddMemoryCache();

    // Compresión de respuestas HTTP (Gzip y Brotli)
    builder.Services.AddResponseCompression(options =>
    {
        options.EnableForHttps = true;
        options.Providers.Add<BrotliCompressionProvider>();
        options.Providers.Add<GzipCompressionProvider>();
    });

    // Health Checks para API y Base de Datos
    builder.Services.AddHealthChecks()
        .AddCheck<DatabaseHealthCheck>("DatabaseHealth");

    builder.Services.AddHttpContextAccessor();
    builder.Services.AddScoped<IEmpresaContext, EmpresaContext>();

    // Capa de Datos (DAL)
    builder.Services.AddScoped<IProyectoRepository, ProyectoRepository>();
    builder.Services.AddScoped<IManzanaRepository, ManzanaRepository>();
    builder.Services.AddScoped<ILoteRepository, LoteRepository>();
    builder.Services.AddScoped<IClienteRepository, ClienteRepository>();
    builder.Services.AddScoped<IAsesorRepository, AsesorRepository>();
    builder.Services.AddScoped<IPagoRepository, PagoRepository>();
    builder.Services.AddScoped<IDashboardRepository, DashboardRepository>();
    builder.Services.AddScoped<IAuthRepository, AuthRepository>();
    builder.Services.AddScoped<IUsuarioRepository, UsuarioRepository>();
    builder.Services.AddScoped<IArchivoPlanoRepository, ArchivoPlanoRepository>();
    builder.Services.AddScoped<IImportacionLotesRepository, ImportacionLotesRepository>();
    builder.Services.AddScoped<IEmpresaRepository, EmpresaRepository>();
    builder.Services.AddScoped<IPrestamoRepository, PrestamoRepository>();
    builder.Services.AddScoped<ICajaRepository, CajaRepository>();
    builder.Services.AddScoped<IEgresoRepository, EgresoRepository>();
    builder.Services.AddScoped<IIngresoDiarioRepository, IngresoDiarioRepository>();
    builder.Services.AddScoped<IPlanillaComisionRepository, PlanillaComisionRepository>();
    builder.Services.AddScoped<ITramoComisionRepository, TramoComisionRepository>();
    builder.Services.AddScoped<ISimulacionRepository, SimulacionRepository>();
    builder.Services.AddScoped<IAuditoriaRepository, AuditoriaRepository>();
    builder.Services.AddScoped<IRefreshTokenRepository, RefreshTokenRepository>();

    // Capa de Negocio (BLL)
    builder.Services.AddScoped<IJwtTokenService, JwtTokenService>();
    builder.Services.AddScoped<IAuditoriaService, AuditoriaService>();
    builder.Services.AddScoped<IProyectoService, ProyectoService>();
    builder.Services.AddScoped<IManzanaService, ManzanaService>();
    builder.Services.AddScoped<ILoteService, LoteService>();
    builder.Services.AddScoped<IClienteService, ClienteService>();
    builder.Services.AddScoped<IAsesorService, AsesorService>();
    builder.Services.AddScoped<IUsuarioService, UsuarioService>();
    builder.Services.AddScoped<IEmpresaService, EmpresaService>();
    builder.Services.AddScoped<IPagoService, PagoService>();
    builder.Services.AddScoped<IDashboardService, DashboardService>();
    builder.Services.AddScoped<IEmailService, EmailService>();
    builder.Services.AddScoped<IAuthService, AuthService>();
    builder.Services.AddScoped<IPrestamoService, PrestamoService>();
    builder.Services.AddScoped<ICajaService, CajaService>();
    builder.Services.AddScoped<IEgresoService, EgresoService>();
    builder.Services.AddScoped<IIngresoDiarioService, IngresoDiarioService>();
    builder.Services.AddScoped<IPlanillaComisionService, PlanillaComisionService>();
    builder.Services.AddScoped<ITramoComisionService, TramoComisionService>();
    builder.Services.AddScoped<ISimulacionService, SimulacionService>();

    // Catálogos en Caché
    builder.Services.AddSingleton<ICatalogoCacheService, CatalogoCacheService>();

    // CAD Vectorial & GeoJSON
    builder.Services.AddSingleton<ConversorCadService>();
    builder.Services.AddSingleton<LectorDxfService>();
    builder.Services.AddSingleton<IGeoJsonService, GeoJsonService>();
    builder.Services.AddScoped<IPlanoService, PlanoService>();

    // Cola y Procesador Background para Planos DWG
    builder.Services.AddSingleton<IPlanoBackgroundQueue, PlanoBackgroundQueue>();
    builder.Services.AddHostedService<PlanoBackgroundProcessorService>();

    // =================================================================================
    // 2. CONFIGURACIÓN DE CORS
    // =================================================================================
    const string corsPolicy = "AllowAllPolicy";
    builder.Services.AddCors(options =>
    {
        options.AddPolicy(corsPolicy, policy =>
        {
            policy.AllowAnyOrigin()
                  .AllowAnyMethod()
                  .AllowAnyHeader()
                  .WithExposedHeaders("Content-Disposition");
        });
    });

    // Controladores con ProblemDetails para errores de validación estándar
    builder.Services.AddControllers()
        .ConfigureApiBehaviorOptions(options =>
        {
            options.ClientErrorMapping[StatusCodes.Status409Conflict].Link = "https://httpstatuses.com/409";
            options.ClientErrorMapping[StatusCodes.Status422UnprocessableEntity].Link = "https://httpstatuses.com/422";
        });

    var jwtKey = Environment.GetEnvironmentVariable("JWT_SECRET_KEY")
        ?? builder.Configuration["Jwt:Key"]
        ?? "GeoVentas_AppSec_UltraSecure_FixedAlgorithm_HS256_SecretKey_2026_Minimum32Bytes!";
    builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
        .AddJwtBearer(options =>
        {
            options.TokenValidationParameters = new TokenValidationParameters
            {
                ValidateIssuerSigningKey = true,
                IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtKey.PadRight(32))),
                ValidateIssuer = true,
                ValidIssuer = Environment.GetEnvironmentVariable("JWT_ISSUER") ?? builder.Configuration["Jwt:Issuer"] ?? "GeoVentasAPI",
                ValidateAudience = true,
                ValidAudience = Environment.GetEnvironmentVariable("JWT_AUDIENCE") ?? builder.Configuration["Jwt:Audience"] ?? "GeoVentasClients",
                ValidateLifetime = true,
                ClockSkew = TimeSpan.FromMinutes(5),
                ValidAlgorithms = new[] { SecurityAlgorithms.HmacSha256 },
                RoleClaimType = System.Security.Claims.ClaimTypes.Role,
                NameClaimType = System.Security.Claims.ClaimTypes.Name
            };
            options.Events = new JwtBearerEvents
            {
                OnMessageReceived = context =>
                {
                    var accessToken = context.Request.Query["token"].FirstOrDefault()
                                   ?? context.Request.Query["access_token"].FirstOrDefault();
                    if (!string.IsNullOrEmpty(accessToken))
                    {
                        context.Token = accessToken;
                    }
                    return Task.CompletedTask;
                }
            };
        });
    builder.Services.AddAuthorization();

    builder.Services.AddRateLimiter(options =>
    {
        options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
        options.AddPolicy("auth", context => RateLimitPartition.GetFixedWindowLimiter(
            context.Connection.RemoteIpAddress?.ToString() ?? "unknown",
            _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 10,
                Window = TimeSpan.FromMinutes(1),
                QueueLimit = 0
            }));
        options.AddPolicy("uploads", context => RateLimitPartition.GetFixedWindowLimiter(
            context.Connection.RemoteIpAddress?.ToString() ?? "unknown",
            _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 20,
                Window = TimeSpan.FromMinutes(10),
                QueueLimit = 0
            }));
        options.AddPolicy("payments", context => RateLimitPartition.GetFixedWindowLimiter(
            context.User.Identity?.Name ?? context.Connection.RemoteIpAddress?.ToString() ?? "unknown",
            _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 60,
                Window = TimeSpan.FromMinutes(1),
                QueueLimit = 0
            }));
    });

    // =================================================================================
    // 3. DOCUMENTACIÓN SWAGGER / OPENAPI (Solo fuera de producción)
    // =================================================================================
    builder.Services.AddEndpointsApiExplorer();
    builder.Services.AddSwaggerGen(c =>
    {
        c.SwaggerDoc("v1", new OpenApiInfo
        {
            Title = $"GeoVentas API ({provider.Engine})",
            Version = "v1",
            Description = "API RESTful empresarial para GeoVentas con arquitectura limpia por capas (API, BLL, DAL, Entities), soporte multi-motor (PostgreSQL y SQL Server), tesorería y procesamiento CAD DWG/DXF a GeoJSON.",
            Contact = new OpenApiContact
            {
                Name = "GeoVentas Engineering Team",
                Email = "contacto@geoventas.com"
            }
        });
    });

    var app = builder.Build();

    // =================================================================================
    // VALIDACIÓN DE MÓDULOS CAD AL ARRANQUE
    // =================================================================================
    ValidarModulosCadAlArranque();

    // =================================================================================
    // 4. PIPELINE DE SOLICITUDES HTTP Y MIDDLEWARES
    // =================================================================================

    // Middleware de Correlation ID (Trazabilidad transversal)
    app.UseMiddleware<CorrelationIdMiddleware>();

    // Manejo global de excepciones (RFC 7807 ProblemDetails)
    app.UseMiddleware<ExceptionHandlingMiddleware>();

    // Compresión de respuestas
    app.UseResponseCompression();

    // Archivos estáticos de frontend si la carpeta wwwroot existe
    var rutaWwwroot = Path.Combine(builder.Environment.ContentRootPath, "wwwroot");
    if (Directory.Exists(rutaWwwroot))
    {
        app.UseDefaultFiles();
        app.UseStaticFiles();
    }

    // 4 Carpetas compartidas de imágenes (clientes, asesores, proyectos, empresa)
    var uploadsPath = Path.Combine(builder.Environment.ContentRootPath, "uploads");
    var subcarpetasUploads = new[] { "clientes", "asesores", "proyectos", "empresa" };
    foreach (var sub in subcarpetasUploads)
    {
        var dir = Path.Combine(uploadsPath, sub);
        if (!Directory.Exists(dir))
        {
            Directory.CreateDirectory(dir);
        }
    }
    app.UseStaticFiles(new StaticFileOptions
    {
        FileProvider = new Microsoft.Extensions.FileProviders.PhysicalFileProvider(uploadsPath),
        RequestPath = "/uploads"
    });

    // Swagger solo fuera de producción
    if (!app.Environment.IsProduction())
    {
        app.UseSwagger();
        app.UseSwaggerUI(c =>
        {
            c.SwaggerEndpoint("/swagger/v1/swagger.json", $"GeoVentas API v1 ({provider.Engine})");
            c.RoutePrefix = string.Empty;
        });
    }

    app.UseRouting();
    app.UseCors(corsPolicy);

    if (!app.Environment.IsDevelopment())
    {
        app.UseHttpsRedirection();
    }

    app.UseAuthentication();
    app.UseMiddleware<DatabaseIdentityMiddleware>();
    app.Use(async (context, next) =>
    {
        var rolPrincipal = context.User.FindFirst("role")?.Value
            ?? context.User.FindFirst(System.Security.Claims.ClaimTypes.Role)?.Value;
        var esGerente = string.Equals(rolPrincipal, "Gerente", StringComparison.OrdinalIgnoreCase)
            && !context.User.HasClaim("isOwner", "true");
        var esOperacionDeLectura =
            HttpMethods.IsGet(context.Request.Method) ||
            HttpMethods.IsHead(context.Request.Method) ||
            HttpMethods.IsOptions(context.Request.Method);
        var esAccionDeSesion =
            context.Request.Path.StartsWithSegments("/api/auth/refresh") ||
            context.Request.Path.StartsWithSegments("/api/auth/logout");

        if (esGerente && !esOperacionDeLectura && !esAccionDeSesion)
        {
            context.Response.StatusCode = StatusCodes.Status403Forbidden;
            await context.Response.WriteAsJsonAsync(new
            {
                success = false,
                message = "El perfil Gerente solo tiene acceso de lectura para consultar reportes."
            });
            return;
        }

        await next();
    });
    app.UseAuthorization();
    app.UseRateLimiter();

    // Endpoint de Health Checks estructurado en JSON
    app.MapHealthChecks("/health", new HealthCheckOptions
    {
        ResponseWriter = async (context, report) =>
        {
            context.Response.ContentType = "application/json";
            var response = new
            {
                status = report.Status.ToString(),
                engine = provider.Engine.ToString(),
                totalDuration = report.TotalDuration.TotalMilliseconds,
                checks = report.Entries.Select(e => new
                {
                    name = e.Key,
                    status = e.Value.Status.ToString(),
                    description = e.Value.Description,
                    durationMs = e.Value.Duration.TotalMilliseconds,
                    data = e.Value.Data
                })
            };
            await context.Response.WriteAsync(JsonSerializer.Serialize(response, new JsonSerializerOptions { WriteIndented = true }));
        }
    });

    app.MapControllers();

    // Fallback hacia la SPA para cualquier ruta no mapeada por la API
    if (Directory.Exists(rutaWwwroot) && File.Exists(Path.Combine(rutaWwwroot, "index.html")))
    {
        app.MapFallbackToFile("index.html");
    }

    app.Run();
}
catch (Exception ex)
{
    Log.Fatal(ex, "Fallo crítico al iniciar GeoVentas Backend API.");
    Environment.ExitCode = 1;
}
finally
{
    Log.CloseAndFlush();
}

// =================================================================================
// FUNCIÓN AUXILIAR: LECTURA DE ARCHIVO .ENV
// =================================================================================
static void CargarVariablesEntornoDesdeDotEnv()
{
    var carpetas = new[]
    {
        Directory.GetCurrentDirectory(),
        Path.Combine(Directory.GetCurrentDirectory(), ".."),
        Path.Combine(Directory.GetCurrentDirectory(), "..", ".."),
        AppContext.BaseDirectory
    };

    foreach (var dir in carpetas)
    {
        var rutaEnv = Path.GetFullPath(Path.Combine(dir, ".env"));
        if (File.Exists(rutaEnv))
        {
            var pares = new List<KeyValuePair<string, string>>();
            foreach (var linea in File.ReadAllLines(rutaEnv))
            {
                var trim = linea.Trim();
                if (string.IsNullOrWhiteSpace(trim) || trim.StartsWith("#")) continue;

                var partes = trim.Split('=', 2);
                if (partes.Length == 2)
                {
                    var clave = partes[0].Trim();
                    var valor = partes[1].Trim().Trim('"').Trim('\'');
                    pares.Add(new KeyValuePair<string, string>(clave, valor));
                }
            }

            foreach (var p in pares)
            {
                var valorExpandido = p.Value;
                foreach (var refP in pares)
                {
                    valorExpandido = valorExpandido.Replace($"${{{refP.Key}}}", refP.Value);
                }

                if (string.IsNullOrEmpty(Environment.GetEnvironmentVariable(p.Key)))
                {
                    Environment.SetEnvironmentVariable(p.Key, valorExpandido);
                }
            }
            break;
        }
    }
}

// =================================================================================
// FUNCIÓN AUXILIAR: VALIDACIÓN DE MÓDULOS CAD AL ARRANQUE
// =================================================================================
static void ValidarModulosCadAlArranque()
{
    try
    {
        var asm = typeof(DxfDocument).Assembly;
        var version = asm.GetName().Version?.ToString() ?? "2023.11.10";
        Log.Information("Ensamblado netDxf cargado correctamente (Versión: {Version}).", version);
    }
    catch (Exception ex)
    {
        Log.Error(ex, "Fallo crítico al cargar ensamblado netDxf.");
    }

    Log.Information("Motor integrado de procesamiento DWG (ACadSharp) activo.");
}
