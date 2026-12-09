// ====================================================================
// Definición Centralizada de Tipos e Interfaces TypeScript
// ====================================================================

export interface EmpresaAcceso {
  empresaId: number;
  empresaNombre: string;
  ruc?: string | null;
  rol: string;
  tipoCuenta: string;
  nombre?: string | null;
  imagenUrl?: string | null;
}

export interface UsuarioSesion {
  id: string;
  nombre: string;
  correo: string;
  rol: string;
  telefono?: string;
  token?: string;
  empresaId?: number;
  empresaNombre?: string;
  requiereSeleccionEmpresa?: boolean;
  empresasDisponibles?: EmpresaAcceso[];
}

export interface Usuario {
  usuarioId: number;
  correo: string;
  celular?: string;
  nombres: string;
  apellidos: string;
  clave?: string;
  fechaRegistro?: string;
  activo?: boolean;
  perfil?: string;
  permisosJson?: string | null;
  empresaId?: number;
  empresaNombre?: string;
}

export interface Egreso {
  id: number;
  fecha: string;
  monto: number;
  descripcion: string;
  tipoPago: string; // 'Efectivo', 'Transferencia', 'Yape / Plin', 'Cheque', 'Tarjeta', etc.
  numeroOperacion?: string;
  nombreReceptor: string;
  dniReceptor?: string;
  celularReceptor?: string;
  fechaRegistro?: string;
}

export interface RegistrarEgresoDto {
  fecha?: string;
  monto: number;
  descripcion: string;
  tipoPago: string;
  numeroOperacion?: string;
  nombreReceptor: string;
  dniReceptor?: string;
  celularReceptor?: string;
}

export interface Empresa {
  id: number;
  nombre: string;
  direccion: string;
  telefono: string;
  imagenUrl?: string | null;
  ruc?: string | null;
  email?: string | null;
  fechaRegistro?: string;
  activo: boolean;
  suscripcion?: string | null;
  claveOwner?: string | null;
}

export interface ReporteLoteImpresion {
  loteId: string;
  proyectoId: string;
  proyectoTitulo: string;
  manzanaId: string;
  manzanaNombre: string;
  loteNumero: string;
  precio: number;
  estado: string;
  estaVendido: boolean;
  sumaPagos: number;
  resto: number;
  fechaRegistro?: string;
  area?: number;
  clienteId?: string;
  clienteNombre?: string;
  asesorId?: string;
  asesorNombre?: string;
}

export interface Proyecto {
  id: string;
  titulo?: string;
  title?: string;
  ubicacion?: string;
  location?: string;
  descripcion?: string;
  description?: string;
  rangoPrecio?: string;
  priceRange?: string;
  imagenUrl?: string;
  image?: string;
  areaTotal?: string;
  totalLotes?: number;
  totalLots?: number;
  lotesDisponibles?: number;
  availableLots?: number;
  lotesReservados?: number;
  reservedLots?: number;
  lotesVendidos?: number;
  soldLots?: number;
  partidaRegistral?: string;
  perimetro?: string;
  area?: string;
  provincia?: string;
  distrito?: string;
  ciudad?: string;
  provinciaId?: number;
  distritoId?: number;
  ciudadId?: number;
  fechaRegistro?: string;
  activo?: boolean;
}

export type EstadoLote = 'Disponible' | 'Reservado' | 'En Financiamiento' | 'Vendido' | 'Liberado';

export interface Lote {
  sistemaCoordenadas?: string;
  partes?: PartePlano[];
  archivoPlanoId?: string;
  vertices?: Punto2D[];
  verticesOriginales?: Punto2D[];
  huecos?: Punto2D[][];
  perimetroM?: number;
  id: string;
  proyectoId: string;
  manzanaId?: string;
  manzanaNombre?: string;
  nombreManzana?: string;
  numero: string;
  areaM2?: number;
  area?: number;
  perimetro?: number | string;
  precio: number;
  estado: EstadoLote | string;
  coordX?: number;
  coordY?: number;
  agua?: boolean;
  luz?: boolean;
  desague?: boolean;
  internet?: boolean;
  coordenadasSvg?: string;
  clienteNombre?: string;
  clienteDni?: string;
  clienteTelefono?: string;
  fechaCreacion?: string;
  fechaRegistro?: string;
}

