using System.Text.Json;
using AppTerrenos.BLL.Services;
using AppTerrenos.Entities.DTOs;
using netDxf;
using netDxf.Entities;
using netDxf.Tables;
using netDxf.Units;
using Xunit;

namespace AppTerrenos.Tests;

public class FormatosPlanoTests
{
    private static T Archivo<T>(string contenido, Func<string, T> leer)
    {
        var ruta = Path.Combine(Path.GetTempPath(), $"plano_prueba_{Guid.NewGuid():N}");
        try { File.WriteAllText(ruta, contenido); return leer(ruta); }
        finally { File.Delete(ruta); }
    }

    [Theory]
    [InlineData(17, -81)] [InlineData(18, -75)] [InlineData(19, -69)]
    public void CadaZonaUtmUsaSuMeridiano(int zona, double meridiano)
    {
        var input = new ResultadoProcesamientoPlanoDto { SistemaCoordenadas = $"UTM_{zona}S", Lotes = new()
        { new() { Vertices = new() { new() { X = 500000, Y = 9000000 }, new() { X = 500010, Y = 9000000 }, new() { X = 500010, Y = 9000010 } } } } };
        var geo = new GeoJsonService().ConvertirResultadoAGeoJson(input);
        var coords = Assert.IsType<List<List<List<double>>>>(Assert.Single(geo.Features).Geometry.Coordinates);
        Assert.Equal(meridiano, coords[0][0][0], 6);
    }

    [Theory]
    [InlineData("Local")][InlineData("UTM (zona y datum sin definir)")]
    public void NoDesplazaCoordenadasSinCrs(string crs)
    {
        var input = new ResultadoProcesamientoPlanoDto { SistemaCoordenadas = crs, Lotes = new()
        { new() { Vertices = new() { new() { X = 280100.123456789, Y = 8660100.987654321 }, new() { X = 280110, Y = 8660100 }, new() { X = 280110, Y = 8660110 } } } } };
        var geo = new GeoJsonService().ConvertirResultadoAGeoJson(input);
        var coords = Assert.IsType<List<List<List<double>>>>(Assert.Single(geo.Features).Geometry.Coordinates);
        Assert.Equal(input.Lotes[0].Vertices[0].X, coords[0][0][0]);
        Assert.Equal(input.Lotes[0].Vertices[0].Y, coords[0][0][1]);
    }

    [Fact]
    public void GeoJsonPreservaHuecoNombrePrecioYEstado()
    {
        const string json = """{"type":"FeatureCollection","crs":{"name":"LOCAL"},"features":[{"type":"Feature","properties":{"numero":"001-A","manzana":"Mz. Z","precio":999.99,"estado":"Reservado","custom":"original"},"geometry":{"type":"Polygon","coordinates":[[[0,0],[10,0],[10,10],[0,10],[0,0]],[[2,2],[4,2],[4,4],[2,4],[2,2]]]}}]}""";
        var result = Archivo(json, p => LectorDatosPlano.GeoJson(p, "test"));
        var lote = Assert.Single(result.Lotes);
        Assert.Equal("001-A", lote.Numero); Assert.Equal("Mz. Z", lote.ManzanaNombre);
        Assert.Equal(96, lote.AreaM2, 6); Assert.Equal(48, lote.PerimetroM, 6);
        Assert.Equal(999.99m, lote.PrecioSoles); Assert.Equal("Reservado", lote.Estado);
        Assert.Single(lote.Huecos); Assert.Equal("original", lote.PropiedadesOriginales!["custom"].GetString());
        Assert.Equal(2, lote.AnillosOriginales!.Count);
        var geo = new GeoJsonService().ConvertirResultadoAGeoJson(result);
        Assert.Equal(2, Assert.IsType<List<List<List<double>>>>(geo.Features[0].Geometry.Coordinates).Count);
    }

    [Fact]
    public void GeoJsonGeograficoSeleccionaZona18YConservaOriginal()
    {
        const string json = """{"type":"Polygon","coordinates":[[[-75,-12],[-74.999,-12],[-74.999,-11.999],[-75,-12]]]}""";
        var result = Archivo(json, p => LectorDatosPlano.GeoJson(p, "test"));
        Assert.Equal("UTM_18S", result.SistemaCoordenadas);
        Assert.Equal(-75, result.Lotes[0].VerticesOriginales![0].X);
        var geo = new GeoJsonService().ConvertirResultadoAGeoJson(result);
        var coords = Assert.IsType<List<List<List<double>>>>(geo.Features[0].Geometry.Coordinates);
        Assert.Equal(-75, coords[0][0][0], 7); Assert.Equal(-12, coords[0][0][1], 7);
    }

