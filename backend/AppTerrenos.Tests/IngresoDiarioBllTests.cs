using System.Data.Common;
using AppTerrenos.BLL.Exceptions;
using AppTerrenos.BLL.Interfaces;
using AppTerrenos.BLL.Services;
using AppTerrenos.DAL.Interfaces;
using AppTerrenos.Entities;
using AppTerrenos.Entities.DTOs;
using Moq;
using Xunit;

namespace AppTerrenos.Tests;

public class IngresoDiarioBllTests
{
    private readonly Mock<IIngresoDiarioRepository> _repoMock;
    private readonly Mock<ICajaRepository> _cajaRepoMock;
    private readonly Mock<ICatalogoCacheService> _catalogoMock;
    private readonly IngresoDiarioService _service;

    public IngresoDiarioBllTests()
    {
        _repoMock = new Mock<IIngresoDiarioRepository>();
        _cajaRepoMock = new Mock<ICajaRepository>();
        _catalogoMock = new Mock<ICatalogoCacheService>();

        _catalogoMock.Setup(c => c.EsMetodoPagoValido(It.IsAny<string>())).Returns(true);
        _catalogoMock.Setup(c => c.ObtenerMetodosPago())
            .Returns(new List<string> { "Efectivo", "Transferencia", "Yape", "Plin", "Tarjeta", "Depósito" });

        _service = new IngresoDiarioService(
            _repoMock.Object,
            _cajaRepoMock.Object,
            _catalogoMock.Object);
    }