export interface Manzana {
  id: string;
  proyectoId: string;
  nombre: string;
  name?: string;
  totalLotes?: number;
  lotesDisponibles?: number;
  lotesReservados?: number;
  lotesVendidos?: number;
}

export interface Cliente {
  id: string;
  nombre: string;
  name?: string;
  dni?: string;
  telefono: string;
  phone?: string;
  correo?: string;
  email?: string;
  direccion?: string;
  address?: string;
  asesorId?: string;
  proyectoInteresadoId?: string;
  proyectoInteresadoTitulo?: string;
  loteInteresado?: string;
  estado?: string;
  fechaRegistro?: string;
  empresaId?: number;
  empresa?: string;
  empresaNombre?: string;
}

export interface Asesor {
  id: string;
  nombre: string;
  name?: string;
  correo?: string;
  email?: string;
  telefono?: string;
  phone?: string;
  dni?: string;
  rol?: string;
  role?: string;
  calificacion?: number;
  totalVentas?: number;
  activo: boolean;
  active?: boolean;
  fechaRegistro?: string;
  empresaId?: number;
  empresa?: string;
  empresaNombre?: string;
}

export interface ComprobantePago {
  id?: number;
  tipoComprobante: 'Boleta' | 'Factura';
  serie: string;
  numero: number;
  numeroComprobante: string;
  tipoDocumento: 'DNI' | 'RUC';
  numeroDocumento: string;
  nombreCliente: string;
  direccion?: string;
  concepto: string;
  moneda?: string;
  montoTotal: number;
  subtotal: number;
  igv: number;
  porcentajeIgv?: number;
  ventaAfectaIgv?: boolean;
  metodoPago?: string;
  nroOperacion?: string;
  fechaEmision: string;
  pagoId?: string;
  clienteId?: string;
  proyectoId?: string;
  proyectoNombre?: string;
  manzanaNombre?: string;
  numeroLote?: string;
  asesorId?: string;
  asesorNombre?: string;
  estado?: string;
  observaciones?: string;
  empresaId?: number;
  empresa?: string;
  creadoPor?: string;
}

export interface Pago {
  id: string;
  loteId?: string;
  clienteId: string;
  clienteNombre?: string;
  clienteIds?: string[];
  clientesIds?: string;
  clientesNombres?: string;
  asesorId?: string;
  asesorNombre?: string;
  proyectoId?: string;
  proyectoNombre?: string;
  manzanaNombre?: string;
  numeroLote?: string;
  monto: number;
  fechaPago: string;
  metodoPago: string;
  concepto?: string;
  nroOperacion?: string;
  numeroOperacion?: string;
  numeroRecibo?: number;
  nota?: string;
}

export interface DashboardResumen {
  totalProyectos?: number;
  totalLotes?: number;
  lotesDisponibles?: number;
  lotesReservados?: number;
  lotesVendidos?: number;
  totalLotesVendidos?: number;
  totalClientes: number;
  totalRecaudado: number;
  totalLotesDisponibles?: number;
}

export interface CobroItem {
  id: string;
  simulacionId: number;
  codigoSimulacion?: string | null;
  proyectoId?: string | null;
  proyectoTitulo?: string | null;
  loteId?: string | null;
  manzana?: string | null;
  loteNumero?: string | null;
  clienteNombre?: string | null;
  clienteDocumento?: string | null;
  clienteTelefono?: string | null;
  cuotaNumero: number;
  totalCuotas: number;
  montoCuota: number;
  fechaVencimiento: string;
  fechaVencimientoDate?: string | null;
  diasVencido: number;
  estado: 'Vencido' | 'Por Vencer' | 'Pagado' | string;
  montoPagado: number;
  saldoPendiente: number;
}

export interface ResumenCobros {
  totalVencido: number;
  cantidadVencidos: number;
  totalPorVencer: number;
  cantidadPorVencer: number;
  maxDiasVencido: number;
  items: CobroItem[];
}

export interface ApiResponse<T = any> {
  success: boolean;
  message?: string;
  data?: T;
}

