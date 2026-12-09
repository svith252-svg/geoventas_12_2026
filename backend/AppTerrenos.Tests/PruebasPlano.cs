using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using Xunit;
using AppTerrenos.BLL.Services;
using AppTerrenos.Entities.DTOs;
using netDxf;
using netDxf.Entities;
using netDxf.Tables;

namespace AppTerrenos.Tests;

public class PruebasPlano
{
    private readonly LectorDxfService _lectorDxfService;

    public PruebasPlano()
    {
        _lectorDxfService = new LectorDxfService();
    }

    private static void GenerarMuestraValida(string rutaDestino)
    {
        var doc = new DxfDocument();

        var layerMz = new Layer("MANZANAS");
        var layerLotes = new Layer("LOTES");
        var layerTextos = new Layer("TEXTOS");

        doc.Layers.Add(layerMz);
        doc.Layers.Add(layerLotes);
        doc.Layers.Add(layerTextos);

        // Manzana A (280100 a 280200, 8660100 a 8660150) -> 100m x 50m = 5,000 m2
        var mzA_pts = new List<Vector2>
        {
            new(280100, 8660100),
            new(280200, 8660100),
            new(280200, 8660150),
            new(280100, 8660150)
        };
        var polyMzA = new Polyline2D(mzA_pts, isClosed: true) { Layer = layerMz };
        doc.Entities.Add(polyMzA);

        var txtMzA = new Text("Mz. A", new Vector2(280150, 8660125), 2.5) { Layer = layerTextos };
        doc.Entities.Add(txtMzA);

        // 5 Lotes en Manzana A (cada lote 20m x 50m = 1,000 m2)
        for (int i = 0; i < 5; i++)
        {
            double x0 = 280100 + (i * 20);
            double x1 = x0 + 20;
            var lotePts = new List<Vector2>
            {
                new(x0, 8660100),
                new(x1, 8660100),
                new(x1, 8660150),
                new(x0, 8660150)
            };
            var polyLote = new Polyline2D(lotePts, isClosed: true) { Layer = layerLotes };
            doc.Entities.Add(polyLote);

            var txtLote = new Text((i + 1).ToString(), new Vector2(x0 + 10, 8660125), 2.0) { Layer = layerTextos };
            doc.Entities.Add(txtLote);
        }

        // Manzana B (280220 a 280320, 8660100 a 8660150) -> 100m x 50m = 5,000 m2
        var mzB_pts = new List<Vector2>
        {
            new(280220, 8660100),
            new(280320, 8660100),
            new(280320, 8660150),
            new(280220, 8660150)
        };
        var polyMzB = new Polyline2D(mzB_pts, isClosed: true) { Layer = layerMz };
        doc.Entities.Add(polyMzB);

        var txtMzB = new Text("Mz. B", new Vector2(280270, 8660125), 2.5) { Layer = layerTextos };
        doc.Entities.Add(txtMzB);

        // 5 Lotes en Manzana B (cada lote 20m x 50m = 1,000 m2)
        for (int i = 0; i < 5; i++)
        {
            double x0 = 280220 + (i * 20);
            double x1 = x0 + 20;
            var lotePts = new List<Vector2>
            {
                new(x0, 8660100),
                new(x1, 8660100),
                new(x1, 8660150),
                new(x0, 8660150)
            };
            var polyLote = new Polyline2D(lotePts, isClosed: true) { Layer = layerLotes };
            doc.Entities.Add(polyLote);

            var txtLote = new Text((i + 1).ToString(), new Vector2(x0 + 10, 8660125), 2.0) { Layer = layerTextos };
            doc.Entities.Add(txtLote);
        }

        var dir = Path.GetDirectoryName(rutaDestino);
        if (!string.IsNullOrEmpty(dir) && !Directory.Exists(dir))
        {
            Directory.CreateDirectory(dir);
        }

        doc.Save(rutaDestino);
    }

