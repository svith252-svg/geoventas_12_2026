using System.ComponentModel.DataAnnotations;

namespace AppTerrenos.Entities.DTOs;

// --- AUTENTICACIÓN / LOGIN ---
public class LoginRequestDto
{
    [Required(ErrorMessage = "El correo electrónico es obligatorio.")]
    [EmailAddress(ErrorMessage = "El formato del correo electrónico no es válido.")]
    [StringLength(150, ErrorMessage = "El correo no puede exceder 150 caracteres.")]
    public string Email { get; set; } = string.Empty;

    [Required(ErrorMessage = "La contraseña es obligatoria.")]
    [StringLength(100, MinimumLength = 1, ErrorMessage = "La contraseña no puede exceder 100 caracteres.")]
    public string Password { get; set; } = string.Empty;

    public int? EmpresaId { get; set; }
}

public class RefreshTokenRequestDto
{
    [Required(ErrorMessage = "El refresh token es obligatorio.")]
    public string RefreshToken { get; set; } = string.Empty;
}

public class SolicitarRecuperacionDto
{
    [Required(ErrorMessage = "El correo electrónico es obligatorio.")]
    [EmailAddress(ErrorMessage = "El formato del correo electrónico no es válido.")]
    [StringLength(150, ErrorMessage = "El correo no puede exceder 150 caracteres.")]
    public string Email { get; set; } = string.Empty;
}

public class CambiarClaveRecuperacionDto
{
    [Required(ErrorMessage = "El correo electrónico es obligatorio.")]
    [EmailAddress(ErrorMessage = "El formato del correo electrónico no es válido.")]
    [StringLength(150, ErrorMessage = "El correo no puede exceder 150 caracteres.")]
    public string Email { get; set; } = string.Empty;

    [Required(ErrorMessage = "El código de verificación es obligatorio.")]
    [RegularExpression(@"^\d{6}$", ErrorMessage = "El código de verificación debe contener exactamente 6 dígitos.")]
    public string Codigo { get; set; } = string.Empty;

    [Required(ErrorMessage = "La nueva contraseña es obligatoria.")]
    [MinLength(8, ErrorMessage = "La nueva contraseña debe tener al menos 8 caracteres.")]
    [StringLength(100, ErrorMessage = "La contraseña no puede exceder 100 caracteres.")]
    public string NuevaClave { get; set; } = string.Empty;

    [EmailAddress(ErrorMessage = "El nuevo correo electrónico no tiene un formato válido.")]
    [StringLength(150, ErrorMessage = "El correo no puede exceder 150 caracteres.")]
    public string? NuevoEmail { get; set; }
}

public class ConsultaEmpresasEmailDto
{
    [Required(ErrorMessage = "El correo electrónico es obligatorio.")]
    [StringLength(150, ErrorMessage = "El correo no puede exceder 150 caracteres.")]
    public string Email { get; set; } = string.Empty;
}

public class EmpresaAccesoDto
{
    public int EmpresaId { get; set; }
    public string EmpresaNombre { get; set; } = string.Empty;
    public string? Ruc { get; set; }
    public string Rol { get; set; } = string.Empty;
    public string TipoCuenta { get; set; } = "Usuario";
    public string? Nombre { get; set; }
    public string? ImagenUrl { get; set; }
}

public class UsuarioSesionDto
{
    public string Id { get; set; } = string.Empty;
    public string Nombre { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string? Telefono { get; set; }
    public string Rol { get; set; } = "Asesor de Ventas";
    public string? AvatarUrl { get; set; }
    public string Token { get; set; } = string.Empty;
    public string RefreshToken { get; set; } = string.Empty;
    public int ExpiresInSeconds { get; set; } = 900; // 15 minutos
    public int? EmpresaId { get; set; }
    public string? EmpresaNombre { get; set; }
    public bool RequiereSeleccionEmpresa { get; set; } = false;
    public List<EmpresaAccesoDto>? EmpresasDisponibles { get; set; }
    public string? PermisosJson { get; set; }
}

public class UsuarioCredencialDto
{
    public string Id { get; set; } = string.Empty;
    public string Nombre { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string Rol { get; set; } = "Asesor de Ventas";
    public string? AvatarUrl { get; set; }
    public string? Telefono { get; set; }
    public string ClaveHash { get; set; } = string.Empty;
    public string TipoCuenta { get; set; } = "Usuario";
    public int? EmpresaId { get; set; }
    public string? EmpresaNombre { get; set; }
    public string? PermisosJson { get; set; }
}

// --- PROYECTOS ---
public class CrearProyectoDto
{
    public string? Id { get; set; }

