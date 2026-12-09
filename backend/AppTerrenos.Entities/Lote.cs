namespace AppTerrenos.Entities;

public class Lote
{
    public string Id { get; set; } = string.Empty;
    public string ProyectoId { get; set; } = string.Empty;
    public string ManzanaId { get; set; } = string.Empty;
    public string? NombreManzana { get; set; }
    public string Numero { get; set; } = string.Empty;
    public decimal Area { get; set; }
    public decimal Precio { get; set; }
    public string Estado { get; set; } = "Disponible"; // 'Disponible', 'Reservado', 'Vendido'
    public double CoordX { get; set; }
    public double CoordY { get; set; }
    public double PerimetroM { get; set; }
    public string? ArchivoPlanoId { get; set; }
    public string SistemaCoordenadas { get; set; } = "Local";
    public double? AreaDeclaradaM2 { get; set; }
    public List<DTOs.Punto2DDto>? Vertices { get; set; }
    public List<DTOs.Punto2DDto>? VerticesOriginales { get; set; }
    public List<List<DTOs.Punto2DDto>> Huecos { get; set; } = new();
    public List<DTOs.PartePlanoDto> Partes { get; set; } = new();
    public bool Agua { get; set; } = true;
    public bool Luz { get; set; } = true;
    public bool Desague { get; set; } = true;
    public bool Internet { get; set; } = true;
    public DateTime FechaRegistro { get; set; }
    public int? EmpresaId { get; set; }
    public string? EmpresaNombre { get; set; }
    public string? Empresa { get; set; }
}
