namespace AppTerrenos.Entities;

public class Egreso
{
    public int Id { get; set; }
    public DateTime Fecha { get; set; } = DateTime.UtcNow;
    public decimal Monto { get; set; }
    public string Descripcion { get; set; } = string.Empty;
    public string TipoPago { get; set; } = "Efectivo"; // 'Efectivo', 'Transferencia', 'Yape / Plin', 'Cheque', 'Tarjeta'
    public string? NumeroOperacion { get; set; }
    public string NombreReceptor { get; set; } = string.Empty;
    public string? DniReceptor { get; set; }
    public string? CelularReceptor { get; set; }
    public string? ComprobanteUrl { get; set; }
    public DateTime FechaRegistro { get; set; } = DateTime.UtcNow;
    public bool Activo { get; set; } = true;
    public int? EmpresaId { get; set; }
    public string? EmpresaNombre { get; set; }
    public int? CajaId { get; set; }
    public long? RegistradoPorCuentaId { get; set; }
    public string? UsuarioEmail { get; set; }
    public string? UsuarioRol { get; set; }
}
