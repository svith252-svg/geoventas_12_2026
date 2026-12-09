namespace AppTerrenos.Entities;

public class ComprobantePago
{
    public int Id { get; set; }
    public string TipoComprobante { get; set; } = "Boleta"; // 'Boleta' o 'Factura'
    public string Serie { get; set; } = "B001";              // 'B001', 'F001'
    public int Numero { get; set; }
    public string NumeroComprobante { get; set; } = string.Empty; // 'B001-00000001'
    public string TipoDocumento { get; set; } = "DNI";      // 'DNI', 'RUC'
    public string NumeroDocumento { get; set; } = string.Empty;
    public string NombreCliente { get; set; } = string.Empty;
    public string? Direccion { get; set; }
    public string Concepto { get; set; } = string.Empty;
    public string Moneda { get; set; } = "PEN";
    public decimal MontoTotal { get; set; }
    public decimal Subtotal { get; set; }
    public decimal Igv { get; set; }
    public decimal PorcentajeIgv { get; set; } = 18.00m;
    public bool VentaAfectaIgv { get; set; } = true;
    public string? MetodoPago { get; set; }
    public string? NroOperacion { get; set; }
    public DateTime FechaEmision { get; set; } = DateTime.UtcNow;
    public string? PagoId { get; set; }
    public string? ClienteId { get; set; }
    public string? ProyectoId { get; set; }
    public string? ProyectoNombre { get; set; }
    public string? ManzanaNombre { get; set; }
    public string? NumeroLote { get; set; }
    public string? AsesorId { get; set; }
    public string? AsesorNombre { get; set; }
    public string Estado { get; set; } = "Emitido";
    public string? Observaciones { get; set; }
    public int? EmpresaId { get; set; }
    public string? Empresa { get; set; }
    public string? CreadoPor { get; set; }
}

