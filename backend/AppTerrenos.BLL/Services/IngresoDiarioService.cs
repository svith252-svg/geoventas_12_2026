using System.Globalization;
using ClosedXML.Excel;
using QuestPDF.Fluent;
using QuestPDF.Helpers;
using QuestPDF.Infrastructure;
using AppTerrenos.BLL.Exceptions;
using AppTerrenos.BLL.Interfaces;
using AppTerrenos.DAL.Interfaces;
using AppTerrenos.Entities;
using AppTerrenos.Entities.Common;
using AppTerrenos.Entities.DTOs;

namespace AppTerrenos.BLL.Services;

public class IngresoDiarioService : IIngresoDiarioService
{
    private static readonly TimeZoneInfo LimaTimeZone = ObtenerZonaHorariaLima();

    private readonly IIngresoDiarioRepository _ingresoRepository;
    private readonly ICajaRepository _cajaRepository;
    private readonly ICatalogoCacheService _catalogoCache;

    static IngresoDiarioService()
    {
        QuestPDF.Settings.License = LicenseType.Community;
    }

    public IngresoDiarioService(
        IIngresoDiarioRepository ingresoRepository,
        ICajaRepository cajaRepository,
        ICatalogoCacheService catalogoCache)
    {
        _ingresoRepository = ingresoRepository;
        _cajaRepository = cajaRepository;
        _catalogoCache = catalogoCache;
    }

    private static TimeZoneInfo ObtenerZonaHorariaLima()
    {
        try { return TimeZoneInfo.FindSystemTimeZoneById("America/Lima"); }
        catch { }
        try { return TimeZoneInfo.FindSystemTimeZoneById("SA Pacific Standard Time"); }
        catch { }
        return TimeZoneInfo.CreateCustomTimeZone("America/Lima", TimeSpan.FromHours(-5), "America/Lima", "America/Lima");
    }

    public async Task<ApiResponse<IngresoDiarioResponseDto>> CrearAsync(
        IngresoDiarioRequestDto dto, 
        string usuario, 
        CancellationToken ct = default)
    {
        // 1. Validar caja abierta
        var cajaActiva = await _cajaRepository.ObtenerCajaAbiertaAsync();
        if (cajaActiva == null)
        {
            throw new CajaCerradaException("No se puede registrar un ingreso en una caja cerrada o sin turno de apertura activo.");
        }

        // 2. Validar reglas de dominio
        if (string.IsNullOrWhiteSpace(dto.Descripcion))
        {
            throw new ReglaNegocioException("La descripción o concepto es obligatoria.");
        }

        if (dto.Monto <= 0)
        {
            throw new ReglaNegocioException("El monto debe ser un valor estrictamente mayor a cero.");
        }

        string metodo = NormalizarMetodoPago(dto.MetodoPago);

        // 3. Resolver fecha en UTC y rango del día en hora de Lima
        DateTime fechaUtc = ParsearFechaLimaAUtc(dto.Fecha);
        var (inicioDiaUtc, finDiaUtc) = ObtenerRangoDiaUtc(fechaUtc);

        // 4. Validar duplicidad de número de operación para el mismo método y fecha
        if (!string.IsNullOrWhiteSpace(dto.NumeroOperacion))
        {
            bool existeDuplicado = await _ingresoRepository.ExisteOperacionDuplicadaAsync(
                metodo, 
                dto.NumeroOperacion.Trim(), 
                inicioDiaUtc, 
                finDiaUtc, 
                null, 
                ct);

            if (existeDuplicado)
            {
                throw new OperacionDuplicadaException(
                    metodo, 
                    dto.NumeroOperacion.Trim(), 
                    $"Ya existe un ingreso registrado con el método '{metodo}' y número de operación '{dto.NumeroOperacion.Trim()}' en la fecha especificada.");
            }
        }

        var nuevo = new IngresoDiario
        {
            Fecha = fechaUtc,
            Descripcion = dto.Descripcion.Trim(),
            Monto = decimal.Round(dto.Monto, 2, MidpointRounding.AwayFromZero),
            MetodoPago = metodo,
            ProyectoId = string.IsNullOrWhiteSpace(dto.ProyectoId) ? null : dto.ProyectoId.Trim(),
            ManzanaId = string.IsNullOrWhiteSpace(dto.ManzanaId) ? null : dto.ManzanaId.Trim(),
            LoteId = string.IsNullOrWhiteSpace(dto.LoteId) ? null : dto.LoteId.Trim(),
            ClienteId = string.IsNullOrWhiteSpace(dto.ClienteId) ? null : dto.ClienteId.Trim(),
            NumeroOperacion = string.IsNullOrWhiteSpace(dto.NumeroOperacion) ? null : dto.NumeroOperacion.Trim(),
            UsuarioRegistro = string.IsNullOrWhiteSpace(usuario) ? (dto.UsuarioRegistro ?? "Sistema") : usuario.Trim(),
            FechaCreacion = DateTime.UtcNow,
            NumeroLote = dto.NumeroLote,
            ClienteNombre = dto.ClienteNombre
        };

        int id = await _ingresoRepository.CrearAsync(nuevo, null, ct);
        nuevo.Id = id;

        // Recuperar con datos proyectados (nombres de proyecto, mz, lote, cliente)
        var guardado = await _ingresoRepository.ObtenerPorIdAsync(id, ct) ?? nuevo;

        return ApiResponse<IngresoDiarioResponseDto>.Ok(
            MapearDto(guardado), 
            "Ingreso diario registrado exitosamente.");
    }