    [Fact]
    public void ValidarFirmaBytes_FormatosValidos_ReconoceCabeceras()
    {
        byte[] dwgBytes = new byte[] { 0x41, 0x43, 0x31, 0x30, 0x31, 0x35 };
        var (validoDwg, _) = PlanoService.ValidarFirmaBinaria(".dwg", dwgBytes);
        Assert.True(validoDwg);

        byte[] dxfBytes = System.Text.Encoding.ASCII.GetBytes("0\r\nSECTION\r\n2\r\nHEADER");
        var (validoDxf, _) = PlanoService.ValidarFirmaBinaria(".dxf", dxfBytes);
        Assert.True(validoDxf);

        byte[] pngBytes = new byte[] { 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A };
        var (validoPng, _) = PlanoService.ValidarFirmaBinaria(".png", pngBytes);
        Assert.True(validoPng);

        byte[] jpegBytes = new byte[] { 0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x10 };
        var (validoJpg, _) = PlanoService.ValidarFirmaBinaria(".jpg", jpegBytes);
        Assert.True(validoJpg);

        byte[] fakeExe = new byte[] { 0x4D, 0x5A, 0x90, 0x00 };
        var (validoExe, mensajeExe) = PlanoService.ValidarFirmaBinaria(".exe", fakeExe);
        Assert.False(validoExe);
        Assert.Contains(".exe", mensajeExe);
    }

    [Fact]
    public void CalculoAreaGauss_PoligonoRectangular_EsExacto()
    {
        var vertices = new List<Punto2DDto>
        {
            new() { X = 0, Y = 0 },
            new() { X = 20, Y = 0 },
            new() { X = 20, Y = 50 },
            new() { X = 0, Y = 50 },
        };

        double area = LectorDxfService.CalcularAreaGauss(vertices);
        double perimetro = LectorDxfService.CalcularPerimetro(vertices, cerrado: true);

        Assert.Equal(1000.0, area, precision: 2);
        Assert.Equal(140.0, perimetro, precision: 2);
    }

    [Fact]
    public void PuntoEnPoligono_RayCasting_DeterminaInclusionCorrecta()
    {
        var poligono = new List<Punto2DDto>
        {
            new() { X = 10, Y = 10 },
            new() { X = 50, Y = 10 },
            new() { X = 50, Y = 50 },
            new() { X = 10, Y = 50 },
        };

        Assert.True(LectorDxfService.EstaContenidoEn(25, 25, poligono));
        Assert.False(LectorDxfService.EstaContenidoEn(5, 5, poligono));
    }

    [Fact]
    public void LectorDxf_PlanoValido2Mz10Lotes_ExtraeGeometriasYTextos()
    {
        string rutaMuestra = Path.Combine(Path.GetTempPath(), $"plano_valido_{Guid.NewGuid():N}.dxf");
        try
        {
            GenerarMuestraValida(rutaMuestra);

            var req = new ProcesarPlanoRequestDto
            {
                CapaManzanas = "MANZANAS",
                CapaLotes = "LOTES",
                CapaTextos = "TEXTOS",
                ToleranciaMetros = 0.05
            };

            var resultado = _lectorDxfService.LeerPlanoDxf(rutaMuestra, "test_archivo_1", req);

            Assert.NotNull(resultado);
            Assert.Equal(2, resultado.TotalManzanas);
            Assert.Contains(resultado.Manzanas, m => m.Nombre.Contains("A", StringComparison.OrdinalIgnoreCase));
            Assert.Contains(resultado.Manzanas, m => m.Nombre.Contains("B", StringComparison.OrdinalIgnoreCase));

            Assert.Equal(10, resultado.TotalLotes);

            Assert.All(resultado.Lotes, l =>
            {
                Assert.True(l.AreaM2 > 900 && l.AreaM2 < 1100, $"Lote {l.Numero} tiene área inesperada: {l.AreaM2}");
                Assert.False(string.IsNullOrEmpty(l.ManzanaNombre), $"Lote {l.Numero} no fue asignado a ninguna manzana");
            });

            Assert.True(resultado.AreaTotalM2 >= 10000);
            Assert.StartsWith("UTM", resultado.SistemaCoordenadas);
        }
        finally
        {
            if (File.Exists(rutaMuestra)) File.Delete(rutaMuestra);
        }
    }

    [Fact]
    public void LectorDxf_PlanoCorrupto_LanzaExcepcionControlada()
    {
        string rutaCorrupto = Path.Combine(Path.GetTempPath(), $"plano_corrupto_{Guid.NewGuid():N}.dxf");
        try
        {
            File.WriteAllText(rutaCorrupto, "CORRUPT_NOT_A_DXF");

            var req = new ProcesarPlanoRequestDto();
            Assert.ThrowsAny<Exception>(() =>
                _lectorDxfService.LeerPlanoDxf(rutaCorrupto, "test_archivo_corrupto", req));
        }
        finally
        {
            if (File.Exists(rutaCorrupto)) File.Delete(rutaCorrupto);
        }
    }

