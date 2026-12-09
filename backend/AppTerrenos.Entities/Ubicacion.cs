using System.ComponentModel.DataAnnotations;

namespace AppTerrenos.Entities;

public class Departamento
{
    public int Id { get; set; }
    public string Nombre { get; set; } = string.Empty;
    public string? Codigo { get; set; }
    public int TotalProvincias { get; set; }
    public bool Activo { get; set; } = true;
    public DateTime FechaRegistro { get; set; } = DateTime.UtcNow;
}

public class DepartamentoCatalogoOficialDto
{
    public string Codigo { get; set; } = string.Empty;
    public string Nombre { get; set; } = string.Empty;
}

public class UbicacionCatalogoOficialDto
{
    public string Codigo { get; set; } = string.Empty;
    public string Nombre { get; set; } = string.Empty;
    public string DepartamentoCodigo { get; set; } = string.Empty;
    public string ProvinciaCodigo { get; set; } = string.Empty;
    public string DistritoCodigo { get; set; } = string.Empty;
}

public class CrearDepartamentoDto
{
    [Required(ErrorMessage = "El nombre del departamento es obligatorio.")]
    [StringLength(100, ErrorMessage = "El nombre no puede exceder 100 caracteres.")]
    public string Nombre { get; set; } = string.Empty;

    [StringLength(20, ErrorMessage = "El código o ubigeo no puede exceder 20 caracteres.")]
    public string? Codigo { get; set; }

    public bool Activo { get; set; } = true;
}

public class ActualizarDepartamentoDto
{
    [Required(ErrorMessage = "El nombre del departamento es obligatorio.")]
    [StringLength(100, ErrorMessage = "El nombre no puede exceder 100 caracteres.")]
    public string Nombre { get; set; } = string.Empty;

    [StringLength(20, ErrorMessage = "El código o ubigeo no puede exceder 20 caracteres.")]
    public string? Codigo { get; set; }

    public bool Activo { get; set; } = true;
}

public class Provincia
{
    public int Id { get; set; }
    public string Nombre { get; set; } = string.Empty;
    public string? Codigo { get; set; }
    public string? Departamento { get; set; }
    public int TotalDistritos { get; set; }
    public bool Activo { get; set; } = true;
    public DateTime FechaRegistro { get; set; } = DateTime.UtcNow;
    public int? EmpresaId { get; set; }
    public string? EmpresaNombre { get; set; }
    public string? Empresa { get; set; }
}

public class CrearProvinciaDto
{
    [Required(ErrorMessage = "El nombre de la provincia es obligatorio.")]
    [StringLength(100, ErrorMessage = "El nombre no puede exceder 100 caracteres.")]
    public string Nombre { get; set; } = string.Empty;

    [StringLength(20, ErrorMessage = "El código no puede exceder 20 caracteres.")]
    public string? Codigo { get; set; }

    [StringLength(100, ErrorMessage = "El departamento no puede exceder 100 caracteres.")]
    public string? Departamento { get; set; }

    public int DepartamentoId { get; set; }

    public bool Activo { get; set; } = true;
    public int? EmpresaId { get; set; }
    public string? Empresa { get; set; }
}

public class ActualizarProvinciaDto
{
    [Required(ErrorMessage = "El nombre de la provincia es obligatorio.")]
    [StringLength(100, ErrorMessage = "El nombre no puede exceder 100 caracteres.")]
    public string Nombre { get; set; } = string.Empty;

    [StringLength(20, ErrorMessage = "El código no puede exceder 20 caracteres.")]
    public string? Codigo { get; set; }

    [StringLength(100, ErrorMessage = "El departamento no puede exceder 100 caracteres.")]
    public string? Departamento { get; set; }

    public int DepartamentoId { get; set; }

    public bool Activo { get; set; } = true;
    public int? EmpresaId { get; set; }
    public string? Empresa { get; set; }
}

public class Distrito
{
    public int Id { get; set; }
    public int ProvinciaId { get; set; }
    public string? ProvinciaNombre { get; set; }
    public string Nombre { get; set; } = string.Empty;
    public string? Codigo { get; set; }
    public int TotalCiudades { get; set; }
    public bool Activo { get; set; } = true;
    public DateTime FechaRegistro { get; set; } = DateTime.UtcNow;
    public int? EmpresaId { get; set; }
    public string? EmpresaNombre { get; set; }
    public string? Empresa { get; set; }
}

public class CrearDistritoDto
{
    [Required(ErrorMessage = "La provincia asociada es obligatoria.")]
    public int ProvinciaId { get; set; }

    [Required(ErrorMessage = "El nombre del distrito es obligatorio.")]
    [StringLength(100, ErrorMessage = "El nombre no puede exceder 100 caracteres.")]
    public string Nombre { get; set; } = string.Empty;

    [StringLength(20, ErrorMessage = "El código no puede exceder 20 caracteres.")]
    public string? Codigo { get; set; }

    public bool Activo { get; set; } = true;
    public int? EmpresaId { get; set; }
    public string? Empresa { get; set; }
}

public class ActualizarDistritoDto
{
    [Required(ErrorMessage = "La provincia asociada es obligatoria.")]
    public int ProvinciaId { get; set; }

    [Required(ErrorMessage = "El nombre del distrito es obligatorio.")]
    [StringLength(100, ErrorMessage = "El nombre no puede exceder 100 caracteres.")]
    public string Nombre { get; set; } = string.Empty;

    [StringLength(20, ErrorMessage = "El código no puede exceder 20 caracteres.")]
    public string? Codigo { get; set; }

    public bool Activo { get; set; } = true;
    public int? EmpresaId { get; set; }
    public string? Empresa { get; set; }
}

public class Ciudad
{
    public int Id { get; set; }
    public int DistritoId { get; set; }
    public string? DistritoNombre { get; set; }
    public int ProvinciaId { get; set; }
    public string? ProvinciaNombre { get; set; }
    public string Nombre { get; set; } = string.Empty;
    public string? CodigoPostal { get; set; }
    public bool Activo { get; set; } = true;
    public DateTime FechaRegistro { get; set; } = DateTime.UtcNow;
    public int? EmpresaId { get; set; }
    public string? EmpresaNombre { get; set; }
    public string? Empresa { get; set; }
}

public class CrearCiudadDto
{
    [Required(ErrorMessage = "El distrito asociado es obligatorio.")]
    public int DistritoId { get; set; }

    [Required(ErrorMessage = "El nombre de la ciudad o localidad es obligatorio.")]
    [StringLength(100, ErrorMessage = "El nombre no puede exceder 100 caracteres.")]
    public string Nombre { get; set; } = string.Empty;

    [StringLength(20, ErrorMessage = "El código postal no puede exceder 20 caracteres.")]
    public string? CodigoPostal { get; set; }

    public bool Activo { get; set; } = true;
    public int? EmpresaId { get; set; }
    public string? Empresa { get; set; }
}

public class ActualizarCiudadDto
{
    [Required(ErrorMessage = "El distrito asociado es obligatorio.")]
    public int DistritoId { get; set; }

    [Required(ErrorMessage = "El nombre de la ciudad o localidad es obligatorio.")]
    [StringLength(100, ErrorMessage = "El nombre no puede exceder 100 caracteres.")]
    public string Nombre { get; set; } = string.Empty;

    [StringLength(20, ErrorMessage = "El código postal no puede exceder 20 caracteres.")]
    public string? CodigoPostal { get; set; }

    public bool Activo { get; set; } = true;
    public int? EmpresaId { get; set; }
    public string? Empresa { get; set; }
}