    public async Task<ApiResponse<IngresoDiarioResponseDto>> ActualizarAsync(
        int id, 
        IngresoDiarioRequestDto dto, 
        string usuario, 
        CancellationToken ct = default)
    {
        var existente = await _ingresoRepository.ObtenerPorIdAsync(id, ct);
        if (existente == null)
        {
            throw new EntidadNoEncontradaException($"No se encontró el ingreso con ID {id}.");
        }

        // 1. Validar caja abierta
        var cajaActiva = await _cajaRepository.ObtenerCajaAbiertaAsync();
        if (cajaActiva == null)
        {
            throw new CajaCerradaException("No se puede editar un ingreso cuando la caja está cerrada.");
        }

        if (string.IsNullOrWhiteSpace(dto.Descripcion))
        {
            throw new ReglaNegocioException("La descripción o concepto es obligatoria.");
        }

        if (dto.Monto <= 0)
        {
            throw new ReglaNegocioException("El monto debe ser un valor estrictamente mayor a cero.");
        }

        string metodo = NormalizarMetodoPago(dto.MetodoPago);
        DateTime fechaUtc = dto.Fecha != null ? ParsearFechaLimaAUtc(dto.Fecha) : existente.Fecha;
        var (inicioDiaUtc, finDiaUtc) = ObtenerRangoDiaUtc(fechaUtc);

        // Validar duplicado
        if (!string.IsNullOrWhiteSpace(dto.NumeroOperacion))
        {
            bool existeDuplicado = await _ingresoRepository.ExisteOperacionDuplicadaAsync(
                metodo, 
                dto.NumeroOperacion.Trim(), 
                inicioDiaUtc, 
                finDiaUtc, 
                id, 
                ct);

            if (existeDuplicado)
            {
                throw new OperacionDuplicadaException(
                    metodo, 
                    dto.NumeroOperacion.Trim(), 
                    $"Ya existe otro ingreso registrado con el método '{metodo}' y número de operación '{dto.NumeroOperacion.Trim()}' en la fecha especificada.");
            }
        }

        existente.Fecha = fechaUtc;
        existente.Descripcion = dto.Descripcion.Trim();
        existente.Monto = decimal.Round(dto.Monto, 2, MidpointRounding.AwayFromZero);
        existente.MetodoPago = metodo;
        existente.ProyectoId = string.IsNullOrWhiteSpace(dto.ProyectoId) ? null : dto.ProyectoId.Trim();
        existente.ManzanaId = string.IsNullOrWhiteSpace(dto.ManzanaId) ? null : dto.ManzanaId.Trim();
        existente.LoteId = string.IsNullOrWhiteSpace(dto.LoteId) ? null : dto.LoteId.Trim();
        existente.ClienteId = string.IsNullOrWhiteSpace(dto.ClienteId) ? null : dto.ClienteId.Trim();
        existente.NumeroOperacion = string.IsNullOrWhiteSpace(dto.NumeroOperacion) ? null : dto.NumeroOperacion.Trim();

        bool actualizado = await _ingresoRepository.ActualizarAsync(existente, null, ct);
        if (!actualizado)
        {
            return ApiResponse<IngresoDiarioResponseDto>.Fail("No se pudo actualizar el registro de ingreso.");
        }

        var guardado = await _ingresoRepository.ObtenerPorIdAsync(id, ct) ?? existente;
        return ApiResponse<IngresoDiarioResponseDto>.Ok(MapearDto(guardado), "Ingreso actualizado exitosamente.");
    }

