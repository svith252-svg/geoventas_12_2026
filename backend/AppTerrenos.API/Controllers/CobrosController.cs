using System;
using System.Collections.Generic;
using System.Data;
using System.Data.Common;
using System.Linq;
using System.Text.Json;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Configuration;
using AppTerrenos.DAL.ApplicationBlocks;
using AppTerrenos.Entities.Common;

namespace AppTerrenos.API.Controllers;

public class ItemCobroDto
{
    public string Id { get; set; } = string.Empty;
    public int SimulacionId { get; set; }
    public string? CodigoSimulacion { get; set; }
    public string? ProyectoId { get; set; }
    public string? ProyectoTitulo { get; set; }
    public string? LoteId { get; set; }
    public string? Manzana { get; set; }
    public string? LoteNumero { get; set; }
    public string? ClienteNombre { get; set; }
    public string? ClienteDocumento { get; set; }
    public string? ClienteTelefono { get; set; }
    public int CuotaNumero { get; set; }
    public int TotalCuotas { get; set; }
    public decimal MontoCuota { get; set; }
    public string FechaVencimiento { get; set; } = string.Empty;
    public DateTime? FechaVencimientoDate { get; set; }
    public int DiasVencido { get; set; }
    public string Estado { get; set; } = "Por Vencer"; // "Vencido", "Por Vencer", "Pagado"
    public decimal MontoPagado { get; set; }
    public decimal SaldoPendiente { get; set; }
}

public class ResumenCobrosDto
{
    public decimal TotalVencido { get; set; }
    public int CantidadVencidos { get; set; }
    public decimal TotalPorVencer { get; set; }
    public int CantidadPorVencer { get; set; }
    public int MaxDiasVencido { get; set; }
    public List<ItemCobroDto> Items { get; set; } = new();
}

internal class PagoInfoAux
{
    public string Concepto { get; set; } = string.Empty;
    public decimal Monto { get; set; }
    public DateTime Fecha { get; set; }
}

internal class CronoFilaAux
{
    public int NumCuota { get; set; }
    public decimal Cuota { get; set; }
    public string FechaVencimiento { get; set; } = string.Empty;
}

[ApiController]
[Authorize(Roles = "Owner,Propietario,Administrador,Gerente,Cajero")]
[Route("api/[controller]")]
public class CobrosController : ControllerBase
{
    private readonly string _connectionString;

    public CobrosController(IConfiguration configuration)
    {
        _connectionString = configuration.GetConnectionString("DefaultConnection")
            ?? configuration.GetConnectionString("SqlServerConnection")
            ?? string.Empty;
    }

