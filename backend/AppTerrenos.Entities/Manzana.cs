namespace AppTerrenos.Entities;

public class Manzana
{
    public string Id { get; set; } = string.Empty;
    public string ProyectoId { get; set; } = string.Empty;
    public string Nombre { get; set; } = string.Empty;
    public int TotalLotes { get; set; }
    public int? EmpresaId { get; set; }
    public string? EmpresaNombre { get; set; }
}
