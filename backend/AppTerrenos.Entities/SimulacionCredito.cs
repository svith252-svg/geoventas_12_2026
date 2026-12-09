using System;

namespace AppTerrenos.Entities;

public class SimulacionCredito
{
    public int Id { get; set; }
    public int? EmpresaId { get; set; } = 1;
    public string Codigo { get; set; } = string.Empty;
    public string? ProyectoId { get; set; }
    public string? ProyectoTitulo { get; set; }
    public string? AsesorId { get; set; }
    public string? AsesorNombre { get; set; }
    public string? LoteId { get; set; }
    public string? Manzana { get; set; }
    public string? LoteNumero { get; set; }
    public string? ClienteNombre { get; set; }
    public string? ClienteDocumento { get; set; }
    public decimal PrecioLote { get; set; }
    public decimal CuotaInicial { get; set; }
    public decimal SaldoFinanciar { get; set; }
    public decimal TasaInteresAnual { get; set; }
    public string? FechaPagoCuota { get; set; }
    public int NumeroMeses { get; set; }
    public string FrecuenciaPago { get; set; } = "mensual";
    public decimal CuotaPeriodica { get; set; }
    public int TotalCuotas { get; set; }
    public decimal TotalIntereses { get; set; }
    public decimal TotalAmortizacion { get; set; }
    public decimal TotalPagar { get; set; }
    public string? CronogramaJson { get; set; }
    public string? Observaciones { get; set; }
    public string? UsuarioCreacion { get; set; }
    public DateTime FechaCreacion { get; set; } = DateTime.Now;
    public bool Activo { get; set; } = true;
    public bool TieneCronograma { get; set; }
}