    /// <summary>
    /// Consulta las cuotas vencidas y por vencer con filtros opcionales.
    /// </summary>
    [HttpGet]
    public async Task<IActionResult> Listar(
        [FromQuery] string? tab = "vencidos", // "vencidos", "por_vencer", "fechas"
        [FromQuery] DateTime? fechaDesde = null,
        [FromQuery] DateTime? fechaHasta = null,
        [FromQuery] string? proyectoId = null,
        [FromQuery] string? busqueda = null)
    {
        try
        {
            var items = await ObtenerTodosLosCobrosAsync();

            // Filtrar por proyecto si se especifica
            if (!string.IsNullOrWhiteSpace(proyectoId))
            {
                items = items.Where(x => string.Equals(x.ProyectoId, proyectoId, StringComparison.OrdinalIgnoreCase)).ToList();
            }

            // Filtrar por búsqueda textual
            if (!string.IsNullOrWhiteSpace(busqueda))
            {
                var q = busqueda.Trim().ToLowerInvariant();
                items = items.Where(x =>
                    (x.ClienteNombre?.ToLowerInvariant().Contains(q) ?? false) ||
                    (x.ClienteDocumento?.ToLowerInvariant().Contains(q) ?? false) ||
                    (x.ProyectoTitulo?.ToLowerInvariant().Contains(q) ?? false) ||
                    (x.Manzana?.ToLowerInvariant().Contains(q) ?? false) ||
                    (x.LoteNumero?.ToLowerInvariant().Contains(q) ?? false)
                ).ToList();
            }

            var hoy = DateTime.Today;
            var limite7Dias = hoy.AddDays(7);

            var itemsVencidos = items.Where(x => x.Estado == "Vencido").ToList();
            // Regla estricta: cuotas por vencerse están en el rango de hoy hasta un máximo de 7 días
            var itemsPorVencer7Dias = items.Where(x =>
                x.Estado == "Por Vencer" &&
                x.FechaVencimientoDate.HasValue &&
                x.FechaVencimientoDate.Value.Date >= hoy &&
                x.FechaVencimientoDate.Value.Date <= limite7Dias
            ).ToList();

            var resumen = new ResumenCobrosDto
            {
                TotalVencido = itemsVencidos.Sum(x => x.MontoCuota),
                CantidadVencidos = itemsVencidos.Count,
                TotalPorVencer = itemsPorVencer7Dias.Sum(x => x.MontoCuota),
                CantidadPorVencer = itemsPorVencer7Dias.Count,
                MaxDiasVencido = itemsVencidos.Select(x => x.DiasVencido).DefaultIfEmpty(0).Max()
            };

            // Filtrar según solapa solicitada
            if (string.Equals(tab, "vencidos", StringComparison.OrdinalIgnoreCase))
            {
                // Orden descendente por días vencidos
                resumen.Items = itemsVencidos
                    .OrderByDescending(x => x.DiasVencido)
                    .ThenBy(x => x.FechaVencimientoDate)
                    .ToList();
            }
            else if (string.Equals(tab, "por_vencer", StringComparison.OrdinalIgnoreCase))
            {
                resumen.Items = itemsPorVencer7Dias
                    .OrderBy(x => x.FechaVencimientoDate)
                    .ToList();
            }
            else if (string.Equals(tab, "fechas", StringComparison.OrdinalIgnoreCase))
            {
                var query = items.AsEnumerable();
                if (fechaDesde.HasValue)
                {
                    query = query.Where(x => x.FechaVencimientoDate.HasValue && x.FechaVencimientoDate.Value.Date >= fechaDesde.Value.Date);
                }
                if (fechaHasta.HasValue)
                {
                    query = query.Where(x => x.FechaVencimientoDate.HasValue && x.FechaVencimientoDate.Value.Date <= fechaHasta.Value.Date);
                }
                resumen.Items = query.OrderBy(x => x.FechaVencimientoDate).ToList();
            }
            else
            {
                resumen.Items = items;
            }

            return Ok(new ApiResponse<ResumenCobrosDto>
            {
                Success = true,
                Data = resumen,
                Message = "Cobros consultados exitosamente"
            });
        }
        catch (Exception ex)
        {
            return StatusCode(500, new ApiResponse<ResumenCobrosDto>
            {
                Success = false,
                Message = $"Error al consultar cobros: {ex.Message}"
            });
        }
    }