    public async Task<ApiResponse<bool>> EliminarAsync(
        int id, 
        string usuario, 
        string? motivo, 
        CancellationToken ct = default)
    {
        var existente = await _ingresoRepository.ObtenerPorIdAsync(id, ct);
        if (existente == null)
        {
            throw new EntidadNoEncontradaException($"No se encontró el ingreso con ID {id}.");
        }

        // Validar caja abierta
        var cajaActiva = await _cajaRepository.ObtenerCajaAbiertaAsync();
        if (cajaActiva == null)
        {
            throw new CajaCerradaException("No se puede anular o eliminar un ingreso cuando la caja está cerrada.");
        }

        string usuarioAuditoria = string.IsNullOrWhiteSpace(usuario) ? "Usuario Autorizado" : usuario.Trim();
        string motivoAuditoria = string.IsNullOrWhiteSpace(motivo) ? "Anulación por tesorería" : motivo.Trim();

        bool eliminado = await _ingresoRepository.EliminarLogicoAsync(id, usuarioAuditoria, motivoAuditoria, null, ct);
        if (!eliminado)
        {
            return ApiResponse<bool>.Fail("No se pudo eliminar el ingreso.");
        }

        return ApiResponse<bool>.Ok(true, "Ingreso eliminado lógicamente con registro de auditoría.");
    }

    public async Task<ApiResponse<IngresoDiarioResponseDto>> ObtenerPorIdAsync(int id, CancellationToken ct = default)
    {
        var ingreso = await _ingresoRepository.ObtenerPorIdAsync(id, ct);
        if (ingreso == null)
        {
            throw new EntidadNoEncontradaException($"No se encontró el ingreso con ID {id}.");
        }

        return ApiResponse<IngresoDiarioResponseDto>.Ok(MapearDto(ingreso));
    }

    public async Task<ApiResponse<IngresoDiarioPaginadoDto>> ListarAsync(
        IngresoDiarioFiltroDto filtro, 
        CancellationToken ct = default)
    {
        var filtroNormalizado = NormalizarFiltroFechas(filtro);

        var (items, totalRegistros, totalMonto) = await _ingresoRepository.ListarFiltradoAsync(filtroNormalizado, ct);

        int pageSize = Math.Clamp(filtro.PageSize, 1, 100);
        int totalPaginas = (int)Math.Ceiling((double)totalRegistros / pageSize);

        var response = new IngresoDiarioPaginadoDto
        {
            Items = items.Select(MapearDto).ToList(),
            TotalRegistros = totalRegistros,
            PaginaActual = Math.Max(1, filtro.Page),
            TotalPaginas = Math.Max(1, totalPaginas),
            PageSize = pageSize,
            TotalMonto = totalMonto
        };

        return ApiResponse<IngresoDiarioPaginadoDto>.Ok(response, "Listado de ingresos obtenido exitosamente.");
    }

