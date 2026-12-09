using System.Text.Json;
using AppTerrenos.BLL.Services;
using AppTerrenos.Entities.DTOs;
using netDxf;
using netDxf.Entities;
using netDxf.Tables;
using netDxf.Units;
using Xunit;

namespace AppTerrenos.Tests;

public class IntegridadPlanosTests
{
    private static ResultadoProcesamientoPlanoDto Leer(Polyline2D poly)
    {
        var ruta = Path.Combine(Path.GetTempPath(), $"auditoria_{Guid.NewGuid():N}.dxf");
        try
        {
            var doc = new DxfDocument();
            doc.DrawingVariables.InsUnits = DrawingUnits.Meters;
            doc.Layers.Add(new Layer("MANZANAS")); doc.Layers.Add(new Layer("VIAS"));
            poly.Layer = new Layer("LOTES");
            doc.Entities.Add(poly);
            doc.Save(ruta);
            return new LectorDxfService().LeerPlanoDxf(ruta, "auditoria", new ProcesarPlanoRequestDto
            { CapaLotes = "LOTES", CapaManzanas = "MANZANAS", CapaVias = "VIAS" });
        }
        finally { if (File.Exists(ruta)) File.Delete(ruta); }
    }

    [Fact]
    public void ConservaLos80VerticesDelArchivo()
    {
        var pts = Enumerable.Range(0, 80).Select(i => new Vector2(100 + 20 * Math.Cos(i * Math.PI / 40), 100 + 20 * Math.Sin(i * Math.PI / 40)));
        Assert.Equal(80, Assert.Single(Leer(new Polyline2D(pts, true)).Lotes).Vertices.Count);
    }

    [Fact]
    public void NoConviertePolilineaAbiertaEnLote()
    {
        var poly = new Polyline2D(new[] { new Vector2(0, 0), new Vector2(10, 0), new Vector2(10, 10) }, false);
        Assert.Empty(Leer(poly).Lotes);
    }

    [Fact]
    public void ConservaAreaDeSemicirculoConBulge()
    {
        var poly = new Polyline2D(new[] { new Vector2(0, 0), new Vector2(10, 0), new Vector2(10, 10), new Vector2(0, 10) }, true);
        poly.Vertexes[0].Bulge = 1;
        var areaEsperada = 100 + Math.PI * 25 / 2;
        Assert.Equal(areaEsperada, Assert.Single(Leer(poly).Lotes).AreaM2, 2);
    }

    [Fact]
    public void ContratoGuardarConservaCentroideEnviadoPorModal()
    {
        var json = "{\"numero\":\"1\",\"manzanaNombre\":\"Mz. A\",\"areaM2\":100,\"centroideX\":280100.125,\"centroideY\":8660100.375}";
        var dto = JsonSerializer.Deserialize<ImportarLoteItemDto>(json, new JsonSerializerOptions(JsonSerializerDefaults.Web))!;
        Assert.Equal(280100.125, (double)dto.CoordX);
    }
}
