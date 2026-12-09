namespace AppTerrenos.Entities;

public class Prestamo
{
    public int Id { get; set; }
    public DateTime Fecha { get; set; } = DateTime.Today;
    public string Concepto { get; set; } = string.Empty;
    public decimal Monto { get; set; }
    public bool EsEfectivo { get; set; } = true;
    public bool EsTransferencia { get; set; }
    public DateTime? FechaTransferencia { get; set; }
    public bool EsCheque { get; set; }
    public string? NumeroCheque { get; set; }
    public string? NumeroOperacion { get; set; }
    public string? Observaciones { get; set; }
    public DateTime FechaRegistro { get; set; } = DateTime.Now;
    public bool Activo { get; set; } = true;
    public bool Cancelado { get; set; } = false;
    public DateTime? FechaCancelacion { get; set; }
    public int CantidadPagos { get; set; } = 0;
    public decimal TotalAbonado { get; set; } = 0m;
    public decimal SaldoPendiente { get; set; } = 0m;
    public DateTime? UltimaFechaPago { get; set; }
    public int? EmpresaId { get; set; }
    public string? EmpresaNombre { get; set; }
    public int? CajaId { get; set; }
    public long? RegistradoPorCuentaId { get; set; }
    public string? UsuarioEmail { get; set; }
    public string? UsuarioRol { get; set; }
}