    public async Task<ApiResponse<IngresoDiarioTotalesDto>> ObtenerTotalesAsync(
        string? fecha = null, 
        string? proyectoId = null, 
        CancellationToken ct = default)
    {
        DateTime fechaConsulta = !string.IsNullOrWhiteSpace(fecha) 
            ? ParsearFechaLimaAUtc(fecha) 
            : DateTime.UtcNow;

        var (inicioUtc, finUtc) = ObtenerRangoDiaUtc(fechaConsulta);

        var totales = await _ingresoRepository.ObtenerTotalesAsync(inicioUtc, finUtc, proyectoId, ct);
        return ApiResponse<IngresoDiarioTotalesDto>.Ok(totales, "Totales calculados con éxito.");
    }

    public async Task<byte[]> ExportarExcelAsync(IngresoDiarioFiltroDto filtro, CancellationToken ct = default)
    {
        var filtroCopia = new IngresoDiarioFiltroDto
        {
            Texto = filtro.Texto,
            FechaDesde = filtro.FechaDesde,
            FechaHasta = filtro.FechaHasta,
            MetodoPago = filtro.MetodoPago,
            ProyectoId = filtro.ProyectoId,
            Page = 1,
            PageSize = 10000, // Exportar todo el universo filtrado
            OrdenPor = filtro.OrdenPor ?? "fecha",
            OrdenDireccion = filtro.OrdenDireccion ?? "desc"
        };

        var filtroNormalizado = NormalizarFiltroFechas(filtroCopia);
        var (items, _, totalMonto) = await _ingresoRepository.ListarFiltradoAsync(filtroNormalizado, ct);

        using var workbook = new XLWorkbook();
        var ws = workbook.Worksheets.Add("Ingresos Diarios");

        // 1. Título Corporativo
        ws.Cell("A1").Value = "GEOVENTAS - REPORTE DE INGRESOS DIARIOS (TESORERÍA)";
        ws.Range("A1:K1").Merge().Style
            .Font.SetBold(true)
            .Font.SetFontSize(15)
            .Font.SetFontColor(XLColor.White)
            .Fill.SetBackgroundColor(XLColor.FromHtml("#065F46"))
            .Alignment.SetHorizontal(XLAlignmentHorizontalValues.Center);

        // Subtítulo con Metadatos
        var fechaEmisionLima = TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow, LimaTimeZone);
        ws.Cell("A2").Value = $"Fecha de Emisión: {fechaEmisionLima:dd/MM/yyyy HH:mm:ss} | Moneda: Soles (PEN) | Total Registros: {items.Count}";
        ws.Range("A2:K2").Merge().Style
            .Font.SetItalic(true)
            .Font.SetFontSize(9)
            .Font.SetFontColor(XLColor.White)
            .Fill.SetBackgroundColor(XLColor.FromHtml("#047857"))
            .Alignment.SetHorizontal(XLAlignmentHorizontalValues.Center);

        // 2. Encabezados de Tabla
        string[] headers = [ "#", "Fecha (dd/mm/aa)", "Descripción / Concepto", "Método de Pago", "Nro. Operación", "Proyecto", "Manzana", "Lote", "Cliente", "Monto (PEN)", "Usuario Registro" ];
        for (int i = 0; i < headers.Length; i++)
        {
            var cell = ws.Cell(4, i + 1);
            cell.Value = headers[i];
            cell.Style.Font.SetBold(true)
                .Font.SetFontColor(XLColor.White)
                .Fill.SetBackgroundColor(XLColor.FromHtml("#111827"))
                .Alignment.SetHorizontal(XLAlignmentHorizontalValues.Center);
        }

