using Microsoft.Extensions.Caching.Memory;
using AppTerrenos.BLL.Interfaces;

namespace AppTerrenos.BLL.Services;

public class CatalogoCacheService : ICatalogoCacheService
{
    private readonly IMemoryCache _cache;
    private static readonly TimeSpan CacheDuration = TimeSpan.FromHours(12);

    private const string KeyMetodosPago = "CATALOGO_METODOS_PAGO";
    private const string KeyEstadosLote = "CATALOGO_ESTADOS_LOTE";
    private const string KeyMonedas = "CATALOGO_MONEDAS";

    private static readonly string[] MetodosDefault = 
    [
        "Efectivo", 
        "Transferencia", 
        "Yape", 
        "Plin", 
        "Tarjeta", 
        "Depósito",
        "Depósito Bancario"
    ];

    private static readonly string[] EstadosLoteDefault = 
    [
        "Disponible", 
        "Reservado", 
        "En Financiamiento",
        "Vendido", 
        "Liberado",
        "Bloqueado"
    ];

    private static readonly string[] MonedasDefault = 
    [
        "PEN", 
        "USD"
    ];

    public CatalogoCacheService(IMemoryCache cache)
    {
        _cache = cache;
    }

    public IReadOnlyList<string> ObtenerMetodosPago()
    {
        return _cache.GetOrCreate(KeyMetodosPago, entry =>
        {
            entry.AbsoluteExpirationRelativeToNow = CacheDuration;
            return MetodosDefault;
        }) ?? MetodosDefault;
    }

    public IReadOnlyList<string> ObtenerEstadosLote()
    {
        return _cache.GetOrCreate(KeyEstadosLote, entry =>
        {
            entry.AbsoluteExpirationRelativeToNow = CacheDuration;
            return EstadosLoteDefault;
        }) ?? EstadosLoteDefault;
    }

    public IReadOnlyList<string> ObtenerMonedas()
    {
        return _cache.GetOrCreate(KeyMonedas, entry =>
        {
            entry.AbsoluteExpirationRelativeToNow = CacheDuration;
            return MonedasDefault;
        }) ?? MonedasDefault;
    }

    public bool EsMetodoPagoValido(string metodoPago)
    {
        if (string.IsNullOrWhiteSpace(metodoPago)) return false;
        var validos = ObtenerMetodosPago();
        return validos.Any(m => m.Equals(metodoPago.Trim(), StringComparison.OrdinalIgnoreCase) ||
                                metodoPago.Contains(m, StringComparison.OrdinalIgnoreCase));
    }
}
