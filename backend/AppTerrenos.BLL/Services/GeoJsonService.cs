using AppTerrenos.BLL.Interfaces;
using AppTerrenos.Entities.DTOs;

namespace AppTerrenos.BLL.Services;

public class GeoJsonService : IGeoJsonService
{
    // Parámetros WGS84 para UTM Zona 17S (Perú)
    private const double SemiMajorAxis = 6378137.0; // a
    private const double Flattening = 1.0 / 298.257223563; // f
    private const double ScaleFactor = 0.9996; // k0
    private const double FalseEasting = 500000.0;
    private const double FalseNorthing = 10000000.0; // Hemisferio Sur
    private const double CentralMeridianRad = -81.0 * Math.PI / 180.0; // Zona 17 (-81° W)

    public GeoJsonFeatureCollectionDto ConvertirResultadoAGeoJson(ResultadoProcesamientoPlanoDto resultado)
    {
        var collection = new GeoJsonFeatureCollectionDto
        {
            Type = "FeatureCollection",
            Properties = new Dictionary<string, object>
            {
                ["archivoId"] = resultado.ArchivoId,
                ["sistemaCoordenadas"] = resultado.SistemaCoordenadas,
                ["totalManzanas"] = resultado.TotalManzanas,
                ["totalLotes"] = resultado.TotalLotes,
                ["areaTotalM2"] = resultado.AreaTotalM2,
                ["unidadDibujo"] = resultado.UnidadDibujo
            }
        };

        var transformacion = CoordenadasPlano.Transformacion(resultado.SistemaCoordenadas, true);
        collection.Properties["coordenadasGeograficas"] = transformacion != null;

        // 1. Manzanas
        foreach (var mz in resultado.Manzanas)
        {
            if (mz.Vertices == null || mz.Vertices.Count < 3) continue;

            var coordsAnillo = ConvertirVertices(mz.Vertices, transformacion);

            var feat = new GeoJsonFeatureDto
            {
                Type = "Feature",
                Geometry = new GeoJsonGeometryDto
                {
                    Type = "Polygon",
                    Coordinates = new List<List<List<double>>> { coordsAnillo }
                },
                Properties = new Dictionary<string, object?>
                {
                    ["tipo"] = "Manzana",
                    ["nombre"] = mz.Nombre,
                    ["totalLotes"] = mz.TotalLotes,
                    ["areaM2"] = mz.AreaM2,
                    ["perimetroM"] = mz.PerimetroM,
                    ["centroideX"] = mz.CentroideX,
                    ["centroideY"] = mz.CentroideY
                }
            };

            collection.Features.Add(feat);
        }

        // 2. Lotes
        foreach (var lote in resultado.Lotes)
        {
            if (lote.Vertices == null || lote.Vertices.Count < 3) continue;

            var coordsAnillo = ConvertirVertices(lote.Vertices, transformacion);

            var anillos = new List<List<List<double>>> { coordsAnillo };
            anillos.AddRange(lote.Huecos.Select(h => ConvertirVertices(h, transformacion)));
            var partes = lote.Partes.Select(parte => new[] { parte.Vertices }.Concat(parte.Huecos)
                .Select(ring => ConvertirVertices(ring, transformacion)).ToList()).ToList();
            var feat = new GeoJsonFeatureDto
            {
                Type = "Feature",
                Geometry = new GeoJsonGeometryDto
                {
                    Type = partes.Count > 0 ? "MultiPolygon" : "Polygon",
                    Coordinates = partes.Count > 0 ? partes : anillos
                },
                Properties = new Dictionary<string, object?>
                {
                    ["tipo"] = "Lote",
                    ["numero"] = lote.Numero,
                    ["manzana"] = lote.ManzanaNombre,
                    ["estado"] = lote.Estado,
                    ["areaM2"] = lote.AreaM2,
                    ["perimetroM"] = lote.PerimetroM,
                    ["precioSoles"] = lote.PrecioSoles,
                    ["centroideX"] = lote.CentroideX,
                    ["centroideY"] = lote.CentroideY
                }
            };

            collection.Features.Add(feat);
        }

        // 3. Vías
        foreach (var via in resultado.Vias)
        {
            if (via.Puntos == null || via.Puntos.Count < 2) continue;

            var lineCoords = ConvertirVertices(via.Puntos, transformacion, false);

            var feat = new GeoJsonFeatureDto
            {
                Type = "Feature",
                Geometry = new GeoJsonGeometryDto
                {
                    Type = "LineString",
                    Coordinates = lineCoords
                },
                Properties = new Dictionary<string, object?>
                {
                    ["tipo"] = "Via",
                    ["nombre"] = via.Nombre
                }
            };

            collection.Features.Add(feat);
        }

        return collection;
    }