        // 3. Filas de Datos
        int fila = 5;
        int index = 1;
        foreach (var item in items)
        {
            var fechaLima = TimeZoneInfo.ConvertTimeFromUtc(item.Fecha, LimaTimeZone);

            ws.Cell(fila, 1).SetValue(index++);
            ws.Cell(fila, 2).SetValue(fechaLima.ToString("dd/MM/yy"));
            ws.Cell(fila, 3).SetValue(item.Descripcion);
            ws.Cell(fila, 4).SetValue(item.MetodoPago);
            ws.Cell(fila, 5).SetValue(item.NumeroOperacion ?? "-");
            ws.Cell(fila, 6).SetValue(item.ProyectoTitulo ?? "-");
            ws.Cell(fila, 7).SetValue(item.ManzanaNombre ?? "-");
            ws.Cell(fila, 8).SetValue(item.NumeroLote ?? "-");
            ws.Cell(fila, 9).SetValue(item.ClienteNombre ?? "-");

            var cellMonto = ws.Cell(fila, 10);
            cellMonto.SetValue(item.Monto);
            cellMonto.Style.NumberFormat.Format = "S/ #,##0.00";
            cellMonto.Style.Alignment.Horizontal = XLAlignmentHorizontalValues.Right;

            ws.Cell(fila, 11).SetValue(item.UsuarioRegistro);

            if (fila % 2 == 0)
            {
                ws.Range(fila, 1, fila, 11).Style.Fill.SetBackgroundColor(XLColor.FromHtml("#F9FAFB"));
            }

            fila++;
        }

        // 4. Fila de Totales
        var totalRow = ws.Range(fila, 1, fila, 9);
        totalRow.Merge().SetValue("TOTAL GENERAL (S/):");
        totalRow.Style.Font.SetBold(true)
            .Alignment.SetHorizontal(XLAlignmentHorizontalValues.Right)
            .Fill.SetBackgroundColor(XLColor.FromHtml("#E5E7EB"));

        var totalCell = ws.Cell(fila, 10);
        totalCell.FormulaA1 = items.Count > 0 ? $"=SUM(J5:J{fila - 1})" : "=0";
        totalCell.Style.Font.SetBold(true)
            .NumberFormat.SetFormat("S/ #,##0.00")
            .Alignment.SetHorizontal(XLAlignmentHorizontalValues.Right)
            .Fill.SetBackgroundColor(XLColor.FromHtml("#D1FAE5"))
            .Font.SetFontColor(XLColor.FromHtml("#065F46"));

        ws.Cell(fila, 11).Style.Fill.SetBackgroundColor(XLColor.FromHtml("#E5E7EB"));

        ws.Range(4, 1, fila, 11).Style.Border.SetOutsideBorder(XLBorderStyleValues.Thin);
        ws.Range(4, 1, fila, 11).Style.Border.SetInsideBorder(XLBorderStyleValues.Thin);

        ws.Columns().AdjustToContents();