// Props genéricas para pantallas
export interface ScreenProps {
  onBack?: () => void;
  onNavigate?: (screenName: string, params?: any) => void;
  routeParams?: any;
  user?: any;
}

export interface ConfiguracionSistema {
  id?: number;
  numeroCuotas: number;
  porcentajeInicial: number;
  porcentajeFinanciamiento?: number;
  tasaInteresAnual?: number;
  diaPagoMensual?: number;
  diasVigenciaSeparacion?: number;
  ventaAfectaIgv?: boolean;
  porcentajeIgv?: number;
  tipoImpresion?: 'A4' | 'Ticketera de 58 mm' | 'Ticketera de 80 mm' | string;
  fechaActualizacion?: string;
  empresaId?: number;
  empresa?: string;
}

export interface ClienteEmpresa {
  id?: number;
  ruc: string;
  razonSocial: string;
  direccion?: string;
  clienteId?: string;
  fechaRegistro?: string;
  fechaModificacion?: string;
  activo?: boolean;
}

// ====================================================================
// Tipos e Interfaces para Importación y Procesamiento de Planos CAD
// ====================================================================

export interface ArchivoPlano {
  id: string;
  proyectoId?: string;
  nombreOriginal: string;
  nombreInterno: string;
  extension: string;
  tamanioBytes: number;
  hashSha256: string;
  usuarioSubio?: string;
  fechaSubida: string;
  estado: string; // 'En cola', 'Subiendo', 'Validando', 'Convirtiendo', 'Leyendo', 'Listo', 'Error'
  mensajeError?: string;
  yaExistia?: boolean;
}

export interface Punto2D {
  x: number;
  y: number;
  z?: number;
  bulge?: number;
}

export interface PartePlano {
  vertices: Punto2D[];
  huecos: Punto2D[][];
  anillosOriginales?: Punto2D[][];
}

export interface ManzanaDetectada {
  verticesOriginales?: Punto2D[];
  nombre: string;
  totalLotes: number;
  areaM2: number;
  perimetroM: number;
  centroideX: number;
  centroideY: number;
  vertices: Punto2D[];
}

export interface LoteDetectado {
  precioDefinido?: boolean;
  partes?: PartePlano[];
  archivoId?: string;
  verticesOriginales?: Punto2D[];
  anillosOriginales?: Punto2D[][];
  huecos?: Punto2D[][];
  propiedadesOriginales?: Record<string, unknown>;
  areaDeclaradaM2?: number;
  identificacionInferida?: boolean;
  numero: string;
  manzanaNombre: string;
  areaM2: number;
  perimetroM: number;
  centroideX: number;
  centroideY: number;
  estado: string;
  precioSoles: number;
  vertices: Punto2D[];
}

export interface ViaDetectada {
  nombre: string;
  puntos: Punto2D[];
}

export interface ResultadoProcesamientoPlano {
  requiereConfirmacionEscala?: boolean;
  requiereSeleccionCapas?: boolean;
  archivoId: string;
  anchoPixeles?: number;
  altoPixeles?: number;
  unidadDibujo: string;
  factorConversionMetros: number;
  sistemaCoordenadas: string;
  capasDisponibles: string[];
  capaManzanasSeleccionada?: string;
  capaLotesSeleccionada?: string;
  capaTextosSeleccionada?: string;
  capaViasSeleccionada?: string;
  totalManzanas: number;
  totalLotes: number;
  totalTextos: number;
  elementosDescartados: number;
  areaTotalM2: number;
  advertencias: string[];
  manzanas: ManzanaDetectada[];
  lotes: LoteDetectado[];
  vias: ViaDetectada[];
}

export interface ProcesarPlanoRequest {
  sistemaCoordenadas?: string;
  factorConversionMetros?: number;
  toleranciaMetros?: number;
  capaManzanas?: string;
  capaLotes?: string;
  capaTextos?: string;
  capaVias?: string;
  forzarReemplazo?: boolean;
}

export interface EstadoProcesamientoPlano {
  archivoId: string;
  estado: string;
  progresoPorcentaje: number;
  etapaActual: string;
  mensajeError?: string;
  resultado?: ResultadoProcesamientoPlano;
}

