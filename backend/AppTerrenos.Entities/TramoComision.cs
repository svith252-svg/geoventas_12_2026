namespace AppTerrenos.Entities;

public class TramoComision
{
    public int Id { get; set; }
    public string Nombre { get; set; } = string.Empty;
    public decimal MontoMinimo { get; set; }
    public decimal? MontoMaximo { get; set; }
    public decimal Porcentaje { get; set; }
    public string? ProyectoId { get; set; }
    public string? ProyectoNombre { get; set; }
    public string? AsesorId { get; set; }
    public string? AsesorNombre { get; set; }
    public string? Descripcion { get; set; }
    public int Orden { get; set; } = 1;
    public bool Activo { get; set; } = true;
    public DateTime FechaRegistro { get; set; } = DateTime.UtcNow;
    public int? EmpresaId { get; set; }
    public string? EmpresaNombre { get; set; }
}
