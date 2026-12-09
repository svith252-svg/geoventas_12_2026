using AppTerrenos.Entities.DTOs;
using NetTopologySuite.Geometries;

namespace AppTerrenos.BLL.Services;

public static class GeometriaPlano
{
    public static void ValidarPuntos(IEnumerable<Punto2DDto> puntos)
    {
        if (puntos.Any(p => !double.IsFinite(p.X) || !double.IsFinite(p.Y) ||
                            !double.IsFinite(p.Z) || !double.IsFinite(p.Bulge)))
            throw new InvalidDataException("La geometría contiene coordenadas no finitas.");
    }

    public static (List<Punto2DDto> Puntos, double Area, double Perimetro, double Cx, double Cy)
        LeerContorno(List<Punto2DDto> originales, double tolerancia = 0.001)
    {
        ValidarPuntos(originales);
        if (originales.Count < 2) throw new InvalidDataException("El contorno no tiene suficientes vértices.");
        var pts = new List<Punto2DDto>();
        var x0 = originales[0].X;
        var y0 = originales[0].Y;
        double area = 0, momentoX = 0, momentoY = 0, perimetro = 0;
        for (var i = 0; i < originales.Count; i++)
        {
            var a = originales[i]; var b = originales[(i + 1) % originales.Count];
            pts.Add(new Punto2DDto { X = a.X, Y = a.Y, Z = a.Z });
            var ax = a.X - x0; var ay = a.Y - y0;
            var bx = b.X - x0; var by = b.Y - y0;
            var cross = ax * by - bx * ay;
            area += cross / 2;
            momentoX += (ax + bx) * cross / 6;
            momentoY += (ay + by) * cross / 6;
            var dx = bx - ax; var dy = by - ay; var cuerda = Math.Sqrt(dx * dx + dy * dy);
            if (a.Bulge == 0 || cuerda == 0) { perimetro += cuerda; continue; }
            var theta = 4 * Math.Atan(a.Bulge);
            var radio = cuerda * (1 + a.Bulge * a.Bulge) / (4 * Math.Abs(a.Bulge));
            var offset = cuerda * (1 - a.Bulge * a.Bulge) / (4 * a.Bulge);
            var ox = (ax + bx) / 2 - dy / cuerda * offset;
            var oy = (ay + by) / 2 + dx / cuerda * offset;
            var angulo = Math.Atan2(ay - oy, ax - ox);
            var theta2 = theta * theta;
            var diferencia = Math.Abs(theta) < 0.001 ? theta * theta2 * (1.0 / 6 - theta2 / 120 + theta2 * theta2 / 5040) : theta - Math.Sin(theta);
            var segmento = radio * radio * diferencia / 2;
            area += segmento;
            // Use the chord midpoint to avoid cancellation for almost straight segments.
            var desplazamiento = Math.Abs(theta) < 0.001
                ? -cuerda * theta / 20 * (1 + 11 * theta2 / 420)
                : offset - Math.Sign(theta) * 4 * radio * Math.Pow(Math.Sin(theta / 2), 3) / (3 * diferencia);
            momentoX += ((ax + bx) / 2 - dy / cuerda * desplazamiento) * segmento;
            momentoY += ((ay + by) / 2 + dx / cuerda * desplazamiento) * segmento;
            perimetro += radio * Math.Abs(theta);
            var paso = 2 * Math.Acos(Math.Clamp(1 - tolerancia / radio, -1, 1));
            var divisiones = Math.Max(2, (int)Math.Ceiling(Math.Abs(theta) / Math.Max(paso, 1e-8)));
            if (divisiones > 100000) throw new InvalidDataException("El arco excede la precisión de representación permitida.");
            for (var k = 1; k < divisiones; k++)
            {
                var t = angulo + theta * k / divisiones;
                pts.Add(new Punto2DDto { X = x0 + ox + radio * Math.Cos(t), Y = y0 + oy + radio * Math.Sin(t), Z = a.Z });
            }
        }
        if (Math.Abs(area) < 1e-12) throw new InvalidDataException("El contorno tiene área cero.");
        var ring = pts.Select(p => new Coordinate(p.X, p.Y)).ToList();
        if (!ring[0].Equals2D(ring[^1])) ring.Add(ring[0].Copy());
        var polygon = new Polygon(new LinearRing(ring.ToArray()));
        if (!polygon.IsValid) throw new InvalidDataException("El contorno se cruza o no forma un polígono válido.");
        return (pts, Math.Abs(area), perimetro, x0 + momentoX / area, y0 + momentoY / area);
    }
}
