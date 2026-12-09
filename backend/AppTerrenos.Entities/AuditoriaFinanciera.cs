namespace AppTerrenos.Entities;

public class AuditoriaFinanciera
{
    public int Id { get; set; }
    public string Entidad { get; set; } = string.Empty;
    public string EntidadId { get; set; } = string.Empty;
    public string Accion { get; set; } = string.Empty;
    public string Usuario { get; set; } = string.Empty;
    public string Rol { get; set; } = string.Empty;
    public string? IpAddress { get; set; }
    public string? ValoresAntesJson { get; set; }
    public string? ValoresDespuesJson { get; set; }
    public DateTime Fecha { get; set; } = DateTime.UtcNow;
    public int? EmpresaId { get; set; }
    public string? EmpresaNombre { get; set; }
}