        using var ms = new MemoryStream();
        workbook.SaveAs(ms);
        return ms.ToArray();
    }

    public async Task<byte[]> ExportarPdfAsync(IngresoDiarioFiltroDto filtro, CancellationToken ct = default)
    {
        var filtroCopia = new IngresoDiarioFiltroDto
        {
            Texto = filtro.Texto,
            FechaDesde = filtro.FechaDesde,
            FechaHasta = filtro.FechaHasta,
            MetodoPago = filtro.MetodoPago,
            ProyectoId = filtro.ProyectoId,
            Page = 1,
            PageSize = 5000,
            OrdenPor = filtro.OrdenPor ?? "fecha",
            OrdenDireccion = filtro.OrdenDireccion ?? "desc"
        };

        var filtroNormalizado = NormalizarFiltroFechas(filtroCopia);
        var (items, _, totalMonto) = await _ingresoRepository.ListarFiltradoAsync(filtroNormalizado, ct);
        var fechaEmision = TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow, LimaTimeZone);

        // Agrupación por método de pago para resumen en PDF
        var desglose = items.GroupBy(i => i.MetodoPago)
            .Select(g => new { Metodo = g.Key, Cantidad = g.Count(), Total = g.Sum(x => x.Monto) })
            .OrderByDescending(x => x.Total)
            .ToList();

        var document = Document.Create(container =>
        {
            container.Page(page =>
            {
                page.Size(PageSizes.A4.Landscape());
                page.Margin(20);
                page.DefaultTextStyle(x => x.FontSize(9).FontFamily("Arial"));

                // Header
                page.Header().Column(col =>
                {
                    col.Item().Row(row =>
                    {
                        row.RelativeItem().Column(c =>
                        {
                            c.Item().Text("GEOVENTAS").Bold().FontSize(18).FontColor("#065F46");
                            c.Item().Text("Terrenos que construyen historias").FontSize(9).FontColor("#6B7280");
                        });

                        row.RelativeItem().AlignRight().Column(c =>
                        {
                            c.Item().Text("INFORME DE INGRESOS DIARIOS").Bold().FontSize(14).FontColor("#111827");
                            c.Item().Text($"Emisión: {fechaEmision:dd/MM/yyyy HH:mm:ss} (Lima)").FontSize(8).FontColor("#6B7280");
                            c.Item().Text("Moneda: Soles (PEN)").FontSize(8).FontColor("#047857").Bold();
                        });
                    });

                    col.Item().PaddingVertical(5).LineHorizontal(1.5f).LineColor("#065F46");
                });

                // Body
                page.Content().PaddingVertical(10).Column(col =>
                {
                    // Tabla principal
                    col.Item().Table(table =>
                    {
                        table.ColumnsDefinition(columns =>
                        {
                            columns.ConstantColumn(25);  // #
                            columns.ConstantColumn(65);  // Fecha
                            columns.RelativeColumn(3);  // Descripción
                            columns.RelativeColumn(1.8f); // Método
                            columns.RelativeColumn(1.5f); // Op
                            columns.RelativeColumn(2);   // Proyecto
                            columns.ConstantColumn(50);  // Mz/Lote
                            columns.RelativeColumn(2);   // Cliente
                            columns.RelativeColumn(1.8f); // Monto
                        });

                        // Header
                        table.Header(header =>
                        {
                            header.Cell().Background("#111827").Padding(4).Text("#").Bold().FontColor("#FFFFFF");
                            header.Cell().Background("#111827").Padding(4).Text("Fecha").Bold().FontColor("#FFFFFF");
                            header.Cell().Background("#111827").Padding(4).Text("Descripción").Bold().FontColor("#FFFFFF");
                            header.Cell().Background("#111827").Padding(4).Text("Método").Bold().FontColor("#FFFFFF");
                            header.Cell().Background("#111827").Padding(4).Text("N° Operación").Bold().FontColor("#FFFFFF");
                            header.Cell().Background("#111827").Padding(4).Text("Proyecto").Bold().FontColor("#FFFFFF");
                            header.Cell().Background("#111827").Padding(4).Text("Mz/Lt").Bold().FontColor("#FFFFFF");
                            header.Cell().Background("#111827").Padding(4).Text("Cliente").Bold().FontColor("#FFFFFF");
                            header.Cell().Background("#111827").Padding(4).AlignRight().Text("Monto").Bold().FontColor("#FFFFFF");
                        });

                        // Data
                        int idx = 1;
                        foreach (var it in items)
                        {
                            var fLima = TimeZoneInfo.ConvertTimeFromUtc(it.Fecha, LimaTimeZone);
                            string bg = idx % 2 == 0 ? "#F9FAFB" : "#FFFFFF";

                            table.Cell().Background(bg).Padding(3).Text(idx++.ToString());
                            table.Cell().Background(bg).Padding(3).Text(fLima.ToString("dd/MM/yy"));
                            table.Cell().Background(bg).Padding(3).Text(it.Descripcion);
                            table.Cell().Background(bg).Padding(3).Text(it.MetodoPago);
                            table.Cell().Background(bg).Padding(3).Text(it.NumeroOperacion ?? "-");
                            table.Cell().Background(bg).Padding(3).Text(it.ProyectoTitulo ?? "-");
                            table.Cell().Background(bg).Padding(3).Text($"{(it.ManzanaNombre ?? "")} {(it.NumeroLote ?? "")}".Trim());
                            table.Cell().Background(bg).Padding(3).Text(it.ClienteNombre ?? "-");
                            table.Cell().Background(bg).Padding(3).AlignRight().Text($"S/ {it.Monto:N2}").Bold();
                        }
                    });

                    // Totales y Desglose
                    col.Item().PaddingTop(15).Row(row =>
                    {
                        // Desglose por método
                        row.RelativeItem(2).Column(c =>
                        {
                            c.Item().Text("Desglose por Método de Pago:").Bold().FontSize(10);
                            foreach (var d in desglose)
                            {
                                c.Item().Row(r =>
                                {
                                    r.RelativeItem().Text($"• {d.Metodo} ({d.Cantidad} reg):");
                                    r.ConstantItem(90).AlignRight().Text($"S/ {d.Total:N2}");
                                });
                            }
                        });

                        // Cuadro de Total Final
                        row.RelativeItem(1.5f).Border(1.5f).BorderColor("#065F46").Background("#ECFDF5").Padding(8).Column(c =>
                        {
                            c.Item().Text("TOTAL GENERAL").FontSize(11).Bold().FontColor("#065F46");
                            c.Item().Text($"S/ {totalMonto:N2}").FontSize(16).Bold().FontColor("#065F46");
                            c.Item().Text($"Registros incluidos: {items.Count}").FontSize(8).FontColor("#374151");
                        });
                    });
                });

                // Footer
                page.Footer().Row(row =>
                {
                    row.RelativeItem().Text("GeoVentas - Módulo de Tesorería").FontSize(8).FontColor("#9CA3AF");
                    row.RelativeItem().AlignRight().Text(text =>
                    {
                        text.Span("Página ").FontSize(8).FontColor("#9CA3AF");
                        text.CurrentPageNumber().FontSize(8).FontColor("#9CA3AF");
                        text.Span(" de ").FontSize(8).FontColor("#9CA3AF");
                        text.TotalPages().FontSize(8).FontColor("#9CA3AF");
                    });
                });
            });
        });

        return document.GeneratePdf();
    }

    private static IngresoDiarioFiltroDto NormalizarFiltroFechas(IngresoDiarioFiltroDto filtro)
    {
        var copia = new IngresoDiarioFiltroDto
        {
            Texto = filtro.Texto,
            MetodoPago = filtro.MetodoPago,
            ProyectoId = filtro.ProyectoId,
            Page = filtro.Page,
            PageSize = filtro.PageSize,
            OrdenPor = filtro.OrdenPor,
            OrdenDireccion = filtro.OrdenDireccion
        };

        if (!string.IsNullOrWhiteSpace(filtro.FechaDesde))
        {
            var dt = ParsearFechaTexto(filtro.FechaDesde);
            // 00:00:00 hora de Lima -> UTC
            var dtLima = new DateTime(dt.Year, dt.Month, dt.Day, 0, 0, 0, DateTimeKind.Unspecified);
            copia.FechaDesde = TimeZoneInfo.ConvertTimeToUtc(dtLima, LimaTimeZone).ToString("o");
        }

        if (!string.IsNullOrWhiteSpace(filtro.FechaHasta))
        {
            var dt = ParsearFechaTexto(filtro.FechaHasta);
            // 23:59:59.999 hora de Lima -> UTC para abarcar todo el día límite
            var dtLima = new DateTime(dt.Year, dt.Month, dt.Day, 23, 59, 59, 999, DateTimeKind.Unspecified);
            copia.FechaHasta = TimeZoneInfo.ConvertTimeToUtc(dtLima, LimaTimeZone).ToString("o");
        }

        return copia;
    }

    private static DateTime ParsearFechaTexto(string texto)
    {
        string[] formatos = [ "yyyy-MM-dd", "dd/MM/yyyy", "dd/MM/yy", "yyyy-MM-ddTHH:mm:ss", "yyyy-MM-ddTHH:mm:ssZ" ];
        if (DateTime.TryParseExact(texto.Trim(), formatos, CultureInfo.InvariantCulture, DateTimeStyles.None, out var d))
        {
            return d;
        }

        if (DateTime.TryParse(texto.Trim(), out var general))
        {
            return general;
        }

        return DateTime.UtcNow;
    }

    private static DateTime ParsearFechaLimaAUtc(string? fechaTexto)
    {
        if (string.IsNullOrWhiteSpace(fechaTexto))
        {
            return DateTime.UtcNow;
        }

        var baseDate = ParsearFechaTexto(fechaTexto);
        var limaUnspecified = new DateTime(baseDate.Year, baseDate.Month, baseDate.Day, baseDate.Hour, baseDate.Minute, baseDate.Second, DateTimeKind.Unspecified);
        return TimeZoneInfo.ConvertTimeToUtc(limaUnspecified, LimaTimeZone);
    }

    private static (DateTime InicioUtc, DateTime FinUtc) ObtenerRangoDiaUtc(DateTime fechaUtc)
    {
        var lima = TimeZoneInfo.ConvertTimeFromUtc(fechaUtc, LimaTimeZone);
        var inicioLima = new DateTime(lima.Year, lima.Month, lima.Day, 0, 0, 0, DateTimeKind.Unspecified);
        var finLima = new DateTime(lima.Year, lima.Month, lima.Day, 23, 59, 59, 999, DateTimeKind.Unspecified);

        return (
            TimeZoneInfo.ConvertTimeToUtc(inicioLima, LimaTimeZone),
            TimeZoneInfo.ConvertTimeToUtc(finLima, LimaTimeZone)
        );
    }

    private string NormalizarMetodoPago(string metodo)
    {
        if (string.IsNullOrWhiteSpace(metodo)) return "Efectivo";

        var clean = metodo.Trim();
        var catalogo = _catalogoCache.ObtenerMetodosPago() ?? new List<string> { "Efectivo", "Transferencia", "Yape", "Plin", "Tarjeta", "Depósito" };
        var match = catalogo.FirstOrDefault(m => m.Equals(clean, StringComparison.OrdinalIgnoreCase) ||
                                                 clean.Contains(m, StringComparison.OrdinalIgnoreCase));

        return match ?? clean;
    }

    private static IngresoDiarioResponseDto MapearDto(IngresoDiario e)
    {
        var fechaLima = TimeZoneInfo.ConvertTimeFromUtc(e.Fecha, LimaTimeZone);

        return new IngresoDiarioResponseDto
        {
            Id = e.Id,
            Fecha = fechaLima.ToString("dd/MM/yy"),
            FechaIso = fechaLima.ToString("yyyy-MM-dd"),
            FechaUtc = e.Fecha,
            Descripcion = e.Descripcion,
            Monto = e.Monto,
            MetodoPago = e.MetodoPago,
            ProyectoId = e.ProyectoId,
            ProyectoTitulo = e.ProyectoTitulo,
            ManzanaId = e.ManzanaId,
            ManzanaNombre = e.ManzanaNombre,
            LoteId = e.LoteId,
            NumeroLote = e.NumeroLote,
            ClienteId = e.ClienteId,
            ClienteNombre = e.ClienteNombre,
            NumeroOperacion = e.NumeroOperacion,
            UsuarioRegistro = e.UsuarioRegistro,
            FechaCreacion = e.FechaCreacion
        };
    }
}