    [Fact]
    public void MultiPolygonConservaUnSoloIdentificadorYTodasSusPartes()
    {
        const string json = """{"type":"Feature","crs":{"name":"LOCAL"},"properties":{"numero":"001"},"geometry":{"type":"MultiPolygon","coordinates":[[[[0,0],[10,0],[10,10],[0,10],[0,0]]],[[[20,0],[30,0],[30,10],[20,10],[20,0]]]]}}""";
        var result = Archivo(json, p => LectorDatosPlano.GeoJson(p, "test"));
        var lote = Assert.Single(result.Lotes); Assert.Equal("001", lote.Numero);
        Assert.Equal(2, lote.Partes.Count); Assert.Equal(200, lote.AreaM2); Assert.Equal(15, lote.CentroideX);
        var geo = new GeoJsonService().ConvertirResultadoAGeoJson(result);
        Assert.Equal("MultiPolygon", geo.Features[0].Geometry.Type);
        Assert.Equal(2, Assert.IsType<List<List<List<List<double>>>>>(geo.Features[0].Geometry.Coordinates).Count);
    }

    [Theory]
    [InlineData("""{"type":"Polygon","coordinates":[[[0,0],[1,0],[1,1]]]}""")]
    [InlineData("""{"type":"Point","coordinates":[0,0]}""")]
    [InlineData("""{"type":"Polygon","coordinates":[[[0,0],[1,1],[0,1],[1,0],[0,0]]]}""")]
    public void GeoJsonInvalidoNoSeImportaParcialmente(string json)
        => Assert.Throws<InvalidDataException>(() => Archivo(json, p => LectorDatosPlano.GeoJson(p, "test")));

    [Fact]
    public void KmlLeeSoloPoligonosYConservaHuecos()
    {
        const string xml = """<kml><Document><Placemark><name>001</name><Polygon><outerBoundaryIs><LinearRing><coordinates>-75,-12 -74.999,-12 -74.999,-11.999 -75,-11.999 -75,-12</coordinates></LinearRing></outerBoundaryIs><innerBoundaryIs><LinearRing><coordinates>-74.9998,-11.9998 -74.9997,-11.9998 -74.9997,-11.9997 -74.9998,-11.9997 -74.9998,-11.9998</coordinates></LinearRing></innerBoundaryIs></Polygon></Placemark><Placemark><LineString><coordinates>-75,-12 -74,-12 -74,-11 -75,-12</coordinates></LineString></Placemark></Document></kml>""";
        var result = LectorDatosPlano.Kml(xml, "test");
        Assert.Equal("001", Assert.Single(result.Lotes).Numero); Assert.Single(result.Lotes[0].Huecos);
        Assert.NotEmpty(result.Advertencias);
    }

    [Fact]
    public void CsvXYLocalesPequenasNoSeConviertenEnLongitudLatitud()
    {
        const string csv = "numero;manzana;x;y\n001;Z;0;0\n001;Z;10;0\n001;Z;10;10\n001;Z;0;10\n";
        var result = Archivo(csv, p => LectorDatosPlano.Csv(p, "test"));
        Assert.Equal("Local", result.SistemaCoordenadas); Assert.Equal(100, Assert.Single(result.Lotes).AreaM2);
        Assert.Equal("001", result.Lotes[0].Numero); Assert.Equal(5, result.Lotes[0].CentroideX);
    }

    [Fact]
    public void CsvDecimalesYCadenasEntreComillasSeConservan()
    {
        const string csv = "numero;manzana;area;precio;estado\r\n\"001-A\";\"Mz; Z\";\"123,456789\";\"99,99\";Vendido\r\n";
        var lote = Assert.Single(Archivo(csv, p => LectorDatosPlano.Csv(p, "test")).Lotes);
        Assert.Equal("001-A", lote.Numero); Assert.Equal("Mz; Z", lote.ManzanaNombre);
        Assert.Equal(123.456789, lote.AreaM2); Assert.Equal(99.99m, lote.PrecioSoles); Assert.Equal("Vendido", lote.Estado);
    }

    [Theory]
    [InlineData("numero,manzana,area\n1,A,NO\n")]
    [InlineData("numero,manzana,area\n1,A,100\n1,A,200\n")]
    [InlineData("numero,manzana,x,y\n1,A,0,0\n1,A,1,1\n")]
    public void CsvNoDescartaFilasInvalidasEnSilencio(string csv)
        => Assert.Throws<InvalidDataException>(() => Archivo(csv, p => LectorDatosPlano.Csv(p, "test")));