    [Required(ErrorMessage = "El título del proyecto es obligatorio.")]
    [StringLength(150, ErrorMessage = "El título no puede exceder 150 caracteres.")]
    public string Titulo { get; set; } = string.Empty;

    [StringLength(250, ErrorMessage = "La ubicación no puede exceder 250 caracteres.")]
    public string? Ubicacion { get; set; }

    [StringLength(1000, ErrorMessage = "La descripción no puede exceder 1000 caracteres.")]
    public string? Descripcion { get; set; }

    [Range(0, 100000, ErrorMessage = "Total de lotes fuera de rango.")]
    public int TotalLotes { get; set; }

    [StringLength(100, ErrorMessage = "El rango de precio no puede exceder 100 caracteres.")]
    public string? RangoPrecio { get; set; }

    [StringLength(500, ErrorMessage = "La URL de imagen no puede exceder 500 caracteres.")]
    public string? ImagenUrl { get; set; }

    [StringLength(50, ErrorMessage = "El área total no puede exceder 50 caracteres.")]
    public string? AreaTotal { get; set; }

    public int? ProvinciaId { get; set; }
    public int? DistritoId { get; set; }
    public int? CiudadId { get; set; }

    [StringLength(100, ErrorMessage = "La provincia no puede exceder 100 caracteres.")]
    public string? Provincia { get; set; }

    [StringLength(100, ErrorMessage = "El distrito no puede exceder 100 caracteres.")]
    public string? Distrito { get; set; }

    [StringLength(100, ErrorMessage = "La ciudad no puede exceder 100 caracteres.")]
    public string? Ciudad { get; set; }

    [StringLength(100, ErrorMessage = "La partida registral no puede exceder 100 caracteres.")]
    public string? PartidaRegistral { get; set; }

    [StringLength(50, ErrorMessage = "El perímetro no puede exceder 50 caracteres.")]
    public string? Perimetro { get; set; }
}

public class ActualizarProyectoDto
{
    [Required(ErrorMessage = "El título del proyecto es obligatorio.")]
    [StringLength(150, ErrorMessage = "El título no puede exceder 150 caracteres.")]
    public string Titulo { get; set; } = string.Empty;

    [StringLength(250, ErrorMessage = "La ubicación no puede exceder 250 caracteres.")]
    public string? Ubicacion { get; set; }

    [StringLength(1000, ErrorMessage = "La descripción no puede exceder 1000 caracteres.")]
    public string? Descripcion { get; set; }

    [StringLength(100, ErrorMessage = "El rango de precio no puede exceder 100 caracteres.")]
    public string? RangoPrecio { get; set; }

    [StringLength(500, ErrorMessage = "La URL de imagen no puede exceder 500 caracteres.")]
    public string? ImagenUrl { get; set; }

    [StringLength(50, ErrorMessage = "El área total no puede exceder 50 caracteres.")]
    public string? AreaTotal { get; set; }

    public int? ProvinciaId { get; set; }
    public int? DistritoId { get; set; }
    public int? CiudadId { get; set; }

    [StringLength(100, ErrorMessage = "La provincia no puede exceder 100 caracteres.")]
    public string? Provincia { get; set; }

    [StringLength(100, ErrorMessage = "El distrito no puede exceder 100 caracteres.")]
    public string? Distrito { get; set; }

    [StringLength(100, ErrorMessage = "La ciudad no puede exceder 100 caracteres.")]
    public string? Ciudad { get; set; }

    [StringLength(100, ErrorMessage = "La partida registral no puede exceder 100 caracteres.")]
    public string? PartidaRegistral { get; set; }

    [StringLength(50, ErrorMessage = "El perímetro no puede exceder 50 caracteres.")]
    public string? Perimetro { get; set; }
}

// --- MANZANAS ---
public class CrearManzanaDto
{
    public string? Id { get; set; }

    [Required(ErrorMessage = "El ID del proyecto es obligatorio.")]
    [StringLength(50, ErrorMessage = "El ID del proyecto no puede exceder 50 caracteres.")]
    public string ProyectoId { get; set; } = string.Empty;

