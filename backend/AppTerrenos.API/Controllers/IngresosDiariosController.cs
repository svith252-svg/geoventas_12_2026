using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using AppTerrenos.BLL.Exceptions;
using AppTerrenos.BLL.Interfaces;
using AppTerrenos.Entities.Common;
using AppTerrenos.Entities.DTOs;

namespace AppTerrenos.API.Controllers;

[ApiController]
[Authorize(Roles = "Owner,Propietario,Administrador,Gerente,Cajero")]
[Route("api/v1/ingresos-diarios")]
[Route("api/ingresos-diarios")] // Ruta de compatibilidad hacia atrás
[Produces("application/json")]
public class IngresosDiariosController : ControllerBase
{
    private readonly IIngresoDiarioService _ingresoService;
    private readonly ILogger<IngresosDiariosController> _logger;

    public IngresosDiariosController(
        IIngresoDiarioService ingresoService,
        ILogger<IngresosDiariosController> logger)
    {
        _ingresoService = ingresoService;
        _logger = logger;
    }

    /// <summary>
    /// Registra un nuevo ingreso diario de tesorería (Ventas, reservas o cuotas).
    /// </summary>
    [HttpPost]
    [ProducesResponseType(typeof(ApiResponse<IngresoDiarioResponseDto>), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status422UnprocessableEntity)]
    public async Task<IActionResult> Crear([FromBody] IngresoDiarioRequestDto dto, CancellationToken ct)
    {
        if (!ModelState.IsValid)
        {
            return ValidationProblem(ModelState);
        }

        try
        {
            var usuarioActual = User.Identity?.Name ?? dto.UsuarioRegistro ?? "Usuario Actual";
            var resultado = await _ingresoService.CrearAsync(dto, usuarioActual, ct);

            if (!resultado.Success)
            {
                return Problem(
                    statusCode: StatusCodes.Status422UnprocessableEntity,
                    title: "Error de Validación de Negocio",
                    detail: resultado.Message);
            }

            return CreatedAtAction(
                nameof(ObtenerPorId), 
                new { id = resultado.Data!.Id }, 
                resultado);
        }
        catch (OperacionDuplicadaException ex)
        {
            _logger.LogWarning("Operación duplicada detectada: {Mensaje}", ex.Message);
            return Problem(
                statusCode: StatusCodes.Status409Conflict,
                title: "Conflicto: Número de Operación Duplicado",
                detail: ex.Message);
        }
        catch (CajaCerradaException ex)
        {
            _logger.LogWarning("Intento de ingreso en caja cerrada: {Mensaje}", ex.Message);
            return Problem(
                statusCode: StatusCodes.Status422UnprocessableEntity,
                title: "Caja Cerrada",
                detail: ex.Message);
        }
    }