export interface ImportarManzanaItem {
  nombre: string;
  totalLotes: number;
}

export interface ImportarLoteItem {
  partes?: PartePlano[];
  archivoId?: string;
  centroideX?: number;
  centroideY?: number;
  perimetroM?: number;
  verticesOriginales?: Punto2D[];
  anillosOriginales?: Punto2D[][];
  huecos?: Punto2D[][];
  propiedadesOriginales?: Record<string, unknown>;
  numero: string;
  manzanaNombre: string;
  areaM2: number;
  precioSoles: number;
  estado: string;
  coordX?: number;
  coordY?: number;
  vertices?: Punto2D[];
}

export interface ConfirmarImportacionRequest {
  archivoIds?: string[];
  proyectoId?: string;
  tituloProyecto: string;
  ubicacionProyecto: string;
  descripcionProyecto?: string;
  rangoPrecioProyecto?: string;
  politicaColision: 'omitir' | 'actualizar_disponibles' | 'error';
  manzanas: ImportarManzanaItem[];
  lotes: ImportarLoteItem[];
}

export interface ResultadoImportacionFinal {
  proyectoId: string;
  tituloProyecto: string;
  totalManzanasCreadas: number;
  totalLotesCreados: number;
  totalLotesActualizados: number;
  totalLotesOmitidos: number;
  areaTotalM2?: number;
  mensaje: string;
}

// ====================================================================
// GESTIÓN DE PRÉSTAMOS
// ====================================================================
export interface Prestamo {
  id: number;
  fecha: string;
  concepto: string;
  monto: number;
  esEfectivo: boolean;
  esTransferencia: boolean;
  fechaTransferencia?: string | null;
  esCheque: boolean;
  numeroCheque?: string | null;
  numeroOperacion?: string | null;
  observaciones?: string | null;
  fechaRegistro?: string;
  activo?: boolean;
  metodoPago?: string;
  cancelado?: boolean;
  fechaCancelacion?: string | null;
  cantidadPagos?: number;
  totalAbonado?: number;
  saldoPendiente?: number;
  ultimaFechaPago?: string | null;
  fechaCreacion?: string;
}

export interface PrestamoCreateDto {
  fecha: string;
  concepto: string;
  monto: number;
  esEfectivo: boolean;
  esTransferencia: boolean;
  fechaTransferencia?: string | null;
  esCheque: boolean;
  numeroCheque?: string | null;
  numeroOperacion?: string | null;
  observaciones?: string | null;
  cancelado?: boolean;
}

export interface PrestamoPago {
  id: number;
  prestamoId: number;
  numeroPago: number;
  fecha: string;
  monto: number;
  metodoPago: string;
  numeroOperacion?: string | null;
  observaciones?: string | null;
  fechaRegistro?: string;
}

export interface RegistrarPrestamoPagoDto {
  fecha: string;
  monto: number;
  metodoPago?: string;
  numeroOperacion?: string | null;
  observaciones?: string | null;
}

// ====================================================================
// APERTURA Y CIERRE DE CAJA
// ====================================================================
export interface Caja {
  id: number;
  fechaApertura: string;
  usuarioApertura: string;
  saldoApertura: number;
  observacionesApertura?: string | null;
  fechaCierre?: string | null;
  usuarioCierre?: string | null;
  entradasContado: number;
  salidasContado: number;
  entradasResto: number;
  salidasResto: number;
  saldoCierre: number;
  arqueo: number;
  descuadre: number;
  balance: number;
  observacionesCierre?: string | null;
  estado: 'Abierta' | 'Cerrada';
  desgloseMonedas?: string | null;
  desgloseApertura?: string | null;
  totalEntradas: number;
  totalSalidas: number;
}

export interface AperturaCajaDto {
  usuarioApertura: string;
  saldoApertura: number;
  observacionesApertura?: string | null;
  desgloseMonedas?: string | null;
  desgloseApertura?: string | null;
}

export interface CierreCajaDto {
  id: number;
  usuarioCierre: string;
  entradasContado: number;
  salidasContado: number;
  entradasResto: number;
  salidasResto: number;
  arqueo: number;
  observacionesCierre?: string | null;
  desgloseMonedas?: string | null;
}