    [Fact]
    public void LectorDxf_PlanoLineasAbiertas_GeneraAdvertenciasSinCerrar()
    {
        // Crear un documento con solo líneas sueltas (sin polígonos cerrados)
        string rutaAbierto = Path.Combine(Path.GetTempPath(), $"plano_abierto_{Guid.NewGuid():N}.dxf");
        try
        {
            var docAbierto = new DxfDocument();
            docAbierto.Entities.Add(new Line(new Vector2(10, 10), new Vector2(50, 10)));
            docAbierto.Entities.Add(new Line(new Vector2(50, 10), new Vector2(50, 30)));
            docAbierto.Save(rutaAbierto);

            var req = new ProcesarPlanoRequestDto();
            var resultado = _lectorDxfService.LeerPlanoDxf(rutaAbierto, "test_archivo_abierto", req);

            Assert.NotNull(resultado);
            Assert.Equal(0, resultado.TotalLotes);
            Assert.True(resultado.Advertencias.Count > 0);
        }
        finally
        {
            if (File.Exists(rutaAbierto)) File.Delete(rutaAbierto);
        }
    }

    [Fact]
    public void CargaEnsamblado_NetDxf_CargaCorrectamenteYVersionValida()
    {
        var asm = typeof(DxfDocument).Assembly;
        Assert.NotNull(asm);
        Assert.Equal("netDxf", asm.GetName().Name);

        // Crear documento en memoria para validar inicialización de estructuras internas
        var doc = new DxfDocument();
        Assert.NotNull(doc);
        Assert.NotNull(doc.DrawingVariables);
    }

    [Fact]
    public async Task ConversorCad_ArchivoDwgInvalido_FallaConLectorIntegrado()
    {
        var conversor = new ConversorCadService();
        var carpetaTemporal = Path.Combine(Path.GetTempPath(), $"dwg_invalido_{Guid.NewGuid():N}");
        Directory.CreateDirectory(carpetaTemporal);
        var archivoDwg = Path.Combine(carpetaTemporal, "invalido.dwg");
        try
        {
            await File.WriteAllTextAsync(archivoDwg, "no es un DWG");
            var ex = await Assert.ThrowsAsync<ProcesamientoDwgException>(() =>
                conversor.ConvertirDwgADxfAsync(archivoDwg, carpetaTemporal));

            Assert.Contains("lector integrado", ex.Message);
            Assert.NotNull(ex.InnerException);
        }
        finally
        {
            if (Directory.Exists(carpetaTemporal)) Directory.Delete(carpetaTemporal, true);
        }
    }

    [Fact]
    public void LectorDxf_ArchivoReal7_88MB_CargaSinExcepcionesYExtraeCapas()
    {
        string rutaBase = AppContext.BaseDirectory;
        // Buscar el archivo real copiado a MuestrasCAD
        string rutaMuestra = Path.GetFullPath(Path.Combine(rutaBase, "..", "..", "..", "..", "MuestrasCAD", "elvis_del_aguila_7_88mb.dxf"));

        if (!File.Exists(rutaMuestra))
        {
            // Fallback a la ubicación de App_Data si existe
            rutaMuestra = Path.GetFullPath(Path.Combine(rutaBase, "..", "..", "..", "..", "AppTerrenos.API", "bin", "Debug", "net8.0", "App_Data", "ArchivosPlanos", "35d20b7aa32f4c63.dxf"));
        }

        if (File.Exists(rutaMuestra))
        {
            var req = new ProcesarPlanoRequestDto
            {
                ToleranciaMetros = 0.05
            };

            var resultado = _lectorDxfService.LeerPlanoDxf(rutaMuestra, "test_elvis_del_aguila", req);

            Assert.NotNull(resultado);
            Assert.NotEmpty(resultado.CapasDisponibles);
            Assert.True(resultado.CapasDisponibles.Count > 0, "El archivo real debe contener capas disponibles.");
            
            // Inspección de lotes
            var agrupados = resultado.Lotes.GroupBy(l => l.ManzanaNombre).Select(g => $"{g.Key}: {g.Count()} lotes (Nums: {string.Join(',', g.Take(5).Select(x => x.Numero))})").ToList();
            Assert.True(resultado.TotalLotes > 0, string.Join(" | ", agrupados));
        }
    }

