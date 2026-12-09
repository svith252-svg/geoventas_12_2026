import AppModal from '../components/ui/AppModal';
import { VentanaModal } from '../components/ui/VentanaModal';
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Platform,
  Alert,
  ActivityIndicator,
  useWindowDimensions,
  Pressable,
} from 'react-native';
import {
  Calculator,
  Calendar,
  DollarSign,
  Percent,
  Clock,
  Play,
  RotateCcw,
  FileSpreadsheet,
  Printer,
  ChevronLeft,
  ChevronRight,
  TrendingUp,
  Receipt,
  ShieldCheck,
  Check,
  X,
  Layers,
  Settings,
  Sliders,
  Wallet,
  BookmarkCheck,
  List,
  ListFilter,
  Search,
  Trash2,
  FolderOpen,
  RefreshCw,
  Plus,
  Save,
  Eye,
  ShoppingCart,
} from 'lucide-react-native';
import { Colors } from '../constants/Colors';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../services/themeService';
import { api, invalidarCacheApi } from '../services/api';
import { Select } from '../components/ui/Select';
import { PRINT_STYLES } from '../utils/print';
import { generateCreditSchedule } from '../utils/creditSchedule';
import type { Proyecto, Lote, Asesor, SimulacionCredito } from '../types';
import { esPerfilTesoreria } from '../services/permisosService';
import { SCREENS } from '../constants/Screens';
import { getUserSession } from '../services/sessionStorage';

export interface SimuladorCreditoScreenProps {
  user?: any;
  onBack?: () => void;
  onNavigate?: (screenName: string, params?: any) => void;
  routeParams?: any;
}

export interface CuotaAmortizacion {
  numCuota: number;
  fechaVencimiento: string;
  saldoInicial: number | null;
  cuota: number | null;
  interes: number | null;
  amortizacion: number | null;
}

export type FrecuenciaPago = 'mensual' | 'trimestral' | 'semestral';

const DIAS_SEMANA = ['Do', 'Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá'];
const NOMBRES_MESES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
];

