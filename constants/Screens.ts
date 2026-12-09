// ====================================================================
// Catálogo de Pantallas de la Aplicación (Constantes de Navegación)
// ====================================================================

export const SCREENS = {
  // Autenticación
  LOGIN: 'Login',
  RECUPERAR_CLAVE: 'RecuperarClave',
  MASTER_PAGE: 'MasterPage',

  // Pestañas Principales (Tabs)
  DASHBOARD: 'Dashboard',
  CLIENTES: 'RegistroCliente',
  LOTES: 'Lotes',
  PAGOS: 'Pagos',
  COMISION: 'PlanillaComision',
  CONTACTOS: 'Contactos',

  // Módulo Proyectos
  REGISTRO_PROYECTO: 'RegistroProyecto',
  REPORTE_PROYECTOS: 'ReporteProyectos',
  AUTOCAD: 'AutoCad',
  VISOR_PUBLICO: 'VisorPublico',

  // Módulo Lotes y Manzanas
  REGISTRO_LOTE: 'RegistroLote',
  REGISTRO_MANZANA: 'RegistroManzana',
  GESTION_MANZANAS: 'GestionManzanas',

  // Módulo Pagos y Cobranzas
  REGISTRO_PAGO: 'RegistroPago',
  COBROS: 'Cobros',
  REPORTE_PAGOS: 'ReportePagos',

  // Módulo Clientes y Asesores
  REGISTRO_CLIENTE: 'RegistroCliente',
  REPORTE_CLIENTES: 'ReporteClientes',
  REGISTRO_ASESOR: 'RegistroAsesor',
  REPORTE_ASESORES: 'ReporteAsesores',
  GESTION_USUARIOS: 'GestionUsuarios',
  REGISTRO_USUARIOS: 'RegistroUsuarios',

  // Configuración y Empresa
  CONFIGURACION_INICIAL: 'ConfiguracionInicial',
  EMPRESA: 'Empresa',
  PERFILES: 'Perfiles',
  LIMPIAR_DATOS: 'LimpiarDatos',
  DATOS_PRUEBA: 'DatosPrueba',
  BACKUP_DB: 'BackupDb',
  TRAMOS_COMISION: 'TramosComision',
  TEMA: 'Tema',
  OTRAS_CONFIGURACIONES: 'OtrasConfiguraciones',
  DEPARTAMENTOS: 'Departamentos',
  PROVINCIAS: 'Provincias',
  DISTRITOS: 'Distritos',
  CIUDADES: 'Ciudades',

  // Finanzas y Préstamos
  SIMULADOR_CREDITO: 'SimuladorCredito',
  CAJA: 'Caja',
  INGRESOS_DIARIOS: 'IngresosDiarios',
  PLANILLA_COMISION: 'PlanillaComision',

  // Reportes e Impresiones
  IMPRIMIR_LOTES: 'ImprimirLotes',
  IMPRIMIR_CLIENTES: 'ImprimirClientes',
  IMPRIMIR_ASESORES: 'ImprimirAsesores',
  IMPRIMIR_COMISIONES: 'ImprimirComisiones',
  IMPRIMIR_PRESTAMOS: 'ImprimirPrestamos',
  IMPRIMIR_PAGOS: 'ImprimirPagos',
  IMPRIMIR_ARQUEO: 'ImprimirArqueo',
  IMPRIMIR_EGRESOS: 'ImprimirEgresos',
} as const;

export const GERENTE_REPORT_SCREENS: readonly string[] = [
  SCREENS.REPORTE_PROYECTOS,
  SCREENS.REPORTE_PAGOS,
  SCREENS.REPORTE_CLIENTES,
  SCREENS.REPORTE_ASESORES,
  SCREENS.IMPRIMIR_LOTES,
  SCREENS.IMPRIMIR_CLIENTES,
  SCREENS.IMPRIMIR_ASESORES,
  SCREENS.IMPRIMIR_COMISIONES,
  SCREENS.IMPRIMIR_PRESTAMOS,
  SCREENS.IMPRIMIR_PAGOS,
  SCREENS.IMPRIMIR_ARQUEO,
  SCREENS.IMPRIMIR_EGRESOS,
];

export const esRolGerente = (rol?: any): boolean => {
  if (!rol) return false;
  if (typeof rol === 'string') return rol.trim().toLowerCase() === 'gerente';
  if (typeof rol === 'object') {
    const val = rol.nombre || rol.name || rol.rol || rol.role || rol.perfil || '';
    return typeof val === 'string' ? val.trim().toLowerCase() === 'gerente' : false;
  }
  return String(rol).trim().toLowerCase() === 'gerente';
};

export const esPantallaReporteGerente = (pantalla?: any): boolean =>
  typeof pantalla === 'string' && GERENTE_REPORT_SCREENS.includes(pantalla);

export type ScreenName = typeof SCREENS[keyof typeof SCREENS];
export default SCREENS;
