using System.Text.RegularExpressions;
using AppTerrenos.Entities.DTOs;
using ProjNet.CoordinateSystems;
using ProjNet.CoordinateSystems.Transformations;

namespace AppTerrenos.BLL.Services;

public static class CoordenadasPlano
{
    public static string UtmPara(double longitud, double latitud)
    {
        if (!double.IsFinite(longitud) || !double.IsFinite(latitud) || longitud < -180 || longitud > 180 || latitud < -80 || latitud > 84)
            throw new InvalidDataException("Coordenadas geográficas fuera del rango UTM admitido.");
        var zona = Math.Clamp((int)Math.Floor((longitud + 180) / 6) + 1, 1, 60);
        return $"UTM_{zona}{(latitud < 0 ? "S" : "N")}";
    }

    public static MathTransform? Transformacion(string sistema, bool aGeografico)
    {
        var match = Regex.Match(sistema, @"^UTM_(\d{1,2})([NS])$", RegexOptions.IgnoreCase);
        if (!match.Success) return null;
        var zona = int.Parse(match.Groups[1].Value);
        if (zona < 1 || zona > 60) throw new InvalidDataException("Zona UTM inválida.");
        var utm = ProjectedCoordinateSystem.WGS84_UTM(zona, match.Groups[2].Value.Equals("N", StringComparison.OrdinalIgnoreCase));
        return new CoordinateTransformationFactory().CreateFromCoordinateSystems(
            aGeografico ? utm : GeographicCoordinateSystem.WGS84,
            aGeografico ? GeographicCoordinateSystem.WGS84 : utm).MathTransform;
    }

    public static Punto2DDto Proyectar(Punto2DDto punto, MathTransform transformacion)
    {
        var p = transformacion.Transform(punto.X, punto.Y);
        if (!double.IsFinite(p.x) || !double.IsFinite(p.y)) throw new InvalidDataException("No se pudo transformar la coordenada.");
        return new Punto2DDto { X = p.x, Y = p.y, Z = punto.Z, Bulge = punto.Bulge };
    }
}
