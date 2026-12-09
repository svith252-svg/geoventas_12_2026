namespace AppTerrenos.Entities;

public class PrestamoPago
{
    public int Id { get; set; }
    public int PrestamoId { get; set; }
    public int NumeroPago { get; set; }
    public DateTime Fecha { get; set; } = DateTime.Today;
    public decimal Monto { get; set; }
    public string MetodoPago { get; set; } = "Efectivo";
    public string? NumeroOperacion { get; set; }
    public string? Observaciones { get; set; }
    public DateTime FechaRegistro { get; set; } = DateTime.Now;
    public bool Activo { get; set; } = true;
}