// ====================================================================
// VISTA PÚBLICA DEL CLIENTE (SOLO LECTURA, SIN DATOS FINANCIEROS/SENSIBLES)
// ====================================================================
export interface AsesorPublicoDto {
  id: string;
  nombre: string;
  telefono: string;
  cargo?: string;
}

export interface ProyectoPublicoDto {
  id: string;
  titulo: string;
  ubicacion: string;
  descripcion?: string;
  areaMinM2: number;
  areaMaxM2: number;
  areasLotes: number[];
  asesores: AsesorPublicoDto[];
}

// ====================================================================
// PLANILLA DE COMISIÓN POR VENTA DE LOTES Y TRAMOS DE COMISIÓN
// ====================================================================

export interface PlanillaComision {
  id: number;
  proyectoId: string;
  proyectoNombre: string;
  asesorId: string;
  asesorNombre: string;
  clienteId?: string | null;
  clienteNombre?: string | null;
  manzanaId?: string | null;
  manzanaNombre?: string | null;
  loteId?: string | null;
  numeroLote?: string | null;
  montoLote: number;
  porcentajeComision: number;
  montoComision: number;
  fechaVenta: string;
  fechaPago: string;
  metodoPago: string;
  nroOperacion?: string | null;
  estado: 'Pagado' | 'Pendiente' | 'Anulado' | string;
  observaciones?: string | null;
  usuarioRegistro?: string | null;
  fechaRegistro?: string;
  activo: boolean;
}

export interface RegistrarPlanillaComisionDto {
  proyectoId: string;
  proyectoNombre?: string;
  asesorId: string;
  asesorNombre?: string;
  manzanaId?: string | null;
  manzanaNombre?: string | null;
  loteId?: string | null;
  numeroLote?: string | null;
  montoLote: number;
  porcentajeComision: number;
  montoComision: number;
  fechaVenta: string;
  fechaPago: string;
  metodoPago: string;
  nroOperacion?: string | null;
  estado?: string;
  observaciones?: string | null;
}

export interface PlanillaComisionResumen {
  totalComisionesPagadas: number;
  totalComisionesPendientes: number;
  totalMontoVentasLotes: number;
  totalRegistros: number;
  totalAsesoresBeneficiados: number;
}

export interface TramoComision {
  id: number;
  nombre: string;
  montoMinimo: number;
  montoMaximo?: number | null;
  porcentaje: number;
  proyectoId?: string | null;
  proyectoNombre?: string | null;
  asesorId?: string | null;
  asesorNombre?: string | null;
  descripcion?: string | null;
  orden: number;
  activo: boolean;
  fechaRegistro?: string;
}

export interface RegistrarTramoComisionDto {
  nombre: string;
  montoMinimo: number;
  montoMaximo?: number | null;
  porcentaje: number;
  proyectoId?: string | null;
  proyectoNombre?: string | null;
  asesorId?: string | null;
  asesorNombre?: string | null;
  descripcion?: string | null;
  orden?: number;
}

export interface CalcularComisionResultado {
  montoLote: number;
  porcentajeAplicado: number;
  montoComisionCalculado: number;
  tramoNombre: string;
  proyectoId?: string | null;
  asesorId?: string | null;
}

// --- UBICACIÓN GEOGRÁFICA (PROVINCIAS, DISTRITOS, CIUDADES) ---
export interface Departamento {
  id: number;
  nombre: string;
  codigo?: string | null;
  totalProvincias: number;
  activo: boolean;
  fechaRegistro?: string;
}

export interface DepartamentoCatalogoOficial {
  codigo: string;
  nombre: string;
}

export interface UbicacionCatalogoOficial {
  codigo: string;
  nombre: string;
  departamentoCodigo: string;
  provinciaCodigo: string;
  distritoCodigo: string;
}

export interface RegistrarDepartamentoDto {
  nombre: string;
  codigo?: string | null;
  activo?: boolean;
}

export interface ActualizarDepartamentoDto {
  nombre: string;
  codigo?: string | null;
  activo?: boolean;
}

