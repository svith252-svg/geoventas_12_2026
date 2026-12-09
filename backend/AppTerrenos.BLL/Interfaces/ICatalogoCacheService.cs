namespace AppTerrenos.BLL.Interfaces;

public interface ICatalogoCacheService
{
    IReadOnlyList<string> ObtenerMetodosPago();
    IReadOnlyList<string> ObtenerEstadosLote();
    IReadOnlyList<string> ObtenerMonedas();
    bool EsMetodoPagoValido(string metodoPago);
}
