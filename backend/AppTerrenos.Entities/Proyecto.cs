namespace AppTerrenos.Entities;

public class Proyecto
{
    public string Id { get; set; } = string.Empty;
    public string Titulo { get; set; } = string.Empty;
    public string Ubicacion { get; set; } = string.Empty;
    public string? Descripcion { get; set; }
    public int TotalLotes { get; set; }
    public int LotesVendidos { get; set; }
    public int LotesReservados { get; set; }
    public int LotesDisponibles { get; set; }
    public string? RangoPrecio { get; set; }
    public string? ImagenUrl { get; set; }
    public string? AreaTotal { get; set; }
    public int? ProvinciaId { get; set; }
    public int? DistritoId { get; set; }
    public int? CiudadId { get; set; }
    public string? Provincia { get; set; }
    public string? Distrito { get; set; }
    public string? Ciudad { get; set; }
    public string? PartidaRegistral { get; set; }
    public string? Perimetro { get; set; }
    public DateTime FechaRegistro { get; set; }
    public bool Activo { get; set; } = true;
    public int? EmpresaId { get; set; }
    public string? EmpresaNombre { get; set; }
}