export interface Provincia {
  id: number;
  nombre: string;
  codigo?: string | null;
  departamento?: string | null;
  totalDistritos?: number;
  activo: boolean;
  fechaRegistro?: string;
  empresaId?: number | null;
  empresa?: string | null;
  empresaNombre?: string | null;
}

export interface RegistrarProvinciaDto {
  nombre: string;
  codigo?: string | null;
  departamentoId: number;
  departamento?: string | null;
  activo?: boolean;
  empresaId?: number | null;
  empresa?: string | null;
}

export interface ActualizarProvinciaDto {
  nombre: string;
  codigo?: string | null;
  departamentoId: number;
  departamento?: string | null;
  activo?: boolean;
  empresaId?: number | null;
  empresa?: string | null;
}

export interface Distrito {
  id: number;
  provinciaId: number;
  provinciaNombre?: string;
  nombre: string;
  codigo?: string | null;
  totalCiudades?: number;
  activo: boolean;
  fechaRegistro?: string;
  empresaId?: number | null;
  empresa?: string | null;
  empresaNombre?: string | null;
}

export interface RegistrarDistritoDto {
  provinciaId: number;
  nombre: string;
  codigo?: string | null;
  activo?: boolean;
  empresaId?: number | null;
  empresa?: string | null;
}

export interface ActualizarDistritoDto {
  provinciaId: number;
  nombre: string;
  codigo?: string | null;
  activo?: boolean;
  empresaId?: number | null;
  empresa?: string | null;
}

export interface Ciudad {
  id: number;
  distritoId: number;
  distritoNombre?: string;
  provinciaId?: number;
  provinciaNombre?: string;
  nombre: string;
  codigoPostal?: string | null;
  activo: boolean;
  fechaRegistro?: string;
  empresaId?: number | null;
  empresa?: string | null;
  empresaNombre?: string | null;
}

export interface RegistrarCiudadDto {
  distritoId: number;
  nombre: string;
  codigoPostal?: string | null;
  activo?: boolean;
  empresaId?: number | null;
  empresa?: string | null;
}

export interface ActualizarCiudadDto {
  distritoId: number;
  nombre: string;
  codigoPostal?: string | null;
  activo?: boolean;
  empresaId?: number | null;
  empresa?: string | null;
}

export interface SimulacionCredito {
  id: number;
  codigo: string;
  proyectoId?: string | null;
  proyectoTitulo?: string | null;
  asesorId?: string | null;
  asesorNombre?: string | null;
  loteId?: string | null;
  manzana?: string | null;
  loteNumero?: string | null;
  clienteNombre?: string | null;
  clienteDocumento?: string | null;
  precioLote: number;
  cuotaInicial: number;
  saldoFinanciar: number;
  tasaInteresAnual: number;
  fechaPagoCuota?: string | null;
  numeroMeses: number;
  frecuenciaPago: string;
  cuotaPeriodica: number;
  totalCuotas: number;
  numeroCuotas?: number;
  totalIntereses: number;
  totalAmortizacion: number;
  totalPagar: number;
  cronogramaJson?: string | null;
  observaciones?: string | null;
  usuarioCreacion?: string | null;
  fechaCreacion: string;
  activo: boolean;
  tieneCronograma?: boolean;
}

export interface RegistrarSimulacionDto {
  codigo?: string;
  proyectoId?: string;
  proyectoTitulo?: string;
  asesorId?: string;
  asesorNombre?: string;
  loteId?: string;
  manzana?: string;
  loteNumero?: string;
  clienteNombre?: string;
  clienteDocumento?: string;
  precioLote: number;
  cuotaInicial: number;
  saldoFinanciar: number;
  tasaInteresAnual: number;
  fechaPagoCuota?: string;
  numeroMeses: number;
  frecuenciaPago: string;
  cuotaPeriodica: number;
  totalCuotas: number;
  totalIntereses: number;
  totalAmortizacion: number;
  totalPagar: number;
  cronogramaJson?: string;
  observaciones?: string;
}

export interface FiltroSimulacionesDto {
  proyectoId?: string;
  asesorId?: string;
  manzana?: string;
  loteNumero?: string;
}