    [Fact]
    public async Task CrearAsync_MontoMenorOIgualACero_LanzaReglaNegocioException()
    {
        // Arrange
        _cajaRepoMock.Setup(c => c.ObtenerCajaAbiertaAsync())
            .ReturnsAsync(new Caja { Id = 1, Estado = "Abierta", SaldoApertura = 500m });

        var dto = new IngresoDiarioRequestDto
        {
            Monto = 0m,
            Descripcion = "Prueba de monto cero",
            MetodoPago = "Efectivo"
        };

        // Act & Assert
        var ex = await Assert.ThrowsAsync<ReglaNegocioException>(() =>
            _service.CrearAsync(dto, "admin@geoventas.pe", CancellationToken.None));

        Assert.Contains("mayor a cero", ex.Message, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public async Task CrearAsync_MontoNegativo_LanzaReglaNegocioException()
    {
        // Arrange
        _cajaRepoMock.Setup(c => c.ObtenerCajaAbiertaAsync())
            .ReturnsAsync(new Caja { Id = 1, Estado = "Abierta", SaldoApertura = 500m });

        var dto = new IngresoDiarioRequestDto
        {
            Monto = -150.50m,
            Descripcion = "Monto negativo no permitido",
            MetodoPago = "Transferencia"
        };

        // Act & Assert
        await Assert.ThrowsAsync<ReglaNegocioException>(() =>
            _service.CrearAsync(dto, "admin@geoventas.pe", CancellationToken.None));
    }

    [Fact]
    public async Task CrearAsync_SinCajaAbierta_LanzaCajaCerradaException()
    {
        // Arrange: No hay ninguna caja activa (null)
        _cajaRepoMock.Setup(c => c.ObtenerCajaAbiertaAsync())
            .ReturnsAsync((Caja?)null);

        var dto = new IngresoDiarioRequestDto
        {
            Monto = 500m,
            Descripcion = "Pago de cuota inicial",
            MetodoPago = "Efectivo"
        };

        // Act & Assert
        var ex = await Assert.ThrowsAsync<CajaCerradaException>(() =>
            _service.CrearAsync(dto, "cajero@geoventas.pe", CancellationToken.None));

        Assert.Contains("caja cerrada", ex.Message, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public async Task CrearAsync_NumeroOperacionDuplicadoMismoMetodoYFecha_LanzaOperacionDuplicadaException()
    {
        // Arrange: Caja activa existe
        _cajaRepoMock.Setup(c => c.ObtenerCajaAbiertaAsync())
            .ReturnsAsync(new Caja { Id = 1, Estado = "Abierta", SaldoApertura = 100m });

        // Repositorio detecta duplicado
        _repoMock.Setup(r => r.ExisteOperacionDuplicadaAsync(
                "Yape",
                "OP-987654",
                It.IsAny<DateTime>(),
                It.IsAny<DateTime>(),
                It.IsAny<int?>(),
                It.IsAny<CancellationToken>()))
            .ReturnsAsync(true);

        var dto = new IngresoDiarioRequestDto
        {
            Monto = 350m,
            Descripcion = "Abono de separación",
            MetodoPago = "Yape",
            NumeroOperacion = "OP-987654",
            Fecha = "16/10/26"
        };

        // Act & Assert
        var ex = await Assert.ThrowsAsync<OperacionDuplicadaException>(() =>
            _service.CrearAsync(dto, "cajero@geoventas.pe", CancellationToken.None));

        Assert.Equal("OP-987654", ex.NumeroOperacion);
        Assert.Equal("Yape", ex.MetodoPago);
    }

    [Fact]
    public async Task CrearAsync_DatosValidosYCajaAbierta_GuardaConExitoYAuditoria()
    {
        // Arrange
        _cajaRepoMock.Setup(c => c.ObtenerCajaAbiertaAsync())
            .ReturnsAsync(new Caja { Id = 1, Estado = "Abierta", SaldoApertura = 100m });

        _repoMock.Setup(r => r.ExisteOperacionDuplicadaAsync(
                It.IsAny<string>(),
                It.IsAny<string>(),
                It.IsAny<DateTime>(),
                It.IsAny<DateTime>(),
                It.IsAny<int?>(),
                It.IsAny<CancellationToken>()))
            .ReturnsAsync(false);

        _repoMock.Setup(r => r.CrearAsync(It.IsAny<IngresoDiario>(), It.IsAny<DbTransaction?>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(42);

        _repoMock.Setup(r => r.ObtenerPorIdAsync(42, It.IsAny<CancellationToken>()))
            .ReturnsAsync(new IngresoDiario
            {
                Id = 42,
                Monto = 1250.00m,
                Descripcion = "Cuota 01 lote A-12",
                MetodoPago = "Transferencia",
                NumeroOperacion = "TRF-882199",
                ProyectoId = "PROY-01",
                LoteId = "LOTE-12",
                UsuarioRegistro = "operador@geoventas.pe",
                Fecha = DateTime.UtcNow,
                FechaCreacion = DateTime.UtcNow,
                EsEliminado = false
            });

        var dto = new IngresoDiarioRequestDto
        {
            Monto = 1250.00m,
            Descripcion = "Cuota 01 lote A-12",
            MetodoPago = "Transferencia",
            NumeroOperacion = "TRF-882199",
            ProyectoId = "PROY-01",
            LoteId = "LOTE-12"
        };

        // Act
        var respuesta = await _service.CrearAsync(dto, "operador@geoventas.pe", CancellationToken.None);

        // Assert
        Assert.True(respuesta.Success);
        Assert.NotNull(respuesta.Data);
        Assert.Equal(42, respuesta.Data.Id);
        Assert.Equal(1250.00m, respuesta.Data.Monto);
        Assert.Equal("Transferencia", respuesta.Data.MetodoPago);
        Assert.Equal("operador@geoventas.pe", respuesta.Data.UsuarioRegistro);
        _repoMock.Verify(r => r.CrearAsync(It.IsAny<IngresoDiario>(), It.IsAny<DbTransaction?>(), It.IsAny<CancellationToken>()), Times.Once);
    }

    [Fact]
    public async Task EliminarAsync_EntidadExiste_AplicaBorradoLogicoConAuditoria()
    {
        // Arrange
        _cajaRepoMock.Setup(c => c.ObtenerCajaAbiertaAsync())
            .ReturnsAsync(new Caja { Id = 1, Estado = "Abierta" });

        var ingresoExistente = new IngresoDiario
        {
            Id = 10,
            Monto = 400m,
            Descripcion = "Ingreso para anular",
            MetodoPago = "Efectivo",
            EsEliminado = false
        };

        _repoMock.Setup(r => r.ObtenerPorIdAsync(10, It.IsAny<CancellationToken>()))
            .ReturnsAsync(ingresoExistente);

        _repoMock.Setup(r => r.EliminarLogicoAsync(10, "admin@geoventas.pe", "Error de digitación", It.IsAny<DbTransaction?>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(true);

        // Act
        var res = await _service.EliminarAsync(10, "admin@geoventas.pe", "Error de digitación", CancellationToken.None);

        // Assert
        Assert.True(res.Success);
        Assert.True(res.Data);
        _repoMock.Verify(r => r.EliminarLogicoAsync(10, "admin@geoventas.pe", "Error de digitación", It.IsAny<DbTransaction?>(), It.IsAny<CancellationToken>()), Times.Once);
    }

    [Fact]
    public async Task ExportarExcelAsync_ConDatos_GeneraStreamXlsxValido()
    {
        // Arrange
        var items = new List<IngresoDiario>
        {
            new IngresoDiario
            {
                Id = 1,
                Fecha = DateTime.UtcNow,
                Descripcion = "Pago Lote 1",
                Monto = 1500.50m,
                MetodoPago = "Transferencia",
                NumeroOperacion = "TRF-1122",
                UsuarioRegistro = "admin",
                EsEliminado = false
            },
            new IngresoDiario
            {
                Id = 2,
                Fecha = DateTime.UtcNow,
                Descripcion = "Separación Lote 2",
                Monto = 500.00m,
                MetodoPago = "Yape",
                NumeroOperacion = "YAPE-3344",
                UsuarioRegistro = "cajero",
                EsEliminado = false
            }
        };

        _repoMock.Setup(r => r.ListarFiltradoAsync(It.IsAny<IngresoDiarioFiltroDto>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((items, 2, 2000.50m));

        // Act
        var bytes = await _service.ExportarExcelAsync(new IngresoDiarioFiltroDto(), CancellationToken.None);

        // Assert
        Assert.NotNull(bytes);
        Assert.True(bytes.Length > 0);
        // Validar magic bytes de archivo ZIP/XLSX: PK (0x50, 0x4B)
        Assert.Equal(0x50, bytes[0]);
        Assert.Equal(0x4B, bytes[1]);
    }

    [Fact]
    public async Task ExportarPdfAsync_ConDatos_GeneraStreamPdfValido()
    {
        // Arrange
        var items = new List<IngresoDiario>
        {
            new IngresoDiario
            {
                Id = 1,
                Fecha = DateTime.UtcNow,
                Descripcion = "Cuota inicial Lote B-05",
                Monto = 2500.00m,
                MetodoPago = "Efectivo",
                NumeroOperacion = "REC-001",
                UsuarioRegistro = "tesoreria@geoventas.pe",
                EsEliminado = false
            }
        };

        _repoMock.Setup(r => r.ListarFiltradoAsync(It.IsAny<IngresoDiarioFiltroDto>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((items, 1, 2500.00m));

        // Act
        var bytes = await _service.ExportarPdfAsync(new IngresoDiarioFiltroDto(), CancellationToken.None);

        // Assert
        Assert.NotNull(bytes);
        Assert.True(bytes.Length > 0);
        // Validar magic bytes de PDF: %PDF (0x25, 0x50, 0x44, 0x46)
        Assert.Equal((byte)'%', bytes[0]);
        Assert.Equal((byte)'P', bytes[1]);
        Assert.Equal((byte)'D', bytes[2]);
        Assert.Equal((byte)'F', bytes[3]);
    }

    [Fact]
    public void GeoJsonService_ConversionUtm17SAWgs84_RetornaCoordenadasGeograficasValidasEnPeru()
    {
        // Arrange: Coordenadas UTM 17S en el norte de Perú (Piura/Talara):
        // Este = 530000 m, Norte = 9480000 m
        double este = 530000.0;
        double norte = 9480000.0;

        // Act
        var (lat, lon) = GeoJsonService.Utm17SToLatLon(este, norte);

        // Assert: Perú está en el hemisferio sur (Latitud negativa: -18.5 a 0.0) y hemisferio occidental (Longitud negativa: -81.5 a -68.5)
        Assert.InRange(lat, -18.5, 0.0);
        Assert.InRange(lon, -81.5, -68.5);
    }
}
