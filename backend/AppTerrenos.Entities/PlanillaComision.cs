namespace AppTerrenos.Entities;

public class PlanillaComision
{
    public int Id { get; set; }
    public string ProyectoId { get; set; } = string.Empty;
    public string ProyectoNombre { get; set; } = string.Empty;
    public string AsesorId { get; set; } = string.Empty;
    public string AsesorNombre { get; set; } = string.Empty;
    public string? ClienteId { get; set; }
    public string? ClienteNombre { get; set; }
    public string? ManzanaId { get; set; }
    public string? ManzanaNombre { get; set; }
    public string? LoteId { get; set; }
    public string? NumeroLote { get; set; }
    public decimal MontoLote { get; set; }
    public decimal PorcentajeComision { get; set; }
    public decimal MontoComision { get; set; }
    public DateTime FechaVenta { get; set; } = DateTime.UtcNow;
    public DateTime FechaPago { get; set; } = DateTime.UtcNow;
    public string MetodoPago { get; set; } = "Transferencia";
    public string? NroOperacion { get; set; }
    public string Estado { get; set; } = "Pagado"; // "Pagado", "Pendiente", "Anulado"
    public string? Observaciones { get; set; }
    public string? UsuarioRegistro { get; set; }
    public DateTime FechaRegistro { get; set; } = DateTime.UtcNow;
    public bool Activo { get; set; } = true;
    public int? EmpresaId { get; set; }
    public string? EmpresaNombre { get; set; }
}