    [Fact]
    public void DxfConservaRotulosYAreaCalculadaSeparadaDeLaDeclarada()
    {
        var doc = new DxfDocument(); doc.DrawingVariables.InsUnits = DrawingUnits.Meters;
        var mz = new Layer("MANZANAS"); var lotes = new Layer("LOTES"); var textos = new Layer("TEXTOS");
        doc.Entities.Add(new Polyline2D(new[] { new Vector2(0,0), new Vector2(30,0), new Vector2(30,30), new Vector2(0,30) }, true) { Layer = mz });
        doc.Entities.Add(new Text("Mz. Z", new Vector2(20,20), 1) { Layer = textos });
        doc.Entities.Add(new Polyline2D(new[] { new Vector2(1,1), new Vector2(11,1), new Vector2(11,11), new Vector2(1,11) }, true) { Layer = lotes });
        doc.Entities.Add(new Text("001-A", new Vector2(5,5), 1) { Layer = new Layer("NUM_LOTE") });
        doc.Entities.Add(new Text("2 ha", new Vector2(6,6), 1) { Layer = textos });
        var result = LeerCad(doc);
        Assert.Equal("Mz. Z", Assert.Single(result.Manzanas).Nombre);
        var lote = Assert.Single(result.Lotes); Assert.Equal("001-A", lote.Numero);
        Assert.Equal(100, lote.AreaM2); Assert.Equal(20000, lote.AreaDeclaradaM2);
    }

    [Fact]
    public void DxfPrefiereCapaDeLimitesDeManzanaSobreCapaIdentificadora()
    {
        var doc = new DxfDocument(); doc.DrawingVariables.InsUnits = DrawingUnits.Meters;
        var capaIdentificadora = new Layer("MANZANA_ID");
        var capaManzanas = new Layer("MANZANAS");
        var capaLotes = new Layer("LOTES");
        doc.Entities.Add(new Polyline2D(new[]
        {
            new Vector2(100, 100), new Vector2(110, 100),
            new Vector2(110, 110), new Vector2(100, 110),
        }, true) { Layer = capaIdentificadora });
        doc.Entities.Add(new Polyline2D(new[]
        {
            new Vector2(0, 0), new Vector2(30, 0),
            new Vector2(30, 30), new Vector2(0, 30),
        }, true) { Layer = capaManzanas });
        doc.Entities.Add(new Polyline2D(new[]
        {
            new Vector2(1, 1), new Vector2(11, 1),
            new Vector2(11, 11), new Vector2(1, 11),
        }, true) { Layer = capaLotes });

        var result = LeerCad(doc);

        Assert.Equal("MANZANAS", result.CapaManzanasSeleccionada);
        Assert.Equal("Mz. A", Assert.Single(result.Manzanas).Nombre);
        Assert.Equal("Mz. A", Assert.Single(result.Lotes).ManzanaNombre);
    }

    [Fact]
    public void DxfBloqueTransformadoConservaEscalaPosicionYElevacion()
    {
        var doc = new DxfDocument(); doc.DrawingVariables.InsUnits = DrawingUnits.Meters;
        var block = new netDxf.Blocks.Block("parcela");
        block.Entities.Add(new Polyline2D(new[] { new Vector2(0,0), new Vector2(10,0), new Vector2(10,10), new Vector2(0,10) }, true));
        doc.Entities.Add(new Insert(block, new Vector3(280000.125,8660000.25,3)) { Layer = new Layer("LOTES"), Scale = new Vector3(2,2,2) });
        var lote = Assert.Single(LeerCad(doc).Lotes);
        Assert.Equal(400, lote.AreaM2, 6); Assert.Equal(280010.125, lote.CentroideX, 6);
        Assert.All(lote.VerticesOriginales!, p => Assert.Equal(3, p.Z));
    }

    [Fact]
    public void DxfSinUnidadesExigeEscalaSinSuponerLaZona()
    {
        var doc = new DxfDocument(); doc.DrawingVariables.InsUnits = DrawingUnits.Unitless;
        doc.Entities.Add(new Polyline2D(new[] { new Vector2(500000,9000000), new Vector2(500010,9000000), new Vector2(500010,9000010), new Vector2(500000,9000010) }, true) { Layer = new Layer("LOTES") });
        var result = LeerCad(doc); Assert.True(result.RequiereConfirmacionEscala);
        Assert.Contains("sin definir", result.SistemaCoordenadas);
    }

    private static ResultadoProcesamientoPlanoDto LeerCad(DxfDocument doc)
    {
        var ruta = Path.Combine(Path.GetTempPath(), $"cad_prueba_{Guid.NewGuid():N}.dxf");
        try { doc.Save(ruta); return new LectorDxfService().LeerPlanoDxf(ruta,"test",new()); }
        finally { File.Delete(ruta); }
    }
}
