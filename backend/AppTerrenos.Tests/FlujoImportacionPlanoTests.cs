using System.Collections.Concurrent;
using System.Reflection;
using System.Security.Cryptography;
using System.Text;
using AppTerrenos.BLL.Services;
using AppTerrenos.DAL.Interfaces;
using AppTerrenos.Entities;
using AppTerrenos.Entities.DTOs;
using Moq;
using Xunit;

namespace AppTerrenos.Tests;

public class FlujoImportacionPlanoTests : IDisposable
{
    private readonly Mock<IArchivoPlanoRepository> _archivos = new();
    private readonly Mock<IImportacionLotesRepository> _importacion = new();
    private readonly Dictionary<string, ArchivoPlano> _registros = new();
    private PlanoService Servicio() => new(_archivos.Object, _importacion.Object, new(), new(), new GeoJsonService());

    public FlujoImportacionPlanoTests()
    {
        _archivos.Setup(r => r.InsertarAsync(It.IsAny<ArchivoPlano>())).ReturnsAsync((ArchivoPlano a) => { _registros[a.Id] = a; return true; });
        _archivos.Setup(r => r.ObtenerPorIdAsync(It.IsAny<string>())).ReturnsAsync((string id) => _registros.GetValueOrDefault(id));
        _archivos.Setup(r => r.ActualizarEstadoAsync(It.IsAny<string>(), It.IsAny<string>(), It.IsAny<string?>())).ReturnsAsync(true);
    }

    [Fact]
    public async Task CargaIncompletaSeRechazaAntesDeRegistrar()
    {
        var bytes = Encoding.UTF8.GetBytes("numero,manzana,area\n001,A,100\n");
        var result = await Servicio().SubirArchivoAsync(new MemoryStream(bytes), "plano.csv", bytes.Length + 1, "test", null);
        Assert.False(result.Success); Assert.Contains("incompleta", result.Message);
        _archivos.Verify(r => r.InsertarAsync(It.IsAny<ArchivoPlano>()), Times.Never);
    }

    [Fact]
    public async Task SubidaYReaperturaConservanBytesGeometriaYDecimales()
    {
        var bytes = Encoding.UTF8.GetBytes("numero;manzana;x;y\n001-A;Z;280000.123456;8660000.234567\n001-A;Z;280010.123456;8660000.234567\n001-A;Z;280010.123456;8660010.234567\n001-A;Z;280000.123456;8660010.234567\n");
        var service = Servicio();
        var upload = await service.SubirArchivoAsync(new MemoryStream(bytes), "plano.csv", bytes.Length, "test", null);
        Assert.True(upload.Success, upload.Message); var id = upload.Data!.Id;
        Assert.Equal(Convert.ToHexString(SHA256.HashData(bytes)).ToLowerInvariant(), upload.Data.HashSha256);
        var procesado = await service.ProcesarPlanoAsync(id, new());
        Assert.True(procesado.Success, procesado.Message);
        var lote = Assert.Single(procesado.Data!.Lotes);
        Assert.Equal(280005.123456, lote.CentroideX, 6); Assert.Equal(8660005.234567, lote.CentroideY, 6);
        var memoria = (ConcurrentDictionary<string, EstadoProcesamientoPlanoDto>)typeof(PlanoService)
            .GetField("_estadosEnMemoria", BindingFlags.NonPublic | BindingFlags.Static)!.GetValue(null)!;
        memoria.TryRemove(id, out _);
        var reabierto = await Servicio().ObtenerEstadoAsync(id);
        Assert.True(reabierto.Success, reabierto.Message);
        Assert.Equal(lote.Vertices[0].X, reabierto.Data!.Resultado!.Lotes[0].Vertices[0].X);
        var original = await Servicio().AbrirContenidoAsync(id);
        Assert.NotNull(original); await using var stream = original!.Archivo; using var copia = new MemoryStream();
        await stream.CopyToAsync(copia); Assert.Equal(bytes, copia.ToArray());
    }

    [Fact]
    public async Task SvgEsReferenciaSinInventarAreasDePixeles()
    {
        var bytes = Encoding.UTF8.GetBytes("<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 100 200\"><rect x=\"20\" y=\"30\" width=\"10\" height=\"20\"/></svg>");
        var service = Servicio(); var upload = await service.SubirArchivoAsync(new MemoryStream(bytes), "plano.svg", bytes.Length, "test", null);
        Assert.True(upload.Success, upload.Message);
        var proc = await service.ProcesarPlanoAsync(upload.Data!.Id, new());
        Assert.True(proc.Success, proc.Message); Assert.Empty(proc.Data!.Lotes);
        Assert.Equal(100, proc.Data.AnchoPixeles); Assert.Equal(200, proc.Data.AltoPixeles);
        Assert.NotEmpty(proc.Data.Advertencias);
    }

    [Fact]
    public async Task DuplicadosNoLleganAlRepositorioDeGuardado()
    {
        var bytes = Encoding.UTF8.GetBytes("numero,manzana,area\n1,A,100\n"); var service = Servicio();
        var upload = await service.SubirArchivoAsync(new MemoryStream(bytes), "plano.csv", bytes.Length, "test", null);
        await service.ProcesarPlanoAsync(upload.Data!.Id, new());
        var lote = new ImportarLoteItemDto { Numero="001", ManzanaNombre="Z", AreaM2=100 };
        var guardado = await service.ConfirmarImportacionAsync(upload.Data.Id, new() { TituloProyecto="test", UbicacionProyecto="test", Lotes=new(){lote,lote} });
        Assert.False(guardado.Success); Assert.Contains("duplicados", guardado.Message);
        _importacion.Verify(r => r.ImportarLotesTransaccionalAsync(It.IsAny<ConfirmarImportacionRequestDto>(), It.IsAny<string?>()), Times.Never);
    }

    [Theory]
    [InlineData(".webp", "RIFF0000WAVE")]
    [InlineData(".svg", "<svg xmlns=\"http://www.w3.org/2000/svg\"><rect onload=\"alert(1)\"/></svg>")]
    [InlineData(".svg", "<svg xmlns=\"http://www.w3.org/2000/svg\"><g></svg>")]
    public void CabecerasYXmlInvalidosNoSeAceptan(string extension, string contenido)
        => Assert.False(PlanoService.ValidarFirmaBinaria(extension, Encoding.UTF8.GetBytes(contenido)).Valido);

    public void Dispose()
    {
        var storage = Environment.GetEnvironmentVariable("BLUEPRINTS_STORAGE_PATH") ?? Path.Combine(AppContext.BaseDirectory, "App_Data", "ArchivosPlanos");
        foreach (var a in _registros.Values)
        {
            var ruta = Path.Combine(storage, a.NombreInterno);
            if (File.Exists(ruta)) File.Delete(ruta);
            if (File.Exists(ruta + ".resultado.json")) File.Delete(ruta + ".resultado.json");
        }
    }
}