    private async Task<List<ItemCobroDto>> ObtenerTodosLosCobrosAsync()
    {
        var lista = new List<ItemCobroDto>();
        if (string.IsNullOrWhiteSpace(_connectionString))
            throw new InvalidOperationException("No está configurada la conexión a la base de datos.");

        // 1. Obtener simulaciones con cronograma
        var sqlSimulaciones = @"
            SELECT s.Id, s.Codigo, s.ProyectoId, s.ProyectoTitulo, s.LoteId, s.Manzana, s.LoteNumero,
                   s.ClienteNombre, s.ClienteDocumento, s.CuotaPeriodica, s.TotalCuotas, s.CronogramaJson,
                   c.Telefono AS ClienteTelefono
            FROM dbo.SimulacionesCredito s
            LEFT JOIN dbo.Clientes c
                ON (c.Id = s.ClienteDocumento OR c.Dni = s.ClienteDocumento)
               AND c.EmpresaId = s.EmpresaId
            WHERE s.EmpresaId = dbo.fn_EmpresaActual() AND s.Activo = 1 AND NULLIF(s.CronogramaJson, '') IS NOT NULL;";

        var simulaciones = new List<dynamic>();
        using (var reader = await SqlHelper.ExecuteReaderAsync(_connectionString, CommandType.Text, sqlSimulaciones))
        {
            while (await reader.ReadAsync())
            {
                simulaciones.Add(new
                {
                    Id = Convert.ToInt32(reader["Id"]),
                    Codigo = reader["Codigo"]?.ToString(),
                    ProyectoId = reader["ProyectoId"]?.ToString(),
                    ProyectoTitulo = reader["ProyectoTitulo"]?.ToString(),
                    LoteId = reader["LoteId"]?.ToString(),
                    Manzana = reader["Manzana"]?.ToString(),
                    LoteNumero = reader["LoteNumero"]?.ToString(),
                    ClienteNombre = reader["ClienteNombre"]?.ToString(),
                    ClienteDocumento = reader["ClienteDocumento"]?.ToString(),
                    ClienteTelefono = reader["ClienteTelefono"]?.ToString(),
                    CuotaPeriodica = Convert.ToDecimal(reader["CuotaPeriodica"]),
                    TotalCuotas = Convert.ToInt32(reader["TotalCuotas"]),
                    CronogramaJson = reader["CronogramaJson"]?.ToString()
                });
            }
        }

        // 2. Obtener pagos registrados
        var sqlPagos = @"
            SELECT ProyectoId, ManzanaNombre, NumeroLote, ClienteId, Concepto, Monto, FechaPago 
            FROM dbo.Pagos 
            WHERE EmpresaId = dbo.fn_EmpresaActual() AND Activo = 1;";

        var pagosPorLote = new Dictionary<string, List<PagoInfoAux>>();
        using (var reader = await SqlHelper.ExecuteReaderAsync(_connectionString, CommandType.Text, sqlPagos))
        {
            while (await reader.ReadAsync())
            {
                var pId = reader["ProyectoId"]?.ToString() ?? string.Empty;
                var mz = reader["ManzanaNombre"]?.ToString() ?? string.Empty;
                var loteNum = reader["NumeroLote"]?.ToString() ?? string.Empty;
                var concepto = reader["Concepto"]?.ToString() ?? string.Empty;
                var monto = reader["Monto"] == DBNull.Value ? 0m : Convert.ToDecimal(reader["Monto"]);
                var fecha = reader["FechaPago"] == DBNull.Value ? DateTime.Today : Convert.ToDateTime(reader["FechaPago"]);

                var key = $"{pId}-{mz}-{loteNum}".Trim().ToLowerInvariant();

                if (!pagosPorLote.ContainsKey(key))
                {
                    pagosPorLote[key] = new List<PagoInfoAux>();
                }
                pagosPorLote[key].Add(new PagoInfoAux { Concepto = concepto, Monto = monto, Fecha = fecha });
            }
        }

        var hoy = DateTime.Today;

        // 3. Procesar cronogramas y armar cuotas
        foreach (var sim in simulaciones)
        {
            if (string.IsNullOrWhiteSpace(sim.CronogramaJson)) continue;

            List<CronoFilaAux>? cronograma = null;
            try
            {
                using var doc = JsonDocument.Parse(sim.CronogramaJson);
                var arr = doc.RootElement;
                if (arr.ValueKind == JsonValueKind.Array)
                {
                    cronograma = new List<CronoFilaAux>();
                    foreach (var elem in arr.EnumerateArray())
                    {
                        var numCuota = elem.TryGetProperty("numCuota", out JsonElement pNum) ? pNum.GetInt32() : 0;
                        var cuotaMonto = elem.TryGetProperty("cuota", out JsonElement pC) ? pC.GetDecimal() : (decimal)sim.CuotaPeriodica;
                        var fechaVenc = elem.TryGetProperty("fechaVencimiento", out JsonElement pF) ? (pF.GetString() ?? string.Empty) : string.Empty;
                        cronograma.Add(new CronoFilaAux { NumCuota = numCuota, Cuota = cuotaMonto, FechaVencimiento = fechaVenc });
                    }
                }
            }
            catch
            {
                continue;
            }

            if (cronograma == null || cronograma.Count == 0) continue;

            string loteKey = $"{sim.ProyectoId}-{sim.Manzana}-{sim.LoteNumero}".Trim().ToLowerInvariant();
            var pagosEsteLote = pagosPorLote.ContainsKey(loteKey) ? pagosPorLote[loteKey] : new List<PagoInfoAux>();

            // Calcular abonos acumulados a cuotas (excluyendo separaciones)
            var pagosDeCuotas = pagosEsteLote.Where(p =>
                !p.Concepto.ToLowerInvariant().Contains("separacion") &&
                !p.Concepto.ToLowerInvariant().Contains("separación")
            ).ToList();

            decimal totalPagadoEnCuotas = pagosDeCuotas.Sum(p => p.Monto);
            decimal acumuladorRequerido = 0m;

            foreach (var fila in cronograma)
            {
                int nCuota = fila.NumCuota;
                decimal montoCuota = fila.Cuota;
                acumuladorRequerido += montoCuota;

                // Verificar si esta cuota ya fue pagada
                bool pagada = totalPagadoEnCuotas >= acumuladorRequerido - 0.05m;
                if (pagada) continue; // No mostrar cuotas ya canceladas

                DateTime? vDate = null;
                string fechaStr = fila.FechaVencimiento ?? string.Empty;
                if (!string.IsNullOrWhiteSpace(fechaStr))
                {
                    if (DateTime.TryParseExact(fechaStr, new[] { "dd/MM/yyyy", "d/M/yyyy", "yyyy-MM-dd", "yyyy/MM/dd" },
                        System.Globalization.CultureInfo.InvariantCulture, System.Globalization.DateTimeStyles.None, out var parsed))
                    {
                        vDate = parsed;
                    }
                    else if (DateTime.TryParse(fechaStr, out var dGen))
                    {
                        vDate = dGen;
                    }
                }

                int diasVencido = 0;
                string estado = "Por Vencer";

                if (vDate.HasValue)
                {
                    if (vDate.Value.Date < hoy)
                    {
                        diasVencido = (hoy - vDate.Value.Date).Days;
                        estado = "Vencido";
                    }
                    else
                    {
                        diasVencido = -(vDate.Value.Date - hoy).Days;
                        estado = "Por Vencer";
                    }
                }

                var montoPagadoCuota = Math.Min(
                    montoCuota,
                    Math.Max(0m, totalPagadoEnCuotas - (acumuladorRequerido - montoCuota)));
                var saldoPendiente = Math.Max(0m, montoCuota - montoPagadoCuota);

                lista.Add(new ItemCobroDto
                {
                    Id = $"{sim.Id}-C{nCuota}",
                    SimulacionId = sim.Id,
                    CodigoSimulacion = sim.Codigo,
                    ProyectoId = sim.ProyectoId,
                    ProyectoTitulo = sim.ProyectoTitulo,
                    LoteId = sim.LoteId,
                    Manzana = sim.Manzana,
                    LoteNumero = sim.LoteNumero,
                    ClienteNombre = sim.ClienteNombre,
                    ClienteDocumento = sim.ClienteDocumento,
                    ClienteTelefono = sim.ClienteTelefono,
                    CuotaNumero = nCuota,
                    TotalCuotas = sim.TotalCuotas,
                    MontoCuota = montoCuota,
                    FechaVencimiento = vDate.HasValue ? vDate.Value.ToString("dd/MM/yyyy") : fechaStr,
                    FechaVencimientoDate = vDate,
                    DiasVencido = diasVencido,
                    Estado = estado,
                    MontoPagado = montoPagadoCuota,
                    SaldoPendiente = saldoPendiente
                });
            }
        }

        return lista;
    }
}
