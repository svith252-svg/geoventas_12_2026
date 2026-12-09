using System.Text.Json;
using Microsoft.AspNetCore.Mvc;
using AppTerrenos.BLL.Exceptions;

namespace AppTerrenos.API.Middlewares;

public class ExceptionHandlingMiddleware
{
    private readonly RequestDelegate _next;
    private readonly ILogger<ExceptionHandlingMiddleware> _logger;
    private readonly IHostEnvironment _env;

    public ExceptionHandlingMiddleware(
        RequestDelegate next,
        ILogger<ExceptionHandlingMiddleware> logger,
        IHostEnvironment env)
    {
        _next = next;
        _logger = logger;
        _env = env;
    }

    public async Task InvokeAsync(HttpContext context)
    {
        try
        {
            await _next(context);
        }
        catch (Exception ex)
        {
            await HandleExceptionAsync(context, ex);
        }
    }

    private async Task HandleExceptionAsync(HttpContext context, Exception exception)
    {
        string correlationId = context.Items["CorrelationId"]?.ToString() 
            ?? context.TraceIdentifier;

        _logger.LogError(exception, "[ERROR GLOBAL] Ocurrió una excepción no controlada. CorrelationId: {CorrelationId}", correlationId);

        var (statusCode, title, detail) = exception switch
        {
            Microsoft.Data.SqlClient.SqlException sqlEx when sqlEx.Number is 2601 or 2627 => (
                StatusCodes.Status409Conflict, "Registro duplicado", "La operacion ya existe para esta empresa."
            ),
            Microsoft.Data.SqlClient.SqlException sqlEx when sqlEx.Number >= 51000 && sqlEx.Number < 52000 => (
                StatusCodes.Status422UnprocessableEntity, "Operacion no permitida", sqlEx.Message
            ),
            UnauthorizedAccessException => (
                StatusCodes.Status401Unauthorized, "Sesion invalida", "Inicie sesion nuevamente para asociar la empresa."
            ),
            OperacionDuplicadaException dupEx => (
                StatusCodes.Status409Conflict,
                "Conflicto de Operación Duplicada",
                dupEx.Message
            ),
            CajaCerradaException cajaEx => (
                StatusCodes.Status422UnprocessableEntity,
                "Operación No Permitida - Caja Cerrada",
                cajaEx.Message
            ),
            EntidadNoEncontradaException notFoundEx => (
                StatusCodes.Status404NotFound,
                "Recurso No Encontrado",
                notFoundEx.Message
            ),
            ReglaNegocioException bizEx => (
                StatusCodes.Status422UnprocessableEntity,
                "Violación de Regla de Negocio",
                bizEx.Message
            ),
            ArgumentException argEx => (
                StatusCodes.Status400BadRequest,
                "Solicitud Inválida",
                argEx.Message
            ),
            _ => (
                StatusCodes.Status500InternalServerError,
                "Error Interno del Servidor",
                _env.IsDevelopment() ? exception.ToString() : "Ha ocurrido un error interno al procesar su solicitud. Por favor contacte con soporte técnico."
            )
        };

        var problemDetails = new ProblemDetails
        {
            Status = statusCode,
            Title = title,
            Detail = detail,
            Instance = context.Request.Path,
            Type = $"https://httpstatuses.com/{statusCode}"
        };

        problemDetails.Extensions["correlationId"] = correlationId;
        problemDetails.Extensions["timestamp"] = DateTime.UtcNow;

        context.Response.StatusCode = statusCode;
        context.Response.ContentType = "application/problem+json";

        var json = JsonSerializer.Serialize(problemDetails, new JsonSerializerOptions
        {
            PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
            WriteIndented = true
        });

        await context.Response.WriteAsync(json);
    }
}
