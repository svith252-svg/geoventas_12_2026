using System.ComponentModel.DataAnnotations;

namespace AppTerrenos.Entities.DTOs;

public class RegistrarPlanillaComisionDto
{
    [Required(ErrorMessage = "El proyecto es requerido")]
    public string ProyectoId { get; set; } = string.Empty;

    public string? ProyectoNombre { get; set; }

    [Required(ErrorMessage = "El asesor es requerido")]
    public string AsesorId { get; set; } = string.Empty;

    public string? AsesorNombre { get; set; }

    public string? ClienteId { get; set; }
    public string? ClienteNombre { get; set; }

    public string? ManzanaId { get; set; }
    public string? ManzanaNombre { get; set; }
    public string? LoteId { get; set; }
    public string? NumeroLote { get; set; }

    [Range(0.01, 100_000_000, ErrorMessage = "El monto del lote debe ser mayor a 0")]
    public decimal MontoLote { get; set; }

    [Range(0, 100, ErrorMessage = "El porcentaje de comisión debe estar entre 0 y 100")]
    public decimal PorcentajeComision { get; set; }

    [Range(0.01, 100_000_000, ErrorMessage = "El monto de comisión debe ser mayor a 0")]
    public decimal MontoComision { get; set; }

    public DateTime FechaVenta { get; set; } = DateTime.UtcNow;
    public DateTime FechaPago { get; set; } = DateTime.UtcNow;

    public string MetodoPago { get; set; } = "Transferencia";
    public string? NroOperacion { get; set; }
    public string Estado { get; set; } = "Pagado"; // "Pagado", "Pendiente", "Anulado"
    public string? Observaciones { get; set; }
}

public class ActualizarPlanillaComisionDto : RegistrarPlanillaComisionDto
{
    public int Id { get; set; }
}

public class PlanillaComisionResumenDto
{
    public decimal TotalComisionesPagadas { get; set; }
    public decimal TotalComisionesPendientes { get; set; }
    public decimal TotalMontoVentasLotes { get; set; }
    public int TotalRegistros { get; set; }
    public int TotalAsesoresBeneficiados { get; set; }
}
