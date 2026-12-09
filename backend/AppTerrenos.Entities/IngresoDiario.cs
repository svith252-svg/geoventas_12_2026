namespace AppTerrenos.Entities;

/// <summary>
/// Representa un ingreso diario de dinero en tesorería asociado a ventas, reservas o cuotas de lotes.
/// </summary>
public class IngresoDiario
{
    public int Id { get; set; }

    /// <summary>
    /// Fecha de la operación. Guardada en UTC en base de datos e interpretada en UTC-5 (America/Lima).
    /// </summary>
    public DateTime Fecha { get; set; } = DateTime.UtcNow;

    /// <summary>
    /// Concepto o descripción del movimiento financiero (Obligatorio).
    /// </summary>
    public string Descripcion { get; set; } = string.Empty;

    /// <summary>
    /// Monto del ingreso en moneda Soles (PEN). Precisión monetaria (18,2). Obligatorio y mayor a 0.
    /// </summary>
    public decimal Monto { get; set; }

    /// <summary>
    /// Método de pago: Efectivo, Transferencia, Yape, Plin, Tarjeta, Depósito.
    /// </summary>
    public string MetodoPago { get; set; } = "Efectivo";

    /// <summary>
    /// Claves foráneas opcionales con integridad referencial
    /// </summary>
    public string? ProyectoId { get; set; }
    public string? ManzanaId { get; set; }
    public string? LoteId { get; set; }
    public string? ClienteId { get; set; }

    /// <summary>
    /// Número de operación bancaria, voucher o vale de caja (Único por método y fecha).
    /// </summary>
    public string? NumeroOperacion { get; set; }

    /// <summary>
    /// Usuario responsable del registro
    /// </summary>
    public string UsuarioRegistro { get; set; } = "Sistema";

    /// <summary>
    /// Fecha y hora UTC del registro en el sistema
    /// </summary>
    public DateTime FechaCreacion { get; set; } = DateTime.UtcNow;

    /// <summary>
    /// Control de borrado lógico y trazabilidad de auditoría
    /// </summary>
    public bool EsEliminado { get; set; } = false;
    public DateTime? FechaEliminacion { get; set; }
    public string? UsuarioEliminacion { get; set; }
    public string? MotivoEliminacion { get; set; }

    // Propiedades proyectadas para consultas optimizadas (sin consultas N+1)
    public string? ProyectoTitulo { get; set; }
    public string? ManzanaNombre { get; set; }
    public string? NumeroLote { get; set; }
    public string? ClienteNombre { get; set; }
    public int? EmpresaId { get; set; }
    public int? CajaId { get; set; }
    public long? RegistradoPorCuentaId { get; set; }
    public string? EmpresaNombre { get; set; }
}
