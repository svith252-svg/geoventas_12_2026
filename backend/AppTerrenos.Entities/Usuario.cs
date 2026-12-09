namespace AppTerrenos.Entities;

public class Usuario
{
    public int UsuarioId { get; set; }
    public string Correo { get; set; } = string.Empty;
    public string? Celular { get; set; }
    public string Nombres { get; set; } = string.Empty;
    public string Apellidos { get; set; } = string.Empty;
    public string Clave { get; set; } = "123";
    public DateTime FechaRegistro { get; set; } = DateTime.UtcNow;
    public bool Activo { get; set; } = true;
    public string Perfil { get; set; } = "Administrador";
    public string? PermisosJson { get; set; }
    public int? EmpresaId { get; set; }
    public string? EmpresaNombre { get; set; }
}
