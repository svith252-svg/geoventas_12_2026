using System.ComponentModel.DataAnnotations;

namespace AppTerrenos.Entities.DTOs;

public class RegistrarTramoComisionDto
{
    [Required(ErrorMessage = "El nombre del tramo es obligatorio")]
    public string Nombre { get; set; } = string.Empty;

    [Range(0, 100_000_000, ErrorMessage = "El monto mínimo debe ser mayor o igual a 0")]
    public decimal MontoMinimo { get; set; }

    public decimal? MontoMaximo { get; set; }

    [Range(0.01, 100, ErrorMessage = "El porcentaje debe estar entre 0.01 y 100")]
    public decimal Porcentaje { get; set; }

    public string? ProyectoId { get; set; }
    public string? ProyectoNombre { get; set; }
    public string? AsesorId { get; set; }
    public string? AsesorNombre { get; set; }
    public string? Descripcion { get; set; }
    public int Orden { get; set; } = 1;
}

public class ActualizarTramoComisionDto : RegistrarTramoComisionDto
{
    public int Id { get; set; }
}

public class CalcularComisionRequestDto
{
    public decimal MontoLote { get; set; }
    public string? ProyectoId { get; set; }
    public string? AsesorId { get; set; }
}

public class CalcularComisionResponseDto
{
    public decimal MontoLote { get; set; }
    public decimal PorcentajeAplicado { get; set; }
    public decimal MontoComisionCalculado { get; set; }
    public string TramoNombre { get; set; } = string.Empty;
    public string? ProyectoId { get; set; }
    public string? AsesorId { get; set; }
}