    [Required(ErrorMessage = "El nombre de la manzana es obligatorio.")]
    [StringLength(50, ErrorMessage = "El nombre de la manzana no puede exceder 50 caracteres.")]
    public string Nombre { get; set; } = string.Empty;

    [Range(0, 5000, ErrorMessage = "Total de lotes inválido.")]
    public int TotalLotes { get; set; }
}

public class ActualizarManzanaDto
{
    [Required(ErrorMessage = "El nombre de la manzana es obligatorio.")]
    [StringLength(50, ErrorMessage = "El nombre de la manzana no puede exceder 50 caracteres.")]
    public string Nombre { get; set; } = string.Empty;

    [Range(0, 5000, ErrorMessage = "Total de lotes inválido.")]
    public int TotalLotes { get; set; }
}

// --- LOTES ---
public class CrearLoteDto
{
    public string? Id { get; set; }

    [Required(ErrorMessage = "El ID del proyecto es obligatorio.")]
    public string ProyectoId { get; set; } = string.Empty;

    [Required(ErrorMessage = "El ID de la manzana es obligatorio.")]
    public string ManzanaId { get; set; } = string.Empty;

    [Required(ErrorMessage = "El número de lote es obligatorio.")]
    [StringLength(50, ErrorMessage = "El número de lote no puede exceder 50 caracteres.")]
    public string Numero { get; set; } = string.Empty;

    [Range(0.00, 1000000.00, ErrorMessage = "El área debe ser un valor no negativo.")]
    public decimal Area { get; set; }

    [Range(0.00, 100000000.00, ErrorMessage = "El precio debe ser un valor no negativo.")]
    public decimal Precio { get; set; }

    [StringLength(50, ErrorMessage = "El estado no puede exceder 50 caracteres.")]
    public string Estado { get; set; } = "Disponible";

    public int CoordX { get; set; } = 0;
    public int CoordY { get; set; } = 0;
    public bool Agua { get; set; } = true;
    public bool Luz { get; set; } = true;
    public bool Desague { get; set; } = true;
    public bool Internet { get; set; } = true;
    public int? EmpresaId { get; set; }
    public string? Empresa { get; set; }
}

public class ActualizarLoteDto
{
    [Required(ErrorMessage = "El número de lote es obligatorio.")]
    [StringLength(50, ErrorMessage = "El número de lote no puede exceder 50 caracteres.")]
    public string Numero { get; set; } = string.Empty;

    [Range(0.00, 1000000.00, ErrorMessage = "El área debe ser un valor no negativo.")]
    public decimal Area { get; set; }

    [Range(0.00, 100000000.00, ErrorMessage = "El precio debe ser un valor no negativo.")]
    public decimal Precio { get; set; }

    public string? ManzanaId { get; set; }
    public string? Estado { get; set; }
    public int? CoordX { get; set; }
    public int? CoordY { get; set; }

    public bool Agua { get; set; } = true;
    public bool Luz { get; set; } = true;
    public bool Desague { get; set; } = true;
    public bool Internet { get; set; } = true;
    public int? EmpresaId { get; set; }
    public string? Empresa { get; set; }
}

public class ActualizarEstadoLoteDto
{
    [Required(ErrorMessage = "El nuevo estado es obligatorio.")]
    [StringLength(50, ErrorMessage = "El estado no puede exceder 50 caracteres.")]
    public string NuevoEstado { get; set; } = string.Empty;
}

// --- CLIENTES ---
public class RegistrarClienteDto
{
    public string? Id { get; set; }

    [Required(ErrorMessage = "El nombre del cliente es obligatorio.")]
    [StringLength(150, ErrorMessage = "El nombre no puede exceder 150 caracteres.")]
    public string Nombre { get; set; } = string.Empty;

    [RegularExpression(@"^$|^(\+?51)?9\d{8}$", ErrorMessage = "El teléfono/celular debe tener formato peruano válido (9 dígitos).")]
    public string? Telefono { get; set; }

    [EmailAddress(ErrorMessage = "Formato de correo no válido.")]
    [StringLength(150, ErrorMessage = "El correo no puede exceder 150 caracteres.")]
    public string? Email { get; set; }

