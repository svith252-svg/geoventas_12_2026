using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using AppTerrenos.BLL.Interfaces;

namespace AppTerrenos.BLL.Services;

/// <summary>
/// Servicio en segundo plano para procesar planos CAD sin bloquear la petición HTTP
/// </summary>
public class PlanoBackgroundProcessorService : BackgroundService
{
    private readonly IPlanoBackgroundQueue _queue;
    private readonly IServiceScopeFactory _scopeFactory;
    private readonly ILogger<PlanoBackgroundProcessorService> _logger;

    public PlanoBackgroundProcessorService(
        IPlanoBackgroundQueue queue,
        IServiceScopeFactory scopeFactory,
        ILogger<PlanoBackgroundProcessorService> logger)
    {
        _queue = queue;
        _scopeFactory = scopeFactory;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        _logger.LogInformation("[CAD BackgroundService] Servicio de procesamiento de planos CAD en segundo plano iniciado.");

        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                var job = await _queue.DequeueAsync(stoppingToken);

                _logger.LogInformation("[CAD BackgroundService] Procesando plano en background: ArchivoId={ArchivoId}", job.ArchivoId);

                using var scope = _scopeFactory.CreateScope();
                var planoService = scope.ServiceProvider.GetRequiredService<IPlanoService>();

                var respuesta = await planoService.ProcesarPlanoAsync(job.ArchivoId, job.Request, stoppingToken);

                if (respuesta.Success)
                {
                    _logger.LogInformation("[CAD BackgroundService] Plano {ArchivoId} procesado exitosamente en background.", job.ArchivoId);
                }
                else
                {
                    _logger.LogWarning("[CAD BackgroundService] Plano {ArchivoId} procesado con advertencia/error: {Message}", job.ArchivoId, respuesta.Message);
                }
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "[CAD BackgroundService] Error no controlado durante el procesamiento en segundo plano.");
            }
        }

        _logger.LogInformation("[CAD BackgroundService] Servicio de procesamiento detenido.");
    }
}
