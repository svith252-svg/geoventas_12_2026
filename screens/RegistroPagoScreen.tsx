import AppModal from '../components/ui/AppModal';
import React, { useState, useEffect, useMemo, useRef } from 'react';
import {  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { useResponsive } from '../hooks/useResponsive';
import type { TokensTema } from '../constants/Colors';
import { useTheme } from '../services/themeService';
import {
  Save,
  Search,
  User,
  Users,
  UserCheck,
  Briefcase,
  X,
  Check,
  Phone,
  Mail,
  MapPin,
  RefreshCw,
  Plus,
  Building2,
  Grid,
  Layers,
  CreditCard,
  ChevronDown,
  DollarSign,
  Trash2,
  Calendar,
  CheckCircle2,
  FileText,
  Printer,
  CalendarClock,
  TrendingUp,
  AlertTriangle,
  Lock,
  ArrowLeft,
  Edit3,
  Filter,
  Eye,
  Receipt,
  FileCheck2,
} from 'lucide-react-native';
import CustomModal, { ModalDetailItem } from '../components/CustomModal';
import { api } from '../services/api';
import { Cliente, Asesor, Proyecto, Manzana, Lote, Pago, SimulacionCredito, Empresa, ConfiguracionSistema, ClienteEmpresa } from '../types';
import { useTranslation } from 'react-i18next';
import { ControlFecha } from '../components/ControlFecha';
import { PickerItemCard, SeleccionarManzanaModal, DateInput } from '../components/ui';
import { PRINT_STYLES } from '../utils/print';

export interface RegistroPagoScreenProps {
  onBack?: () => void;
  onNavigate?: (screenName: string, params?: any) => void;
  routeParams?: any;
}

/** Returns the document number stored for the person, without fabricating one. */
export const getDniForPerson = (_id: string, _name: string, explicitDni?: string): string => {
  return explicitDni?.trim() || '';
};

/**
 * Convierte un monto numérico a su expresión literal en letras en castellano con centavos
 */
export const numeroALetras = (monto: number): string => {
  const unidades = ['', 'UN', 'DOS', 'TRES', 'CUATRO', 'CINCO', 'SEIS', 'SIETE', 'OCHO', 'NUEVE'];
  const especiales = ['DIEZ', 'ONCE', 'DOCE', 'TRECE', 'CATORCE', 'QUINCE', 'DIECISÉIS', 'DIECISIETE', 'DIECIOCHO', 'DIECINUEVE'];
  const decenas = ['', '', 'VEINTE', 'TREINTA', 'CUARENTA', 'CINCUENTA', 'SESENTA', 'SETENTA', 'OCHENTA', 'NOVENTA'];
  const centenas = ['', 'CIENTO', 'DOSCIENTOS', 'TRESCIENTOS', 'CUATROCIENTOS', 'QUINIENTOS', 'SEISCIENTOS', 'SETECIENTOS', 'OCHOCIENTOS', 'NOVECIENTOS'];

  const entero = Math.floor(Math.abs(monto));
  const centavos = Math.round((Math.abs(monto) - entero) * 100);

  const convertirGrupo = (n: number): string => {
    if (n === 0) return '';
    if (n === 100) return 'CIEN';
    const c = Math.floor(n / 100);
    const d = Math.floor((n % 100) / 10);
    const u = n % 10;
    let res = '';
    if (c > 0) res += centenas[c] + ' ';
    const du = n % 100;
    if (du >= 10 && du <= 19) {
      res += especiales[du - 10] + ' ';
    } else if (du >= 21 && du <= 29) {
      res += 'VEINTI' + unidades[u] + ' ';
    } else {
      if (d > 0) res += decenas[d] + (u > 0 ? ' Y ' : ' ');
      if (u > 0) res += unidades[u] + ' ';
    }
    return res.trim();
  };

  if (entero === 0) return `CERO CON ${centavos.toString().padStart(2, '0')}/100 SOLES`;

  let str = '';
  const millones = Math.floor(entero / 1000000);
  const miles = Math.floor((entero % 1000000) / 1000);
  const resto = entero % 1000;

  if (millones > 0) {
    str += millones === 1 ? 'UN MILLÓN ' : `${convertirGrupo(millones)} MILLONES `;
  }
  if (miles > 0) {
    str += miles === 1 ? 'MIL ' : `${convertirGrupo(miles)} MIL `;
  }
  if (resto > 0) {
    str += convertirGrupo(resto) + ' ';
  }

  return `${str.trim()} CON ${centavos.toString().padStart(2, '0')}/100 SOLES`;
};

/**
 * Formatea un valor numérico a dos decimales de forma segura ante nulos, undefined o NaN.
 */
export const formatearMontoSeguro = (val: any, decimales: number = 2): string => {
  if (val === null || val === undefined) return '0.00';
  const num = typeof val === 'number' ? val : parseFloat(val);
  if (isNaN(num) || !isFinite(num)) return '0.00';
  return num.toFixed(decimales);
};

const formatoSoles = (n: number): string =>
  n.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const decodeHtmlEntities = (text: string | null | undefined): string => {
  if (!text) return '';
  return String(text)
    .replace(/&#243;/gi, 'ó')
    .replace(/&#237;/gi, 'í')
    .replace(/&#225;/gi, 'á')
    .replace(/&#233;/gi, 'é')
    .replace(/&#250;/gi, 'ú')
    .replace(/&#241;/gi, 'ñ')
    .replace(/&#211;/gi, 'Ó')
    .replace(/&#205;/gi, 'Í')
    .replace(/&#193;/gi, 'Á')
    .replace(/&#201;/gi, 'É')
    .replace(/&#218;/gi, 'Ú')
    .replace(/&#209;/gi, 'Ñ')
    .replace(/&oacute;/gi, 'ó')
    .replace(/&iacute;/gi, 'í')
    .replace(/&aacute;/gi, 'á')
    .replace(/&eacute;/gi, 'é')
    .replace(/&uacute;/gi, 'ú')
    .replace(/&ntilde;/gi, 'ñ')
    .replace(/&amp;/gi, '&');
};

type SeccionOperacion = 'separacion' | 'cuotas' | 'cronograma' | 'comprobantes';

const MEDIOS_PAGO = [
  { val: 'Efectivo', label: 'Efectivo' },
  { val: 'Transferencia Bancaria', label: 'Transferencia' },
  { val: 'Depósito Bancario', label: 'Depósito' },
  { val: 'Tarjeta', label: 'Tarjeta' },
];

export default function RegistroPagoScreen({ onBack, onNavigate, routeParams }: RegistroPagoScreenProps) {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const tokens = theme.tokens;
  const styles = createStyles(tokens);
  const { width, isDesktop, isMobile, isCompact } = useResponsive();
  const [pestaniaMovil, setPestaniaMovil] = useState<'clienteLote' | 'operacion' | 'pago'>('clienteLote');

  // ==========================================
  // VISTA PRINCIPAL: 'listado' O 'formulario'
  // ==========================================
  const [vistaActual, setVistaActual] = useState<'listado' | 'formulario'>(
    routeParams?.lotNumber || routeParams?.projectId || routeParams?.modoFormulario ? 'formulario' : 'listado'
  );
  const [pagoEnEdicionId, setPagoEnEdicionId] = useState<string | null>(null);

  // Filtros y estados del Listado de Ingresos / Ventas
  const getFechaPrimerDiaMes = () => {
    const d = new Date();
    d.setDate(1);
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    return `${day}/${month}/${d.getFullYear()}`;
  };

  const getFechaUltimoDiaMes = () => {
    const d = new Date();
    const lastDay = new Date(d.getFullYear(), d.getMonth() + 1, 0);
    const day = String(lastDay.getDate()).padStart(2, '0');
    const month = String(lastDay.getMonth() + 1).padStart(2, '0');
    return `${day}/${month}/${lastDay.getFullYear()}`;
  };

  const [filtroFechaDesde, setFiltroFechaDesde] = useState<string>(getFechaPrimerDiaMes());
  const [filtroFechaHasta, setFiltroFechaHasta] = useState<string>(getFechaUltimoDiaMes());
  const [filtroBusquedaListado, setFiltroBusquedaListado] = useState<string>('');
  const [filtroTipoComprobante, setFiltroTipoComprobante] = useState<'todos' | 'boletas' | 'facturas'>('todos');
  const [listaPagosGeneral, setListaPagosGeneral] = useState<Pago[]>([]);
  const [listaComprobantesGeneral, setListaComprobantesGeneral] = useState<any[]>([]);
  const [listaSimulacionesGeneral, setListaSimulacionesGeneral] = useState<SimulacionCredito[]>([]);
  const [listaLotesGeneral, setListaLotesGeneral] = useState<Lote[]>([]);
  const [cargandoListado, setCargandoListado] = useState<boolean>(false);

  // Modal para seleccionar Boleta o Factura al emitir comprobante
  const [modalEmisionComprobanteVisible, setModalEmisionComprobanteVisible] = useState<boolean>(false);
  const [pagoExistenteParaComprobanteId, setPagoExistenteParaComprobanteId] = useState<string | null>(null);
  const [compTipo, setCompTipo] = useState<'Boleta' | 'Factura'>('Boleta');
  const [compSerie, setCompSerie] = useState<string>('B001');
  const [compNumero, setCompNumero] = useState<number>(1);
  const [compNumeroComprobante, setCompNumeroComprobante] = useState<string>('B001-00000001');
  const [compDni, setCompDni] = useState<string>('');
  const [compRuc, setCompRuc] = useState<string>('');
  const [compNombre, setCompNombre] = useState<string>('');
  const [compDireccion, setCompDireccion] = useState<string>('');
  const [compConcepto, setCompConcepto] = useState<string>('');
  const [isCargandoSiguienteNumero, setIsCargandoSiguienteNumero] = useState<boolean>(false);
  const [isBuscandoRuc, setIsBuscandoRuc] = useState<boolean>(false);
  const [empresaEncontradaMsg, setEmpresaEncontradaMsg] = useState<string>('');

  // ==========================================
  // ESTADOS: CLIENTE(S) (1 o varios propietarios)
  // ==========================================
  const [selectedClients, setSelectedClients] = useState<Cliente[]>([]);
  const [activeClientSlotIndex, setActiveClientSlotIndex] = useState<number>(-1);
  const [modalClientTab, setModalClientTab] = useState<'buscar' | 'nuevo'>('buscar');

  // Campos para nuevo cliente en BD
  const [nuevoClienteNombre, setNuevoClienteNombre] = useState<string>('');
  const [nuevoClienteDni, setNuevoClienteDni] = useState<string>('');
  const [nuevoClienteTelefono, setNuevoClienteTelefono] = useState<string>('');
  const [nuevoClienteEmail, setNuevoClienteEmail] = useState<string>('');
  const [isSavingNuevoCliente, setIsSavingNuevoCliente] = useState<boolean>(false);

  // Estados legacy sincronizados con el titular principal (selectedClients[0])
  const [clientName, setClientName] = useState<string>('');
  const [clientId, setClientId] = useState<string>('');
  const [selectedClientData, setSelectedClientData] = useState<Cliente | null>(null);
  const [modalClienteVisible, setModalClienteVisible] = useState<boolean>(false);
  const [clientesList, setClientesList] = useState<Cliente[]>([]);
  const [searchClientQuery, setSearchClientQuery] = useState<string>('');
  const [isLoadingClientes, setIsLoadingClientes] = useState<boolean>(false);

  // ==========================================
  // ESTADOS: ASESOR (Funciona igual que Cliente)
  // ==========================================
  const [asesorName, setAsesorName] = useState<string>('');
  const [asesorId, setAsesorId] = useState<string>('');
  const [selectedAsesorData, setSelectedAsesorData] = useState<Asesor | null>(null);
  const [modalAsesorVisible, setModalAsesorVisible] = useState<boolean>(false);
  const [asesoresList, setAsesoresList] = useState<Asesor[]>([]);
  const [searchAsesorQuery, setSearchAsesorQuery] = useState<string>('');
  const [isLoadingAsesores, setIsLoadingAsesores] = useState<boolean>(false);

  // ==========================================
  // ESTADOS: PROYECTO, MANZANA Y LOTE
  // ==========================================
  const [proyectosList, setProyectosList] = useState<Proyecto[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string>('');
  const [selectedProjectTitle, setSelectedProjectTitle] = useState<string>('');
  const [modalProyectoVisible, setModalProyectoVisible] = useState<boolean>(false);
  const [isLoadingProyectos, setIsLoadingProyectos] = useState<boolean>(false);

  const [manzanasList, setManzanasList] = useState<Manzana[]>([]);
  const [selectedManzanaId, setSelectedManzanaId] = useState<string>('');
  const [selectedManzanaNombre, setSelectedManzanaNombre] = useState<string>('');
  const [modalManzanaVisible, setModalManzanaVisible] = useState<boolean>(false);
  const [isLoadingManzanas, setIsLoadingManzanas] = useState<boolean>(false);

  const [lotesList, setLotesList] = useState<Lote[]>([]);
  const [selectedLoteId, setSelectedLoteId] = useState<string>('');
  const [lotNumber, setLotNumber] = useState<string>('');
  const [selectedLoteData, setSelectedLoteData] = useState<Lote | null>(null);
  const [modalLoteVisible, setModalLoteVisible] = useState<boolean>(false);
  const [isLoadingLotes, setIsLoadingLotes] = useState<boolean>(false);

  // ==========================================
  // ESTADOS: DATOS DEL PAGO (3 SECCIONES: SEPARACIÓN, CRONOGRAMA Y CUOTAS)
  // ==========================================
  const [seccionOperacion, setSeccionOperacion] = useState<SeccionOperacion>('separacion');
  const [hoveredTab, setHoveredTab] = useState<SeccionOperacion | null>(null);
  const [focusedTab, setFocusedTab] = useState<SeccionOperacion | null>(null);
  const [filtroComprobantesLote, setFiltroComprobantesLote] = useState<'todos' | 'separacion' | 'cuotas'>('todos');
  const [montoPagaCon, setMontoPagaCon] = useState<string>('');

  // Sección 1: Separación de Lote
  const [montoSeparacion, setMontoSeparacion] = useState<string>('');
  const [diasVigenciaSeparacion, setDiasVigenciaSeparacion] = useState<number>(15);

  // Sección 3: Pago de Cuotas y Amortización
  const [modoAmortizacion, setModoAmortizacion] = useState<'individual' | 'multiple'>('multiple');
  const [cuotasMultiplesSeleccionadas, setCuotasMultiplesSeleccionadas] = useState<number[]>([]);
  const [montoCuota, setMontoCuota] = useState<string>('0');
  const [tipoCuotaSeleccionada, setTipoCuotaSeleccionada] = useState<string>('Cuota 01');
  const [otraCuotaTexto, setOtraCuotaTexto] = useState<string>('');

  // Campos Comunes
  const getFechaHoyDDMMYYYY = () => {
    const d = new Date();
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();
    return `${day}/${month}/${year}`;
  };

  const [fechaPagoTexto, setFechaPagoTexto] = useState<string>(getFechaHoyDDMMYYYY());

  const parseFechaFlexible = (str: string): Date => {
    if (!str) return new Date();
    if (str.includes('/')) {
      const parts = str.split('/');
      if (parts.length === 3) {
        const p0 = parseInt(parts[0], 10);
        const p1 = parseInt(parts[1], 10) - 1;
        let p2 = parseInt(parts[2], 10);
        if (p2 < 100) p2 += 2000;
        const d = new Date(p2, p1, p0);
        if (!isNaN(d.getTime())) return d;
      }
    }
    const d = new Date(str);
    return isNaN(d.getTime()) ? new Date() : d;
  };

  const formatearFechaDDMMYYYY = (d: Date): string => {
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();
    return `${day}/${month}/${year}`;
  };

  /**
   * Calcula la fecha del siguiente mes (o según mesesOffset) para nuevos cronogramas de financiamiento,
   * garantizando que la primera cuota venza en el siguiente mes según el día de vencimiento establecido.
   */
  const calcularFechaProximoMes = (diaDeseado: number = 15, mesesOffset: number = 1): string => {
    const ahora = new Date();
    const anioActual = ahora.getFullYear();
    const mesActual = ahora.getMonth();
    const targetDateRaw = new Date(anioActual, mesActual + mesesOffset, 1);
    const diasEnMes = new Date(targetDateRaw.getFullYear(), targetDateRaw.getMonth() + 1, 0).getDate();
    const diaFinal = Math.min(Math.max(1, diaDeseado), diasEnMes);
    const fechaFinal = new Date(targetDateRaw.getFullYear(), targetDateRaw.getMonth(), diaFinal);
    const dd = String(fechaFinal.getDate()).padStart(2, '0');
    const mm = String(fechaFinal.getMonth() + 1).padStart(2, '0');
    const yyyy = fechaFinal.getFullYear();
    return `${dd}/${mm}/${yyyy}`;
  };

  const [concept, setConcept] = useState<string>('Separación');
  const [paymentMethod, setPaymentMethod] = useState<string>('Efectivo');
  const [voucherOperacion, setVoucherOperacion] = useState<string>('');
  const [observacionesPago, setObservacionesPago] = useState<string>('');
  const [nuevoEstadoLote, setNuevoEstadoLote] = useState<string>('Reservado');
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [modalReciboVisible, setModalReciboVisible] = useState<boolean>(false);
  const [reciboEmitido, setReciboEmitido] = useState<any>(null);
  const [formatoImpresionActual, setFormatoImpresionActual] = useState<'A4' | 'Ticketera de 80 mm' | 'Ticketera de 58 mm'>(() => {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const raw = window.localStorage.getItem('cache_configuracion_sistema');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed?.tipoImpresion) {
            if (parsed.tipoImpresion.includes('58')) return 'Ticketera de 58 mm';
            if (parsed.tipoImpresion.includes('80')) return 'Ticketera de 80 mm';
            if (parsed.tipoImpresion.includes('A4')) return 'A4';
          }
        }
      }
    } catch {}
    return 'Ticketera de 80 mm';
  });
  const [empresaData, setEmpresaData] = useState<Empresa | null>(null);
  const [errorCargaDatos, setErrorCargaDatos] = useState<string>('');

  // Estados de Historial de Pagos y Cronograma de Cuotas del Lote
  const [pagosLote, setPagosLote] = useState<Pago[]>([]);
  const [simulacionLote, setSimulacionLote] = useState<SimulacionCredito | null>(null);
  const [isLoadingHistorialLote, setIsLoadingHistorialLote] = useState<boolean>(false);
  const [modalHistorialVisible, setModalHistorialVisible] = useState<boolean>(false);
  const [tabHistorialModal, setTabHistorialModal] = useState<'cronograma' | 'pagos' | 'meta10'>('cronograma');

  const fechaLimiteReserva = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + (diasVigenciaSeparacion || 15));
    return formatearFechaDDMMYYYY(d);
  }, [diasVigenciaSeparacion]);

  const parseDateString = (str: string): Date | null => {
    if (!str) return null;
    if (str.includes('/')) {
      const parts = str.split('/');
      if (parts.length === 3) {
        if (parts[0].length === 4) {
          return new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
        }
        return new Date(parseInt(parts[2], 10), parseInt(parts[1], 10) - 1, parseInt(parts[0], 10));
      }
    }
    const d = new Date(str);
    return isNaN(d.getTime()) ? null : d;
  };

  // Un lote en estado Disponible o Libre no tiene separación activa vigente (separación previa = 0)
  const esLoteDisponible = useMemo(() => {
    const estado = (selectedLoteData?.estado || '').toLowerCase().trim();
    return estado === 'disponible' || estado === 'libre' || estado === '';
  }, [selectedLoteData?.estado]);

  // Separaciones previas realizadas para este lote
  const pagosSeparacionPrevios = useMemo(() => {
    if (esLoteDisponible) return [];
    return pagosLote.filter(p => {
      const c = (p.concepto || '').toLowerCase();
      return c.includes('separaci') || c.includes('reserva') || c.includes('seña');
    });
  }, [pagosLote, esLoteDisponible]);

  const totalSeparacionPrevia = useMemo(() => {
    if (esLoteDisponible) return 0;
    return pagosSeparacionPrevios.reduce((acc, p) => acc + (Number(p.monto) || 0), 0);
  }, [pagosSeparacionPrevios, esLoteDisponible]);

  const totalPagadoLote = useMemo(() => {
    return pagosLote.reduce((acc, p) => acc + (Number(p.monto) || 0), 0);
  }, [pagosLote]);

  const precioLote = useMemo(() => {
    const p = Number(selectedLoteData?.precio || 0);
    if (p > 0) return p;
    if (simulacionLote?.precioLote && Number(simulacionLote.precioLote) > 0) return Number(simulacionLote.precioLote);
    if (simulacionLote?.saldoFinanciar && Number(simulacionLote.saldoFinanciar) > 0) {
      const ci = Number(simulacionLote.cuotaInicial || 0);
      return Number(simulacionLote.saldoFinanciar) + ci;
    }
    if (routeParams?.precio && Number(routeParams.precio) > 0) return Number(routeParams.precio);
    if (routeParams?.montoSugerido && Number(routeParams.montoSugerido) > 0) return Number(routeParams.montoSugerido);
    return 0;
  }, [selectedLoteData, simulacionLote, routeParams]);




  const [configuracionSistema, setConfiguracionSistema] = useState<ConfiguracionSistema | null>(null);

  const pctInicialConfigurado = configuracionSistema?.porcentajeInicial !== undefined ? Number(configuracionSistema.porcentajeInicial) : 10;
  const pctFinanciamientoConfigurado = configuracionSistema?.porcentajeFinanciamiento !== undefined
    ? Number(configuracionSistema.porcentajeFinanciamiento)
    : (100 - pctInicialConfigurado);

  const meta10Porciento = useMemo(() => {
    return precioLote * (pctInicialConfigurado / 100);
  }, [precioLote, pctInicialConfigurado]);

  // Condición de meta de inicial ya alcanzada o superada (o lote en financiamiento / vendido)
  const meta10YaAlcanzada = useMemo(() => {
    const estado = (selectedLoteData?.estado || '').toLowerCase().trim();
    const esFinanciadoOVendido = estado === 'en financiamiento' || estado === 'vendido';
    const alcanzoInicialPorSeparacion = meta10Porciento > 0 && totalSeparacionPrevia >= (meta10Porciento - 0.01);
    return esFinanciadoOVendido || alcanzoInicialPorSeparacion;
  }, [selectedLoteData?.estado, meta10Porciento, totalSeparacionPrevia]);

  // Si estamos en la sección de separación, calculamos el total proyectado sumando el nuevo monto ingresado
  const nuevoMontoSeparacionNum = seccionOperacion === 'separacion' ? (parseFloat(montoSeparacion) || 0) : 0;
  const totalSeparacionProyectada = totalSeparacionPrevia + nuevoMontoSeparacionNum;

  // Diferencia para completar la inicial del lote
  const diferenciaPara10 = useMemo(() => {
    if (meta10YaAlcanzada) return 0;
    return Math.max(0, meta10Porciento - totalSeparacionPrevia);
  }, [meta10Porciento, totalSeparacionPrevia, meta10YaAlcanzada]);

  // Titular(es) que realizaron la separación o compra previa de este lote
  const titularLoteInfo = useMemo(() => {
    const estado = (selectedLoteData?.estado || '').toLowerCase().trim();
    const esComprometido = estado === 'vendido' || estado === 'en financiamiento' || estado === 'financiamiento' || estado === 'reservado' || estado === 'separado';

    const clientIds = new Set<string>();
    const clientNames = new Set<string>();

    if (pagosLote && pagosLote.length > 0) {
      for (const p of pagosLote) {
        if (p.clienteId) clientIds.add(String(p.clienteId).trim().toLowerCase());
        if (p.clienteNombre) clientNames.add(p.clienteNombre.trim());
        if (p.clientesIds) {
          p.clientesIds.split(',').forEach(id => {
            const cleanId = id.trim().toLowerCase();
            if (cleanId) clientIds.add(cleanId);
          });
        }
        if (p.clienteIds && Array.isArray(p.clienteIds)) {
          p.clienteIds.forEach(id => {
            const cleanId = String(id).trim().toLowerCase();
            if (cleanId) clientIds.add(cleanId);
          });
        }
        if (p.clientesNombres) {
          p.clientesNombres.split(',').forEach(n => {
            const cleanN = n.replace(/\(Titular\)|\(Co-propietario\)/gi, '').trim();
            if (cleanN) clientNames.add(cleanN);
          });
        }
      }
    }

    if (simulacionLote) {
      if (simulacionLote.clienteNombre) clientNames.add(simulacionLote.clienteNombre.trim());
      if (simulacionLote.clienteDocumento) clientIds.add(simulacionLote.clienteDocumento.trim().toLowerCase());
    }

    if (clientIds.size > 0 || (esComprometido && clientNames.size > 0)) {
      return {
        ids: Array.from(clientIds),
        nombres: Array.from(clientNames).filter(Boolean).join(' / ') || 'Cliente Titular Previo',
        esComprometido,
      };
    }

    return null;
  }, [selectedLoteData?.estado, pagosLote, simulacionLote]);

  // Si el lote ya fue vendido, financiado o separado y el cliente seleccionado es diferente: DEBE BLOQUEARSE
  const esLoteBloqueadoPorClienteDiferente = useMemo(() => {
    if (!titularLoteInfo) return false;
    if (!clientId && selectedClients.length === 0) return false;

    const idsSeleccionados = [
      clientId,
      selectedClientData?.dni,
      ...selectedClients.map(c => c.id),
      ...selectedClients.map(c => c.dni),
    ].filter(Boolean).map(x => String(x).trim().toLowerCase());

    const nombresSeleccionados = [
      clientName,
      selectedClientData?.nombre,
      ...selectedClients.map(c => c.nombre || c.name || '')
    ].filter(Boolean).map(n => n.trim().toLowerCase());

    const coincideId = idsSeleccionados.some(id => titularLoteInfo.ids.includes(id));
    const coincideNombre = nombresSeleccionados.some(nom => {
      const nomNorm = nom.replace(/[^a-z0-9]/g, '');
      if (!nomNorm) return false;
      const titularNorm = titularLoteInfo.nombres.toLowerCase().replace(/[^a-z0-9]/g, '');
      return titularNorm.includes(nomNorm) || nomNorm.includes(titularNorm);
    });

    if (coincideId || coincideNombre) {
      return false;
    }

    return true;
  }, [titularLoteInfo, clientId, selectedClientData, selectedClients, clientName]);

  // Estados para la solapa 2: Cronograma de Pagos
  const [periodicidadCronograma, setPeriodicidadCronograma] = useState<'mensual' | 'trimestral' | 'semestral'>('mensual');
  const [numCuotasCronograma, setNumCuotasCronograma] = useState<string>('12');
  const [diaPagoCronograma, setDiaPagoCronograma] = useState<number>(15);
  // La próxima fecha de pago para nuevos cronogramas siempre debe ser en el siguiente mes
  const [fechaInicioCronograma, setFechaInicioCronograma] = useState<string>(() => calcularFechaProximoMes(15, 1));
  const [tasaInteresCronograma, setTasaInteresCronograma] = useState<string>('0');
  const [isGuardandoCronograma, setIsGuardandoCronograma] = useState<boolean>(false);

  const mesesPorPeriodicidad = useMemo(() => {
    switch (periodicidadCronograma) {
      case 'trimestral': return 3;
      case 'semestral': return 6;
      case 'mensual':
      default: return 1;
    }
  }, [periodicidadCronograma]);

  // Regla de negocio: según el estado del lote seleccionado, dirigir a la pestaña correspondiente:
  // - Disponible -> Pestaña 1 (Separación del lote)
  // - En Financiamiento -> Pestaña 3 (Pago de cuotas / Financiamiento)
  useEffect(() => {
    const estadoNorm = (selectedLoteData?.estado || '').trim().toLowerCase();
    if (!selectedLoteData?.id || !estadoNorm) return;
    if (estadoNorm === 'disponible') {
      setSeccionOperacion('separacion');
      setNuevoEstadoLote('Reservado');
    } else if (estadoNorm.includes('financiamiento')) {
      setSeccionOperacion('cuotas');
      setNuevoEstadoLote('En Financiamiento');
    }
  }, [selectedLoteData?.id, selectedLoteData?.estado]);

  // Regla de negocio: Si el lote ya alcanzó o superó el 10%, pasa de forma automática a pago de cuotas,
  // el monto de separación es 0.00 y queda bloqueado.
  useEffect(() => {
    if (meta10YaAlcanzada) {
      if (seccionOperacion === 'separacion') {
        setSeccionOperacion('cuotas');
      }
      setMontoSeparacion('0.00');
      if (concept.includes('Separación')) {
        setConcept(tipoCuotaSeleccionada || 'Cuota Inicial');
      }
      if (nuevoEstadoLote === 'Reservado' || nuevoEstadoLote === 'Disponible') {
        setNuevoEstadoLote('En Financiamiento');
      }
    } else if (meta10Porciento > 0) {
      const falta = Math.max(0, meta10Porciento - totalSeparacionPrevia);
      const montoSugerido = falta > 0 ? falta : meta10Porciento;
      setMontoSeparacion(formatearMontoSeguro(montoSugerido));
    }
  }, [meta10YaAlcanzada, selectedLoteId, lotNumber, meta10Porciento, totalSeparacionPrevia]);

  const cumple10Porciento = meta10YaAlcanzada || (meta10Porciento > 0 && totalSeparacionProyectada >= meta10Porciento);
  const porcentajeSeparacion = meta10Porciento > 0
    ? Math.max(0, Math.min(100, Math.round(((totalSeparacionProyectada || 0) / meta10Porciento) * 100) || 0))
    : (meta10YaAlcanzada ? 100 : 0);

  // Cálculos para el generador de Cronograma de Pagos
  const saldoAFinanciar = useMemo(() => {
    const adelantoConsiderado = totalSeparacionPrevia > 0 ? totalSeparacionPrevia : (meta10Porciento > 0 ? meta10Porciento : 0);
    return Math.max(0, precioLote - adelantoConsiderado);
  }, [precioLote, totalSeparacionPrevia, meta10Porciento]);

  const numCuotasVal = Math.max(1, parseInt(numCuotasCronograma, 10) || 12);
  const cuotaMensualEstimada = useMemo(() => {
    if (saldoAFinanciar <= 0) return 0;
    const tasa = parseFloat(tasaInteresCronograma) || 0;
    if (tasa === 0) {
      return Math.round((saldoAFinanciar / numCuotasVal) * 100) / 100;
    }
    const periodosPorAno = 12 / mesesPorPeriodicidad;
    const r = (tasa / 100) / periodosPorAno;
    return Math.round((saldoAFinanciar * (r * Math.pow(1 + r, numCuotasVal)) / (Math.pow(1 + r, numCuotasVal) - 1)) * 100) / 100;
  }, [saldoAFinanciar, numCuotasVal, tasaInteresCronograma, mesesPorPeriodicidad]);

  // Generador de nuevo cronograma dinámico calculado según parámetros del formulario
  const generarNuevoCronogramaCalculado = () => {
    const list: any[] = [];
    const baseDate = parseFechaFlexible(fechaInicioCronograma) || new Date();
    const targetDay = baseDate.getDate();
    let saldo = saldoAFinanciar;
    const cuotaMonto = cuotaMensualEstimada;

    for (let i = 1; i <= numCuotasVal; i++) {
      const mesesAdicionales = (i - 1) * mesesPorPeriodicidad;
      const targetYear = baseDate.getFullYear();
      const targetMonth = baseDate.getMonth() + mesesAdicionales;

      const tempDate = new Date(targetYear, targetMonth, 1);
      const diasEnMes = new Date(tempDate.getFullYear(), tempDate.getMonth() + 1, 0).getDate();
      const diaFinal = Math.min(targetDay, diasEnMes);
      const vDate = new Date(tempDate.getFullYear(), tempDate.getMonth(), diaFinal);

      saldo = Math.max(0, saldo - cuotaMonto);
      list.push({
        numCuota: i,
        cuota: cuotaMonto,
        fechaVencimiento: formatearFechaDDMMYYYY(vDate),
        saldoRestante: Math.round(saldo * 100) / 100,
        periodicidad: periodicidadCronograma,
      });
    }
    return list;
  };

  // Generador de cuotas y cronograma: si ya existe guardado en simulacionLote lo prioriza con exactitud
  const generarCronogramaArray = () => {
    if (simulacionLote && simulacionLote.cronogramaJson) {
      try {
        const rawJson = typeof simulacionLote.cronogramaJson === 'string'
          ? JSON.parse(simulacionLote.cronogramaJson)
          : simulacionLote.cronogramaJson;
        const arr = Array.isArray(rawJson) ? rawJson : (rawJson && Array.isArray(rawJson.cuotas) ? rawJson.cuotas : []);
        if (arr.length > 0) {
          return arr.map((item: any, idx: number) => ({
            numCuota: item.numCuota !== undefined ? Number(item.numCuota) : (idx + 1),
            cuota: Number(item.cuota !== undefined ? item.cuota : (item.monto || cuotaMensualEstimada || 0)),
            fechaVencimiento: item.fechaVencimiento || item.vencimiento || '',
            saldoRestante: item.saldoRestante !== undefined ? Number(item.saldoRestante) : 0,
            periodicidad: item.periodicidad || periodicidadCronograma,
          }));
        }
      } catch (err) {
        console.warn('Error leyendo simulacionLote.cronogramaJson en generarCronogramaArray:', err);
      }
    }
    return generarNuevoCronogramaCalculado();
  };

  // Interfaz de cuota analizada para semáforo visual
  interface CuotaAnalizada {
    id: string;
    numCuota: number;
    concepto: string;
    monto: number;
    fechaProgramada: string;
    fechaCancelada?: string;
    estadoCuota: 'pagada' | 'por_pagar' | 'atrasada';
    diasDiferencia: number;
    diasDiferenciaTexto: string;
    pagoAsociado?: Pago;
  }

  const cuotasAnalizadas = useMemo<CuotaAnalizada[]>(() => {
    const list: CuotaAnalizada[] = [];
    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);
    const fechaOperacionRef = parseFechaFlexible(fechaPagoTexto);
    fechaOperacionRef.setHours(0, 0, 0, 0);
    const fechaCorteVencimiento = (!isNaN(fechaOperacionRef.getTime()) && fechaOperacionRef.getTime() > hoy.getTime())
      ? fechaOperacionRef
      : hoy;

    const pagosCuotas = (pagosLote || []).filter(p => {
      const c = (p?.concepto || '').toLowerCase();
      return !c.includes('separaci') && !c.includes('reserva') && !c.includes('seña');
    });

    let rawCuotas: any[] = [];

    if (simulacionLote && simulacionLote.cronogramaJson) {
      try {
        const rawJson = typeof simulacionLote.cronogramaJson === 'string'
          ? JSON.parse(simulacionLote.cronogramaJson)
          : simulacionLote.cronogramaJson;
        rawCuotas = Array.isArray(rawJson)
          ? rawJson
          : (rawJson && Array.isArray(rawJson.cuotas) ? rawJson.cuotas : []);
      } catch (err) {
        console.warn('Error parsing cronogramaJson:', err);
      }
    }

    // Fallback inteligente: Si no hay simulación guardada en BD, pero hay cuotas proyectadas en la pestaña "2. Cronograma de pagos"
    if (rawCuotas.length === 0 && saldoAFinanciar > 0 && numCuotasVal > 0) {
      rawCuotas = generarCronogramaArray();
    }

    if (rawCuotas.length > 0) {
      rawCuotas.forEach((row, idx) => {
        if (!row) return;
        if (row.numCuota === 0 && row.cuota === 0) return;

        const num = Number(row.numCuota) || (idx + 1);
        const concepto = num === 0 ? 'Cuota Inicial' : `Cuota ${String(num).padStart(2, '0')}`;
        const cuotaMontoBase = row.cuota !== undefined ? Number(row.cuota) : (simulacionLote?.cuotaPeriodica ? Number(simulacionLote.cuotaPeriodica) : cuotaMensualEstimada);
        const monto = isNaN(cuotaMontoBase) ? 0 : Math.max(0, cuotaMontoBase);
        const fechaProgStr = row.fechaVencimiento || '';
        const fechaProgDate = parseDateString(fechaProgStr);
        if (!fechaProgDate) return;

        const cuotaPattern = new RegExp(`\\bcuota\\s*0*${num}(?!\\d)`, 'i');
        const matchPago = pagosCuotas.find(p => {
          const concNorm = decodeHtmlEntities(p?.concepto || '');
          if (cuotaPattern.test(concNorm)) return true;
          const mLista = concNorm.match(/cuotas\s*:\s*([0-9,\s]+)/i);
          if (mLista && mLista[1]) {
            const nums = mLista[1].split(',').map(s => parseInt(s.trim(), 10)).filter(n => !isNaN(n));
            if (nums.includes(num)) return true;
          }
          return false;
        });

        if (matchPago) {
          const pagoDate = matchPago.fechaPago ? parseDateString(matchPago.fechaPago) : null;
          const fechaCancStr = pagoDate ? formatearFechaDDMMYYYY(pagoDate) : 'Registrado';
          const diffDias = pagoDate
            ? Math.round((pagoDate.setHours(0, 0, 0, 0) - fechaProgDate.setHours(0, 0, 0, 0)) / (1000 * 3600 * 24))
            : 0;

          let diasTexto = '';
          if (diffDias < 0) {
            diasTexto = `${Math.abs(diffDias)} días anticipados`;
          } else if (diffDias > 0) {
            diasTexto = `${diffDias} días de atraso`;
          } else {
            diasTexto = 'Pagado puntual';
          }

          const montoPago = Number(matchPago.monto);
          const conceptoPagoStr = matchPago.concepto || '';
          const cuotasEnPago = conceptoPagoStr.match(/cuota\s*\d+/gi) || [];
          const regexMontoEspecifico = new RegExp(`cuota\\s*0*${num}(?!\\d)[^0-9S]*S\\/\\s*([\\d,.]+)`, 'i');
          const matchMontoEsp = conceptoPagoStr.match(regexMontoEspecifico);
          let montoFinal = monto;
          if (matchMontoEsp && matchMontoEsp[1]) {
            const parsedEsp = parseFloat(matchMontoEsp[1].replace(/,/g, ''));
            if (!isNaN(parsedEsp) && parsedEsp > 0) montoFinal = parsedEsp;
          } else if (cuotasEnPago.length > 1) {
            montoFinal = monto > 0 ? monto : (!isNaN(montoPago) && montoPago > 0 ? Math.round((montoPago / cuotasEnPago.length) * 100) / 100 : 0);
          } else if (!isNaN(montoPago) && montoPago > 0) {
            montoFinal = montoPago;
          }

          list.push({
            id: `c-${num}`,
            numCuota: num,
            concepto,
            monto: montoFinal,
            fechaProgramada: fechaProgStr,
            fechaCancelada: fechaCancStr,
            estadoCuota: 'pagada',
            diasDiferencia: diffDias,
            diasDiferenciaTexto: diasTexto,
            pagoAsociado: matchPago,
          });
        } else {
          fechaProgDate.setHours(0, 0, 0, 0);
          const diffMs = fechaCorteVencimiento.getTime() - fechaProgDate.getTime();
          const diffDias = Math.floor(diffMs / (1000 * 3600 * 24));

          if (diffDias > 0) {
            list.push({
              id: `c-${num}`,
              numCuota: num,
              concepto,
              monto,
              fechaProgramada: fechaProgStr,
              fechaCancelada: 'Pendiente',
              estadoCuota: 'atrasada',
              diasDiferencia: diffDias,
              diasDiferenciaTexto: `+${diffDias} días de atraso`,
            });
          } else {
            const diasRestantes = Math.abs(diffDias);
            list.push({
              id: `c-${num}`,
              numCuota: num,
              concepto,
              monto,
              fechaProgramada: fechaProgStr,
              fechaCancelada: 'Pendiente',
              estadoCuota: 'por_pagar',
              diasDiferencia: diffDias,
              diasDiferenciaTexto: diasRestantes === 0 ? 'Vence hoy' : `Faltan ${diasRestantes} días`,
            });
          }
        }
      });
    }

    return list;
  }, [simulacionLote, pagosLote, saldoAFinanciar, numCuotasVal, fechaInicioCronograma, periodicidadCronograma, mesesPorPeriodicidad, cuotaMensualEstimada, fechaPagoTexto]);

  const cuotasPagadasCount = cuotasAnalizadas.filter(c => c.estadoCuota === 'pagada').length;
  const cuotasPorPagarCount = cuotasAnalizadas.filter(c => c.estadoCuota === 'por_pagar').length;
  const cuotasAtrasadasCount = cuotasAnalizadas.filter(c => c.estadoCuota === 'atrasada').length;

  // Cuotas pendientes de pago (no pagadas) ordenadas correlativamente
  const cuotasPendientes = useMemo<CuotaAnalizada[]>(() => {
    return cuotasAnalizadas.filter(c => c.estadoCuota !== 'pagada');
  }, [cuotasAnalizadas]);

  // Historial consolidado de pagos del cliente / lote actual
  const pagosHistorialCliente = useMemo<Pago[]>(() => {
    const primaryClient: any = selectedClients[0] || selectedClientData;
    const targetCliId = String(primaryClient?.id || clientId || '').trim();
    const targetCliNom = String(
      primaryClient?.nombre ||
      clientName ||
      simulacionLote?.clienteNombre ||
      titularLoteInfo?.nombres ||
      ''
    ).trim().toLowerCase();

    const map = new Map<string, Pago>();
    (pagosLote || []).forEach((p, idx) => {
      if (p) map.set(String(p.id || `lote-${idx}`), p);
    });
    (listaPagosGeneral || []).forEach((p, idx) => {
      if (!p || (p as any).activo === false || (p as any).esHistorico) return;
      const matchId = targetCliId && p.clienteId && String(p.clienteId) === targetCliId;
      const pNom = String(p.clientesNombres || p.clienteNombre || '').trim().toLowerCase();
      const matchNom = targetCliNom.length > 2 && pNom && (pNom.includes(targetCliNom) || targetCliNom.includes(pNom));
      if (matchId || matchNom) {
        map.set(String(p.id || `gen-${idx}`), p);
      }
    });
    return Array.from(map.values()).sort((a, b) => {
      const da = a.fechaPago ? new Date(a.fechaPago).getTime() : 0;
      const db = b.fechaPago ? new Date(b.fechaPago).getTime() : 0;
      return db - da;
    });
  }, [pagosLote, listaPagosGeneral, selectedClients, selectedClientData, clientId, clientName, simulacionLote, titularLoteInfo]);

  const pagosHistorialFiltrados = useMemo<Pago[]>(() => {
    if (filtroComprobantesLote === 'todos') return pagosHistorialCliente;
    return pagosHistorialCliente.filter(p => {
      const c = String(p.concepto || '').toLowerCase();
      const esSep = c.includes('separaci') || c.includes('reserva') || c.includes('seña') || c.includes('inicial');
      return filtroComprobantesLote === 'separacion' ? esSep : !esSep;
    });
  }, [pagosHistorialCliente, filtroComprobantesLote]);

  // Interfaz para el detalle de amortización por cuota (completa vs parcial)
  interface AmortizacionCuotaDetalle {
    numCuota: number;
    montoTotalCuota: number;
    montoAplicado: number;
    saldoRestante: number;
    esCompleta: boolean;
    esParcial: boolean;
  }

  // Distribución en cascada matemática según monto ingresado y selección consecutiva
  const distribucionAmortizacion = useMemo<Record<number, AmortizacionCuotaDetalle>>(() => {
    const map: Record<number, AmortizacionCuotaDetalle> = {};
    const montoTotal = Math.max(0, parseFloat(montoCuota) || 0);
    let saldoDisponible = montoTotal;

    for (let i = 0; i < cuotasPendientes.length; i++) {
      const cp = cuotasPendientes[i];
      const isSelected = cuotasMultiplesSeleccionadas.includes(cp.numCuota);

      if (!isSelected || saldoDisponible <= 0) {
        map[cp.numCuota] = {
          numCuota: cp.numCuota,
          montoTotalCuota: cp.monto,
          montoAplicado: 0,
          saldoRestante: cp.monto,
          esCompleta: false,
          esParcial: false,
        };
        continue;
      }

      const cuotaMonto = Math.max(0, cp.monto);
      const aplicado = Math.min(saldoDisponible, cuotaMonto);
      const restante = Math.max(0, cuotaMonto - aplicado);

      map[cp.numCuota] = {
        numCuota: cp.numCuota,
        montoTotalCuota: cuotaMonto,
        montoAplicado: Math.round(aplicado * 100) / 100,
        saldoRestante: Math.round(restante * 100) / 100,
        esCompleta: aplicado >= (cuotaMonto - 0.01),
        esParcial: aplicado > 0 && aplicado < (cuotaMonto - 0.01),
      };

      saldoDisponible -= aplicado;
    }

    return map;
  }, [montoCuota, cuotasPendientes, cuotasMultiplesSeleccionadas]);

  // Actualiza los estados cuando cambia la selección consecutiva
  const actualizarMontosCuotas = (seleccionados: number[]) => {
    setCuotasMultiplesSeleccionadas(seleccionados);

    if (seleccionados.length === 0) {
      setMontoCuota('0.00');
      setTipoCuotaSeleccionada('Ninguna');
      return;
    }

    const suma = seleccionados.reduce((acc, num) => {
      const match = cuotasAnalizadas.find(c => c.numCuota === num);
      return acc + (match ? match.monto : 0);
    }, 0);

    setMontoCuota(formatearMontoSeguro(suma));

    if (seleccionados.length === 1) {
      const cuotaSingle = cuotasAnalizadas.find(c => c.numCuota === seleccionados[0]);
      setTipoCuotaSeleccionada(cuotaSingle?.concepto || `Cuota ${String(seleccionados[0]).padStart(2, '0')}`);
      setModoAmortizacion('individual');
    } else {
      const txtCuotas = seleccionados.map(n => `Cuota ${String(n).padStart(2, '0')}`).join(', ');
      setTipoCuotaSeleccionada(`Amortización Múltiple (${txtCuotas})`);
      setModoAmortizacion('multiple');
    }
  };

  // Manejador estricto de cuotas consecutivas:
  // - Solo se puede seleccionar la siguiente cuota consecutiva.
  // - Al desmarcar una cuota, se desmarcan también todas las posteriores.
  const handleToggleCuotaConsecutiva = (cuota: CuotaAnalizada) => {
    if (cuota.estadoCuota === 'pagada') return;

    const pendingIndex = cuotasPendientes.findIndex(cp => cp.numCuota === cuota.numCuota);
    if (pendingIndex === -1) return;

    const isCurrentlyChecked = cuotasMultiplesSeleccionadas.includes(cuota.numCuota);
    const countChecked = cuotasMultiplesSeleccionadas.length;

    if (isCurrentlyChecked) {
      const next = cuotasMultiplesSeleccionadas.filter(num => {
        const idx = cuotasPendientes.findIndex(cp => cp.numCuota === num);
        return idx < pendingIndex;
      });
      actualizarMontosCuotas(next);
    } else {
      if (pendingIndex === countChecked) {
        const next = [...cuotasMultiplesSeleccionadas, cuota.numCuota];
        actualizarMontosCuotas(next);
      } else {
        return;
      }
    }
  };

  // Distribución automática al ingresar un monto numérico:
  // se marcan las cuotas consecutivas necesarias y se registran pagos parciales
  // si el monto no cubre la última cuota en su totalidad.
  const handleMontoCuotaChange = (text: string) => {
    const cleaned = text.replace(/[^0-9.]/g, '');
    setMontoCuota(cleaned);
    const val = parseFloat(cleaned);
    if (isNaN(val) || val <= 0) {
      if (cuotasPendientes.length > 0) {
        setCuotasMultiplesSeleccionadas([cuotasPendientes[0].numCuota]);
      }
      return;
    }

    let saldoPorDistribuir = val;
    const cuotasAfectadas: number[] = [];

    for (let i = 0; i < cuotasPendientes.length; i++) {
      if (saldoPorDistribuir <= 0) break;
      const cp = cuotasPendientes[i];
      cuotasAfectadas.push(cp.numCuota);
      const cuotaMonto = Math.max(0, cp.monto);
      saldoPorDistribuir -= cuotaMonto;
    }

    if (cuotasAfectadas.length > 0) {
      setCuotasMultiplesSeleccionadas(cuotasAfectadas);
      if (cuotasAfectadas.length > 1) {
        setModoAmortizacion('multiple');
        const txt = cuotasAfectadas.map(n => `Cuota ${String(n).padStart(2, '0')}`).join(', ');
        setTipoCuotaSeleccionada(`Amortización Múltiple (${txt})`);
      } else {
        setModoAmortizacion('individual');
        const cp = cuotasPendientes[0];
        setTipoCuotaSeleccionada(cp?.concepto || `Cuota ${String(cuotasAfectadas[0]).padStart(2, '0')}`);
      }
    }
  };

  // Sanitizador automático: asegura que las cuotas pagadas nunca queden seleccionadas y preselecciona la primera cuota pendiente
  useEffect(() => {
    if (cuotasPendientes.length === 0) {
      if (cuotasMultiplesSeleccionadas.length > 0) {
        setCuotasMultiplesSeleccionadas([]);
        setMontoCuota('0.00');
      }
      return;
    }

    const soloPendientes = cuotasMultiplesSeleccionadas.filter(num =>
      cuotasPendientes.some(cp => cp.numCuota === num)
    );

    let esConsecutiva = soloPendientes.length > 0 && soloPendientes.length === cuotasMultiplesSeleccionadas.length;
    if (esConsecutiva) {
      for (let i = 0; i < soloPendientes.length; i++) {
        if (cuotasPendientes[i]?.numCuota !== soloPendientes[i]) {
          esConsecutiva = false;
          break;
        }
      }
    }

    if (!esConsecutiva) {
      const first = cuotasPendientes[0];
      setCuotasMultiplesSeleccionadas([first.numCuota]);
      setMontoCuota(formatearMontoSeguro(first.monto));
      setTipoCuotaSeleccionada(first.concepto);
      setModoAmortizacion('individual');
    }
  }, [cuotasPendientes]);

  // Métricas para Barra de Progreso de Amortización
  const metricasAmortizacion = useMemo(() => {
    const montoTotalCronograma = cuotasAnalizadas.reduce((acc, c) => acc + c.monto, 0);
    const montoPagadoPrevio = cuotasAnalizadas.filter(c => c.estadoCuota === 'pagada').reduce((acc, c) => acc + c.monto, 0);
    const montoAbonoActual = Math.max(0, parseFloat(montoCuota) || 0);
    const montoTotalProyectado = montoPagadoPrevio + montoAbonoActual;
    const saldoRestanteTotal = Math.max(0, montoTotalCronograma - montoTotalProyectado);

    return {
      montoTotalCronograma,
      montoPagadoPrevio,
      montoAbonoActual,
      montoTotalProyectado,
      saldoRestanteTotal,
    };
  }, [cuotasAnalizadas, montoCuota]);

  // Alerta de confirmación / error
  const [alertVisible, setAlertVisible] = useState<boolean>(false);
  const [alertTitle, setAlertTitle] = useState<string>('');
  const [alertMessage, setAlertMessage] = useState<string>('');
  const [alertDetails, setAlertDetails] = useState<ModalDetailItem[] | undefined>(undefined);
  const [alertQuestion, setAlertQuestion] = useState<string | undefined>(undefined);
  const [alertType, setAlertType] = useState<'success' | 'error' | 'info'>('error');
  const [showCancel, setShowCancel] = useState<boolean>(false);
  const [confirmText, setConfirmText] = useState<string>('NUEVO REGISTRO');
  const [cancelText, setCancelText] = useState<string>('SALIR');
  const [onConfirmCallback, setOnConfirmCallback] = useState<(() => void) | null>(null);
  const [onCloseCallback, setOnCloseCallback] = useState<(() => void) | null>(null);

  // ==========================================
  // CARGA DE DATOS DESDE LA API
  // ==========================================
  const informarErrorCargaDatos = (mensaje?: string) => {
    setErrorCargaDatos(actual => actual || mensaje || 'No se pudieron cargar los datos. Verifique la conexión e intente nuevamente.');
  };

  const cargarClientes = async () => {
    try {
      setIsLoadingClientes(true);
      const res = await api.getClientes();
      if (res && res.success && res.data) {
        setClientesList(res.data);
        const preselected = routeParams?.clienteId
          ? res.data.find(c => String(c.id) === String(routeParams.clienteId))
          : undefined;
        if (preselected) {
          setSelectedClientData(preselected);
          setClientName(preselected.nombre || preselected.name || '');
          setClientId(preselected.id);
          setSelectedClients(prev => (prev.length === 0 ? [preselected] : prev));
        }
      } else {
        informarErrorCargaDatos(res?.message);
      }
    } catch (err) {
      console.warn('Error cargando clientes:', err);
      informarErrorCargaDatos();
    } finally {
      setIsLoadingClientes(false);
    }
  };

  const cargarAsesores = async () => {
    try {
      setIsLoadingAsesores(true);
      const res = await api.getAsesores();
      if (res && res.success && res.data) {
        setAsesoresList(res.data);
        const preselected = routeParams?.asesorId
          ? res.data.find(a => String(a.id) === String(routeParams.asesorId))
          : undefined;
        if (preselected) {
          setSelectedAsesorData(preselected);
          setAsesorName(preselected.nombre || preselected.name || '');
          setAsesorId(preselected.id);
        }
      } else {
        informarErrorCargaDatos(res?.message);
      }
    } catch (err) {
      console.warn('Error cargando asesores:', err);
      informarErrorCargaDatos();
    } finally {
      setIsLoadingAsesores(false);
    }
  };

  const cargarProyectosYManzanas = async () => {
    try {
      setIsLoadingProyectos(true);
      const res = await api.getProyectos();
      if (res && res.success && res.data && res.data.length > 0) {
        const sorted = [...res.data].sort((a, b) =>
          (a.titulo || a.title || '').trim().localeCompare((b.titulo || b.title || '').trim(), 'es', { sensitivity: 'base', numeric: true })
        );
        setProyectosList(sorted);

        const targetProjId = routeParams?.proyectoId || selectedProjectId;
        const proj = targetProjId ? sorted.find(p => String(p.id) === String(targetProjId)) : undefined;
        if (proj) {
          setSelectedProjectId(proj.id);
          setSelectedProjectTitle(proj.titulo || proj.title || 'Proyecto');
          await cargarManzanasYLotes(proj.id);
        }
      } else if (!res?.success) {
        informarErrorCargaDatos(res?.message);
      }
    } catch (err) {
      console.warn('Error cargando proyectos:', err);
      informarErrorCargaDatos();
    } finally {
      setIsLoadingProyectos(false);
    }
  };

  const cargarManzanasYLotes = async (projId: string, usarContextoRuta: boolean = true) => {
    try {
      setIsLoadingManzanas(true);
      setIsLoadingLotes(true);
      setManzanasList([]);
      setLotesList([]);
      setPagosLote([]);
      setSimulacionLote(null);
      setMontoSeparacion('');
      setMontoCuota('0');
      setCuotasMultiplesSeleccionadas([]);
      setSelectedManzanaId('');
      setSelectedManzanaNombre('');
      setLotNumber('');
      setSelectedLoteId('');
      setSelectedLoteData(null);

      const [resMz, resLt] = await Promise.all([
        api.getManzanasPorProyecto(projId),
        api.getLotesPorProyecto(projId),
      ]);

      let mzs: Manzana[] = [];
      if (resMz && resMz.success && resMz.data) {
        mzs = [...resMz.data].sort((a, b) => {
          const nomA = (a.nombre || '').trim();
          const nomB = (b.nombre || '').trim();
          return nomA.localeCompare(nomB, 'es', { numeric: true, sensitivity: 'base' });
        });
        setManzanasList(mzs);
        const targetMzNombre = usarContextoRuta ? (routeParams?.manzanaNombre || routeParams?.manzana) : undefined;
        const targetMzId = usarContextoRuta ? routeParams?.manzanaId : undefined;
        const targetMz = targetMzNombre
          ? mzs.find(m => (targetMzId && String(m.id) === String(targetMzId)) || (targetMzNombre && ((m.nombre || '').toLowerCase().trim() === String(targetMzNombre).toLowerCase().trim() || (m.nombre || '').toLowerCase().replace(/^mz\.?\s*/i, '').trim() === String(targetMzNombre).toLowerCase().replace(/^mz\.?\s*/i, '').trim())))
          : undefined;
        if (targetMz) {
          setSelectedManzanaId(targetMz.id);
          setSelectedManzanaNombre(targetMz.nombre);
        }
      } else {
        informarErrorCargaDatos(resMz?.message);
      }

      if (resLt && resLt.success && resLt.data) {
        const sortedLt = [...resLt.data].sort((a, b) => {
          const mzA = (a.nombreManzana || a.manzanaNombre || '').trim();
          const mzB = (b.nombreManzana || b.manzanaNombre || '').trim();
          const diffMz = mzA.localeCompare(mzB, 'es', { numeric: true, sensitivity: 'base' });
          if (diffMz !== 0) return diffMz;

          const matchA = String(a.numero || '').match(/\d+/);
          const matchB = String(b.numero || '').match(/\d+/);
          const numA = matchA ? parseInt(matchA[0], 10) : 0;
          const numB = matchB ? parseInt(matchB[0], 10) : 0;
          if (numA !== numB) return numA - numB;
          return String(a.numero || '').localeCompare(String(b.numero || ''), 'es', { numeric: true, sensitivity: 'base' });
        });
        setLotesList(sortedLt);
        const targetLoteId = usarContextoRuta && routeParams?.loteId ? String(routeParams.loteId) : '';
        const targetLoteNum = usarContextoRuta && routeParams?.loteNumero ? String(routeParams.loteNumero) : '';

        let matchLote = null;
        if (targetLoteId) {
          matchLote = resLt.data.find(l => String(l.id) === targetLoteId);
        }
        if (!matchLote && targetLoteNum) {
          matchLote = resLt.data.find(l => String(l.numero) === String(targetLoteNum));
        }
        if (matchLote) {
          setLotNumber(matchLote.numero);
          setSelectedLoteId(matchLote.id);
          if ((!matchLote.precio || Number(matchLote.precio) <= 0) && routeParams?.precio) {
            matchLote = { ...matchLote, precio: Number(routeParams.precio) };
          }
          setSelectedLoteData(matchLote);
          if (matchLote.nombreManzana) {
            setSelectedManzanaNombre(matchLote.nombreManzana);
          }
          if (matchLote.manzanaId) {
            setSelectedManzanaId(matchLote.manzanaId);
            const foundMz = mzs.find(m => String(m.id) === String(matchLote.manzanaId));
            if (foundMz) {
              setSelectedManzanaNombre(foundMz.nombre);
            }
          } else if (matchLote.nombreManzana) {
            setSelectedManzanaNombre(matchLote.nombreManzana);
          }
          if (usarContextoRuta && (routeParams?.montoSugerido || routeParams?.precio)) {
            const precioInicial = Number(matchLote.precio) > 0 ? Number(matchLote.precio) : Number(routeParams.precio || routeParams.montoSugerido);
            const diezPct = precioInicial * 0.10;
            setMontoSeparacion(diezPct > 0 ? formatearMontoSeguro(diezPct) : formatearMontoSeguro(routeParams.montoSugerido || routeParams.precio));
          }

        }
      } else {
        informarErrorCargaDatos(resLt?.message);
      }
    } catch (err) {
      console.warn('Error cargando manzanas y lotes:', err);
      informarErrorCargaDatos();
    } finally {
      setIsLoadingManzanas(false);
      setIsLoadingLotes(false);
    }
  };

  const cargarEmpresaInfo = async () => {
    try {
      const res = await api.getEmpresas();
      if (res && res.success && res.data && res.data.length > 0) {
        setEmpresaData(res.data[0]);
      } else if (!res?.success) {
        informarErrorCargaDatos(res?.message);
      }
    } catch (e) {
      console.warn('Aviso: no se pudo cargar información de la empresa:', e);
      informarErrorCargaDatos();
    }
  };

  const cargarConfiguracionGlobal = async () => {
    try {
      const res = await api.getConfiguracionSistema();
      if (res && res.success && res.data) {
        const d = res.data;
        setConfiguracionSistema(d);
        if (d.numeroCuotas) {
          setNumCuotasCronograma(String(d.numeroCuotas));
        }
        const dia = d.diaPagoMensual || 15;
        setDiaPagoCronograma(dia);
        setFechaInicioCronograma(calcularFechaProximoMes(dia, 1));
        if (d.tasaInteresAnual !== undefined) {
          setTasaInteresCronograma(String(d.tasaInteresAnual));
        }
        if (d.tipoImpresion) {
          const imp = d.tipoImpresion;
          if (imp.includes('58')) {
            setFormatoImpresionActual('Ticketera de 58 mm');
          } else if (imp.includes('80')) {
            setFormatoImpresionActual('Ticketera de 80 mm');
          } else {
            setFormatoImpresionActual('A4');
          }
        }
      } else {
        informarErrorCargaDatos(res?.message);
      }
    } catch (e) {
      console.warn('Aviso: no se pudo cargar configuración global:', e);
      informarErrorCargaDatos();
    }
  };

  const cargarDatosIniciales = async () => {
    setErrorCargaDatos('');
    await Promise.all([
      cargarClientes(),
      cargarAsesores(),
      cargarProyectosYManzanas(),
      cargarEmpresaInfo(),
      cargarConfiguracionGlobal(),
    ]);
  };

  useEffect(() => {
    void cargarDatosIniciales();
  }, []);

  // Sincronización reactiva si cambian los parámetros de navegación (routeParams)
  useEffect(() => {
    if (!routeParams) return;

    const aplicarParametrosRuta = async () => {
      const pId = routeParams.proyectoId ? String(routeParams.proyectoId) : selectedProjectId;
      if (pId) {
        setSelectedProjectId(pId);
        const matchProj = proyectosList.find(p => String(p.id) === String(pId));
        if (matchProj) {
          setSelectedProjectTitle(matchProj.titulo || matchProj.title || 'Proyecto');
        } else if (routeParams.proyectoTitulo) {
          setSelectedProjectTitle(String(routeParams.proyectoTitulo));
        }
        await cargarManzanasYLotes(pId, true);
      } else if (routeParams.loteId && lotesList.length > 0) {
        const matchLote = lotesList.find(l => String(l.id) === String(routeParams.loteId) || String(l.numero) === String(routeParams.loteNumero));
        if (matchLote) {
          setLotNumber(matchLote.numero);
          setSelectedLoteId(matchLote.id);
          setSelectedLoteData(matchLote);
          if (matchLote.manzanaId) setSelectedManzanaId(matchLote.manzanaId);
          if (matchLote.nombreManzana) setSelectedManzanaNombre(matchLote.nombreManzana);
        }
      }

      if (routeParams.modoFormulario) {
        setVistaActual('formulario');
      }

      if (routeParams.cuotaInicial !== undefined && Number(routeParams.cuotaInicial) > 0) {
        setMontoSeparacion(formatearMontoSeguro(Number(routeParams.cuotaInicial)));
      } else if (routeParams.montoSeparacion !== undefined && Number(routeParams.montoSeparacion) > 0) {
        setMontoSeparacion(formatearMontoSeguro(Number(routeParams.montoSeparacion)));
      } else if (routeParams.montoSugerido || routeParams.precio) {
        const pNum = Number(routeParams.precio || routeParams.montoSugerido);
        if (pNum > 0) {
          const diez = pNum * 0.10;
          setMontoSeparacion(diez > 0 ? formatearMontoSeguro(diez) : formatearMontoSeguro(pNum));
        }
      }

      if (routeParams.numeroCuotas || routeParams.numeroMeses) {
        setNumCuotasCronograma(String(routeParams.numeroCuotas || routeParams.numeroMeses));
      }

      if (routeParams.frecuenciaPago || routeParams.periodicidad) {
        const freq = String(routeParams.frecuenciaPago || routeParams.periodicidad).toLowerCase();
        if (freq === 'trimestral' || freq === 'semestral' || freq === 'mensual') {
          setPeriodicidadCronograma(freq as any);
        }
      }

      if (routeParams.tasaInteresAnual !== undefined || routeParams.tasaInteres !== undefined) {
        setTasaInteresCronograma(String(routeParams.tasaInteresAnual ?? routeParams.tasaInteres));
      }

      if (routeParams.fechaPagoCuota) {
        setFechaInicioCronograma(String(routeParams.fechaPagoCuota));
      }

      if (routeParams.asesorId && asesoresList.length > 0) {
        const foundAsesor = asesoresList.find(a => String(a.id) === String(routeParams.asesorId));
        if (foundAsesor) setSelectedAsesorData(foundAsesor);
      }
    };

    void aplicarParametrosRuta();
  }, [routeParams, proyectosList]);

  // ==========================================
  // FILTRADO: CLIENTE POR DNI O NOMBRE
  // ==========================================
  const filteredClientes = useMemo(() => {
    const q = searchClientQuery.trim().toLowerCase();
    if (!q) return clientesList;
    return clientesList.filter(c => {
      const nom = (c.nombre || c.name || '').toLowerCase();
      const dni = (c.dni || getDniForPerson(c.id, c.nombre || '')).toLowerCase();
      return nom.includes(q) || dni.includes(q);
    });
  }, [clientesList, searchClientQuery]);

  // ==========================================
  // FILTRADO: ASESOR POR DNI O NOMBRE
  // ==========================================
  const filteredAsesores = useMemo(() => {
    const q = searchAsesorQuery.trim().toLowerCase();
    if (!q) return asesoresList;
    return asesoresList.filter(a => {
      const nom = (a.nombre || a.name || '').toLowerCase();
      const dni = (a.dni || getDniForPerson(a.id, a.nombre || '')).toLowerCase();
      return nom.includes(q) || dni.includes(q);
    });
  }, [asesoresList, searchAsesorQuery]);

  // ==========================================
  // FILTRADO: LOTES POR MANZANA SELECCIONADA
  // ==========================================
  const lotesDeManzana = useMemo(() => {
    const base = (!selectedManzanaNombre && !selectedManzanaId)
      ? lotesList
      : lotesList.filter(l => {
          const cleanMz = selectedManzanaNombre.trim().toLowerCase();
          const cleanSinPrefijo = cleanMz.replace(/^(manzana|mz|mza)\.?\s*[-:]?\s*/i, '');
          const mzName = (l.nombreManzana || l.manzanaNombre || '').trim().toLowerCase();
          const mzSinPrefijo = mzName.replace(/^(manzana|mz|mza)\.?\s*[-:]?\s*/i, '');
          const mzId = (l.manzanaId || '').trim().toLowerCase();
          return (
            (selectedManzanaId && mzId === selectedManzanaId.toLowerCase()) ||
            mzName === cleanMz ||
            (cleanSinPrefijo && mzSinPrefijo === cleanSinPrefijo)
          );
        });

    return [...base].sort((a, b) => {
      const matchA = String(a.numero || '').match(/\d+/);
      const matchB = String(b.numero || '').match(/\d+/);
      const numA = matchA ? parseInt(matchA[0], 10) : 0;
      const numB = matchB ? parseInt(matchB[0], 10) : 0;
      if (numA !== numB) return numA - numB;
      return String(a.numero || '').localeCompare(String(b.numero || ''), 'es', { numeric: true, sensitivity: 'base' });
    });
  }, [lotesList, selectedManzanaNombre, selectedManzanaId]);

  // ==========================================
  // MANEJADORES DE SELECCIÓN DE CLIENTES (1 O VARIOS)
  // ==========================================
  const lastClientClickRef = useRef<{ id: string; time: number }>({ id: '', time: 0 });

  const handleDobleClicCliente = (cliente: Cliente) => {
    setSelectedClients(prev => {
      if (activeClientSlotIndex >= 0 && activeClientSlotIndex < prev.length) {
        const next = [...prev];
        next[activeClientSlotIndex] = cliente;
        return next;
      }
      if (!prev.some(c => c.id === cliente.id)) {
        return [...prev, cliente];
      }
      return prev;
    });

    setClientName(cliente.nombre || cliente.name || '');
    setClientId(cliente.id);
    setSelectedClientData(cliente);

    setModalClienteVisible(false);
  };

  const handleClientCardPress = (cliente: Cliente) => {
    const now = Date.now();
    const isDouble = lastClientClickRef.current.id === cliente.id && (now - lastClientClickRef.current.time) < 380;
    lastClientClickRef.current = { id: cliente.id, time: now };

    if (isDouble) {
      handleDobleClicCliente(cliente);
    } else {
      handleSelectCliente(cliente);
    }
  };

  const handleSelectCliente = (cliente: Cliente) => {
    const isReplacingSpecificSlot = activeClientSlotIndex >= 0;

    setSelectedClients(prev => {
      if (isReplacingSpecificSlot && activeClientSlotIndex < prev.length) {
        const next = [...prev];
        next[activeClientSlotIndex] = cliente;
        return next;
      }
      if (prev.some(c => c.id === cliente.id)) {
        // En modo múltiple, al cliquearlo de nuevo se desmarca (siempre conservando al menos 1)
        if (prev.length > 1) {
          return prev.filter(c => c.id !== cliente.id);
        }
        return prev;
      }
      return [...prev, cliente];
    });

    if (activeClientSlotIndex <= 0 || selectedClients.length === 0) {
      setClientName(cliente.nombre || cliente.name || '');
      setClientId(cliente.id);
      setSelectedClientData(cliente);
    }

    if (isReplacingSpecificSlot) {
      setModalClienteVisible(false);
    }
  };

  const handleRemoveClient = (id: string) => {
    setSelectedClients(prev => {
      if (prev.length <= 1) return prev; // Mantener al menos 1
      const updated = prev.filter(c => c.id !== id);
      if (updated.length > 0) {
        setClientName(updated[0].nombre || updated[0].name || '');
        setClientId(updated[0].id);
        setSelectedClientData(updated[0]);
      }
      return updated;
    });
  };

  const handleCrearNuevoCliente = async () => {
    const cleanNombre = nuevoClienteNombre.replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑüÜ\s'-]/g, '').trim();
    if (!cleanNombre || cleanNombre.length < 3) {
      triggerAlert('Nombre Inválido', 'Por favor ingrese el nombre completo del cliente (solo letras).', 'error');
      return;
    }
    const cleanDni = nuevoClienteDni.replace(/\D/g, '').slice(0, 8);
    if (!cleanDni || cleanDni.length !== 8) {
      triggerAlert('DNI Inválido', 'El número de DNI debe contener exactamente 8 dígitos numéricos.', 'error');
      return;
    }
    const cleanTelefono = nuevoClienteTelefono.replace(/\D/g, '').slice(0, 9);
    if (cleanTelefono && (cleanTelefono.length !== 9 || !cleanTelefono.startsWith('9'))) {
      triggerAlert('Teléfono Inválido', 'El teléfono celular debe tener 9 dígitos y comenzar con 9.', 'error');
      return;
    }
    if (nuevoClienteEmail.trim()) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(nuevoClienteEmail.trim())) {
        triggerAlert('Formato Inválido', 'El correo electrónico ingresado no tiene un formato válido.', 'error');
        return;
      }
    }
    if (!empresaData) {
      triggerAlert('Empresa no disponible', 'No se pudo cargar la empresa desde la base de datos. Intente nuevamente antes de registrar al cliente.', 'error');
      return;
    }

    setIsSavingNuevoCliente(true);
    try {
      const nuevoId = `c${Date.now().toString().slice(-6)}`;
      const payload = {
        id: nuevoId,
        nombre: cleanNombre,
        dni: cleanDni,
        telefono: cleanTelefono || undefined,
        correo: nuevoClienteEmail.trim().toLowerCase() || undefined,
        email: nuevoClienteEmail.trim().toLowerCase() || undefined,
        proyectoInteresadoId: selectedProjectId || undefined,
        proyectoInteresadoTitulo: selectedProjectTitle || undefined,
        loteInteresado: lotNumber ? `Lote ${lotNumber}` : undefined,
        estado: 'Activo',
        empresaId: empresaData.id,
        empresa: empresaData.nombre,
      };

      const res = await api.registrarCliente(payload);
      if (res && res.success && res.data) {
        const clienteCreado: Cliente = res.data;
        setClientesList(prev => [clienteCreado, ...prev]);

        setSelectedClients(prev => {
          if (activeClientSlotIndex >= 0 && activeClientSlotIndex < prev.length) {
            const next = [...prev];
            next[activeClientSlotIndex] = clienteCreado;
            return next;
          }
          return [...prev, clienteCreado];
        });

        if (activeClientSlotIndex <= 0 || selectedClients.length === 0) {
          setClientName(clienteCreado.nombre || nuevoClienteNombre.trim());
          setClientId(clienteCreado.id);
          setSelectedClientData(clienteCreado);
        }

        setNuevoClienteNombre('');
        setNuevoClienteDni('');
        setNuevoClienteTelefono('');
        setNuevoClienteEmail('');
        setModalClienteVisible(false);
        triggerAlert('Cliente Guardado', `El cliente "${clienteCreado.nombre}" fue registrado en la base de datos y agregado al cobro.`, 'success');
      } else {
        triggerAlert('Error', res?.message || 'No se pudo guardar el cliente en la base de datos.', 'error');
      }
    } catch (err: any) {
      triggerAlert('Error', err?.message || 'Ocurrió un error al registrar el cliente.', 'error');
    } finally {
      setIsSavingNuevoCliente(false);
    }
  };

  const handleSelectAsesor = (asesor: Asesor) => {
    setAsesorName(asesor.nombre || asesor.name || '');
    setAsesorId(asesor.id);
    setSelectedAsesorData(asesor);
    setModalAsesorVisible(false);
  };

  const handleSelectProyecto = async (proyecto: Proyecto) => {
    setSelectedProjectId(proyecto.id);
    setSelectedProjectTitle(proyecto.titulo || proyecto.title || 'Proyecto');
    setModalProyectoVisible(false);
    await cargarManzanasYLotes(proyecto.id, false);
  };

  const handleSelectManzana = (manzana: Manzana) => {
    setSelectedManzanaId(manzana.id);
    setSelectedManzanaNombre(manzana.nombre);
    setModalManzanaVisible(false);

    setLotNumber('');
    setSelectedLoteId('');
    setSelectedLoteData(null);
    setPagosLote([]);
    setSimulacionLote(null);
    setMontoSeparacion('');
    setMontoCuota('0');
    setCuotasMultiplesSeleccionadas([]);
  };

  const handleSelectLote = (lote: Lote) => {
    setLotNumber(lote.numero);
    setSelectedLoteId(lote.id);
    setSelectedLoteData(lote);
    if (lote.nombreManzana) setSelectedManzanaNombre(lote.nombreManzana);
    if (lote.manzanaId) setSelectedManzanaId(lote.manzanaId);
    const estadoNorm = (lote.estado || '').trim().toLowerCase();
    if (estadoNorm === 'disponible') {
      setSeccionOperacion('separacion');
      setNuevoEstadoLote('Reservado');
      setCuotasMultiplesSeleccionadas([]);
      setMontoCuota('0.00');
    } else if (estadoNorm.includes('financiamiento')) {
      setSeccionOperacion('cuotas');
      setNuevoEstadoLote('En Financiamiento');
    }
    setModalLoteVisible(false);
  };

  const triggerAlert = (
    title: string,
    message: string = '',
    type: 'success' | 'error' | 'info' = 'error',
    hasCancel: boolean = false,
    confirmTxt: string = 'NUEVO REGISTRO',
    cancelTxt: string = 'SALIR',
    details?: ModalDetailItem[],
    question?: string,
    onConfirm: (() => void) | null = null,
    onClose: (() => void) | null = null
  ) => {
    setAlertTitle(title);
    setAlertMessage(message);
    setAlertType(type);
    setShowCancel(hasCancel);
    setConfirmText(confirmTxt);
    setCancelText(cancelTxt);
    setAlertDetails(details);
    setAlertQuestion(question);
    setOnConfirmCallback(() => onConfirm);
    setOnCloseCallback(() => onClose);
    setAlertVisible(true);
  };

  // Carga pagos y simulaciones/cronograma asociados al lote actual
  const cargarHistorialYLote = async (projId?: string, numLote?: string, mzOverride?: string) => {
    const pId = projId || selectedProjectId;
    const lNum = numLote || lotNumber;
    const mzTarget = mzOverride !== undefined ? mzOverride : selectedManzanaNombre;
    if (!lNum) return;
    try {
      setIsLoadingHistorialLote(true);

      // Si no tenemos el lote en memoria con su precio y área, buscarlo de inmediato
      if (pId && lNum && (!selectedLoteData || !selectedLoteData.precio)) {
        try {
          const norm = (s?: string) => (s || '').trim().toLowerCase().replace(/[^a-z0-9]/g, '');
          const targetLNumNorm = norm(lNum);
          const targetMzNorm = norm(mzTarget);
          let matchLote = lotesList.find(l => {
            if (selectedLoteId && String(l.id) === String(selectedLoteId)) return true;
            const matchN = norm(l.numero) === targetLNumNorm;
            const matchM = !targetMzNorm || !l.nombreManzana || norm(l.nombreManzana) === targetMzNorm;
            return matchN && matchM;
          });
          if (!matchLote) {
            const resLotes = await api.getLotesPorProyecto(pId);
            if (resLotes && resLotes.success && resLotes.data) {
              matchLote = resLotes.data.find(l => {
                if (selectedLoteId && String(l.id) === String(selectedLoteId)) return true;
                const matchN = norm(l.numero) === targetLNumNorm;
                const matchM = !targetMzNorm || !l.nombreManzana || norm(l.nombreManzana) === targetMzNorm;
                return matchN && matchM;
              }) || resLotes.data.find(l => norm(l.numero) === targetLNumNorm);
            }
          }
          if (matchLote) {
            setSelectedLoteData(matchLote);
            setSelectedLoteId(matchLote.id);
            if (matchLote.nombreManzana) setSelectedManzanaNombre(matchLote.nombreManzana);
            if (matchLote.manzanaId) setSelectedManzanaId(matchLote.manzanaId);
          }
        } catch (eLote) {
          console.warn('Error resolviendo lote en cargarHistorialYLote:', eLote);
        }
      }

      const [resPagos, resSims] = await Promise.all([
        api.getPagos(),
        api.getSimulaciones({ proyectoId: pId || undefined, loteNumero: lNum || undefined })
      ]);
      if (resPagos && resPagos.success && resPagos.data) {
        const norm = (s?: string) => (s || '').trim().toLowerCase().replace(/[^a-z0-9]/g, '');
        const targetLNumNorm = norm(lNum);
        const targetMzNorm = norm(mzTarget);

        const pagosFiltrados = resPagos.data.filter(p => {
          if ((p as any).activo === false || (p as any).esHistorico) return false;
          if (selectedLoteId && p.loteId && String(p.loteId) === String(selectedLoteId)) {
            return true;
          }
          const pNumNorm = norm(p.numeroLote);
          const matchNum = pNumNorm === targetLNumNorm || (p.numeroLote || '').trim().toLowerCase() === (lNum || '').trim().toLowerCase();
          const matchProj = !pId || !p.proyectoId || String(p.proyectoId) === String(pId);
          const matchMz = !targetMzNorm || !p.manzanaNombre || norm(p.manzanaNombre) === targetMzNorm;
          return matchNum && matchProj && matchMz;
        });
        setPagosLote(pagosFiltrados);
      }
      if (resSims && resSims.success && resSims.data && resSims.data.length > 0) {
        const norm = (s?: string) => (s || '').trim().toLowerCase().replace(/[^a-z0-9]/g, '');
        const targetLNumNorm = norm(lNum);
        const targetMzNorm = norm(mzTarget);

        const simCandidata = resSims.data.find(s => {
          if (selectedLoteId && s.loteId && String(s.loteId) === String(selectedLoteId)) return true;
          const matchNum = norm(s.loteNumero) === targetLNumNorm;
          const matchMz = !targetMzNorm || !s.manzana || norm(s.manzana) === targetMzNorm;
          return matchNum && matchMz;
        }) || resSims.data[0];

        let sim = simCandidata;
        if (sim && sim.id && (!sim.cronogramaJson || sim.cronogramaJson === '')) {
          try {
            const resFull = await api.getSimulacionPorId(sim.id);
            if (resFull && resFull.success && resFull.data) {
              sim = { ...sim, ...resFull.data };
            }
          } catch (errFull) {
            console.warn('Error cargando cronograma completo por ID:', errFull);
          }
        }

        setSimulacionLote(sim);

        if (sim.numeroCuotas) {
          setNumCuotasCronograma(String(sim.numeroCuotas));
        } else if (sim.totalCuotas) {
          setNumCuotasCronograma(String(sim.totalCuotas));
        } else if (sim.numeroMeses) {
          setNumCuotasCronograma(String(sim.numeroMeses));
        }

        if (sim.frecuenciaPago) {
          const freqNorm = sim.frecuenciaPago.toLowerCase();
          if (freqNorm.includes('semestral')) setPeriodicidadCronograma('semestral');
          else if (freqNorm.includes('trimestral')) setPeriodicidadCronograma('trimestral');
          else setPeriodicidadCronograma('mensual');
        }
        if (sim.tasaInteresAnual !== undefined && sim.tasaInteresAnual !== null) {
          setTasaInteresCronograma(String(sim.tasaInteresAnual));
        }
        if (sim.cronogramaJson) {
          try {
            const raw = typeof sim.cronogramaJson === 'string' ? JSON.parse(sim.cronogramaJson) : sim.cronogramaJson;
            const arr = Array.isArray(raw) ? raw : (raw?.cuotas || []);
            if (arr && arr.length > 0) {
              setNumCuotasCronograma(String(arr.length));
            }
            const primerCuotaConFecha = arr.find((c: any) => c && c.numCuota !== 0 && c.fechaVencimiento) || arr[0];
            if (primerCuotaConFecha && primerCuotaConFecha.fechaVencimiento) {
              setFechaInicioCronograma(primerCuotaConFecha.fechaVencimiento);
            }
          } catch (err) {
            console.warn('Error leyendo el cronograma guardado:', err);
            informarErrorCargaDatos('No se pudo leer el cronograma guardado del lote.');
          }
        }

        // Si la simulación trae manzana o lote y no estaban seleccionados aún, asignarlos
        if (sim.manzana) {
          setSelectedManzanaNombre(prev => prev || String(sim.manzana));
        }
        if (sim.loteNumero) {
          setLotNumber(prev => prev || String(sim.loteNumero));
        }

        // Si el lote no tenía precio pero la simulación sí lo tiene, enriquecer selectedLoteData
        if (sim.precioLote && Number(sim.precioLote) > 0) {
          setSelectedLoteData(prev => {
            if (prev) {
              return prev.precio ? prev : { ...prev, precio: Number(sim.precioLote) };
            }
            return {
              id: sim.loteId || 'lote-sim',
              proyectoId: pId,
              nombreManzana: sim.manzana || selectedManzanaNombre || 'Mz. A',
              numero: lNum,
              precio: Number(sim.precioLote),
              estado: 'En Financiamiento',
            } as any;
          });
        }

        // Si no hay cliente seleccionado pero la simulación trae comprador
        if (sim.clienteNombre && !selectedClientData && (!clientName || clientName === '')) {
          const docSim = String(sim.clienteDocumento || '').trim();
          const nomSim = String(sim.clienteNombre || '').trim().toLowerCase();
          const cliMatch = clientesList.find(c =>
            (docSim && String((c as any).dni || '').trim() === docSim) ||
            String(c.nombre || '').trim().toLowerCase() === nomSim
          );
          if (cliMatch) {
            setClientId(cliMatch.id);
            setSelectedClientData(cliMatch);
            setSelectedClients([cliMatch]);
            setClientName(cliMatch.nombre);
          } else {
            setClientName(sim.clienteNombre);
          }
        }

        // Si no hay asesor seleccionado pero la simulación trae asesor
        if (sim.asesorNombre && !selectedAsesorData && (!asesorName || asesorName === '')) {
          setAsesorName(sim.asesorNombre);
          if (sim.asesorId) setAsesorId(sim.asesorId);
        }
      } else {
        setSimulacionLote(null);
        // Al no haber simulación previa (nuevo cronograma), jalar cuotas de Otras Configuraciones
        if (configuracionSistema?.numeroCuotas) {
          setNumCuotasCronograma(String(configuracionSistema.numeroCuotas));
        }
        const dia = configuracionSistema?.diaPagoMensual || diaPagoCronograma || 15;
        setFechaInicioCronograma(calcularFechaProximoMes(dia, 1));
      }
      if (!resPagos?.success || !resSims?.success) {
        informarErrorCargaDatos(resPagos?.message || resSims?.message);
      }
    } catch (err) {
      console.warn('Error cargando historial del lote:', err);
      informarErrorCargaDatos();
    } finally {
      setIsLoadingHistorialLote(false);
    }
  };

  useEffect(() => {
    if (selectedProjectId && lotNumber) {
      cargarHistorialYLote(selectedProjectId, lotNumber);
    }
  }, [selectedProjectId, lotNumber, selectedManzanaNombre, selectedLoteId]);

  const handleGuardarCronograma = async () => {
    if (esLoteBloqueadoPorClienteDiferente) {
      triggerAlert(
        'Lote Bloqueado',
        `Este lote ya fue vendido o separado a nombre del cliente "${titularLoteInfo?.nombres}". No se puede generar ni guardar un cronograma para un cliente diferente.`,
        'error'
      );
      return;
    }

    const primaryClient = selectedClients[0] || selectedClientData;
    if (!primaryClient) {
      triggerAlert('Cliente Requerido', 'Seleccione un cliente antes de guardar el cronograma.', 'error');
      return;
    }
    if (!selectedAsesorData) {
      triggerAlert('Asesor Requerido', 'Seleccione un asesor responsable antes de guardar el cronograma.', 'error');
      return;
    }
    if (!selectedProjectId) {
      triggerAlert('Proyecto Requerido', 'Debe seleccionar un proyecto.', 'error');
      return;
    }
    if (!lotNumber) {
      triggerAlert('Lote Requerido', 'Debe seleccionar un lote.', 'error');
      return;
    }

    const cronoArray = generarNuevoCronogramaCalculado();

    setIsGuardandoCronograma(true);
    try {
      const dto = {
        codigo: `CRON-${Date.now().toString().slice(-6)}`,
        proyectoId: selectedProjectId,
        proyectoTitulo: selectedProjectTitle,
        asesorId: asesorId || undefined,
        asesorNombre: asesorName || undefined,
        loteId: selectedLoteId || undefined,
        manzana: selectedManzanaNombre || undefined,
        loteNumero: lotNumber.trim(),
        clienteNombre: primaryClient.nombre || clientName,
        clienteDocumento: (primaryClient as any).dni || (selectedClientData as any)?.dni || undefined,
        precioLote: precioLote,
        cuotaInicial: totalSeparacionPrevia > 0 ? totalSeparacionPrevia : meta10Porciento,
        montoAFinanciar: saldoAFinanciar,
        numeroCuotas: numCuotasVal,
        cuotaPeriodica: cuotaMensualEstimada,
        tasaInteresAnual: parseFloat(tasaInteresCronograma) || 0,
        fechaPagoCuota: fechaInicioCronograma,
        cronogramaJson: JSON.stringify(cronoArray),
      };

      const res = await api.guardarSimulacion(dto as any);
      if (res && res.success) {
        if (selectedLoteId) {
          await api.actualizarEstadoLote(selectedLoteId, 'En Financiamiento');
          setSelectedLoteData(prev => prev ? { ...prev, estado: 'En Financiamiento' } : null);
          setNuevoEstadoLote('En Financiamiento');
        }
        await cargarHistorialYLote(selectedProjectId, lotNumber);
        triggerAlert(
          'Cronograma de Pagos Creado',
          `Se generó y guardó exitosamente el cronograma de ${numCuotasVal} cuotas (${periodicidadCronograma}, iniciando el ${fechaInicioCronograma}) para el Lote ${lotNumber} (${selectedManzanaNombre}). El lote se encuentra "En Financiamiento".`,
          'success'
        );
      } else {
        triggerAlert('Error', res?.message || 'No se pudo guardar el cronograma.', 'error');
      }
    } catch (err: any) {
      triggerAlert('Error', err?.message || 'Error al guardar el cronograma de pagos.', 'error');
    } finally {
      setIsGuardandoCronograma(false);
    }
  };

  const handleImprimirCronogramaPDF = () => {
    if (typeof window === 'undefined') return;
    const clienteSel: any = selectedClients[0] || selectedClientData;
    const nombreComprador = (clienteSel?.nombre || clienteSel?.name || clientName || simulacionLote?.clienteNombre || titularLoteInfo?.nombres || '').trim();
    const docComprador = clienteSel?.dni || simulacionLote?.clienteDocumento || '';
    if (!nombreComprador) {
      triggerAlert('Cliente Requerido', 'Seleccione un cliente para imprimir el cronograma.', 'error');
      return;
    }
    const arr = generarCronogramaArray();
    if (!arr || arr.length === 0) {
      triggerAlert('Cronograma vacío', 'No hay cuotas para imprimir.', 'error');
      return;
    }
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      triggerAlert('Ventana Bloqueada', 'Habilite las ventanas emergentes (pop-ups) en su navegador para imprimir el cronograma.', 'error');
      return;
    }
    const primaryClient = { nombre: `${nombreComprador}${docComprador ? ` (DNI: ${docComprador})` : ''}` };
    printWindow.document.write(`
      <html>
      <head>
        <title>Cronograma Oficial Lote ${lotNumber}</title>
        <style>
          body { font-family: sans-serif; padding: 24px; color: ${tokens.texto}; }
          h1 { color: ${tokens.primario}; font-size: 20px; margin: 0 0 4px 0; }
          table { width: 100%; border-collapse: collapse; margin-top: 16px; font-size: 12px; }
          th, td { border: 1px solid ${tokens.borde}; padding: 8px 10px; text-align: left; }
          th { background: ${tokens.primario}; color: ${tokens.textoSobrePrimario}; }
          tr:nth-child(even) { background: ${tokens.superficieSuave}; }
          .btn-p { padding: 8px 16px; background: ${tokens.primario}; color: ${tokens.textoSobrePrimario}; border: none; border-radius: 6px; cursor: pointer; font-weight: 700; margin-bottom: 12px; }
          @media print { .btn-p { display: none; } }
          ${PRINT_STYLES}
        </style>
      </head>
      <body>
        <button class="btn-p" onclick="window.print()">Imprimir cronograma</button>
        <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 12px;">
          <h1>${selectedProjectTitle} - Cronograma Oficial de Financiamiento</h1>
          <div style="font-size: 11px; color: #475569; text-align: right; white-space: nowrap;">
            <strong>Fecha y hora de impresión:</strong><br/>
            ${new Date().toLocaleDateString('es-PE', { day: '2-digit', month: '2-digit', year: 'numeric' })} ${new Date().toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
          </div>
        </div>
        <p style="font-size: 13px; margin: 4px 0;"><strong>Cliente:</strong> ${primaryClient.nombre || clientName} | <strong>Manzana:</strong> ${selectedManzanaNombre} - <strong>Lote:</strong> ${lotNumber}</p>
        <p style="font-size: 12px; color: ${tokens.textoSuave};"><strong>Precio Lote:</strong> S/ ${precioLote.toLocaleString('es-PE', { minimumFractionDigits: 2 })} | <strong>Inicial / Separación (${pctInicialConfigurado}%):</strong> S/ ${(totalSeparacionPrevia > 0 ? totalSeparacionPrevia : meta10Porciento).toLocaleString('es-PE', { minimumFractionDigits: 2 })} | <strong>Saldo a Financiar (${pctFinanciamientoConfigurado}%):</strong> S/ ${saldoAFinanciar.toLocaleString('es-PE', { minimumFractionDigits: 2 })}</p>
        <p style="font-size: 12px; color: ${tokens.primario}; margin: 4px 0;"><strong>Frecuencia:</strong> ${periodicidadCronograma.toUpperCase()} | <strong>Plazo:</strong> ${numCuotasVal} Cuotas | <strong>Fecha de Inicio (Cuota 01):</strong> ${fechaInicioCronograma}</p>
        <table>
          <thead>
            <tr>
              <th>N°</th>
              <th>Concepto</th>
              <th>Fecha Vencimiento</th>
              <th>Monto Cuota (S/)</th>
              <th>Saldo Restante (S/)</th>
            </tr>
          </thead>
          <tbody>
            ${arr.map(r => `
              <tr>
                <td>${r.numCuota}</td>
                <td>Cuota ${String(r.numCuota).padStart(2, '0')}</td>
                <td>${r.fechaVencimiento}</td>
                <td><strong>S/ ${formatearMontoSeguro(r.cuota)}</strong></td>
                <td>S/ ${formatearMontoSeguro(r.saldoRestante)}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </body>
      </html>
    `);
    printWindow.document.close();
  };

  const handleImprimirPagosClientePDF = () => {
    if (typeof window === 'undefined') return;
    const clienteSel: any = selectedClients[0] || selectedClientData;
    const nombreComprador = (clienteSel?.nombre || clienteSel?.name || clientName || simulacionLote?.clienteNombre || titularLoteInfo?.nombres || '').trim();
    const docComprador = clienteSel?.dni || simulacionLote?.clienteDocumento || '';
    if (!nombreComprador) {
      triggerAlert('Cliente Requerido', 'Seleccione un cliente para imprimir el estado de pagos.', 'error');
      return;
    }
    if (cuotasAnalizadas.length === 0 && pagosLote.length === 0) {
      triggerAlert('Sin Registros', 'No hay pagos ni cuotas registradas para imprimir en este lote.', 'error');
      return;
    }
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      triggerAlert('Ventana Bloqueada', 'Habilite las ventanas emergentes (pop-ups) en su navegador para imprimir los pagos del cliente.', 'error');
      return;
    }

    const fechaHoraImp = `${new Date().toLocaleDateString('es-PE', { day: '2-digit', month: '2-digit', year: 'numeric' })} ${new Date().toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}`;
    const clienteLabel = `${decodeHtmlEntities(nombreComprador)}${docComprador ? ` (DNI: ${docComprador})` : ''}`;
    const asesorLabel = decodeHtmlEntities(asesorName || simulacionLote?.asesorNombre || 'No especificado');

    const totalCuotasPagadasMonto = metricasAmortizacion.montoPagadoPrevio;
    const saldoPendienteCuotas = Math.max(0, metricasAmortizacion.montoTotalCronograma - totalCuotasPagadasMonto);

    printWindow.document.write(`
      <html>
      <head>
        <title>Estado de Pagos - Lote ${lotNumber} - ${decodeHtmlEntities(nombreComprador)}</title>
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; padding: 24px; color: #1E293B; font-size: 12px; }
          .header-top { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; border-bottom: 2px solid ${tokens.primario}; padding-bottom: 10px; margin-bottom: 14px; }
          h1 { color: ${tokens.primario}; font-size: 19px; margin: 0 0 4px 0; }
          h2 { color: #0F172A; font-size: 14px; margin: 18px 0 8px 0; border-left: 4px solid ${tokens.primario}; padding-left: 8px; }
          .meta-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 6px 16px; background: #F8FAFC; border: 1px solid #CBD5E1; border-radius: 6px; padding: 10px 14px; margin-bottom: 14px; }
          .kpi-row { display: flex; gap: 12px; margin-bottom: 14px; }
          .kpi-box { flex: 1; padding: 8px 12px; border-radius: 6px; border: 1px solid #CBD5E1; background: #FFFFFF; }
          .kpi-lbl { font-size: 10px; text-transform: uppercase; color: #64748B; font-weight: 700; }
          .kpi-val { font-size: 14px; font-weight: 800; margin-top: 2px; }
          table { width: 100%; border-collapse: collapse; margin-top: 6px; font-size: 11.5px; }
          th, td { border: 1px solid #CBD5E1; padding: 6px 9px; text-align: left; }
          th { background: ${tokens.primario}; color: #FFFFFF; font-weight: 700; }
          tr:nth-child(even) { background: #F8FAFC; }
          .badge-pagada { color: #15803D; font-weight: 700; background: #DCFCE7; padding: 2px 6px; border-radius: 4px; font-size: 10.5px; }
          .badge-atrasada { color: #B91C1C; font-weight: 700; background: #FEE2E2; padding: 2px 6px; border-radius: 4px; font-size: 10.5px; }
          .badge-pendiente { color: #475569; font-weight: 600; background: #E2E8F0; padding: 2px 6px; border-radius: 4px; font-size: 10.5px; }
          .btn-p { padding: 8px 16px; background: ${tokens.primario}; color: #FFFFFF; border: none; border-radius: 6px; cursor: pointer; font-weight: 700; margin-bottom: 12px; }
          @media print { .btn-p { display: none; } }
          ${PRINT_STYLES}
        </style>
      </head>
      <body>
        <button class="btn-p" onclick="window.print()">Imprimir Pagos del Cliente</button>
        <div class="header-top">
          <div>
            <h1>${selectedProjectTitle || 'Proyecto Inmobiliario'} - Estado de Cuenta y Pagos del Cliente</h1>
            <div style="font-size: 12px; color: #475569;">${empresaData?.nombre || 'Inmobiliaria GeoVentas'}${empresaData?.ruc ? ` • RUC: ${empresaData.ruc}` : ''}</div>
          </div>
          <div style="font-size: 11px; color: #475569; text-align: right; white-space: nowrap;">
            <strong>Fecha y hora de impresión:</strong><br/>
            ${fechaHoraImp}
          </div>
        </div>

        <div class="meta-grid">
          <div><strong>Cliente / Titular:</strong> ${clienteLabel}</div>
          <div><strong>Ubicación:</strong> ${selectedManzanaNombre} - Lote ${lotNumber}</div>
          <div><strong>Asesor Responsable:</strong> ${asesorLabel}</div>
          <div><strong>Estado del Lote:</strong> ${selectedLoteData?.estado || nuevoEstadoLote || 'En Financiamiento'}</div>
        </div>

        <div class="kpi-row">
          <div class="kpi-box">
            <div class="kpi-lbl">Precio del Lote</div>
            <div class="kpi-val">S/ ${formatearMontoSeguro(precioLote)}</div>
          </div>
          <div class="kpi-box">
            <div class="kpi-lbl">Inicial / Separación</div>
            <div class="kpi-val">S/ ${formatearMontoSeguro(totalSeparacionPrevia > 0 ? totalSeparacionPrevia : meta10Porciento)}</div>
          </div>
          <div class="kpi-box">
            <div class="kpi-lbl">Total Cuotas Pagadas (${cuotasPagadasCount}/${cuotasAnalizadas.length})</div>
            <div class="kpi-val" style="color: #15803D;">S/ ${formatearMontoSeguro(totalCuotasPagadasMonto)}</div>
          </div>
          <div class="kpi-box">
            <div class="kpi-lbl">Saldo Pendiente Cuotas</div>
            <div class="kpi-val" style="color: #D97706;">S/ ${formatearMontoSeguro(saldoPendienteCuotas)}</div>
          </div>
        </div>

        ${pagosLote.length > 0 ? `
          <h2>1. Historial de Abonos y Pagos Registrados (${pagosLote.length})</h2>
          <table>
            <thead>
              <tr>
                <th style="width: 36px;">N°</th>
                <th>Fecha de Pago</th>
                <th>Concepto</th>
                <th>Método de Pago</th>
                <th>N° Operación</th>
                <th style="text-align: right;">Importe Pagado (S/)</th>
              </tr>
            </thead>
            <tbody>
              ${pagosLote.map((p, idx) => {
                const fPago = p.fechaPago ? formatearFechaDDMMYYYY(new Date(p.fechaPago)) : '—';
                return `
                  <tr>
                    <td>${idx + 1}</td>
                    <td>${fPago}</td>
                    <td><strong>${decodeHtmlEntities(p.concepto || 'Pago')}</strong></td>
                    <td>${p.metodoPago || 'Efectivo'}</td>
                    <td>${p.nroOperacion || '—'}</td>
                    <td style="text-align: right; font-weight: 700;">S/ ${formatearMontoSeguro(Number(p.monto || 0))}</td>
                  </tr>
                `;
              }).join('')}
              <tr style="background: #E2E8F0; font-weight: 800;">
                <td colspan="5" style="text-align: right;">TOTAL GENERAL ABONADO EN CAJA:</td>
                <td style="text-align: right; color: ${tokens.primario};">S/ ${formatearMontoSeguro(totalPagadoLote)}</td>
              </tr>
            </tbody>
          </table>
        ` : ''}

        ${cuotasAnalizadas.length > 0 ? `
          <h2>2. Estado Detallado de Cuotas del Cronograma (${cuotasAnalizadas.length} cuotas)</h2>
          <table>
            <thead>
              <tr>
                <th style="width: 44px;">N°</th>
                <th>Concepto</th>
                <th>Fecha Vencimiento</th>
                <th>Fecha Cancelación</th>
                <th>Estado</th>
                <th style="text-align: right;">Importe Cuota (S/)</th>
              </tr>
            </thead>
            <tbody>
              ${cuotasAnalizadas.map(c => {
                const badgeCls = c.estadoCuota === 'pagada' ? 'badge-pagada' : (c.estadoCuota === 'atrasada' ? 'badge-atrasada' : 'badge-pendiente');
                const estadoTxt = c.estadoCuota === 'pagada' ? 'PAGADA' : (c.estadoCuota === 'atrasada' ? 'ATRASADA' : 'POR PAGAR');
                return `
                  <tr>
                    <td>${c.numCuota}</td>
                    <td><strong>${c.concepto}</strong></td>
                    <td>${c.fechaProgramada || '—'}</td>
                    <td>${c.fechaCancelada || '—'}</td>
                    <td><span class="${badgeCls}">${estadoTxt}</span></td>
                    <td style="text-align: right; font-weight: 700;">S/ ${formatearMontoSeguro(c.monto)}</td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        ` : ''}
      </body>
      </html>
    `);
    printWindow.document.close();
  };

  // Acción contractual para devolver lote a Disponible
  const handleDevolverADisponible = async () => {
    if (!selectedLoteId) {
      triggerAlert('Lote no seleccionado', 'Debe seleccionar un lote para devolverlo a estado Disponible.', 'error');
      return;
    }

    triggerAlert(
      '¿Devolver Lote a Disponible?',
      `Esta acción cambiará el estado del Lote ${lotNumber} a "Disponible", liberando la reserva o financiamiento según las cláusulas del contrato.`,
      'info',
      true,
      'SÍ, DEVOLVER A DISPONIBLE',
      'CANCELAR',
      [
        { label: 'Proyecto', value: selectedProjectTitle },
        { label: 'Manzana y Lote', value: `${selectedManzanaNombre} • Lote ${lotNumber}` },
        { label: 'Estado Actual', value: selectedLoteData?.estado || 'Reservado' },
        { label: 'Nuevo Estado Contractual', value: 'Disponible' },
      ],
      '¿Confirma que desea devolver este lote a Disponible?',
      async () => {
        try {
          const res = await api.actualizarEstadoLote(selectedLoteId, 'Disponible');
          if (res && res.success) {
            setSelectedLoteData(prev => prev ? { ...prev, estado: 'Disponible' } : null);
            setLotesList(prev => prev.map(l => l.id === selectedLoteId ? { ...l, estado: 'Disponible' } : l));
            setNuevoEstadoLote('Disponible');
            triggerAlert('Lote Liberado', `El Lote ${lotNumber} ahora está DISPONIBLE para venta en el sistema.`, 'success');
          } else {
            triggerAlert('Error', res?.message || 'No se pudo actualizar el estado del lote.', 'error');
          }
        } catch (err: any) {
          triggerAlert('Error', `Error al comunicar con el servidor: ${err?.message || err}`, 'error');
        }
      }
    );
  };

  /**
   * Extrae o calcula el desglose individual de cada amortización/cuota
   * para presentarla de manera transparente y legible en la boleta, factura o recibo.
   */
  const obtenerDesgloseAmortizaciones = (r: any): { concepto: string; monto: number }[] => {
    if (!r) return [];
    if (Array.isArray(r.detallesAmortizacion) && r.detallesAmortizacion.length > 0) {
      return r.detallesAmortizacion;
    }
    const conc = String(r.concepto || '');
    // Caso 1: Cadena con montos explícitos (ej. "Cuota 01: S/ 750.00, Cuota 02: S/ 750.00")
    const regexConMonto = /(Cuota\s*\d+)[^0-9S]*S\/\s*([\d,.]+)/gi;
    let match;
    const items: { concepto: string; monto: number }[] = [];
    while ((match = regexConMonto.exec(conc)) !== null) {
      const cuotaNom = match[1].trim();
      const montoVal = parseFloat(match[2].replace(/,/g, '')) || 0;
      items.push({ concepto: cuotaNom, monto: montoVal });
    }
    if (items.length > 0) return items;

    // Caso 2: Cadena tipo "Amortización Múltiple (Cuota 01, Cuota 02)"
    if (conc.toLowerCase().includes('cuota')) {
      const cuotasMatches = conc.match(/Cuota\s*\d+/gi);
      if (cuotasMatches && cuotasMatches.length > 1) {
        const montoTotal = Number(r.monto || r.montoTotal) || 0;
        const montoPorCuota = Math.round((montoTotal / cuotasMatches.length) * 100) / 100;
        return cuotasMatches.map(c => ({
          concepto: c,
          monto: montoPorCuota,
        }));
      }
    }

    // Caso 3: Cuota individual tipo "Cuota 01"
    if (/^Cuota\s*\d+/i.test(conc.trim())) {
      return [{
        concepto: conc.trim(),
        monto: Number(r.monto || r.montoTotal) || 0,
      }];
    }

    return [];
  };

  const generarPDFRecibo = (recibo: any, formatoOverride?: 'A4' | 'Ticketera de 80 mm' | 'Ticketera de 58 mm') => {
    if (typeof window === 'undefined') return;

    const emp = empresaData;
    const desgloseAmortizaciones = obtenerDesgloseAmortizaciones(recibo);
    const manzanaFormateada = String(recibo.manzana || '').trim().toLowerCase().startsWith('mz')
      ? String(recibo.manzana || '').trim()
      : (recibo.manzana ? `Mz. ${recibo.manzana}` : '');
    const loteNumeroLimpio = String(recibo.lote || '').replace(/^lote\s*/i, '').trim();
    const ubicacionFormateada = manzanaFormateada && loteNumeroLimpio
      ? `${manzanaFormateada} · Lote ${loteNumeroLimpio}`
      : (manzanaFormateada || (loteNumeroLimpio ? `Lote ${loteNumeroLimpio}` : '—'));

    // Regla de oro: Si en Otras Configuraciones se seleccionó Ticketera (80mm o 58mm), manda esa selección
    let cfgTipo = configuracionSistema?.tipoImpresion;
    if (!cfgTipo) {
      try {
        if (typeof window !== 'undefined' && window.localStorage) {
          const raw = window.localStorage.getItem('cache_configuracion_sistema');
          if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed?.tipoImpresion) cfgTipo = parsed.tipoImpresion;
          }
        }
      } catch {}
    }

    let formatoSeleccionado: 'A4' | 'Ticketera de 80 mm' | 'Ticketera de 58 mm' = 'Ticketera de 80 mm';
    if (formatoOverride) {
      if (formatoOverride.includes('58')) formatoSeleccionado = 'Ticketera de 58 mm';
      else if (formatoOverride.includes('80')) formatoSeleccionado = 'Ticketera de 80 mm';
      else formatoSeleccionado = 'A4';
    } else if (formatoImpresionActual) {
      if (formatoImpresionActual.includes('58')) formatoSeleccionado = 'Ticketera de 58 mm';
      else if (formatoImpresionActual.includes('80')) formatoSeleccionado = 'Ticketera de 80 mm';
      else formatoSeleccionado = 'A4';
    } else if (cfgTipo) {
      formatoSeleccionado = cfgTipo.includes('58') ? 'Ticketera de 58 mm' : (cfgTipo.includes('80') ? 'Ticketera de 80 mm' : 'A4');
    } else if (recibo?.tipoImpresion) {
      formatoSeleccionado = String(recibo.tipoImpresion).includes('58') ? 'Ticketera de 58 mm' : (String(recibo.tipoImpresion).includes('80') ? 'Ticketera de 80 mm' : 'A4');
    }

    const formatoKey = formatoSeleccionado.includes('58') ? '58mm' : (formatoSeleccionado.includes('80') ? '80mm' : 'a4');

    // SINTAXIS ESTRICTA CSS @page: En CSS Paged Media NO se permite !important dentro de @page.
    // Para rollos térmicos usamos dimensiones exactas (80mm o 58mm) sin márgenes extras.
    const initialPageCss = formatoKey === '80mm'
      ? '@page { size: 80mm 200mm; margin: 0; }'
      : (formatoKey === '58mm'
        ? '@page { size: 58mm 170mm; margin: 0; }'
        : '@page { size: A4 portrait; margin: 8mm 10mm; }');

    const fechaImpresion = new Date().toLocaleDateString('es-PE', { day: '2-digit', month: '2-digit', year: 'numeric' });
    const horaImpresion = new Date().toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const fechaHoraImpresionTexto = `${fechaImpresion} ${horaImpresion}`;

    const montoNum = typeof recibo.monto === 'number' ? recibo.monto : (parseFloat(recibo.monto) || 0);
    const montoFormateado = `S/ ${montoNum.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    const montoEnLetras = numeroALetras(montoNum);

    // Si en el sistema está afecta al IGV, se calcula el IGV del precio
    const sistemaAfecto = configuracionSistema?.ventaAfectaIgv === true;
    const esAfecta = sistemaAfecto || recibo.ventaAfectaIgv === true;
    const pctRaw = configuracionSistema?.porcentajeIgv !== undefined ? configuracionSistema.porcentajeIgv : (recibo.porcentajeIgv || 18);
    const pctParaCalc = esAfecta ? Number(pctRaw || 18) : 0;
    const subtotalPrint = esAfecta && pctParaCalc > 0
      ? Math.round((montoNum / (1 + (pctParaCalc / 100))) * 100) / 100
      : montoNum;
    const igvPrint = esAfecta && pctParaCalc > 0
      ? Math.round((montoNum - subtotalPrint) * 100) / 100
      : 0.00;

    const clientesLista = recibo.clientesLista && recibo.clientesLista.length > 0
      ? recibo.clientesLista
      : selectedClientData ? [selectedClientData] : [];

    const asesorDni = selectedAsesorData?.dni || '';
    const fallbackDni = (selectedClientData as any)?.dni || clientId || '';
    const clientDoc = recibo.tipoComprobante === 'Factura' 
      ? (recibo.rucCliente || recibo.dniCliente || recibo.numeroDocumento || fallbackDni) 
      : (recibo.numeroDocumento || recibo.dniCliente || fallbackDni);
    const clientNom = decodeHtmlEntities(recibo.nombreCliente || recibo.clientesNombres || clientName);
    const clientDir = decodeHtmlEntities(recibo.direccion || selectedClientData?.direccion || 'Domicilio no registrado');
    const compTitulo = recibo.tipoComprobante === 'Factura' ? 'FACTURA ELECTRÓNICA' : (recibo.tipoComprobante === 'Boleta' ? 'BOLETA DE VENTA ELECTRÓNICA' : 'RECIBO DE COBRANZA');
    const compSub = recibo.tipoComprobante === 'Factura' || recibo.tipoComprobante === 'Boleta' ? 'COMPROBANTE DE PAGO OFICIAL' : 'COMPROBANTE DE TRANSACCIÓN OFICIAL';
    const compDocLbl = recibo.tipoComprobante === 'Factura' ? 'R.U.C. EMPRESA:' : 'D.N.I. / R.U.C.:';

    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      triggerAlert('Ventana Bloqueada', 'Por favor habilite las ventanas emergentes (pop-ups) en su navegador para imprimir o guardar el PDF oficial.', 'error');
      return;
    }

    const htmlContent = `
<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${compTitulo} ${recibo.nroRecibo}${emp?.nombre ? ` - ${emp.nombre}` : ''}</title>
  <style id="dynamic-page-style">
    ${initialPageCss}
  </style>
  <style>
    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
      margin: 0;
      padding: 16px;
      color: #1E293B;
      background-color: #F8FAFC;
      font-size: 12px;
      line-height: 1.4;
    }
    .screen-toolbar {
      max-width: 860px;
      margin: 0 auto 16px auto;
      background: #0F172A;
      color: #FFFFFF;
      padding: 12px 18px;
      border-radius: 10px;
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      box-shadow: 0 4px 15px rgba(0,0,0,0.25);
    }
    .format-selector {
      display: flex;
      align-items: center;
      gap: 6px;
      background: #1E293B;
      padding: 4px;
      border-radius: 8px;
    }
    .btn-fmt {
      background: transparent;
      color: #94A3B8;
      border: 1px solid transparent;
      padding: 6px 12px;
      border-radius: 6px;
      font-size: 12px;
      font-weight: 700;
      cursor: pointer;
      transition: all 0.2s;
    }
    .btn-fmt:hover {
      color: #FFFFFF;
      background: rgba(255, 255, 255, 0.1);
    }
    .btn-fmt.active {
      background: ${tokens.primario};
      color: #FFFFFF;
      border-color: ${tokens.primario};
      box-shadow: 0 2px 6px rgba(4, 106, 56, 0.4);
    }
    .toolbar-actions {
      display: flex;
      gap: 8px;
      align-items: center;
    }
    .btn-print {
      background: ${tokens.primario};
      color: #FFFFFF;
      cursor: pointer;
      border: none;
      padding: 8px 18px;
      border-radius: 6px;
      font-weight: 700;
      font-size: 12.5px;
      display: flex;
      align-items: center;
      gap: 6px;
      transition: background 0.2s;
    }
    .btn-print:hover {
      background: ${tokens.primarioHover};
    }
    .btn-close {
      background: rgba(255, 255, 255, 0.15);
      color: #FFFFFF;
      cursor: pointer;
      border: none;
      padding: 8px 14px;
      border-radius: 6px;
      font-weight: 600;
      font-size: 12px;
    }
    .btn-close:hover {
      background: rgba(255, 255, 255, 0.25);
    }

    /* CONTROL DE VISIBILIDAD DE FORMATOS */
    .doc-format {
      display: none;
    }
    body.show-a4 #doc-a4 {
      display: block;
    }
    body.show-80mm #doc-80mm {
      display: block;
    }
    body.show-58mm #doc-58mm {
      display: block;
    }
    body.show-adaptar #doc-80mm {
      display: block;
      max-width: 175mm;
      width: 175mm;
      margin: 0 auto;
      background: #FFFFFF;
      padding: 16px 20px;
      border-radius: 8px;
      box-shadow: 0 4px 15px rgba(0,0,0,0.06);
      border: 1.5px solid #CBD5E1;
      font-size: 13px;
      line-height: 1.45;
    }
    body.show-adaptar #doc-80mm .ticket-header h2 {
      font-size: 18px;
    }
    body.show-adaptar #doc-80mm .ticket-header .emp-info {
      font-size: 12px;
    }
    body.show-adaptar #doc-80mm .ticket-comp-title {
      font-size: 15px;
    }
    body.show-adaptar #doc-80mm .ticket-comp-num {
      font-size: 18px;
    }
    body.show-adaptar #doc-80mm .ticket-total-main {
      font-size: 18px;
    }

    /* =======================================
       ESTILOS FORMATO A4
       ======================================= */
    .receipt-container {
      max-width: 800px;
      margin: 0 auto;
      background: #FFFFFF;
      padding: 28px 32px;
      border-radius: 12px;
      box-shadow: 0 4px 20px rgba(0, 0, 0, 0.08);
      border: 1px solid #E2E8F0;
      position: relative;
    }
    .header-layout {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 16px;
      border-bottom: 2px solid ${tokens.primario};
      padding-bottom: 16px;
    }
    .brand-col {
      display: flex;
      align-items: center;
      gap: 14px;
      flex: 1;
    }
    .brand-logo-svg {
      width: 56px;
      height: 56px;
      flex-shrink: 0;
    }
    .brand-details h1 {
      margin: 0 0 4px 0;
      font-size: 18px;
      font-weight: 800;
      color: ${tokens.primario};
      letter-spacing: -0.3px;
      text-transform: uppercase;
    }
    .brand-ruc {
      font-size: 12px;
      color: #1E293B;
      font-weight: 700;
    }
    .brand-address {
      font-size: 10px;
      color: #64748B;
      margin-top: 3px;
      line-height: 1.3;
    }
    .voucher-card {
      border: 2px solid ${tokens.primario};
      border-radius: 8px;
      background: ${tokens.primarioSuave};
      padding: 10px 16px;
      text-align: center;
      min-width: 230px;
    }
    .voucher-title {
      font-size: 12px;
      font-weight: 800;
      color: ${tokens.primario};
      letter-spacing: 0.5px;
      text-transform: uppercase;
    }
    .voucher-sub {
      font-size: 9px;
      color: ${tokens.primario};
      font-weight: 600;
      margin-bottom: 6px;
    }
    .voucher-num {
      font-size: 18px;
      font-weight: 900;
      color: #1E293B;
      font-family: monospace;
      letter-spacing: 1px;
      padding: 4px 0;
      border-top: 1px dashed #CBD5E1;
      border-bottom: 1px dashed #CBD5E1;
      margin: 4px 0;
    }
    .voucher-date {
      font-size: 10px;
      color: #1E293B;
      margin-top: 4px;
    }
    .meta-print-banner {
      display: flex;
      justify-content: space-between;
      align-items: center;
      background: #F1F5F9;
      border-left: 4px solid ${tokens.primario};
      padding: 6px 12px;
      margin-top: 12px;
      font-size: 10.5px;
      color: #1E293B;
      border-radius: 0 4px 4px 0;
    }
    .amount-hero {
      margin-top: 14px;
      background: linear-gradient(135deg, ${tokens.primarioSuave} 0%, #F8FAFC 100%);
      border: 1.5px solid ${tokens.primario};
      border-radius: 8px;
      padding: 12px 18px;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .amount-hero-label {
      font-size: 11px;
      font-weight: 800;
      color: ${tokens.primario};
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }
    .amount-hero-val {
      font-size: 24px;
      font-weight: 900;
      color: ${tokens.primario};
    }
    .amount-words {
      font-size: 10.5px;
      color: ${tokens.primario};
      margin-top: 4px;
      font-weight: 600;
    }
    .grid-2col {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 14px;
      margin-top: 14px;
    }
    .info-card {
      border: 1px solid #E2E8F0;
      border-radius: 8px;
      padding: 10px 14px;
      background: #FFFFFF;
    }
    .info-card-header {
      font-size: 11px;
      font-weight: 800;
      color: ${tokens.primario};
      text-transform: uppercase;
      letter-spacing: 0.5px;
      padding-bottom: 6px;
      margin-bottom: 8px;
      border-bottom: 1.5px solid #E2E8F0;
    }
    .detail-table-card {
      margin-top: 14px;
      border: 1px solid #E2E8F0;
      border-radius: 8px;
      overflow: hidden;
    }
    table.data-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 11px;
    }
    table.data-table tr:nth-child(even) {
      background-color: #F8FAFC;
    }
    table.data-table td {
      padding: 7px 10px;
      border-bottom: 1px solid #E2E8F0;
      vertical-align: middle;
    }
    td.col-lbl {
      width: 22%;
      color: #64748B;
      font-weight: 600;
      background: #F8FAFC;
      border-right: 1px solid #E2E8F0;
    }
    td.col-val {
      width: 28%;
      color: #1E293B;
      font-weight: 500;
    }
    td.col-val.bold {
      font-weight: 700;
      color: #1E293B;
    }
    .signatures {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: flex-start;
      gap: 16px 12px;
      margin-top: 36px;
      padding-top: 10px;
    }
    .sig-col {
      text-align: center;
      min-width: 190px;
      max-width: 235px;
      flex: 1 1 190px;
      margin-bottom: 10px;
    }
    .sig-line {
      border-top: 1.5px solid #475569;
      margin-bottom: 6px;
    }
    .sig-title {
      font-size: 10px;
      font-weight: 700;
      color: #1E293B;
      text-transform: uppercase;
    }
    .sig-person {
      font-size: 11px;
      font-weight: 700;
      color: #1E293B;
      margin-top: 2px;
    }
    .sig-dni {
      font-size: 10.5px;
      color: ${tokens.primario};
      font-family: monospace;
      font-weight: 700;
    }
    .doc-footer {
      margin-top: 24px;
      padding-top: 10px;
      border-top: 1px solid #E2E8F0;
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 9.5px;
      color: #64748B;
    }

    /* =======================================
       ESTILOS TICKETERAS TÉRMICAS (80mm y 58mm)
       ======================================= */
    .ticket-80mm-container {
      max-width: 74mm;
      width: 74mm;
      margin: 0 auto;
      background: #FFFFFF;
      padding: 10px 8px;
      border-radius: 4px;
      box-shadow: 0 4px 15px rgba(0,0,0,0.06);
      border: 1px solid #E2E8F0;
      font-family: "Courier New", Courier, monospace, sans-serif;
      font-size: 11px;
      line-height: 1.35;
      color: #000000;
    }
    .ticket-58mm-container {
      max-width: 50mm;
      width: 50mm;
      margin: 0 auto;
      background: #FFFFFF;
      padding: 6px 4px;
      border-radius: 4px;
      box-shadow: 0 4px 15px rgba(0,0,0,0.06);
      border: 1px solid #E2E8F0;
      font-family: "Courier New", Courier, monospace, sans-serif;
      font-size: 9.5px;
      line-height: 1.3;
      color: #000000;
    }
    .ticket-header {
      text-align: center;
      margin-bottom: 8px;
    }
    .ticket-header h2 {
      margin: 0 0 2px 0;
      font-size: 14px;
      font-weight: 900;
      text-transform: uppercase;
      letter-spacing: -0.2px;
    }
    .ticket-58mm-container .ticket-header h2 {
      font-size: 11.5px;
    }
    .ticket-header .emp-info {
      font-size: 10px;
      color: #333333;
      line-height: 1.25;
    }
    .ticket-58mm-container .ticket-header .emp-info {
      font-size: 8.5px;
    }
    .ticket-divider {
      border-top: 1px dashed #000000;
      margin: 6px 0;
    }
    .ticket-comp-box {
      text-align: center;
      padding: 4px 0;
    }
    .ticket-comp-title {
      font-size: 12px;
      font-weight: 900;
      text-transform: uppercase;
    }
    .ticket-58mm-container .ticket-comp-title {
      font-size: 10px;
    }
    .ticket-comp-num {
      font-size: 15px;
      font-weight: 900;
      letter-spacing: 0.5px;
      margin: 2px 0;
    }
    .ticket-58mm-container .ticket-comp-num {
      font-size: 12.5px;
    }
    .ticket-row {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      margin-bottom: 3px;
    }
    .ticket-row-lbl {
      font-weight: 700;
      white-space: nowrap;
      margin-right: 4px;
    }
    .ticket-row-val {
      text-align: right;
      word-break: break-word;
    }
    .ticket-block {
      margin-bottom: 4px;
    }
    .ticket-totals-table {
      width: 100%;
      border-collapse: collapse;
      margin-top: 4px;
    }
    .ticket-totals-table td {
      padding: 2px 0;
    }
    .ticket-total-main {
      font-size: 14px;
      font-weight: 900;
      border-top: 1px dashed #000000;
      border-bottom: 1px dashed #000000;
      padding: 4px 0 !important;
    }
    .ticket-58mm-container .ticket-total-main {
      font-size: 12px;
    }
    .ticket-signature {
      text-align: center;
      margin-top: 24px;
      padding-top: 6px;
    }
    .ticket-sig-line {
      border-top: 1px solid #000000;
      width: 75%;
      margin: 0 auto 4px auto;
    }
    .ticket-footer-text {
      text-align: center;
      font-size: 9px;
      color: #444444;
      margin-top: 10px;
    }
    .ticket-58mm-container .ticket-footer-text {
      font-size: 8px;
    }

    /* ESTILOS DE IMPRESIÓN ESTRICTOS Y FORZADOS SEGÚN FORMATO */
    @media print {
      html, body {
        background-color: #FFFFFF !important;
        padding: 0 !important;
        margin: 0 !important;
        width: 100% !important;
      }
      .no-print {
        display: none !important;
      }
      .doc-format {
        display: none !important;
      }

      /* SI ES 80 MM (ETIQUETERA 80) */
      body.show-80mm {
        width: 80mm !important;
        max-width: 80mm !important;
        margin: 0 !important;
        padding: 0 !important;
      }
      body.show-80mm #doc-80mm {
        display: block !important;
        width: 80mm !important;
        max-width: 80mm !important;
        margin: 0 !important;
        padding: 3mm 2mm !important;
        border: none !important;
        box-shadow: none !important;
        box-sizing: border-box !important;
      }
      body.show-80mm #doc-a4, body.show-80mm #doc-58mm {
        display: none !important;
      }

      /* SI ES 58 MM (ETIQUETERA 58) */
      body.show-58mm {
        width: 58mm !important;
        max-width: 58mm !important;
        margin: 0 !important;
        padding: 0 !important;
      }
      body.show-58mm #doc-58mm {
        display: block !important;
        width: 58mm !important;
        max-width: 58mm !important;
        margin: 0 !important;
        padding: 2mm 1.5mm !important;
        border: none !important;
        box-shadow: none !important;
        box-sizing: border-box !important;
      }
      body.show-58mm #doc-a4, body.show-58mm #doc-80mm {
        display: none !important;
      }

      /* SI ES A4 NORMAL */
      body.show-a4 {
        width: 100% !important;
        margin: 0 !important;
        padding: 0 !important;
      }
      body.show-a4 #doc-a4 {
        display: block !important;
        width: 100% !important;
        max-width: 100% !important;
        border: none !important;
        box-shadow: none !important;
        padding: 0 !important;
      }
      body.show-a4 #doc-80mm, body.show-a4 #doc-58mm {
        display: none !important;
      }
    }
  </style>
</head>
<body class="show-${formatoKey}">
  <div class="screen-toolbar no-print">
    <div>
      <div style="font-weight: 800; font-size: 14px; letter-spacing: -0.2px;">
        Vista de Emisión e Impresión Oficial
      </div>
      <div style="font-size: 11px; color: #94A3B8; margin-top: 2px;">
        Formato activo: <strong>${formatoSeleccionado}</strong> (con altura dinámica continua).
      </div>
    </div>

    <!-- SELECTOR DE FORMATO INTERACTIVO -->
    <div class="format-selector">
      <button id="btn-fmt-80mm" class="btn-fmt ${formatoKey === '80mm' ? 'active' : ''}" onclick="setFormato('80mm')">
        🧾 Etiquetera 80
      </button>
      <button id="btn-fmt-58mm" class="btn-fmt ${formatoKey === '58mm' ? 'active' : ''}" onclick="setFormato('58mm')">
        🧾 Etiquetera 58
      </button>
      <button id="btn-fmt-a4" class="btn-fmt ${formatoKey === 'a4' ? 'active' : ''}" onclick="setFormato('a4')">
        📄 A4 normal
      </button>
    </div>

    <div class="toolbar-actions">
      <button class="btn-print" onclick="window.print()">
        🖨️ Imprimir
      </button>
      <button class="btn-close" onclick="window.close()">
        ✕ Cerrar
      </button>
    </div>
  </div>

  <!-- ======================================================== -->
  <!-- 1. FORMATO A4 (HOJA ESTÁNDAR)                            -->
  <!-- ======================================================== -->
  <div id="doc-a4" class="doc-format receipt-container">
    <div class="header-layout">
      <div class="brand-col">
        ${emp?.imagenUrl ? `<img src="${emp.imagenUrl}" alt="Logo" style="max-height: 54px; max-width: 80px; object-fit: contain; margin-right: 6px;" />` : ''}
        <svg class="brand-logo-svg" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
          <rect width="48" height="48" rx="10" fill="url(#brandGradA4)"/>
          <path d="M24 10L12 21H16V36H32V21H36L24 10Z" fill="white" fill-opacity="0.95"/>
          <path d="M22 26H26V36H22V26Z" fill="${tokens.primarioPresionado}"/>
          <circle cx="24" cy="18" r="2.5" fill="${tokens.acento}"/>
          <defs>
            <linearGradient id="brandGradA4" x1="0" y1="0" x2="48" y2="48" gradientUnits="userSpaceOnUse">
              <stop stop-color="${tokens.primario}"/>
              <stop offset="1" stop-color="${tokens.primarioHover}"/>
            </linearGradient>
          </defs>
        </svg>
        <div class="brand-details">
          <h1>${emp?.nombre || 'INMOBILIARIA GEOVENTAS'}</h1>
          <div class="brand-ruc">R.U.C.: ${emp?.ruc || '10402347720'}</div>
          <div class="brand-address">
            ${emp?.direccion ? `${emp.direccion}` : ''}
            ${emp?.telefono ? ` Teléfono: ${emp.telefono}` : ''}
            ${emp?.email || (emp as any)?.correo ? ` | Email: ${emp?.email || (emp as any)?.correo}` : ''}
          </div>
        </div>
      </div>

      <div class="voucher-card">
        <div class="voucher-title">${compTitulo}</div>
        <div class="voucher-sub">${compSub}</div>
        <div class="voucher-num">${recibo.nroRecibo}</div>
        <div class="voucher-date">Fecha de Pago: <strong>${recibo.fecha || fechaImpresion}</strong></div>
      </div>
    </div>

    <div class="meta-print-banner">
      <div><strong>OPERACIÓN:</strong> ${recibo.concepto}</div>
      <div><strong>FECHA Y HORA DE IMPRESIÓN:</strong> ${fechaHoraImpresionTexto}</div>
    </div>

    <div class="amount-hero">
      <div>
        <div class="amount-hero-label">IMPORTE TOTAL RECIBIDO</div>
        <div class="amount-words">SON: ${montoEnLetras}</div>
      </div>
      <div class="amount-hero-val">${montoFormateado}</div>
    </div>

    <div class="grid-2col">
      <div class="info-card">
        <div class="info-card-header">${recibo.tipoComprobante === 'Factura' ? 'DATOS DE LA EMPRESA (FACTURA)' : 'DATOS DEL CLIENTE / ADQUIRIENTE (BOLETA)'}</div>
        <div style="margin-bottom: 6px;">
          <strong style="color: ${tokens.texto};">${compDocLbl}</strong>
          <span style="font-family: monospace; font-size: 13px; font-weight: 700; color: ${tokens.primario}; margin-left: 6px;">
            ${clientDoc || 'No especificado'}
          </span>
        </div>
        <div style="margin-bottom: 6px;">
          <strong style="color: ${tokens.texto};">${recibo.tipoComprobante === 'Factura' ? 'Razón Social:' : 'Nombre Completo:'}</strong>
          <span style="font-weight: 700; color: ${tokens.texto}; font-size: 13px; margin-left: 6px;">
            ${clientNom}
          </span>
        </div>
        <div>
          <strong style="color: ${tokens.texto};">${recibo.tipoComprobante === 'Factura' ? 'Dirección Fiscal:' : 'Dirección:'}</strong>
          <span style="font-size: 11px; color: ${tokens.textoSuave}; margin-left: 6px;">
            ${clientDir}
          </span>
        </div>
      </div>

      <div class="info-card">
        <div class="info-card-header">ASESOR COMERCIAL RESPONSABLE</div>
        <div style="font-weight: 700; color: ${tokens.texto}; font-size: 13px;">${decodeHtmlEntities(recibo.asesor || asesorName)}</div>
        <div style="font-size: 12px; color: ${tokens.texto}; margin-top: 2px;">
          ${asesorDni ? `<strong style="color: ${tokens.texto};">DNI / Doc:</strong> <span style="font-family: monospace; font-size: 13px; font-weight: 700; color: ${tokens.primario};">${asesorDni}</span>` : ''}
        </div>
      </div>
    </div>

    <div class="detail-table-card">
      <table class="data-table">
        <tr>
          <td class="col-lbl">Proyecto Inmobiliario:</td>
          <td class="col-val bold">${recibo.proyecto || 'Proyecto Inmobiliario'}</td>
          <td class="col-lbl">Ubicación del Lote:</td>
          <td class="col-val bold">${ubicacionFormateada}</td>
        </tr>
        <tr>
          <td class="col-lbl">Concepto de Pago:</td>
          <td class="col-val bold" style="color: ${tokens.primario};">${decodeHtmlEntities(recibo.concepto)}</td>
          <td class="col-lbl">Estado Resultante:</td>
          <td class="col-val bold" style="color: ${recibo.nuevoEstadoLote === 'Vendido' ? tokens.error : (recibo.nuevoEstadoLote === 'En Financiamiento' ? tokens.info : tokens.advertencia)};">
            ${(recibo.nuevoEstadoLote || 'RESERVADO').toUpperCase()}
          </td>
        </tr>
        ${desgloseAmortizaciones.length > 0 ? `
        <tr>
          <td class="col-lbl">Desglose de Cuotas:</td>
          <td class="col-val" colspan="3">
            <div style="display: flex; flex-wrap: wrap; gap: 8px; margin-top: 2px;">
              ${desgloseAmortizaciones.map(it => `
                <div style="background: #F1F5F9; border: 1px solid #CBD5E1; border-radius: 4px; padding: 4px 8px; font-size: 11px;">
                  <strong style="color: #334155;">${it.concepto}:</strong> <span style="font-weight: 700; color: #046A38;">S/ ${formatearMontoSeguro(it.monto)}</span>
                </div>
              `).join('')}
            </div>
          </td>
        </tr>
        ` : ''}
        <tr>
          <td class="col-lbl">Medio de Pago:</td>
          <td class="col-val">${recibo.metodoPago}</td>
          <td class="col-lbl">N° Operación / Voucher:</td>
          <td class="col-val bold" style="font-family: monospace;">${recibo.nroOperacion}</td>
        </tr>
        ${recibo.vigencia ? `
        <tr>
          <td class="col-lbl">Vigencia Reserva:</td>
          <td class="col-val" colspan="3" style="color: ${tokens.primario}; font-weight: 600;">${recibo.vigencia}</td>
        </tr>
        ` : ''}
        ${recibo.observaciones ? `
        <tr>
          <td class="col-lbl">Observaciones:</td>
          <td class="col-val" colspan="3" style="font-style: italic; color: ${tokens.textoSuave};">${recibo.observaciones}</td>
        </tr>
        ` : ''}
      </table>
    </div>

    <!-- CUADRO DE LIQUIDACIÓN TRIBUTARIA E IGV A4 -->
    <div style="margin-top: 14px; display: flex; justify-content: flex-end;">
      <table style="width: 340px; border-collapse: collapse; font-size: 11.5px; border: 1px solid #CBD5E1; border-radius: 6px; overflow: hidden; background: #FFFFFF;">
        <tr>
          <td style="padding: 7px 12px; border-bottom: 1px solid #E2E8F0; color: #64748B; font-weight: 600;">
            ${esAfecta ? 'OP. GRAVADA / SUBTOTAL:' : 'OP. INAFECTA / SUBTOTAL:'}
          </td>
          <td style="padding: 7px 12px; border-bottom: 1px solid #E2E8F0; text-align: right; font-weight: 700; color: #1E293B;">
            S/ ${subtotalPrint.toFixed(2)}
          </td>
        </tr>
        <tr>
          <td style="padding: 7px 12px; border-bottom: 1px solid #E2E8F0; color: #64748B; font-weight: 600;">
            I.G.V. (${esAfecta ? `${pctParaCalc.toFixed(2)}%` : '0.00% - INAFECTO'}):
          </td>
          <td style="padding: 7px 12px; border-bottom: 1px solid #E2E8F0; text-align: right; font-weight: 700; color: #1E293B;">
            S/ ${igvPrint.toFixed(2)}
          </td>
        </tr>
        <tr style="background: ${tokens.primarioSuave};">
          <td style="padding: 8px 12px; color: ${tokens.primario}; font-weight: 800; font-size: 12.5px;">IMPORTE TOTAL:</td>
          <td style="padding: 8px 12px; text-align: right; font-weight: 900; color: ${tokens.primario}; font-size: 14px;">${montoFormateado}</td>
        </tr>
      </table>
    </div>

    <div class="signatures">
      ${clientesLista.map((c: any, idx: number) => {
        const cNombre = c.nombre || c.name || 'Cliente';
        const cDni = c.dni || (c.id === clientId ? (selectedClientData as any)?.dni : '') || '';
        const sigTitle = clientesLista.length > 1
          ? (idx === 0 ? 'FIRMA DEL TITULAR' : `FIRMA DEL CO-PROPIETARIO / CÓNYUGE (${idx + 1})`)
          : 'FIRMA DEL TITULAR';
        return `
          <div class="sig-col">
            <div class="sig-line"></div>
            <div class="sig-title">${sigTitle}</div>
            <div class="sig-person">${cNombre}</div>
            ${cDni ? `<div class="sig-dni">DNI: ${cDni}</div>` : ''}
          </div>
        `;
      }).join('')}
      ${clientesLista.length === 1 ? `
        <div class="sig-col">
          <div class="sig-line"></div>
          <div class="sig-title">FIRMA CÓNYUGE / CO-PROPIETARIO</div>
          <div class="sig-person" style="color: #64748B; font-weight: 500; font-style: italic; font-size: 10.5px;">Nombre: ________________________</div>
          <div class="sig-dni" style="color: #64748B; font-weight: 500; font-style: italic; font-size: 10.5px;">DNI: ________________</div>
        </div>
      ` : ''}
      <div class="sig-col">
        <div class="sig-line"></div>
        <div class="sig-title">POR LA EMPRESA / CAJA</div>
        <div class="sig-person">${recibo.asesor || asesorName}</div>
        ${asesorDni ? `<div class="sig-dni">DNI: ${asesorDni}</div>` : ''}
      </div>
    </div>

    <div class="doc-footer">
      <div>
        Este documento constituye comprobante oficial del abono recibido en las cuentas autorizadas.
      </div>
      <div style="text-align: right;">
        <div><strong>Fecha y hora de impresión:</strong> ${fechaHoraImpresionTexto}</div>
        <div style="font-size: 8.5px; color: #94A3B8;">SEC-ID: ${Date.now().toString(36).toUpperCase()}</div>
      </div>
    </div>
  </div>

  <!-- ======================================================== -->
  <!-- 2. FORMATO TICKET 80 MM (TICKETERA POS ESTÁNDAR)         -->
  <!-- ======================================================== -->
  <div id="doc-80mm" class="doc-format ticket-80mm-container">
    <div class="ticket-header">
      <h2>${emp?.nombre || 'INMOBILIARIA GEOVENTAS'}</h2>
      <div class="emp-info"><strong>R.U.C.:</strong> ${emp?.ruc || '10402347720'}</div>
      ${emp?.direccion ? `<div class="emp-info">${emp.direccion}</div>` : ''}
      ${emp?.telefono ? `<div class="emp-info">Tel: ${emp.telefono}</div>` : ''}
      ${emp?.email || (emp as any)?.correo ? `<div class="emp-info">Email: ${emp?.email || (emp as any)?.correo}</div>` : ''}
    </div>

    <div class="ticket-divider"></div>

    <div class="ticket-comp-box">
      <div class="ticket-comp-title">${compTitulo}</div>
      <div class="ticket-comp-num">${recibo.nroRecibo}</div>
      <div style="font-size: 9.5px; margin-top: 2px;">FECHA PAGO: <strong>${recibo.fecha || fechaImpresion}</strong></div>
      <div style="font-size: 9px; color: #555;">EMISIÓN: ${fechaHoraImpresionTexto}</div>
    </div>

    <div class="ticket-divider"></div>

    <div class="ticket-block">
      <div class="ticket-row">
        <span class="ticket-row-lbl">${compDocLbl}</span>
        <span class="ticket-row-val"><strong>${clientDoc || '-'}</strong></span>
      </div>
      <div class="ticket-row">
        <span class="ticket-row-lbl">${recibo.tipoComprobante === 'Factura' ? 'R. SOCIAL:' : 'CLIENTE:'}</span>
        <span class="ticket-row-val"><strong>${clientNom}</strong></span>
      </div>
      <div class="ticket-row">
        <span class="ticket-row-lbl">DIREC:</span>
        <span class="ticket-row-val">${clientDir}</span>
      </div>
      <div class="ticket-row">
        <span class="ticket-row-lbl">ASESOR:</span>
        <span class="ticket-row-val">${decodeHtmlEntities(recibo.asesor || asesorName)}</span>
      </div>
    </div>

    <div class="ticket-divider"></div>

    <div class="ticket-block">
      <div class="ticket-row">
        <span class="ticket-row-lbl">PROYECTO:</span>
        <span class="ticket-row-val">${recibo.proyecto || 'Proyecto'}</span>
      </div>
      <div class="ticket-row">
        <span class="ticket-row-lbl">UBICACIÓN:</span>
        <span class="ticket-row-val"><strong>${ubicacionFormateada}</strong></span>
      </div>
      <div class="ticket-row">
        <span class="ticket-row-lbl">CONCEPTO:</span>
        <span class="ticket-row-val">${decodeHtmlEntities(recibo.concepto)}</span>
      </div>
      ${desgloseAmortizaciones.length > 0 ? `
      <div style="margin: 4px 0 6px 0; padding: 4px 6px; background: #F8FAFC; border: 1px dashed #CBD5E1; border-radius: 4px;">
        <div style="font-size: 8.5px; font-weight: bold; color: #475569; margin-bottom: 3px; border-bottom: 1px solid #E2E8F0; padding-bottom: 2px;">
          DETALLE DE AMORTIZACIÓN:
        </div>
        ${desgloseAmortizaciones.map(it => `
          <div class="ticket-row" style="padding: 1px 0;">
            <span class="ticket-row-lbl" style="font-size: 9px; color: #334155;">• ${it.concepto}:</span>
            <span class="ticket-row-val" style="font-size: 9.5px; font-weight: bold; color: #046A38;">S/ ${formatearMontoSeguro(it.monto)}</span>
          </div>
        `).join('')}
      </div>
      ` : ''}
      <div class="ticket-row">
        <span class="ticket-row-lbl">MEDIO PAGO:</span>
        <span class="ticket-row-val">${recibo.metodoPago}</span>
      </div>
      <div class="ticket-row">
        <span class="ticket-row-lbl">N° OPERAC:</span>
        <span class="ticket-row-val">${recibo.nroOperacion}</span>
      </div>
      ${recibo.vigencia ? `
      <div class="ticket-row">
        <span class="ticket-row-lbl">VIGENCIA:</span>
        <span class="ticket-row-val">${recibo.vigencia}</span>
      </div>
      ` : ''}
    </div>

    <div class="ticket-divider"></div>

    <table class="ticket-totals-table">
      <tr>
        <td style="color: #444;">${esAfecta ? 'OP. GRAVADA:' : 'OP. INAFECTA:'}</td>
        <td style="text-align: right; font-weight: bold;">S/ ${subtotalPrint.toFixed(2)}</td>
      </tr>
      <tr>
        <td style="color: #444;">I.G.V. (${esAfecta ? `${pctParaCalc.toFixed(2)}%` : '0%'}):</td>
        <td style="text-align: right; font-weight: bold;">S/ ${igvPrint.toFixed(2)}</td>
      </tr>
      <tr class="ticket-total-main">
        <td>TOTAL A PAGAR:</td>
        <td style="text-align: right; font-size: 15px;">${montoFormateado}</td>
      </tr>
      ${Number(recibo.pagaCon || 0) > 0 ? `
      <tr>
        <td style="color: #444; padding-top: 4px;">PAGA CON:</td>
        <td style="text-align: right; font-weight: bold; padding-top: 4px;">S/ ${formatearMontoSeguro(recibo.pagaCon)}</td>
      </tr>
      <tr>
        <td style="color: #15803D; font-weight: bold;">VUELTO:</td>
        <td style="text-align: right; font-weight: bold; color: #15803D;">S/ ${formatearMontoSeguro(recibo.vuelto || 0)}</td>
      </tr>
      ` : ''}
    </table>

    <div style="font-size: 9.5px; margin-top: 6px; font-weight: bold; text-align: center;">
      SON: ${montoEnLetras}
    </div>

    <div class="ticket-signature">
      <div class="ticket-sig-line"></div>
      <div style="font-size: 9.5px; font-weight: bold;">FIRMA ADQUIRIENTE / CLIENTE</div>
      <div style="font-size: 8.5px; color: #555;">${clientNom}</div>
      ${clientDoc ? `<div style="font-size: 8.5px; color: #555;">DOC: ${clientDoc}</div>` : ''}
    </div>

    <div class="ticket-footer-text">
      ¡GRACIAS POR SU PREFERENCIA!<br />
      Comprobante oficial emitido por GeoVentas 365
    </div>
  </div>

  <!-- ======================================================== -->
  <!-- 3. FORMATO TICKET 58 MM (TICKETERA MINI POS)             -->
  <!-- ======================================================== -->
  <div id="doc-58mm" class="doc-format ticket-58mm-container">
    <div class="ticket-header">
      <h2>${emp?.nombre || 'GEOVENTAS'}</h2>
      <div class="emp-info"><strong>RUC:</strong> ${emp?.ruc || '10402347720'}</div>
      ${emp?.direccion ? `<div class="emp-info">${emp.direccion}</div>` : ''}
      ${emp?.telefono ? `<div class="emp-info">Tel: ${emp.telefono}</div>` : ''}
    </div>

    <div class="ticket-divider"></div>

    <div class="ticket-comp-box">
      <div class="ticket-comp-title">${recibo.tipoComprobante === 'Factura' ? 'FACTURA ELECTRÓNICA' : (recibo.tipoComprobante === 'Boleta' ? 'BOLETA ELECTRÓNICA' : 'RECIBO COBRANZA')}</div>
      <div class="ticket-comp-num">${recibo.nroRecibo}</div>
      <div style="font-size: 8.5px; margin-top: 2px;">F. PAGO: <strong>${recibo.fecha || fechaImpresion}</strong></div>
      <div style="font-size: 8px; color: #555;">${fechaHoraImpresionTexto}</div>
    </div>

    <div class="ticket-divider"></div>

    <div class="ticket-block">
      <div class="ticket-row">
        <span class="ticket-row-lbl">${recibo.tipoComprobante === 'Factura' ? 'RUC:' : 'DOC:'}</span>
        <span class="ticket-row-val"><strong>${clientDoc || '-'}</strong></span>
      </div>
      <div class="ticket-row">
        <span class="ticket-row-lbl">CLI:</span>
        <span class="ticket-row-val"><strong>${clientNom}</strong></span>
      </div>
      <div class="ticket-row">
        <span class="ticket-row-lbl">DIR:</span>
        <span class="ticket-row-val">${clientDir}</span>
      </div>
    </div>

    <div class="ticket-divider"></div>

    <div class="ticket-block">
      <div class="ticket-row">
        <span class="ticket-row-lbl">PROY:</span>
        <span class="ticket-row-val">${recibo.proyecto || 'Inmueble'}</span>
      </div>
      <div class="ticket-row">
        <span class="ticket-row-lbl">LOTE:</span>
        <span class="ticket-row-val"><strong>${ubicacionFormateada}</strong></span>
      </div>
      <div class="ticket-row">
        <span class="ticket-row-lbl">CONC:</span>
        <span class="ticket-row-val">${decodeHtmlEntities(recibo.concepto)}</span>
      </div>
      ${desgloseAmortizaciones.length > 0 ? `
      <div style="margin: 3px 0 4px 0; padding: 3px; background: #f8fafc; border-top: 1px dotted #ccc; border-bottom: 1px dotted #ccc;">
        <div style="font-size: 8px; font-weight: bold; color: #333;">DESGLOSE CUOTAS:</div>
        ${desgloseAmortizaciones.map(it => `
          <div class="ticket-row" style="font-size: 8px; padding: 1px 0;">
            <span>${it.concepto}:</span>
            <span style="font-weight: bold; color: #046A38;">S/ ${formatearMontoSeguro(it.monto)}</span>
          </div>
        `).join('')}
      </div>
      ` : ''}
      <div class="ticket-row">
        <span class="ticket-row-lbl">MEDIO:</span>
        <span class="ticket-row-val">${recibo.metodoPago}</span>
      </div>
      <div class="ticket-row">
        <span class="ticket-row-lbl">N° OP:</span>
        <span class="ticket-row-val">${recibo.nroOperacion}</span>
      </div>
    </div>

    <div class="ticket-divider"></div>

    <table class="ticket-totals-table">
      <tr>
        <td style="color: #444; font-size: 8.5px;">${esAfecta ? 'SUBTOTAL:' : 'INAFECTO:'}</td>
        <td style="text-align: right; font-weight: bold; font-size: 8.5px;">S/ ${subtotalPrint.toFixed(2)}</td>
      </tr>
      <tr>
        <td style="color: #444; font-size: 8.5px;">IGV (${esAfecta ? `${pctParaCalc.toFixed(0)}%` : '0%'}):</td>
        <td style="text-align: right; font-weight: bold; font-size: 8.5px;">S/ ${igvPrint.toFixed(2)}</td>
      </tr>
      <tr class="ticket-total-main">
        <td>TOTAL:</td>
        <td style="text-align: right; font-size: 13px;">${montoFormateado}</td>
      </tr>
    </table>

    <div style="font-size: 8.5px; margin-top: 4px; font-weight: bold; text-align: center;">
      ${montoEnLetras}
    </div>

    <div class="ticket-signature">
      <div class="ticket-sig-line"></div>
      <div style="font-size: 8.5px; font-weight: bold;">FIRMA ADQUIRIENTE</div>
      <div style="font-size: 7.5px; color: #555;">${clientNom}</div>
    </div>

    <div class="ticket-footer-text">
      ¡GRACIAS POR SU PREFERENCIA!<br />
      GeoVentas 365
    </div>
  </div>

  <script>
    function setFormato(fmt) {
      document.body.className = 'show-' + fmt;
      document.querySelectorAll('.btn-fmt').forEach(function(b) {
        b.classList.remove('active');
      });
      var btn = document.getElementById('btn-fmt-' + fmt);
      if (btn) btn.classList.add('active');

      var styleTag = document.getElementById('dynamic-page-style');
      if (styleTag) {
        if (fmt === 'a4') {
          styleTag.innerHTML = '@page { size: A4 portrait; margin: 8mm 10mm; }';
        } else if (fmt === '80mm') {
          styleTag.innerHTML = '@page { size: 80mm 200mm; margin: 0; }';
        } else if (fmt === '58mm') {
          styleTag.innerHTML = '@page { size: 58mm 170mm; margin: 0; }';
        }
      }
    }

    var printed = false;
    function triggerPrint() {
      if (printed) return;
      printed = true;
      window.print();
    }

    window.addEventListener('afterprint', function() {
      setTimeout(function() { window.close(); }, 150);
    });

    window.addEventListener('load', function() {
      setTimeout(triggerPrint, 350);
    });
    setTimeout(triggerPrint, 1000);
  </script>
</body>
</html>
    `;

    printWindow.document.open();
    printWindow.document.write(htmlContent);
    printWindow.document.close();
  };

  // ==========================================
  // MÉTODOS DEL LISTADO Y EMISIÓN DE COMPROBANTES
  // ==========================================
  const cargarListadoPagosYComprobantes = async () => {
    setCargandoListado(true);
    try {
      const [resPagos, resComps, resSims] = await Promise.all([
        api.getPagos().catch(() => null),
        api.getComprobantes().catch(() => null),
        api.getSimulaciones().catch(() => null)
      ]);

      if (resPagos && resPagos.success && Array.isArray(resPagos.data)) {
        setListaPagosGeneral(resPagos.data);
        const uniqueProjIds = Array.from(new Set(resPagos.data.map(p => p.proyectoId).filter(Boolean))) as string[];
        if (uniqueProjIds.length > 0) {
          try {
            const lotesResults = await Promise.all(uniqueProjIds.map(pid => api.getLotesPorProyecto(pid).catch(() => null)));
            const allLotes: Lote[] = [];
            lotesResults.forEach(r => {
              if (r && r.success && Array.isArray(r.data)) {
                allLotes.push(...r.data);
              }
            });
            setListaLotesGeneral(allLotes);
          } catch {}
        }
      }
      if (resComps && resComps.success && Array.isArray(resComps.data)) {
        setListaComprobantesGeneral(resComps.data);
      }
      if (resSims && resSims.success && Array.isArray(resSims.data)) {
        setListaSimulacionesGeneral(resSims.data);
      }
    } catch (e) {
      console.warn('Error al cargar listado de ingresos y comprobantes:', e);
    } finally {
      setCargandoListado(false);
    }
  };

  useEffect(() => {
    setFiltroFechaHasta(getFechaUltimoDiaMes());
    cargarListadoPagosYComprobantes();
  }, []);

  const cargarSiguienteNumero = async (tipo: 'Boleta' | 'Factura') => {
    setIsCargandoSiguienteNumero(true);
    try {
      const res = await api.getSiguienteNumeroComprobante(tipo);
      if (res && res.success && res.data) {
        setCompSerie(res.data.serie || (tipo === 'Factura' ? 'F001' : 'B001'));
        setCompNumero(res.data.numero || 1);
        setCompNumeroComprobante(res.data.numeroComprobante || `${res.data.serie || (tipo === 'Factura' ? 'F001' : 'B001')}-00000001`);
      } else {
        const defaultSerie = tipo === 'Factura' ? 'F001' : 'B001';
        setCompSerie(defaultSerie);
        setCompNumero(1);
        setCompNumeroComprobante(`${defaultSerie}-00000001`);
      }
    } catch {
      const defaultSerie = tipo === 'Factura' ? 'F001' : 'B001';
      setCompSerie(defaultSerie);
      setCompNumero(1);
      setCompNumeroComprobante(`${defaultSerie}-00000001`);
    } finally {
      setIsCargandoSiguienteNumero(false);
    }
  };

  const handleBuscarRuc = async (rucInput: string) => {
    const cleanRuc = rucInput.replace(/\D/g, '').slice(0, 11);
    setCompRuc(cleanRuc);
    if (cleanRuc.length === 11) {
      setIsBuscandoRuc(true);
      setEmpresaEncontradaMsg('');
      try {
        const res = await api.getClienteEmpresaPorRuc(cleanRuc);
        if (res && res.success && res.data) {
          if (res.data.razonSocial) setCompNombre(res.data.razonSocial);
          if (res.data.direccion) setCompDireccion(res.data.direccion);
          setEmpresaEncontradaMsg(`✔ Empresa encontrada: ${res.data.razonSocial}`);
        } else {
          setEmpresaEncontradaMsg('ℹ RUC nuevo. Ingrese la Razón Social y Dirección Fiscal.');
        }
      } catch {
        setEmpresaEncontradaMsg('ℹ RUC nuevo. Ingrese la Razón Social y Dirección Fiscal.');
      } finally {
        setIsBuscandoRuc(false);
      }
    } else {
      setEmpresaEncontradaMsg('');
    }
  };

  const handleCambiarTipoComprobante = (nuevoTipo: 'Boleta' | 'Factura') => {
    setCompTipo(nuevoTipo);
    setEmpresaEncontradaMsg('');
    const primaryClient = selectedClients[0] || selectedClientData;
    if (nuevoTipo === 'Boleta') {
      const dniVal = primaryClient?.dni || '';
      setCompDni(dniVal);
      setCompNombre(primaryClient?.nombre || clientName.trim());
      setCompDireccion(primaryClient?.direccion || '');
    } else {
      // Al cambiar a Factura
      const doc = (primaryClient?.dni || (primaryClient as any)?.ruc || '').trim();
      if (doc.length === 11) {
        setCompRuc(doc);
        handleBuscarRuc(doc);
      } else {
        setCompRuc('');
        setCompNombre('');
        setCompDireccion('');
      }
    }
    cargarSiguienteNumero(nuevoTipo);
  };

  const construirConceptoOperacionActual = (parsedAmount: number): string => {
    if (seccionOperacion === 'separacion') {
      return cumple10Porciento
        ? `Separación (10% Alcanzado - En Financiamiento)`
        : `Separación (${diasVigenciaSeparacion} días)`;
    }
    if (cuotasMultiplesSeleccionadas.length > 1) {
      return `Amortización Múltiple (${cuotasMultiplesSeleccionadas.map(n => {
        const d = distribucionAmortizacion[n];
        const m = (d?.montoAplicado !== undefined && d.montoAplicado > 0)
          ? d.montoAplicado
          : (cuotasAnalizadas.find(c => c.numCuota === n)?.monto || (parsedAmount / (cuotasMultiplesSeleccionadas.length || 1)));
        return d?.esParcial
          ? `Cuota ${String(n).padStart(2, '0')} [Parcial S/ ${formatearMontoSeguro(m)}]`
          : `Cuota ${String(n).padStart(2, '0')}: S/ ${formatearMontoSeguro(m)}`;
      }).join(', ')})`;
    }
    if (tipoCuotaSeleccionada === 'Otro') {
      return otraCuotaTexto.trim() || 'Cuota Personalizada';
    }
    const numC = cuotasMultiplesSeleccionadas[0] || 1;
    const labelC = tipoCuotaSeleccionada || `Cuota ${String(numC).padStart(2, '0')}`;
    if (distribucionAmortizacion[numC]?.esParcial) {
      return `${labelC} [Parcial S/ ${formatearMontoSeguro(distribucionAmortizacion[numC]?.montoAplicado)}]`;
    }
    return `${labelC}: S/ ${formatearMontoSeguro(parsedAmount)}`;
  };

  const abrirModalEmisionComprobante = (conceptoPersonalizado?: any) => {
    const hasClients = selectedClients.length > 0 || !!selectedClientData;
    if (!hasClients) {
      triggerAlert('Cliente Requerido', 'Debe seleccionar un cliente antes de emitir el comprobante.', 'error');
      return;
    }
    if (!selectedProjectId) {
      triggerAlert('Proyecto Requerido', 'Seleccione el proyecto del inmueble.', 'error');
      return;
    }
    if (!lotNumber.trim()) {
      triggerAlert('Lote Requerido', 'Seleccione o ingrese el lote.', 'error');
      return;
    }

    const montoRaw = seccionOperacion === 'separacion' ? montoSeparacion : montoCuota;
    const parsedAmount = parseFloat(montoRaw);
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      triggerAlert('Monto Requerido', 'Ingrese un monto válido para emitir el comprobante.', 'error');
      return;
    }

    setPagoExistenteParaComprobanteId(null);
    const primaryClient = selectedClients[0] || selectedClientData;
    const conceptoSugerido = (typeof conceptoPersonalizado === 'string' && conceptoPersonalizado.trim())
      ? conceptoPersonalizado.trim()
      : construirConceptoOperacionActual(parsedAmount);

    setEmpresaEncontradaMsg('');

    const docCli = primaryClient?.dni || (primaryClient as any)?.ruc || '';
    const esRucDoc = docCli.trim().length === 11;
    const tipoInicial: 'Boleta' | 'Factura' = esRucDoc ? 'Factura' : 'Boleta';

    setCompTipo(tipoInicial);
    cargarSiguienteNumero(tipoInicial);

    if (tipoInicial === 'Factura') {
      setCompRuc(docCli.trim());
      setCompDni('');
      handleBuscarRuc(docCli.trim());
    } else {
      setCompDni(docCli.trim());
      setCompRuc('');
      setCompNombre(primaryClient?.nombre || clientName.trim());
      setCompDireccion(primaryClient?.direccion || '');
    }

    setCompConcepto(conceptoSugerido);
    setModalEmisionComprobanteVisible(true);
  };

  const handleConfirmarEmitirComprobante = async () => {
    if (compTipo === 'Boleta') {
      if (!compDni.trim()) {
        triggerAlert('DNI Requerido', 'Ingrese el DNI del comprador para emitir la Boleta de Venta.', 'error');
        return;
      }
      if (!compNombre.trim()) {
        triggerAlert('Nombre Requerido', 'Ingrese el nombre del comprador para la Boleta.', 'error');
        return;
      }
    } else {
      if (!compRuc.trim() || compRuc.trim().length !== 11) {
        triggerAlert('RUC Requerido', 'Ingrese un número de RUC válido de 11 dígitos para emitir la Factura.', 'error');
        return;
      }
      if (!compNombre.trim()) {
        triggerAlert('Razón Social Requerida', 'Ingrese la Razón Social de la empresa para la Factura.', 'error');
        return;
      }
      if (!compDireccion.trim()) {
        triggerAlert('Dirección Fiscal Requerida', 'Ingrese la Dirección Fiscal de la empresa para la Factura.', 'error');
        return;
      }
    }

    if (!compConcepto.trim()) {
      triggerAlert('Concepto Requerido', 'Ingrese el concepto de la operación.', 'error');
      return;
    }

    const montoRaw = seccionOperacion === 'separacion' ? montoSeparacion : montoCuota;
    const parsedAmount = parseFloat(montoRaw);

    const ventaAfecta = configuracionSistema?.ventaAfectaIgv === true;
    const pctIgv = ventaAfecta && configuracionSistema?.porcentajeIgv !== undefined ? Number(configuracionSistema.porcentajeIgv) : 0;
    let subtotalCalc = parsedAmount;
    let igvCalc = 0.00;
    if (ventaAfecta && pctIgv > 0) {
      subtotalCalc = Math.round((parsedAmount / (1 + (pctIgv / 100))) * 100) / 100;
      igvCalc = Math.round((parsedAmount - subtotalCalc) * 100) / 100;
    } else {
      subtotalCalc = parsedAmount;
      igvCalc = 0.00;
    }

    setIsSaving(true);
    try {
      const primaryClient = selectedClients[0] || selectedClientData;
      const allClientIds = selectedClients.length > 0 ? selectedClients.map(c => c.id) : [primaryClient?.id || ''];
      const allClientNames = compNombre.trim();
      const nroOp = voucherOperacion.trim() || `OP-${Date.now().toString().slice(-6)}`;
      const obsFinal = observacionesPago.trim() || undefined;

      const datosPago = {
        clienteId: primaryClient?.id || 'cli-01',
        clienteIds: allClientIds,
        clientesNombres: allClientNames,
        clienteNombre: primaryClient?.nombre || clientName.trim(),
        asesorId: asesorId || undefined,
        asesorNombre: asesorName || undefined,
        proyectoId: selectedProjectId || undefined,
        proyectoNombre: selectedProjectTitle || undefined,
        manzanaNombre: selectedManzanaNombre || undefined,
        numeroLote: lotNumber.trim(),
        monto: parsedAmount,
        metodoPago: paymentMethod || 'Efectivo',
        concepto: compConcepto.trim(),
        nroOperacion: nroOp,
        fechaPago: parseFechaFlexible(fechaPagoTexto).toISOString(),
        loteIdParaActualizar: selectedLoteId || undefined,
        nuevoEstadoLote: seccionOperacion === 'separacion' ? (cumple10Porciento ? 'En Financiamiento' : 'Reservado') : nuevoEstadoLote,
        observaciones: obsFinal,
      };

      let pagoIdGenerado = pagoExistenteParaComprobanteId || '';
      if (pagoExistenteParaComprobanteId) {
        await api.modificarPago(pagoExistenteParaComprobanteId, datosPago);
      } else {
        const resPago = await api.registrarPago(datosPago);
        if (resPago && resPago.success && resPago.data) {
          pagoIdGenerado = (resPago.data as any).id || (resPago.data as any).Id || '';
        }
      }

      // Si es Factura, guardar o actualizar en la tabla ClienteEmpresa
      if (compTipo === 'Factura' && compRuc.trim()) {
        try {
          await api.guardarClienteEmpresa({
            ruc: compRuc.trim(),
            razonSocial: compNombre.trim(),
            direccion: compDireccion.trim() || undefined,
            clienteId: primaryClient?.id
          });
        } catch (eEmp) {
          console.warn('[AVISO guardarClienteEmpresa]:', eEmp);
        }
      }

      const datosComprobante = {
        tipoComprobante: compTipo,
        serie: compSerie,
        numero: compNumero,
        numeroComprobante: compNumeroComprobante,
        tipoDocumento: compTipo === 'Factura' ? 'RUC' : 'DNI',
        numeroDocumento: compTipo === 'Factura' ? compRuc.trim() : compDni.trim(),
        nombreCliente: compNombre.trim(),
        direccion: compDireccion.trim() || undefined,
        concepto: compConcepto.trim(),
        montoTotal: parsedAmount,
        subtotal: subtotalCalc,
        igv: igvCalc,
        porcentajeIgv: pctIgv,
        ventaAfectaIgv: ventaAfecta,
        metodoPago: paymentMethod,
        nroOperacion: nroOp,
        fechaEmision: new Date().toISOString(),
        pagoId: pagoIdGenerado,
        clienteId: primaryClient?.id,
        proyectoId: selectedProjectId,
        proyectoNombre: selectedProjectTitle,
        manzanaNombre: selectedManzanaNombre,
        numeroLote: lotNumber.trim(),
        asesorId: asesorId,
        asesorNombre: asesorName,
        observaciones: obsFinal,
      };

      const resComp = await api.guardarComprobante(datosComprobante);
      const compGuardado = (resComp && resComp.success && resComp.data) ? resComp.data : datosComprobante;

      const reciboData: any = {
        tipoComprobante: compTipo,
        serie: compSerie,
        numero: compNumero,
        numeroComprobante: compGuardado.numeroComprobante || compNumeroComprobante,
        nroRecibo: compGuardado.numeroComprobante || compNumeroComprobante,
        tipoDocumento: compTipo === 'Factura' ? 'RUC' : 'DNI',
        numeroDocumento: compTipo === 'Factura' ? compRuc.trim() : compDni.trim(),
        nombreCliente: compNombre.trim(),
        direccion: compDireccion.trim(),
        fechaHora: `${fechaPagoTexto} ${new Date().toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' })}`,
        operacion: seccionOperacion === 'separacion' ? 'Separación de Lote (Reserva)' : 'Cobranza de Cuotas / Amortización',
        clientesNombres: compNombre.trim(),
        clientesLista: compTipo === 'Factura'
          ? [{ id: 'empresa', nombre: compNombre.trim(), dni: compRuc.trim(), direccion: compDireccion.trim() }]
          : (selectedClients.length > 0 ? selectedClients : [{ id: 'titular', nombre: compNombre.trim(), dni: compDni.trim(), direccion: compDireccion.trim() }]),
        asesor: asesorName.trim(),
        proyecto: selectedProjectTitle || 'Proyecto Inmobiliario',
        manzana: selectedManzanaNombre,
        lote: lotNumber.trim(),
        monto: parsedAmount,
        subtotal: subtotalCalc,
        igv: igvCalc,
        porcentajeIgv: pctIgv,
        ventaAfectaIgv: ventaAfecta,
        concepto: compConcepto.trim(),
        metodoPago: paymentMethod,
        nroOperacion: nroOp,
        nuevoEstadoLote: seccionOperacion === 'separacion' ? (cumple10Porciento ? 'En Financiamiento' : 'Reservado') : nuevoEstadoLote,
        vigencia: seccionOperacion === 'separacion' ? `${diasVigenciaSeparacion} días (Válido hasta: ${fechaLimiteReserva})` : undefined,
        observaciones: obsFinal,
        detallesAmortizacion: obtenerDesgloseAmortizaciones({ concepto: compConcepto.trim(), monto: parsedAmount }),
        pagaCon: parseFloat(montoPagaCon) || 0,
        vuelto: (parseFloat(montoPagaCon) || 0) > parsedAmount ? Math.round(((parseFloat(montoPagaCon) || 0) - parsedAmount) * 100) / 100 : 0,
      };

      reciboData.tipoImpresion = configuracionSistema?.tipoImpresion || formatoImpresionActual || 'Ticketera de 80 mm';
      setReciboEmitido(reciboData);
      setPagoExistenteParaComprobanteId(null);
      setModalEmisionComprobanteVisible(false);
      setModalReciboVisible(false);
      generarPDFRecibo(reciboData, reciboData.tipoImpresion);

      setMontoSeparacion('');
      setMontoCuota('0');
      setMontoPagaCon('');
      setCuotasMultiplesSeleccionadas([]);
      setVoucherOperacion('');
      setObservacionesPago('');
      cargarListadoPagosYComprobantes();
      await cargarHistorialYLote(selectedProjectId, lotNumber, selectedManzanaNombre);
    } catch (err: any) {
      triggerAlert('Error', err?.message || 'Error al emitir el comprobante.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleEditarPago = (pago: Pago) => {
    setPagoEnEdicionId(pago.id);
    setPagoExistenteParaComprobanteId(null);
    setMontoPagaCon('');

    if (pago.clienteId) {
      setClientId(pago.clienteId);
      const foundClient = clientesList.find(c => String(c.id) === String(pago.clienteId));
      if (foundClient) {
        setSelectedClientData(foundClient);
        setSelectedClients([foundClient]);
        setClientName(foundClient.nombre);
      } else {
        const dummyClient = { id: pago.clienteId, nombre: pago.clientesNombres || pago.clienteNombre || 'Cliente' } as Cliente;
        setSelectedClientData(dummyClient);
        setSelectedClients([dummyClient]);
        setClientName(dummyClient.nombre);
      }
    } else if (pago.clientesNombres || pago.clienteNombre) {
      setClientName(pago.clientesNombres || pago.clienteNombre || '');
    }

    if (pago.asesorId) {
      setAsesorId(pago.asesorId);
      const foundAsesor = asesoresList.find(a => String(a.id) === String(pago.asesorId));
      if (foundAsesor) {
        setSelectedAsesorData(foundAsesor);
        setAsesorName(foundAsesor.nombre);
      } else {
        setAsesorName(pago.asesorNombre || '');
      }
    } else {
      setAsesorName(pago.asesorNombre || '');
    }

    if (pago.proyectoId) {
      setSelectedProjectId(pago.proyectoId);
      const foundProy = proyectosList.find(p => String(p.id) === String(pago.proyectoId));
      if (foundProy) setSelectedProjectTitle(foundProy.titulo);
    } else if (pago.proyectoNombre) {
      setSelectedProjectTitle(pago.proyectoNombre);
    }

    if (pago.manzanaNombre) {
      setSelectedManzanaNombre(pago.manzanaNombre);
    }

    if (pago.numeroLote) {
      setLotNumber(pago.numeroLote);
    }

    if (pago.loteId) {
      setSelectedLoteId(pago.loteId);
    }

    const norm = (s?: string) => (s || '').trim().toLowerCase().replace(/[^a-z0-9]/g, '');
    const lMatch = lotesList.find(l => (pago.loteId && String(l.id) === String(pago.loteId)) || (norm(l.numero) === norm(pago.numeroLote) && (!pago.manzanaNombre || norm(l.nombreManzana) === norm(pago.manzanaNombre))));
    if (lMatch) {
      setSelectedLoteData(lMatch);
      setSelectedLoteId(lMatch.id);
      if (lMatch.nombreManzana) setSelectedManzanaNombre(lMatch.nombreManzana);
      if (lMatch.manzanaId) setSelectedManzanaId(lMatch.manzanaId);
    }

    if (pago.numeroLote) {
      void cargarHistorialYLote(pago.proyectoId || selectedProjectId, pago.numeroLote, pago.manzanaNombre || lMatch?.nombreManzana);
    }

    const esSeparacion = (pago.concepto || '').toLowerCase().includes('separaci') || (pago.concepto || '').toLowerCase().includes('reserva');
    if (esSeparacion) {
      setSeccionOperacion('separacion');
      setMontoSeparacion('0.00');
      setMontoCuota('0.00');
    } else {
      setSeccionOperacion('cuotas');
      setCuotasMultiplesSeleccionadas([]);
      setMontoCuota('0.00');
      setMontoSeparacion('0.00');
    }

    if (pago.metodoPago) setPaymentMethod(pago.metodoPago);
    setVoucherOperacion('');

    setVistaActual('formulario');
  };

  const handleNuevoIngresoVenta = () => {
    setPagoEnEdicionId(null);
    setPagoExistenteParaComprobanteId(null);
    setSelectedClients([]);
    setSelectedClientData(null);
    setClientName('');
    setClientId('');
    setSelectedManzanaId('');
    setSelectedManzanaNombre('');
    setLotNumber('');
    setSelectedLoteId('');
    setSelectedLoteData(null);
    setPagosLote([]);
    setSimulacionLote(null);
    setCuotasMultiplesSeleccionadas([]);
    setMontoSeparacion('');
    setMontoCuota('0.00');
    setMontoPagaCon('');
    setVoucherOperacion('');
    setObservacionesPago('');
    setReciboEmitido(null);
    setSeccionOperacion('separacion');
    setVistaActual('formulario');
  };

  const handleVerComprobante = (pago: Pago) => {
    const comp = listaComprobantesGeneral.find(c => c.pagoId === pago.id || (pago.nroOperacion && c.nroOperacion === pago.nroOperacion));
    const esFactura = comp?.tipoComprobante === 'Factura';
    const tipoComp = comp?.tipoComprobante || 'Boleta';
    const serieComp = comp?.serie || (esFactura ? 'F001' : 'B001');
    const numComp = comp?.numero || pago.numeroRecibo || 1;
    const nroComp = comp?.numeroComprobante || `${serieComp}-${String(numComp).padStart(8, '0')}`;

    const sistemaAfecto = configuracionSistema?.ventaAfectaIgv === true;
    const ventaAfecta = sistemaAfecto || comp?.ventaAfectaIgv === true;
    const pctRaw = configuracionSistema?.porcentajeIgv !== undefined ? configuracionSistema.porcentajeIgv : (comp?.porcentajeIgv || 18);
    const pctIgv = ventaAfecta ? Number(pctRaw || 18) : 0;
    const montoNum = Number(pago.monto) || 0;
    let subtotal = montoNum;
    let igv = 0.00;
    if (ventaAfecta && pctIgv > 0) {
      subtotal = Math.round((montoNum / (1 + (pctIgv / 100))) * 100) / 100;
      igv = Math.round((montoNum - subtotal) * 100) / 100;
    } else {
      subtotal = montoNum;
      igv = 0.00;
    }

    let fTexto = fechaPagoTexto;
    if (pago.fechaPago) {
      const d = new Date(pago.fechaPago);
      if (!isNaN(d.getTime())) {
        fTexto = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
      }
    }

    const primaryClient: any = selectedClients[0] || selectedClientData;
    const cNom = decodeHtmlEntities(
      comp?.nombreCliente ||
      pago.clientesNombres ||
      pago.clienteNombre ||
      primaryClient?.nombre ||
      clientName ||
      simulacionLote?.clienteNombre ||
      titularLoteInfo?.nombres ||
      'Cliente'
    );
    const cDoc = comp?.numeroDocumento || primaryClient?.dni || simulacionLote?.clienteDocumento || '';
    const cDir = decodeHtmlEntities(comp?.direccion || primaryClient?.direccion || 'Domicilio no registrado');
    const reciboData: any = {
      tipoComprobante: tipoComp,
      serie: serieComp,
      numero: numComp,
      numeroComprobante: nroComp,
      nroRecibo: nroComp,
      tipoDocumento: comp?.tipoDocumento || (esFactura ? 'RUC' : 'DNI'),
      numeroDocumento: cDoc,
      nombreCliente: cNom,
      direccion: cDir,
      fecha: fTexto,
      fechaHora: `${fTexto} ${new Date().toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' })}`,
      operacion: (pago.concepto || '').toLowerCase().includes('separaci') ? 'Separación de Lote (Reserva)' : 'Cobranza de Cuotas',
      clientesNombres: cNom,
      clientesLista: selectedClients.length > 0 ? selectedClients : [{ id: 'titular', nombre: cNom, dni: cDoc, direccion: cDir }],
      asesor: decodeHtmlEntities(pago.asesorNombre || asesorName || simulacionLote?.asesorNombre || 'Asesor Comercial'),
      proyecto: pago.proyectoNombre || selectedProjectTitle || 'Proyecto Inmobiliario',
      manzana: pago.manzanaNombre || selectedManzanaNombre || '',
      lote: pago.numeroLote || lotNumber || '',
      monto: montoNum,
      subtotal: subtotal,
      igv: igv,
      porcentajeIgv: pctIgv,
      ventaAfectaIgv: ventaAfecta,
      concepto: decodeHtmlEntities(pago.concepto || 'Ingreso / Venta'),
      metodoPago: pago.metodoPago || 'Efectivo',
      nroOperacion: pago.nroOperacion || `OP-${Date.now().toString().slice(-6)}`,
      nuevoEstadoLote: (pago.concepto || '').toLowerCase().includes('separaci') ? 'Reservado' : 'En Financiamiento',
      detallesAmortizacion: obtenerDesgloseAmortizaciones(pago),
    };

    reciboData.tipoImpresion = configuracionSistema?.tipoImpresion || formatoImpresionActual || 'Ticketera de 80 mm';
    setReciboEmitido(reciboData);
    setModalReciboVisible(true);
    generarPDFRecibo(reciboData, reciboData.tipoImpresion);
  };

  const handleAbrirEmisionParaPagoAnterior = (pago: Pago) => {
    setPagoExistenteParaComprobanteId(pago.id);
    const esSep = (pago.concepto || '').toLowerCase().includes('separaci') || (pago.concepto || '').toLowerCase().includes('reserva');
    if (esSep) {
      setMontoSeparacion(String(pago.monto || '0'));
    } else {
      setMontoCuota(String(pago.monto || '0'));
      setTipoCuotaSeleccionada(pago.concepto || 'Cuota 01');
    }
    if (pago.metodoPago) setPaymentMethod(pago.metodoPago);
    if (pago.nroOperacion) setVoucherOperacion(pago.nroOperacion);
    if (pago.fechaPago) {
      const d = new Date(pago.fechaPago);
      if (!isNaN(d.getTime())) {
        setFechaPagoTexto(`${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`);
      }
    }
    const primaryClient: any = selectedClients[0] || selectedClientData;
    const compExistente = listaComprobantesGeneral.find(c => c.pagoId === pago.id || (pago.nroOperacion && c.nroOperacion === pago.nroOperacion));
    if (compExistente) {
      const tComp: 'Boleta' | 'Factura' = compExistente.tipoComprobante === 'Factura' ? 'Factura' : 'Boleta';
      setCompTipo(tComp);
      setCompSerie(compExistente.serie || (tComp === 'Factura' ? 'F001' : 'B001'));
      setCompNumero(compExistente.numero || 1);
      setCompNumeroComprobante(compExistente.numeroComprobante || `${compExistente.serie}-${String(compExistente.numero).padStart(8, '0')}`);
      if (tComp === 'Factura') {
        setCompRuc(compExistente.numeroDocumento || '');
        setCompDni('');
      } else {
        setCompDni(compExistente.numeroDocumento || '');
        setCompRuc('');
      }
      setCompNombre(decodeHtmlEntities(compExistente.nombreCliente || primaryClient?.nombre || clientName.trim()));
      setCompDireccion(decodeHtmlEntities(compExistente.direccion || primaryClient?.direccion || ''));
      setCompConcepto(decodeHtmlEntities(compExistente.concepto || pago.concepto || 'Pago'));
      setModalEmisionComprobanteVisible(true);
      return;
    }

    const docCli = primaryClient?.dni || primaryClient?.ruc || simulacionLote?.clienteDocumento || '';
    const esRucDoc = docCli.trim().length === 11;
    const tipoInicial: 'Boleta' | 'Factura' = esRucDoc ? 'Factura' : 'Boleta';
    setCompTipo(tipoInicial);
    cargarSiguienteNumero(tipoInicial);
    if (tipoInicial === 'Factura') {
      setCompRuc(docCli.trim());
      setCompDni('');
      handleBuscarRuc(docCli.trim());
    } else {
      setCompDni(docCli.trim());
      setCompRuc('');
      setCompNombre(decodeHtmlEntities(pago.clientesNombres || pago.clienteNombre || primaryClient?.nombre || clientName.trim()));
      setCompDireccion(decodeHtmlEntities(primaryClient?.direccion || ''));
    }
    setCompConcepto(decodeHtmlEntities(pago.concepto || 'Pago'));
    setModalEmisionComprobanteVisible(true);
  };

  const listaPagosFiltrada = useMemo(() => {
    let result = [...listaPagosGeneral].filter(p => (p as any).activo !== false && !(p as any).esHistorico);

    const hayBusquedaTexto = filtroBusquedaListado.trim().length > 0;
    if (!hayBusquedaTexto) {
      const dDesde = parseFechaFlexible(filtroFechaDesde);
      dDesde.setHours(0, 0, 0, 0);
      const dHasta = parseFechaFlexible(filtroFechaHasta);
      dHasta.setHours(23, 59, 59, 999);
      // Si el rango Hasta quedó en un día anterior del mismo mes, cubrir también el día de hoy/mes actual
      const finMes = parseFechaFlexible(getFechaUltimoDiaMes());
      finMes.setHours(23, 59, 59, 999);
      const limiteHasta = dHasta < finMes && dHasta.getMonth() === finMes.getMonth() ? finMes : dHasta;

      result = result.filter(p => {
        if (!p.fechaPago) return true;
        const f = parseFechaFlexible(p.fechaPago);
        if (isNaN(f.getTime())) return true;
        return f >= dDesde && f <= limiteHasta;
      });
    }

    if (filtroTipoComprobante !== 'todos') {
      result = result.filter(p => {
        const comp = listaComprobantesGeneral.find(c => c.pagoId === p.id || (p.nroOperacion && c.nroOperacion === p.nroOperacion));
        if (filtroTipoComprobante === 'facturas') {
          return comp?.tipoComprobante === 'Factura';
        }
        if (filtroTipoComprobante === 'boletas') {
          return comp?.tipoComprobante === 'Boleta' || (!comp && p.numeroRecibo);
        }
        return true;
      });
    }

    if (hayBusquedaTexto) {
      const normalizarTexto = (s?: string) =>
        decodeHtmlEntities(s || '')
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '');

      const tokensQuery = normalizarTexto(filtroBusquedaListado)
        .trim()
        .split(/\s+/)
        .filter(Boolean);

      result = result.filter(p => {
        const comp = listaComprobantesGeneral.find(c => c.pagoId === p.id || (p.nroOperacion && c.nroOperacion === p.nroOperacion));
        const nombreMostrado = comp?.nombreCliente || p.clientesNombres || p.clienteNombre || '';
        const docMostrado = comp?.numeroDocumento || '';
        const numCompMostrado = comp?.numeroComprobante || '';
        const textoCombinado = [
          nombreMostrado,
          docMostrado,
          numCompMostrado,
          p.proyectoNombre || '',
          p.numeroLote ? `Lote ${p.numeroLote}` : '',
          p.nroOperacion || '',
          p.concepto || '',
        ].map(normalizarTexto).join(' ');

        const palabras = textoCombinado.split(/[\s,.;:()/\-_]+/).filter(Boolean);
        return tokensQuery.every(tq => palabras.some(pal => pal.startsWith(tq)));
      });
    }

    return result;
  }, [listaPagosGeneral, listaComprobantesGeneral, filtroFechaDesde, filtroFechaHasta, filtroTipoComprobante, filtroBusquedaListado]);

  // Calcula el precio del terreno, total de pagos realizados, monto acumulado y saldo restante para un pago/lote
  const obtenerResumenFinancieroLoteDePago = (pago: Pago) => {
    const norm = (s?: string) => (s || '').trim().toLowerCase().replace(/[^a-z0-9]/g, '');
    const pProjId = String(pago.proyectoId || '').trim();
    const pProjNom = norm(pago.proyectoNombre);
    const pLoteNum = norm(pago.numeroLote);
    const pMzNom = norm(pago.manzanaNombre);

    // Buscar precio del terreno en simulaciones o en lotes
    let precioTerreno = 0;
    const simMatch = listaSimulacionesGeneral.find(s => {
      if (pago.loteId && s.loteId && String(s.loteId) === String(pago.loteId)) return true;
      const matchNum = pLoteNum && norm(s.loteNumero) === pLoteNum;
      const matchProj = (pProjId && s.proyectoId && String(s.proyectoId) === pProjId) || (pProjNom && norm(s.proyectoTitulo) === pProjNom);
      const matchMz = !pMzNom || !s.manzana || norm(s.manzana) === pMzNom;
      return matchNum && matchProj && matchMz;
    });

    if (simMatch && Number(simMatch.precioLote) > 0) {
      precioTerreno = Number(simMatch.precioLote);
    }

    if (precioTerreno <= 0) {
      const todosLotes = [...listaLotesGeneral, ...lotesList];
      const loteMatch = todosLotes.find(l => {
        if (pago.loteId && String(l.id) === String(pago.loteId)) return true;
        const matchNum = pLoteNum && norm(l.numero) === pLoteNum;
        const matchProj = !pProjId || !l.proyectoId || String(l.proyectoId) === pProjId;
        const matchMz = !pMzNom || !l.nombreManzana || norm(l.nombreManzana) === pMzNom;
        return matchNum && matchProj && matchMz;
      });
      if (loteMatch && Number(loteMatch.precio) > 0) {
        precioTerreno = Number(loteMatch.precio);
      }
    }

    // Buscar todos los pagos realizados en ese mismo lote
    const pagosDelMismoLote = listaPagosGeneral.filter(item => {
      if ((item as any).activo === false || (item as any).esHistorico) return false;
      if (pago.loteId && item.loteId && String(item.loteId) === String(pago.loteId)) return true;
      const matchNum = pLoteNum && norm(item.numeroLote) === pLoteNum;
      const matchProj = (pProjId && item.proyectoId && String(item.proyectoId) === pProjId) || (pProjNom && norm(item.proyectoNombre) === pProjNom);
      const matchMz = !pMzNom || !item.manzanaNombre || norm(item.manzanaNombre) === pMzNom;
      return matchNum && matchProj && matchMz;
    });

    const totalPagosLote = pagosDelMismoLote.length > 0 ? pagosDelMismoLote.length : 1;
    const montoAcumuladoLote = pagosDelMismoLote.length > 0
      ? pagosDelMismoLote.reduce((acc, item) => acc + (Number(item.monto) || 0), 0)
      : (Number(pago.monto) || 0);

    if (precioTerreno <= 0) {
      const pagoSep = pagosDelMismoLote.find(item => (item.concepto || '').toLowerCase().includes('10%'));
      if (pagoSep && Number(pagoSep.monto) > 0) {
        precioTerreno = Number(pagoSep.monto) * 10;
      }
    }

    const saldoRestanteLote = Math.max(0, precioTerreno - montoAcumuladoLote);
    return {
      precioTerreno,
      totalPagosLote,
      montoAcumuladoLote,
      saldoRestanteLote,
    };
  };

  const resumenTerrenosListado = useMemo(() => {
    const norm = (s?: string) => (s || '').trim().toLowerCase().replace(/[^a-z0-9]/g, '');
    const lotesVistos = new Map<string, { precioTerreno: number; montoAcumuladoLote: number; saldoRestanteLote: number }>();

    listaPagosFiltrada.forEach(p => {
      const key = `${norm(p.proyectoId || p.proyectoNombre)}__${norm(p.manzanaNombre)}__${norm(p.numeroLote || p.id)}`;
      if (!lotesVistos.has(key)) {
        const info = obtenerResumenFinancieroLoteDePago(p);
        lotesVistos.set(key, {
          precioTerreno: info.precioTerreno,
          montoAcumuladoLote: info.montoAcumuladoLote,
          saldoRestanteLote: info.saldoRestanteLote,
        });
      }
    });

    let montoTotalTerrenos = 0;
    let saldoRestanteTotal = 0;
    lotesVistos.forEach(val => {
      montoTotalTerrenos += val.precioTerreno;
      saldoRestanteTotal += val.saldoRestanteLote;
    });

    return {
      cantidadLotes: lotesVistos.size,
      montoTotalTerrenos,
      saldoRestanteTotal,
    };
  }, [listaPagosFiltrada, listaSimulacionesGeneral, listaLotesGeneral, lotesList, listaPagosGeneral]);

  const totalRecaudadoListado = useMemo(() => {
    return listaPagosFiltrada.reduce((acc, p) => acc + (Number(p.monto) || 0), 0);
  }, [listaPagosFiltrada]);

  const totalBoletasListado = useMemo(() => {
    return listaPagosFiltrada.filter(p => {
      const c = listaComprobantesGeneral.find(comp => comp.pagoId === p.id);
      return !c || c.tipoComprobante === 'Boleta';
    }).length;
  }, [listaPagosFiltrada, listaComprobantesGeneral]);

  const totalFacturasListado = useMemo(() => {
    return listaPagosFiltrada.filter(p => {
      const c = listaComprobantesGeneral.find(comp => comp.pagoId === p.id);
      return c?.tipoComprobante === 'Factura';
    }).length;
  }, [listaPagosFiltrada, listaComprobantesGeneral]);

  const handleSave = async (emitirRecibo: boolean = false) => {
    if (esLoteBloqueadoPorClienteDiferente) {
      triggerAlert(
        'Lote Bloqueado',
        `Este lote ya fue vendido o separado a nombre del cliente "${titularLoteInfo?.nombres}". No se pueden registrar pagos ni operaciones para un cliente diferente.`,
        'error'
      );
      return;
    }

    const hasClients = selectedClients.length > 0 || !!selectedClientData;
    if (!hasClients) {
      triggerAlert('Cliente Requerido', 'Debe seleccionar al menos un cliente o propietario para registrar el pago.', 'error');
      return;
    }

    if (!selectedAsesorData || !asesorName.trim()) {
      triggerAlert('Asesor Requerido', 'Debe seleccionar un asesor responsable de la operación.', 'error');
      return;
    }

    if (!selectedProjectId) {
      triggerAlert('Proyecto Requerido', 'Debe seleccionar el proyecto del inmueble.', 'error');
      return;
    }

    if (seccionOperacion === 'cuotas') {
      if (!simulacionLote?.cronogramaJson && cuotasAnalizadas.length === 0) {
        triggerAlert('Cronograma Requerido', 'Genere o guarde un cronograma para este lote antes de registrar pagos de cuotas.', 'error');
        return;
      }
      // Si hay cronograma activo pero la simulación formal no estaba registrada en BD, auto-guardarla
      if (!simulacionLote?.cronogramaJson && cuotasAnalizadas.length > 0 && selectedProjectId && lotNumber) {
        try {
          const cronoArray = generarCronogramaArray();
          const primaryClient = selectedClients[0] || selectedClientData;
          const dto = {
            codigo: `CRON-${Date.now().toString().slice(-6)}`,
            proyectoId: selectedProjectId,
            proyectoTitulo: selectedProjectTitle,
            asesorId: asesorId || undefined,
            asesorNombre: asesorName || undefined,
            loteId: selectedLoteId || undefined,
            manzana: selectedManzanaNombre || undefined,
            loteNumero: lotNumber.trim(),
            clienteNombre: primaryClient?.nombre || clientName,
            clienteDocumento: (primaryClient as any)?.dni || (selectedClientData as any)?.dni || undefined,
            precioLote: precioLote,
            cuotaInicial: totalSeparacionPrevia > 0 ? totalSeparacionPrevia : meta10Porciento,
            montoAFinanciar: saldoAFinanciar,
            numeroCuotas: numCuotasVal,
            cuotaPeriodica: cuotaMensualEstimada,
            tasaInteresAnual: parseFloat(tasaInteresCronograma) || 0,
            fechaPagoCuota: fechaInicioCronograma,
            cronogramaJson: JSON.stringify(cronoArray),
          };
          const resSave = await api.guardarSimulacion(dto as any);
          if (resSave && resSave.success && resSave.data) {
            setSimulacionLote(resSave.data);
          }
        } catch (eAuto) {
          console.warn('Error auto-guardando simulación al pagar cuota:', eAuto);
        }
      }
    }

    if (!selectedManzanaNombre.trim()) {
      triggerAlert('Manzana Requerida', 'Debe seleccionar la manzana del lote.', 'error');
      return;
    }

    if (!lotNumber.trim()) {
      triggerAlert('Lote Requerido', 'Debe seleccionar o ingresar el número de lote.', 'error');
      return;
    }

    const montoRaw = seccionOperacion === 'separacion' ? montoSeparacion : montoCuota;
    if (!montoRaw.trim()) {
      triggerAlert(
        'Monto Requerido',
        seccionOperacion === 'separacion' ? 'Ingrese el monto de la separación del lote.' : 'Ingrese el monto de la cuota a cobrar.',
        'error'
      );
      return;
    }

    const parsedAmount = parseFloat(montoRaw);
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      triggerAlert('Monto Inválido', 'El monto debe ser un número válido mayor a 0.', 'error');
      return;
    }

    if (seccionOperacion === 'separacion') {
      if (meta10YaAlcanzada) {
        triggerAlert(
          'Separación Bloqueada (10% Alcanzado)',
          'El lote ya alcanzó o superó el 10% del valor del lote. El monto de separación debe ser 0.00 y ya no se permite más separación. Debe registrar las operaciones en "3. Pago de cuotas".',
          'error'
        );
        return;
      }
      if (parsedAmount > diferenciaPara10 + 0.01) {
        triggerAlert(
          'Monto Excede el 10%',
          `El monto máximo de separación permitido para este lote es S/ ${formatearMontoSeguro(diferenciaPara10)} para no exceder el 10% de su valor. Por favor ajuste el monto o pase a "3. Pago de cuotas".`,
          'error'
        );
        return;
      }
    }

    const conceptoFinal = seccionOperacion === 'separacion'
      ? (cumple10Porciento ? `Separación (10% Alcanzado - En Financiamiento)` : `Separación (${diasVigenciaSeparacion} días)`)
      : (cuotasMultiplesSeleccionadas.length > 1
        ? `Amortización Múltiple (${cuotasMultiplesSeleccionadas.map(n => {
          const d = distribucionAmortizacion[n];
          const m = (d?.montoAplicado !== undefined && d.montoAplicado > 0)
            ? d.montoAplicado
            : (cuotasAnalizadas.find(c => c.numCuota === n)?.monto || (parsedAmount / (cuotasMultiplesSeleccionadas.length || 1)));
          return d?.esParcial
            ? `Cuota ${String(n).padStart(2, '0')} [Parcial S/ ${formatearMontoSeguro(m)}]`
            : `Cuota ${String(n).padStart(2, '0')}: S/ ${formatearMontoSeguro(m)}`;
        }).join(', ')})`
        : (tipoCuotaSeleccionada === 'Otro'
          ? (otraCuotaTexto.trim() || 'Cuota Personalizada')
          : (distribucionAmortizacion[cuotasMultiplesSeleccionadas[0]]?.esParcial
            ? `${tipoCuotaSeleccionada || `Cuota ${cuotasMultiplesSeleccionadas[0] || 1}`} [Parcial S/ ${formatearMontoSeguro(distribucionAmortizacion[cuotasMultiplesSeleccionadas[0]]?.montoAplicado)}]`
            : `${tipoCuotaSeleccionada || `Cuota ${cuotasMultiplesSeleccionadas[0] || 1}`}: S/ ${formatearMontoSeguro(parsedAmount)}`)));

    const estadoLoteFinal = seccionOperacion === 'separacion'
      ? (cumple10Porciento ? 'En Financiamiento' : 'Reservado')
      : nuevoEstadoLote;

    const primaryClient = selectedClients[0] || selectedClientData;
    if (!primaryClient) {
      triggerAlert('Cliente Requerido', 'Seleccione un cliente antes de registrar el pago.', 'error');
      return;
    }

    // Al hacer clic en "Procesar pago", abrir directamente el módulo de Emisión de Comprobante (Boleta o Factura)
    abrirModalEmisionComprobante(conceptoFinal);
  };

  // ==========================================
  // AUXILIARES DE PRESENTACIÓN
  // ==========================================
  const coloresEstadoLote = (estado?: string) => {
    switch (estado) {
      case 'Disponible': return { bg: tokens.exitoSuave, color: tokens.exito };
      case 'Reservado': return { bg: tokens.advertenciaSuave, color: tokens.advertencia };
      case 'En Financiamiento': return { bg: tokens.infoSuave, color: tokens.info };
      default: return { bg: tokens.errorSuave, color: tokens.error };
    }
  };

  const abrirModalCliente = (slot: number) => {
    setActiveClientSlotIndex(slot);
    setSearchClientQuery('');
    setModalClientTab('buscar');
    setModalClienteVisible(true);
  };

  const handlePressTabSeparacion = () => {
    if (meta10YaAlcanzada) {
      triggerAlert(
        'Aviso: Meta del 10% Ya Alcanzada',
        'El lote ya cubrió o superó el 10% de su valor en separación/adelantos (S/ ' + (totalSeparacionPrevia > 0 ? formatearMontoSeguro(totalSeparacionPrevia) : formatearMontoSeguro(meta10Porciento)) + '). El monto sugerido de separación es S/ 0.00. Se recomienda continuar con "2. Cronograma de Pagos" o "3. Pago de Cuotas", pero puede ingresar a Separación para verificar los datos de reserva.',
        'info',
        true,
        'CONTINUAR EN SEPARACIÓN',
        'IR A CRONOGRAMA',
        undefined,
        '¿Desea revisar la sección de Separación?',
        () => {
          setSeccionOperacion('separacion');
          setConcept('Separación');
          setNuevoEstadoLote('En Financiamiento');
        },
        () => {
          setSeccionOperacion('cronograma');
          setNuevoEstadoLote('En Financiamiento');
        }
      );
      setSeccionOperacion('separacion');
      setConcept('Separación');
      setNuevoEstadoLote('En Financiamiento');
      return;
    }
    setSeccionOperacion('separacion');
    setConcept(cumple10Porciento ? 'Separación (10% Alcanzado - En Financiamiento)' : 'Separación');
    setNuevoEstadoLote(cumple10Porciento ? 'En Financiamiento' : 'Reservado');
  };

  const handlePressTabCronograma = () => {
    setSeccionOperacion('cronograma');
    setNuevoEstadoLote('En Financiamiento');
  };

  const handlePressTabCuotas = () => {
    setSeccionOperacion('cuotas');
    if (concept.includes('Separación')) {
      setConcept(tipoCuotaSeleccionada || 'Cuota 01');
    }
    setNuevoEstadoLote('En Financiamiento');
    if (cuotasMultiplesSeleccionadas.length === 0 && cuotasPendientes.length > 0) {
      const first = cuotasPendientes[0];
      setCuotasMultiplesSeleccionadas([first.numCuota]);
      setMontoCuota(formatearMontoSeguro(first.monto));
      setTipoCuotaSeleccionada(first.concepto);
    }
  };

  // Cuando se activa la pestaña de cuotas, si no hay ninguna cuota seleccionada, preseleccionar la primera pendiente
  useEffect(() => {
    if (seccionOperacion === 'cuotas' && cuotasPendientes.length > 0 && cuotasMultiplesSeleccionadas.length === 0) {
      const first = cuotasPendientes[0];
      setCuotasMultiplesSeleccionadas([first.numCuota]);
      setMontoCuota(formatearMontoSeguro(first.monto));
      setTipoCuotaSeleccionada(first.concepto);
    }
  }, [seccionOperacion, cuotasPendientes.length]);

  const renderTabOperacion = (
    id: SeccionOperacion,
    label: string,
    onPress: () => void,
    opciones?: { ultimo?: boolean; bloqueado?: boolean }
  ) => {
    const activo = seccionOperacion === id;
    const resaltado = hoveredTab === id || focusedTab === id;
    return (
      <TouchableOpacity
        style={[
          styles.operacionSegmentedTab,
          !opciones?.ultimo && { borderRightColor: tokens.borde },
          opciones?.ultimo && styles.operacionSegmentedTabLast,
          activo
            ? { backgroundColor: tokens.primario, borderBottomColor: tokens.primarioHover }
            : resaltado
              ? { backgroundColor: tokens.primarioSuave, borderBottomColor: tokens.primario }
              : { backgroundColor: tokens.superficieSuave, borderBottomColor: 'transparent' }
        ]}
        {...({
          onMouseEnter: () => setHoveredTab(id),
          onMouseLeave: () => setHoveredTab(null),
          onFocus: () => setFocusedTab(id),
          onBlur: () => setFocusedTab(null),
        } as any)}
        onPress={onPress}
        activeOpacity={0.8}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
          <Text
            style={[
              styles.operacionSegmentedTabText,
              activo
                ? { color: tokens.textoSobrePrimario, fontWeight: '700' }
                : resaltado
                  ? { color: tokens.primario, fontWeight: '700' }
                  : { color: tokens.textoSuave }
            ]}
            numberOfLines={1}
          >
            {label}
          </Text>
          {opciones?.bloqueado && (
            <Lock size={11} color={activo ? tokens.textoSobrePrimario : tokens.textoSuave} />
          )}
        </View>
      </TouchableOpacity>
    );
  };

  const estadoLoteColores = coloresEstadoLote(selectedLoteData?.estado);
  const montoSepNumero = parseFloat(montoSeparacion);
  const faltaPara10 = Math.max(0, meta10Porciento - totalSeparacionProyectada);

  const renderControlesPago = () => (
    <>
      <View style={styles.segmentedMediosPagoCompact}>
        {MEDIOS_PAGO.map((m) => (
          <TouchableOpacity
            key={m.val}
            style={[
              styles.btnMedioPagoCompact,
              paymentMethod === m.val && styles.btnMedioPagoCompactActive
            ]}
            onPress={() => setPaymentMethod(m.val)}
            activeOpacity={0.75}
          >
            <Text style={[
              styles.btnMedioPagoCompactText,
              paymentMethod === m.val && styles.btnMedioPagoCompactTextActive
            ]}>
              {m.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <TextInput
        style={styles.inputBarraOp}
        placeholder="N° operación"
        value={voucherOperacion}
        onChangeText={setVoucherOperacion}
      />

      <TextInput
        style={styles.inputBarraObs}
        placeholder="Observaciones..."
        value={observacionesPago}
        onChangeText={setObservacionesPago}
      />
    </>
  );

  const renderVistaListado = () => (
    <View style={{ flex: 1, backgroundColor: tokens.fondo }}>
      {/* Cabecera del Listado con Filtros y Botón Nuevo */}
      <View style={{
        padding: 16,
        backgroundColor: tokens.superficie,
        borderBottomWidth: 1,
        borderBottomColor: tokens.borde,
        gap: 12
      }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View style={{ width: 36, height: 36, borderRadius: 8, backgroundColor: tokens.primarioSuave, alignItems: 'center', justifyContent: 'center' }}>
              <Receipt size={20} color={tokens.primario} />
            </View>
            <View>
              <Text style={{ fontSize: 16, fontWeight: '800', color: tokens.texto }}>
                Gestión de Ingresos / Ventas
              </Text>
              <Text style={{ fontSize: 11, color: tokens.textoSuave }}>
                Listado histórico de cobranzas, separaciones, cuotas y comprobantes emitidos
              </Text>
            </View>
          </View>

          <TouchableOpacity
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 8,
              backgroundColor: tokens.primario,
              paddingHorizontal: 16,
              paddingVertical: 10,
              borderRadius: 8,
              shadowColor: '#000',
              shadowOpacity: 0.15,
              shadowRadius: 4,
              elevation: 2
            }}
            onPress={handleNuevoIngresoVenta}
            activeOpacity={0.85}
          >
            <Plus size={16} color={tokens.textoSobrePrimario} />
            <Text style={{ fontSize: 13, fontWeight: '800', color: tokens.textoSobrePrimario }}>
              + Nuevo Ingreso / Venta
            </Text>
          </TouchableOpacity>
        </View>

        {/* Barra de Filtros: Fechas con ControlFecha (dd/mm/yyyy), Tipo de Comprobante y Buscador */}
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', flexWrap: 'wrap', gap: 12, paddingTop: 4 }}>
          {/* Fecha Desde */}
          <View style={{ width: 175 }}>
            <ControlFecha
              label="Desde (dd/mm/yyyy):"
              value={filtroFechaDesde}
              onChangeText={setFiltroFechaDesde}
              placeholder="dd/mm/yyyy"
            />
          </View>

          {/* Fecha Hasta */}
          <View style={{ width: 175 }}>
            <ControlFecha
              label="Hasta (dd/mm/yyyy):"
              value={filtroFechaHasta}
              onChangeText={setFiltroFechaHasta}
              placeholder="dd/mm/yyyy"
            />
          </View>

          {/* Tipo de Comprobante Filter */}
          <View style={{ width: 220 }}>
            <Text style={{ fontSize: 11, fontWeight: '700', color: tokens.textoSuave, marginBottom: 4 }}>
              Comprobante:
            </Text>
            <View style={{ flexDirection: 'row', backgroundColor: tokens.superficieSuave, borderRadius: 6, borderWidth: 1, borderColor: tokens.borde, overflow: 'hidden' }}>
              {(['todos', 'boletas', 'facturas'] as const).map(tipo => (
                <TouchableOpacity
                  key={tipo}
                  style={{
                    flex: 1,
                    paddingVertical: 8,
                    alignItems: 'center',
                    backgroundColor: filtroTipoComprobante === tipo ? tokens.primario : 'transparent'
                  }}
                  onPress={() => setFiltroTipoComprobante(tipo)}
                >
                  <Text style={{
                    fontSize: 11,
                    fontWeight: '700',
                    color: filtroTipoComprobante === tipo ? tokens.textoSobrePrimario : tokens.textoSuave,
                    textTransform: 'capitalize'
                  }}>
                    {tipo}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Buscador de texto */}
          <View style={{ flex: 1, minWidth: 200 }}>
            <Text style={{ fontSize: 11, fontWeight: '700', color: tokens.textoSuave, marginBottom: 4 }}>
              Buscar por cliente, proyecto, lote u operación:
            </Text>
            <View style={{
              flexDirection: 'row',
              alignItems: 'center',
              backgroundColor: tokens.superficieSuave,
              borderWidth: 1,
              borderColor: tokens.borde,
              borderRadius: 6,
              paddingHorizontal: 10,
              height: 38
            }}>
              <Search size={14} color={tokens.textoSuave} style={{ marginRight: 6 }} />
              <TextInput
                style={{ flex: 1, fontSize: 12, color: tokens.texto, outlineStyle: 'none' as any }}
                placeholder="Nombre, DNI, RUC, lote, etc..."
                placeholderTextColor={tokens.textoSuave}
                value={filtroBusquedaListado}
                onChangeText={setFiltroBusquedaListado}
              />
              {filtroBusquedaListado ? (
                <TouchableOpacity onPress={() => setFiltroBusquedaListado('')}>
                  <X size={14} color={tokens.textoSuave} />
                </TouchableOpacity>
              ) : null}
            </View>
          </View>

          {/* Botón buscar con lupa */}
          <TouchableOpacity
            style={{
              height: 38,
              paddingHorizontal: 12,
              borderRadius: 6,
              borderWidth: 1,
              borderColor: tokens.borde,
              backgroundColor: tokens.superficieSuave,
              alignItems: 'center',
              justifyContent: 'center'
            }}
            onPress={() => cargarListadoPagosYComprobantes()}
          >
            <Search size={16} color={tokens.primario} />
          </TouchableOpacity>
        </View>

        {/* Tarjetas KPI de Resumen */}
        <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap', marginTop: 4 }}>
          <View style={{
            flex: 1,
            minWidth: 145,
            backgroundColor: tokens.superficieSuave,
            padding: 10,
            borderRadius: 8,
            borderLeftWidth: 3,
            borderLeftColor: tokens.info
          }}>
            <Text style={{ fontSize: 10.5, color: tokens.textoSuave, fontWeight: '700' }}>TOTAL DE PAGOS</Text>
            <Text style={{ fontSize: 16, fontWeight: '800', color: tokens.info, marginTop: 2 }}>
              {listaPagosFiltrada.length} {listaPagosFiltrada.length === 1 ? 'pago' : 'pagos'}
            </Text>
            <Text style={{ fontSize: 10, color: tokens.textoSuave, marginTop: 2 }}>
              {totalBoletasListado} Boletas (B) · {totalFacturasListado} Facturas (F)
            </Text>
          </View>

          <View style={{
            flex: 1,
            minWidth: 155,
            backgroundColor: tokens.superficieSuave,
            padding: 10,
            borderRadius: 8,
            borderLeftWidth: 3,
            borderLeftColor: tokens.exito
          }}>
            <Text style={{ fontSize: 10.5, color: tokens.textoSuave, fontWeight: '700' }}>MONTO ACUMULADO PAGADO</Text>
            <Text style={{ fontSize: 16, fontWeight: '800', color: tokens.exito, marginTop: 2 }}>
              S/ {formatoSoles(totalRecaudadoListado)}
            </Text>
            <Text style={{ fontSize: 10, color: tokens.textoSuave, marginTop: 2 }}>
              Total abonado por el cliente
            </Text>
          </View>

          <View style={{
            flex: 1,
            minWidth: 150,
            backgroundColor: tokens.superficieSuave,
            padding: 10,
            borderRadius: 8,
            borderLeftWidth: 3,
            borderLeftColor: tokens.primario
          }}>
            <Text style={{ fontSize: 10.5, color: tokens.textoSuave, fontWeight: '700' }}>MONTO DEL TERRENO</Text>
            <Text style={{ fontSize: 16, fontWeight: '800', color: tokens.primario, marginTop: 2 }}>
              S/ {formatoSoles(resumenTerrenosListado.montoTotalTerrenos)}
            </Text>
            <Text style={{ fontSize: 10, color: tokens.textoSuave, marginTop: 2 }}>
              {resumenTerrenosListado.cantidadLotes} {resumenTerrenosListado.cantidadLotes === 1 ? 'terreno / lote' : 'terrenos / lotes'}
            </Text>
          </View>

          <View style={{
            flex: 1,
            minWidth: 150,
            backgroundColor: tokens.superficieSuave,
            padding: 10,
            borderRadius: 8,
            borderLeftWidth: 3,
            borderLeftColor: tokens.advertencia
          }}>
            <Text style={{ fontSize: 10.5, color: tokens.textoSuave, fontWeight: '700' }}>LO QUE RESTA POR PAGAR</Text>
            <Text style={{ fontSize: 16, fontWeight: '800', color: tokens.advertencia, marginTop: 2 }}>
              S/ {formatoSoles(resumenTerrenosListado.saldoRestanteTotal)}
            </Text>
            <Text style={{ fontSize: 10, color: tokens.textoSuave, marginTop: 2 }}>
              Saldo restante del terreno
            </Text>
          </View>
        </View>
      </View>

      {/* Lista de Registros con Scroll */}
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: 16, gap: 10, paddingBottom: 40 }}
      >
        {cargandoListado ? (
          <View style={{ paddingVertical: 40, alignItems: 'center', justifyContent: 'center', gap: 10 }}>
            <ActivityIndicator size="large" color={tokens.primario} />
            <Text style={{ fontSize: 13, color: tokens.textoSuave }}>Cargando ingresos y comprobantes...</Text>
          </View>
        ) : listaPagosFiltrada.length === 0 ? (
          <View style={{
            padding: 30,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: tokens.superficie,
            borderRadius: 10,
            borderWidth: 1,
            borderColor: tokens.borde,
            marginTop: 20
          }}>
            <Receipt size={40} color={tokens.textoSuave} style={{ marginBottom: 10 }} />
            <Text style={{ fontSize: 15, fontWeight: '800', color: tokens.texto }}>
              No se encontraron ingresos / ventas
            </Text>
            <Text style={{ fontSize: 12, color: tokens.textoSuave, textAlign: 'center', marginTop: 4, maxWidth: 360 }}>
              No hay transacciones registradas dentro del rango de fechas seleccionado o con los filtros aplicados.
            </Text>
            <TouchableOpacity
              style={{
                marginTop: 16,
                backgroundColor: tokens.primario,
                paddingHorizontal: 16,
                paddingVertical: 10,
                borderRadius: 8,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 6
              }}
              onPress={handleNuevoIngresoVenta}
            >
              <Plus size={15} color={tokens.textoSobrePrimario} />
              <Text style={{ fontSize: 12.5, fontWeight: '800', color: tokens.textoSobrePrimario }}>
                Registrar primer cobro / venta
              </Text>
            </TouchableOpacity>
          </View>
        ) : (
          listaPagosFiltrada.map((pago, idx) => {
            const comp = listaComprobantesGeneral.find(c => c.pagoId === pago.id || (pago.nroOperacion && c.nroOperacion === pago.nroOperacion));
            const esFactura = comp?.tipoComprobante === 'Factura';
            const numCompVisual = comp?.numeroComprobante || (pago.numeroRecibo ? `B001-${String(pago.numeroRecibo).padStart(8, '0')}` : `REC-${pago.id.slice(-6).toUpperCase()}`);
            const resumenLoteItem = obtenerResumenFinancieroLoteDePago(pago);
            const mzLabel = pago.manzanaNombre
              ? (String(pago.manzanaNombre).trim().toLowerCase().startsWith('mz') ? pago.manzanaNombre : `Mz. ${pago.manzanaNombre}`)
              : '';
            let fPago = 'Reciente';
            if (pago.fechaPago) {
              const d = new Date(pago.fechaPago);
              if (!isNaN(d.getTime())) {
                fPago = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
              }
            }

            return (
              <View
                key={pago.id || idx}
                style={{
                  backgroundColor: tokens.superficie,
                  borderRadius: 10,
                  borderWidth: 1,
                  borderColor: tokens.borde,
                  padding: 14,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 12,
                  shadowColor: '#000',
                  shadowOpacity: 0.04,
                  shadowRadius: 3,
                  elevation: 1
                }}
              >
                {/* Columna Izquierda: Información del Pago */}
                <View style={{ flex: 1, minWidth: isMobile ? 0 : 260, width: isMobile ? '100%' : undefined, gap: 4 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <View style={{
                      paddingHorizontal: 8,
                      paddingVertical: 3,
                      borderRadius: 4,
                      backgroundColor: esFactura ? tokens.advertenciaSuave : tokens.primarioSuave
                    }}>
                      <Text style={{
                        fontSize: 11,
                        fontWeight: '800',
                        color: esFactura ? tokens.advertencia : tokens.primario
                      }}>
                        {esFactura ? 'FACTURA' : 'BOLETA'} {numCompVisual}
                      </Text>
                    </View>

                    <Text style={{ fontSize: 11, color: tokens.textoSuave }}>
                      📅 {fPago}
                    </Text>

                    <View style={{
                      paddingHorizontal: 6,
                      paddingVertical: 2,
                      borderRadius: 4,
                      backgroundColor: tokens.superficieSuave,
                      borderWidth: 1,
                      borderColor: tokens.borde
                    }}>
                      <Text style={{ fontSize: 10.5, color: tokens.textoSuave, fontWeight: '600' }}>
                        {pago.metodoPago || 'Efectivo'} {pago.nroOperacion ? `• ${pago.nroOperacion}` : ''}
                      </Text>
                    </View>
                  </View>

                  {/* Cliente y Concepto */}
                  <Text style={{ fontSize: 13.5, fontWeight: '800', color: tokens.texto, marginTop: 2 }}>
                    {decodeHtmlEntities(comp?.nombreCliente || pago.clientesNombres || pago.clienteNombre || 'Cliente no especificado')}
                    {comp?.numeroDocumento ? ` (${comp.tipoDocumento || (esFactura ? 'RUC' : 'DNI')}: ${comp.numeroDocumento})` : ''}
                  </Text>

                  <Text style={{ fontSize: 11.5, color: tokens.textoSuave }}>
                    {decodeHtmlEntities(pago.concepto || 'Ingreso / Venta')}
                    {pago.proyectoNombre ? ` • ${pago.proyectoNombre}` : ''}
                    {mzLabel ? ` • ${mzLabel}` : ''}
                    {pago.numeroLote ? ` • Lote ${pago.numeroLote}` : ''}
                  </Text>

                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
                    <View style={{ paddingHorizontal: 8, paddingVertical: 3, borderRadius: 4, backgroundColor: tokens.superficieSuave, borderWidth: 1, borderColor: tokens.borde }}>
                      <Text style={{ fontSize: 10.5, color: tokens.textoSuave }}>
                        Pagos realizados: <Text style={{ fontWeight: '800', color: tokens.info }}>{resumenLoteItem.totalPagosLote}</Text>
                      </Text>
                    </View>
                    <View style={{ paddingHorizontal: 8, paddingVertical: 3, borderRadius: 4, backgroundColor: tokens.superficieSuave, borderWidth: 1, borderColor: tokens.borde }}>
                      <Text style={{ fontSize: 10.5, color: tokens.textoSuave }}>
                        Monto terreno: <Text style={{ fontWeight: '800', color: tokens.texto }}>S/ {formatoSoles(resumenLoteItem.precioTerreno)}</Text>
                      </Text>
                    </View>
                    <View style={{ paddingHorizontal: 8, paddingVertical: 3, borderRadius: 4, backgroundColor: tokens.superficieSuave, borderWidth: 1, borderColor: tokens.borde }}>
                      <Text style={{ fontSize: 10.5, color: tokens.textoSuave }}>
                        Acumulado pagado: <Text style={{ fontWeight: '800', color: tokens.exito }}>S/ {formatoSoles(resumenLoteItem.montoAcumuladoLote)}</Text>
                      </Text>
                    </View>
                    <View style={{ paddingHorizontal: 8, paddingVertical: 3, borderRadius: 4, backgroundColor: tokens.superficieSuave, borderWidth: 1, borderColor: tokens.borde }}>
                      <Text style={{ fontSize: 10.5, color: tokens.textoSuave }}>
                        Resta por pagar: <Text style={{ fontWeight: '800', color: tokens.advertencia }}>S/ {formatoSoles(resumenLoteItem.saldoRestanteLote)}</Text>
                      </Text>
                    </View>
                  </View>
                </View>

                {/* Columna Central: Monto y Desglose */}
                <View style={{ alignItems: 'flex-end', minWidth: 130 }}>
                  <Text style={{ fontSize: 16, fontWeight: '800', color: tokens.primario }}>
                    S/ {formatoSoles(Number(pago.monto || 0))}
                  </Text>
                  {comp && (
                    <Text style={{ fontSize: 10, color: tokens.textoSuave }}>
                      {comp.ventaAfectaIgv !== false && Number(comp.igv || 0) > 0
                        ? `Base: S/ ${formatearMontoSeguro(comp.subtotal)} | IGV: S/ ${formatearMontoSeguro(comp.igv)}`
                        : `Subtotal: S/ ${formatearMontoSeguro(pago.monto)} | Inafecto`}
                    </Text>
                  )}
                  {pago.asesorNombre && (
                    <Text style={{ fontSize: 10, color: tokens.textoSuave, marginTop: 2 }}>
                      Asesor: {decodeHtmlEntities(pago.asesorNombre)}
                    </Text>
                  )}
                </View>

                {/* Columna Derecha: Botones Modificar y Ver Comprobante */}
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <TouchableOpacity
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 5,
                      paddingHorizontal: 12,
                      paddingVertical: 8,
                      borderRadius: 6,
                      backgroundColor: tokens.primarioSuave,
                      borderWidth: 1,
                      borderColor: tokens.primario
                    }}
                    onPress={() => handleEditarPago(pago)}
                    activeOpacity={0.8}
                  >
                    <Edit3 size={13} color={tokens.primario} />
                    <Text style={{ fontSize: 12, fontWeight: '700', color: tokens.primario }}>
                      Modificar
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 5,
                      paddingHorizontal: 12,
                      paddingVertical: 8,
                      borderRadius: 6,
                      backgroundColor: tokens.superficieSuave,
                      borderWidth: 1,
                      borderColor: tokens.borde
                    }}
                    onPress={() => handleVerComprobante(pago)}
                    activeOpacity={0.8}
                  >
                    <Eye size={13} color={tokens.texto} />
                    <Text style={{ fontSize: 12, fontWeight: '600', color: tokens.texto }}>
                      Comprobante
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          })
        )}
      </ScrollView>
    </View>
  );

  return (
    <View style={[styles.container, { backgroundColor: tokens.fondo }]}>
      <CustomModal
        visible={alertVisible}
        title={alertTitle}
        message={alertMessage}
        details={alertDetails}
        question={alertQuestion}
        type={alertType}
        showCancel={showCancel}
        confirmText={confirmText}
        cancelText={cancelText}
        onConfirm={() => {
          setAlertVisible(false);
          if (onConfirmCallback) onConfirmCallback();
        }}
        onClose={() => {
          setAlertVisible(false);
          if (onCloseCallback) {
            onCloseCallback();
          }
        }}
      />

      {/* Cabecera fija (46 px) */}
      <View style={[styles.headerCompacto, { backgroundColor: tokens.superficie, borderBottomColor: tokens.borde }]}>
        <View style={styles.headerIzquierda}>
          {vistaActual === 'formulario' && (
            <>
              <TouchableOpacity
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 5,
                  paddingHorizontal: 10,
                  paddingVertical: 5,
                  borderRadius: 6,
                  backgroundColor: tokens.superficieSuave,
                  borderWidth: 1,
                  borderColor: tokens.borde,
                  marginRight: 6
                }}
                onPress={() => {
                  setVistaActual('listado');
                  cargarListadoPagosYComprobantes();
                }}
              >
                <ArrowLeft size={14} color={tokens.primario} />
                <Text style={{ fontSize: 11, fontWeight: '700', color: tokens.primario }}>
                  Volver al listado
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 5,
                  paddingHorizontal: 11,
                  paddingVertical: 5,
                  borderRadius: 6,
                  backgroundColor: tokens.primario,
                  marginRight: 8
                }}
                onPress={handleNuevoIngresoVenta}
                activeOpacity={0.85}
              >
                <Plus size={14} color={tokens.textoSobrePrimario} />
                <Text style={{ fontSize: 11, fontWeight: '700', color: tokens.textoSobrePrimario }}>
                  Nueva venta
                </Text>
              </TouchableOpacity>
            </>
          )}

          <View style={[styles.headerIconBox, { backgroundColor: tokens.primarioSuave }]}>
            <DollarSign size={16} color={tokens.primario} />
          </View>
          <Text style={[styles.headerTitleCompacto, { color: tokens.texto }]} numberOfLines={1}>
            {vistaActual === 'listado'
              ? 'Gestión de Ingresos / Ventas'
              : (pagoEnEdicionId ? 'Modificar Registro de Ingreso / Venta' : t('registroPago.title', 'Registro de Pagos e Ingresos'))}
          </Text>
        </View>

        <View style={styles.headerDerecha}>
          {vistaActual === 'listado' ? null : (
            <>
              {selectedLoteData?.estado && !isCompact && (
                <View style={[styles.headerEstadoBadge, { backgroundColor: estadoLoteColores.bg, borderColor: estadoLoteColores.color }]}>
                  <View style={[styles.dotPunto, { backgroundColor: estadoLoteColores.color }]} />
                  <Text style={[styles.headerEstadoText, { color: estadoLoteColores.color }]}>
                    {selectedLoteData.estado}
                  </Text>
                </View>
              )}

              {selectedLoteData && (
                <View style={[styles.headerLoteBadge, { backgroundColor: tokens.superficieSuave, borderColor: tokens.borde, maxWidth: isCompact ? 150 : Math.min(360, width * 0.32) }]}>
                  <MapPin size={12} color={tokens.primario} style={{ marginRight: 5, flexShrink: 0 }} />
                  <Text style={[styles.headerLoteBadgeText, { color: tokens.texto }]} numberOfLines={1}>
                    <Text>{isCompact ? `${selectedManzanaNombre} · ` : `${selectedProjectTitle} · ${selectedManzanaNombre} · `}</Text>
                    <Text style={{ fontWeight: '800', color: tokens.primario }}>Lote {lotNumber}</Text>
                  </Text>
                </View>
              )}
            </>
          )}
        </View>
      </View>

      {vistaActual === 'listado' ? (
        renderVistaListado()
      ) : (
        <>
          {errorCargaDatos ? (
            <View style={[styles.dataErrorBanner, { backgroundColor: tokens.advertenciaSuave, borderColor: tokens.advertencia }]}>
              <AlertTriangle size={15} color={tokens.advertencia} />
              <Text style={[styles.dataErrorText, { color: tokens.texto }]} numberOfLines={2}>
                {errorCargaDatos}
              </Text>
              <TouchableOpacity onPress={() => void cargarDatosIniciales()} style={styles.dataRetryButton}>
                <RefreshCw size={13} color={tokens.primario} />
                <Text style={{ color: tokens.primario, fontSize: 11, fontWeight: '700' }}>Reintentar</Text>
              </TouchableOpacity>
            </View>
          ) : null}

          {/* Segmented control para pantallas pequeñas (< 1024) */}
          {!isDesktop && (
            <View style={styles.movilTabsRow}>
              {([
                { id: 'clienteLote', label: 'Cliente y lote' },
                { id: 'operacion', label: 'Operación' },
                { id: 'pago', label: 'Pago' },
              ] as const).map((tab) => (
                <TouchableOpacity
                  key={tab.id}
                  style={[styles.movilTabBtn, pestaniaMovil === tab.id && styles.movilTabBtnActive]}
                  onPress={() => setPestaniaMovil(tab.id)}
                >
                  <Text style={[styles.movilTabBtnText, pestaniaMovil === tab.id && styles.movilTabBtnTextActive]}>
                    {tab.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          )}

          {/* Contenedor principal: 2 columnas (escritorio) o pestaña activa (pantallas pequeñas) */}
          <View style={[styles.bodyLayout, isMobile && { padding: 8, gap: 8 }, { backgroundColor: tokens.fondo }]}>
        {/* COLUMNA IZQUIERDA: 1. EXPEDIENTE & PARTICIPANTES */}
        {(isDesktop || pestaniaMovil === 'clienteLote') && (
          <View style={[styles.leftColCard, !isDesktop && styles.mobilePanelCard, isMobile && { minWidth: 0, width: '100%' }, { backgroundColor: tokens.superficie, borderColor: tokens.borde }]}>
            <View style={[styles.cardHeaderBar, { backgroundColor: tokens.superficieSuave, borderBottomColor: tokens.borde }]}>
              <View style={styles.rowCenter6}>
                <Users size={14} color={tokens.primario} />
                <Text style={[styles.cardHeaderTitle, { color: tokens.texto }]}>1. EXPEDIENTE & PARTICIPANTES</Text>
              </View>
              <TouchableOpacity
                style={[styles.btnOutlineSm, { backgroundColor: tokens.superficie, borderColor: tokens.borde }]}
                onPress={() => abrirModalCliente(-1)}
                activeOpacity={0.75}
              >
                <Plus size={13} color={tokens.primario} />
                <Text style={[styles.btnOutlineSmText, { color: tokens.primario, fontWeight: '700' }]}>Co-propietario</Text>
              </TouchableOpacity>
            </View>

            <ScrollView
              style={styles.internalScroll}
              contentContainerStyle={styles.internalScrollContent}
              showsVerticalScrollIndicator={true}
            >
              {/* Cliente(s) */}
              <View style={styles.formItemCompact}>
                <Text style={styles.compactLabel}>
                  {selectedClients.length > 1 ? `Cliente / Propietarios (${selectedClients.length}) *` : 'Cliente / Propietario *'}
                </Text>

                {selectedClients.length > 0 ? (
                  selectedClients.map((cli, index) => {
                    const isTitular = index === 0;
                    const dni = cli.dni || getDniForPerson(cli.id, cli.nombre || '');
                    return (
                      <View key={cli.id || index} style={[styles.personRowCompact, index > 0 && { marginTop: 6 }]}>
                        <View style={styles.avatarMiniNeutro}>
                          <User size={15} color={tokens.textoSuave} />
                        </View>
                        <View style={styles.personInfoCol}>
                          <View style={styles.rowCenter6}>
                            <Text style={styles.personNameText} numberOfLines={1}>
                              {cli.nombre || cli.name}
                            </Text>
                            <View style={styles.roleChipNeutro}>
                              <Text style={styles.roleChipNeutroText}>
                                {isTitular ? 'Titular' : `#${index + 1}`}
                              </Text>
                            </View>
                          </View>
                          <Text style={styles.personSubText} numberOfLines={1}>
                            {dni ? `DNI: ${dni}` : 'Documento no registrado'}{cli.telefono ? ` · Tel: ${cli.telefono}` : ''}
                          </Text>
                        </View>
                        <View style={styles.rowCenter4}>
                          <TouchableOpacity style={styles.btnMiniOutline} onPress={() => abrirModalCliente(index)}>
                            <Search size={12} color={tokens.textoSuave} />
                            <Text style={styles.btnMiniOutlineText}>{isTitular ? 'Buscar' : 'Cambiar'}</Text>
                          </TouchableOpacity>
                          {!isTitular && (
                            <TouchableOpacity style={styles.btnMiniDanger} onPress={() => handleRemoveClient(cli.id)}>
                              <Trash2 size={13} color={tokens.error} />
                            </TouchableOpacity>
                          )}
                        </View>
                      </View>
                    );
                  })
                ) : (
                  <TouchableOpacity style={styles.personRowCompact} onPress={() => abrirModalCliente(0)}>
                    <View style={styles.avatarMiniNeutro}>
                      <User size={15} color={tokens.textoSuave} />
                    </View>
                    <View style={styles.personInfoCol}>
                      <Text style={styles.placeholderText}>Seleccione un cliente...</Text>
                      <Text style={styles.personSubText}>Buscar por DNI o nombre</Text>
                    </View>
                    <View style={styles.btnMiniOutline}>
                      <Search size={12} color={tokens.textoSuave} />
                      <Text style={styles.btnMiniOutlineText}>Buscar</Text>
                    </View>
                  </TouchableOpacity>
                )}
              </View>

              {/* Asesor */}
              <View style={styles.formItemCompact}>
                <Text style={styles.compactLabel}>Asesor responsable *</Text>
                <TouchableOpacity
                  style={styles.personRowCompact}
                  onPress={() => {
                    setSearchAsesorQuery('');
                    setModalAsesorVisible(true);
                  }}
                >
                  <View style={styles.avatarMiniNeutro}>
                    <UserCheck size={15} color={tokens.textoSuave} />
                  </View>
                  <View style={styles.personInfoCol}>
                    <Text style={asesorName ? styles.personNameText : styles.placeholderText} numberOfLines={1}>
                      {asesorName || 'Seleccione un asesor...'}
                    </Text>
                    <Text style={styles.personSubText} numberOfLines={1}>
                      {selectedAsesorData
                        ? `${selectedAsesorData.dni ? `DNI: ${selectedAsesorData.dni}` : 'Documento no registrado'}${selectedAsesorData.telefono ? ' · Tel: ' + selectedAsesorData.telefono : ''}`
                        : 'Buscar por DNI o nombre'}
                    </Text>
                  </View>
                  <View style={styles.btnMiniOutline}>
                    <Search size={12} color={tokens.textoSuave} />
                    <Text style={styles.btnMiniOutlineText}>Buscar</Text>
                  </View>
                </TouchableOpacity>
              </View>

              {/* Ubicación del inmueble */}
              <View style={styles.formItemCompact}>
                <Text style={styles.compactLabel}>Proyecto *</Text>
                <TouchableOpacity style={styles.selectRow40} onPress={() => setModalProyectoVisible(true)}>
                  <Building2 size={16} color={tokens.textoSuave} style={{ marginRight: 8 }} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={styles.selectTitleText} numberOfLines={1}>
                      {selectedProjectTitle || 'Seleccionar proyecto...'}
                    </Text>
                    {selectedProjectId ? (
                      <Text style={styles.selectHintText} numberOfLines={1}>
                        {proyectosList.find(p => p.id === selectedProjectId)?.ubicacion || ''}
                      </Text>
                    ) : null}
                  </View>
                  <ChevronDown size={14} color={tokens.textoSuave} />
                </TouchableOpacity>
              </View>

              {/* Manzana y Lote (50 / 50) */}
              <View style={styles.rowTwoColsCompact}>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={styles.compactLabel}>Manzana *</Text>
                  <TouchableOpacity style={styles.selectRow40} onPress={() => setModalManzanaVisible(true)}>
                    <Layers size={15} color={tokens.textoSuave} style={{ marginRight: 6 }} />
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={styles.selectTitleText} numberOfLines={1}>
                        {selectedManzanaNombre || 'Elegir'}
                      </Text>
                    </View>
                    <ChevronDown size={14} color={tokens.textoSuave} />
                  </TouchableOpacity>
                </View>

                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={styles.compactLabel}>Lote *</Text>
                  <TouchableOpacity style={styles.selectRow40} onPress={() => setModalLoteVisible(true)}>
                    <Grid size={15} color={tokens.textoSuave} style={{ marginRight: 6 }} />
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={styles.selectTitleText} numberOfLines={1}>
                        {lotNumber ? `Lote ${lotNumber}` : 'Elegir'}
                      </Text>
                    </View>
                    <ChevronDown size={14} color={tokens.textoSuave} />
                  </TouchableOpacity>
                </View>
              </View>

              {/* Botón para Configurar y Emitir Comprobante (Boleta / Factura) */}
              <View style={{ marginTop: 10, padding: 10, borderRadius: 8, backgroundColor: tokens.superficieSuave, borderWidth: 1, borderColor: tokens.borde }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1, minWidth: 0 }}>
                    <View style={{ width: 34, height: 34, borderRadius: 6, backgroundColor: tokens.primarioSuave, alignItems: 'center', justifyContent: 'center' }}>
                      <Receipt size={17} color={tokens.primario} />
                    </View>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={{ fontSize: 12, fontWeight: '700', color: tokens.texto }}>
                        Comprobante de Pago
                      </Text>
                      <Text style={{ fontSize: 11, color: tokens.textoSuave }} numberOfLines={1}>
                        {compTipo === 'Factura' ? `Factura Electrónica (${compSerie || 'F001'})` : `Boleta de Venta (${compSerie || 'B001'})`}
                      </Text>
                    </View>
                  </View>
                  <TouchableOpacity
                    style={{
                      paddingHorizontal: 12,
                      paddingVertical: 7,
                      borderRadius: 6,
                      backgroundColor: tokens.primario,
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 6
                    }}
                    onPress={abrirModalEmisionComprobante}
                    activeOpacity={0.8}
                  >
                    <Receipt size={13} color={tokens.textoSobrePrimario} />
                    <Text style={{ fontSize: 11, fontWeight: '700', color: tokens.textoSobrePrimario }}>
                      Boleta / Factura
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              {/* Resumen del lote */}
              {selectedLoteData && (
                <View style={styles.resumenLoteBox}>
                  <Text style={styles.resumenLoteLinea1} numberOfLines={2}>
                    {selectedLoteData.area ? `${selectedLoteData.area} m²` : ''}
                    {selectedLoteData.area && selectedLoteData.precio ? '  ·  ' : ''}
                    {selectedLoteData.precio ? `Ref: S/ ${formatoSoles(Number(selectedLoteData.precio))}` : ''}
                  </Text>

                  <View style={styles.resumenChipsRow}>
                    <View style={styles.chipNeutroSm}>
                      <Text style={styles.chipNeutroSmText}>
                        Adelanto: S/ {formatoSoles(totalSeparacionPrevia)}
                      </Text>
                    </View>

                    {cuotasAnalizadas.length > 0 ? (
                      <>
                        <View style={styles.chipNeutroSm}>
                          <View style={[styles.dotPunto, { backgroundColor: tokens.exito }]} />
                          <Text style={styles.chipNeutroSmText}>
                            {cuotasPagadasCount > 0
                              ? `Pagadas ${cuotasPagadasCount}/${cuotasAnalizadas.length}`
                              : `${cuotasAnalizadas.length} cuotas (${periodicidadCronograma})`}
                          </Text>
                        </View>
                        {cuotasAtrasadasCount > 0 && (
                          <View style={[styles.chipNeutroSm, { backgroundColor: tokens.errorSuave, borderColor: tokens.error }]}>
                            <View style={[styles.dotPunto, { backgroundColor: tokens.error }]} />
                            <Text style={[styles.chipNeutroSmText, { color: tokens.error, fontWeight: '600' }]}>
                              Atrasadas {cuotasAtrasadasCount}
                            </Text>
                          </View>
                        )}
                      </>
                    ) : !isLoadingHistorialLote ? (
                      <Text style={styles.chipNeutroSmText}>Sin cronograma</Text>
                    ) : null}
                  </View>
                </View>
              )}

              {selectedLoteData && (
                <View style={styles.accionesLoteRow}>
                  <TouchableOpacity
                    style={styles.btnAccionLoteOutline}
                    onPress={() => {
                      setTabHistorialModal('cronograma');
                      setModalHistorialVisible(true);
                    }}
                    activeOpacity={0.75}
                  >
                    <CalendarClock size={13} color={tokens.primario} />
                    <Text style={styles.btnAccionLoteOutlineText} numberOfLines={1}>
                      Pagos y cuotas ({cuotasAnalizadas.length})
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.btnAccionLoteOutline, { borderColor: tokens.error }]}
                    onPress={handleDevolverADisponible}
                    activeOpacity={0.75}
                  >
                    <RefreshCw size={12} color={tokens.error} />
                    <Text style={[styles.btnAccionLoteOutlineText, { color: tokens.error }]} numberOfLines={1}>
                      Devolver a disponible
                    </Text>
                  </TouchableOpacity>
                </View>
              )}
            </ScrollView>
          </View>
        )}

        {/* COLUMNA DERECHA: 2. GESTIÓN DE LA OPERACIÓN & 3. HISTORIAL DE PAGOS DEL CLIENTE */}
        {(isDesktop || pestaniaMovil === 'operacion') && (
          <View style={[styles.rightColCard, !isDesktop && styles.mobilePanelCard, { backgroundColor: tokens.superficie, borderColor: tokens.borde }]}>
            <View style={[styles.cardHeaderBar, { backgroundColor: tokens.superficieSuave, borderBottomColor: tokens.borde, paddingVertical: 6 }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap', flex: 1 }}>
                <TouchableOpacity
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 6,
                    paddingHorizontal: 10,
                    paddingVertical: 5,
                    borderRadius: 6,
                    backgroundColor: seccionOperacion !== 'comprobantes' ? tokens.primario : 'transparent',
                    borderWidth: 1,
                    borderColor: seccionOperacion !== 'comprobantes' ? tokens.primario : tokens.borde,
                  }}
                  onPress={() => {
                    if (seccionOperacion === 'comprobantes') {
                      setSeccionOperacion(meta10YaAlcanzada ? 'cuotas' : 'separacion');
                    }
                  }}
                  activeOpacity={0.85}
                >
                  <Grid size={14} color={seccionOperacion !== 'comprobantes' ? tokens.textoSobrePrimario : tokens.primario} />
                  <Text style={[
                    styles.cardHeaderTitle,
                    { color: seccionOperacion !== 'comprobantes' ? tokens.textoSobrePrimario : tokens.texto }
                  ]}>
                    2. GESTIÓN DE LA OPERACIÓN
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 6,
                    paddingHorizontal: 10,
                    paddingVertical: 5,
                    borderRadius: 6,
                    backgroundColor: seccionOperacion === 'comprobantes' ? tokens.primario : tokens.superficie,
                    borderWidth: 1,
                    borderColor: seccionOperacion === 'comprobantes' ? tokens.primario : tokens.borde,
                  }}
                  onPress={() => setSeccionOperacion('comprobantes')}
                  activeOpacity={0.85}
                >
                  <Receipt size={14} color={seccionOperacion === 'comprobantes' ? tokens.textoSobrePrimario : tokens.primario} />
                  <Text style={[
                    styles.cardHeaderTitle,
                    { color: seccionOperacion === 'comprobantes' ? tokens.textoSobrePrimario : tokens.texto }
                  ]}>
                    3. HISTORIAL DE PAGOS DEL CLIENTE ({pagosHistorialCliente.length})
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* AVISO DE BLOQUEO POR CLIENTE DIFERENTE AL TITULAR */}
            {esLoteBloqueadoPorClienteDiferente && (
              <View style={{
                margin: 12,
                padding: 12,
                borderRadius: 8,
                backgroundColor: '#FEF2F2',
                borderWidth: 1.5,
                borderColor: '#EF4444',
                flexDirection: 'row',
                gap: 12,
                alignItems: 'center',
              }}>
                <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: '#FEE2E2', alignItems: 'center', justifyContent: 'center' }}>
                  <Lock size={20} color="#DC2626" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 13, fontWeight: '800', color: '#991B1B' }}>
                    OPERACIÓN BLOQUEADA: LOTE SEPARADO / VENDIDO A OTRO CLIENTE
                  </Text>
                  <Text style={{ fontSize: 12, color: '#B91C1C', marginTop: 3, lineHeight: 16 }}>
                    Este lote ya cuenta con una separación o venta registrada a nombre de:{' '}
                    <Text style={{ fontWeight: '800', textDecorationLine: 'underline' }}>{titularLoteInfo?.nombres}</Text>.
                    {'\n'}El cliente actual seleccionado ({clientName || 'Sin seleccionar'}) no coincide con el titular. Las operaciones se encuentran bloqueadas.
                  </Text>
                </View>
              </View>
            )}

            {/* Segmented control de tipo de operación (4 pestañas) */}
            <View style={[styles.operacionSegmentedRow, { backgroundColor: tokens.superficieSuave, borderBottomColor: tokens.borde }]}>
              {renderTabOperacion('separacion', isCompact ? '1. Separación' : '1. Separación del lote', handlePressTabSeparacion, { bloqueado: meta10YaAlcanzada })}
              {renderTabOperacion('cronograma', isCompact ? '2. Cronograma' : '2. Cronograma de pagos', handlePressTabCronograma)}
              {renderTabOperacion('cuotas', isCompact ? '3. Cuotas' : '3. Pago de cuotas', handlePressTabCuotas)}
              {renderTabOperacion('comprobantes', isCompact ? `4. Historial (${pagosHistorialCliente.length})` : `4. Historial de pagos (${pagosHistorialCliente.length})`, () => setSeccionOperacion('comprobantes'), { ultimo: true })}
            </View>

            {/* CONTENIDO SEGÚN SECCIÓN DE OPERACIÓN */}
            {seccionOperacion === 'separacion' ? (
              <ScrollView
                style={styles.internalScroll}
                contentContainerStyle={styles.internalScrollContent}
                showsVerticalScrollIndicator={true}
              >
                {/* Fila 1: Fecha + Vigencia + Estado */}
                <View style={[styles.gridRow12, isMobile && { flexWrap: 'wrap' }]}>
                  <View style={{ flex: isMobile ? 1 : 4, minWidth: isMobile ? '47%' : 140 }}>
                    <ControlFecha
                      label="Fecha de operación *"
                      value={fechaPagoTexto}
                      onChangeText={setFechaPagoTexto}
                      placeholder="dd/mm/yyyy"
                    />
                  </View>

                  <View style={{ flex: isMobile ? 1 : 5, minWidth: isMobile ? '47%' : 150 }}>
                    <Text style={styles.compactLabel}>Vigencia de reserva</Text>
                    <View style={styles.validitySegmented}>
                      {[7, 15, 30].map((dias) => (
                        <TouchableOpacity
                          key={dias}
                          style={[
                            styles.validitySegmentedBtn,
                            diasVigenciaSeparacion === dias && styles.validitySegmentedBtnActive
                          ]}
                          onPress={() => setDiasVigenciaSeparacion(dias)}
                        >
                          <Text style={[
                            styles.validitySegmentedBtnText,
                            diasVigenciaSeparacion === dias && styles.validitySegmentedBtnTextActive
                          ]}>
                            {dias} d
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  </View>

                  <View style={{ flex: isMobile ? 1 : 3, minWidth: isMobile ? '100%' : 120 }}>
                    <Text style={styles.compactLabel}>Estado actual</Text>
                    <View style={styles.badgeEstadoNeutro}>
                      <Text style={styles.badgeEstadoNeutroText} numberOfLines={1}>
                        {selectedLoteData?.estado || '—'}
                      </Text>
                    </View>
                  </View>
                </View>

                {/* Fila 2: Monto + Paga con + Vuelto + Sugerencias */}
                <View style={[styles.gridRow12, isMobile && { flexWrap: 'wrap' }]}>
                  <View style={{ flex: isMobile ? 1 : 3.5, minWidth: isMobile ? '100%' : 130 }}>
                    <Text style={styles.compactLabel}>Monto de separación (S/) *</Text>
                    <View style={[styles.amountInputRowCompact, meta10YaAlcanzada && { backgroundColor: tokens.superficieSuave }]}>
                      <View style={styles.prefixBoxCompact}>
                        <Text style={styles.prefixTextCompact}>S/</Text>
                      </View>
                      <TextInput
                        style={[styles.inputBoxCompact, meta10YaAlcanzada && { color: tokens.textoSuave }]}
                        placeholder={meta10YaAlcanzada ? '0.00' : 'Ej: 500'}
                        value={meta10YaAlcanzada ? '0.00' : montoSeparacion}
                        onChangeText={(val) => {
                          if (meta10YaAlcanzada) return;
                          setMontoSeparacion(val.replace(/[^0-9.]/g, ''));
                        }}
                        editable={!meta10YaAlcanzada}
                        keyboardType="numeric"
                      />
                    </View>
                  </View>

                  <View style={{ flex: isMobile ? 1 : 3, minWidth: isMobile ? '47%' : 120 }}>
                    <Text style={styles.compactLabel}>Paga con (S/)</Text>
                    <View style={styles.amountInputRowCompact}>
                      <View style={styles.prefixBoxCompact}>
                        <Text style={styles.prefixTextCompact}>S/</Text>
                      </View>
                      <TextInput
                        style={styles.inputBoxCompact}
                        placeholder="Ej: 1500"
                        value={montoPagaCon}
                        onChangeText={(val) => setMontoPagaCon(val.replace(/[^0-9.]/g, ''))}
                        keyboardType="numeric"
                      />
                    </View>
                  </View>

                  <View style={{ flex: isMobile ? 1 : 2.5, minWidth: isMobile ? '47%' : 110 }}>
                    <Text style={styles.compactLabel}>Vuelto</Text>
                    {(() => {
                      const mCobrar = parseFloat(montoSeparacion) || 0;
                      const mRecibido = parseFloat(montoPagaCon) || 0;
                      const vueltoVal = mRecibido > mCobrar ? Math.round((mRecibido - mCobrar) * 100) / 100 : 0;
                      const faltaVal = mRecibido > 0 && mRecibido < mCobrar ? Math.round((mCobrar - mRecibido) * 100) / 100 : 0;
                      return (
                        <View style={[
                          styles.badgeEstadoNeutro,
                          {
                            backgroundColor: vueltoVal > 0 ? tokens.exitoSuave : (faltaVal > 0 ? tokens.advertenciaSuave : tokens.superficieSuave),
                            borderColor: vueltoVal > 0 ? tokens.exito : (faltaVal > 0 ? tokens.advertencia : tokens.borde),
                          }
                        ]}>
                          <Text
                            style={[
                              styles.badgeEstadoNeutroText,
                              {
                                fontWeight: '800',
                                color: vueltoVal > 0 ? tokens.exito : (faltaVal > 0 ? tokens.advertencia : tokens.texto),
                              }
                            ]}
                            numberOfLines={1}
                          >
                            {faltaVal > 0 ? `Falta S/ ${formatearMontoSeguro(faltaVal)}` : `S/ ${formatearMontoSeguro(vueltoVal)}`}
                          </Text>
                        </View>
                      );
                    })()}
                  </View>

                  <View style={{ flex: isMobile ? 1 : 4.5, minWidth: isMobile ? '100%' : undefined }}>
                    <Text style={styles.compactLabel}>Sugerencias</Text>
                    <View style={styles.chipsRowCompact}>
                      {meta10Porciento > 0 && !meta10YaAlcanzada && (() => {
                        const activo = montoSepNumero === parseFloat(formatearMontoSeguro(meta10Porciento));
                        return (
                          <TouchableOpacity
                            style={[styles.chipSugerencia, activo && styles.chipSugerenciaActive]}
                            onPress={() => setMontoSeparacion(formatearMontoSeguro(meta10Porciento))}
                          >
                            <Text style={[styles.chipSugerenciaText, activo && styles.chipSugerenciaTextActive]}>
                              10%: S/ {formatearMontoSeguro(meta10Porciento)}
                            </Text>
                          </TouchableOpacity>
                        );
                      })()}
                      {diferenciaPara10 > 0 && totalSeparacionPrevia > 0 && (() => {
                        const activo = montoSepNumero === parseFloat(formatearMontoSeguro(diferenciaPara10));
                        return (
                          <TouchableOpacity
                            style={[styles.chipSugerencia, activo && styles.chipSugerenciaActive]}
                            onPress={() => setMontoSeparacion(formatearMontoSeguro(diferenciaPara10))}
                          >
                            <Text style={[styles.chipSugerenciaText, activo && styles.chipSugerenciaTextActive]}>
                              Falta: S/ {formatearMontoSeguro(diferenciaPara10)}
                            </Text>
                          </TouchableOpacity>
                        );
                      })()}
                      {['500', '1000', '2000'].filter(val => parseFloat(val) <= (diferenciaPara10 > 0 ? diferenciaPara10 : 999999)).map((val) => (
                        <TouchableOpacity
                          key={val}
                          style={[styles.chipSugerencia, montoSeparacion === val && styles.chipSugerenciaActive]}
                          onPress={() => setMontoSeparacion(val)}
                        >
                          <Text style={[styles.chipSugerenciaText, montoSeparacion === val && styles.chipSugerenciaTextActive]}>
                            S/ {val}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  </View>
                </View>

                <Text style={styles.notaVigenciaLinea}>
                  Reserva válida hasta el {fechaLimiteReserva}. Pasada esa fecha caduca si no se formaliza el contrato.
                </Text>

                {/* Regla del 10% */}
                <View style={styles.regla10CompactCard}>
                  <View style={styles.regla10HeaderLine}>
                    <View style={styles.rowCenter6}>
                      <TrendingUp size={14} color={tokens.primario} />
                      <Text style={styles.regla10TitleText}>Regla del {pctInicialConfigurado}%</Text>
                    </View>
                    <Text style={styles.regla10PctText}>{porcentajeSeparacion}%</Text>
                  </View>

                  <View style={styles.progressBarTrack6}>
                    <View style={[
                      styles.progressBarFill6,
                      { width: `${Math.min(100, Math.max(4, porcentajeSeparacion))}%` },
                      cumple10Porciento && { backgroundColor: tokens.exito }
                    ]} />
                  </View>

                  <View style={[styles.regla10Grid, isCompact && { flexWrap: 'wrap' }]}>
                    <View style={styles.regla10Cell}>
                      <Text style={styles.regla10CellLabel}>Separado</Text>
                      <Text style={styles.regla10CellVal}>S/ {formatearMontoSeguro(totalSeparacionPrevia)}</Text>
                    </View>
                    <View style={styles.regla10Cell}>
                      <Text style={styles.regla10CellLabel}>Abono actual</Text>
                      <Text style={[styles.regla10CellVal, { color: tokens.primario }]}>+ S/ {formatearMontoSeguro(nuevoMontoSeparacionNum)}</Text>
                    </View>
                    <View style={styles.regla10Cell}>
                      <Text style={styles.regla10CellLabel}>Falta para meta</Text>
                      <Text style={[styles.regla10CellVal, { color: faltaPara10 <= 0 ? tokens.exito : tokens.advertencia }]}>
                        {faltaPara10 <= 0 ? 'Completa' : `S/ ${formatearMontoSeguro(faltaPara10)}`}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.avisoRegla10Linea}>
                    <AlertTriangle size={13} color={cumple10Porciento ? tokens.exito : tokens.advertencia} />
                    <Text style={[styles.avisoRegla10Texto, cumple10Porciento && { color: tokens.exito }]}>
                      {cumple10Porciento
                        ? 'Meta cumplida. Al registrar, el lote pasará a EN FINANCIAMIENTO y se habilitará el cronograma.'
                        : `Meta de S/ ${formatearMontoSeguro(meta10Porciento)}. Faltan S/ ${formatearMontoSeguro(faltaPara10)} para completarla.`}
                    </Text>
                  </View>

                  {pagosSeparacionPrevios.length > 0 && (
                    <View style={{ marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: tokens.borde, gap: 6 }}>
                      <Text style={{ fontSize: 11, fontWeight: '700', color: tokens.textoSuave, textTransform: 'uppercase' }}>
                        Comprobantes de separación registrados ({pagosSeparacionPrevios.length})
                      </Text>
                      {pagosSeparacionPrevios.map((sp, idx) => {
                        const fSep = sp.fechaPago ? formatearFechaDDMMYYYY(new Date(sp.fechaPago)) : 'Fecha N/A';
                        return (
                          <View
                            key={sp.id || idx}
                            style={{
                              flexDirection: 'row',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: 8,
                              paddingVertical: 6,
                              paddingHorizontal: 10,
                              borderRadius: 6,
                              backgroundColor: tokens.superficieSuave,
                              borderWidth: 1,
                              borderColor: tokens.borde,
                            }}
                          >
                            <View style={{ flex: 1, minWidth: 0 }}>
                              <Text style={{ fontSize: 12, fontWeight: '700', color: tokens.texto }} numberOfLines={1}>
                                {decodeHtmlEntities(sp.concepto || 'Separación')} • S/ {formatoSoles(Number(sp.monto || 0))}
                              </Text>
                              <Text style={{ fontSize: 10.5, color: tokens.textoSuave }}>
                                {fSep} • {sp.metodoPago || 'Efectivo'}{sp.nroOperacion ? ` • Op: ${sp.nroOperacion}` : ''}
                              </Text>
                            </View>
                            <TouchableOpacity
                              style={{
                                flexDirection: 'row',
                                alignItems: 'center',
                                gap: 5,
                                paddingHorizontal: 10,
                                paddingVertical: 5,
                                borderRadius: 6,
                                backgroundColor: tokens.primario,
                              }}
                              onPress={() => handleVerComprobante(sp)}
                              activeOpacity={0.85}
                            >
                              <Printer size={12} color={tokens.textoSobrePrimario} />
                              <Text style={{ fontSize: 11, fontWeight: '700', color: tokens.textoSobrePrimario }}>
                                Imprimir Comprobante
                              </Text>
                            </TouchableOpacity>
                          </View>
                        );
                      })}
                    </View>
                  )}
                </View>
              </ScrollView>
            ) : seccionOperacion === 'cronograma' ? (
              <View style={styles.cronogramaColContainer}>
                <View style={styles.cronogramaTopCard}>
                  {/* Estructura financiera */}
                  <View style={[styles.estructuraFinancieraRow, isCompact && { flexWrap: 'wrap' }]}>
                    <View style={styles.estructuraCell}>
                      <Text style={styles.estructuraCellLabel}>Precio del lote</Text>
                      <Text style={styles.estructuraCellVal}>S/ {formatoSoles(precioLote)}</Text>
                    </View>
                    <View style={styles.estructuraCell}>
                      <Text style={styles.estructuraCellLabel}>Inicial ({pctInicialConfigurado}%)</Text>
                      <Text style={[styles.estructuraCellVal, { color: tokens.exito }]}>
                        S/ {formatoSoles(totalSeparacionPrevia > 0 ? totalSeparacionPrevia : meta10Porciento)}
                      </Text>
                    </View>
                    <View style={styles.estructuraCell}>
                      <Text style={styles.estructuraCellLabel}>A financiar ({pctFinanciamientoConfigurado}%)</Text>
                      <Text style={[styles.estructuraCellVal, { color: tokens.primario }]}>
                        S/ {formatoSoles(saldoAFinanciar)}
                      </Text>
                    </View>
                  </View>

                  {/* Parámetros */}
                  <View style={styles.cronogramaParamsRow}>
                    <View style={{ flexGrow: 2, flexBasis: 230, minWidth: 200 }}>
                      <Text style={styles.compactLabel}>Periodicidad *</Text>
                      <View style={styles.segmentedCompact32}>
                        {[
                          { id: 'mensual', label: 'Mensual' },
                          { id: 'trimestral', label: 'Trimestral' },
                          { id: 'semestral', label: 'Semestral' },
                        ].map((p) => (
                          <TouchableOpacity
                            key={p.id}
                            style={[
                              styles.segmentedCompact32Btn,
                              periodicidadCronograma === p.id && styles.segmentedCompact32BtnActive
                            ]}
                            onPress={() => {
                              const newP = p.id as 'mensual' | 'trimestral' | 'semestral';
                              setPeriodicidadCronograma(newP);
                              const offset = newP === 'trimestral' ? 3 : (newP === 'semestral' ? 6 : 1);
                              setFechaInicioCronograma(calcularFechaProximoMes(diaPagoCronograma, offset));
                              if (newP === 'mensual' && parseInt(numCuotasCronograma, 10) < 12) setNumCuotasCronograma(String(configuracionSistema?.numeroCuotas || 12));
                              if (newP === 'trimestral' && parseInt(numCuotasCronograma, 10) > 20) setNumCuotasCronograma('8');
                              if (newP === 'semestral' && parseInt(numCuotasCronograma, 10) > 10) setNumCuotasCronograma('4');
                            }}
                          >
                            <Text style={[
                              styles.segmentedCompact32BtnText,
                              periodicidadCronograma === p.id && styles.segmentedCompact32BtnTextActive
                            ]}>
                              {p.label}
                            </Text>
                          </TouchableOpacity>
                        ))}
                      </View>
                    </View>

                    <View style={{ flexGrow: 1, flexBasis: 90, minWidth: 80 }}>
                      <Text style={styles.compactLabel}>N° cuotas *</Text>
                      <TextInput
                        style={styles.inputCompact32}
                        value={numCuotasCronograma}
                        onChangeText={(val) => setNumCuotasCronograma(val.replace(/[^0-9]/g, ''))}
                        keyboardType="numeric"
                        placeholder="12"
                      />
                    </View>

                    <View style={{ flexGrow: 1.4, flexBasis: 150, minWidth: 140 }}>
                      <ControlFecha
                        label="Fecha inicio *"
                        value={fechaInicioCronograma}
                        onChangeText={(val) => {
                          setFechaInicioCronograma(val);
                          const parsed = parseFechaFlexible(val);
                          if (parsed && !isNaN(parsed.getTime())) {
                            setDiaPagoCronograma(parsed.getDate());
                          }
                        }}
                        placeholder="dd/mm/yyyy"
                      />
                    </View>

                    <View style={{ flexGrow: 0, flexBasis: 80, minWidth: 70 }}>
                      <Text style={styles.compactLabel}>Tasa TEA</Text>
                      <TextInput
                        style={styles.inputCompact32}
                        value={tasaInteresCronograma}
                        onChangeText={(val) => setTasaInteresCronograma(val.replace(/[^0-9.]/g, ''))}
                        keyboardType="numeric"
                        placeholder="0%"
                      />
                    </View>
                  </View>

                  {/* Cuota estimada */}
                  <View style={styles.cronogramaHeroCompact}>
                    <Text style={styles.cronogramaHeroLabel}>Cuota {periodicidadCronograma} estimada:</Text>
                    <Text style={styles.cronogramaHeroMonto}>S/ {formatoSoles(cuotaMensualEstimada)}</Text>
                    <Text style={styles.cronogramaHeroSub}>({numCuotasVal} cuotas)</Text>
                  </View>
                </View>

                {/* Tabla con scroll propio */}
                <ScrollView horizontal={isCompact} showsHorizontalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1 }} style={{ flex: 1 }}>
                  <View style={[styles.tableBoxFlexible, isCompact && { minWidth: 440 }]}>
                    <View style={styles.tableHeaderSticky}>
                      <Text style={[styles.thCell, { width: 44 }]}>N°</Text>
                      <Text style={[styles.thCell, { flex: 1 }]}>Concepto</Text>
                      <Text style={[styles.thCell, { width: 100 }]}>Vencimiento</Text>
                      <Text style={[styles.thCell, { width: 100, textAlign: 'right' }]}>Cuota</Text>
                      <Text style={[styles.thCell, { width: 110, textAlign: 'right' }]}>Saldo restante</Text>
                    </View>

                    <ScrollView style={styles.tableScrollBody} showsVerticalScrollIndicator={true}>
                      {generarCronogramaArray().map((row) => (
                        <View key={row.numCuota} style={styles.tableRow40}>
                          <Text style={[styles.tdCell, { width: 44, fontWeight: '700' }]}>{row.numCuota}</Text>
                          <Text style={[styles.tdCell, { flex: 1 }]}>Cuota {String(row.numCuota).padStart(2, '0')}</Text>
                          <Text style={[styles.tdCell, { width: 100 }]}>{row.fechaVencimiento}</Text>
                          <Text style={[styles.tdCell, styles.tabularNums, { width: 100, textAlign: 'right', fontWeight: '600' }]}>
                            S/ {formatearMontoSeguro(row.cuota)}
                          </Text>
                          <Text style={[styles.tdCell, styles.tabularNums, { width: 110, textAlign: 'right', color: tokens.textoSuave }]}>
                            S/ {formatearMontoSeguro(row.saldoRestante)}
                          </Text>
                        </View>
                      ))}
                    </ScrollView>

                    <View style={styles.tableFooterSticky}>
                      <Text style={styles.tableFooterText}>Total financiado ({numCuotasVal} cuotas)</Text>
                      <Text style={[styles.tableFooterMonto, styles.tabularNums]}>S/ {formatoSoles(saldoAFinanciar)}</Text>
                    </View>
                  </View>
                </ScrollView>
              </View>
            ) : seccionOperacion === 'cuotas' ? (
              /* SECCIÓN 3: PAGO DE CUOTAS Y AMORTIZACIÓN */
              <View style={styles.cuotasColContainer}>
                <View style={styles.cuotasTopCard}>
                  <View style={styles.cuotasParamsRow}>
                    <View style={{ flexGrow: 1.3, flexBasis: 190, minWidth: 180 }}>
                      <Text style={styles.compactLabel}>Modo de amortización *</Text>
                      <View style={styles.segmentedCompact32}>
                        <TouchableOpacity
                          style={[styles.segmentedCompact32Btn, modoAmortizacion === 'individual' && styles.segmentedCompact32BtnActive]}
                          onPress={() => {
                            setModoAmortizacion('individual');
                            const primerCuota = cuotasMultiplesSeleccionadas[0] || 1;
                            setCuotasMultiplesSeleccionadas([primerCuota]);
                            const match = cuotasAnalizadas.find(c => c.numCuota === primerCuota);
                            if (match) {
                              setMontoCuota(formatearMontoSeguro(match.monto));
                              setTipoCuotaSeleccionada(match.concepto);
                            }
                          }}
                        >
                          <Text style={[styles.segmentedCompact32BtnText, modoAmortizacion === 'individual' && styles.segmentedCompact32BtnTextActive]}>
                            A una cuota
                          </Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={[styles.segmentedCompact32Btn, modoAmortizacion === 'multiple' && styles.segmentedCompact32BtnActive]}
                          onPress={() => setModoAmortizacion('multiple')}
                        >
                          <Text style={[styles.segmentedCompact32BtnText, modoAmortizacion === 'multiple' && styles.segmentedCompact32BtnTextActive]}>
                            Varias cuotas
                          </Text>
                        </TouchableOpacity>
                      </View>
                    </View>

                    <View style={{ flexGrow: 1.2, flexBasis: 175, minWidth: 165 }}>
                      <ControlFecha
                        label="Fecha de pago *"
                        value={fechaPagoTexto}
                        onChangeText={setFechaPagoTexto}
                        placeholder="dd/mm/yyyy"
                      />
                    </View>

                    <View style={{ flexGrow: 1, flexBasis: 125, minWidth: 115 }}>
                      <Text style={styles.compactLabel}>Monto cuota (S/) *</Text>
                      <View style={styles.amountInputRowCompact}>
                        <View style={styles.prefixBoxCompact}>
                          <Text style={styles.prefixTextCompact}>S/</Text>
                        </View>
                        <TextInput
                          style={styles.inputBoxCompact}
                          value={montoCuota}
                          onChangeText={handleMontoCuotaChange}
                          keyboardType="numeric"
                          placeholder="0.00"
                        />
                      </View>
                    </View>

                    <View style={{ flexGrow: 1, flexBasis: 120, minWidth: 110 }}>
                      <Text style={styles.compactLabel}>Paga con (S/)</Text>
                      <View style={styles.amountInputRowCompact}>
                        <View style={styles.prefixBoxCompact}>
                          <Text style={styles.prefixTextCompact}>S/</Text>
                        </View>
                        <TextInput
                          style={styles.inputBoxCompact}
                          value={montoPagaCon}
                          onChangeText={(val) => setMontoPagaCon(val.replace(/[^0-9.]/g, ''))}
                          keyboardType="numeric"
                          placeholder="Ej: 800"
                        />
                      </View>
                    </View>

                    <View style={{ flexGrow: 0.9, flexBasis: 115, minWidth: 105 }}>
                      <Text style={styles.compactLabel}>Vuelto</Text>
                      {(() => {
                        const mCobrar = parseFloat(montoCuota) || 0;
                        const mRecibido = parseFloat(montoPagaCon) || 0;
                        const vueltoVal = mRecibido > mCobrar ? Math.round((mRecibido - mCobrar) * 100) / 100 : 0;
                        const faltaVal = mRecibido > 0 && mRecibido < mCobrar ? Math.round((mCobrar - mRecibido) * 100) / 100 : 0;
                        return (
                          <View style={[
                            styles.badgeEstadoNeutro,
                            {
                              backgroundColor: vueltoVal > 0 ? tokens.exitoSuave : (faltaVal > 0 ? tokens.advertenciaSuave : tokens.superficieSuave),
                              borderColor: vueltoVal > 0 ? tokens.exito : (faltaVal > 0 ? tokens.advertencia : tokens.borde),
                            }
                          ]}>
                            <Text
                              style={[
                                styles.badgeEstadoNeutroText,
                                {
                                  fontWeight: '800',
                                  color: vueltoVal > 0 ? tokens.exito : (faltaVal > 0 ? tokens.advertencia : tokens.texto),
                                }
                              ]}
                              numberOfLines={1}
                            >
                              {faltaVal > 0 ? `Falta S/ ${formatearMontoSeguro(faltaVal)}` : `S/ ${formatearMontoSeguro(vueltoVal)}`}
                            </Text>
                          </View>
                        );
                      })()}
                    </View>

                    <View style={{ flexGrow: 1, flexBasis: 160, minWidth: 150 }}>
                      <Text style={styles.compactLabel}>Selección rápida</Text>
                      <View style={styles.rowCenter6}>
                        <TouchableOpacity
                          style={[styles.btnActionSmOutline, { flex: 1 }]}
                          onPress={() => {
                            let ultVencidaIdx = -1;
                            for (let i = 0; i < cuotasPendientes.length; i++) {
                              if (cuotasPendientes[i].estadoCuota === 'atrasada') {
                                ultVencidaIdx = i;
                              } else {
                                break;
                              }
                            }
                            if (ultVencidaIdx >= 0) {
                              const consecVencidas = cuotasPendientes.slice(0, ultVencidaIdx + 1).map(c => c.numCuota);
                              actualizarMontosCuotas(consecVencidas);
                            }
                          }}
                        >
                          <Text style={styles.btnActionSmOutlineText}>Vencidas</Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={[styles.btnActionSmOutline, { flex: 1 }]}
                          onPress={() => {
                            if (cuotasPendientes.length > 0) {
                              actualizarMontosCuotas([cuotasPendientes[0].numCuota]);
                            }
                          }}
                        >
                          <Text style={styles.btnActionSmOutlineText}>1 cuota</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  </View>

                  {/* Cobertura del crédito */}
                  <View style={styles.coberturaCreditoCompact}>
                    <View style={styles.progressBarTrack6}>
                      {metricasAmortizacion.montoTotalCronograma > 0 && (
                        <>
                          <View
                            style={[
                              styles.progressBarFill6,
                              { backgroundColor: tokens.exito, width: `${Math.min(100, (metricasAmortizacion.montoPagadoPrevio / metricasAmortizacion.montoTotalCronograma) * 100)}%` }
                            ]}
                          />
                          <View
                            style={[
                              styles.progressBarFill6,
                              { backgroundColor: tokens.primario, width: `${Math.min(100 - (metricasAmortizacion.montoPagadoPrevio / metricasAmortizacion.montoTotalCronograma) * 100, (metricasAmortizacion.montoAbonoActual / metricasAmortizacion.montoTotalCronograma) * 100)}%` }
                            ]}
                          />
                        </>
                      )}
                    </View>

                    <View style={styles.metricas4Row}>
                      <Text style={styles.metrica4Text}>
                        Pagado: <Text style={{ fontWeight: '700' }}>S/ {formatearMontoSeguro(metricasAmortizacion.montoPagadoPrevio)}</Text>
                      </Text>
                      <Text style={styles.metrica4Text}>
                        Abono: <Text style={{ fontWeight: '700', color: tokens.primario }}>+ S/ {formatearMontoSeguro(metricasAmortizacion.montoAbonoActual)}</Text>
                      </Text>
                      <Text style={styles.metrica4Text}>
                        Saldo: <Text style={{ fontWeight: '700', color: metricasAmortizacion.saldoRestanteTotal === 0 ? tokens.exito : tokens.advertencia }}>
                          S/ {formatearMontoSeguro(metricasAmortizacion.saldoRestanteTotal)}
                        </Text>
                      </Text>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                        <TouchableOpacity
                          style={{ flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 6, backgroundColor: `${tokens.primario}18`, borderWidth: 1, borderColor: `${tokens.primario}45` }}
                          onPress={() => setSeccionOperacion('comprobantes')}
                          activeOpacity={0.8}
                        >
                          <Receipt size={13} color={tokens.primario} />
                          <Text style={{ fontSize: 11, fontWeight: '700', color: tokens.primario }}>Comprobantes anteriores ({pagosLote.length})</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={{ flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 6, backgroundColor: `${tokens.primario}18`, borderWidth: 1, borderColor: `${tokens.primario}45` }}
                          onPress={handleImprimirPagosClientePDF}
                          activeOpacity={0.8}
                        >
                          <Printer size={13} color={tokens.primario} />
                          <Text style={{ fontSize: 11, fontWeight: '700', color: tokens.primario }}>Imprimir pagos</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  </View>
                </View>

                {/* Tabla con scroll propio */}
                <ScrollView horizontal={isMobile} showsHorizontalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1 }} style={{ flex: 1 }}>
                  <View style={[styles.tableBoxFlexible, isMobile && { minWidth: 460 }]}>
                    <View style={styles.tableHeaderSticky}>
                      <Text style={[styles.thCell, { width: 36, textAlign: 'center' }]}>✓</Text>
                      <Text style={[styles.thCell, { flex: 1 }]}>Concepto</Text>
                      <Text style={[styles.thCell, { width: 100 }]}>Vencimiento</Text>
                      <Text style={[styles.thCell, { width: 138 }]}>Estado / Comprob.</Text>
                      <Text style={[styles.thCell, { width: 100, textAlign: 'right' }]}>Importe</Text>
                    </View>

                    <ScrollView style={styles.tableScrollBody} showsVerticalScrollIndicator={true}>
                      {cuotasAnalizadas.length === 0 ? (
                        <View style={{ padding: 18, alignItems: 'center' }}>
                          <Text style={{ color: tokens.textoSuave, fontSize: 12, textAlign: 'center' }}>
                            Aún no hay un cronograma guardado para este lote.
                          </Text>
                        </View>
                      ) : cuotasAnalizadas.map((cuota) => {
                        const isPagada = cuota.estadoCuota === 'pagada';
                        const isAtrasada = cuota.estadoCuota === 'atrasada';
                        const isChecked = !isPagada && cuotasMultiplesSeleccionadas.includes(cuota.numCuota);

                        const detalle = distribucionAmortizacion[cuota.numCuota];
                        const esParcial = isChecked && detalle?.esParcial;

                        const pendingIndex = cuotasPendientes.findIndex(cp => cp.numCuota === cuota.numCuota);
                        const countChecked = cuotasMultiplesSeleccionadas.length;

                        const isSiguienteDesbloqueada = !isPagada && !isChecked && pendingIndex === countChecked;
                        const isBloqueadaPorNoConsecutiva = !isPagada && !isChecked && pendingIndex > countChecked;
                        const isHabilitada = !isPagada && (isChecked || isSiguienteDesbloqueada);

                        return (
                          <TouchableOpacity
                            key={cuota.id || cuota.numCuota}
                            style={[
                              styles.tableRow40,
                              isPagada && { backgroundColor: tokens.superficieSuave, opacity: 0.7 },
                              isAtrasada && !isPagada && { backgroundColor: `${tokens.error}18`, borderLeftWidth: 3, borderLeftColor: tokens.error },
                              isChecked && !isAtrasada && { backgroundColor: tokens.primarioSuave },
                              isChecked && isAtrasada && { backgroundColor: `${tokens.error}26`, borderLeftWidth: 3, borderLeftColor: tokens.error }
                            ]}
                            onPress={() => handleToggleCuotaConsecutiva(cuota)}
                            disabled={!isHabilitada || isPagada}
                            activeOpacity={0.75}
                          >
                            <View style={{ width: 36, alignItems: 'center' }}>
                              {isPagada ? (
                                <Check size={14} color={tokens.exito} strokeWidth={3} />
                              ) : isChecked ? (
                                <View style={[styles.checkSquareActive, isAtrasada && { backgroundColor: tokens.error, borderColor: tokens.error }]}>
                                  <Check size={12} color={tokens.textoSobrePrimario} strokeWidth={3} />
                                </View>
                              ) : isBloqueadaPorNoConsecutiva ? (
                                <Lock size={12} color={isAtrasada ? tokens.error : tokens.textoSuave} />
                              ) : (
                                <View style={[styles.checkSquareEmpty, isAtrasada && { borderColor: tokens.error }]} />
                              )}
                            </View>

                            <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                              <Text style={[
                                styles.tdCell,
                                { fontWeight: isChecked || isAtrasada ? '700' : '500' },
                                isBloqueadaPorNoConsecutiva && { color: tokens.textoSuave },
                                isAtrasada && { color: tokens.error }
                              ]}>
                                {cuota.concepto}
                              </Text>
                              {esParcial && (
                                <View style={styles.badgeParcialPillSm}>
                                  <Text style={styles.badgeParcialPillSmText}>Parcial S/ {formatearMontoSeguro(detalle?.montoAplicado)}</Text>
                                </View>
                              )}
                            </View>

                            <Text style={[
                              styles.tdCell,
                              { width: 100, color: isAtrasada ? tokens.error : tokens.textoSuave, fontWeight: isAtrasada ? '700' : '400' }
                            ]}>
                              {cuota.fechaProgramada || 'Sin fecha'}
                            </Text>

                            <View style={{ width: 138, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                              {isPagada ? (
                                <>
                                  <View style={[styles.statusChipSm, { backgroundColor: tokens.exitoSuave }]}>
                                    <Text style={[styles.statusChipSmText, { color: tokens.exito }]}>Pagada</Text>
                                  </View>
                                  {cuota.pagoAsociado && (
                                    <TouchableOpacity
                                      style={{
                                        flexDirection: 'row',
                                        alignItems: 'center',
                                        gap: 4,
                                        paddingHorizontal: 7,
                                        paddingVertical: 3,
                                        borderRadius: 5,
                                        backgroundColor: `${tokens.primario}22`,
                                        borderWidth: 1,
                                        borderColor: `${tokens.primario}55`,
                                      }}
                                      onPress={() => cuota.pagoAsociado && handleVerComprobante(cuota.pagoAsociado)}
                                      activeOpacity={0.8}
                                    >
                                      <Printer size={11} color={tokens.primario} />
                                      <Text style={{ fontSize: 10, fontWeight: '700', color: tokens.primario }}>Boleta</Text>
                                    </TouchableOpacity>
                                  )}
                                </>
                              ) : isAtrasada ? (
                                <View style={[styles.statusChipSm, { backgroundColor: tokens.errorSuave, borderWidth: 1, borderColor: tokens.error }]}>
                                  <Text style={[styles.statusChipSmText, { color: tokens.error, fontWeight: '800' }]}>Vencida</Text>
                                </View>
                              ) : (
                                <View style={[styles.statusChipSm, { backgroundColor: tokens.superficieSuave }]}>
                                  <Text style={[styles.statusChipSmText, { color: tokens.textoSuave }]}>Por pagar</Text>
                                </View>
                              )}
                            </View>

                            <Text style={[
                              styles.tdCell,
                              styles.tabularNums,
                              {
                                width: 100,
                                textAlign: 'right',
                                fontWeight: isChecked || isAtrasada ? '800' : '600',
                                color: isAtrasada ? tokens.error : (isChecked ? tokens.primario : tokens.texto),
                              },
                              isBloqueadaPorNoConsecutiva && !isAtrasada && { color: tokens.textoSuave }
                            ]}>
                              S/ {formatearMontoSeguro(cuota.monto)}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </ScrollView>

                    <View style={styles.tableFooterSticky}>
                      <Text style={styles.tableFooterText}>
                        {cuotasMultiplesSeleccionadas.length} {cuotasMultiplesSeleccionadas.length === 1 ? 'cuota seleccionada' : 'cuotas consecutivas seleccionadas'}
                      </Text>
                      <Text style={[styles.tableFooterMonto, styles.tabularNums]}>
                        Total: S/ {formatoSoles(Number(montoCuota || 0))}
                      </Text>
                    </View>
                  </View>
                </ScrollView>
              </View>
            ) : seccionOperacion === 'comprobantes' ? (
              /* SECCIÓN 4 / SOLAPA 3: HISTORIAL DE PAGOS Y COMPROBANTES DEL CLIENTE */
              <View style={styles.cuotasColContainer}>
                <View style={[styles.cuotasTopCard, { gap: 10 }]}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                    <View style={{ flex: 1, minWidth: 200 }}>
                      <Text style={{ fontSize: 13, fontWeight: '800', color: tokens.texto }}>
                        Historial de Pagos y Comprobantes del Cliente
                      </Text>
                      <Text style={{ fontSize: 11, color: tokens.textoSuave, marginTop: 2 }} numberOfLines={1}>
                        Cliente: <Text style={{ fontWeight: '700', color: tokens.texto }}>{decodeHtmlEntities((selectedClients[0] as any)?.nombre || selectedClientData?.nombre || clientName || simulacionLote?.clienteNombre || titularLoteInfo?.nombres || 'Seleccione un cliente')}</Text>
                        {lotNumber ? ` • ${selectedProjectTitle || 'Proyecto'} (${selectedManzanaNombre || 'Mz'} - Lote ${lotNumber})` : ''}
                      </Text>
                    </View>

                    <TouchableOpacity
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 6,
                        paddingHorizontal: 12,
                        paddingVertical: 7,
                        borderRadius: 6,
                        backgroundColor: tokens.primario,
                      }}
                      onPress={handleImprimirPagosClientePDF}
                      activeOpacity={0.85}
                    >
                      <Printer size={14} color={tokens.textoSobrePrimario} />
                      <Text style={{ fontSize: 11.5, fontWeight: '700', color: tokens.textoSobrePrimario }}>
                        Imprimir Estado de Cuenta
                      </Text>
                    </TouchableOpacity>
                  </View>

                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      {([
                        { id: 'todos', label: `Todos (${pagosHistorialCliente.length})` },
                        {
                          id: 'separacion',
                          label: `Separación (${pagosHistorialCliente.filter(p => {
                            const c = String(p.concepto || '').toLowerCase();
                            return c.includes('separaci') || c.includes('reserva') || c.includes('seña') || c.includes('inicial');
                          }).length})`,
                        },
                        {
                          id: 'cuotas',
                          label: `Cuotas (${pagosHistorialCliente.filter(p => {
                            const c = String(p.concepto || '').toLowerCase();
                            return !c.includes('separaci') && !c.includes('reserva') && !c.includes('seña') && !c.includes('inicial');
                          }).length})`,
                        },
                      ] as const).map(f => {
                        const act = filtroComprobantesLote === f.id;
                        return (
                          <TouchableOpacity
                            key={f.id}
                            style={{
                              paddingHorizontal: 11,
                              paddingVertical: 5,
                              borderRadius: 6,
                              backgroundColor: act ? tokens.primario : tokens.superficieSuave,
                              borderWidth: 1,
                              borderColor: act ? tokens.primario : tokens.borde,
                            }}
                            onPress={() => setFiltroComprobantesLote(f.id)}
                            activeOpacity={0.8}
                          >
                            <Text style={{ fontSize: 11, fontWeight: '700', color: act ? tokens.textoSobrePrimario : tokens.textoSuave }}>
                              {f.label}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>

                    <Text style={{ fontSize: 12, color: tokens.textoSuave }}>
                      Total recaudado:{' '}
                      <Text style={{ fontWeight: '800', color: tokens.exito }}>
                        S/ {formatoSoles(pagosHistorialFiltrados.reduce((acc, p) => acc + (Number(p.monto) || 0), 0))}
                      </Text>
                    </Text>
                  </View>
                </View>

                <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 12, gap: 8 }} showsVerticalScrollIndicator={true}>
                  {pagosHistorialFiltrados.length === 0 ? (
                    <View style={{ padding: 28, alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                      <Receipt size={32} color={tokens.textoSuave} />
                      <Text style={{ fontSize: 13, fontWeight: '700', color: tokens.texto }}>
                        No se encontraron pagos registrados en esta categoría
                      </Text>
                      <Text style={{ fontSize: 11.5, color: tokens.textoSuave, textAlign: 'center' }}>
                        Los pagos de separación y de cuotas del cliente aparecerán aquí con su opción para reimprimir comprobante (Boleta / Factura / Ticket).
                      </Text>
                    </View>
                  ) : (
                    pagosHistorialFiltrados.map((p, idx) => {
                      const cLower = String(p.concepto || '').toLowerCase();
                      const esSep = cLower.includes('separaci') || cLower.includes('reserva') || cLower.includes('seña') || cLower.includes('inicial');
                      const fPago = p.fechaPago ? formatearFechaDDMMYYYY(new Date(p.fechaPago)) : 'Fecha reciente';
                      const compAsociado = listaComprobantesGeneral.find(c => c.pagoId === p.id || (p.nroOperacion && c.nroOperacion === p.nroOperacion));
                      const numComprobanteTxt = compAsociado?.numeroComprobante || (p.numeroRecibo ? `B001-${String(p.numeroRecibo).padStart(8, '0')}` : '');
                      const desglose = obtenerDesgloseAmortizaciones(p);
                      const proyTxt = p.proyectoNombre || selectedProjectTitle || '';
                      const mzTxt = p.manzanaNombre || selectedManzanaNombre || '';
                      const ltTxt = p.numeroLote || lotNumber || '';

                      return (
                        <View
                          key={p.id || idx}
                          style={{
                            padding: 12,
                            borderRadius: 8,
                            backgroundColor: tokens.superficie,
                            borderWidth: 1,
                            borderColor: tokens.borde,
                            flexDirection: 'row',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            flexWrap: 'wrap',
                            gap: 10,
                          }}
                        >
                          <View style={{ flex: 1, minWidth: 220, gap: 4 }}>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                              <View style={{
                                paddingHorizontal: 7,
                                paddingVertical: 2,
                                borderRadius: 4,
                                backgroundColor: esSep ? `${tokens.primario}22` : tokens.exitoSuave,
                              }}>
                                <Text style={{
                                  fontSize: 10,
                                  fontWeight: '800',
                                  color: esSep ? tokens.primario : tokens.exito,
                                  textTransform: 'uppercase',
                                }}>
                                  {esSep ? 'Separación' : 'Cuota / Amortización'}
                                </Text>
                              </View>

                              <Text style={{ fontSize: 13, fontWeight: '800', color: tokens.texto }}>
                                {decodeHtmlEntities(p.concepto || 'Pago registrado')}
                              </Text>

                              {numComprobanteTxt ? (
                                <View style={{
                                  paddingHorizontal: 6,
                                  paddingVertical: 2,
                                  borderRadius: 4,
                                  backgroundColor: tokens.superficieSuave,
                                  borderWidth: 1,
                                  borderColor: tokens.borde,
                                }}>
                                  <Text style={{ fontSize: 10.5, fontWeight: '700', color: tokens.primario }}>
                                    {numComprobanteTxt}
                                  </Text>
                                </View>
                              ) : null}
                            </View>

                            {desglose.length > 1 && (
                              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 2 }}>
                                {desglose.map((d, dIdx) => (
                                  <View
                                    key={dIdx}
                                    style={{
                                      paddingHorizontal: 6,
                                      paddingVertical: 2,
                                      borderRadius: 4,
                                      backgroundColor: tokens.superficieSuave,
                                      borderWidth: 1,
                                      borderColor: tokens.borde,
                                    }}
                                  >
                                    <Text style={{ fontSize: 10.5, color: tokens.texto }}>
                                      <Text style={{ fontWeight: '700' }}>{d.concepto}:</Text> S/ {formatearMontoSeguro(d.monto)}
                                    </Text>
                                  </View>
                                ))}
                              </View>
                            )}

                            <Text style={{ fontSize: 11, color: tokens.textoSuave }}>
                              Fecha: <Text style={{ fontWeight: '700', color: tokens.texto }}>{fPago}</Text>
                              {' '}• Medio: <Text style={{ fontWeight: '600', color: tokens.texto }}>{p.metodoPago || 'Efectivo'}</Text>
                              {p.nroOperacion ? ` • N° Op: ${p.nroOperacion}` : ''}
                              {ltTxt ? ` • ${proyTxt ? `${proyTxt} · ` : ''}${mzTxt ? `${mzTxt} · ` : ''}Lote ${ltTxt}` : ''}
                            </Text>
                          </View>

                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                            <Text style={[styles.tabularNums, { fontSize: 15, fontWeight: '900', color: tokens.exito, marginRight: 4 }]}>
                              S/ {formatoSoles(Number(p.monto || 0))}
                            </Text>

                            <TouchableOpacity
                              style={{
                                flexDirection: 'row',
                                alignItems: 'center',
                                gap: 5,
                                paddingHorizontal: 10,
                                paddingVertical: 6,
                                borderRadius: 6,
                                backgroundColor: tokens.primario,
                              }}
                              onPress={() => handleVerComprobante(p)}
                              activeOpacity={0.85}
                            >
                              <Printer size={13} color={tokens.textoSobrePrimario} />
                              <Text style={{ fontSize: 11, fontWeight: '700', color: tokens.textoSobrePrimario }}>
                                Imprimir Comprobante
                              </Text>
                            </TouchableOpacity>

                            <TouchableOpacity
                              style={{
                                flexDirection: 'row',
                                alignItems: 'center',
                                gap: 5,
                                paddingHorizontal: 10,
                                paddingVertical: 6,
                                borderRadius: 6,
                                backgroundColor: tokens.superficieSuave,
                                borderWidth: 1,
                                borderColor: tokens.borde,
                              }}
                              onPress={() => handleAbrirEmisionParaPagoAnterior(p)}
                              activeOpacity={0.85}
                            >
                              <Receipt size={13} color={tokens.primario} />
                              <Text style={{ fontSize: 11, fontWeight: '700', color: tokens.primario }}>
                                Boleta / Factura
                              </Text>
                            </TouchableOpacity>
                          </View>
                        </View>
                      );
                    })
                  )}
                </ScrollView>
              </View>
            ) : null}
          </View>
        )}

        {/* PESTAÑA PEQUEÑA: PAGO */}
        {!isDesktop && pestaniaMovil === 'pago' && (
          <View style={[styles.rightColCard, styles.mobilePanelCard, { backgroundColor: tokens.superficie, borderColor: tokens.borde }]}>
            <View style={[styles.cardHeaderBar, { backgroundColor: tokens.superficieSuave, borderBottomColor: tokens.borde }]}>
              <View style={styles.rowCenter6}>
                <CreditCard size={14} color={tokens.primario} />
                <Text style={[styles.cardHeaderTitle, { color: tokens.texto }]}>3. PAGO Y FINALIZACIÓN</Text>
              </View>
            </View>

            <ScrollView
              style={styles.internalScroll}
              contentContainerStyle={styles.internalScrollContent}
              showsVerticalScrollIndicator={true}
            >
              <View style={styles.formItemCompact}>
                <Text style={styles.compactLabel}>Método de pago *</Text>
                <View style={styles.segmentedCompact32}>
                  {MEDIOS_PAGO.map((m) => (
                    <TouchableOpacity
                      key={m.val}
                      style={[styles.segmentedCompact32Btn, paymentMethod === m.val && styles.segmentedCompact32BtnActive]}
                      onPress={() => setPaymentMethod(m.val)}
                    >
                      <Text style={[styles.segmentedCompact32BtnText, paymentMethod === m.val && styles.segmentedCompact32BtnTextActive]} numberOfLines={1}>
                        {m.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              <View style={styles.formItemCompact}>
                <Text style={styles.compactLabel}>N° de operación / voucher (opcional)</Text>
                <TextInput
                  style={styles.inputCompact32}
                  placeholder="Ej. OP-482019"
                  value={voucherOperacion}
                  onChangeText={setVoucherOperacion}
                />
              </View>

              <View style={styles.formItemCompact}>
                <Text style={styles.compactLabel}>Observaciones (opcional)</Text>
                <TextInput
                  style={[styles.inputCompact32, { height: 72, textAlignVertical: 'top', paddingTop: 8 }]}
                  placeholder="Detalles sobre esta operación..."
                  value={observacionesPago}
                  onChangeText={setObservacionesPago}
                  multiline
                />
              </View>
            </ScrollView>
          </View>
        )}
      </View>

      {/* BARRA INFERIOR FIJA (56 px, siempre visible) */}
      <View style={styles.barraInferiorFija}>
        {isDesktop ? (
          <>
            {seccionOperacion !== 'cronograma' ? (
              <View style={styles.barraInferiorControlesLeft}>
                {renderControlesPago()}
              </View>
            ) : (
              <View style={styles.barraInferiorResumenCronograma}>
                <Text style={styles.barraInferiorResumenTexto} numberOfLines={1}>
                  Financiamiento: <Text style={{ fontWeight: '700', color: tokens.texto }}>{numCuotasVal} cuotas de S/ {formatearMontoSeguro(cuotaMensualEstimada)}</Text> · Saldo total: S/ {formatearMontoSeguro(saldoAFinanciar)}
                </Text>
              </View>
            )}

            <View style={styles.barraInferiorAccionesRight}>
              {seccionOperacion === 'cronograma' ? (
                <>
                  <TouchableOpacity style={styles.btnBarraSecundario} onPress={handleImprimirCronogramaPDF} activeOpacity={0.8}>
                    <Printer size={15} color={tokens.primario} />
                    <Text style={styles.btnBarraSecundarioText}>Imprimir cronograma</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.btnBarraPrimario, (isGuardandoCronograma || esLoteBloqueadoPorClienteDiferente) && { opacity: 0.5, backgroundColor: '#94A3B8' }]}
                    onPress={handleGuardarCronograma}
                    disabled={isGuardandoCronograma || esLoteBloqueadoPorClienteDiferente}
                    activeOpacity={0.85}
                  >
                    {isGuardandoCronograma ? (
                      <ActivityIndicator size="small" color={tokens.textoSobrePrimario} />
                    ) : (
                      <>
                        <Save size={15} color={tokens.textoSobrePrimario} />
                        <Text style={styles.btnBarraPrimarioText}>Guardar cronograma</Text>
                      </>
                    )}
                  </TouchableOpacity>
                </>
              ) : (
                <>
                  <TouchableOpacity
                    style={styles.btnBarraSecundario}
                    onPress={handleImprimirPagosClientePDF}
                    disabled={isSaving}
                    activeOpacity={0.8}
                  >
                    <Printer size={15} color={tokens.primario} />
                    <Text style={styles.btnBarraSecundarioText}>Imprimir pagos</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.btnBarraSecundario}
                    onPress={() => abrirModalEmisionComprobante()}
                    disabled={isSaving}
                    activeOpacity={0.8}
                  >
                    <Receipt size={15} color={tokens.primario} />
                    <Text style={styles.btnBarraSecundarioText}>Emitir Comprobante</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.btnBarraPrimario, (isSaving || esLoteBloqueadoPorClienteDiferente) && { opacity: 0.5, backgroundColor: '#94A3B8' }]}
                    onPress={() => handleSave(false)}
                    disabled={isSaving || esLoteBloqueadoPorClienteDiferente}
                    activeOpacity={0.85}
                  >
                    {isSaving ? (
                      <ActivityIndicator size="small" color={tokens.textoSobrePrimario} />
                    ) : (
                      <>
                        <CheckCircle2 size={15} color={tokens.textoSobrePrimario} />
                        <Text style={styles.btnBarraPrimarioText}>Procesar pago</Text>
                      </>
                    )}
                  </TouchableOpacity>
                </>
              )}
            </View>
          </>
        ) : (
          <View style={styles.barraInferiorMovilFull}>
            {seccionOperacion === 'cronograma' ? (
              <>
                <TouchableOpacity style={[styles.btnBarraSecundario, { flex: 1 }]} onPress={handleImprimirCronogramaPDF}>
                  <Printer size={15} color={tokens.primario} />
                  <Text style={styles.btnBarraSecundarioText}>Imprimir</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.btnBarraPrimario, { flex: 1.2 }, (isGuardandoCronograma || esLoteBloqueadoPorClienteDiferente) && { opacity: 0.5, backgroundColor: '#94A3B8' }]}
                  onPress={handleGuardarCronograma}
                  disabled={isGuardandoCronograma || esLoteBloqueadoPorClienteDiferente}
                >
                  {isGuardandoCronograma ? (
                    <ActivityIndicator size="small" color={tokens.textoSobrePrimario} />
                  ) : (
                    <>
                      <Save size={15} color={tokens.textoSobrePrimario} />
                      <Text style={styles.btnBarraPrimarioText}>Guardar</Text>
                    </>
                  )}
                </TouchableOpacity>
              </>
            ) : (
              <>
                <TouchableOpacity
                  style={[styles.btnBarraSecundario, { flex: 0.9 }]}
                  onPress={handleImprimirPagosClientePDF}
                  disabled={isSaving}
                >
                  <Printer size={15} color={tokens.primario} />
                  <Text style={styles.btnBarraSecundarioText}>Imprimir</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.btnBarraSecundario, { flex: 1 }]}
                  onPress={() => abrirModalEmisionComprobante()}
                  disabled={isSaving}
                >
                  <Receipt size={15} color={tokens.primario} />
                  <Text style={styles.btnBarraSecundarioText}>Emitir Comprobante</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.btnBarraPrimario, { flex: 1.2 }, (isSaving || esLoteBloqueadoPorClienteDiferente) && { opacity: 0.5, backgroundColor: '#94A3B8' }]}
                  onPress={() => handleSave(false)}
                  disabled={isSaving || esLoteBloqueadoPorClienteDiferente}
                >
                  {isSaving ? (
                    <ActivityIndicator size="small" color={tokens.textoSobrePrimario} />
                  ) : (
                    <>
                      <CheckCircle2 size={15} color={tokens.textoSobrePrimario} />
                      <Text style={styles.btnBarraPrimarioText}>Procesar pago</Text>
                    </>
                  )}
                </TouchableOpacity>
              </>
            )}
          </View>
        )}
      </View>
        </>
      )}

      {/* ======================================================== */}
      {/* MODAL: BUSCAR / REGISTRAR CLIENTE                         */}
      {/* ======================================================== */}
      <AppModal legacyContent
        visible={modalClienteVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setModalClienteVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <View style={styles.rowCenter10}>
                <View style={styles.modalHeaderIconBox}>
                  <Users size={20} color={tokens.textoSobrePrimario} />
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={styles.modalHeaderTitle}>
                    {activeClientSlotIndex >= 0 ? 'Seleccionar cliente' : 'Agregar cliente / propietario'}
                  </Text>
                  <Text style={styles.modalHeaderSub}>Selecciona 1 o varios clientes para el cobro</Text>
                </View>
              </View>

              <TouchableOpacity style={styles.modalCloseBtn} onPress={() => setModalClienteVisible(false)}>
                <X size={20} color={tokens.texto} />
              </TouchableOpacity>
            </View>

            <View style={styles.modalTabsRow}>
              <TouchableOpacity
                style={[styles.modalTabBtn, modalClientTab === 'buscar' && styles.modalTabBtnActive]}
                onPress={() => {
                  setModalClientTab('buscar');
                  setSearchClientQuery('');
                }}
              >
                <Search size={14} color={modalClientTab === 'buscar' ? tokens.textoSobrePrimario : tokens.textoSuave} />
                <Text style={[styles.modalTabBtnText, modalClientTab === 'buscar' && styles.modalTabBtnTextActive]} numberOfLines={1}>
                  Todos ({clientesList.length})
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.modalTabBtn, modalClientTab === 'nuevo' && styles.modalTabBtnActive]}
                onPress={() => setModalClientTab('nuevo')}
              >
                <Plus size={14} color={modalClientTab === 'nuevo' ? tokens.textoSobrePrimario : tokens.textoSuave} />
                <Text style={[styles.modalTabBtnText, modalClientTab === 'nuevo' && styles.modalTabBtnTextActive]} numberOfLines={1}>
                  Registrar Nuevo Cliente
                </Text>
              </TouchableOpacity>
            </View>

            {modalClientTab === 'buscar' ? (
              <>
                <View style={styles.searchContainer}>
                  <View style={styles.searchInputBox}>
                    <User size={18} color={tokens.textoSuave} />
                    <TextInput
                      style={styles.searchTextInput}
                      placeholder="Buscar por DNI o nombre..."
                      value={searchClientQuery}
                      onChangeText={setSearchClientQuery}
                      autoFocus={true}
                    />
                    {searchClientQuery.length > 0 && (
                      <TouchableOpacity onPress={() => setSearchClientQuery('')}>
                        <X size={16} color={tokens.textoSuave} />
                      </TouchableOpacity>
                    )}
                  </View>

                  <TouchableOpacity style={styles.refreshIconBtn} onPress={cargarClientes} disabled={isLoadingClientes}>
                    {isLoadingClientes ? (
                      <ActivityIndicator size="small" color={tokens.primario} />
                    ) : (
                      <Search size={18} color={tokens.texto} />
                    )}
                  </TouchableOpacity>
                </View>

                <ScrollView style={styles.modalListScroll} showsVerticalScrollIndicator={true}>
                  {isLoadingClientes ? (
                    <View style={styles.loadingModalBox}>
                      <ActivityIndicator size="large" color={tokens.primario} />
                      <Text style={styles.loadingModalText}>Cargando clientes...</Text>
                    </View>
                  ) : filteredClientes.length === 0 ? (
                    <View style={styles.emptyModalBox}>
                      <Users size={40} color={tokens.textoSuave} />
                      <Text style={styles.emptyModalTitle}>No se encontraron clientes</Text>
                      <Text style={styles.emptyModalSub}>
                        {searchClientQuery ? `No hay coincidencias para "${searchClientQuery}"` : 'No hay clientes registrados.'}
                      </Text>
                      <TouchableOpacity style={styles.modalNewBtn} onPress={() => setModalClientTab('nuevo')}>
                        <Plus size={16} color={tokens.textoSobrePrimario} />
                        <Text style={styles.modalNewBtnText}>Registrar nuevo cliente</Text>
                      </TouchableOpacity>
                    </View>
                  ) : (
                    filteredClientes.map((cliente) => {
                      const isAdded = selectedClients.some(c => c.id === cliente.id);
                      const isPrimary = selectedClients.length > 0 && selectedClients[0].id === cliente.id;
                      const isInteresado = (cliente.estado || '').trim().toLowerCase() === 'interesado';
                      const dni = cliente.dni || getDniForPerson(cliente.id, cliente.nombre || '');
                      return (
                        <TouchableOpacity
                          key={cliente.id}
                          style={[
                            styles.clientCardItem,
                            isInteresado && {
                              backgroundColor: tokens.esOscuro ? 'rgba(250, 204, 21, 0.28)' : '#FEF08A',
                              borderColor: '#EAB308',
                              borderWidth: 1.5,
                            },
                            isAdded && styles.clientCardItemSelected
                          ]}
                          onPress={() => handleClientCardPress(cliente)}
                          {...({ onDoubleClick: () => handleDobleClicCliente(cliente) } as any)}
                          activeOpacity={0.7}
                        >
                          <View style={[
                            styles.clientCardAvatar,
                            isInteresado && !isAdded && { backgroundColor: '#FACC15', borderColor: '#CA8A04' },
                            isAdded && styles.clientCardAvatarSelected
                          ]}>
                            <Text style={[
                              styles.clientCardAvatarText,
                              isInteresado && !isAdded && { color: '#422006' },
                              isAdded && { color: tokens.textoSobrePrimario }
                            ]}>
                              {(cliente.nombre || 'C').charAt(0).toUpperCase()}
                            </Text>
                          </View>

                          <View style={{ flex: 1, marginLeft: 12, minWidth: 0 }}>
                            <View style={styles.rowBetween}>
                              <Text style={[styles.clientCardName, { flexShrink: 1 }]} numberOfLines={1}>{cliente.nombre || cliente.name}</Text>
                              <View style={styles.rowCenter6}>
                                {isAdded && (
                                  <View style={[styles.clientStatusBadge, { backgroundColor: isPrimary ? tokens.exitoSuave : tokens.primarioSuave }]}>
                                    <Text style={[styles.clientStatusText, { color: isPrimary ? tokens.exito : tokens.primario }]}>
                                      {isPrimary ? 'Titular' : 'Co-propietario'}
                                    </Text>
                                  </View>
                                )}
                                {cliente.estado && (
                                  <View style={[
                                    styles.clientStatusBadge,
                                    cliente.estado === 'Activo' && { backgroundColor: tokens.exitoSuave },
                                    isInteresado && { backgroundColor: '#FACC15' },
                                  ]}>
                                    <Text style={[
                                      styles.clientStatusText,
                                      cliente.estado === 'Activo' && { color: tokens.exito },
                                      isInteresado && { color: '#422006', fontWeight: '800' },
                                    ]}>
                                      {cliente.estado}
                                    </Text>
                                  </View>
                                )}
                              </View>
                            </View>

                            <View style={styles.clientMetaRow}>
                              {dni ? (
                                <View style={styles.dniBadge}>
                                  <CreditCard size={12} color={tokens.primario} />
                                  <Text style={styles.dniBadgeText}>DNI: {dni}</Text>
                                </View>
                              ) : null}

                              {(cliente.telefono || cliente.phone) ? (
                                <View style={styles.clientMetaItem}>
                                  <Phone size={12} color={tokens.textoSuave} />
                                  <Text style={styles.clientMetaText}>{cliente.telefono || cliente.phone}</Text>
                                </View>
                              ) : null}

                              {(cliente.email || cliente.correo) ? (
                                <View style={styles.clientMetaItem}>
                                  <Mail size={12} color={tokens.textoSuave} />
                                  <Text style={styles.clientMetaText} numberOfLines={1}>{cliente.email || cliente.correo}</Text>
                                </View>
                              ) : null}
                            </View>

                            {(cliente.proyectoInteresadoTitulo || cliente.loteInteresado) ? (
                              <View style={styles.clientProjectTag}>
                                <MapPin size={12} color={tokens.primario} />
                                <Text style={styles.clientProjectTagText}>
                                  {cliente.proyectoInteresadoTitulo ? `${cliente.proyectoInteresadoTitulo}` : ''}
                                  {cliente.loteInteresado ? ` • Lote: ${cliente.loteInteresado}` : ''}
                                </Text>
                              </View>
                            ) : null}
                          </View>

                          <View style={[styles.selectActionBtn, isAdded && styles.selectActionBtnActive]}>
                            {isAdded ? (
                              <Check size={16} color={tokens.textoSobrePrimario} />
                            ) : (
                              <Text style={styles.selectActionBtnText}>Elegir</Text>
                            )}
                          </View>
                        </TouchableOpacity>
                      );
                    })
                  )}
                </ScrollView>
              </>
            ) : (
              <ScrollView style={styles.modalFormScroll} showsVerticalScrollIndicator={true}>
                <View style={styles.quickClientFormBox}>
                  <Text style={styles.quickFormTitle}>Registrar nuevo cliente</Text>
                  <Text style={styles.quickFormSub}>
                    Se guarda en la base de datos y se agrega de inmediato a este cobro
                  </Text>

                  <View style={styles.quickFormField}>
                    <Text style={styles.quickFieldLabel}>Nombres y apellidos *</Text>
                    <TextInput
                      style={styles.quickInput}
                      placeholder="Ej. Roberto Carlos Méndez"
                      value={nuevoClienteNombre}
                      onChangeText={(val) => setNuevoClienteNombre(val.replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑüÜ\s'-]/g, ''))}
                    />
                  </View>

                  <View style={styles.quickFormField}>
                    <Text style={styles.quickFieldLabel}>DNI (8 dígitos) *</Text>
                    <TextInput
                      style={styles.quickInput}
                      placeholder="Ej. 72839102"
                      value={nuevoClienteDni}
                      onChangeText={(val) => setNuevoClienteDni(val.replace(/\D/g, '').slice(0, 8))}
                      keyboardType="numeric"
                      maxLength={8}
                    />
                  </View>

                  <View style={styles.quickFormField}>
                    <Text style={styles.quickFieldLabel}>Teléfono / celular (9 dígitos)</Text>
                    <TextInput
                      style={styles.quickInput}
                      placeholder="Ej. 987654321"
                      value={nuevoClienteTelefono}
                      onChangeText={(val) => setNuevoClienteTelefono(val.replace(/\D/g, '').slice(0, 9))}
                      keyboardType="phone-pad"
                      maxLength={9}
                    />
                  </View>

                  <View style={styles.quickFormField}>
                    <Text style={styles.quickFieldLabel}>Correo electrónico</Text>
                    <TextInput
                      style={styles.quickInput}
                      placeholder="Ej. roberto.mendez@gmail.com"
                      value={nuevoClienteEmail}
                      onChangeText={(val) => setNuevoClienteEmail(val.trim().toLowerCase())}
                      keyboardType="email-address"
                      autoCapitalize="none"
                    />
                  </View>

                  <TouchableOpacity
                    style={[styles.saveNewClientBtn, isSavingNuevoCliente && { opacity: 0.7 }]}
                    onPress={handleCrearNuevoCliente}
                    disabled={isSavingNuevoCliente}
                  >
                    {isSavingNuevoCliente ? (
                      <ActivityIndicator size="small" color={tokens.textoSobrePrimario} />
                    ) : (
                      <>
                        <Save size={16} color={tokens.textoSobrePrimario} />
                        <Text style={styles.saveNewClientBtnText}>Guardar y agregar</Text>
                      </>
                    )}
                  </TouchableOpacity>
                </View>
              </ScrollView>
            )}

            <View style={styles.modalFooter}>
              <Text style={styles.modalFooterCount}>
                Seleccionados: {selectedClients.length} {selectedClients.length === 1 ? 'cliente' : 'clientes'}
              </Text>
              <TouchableOpacity
                style={[styles.modalCancelBtn, { backgroundColor: tokens.primario }]}
                onPress={() => setModalClienteVisible(false)}
              >
                <Text style={[styles.modalCancelBtnText, { color: tokens.textoSobrePrimario, fontWeight: '800' }]}>
                  Confirmar ({selectedClients.length})
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </AppModal>

      {/* ======================================================== */}
      {/* MODAL: BUSCAR ASESOR                                      */}
      {/* ======================================================== */}
      <AppModal legacyContent
        visible={modalAsesorVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setModalAsesorVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <View style={styles.rowCenter10}>
                <View style={[styles.modalHeaderIconBox, { backgroundColor: tokens.primario }]}>
                  <UserCheck size={20} color={tokens.textoSobrePrimario} />
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={styles.modalHeaderTitle}>Seleccionar asesor</Text>
                  <Text style={styles.modalHeaderSub}>Busque por DNI o nombre</Text>
                </View>
              </View>

              <TouchableOpacity style={styles.modalCloseBtn} onPress={() => setModalAsesorVisible(false)}>
                <X size={20} color={tokens.texto} />
              </TouchableOpacity>
            </View>

            <View style={styles.searchContainer}>
              <View style={styles.searchInputBox}>
                <Search size={18} color={tokens.textoSuave} />
                <TextInput
                  style={styles.searchTextInput}
                  placeholder="Buscar por DNI o nombre..."
                  value={searchAsesorQuery}
                  onChangeText={setSearchAsesorQuery}
                  autoFocus={true}
                />
                {searchAsesorQuery.length > 0 && (
                  <TouchableOpacity onPress={() => setSearchAsesorQuery('')}>
                    <X size={16} color={tokens.textoSuave} />
                  </TouchableOpacity>
                )}
              </View>

              <TouchableOpacity style={styles.refreshIconBtn} onPress={cargarAsesores} disabled={isLoadingAsesores}>
                {isLoadingAsesores ? (
                  <ActivityIndicator size="small" color={tokens.primario} />
                ) : (
                  <RefreshCw size={18} color={tokens.texto} />
                )}
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalListScroll} showsVerticalScrollIndicator={true}>
              {isLoadingAsesores ? (
                <View style={styles.loadingModalBox}>
                  <ActivityIndicator size="large" color={tokens.primario} />
                  <Text style={styles.loadingModalText}>Cargando asesores...</Text>
                </View>
              ) : filteredAsesores.length === 0 ? (
                <View style={styles.emptyModalBox}>
                  <Users size={40} color={tokens.textoSuave} />
                  <Text style={styles.emptyModalTitle}>No se encontraron asesores</Text>
                  <Text style={styles.emptyModalSub}>
                    {searchAsesorQuery ? `No hay coincidencias para "${searchAsesorQuery}"` : 'No hay asesores registrados en el sistema.'}
                  </Text>
                </View>
              ) : (
                filteredAsesores.map((asesor) => {
                  const isSelected = asesorId === asesor.id;
                  const dni = asesor.dni || getDniForPerson(asesor.id, asesor.nombre || '');
                  return (
                    <TouchableOpacity
                      key={asesor.id}
                      style={[styles.clientCardItem, isSelected && { borderColor: tokens.campoBordeFoco, backgroundColor: tokens.primarioSuave }]}
                      onPress={() => handleSelectAsesor(asesor)}
                      activeOpacity={0.7}
                    >
                      <View style={[styles.clientCardAvatar, isSelected && { backgroundColor: tokens.primario }]}>
                        <Text style={[styles.clientCardAvatarText, isSelected && { color: tokens.textoSobrePrimario }]}>
                          {(asesor.nombre || 'A').charAt(0).toUpperCase()}
                        </Text>
                      </View>

                      <View style={{ flex: 1, marginLeft: 12, minWidth: 0 }}>
                        <View style={styles.rowBetween}>
                          <Text style={[styles.clientCardName, { flexShrink: 1 }]} numberOfLines={1}>{asesor.nombre || asesor.name}</Text>
                          <View style={[
                            styles.clientStatusBadge,
                            asesor.activo ? { backgroundColor: tokens.exitoSuave } : { backgroundColor: tokens.errorSuave },
                          ]}>
                            <Text style={[
                              styles.clientStatusText,
                              asesor.activo ? { color: tokens.exito } : { color: tokens.error },
                            ]}>
                              {asesor.activo ? 'Activo' : 'Inactivo'}
                            </Text>
                          </View>
                        </View>

                        <View style={styles.clientMetaRow}>
                          {dni ? (
                            <View style={styles.dniBadge}>
                              <CreditCard size={12} color={tokens.primario} />
                              <Text style={styles.dniBadgeText}>DNI: {dni}</Text>
                            </View>
                          ) : null}

                          {(asesor.telefono || asesor.phone) ? (
                            <View style={styles.clientMetaItem}>
                              <Phone size={12} color={tokens.textoSuave} />
                              <Text style={styles.clientMetaText}>{asesor.telefono || asesor.phone}</Text>
                            </View>
                          ) : null}

                          {(asesor.email || asesor.correo) ? (
                            <View style={styles.clientMetaItem}>
                              <Mail size={12} color={tokens.textoSuave} />
                              <Text style={styles.clientMetaText} numberOfLines={1}>{asesor.email || asesor.correo}</Text>
                            </View>
                          ) : null}
                        </View>

                        {(asesor.rol || asesor.totalVentas != null || asesor.calificacion != null) && (
                          <View style={[styles.clientProjectTag, { backgroundColor: tokens.primarioSuave }]}>
                            <Briefcase size={12} color={tokens.primario} />
                            <Text style={[styles.clientProjectTagText, { color: tokens.primario }]}>
                              {[
                                asesor.rol,
                                asesor.totalVentas != null ? `${asesor.totalVentas} ventas` : null,
                                asesor.calificacion != null ? `★ ${asesor.calificacion}` : null,
                              ].filter(Boolean).join(' • ')}
                            </Text>
                          </View>
                        )}
                      </View>

                      <View style={[styles.selectActionBtn, isSelected && { backgroundColor: tokens.primario, borderColor: tokens.campoBordeFoco }]}>
                        {isSelected ? (
                          <Check size={16} color={tokens.textoSobrePrimario} />
                        ) : (
                          <Text style={styles.selectActionBtnText}>Elegir</Text>
                        )}
                      </View>
                    </TouchableOpacity>
                  );
                })
              )}
            </ScrollView>

            <View style={styles.modalFooter}>
              <Text style={styles.modalFooterCount}>
                Total: {filteredAsesores.length} {filteredAsesores.length === 1 ? 'asesor' : 'asesores'}
              </Text>
              <TouchableOpacity style={styles.modalCancelBtn} onPress={() => setModalAsesorVisible(false)}>
                <Text style={styles.modalCancelBtnText}>Cerrar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </AppModal>

      {/* ======================================================== */}
      {/* MODAL: SELECCIONAR PROYECTO                               */}
      {/* ======================================================== */}
      <AppModal legacyContent
        visible={modalProyectoVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setModalProyectoVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { maxWidth: 540 }]}>
            <View style={styles.modalHeader}>
              <View style={styles.rowCenter10}>
                <View style={styles.modalHeaderIconBox}>
                  <Building2 size={20} color={tokens.textoSobrePrimario} />
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={styles.modalHeaderTitle}>Seleccionar proyecto</Text>
                  <Text style={styles.modalHeaderSub}>Carga sus manzanas y lotes</Text>
                </View>
              </View>
              <TouchableOpacity style={styles.modalCloseBtn} onPress={() => setModalProyectoVisible(false)}>
                <X size={20} color={tokens.texto} />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalListScroll}>
              {[...proyectosList]
                .sort((a, b) =>
                  (a.titulo || a.title || '').trim().localeCompare((b.titulo || b.title || '').trim(), 'es', { sensitivity: 'base', numeric: true })
                )
                .map((p) => {
                  const isSelected = p.id === selectedProjectId;
                  return (
                    <PickerItemCard
                      key={p.id}
                      title={p.titulo || p.title}
                      subtitle={p.ubicacion || p.location || 'Sin ubicación'}
                      isSelected={isSelected}
                      activeColor={tokens.primario}
                      icon={({ isHovered }) => (
                        <Building2
                          size={24}
                          color={isSelected ? tokens.primario : isHovered ? tokens.primario : tokens.textoSuave}
                        />
                      )}
                      onPress={() => handleSelectProyecto(p)}
                    />
                  );
                })}
            </ScrollView>

            <View style={styles.modalFooter}>
              <Text style={styles.modalFooterCount}>{proyectosList.length} proyectos registrados</Text>
              <TouchableOpacity style={styles.modalCancelBtn} onPress={() => setModalProyectoVisible(false)}>
                <Text style={styles.modalCancelBtnText}>Cerrar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </AppModal>

      {/* MODAL: SELECCIONAR MANZANA */}
      <SeleccionarManzanaModal
        visible={modalManzanaVisible}
        onClose={() => setModalManzanaVisible(false)}
        proyectoNombre={selectedProjectTitle}
        manzanas={manzanasList}
        selectedManzanaId={selectedManzanaId}
        selectedManzanaNombre={selectedManzanaNombre}
        onSelectManzana={(m) => handleSelectManzana(m as any)}
      />

      {/* ======================================================== */}
      {/* MODAL: SELECCIONAR LOTE                                   */}
      {/* ======================================================== */}
      <AppModal legacyContent
        visible={modalLoteVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setModalLoteVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { maxWidth: 580 }]}>
            <View style={styles.modalHeader}>
              <View style={styles.rowCenter10}>
                <View style={[styles.modalHeaderIconBox, { backgroundColor: tokens.primario }]}>
                  <Grid size={20} color={tokens.textoSobrePrimario} />
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={styles.modalHeaderTitle}>Seleccionar lote</Text>
                  <Text style={styles.modalHeaderSub} numberOfLines={1}>
                    {selectedManzanaNombre} en {selectedProjectTitle}
                  </Text>
                </View>
              </View>
              <TouchableOpacity style={styles.modalCloseBtn} onPress={() => setModalLoteVisible(false)}>
                <X size={20} color={tokens.texto} />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalListScroll}>
              {lotesDeManzana.length === 0 ? (
                <View style={styles.emptyModalBox}>
                  <Grid size={36} color={tokens.textoSuave} />
                  <Text style={styles.emptyModalTitle}>No hay lotes en esta manzana</Text>
                  <Text style={styles.emptyModalSub}>
                    Puedes registrar lotes desde "Registrar Lote".
                  </Text>
                </View>
              ) : (
                lotesDeManzana.map((lt) => {
                  const isSelected = lotNumber === lt.numero || selectedLoteId === lt.id;
                  const isDisponible = lt.estado === 'Disponible';
                  const isReservado = lt.estado === 'Reservado';
                  const isVendido = lt.estado === 'Vendido';
                  const datosLote = [
                    lt.area != null ? `${lt.area} m²` : null,
                    lt.precio != null ? `Ref: S/ ${formatoSoles(Number(lt.precio))}` : null,
                  ].filter(Boolean).join(' • ');

                  return (
                    <PickerItemCard
                      key={lt.id}
                      title={`Lote ${lt.numero}`}
                      subtitle={datosLote || undefined}
                      isSelected={isSelected}
                      activeColor={tokens.primario}
                      activeBgColor={tokens.primarioSuave}
                      icon={() => (
                        <View style={styles.loteBadgeNumber}>
                          <Text style={styles.loteBadgeNumberText}>{lt.numero}</Text>
                        </View>
                      )}
                      rightComponent={
                        <View style={styles.rowCenter6}>
                          <View style={[
                            styles.loteStatusMiniBadge,
                            isDisponible && { backgroundColor: tokens.exitoSuave },
                            isReservado && { backgroundColor: tokens.advertenciaSuave },
                            isVendido && { backgroundColor: tokens.errorSuave },
                          ]}>
                            <Text style={[
                              styles.loteStatusMiniText,
                              isDisponible && { color: tokens.exito },
                              isReservado && { color: tokens.advertencia },
                              isVendido && { color: tokens.error },
                            ]}>
                              {lt.estado || '—'}
                            </Text>
                          </View>
                          {isSelected ? (
                            <View style={styles.checkPill}>
                              <Check size={14} color={tokens.textoSobrePrimario} />
                            </View>
                          ) : (
                            <View style={styles.selectActionBtn}>
                              <Text style={styles.selectActionBtnText}>Elegir</Text>
                            </View>
                          )}
                        </View>
                      }
                      onPress={() => handleSelectLote(lt)}
                    />
                  );
                })
              )}
            </ScrollView>

            <View style={styles.modalFooter}>
              <Text style={styles.modalFooterCount}>{lotesDeManzana.length} lotes en esta manzana</Text>
              <TouchableOpacity style={styles.modalCancelBtn} onPress={() => setModalLoteVisible(false)}>
                <Text style={styles.modalCancelBtnText}>Cerrar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </AppModal>

      {/* ======================================================== */}
      {/* MODAL: RECIBO OFICIAL                                     */}
      {/* ======================================================== */}
      <AppModal legacyContent
        visible={modalReciboVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setModalReciboVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.reciboModalCard}>
            <View style={styles.reciboModalHeader}>
              <View style={styles.rowCenter10}>
                <View style={styles.reciboHeaderIconBox}>
                  <FileText size={20} color={tokens.exito} />
                </View>
                <View>
                  <Text style={styles.reciboModalTitle}>Recibo de pago oficial</Text>
                  <Text style={styles.reciboModalSub}>Comprobante digital de transacción</Text>
                </View>
              </View>
              <TouchableOpacity
                style={styles.modalCloseBtn}
                onPress={() => {
                  setModalReciboVisible(false);
                  setReciboEmitido(null);
                  setVistaActual('listado');
                  cargarListadoPagosYComprobantes();
                  if (onBack) onBack();
                }}
              >
                <X size={20} color={tokens.texto} />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.reciboScrollBody} contentContainerStyle={{ paddingBottom: 20 }}>
              {reciboEmitido && (
                <View style={styles.reciboPaper}>
                  <View style={styles.reciboPaperHeader}>
                    <View style={[styles.rowCenter10, { flex: 1, minWidth: 0 }]}>
                      <View style={{ width: 44, height: 44, borderRadius: 8, backgroundColor: tokens.primario, justifyContent: 'center', alignItems: 'center' }}>
                        <Building2 size={24} color={tokens.textoSobrePrimario} />
                      </View>
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Text style={styles.reciboPaperCompany}>{empresaData?.nombre || 'Recibo de pago'}</Text>
                        {empresaData?.ruc ? <Text style={styles.reciboPaperRuc}>RUC: {empresaData.ruc}</Text> : null}
                        {empresaData?.direccion ? (
                          <Text style={{ fontSize: 11, color: tokens.textoSuave }}>{empresaData.direccion}</Text>
                        ) : null}
                      </View>
                    </View>
                    <View style={styles.reciboNumeroBadge}>
                      <Text style={styles.reciboNumeroBadgeLabel}>
                        {reciboEmitido.tipoComprobante ? reciboEmitido.tipoComprobante.toUpperCase() : 'N° RECIBO'}
                      </Text>
                      <Text style={styles.reciboNumeroBadgeVal}>{reciboEmitido.numeroComprobante || reciboEmitido.nroRecibo}</Text>
                    </View>
                  </View>

                  <View style={styles.reciboDividerDashed} />

                  <View style={styles.reciboRowTwoCols}>
                    <View>
                      <Text style={styles.reciboFieldLabel}>FECHA Y HORA:</Text>
                      <Text style={styles.reciboFieldValue}>{reciboEmitido.fechaHora}</Text>
                    </View>
                    <View style={{ alignItems: 'flex-end', flexShrink: 1 }}>
                      <Text style={styles.reciboFieldLabel}>TIPO DE OPERACIÓN:</Text>
                      <Text style={[styles.reciboFieldValue, { color: tokens.exito, fontWeight: '800' }]}>
                        {reciboEmitido.operacion}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.reciboSectionBox}>
                    <Text style={styles.reciboSectionBoxTitle}>
                      {reciboEmitido.tipoComprobante === 'Factura' ? 'DATOS DE LA EMPRESA / ADQUIRIENTE (FACTURA)' : 'DATOS DEL COMPRADOR / ADQUIRIENTE (BOLETA)'}
                    </Text>
                    {reciboEmitido.tipoComprobante === 'Factura' ? (
                      <View style={{ gap: 4 }}>
                        <View style={styles.reciboRowTwoCols}>
                          <Text style={styles.reciboItemText}>R.U.C.:</Text>
                          <Text style={[styles.reciboItemValBold, { fontFamily: 'monospace', color: tokens.primario }]}>
                            {reciboEmitido.numeroDocumento || (reciboEmitido.clientesLista?.[0]?.dni) || ''}
                          </Text>
                        </View>
                        <View style={styles.reciboRowTwoCols}>
                          <Text style={styles.reciboItemText}>Razón Social:</Text>
                          <Text style={[styles.reciboItemValBold, { flexShrink: 1, textAlign: 'right' }]}>
                            {decodeHtmlEntities(reciboEmitido.nombreCliente || reciboEmitido.clientesNombres || clientName)}
                          </Text>
                        </View>
                        {reciboEmitido.direccion ? (
                          <View style={styles.reciboRowTwoCols}>
                            <Text style={styles.reciboItemText}>Dirección Fiscal:</Text>
                            <Text style={[styles.reciboItemVal, { flexShrink: 1, textAlign: 'right', fontSize: 11 }]}>
                              {decodeHtmlEntities(reciboEmitido.direccion)}
                            </Text>
                          </View>
                        ) : null}
                      </View>
                    ) : (
                      <View style={{ gap: 4 }}>
                        <View style={styles.reciboRowTwoCols}>
                          <Text style={styles.reciboItemText}>D.N.I.:</Text>
                          <Text style={[styles.reciboItemValBold, { fontFamily: 'monospace', color: tokens.primario }]}>
                            {reciboEmitido.numeroDocumento || (reciboEmitido.clientesLista?.[0]?.dni) || ''}
                          </Text>
                        </View>
                        <View style={styles.reciboRowTwoCols}>
                          <Text style={styles.reciboItemText}>Comprador / Titular:</Text>
                          <Text style={[styles.reciboItemValBold, { flexShrink: 1, textAlign: 'right' }]}>
                            {decodeHtmlEntities(reciboEmitido.nombreCliente || reciboEmitido.clientesNombres || clientName)}
                          </Text>
                        </View>
                        {reciboEmitido.direccion ? (
                          <View style={styles.reciboRowTwoCols}>
                            <Text style={styles.reciboItemText}>Dirección:</Text>
                            <Text style={[styles.reciboItemVal, { flexShrink: 1, textAlign: 'right', fontSize: 11 }]}>
                              {decodeHtmlEntities(reciboEmitido.direccion)}
                            </Text>
                          </View>
                        ) : null}
                        {Array.isArray(reciboEmitido?.clientesLista) && reciboEmitido.clientesLista.length > 1 && (
                          <View style={{ marginTop: 6, paddingTop: 6, borderTopWidth: 1, borderTopColor: tokens.borde }}>
                            <Text style={{ fontSize: 10, fontWeight: '700', color: tokens.textoSuave, marginBottom: 2 }}>Co-propietarios:</Text>
                            {reciboEmitido.clientesLista.slice(1).map((cli: any, idx: number) => (
                              <Text key={cli.id || idx} style={{ fontSize: 11, color: tokens.texto }}>
                                • {cli.nombre || cli.name} {cli.dni ? `(DNI: ${cli.dni})` : ''}
                              </Text>
                            ))}
                          </View>
                        )}
                      </View>
                    )}
                  </View>

                  <View style={styles.reciboSectionBox}>
                    <Text style={styles.reciboSectionBoxTitle}>DATOS DEL INMUEBLE</Text>
                    <View style={styles.reciboRowTwoCols}>
                      <Text style={styles.reciboItemText}>Proyecto:</Text>
                      <Text style={styles.reciboItemValBold}>{reciboEmitido.proyecto}</Text>
                    </View>
                    <View style={styles.reciboRowTwoCols}>
                      <Text style={styles.reciboItemText}>Ubicación:</Text>
                      <Text style={styles.reciboItemValBold}>Manzana {reciboEmitido.manzana} - Lote {reciboEmitido.lote}</Text>
                    </View>
                    <View style={styles.reciboRowTwoCols}>
                      <Text style={styles.reciboItemText}>Estado resultante:</Text>
                      <Text style={[styles.reciboItemValBold, { color: reciboEmitido.nuevoEstadoLote === 'Vendido' ? tokens.error : tokens.advertencia }]}>
                        {reciboEmitido.nuevoEstadoLote.toUpperCase()}
                      </Text>
                    </View>
                    <View style={styles.reciboRowTwoCols}>
                      <Text style={styles.reciboItemText}>Asesor a cargo:</Text>
                      <Text style={styles.reciboItemValBold}>
                        {decodeHtmlEntities(reciboEmitido.asesor)}{selectedAsesorData?.dni ? ` (DNI: ${selectedAsesorData.dni})` : ''}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.reciboSectionBox}>
                    <Text style={styles.reciboSectionBoxTitle}>DETALLE DE LA OPERACIÓN</Text>
                    <View style={styles.reciboRowTwoCols}>
                      <Text style={styles.reciboItemText}>Concepto:</Text>
                      <Text style={[styles.reciboItemValBold, { flexShrink: 1, textAlign: 'right' }]}>{decodeHtmlEntities(reciboEmitido.concepto)}</Text>
                    </View>
                    {obtenerDesgloseAmortizaciones(reciboEmitido).length > 0 && (
                      <View style={{ marginTop: 6, marginBottom: 4, padding: 8, backgroundColor: tokens.superficieSuave, borderRadius: 6, borderWidth: 1, borderColor: tokens.borde }}>
                        <Text style={{ fontSize: 11, fontWeight: '700', color: tokens.texto, marginBottom: 4 }}>
                          Desglose de Amortización:
                        </Text>
                        {obtenerDesgloseAmortizaciones(reciboEmitido).map((it, idx) => (
                          <View key={idx} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 2 }}>
                            <Text style={{ fontSize: 11, color: tokens.textoSuave }}>• {it.concepto}</Text>
                            <Text style={{ fontSize: 11, fontWeight: '700', color: tokens.primario }}>S/ {formatearMontoSeguro(it.monto)}</Text>
                          </View>
                        ))}
                      </View>
                    )}
                    <View style={styles.reciboRowTwoCols}>
                      <Text style={styles.reciboItemText}>Método de pago:</Text>
                      <Text style={styles.reciboItemVal}>{reciboEmitido.metodoPago}</Text>
                    </View>
                    <View style={styles.reciboRowTwoCols}>
                      <Text style={styles.reciboItemText}>N° operación / voucher:</Text>
                      <Text style={styles.reciboItemVal}>{reciboEmitido.nroOperacion}</Text>
                    </View>
                    {reciboEmitido.vigencia && (
                      <View style={styles.reciboRowTwoCols}>
                        <Text style={styles.reciboItemText}>Vigencia de reserva:</Text>
                        <Text style={[styles.reciboItemValBold, { color: tokens.primario }]}>{reciboEmitido.vigencia}</Text>
                      </View>
                    )}
                    {reciboEmitido.observaciones && (
                      <View style={{ marginTop: 4 }}>
                        <Text style={styles.reciboItemText}>Observaciones:</Text>
                        <Text style={[styles.reciboItemVal, { fontSize: 11, fontStyle: 'italic', marginTop: 2 }]}>
                          {reciboEmitido.observaciones}
                        </Text>
                      </View>
                    )}
                  </View>

                  <View style={styles.reciboSectionBox}>
                    <Text style={styles.reciboSectionBoxTitle}>LIQUIDACIÓN TRIBUTARIA E IGV</Text>
                    {(() => {
                      const sistemaAfecto = configuracionSistema?.ventaAfectaIgv === true;
                      const esAfecta = sistemaAfecto || reciboEmitido.ventaAfectaIgv === true;
                      const pctVal = Number(configuracionSistema?.porcentajeIgv ?? reciboEmitido.porcentajeIgv ?? 18);
                      const totalNum = Number(reciboEmitido.monto || reciboEmitido.montoTotal || 0);
                      const subtotalVal = esAfecta && pctVal > 0
                        ? Math.round((totalNum / (1 + (pctVal / 100))) * 100) / 100
                        : totalNum;
                      const igvVal = esAfecta && pctVal > 0
                        ? Math.round((totalNum - subtotalVal) * 100) / 100
                        : 0;
                      return (
                        <>
                          <View style={styles.reciboRowTwoCols}>
                            <Text style={styles.reciboItemText}>
                              {esAfecta ? 'Subtotal / Base imponible:' : 'Op. Inafecta / Subtotal:'}
                            </Text>
                            <Text style={styles.reciboItemValBold}>
                              S/ {formatearMontoSeguro(subtotalVal)}
                            </Text>
                          </View>
                          <View style={styles.reciboRowTwoCols}>
                            <Text style={styles.reciboItemText}>
                              I.G.V. ({esAfecta ? `${pctVal.toFixed(2)}%` : '0.00% - INAFECTO'}):
                            </Text>
                            <Text style={styles.reciboItemValBold}>
                              S/ {formatearMontoSeguro(igvVal)}
                            </Text>
                          </View>
                        </>
                      );
                    })()}
                  </View>

                  <View style={styles.reciboTotalBox}>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={styles.reciboTotalLabel}>TOTAL RECIBIDO</Text>
                      <Text style={{ fontSize: 10.5, color: tokens.textoSobrePrimario, fontWeight: '600', marginTop: 2 }}>
                        SON: {numeroALetras(Number(reciboEmitido.monto) || 0)}
                      </Text>
                    </View>
                    <Text style={styles.reciboTotalAmount}>
                      S/ {formatoSoles(Number(reciboEmitido.monto || 0))}
                    </Text>
                  </View>

                  <View style={styles.reciboSignaturesRow}>
                    <View style={styles.reciboSignBlock}>
                      <View style={styles.reciboSignLine} />
                      <Text style={styles.reciboSignText}>Firma del titular</Text>
                    </View>
                    <View style={styles.reciboSignBlock}>
                      <View style={styles.reciboSignLine} />
                      <Text style={styles.reciboSignText}>Firma co-propietario / cónyuge</Text>
                    </View>
                    <View style={styles.reciboSignBlock}>
                      <View style={styles.reciboSignLine} />
                      <Text style={styles.reciboSignText}>Caja / asesor responsable</Text>
                    </View>
                  </View>
                </View>
              )}
            </ScrollView>

            <View style={styles.reciboModalFooter}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginRight: 'auto', flexWrap: 'wrap' }}>
                <Text style={{ fontSize: 11, fontWeight: '700', color: tokens.textoSuave, marginRight: 2 }}>
                  Formato:
                </Text>
                {([
                  { id: 'Ticketera de 80 mm', label: 'Etiquetera 80' },
                  { id: 'Ticketera de 58 mm', label: 'Etiquetera 58' },
                  { id: 'A4', label: 'A4 normal' },
                ] as const).map((item) => {
                  const activo = formatoImpresionActual === item.id;
                  return (
                    <TouchableOpacity
                      key={item.id}
                      onPress={() => setFormatoImpresionActual(item.id as any)}
                      style={{
                        paddingHorizontal: 10,
                        paddingVertical: 6,
                        borderRadius: 6,
                        backgroundColor: activo ? tokens.primario : tokens.superficie,
                        borderWidth: 1,
                        borderColor: activo ? tokens.primario : tokens.borde,
                      }}
                      activeOpacity={0.7}
                    >
                      <Text style={{
                        fontSize: 11,
                        fontWeight: '700',
                        color: activo ? tokens.textoSobrePrimario : tokens.texto
                      }}>
                        {item.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <TouchableOpacity
                style={styles.reciboPrintBtn}
                onPress={() => {
                  if (reciboEmitido) {
                    generarPDFRecibo(reciboEmitido, formatoImpresionActual);
                  }
                }}
                activeOpacity={0.8}
              >
                <Printer size={16} color={tokens.textoSobrePrimario} />
                <Text style={styles.reciboPrintBtnText}>Imprimir / Guardar PDF</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.reciboCloseFooterBtn}
                onPress={() => {
                  setModalReciboVisible(false);
                  setReciboEmitido(null);
                  setVistaActual('listado');
                  cargarListadoPagosYComprobantes();
                  if (onBack) onBack();
                }}
                activeOpacity={0.8}
              >
                <Text style={styles.reciboCloseFooterBtnText}>Finalizar y salir</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </AppModal>

      {/* ======================================================== */}
      {/* MODAL: HISTORIAL DE PAGOS Y ESTADO DE CUOTAS              */}
      {/* ======================================================== */}
      <AppModal legacyContent
        visible={modalHistorialVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setModalHistorialVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { maxWidth: 650, maxHeight: '90%' }]}>
            <View style={styles.modalHeader}>
              <View style={styles.rowCenter10}>
                <View style={[styles.modalHeaderIconBox, { backgroundColor: tokens.primario }]}>
                  <CalendarClock size={20} color={tokens.textoSobrePrimario} />
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={styles.modalHeaderTitle}>Historial y estado de cuotas</Text>
                  <Text style={styles.modalHeaderSub} numberOfLines={1}>
                    {selectedProjectTitle} • {selectedManzanaNombre} • Lote {lotNumber}
                  </Text>
                </View>
              </View>
              <TouchableOpacity style={styles.modalCloseBtn} onPress={() => setModalHistorialVisible(false)}>
                <X size={20} color={tokens.texto} />
              </TouchableOpacity>
            </View>

            <View style={styles.modalTabsRow}>
              <TouchableOpacity
                style={[styles.modalTabBtn, tabHistorialModal === 'cronograma' && styles.modalTabBtnActive]}
                onPress={() => setTabHistorialModal('cronograma')}
              >
                <Calendar size={14} color={tabHistorialModal === 'cronograma' ? tokens.textoSobrePrimario : tokens.textoSuave} />
                <Text style={[styles.modalTabBtnText, tabHistorialModal === 'cronograma' && styles.modalTabBtnTextActive]} numberOfLines={1}>
                  Cuotas ({cuotasAnalizadas.length})
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.modalTabBtn, tabHistorialModal === 'pagos' && styles.modalTabBtnActive]}
                onPress={() => setTabHistorialModal('pagos')}
              >
                <CreditCard size={14} color={tabHistorialModal === 'pagos' ? tokens.textoSobrePrimario : tokens.textoSuave} />
                <Text style={[styles.modalTabBtnText, tabHistorialModal === 'pagos' && styles.modalTabBtnTextActive]} numberOfLines={1}>
                  Pagos ({pagosLote.length})
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.modalTabBtn, tabHistorialModal === 'meta10' && styles.modalTabBtnActive]}
                onPress={() => setTabHistorialModal('meta10')}
              >
                <TrendingUp size={14} color={tabHistorialModal === 'meta10' ? tokens.textoSobrePrimario : tokens.textoSuave} />
                <Text style={[styles.modalTabBtnText, tabHistorialModal === 'meta10' && styles.modalTabBtnTextActive]} numberOfLines={1}>
                  Regla {pctInicialConfigurado}%
                </Text>
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalListScroll}>
              {tabHistorialModal === 'cronograma' && (
                <View style={{ paddingVertical: 6 }}>
                  <View style={styles.leyendaSemaforoContainer}>
                    <View style={styles.leyendaItem}>
                      <View style={[styles.leyendaDot, { backgroundColor: tokens.exito }]} />
                      <Text style={[styles.leyendaText, { color: tokens.exito }]}>Pagadas: {cuotasPagadasCount}</Text>
                    </View>
                    <View style={styles.leyendaItem}>
                      <View style={[styles.leyendaDot, { borderWidth: 1, borderColor: tokens.borde, backgroundColor: tokens.superficie }]} />
                      <Text style={[styles.leyendaText, { color: tokens.textoSuave }]}>Por pagar: {cuotasPorPagarCount}</Text>
                    </View>
                    <View style={styles.leyendaItem}>
                      <View style={[styles.leyendaDot, { backgroundColor: tokens.error }]} />
                      <Text style={[styles.leyendaText, { color: tokens.error }]}>Atrasadas: {cuotasAtrasadasCount}</Text>
                    </View>
                  </View>

                  {cuotasAnalizadas.length === 0 && (
                    <View style={styles.emptyHistorialBox}>
                      <CalendarClock size={32} color={tokens.textoSuave} />
                      <Text style={styles.emptyHistorialTitle}>Este lote no tiene cronograma</Text>
                      <Text style={styles.emptyHistorialSub}>Guarda un cronograma en la sección "2. Cronograma de pagos".</Text>
                    </View>
                  )}

                  {cuotasAnalizadas.map((item) => {
                    const isPagada = item.estadoCuota === 'pagada';
                    const isAtrasada = item.estadoCuota === 'atrasada';
                    return (
                      <View
                        key={item.id}
                        style={[
                          styles.semaforoRowCard,
                          isPagada
                            ? { backgroundColor: tokens.exitoSuave, borderColor: tokens.exito }
                            : isAtrasada
                              ? { backgroundColor: tokens.errorSuave, borderColor: tokens.error }
                              : { backgroundColor: tokens.superficie, borderColor: tokens.borde },
                        ]}
                      >
                        <View style={{ flex: 1, minWidth: 0 }}>
                          <View style={styles.rowCenter6}>
                            <Text style={[
                              styles.semaforoCuotaTitle,
                              isPagada && { color: tokens.exito },
                              isAtrasada && { color: tokens.error },
                            ]}>
                              {item.concepto}
                            </Text>
                            <Text style={styles.semaforoMontoText}>S/ {formatoSoles(item.monto)}</Text>
                          </View>

                          <View style={styles.semaforoFechasRow}>
                            <Text style={styles.semaforoFechaItem}>
                              <Text style={{ fontWeight: '700' }}>Prog:</Text> {item.fechaProgramada || 'N/A'}
                            </Text>
                            <Text style={styles.semaforoFechaItem}>
                              <Text style={{ fontWeight: '700' }}>Cancel:</Text> {item.fechaCancelada || 'Pendiente'}
                            </Text>
                          </View>
                        </View>

                        <View style={[
                          styles.semaforoDiffBadge,
                          isPagada
                            ? { backgroundColor: tokens.superficie, borderColor: tokens.exito }
                            : isAtrasada
                              ? { backgroundColor: tokens.superficie, borderColor: tokens.error }
                              : { backgroundColor: tokens.superficieSuave, borderColor: tokens.borde },
                        ]}>
                          <Text style={[
                            styles.semaforoDiffBadgeText,
                            { color: isPagada ? tokens.exito : isAtrasada ? tokens.error : tokens.textoSuave },
                          ]}>
                            {item.diasDiferenciaTexto}
                          </Text>
                        </View>
                      </View>
                    );
                  })}
                </View>
              )}

              {tabHistorialModal === 'pagos' && (
                <View style={{ paddingVertical: 6 }}>
                  {pagosLote.length === 0 ? (
                    <View style={styles.emptyHistorialBox}>
                      <CreditCard size={32} color={tokens.textoSuave} />
                      <Text style={styles.emptyHistorialTitle}>No hay pagos registrados para este lote</Text>
                      <Text style={styles.emptyHistorialSub}>Los pagos registrados aparecerán aquí en orden cronológico.</Text>
                    </View>
                  ) : (
                    pagosLote.map((p, idx) => (
                      <View key={p.id || idx} style={styles.historialPagoItemCard}>
                        <View style={{ flex: 1, minWidth: 0 }}>
                          <View style={styles.rowCenter6}>
                            <Text style={styles.historialPagoConcepto} numberOfLines={1}>{p.concepto || 'Pago'}</Text>
                            <View style={styles.historialMetodoBadge}>
                              <Text style={styles.historialMetodoBadgeText}>{p.metodoPago || 'Efectivo'}</Text>
                            </View>
                          </View>
                          <Text style={styles.historialPagoSub}>
                            N° Op: {p.nroOperacion || 'N/A'} • {p.fechaPago ? formatearFechaDDMMYYYY(new Date(p.fechaPago)) : 'Fecha reciente'}
                          </Text>
                          {p.clientesNombres && (
                            <Text style={styles.historialPagoCliente} numberOfLines={1}>Cliente: {p.clientesNombres}</Text>
                          )}
                        </View>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                          <Text style={styles.historialPagoMonto}>
                            S/ {formatoSoles(Number(p.monto || 0))}
                          </Text>
                          <TouchableOpacity
                            style={{
                              flexDirection: 'row',
                              alignItems: 'center',
                              gap: 4,
                              paddingHorizontal: 8,
                              paddingVertical: 5,
                              borderRadius: 6,
                              backgroundColor: tokens.primario,
                            }}
                            onPress={() => handleVerComprobante(p)}
                          >
                            <Printer size={12} color={tokens.textoSobrePrimario} />
                            <Text style={{ fontSize: 10.5, fontWeight: '700', color: tokens.textoSobrePrimario }}>Comprobante</Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                    ))
                  )}
                </View>
              )}

              {tabHistorialModal === 'meta10' && (
                <View style={{ paddingVertical: 6 }}>
                  <View style={styles.meta10ModalSummaryCard}>
                    <Text style={styles.meta10ModalSummaryTitle}>Estado de separación y financiamiento</Text>
                    <Text style={styles.meta10ModalSummarySub}>
                      Precio del lote: <Text style={{ fontWeight: '800' }}>S/ {formatoSoles(precioLote)}</Text>
                      {' '}• Meta {pctInicialConfigurado}%: <Text style={{ fontWeight: '800', color: tokens.primario }}>S/ {formatoSoles(meta10Porciento)}</Text>
                    </Text>

                    <View style={styles.meta10ProgressBarTrackModal}>
                      <View style={[
                        styles.meta10ProgressBarFill,
                        { width: `${Math.min(100, Math.max(5, porcentajeSeparacion))}%` },
                        cumple10Porciento && { backgroundColor: tokens.exito }
                      ]} />
                    </View>

                    <Text style={styles.meta10ModalPctText}>Progreso: {porcentajeSeparacion}% acumulado</Text>

                    <View style={styles.separacionesPreviasList}>
                      <Text style={styles.separacionesPreviasHeader}>Pagos de separación registrados:</Text>
                      {pagosSeparacionPrevios.length === 0 ? (
                        <Text style={styles.noSeparacionesText}>No registra pagos previos de separación.</Text>
                      ) : (
                        pagosSeparacionPrevios.map((sp, i) => (
                          <View key={sp.id || i} style={styles.separacionPreviaRow}>
                            <Text style={styles.separacionPreviaConcepto}>
                              {sp.concepto || 'Separación'} ({sp.fechaPago ? formatearFechaDDMMYYYY(new Date(sp.fechaPago)) : 'Fecha N/A'})
                            </Text>
                            <Text style={styles.separacionPreviaMonto}>S/ {formatoSoles(Number(sp.monto || 0))}</Text>
                          </View>
                        ))
                      )}
                    </View>
                  </View>
                </View>
              )}
            </ScrollView>

            <View style={styles.modalFooter}>
              <Text style={styles.modalFooterCount} numberOfLines={1}>
                Lote {lotNumber} • Total pagado: S/ {formatoSoles(totalPagadoLote)}
              </Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <TouchableOpacity
                  style={[styles.btnBarraSecundario, { height: 36, paddingHorizontal: 12 }]}
                  onPress={handleImprimirPagosClientePDF}
                >
                  <Printer size={14} color={tokens.primario} />
                  <Text style={styles.btnBarraSecundarioText}>Imprimir pagos</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.modalCancelBtn} onPress={() => setModalHistorialVisible(false)}>
                  <Text style={styles.modalCancelBtnText}>Cerrar</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </View>
      </AppModal>
      {/* ======================================================== */}
      {/* MODAL: EMISIÓN DE COMPROBANTE (BOLETA O FACTURA)         */}
      {/* ======================================================== */}
      <AppModal legacyContent
        visible={modalEmisionComprobanteVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setModalEmisionComprobanteVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { maxWidth: 560 }]}>
            <View style={styles.modalHeader}>
              <View style={styles.rowCenter10}>
                <View style={[styles.modalHeaderIconBox, { backgroundColor: tokens.primario }]}>
                  <Receipt size={20} color={tokens.textoSobrePrimario} />
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={styles.modalHeaderTitle}>Emisión de Comprobante de Pago</Text>
                  <Text style={styles.modalHeaderSub}>Seleccione Boleta de Venta o Factura Electrónica</Text>
                </View>
              </View>
              <TouchableOpacity style={styles.modalCloseBtn} onPress={() => setModalEmisionComprobanteVisible(false)}>
                <X size={20} color={tokens.texto} />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalListScroll} contentContainerStyle={{ padding: 14, gap: 14 }}>
              {/* Tipo de Comprobante */}
              <View>
                <Text style={styles.campoLabel}>Tipo de comprobante *</Text>
                <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}>
                  <TouchableOpacity
                    style={[
                      { flex: 1, paddingVertical: 12, borderRadius: 8, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5 },
                      compTipo === 'Boleta'
                        ? { backgroundColor: tokens.primario, borderColor: tokens.primario }
                        : { backgroundColor: tokens.superficieSuave, borderColor: tokens.borde }
                    ]}
                    onPress={() => handleCambiarTipoComprobante('Boleta')}
                  >
                    <Text style={{ fontSize: 13, fontWeight: '800', color: compTipo === 'Boleta' ? tokens.textoSobrePrimario : tokens.texto }}>
                      BOLETA DE VENTA (B)
                    </Text>
                    <Text style={{ fontSize: 10, color: compTipo === 'Boleta' ? tokens.textoSobrePrimario : tokens.textoSuave, marginTop: 2 }}>
                      Personas Naturales (DNI)
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      { flex: 1, paddingVertical: 12, borderRadius: 8, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5 },
                      compTipo === 'Factura'
                        ? { backgroundColor: tokens.primario, borderColor: tokens.primario }
                        : { backgroundColor: tokens.superficieSuave, borderColor: tokens.borde }
                    ]}
                    onPress={() => handleCambiarTipoComprobante('Factura')}
                  >
                    <Text style={{ fontSize: 13, fontWeight: '800', color: compTipo === 'Factura' ? tokens.textoSobrePrimario : tokens.texto }}>
                      FACTURA ELECTRÓNICA (F)
                    </Text>
                    <Text style={{ fontSize: 10, color: compTipo === 'Factura' ? tokens.textoSobrePrimario : tokens.textoSuave, marginTop: 2 }}>
                      Empresas con RUC
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              {/* Formato de Impresión del Comprobante */}
              <View>
                <Text style={styles.campoLabel}>Formato de impresión *</Text>
                <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
                  {[
                    { id: 'Ticketera de 80 mm', label: 'Etiquetera 80', desc: '80 mm térmico' },
                    { id: 'Ticketera de 58 mm', label: 'Etiquetera 58', desc: '58 mm térmico' },
                    { id: 'A4', label: 'A4 normal', desc: 'Hoja estándar' },
                  ].map((f) => {
                    const activo = formatoImpresionActual === f.id;
                    return (
                      <TouchableOpacity
                        key={f.id}
                        style={[
                          { flex: 1, paddingVertical: 10, paddingHorizontal: 6, borderRadius: 8, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5 },
                          activo
                            ? { backgroundColor: tokens.primario, borderColor: tokens.primario }
                            : { backgroundColor: tokens.superficieSuave, borderColor: tokens.borde }
                        ]}
                        onPress={() => {
                          const val = f.id as 'Ticketera de 80 mm' | 'Ticketera de 58 mm' | 'A4';
                          setFormatoImpresionActual(val);
                          try {
                            if (typeof window !== 'undefined' && window.localStorage) {
                              const prev = window.localStorage.getItem('cache_configuracion_sistema');
                              const parsed = prev ? JSON.parse(prev) : {};
                              parsed.tipoImpresion = val;
                              window.localStorage.setItem('cache_configuracion_sistema', JSON.stringify(parsed));
                            }
                          } catch {}
                        }}
                        activeOpacity={0.8}
                      >
                        <Text style={{ fontSize: 12, fontWeight: '800', color: activo ? tokens.textoSobrePrimario : tokens.texto }}>
                          {f.label}
                        </Text>
                        <Text style={{ fontSize: 9.5, color: activo ? tokens.textoSobrePrimario : tokens.textoSuave, marginTop: 2 }}>
                          {f.desc}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {/* Serie y Número Correlativo */}
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <View style={{ width: 110 }}>
                  <Text style={styles.campoLabel}>Serie</Text>
                  <TextInput
                    style={[styles.inputCompact, { backgroundColor: tokens.superficieSuave, textAlign: 'center', fontWeight: '800', color: tokens.texto }]}
                    value={compSerie}
                    editable={false}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.campoLabel}>Número Correlativo</Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <TextInput
                      style={[styles.inputCompact, { flex: 1, backgroundColor: tokens.superficieSuave, fontWeight: '800', color: tokens.primario }]}
                      value={compNumeroComprobante}
                      editable={false}
                    />
                    {isCargandoSiguienteNumero && <ActivityIndicator size="small" color={tokens.primario} />}
                  </View>
                </View>
              </View>

              {/* Documento (DNI o RUC) */}
              {compTipo === 'Boleta' ? (
                <>
                  <View style={{ backgroundColor: tokens.superficieSuave, padding: 10, borderRadius: 8, borderWidth: 1, borderColor: tokens.borde, gap: 10 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <User size={15} color={tokens.primario} />
                      <Text style={{ fontSize: 12, fontWeight: '800', color: tokens.texto }}>
                        DATOS DEL COMPRADOR (BOLETA DE VENTA)
                      </Text>
                    </View>

                    <View>
                      <Text style={styles.campoLabel}>D.N.I. del Comprador * (8 dígitos)</Text>
                      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                        <TextInput
                          style={[styles.inputCompact, { flex: 1, fontWeight: '700', fontFamily: 'monospace', color: tokens.texto, backgroundColor: tokens.superficie }]}
                          placeholder="Ej: 70192834"
                          placeholderTextColor={tokens.textoSuave}
                          value={compDni}
                          onChangeText={(txt) => setCompDni(txt.replace(/\D/g, '').slice(0, 8))}
                          keyboardType="numeric"
                          maxLength={8}
                        />
                      </View>
                    </View>

                    <View>
                      <Text style={styles.campoLabel}>Nombre Completo del Comprador *</Text>
                      <TextInput
                        style={[styles.inputCompact, { fontWeight: '700', color: tokens.texto, backgroundColor: tokens.superficie }]}
                        placeholder="Ej: Ana Patricia Villanueva Ruiz"
                        placeholderTextColor={tokens.textoSuave}
                        value={compNombre}
                        onChangeText={setCompNombre}
                      />
                    </View>

                    <View>
                      <Text style={styles.campoLabel}>Dirección del Comprador</Text>
                      <TextInput
                        style={[styles.inputCompact, { color: tokens.texto, backgroundColor: tokens.superficie }]}
                        placeholder="Ej: Av. Las Palmeras 456, Lima"
                        placeholderTextColor={tokens.textoSuave}
                        value={compDireccion}
                        onChangeText={setCompDireccion}
                      />
                    </View>
                  </View>
                </>
              ) : (
                <>
                  <View style={{ backgroundColor: tokens.superficieSuave, padding: 10, borderRadius: 8, borderWidth: 1, borderColor: tokens.borde, gap: 10 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Building2 size={15} color={tokens.primario} />
                      <Text style={{ fontSize: 12, fontWeight: '800', color: tokens.texto }}>
                        DATOS DE LA EMPRESA (FACTURA ELECTRÓNICA)
                      </Text>
                    </View>

                    <View>
                      <Text style={styles.campoLabel}>Número de R.U.C. * (11 dígitos)</Text>
                      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                        <TextInput
                          style={[styles.inputCompact, { flex: 1, fontWeight: '800', fontFamily: 'monospace', letterSpacing: 1, color: tokens.texto, backgroundColor: tokens.superficie }]}
                          placeholder="Ej: 20601928374"
                          placeholderTextColor={tokens.textoSuave}
                          value={compRuc}
                          onChangeText={(txt) => {
                            const clean = txt.replace(/\D/g, '').slice(0, 11);
                            setCompRuc(clean);
                            if (clean.length === 11) {
                              handleBuscarRuc(clean);
                            }
                          }}
                          keyboardType="numeric"
                          maxLength={11}
                        />
                        <TouchableOpacity
                          style={{
                            height: 38,
                            paddingHorizontal: 12,
                            borderRadius: 6,
                            backgroundColor: tokens.primario,
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: 5,
                            opacity: isBuscandoRuc ? 0.7 : 1
                          }}
                          onPress={() => handleBuscarRuc(compRuc)}
                          disabled={isBuscandoRuc}
                        >
                          {isBuscandoRuc ? (
                            <ActivityIndicator size="small" color={tokens.textoSobrePrimario} />
                          ) : (
                            <>
                              <Search size={14} color={tokens.textoSobrePrimario} />
                              <Text style={{ fontSize: 12, fontWeight: '700', color: tokens.textoSobrePrimario }}>Buscar</Text>
                            </>
                          )}
                        </TouchableOpacity>
                      </View>
                      {empresaEncontradaMsg ? (
                        <Text style={{
                          fontSize: 11,
                          marginTop: 4,
                          fontWeight: '600',
                          color: empresaEncontradaMsg.includes('✔') ? tokens.exito : tokens.advertencia
                        }}>
                          {empresaEncontradaMsg}
                        </Text>
                      ) : null}
                    </View>

                    <View>
                      <Text style={styles.campoLabel}>Razón Social de la Empresa *</Text>
                      <TextInput
                        style={[styles.inputCompact, { fontWeight: '700', color: tokens.texto, backgroundColor: tokens.superficie }]}
                        placeholder="Ej: INVERSIONES & SERVICIOS INMOBILIARIOS S.A.C."
                        placeholderTextColor={tokens.textoSuave}
                        value={compNombre}
                        onChangeText={setCompNombre}
                      />
                    </View>

                    <View>
                      <Text style={styles.campoLabel}>Dirección Fiscal de la Empresa *</Text>
                      <TextInput
                        style={[styles.inputCompact, { color: tokens.texto, backgroundColor: tokens.superficie }]}
                        placeholder="Ej: Av. Javier Prado Este 1234, Oficina 502, Lima"
                        placeholderTextColor={tokens.textoSuave}
                        value={compDireccion}
                        onChangeText={setCompDireccion}
                      />
                    </View>
                  </View>
                </>
              )}

              {/* Concepto */}
              <View>
                <Text style={styles.campoLabel}>Concepto del Comprobante *</Text>
                <TextInput
                  style={[styles.inputCompact, { color: tokens.texto, backgroundColor: tokens.superficie }]}
                  placeholder="Descripción de la operación..."
                  placeholderTextColor={tokens.textoSuave}
                  value={compConcepto}
                  onChangeText={setCompConcepto}
                />
              </View>

              {/* Resumen de Monto e IGV */}
              <View style={{ backgroundColor: tokens.superficieSuave, padding: 12, borderRadius: 8, borderWidth: 1, borderColor: tokens.borde }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                  <Text style={{ fontSize: 11, color: tokens.textoSuave }}>Importe Total a Cobrar:</Text>
                  <Text style={{ fontSize: 13, fontWeight: '800', color: tokens.texto }}>
                    S/ {formatearMontoSeguro(seccionOperacion === 'separacion' ? montoSeparacion : montoCuota)}
                  </Text>
                </View>
                {(() => {
                  const esAfecta = configuracionSistema?.ventaAfectaIgv === true && Number(configuracionSistema?.porcentajeIgv || 0) > 0;
                  const pct = Number(configuracionSistema?.porcentajeIgv || 18);
                  const totalRaw = Number(seccionOperacion === 'separacion' ? montoSeparacion : montoCuota) || 0;
                  const subtotalRaw = esAfecta ? (totalRaw / (1 + (pct / 100))) : totalRaw;
                  const igvRaw = esAfecta ? (totalRaw - subtotalRaw) : 0;
                  return (
                    <>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                        <Text style={{ fontSize: 11, color: tokens.textoSuave }}>
                          {esAfecta ? 'Base Imponible / Subtotal:' : 'Op. Inafecta / Subtotal:'}
                        </Text>
                        <Text style={{ fontSize: 12, fontWeight: '600', color: tokens.texto }}>
                          S/ {formatearMontoSeguro(subtotalRaw)}
                        </Text>
                      </View>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
                        <Text style={{ fontSize: 11, color: tokens.textoSuave }}>
                          I.G.V. ({esAfecta ? `${pct.toFixed(2)}%` : '0.00% - INAFECTO'}):
                        </Text>
                        <Text style={{ fontSize: 12, fontWeight: '700', color: tokens.primario }}>
                          S/ {formatearMontoSeguro(igvRaw)}
                        </Text>
                      </View>

                      <View style={{ borderTopWidth: 1, borderTopColor: tokens.borde, paddingTop: 8, gap: 6 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                          <Text style={{ fontSize: 12, fontWeight: '700', color: tokens.texto }}>Paga con (S/):</Text>
                          <View style={{ width: 150, flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: tokens.borde, borderRadius: 6, backgroundColor: tokens.superficie, overflow: 'hidden', height: 32 }}>
                            <View style={{ paddingHorizontal: 8, backgroundColor: tokens.superficieSuave, height: '100%', justifyContent: 'center' }}>
                              <Text style={{ fontSize: 11, fontWeight: '700', color: tokens.textoSuave }}>S/</Text>
                            </View>
                            <TextInput
                              style={{ flex: 1, paddingHorizontal: 8, fontSize: 13, fontWeight: '800', color: tokens.texto }}
                              placeholder={formatearMontoSeguro(totalRaw)}
                              placeholderTextColor={tokens.textoSuave}
                              value={montoPagaCon}
                              onChangeText={(txt) => setMontoPagaCon(txt.replace(/[^0-9.]/g, ''))}
                              keyboardType="numeric"
                            />
                          </View>
                        </View>

                        {(() => {
                          const pCon = parseFloat(montoPagaCon) || 0;
                          const vueltoModal = pCon > totalRaw ? Math.round((pCon - totalRaw) * 100) / 100 : 0;
                          const faltaModal = pCon > 0 && pCon < totalRaw ? Math.round((totalRaw - pCon) * 100) / 100 : 0;
                          return (
                            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                              <Text style={{ fontSize: 12, fontWeight: '700', color: faltaModal > 0 ? tokens.advertencia : tokens.exito }}>
                                {faltaModal > 0 ? 'Monto faltante:' : 'Vuelto a entregar:'}
                              </Text>
                              <Text style={{ fontSize: 14, fontWeight: '900', color: faltaModal > 0 ? tokens.advertencia : tokens.exito }}>
                                S/ {formatearMontoSeguro(faltaModal > 0 ? faltaModal : vueltoModal)}
                              </Text>
                            </View>
                          );
                        })()}
                      </View>
                    </>
                  );
                })()}
              </View>
            </ScrollView>

            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={() => setModalEmisionComprobanteVisible(false)}
                disabled={isSaving}
              >
                <Text style={styles.modalCancelBtnText}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.btnBarraPrimario, { paddingHorizontal: 16 }, isSaving && { opacity: 0.6 }]}
                onPress={handleConfirmarEmitirComprobante}
                disabled={isSaving}
              >
                {isSaving ? (
                  <ActivityIndicator size="small" color={tokens.textoSobrePrimario} />
                ) : (
                  <>
                    <CheckCircle2 size={16} color={tokens.textoSobrePrimario} />
                    <Text style={styles.btnBarraPrimarioText}>
                      Emitir {compTipo === 'Factura' ? 'Factura' : 'Boleta'}
                    </Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </AppModal>
    </View>
  );
}

const createStyles = (tokens: TokensTema) => StyleSheet.create({
  campoLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: tokens.texto,
    marginBottom: 4,
  },
  container: {
    flex: 1,
    width: '100%',
    height: '100%',
    maxHeight: '100%',
    overflow: 'hidden',
    backgroundColor: tokens.fondo,
  },

  // ---------- Utilidades ----------
  rowCenter4: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  rowCenter6: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  rowCenter10: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1, minWidth: 0 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  dotPunto: { width: 6, height: 6, borderRadius: 3 },
  tabularNums: { fontVariant: ['tabular-nums'] },

  // ---------- Cabecera ----------
  headerCompacto: {
    height: 46,
    minHeight: 46,
    maxHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: tokens.superficie,
    borderBottomWidth: 1,
    borderBottomColor: tokens.borde,
    paddingHorizontal: 14,
    zIndex: 10,
  },
  headerIzquierda: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    minWidth: 0,
  },
  headerIconBox: {
    width: 28,
    height: 28,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitleCompacto: {
    fontSize: 14.5,
    fontWeight: '800',
    color: tokens.texto,
    letterSpacing: -0.2,
    flexShrink: 1,
  },
  headerDerecha: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 1,
  },
  headerEstadoBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
  },
  headerEstadoText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  headerLoteBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: tokens.superficieSuave,
    borderWidth: 1,
    borderColor: tokens.borde,
    borderRadius: 6,
    paddingVertical: 4,
    paddingHorizontal: 10,
  },
  headerLoteBadgeText: {
    fontSize: 12,
    color: tokens.texto,
    fontWeight: '600',
  },
  dataErrorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderBottomWidth: 1,
  },
  dataErrorText: {
    flex: 1,
    minWidth: 0,
    fontSize: 11,
  },
  dataRetryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 4,
    paddingHorizontal: 6,
  },

  // ---------- Pestañas para pantallas pequeñas ----------
  movilTabsRow: {
    height: 38,
    flexDirection: 'row',
    backgroundColor: tokens.superficieSuave,
    borderBottomWidth: 1,
    borderBottomColor: tokens.borde,
  },
  movilTabBtn: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 10,
    backgroundColor: tokens.superficie,
    borderBottomWidth: 3,
    borderBottomColor: 'transparent',
  },
  movilTabBtnActive: {
    backgroundColor: tokens.primario,
    borderBottomWidth: 3,
    borderBottomColor: tokens.primarioPresionado,
  },
  movilTabBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: tokens.textoSuave,
  },
  movilTabBtnTextActive: {
    color: tokens.textoSobrePrimario,
    fontWeight: '700',
  },

  // ---------- Layout principal ----------
  bodyLayout: {
    flex: 1,
    minHeight: 0,
    flexDirection: 'row',
    padding: 10,
    gap: 10,
    overflow: 'hidden',
    backgroundColor: tokens.fondo,
  },
  leftColCard: {
    width: '38%',
    minWidth: 340,
    maxWidth: 430,
    height: '100%',
    maxHeight: '100%',
    backgroundColor: tokens.superficie,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: tokens.borde,
    overflow: 'hidden',
    flexDirection: 'column',
  },
  rightColCard: {
    flex: 1,
    minWidth: 0,
    height: '100%',
    maxHeight: '100%',
    backgroundColor: tokens.superficie,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: tokens.borde,
    overflow: 'hidden',
    flexDirection: 'column',
  },
  mobilePanelCard: {
    flex: 1,
    width: '100%',
    minWidth: 0,
    maxWidth: '100%',
  },
  cardHeaderBar: {
    height: 38,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: tokens.borde,
    backgroundColor: tokens.superficieSuave,
  },
  cardHeaderTitle: {
    fontSize: 11.5,
    fontWeight: '700',
    color: tokens.textoSuave,
    letterSpacing: 0.5,
  },
  btnOutlineSm: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderColor: tokens.borde,
    borderRadius: 4,
    paddingVertical: 3,
    paddingHorizontal: 8,
    backgroundColor: tokens.superficie,
  },
  btnOutlineSmText: {
    fontSize: 11,
    fontWeight: '600',
    color: tokens.textoSuave,
  },
  internalScroll: {
    flex: 1,
    minHeight: 0,
  },
  internalScrollContent: {
    padding: 12,
    gap: 10,
  },

  // ---------- Panel izquierdo ----------
  formItemCompact: {
    marginBottom: 2,
  },
  compactLabel: {
    fontSize: 11.5,
    fontWeight: '600',
    color: tokens.textoSuave,
    marginBottom: 4,
  },
  personRowCompact: {
    minHeight: 48,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: tokens.borde,
    paddingHorizontal: 10,
    paddingVertical: 5,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: tokens.superficie,
    gap: 8,
  },
  avatarMiniNeutro: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: tokens.superficieSuave,
    justifyContent: 'center',
    alignItems: 'center',
  },
  personInfoCol: {
    flex: 1,
    minWidth: 0,
  },
  personNameText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: tokens.texto,
    flexShrink: 1,
  },
  personSubText: {
    fontSize: 11,
    color: tokens.textoSuave,
    marginTop: 1,
  },
  placeholderText: {
    fontSize: 12.5,
    color: tokens.textoSuave,
  },
  roleChipNeutro: {
    backgroundColor: tokens.superficieSuave,
    borderRadius: 4,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  roleChipNeutroText: {
    fontSize: 10,
    fontWeight: '600',
    color: tokens.textoSuave,
  },
  btnMiniOutline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderColor: tokens.borde,
    borderRadius: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    backgroundColor: tokens.superficie,
  },
  btnMiniOutlineText: {
    fontSize: 11,
    fontWeight: '600',
    color: tokens.textoSuave,
  },
  btnMiniDanger: {
    padding: 4,
    borderRadius: 4,
  },
  selectRow40: {
    minHeight: 40,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: tokens.borde,
    paddingHorizontal: 10,
    paddingVertical: 4,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: tokens.superficie,
  },
  selectTitleText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: tokens.texto,
  },
  selectHintText: {
    fontSize: 10.5,
    color: tokens.textoSuave,
  },
  rowTwoColsCompact: {
    flexDirection: 'row',
    gap: 8,
  },
  resumenLoteBox: {
    backgroundColor: tokens.superficieSuave,
    borderWidth: 1,
    borderColor: tokens.borde,
    borderRadius: 6,
    padding: 10,
  },
  resumenLoteLinea1: {
    fontSize: 12,
    fontWeight: '600',
    color: tokens.texto,
  },
  resumenChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 8,
  },
  chipNeutroSm: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: tokens.superficie,
    borderWidth: 1,
    borderColor: tokens.borde,
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  chipNeutroSmText: {
    fontSize: 10.5,
    color: tokens.textoSuave,
  },
  accionesLoteRow: {
    flexDirection: 'row',
    gap: 8,
  },
  btnAccionLoteOutline: {
    flex: 1,
    minWidth: 0,
    height: 32,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 6,
    borderWidth: 1,
    borderColor: tokens.borde,
    borderRadius: 6,
    backgroundColor: tokens.superficie,
  },
  btnAccionLoteOutlineText: {
    fontSize: 11,
    fontWeight: '600',
    color: tokens.primario,
    flexShrink: 1,
  },

  // ---------- Pestañas de operación ----------
  operacionSegmentedRow: {
    height: 42,
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: tokens.borde,
    backgroundColor: tokens.superficieSuave,
  },
  operacionSegmentedTab: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 6,
    borderBottomWidth: 3,
    borderBottomColor: 'transparent',
    backgroundColor: tokens.superficieSuave,
    borderRightWidth: 1,
    borderRightColor: tokens.borde,
    ...Platform.select({
      web: {
        cursor: 'pointer',
        transition: 'all 0.18s ease-in-out',
      } as any,
      default: {},
    }),
  },
  operacionSegmentedTabLast: {
    borderRightWidth: 0,
  },
  operacionSegmentedTabText: {
    fontSize: 12,
    fontWeight: '600',
    color: tokens.textoSuave,
    ...Platform.select({
      web: {
        userSelect: 'none',
        transition: 'color 0.18s ease-in-out',
      } as any,
      default: {},
    }),
  },

  // ---------- Sección 1: Separación ----------
  gridRow12: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'flex-start',
  },
  amountInputRowCompact: {
    height: 36,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 6,
    borderWidth: 1,
    borderColor: tokens.borde,
    backgroundColor: tokens.superficie,
    overflow: 'hidden',
  },
  prefixBoxCompact: {
    width: 32,
    height: '100%',
    backgroundColor: tokens.superficieSuave,
    justifyContent: 'center',
    alignItems: 'center',
    borderRightWidth: 1,
    borderRightColor: tokens.borde,
  },
  prefixTextCompact: {
    fontSize: 12,
    fontWeight: '700',
    color: tokens.textoSuave,
  },
  inputBoxCompact: {
    flex: 1,
    height: '100%',
    paddingHorizontal: 8,
    fontSize: 13,
    fontWeight: '600',
    color: tokens.texto,
  },
  chipsRowCompact: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    minHeight: 36,
    alignItems: 'center',
  },
  chipSugerencia: {
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: tokens.borde,
    backgroundColor: tokens.superficie,
  },
  chipSugerenciaActive: {
    borderColor: tokens.primario,
    backgroundColor: tokens.exitoSuave,
  },
  chipSugerenciaText: {
    fontSize: 11,
    fontWeight: '600',
    color: tokens.textoSuave,
  },
  chipSugerenciaTextActive: {
    color: tokens.primario,
    fontWeight: '700',
  },
  validitySegmented: {
    height: 36,
    flexDirection: 'row',
    borderRadius: 6,
    borderWidth: 1,
    borderColor: tokens.borde,
    backgroundColor: tokens.superficieSuave,
    overflow: 'hidden',
  },
  validitySegmentedBtn: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  validitySegmentedBtnActive: {
    backgroundColor: tokens.superficie,
  },
  validitySegmentedBtnText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: tokens.textoSuave,
  },
  validitySegmentedBtnTextActive: {
    color: tokens.primario,
    fontWeight: '700',
  },
  badgeEstadoNeutro: {
    height: 36,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: tokens.borde,
    backgroundColor: tokens.superficieSuave,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 8,
  },
  badgeEstadoNeutroText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: tokens.texto,
  },
  notaVigenciaLinea: {
    fontSize: 11,
    color: tokens.textoSuave,
  },
  regla10CompactCard: {
    backgroundColor: tokens.superficieSuave,
    borderWidth: 1,
    borderColor: tokens.borde,
    borderRadius: 6,
    padding: 10,
  },
  regla10HeaderLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  regla10TitleText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: tokens.texto,
  },
  regla10PctText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: tokens.primario,
  },
  progressBarTrack6: {
    height: 6,
    backgroundColor: tokens.superficieSuave,
    borderRadius: 3,
    overflow: 'hidden',
    flexDirection: 'row',
  },
  progressBarFill6: {
    height: '100%',
    backgroundColor: tokens.primario,
  },
  regla10Grid: {
    flexDirection: 'row',
    marginTop: 10,
    gap: 8,
  },
  regla10Cell: {
    flex: 1,
    minWidth: 90,
    backgroundColor: tokens.superficie,
    borderWidth: 1,
    borderColor: tokens.borde,
    borderRadius: 4,
    padding: 8,
  },
  regla10CellLabel: {
    fontSize: 10,
    color: tokens.textoSuave,
    fontWeight: '500',
  },
  regla10CellVal: {
    fontSize: 12,
    fontWeight: '700',
    color: tokens.texto,
    marginTop: 2,
  },
  avisoRegla10Linea: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
  },
  avisoRegla10Texto: {
    fontSize: 11,
    color: tokens.advertencia,
    flex: 1,
  },

  // ---------- Secciones 2 y 3: cronograma y cuotas ----------
  cronogramaColContainer: {
    flex: 1,
    minHeight: 0,
    padding: 10,
    flexDirection: 'column',
  },
  cronogramaTopCard: {
    backgroundColor: tokens.superficieSuave,
    borderWidth: 1,
    borderColor: tokens.borde,
    borderRadius: 6,
    padding: 10,
    marginBottom: 8,
    gap: 10,
  },
  estructuraFinancieraRow: {
    flexDirection: 'row',
    gap: 8,
  },
  estructuraCell: {
    flex: 1,
    minWidth: 110,
    backgroundColor: tokens.superficie,
    borderWidth: 1,
    borderColor: tokens.borde,
    borderRadius: 4,
    padding: 8,
  },
  estructuraCellLabel: {
    fontSize: 10,
    color: tokens.textoSuave,
    fontWeight: '500',
  },
  estructuraCellVal: {
    fontSize: 12.5,
    fontWeight: '700',
    color: tokens.texto,
    marginTop: 1,
  },
  cronogramaParamsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    alignItems: 'flex-end',
  },
  segmentedCompact32: {
    height: 32,
    flexDirection: 'row',
    borderRadius: 6,
    borderWidth: 1,
    borderColor: tokens.borde,
    backgroundColor: tokens.superficieSuave,
    overflow: 'hidden',
  },
  segmentedCompact32Btn: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  segmentedCompact32BtnActive: {
    backgroundColor: tokens.superficie,
  },
  segmentedCompact32BtnText: {
    fontSize: 11,
    fontWeight: '600',
    color: tokens.textoSuave,
  },
  segmentedCompact32BtnTextActive: {
    color: tokens.primario,
    fontWeight: '700',
  },
  inputCompact32: {
    height: 32,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: tokens.borde,
    backgroundColor: tokens.superficie,
    paddingHorizontal: 8,
    fontSize: 12,
    fontWeight: '600',
    color: tokens.texto,
  },
  inputCompact: {
    height: 38,
    minHeight: 38,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: tokens.borde,
    backgroundColor: tokens.superficie,
    paddingHorizontal: 10,
    fontSize: 13,
    fontWeight: '600',
    color: tokens.texto,
  },
  cronogramaHeroCompact: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    backgroundColor: tokens.primarioSuave,
    borderWidth: 1,
    borderColor: tokens.borde,
    borderRadius: 4,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  cronogramaHeroLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: tokens.primario,
  },
  cronogramaHeroMonto: {
    fontSize: 13,
    fontWeight: '800',
    color: tokens.primario,
  },
  cronogramaHeroSub: {
    fontSize: 10.5,
    color: tokens.primario,
  },
  tableBoxFlexible: {
    flex: 1,
    minHeight: 0,
    borderWidth: 1,
    borderColor: tokens.borde,
    borderRadius: 6,
    backgroundColor: tokens.superficie,
    overflow: 'hidden',
    flexDirection: 'column',
  },
  tableHeaderSticky: {
    height: 34,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: tokens.superficieSuave,
    borderBottomWidth: 1,
    borderBottomColor: tokens.borde,
    paddingHorizontal: 10,
  },
  thCell: {
    fontSize: 11,
    fontWeight: '700',
    color: tokens.textoSuave,
  },
  tableScrollBody: {
    flex: 1,
    minHeight: 0,
  },
  tableRow40: {
    height: 40,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: tokens.borde,
    paddingHorizontal: 10,
  },
  tdCell: {
    fontSize: 12,
    color: tokens.texto,
  },
  tableFooterSticky: {
    height: 36,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: tokens.superficieSuave,
    borderTopWidth: 1,
    borderTopColor: tokens.borde,
    paddingHorizontal: 10,
  },
  tableFooterText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: tokens.textoSuave,
  },
  tableFooterMonto: {
    fontSize: 13,
    fontWeight: '800',
    color: tokens.texto,
  },
  cuotasColContainer: {
    flex: 1,
    minHeight: 0,
    padding: 10,
    flexDirection: 'column',
  },
  cuotasTopCard: {
    backgroundColor: tokens.superficieSuave,
    borderWidth: 1,
    borderColor: tokens.borde,
    borderRadius: 6,
    padding: 10,
    marginBottom: 8,
    gap: 10,
  },
  cuotasParamsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    alignItems: 'flex-end',
  },
  btnActionSmOutline: {
    height: 32,
    paddingHorizontal: 8,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: tokens.campoBorde,
    backgroundColor: tokens.superficie,
    justifyContent: 'center',
    alignItems: 'center',
  },
  btnActionSmOutlineText: {
    fontSize: 11,
    fontWeight: '600',
    color: tokens.textoSuave,
  },
  coberturaCreditoCompact: {
    gap: 6,
  },
  metricas4Row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 6,
  },
  metrica4Text: {
    fontSize: 10.5,
    color: tokens.textoSuave,
  },
  checkSquareActive: {
    width: 18,
    height: 18,
    borderRadius: 4,
    backgroundColor: tokens.primario,
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkSquareEmpty: {
    width: 18,
    height: 18,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: tokens.borde,
    backgroundColor: tokens.superficie,
  },
  badgeParcialPillSm: {
    backgroundColor: tokens.advertenciaSuave,
    borderRadius: 3,
    paddingHorizontal: 4,
    paddingVertical: 1,
  },
  badgeParcialPillSmText: {
    fontSize: 9.5,
    fontWeight: '700',
    color: tokens.advertencia,
  },
  statusChipSm: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    alignSelf: 'flex-start',
  },
  statusChipSmText: {
    fontSize: 10.5,
    fontWeight: '600',
  },

  // ---------- Barra inferior ----------
  barraInferiorFija: {
    height: 56,
    minHeight: 56,
    maxHeight: 56,
    backgroundColor: tokens.superficie,
    borderTopWidth: 1,
    borderTopColor: tokens.borde,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    gap: 10,
    zIndex: 10,
  },
  barraInferiorControlesLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    minWidth: 0,
  },
  segmentedMediosPagoCompact: {
    height: 36,
    flexDirection: 'row',
    borderRadius: 6,
    borderWidth: 1,
    borderColor: tokens.borde,
    backgroundColor: tokens.superficieSuave,
    overflow: 'hidden',
  },
  btnMedioPagoCompact: {
    paddingHorizontal: 10,
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  btnMedioPagoCompactActive: {
    backgroundColor: tokens.superficie,
  },
  btnMedioPagoCompactText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: tokens.textoSuave,
  },
  btnMedioPagoCompactTextActive: {
    color: tokens.primario,
    fontWeight: '700',
  },
  inputBarraOp: {
    height: 36,
    width: 130,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: tokens.borde,
    backgroundColor: tokens.superficie,
    paddingHorizontal: 8,
    fontSize: 12,
    color: tokens.texto,
  },
  inputBarraObs: {
    height: 36,
    flex: 1,
    minWidth: 80,
    maxWidth: 260,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: tokens.borde,
    backgroundColor: tokens.superficie,
    paddingHorizontal: 8,
    fontSize: 12,
    color: tokens.texto,
  },
  barraInferiorResumenCronograma: {
    flex: 1,
    minWidth: 0,
    justifyContent: 'center',
  },
  barraInferiorResumenTexto: {
    fontSize: 12,
    color: tokens.textoSuave,
  },
  barraInferiorAccionesRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  btnBarraSecundario: {
    height: 36,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 12,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: tokens.primario,
    backgroundColor: tokens.superficieSuave,
  },
  btnBarraSecundarioText: {
    fontSize: 12,
    fontWeight: '600',
    color: tokens.primario,
  },
  btnBarraPrimario: {
    height: 36,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 14,
    borderRadius: 6,
    backgroundColor: tokens.primario,
  },
  btnBarraPrimarioText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: tokens.textoSobrePrimario,
  },
  barraInferiorMovilFull: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },

  // ---------- Modales ----------
  modalOverlay: {
    flex: 1,
    backgroundColor: tokens.esOscuro
      ? 'rgba(0, 0, 0, 0.30)'
      : 'rgba(15, 27, 45, 0.18)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
    ...(Platform.OS === 'web'
      ? ({
          backdropFilter: 'blur(6px)',
          WebkitBackdropFilter: 'blur(6px)',
        } as any)
      : {}),
  },
  modalCard: {
    backgroundColor: tokens.superficie,
    borderRadius: 16,
    width: '100%',
    maxWidth: 640,
    maxHeight: '90%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.25,
    shadowRadius: 20,
    elevation: 10,
    overflow: 'hidden',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    backgroundColor: tokens.superficieSuave,
    borderBottomWidth: 1,
    borderBottomColor: tokens.borde,
    padding: 16,
  },
  modalHeaderIconBox: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: tokens.primario,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalHeaderTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: tokens.texto,
  },
  modalHeaderSub: {
    fontSize: 12,
    color: tokens.textoSuave,
    marginTop: 2,
  },
  modalCloseBtn: {
    padding: 6,
    borderRadius: 8,
    backgroundColor: tokens.superficieSuave,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: tokens.borde,
  },
  searchInputBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: tokens.superficieSuave,
    borderWidth: 1,
    borderColor: tokens.borde,
    borderRadius: 8,
    paddingHorizontal: 12,
    height: 44,
    gap: 8,
  },
  searchTextInput: {
    flex: 1,
    fontSize: 14,
    color: tokens.texto,
  },
  refreshIconBtn: {
    width: 44,
    height: 44,
    borderRadius: 8,
    backgroundColor: tokens.superficieSuave,
    borderWidth: 1,
    borderColor: tokens.borde,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalListScroll: {
    maxHeight: 400,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  loadingModalBox: {
    padding: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingModalText: {
    marginTop: 12,
    fontSize: 13,
    color: tokens.textoSuave,
  },
  emptyModalBox: {
    padding: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyModalTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: tokens.texto,
    marginTop: 12,
  },
  emptyModalSub: {
    fontSize: 13,
    color: tokens.textoSuave,
    textAlign: 'center',
    marginTop: 4,
    marginBottom: 16,
  },
  modalNewBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: tokens.primario,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    gap: 6,
  },
  modalNewBtnText: {
    color: tokens.textoSobrePrimario,
    fontWeight: '700',
    fontSize: 13,
  },
  clientCardItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: tokens.superficie,
    borderWidth: 1,
    borderColor: tokens.borde,
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
  },
  clientCardItemSelected: {
    borderColor: tokens.primario,
    backgroundColor: tokens.exitoSuave,
  },
  clientCardAvatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: tokens.superficieSuave,
    justifyContent: 'center',
    alignItems: 'center',
  },
  clientCardAvatarSelected: {
    backgroundColor: tokens.primario,
  },
  clientCardAvatarText: {
    fontSize: 16,
    fontWeight: '800',
    color: tokens.texto,
  },
  clientCardName: {
    fontSize: 14,
    fontWeight: '700',
    color: tokens.texto,
  },
  clientStatusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: tokens.superficieSuave,
  },
  clientStatusText: {
    fontSize: 10,
    fontWeight: '700',
    color: tokens.textoSuave,
  },
  clientMetaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 4,
  },
  dniBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: tokens.primarioSuave,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  dniBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: tokens.primario,
  },
  clientMetaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  clientMetaText: {
    fontSize: 12,
    color: tokens.textoSuave,
  },
  clientProjectTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 6,
    backgroundColor: tokens.exitoSuave,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    alignSelf: 'flex-start',
  },
  clientProjectTagText: {
    fontSize: 11,
    fontWeight: '600',
    color: tokens.exito,
  },
  selectActionBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: tokens.superficieSuave,
    borderWidth: 1,
    borderColor: tokens.borde,
    marginLeft: 8,
    minWidth: 54,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectActionBtnActive: {
    backgroundColor: tokens.primario,
    borderColor: tokens.primario,
  },
  selectActionBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: tokens.texto,
  },
  modalFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: tokens.borde,
    backgroundColor: tokens.superficieSuave,
  },
  modalFooterCount: {
    fontSize: 12,
    color: tokens.textoSuave,
    fontWeight: '600',
    flexShrink: 1,
  },
  modalCancelBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: tokens.superficieSuave,
  },
  modalCancelBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: tokens.texto,
  },
  loteBadgeNumber: {
    width: 38,
    height: 38,
    borderRadius: 8,
    backgroundColor: tokens.primarioSuave,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loteBadgeNumberText: {
    fontSize: 14,
    fontWeight: '800',
    color: tokens.primario,
  },
  loteStatusMiniBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  loteStatusMiniText: {
    fontSize: 10,
    fontWeight: '700',
  },
  checkPill: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: tokens.primario,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalTabsRow: {
    flexDirection: 'row',
    gap: 8,
    marginHorizontal: 16,
    marginTop: 12,
    marginBottom: 4,
  },
  modalTabBtn: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 6,
    borderRadius: 8,
    backgroundColor: tokens.superficieSuave,
  },
  modalTabBtnActive: {
    backgroundColor: tokens.primario,
  },
  modalTabBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: tokens.texto,
    flexShrink: 1,
  },
  modalTabBtnTextActive: {
    color: tokens.textoSobrePrimario,
  },
  modalFormScroll: {
    maxHeight: 400,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  quickClientFormBox: {
    backgroundColor: tokens.superficieSuave,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: tokens.borde,
    padding: 16,
  },
  quickFormTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: tokens.texto,
  },
  quickFormSub: {
    fontSize: 12,
    color: tokens.textoSuave,
    marginTop: 2,
    marginBottom: 14,
  },
  quickFormField: {
    marginBottom: 12,
  },
  quickFieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: tokens.texto,
    marginBottom: 4,
  },
  quickInput: {
    backgroundColor: tokens.superficie,
    borderWidth: 1,
    borderColor: tokens.borde,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 13,
    color: tokens.texto,
  },
  saveNewClientBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: tokens.primario,
    paddingVertical: 12,
    borderRadius: 8,
    marginTop: 8,
  },
  saveNewClientBtnText: {
    color: tokens.textoSobrePrimario,
    fontWeight: '700',
    fontSize: 14,
  },

  // ---------- Modal de recibo ----------
  reciboModalCard: {
    backgroundColor: tokens.superficie,
    borderRadius: 16,
    width: '92%',
    maxWidth: 580,
    maxHeight: '90%',
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.18,
    shadowRadius: 16,
    elevation: 8,
  },
  reciboModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: tokens.borde,
    backgroundColor: tokens.superficieSuave,
  },
  reciboHeaderIconBox: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: tokens.exitoSuave,
    justifyContent: 'center',
    alignItems: 'center',
  },
  reciboModalTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: tokens.texto,
  },
  reciboModalSub: {
    fontSize: 12,
    color: tokens.textoSuave,
  },
  reciboScrollBody: {
    padding: 16,
  },
  reciboPaper: {
    backgroundColor: tokens.superficie,
    borderWidth: 1.5,
    borderColor: tokens.borde,
    borderRadius: 12,
    padding: 18,
  },
  reciboPaperHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
    marginBottom: 12,
  },
  reciboPaperCompany: {
    fontSize: 15,
    fontWeight: '900',
    color: tokens.texto,
    letterSpacing: 0.5,
  },
  reciboPaperRuc: {
    fontSize: 12,
    color: tokens.textoSuave,
    marginTop: 2,
  },
  reciboNumeroBadge: {
    backgroundColor: tokens.exitoSuave,
    borderWidth: 1,
    borderColor: tokens.exito,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    alignItems: 'center',
  },
  reciboNumeroBadgeLabel: {
    fontSize: 9,
    fontWeight: '800',
    color: tokens.exito,
    letterSpacing: 0.8,
  },
  reciboNumeroBadgeVal: {
    fontSize: 13,
    fontWeight: '900',
    color: tokens.exito,
  },
  reciboDividerDashed: {
    height: 1,
    borderWidth: 1,
    borderColor: tokens.borde,
    borderStyle: 'dashed',
    marginVertical: 12,
  },
  reciboRowTwoCols: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  reciboFieldLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: tokens.textoSuave,
    letterSpacing: 0.5,
  },
  reciboFieldValue: {
    fontSize: 13,
    fontWeight: '600',
    color: tokens.texto,
    marginTop: 1,
  },
  reciboSectionBox: {
    backgroundColor: tokens.superficieSuave,
    borderRadius: 8,
    padding: 12,
    marginTop: 10,
    borderWidth: 1,
    borderColor: tokens.borde,
  },
  reciboSectionBoxTitle: {
    fontSize: 10,
    fontWeight: '800',
    color: tokens.textoSuave,
    letterSpacing: 0.6,
    marginBottom: 8,
    textTransform: 'uppercase',
  },
  reciboClientRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  reciboClientName: {
    fontSize: 12.5,
    fontWeight: '700',
    color: tokens.texto,
    flex: 1,
  },
  reciboClientDni: {
    fontSize: 12,
    fontWeight: '600',
    color: tokens.textoSuave,
  },
  reciboItemText: {
    fontSize: 12,
    color: tokens.textoSuave,
  },
  reciboItemVal: {
    fontSize: 12,
    color: tokens.texto,
  },
  reciboItemValBold: {
    fontSize: 12,
    fontWeight: '700',
    color: tokens.texto,
  },
  reciboTotalBox: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
    backgroundColor: tokens.primario,
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginTop: 14,
  },
  reciboTotalLabel: {
    fontSize: 13,
    fontWeight: '800',
    color: tokens.textoSobrePrimario,
    letterSpacing: 0.5,
  },
  reciboTotalAmount: {
    fontSize: 18,
    fontWeight: '900',
    color: tokens.textoSobrePrimario,
  },
  reciboSignaturesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-around',
    gap: 12,
    marginTop: 28,
    marginBottom: 8,
  },
  reciboSignBlock: {
    alignItems: 'center',
    minWidth: 120,
    flex: 1,
  },
  reciboSignLine: {
    width: '100%',
    height: 1,
    backgroundColor: tokens.superficieSuave,
    marginBottom: 6,
  },
  reciboSignText: {
    fontSize: 11,
    color: tokens.textoSuave,
    fontWeight: '600',
    textAlign: 'center',
  },
  reciboModalFooter: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 10,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: tokens.borde,
    backgroundColor: tokens.superficieSuave,
  },
  reciboPrintBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: tokens.primario,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
  },
  reciboPrintBtnText: {
    color: tokens.textoSobrePrimario,
    fontSize: 13,
    fontWeight: '700',
  },
  reciboCloseFooterBtn: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: tokens.borde,
    backgroundColor: tokens.superficie,
  },
  reciboCloseFooterBtnText: {
    color: tokens.textoSuave,
    fontSize: 13,
    fontWeight: '600',
  },

  // ---------- Modal de historial ----------
  leyendaSemaforoContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    backgroundColor: tokens.superficieSuave,
    borderWidth: 1,
    borderColor: tokens.borde,
    borderRadius: 8,
    padding: 10,
    marginBottom: 10,
    flexWrap: 'wrap',
    gap: 8,
  },
  leyendaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  leyendaDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  leyendaText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  semaforoRowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    padding: 10,
    borderRadius: 8,
    borderWidth: 1.5,
    marginBottom: 6,
  },
  semaforoCuotaTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: tokens.texto,
  },
  semaforoMontoText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: tokens.texto,
  },
  semaforoFechasRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 3,
    flexWrap: 'wrap',
  },
  semaforoFechaItem: {
    fontSize: 11,
    color: tokens.textoSuave,
  },
  semaforoDiffBadge: {
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderWidth: 1,
  },
  semaforoDiffBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  emptyHistorialBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 36,
  },
  emptyHistorialTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: tokens.texto,
    marginTop: 10,
  },
  emptyHistorialSub: {
    fontSize: 12,
    color: tokens.textoSuave,
    textAlign: 'center',
    marginTop: 4,
    maxWidth: 320,
  },
  historialPagoItemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    padding: 10,
    backgroundColor: tokens.superficie,
    borderWidth: 1,
    borderColor: tokens.borde,
    borderRadius: 8,
    marginBottom: 6,
  },
  historialPagoConcepto: {
    fontSize: 13,
    fontWeight: '800',
    color: tokens.texto,
    flexShrink: 1,
  },
  historialMetodoBadge: {
    backgroundColor: tokens.superficieSuave,
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  historialMetodoBadgeText: {
    fontSize: 10.5,
    fontWeight: '600',
    color: tokens.textoSuave,
  },
  historialPagoSub: {
    fontSize: 11,
    color: tokens.textoSuave,
    marginTop: 2,
  },
  historialPagoCliente: {
    fontSize: 11,
    color: tokens.texto,
    fontWeight: '600',
    marginTop: 1,
  },
  historialPagoMonto: {
    fontSize: 14,
    fontWeight: '800',
    color: tokens.exito,
    marginLeft: 8,
  },
  meta10ModalSummaryCard: {
    backgroundColor: tokens.superficieSuave,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: tokens.borde,
    padding: 14,
  },
  meta10ModalSummaryTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: tokens.texto,
    marginBottom: 4,
  },
  meta10ModalSummarySub: {
    fontSize: 12,
    color: tokens.textoSuave,
    marginBottom: 10,
  },
  meta10ProgressBarTrackModal: {
    height: 10,
    backgroundColor: tokens.superficieSuave,
    borderRadius: 5,
    overflow: 'hidden',
    marginBottom: 6,
  },
  meta10ProgressBarFill: {
    height: '100%',
    backgroundColor: tokens.primario,
    borderRadius: 4,
  },
  meta10ModalPctText: {
    fontSize: 12,
    fontWeight: '800',
    color: tokens.primario,
    marginBottom: 14,
  },
  separacionesPreviasList: {
    backgroundColor: tokens.superficie,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: tokens.borde,
    padding: 10,
  },
  separacionesPreviasHeader: {
    fontSize: 12,
    fontWeight: '700',
    color: tokens.texto,
    marginBottom: 8,
  },
  noSeparacionesText: {
    fontSize: 11.5,
    color: tokens.textoSuave,
    fontStyle: 'italic',
  },
  separacionPreviaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 4,
    borderBottomWidth: 1,
    borderBottomColor: tokens.borde,
  },
  separacionPreviaConcepto: {
    fontSize: 11.5,
    color: tokens.textoSuave,
    flexShrink: 1,
  },
  separacionPreviaMonto: {
    fontSize: 12,
    fontWeight: '700',
    color: tokens.primario,
  },
});