    [RegularExpression(@"^(\d{8}|\d{11})$", ErrorMessage = "El documento debe ser un DNI (8 dígitos) o RUC (11 dígitos).")]
    public string? Dni { get; set; }

    [StringLength(250, ErrorMessage = "La dirección no puede exceder 250 caracteres.")]
    public string? Direccion { get; set; }

    public string? ProyectoInteresadoId { get; set; }

    [StringLength(50, ErrorMessage = "El lote interesado no puede exceder 50 caracteres.")]
    public string? LoteInteresado { get; set; }

    [StringLength(50, ErrorMessage = "El estado no puede exceder 50 caracteres.")]
    public string Estado { get; set; } = "Nuevo";

    public string? AsesorId { get; set; }
    public int? EmpresaId { get; set; }
    public string? Empresa { get; set; }
}

public class ActualizarClienteDto
{
    [Required(ErrorMessage = "El nombre del cliente es obligatorio.")]
    [StringLength(150, ErrorMessage = "El nombre no puede exceder 150 caracteres.")]
    public string Nombre { get; set; } = string.Empty;

    [RegularExpression(@"^$|^(\+?51)?9\d{8}$", ErrorMessage = "El teléfono/celular debe tener formato peruano válido (9 dígitos).")]
    public string? Telefono { get; set; }

    [EmailAddress(ErrorMessage = "Formato de correo no válido.")]
    [StringLength(150, ErrorMessage = "El correo no puede exceder 150 caracteres.")]
    public string? Email { get; set; }

    [RegularExpression(@"^(\d{8}|\d{11})$", ErrorMessage = "El documento debe ser un DNI (8 dígitos) o RUC (11 dígitos).")]
    public string? Dni { get; set; }

    [StringLength(250, ErrorMessage = "La dirección no puede exceder 250 caracteres.")]
    public string? Direccion { get; set; }

    public string? ProyectoInteresadoId { get; set; }

    [StringLength(50, ErrorMessage = "El lote interesado no puede exceder 50 caracteres.")]
    public string? LoteInteresado { get; set; }

    [StringLength(50, ErrorMessage = "El estado no puede exceder 50 caracteres.")]
    public string Estado { get; set; } = "Nuevo";

    public int? EmpresaId { get; set; }
    public string? Empresa { get; set; }
}

// --- ASESORES / USUARIOS ---
public class CrearAsesorDto
{
    public string? Id { get; set; }

    [Required(ErrorMessage = "El nombre del asesor es obligatorio.")]
    [StringLength(150, ErrorMessage = "El nombre no puede exceder 150 caracteres.")]
    public string Nombre { get; set; } = string.Empty;

    public string? Telefono { get; set; }

    public string? Email { get; set; }

    public string? Dni { get; set; }

    [StringLength(500, ErrorMessage = "La URL del avatar no puede exceder 500 caracteres.")]
    public string? AvatarUrl { get; set; }

    public int? EmpresaId { get; set; }
    public string? Empresa { get; set; }
    public string? EmpresaNombre { get; set; }
}

public class ActualizarAsesorDto
{
    [Required(ErrorMessage = "El nombre del asesor es obligatorio.")]
    [StringLength(150, ErrorMessage = "El nombre no puede exceder 150 caracteres.")]
    public string Nombre { get; set; } = string.Empty;

    public string? Telefono { get; set; }

    public string? Email { get; set; }

    public string? Dni { get; set; }

    public bool? Activo { get; set; }

    public int? EmpresaId { get; set; }
    public string? Empresa { get; set; }
    public string? EmpresaNombre { get; set; }
}

public class CambiarEstadoAsesorDto
{
    public bool Activo { get; set; }
}

// --- PAGOS ---
public class RegistrarPagoDto
{
    public string? Id { get; set; }

    [Required(ErrorMessage = "El ID del cliente es obligatorio.")]
    public string ClienteId { get; set; } = string.Empty;

    public List<string>? ClienteIds { get; set; }
    public string? ClientesNombres { get; set; }
    public string? ClienteNombre { get; set; }

    public string? AsesorId { get; set; }
    public string? AsesorNombre { get; set; }
    public string? ProyectoId { get; set; }
    public string? ProyectoNombre { get; set; }
    public string? ManzanaNombre { get; set; }

