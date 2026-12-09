using System.ComponentModel.DataAnnotations;

namespace AppTerrenos.Entities.DTOs;

public class CrearEmpresaDto
{
    [Required(ErrorMessage = "El nombre de la empresa es obligatorio.")]
    [StringLength(150, ErrorMessage = "El nombre no puede exceder 150 caracteres.")]
    public string Nombre { get; set; } = string.Empty;

    [Required(ErrorMessage = "La dirección de la empresa es obligatoria.")]
    [StringLength(250, ErrorMessage = "La dirección no puede exceder 250 caracteres.")]
    public string Direccion { get; set; } = string.Empty;

    [Required(ErrorMessage = "El teléfono de la empresa es obligatorio.")]
    [StringLength(50, ErrorMessage = "El teléfono no puede exceder 50 caracteres.")]
    public string Telefono { get; set; } = string.Empty;

    [StringLength(500, ErrorMessage = "La URL del logo no puede exceder 500 caracteres.")]
    public string? ImagenUrl { get; set; }

    [RegularExpression(@"^(10|20|15|16|17)\d{9}$", ErrorMessage = "El RUC debe tener 11 dígitos con formato peruano válido.")]
    public string? Ruc { get; set; }

    [EmailAddress(ErrorMessage = "El formato del correo corporativo no es válido.")]
    [StringLength(150, ErrorMessage = "El correo no puede exceder 150 caracteres.")]
    public string? Email { get; set; }

    [StringLength(150, ErrorMessage = "La clave de suscripción no puede exceder 150 caracteres.")]
    public string? Suscripcion { get; set; }

    public string? ClaveOwner { get; set; }
}

public class ActualizarEmpresaDto
{
    [Required(ErrorMessage = "El nombre de la empresa es obligatorio.")]
    [StringLength(150, ErrorMessage = "El nombre no puede exceder 150 caracteres.")]
    public string Nombre { get; set; } = string.Empty;

    [Required(ErrorMessage = "La dirección de la empresa es obligatoria.")]
    [StringLength(250, ErrorMessage = "La dirección no puede exceder 250 caracteres.")]
    public string Direccion { get; set; } = string.Empty;

    [Required(ErrorMessage = "El teléfono de la empresa es obligatorio.")]
    [StringLength(50, ErrorMessage = "El teléfono no puede exceder 50 caracteres.")]
    public string Telefono { get; set; } = string.Empty;

    [StringLength(500, ErrorMessage = "La URL del logo no puede exceder 500 caracteres.")]
    public string? ImagenUrl { get; set; }

    [RegularExpression(@"^(10|20|15|16|17)\d{9}$", ErrorMessage = "El RUC debe tener 11 dígitos con formato peruano válido.")]
    public string? Ruc { get; set; }

    [EmailAddress(ErrorMessage = "El formato del correo corporativo no es válido.")]
    [StringLength(150, ErrorMessage = "El correo no puede exceder 150 caracteres.")]
    public string? Email { get; set; }

    [StringLength(150, ErrorMessage = "La clave de suscripción no puede exceder 150 caracteres.")]
    public string? Suscripcion { get; set; }

    public string? ClaveOwner { get; set; }

    public bool Activo { get; set; } = true;
}
