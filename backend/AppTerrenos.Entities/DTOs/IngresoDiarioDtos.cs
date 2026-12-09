using System.ComponentModel.DataAnnotations;

namespace AppTerrenos.Entities.DTOs;

/// <summary>
/// DTO de entrada para registrar o actualizar un ingreso diario
/// </summary>
public class IngresoDiarioRequestDto
{
    /// <summary>
    /// Fecha de la operación en formato flexible (dd/MM/yy, dd/MM/yyyy o ISO 8601).
    /// Si es nulo, se asume la fecha y hora actual en zona horaria America/Lima.
    /// </summary>
    public string? Fecha { get; set; }

    [Required(ErrorMessage = "La descripción o concepto es obligatoria.")]
    [StringLength(250, MinimumLength = 1, ErrorMessage = "La descripción debe tener entre 1 y 250 caracteres.")]
    public string Descripcion { get; set; } = string.Empty;

    [Required(ErrorMessage = "El monto es obligatorio.")]
    [Range(0.01, 999999999.99, ErrorMessage = "El monto debe ser un valor positivo mayor a cero.")]
    public decimal Monto { get; set; }

    [Required(ErrorMessage = "El método de pago es obligatorio.")]
    [StringLength(50, ErrorMessage = "El método de pago no debe exceder los 50 caracteres.")]
    public string MetodoPago { get; set; } = "Efectivo";

    public string? ProyectoId { get; set; }
    public string? ManzanaId { get; set; }
    public string? LoteId { get; set; }
    public string? NumeroLote { get; set; }
    public string? ClienteId { get; set; }
    public string? ClienteNombre { get; set; }

    [StringLength(50, ErrorMessage = "El número de operación no debe exceder los 50 caracteres.")]
    public string? NumeroOperacion { get; set; }

    public string? UsuarioRegistro { get; set; }
}

/// <summary>
/// DTO de salida para un ingreso diario
/// </summary>
public class IngresoDiarioResponseDto
{
    public int Id { get; set; }

    /// <summary>
    /// Fecha formateada en zona local Lima (dd/MM/yy) para el frontend
    /// </summary>
    public string Fecha { get; set; } = string.Empty;

    /// <summary>
    /// Fecha en formato estándar ISO 8601 (yyyy-MM-dd)
    /// </summary>
    public string FechaIso { get; set; } = string.Empty;

    /// <summary>
    /// Fecha UTC original de base de datos
    /// </summary>
    public DateTime FechaUtc { get; set; }

    public string Descripcion { get; set; } = string.Empty;
    public decimal Monto { get; set; }
    public string MetodoPago { get; set; } = string.Empty;

    public string? ProyectoId { get; set; }
    public string? ProyectoTitulo { get; set; }

    public string? ManzanaId { get; set; }
    public string? ManzanaNombre { get; set; }

    public string? LoteId { get; set; }
    public string? NumeroLote { get; set; }

    public string? ClienteId { get; set; }
    public string? ClienteNombre { get; set; }

    public string? NumeroOperacion { get; set; }
    public string UsuarioRegistro { get; set; } = string.Empty;
    public DateTime FechaCreacion { get; set; }
}

/// <summary>
/// Parámetros de filtrado y paginación para el listado de ingresos
/// </summary>
public class IngresoDiarioFiltroDto
{
    /// <summary>
    /// Búsqueda por texto en descripción, nombre de cliente, número de lote o número de operación
    /// </summary>
    public string? Texto { get; set; }

    /// <summary>
    /// Límite inferior de fecha (formato dd/MM/yy, dd/MM/yyyy o yyyy-MM-dd)
    /// </summary>
    public string? FechaDesde { get; set; }

    /// <summary>
    /// Límite superior de fecha (formato dd/MM/yy, dd/MM/yyyy o yyyy-MM-dd). Incluye el día completo.
    /// </summary>
    public string? FechaHasta { get; set; }

    /// <summary>
    /// Filtrar por método de pago exacto o coincidencia
    /// </summary>
    public string? MetodoPago { get; set; }

    /// <summary>
    /// Filtrar por proyecto específico
    /// </summary>
    public string? ProyectoId { get; set; }

    /// <summary>
    /// Número de página (1-indexed)
    /// </summary>
    public int Page { get; set; } = 1;

    /// <summary>
    /// Tamaño de página (mínimo 1, máximo 100)
    /// </summary>
    public int PageSize { get; set; } = 20;

    /// <summary>
    /// Campo de ordenamiento: 'fecha', 'monto', 'id'
    /// </summary>
    public string? OrdenPor { get; set; } = "fecha";

    /// <summary>
    /// Dirección: 'desc' o 'asc'
    /// </summary>
    public string? OrdenDireccion { get; set; } = "desc";
}

/// <summary>
/// Respuesta paginada para el listado de ingresos
/// </summary>
public class IngresoDiarioPaginadoDto
{
    public List<IngresoDiarioResponseDto> Items { get; set; } = new();
    public int TotalRegistros { get; set; }
    public int PaginaActual { get; set; }
    public int TotalPaginas { get; set; }
    public int PageSize { get; set; }
    public decimal TotalMonto { get; set; }
}

/// <summary>
/// Resumen de totales de tesorería del día y desglose por método de pago
/// </summary>
public class IngresoDiarioTotalesDto
{
    public decimal TotalDia { get; set; }
    public int CantidadRegistrosDia { get; set; }
    public decimal TotalGeneral { get; set; }
    public int CantidadRegistrosTotal { get; set; }
    public Dictionary<string, decimal> TotalPorMetodoPago { get; set; } = new(StringComparer.OrdinalIgnoreCase);
    public Dictionary<string, int> CantidadPorMetodoPago { get; set; } = new(StringComparer.OrdinalIgnoreCase);
}

/// <summary>
/// Parámetro para la eliminación lógica con auditoría
/// </summary>
public class EliminarIngresoRequestDto
{
    [StringLength(250, ErrorMessage = "El motivo no debe exceder 250 caracteres.")]
    public string? Motivo { get; set; }

    public string? Usuario { get; set; }
}
