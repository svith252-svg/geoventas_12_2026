using System.ComponentModel.DataAnnotations;

namespace AppTerrenos.Entities.DTOs;

public class PrestamoCreateDto
{
    public DateTime Fecha { get; set; } = DateTime.Today;

    [Required(ErrorMessage = "El concepto del préstamo es obligatorio.")]
    [StringLength(250, ErrorMessage = "El concepto no puede exceder 250 caracteres.")]
    public string Concepto { get; set; } = string.Empty;

    [Range(0.01, 100000000.00, ErrorMessage = "El monto debe ser positivo y razonable.")]
    public decimal Monto { get; set; }

    public bool EsEfectivo { get; set; } = true;
    public bool EsTransferencia { get; set; }
    public DateTime? FechaTransferencia { get; set; }
    public bool EsCheque { get; set; }

    [StringLength(50, ErrorMessage = "El número de cheque no puede exceder 50 caracteres.")]
    public string? NumeroCheque { get; set; }

    [StringLength(50, ErrorMessage = "El número de operación no puede exceder 50 caracteres.")]
    public string? NumeroOperacion { get; set; }

    [StringLength(500, ErrorMessage = "Las observaciones no pueden exceder 500 caracteres.")]
    public string? Observaciones { get; set; }
}

public class PrestamoUpdateDto
{
    public int Id { get; set; }
    public DateTime Fecha { get; set; }

    [Required(ErrorMessage = "El concepto del préstamo es obligatorio.")]
    [StringLength(250, ErrorMessage = "El concepto no puede exceder 250 caracteres.")]
    public string Concepto { get; set; } = string.Empty;

    [Range(0.01, 100000000.00, ErrorMessage = "El monto debe ser positivo y razonable.")]
    public decimal Monto { get; set; }

    public bool EsEfectivo { get; set; }
    public bool EsTransferencia { get; set; }
    public DateTime? FechaTransferencia { get; set; }
    public bool EsCheque { get; set; }

    [StringLength(50, ErrorMessage = "El número de cheque no puede exceder 50 caracteres.")]
    public string? NumeroCheque { get; set; }

    [StringLength(50, ErrorMessage = "El número de operación no puede exceder 50 caracteres.")]
    public string? NumeroOperacion { get; set; }

    [StringLength(500, ErrorMessage = "Las observaciones no pueden exceder 500 caracteres.")]
    public string? Observaciones { get; set; }

    public bool Activo { get; set; } = true;
}

public class PrestamoResponseDto
{
    public int Id { get; set; }
    public DateTime Fecha { get; set; }
    public string Concepto { get; set; } = string.Empty;
    public decimal Monto { get; set; }
    public bool EsEfectivo { get; set; }
    public bool EsTransferencia { get; set; }
    public DateTime? FechaTransferencia { get; set; }
    public bool EsCheque { get; set; }
    public string? NumeroCheque { get; set; }
    public string? NumeroOperacion { get; set; }
    public string? Observaciones { get; set; }
    public DateTime FechaRegistro { get; set; }
    public bool Activo { get; set; }
    public bool Cancelado { get; set; }
    public DateTime? FechaCancelacion { get; set; }
    public int CantidadPagos { get; set; }
    public decimal TotalAbonado { get; set; }
    public decimal SaldoPendiente { get; set; }
    public DateTime? UltimaFechaPago { get; set; }
    public string MetodoPago => EsTransferencia ? "Transferencia" : EsCheque ? "Cheque" : "Efectivo";
}

public class PrestamoPagoDto
{
    public int Id { get; set; }
    public int PrestamoId { get; set; }
    public int NumeroPago { get; set; }
    public DateTime Fecha { get; set; }
    public decimal Monto { get; set; }
    public string MetodoPago { get; set; } = "Efectivo";
    public string? NumeroOperacion { get; set; }
    public string? Observaciones { get; set; }
    public DateTime FechaRegistro { get; set; }
}

public class RegistrarPrestamoPagoDto
{
    public DateTime Fecha { get; set; } = DateTime.Today;

    [Range(0.01, 100000000.00, ErrorMessage = "El monto debe ser positivo y mayor a 0.")]
    public decimal Monto { get; set; }

    [Required(ErrorMessage = "El método de pago es obligatorio.")]
    public string MetodoPago { get; set; } = "Efectivo";

    public string? NumeroOperacion { get; set; }
    public string? Observaciones { get; set; }
}

public class ToggleCanceladoDto
{
    public bool Cancelado { get; set; }
}
