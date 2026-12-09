using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using AppTerrenos.BLL.Interfaces;
using AppTerrenos.Entities.Common;
using AppTerrenos.Entities.DTOs;

namespace AppTerrenos.API.Controllers;

[ApiController]
[Route("api/v1/[controller]")]
[Route("api/[controller]")] // Compatibilidad
[Authorize]
public class PlanosController : ControllerBase
{
    private readonly IPlanoService _planoService;
    private readonly IPlanoBackgroundQueue _queue;
    private readonly ILogger<PlanosController> _logger;

    public PlanosController(
        IPlanoService planoService,
        IPlanoBackgroundQueue queue,
        ILogger<PlanosController> logger)
    {
        _planoService = planoService;
        _queue = queue;
        _logger = logger;
    }

    /// <summary>
    /// Sube uno o varios archivos de planos con validación binaria inmediata (DWG AC10xx, etc.) y encolado seguro.
    /// Protegido con rate limiting y autenticación.
    /// </summary>
    [HttpPost("subir")]
    [RequestSizeLimit(270L * 1024 * 1024)]
    [EnableRateLimiting("uploads")]
    [Consumes("multipart/form-data")]
    [ProducesResponseType(typeof(ApiResponse<List<ArchivoPlanoDto>>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<List<ArchivoPlanoDto>>), StatusCodes.Status202Accepted)]
    [ProducesResponseType(typeof(ApiResponse<List<ArchivoPlanoDto>>), StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> Subir(
        [FromForm] List<IFormFile> archivos, 
        [FromForm] string? proyectoId = null,
        [FromQuery] bool procesarEnBackground = true,
        CancellationToken cancellationToken = default)
    {
        if (archivos == null || archivos.Count == 0)
        {
            return BadRequest(ApiResponse<List<ArchivoPlanoDto>>.Fail("No se adjuntó ningún archivo para subir."));
        }

        if (archivos.Count > 5)
        {
            return StatusCode(StatusCodes.Status413PayloadTooLarge, ApiResponse<List<ArchivoPlanoDto>>.Fail("Solo se permite subir un m?ximo de 5 archivos por operaci?n."));
        }

        if (archivos.Any(a => a.Length > AppTerrenos.BLL.Services.PlanoService.TamanoMaximoBytes))
            return StatusCode(StatusCodes.Status413PayloadTooLarge,
                ApiResponse<List<ArchivoPlanoDto>>.Fail("Cada archivo puede tener como máximo 50 MB."));

        var usuarioSubio = User.Identity?.Name 
                        ?? User.FindFirstValue(ClaimTypes.Email) 
                        ?? User.FindFirstValue(ClaimTypes.NameIdentifier) 
                        ?? "UsuarioAutenticado";

        var resultados = new List<ArchivoPlanoDto>();
        var errores = new List<string>();

        foreach (var file in archivos)
        {
            if (file.Length == 0)
            {
                errores.Add($"El archivo '{file.FileName}' está vacío.");
                continue;
            }

            await using var stream = file.OpenReadStream();
            var res = await _planoService.SubirArchivoAsync(stream, file.FileName, file.Length, usuarioSubio, proyectoId);
            if (res.Success && res.Data != null)
            {
                resultados.Add(res.Data);

                if (procesarEnBackground)
                {
                    await _queue.EnqueueAsync(new PlanoBackgroundJob(res.Data.Id, new ProcesarPlanoRequestDto()), cancellationToken);
                    _logger.LogInformation("Archivo {ArchivoId} ({FileName}) encolado para procesamiento seguro.", res.Data.Id, file.FileName);
                }
            }
            else
            {
                errores.Add($"{file.FileName}: {res.Message}");
            }
        }

        if (resultados.Count == 0 && errores.Count > 0)
        {
            var error = string.Join("; ", errores);
            var code = error.Contains("extension", StringComparison.OrdinalIgnoreCase) || error.Contains("extensi?n", StringComparison.OrdinalIgnoreCase)
                ? StatusCodes.Status415UnsupportedMediaType
                : error.Contains("firma", StringComparison.OrdinalIgnoreCase) || error.Contains("valido", StringComparison.OrdinalIgnoreCase) || error.Contains("v?lido", StringComparison.OrdinalIgnoreCase) || error.Contains("da?ado", StringComparison.OrdinalIgnoreCase)
                    ? StatusCodes.Status422UnprocessableEntity : StatusCodes.Status400BadRequest;
            return StatusCode(code, ApiResponse<List<ArchivoPlanoDto>>.Fail(error, errores));
        }

        var mensajeFinal = errores.Count > 0
            ? $"Se subieron {resultados.Count} archivo(s). Advertencias: {string.Join("; ", errores)}"
            : (procesarEnBackground 
                ? "Archivos subidos exitosamente y encolados para procesamiento en segundo plano."
                : "Archivos recibidos y validados exitosamente.");

        if (procesarEnBackground)
        {
            return Accepted(ApiResponse<List<ArchivoPlanoDto>>.Ok(resultados, mensajeFinal));
        }

        return Ok(ApiResponse<List<ArchivoPlanoDto>>.Ok(resultados, mensajeFinal));
    }

    [HttpGet]
    public async Task<IActionResult> ListarPorProyecto([FromQuery] string proyectoId)
    {
        var respuesta = await _planoService.ListarPorProyectoAsync(proyectoId);
        return respuesta.Success ? Ok(respuesta) : BadRequest(respuesta);
    }

    [HttpGet("{id}/contenido")]
    public async Task<IActionResult> DescargarOriginal(string id)
    {
        var contenido = await _planoService.AbrirContenidoAsync(id);
        if (contenido == null) return NotFound(ApiResponse<string>.Fail("El archivo original no está disponible."));
        return File(contenido.Archivo, contenido.Tipo, contenido.Nombre, enableRangeProcessing: true);
    }

    /// <summary>
    /// Inicia el procesamiento y lectura vectorial de un archivo subido.
    /// </summary>
    [HttpPost("{id}/procesar")]
    [ProducesResponseType(typeof(ApiResponse<ResultadoProcesamientoPlanoDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<ResultadoProcesamientoPlanoDto>), StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> Procesar(
        string id, 
        [FromBody] ProcesarPlanoRequestDto? request, 
        CancellationToken cancellationToken)
    {
        var req = request ?? new ProcesarPlanoRequestDto();
        var respuesta = await _planoService.ProcesarPlanoAsync(id, req, cancellationToken);
        if (!respuesta.Success)
        {
            return BadRequest(respuesta);
        }
        return Ok(respuesta);
    }

    /// <summary>
    /// Encola el procesamiento del plano para ejecución en segundo plano (BackgroundService).
    /// </summary>
    [HttpPost("{id}/procesar-background")]
    [ProducesResponseType(typeof(ApiResponse<string>), StatusCodes.Status202Accepted)]
    public async Task<IActionResult> ProcesarBackground(
        string id, 
        [FromBody] ProcesarPlanoRequestDto? request, 
        CancellationToken cancellationToken)
    {
        var req = request ?? new ProcesarPlanoRequestDto();
        await _queue.EnqueueAsync(new PlanoBackgroundJob(id, req), cancellationToken);

        return Accepted(ApiResponse<string>.Ok(id, "El plano ha sido encolado para procesamiento en segundo plano."));
    }

    /// <summary>
    /// Consulta el estado actual del procesamiento de un archivo (Pendiente, Procesando, Completado, Error).
    /// </summary>
    [HttpGet("{id}/estado")]
    [ProducesResponseType(typeof(ApiResponse<EstadoProcesamientoPlanoDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<EstadoProcesamientoPlanoDto>), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> ObtenerEstado(string id)
    {
        var respuesta = await _planoService.ObtenerEstadoAsync(id);
        if (!respuesta.Success)
        {
            return NotFound(respuesta);
        }
        return Ok(respuesta);
    }

    /// <summary>
    /// Obtiene las geometrías extraídas en formato GeoJSON RFC 7946 (Polígonos de Manzanas y Lotes, UTM Zona 17S).
    /// </summary>
    [HttpGet("{id}/geojson")]
    [ProducesResponseType(typeof(ApiResponse<GeoJsonFeatureCollectionDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<GeoJsonFeatureCollectionDto>), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> ObtenerGeoJson(string id)
    {
        var respuesta = await _planoService.ObtenerGeoJsonAsync(id);
        if (!respuesta.Success)
        {
            return NotFound(respuesta);
        }
        return Ok(respuesta);
    }

    /// <summary>
    /// Confirma y guarda transaccionalmente (ACID) las manzanas y lotes en la base de datos.
    /// Operación de impacto restringida a Administradores, Gerentes y Asesores Principales.
    /// </summary>
    [HttpPost("{id}/guardar")]
    [Authorize(Roles = "Owner,Propietario,Administrador,Gerente,Asesor Principal")]
    [ProducesResponseType(typeof(ApiResponse<ResultadoImportacionFinalDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<ResultadoImportacionFinalDto>), StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> Guardar(string id, [FromBody] ConfirmarImportacionRequestDto request)
    {
        if (request == null)
        {
            return BadRequest(ApiResponse<ResultadoImportacionFinalDto>.Fail("Datos de importación inválidos."));
        }

        var respuesta = await _planoService.ConfirmarImportacionAsync(id, request);
        if (!respuesta.Success)
        {
            return BadRequest(respuesta);
        }
        return Ok(respuesta);
    }

    /// <summary>
    /// Obtiene los metadatos de un archivo de plano por su ID.
    /// </summary>
    [HttpGet("{id}")]
    [ProducesResponseType(typeof(ApiResponse<ArchivoPlanoDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<ArchivoPlanoDto>), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> ObtenerPorId(string id)
    {
        var respuesta = await _planoService.ObtenerArchivoAsync(id);
        if (!respuesta.Success)
        {
            return NotFound(respuesta);
        }
        return Ok(respuesta);
    }
}
