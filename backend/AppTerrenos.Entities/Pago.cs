namespace AppTerrenos.Entities;

public class Pago
{
    public string Id { get; set; } = string.Empty;
    public string ClienteId { get; set; } = string.Empty;
    public string? ClienteNombre { get; set; }
    public string? ClientesIds { get; set; }
    public string? ClientesNombres { get; set; }
    public string? AsesorId { get; set; }
    public string? AsesorNombre { get; set; }
    public string? ProyectoId { get; set; }
    public string? ProyectoNombre { get; set; }
    public string? ManzanaNombre { get; set; }
    public string NumeroLote { get; set; } = string.Empty;
    public decimal Monto { get; set; }
    public DateTime FechaPago { get; set; }
    public string MetodoPago { get; set; } = string.Empty; // 'Transferencia', 'Tarjeta de Crédito', 'Depósito Bancario', 'Efectivo'
    public string Concepto { get; set; } = string.Empty;   // 'Cuota Inicial', 'Reserva', 'Cuota 01', etc.
    public string? NroOperacion { get; set; }
    public int NumeroRecibo { get; set; } = 1;
    public bool Activo { get; set; } = true;
    public bool EsHistorico { get; set; } = false;
    public int? EmpresaId { get; set; }
    public string? EmpresaNombre { get; set; }
}
