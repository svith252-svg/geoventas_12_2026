namespace AppTerrenos.Entities;

public class Caja
{
    public int Id { get; set; }
    public DateTime FechaApertura { get; set; } = DateTime.Now;
    public string UsuarioApertura { get; set; } = string.Empty;
    public string? UsuarioAperturaRol { get; set; }
    public decimal SaldoApertura { get; set; }
    public string? ObservacionesApertura { get; set; }

    public DateTime? FechaCierre { get; set; }
    public string? UsuarioCierre { get; set; }
    public string? UsuarioCierreRol { get; set; }
    public decimal EntradasContado { get; set; }
    public decimal SalidasContado { get; set; }
    public decimal EntradasResto { get; set; }
    public decimal SalidasResto { get; set; }
    public decimal SaldoCierre { get; set; }
    public decimal Arqueo { get; set; }
    public decimal Descuadre { get; set; }
    public decimal Balance { get; set; }
    public string? ObservacionesCierre { get; set; }

    public string Estado { get; set; } = "Abierta"; // "Abierta" o "Cerrada"
    public string? DesgloseMonedas { get; set; }
    public string? DesgloseApertura { get; set; }
    public DateTime FechaRegistro { get; set; } = DateTime.Now;
    public bool Activo { get; set; } = true;
    public int? EmpresaId { get; set; }
    public string? EmpresaNombre { get; set; }
    public long? UsuarioAperturaCuentaId { get; set; }
    public long? UsuarioCierreCuentaId { get; set; }
}