export const SimuladorCreditoScreen: React.FC<SimuladorCreditoScreenProps> = ({ user: userProp, onBack, onNavigate, routeParams }) => {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const tokens = theme.tokens;
  const styles = useMemo(() => createStyles(tokens), [tokens]);
  const user = userProp || getUserSession()?.user;
  const puedeIrAVenta = useMemo(() => {
    if (!user) return false;
    const email = String(user?.email || user?.correo || '').trim().toLowerCase();
    if (
      email === 'elvisdelaguila@gmail.com' ||
      email === 'edelaguila@gmail.com' ||
      email.includes('owner') ||
      email.includes('dueño')
    ) return true;

    const rol = String(user?.rol || user?.role || user?.perfil || '').trim().toLowerCase();
    if (
      rol.includes('owner') ||
      rol.includes('propietario') ||
      rol.includes('dueño') ||
      rol.includes('dueno') ||
      rol.includes('tesorer') ||
      rol.includes('cajer') ||
      rol.includes('admin')
    ) return true;

    return esPerfilTesoreria(user);
  }, [user]);
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const [anchoPanel, setAnchoPanel] = useState(0);
  const [altoTabla, setAltoTabla] = useState(320);
  const compacto = (anchoPanel || windowWidth) < 680;
  const altoFilas = Math.max(48, Math.min(4 * 52, altoTabla - 170));
  const altoFilasSimulador = Math.max(360, Math.min(600, windowHeight - 320));
  const altoFormulario = Math.max(96, Math.min(4 * 80, windowHeight - 230));
  const [modalParametros, setModalParametros] = useState(false);
  const [seccionParametros, setSeccionParametros] = useState<'proyecto' | 'credito'>('proyecto');
  const [modalFiltros, setModalFiltros] = useState(false);
  const [simulacionAcciones, setSimulacionAcciones] = useState<SimulacionCredito | null>(null);
  const [proyectos, setProyectos] = useState<Proyecto[]>([]);
  const [asesores, setAsesores] = useState<Asesor[]>([]);
  const [lotes, setLotes] = useState<Lote[]>([]);
  const [proyectoId, setProyectoId] = useState<string>(routeParams?.proyectoId || '');
  const [manzanaId, setManzanaId] = useState<string>(routeParams?.manzanaId || routeParams?.manzana || '');
  const [loteId, setLoteId] = useState<string>(routeParams?.loteId || '');
  const [asesorId, setAsesorId] = useState<string>('');
  const [cargandoCatalogos, setCargandoCatalogos] = useState(false);
  const [errorCatalogos, setErrorCatalogos] = useState('');
  const [errorSimulaciones, setErrorSimulaciones] = useState('');
  const [recarga, setRecarga] = useState(0);
  const loteSeleccionado = lotes.find(lote => lote.id === loteId);
  const fechaActual = () => new Date().toLocaleDateString('en-GB');
  const fechaUnMesDespues = (baseDate: Date = new Date()) => {
    const d = new Date(baseDate);
    const diaOriginal = d.getDate();
    d.setMonth(d.getMonth() + 1);
    if (d.getDate() !== diaOriginal) {
      d.setDate(0);
    }
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();
    return `${day}/${month}/${year}`;
  };
  const limpiarNumero = (valor: string) => {
    const limpio = valor.replace(/[^\d.]/g, '');
    const [entero, ...decimales] = limpio.split('.');
    return decimales.length ? `${entero}.${decimales.join('')}` : entero;
  };

  // Entradas del Simulador
  const [precioLote, setPrecioLote] = useState<string>('');
  const [cuotaInicial, setCuotaInicial] = useState<string>('0.00'); // Cuota inicial entregada
  const [tasaInteresAnual, setTasaInteresAnual] = useState<string>('0');
  const [fechaPagoCuota, setFechaPagoCuota] = useState<string>(fechaUnMesDespues);
  const [numeroMeses, setNumeroMeses] = useState<string>('36');
  const [frecuenciaPago, setFrecuenciaPago] = useState<FrecuenciaPago>('mensual');
  const [cuotaPeriodica, setCuotaPeriodica] = useState<string>('0.00');

  // Configuración de separadores numéricos
  // Separador de miles (,), separador de decimales (.), separador de millones (')
  const [sepMiles, setSepMiles] = useState<string>(',');
  const [sepDecimales, setSepDecimales] = useState<string>('.');
  const [sepMillones, setSepMillones] = useState<string>("'");
  const [showConfigModal, setShowConfigModal] = useState<boolean>(false);

  // Estado del selector flotante de fecha (DatePicker)
  const [showDatePicker, setShowDatePicker] = useState<boolean>(false);
  const [pickerYear, setPickerYear] = useState<number>(new Date().getFullYear());
  const [pickerMonth, setPickerMonth] = useState<number>(new Date().getMonth());

  // Estado del cronograma generado
  const [cronograma, setCronograma] = useState<CuotaAmortizacion[]>([]);
  const [generado, setGenerado] = useState<boolean>(false);

  // Totales
  const [totalCuotas, setTotalCuotas] = useState<number>(0);
  const [totalIntereses, setTotalIntereses] = useState<number>(0);
  const [totalAmortizacion, setTotalAmortizacion] = useState<number>(0);

  // Vista actual: 'simulador' vs 'listado'
  const [vistaActual, setVistaActual] = useState<'simulador' | 'listado'>('simulador');
  const [simulaciones, setSimulaciones] = useState<SimulacionCredito[]>([]);
  const [cargandoSimulaciones, setCargandoSimulaciones] = useState<boolean>(false);
  const [guardandoSimulacion, setGuardandoSimulacion] = useState<boolean>(false);
  const [avisoSimulaciones, setAvisoSimulaciones] = useState('');

  // Filtros de Listado
  const [filtroProyectoId, setFiltroProyectoId] = useState<string>('');
  const [filtroAsesorId, setFiltroAsesorId] = useState<string>('');
  const [filtroManzana, setFiltroManzana] = useState<string>('');
  const [filtroLote, setFiltroLote] = useState<string>('');
  const [filtroTexto, setFiltroTexto] = useState<string>('');

  // Mensaje toast
  const [toastMensaje, setToastMensaje] = useState<string>('');
  const mostrarToast = (msg: string) => {
    setToastMensaje(msg);
    setTimeout(() => setToastMensaje(''), 4000);
  };

  useEffect(() => {
    let vigente = true;
    setCargandoCatalogos(true);
    setErrorCatalogos('');
    Promise.allSettled([api.getProyectos(), api.getAsesores()]).then(([pSettled, aSettled]) => {
      if (!vigente) return;
      const errores: string[] = [];
      if (pSettled.status === 'fulfilled' && pSettled.value?.success && Array.isArray(pSettled.value.data)) {
        const sorted = [...pSettled.value.data].sort((a, b) =>
          (a.titulo || a.title || '').trim().localeCompare((b.titulo || b.title || '').trim(), 'es', { sensitivity: 'base', numeric: true })
        );
        setProyectos(sorted);
        if (sorted.length > 0) {
          setProyectoId(prev => (prev && sorted.some(p => p.id === prev) ? prev : sorted[0].id));
        }
      } else {
        setProyectos([]);
        errores.push(pSettled.status === 'rejected'
          ? `Proyectos: ${pSettled.reason?.message || 'no se pudieron cargar.'}`
          : `Proyectos: ${pSettled.value?.message || 'no se pudieron cargar.'}`);
      }
      if (aSettled.status === 'fulfilled' && aSettled.value?.success && Array.isArray(aSettled.value.data)) {
        setAsesores(aSettled.value.data);
      } else {
        setAsesores([]);
        errores.push(aSettled.status === 'rejected'
          ? `Asesores: ${aSettled.reason?.message || 'no se pudieron cargar.'}`
          : `Asesores: ${aSettled.value?.message || 'no se pudieron cargar.'}`);
      }
      setErrorCatalogos(errores.join(' '));
    }).finally(() => { if (vigente) setCargandoCatalogos(false); });
    return () => { vigente = false; };
  }, [recarga]);

  useEffect(() => {
    if (modalParametros && proyectos.length === 0) {
      invalidarCacheApi();
      setRecarga(x => x + 1);
    }
  }, [modalParametros]);

  useEffect(() => {
    if (proyectos.length > 0 && (!proyectoId || !proyectos.some(p => p.id === proyectoId))) {
      setProyectoId(proyectos[0].id);
    }
  }, [proyectos, proyectoId]);

  useEffect(() => {
    let vigente = true;
    setLotes([]);
    if (!proyectoId) return;
    api.getLotesPorProyecto(proyectoId).then(res => {
      if (!vigente) return;
      if (!res.success || !Array.isArray(res.data)) throw new Error(res.message || 'No se pudieron consultar los lotes.');
      setLotes(res.data);
    }).catch(error => { if (vigente) setErrorCatalogos(error.message); });
    return () => { vigente = false; };
  }, [proyectoId, recarga]);

  // Meses por período según la frecuencia elegida
  const getMesesPorPeriodo = (freq: FrecuenciaPago): number => {
    switch (freq) {
      case 'trimestral':
        return 3;
      case 'semestral':
        return 6;
      case 'mensual':
      default:
        return 1;
    }
  };

  const mesesPorPeriodo = useMemo(() => getMesesPorPeriodo(frecuenciaPago), [frecuenciaPago]);

  // Número de cuotas resultante
  const totalCuotasCalculadas = useMemo(() => {
    const totalM = parseInt(numeroMeses, 10);
    if (isNaN(totalM) || totalM <= 0) return 0;
    return Math.max(1, Math.ceil(totalM / mesesPorPeriodo));
  }, [numeroMeses, mesesPorPeriodo]);

  // Formateador de moneda con separador de millones ('), miles (,) y decimales (.)
  const formatMoney = (val: number | null | undefined): string => {
    if (val === null || val === undefined || isNaN(val)) return '';

    const isNeg = val < 0;
    const absVal = Math.abs(val);
    const fixed = absVal.toFixed(2);
    const [enteroStr, decimalesStr] = fixed.split('.');

    // Dividir en grupos de 3 dígitos de derecha a izquierda
    const chunks: string[] = [];
    for (let i = enteroStr.length; i > 0; i -= 3) {
      chunks.unshift(enteroStr.substring(Math.max(0, i - 3), i));
    }

    if (chunks.length === 0) return `0${sepDecimales}00`;

    let formattedInt = chunks[0];
    for (let j = 1; j < chunks.length; j++) {
      const posFromRight = chunks.length - j;
      const sep = posFromRight % 2 === 0 ? sepMillones : sepMiles;
      formattedInt += sep + chunks[j];
    }

    return `${isNeg ? '-' : ''}${formattedInt}${sepDecimales}${decimalesStr}`;
  };

  // Función para parsear fecha flexible: dd/mm/yy o dd/mm/yyyy
  const parseFechaFlexible = (str: string): Date => {
    if (!str || typeof str !== 'string') return new Date(NaN);
    const parts = str.trim().split(/[/.-]/);
    if (parts.length === 3) {
      const [d, m, y] = parts;
      const day = parseInt(d, 10);
      const month = parseInt(m, 10) - 1;
      let year = parseInt(y, 10);
      if (year < 100) {
        year = year < 50 ? 2000 + year : 1900 + year;
      }
      const dt = new Date(year, month, day, 12, 0, 0);
      if (dt.getDate() === day && dt.getMonth() === month && dt.getFullYear() === year) return dt;
    }
    return new Date(NaN);
  };

  // Formatear Date al formato solicitado dd/mm/yy (2 dígitos año)
  const formatearFechaDDMMYY = (d: Date): string => {
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = String(d.getFullYear()).slice(-2); // 2 dígitos (ej: "11", "12")
    return `${day}/${month}/${year}`;
  };

  // Sincronizar fecha inicial del DatePicker con el input
  useEffect(() => {
    const d = parseFechaFlexible(fechaPagoCuota);
    if (Number.isNaN(d.getTime())) return;
    setPickerYear(d.getFullYear());
    setPickerMonth(d.getMonth());
  }, [fechaPagoCuota]);

  // Función central para generar cronograma con parámetros específicos
  const calcularYGenerar = useCallback(
    (
      pStr: string,
      ciStr: string,
      teaStr: string,
      nMesesStr: string,
      freq: FrecuenciaPago,
      fPagoStr: string
    ) => {
      const pClean = String(pStr || '').replace(/[,\s']/g, '');
      const ciClean = String(ciStr || '').replace(/[,\s']/g, '');
      const precioTotal = Number(pClean);
      const inicial = Number(ciClean) || 0;
      const tea = Number(teaStr) || 0;
      const totalMeses = Number(nMesesStr);
      const baseDate = parseFechaFlexible(fPagoStr);

      if (!Number.isFinite(precioTotal) || precioTotal <= 0 || !Number.isFinite(inicial) || inicial < 0 || inicial > precioTotal || !Number.isFinite(tea) || tea < 0 || !Number.isInteger(totalMeses) || totalMeses <= 0 || totalMeses > 1200 || Number.isNaN(baseDate.getTime())) {
        setCronograma([]);
        setGenerado(false);
        setCuotaPeriodica('0.00');
        setTotalCuotas(0);
        setTotalIntereses(0);
        setTotalAmortizacion(0);
        return;
      }

      const resultado = generateCreditSchedule(
        precioTotal,
        inicial,
        tea,
        totalMeses,
        freq,
        baseDate,
      );
      if (!resultado) {
        setCronograma([]);
        setGenerado(false);
        setCuotaPeriodica('0.00');
        setTotalCuotas(0);
        setTotalIntereses(0);
        setTotalAmortizacion(0);
        return;
      }

      setCuotaPeriodica(resultado.periodicPayment.toFixed(2));
      setCronograma(resultado.rows);
      setTotalCuotas(resultado.totalPayment);
      setTotalIntereses(resultado.totalInterest);
      setTotalAmortizacion(resultado.totalAmortization);
      setGenerado(true);
    },
    []
  );

  // Al cambiar la frecuencia de pago, recalcular y REGENERAR INMEDIATAMENTE el cronograma
  const handleCambiarFrecuencia = (nuevaFreq: FrecuenciaPago) => {
    setFrecuenciaPago(nuevaFreq);
    calcularYGenerar(
      precioLote,
      cuotaInicial,
      tasaInteresAnual,
      numeroMeses,
      nuevaFreq,
      fechaPagoCuota
    );
  };

  // Al cambiar el plazo de meses
  const handleCambiarPlazo = (nuevoPlazo: string) => {
    const cleanPlazo = nuevoPlazo.replace(/\D/g, '');
    setNumeroMeses(cleanPlazo);
    calcularYGenerar(
      precioLote,
      cuotaInicial,
      tasaInteresAnual,
      cleanPlazo,
      frecuenciaPago,
      fechaPagoCuota
    );
  };

  const validarParametros = (): string | null => {
    const pClean = String(precioLote || '').replace(/[,\s']/g, '');
    const ciClean = String(cuotaInicial || '').replace(/[,\s']/g, '');
    const precio = Number(pClean);
    const inicial = Number(ciClean) || 0;
    const tasa = Number(tasaInteresAnual);
    const meses = Number(numeroMeses);
    if (!Number.isFinite(precio) || precio <= 0) return 'Ingrese un precio de lote mayor a cero.';
    if (!Number.isFinite(inicial) || inicial < 0 || inicial > precio) return 'La cuota inicial debe estar entre cero y el precio del lote.';
    if (!Number.isFinite(tasa) || tasa < 0) return 'Ingrese una tasa anual válida, igual o mayor a cero.';
    if (!Number.isInteger(meses) || meses <= 0 || meses > 1200) return 'El plazo debe ser un número entero entre 1 y 1200 meses.';
    if (Number.isNaN(parseFechaFlexible(fechaPagoCuota).getTime())) return 'Ingrese una fecha válida en formato dd/mm/aa o dd/mm/aaaa.';
    return null;
  };

  // Listado de Manzanas únicas ordenadas alfabéticamente
  const manzanas = useMemo(() => {
    const map = new Map<string, string>();
    lotes.forEach(l => {
      const id = l.manzanaId || l.nombreManzana || l.manzanaNombre || '';
      const nombre = l.nombreManzana || l.manzanaNombre || l.manzanaId || 'Sin Manzana';
      if (id && !map.has(id)) {
        map.set(id, nombre);
      }
    });
    return Array.from(map.entries())
      .map(([id, nombre]) => ({ id, nombre }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es', { numeric: true, sensitivity: 'base' }));
  }, [lotes]);

  // Listado de Lotes filtrados por la manzana seleccionada y ordenados por número
  const lotesFiltrados = useMemo(() => {
    if (!manzanaId) return lotes;
    return lotes
      .filter(l => (l.manzanaId || l.nombreManzana || l.manzanaNombre) === manzanaId)
      .sort((a, b) => {
        const numA = parseInt(String(a.numero).replace(/\D/g, ''), 10) || 0;
        const numB = parseInt(String(b.numero).replace(/\D/g, ''), 10) || 0;
        return numA !== numB ? numA - numB : String(a.numero).localeCompare(String(b.numero), 'es', { numeric: true });
      });
  }, [lotes, manzanaId]);

  // Manejo de cambio de Manzana
  const handleSelectManzana = (mId: string) => {
    setManzanaId(mId);
    const lotesDeMz = lotes.filter(l => (l.manzanaId || l.nombreManzana || l.manzanaNombre) === mId)
      .sort((a, b) => {
        const numA = parseInt(String(a.numero).replace(/\D/g, ''), 10) || 0;
        const numB = parseInt(String(b.numero).replace(/\D/g, ''), 10) || 0;
        return numA !== numB ? numA - numB : String(a.numero).localeCompare(String(b.numero), 'es', { numeric: true });
      });
    if (lotesDeMz.length > 0) {
      const primerLote = lotesDeMz[0];
      setLoteId(primerLote.id);
      const precioNumero = Number(primerLote.precio);
      const precio = Number.isFinite(precioNumero) && precioNumero > 0 ? precioNumero.toFixed(2) : '';
      setPrecioLote(precio);
      if (precio) {
        calcularYGenerar(precio, cuotaInicial, tasaInteresAnual, numeroMeses, frecuenciaPago, fechaPagoCuota);
      }
    } else {
      setLoteId('');
      setPrecioLote('');
      setCronograma([]);
      setGenerado(false);
    }
  };

  // Manejo de cambio de Lote
  const handleSelectLote = (id: string) => {
    const lote = lotes.find(l => l.id === id);
    setLoteId(id);
    if (lote) {
      const mId = lote.manzanaId || lote.nombreManzana || lote.manzanaNombre || '';
      if (mId && mId !== manzanaId) {
        setManzanaId(mId);
      }
      const precioNumero = Number(lote.precio);
      const precio = Number.isFinite(precioNumero) && precioNumero > 0 ? precioNumero.toFixed(2) : '';
      setPrecioLote(precio);
      if (!precio) {
        setCronograma([]);
        setGenerado(false);
      } else {
        calcularYGenerar(precio, cuotaInicial, tasaInteresAnual, numeroMeses, frecuenciaPago, fechaPagoCuota);
      }
    } else {
      setPrecioLote('');
      setCronograma([]);
      setGenerado(false);
    }
  };

  // Auto-seleccionar primera manzana y primer lote al cargar los lotes del proyecto
  useEffect(() => {
    if (manzanas.length > 0) {
      if (!manzanaId || !manzanas.some(m => m.id === manzanaId)) {
        handleSelectManzana(manzanas[0].id);
      }
    } else {
      setManzanaId('');
    }
  }, [manzanas]);

  // Generar inicialmente al cargar el componente
  useEffect(() => {
    calcularYGenerar(
      precioLote,
      cuotaInicial,
      tasaInteresAnual,
      numeroMeses,
      frecuenciaPago,
      fechaPagoCuota
    );
  }, []);

  // Botón manual "GENERAR CRONOGRAMA / REPORTE"
  const handleGenerarCronograma = () => {
    const error = validarParametros();
    if (error) {
      VentanaModal.alerta('Revise los datos', error);
      return;
    }
    calcularYGenerar(
      precioLote,
      cuotaInicial,
      tasaInteresAnual,
      numeroMeses,
      frecuenciaPago,
      fechaPagoCuota
    );
    setModalParametros(false);
    setVistaActual('simulador');
    mostrarToast('Cronograma y reporte generado correctamente.');
  };

  // =========================================================================
  // GESTIÓN Y PERSISTENCIA DE SIMULACIONES
  // =========================================================================
  const cargarSimulaciones = useCallback(async () => {
    setCargandoSimulaciones(true);
    setErrorSimulaciones('');
    setAvisoSimulaciones('');
    try {
      const res = await api.getSimulaciones();
      if (res.success && Array.isArray(res.data)) {
        setSimulaciones(res.data);
        if (res.message?.toLowerCase().includes('local')) setAvisoSimulaciones(res.message);
      } else {
        setSimulaciones([]);
        setErrorSimulaciones(res.message || 'El servidor no devolvió una lista de simulaciones válida.');
      }
    } catch (e: any) {
      setSimulaciones([]);
      setErrorSimulaciones(e?.message || 'No se pudieron cargar las simulaciones.');
    } finally {
      setCargandoSimulaciones(false);
    }
  }, []);

  useEffect(() => {
    cargarSimulaciones();
  }, [cargarSimulaciones]);

  const handleGuardarSimulacion = async () => {
    const error = validarParametros();
    if (error || !generado || cronograma.length === 0) {
      VentanaModal.alerta('Simulación incompleta', error || 'Genere un cronograma válido antes de guardar.');
      return;
    }
    const pTotal = Number(precioLote.replace(/,/g, ''));

    setGuardandoSimulacion(true);
    try {
      const proj = proyectos.find(p => p.id === proyectoId);
      const asr = asesores.find(a => a.id === asesorId);
      const lote = lotes.find(l => l.id === loteId);

      const dto = {
        proyectoId: proyectoId || undefined,
        proyectoTitulo: proj?.titulo || proj?.title || undefined,
        asesorId: asesorId || undefined,
        asesorNombre: asr?.nombre || asr?.name || undefined,
        loteId: loteId || undefined,
        manzana: lote?.nombreManzana || lote?.manzanaNombre || lote?.manzanaId || undefined,
        loteNumero: lote?.numero ? `Lote ${lote.numero}` : undefined,
        precioLote: pTotal,
        cuotaInicial: Number(cuotaInicial.replace(/,/g, '')) || 0,
        saldoFinanciar: Math.max(0, pTotal - (Number(cuotaInicial.replace(/,/g, '')) || 0)),
        tasaInteresAnual: Number(tasaInteresAnual) || 0,
        fechaPagoCuota: fechaPagoCuota || fechaUnMesDespues(),
        numeroMeses: parseInt(numeroMeses, 10) || 36,
        frecuenciaPago: frecuenciaPago,
        cuotaPeriodica: Number(cuotaPeriodica.replace(/,/g, '')) || 0,
        totalCuotas: cronograma.length - 1,
        totalIntereses: totalIntereses,
        totalAmortizacion: totalAmortizacion,
        totalPagar: totalCuotas,
        cronogramaJson: JSON.stringify(cronograma),
        observaciones: `Simulado el ${new Date().toLocaleDateString('es-PE')} con frecuencia ${frecuenciaPago}.`,
      };

      const res = await api.guardarSimulacion(dto);
      if (res.success && res.data) {
        setSimulaciones(prev => [res.data!, ...prev.filter(x => x.id !== res.data!.id)]);
        const mensaje = res.message?.toLowerCase().includes('localmente')
          ? `Simulación ${res.data.codigo || ''} guardada en este dispositivo; no se pudo sincronizar con el servidor.`
          : `Simulación ${res.data.codigo || ''} guardada correctamente.`;
        if (res.message?.toLowerCase().includes('localmente')) setAvisoSimulaciones(res.message);
        mostrarToast(mensaje);
        VentanaModal.alerta(res.message?.toLowerCase().includes('localmente') ? 'Guardado local' : 'Éxito', mensaje);
      } else {
        VentanaModal.alerta('Error', res.message || 'No se pudo guardar la simulación.');
      }
    } catch (err: any) {
      VentanaModal.alerta('Error', err?.message || 'Error de conexión al guardar.');
    } finally {
      setGuardandoSimulacion(false);
    }
  };

  const handleEliminarSimulacion = async (sim: SimulacionCredito) => {
    const confirmar = async () => {
      try {
        const res = await api.eliminarSimulacion(sim.id);
        if (res.success) {
          setSimulaciones(prev => prev.filter(x => x.id !== sim.id));
          const mensaje = res.message?.toLowerCase().includes('localmente')
            ? `Simulación ${sim.codigo || ''} eliminada de este dispositivo; el servidor no confirmó el cambio.`
            : `Simulación ${sim.codigo || ''} eliminada.`;
          if (res.message?.toLowerCase().includes('localmente')) setAvisoSimulaciones(res.message);
          mostrarToast(mensaje);
        } else {
          VentanaModal.alerta('Error', res.message || 'No se pudo eliminar.');
        }
      } catch (error: any) {
        VentanaModal.alerta('Error', error?.message || 'No se pudo eliminar la simulación.');
      }
    };

    VentanaModal.alerta('Confirmar Eliminación', `¿Desea eliminar la simulación ${sim.codigo || ''}?`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Eliminar', style: 'destructive', onPress: confirmar }
    ]);
  };

  const handleCargarSimulacion = (s: SimulacionCredito) => {
    const fechaPago = s.fechaPagoCuota || fechaUnMesDespues();
    setProyectoId(s.proyectoId || '');
    setManzanaId(s.manzana || '');
    setAsesorId(s.asesorId || '');
    setLoteId(s.loteId || '');
    setPrecioLote(s.precioLote.toFixed(2));
    setCuotaInicial(s.cuotaInicial.toFixed(2));
    setTasaInteresAnual(s.tasaInteresAnual.toString());
    setFechaPagoCuota(fechaPago);
    setNumeroMeses(s.numeroMeses.toString());
    const frecuencia: FrecuenciaPago = ['mensual', 'trimestral', 'semestral'].includes(s.frecuenciaPago)
      ? s.frecuenciaPago as FrecuenciaPago
      : 'mensual';
    setFrecuenciaPago(frecuencia);
    setCuotaPeriodica(s.cuotaPeriodica.toFixed(2));

    calcularYGenerar(
      s.precioLote.toString(),
      s.cuotaInicial.toString(),
      s.tasaInteresAnual.toString(),
      s.numeroMeses.toString(),
      frecuencia,
      fechaPago
    );
    setVistaActual('simulador');
    mostrarToast(`Simulación ${s.codigo} cargada en el simulador.`);
  };

  const handleLlevarAVenta = (sim: SimulacionCredito) => {
    if (!puedeIrAVenta) {
      VentanaModal.alerta(
        'Acceso Restringido',
        'No tiene acceso por restricciones de perfil. Solo los perfiles de Tesorería, Propietario / Owner y cuentas autorizadas pueden registrar ventas.'
      );
      return;
    }

    if (onNavigate) {
      onNavigate(SCREENS.REGISTRO_PAGO, {
        modoFormulario: true,
        proyectoId: sim.proyectoId,
        proyectoTitulo: sim.proyectoTitulo,
        asesorId: sim.asesorId,
        asesorNombre: sim.asesorNombre,
        loteId: sim.loteId,
        manzana: sim.manzana,
        loteNumero: sim.loteNumero ? String(sim.loteNumero).replace(/^Lote\s*/i, '') : undefined,
        precio: sim.precioLote,
        cuotaInicial: sim.cuotaInicial,
        montoSeparacion: sim.cuotaInicial > 0 ? sim.cuotaInicial : undefined,
        montoSugerido: sim.precioLote,
        saldoFinanciar: sim.saldoFinanciar,
        numeroCuotas: sim.totalCuotas || sim.numeroMeses,
        numeroMeses: sim.numeroMeses,
        tasaInteres: sim.tasaInteresAnual,
        tasaInteresAnual: sim.tasaInteresAnual,
        frecuenciaPago: sim.frecuenciaPago || 'mensual',
        periodicidad: sim.frecuenciaPago || 'mensual',
        fechaPagoCuota: sim.fechaPagoCuota,
        cuotaPeriodica: sim.cuotaPeriodica,
        simulacionId: sim.id,
        codigoSimulacion: sim.codigo,
        cronogramaJson: sim.cronogramaJson,
      });
    } else {
      VentanaModal.alerta('Navegación', 'No se pudo redirigir al módulo de Ingresos / Venta.');
    }
  };

  const filteredSimulaciones = useMemo(() => {
    return simulaciones.filter(s => {
      if (filtroProyectoId && s.proyectoId !== filtroProyectoId) return false;
      if (filtroAsesorId && s.asesorId !== filtroAsesorId) return false;
      if (filtroManzana.trim()) {
        const mz = (s.manzana || '').toLowerCase();
        if (!mz.includes(filtroManzana.trim().toLowerCase())) return false;
      }
      if (filtroLote.trim()) {
        const lt = (s.loteNumero || '').toLowerCase();
        if (!lt.includes(filtroLote.trim().toLowerCase())) return false;
      }
      if (filtroTexto.trim()) {
        const q = filtroTexto.trim().toLowerCase();
        const match = (s.codigo || '').toLowerCase().includes(q) ||
          (s.proyectoTitulo || '').toLowerCase().includes(q) ||
          (s.asesorNombre || '').toLowerCase().includes(q) ||
          (s.clienteNombre || '').toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [simulaciones, filtroProyectoId, filtroAsesorId, filtroManzana, filtroLote, filtroTexto]);

  // Manejar selección de día en el DatePicker flotante
  const handleSelectDay = (day: number) => {
    const selectedDate = new Date(pickerYear, pickerMonth, day);
    const formatted = formatearFechaDDMMYY(selectedDate);
    setFechaPagoCuota(formatted);
    setShowDatePicker(false);
    calcularYGenerar(
      precioLote,
      cuotaInicial,
      tasaInteresAnual,
      numeroMeses,
      frecuenciaPago,
      formatted
    );
  };

  // Navegar meses en DatePicker
  const handlePrevMonth = () => {
    if (pickerMonth === 0) {
      setPickerMonth(11);
      setPickerYear((y) => y - 1);
    } else {
      setPickerMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (pickerMonth === 11) {
      setPickerMonth(0);
      setPickerYear((y) => y + 1);
    } else {
      setPickerMonth((m) => m + 1);
    }
  };

  // Días del mes para renderizar la grilla del calendario
  const calendarDays = useMemo(() => {
    const firstDayIndex = new Date(pickerYear, pickerMonth, 1).getDay(); // 0 = Domingo
    const totalDaysInMonth = new Date(pickerYear, pickerMonth + 1, 0).getDate();
    const days: (number | null)[] = [];

    for (let i = 0; i < firstDayIndex; i++) {
      days.push(null);
    }
    for (let d = 1; d <= totalDaysInMonth; d++) {
      days.push(d);
    }
    return days;
  }, [pickerYear, pickerMonth]);

  // CSV is used because the application does not include an XLSX writer.
  const handleExportarCSV = () => {
    if (!generado || cronograma.length === 0) {
      VentanaModal.alerta('Sin cronograma', 'Genere un cronograma válido antes de exportarlo.');
      return;
    }
    if (Platform.OS !== 'web') {
      VentanaModal.alerta('Exportación CSV', 'La descarga del archivo CSV está disponible en la versión web.');
      return;
    }

    const ahora = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    const fechaHoraImpresion = `${pad(ahora.getDate())}/${pad(ahora.getMonth() + 1)}/${ahora.getFullYear()} ${ahora.toLocaleTimeString('es-PE')}`;

    const proj = proyectos.find(p => p.id === proyectoId);
    const nombreProyecto = proj?.titulo || proj?.title || 'No especificado';
    const asr = asesores.find(a => a.id === asesorId);
    const nombreAsesor = asr?.nombre || asr?.name || 'No asignado';
    const loteObj = lotes.find(l => l.id === loteId);
    const nombreMz = loteObj?.nombreManzana || loteObj?.manzanaNombre || loteObj?.manzanaId || (manzanas.find(m => m.id === manzanaId)?.nombre) || (manzanaId ? `Mz. ${manzanaId}` : 'No especificada');
    const nombreLote = loteObj?.numero ? `Lote ${loteObj.numero}` : (loteId ? `Lote ${loteId}` : 'No especificado');

    const celda = (valor: string | number) => `"${String(valor).replace(/"/g, '""')}"`;
    const filas = [
      ['TABLA DE AMORTIZACIÓN DEL CRÉDITO'],
      ['Fecha y hora de emisión', fechaHoraImpresion],
      [],
      ['PROYECTO', nombreProyecto, 'ASESOR', nombreAsesor],
      ['MANZANA', nombreMz, 'LOTE', nombreLote],
      ['TOTAL VENTA', `S/ ${formatMoney(parseFloat(precioLote.replace(/,/g, '')) || 0)}`, 'PLAZO', `${numeroMeses} Meses (${frecuenciaPago.toUpperCase()})`],
      ['CUOTA INICIAL', `S/ ${formatMoney(parseFloat(cuotaInicial.replace(/,/g, '')) || 0)}`, 'CUOTA POR PERÍODO', `S/ ${cuotaPeriodica}`],
      [],
      ['Fecha de vencimiento', 'Núm. de cuota', 'Saldo inicial del capital', 'Cuota', 'Intereses', 'Amortización del capital'],
      ...cronograma.map((r) => [
        r.fechaVencimiento,
        r.numCuota,
        r.saldoInicial === null ? '' : formatMoney(r.saldoInicial),
        r.cuota === null ? '' : formatMoney(r.cuota),
        r.interes === null ? '' : formatMoney(r.interes),
        r.amortizacion === null ? '' : formatMoney(r.amortizacion),
      ]),
      ['TOTALES', '', '', `S/ ${formatMoney(totalCuotas)}`, `S/ ${formatMoney(totalIntereses)}`, `S/ ${formatMoney(totalAmortizacion)}`],
    ];
    const csvContent = `\uFEFF${filas.map((fila) => fila.map(celda).join(',')).join('\r\n')}`;
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Cronograma_Credito_${numeroMeses}m_${frecuenciaPago}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  // IMPRESIÓN EXCLUSIVA DE LA TABLA DE AMORTIZACIÓN
  const handleImprimir = () => {
    if (!generado || cronograma.length === 0) {
      VentanaModal.alerta('Sin cronograma', 'Genere un cronograma válido antes de imprimirlo.');
      return;
    }
    if (Platform.OS === 'web') {
      const oldFrame = document.getElementById('print-amortizacion-iframe');
      if (oldFrame) oldFrame.remove();

      const iframe = document.createElement('iframe');
      iframe.id = 'print-amortizacion-iframe';
      iframe.style.position = 'fixed';
      iframe.style.right = '0';
      iframe.style.bottom = '0';
      iframe.style.width = '0';
      iframe.style.height = '0';
      iframe.style.border = '0';
      document.body.appendChild(iframe);

      const frameDoc = iframe.contentWindow?.document;
      if (!frameDoc) return;

      const ahora = new Date();
      const pad = (n: number) => String(n).padStart(2, '0');
      const fechaHoraImpresion = `${pad(ahora.getDate())}/${pad(ahora.getMonth() + 1)}/${ahora.getFullYear()} ${ahora.toLocaleTimeString('es-PE')}`;

      const pTotal = parseFloat(precioLote.replace(/,/g, '')) || 0;
      const cIni = parseFloat(cuotaInicial.replace(/,/g, '')) || 0;
      const sFin = Math.max(0, pTotal - cIni);

      const proj = proyectos.find(p => p.id === proyectoId);
      const nombreProyecto = proj?.titulo || proj?.title || 'No especificado';
      const asr = asesores.find(a => a.id === asesorId);
      const nombreAsesor = asr?.nombre || asr?.name || 'No asignado';
      const loteObj = lotes.find(l => l.id === loteId);
      const nombreMz = loteObj?.nombreManzana || loteObj?.manzanaNombre || loteObj?.manzanaId || (manzanas.find(m => m.id === manzanaId)?.nombre) || (manzanaId ? `Mz. ${manzanaId}` : 'No especificada');
      const nombreLote = loteObj?.numero ? `Lote ${loteObj.numero}` : (loteId ? `Lote ${loteId}` : 'No especificado');

      const rowsHtml = cronograma
        .map((item, index) => {
          const isZero = item.numCuota === 0;
          const bg = isZero ? '#DBEAFE' : index % 2 === 0 ? '#F0F7FF' : '#FFFFFF';
          const color = isZero ? '#1E40AF' : '#0F172A';
          const fw = isZero ? 'bold' : 'normal';
          return `
            <tr style="background-color: ${bg}; color: ${color}; font-weight: ${fw};">
              <td style="text-align: center; padding: 6px 8px; border: 1px solid #BFDBFE;">${item.fechaVencimiento}</td>
              <td style="text-align: center; padding: 6px 8px; border: 1px solid #BFDBFE; font-weight: bold;">${item.numCuota}</td>
              <td style="text-align: right; padding: 6px 8px; border: 1px solid #BFDBFE;">${item.saldoInicial !== null ? formatMoney(item.saldoInicial) : ''}</td>
              <td style="text-align: right; padding: 6px 8px; border: 1px solid #BFDBFE; font-weight: bold; color: #1E40AF;">${item.cuota !== null ? formatMoney(item.cuota) : ''}</td>
              <td style="text-align: right; padding: 6px 8px; border: 1px solid #BFDBFE;">${item.interes !== null ? formatMoney(item.interes) : ''}</td>
              <td style="text-align: right; padding: 6px 8px; border: 1px solid #BFDBFE;">${item.amortizacion !== null ? formatMoney(item.amortizacion) : ''}</td>
            </tr>
          `;
        })
        .join('');

      frameDoc.open();
      frameDoc.write(`
        <!DOCTYPE html>
        <html>
          <head>
            <meta charset="utf-8" />
            <title>Tabla de Amortización del Crédito</title>
            <style>
              @page { size: portrait; margin: 10mm; }
              body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; margin: 0; padding: 10px; color: #0F172A; }
              .header { text-align: center; margin-bottom: 12px; border-bottom: 2px solid #1E40AF; padding-bottom: 8px; }
              .header h1 { margin: 0 0 4px 0; font-size: 18px; color: #1E40AF; text-transform: uppercase; letter-spacing: 0.5px; }
              .summary-box { display: flex; justify-content: space-around; background-color: #EFF6FF; border: 1px solid #BFDBFE; border-radius: 8px; padding: 8px 12px; margin-bottom: 14px; font-size: 11.5px; }
              .summary-item { text-align: center; }
              .summary-item span { display: block; font-size: 10px; color: #64748B; font-weight: 700; text-transform: uppercase; }
              .summary-item strong { font-size: 13px; color: #1E40AF; }
              table { width: 100%; border-collapse: collapse; font-size: 11px; font-family: Consolas, monospace, sans-serif; border: 1.5px solid #1E40AF; }
              th { background-color: #1E40AF; color: #FFFFFF; padding: 8px 6px; border: 1px solid #3B82F6; text-align: center; font-size: 10.5px; font-family: sans-serif; font-weight: 800; text-transform: uppercase; line-height: 1.2; }
              .footer-row { background-color: #1E3A8A; color: #FFFFFF; font-weight: bold; }
              .footer-row td { border: 1px solid #3B82F6; padding: 8px; color: #FFFFFF; }
              ${PRINT_STYLES}
            </style>
          </head>
          <body>
            <div class="header">
              <h1>Tabla de Amortización del Crédito</h1>
              <div style="font-size: 11px; color: #475569; margin-top: 4px; font-weight: 600;">
                Fecha y hora de impresión: ${fechaHoraImpresion}
              </div>
            </div>
            <div class="summary-box" style="margin-bottom: 8px; background-color: #F1F5F9; border-color: #94A3B8;">
              <div class="summary-item"><span>PROYECTO</span><strong style="color: #0F172A;">${nombreProyecto}</strong></div>
              <div class="summary-item"><span>MANZANA</span><strong style="color: #0F172A;">${nombreMz}</strong></div>
              <div class="summary-item"><span>LOTE</span><strong style="color: #0F172A;">${nombreLote}</strong></div>
              <div class="summary-item"><span>ASESOR</span><strong style="color: #0F172A;">${nombreAsesor}</strong></div>
            </div>
            <div class="summary-box">
              <div class="summary-item"><span>TOTAL VENTA</span><strong>S/ ${formatMoney(pTotal)}</strong></div>
              <div class="summary-item"><span>CUOTA INICIAL</span><strong>S/ ${formatMoney(cIni)}</strong></div>
              <div class="summary-item"><span>SALDO FINANCIADO</span><strong>S/ ${formatMoney(sFin)}</strong></div>
              <div class="summary-item"><span>TASA (TEA)</span><strong>${tasaInteresAnual}%</strong></div>
              <div class="summary-item"><span>PLAZO</span><strong>${numeroMeses} Meses (${frecuenciaPago.toUpperCase()})</strong></div>
              <div class="summary-item"><span>CUOTA POR PERÍODO</span><strong>S/ ${cuotaPeriodica}</strong></div>
              <div class="summary-item"><span>N° DE CUOTAS</span><strong>${cronograma.length > 0 ? cronograma.length - 1 : 0} Cuotas</strong></div>
            </div>
            <table>
              <thead>
                <tr>
                  <th style="width: 17%;">Fecha de Vencimiento<br/>(dd/mm/yy)</th>
                  <th style="width: 11%;">Num. de<br/>Cuota</th>
                  <th style="width: 18%;">Saldo Inicial<br/>del Capital</th>
                  <th style="width: 18%;">Cuota</th>
                  <th style="width: 18%;">Intereses</th>
                  <th style="width: 18%;">Amortización<br/>del Capital</th>
                </tr>
              </thead>
              <tbody>
                ${rowsHtml}
                <tr class="footer-row">
                  <td style="text-align: center;">TOTALES</td>
                  <td style="text-align: center;">-</td>
                  <td style="text-align: right;">-</td>
                  <td style="text-align: right;">S/ ${formatMoney(totalCuotas)}</td>
                  <td style="text-align: right;">S/ ${formatMoney(totalIntereses)}</td>
                  <td style="text-align: right;">S/ ${formatMoney(totalAmortizacion)}</td>
                </tr>
              </tbody>
            </table>
          </body>
        </html>
      `);
      frameDoc.close();

      setTimeout(() => {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      }, 350);
    } else {
      VentanaModal.alerta('Impresión', 'Función disponible en entorno Web.');
    }
  };

  // Limpiar campos y restaurar valores por defecto
  const handleLimpiar = () => {
    const precio = loteSeleccionado ? Number(loteSeleccionado.precio).toFixed(2) : '';
    const fecha = fechaUnMesDespues();
    setPrecioLote(precio);
    setCuotaInicial('0.00');
    setTasaInteresAnual('0');
    setFechaPagoCuota(fecha);
    setNumeroMeses('36');
    setFrecuenciaPago('mensual');
    setCuotaPeriodica('0.00');
    calcularYGenerar(precio, '0.00', '0', '36', 'mensual', fecha);
  };

  // Pre-configuraciones de separadores
  const aplicarPresetSeparadores = (preset: 'millones' | 'internacional' | 'europeo') => {
    switch (preset) {
      case 'millones': // Solicitado: Millones ('), Miles (,), Decimales (.)
        setSepMillones("'");
        setSepMiles(',');
        setSepDecimales('.');
        break;
      case 'internacional': // Miles (,), Decimales (.)
        setSepMillones(',');
        setSepMiles(',');
        setSepDecimales('.');
        break;
      case 'europeo': // Miles (.), Decimales (,)
        setSepMillones('.');
        setSepMiles('.');
        setSepDecimales(',');
        break;
    }
  };

  const pTotalNum = parseFloat(precioLote.replace(/,/g, '')) || 0;
  const cInicialNum = parseFloat(cuotaInicial.replace(/,/g, '')) || 0;
  const saldoFinanciarNum = Math.max(0, pTotalNum - cInicialNum);

  return (
    <View onLayout={({ nativeEvent }) => setAnchoPanel(nativeEvent.layout.width)} style={[styles.container, { maxHeight: windowHeight, backgroundColor: tokens.fondo }]}>
      {/* ======================================================== */}
      {/* MODAL DE CONFIGURACIÓN DE SEPARADORES NUMÉRICOS         */}
      {/* ======================================================== */}
      <AppModal legacyContent
        visible={showConfigModal}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowConfigModal(false)}
      >
        <View style={styles.modalBackdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setShowConfigModal(false)} accessibilityLabel="Cerrar modal" />
          <View style={styles.configModalContainer}>
            <View style={styles.configModalHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Sliders size={20} color={(tokens.texto || '#26302B')} />
                <Text style={styles.configModalTitle}>Configuración de Separadores Numéricos</Text>
              </View>
              <TouchableOpacity onPress={() => setShowConfigModal(false)}>
                <X size={20} color={(tokens.texto || '#26302B')} />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: altoFormulario }} contentContainerStyle={styles.configModalBody}>
              <Text style={styles.configSectionDesc}>
                Configure los símbolos usados para separar millones, miles y decimales en el simulador:
              </Text>

              {/* Presets Rápidos */}
              <View style={styles.presetsRow}>
                <TouchableOpacity
                  style={[
                    styles.presetBtn,
                    sepMillones === "'" && sepMiles === ',' && sepDecimales === '.' && styles.presetBtnActive,
                  ]}
                  onPress={() => aplicarPresetSeparadores('millones')}
                >
                  <Text
                    style={[
                      styles.presetBtnText,
                      sepMillones === "'" && sepMiles === ',' && sepDecimales === '.' && styles.presetBtnTextActive,
                    ]}
                  >
                    1'250,000.00
                  </Text>
                  <Text style={styles.presetBtnSub}>Millones (') / Miles (,) / Dec (.)</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.presetBtn,
                    sepMillones === ',' && sepMiles === ',' && sepDecimales === '.' && styles.presetBtnActive,
                  ]}
                  onPress={() => aplicarPresetSeparadores('internacional')}
                >
                  <Text
                    style={[
                      styles.presetBtnText,
                      sepMillones === ',' && sepMiles === ',' && sepDecimales === '.' && styles.presetBtnTextActive,
                    ]}
                  >
                    1,250,000.00
                  </Text>
                  <Text style={styles.presetBtnSub}>Estándar Internacional</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.presetBtn,
                    sepMillones === '.' && sepMiles === '.' && sepDecimales === ',' && styles.presetBtnActive,
                  ]}
                  onPress={() => aplicarPresetSeparadores('europeo')}
                >
                  <Text
                    style={[
                      styles.presetBtnText,
                      sepMillones === '.' && sepMiles === '.' && sepDecimales === ',' && styles.presetBtnTextActive,
                    ]}
                  >
                    1.250.000,00
                  </Text>
                  <Text style={styles.presetBtnSub}>Estándar Latinoamericano</Text>
                </TouchableOpacity>
              </View>

              {/* Inputs Personalizados */}
              <View style={styles.customSepGrid}>
                <View style={styles.customSepCol}>
                  <Text style={styles.customSepLabel}>Separador de Millones</Text>
                  <TextInput
                    style={styles.customSepInput}
                    value={sepMillones}
                    onChangeText={setSepMillones}
                    maxLength={2}
                    placeholder="'"
                  />
                  <Text style={styles.customSepHint}>Por ej: ' (apóstrofe)</Text>
                </View>

                <View style={styles.customSepCol}>
                  <Text style={styles.customSepLabel}>Separador de Miles</Text>
                  <TextInput
                    style={styles.customSepInput}
                    value={sepMiles}
                    onChangeText={setSepMiles}
                    maxLength={2}
                    placeholder=","
                  />
                  <Text style={styles.customSepHint}>Por ej: , (coma)</Text>
                </View>

                <View style={styles.customSepCol}>
                  <Text style={styles.customSepLabel}>Separador de Decimales</Text>
                  <TextInput
                    style={styles.customSepInput}
                    value={sepDecimales}
                    onChangeText={setSepDecimales}
                    maxLength={2}
                    placeholder="."
                  />
                  <Text style={styles.customSepHint}>Por ej: . (punto)</Text>
                </View>
              </View>

              {/* Vista Previa en Vivo */}
              <View style={styles.previewBox}>
                <Text style={styles.previewBoxTitle}>Vista Previa del Formato:</Text>
                <Text style={styles.previewBoxValue}>S/ {formatMoney(1234567.89)}</Text>
                <Text style={styles.previewBoxSub}>Cuota de muestra: S/ {formatMoney(696.03)}</Text>
              </View>
            </ScrollView>

            <View style={styles.configModalFooter}>
              <TouchableOpacity
                style={styles.configModalApplyBtn}
                onPress={() => setShowConfigModal(false)}
              >
                <Check size={16} color={'#FFFFFF'} />
                <Text style={styles.configModalApplyBtnText}>Aplicar al Cronograma</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </AppModal>

      {/* ======================================================== */}
      {/* MODAL / POPUP FLOTANTE DE SELECCIÓN DE FECHA (DATEPICKER) */}
      {/* ======================================================== */}
      <AppModal legacyContent
        visible={showDatePicker}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowDatePicker(false)}
      >
        <View style={styles.modalBackdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setShowDatePicker(false)} accessibilityLabel="Cerrar selector de fecha" />
          <View style={styles.datePickerContainer}>
            <View style={styles.pickerHeader}>
              <TouchableOpacity style={styles.pickerNavBtn} onPress={handlePrevMonth}>
                <ChevronLeft size={20} color={'#FFFFFF'} />
              </TouchableOpacity>
              <Text style={styles.pickerMonthYearText}>
                {NOMBRES_MESES[pickerMonth]} {pickerYear}
              </Text>
              <TouchableOpacity style={styles.pickerNavBtn} onPress={handleNextMonth}>
                <ChevronRight size={20} color={'#FFFFFF'} />
              </TouchableOpacity>
            </View>

            <View style={styles.weekDaysRow}>
              {DIAS_SEMANA.map((d, idx) => (
                <Text key={idx} style={[styles.weekDayText, idx === 0 && { color: (tokens.texto || '#26302B') }]}>
                  {d}
                </Text>
              ))}
            </View>

            <View style={styles.daysGrid}>
              {calendarDays.map((day, idx) => {
                if (day === null) {
                  return <View key={idx} style={styles.emptyDayCell} />;
                }
                const parsedCurrent = parseFechaFlexible(fechaPagoCuota);
                const isSelected =
                  day === parsedCurrent.getDate() &&
                  pickerMonth === parsedCurrent.getMonth() &&
                  pickerYear === parsedCurrent.getFullYear();

                return (
                  <TouchableOpacity
                    key={idx}
                    style={[styles.dayCell, isSelected && styles.dayCellSelected]}
                    onPress={() => handleSelectDay(day)}
                  >
                    <Text style={[styles.dayCellText, isSelected && styles.dayCellTextSelected]}>
                      {day}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={styles.pickerFooter}>
              <TouchableOpacity
                style={styles.pickerQuickBtn}
                onPress={() => {
                  const now = new Date();
                  const formatted = formatearFechaDDMMYY(now);
                  setFechaPagoCuota(formatted);
                  setShowDatePicker(false);
                  calcularYGenerar(
                    precioLote,
                    cuotaInicial,
                    tasaInteresAnual,
                    numeroMeses,
                    frecuenciaPago,
                    formatted
                  );
                }}
              >
                <Text style={styles.pickerQuickBtnText}>Hoy</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.pickerCloseBtn}
                onPress={() => setShowDatePicker(false)}
              >
                <Text style={styles.pickerCloseBtnText}>Cerrar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </AppModal>

      {/* Cabecera Superior */}
      <View style={[styles.header, { backgroundColor: tokens.superficie, borderBottomColor: tokens.borde }]}>
        <View style={[styles.headerTitleBox, compacto && { flexBasis: '100%' }]}>
          <Calculator size={22} color={tokens.primario} />
          <Text style={[styles.headerTitle, { color: tokens.texto }]} numberOfLines={1}>
            {t('simuladorCredito.title', 'Simulador de Créditos')}
          </Text>
        </View>
        <View style={styles.headerActions}>
          <TouchableOpacity
            style={[styles.headerActionBtn, { backgroundColor: tokens.primario, borderColor: tokens.primario }]}
            onPress={handleGuardarSimulacion}
            disabled={guardandoSimulacion}
            activeOpacity={0.75}
          >
            {guardandoSimulacion ? (
              <ActivityIndicator size="small" color={tokens.textoSobrePrimario} />
            ) : (
              <Save size={15} color={tokens.textoSobrePrimario} />
            )}
            <Text style={[styles.headerActionText, { color: tokens.textoSobrePrimario }]}>
              {guardandoSimulacion ? 'Guardando...' : 'Guardar'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.headerActionBtn, { backgroundColor: tokens.superficieSuave, borderColor: tokens.borde }]}
            onPress={() => setShowConfigModal(true)}
            activeOpacity={0.75}
          >
            <Settings size={15} color={tokens.primario} />
            <Text style={[styles.headerActionText, { color: tokens.primario }]}>
              Formato ({sepMillones}{sepMiles}{sepDecimales})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.headerActionBtn, { backgroundColor: tokens.superficieSuave, borderColor: tokens.borde }, !generado && { opacity: 0.5 }]}
            onPress={handleExportarCSV}
            disabled={!generado}
            activeOpacity={0.75}
          >
            <FileSpreadsheet size={15} color={tokens.primario} />
            <Text style={[styles.headerActionText, { color: tokens.primario }]}>CSV</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.headerActionBtn, { backgroundColor: tokens.primario, borderColor: tokens.primario }, !generado && { opacity: 0.5 }]}
            onPress={handleImprimir}
            disabled={!generado}
            activeOpacity={0.75}
          >
            <Printer size={15} color={tokens.textoSobrePrimario} />
            <Text style={[styles.headerActionText, { color: tokens.textoSobrePrimario }]}>Imprimir reporte</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Barra de Pestañas: Simulador vs Listado Guardado */}
      <View style={[styles.topTabBar, { backgroundColor: tokens.superficieSuave, borderBottomColor: tokens.borde }]}>
        <TouchableOpacity
          style={[
            styles.topTabBtn,
            vistaActual === 'simulador' && [styles.topTabBtnActive, { borderBottomColor: tokens.primario, backgroundColor: tokens.superficie }],
          ]}
          onPress={() => setVistaActual('simulador')}
          activeOpacity={0.8}
        >
          <Calculator size={16} color={vistaActual === 'simulador' ? tokens.primario : tokens.textoSuave} />
          <Text
            style={[
              styles.topTabBtnText,
              { color: tokens.textoSuave },
              vistaActual === 'simulador' && [styles.topTabBtnTextActive, { color: tokens.primario }],
            ]}
          >
            Simulador
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.topTabBtn,
            vistaActual === 'listado' && [styles.topTabBtnActive, { borderBottomColor: tokens.primario, backgroundColor: tokens.superficie }],
          ]}
          onPress={() => {
            setVistaActual('listado');
            cargarSimulaciones();
          }}
          activeOpacity={0.8}
        >
          <Layers size={16} color={vistaActual === 'listado' ? tokens.primario : tokens.textoSuave} />
          <Text
            style={[
              styles.topTabBtnText,
              { color: tokens.textoSuave },
              vistaActual === 'listado' && [styles.topTabBtnTextActive, { color: tokens.primario }],
            ]}
          >
            Guardadas
          </Text>
          {simulaciones.length > 0 && (
            <View style={[styles.tabBadge, { backgroundColor: tokens.primarioSuave }]}>
              <Text style={[styles.tabBadgeText, { color: tokens.primario }]}>
                {simulaciones.length}
              </Text>
            </View>
          )}
        </TouchableOpacity>
      </View>


      <AppModal legacyContent visible={modalParametros && !showDatePicker} transparent animationType="fade" onRequestClose={() => setModalParametros(false)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.configModalContainer, { maxWidth: 760 }]}>
            <View style={styles.configModalHeader}>
              <Text style={styles.configModalTitle}>{t('simuladorCredito.modalSelectLot', 'Seleccionar LOTE')}</Text>
              <TouchableOpacity accessibilityLabel="Cerrar parámetros" style={styles.closeButton} onPress={() => setModalParametros(false)}><X size={20} color={tokens.texto} /></TouchableOpacity>
            </View>
            <View style={styles.modalTabs}>
              {(['proyecto', 'credito'] as const).map(section => {
                const isSelected = seccionParametros === section;
                return (
                  <TouchableOpacity
                    key={section}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: isSelected }}
                    style={[
                      styles.headerActionBtn,
                      isSelected && { backgroundColor: tokens.primario, borderColor: tokens.primario },
                    ]}
                    onPress={() => setSeccionParametros(section)}
                  >
                    <Text style={[styles.headerActionText, isSelected && { color: tokens.textoSobrePrimario, fontWeight: '700' }]}>
                      {section === 'proyecto' ? 'Proyecto y lote' : 'Condiciones del crédito'}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            <ScrollView nestedScrollEnabled keyboardShouldPersistTaps="handled" style={{ maxHeight: altoFormulario }} contentContainerStyle={styles.modalFormContent}>
              {seccionParametros === 'proyecto' ? (
          <View style={{ gap: 12, marginBottom: 20 }}>
            <Text style={styles.inputLabel}>Simular con datos del proyecto</Text>
            {cargandoCatalogos && <Text accessibilityLiveRegion="polite">Consultando proyectos y asesores…</Text>}
            {!!errorCatalogos && <Text accessibilityRole="alert" style={{ color: (tokens.texto || '#26302B') }}>{errorCatalogos}</Text>}
            <TouchableOpacity accessibilityRole="button" onPress={() => { invalidarCacheApi(); setRecarga(x => x + 1); }}>
              <Text style={{ color: tokens.primario }}>Volver a consultar catálogos</Text>
            </TouchableOpacity>
            <Select
              label="Proyecto"
              required
              value={proyectoId}
              options={proyectos.map(p => ({
                value: p.id,
                label: p.titulo || p.title || p.id,
                subtitle: p.ubicacion || ''
              }))}
              onChange={id => {
                setProyectoId(id);
                setManzanaId('');
                setLoteId('');
                setPrecioLote('');
                setCronograma([]);
                setGenerado(false);
                setTotalCuotas(0);
                setTotalIntereses(0);
                setTotalAmortizacion(0);
                setCuotaPeriodica('0.00');
              }}
              searchable
              disabled={cargandoCatalogos}
            />

            <View style={{ flexDirection: compacto ? 'column' : 'row', gap: 12 }}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Select
                  label="Manzana"
                  required
                  value={manzanaId}
                  options={manzanas.map(m => ({ value: m.id, label: m.nombre }))}
                  onChange={handleSelectManzana}
                  disabled={!proyectoId || !manzanas.length}
                  searchable
                  placeholder="Seleccionar..."
                />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Select
                  label="Lote"
                  required
                  value={loteId}
                  disabled={!proyectoId || !lotesFiltrados.length}
                  searchable
                  options={lotesFiltrados.map(l => ({
                    value: l.id,
                    label: `Lote ${l.numero}`,
                    subtitle: `${l.areaM2 ?? l.area ?? 0} m² · S/ ${Number(l.precio).toFixed(2)} · ${l.estado}`
                  }))}
                  onChange={handleSelectLote}
                  placeholder="Seleccionar..."
                />
              </View>
            </View>

            <Select
              label="Asesor"
              value={asesorId}
              options={asesores.map(a => ({ value: a.id, label: a.nombre || a.name || a.id }))}
              onChange={setAsesorId}
              searchable
              disabled={cargandoCatalogos}
            />
            {loteSeleccionado && <Text style={{ color: tokens.textoSuave }}>
              Área: {loteSeleccionado.areaM2 ?? loteSeleccionado.area ?? 0} m² · Servicios: {[
                loteSeleccionado.agua && 'Agua', loteSeleccionado.luz && 'Luz',
                loteSeleccionado.desague && 'Desagüe', loteSeleccionado.internet && 'Internet',
              ].filter(Boolean).join(', ') || 'Sin servicios registrados'}
            </Text>}
            <Text style={{ color: tokens.textoSuave }}>Tasa y plazo configurables para esta simulación.</Text>
          </View>

              ) : (
          <View style={styles.formCard}>
            <View style={styles.formCardHeader}>
              <Calculator size={18} color={(tokens.texto || '#26302B')} />
              <Text style={styles.formCardTitle}>
                {t('simuladorCredito.paramsTitle', 'Parámetros del Simulador de Crédito')}
              </Text>
            </View>

            <View style={styles.formGrid}>
              {/* 1. Precio de Lote (Total Venta) */}
              <View style={[styles.inputCol, compacto && { flexBasis: '100%' }]}>
                <View style={styles.inputLabelBox}>
                  <Text style={styles.inputLabel} numberOfLines={2}>
                    {t('simuladorCredito.lotPrice', '1. Precio Total (S/) *')}
                  </Text>
                </View>
                <View style={styles.inputWrapper}>
                  <DollarSign size={15} color={(tokens.texto || '#26302B')} />
                  <TextInput
                    style={styles.textInput}
                    placeholder="Ej: 7500.00"
                    value={precioLote}
                    editable
                    onChangeText={(val) => {
                      const cleanVal = limpiarNumero(val);
                      setLoteId('');
                      setPrecioLote(cleanVal);
                      calcularYGenerar(
                        cleanVal,
                        cuotaInicial,
                        tasaInteresAnual,
                        numeroMeses,
                        frecuenciaPago,
                        fechaPagoCuota
                      );
                    }}
                    keyboardType="numeric"
                  />
                </View>
              </View>

              {/* 2. Cuota Inicial (Solicitada: va en cuota cero) */}
              <View style={[styles.inputCol, compacto && { flexBasis: '100%' }]}>
                <View style={styles.inputLabelBox}>
                  <Text style={styles.inputLabel} numberOfLines={2}>
                    2. Cuota Inicial (S/) [Cuota 0]
                  </Text>
                </View>
                <View style={styles.inputWrapper}>
                  <Wallet size={15} color={(tokens.texto || '#26302B')} />
                  <TextInput
                    style={[styles.textInput, { color: (tokens.texto || '#26302B'), fontWeight: '700' }]}
                    placeholder="Ej: 0.00"
                    value={cuotaInicial}
                    onChangeText={(val) => {
                      const cleanVal = limpiarNumero(val);
                      setCuotaInicial(cleanVal);
                      calcularYGenerar(
                        precioLote,
                        cleanVal,
                        tasaInteresAnual,
                        numeroMeses,
                        frecuenciaPago,
                        fechaPagoCuota
                      );
                    }}
                    keyboardType="numeric"
                  />
                </View>
              </View>

              {/* 3. Tasa de Interés Anual */}
              <View style={[styles.inputCol, compacto && { flexBasis: '100%' }]}>
                <View style={styles.inputLabelBox}>
                  <Text style={styles.inputLabel} numberOfLines={2}>
                    {t('simuladorCredito.annualRate', '3. Tasa Interés (% TEA) *')}
                  </Text>
                </View>
                <View style={styles.inputWrapper}>
                  <Percent size={15} color={(tokens.texto || '#26302B')} />
                  <TextInput
                    style={styles.textInput}
                    placeholder="Ej: 6.785"
                    value={tasaInteresAnual}
                    onChangeText={(val) => {
                      const cleanVal = limpiarNumero(val);
                      setTasaInteresAnual(cleanVal);
                      calcularYGenerar(
                        precioLote,
                        cuotaInicial,
                        cleanVal,
                        numeroMeses,
                        frecuenciaPago,
                        fechaPagoCuota
                      );
                    }}
                    keyboardType="numeric"
                  />
                </View>
              </View>

              {/* 4. Fecha de Pago de Cuota (dd/mm/yy) con Icono de Calendario a la DERECHA */}
              <View style={[styles.inputCol, compacto && { flexBasis: '100%' }]}>
                <View style={styles.inputLabelBox}>
                  <Text style={styles.inputLabel} numberOfLines={2}>
                    {t('simuladorCredito.paymentDate', '4. Fecha de Pago (dd/mm/yy) *')}
                  </Text>
                </View>
                <View style={styles.inputWrapper}>
                  <TextInput
                    style={styles.textInput}
                    placeholder="dd/mm/yy (Ej: 15/12/11)"
                    value={fechaPagoCuota}
                    onChangeText={(val) => {
                      setFechaPagoCuota(val);
                      calcularYGenerar(
                        precioLote,
                        cuotaInicial,
                        tasaInteresAnual,
                        numeroMeses,
                        frecuenciaPago,
                        val
                      );
                    }}
                  />
                  <TouchableOpacity
                    style={styles.calendarIconBtn}
                    onPress={() => setShowDatePicker(true)}
                    activeOpacity={0.7}
                  >
                    <Calendar size={16} color={(tokens.texto || '#26302B')} />
                  </TouchableOpacity>
                </View>
              </View>

              {/* 5. Número de Meses */}
              <View style={[styles.inputCol, compacto && { flexBasis: '100%' }]}>
                <View style={styles.inputLabelBox}>
                  <Text style={styles.inputLabel} numberOfLines={2}>
                    {t('simuladorCredito.monthsCount', '5. Número Meses (Plazo) *')}
                  </Text>
                </View>
                <View style={styles.inputWrapper}>
                  <Clock size={15} color={(tokens.texto || '#26302B')} />
                  <TextInput
                    style={styles.textInput}
                    placeholder="Ej: 36"
                    value={numeroMeses}
                    onChangeText={handleCambiarPlazo}
                    keyboardType="numeric"
                  />
                </View>
              </View>

              {/* 6. Cuota por Período */}
              <View style={[styles.inputCol, compacto && { flexBasis: '100%' }]}>
                <View style={styles.inputLabelBox}>
                  <Text style={styles.inputLabel} numberOfLines={2}>
                    6. Cuota Período (S/) [{frecuenciaPago === 'mensual' ? 'Mensual' : frecuenciaPago === 'trimestral' ? 'Trimestral' : 'Semestral'}]
                  </Text>
                </View>
                <View style={styles.inputWrapper}>
                  <DollarSign size={15} color={(tokens.texto || '#26302B')} />
                  <TextInput
                    style={[styles.textInput, { fontWeight: '700', color: (tokens.texto || '#26302B') }]}
                    placeholder="Ej: 230.84"
                    value={cuotaPeriodica}
                    editable={false}
                    keyboardType="numeric"
                  />
                </View>
              </View>
            </View>

            {/* Frecuencias de Pago: Al hacer clic genera inmediatamente el nuevo cronograma */}
            <View style={styles.frequencySection}>
              <View style={styles.frequencyHeader}>
                <Layers size={16} color={(tokens.texto || '#26302B')} />
                <Text style={styles.frequencyTitle}>
                  {t('simuladorCredito.frequencyTitle', 'Frecuencia de Pago (Plazo entre cuotas):')}
                </Text>
              </View>
              <View style={styles.frequencyButtonsRow}>
                {(['mensual', 'trimestral', 'semestral'] as FrecuenciaPago[]).map((freq) => {
                  const isSelected = frecuenciaPago === freq;
                  const label =
                    freq === 'mensual'
                      ? 'Mensual (1 mes)'
                      : freq === 'trimestral'
                        ? 'Trimestral (3 meses)'
                        : 'Semestral (6 meses)';
                  return (
                    <TouchableOpacity
                      key={freq}
                      style={[styles.frequencyBtn, isSelected && styles.frequencyBtnActive]}
                      onPress={() => handleCambiarFrecuencia(freq)}
                      activeOpacity={0.8}
                    >
                      <Text style={[styles.frequencyBtnText, isSelected && styles.frequencyBtnTextActive]}>
                        {label}
                      </Text>
                      {isSelected && <Check size={16} color={'#FFFFFF'} style={{ marginLeft: 6 }} />}
                    </TouchableOpacity>
                  );
                })}
              </View>
              <View style={styles.frequencyBadgeRow}>
                <Text style={styles.frequencyBadgeText}>
                  Total de cuotas calculadas:{' '}
                  <Text style={{ fontWeight: '800', color: (tokens.texto || '#26302B') }}>
                    {totalCuotasCalculadas} cuotas
                  </Text>{' '}
                  (Plazo total: {numeroMeses} meses / cada {mesesPorPeriodo}{' '}
                  {mesesPorPeriodo === 1 ? 'mes' : 'meses'}
                  {Number(numeroMeses) % mesesPorPeriodo !== 0
                    ? ` · ${t('simuladorCredito.partialLastPayment')}`
                    : ''})
                </Text>
              </View>
            </View>

            {/* Atajos Rápidos de Plazo */}
            <View style={styles.quickMonthsRow}>
              <Text style={styles.quickMonthsLabel}>{t('simuladorCredito.quickTerms', 'Plazos frecuentes:')}</Text>
              {['12', '18', '24', '36', '48', '60'].map((m) => (
                <TouchableOpacity
                  key={m}
                  style={[styles.quickMonthPill, numeroMeses === m && styles.quickMonthPillActive]}
                  onPress={() => handleCambiarPlazo(m)}
                >
                  <Text style={[styles.quickMonthText, numeroMeses === m && styles.quickMonthTextActive]}>
                    {m} m
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

          </View>

              )}
            </ScrollView>
            <View style={styles.configModalFooter}>
              <TouchableOpacity
                style={[styles.headerActionBtn, { backgroundColor: tokens.primario, borderColor: tokens.primario }]}
                onPress={handleGenerarCronograma}
                activeOpacity={0.8}
              >
                <Play size={16} color={tokens.textoSobrePrimario} />
                <Text style={[styles.headerActionText, { color: tokens.textoSobrePrimario, fontWeight: '700' }]}>
                  Generar reporte
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.headerActionBtn}
                onPress={() => setModalParametros(false)}
                activeOpacity={0.8}
              >
                <Text style={styles.headerActionText}>Ver cronograma</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </AppModal>
      <AppModal legacyContent visible={modalFiltros} transparent animationType="fade" onRequestClose={() => setModalFiltros(false)}>
        <View style={styles.modalBackdrop}><View style={[styles.configModalContainer, { maxWidth: 720 }]}>
          <View style={styles.configModalHeader}><Text style={styles.configModalTitle}>Buscar simulaciones</Text><TouchableOpacity accessibilityLabel="Cerrar filtros" style={styles.closeButton} onPress={() => setModalFiltros(false)}><X size={20} color={tokens.texto} /></TouchableOpacity></View>
          <ScrollView nestedScrollEnabled keyboardShouldPersistTaps="handled" style={{ maxHeight: altoFormulario }}>
          {/* Card de Filtros */}
          <View style={styles.formCard}>
            <View style={styles.formCardHeader}>
              <ListFilter size={18} color={(tokens.texto || '#26302B')} />
              <Text style={styles.formCardTitle}>Filtros de Búsqueda de Simulaciones</Text>
              <TouchableOpacity
                style={styles.btnRecargarSimulaciones}
                onPress={cargarSimulaciones}
                activeOpacity={0.7}
              >
                <RefreshCw size={13} color={(tokens.texto || '#26302B')} />
                <Text style={styles.btnRecargarSimulacionesText}>Actualizar</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.filterGrid}>
              {/* Filtro: Asesor */}
              <View style={[styles.filterCol, compacto && { flexBasis: '100%' }]}>
                <Text style={styles.filterLabel}>Asesor:</Text>
                <Select
                  value={filtroAsesorId}
                  options={[
                    { value: '', label: 'Todos los Asesores' },
                    ...asesores.map(a => ({ value: a.id, label: a.nombre }))
                  ]}
                  onChange={setFiltroAsesorId}
                  searchable
                />
              </View>

              {/* Filtro: Proyecto */}
              <View style={[styles.filterCol, compacto && { flexBasis: '100%' }]}>
                <Text style={styles.filterLabel}>Proyecto:</Text>
                <Select
                  value={filtroProyectoId}
                  options={[
                    { value: '', label: 'Todos los Proyectos' },
                    ...proyectos.map(p => ({ value: p.id, label: p.titulo }))
                  ]}
                  onChange={setFiltroProyectoId}
                  searchable
                />
              </View>

              {/* Filtro: Manzana */}
              <View style={[styles.filterCol, compacto && { flexBasis: '100%' }]}>
                <Text style={styles.filterLabel}>Manzana:</Text>
                <View style={styles.inputWrapper}>
                  <TextInput
                    style={styles.textInput}
                    placeholder="Ej. A, B, Mz 1..."
                    value={filtroManzana}
                    onChangeText={setFiltroManzana}
                  />
                  {!!filtroManzana && (
                    <TouchableOpacity onPress={() => setFiltroManzana('')}>
                      <X size={14} color={(tokens.texto || '#26302B')} />
                    </TouchableOpacity>
                  )}
                </View>
              </View>

              {/* Filtro: Lote */}
              <View style={[styles.filterCol, compacto && { flexBasis: '100%' }]}>
                <Text style={styles.filterLabel}>Lote:</Text>
                <View style={styles.inputWrapper}>
                  <TextInput
                    style={styles.textInput}
                    placeholder="Ej. 05, Lote 12..."
                    value={filtroLote}
                    onChangeText={setFiltroLote}
                  />
                  {!!filtroLote && (
                    <TouchableOpacity onPress={() => setFiltroLote('')}>
                      <X size={14} color={(tokens.texto || '#26302B')} />
                    </TouchableOpacity>
                  )}
                </View>
              </View>

              {/* Filtro: Búsqueda Libre */}
              <View style={[styles.filterCol, { minWidth: 200 }]}>
                <Text style={styles.filterLabel}>Búsqueda Rápida:</Text>
                <View style={styles.inputWrapper}>
                  <Search size={14} color={(tokens.texto || '#26302B')} />
                  <TextInput
                    style={styles.textInput}
                    placeholder="Código, cliente..."
                    value={filtroTexto}
                    onChangeText={setFiltroTexto}
                  />
                  {!!filtroTexto && (
                    <TouchableOpacity onPress={() => setFiltroTexto('')}>
                      <X size={14} color={(tokens.texto || '#26302B')} />
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            </View>

            {(filtroProyectoId || filtroAsesorId || filtroManzana || filtroLote || filtroTexto) && (
              <TouchableOpacity
                style={styles.btnClearFilters}
                onPress={() => {
                  setFiltroProyectoId('');
                  setFiltroAsesorId('');
                  setFiltroManzana('');
                  setFiltroLote('');
                  setFiltroTexto('');
                }}
              >
                <RotateCcw size={12} color={(tokens.texto || '#26302B')} />
                <Text style={styles.btnClearFiltersText}>Restablecer filtros</Text>
              </TouchableOpacity>
            )}
          </View>


          </ScrollView>
          <View style={styles.configModalFooter}><TouchableOpacity style={styles.headerActionBtn} onPress={() => setModalFiltros(false)}><Text style={styles.headerActionText}>Ver resultados</Text></TouchableOpacity></View>
        </View></View>
      </AppModal>
      <AppModal legacyContent visible={simulacionAcciones !== null} transparent animationType="fade" onRequestClose={() => setSimulacionAcciones(null)}>
        <View style={styles.modalBackdrop}><View style={[styles.configModalContainer, { maxWidth: 400 }]}>
          <View style={styles.configModalHeader}><Text style={styles.configModalTitle}>{simulacionAcciones?.codigo || 'Opciones de simulación'}</Text><TouchableOpacity accessibilityLabel="Cerrar opciones" style={styles.closeButton} onPress={() => setSimulacionAcciones(null)}><X size={20} color={tokens.texto} /></TouchableOpacity></View>
          <View style={styles.modalFormContent}>
            <TouchableOpacity style={styles.headerActionBtn} onPress={() => { if (simulacionAcciones) { handleCargarSimulacion(simulacionAcciones); setSimulacionAcciones(null); } }}><FolderOpen size={16} color={tokens.texto} /><Text style={styles.headerActionText}>Cargar simulación</Text></TouchableOpacity>
            <TouchableOpacity
              style={[styles.headerActionBtn, { backgroundColor: '#15803D', borderColor: '#15803D' }]}
              onPress={() => {
                if (simulacionAcciones) {
                  const selected = simulacionAcciones;
                  setSimulacionAcciones(null);
                  handleLlevarAVenta(selected);
                }
              }}
            >
              <ShoppingCart size={16} color="#FFFFFF" />
              <Text style={[styles.headerActionText, { color: '#FFFFFF' }]}>Llevar a Venta (Tesorería)</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.headerActionBtn} onPress={() => { if (simulacionAcciones) { const selected = simulacionAcciones; setSimulacionAcciones(null); handleEliminarSimulacion(selected); } }}><Trash2 size={16} color={tokens.texto} /><Text style={styles.headerActionText}>Eliminar simulación</Text></TouchableOpacity>
          </View>
        </View></View>
      </AppModal>

      {/* Banner de Mensaje Toast */}
      {!!toastMensaje && (
        <View style={styles.toastBox}>
          <BookmarkCheck size={18} color={'#FFFFFF'} />
          <Text style={styles.toastText}>{toastMensaje}</Text>
        </View>
      )}

      {/* ======================================================== */}
      {/* VISTA 1: LISTADO DE SIMULACIONES GUARDADAS               */}
      {/* ======================================================== */}
      {vistaActual === 'listado' ? (
        <View style={styles.scrollContent}>
          <View style={styles.toolbar}>
            <TouchableOpacity style={styles.headerActionBtn} onPress={() => setModalFiltros(true)}><Search size={16} color={tokens.texto} /><Text style={styles.headerActionText}>Filtros y búsqueda</Text></TouchableOpacity>
            <TouchableOpacity style={styles.headerActionBtn} onPress={cargarSimulaciones}><RefreshCw size={16} color={tokens.texto} /><Text style={styles.headerActionText}>Actualizar</Text></TouchableOpacity>
          </View>
          {/* Tabla de Resultados de Simulaciones */}
          <View style={styles.tableSection} onLayout={({ nativeEvent }) => setAltoTabla(nativeEvent.layout.height)}>
            <View style={styles.tableHeaderSection}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Layers size={18} color={(tokens.texto || '#26302B')} />
                <Text style={styles.tableSectionTitle}>
                  Simulaciones Guardadas ({filteredSimulaciones.length})
                </Text>
              </View>
              <TouchableOpacity
                style={styles.btnNuevaSimulacion}
                onPress={() => setVistaActual('simulador')}
                activeOpacity={0.8}
              >
                <Plus size={14} color={'#FFFFFF'} />
                <Text style={styles.btnNuevaSimulacionText}>Nueva Simulación</Text>
              </TouchableOpacity>
            </View>

            {cargandoSimulaciones ? (
              <View style={{ padding: 40, alignItems: 'center', justifyContent: 'center' }}>
                <ActivityIndicator size="large" color={(tokens.texto || '#26302B')} />
                <Text style={{ marginTop: 12, color: (tokens.texto || '#26302B'), fontSize: 13 }}>Cargando simulaciones...</Text>
              </View>
            ) : errorSimulaciones ? (
              <View style={{ padding: 24, alignItems: 'center', gap: 12 }}>
                <Text accessibilityRole="alert" style={{ color: tokens.texto }}>{errorSimulaciones}</Text>
                <TouchableOpacity accessibilityRole="button" onPress={cargarSimulaciones} style={styles.headerActionBtn}>
                  <RefreshCw size={14} color={tokens.primario} />
                  <Text style={styles.headerActionText}>Reintentar</Text>
                </TouchableOpacity>
              </View>
            ) : filteredSimulaciones.length === 0 ? (
              <View style={{ padding: 40, alignItems: 'center', justifyContent: 'center' }}>
                <Calculator size={36} color={(tokens.texto || '#26302B')} />
                <Text style={{ marginTop: 12, color: (tokens.texto || '#26302B'), fontSize: 14, fontWeight: '600' }}>
                  No se encontraron simulaciones guardadas
                </Text>
                <Text style={{ marginTop: 4, color: (tokens.texto || '#26302B'), fontSize: 12, textAlign: 'center' }}>
                  Ajuste los filtros o use el botón "Guardar Simulación" en el simulador de crédito.
                </Text>
              </View>
            ) : (
              <>
              {!!avisoSimulaciones && <Text style={{ padding: 10, color: tokens.textoSuave }}>{avisoSimulaciones}</Text>}
              <ScrollView horizontal showsHorizontalScrollIndicator={true} style={styles.tableScroll} contentContainerStyle={styles.tableScrollContent}>
                <View style={styles.sheetTable}>
                  <View style={styles.sheetHeaderRow}>
                    <View style={[styles.sheetHeaderCell, { width: 110 }]}>
                      <Text style={styles.sheetHeaderText}>CÓDIGO</Text>
                    </View>
                    <View style={[styles.sheetHeaderCell, { width: 95 }]}>
                      <Text style={styles.sheetHeaderText}>FECHA</Text>
                    </View>
                    <View style={[styles.sheetHeaderCell, { width: 150 }]}>
                      <Text style={styles.sheetHeaderText}>PROYECTO</Text>
                    </View>
                    <View style={[styles.sheetHeaderCell, { width: 130 }]}>
                      <Text style={styles.sheetHeaderText}>ASESOR</Text>
                    </View>
                    <View style={[styles.sheetHeaderCell, { width: 110 }]}>
                      <Text style={styles.sheetHeaderText}>MZ / LOTE</Text>
                    </View>
                    <View style={[styles.sheetHeaderCell, { width: 110 }]}>
                      <Text style={styles.sheetHeaderText}>PRECIO LOTE</Text>
                    </View>
                    <View style={[styles.sheetHeaderCell, { width: 100 }]}>
                      <Text style={styles.sheetHeaderText}>CUOTA INIC.</Text>
                    </View>
                    <View style={[styles.sheetHeaderCell, { width: 100 }]}>
                      <Text style={styles.sheetHeaderText}>SALDO FIN.</Text>
                    </View>
                    <View style={[styles.sheetHeaderCell, { width: 75 }]}>
                      <Text style={styles.sheetHeaderText}>PLAZO</Text>
                    </View>
                    <View style={[styles.sheetHeaderCell, { width: 95 }]}>
                      <Text style={styles.sheetHeaderText}>FRECUENCIA</Text>
                    </View>
                    <View style={[styles.sheetHeaderCell, { width: 110 }]}>
                      <Text style={styles.sheetHeaderText}>CUOTA PERIÓD.</Text>
                    </View>
                    <View style={[styles.sheetHeaderCell, { width: 160 }]}>
                      <Text style={styles.sheetHeaderText}>ACCIONES</Text>
                    </View>
                  </View>

                  <ScrollView nestedScrollEnabled style={{ maxHeight: altoFilas }} showsVerticalScrollIndicator>
                  {filteredSimulaciones.map((sim, idx) => (
                    <View
                      key={sim.id}
                      style={[
                        styles.sheetRow,
                        idx % 2 === 1 && styles.sheetRowEven,
                      ]}
                    >
                      <View style={[styles.sheetCell, { width: 110 }]}>
                        <Text style={[styles.sheetCellText, { fontWeight: '700', color: (tokens.texto || '#26302B'), fontSize: 12 }]}>
                          {sim.codigo || `SIM-${String(sim.id).padStart(4, '0')}`}
                        </Text>
                      </View>
                      <View style={[styles.sheetCell, { width: 95 }]}>
                        <Text style={[styles.sheetCellText, { fontSize: 11.5, color: (tokens.texto || '#26302B') }]}>
                          {sim.fechaCreacion ? sim.fechaCreacion.substring(0, 10) : '-'}
                        </Text>
                      </View>
                      <View style={[styles.sheetCell, { width: 150 }]}>
                        <Text style={[styles.sheetCellText, { fontSize: 12, fontWeight: '600' }]} numberOfLines={1}>
                          {sim.proyectoTitulo || '-'}
                        </Text>
                      </View>
                      <View style={[styles.sheetCell, { width: 130 }]}>
                        <Text style={[styles.sheetCellText, { fontSize: 11.5 }]} numberOfLines={1}>
                          {sim.asesorNombre || '-'}
                        </Text>
                      </View>
                      <View style={[styles.sheetCell, { width: 110 }]}>
                        <Text style={[styles.sheetCellText, { fontSize: 12 }]}>
                          {[sim.manzana, sim.loteNumero].filter(Boolean).join(' · ') || '-'}
                        </Text>
                      </View>
                      <View style={[styles.sheetCell, { width: 110 }]}>
                        <Text style={[styles.sheetCellText, styles.textRightAlign, { fontWeight: '600' }]}>
                          S/ {formatMoney(sim.precioLote)}
                        </Text>
                      </View>
                      <View style={[styles.sheetCell, { width: 100 }]}>
                        <Text style={[styles.sheetCellText, styles.textRightAlign, { color: (tokens.texto || '#26302B') }]}>
                          S/ {formatMoney(sim.cuotaInicial)}
                        </Text>
                      </View>
                      <View style={[styles.sheetCell, { width: 100 }]}>
                        <Text style={[styles.sheetCellText, styles.textRightAlign, { color: (tokens.texto || '#26302B') }]}>
                          S/ {formatMoney(sim.saldoFinanciar)}
                        </Text>
                      </View>
                      <View style={[styles.sheetCell, { width: 75 }]}>
                        <Text style={[styles.sheetCellText, styles.textCenterAlign]}>
                          {sim.numeroMeses} m
                        </Text>
                      </View>
                      <View style={[styles.sheetCell, { width: 95 }]}>
                        <Text style={[styles.sheetCellText, styles.textCenterAlign, { textTransform: 'capitalize', fontSize: 11.5 }]}>
                          {sim.frecuenciaPago}
                        </Text>
                      </View>
                      <View style={[styles.sheetCell, { width: 110 }]}>
                        <Text style={[styles.sheetCellText, styles.textRightAlign, { fontWeight: '700', color: (tokens.texto || '#26302B') }]}>
                          S/ {formatMoney(sim.cuotaPeriodica)}
                        </Text>
                      </View>
                      <View style={[styles.sheetCell, { width: 160, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }]}>
                        <TouchableOpacity
                          accessibilityRole="button"
                          accessibilityLabel={`Cargar simulación ${sim.codigo || ''}`}
                          style={styles.actionBtnVer}
                          onPress={() => handleCargarSimulacion(sim)}
                          activeOpacity={0.8}
                        >
                          <Eye size={18} color="#FFFFFF" />
                        </TouchableOpacity>

                        <TouchableOpacity
                          accessibilityRole="button"
                          accessibilityLabel={`Llevar a venta simulación ${sim.codigo || ''}`}
                          style={styles.actionBtnVenta}
                          onPress={() => handleLlevarAVenta(sim)}
                          activeOpacity={0.8}
                        >
                          <ShoppingCart size={18} color="#FFFFFF" />
                        </TouchableOpacity>

                        <TouchableOpacity
                          accessibilityRole="button"
                          accessibilityLabel={`Opciones de ${sim.codigo || 'simulación'}`}
                          style={styles.rowMenuButton}
                          onPress={() => setSimulacionAcciones(sim)}
                          activeOpacity={0.8}
                        >
                          <Text style={styles.rowMenuText}>⋯</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  ))}
                  </ScrollView>
                </View>
              </ScrollView>
              </>
            )}
          </View>
        </View>
      ) : (
        <View style={styles.scrollContent}>
          {/* Banner de Resumen KPI - Paleta Azul */}
          <View style={styles.kpiRow}>
            <View style={[styles.kpiCard, compacto && styles.kpiMobile]}>
              <View style={[styles.kpiIconBox, { backgroundColor: (tokens.superficie || '#FFFFFF') }]}>
                <DollarSign size={20} color={(tokens.texto || '#26302B')} />
              </View>
              <View>
                <Text style={styles.kpiLabel}>Total Venta (Lote)</Text>
                <Text style={styles.kpiValue}>S/ {formatMoney(pTotalNum)}</Text>
              </View>
            </View>

            <View style={[styles.kpiCard, compacto && styles.kpiMobile]}>
              <View style={[styles.kpiIconBox, { backgroundColor: (tokens.superficie || '#FFFFFF') }]}>
                <Wallet size={20} color={(tokens.texto || '#26302B')} />
              </View>
              <View>
                <Text style={styles.kpiLabel}>Cuota Inicial</Text>
                <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.65} style={[styles.kpiValue, { color: (tokens.texto || '#26302B') }]}>S/ {formatMoney(cInicialNum)}</Text>
              </View>
            </View>

            <View style={[styles.kpiCard, compacto && styles.kpiMobile]}>
              <View style={[styles.kpiIconBox, { backgroundColor: (tokens.superficie || '#FFFFFF') }]}>
                <Receipt size={20} color={(tokens.texto || '#26302B')} />
              </View>
              <View>
                <Text style={styles.kpiLabel}>Saldo Financiado</Text>
                <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.65} style={[styles.kpiValue, { color: (tokens.texto || '#26302B') }]}>S/ {formatMoney(saldoFinanciarNum)}</Text>
              </View>
            </View>

            <View style={[styles.kpiCard, compacto && styles.kpiMobile]}>
              <View style={[styles.kpiIconBox, { backgroundColor: (tokens.superficie || '#FFFFFF') }]}>
                <TrendingUp size={20} color={(tokens.texto || '#26302B')} />
              </View>
              <View>
                <Text style={styles.kpiLabel}>
                  Cuota {frecuenciaPago === 'mensual' ? 'Mensual' : frecuenciaPago === 'trimestral' ? 'Trimestral' : 'Semestral'}
                </Text>
                <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.65} style={[styles.kpiValue, { color: (tokens.texto || '#26302B') }]}>
                  S/ {formatMoney(Number(String(cuotaPeriodica).replace(/,/g, '')) || 0)}
                </Text>
              </View>
            </View>
          </View>

          <View style={styles.toolbar}>
            <TouchableOpacity
              style={[
                styles.headerActionBtn,
                {
                  backgroundColor: tokens.primario,
                  borderColor: tokens.primario,
                  shadowColor: tokens.primario,
                  shadowOffset: { width: 0, height: 2 },
                  shadowOpacity: 0.25,
                  shadowRadius: 4,
                  elevation: 2,
                },
              ]}
              onPress={() => setModalParametros(true)}
              activeOpacity={0.8}
            >
              <Sliders size={16} color={tokens.textoSobrePrimario} />
              <Text style={[styles.headerActionText, { color: tokens.textoSobrePrimario, fontWeight: '700' }]}>
                {t('simuladorCredito.btnSelectProjectLot', 'Seleccionar proyecto y lote')}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.headerActionBtn} onPress={handleGenerarCronograma} activeOpacity={0.8}>
              <Play size={16} color={tokens.texto} />
              <Text style={styles.headerActionText}>Generar reporte</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.headerActionBtn} onPress={handleLimpiar} activeOpacity={0.8}>
              <RotateCcw size={16} color={tokens.texto} />
              <Text style={styles.headerActionText}>Limpiar</Text>
            </TouchableOpacity>
          </View>
          {/* ======================================================== */}
          {/* TABLA DE AMORTIZACIÓN EN PALETA DE COLOR AZUL           */}
          {/* ======================================================== */}
          <View style={[styles.tableSection, styles.simulatorTableSection]}>
            <View style={styles.tableHeaderSection}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <FileSpreadsheet size={20} color={(tokens.texto || '#26302B')} />
                <Text style={styles.tableSectionTitle}>
                  {t('simuladorCredito.tableTitle', 'Tabla de Amortización del Crédito')}
                </Text>
              </View>
              <View style={styles.badgeQuotas}>
                <Text style={styles.badgeQuotasText}>
                  {cronograma.length > 0
                    ? `${cronograma.length} filas (Cuota 0 inicial + ${cronograma.length - 1} cuotas)`
                    : ''}
                </Text>
              </View>
            </View>

            {/* Contenedor con scroll horizontal para soporte perfecto en móvil y desktop */}
            <ScrollView horizontal showsHorizontalScrollIndicator={true} style={[styles.tableScroll, styles.simulatorTableScroll]} contentContainerStyle={styles.tableScrollContent}>
              <View style={[styles.sheetTable, styles.simulatorSheetTable]}>
                {/* Encabezado en Paleta Azul (#1E40AF) */}
                <View style={styles.sheetHeaderRow}>
                  <View style={[styles.sheetHeaderCell, styles.colFecha]}>
                    <Text style={styles.sheetHeaderText}>
                      {t('simuladorCredito.colFecha', 'Fecha de\nvencimiento\n(dd/mm/yy)')}
                    </Text>
                  </View>
                  <View style={[styles.sheetHeaderCell, styles.colNumCuota]}>
                    <Text style={styles.sheetHeaderText}>
                      {t('simuladorCredito.colNumCuota', 'Num. de\ncuota')}
                    </Text>
                  </View>
                  <View style={[styles.sheetHeaderCell, styles.colSaldo]}>
                    <Text style={styles.sheetHeaderText}>
                      {t('simuladorCredito.colSaldo', 'Saldo inicial\ndel capital')}
                    </Text>
                  </View>
                  <View style={[styles.sheetHeaderCell, styles.colCuota]}>
                    <Text style={styles.sheetHeaderText}>
                      {t('simuladorCredito.colCuota', 'Cuota')}
                    </Text>
                  </View>
                  <View style={[styles.sheetHeaderCell, styles.colIntereses]}>
                    <Text style={styles.sheetHeaderText}>
                      {t('simuladorCredito.colIntereses', 'Intereses')}
                    </Text>
                  </View>
                  <View style={[styles.sheetHeaderCell, styles.colAmortizacion, { borderRightWidth: 1.5 }]}>
                    <Text style={styles.sheetHeaderText}>
                      {t('simuladorCredito.colAmortizacion', 'Amortización\ndel capital')}
                    </Text>
                  </View>
                </View>

                {/* Filas del cronograma en paleta azul con scroll interno para más de 6 filas */}
                <ScrollView
                  style={{ maxHeight: altoFilasSimulador, flexGrow: 0, flexShrink: 0 }}
                  nestedScrollEnabled={true}
                  showsVerticalScrollIndicator={true}
                >
                  {cronograma.map((item, index) => {
                    const isZero = item.numCuota === 0;
                    return (
                      <View
                        key={item.numCuota}
                        style={[
                          styles.sheetRow,
                          isZero ? styles.sheetRowZero : index % 2 === 0 ? styles.sheetRowEven : styles.sheetRowOdd,
                        ]}
                      >
                        {/* Fecha de vencimiento en formato dd/mm/yy */}
                        <View style={[styles.sheetCell, styles.colFecha]}>
                          <Text
                            style={[
                              styles.sheetCellText,
                              styles.textCenterAlign,
                              isZero && { fontWeight: '800', color: (tokens.texto || '#26302B') },
                            ]}
                          >
                            {item.fechaVencimiento}
                          </Text>
                        </View>

                        {/* Num. de cuota */}
                        <View style={[styles.sheetCell, styles.colNumCuota]}>
                          <Text
                            style={[
                              styles.sheetCellText,
                              styles.textCenterAlign,
                              { fontWeight: '800', color: isZero ? (tokens.texto || '#26302B') : (tokens.texto || '#26302B') },
                            ]}
                          >
                            {item.numCuota}
                          </Text>
                        </View>

                        {/* Saldo inicial del capital: en cuota 0 muestra Total de la Venta */}
                        <View style={[styles.sheetCell, styles.colSaldo]}>
                          <Text
                            style={[
                              styles.sheetCellText,
                              styles.textRightAlign,
                              isZero && { fontWeight: '800', color: (tokens.texto || '#26302B') },
                            ]}
                          >
                            {formatMoney(item.saldoInicial)}
                          </Text>
                        </View>

                        {/* Cuota: en cuota 0 muestra Cuota Inicial */}
                        <View style={[styles.sheetCell, styles.colCuota]}>
                          <Text
                            style={[
                              styles.sheetCellText,
                              styles.textRightAlign,
                              { fontWeight: '800', color: isZero ? (tokens.texto || '#26302B') : (tokens.texto || '#26302B') },
                            ]}
                          >
                            {formatMoney(item.cuota)}
                          </Text>
                        </View>

                        {/* Intereses */}
                        <View style={[styles.sheetCell, styles.colIntereses]}>
                          <Text style={[styles.sheetCellText, styles.textRightAlign]}>
                            {isZero ? '-' : formatMoney(item.interes)}
                          </Text>
                        </View>

                        {/* Amortizacion del capital: en cuota 0 muestra Cuota Inicial amortizada */}
                        <View style={[styles.sheetCell, styles.colAmortizacion, { borderRightWidth: 1.5 }]}>
                          <Text
                            style={[
                              styles.sheetCellText,
                              styles.textRightAlign,
                              isZero && { fontWeight: '700', color: (tokens.texto || '#26302B') },
                            ]}
                          >
                            {formatMoney(item.amortizacion)}
                          </Text>
                        </View>
                      </View>
                    );
                  })}
                </ScrollView>

                {/* Fila de Totales en Paleta Azul */}
                {generado && (
                  <View style={styles.sheetFooterRow}>
                    <View style={[styles.sheetCell, styles.colFecha, styles.sheetFooterCell]}>
                      <Text style={[styles.sheetFooterText, styles.textCenterAlign]}>
                        {t('simuladorCredito.totales', 'TOTALES')}
                      </Text>
                    </View>
                    <View style={[styles.sheetCell, styles.colNumCuota, styles.sheetFooterCell]}>
                      <Text style={[styles.sheetFooterText, styles.textCenterAlign]}>-</Text>
                    </View>
                    <View style={[styles.sheetCell, styles.colSaldo, styles.sheetFooterCell]}>
                      <Text style={[styles.sheetFooterText, styles.textRightAlign]}>-</Text>
                    </View>
                    <View style={[styles.sheetCell, styles.colCuota, styles.sheetFooterCell]}>
                      <Text style={[styles.sheetFooterText, styles.textRightAlign]}>
                        S/ {formatMoney(totalCuotas)}
                      </Text>
                    </View>
                    <View style={[styles.sheetCell, styles.colIntereses, styles.sheetFooterCell]}>
                      <Text style={[styles.sheetFooterText, styles.textRightAlign]}>
                        S/ {formatMoney(totalIntereses)}
                      </Text>
                    </View>
                    <View style={[styles.sheetCell, styles.colAmortizacion, styles.sheetFooterCell, { borderRightWidth: 1.5 }]}>
                      <Text style={[styles.sheetFooterText, styles.textRightAlign]}>
                        S/ {formatMoney(totalAmortizacion)}
                      </Text>
                    </View>
                  </View>
                )}
              </View>
            </ScrollView>
          </View>
        </View>
      )}
    </View>
  );
};

export default SimuladorCreditoScreen;

const createStyles = (tokens: ReturnType<typeof useTheme>['theme']['tokens']) => StyleSheet.create({
  toolbar: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, alignItems: 'center', flexShrink: 0 },
  kpiMobile: { flexBasis: '47%', minHeight: 62, padding: 10 },
  modalTabs: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, padding: 12 },
  modalFormContent: { padding: 12, gap: 12 },
  closeButton: { width: 40, height: 40, flexShrink: 0, alignItems: 'center', justifyContent: 'center', borderRadius: 20 },
  rowMenuButton: { width: 36, height: 36, justifyContent: 'center', alignItems: 'center', borderRadius: 8, borderWidth: 1, borderColor: tokens.borde },
  rowMenuText: { fontSize: 18, fontWeight: '700', color: tokens.texto },
  actionBtnVer: {
    width: 36,
    height: 36,
    backgroundColor: '#1D4ED8',
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionBtnVenta: {
    width: 36,
    height: 36,
    backgroundColor: '#15803D',
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  container: {
    flex: 1, width: '100%', minHeight: 0, overflow: 'hidden', backgroundColor: (tokens.superficie || '#FFFFFF'),
  },
  header: {
    flexShrink: 0, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: tokens.borde,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 999,
    backgroundColor: (tokens.superficie || '#FFFFFF'),
    borderWidth: 1,
    borderColor: (tokens.borde || '#DDE3DF'),
    marginRight: 10,
  },
  backBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: (tokens.texto || '#26302B'),
  },
  headerTitleBox: {
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: (tokens.texto || '#26302B'),
  },
  headerActions: {
    flexWrap: 'wrap', flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  headerActionBtn: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 6,
    paddingHorizontal: 16,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: (tokens.borde || '#DDE3DF'),
    backgroundColor: (tokens.superficie || '#FFFFFF'),
  },
  headerActionText: {
    color: tokens.texto,
    fontSize: 12,
    fontWeight: '600',
  },
  topTabBar: {
    flexDirection: 'row',
    alignItems: 'stretch',
    backgroundColor: (tokens.superficie || '#FFFFFF'),
    borderBottomWidth: 1,
    borderBottomColor: (tokens.borde || '#DDE3DF'),
    paddingHorizontal: 16,
    gap: 8,
  },
  topTabBtn: {
    flex: 1, minWidth: 0, justifyContent: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  topTabBtnActive: {
    borderBottomColor: (tokens.borde || '#DDE3DF'),
    backgroundColor: (tokens.superficie || '#FFFFFF'),
  },
  topTabBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: (tokens.texto || '#26302B'),
  },
  topTabBtnTextActive: {
    color: (tokens.texto || '#26302B'),
    fontWeight: '700',
  },
  tabBadge: {
    backgroundColor: (tokens.superficie || '#FFFFFF'),
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  tabBadgeActive: {
    backgroundColor: (tokens.superficie || '#FFFFFF'),
  },
  tabBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: (tokens.texto || '#26302B'),
  },
  tabBadgeTextActive: {
    color: (tokens.texto || '#26302B'),
  },
  toastBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#293D35',
    paddingVertical: 10,
    paddingHorizontal: 16,
  },
  toastText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
  },
  scrollContent: {
    flex: 1, minHeight: 0, padding: 16, gap: 12, overflow: 'hidden',
  },
  kpiRow: {
    flexDirection: 'row', flexWrap: 'wrap', gap: 12, flexShrink: 0, alignItems: 'stretch',
  },
  kpiCard: {
    flex: 1, minWidth: 0, minHeight: 72, borderWidth: 1, borderColor: tokens.borde, borderRadius: 12, paddingVertical: 12, paddingHorizontal: 16, justifyContent: 'center',
  },
  kpiIconBox: {
    display: 'none',
  },
  kpiLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: (tokens.texto || '#26302B'),
    marginBottom: 2,
  },
  kpiValue: {
    fontSize: 15,
    fontWeight: '700',
    color: (tokens.texto || '#26302B'),
    fontVariant: ['tabular-nums'],
  },
  formCard: {
    backgroundColor: tokens.superficie, padding: 12, gap: 10,
  },
  formCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: (tokens.borde || '#DDE3DF'),
    paddingBottom: 10,
  },
  formCardTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: (tokens.texto || '#26302B'),
  },
  formGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  inputCol: {
    flexGrow: 1, flexBasis: '46%', minWidth: 0, minHeight: 80,
  },
  inputLabelBox: {
    height: 30,
    justifyContent: 'flex-end',
    marginBottom: 6,
  },
  inputLabel: {
    fontSize: 11.5,
    fontWeight: '600',
    color: (tokens.texto || '#26302B'),
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 42,
    borderWidth: 1,
    borderColor: (tokens.borde || '#DDE3DF'),
    borderRadius: 12,
    paddingHorizontal: 12,
    backgroundColor: (tokens.superficie || '#FFFFFF'),
    gap: 8,
  },
  textInput: {
    flex: 1,
    fontSize: 13,
    color: (tokens.texto || '#26302B'),
    outlineStyle: 'none' as any,
  },
  calendarIconBtn: {
    padding: 6,
    borderRadius: 999,
    backgroundColor: (tokens.superficie || '#FFFFFF'),
    justifyContent: 'center',
    alignItems: 'center',
  },
  frequencySection: {
    backgroundColor: (tokens.superficie || '#FFFFFF'),
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: (tokens.borde || '#DDE3DF'),
    marginTop: 8,
    marginBottom: 12,
  },
  frequencyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  frequencyTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: (tokens.texto || '#26302B'),
  },
  frequencyButtonsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  frequencyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: (tokens.superficie || '#FFFFFF'),
    borderWidth: 1,
    borderColor: (tokens.borde || '#DDE3DF'),
  },
  frequencyBtnActive: {
    backgroundColor: '#293D35',
    borderColor: (tokens.borde || '#DDE3DF'),
  },
  frequencyBtnText: {
    fontSize: 12,
    fontWeight: '500',
    color: (tokens.texto || '#26302B'),
  },
  frequencyBtnTextActive: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
  frequencyBadgeRow: {
    marginTop: 8,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: (tokens.borde || '#DDE3DF'),
  },
  frequencyBadgeText: {
    fontSize: 11.5,
    color: (tokens.texto || '#26302B'),
  },
  quickMonthsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 4,
    marginBottom: 16,
  },
  quickMonthsLabel: {
    fontSize: 11.5,
    fontWeight: '600',
    color: (tokens.texto || '#26302B'),
    marginRight: 4,
  },
  quickMonthPill: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: (tokens.superficie || '#FFFFFF'),
    borderWidth: 1,
    borderColor: (tokens.borde || '#DDE3DF'),
  },
  quickMonthPillActive: {
    backgroundColor: '#293D35',
    borderColor: (tokens.borde || '#DDE3DF'),
  },
  quickMonthText: {
    fontSize: 11.5,
    fontWeight: '500',
    color: (tokens.texto || '#26302B'),
  },
  quickMonthTextActive: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
  actionButtonsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    marginTop: 6,
  },
  btnGenerar: {
    flex: 1,
    minWidth: 150,
    height: 42,
    backgroundColor: '#293D35',
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
    gap: 6,
  },
  btnGenerarText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: 0.2,
  },
  btnGuardar: {
    flex: 1,
    minWidth: 150,
    height: 42,
    backgroundColor: '#293D35',
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
    gap: 6,
  },
  btnGuardarText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: 0.2,
  },
  btnVerListado: {
    flex: 1,
    minWidth: 140,
    height: 42,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: (tokens.borde || '#DDE3DF'),
    backgroundColor: (tokens.superficie || '#FFFFFF'),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  btnVerListadoText: {
    fontSize: 12,
    fontWeight: '600',
    color: (tokens.texto || '#26302B'),
  },
  btnLimpiar: {
    flex: 1,
    minWidth: 100,
    height: 42,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: (tokens.borde || '#DDE3DF'),
    backgroundColor: (tokens.superficie || '#FFFFFF'),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  btnLimpiarText: {
    fontSize: 12,
    fontWeight: '600',
    color: (tokens.texto || '#26302B'),
  },
  btnRecargarSimulaciones: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginLeft: 'auto',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: (tokens.superficie || '#FFFFFF'),
    borderWidth: 1,
    borderColor: (tokens.borde || '#DDE3DF'),
  },
  btnRecargarSimulacionesText: {
    fontSize: 12,
    fontWeight: '600',
    color: (tokens.texto || '#26302B'),
  },
  filterGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 12,
  },
  filterCol: {
    flexGrow: 1, flexBasis: '46%', minWidth: 0, minHeight: 80,
  },
  filterLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: (tokens.texto || '#26302B'),
    marginBottom: 4,
  },
  btnClearFilters: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-end',
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  btnClearFiltersText: {
    fontSize: 12,
    fontWeight: '600',
    color: (tokens.texto || '#26302B'),
  },
  btnNuevaSimulacion: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#293D35',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
  },
  btnNuevaSimulacionText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
  },
  actionBtnLoad: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#293D35',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  actionBtnLoadText: {
    color: '#FFFFFF',
    fontSize: 11.5,
    fontWeight: '600',
  },
  actionBtnDelete: {
    padding: 6,
    borderRadius: 999,
    backgroundColor: (tokens.superficie || '#FFFFFF'),
    justifyContent: 'center',
    alignItems: 'center',
  },
  tableSection: {
    flex: 1, minHeight: 0, overflow: 'hidden', padding: 14, borderWidth: 1, borderColor: tokens.borde, borderRadius: 12, backgroundColor: tokens.superficie,
  },
  simulatorTableSection: {
    flexGrow: 0,
    flexShrink: 0,
    flexBasis: 'auto',
  },
  tableHeaderSection: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
    flexWrap: 'wrap',
    gap: 8,
  },
  tableSectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: (tokens.texto || '#26302B'),
  },
  badgeQuotas: {
    backgroundColor: (tokens.superficie || '#FFFFFF'),
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: (tokens.borde || '#DDE3DF'),
  },
  badgeQuotasText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: (tokens.texto || '#26302B'),
  },
  tableScroll: {
    flexShrink: 1, minHeight: 0, width: '100%',
  },
  simulatorTableScroll: {
    flexGrow: 0,
    flexShrink: 0,
  },
  // Permite que la tabla ocupe todo el ancho disponible (sin hueco a la derecha)
  tableScrollContent: {
    flexGrow: 1,
  },

  /* TABLA MINIMALISTA ENTERPRISE */
  sheetTable: {
    flexGrow: 1,
    borderWidth: 1,
    borderColor: (tokens.borde || '#DDE3DF'),
    borderRadius: 12,
    overflow: 'hidden',
    minWidth: 840,
  },
  simulatorSheetTable: {
    flexGrow: 0,
    width: '100%',
  },
  sheetHeaderRow: {
    flexDirection: 'row',
    backgroundColor: (tokens.superficie || '#FFFFFF'),
    borderBottomWidth: 1,
    borderBottomColor: (tokens.borde || '#DDE3DF'),
  },
  sheetHeaderCell: {
    paddingVertical: 12,
    paddingHorizontal: 8,
    justifyContent: 'center',
    alignItems: 'center',
    borderRightWidth: 1,
    borderRightColor: (tokens.borde || '#DDE3DF'),
  },
  sheetHeaderText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: (tokens.texto || '#26302B'),
    textAlign: 'center',
    lineHeight: 16,
    letterSpacing: 0.3,
  },
  sheetRow: {
    minHeight: 52,
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: (tokens.borde || '#DDE3DF'),
  },
  sheetRowZero: {
    backgroundColor: (tokens.superficie || '#FFFFFF'),
  },
  sheetRowEven: {
    backgroundColor: (tokens.superficie || '#FFFFFF'),
  },
  sheetRowOdd: {
    backgroundColor: (tokens.superficie || '#FFFFFF'),
  },
  sheetCell: {
    paddingVertical: 8,
    paddingHorizontal: 10,
    justifyContent: 'center',
    borderRightWidth: 1,
    borderRightColor: (tokens.borde || '#DDE3DF'),
  },
  sheetCellText: {
    fontSize: 13,
    color: (tokens.texto || '#26302B'),
    fontFamily: Platform.OS === 'web' ? 'Consolas, monospace' : 'monospace',
    fontVariant: ['tabular-nums'],
  },
  textRightAlign: {
    textAlign: 'right',
  },
  textCenterAlign: {
    textAlign: 'center',
  },
  sheetFooterRow: {
    flexDirection: 'row',
    backgroundColor: (tokens.superficieSuave || tokens.superficie || '#FFFFFF'),
    borderTopWidth: 2,
    borderTopColor: (tokens.borde || '#DDE3DF'),
  },
  sheetFooterCell: {
    paddingVertical: 8,
    paddingHorizontal: 10,
    justifyContent: 'center',
    borderRightWidth: 1,
    borderRightColor: (tokens.borde || '#DDE3DF'),
  },
  sheetFooterText: {
    fontSize: 13,
    fontWeight: '700',
    color: (tokens.texto || '#26302B'),
    fontFamily: Platform.OS === 'web' ? 'Consolas, monospace' : 'monospace',
    fontVariant: ['tabular-nums'],
  },

  // Anchos de columnas: flexibles (se reparten el ancho) con un mínimo para no aplastarse.
  // El encabezado, las filas y los totales comparten estos estilos, por lo que siempre quedan alineados.
  colFecha: {
    flex: 1.2, minWidth: 130,
  },
  colNumCuota: {
    flex: 0.8, minWidth: 90,
  },
  colSaldo: {
    flex: 1.3, minWidth: 140,
  },
  colCuota: {
    flex: 1, minWidth: 110,
  },
  colIntereses: {
    flex: 1, minWidth: 110,
  },
  colAmortizacion: {
    flex: 1.3, minWidth: 140,
  },

  /* ESTILOS DEL DATEPICKER FLOTANTE */
  modalBackdrop: {
    flex: 1,
    backgroundColor: Colors.overlay,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  datePickerContainer: {
    width: '100%', maxWidth: 360, maxHeight: '92%',
    backgroundColor: (tokens.superficie || '#FFFFFF'),
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: (tokens.borde || '#DDE3DF'),
  },
  pickerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: (tokens.superficie || '#FFFFFF'),
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: (tokens.borde || '#DDE3DF'),
  },
  pickerNavBtn: {
    padding: 6,
    borderRadius: 999,
    backgroundColor: (tokens.superficie || '#FFFFFF'),
    borderWidth: 1,
    borderColor: (tokens.borde || '#DDE3DF'),
  },
  pickerMonthYearText: {
    fontSize: 14,
    fontWeight: '700',
    color: (tokens.texto || '#26302B'),
  },
  weekDaysRow: {
    flexDirection: 'row',
    backgroundColor: (tokens.superficie || '#FFFFFF'),
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: (tokens.borde || '#DDE3DF'),
  },
  weekDayText: {
    flex: 1,
    textAlign: 'center',
    fontSize: 11.5,
    fontWeight: '600',
    color: (tokens.texto || '#26302B'),
  },
  daysGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    padding: 8,
  },
  emptyDayCell: {
    width: `${100 / 7}%`,
    height: 38,
  },
  dayCell: {
    width: `${100 / 7}%`,
    height: 38,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 19,
  },
  dayCellSelected: {
    backgroundColor: '#293D35',
  },
  dayCellText: {
    fontSize: 13,
    fontWeight: '500',
    color: (tokens.texto || '#26302B'),
  },
  dayCellTextSelected: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  pickerFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: (tokens.borde || '#DDE3DF'),
    backgroundColor: (tokens.superficie || '#FFFFFF'),
  },
  pickerQuickBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: (tokens.superficie || '#FFFFFF'),
    borderWidth: 1,
    borderColor: (tokens.borde || '#DDE3DF'),
  },
  pickerQuickBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: (tokens.texto || '#26302B'),
  },
  pickerCloseBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: (tokens.superficie || '#FFFFFF'),
    borderWidth: 1,
    borderColor: (tokens.borde || '#DDE3DF'),
  },
  pickerCloseBtnText: {
    fontSize: 12,
    fontWeight: '500',
    color: (tokens.texto || '#26302B'),
  },

  /* ESTILOS DEL MODAL DE CONFIGURACIÓN DE SEPARADORES */
  configModalContainer: {
    maxHeight: '92%',
    width: '100%',
    maxWidth: 520,
    backgroundColor: (tokens.superficie || '#FFFFFF'),
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: (tokens.borde || '#DDE3DF'),
  },
  configModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: (tokens.superficie || '#FFFFFF'),
    borderBottomWidth: 1,
    borderBottomColor: (tokens.borde || '#DDE3DF'),
    paddingHorizontal: 18,
    paddingVertical: 14,
  },
  configModalTitle: {
    flexShrink: 1,
    fontSize: 15,
    fontWeight: '700',
    color: (tokens.texto || '#26302B'),
  },
  configModalBody: {
    padding: 18,
    gap: 14,
  },
  configSectionDesc: {
    fontSize: 13,
    color: (tokens.texto || '#26302B'),
    lineHeight: 18,
  },
  presetsRow: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
  },
  presetBtn: {
    flex: 1,
    minWidth: 140,
    padding: 10,
    borderRadius: 12,
    backgroundColor: (tokens.superficie || '#FFFFFF'),
    borderWidth: 1,
    borderColor: (tokens.borde || '#DDE3DF'),
    alignItems: 'center',
  },
  presetBtnActive: {
    backgroundColor: (tokens.superficie || '#FFFFFF'),
    borderColor: (tokens.borde || '#DDE3DF'),
  },
  presetBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: (tokens.texto || '#26302B'),
    fontFamily: Platform.OS === 'web' ? 'Consolas, monospace' : 'monospace',
  },
  presetBtnTextActive: {
    color: (tokens.texto || '#26302B'),
  },
  presetBtnSub: {
    fontSize: 10,
    color: (tokens.texto || '#26302B'),
    marginTop: 4,
    textAlign: 'center',
  },
  customSepGrid: {
    flexDirection: 'row',
    gap: 10,
  },
  customSepCol: {
    flex: 1,
  },
  customSepLabel: {
    fontSize: 11.5,
    fontWeight: '600',
    color: (tokens.texto || '#26302B'),
    marginBottom: 4,
  },
  customSepInput: {
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: (tokens.borde || '#DDE3DF'),
    backgroundColor: (tokens.superficie || '#FFFFFF'),
    textAlign: 'center',
    fontSize: 16,
    fontWeight: '700',
    color: (tokens.texto || '#26302B'),
    fontFamily: Platform.OS === 'web' ? 'Consolas, monospace' : 'monospace',
    outlineStyle: 'none' as any,
  },
  customSepHint: {
    fontSize: 10,
    color: (tokens.texto || '#26302B'),
    marginTop: 3,
    textAlign: 'center',
  },
  previewBox: {
    backgroundColor: (tokens.superficie || '#FFFFFF'),
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: (tokens.borde || '#DDE3DF'),
    alignItems: 'center',
  },
  previewBoxTitle: {
    fontSize: 11,
    fontWeight: '600',
    color: (tokens.texto || '#26302B'),
    textTransform: 'uppercase',
  },
  previewBoxValue: {
    fontSize: 20,
    fontWeight: '700',
    color: (tokens.texto || '#26302B'),
    fontFamily: Platform.OS === 'web' ? 'Consolas, monospace' : 'monospace',
    marginVertical: 4,
    fontVariant: ['tabular-nums'],
  },
  previewBoxSub: {
    fontSize: 11.5,
    color: (tokens.texto || '#26302B'),
  },
  configModalFooter: {
    flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'flex-end',
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: (tokens.borde || '#DDE3DF'),
    backgroundColor: (tokens.superficie || '#FFFFFF'),
    alignItems: 'flex-start',
  },
  configModalApplyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#293D35',
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 999,
  },
  configModalApplyBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#FFFFFF',
  },
});