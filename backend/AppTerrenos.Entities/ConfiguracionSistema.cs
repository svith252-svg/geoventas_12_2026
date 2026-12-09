namespace AppTerrenos.Entities;

public class ConfiguracionSistema
{
    public int Id { get; set; } = 1;
    public int NumeroCuotas { get; set; } = 12;
    public decimal PorcentajeInicial { get; set; } = 10.00m;
    public decimal PorcentajeFinanciamiento { get; set; } = 90.00m;
    public decimal TasaInteresAnual { get; set; } = 0.00m;
    public int DiaPagoMensual { get; set; } = 15;
    public int DiasVigenciaSeparacion { get; set; } = 15;
    public bool VentaAfectaIgv { get; set; } = true;
    public decimal PorcentajeIgv { get; set; } = 18.00m;
    public string TipoImpresion { get; set; } = "A4";
    public DateTime FechaActualizacion { get; set; } = DateTime.Now;
    public int? EmpresaId { get; set; }
    public string? Empresa { get; set; }
}