    /// <summary>
    /// Consulta el listado paginado y filtrado de ingresos diarios.
    /// </summary>
    [HttpGet]
    [ProducesResponseType(typeof(ApiResponse<IngresoDiarioPaginadoDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> Listar([FromQuery] IngresoDiarioFiltroDto filtro, CancellationToken ct)
    {
        var respuesta = await _ingresoService.ListarAsync(filtro, ct);
        return Ok(respuesta);
    }

    /// <summary>
    /// Obtiene un ingreso diario específico por su identificador.
    /// </summary>
    [HttpGet("{id:int}")]
    [ProducesResponseType(typeof(ApiResponse<IngresoDiarioResponseDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> ObtenerPorId(int id, CancellationToken ct)
    {
        try
        {
            var respuesta = await _ingresoService.ObtenerPorIdAsync(id, ct);
            return Ok(respuesta);
        }
        catch (EntidadNoEncontradaException ex)
        {
            return Problem(
                statusCode: StatusCodes.Status404NotFound,
                title: "Ingreso No Encontrado",
                detail: ex.Message);
        }
    }

    /// <summary>
    /// Actualiza un ingreso diario existente.
    /// </summary>
    [HttpPut("{id:int}")]
    [ProducesResponseType(typeof(ApiResponse<IngresoDiarioResponseDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status422UnprocessableEntity)]
    public async Task<IActionResult> Actualizar(int id, [FromBody] IngresoDiarioRequestDto dto, CancellationToken ct)
    {
        if (!ModelState.IsValid)
        {
            return ValidationProblem(ModelState);
        }

        try
        {
            var usuarioActual = User.Identity?.Name ?? dto.UsuarioRegistro ?? "Usuario Actual";
            var respuesta = await _ingresoService.ActualizarAsync(id, dto, usuarioActual, ct);

            if (!respuesta.Success)
            {
                return Problem(
                    statusCode: StatusCodes.Status422UnprocessableEntity,
                    title: "Error de Validación",
                    detail: respuesta.Message);
            }

            return Ok(respuesta);
        }
        catch (EntidadNoEncontradaException ex)
        {
            return Problem(
                statusCode: StatusCodes.Status404NotFound,
                title: "Ingreso No Encontrado",
                detail: ex.Message);
        }
        catch (OperacionDuplicadaException ex)
        {
            return Problem(
                statusCode: StatusCodes.Status409Conflict,
                title: "Conflicto: Número de Operación Duplicado",
                detail: ex.Message);
        }
        catch (CajaCerradaException ex)
        {
            return Problem(
                statusCode: StatusCodes.Status422UnprocessableEntity,
                title: "Caja Cerrada",
                detail: ex.Message);
        }
    }

    /// <summary>
    /// Elimina un ingreso diario de forma lógica manteniendo trazabilidad de auditoría.
    /// </summary>
    [HttpDelete("{id:int}")]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status422UnprocessableEntity)]
    public async Task<IActionResult> Eliminar(int id, [FromBody] EliminarIngresoRequestDto? dto, CancellationToken ct)
    {
        try
        {
            var usuarioActual = User.Identity?.Name ?? dto?.Usuario ?? "Usuario Autorizado";
            var respuesta = await _ingresoService.EliminarAsync(id, usuarioActual, dto?.Motivo, ct);

            if (!respuesta.Success)
            {
                return Problem(
                    statusCode: StatusCodes.Status422UnprocessableEntity,
                    title: "No se pudo anular",
                    detail: respuesta.Message);
            }

            return Ok(respuesta);
        }
        catch (EntidadNoEncontradaException ex)
        {
            return Problem(
                statusCode: StatusCodes.Status404NotFound,
                title: "Ingreso No Encontrado",
                detail: ex.Message);
        }
        catch (CajaCerradaException ex)
        {
            return Problem(
                statusCode: StatusCodes.Status422UnprocessableEntity,
                title: "Caja Cerrada",
                detail: ex.Message);
        }
    }

    /// <summary>
    /// Consulta totales acumulados del día, cantidad de registros y desglose por método de pago.
    /// </summary>
    [HttpGet("totales")]
    [ProducesResponseType(typeof(ApiResponse<IngresoDiarioTotalesDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> ObtenerTotales(
        [FromQuery] string? fecha, 
        [FromQuery] string? proyectoId, 
        CancellationToken ct)
    {
        var respuesta = await _ingresoService.ObtenerTotalesAsync(fecha, proyectoId, ct);
        return Ok(respuesta);
    }

    /// <summary>
    /// Exporta el listado filtrado de ingresos a una hoja de cálculo Excel (.xlsx) con fórmulas de suma.
    /// </summary>
    [HttpGet("exportar-excel")]
    [Produces("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")]
    [ProducesResponseType(typeof(FileContentResult), StatusCodes.Status200OK)]
    public async Task<IActionResult> ExportarExcel([FromQuery] IngresoDiarioFiltroDto filtro, CancellationToken ct)
    {
        var archivoBytes = await _ingresoService.ExportarExcelAsync(filtro, ct);
        string nombreArchivo = $"Ingresos_Diarios_{DateTime.Now:yyyyMMdd_HHmmss}.xlsx";
        return File(archivoBytes, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", nombreArchivo);
    }

    /// <summary>
    /// Genera y descarga un informe ejecutivo en PDF de los ingresos diarios filtrados.
    /// </summary>
    [HttpGet("exportar-pdf")]
    [Produces("application/pdf")]
    [ProducesResponseType(typeof(FileContentResult), StatusCodes.Status200OK)]
    public async Task<IActionResult> ExportarPdf([FromQuery] IngresoDiarioFiltroDto filtro, CancellationToken ct)
    {
        var archivoBytes = await _ingresoService.ExportarPdfAsync(filtro, ct);
        string nombreArchivo = $"Reporte_Ingresos_{DateTime.Now:yyyyMMdd_HHmmss}.pdf";
        return File(archivoBytes, "application/pdf", nombreArchivo);
    }
}
