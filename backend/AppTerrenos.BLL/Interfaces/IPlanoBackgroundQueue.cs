using AppTerrenos.Entities.DTOs;

namespace AppTerrenos.BLL.Interfaces;

public record PlanoBackgroundJob(string ArchivoId, ProcesarPlanoRequestDto Request);

public interface IPlanoBackgroundQueue
{
    ValueTask EnqueueAsync(PlanoBackgroundJob job, CancellationToken ct = default);
    ValueTask<PlanoBackgroundJob> DequeueAsync(CancellationToken ct = default);
}