    private static List<List<double>> ConvertirVertices(List<Punto2DDto> vertices, ProjNet.CoordinateSystems.Transformations.MathTransform? transformacion, bool cerrar = true)
    {
        var lista = vertices.Select(v =>
        {
            var p = transformacion == null ? v : CoordenadasPlano.Proyectar(v, transformacion);
            return new List<double> { p.X, p.Y, p.Z };
        }).ToList();
        if (cerrar && lista.Count > 0 && (lista[0][0] != lista[^1][0] || lista[0][1] != lista[^1][1]))
            lista.Add(new List<double>(lista[0]));
        return lista;
    }

    /// <summary>
    /// Convierte coordenadas UTM Zona 17S (WGS84) a Latitud/Longitud (EPSG:4326)
    /// </summary>
    public static (double Latitude, double Longitude) Utm17SToLatLon(double easting, double northing)
    {
        double e2 = 2 * Flattening - Flattening * Flattening;
        double ePrime2 = e2 / (1.0 - e2);

        double x = easting - FalseEasting;
        double y = northing - FalseNorthing; // Hemisferio Sur

        double m = y / ScaleFactor;
        double mu = m / (SemiMajorAxis * (1.0 - e2 / 4.0 - 3.0 * e2 * e2 / 64.0 - 5.0 * Math.Pow(e2, 3) / 256.0));

        double e1 = (1.0 - Math.Sqrt(1.0 - e2)) / (1.0 + Math.Sqrt(1.0 - e2));
        double j1 = 3.0 * e1 / 2.0 - 27.0 * Math.Pow(e1, 3) / 32.0;
        double j2 = 21.0 * e1 * e1 / 16.0 - 55.0 * Math.Pow(e1, 4) / 32.0;
        double j3 = 151.0 * Math.Pow(e1, 3) / 96.0;
        double j4 = 1097.0 * Math.Pow(e1, 4) / 512.0;

        double fp = mu + j1 * Math.Sin(2.0 * mu) + j2 * Math.Sin(4.0 * mu) + j3 * Math.Sin(6.0 * mu) + j4 * Math.Sin(8.0 * mu);

        double c1 = ePrime2 * Math.Pow(Math.Cos(fp), 2);
        double t1 = Math.Pow(Math.Tan(fp), 2);
        double r1 = SemiMajorAxis * (1.0 - e2) / Math.Pow(1.0 - e2 * Math.Pow(Math.Sin(fp), 2), 1.5);
        double n1 = SemiMajorAxis / Math.Sqrt(1.0 - e2 * Math.Pow(Math.Sin(fp), 2));

        double d = x / (n1 * ScaleFactor);

        double lat = fp - (n1 * Math.Tan(fp) / r1) * (d * d / 2.0 - (5.0 + 3.0 * t1 + 10.0 * c1 - 4.0 * c1 * c1 - 9.0 * ePrime2) * Math.Pow(d, 4) / 24.0 + (61.0 + 90.0 * t1 + 298.0 * c1 + 45.0 * t1 * t1 - 252.0 * ePrime2 - 3.0 * c1 * c1) * Math.Pow(d, 6) / 720.0);
        double lon = CentralMeridianRad + (d - (1.0 + 2.0 * t1 + c1) * Math.Pow(d, 3) / 6.0 + (5.0 - 2.0 * c1 + 28.0 * t1 - 3.0 * c1 * c1 + 8.0 * ePrime2 + 24.0 * t1 * t1) * Math.Pow(d, 5) / 120.0) / Math.Cos(fp);

        return (lat * 180.0 / Math.PI, lon * 180.0 / Math.PI);
    }
}
