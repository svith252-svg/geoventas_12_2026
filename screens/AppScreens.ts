import React from 'react';
import LoginScreen from './LoginScreen';
import DashboardScreen from './DashboardScreen';
import LotesScreen from './LotesScreen';
import PagosScreen from './PagosScreen';
import ContactosScreen from './ContactosScreen';
import ReporteProyectosScreen from './ReporteProyectosScreen';
import AutoCadScreen from './AutoCadScreen';
import VisorPublicoClienteScreen from './VisorPublicoClienteScreen';
import RegistroLoteScreen from './RegistroLoteScreen';
import RegistroManzanaScreen from './RegistroManzanaScreen';
import GestionManzanasScreen from './GestionManzanasScreen';
import RegistroPagoScreen from './RegistroPagoScreen';
import ReportePagosScreen from './ReportePagosScreen';
import RegistroClienteScreen from './RegistroClienteScreen';
import RegistroAsesorScreen from './RegistroAsesorScreen';
import GestionUsuariosScreen from './GestionUsuariosScreen';
import ReporteClientesScreen from './ReporteClientesScreen';
import ReporteAsesoresScreen from './ReporteAsesoresScreen';
import RegistroProyectoScreen from './RegistroProyectoScreen';
import RecuperarClave from './RecuperarClave';
import RegistroUsuarios from './RegistroUsuarios';
import MasterPage from './MasterPage';
import EmpresaScreen from './EmpresaScreen';
import ConfiguracionInicialScreen from './ConfiguracionInicialScreen';
import ImpresionLotesScreen from './ImpresionLotesScreen';
import CajaScreen from './CajaScreen';
import SimuladorCreditoScreen from './SimuladorCreditoScreen';
import IngresosDiariosScreen from './IngresosDiariosScreen';
import LimpiarDatosScreen from './LimpiarDatosScreen';
import DatosPruebaScreen from './DatosPruebaScreen';
import BackupDbScreen from './BackupDbScreen';
import PlanillaComisionScreen from './PlanillaComisionScreen';
import TramosComisionScreen from './TramosComisionScreen';
import ProvinciaScreen from './ProvinciaScreen';
import DepartamentoScreen from './DepartamentoScreen';
import DistritoScreen from './DistritoScreen';
import CiudadScreen from './CiudadScreen';
import OtrasConfiguracionesScreen from './OtrasConfiguracionesScreen';
import TemaScreen from './TemaScreen';
import ReporteArqueoCajaScreen from './ReporteArqueoCajaScreen';
import ReporteEgresosScreen from './ReporteEgresosScreen';
import PerfilesScreen from './PerfilesScreen';
import CobrosScreen from './CobrosScreen';

// Agrupadas en una sola variable (Objeto)
export const AppScreens: Record<string, React.ComponentType<any>> = {
  Login: LoginScreen,
  RecuperarClave: RecuperarClave,
  Tema: TemaScreen,
  RegistroUsuarios: RegistroUsuarios,
  MasterPage: MasterPage,
  Dashboard: DashboardScreen,
  ConfiguracionInicial: ConfiguracionInicialScreen,
  Clientes: RegistroClienteScreen,
  Lotes: LotesScreen,
  Pagos: PagosScreen,
  Contactos: ContactosScreen,
  ReporteProyectos: ReporteProyectosScreen,
  AutoCad: AutoCadScreen,
  VisorPublico: VisorPublicoClienteScreen,
  RegistroLote: RegistroLoteScreen,
  RegistroManzana: RegistroManzanaScreen,
  GestionManzanas: GestionManzanasScreen,
  RegistroPago: RegistroPagoScreen,
  Cobros: CobrosScreen,
  ReportePagos: ReportePagosScreen,
  RegistroCliente: RegistroClienteScreen,
  RegistroAsesor: RegistroAsesorScreen,
  GestionUsuarios: GestionUsuariosScreen,
  ReporteClientes: ReporteClientesScreen,
  ReporteAsesores: ReporteAsesoresScreen,
  RegistroProyecto: RegistroProyectoScreen,
  Empresa: EmpresaScreen,
  LimpiarDatos: LimpiarDatosScreen,
  DatosPrueba: DatosPruebaScreen,
  BackupDb: BackupDbScreen,
  Departamentos: DepartamentoScreen,
  Provincias: ProvinciaScreen,
  Distritos: DistritoScreen,
  Ciudades: CiudadScreen,
  ImprimirLotes: ImpresionLotesScreen,
  ImprimirClientes: (props: any) => React.createElement(ImpresionLotesScreen, { ...props, initialTab: 'clientes' }),
  ImprimirAsesores: (props: any) => React.createElement(ImpresionLotesScreen, { ...props, initialTab: 'asesores' }),
  ImprimirComisiones: (props: any) => React.createElement(ImpresionLotesScreen, { ...props, initialTab: 'comisiones' }),
  ImprimirPrestamos: (props: any) => React.createElement(ImpresionLotesScreen, { ...props, initialTab: 'prestamos' }),
  ImprimirPagos: (props: any) => React.createElement(ImpresionLotesScreen, { ...props, initialTab: 'pagos' }),
  ImprimirArqueo: ReporteArqueoCajaScreen,
  ImprimirEgresos: ReporteEgresosScreen,
  Caja: CajaScreen,
  SimuladorCredito: SimuladorCreditoScreen,
  IngresosDiarios: IngresosDiariosScreen,
  PlanillaComision: PlanillaComisionScreen,
  Comision: PlanillaComisionScreen,
  TramosComision: TramosComisionScreen,
  OtrasConfiguraciones: OtrasConfiguracionesScreen,
  Perfiles: PerfilesScreen,
};

export default AppScreens;