    [Required(ErrorMessage = "El número de lote es obligatorio.")]
    [StringLength(50, ErrorMessage = "El número de lote no puede exceder 50 caracteres.")]
    public string NumeroLote { get; set; } = string.Empty;

    [Range(0.01, 100000000.00, ErrorMessage = "El monto debe ser mayor a 0 y dentro de un límite razonable.")]
    public decimal Monto { get; set; }

    [Required(ErrorMessage = "El método de pago es obligatorio.")]
    [StringLength(50, ErrorMessage = "El método de pago no puede exceder 50 caracteres.")]
    public string MetodoPago { get; set; } = string.Empty;

    [Required(ErrorMessage = "El concepto de pago es obligatorio.")]
    [StringLength(100, ErrorMessage = "El concepto no puede exceder 100 caracteres.")]
    public string Concepto { get; set; } = string.Empty;

    [StringLength(50, ErrorMessage = "El número de operación no puede exceder 50 caracteres.")]
    public string? NroOperacion { get; set; }

    public string? LoteIdParaActualizar { get; set; }
    public string? NuevoEstadoLote { get; set; }
}

// --- DASHBOARD ---
public class DashboardResumenDto
{
    public int TotalProyectos { get; set; }
    public int TotalLotes { get; set; }
    public int LotesDisponibles { get; set; }
    public int LotesReservados { get; set; }
    public int LotesVendidos { get; set; }
    public int TotalClientes { get; set; }
    public decimal TotalRecaudado { get; set; }
}

// --- USUARIOS ---
public class UsuarioDto
{
    public int UsuarioId { get; set; }
    public string Correo { get; set; } = string.Empty;
    public string? Celular { get; set; }
    public string Nombres { get; set; } = string.Empty;
    public string Apellidos { get; set; } = string.Empty;
    public DateTime FechaRegistro { get; set; }
    public bool Activo { get; set; } = true;
    public string Perfil { get; set; } = "Administrador";
}

public class CrearUsuarioDto
{
    [Required(ErrorMessage = "El correo electrónico es obligatorio.")]
    [EmailAddress(ErrorMessage = "El formato de correo electrónico es inválido.")]
    [StringLength(150, ErrorMessage = "El correo no puede exceder 150 caracteres.")]
    public string Correo { get; set; } = string.Empty;

    [RegularExpression(@"^$|^(\+?51)?9\d{8}$", ErrorMessage = "Formato de celular peruano inválido.")]
    public string? Celular { get; set; }

    [Required(ErrorMessage = "El nombre es obligatorio.")]
    [StringLength(100, ErrorMessage = "El nombre no puede exceder 100 caracteres.")]
    public string Nombres { get; set; } = string.Empty;

    [Required(ErrorMessage = "El apellido es obligatorio.")]
    [StringLength(100, ErrorMessage = "El apellido no puede exceder 100 caracteres.")]
    public string Apellidos { get; set; } = string.Empty;

    [Required(ErrorMessage = "La contraseña es obligatoria.")]
    [MinLength(8, ErrorMessage = "La contraseña debe tener al menos 8 caracteres.")]
    public string Clave { get; set; } = string.Empty;

    [RegularExpression(@"^(Administrador|Gerente|Cajero|Vendedor|Cliente|Asesor de Ventas|Usuario|Owner|Propietario)$", ErrorMessage = "Perfil no permitido.")]
    public string Perfil { get; set; } = "Administrador";

    public int? EmpresaId { get; set; }
}

public class ActualizarUsuarioDto
{
    [Required(ErrorMessage = "El correo electrónico es obligatorio.")]
    [EmailAddress(ErrorMessage = "El formato de correo electrónico es inválido.")]
    [StringLength(150, ErrorMessage = "El correo no puede exceder 150 caracteres.")]
    public string Correo { get; set; } = string.Empty;

    [RegularExpression(@"^$|^(\+?51)?9\d{8}$", ErrorMessage = "Formato de celular peruano inválido.")]
    public string? Celular { get; set; }

    [Required(ErrorMessage = "El nombre es obligatorio.")]
    [StringLength(100, ErrorMessage = "El nombre no puede exceder 100 caracteres.")]
    public string Nombres { get; set; } = string.Empty;

    [Required(ErrorMessage = "El apellido es obligatorio.")]
    [StringLength(100, ErrorMessage = "El apellido no puede exceder 100 caracteres.")]
    public string Apellidos { get; set; } = string.Empty;

