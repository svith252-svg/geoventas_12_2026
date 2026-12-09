namespace AppTerrenos.Entities;

public class ArchivoPlano
{
    public string Id { get; set; } = string.Empty;
    public string? ProyectoId { get; set; }
    public string NombreOriginal { get; set; } = string.Empty;
    public string NombreInterno { get; set; } = string.Empty;
    public string Extension { get; set; } = string.Empty;
    public long TamanioBytes { get; set; }
    public string HashSha256 { get; set; } = string.Empty;
    public string? UsuarioSubio { get; set; }
    public DateTime FechaSubida { get; set; } = DateTime.UtcNow;
    public string Estado { get; set; } = "En cola"; // 'En cola', 'Subiendo', 'Validando', 'Convirtiendo', 'Leyendo', 'Listo', 'Error'
    public string? MensajeError { get; set; }
    public int? EmpresaId { get; set; }
    public string? EmpresaNombre { get; set; }
}
