using System.Threading.Channels;
using AppTerrenos.BLL.Interfaces;

namespace AppTerrenos.BLL.Services;

public class PlanoBackgroundQueue : IPlanoBackgroundQueue
{
    private readonly Channel<PlanoBackgroundJob> _channel;

    public PlanoBackgroundQueue()
    {
        var options = new BoundedChannelOptions(100)
        {
            FullMode = BoundedChannelFullMode.Wait
        };
        _channel = Channel.CreateBounded<PlanoBackgroundJob>(options);
    }

    public async ValueTask EnqueueAsync(PlanoBackgroundJob job, CancellationToken ct = default)
    {
        ArgumentNullException.ThrowIfNull(job);
        await _channel.Writer.WriteAsync(job, ct);
    }

    public async ValueTask<PlanoBackgroundJob> DequeueAsync(CancellationToken ct = default)
    {
        return await _channel.Reader.ReadAsync(ct);
    }
}
