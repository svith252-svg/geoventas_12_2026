using System.ComponentModel.DataAnnotations;

namespace AppTerrenos.Entities.DTOs;

public class AperturaCajaDto
{
    [StringLength(100, ErrorMessage = "El nombre del usuario no puede exceder 100 caracteres.")]
    public string? UsuarioApertura { get; set; }

    [Range(0.00, 10000000.00, ErrorMessage = "El saldo de apertura no puede ser negativo ni exceder 10,000,000.")]
    public decimal SaldoApertura { get; set; }

    [StringLength(250, ErrorMessage = "Las observaciones no pueden exceder 250 caracteres.")]
    public string? ObservacionesApertura { get; set; }

    public string? DesgloseMonedas { get; set; }
    public string? DesgloseApertura { get; set; }
}

public class CierreCajaDto
{
    [Range(1, int.MaxValue, ErrorMessage = "El ID de la caja a cerrar es inválido.")]
    public int Id { get; set; }

    [StringLength(100, ErrorMessage = "El usuario de cierre no puede exceder 100 caracteres.")]
    public string? UsuarioCierre { get; set; }

    [Range(0.00, 100000000.00, ErrorMessage = "Monto de entradas al contado inválido.")]
    public decimal EntradasContado { get; set; }

    [Range(0.00, 100000000.00, ErrorMessage = "Monto de salidas al contado inválido.")]
    public decimal SalidasContado { get; set; }

    [Range(0.00, 100000000.00, ErrorMessage = "Monto de otras entradas inválido.")]
    public decimal EntradasResto { get; set; }

    [Range(0.00, 100000000.00, ErrorMessage = "Monto de otras salidas inválido.")]
    public decimal SalidasResto { get; set; }

    public decimal SaldoCierre { get; set; }

    [Range(0.00, 100000000.00, ErrorMessage = "El monto arqueado en efectivo debe ser mayor o igual a 0.")]
    public decimal Arqueo { get; set; }

    public decimal Descuadre { get; set; }
    public decimal Balance { get; set; }

    [StringLength(500, ErrorMessage = "Las observaciones de cierre no pueden exceder 500 caracteres.")]
    public string? ObservacionesCierre { get; set; }

    public string? DesgloseMonedas { get; set; }
}

public class CajaResumenDto
{
    public int Id { get; set; }
    public DateTime FechaApertura { get; set; }
    public string UsuarioApertura { get; set; } = string.Empty;
    public decimal SaldoApertura { get; set; }
    public string? ObservacionesApertura { get; set; }
    public DateTime? FechaCierre { get; set; }
    public string? UsuarioCierre { get; set; }
    public decimal EntradasContado { get; set; }
    public decimal SalidasContado { get; set; }
    public decimal EntradasResto { get; set; }
    public decimal SalidasResto { get; set; }
    public decimal SaldoCierre { get; set; }
    public decimal Arqueo { get; set; }
    public decimal Descuadre { get; set; }
    public decimal Balance { get; set; }
    public string? ObservacionesCierre { get; set; }
    public string Estado { get; set; } = "Abierta";
    public string? DesgloseMonedas { get; set; }
    public string? DesgloseApertura { get; set; }
    public decimal TotalEntradas => EntradasContado + EntradasResto;
    public decimal TotalSalidas => SalidasContado + SalidasResto;
}
