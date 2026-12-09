namespace AppTerrenos.Entities;

public class Cliente
{
    public string Id { get; set; } = string.Empty;
    public string Nombre { get; set; } = string.Empty;
    public string? Telefono { get; set; }
    public string? Email { get; set; }
    public string? Dni { get; set; }
    public string? Direccion { get; set; }
    public string? ProyectoInteresadoId { get; set; }
    public string? ProyectoInteresadoTitulo { get; set; }
    public string? LoteInteresado { get; set; }
    public string Estado { get; set; } = "Nuevo"; // 'Interesado', 'Activo', 'Por Firmar', 'Nuevo'
    public string? AsesorId { get; set; }
    public DateTime FechaRegistro { get; set; }
    public int? EmpresaId { get; set; }
    public string? EmpresaNombre { get; set; }
    public string? Empresa { get; set; }
}