    [MinLength(8, ErrorMessage = "Si cambia la contraseña, debe tener al menos 8 caracteres.")]
    public string? Clave { get; set; }

    public bool? Activo { get; set; }

    [RegularExpression(@"^(Administrador|Gerente|Cajero|Vendedor|Cliente|Asesor de Ventas|Usuario|Owner|Propietario)$", ErrorMessage = "Perfil no permitido.")]
    public string? Perfil { get; set; }

    public string? PermisosJson { get; set; }

    public int? EmpresaId { get; set; }
}

// --- IMPRESIÓN / REPORTE DE LOTES ---
public class ReporteLoteImpresionDto
{
    public string LoteId { get; set; } = string.Empty;
    public string ProyectoId { get; set; } = string.Empty;
    public string ProyectoTitulo { get; set; } = string.Empty;
    public string ManzanaId { get; set; } = string.Empty;
    public string ManzanaNombre { get; set; } = string.Empty;
    public string LoteNumero { get; set; } = string.Empty;
    public decimal Precio { get; set; }
    public decimal? Area { get; set; }
    public string Estado { get; set; } = "Disponible";
    public bool EstaVendido => string.Equals(Estado, "Vendido", StringComparison.OrdinalIgnoreCase);
    public decimal SumaPagos { get; set; }
    public decimal Resto { get; set; }
    public DateTime? FechaRegistro { get; set; }
    public string ClienteId { get; set; } = string.Empty;
    public string ClienteNombre { get; set; } = string.Empty;
    public string AsesorId { get; set; } = string.Empty;
    public string AsesorNombre { get; set; } = string.Empty;
}

// --- EGRESOS / SALIDAS DE DINERO ---
public class RegistrarEgresoDto
{
    public DateTime? Fecha { get; set; }

    [Range(0.01, 100000000.00, ErrorMessage = "El monto debe ser positivo y razonable.")]
    public decimal Monto { get; set; }

    [Required(ErrorMessage = "La descripción del egreso es obligatoria.")]
    [StringLength(250, ErrorMessage = "La descripción no puede exceder 250 caracteres.")]
    public string Descripcion { get; set; } = string.Empty;

    [Required(ErrorMessage = "El tipo de pago es obligatorio.")]
    [StringLength(50, ErrorMessage = "El tipo de pago no puede exceder 50 caracteres.")]
    public string TipoPago { get; set; } = "Efectivo";

    [StringLength(50, ErrorMessage = "El número de operación no puede exceder 50 caracteres.")]
    public string? NumeroOperacion { get; set; }

    [Required(ErrorMessage = "El nombre del receptor es obligatorio.")]
    [StringLength(150, ErrorMessage = "El nombre del receptor no puede exceder 150 caracteres.")]
    public string NombreReceptor { get; set; } = string.Empty;

    [RegularExpression(@"^(\d{8}|\d{11})$", ErrorMessage = "El documento del receptor debe ser un DNI (8 dígitos) o RUC (11 dígitos).")]
    public string? DniReceptor { get; set; }

    [RegularExpression(@"^$|^(\+?51)?9\d{8}$", ErrorMessage = "Formato de celular del receptor inválido.")]
    public string? CelularReceptor { get; set; }

    [StringLength(500, ErrorMessage = "La URL del comprobante no puede exceder 500 caracteres.")]
    public string? ComprobanteUrl { get; set; }
}

// --- VISTA PÚBLICA DE PROYECTO (SOLO LECTURA SIN PRECIOS NI DATOS SENSIBLES) ---
public class AsesorPublicoDto
{
    public string Id { get; set; } = string.Empty;
    public string Nombre { get; set; } = string.Empty;
    public string? Telefono { get; set; }
    public string? Cargo { get; set; }
}

public class ProyectoPublicoDto
{
    public string Id { get; set; } = string.Empty;
    public string Titulo { get; set; } = string.Empty;
    public string Ubicacion { get; set; } = string.Empty;
    public string? Descripcion { get; set; }
    public decimal AreaMinM2 { get; set; }
    public decimal AreaMaxM2 { get; set; }
    public List<decimal> AreasLotes { get; set; } = new();
    public List<AsesorPublicoDto> Asesores { get; set; } = new();
}