    [Fact]
    public void LectorDwg_ArchivoReal1_28MB_CargaConACadSharp()
    {
        string rutaBase = AppContext.BaseDirectory;
        string rutaDwg = Path.GetFullPath(Path.Combine(rutaBase, "..", "..", "..", "..", "MuestrasCAD", "elvis_del_aguila_1_28mb.dwg"));
        if (File.Exists(rutaDwg))
        {
            var doc = ACadSharp.IO.DwgReader.Read(rutaDwg);
            Assert.NotNull(doc);
            Assert.NotEmpty(doc.Layers);
            string outDxf = Path.Combine(Path.GetTempPath(), "test_acadsharp_" + Guid.NewGuid().ToString("N") + ".dxf");
            try
            {
                ACadSharp.IO.DxfWriter.Write(outDxf, doc, false);
                Assert.True(File.Exists(outDxf));
                Assert.True(new FileInfo(outDxf).Length > 0);

                var req = new ProcesarPlanoRequestDto { ToleranciaMetros = 0.05 };
                var res = _lectorDxfService.LeerPlanoDxf(outDxf, "test_acadsharp_dwg", req);
                Assert.NotNull(res);
                Assert.NotEmpty(res.CapasDisponibles);
            }
            finally
            {
                if (File.Exists(outDxf)) File.Delete(outDxf);
            }
        }
    }

    [Fact]
    public async Task ConversorCad_ArchivoReal1_28MB_ConvierteDwgADxfExitosamente()
    {
        var conversor = new ConversorCadService();
        string rutaBase = AppContext.BaseDirectory;
        string rutaDwg = Path.GetFullPath(Path.Combine(rutaBase, "..", "..", "..", "..", "MuestrasCAD", "elvis_del_aguila_1_28mb.dwg"));
        if (File.Exists(rutaDwg))
        {
            string dirTemp = Path.Combine(Path.GetTempPath(), "Test_Dwg_" + Guid.NewGuid().ToString("N")[..8]);
            Directory.CreateDirectory(dirTemp);
            try
            {
                var cronometro = System.Diagnostics.Stopwatch.StartNew();
                string dxfSalida = await conversor.ConvertirDwgADxfAsync(rutaDwg, dirTemp);
                var resultadoDxf = _lectorDxfService.LeerPlanoDxf(
                    dxfSalida,
                    "elvis_del_aguila_convertido",
                    new ProcesarPlanoRequestDto { ToleranciaMetros = 0.05 });
                cronometro.Stop();

                Assert.True(File.Exists(dxfSalida), "El DXF convertido debe existir.");
                Assert.True(new FileInfo(dxfSalida).Length > 0, "El DXF convertido no debe estar vacío.");
                Assert.NotEmpty(resultadoDxf.CapasDisponibles);
                Assert.Equal(90, resultadoDxf.TotalLotes);
                Assert.Equal(6, resultadoDxf.TotalManzanas);
                Assert.All(resultadoDxf.Lotes, lote =>
                {
                    Assert.False(string.IsNullOrWhiteSpace(lote.Numero));
                    Assert.False(string.IsNullOrWhiteSpace(lote.ManzanaNombre));
                    Assert.True(lote.AreaM2 > 0);
                });
                Console.WriteLine(
                    $"Lectura integrada DWG: {new FileInfo(rutaDwg).Length / 1024 / 1024d:F2} MB, " +
                    $"{cronometro.Elapsed.TotalSeconds:F2} s, {resultadoDxf.TotalLotes} lotes, " +
                    $"{resultadoDxf.TotalManzanas} manzanas, {resultadoDxf.AreaTotalM2:F2} m², " +
                    $"{resultadoDxf.Advertencias.Count} advertencias.");
            }
            finally
            {
                if (Directory.Exists(dirTemp)) Directory.Delete(dirTemp, true);
            }
        }
    }

    [Fact]
    public void LectorDwg_ArchivoReal1_28MB_LecturaDirecta_Extrae6ManzanasY90Lotes()
    {
        string rutaBase = AppContext.BaseDirectory;
        string rutaDwg = Path.GetFullPath(Path.Combine(rutaBase, "..", "..", "..", "..", "MuestrasCAD", "elvis_del_aguila_1_28mb.dwg"));
        if (File.Exists(rutaDwg))
        {
            var req = new ProcesarPlanoRequestDto { ToleranciaMetros = 0.05 };
            var resultado = _lectorDxfService.LeerPlanoCad(rutaDwg, "test_dwg_directo_elvis", req);

            Assert.NotNull(resultado);
            Assert.NotEmpty(resultado.CapasDisponibles);
            Assert.Equal(6, resultado.TotalManzanas);
            Assert.Equal(90, resultado.TotalLotes);
            Assert.All(resultado.Lotes, lote =>
            {
                Assert.False(string.IsNullOrWhiteSpace(lote.Numero));
                Assert.False(string.IsNullOrWhiteSpace(lote.ManzanaNombre));
                Assert.True(lote.AreaM2 > 0);
            });
        }
    }
}
