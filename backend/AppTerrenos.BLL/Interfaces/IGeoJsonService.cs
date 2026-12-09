using AppTerrenos.Entities.DTOs;

namespace AppTerrenos.BLL.Interfaces;

public interface IGeoJsonService
{
    GeoJsonFeatureCollectionDto ConvertirResultadoAGeoJson(ResultadoProcesamientoPlanoDto resultado);
}
