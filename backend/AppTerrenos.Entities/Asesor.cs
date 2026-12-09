namespace AppTerrenos.Entities;

public class Asesor
{
    public string Id { get; set; } = string.Empty;
    public string Nombre { get; set; } = string.Empty;
    public string? Telefono { get; set; }
    public string? Email { get; set; }
    public string? Dni { get; set; }
    public int TotalVentas { get; set; }
    public decimal Calificacion { get; set; } = 5.0m;
    public bool Activo { get; set; } = true;
    public DateTime FechaRegistro { get; set; }
    public int? EmpresaId { get; set; }
    public string? EmpresaNombre { get; set; }
    public string? Empresa { get; set; }
}

