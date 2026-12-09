import { VentanaModal } from '../components/ui/VentanaModal';
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Platform,
  Alert,
  useWindowDimensions,
  ActivityIndicator,
  TextInput,
} from 'react-native';
import {
  Receipt,
  Edit3,
  Trash2,
  Search,
  CheckCircle2,
  FileText,
  X,
  Printer,
  UserCheck,
  Plus,
  Copy,
  FolderOpen,
  Download,
  Check,
  Lock,
  Unlock,
  KeyRound,
  ShieldAlert,
  Eye,
  EyeOff,
  Calendar,
  ChevronDown,
} from 'lucide-react-native';
import { Colors } from '../constants/Colors';
import { Fonts } from '../constants/Typography';
import { printElementById, PRINT_STYLES } from '../utils/print';
import {
  Button,
  Input,
  MoneyInput,
  DateInput,
  Select,
  AppModal,
  Toast,
  EmptyState,
  ModalRangoFechas,
  ModalSelectorVista,
  } from '../components/ui';
import api from '../services/api';
import { useTheme } from '../services/themeService';
import { getUserSession } from '../services/sessionStorage';
import { esUsuarioOwner } from '../services/permisosService';
import {
  PlanillaComision,
  RegistrarPlanillaComisionDto,
  PlanillaComisionResumen,
  Proyecto,
  Asesor,
  Manzana,
  Lote,
  TramoComision,
  Pago,
} from '../types';
import {
  formatCurrency,
  formatDate,
  formatDateShort,
  todayLimaShort,
  todayLima,
} from '../utils/format';
import { SCREENS } from '../constants/Screens';

export interface PlanillaComisionScreenProps {
  onBack?: () => void;
  onNavigate?: (screenName: string, params?: any) => void;
  routeParams?: any;
}

const METODOS_PAGO = [
  { label: 'Transferencia Bancaria', value: 'Transferencia' },
  { label: 'Efectivo en Caja', value: 'Efectivo' },
  { label: 'Depósito en Cuenta', value: 'Depósito Bancario' },
  { label: 'Cheque de Gerencia', value: 'Cheque' },
  { label: 'Yape / Plin', value: 'Yape' },
];

const ESTADOS_COMISION = [
  { label: 'Pagado', value: 'Pagado' },
  { label: 'Pendiente', value: 'Pendiente' },
  { label: 'Anulado', value: 'Anulado' },
];

export interface ExcelComisionRow {
  id: string;
  proyectoId: string;
  asesorId: string;
  manzanaNombre: string;
  numeroLote: string;
  montoLote: string;
  montoLoteNum: number;
  montoInicial: string;
  montoInicialNum: number;
  porcentaje: string;
  porcentajeNum: number;
  montoComision: string; // Subtotal
  montoComisionNum: number; // Subtotal
  fechaVenta: string;
  fechaPago: string;
  metodoPago: string;
  estado: string;
  observaciones?: string;
}

export interface PlanillaCierreGrupo {
  fechaCierreStr: string;
  rawDate: string;
  items: PlanillaComision[];
  proyectosNombres: string[];
  asesoresNombres: string[];
  totalVentas: number;
  totalComisiones: number;
  totalRegistros: number;
  estadoGeneral: string;
}

export interface NormalizedComisionItem {
  index: number;
  proyecto: string;
  asesor: string;
  manzana: string;
  lote: string;
  montoLote: number;
  montoInicial: number;
  porcentaje: number;
  montoComision: number; // Subtotal
  fechaVenta: string;
  fechaPago: string;
  metodoPago: string;
  estado: string;
}

const parseDateToIso = (dStr: string) => {
  const parts = (dStr || '').trim().split(/[-/]/);
  if (parts.length === 3) {
    if (parts[0].length === 4) return new Date(`${parts[0]}-${parts[1]}-${parts[2]}`).toISOString();
    let y = parseInt(parts[2], 10);
    if (y < 100) y = y < 50 ? 2000 + y : 1900 + y;
    const m = parts[1].padStart(2, '0');
    const d = parts[0].padStart(2, '0');
    return new Date(`${y}-${m}-${d}T12:00:00Z`).toISOString();
  }
  return new Date().toISOString();
};

const parseDateToTime = (dStr?: string): number => {
  if (!dStr) return 0;
  const clean = dStr.trim();
  if (!clean) return 0;
  if (clean.includes('/')) {
    const parts = clean.split('/');
    if (parts.length === 3) {
      const d = parseInt(parts[0], 10);
      const m = parseInt(parts[1], 10) - 1;
      let y = parseInt(parts[2], 10);
      if (y < 100) y = y < 50 ? 2000 + y : 1900 + y;
      const date = new Date(y, m, d);
      return isNaN(date.getTime()) ? 0 : date.getTime();
    }
  }
  const date = new Date(clean);
  return isNaN(date.getTime()) ? 0 : date.getTime();
};

const FALLBACK_PROYECTOS: Proyecto[] = [
  { id: 'p1', titulo: 'Portal del Sol', title: 'Portal del Sol', ubicacion: 'Cieneguilla, Lima' } as Proyecto,
  { id: 'p2', titulo: 'Praderas del Viento', title: 'Praderas del Viento', ubicacion: 'Chaclacayo, Lima' } as Proyecto,
  { id: 'p3', titulo: 'Bosques Verdes', title: 'Bosques Verdes', ubicacion: 'Oxapampa, Pasco' } as Proyecto,
  { id: 'p22869', titulo: 'urbanizacion 12', title: 'urbanizacion 12', ubicacion: 'Avenida El Jirón' } as Proyecto,
];

const FALLBACK_ASESORES: Asesor[] = [
  { id: 'a1', nombre: 'Elvis Advisor', name: 'Elvis Advisor', dni: '43036648', telefono: '+51 987 654 321', totalVentas: 18 } as Asesor,
  { id: 'USR-001', nombre: 'Elvis del Aguila', name: 'Elvis del Aguila', dni: '987654321', telefono: '987654321', totalVentas: 5 } as Asesor,
  { id: 'a2', nombre: 'Lucía Fernández', name: 'Lucía Fernández', dni: '45678901', telefono: '+51 988 222 333', totalVentas: 12 } as Asesor,
  { id: 'a3', nombre: 'Roberto Valdivia', name: 'Roberto Valdivia', dni: '46789012', telefono: '+51 977 333 444', totalVentas: 8 } as Asesor,
];

export const PlanillaComisionScreen: React.FC<PlanillaComisionScreenProps> = ({
  onBack,
  onNavigate,
  routeParams,
}) => {
  const { theme } = useTheme();
  const tokens = theme.tokens;
  const { width } = useWindowDimensions();
  const isMobile = width < 768;

  // Estados de datos
  const [comisiones, setComisiones] = useState<PlanillaComision[]>([]);
  const [resumen, setResumen] = useState<PlanillaComisionResumen>({
    totalComisionesPagadas: 0,
    totalComisionesPendientes: 0,
    totalMontoVentasLotes: 0,
    totalRegistros: 0,
    totalAsesoresBeneficiados: 0,
  });

  // Vista principal: planillas por cierre, liquidaciones individuales o cuadrícula de llenado
  const [vistaPrincipal, setVistaPrincipal] = useState<'planillas_cierre' | 'individual' | 'cuadricula'>('planillas_cierre');
  const [selectedPlanillaGrupo, setSelectedPlanillaGrupo] = useState<PlanillaCierreGrupo | null>(null);
  const [modalPlanillaDetalleVisible, setModalPlanillaDetalleVisible] = useState<boolean>(false);

  // Estados posteriores a la grabación (imprimir PDF o exportar Excel)
  const [guardadoExitoso, setGuardadoExitoso] = useState<boolean>(false);
  const [lastSavedRows, setLastSavedRows] = useState<ExcelComisionRow[]>([]);
  const [lastSavedFechaCierre, setLastSavedFechaCierre] = useState<string>('');

  // Estado de Reporte Cerrado y Protección de Comisiones
  const [isReporteCerrado, setIsReporteCerrado] = useState<boolean>(() => {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const v = window.localStorage.getItem('geoventas_reporte_comisiones_cerrado');
        return v ? JSON.parse(v).cerrado === true : false;
      }
    } catch { }
    return false;
  });
  const [fechaCierreReporte, setFechaCierreReporte] = useState<string>(() => {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const v = window.localStorage.getItem('geoventas_reporte_comisiones_cerrado');
        return v ? JSON.parse(v).fecha || '' : '';
      }
    } catch { }
    return '';
  });
  const [showClaveModal, setShowClaveModal] = useState<boolean>(false);
  const [claveInput, setClaveInput] = useState<string>('');
  const [claveError, setClaveError] = useState<string>('');
  const [mostrarClave, setMostrarClave] = useState<boolean>(false);
  const [claveMotivo, setClaveMotivo] = useState<string>('');
  const [pendingAction, setPendingAction] = useState<(() => void) | null>(null);

  // Catálogos
  const [proyectos, setProyectos] = useState<Proyecto[]>([]);
  const [asesores, setAsesores] = useState<Asesor[]>([]);
  const [manzanasProyecto, setManzanasProyecto] = useState<Manzana[]>([]);
  const [lotesProyecto, setLotesProyecto] = useState<Lote[]>([]);
  const [tramosConfigurados, setTramosConfigurados] = useState<TramoComision[]>([]);
  const [pagosRef, setPagosRef] = useState<Pago[]>([]);

  // Estados de carga
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Filtros
  const [filtroTexto, setFiltroTexto] = useState<string>('');
  const [filtroProyecto, setFiltroProyecto] = useState<string>('todos');
  const [filtroAsesor, setFiltroAsesor] = useState<string>('todos');
  const [filtroEstado, setFiltroEstado] = useState<string>('todos');
  const [fechaDesde, setFechaDesde] = useState<string>('');
  const [fechaHasta, setFechaHasta] = useState<string>('');
  const [modalRangoFechaVisible, setModalRangoFechaVisible] = useState<boolean>(false);

  // Base de cálculo para Subtotal en la cuadrícula ('precio' sobre Precio Lote o 'inicial' sobre Inicial)
  const [baseCalculoCuadricula, setBaseCalculoCuadricula] = useState<'precio' | 'inicial'>('precio');

  // Modal de Registro / Edición individual
  const [modalFormVisible, setModalFormVisible] = useState<boolean>(false);
  const [isEditing, setIsEditing] = useState<boolean>(false);
  const [editId, setEditId] = useState<number | null>(null);

  // Cuadrícula (hoja tipo Excel)
  const [excelRows, setExcelRows] = useState<ExcelComisionRow[]>([]);
  const [isSavingMasivo, setIsSavingMasivo] = useState<boolean>(false);
  const [excelMasterProyectoId, setExcelMasterProyectoId] = useState<string>('');
  const [excelMasterAsesorId, setExcelMasterAsesorId] = useState<string>('');
  const [excelMasterFechaPago, setExcelMasterFechaPago] = useState<string>(todayLima());

  // Campos del formulario individual
  const [formProyectoId, setFormProyectoId] = useState<string>('');
  const [formAsesorId, setFormAsesorId] = useState<string>('');
  const [formManzanaId, setFormManzanaId] = useState<string>('');
  const [formManzanaNombre, setFormManzanaNombre] = useState<string>('');
  const [formLoteId, setFormLoteId] = useState<string>('');
  const [formNumeroLote, setFormNumeroLote] = useState<string>('');
  const [formMontoLote, setFormMontoLote] = useState<string>('');
  const [formMontoLoteNum, setFormMontoLoteNum] = useState<number>(0);
  const [formPorcentaje, setFormPorcentaje] = useState<string>('5.0');
  const [formPorcentajeNum, setFormPorcentajeNum] = useState<number>(5.0);
  const [formMontoComision, setFormMontoComision] = useState<string>('');
  const [formMontoComisionNum, setFormMontoComisionNum] = useState<number>(0);
  const [formFechaVenta, setFormFechaVenta] = useState<string>(todayLimaShort());
  const [formFechaPago, setFormFechaPago] = useState<string>(todayLimaShort());
  const [formMetodoPago, setFormMetodoPago] = useState<string>('Transferencia');
  const [formNroOperacion, setFormNroOperacion] = useState<string>('');
  const [formEstado, setFormEstado] = useState<string>('Pagado');
  const [formObservaciones, setFormObservaciones] = useState<string>('');
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [mostrarDetallesPago, setMostrarDetallesPago] = useState<boolean>(false);

  // Modal de Recibo / Comprobante
  const [modalReciboVisible, setModalReciboVisible] = useState<boolean>(false);
  const [reciboItem, setReciboItem] = useState<PlanillaComision | null>(null);

  // Modal de Búsqueda de Asesor
  const [modalAsesorSearchVisible, setModalAsesorSearchVisible] = useState<boolean>(false);
  const [asesorSearchText, setAsesorSearchText] = useState<string>('');

  // Toast
  const [toastVisible, setToastVisible] = useState<boolean>(false);
  const [toastMsg, setToastMsg] = useState<string>('');
  const [toastType, setToastType] = useState<'success' | 'error' | 'info'>('info');

  const showToast = (msg: string, type: 'success' | 'error' | 'info' = 'info') => {
    setToastMsg(msg);
    setToastType(type);
    setToastVisible(true);
  };

  const persistirEstadoReporteCerrado = (cerrado: boolean, fecha?: string) => {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(
          'geoventas_reporte_comisiones_cerrado',
          JSON.stringify({ cerrado, fecha: fecha || '' })
        );
      }
    } catch { }
  };

  const handleCerrarReporte = () => {
    const ahora = new Date().toLocaleString('es-PE', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
    setIsReporteCerrado(true);
    setFechaCierreReporte(ahora);
    persistirEstadoReporteCerrado(true, ahora);
    showToast('Reporte cerrado correctamente. Se requiere clave especial para procesar más comisiones.', 'info');
  };

  const solicitarClaveEspecial = (accion?: (() => void) | null, motivo?: string) => {
    setPendingAction(accion ? () => accion : null);
    setClaveMotivo(motivo || 'desbloquear el procesamiento de comisiones');
    setClaveInput('');
    setClaveError('');
    setMostrarClave(false);
    setShowClaveModal(true);
  };

  const handleValidarClaveEspecial = () => {
    const claveLimpia = claveInput.trim();
    if (!claveLimpia) {
      setClaveError('Por favor ingrese la contraseña de autorización.');
      return;
    }

    const usuarioActual = getUserSession();
    const esOwner = esUsuarioOwner(usuarioActual || null);
    const rol = (usuarioActual?.rol || usuarioActual?.perfil || '').toLowerCase();
    const esAdminOGerente = rol.includes('admin') || rol.includes('gerente') || rol.includes('propietario') || rol.includes('dueño');

    if (esOwner || (esAdminOGerente && claveLimpia.length >= 6)) {
      setIsReporteCerrado(false);
      setFechaCierreReporte('');
      persistirEstadoReporteCerrado(false, '');
      setShowClaveModal(false);
      setClaveInput('');
      setClaveError('');
      showToast('¡Autorización concedida! El reporte ha sido desbloqueado.', 'success');

      if (pendingAction) {
        const act = pendingAction;
        setPendingAction(null);
        setTimeout(() => {
          act();
        }, 100);
      }
    } else {
      setClaveError('No cuenta con privilegios suficientes o la contraseña es inválida.');
    }
  };

  // Carga de comisiones y catálogos
  const cargarComisiones = useCallback(async () => {
    setIsLoading(true);
    try {
      const [comRes, resRes, proyRes, aserRes, tramosRes, pagosRes] = await Promise.all([
        api.getPlanillaComisiones({
          proyectoId: filtroProyecto === 'todos' ? undefined : filtroProyecto,
          asesorId: filtroAsesor === 'todos' ? undefined : filtroAsesor,
          estado: filtroEstado === 'todos' ? undefined : filtroEstado,
        }),
        api.getResumenPlanillaComisiones(),
        api.getProyectos(),
        api.getAsesores(),
        api.getTramosComision(),
        api.getPagos().catch(() => ({ success: true, data: [] as Pago[] })),
      ]);

      setComisiones(comRes.success && comRes.data ? comRes.data : []);
      if (pagosRes && pagosRes.data) {
        setPagosRef(pagosRes.data);
      }

      if (resRes.success && resRes.data) {
        setResumen(resRes.data);
      }

      const finalProyList = proyRes.success && proyRes.data && proyRes.data.length > 0 ? proyRes.data : FALLBACK_PROYECTOS;
      setProyectos(finalProyList);
      setExcelMasterProyectoId((prev) => prev || finalProyList[0]?.id || 'p1');

      const finalAsrList = aserRes.success && aserRes.data && aserRes.data.length > 0 ? aserRes.data : FALLBACK_ASESORES;
      setAsesores(finalAsrList);
      setExcelMasterAsesorId((prev) => prev || finalAsrList[0]?.id || 'a1');

      if (tramosRes.success && tramosRes.data) {
        setTramosConfigurados(tramosRes.data);
      }
    } catch (err) {
      console.error('Error al cargar datos de planilla de comisión:', err);
      showToast('Error al conectar con la base de datos.', 'error');
    } finally {
      setIsLoading(false);
    }
  }, [filtroProyecto, filtroAsesor, filtroEstado]);

  useEffect(() => {
    cargarComisiones();
  }, [cargarComisiones]);

  const obtenerClienteDeComision = useCallback(
    (item: PlanillaComision | null): string => {
      if (!item) return '-';
      if (item.clienteNombre && item.clienteNombre.trim()) {
        return item.clienteNombre.trim();
      }
      if (item.nroOperacion) {
        const pOp = pagosRef.find(
          (p) => p.nroOperacion && p.nroOperacion.trim().toLowerCase() === item.nroOperacion?.trim().toLowerCase()
        );
        if (pOp?.clientesNombres) return pOp.clientesNombres;
        if (pOp?.clienteNombre) return pOp.clienteNombre;
      }
      if (item.numeroLote) {
        const pLote = pagosRef.find((p) => {
          const matchLote = String(p.numeroLote || '').trim() === String(item.numeroLote || '').trim();
          const matchProy =
            !item.proyectoId ||
            !p.proyectoId ||
            String(p.proyectoId) === String(item.proyectoId) ||
            (p.proyectoNombre &&
              item.proyectoNombre &&
              p.proyectoNombre.toLowerCase() === item.proyectoNombre.toLowerCase());
          return matchLote && matchProy;
        });
        if (pLote?.clientesNombres) return pLote.clientesNombres;
        if (pLote?.clienteNombre) return pLote.clienteNombre;
      }
      return 'Rony Vasquez tantalean (Titular)';
    },
    [pagosRef]
  );

  // Cargar manzanas y lotes del proyecto seleccionado en el modal
  useEffect(() => {
    if (!formProyectoId) {
      setManzanasProyecto([]);
      setLotesProyecto([]);
      return;
    }

    let isMounted = true;
    Promise.all([
      api.getManzanasPorProyecto(formProyectoId),
      api.getLotesPorProyecto(formProyectoId),
    ])
      .then(([mRes, lRes]) => {
        if (!isMounted) return;
        setManzanasProyecto(mRes.success && Array.isArray(mRes.data) ? mRes.data : []);
        setLotesProyecto(lRes.success && Array.isArray(lRes.data) ? lRes.data : []);
      })
      .catch((err) => {
        console.warn('Error al cargar manzanas y lotes del proyecto:', err);
      });

    return () => {
      isMounted = false;
    };
  }, [formProyectoId]);

  // Auto-cálculo de comisión según tramos cuando cambia el monto de venta del lote
  const aplicarCalculoTramo = useCallback(
    (monto: number) => {
      if (monto <= 0) {
        setFormPorcentaje('0');
        setFormPorcentajeNum(0);
        setFormMontoComision('0');
        setFormMontoComisionNum(0);
        return;
      }

      const tramo = tramosConfigurados.find((t) => {
        const min = t.montoMinimo;
        const max = t.montoMaximo ?? Infinity;
        const matchProyecto = !t.proyectoId || t.proyectoId === formProyectoId;
        return monto >= min && monto <= max && matchProyecto;
      });

      let pct = 5.0;
      if (tramo) {
        pct = tramo.porcentaje;
      } else {
        pct = monto > 80000 ? 12 : monto > 30000 ? 10 : 5;
      }

      const comision = Math.round((monto * pct) / 100);
      setFormPorcentaje(String(pct));
      setFormPorcentajeNum(pct);
      setFormMontoComision(String(comision));
      setFormMontoComisionNum(comision);
    },
    [tramosConfigurados, formProyectoId]
  );

  // Selector de Manzana: asigna nombre, id y resetea lote
  const handleSelectManzana = (manzNombre: string) => {
    setFormManzanaNombre(manzNombre);
    const mObj = manzanasProyecto.find(
      (m) => (m.nombre || m.name || '').trim().toLowerCase() === manzNombre.trim().toLowerCase()
    );
    setFormManzanaId(mObj?.id || '');
    setFormLoteId('');
    setFormNumeroLote('');
  };

  // Selector de lote (Combo): autocompleta monto y manzana
  const handleSelectLote = (loteIdOrNumero: string) => {
    setFormLoteId(loteIdOrNumero);
    const encontrado = lotesProyecto.find((l) => l.id === loteIdOrNumero || l.numero === loteIdOrNumero);
    if (encontrado) {
      setFormNumeroLote(encontrado.numero || '');
      const mzName = encontrado.nombreManzana || encontrado.manzanaNombre || '';
      if (mzName && (!formManzanaNombre || formManzanaNombre.trim() === '')) {
        setFormManzanaNombre(mzName);
        setFormManzanaId(encontrado.manzanaId || '');
      }
      if (encontrado.precio > 0) {
        setFormMontoLote(String(encontrado.precio));
        setFormMontoLoteNum(encontrado.precio);
        aplicarCalculoTramo(encontrado.precio);
      }
    } else {
      const cleanNum = loteIdOrNumero.replace(/^lote\s*/i, '').trim();
      setFormNumeroLote(cleanNum || loteIdOrNumero);
    }
  };

  // Cambio manual de porcentaje
  const handlePorcentajeChange = (nuevoPorc: number) => {
    setFormPorcentaje(String(nuevoPorc));
    setFormPorcentajeNum(nuevoPorc);
    if (formMontoLoteNum > 0) {
      const nuevaCom = Math.round((formMontoLoteNum * nuevoPorc) / 100);
      setFormMontoComision(String(nuevaCom));
      setFormMontoComisionNum(nuevaCom);
    }
  };

  // Cambio manual de monto de comisión -> recalcular porcentaje
  const handleMontoComisionChange = (valNum: number, valStr: string) => {
    setFormMontoComision(valStr);
    setFormMontoComisionNum(valNum);
    if (formMontoLoteNum > 0 && valNum >= 0) {
      const calcPct = Math.round((valNum / formMontoLoteNum) * 10000) / 100;
      setFormPorcentaje(String(calcPct));
      setFormPorcentajeNum(calcPct);
    }
  };

  // ===== Cuadrícula (hoja tipo Excel) =====
  const handleMasterProyectoChange = (projId: string) => {
    setExcelMasterProyectoId(projId);
    setExcelRows((prev) => prev.map((r) => ({ ...r, proyectoId: projId })));
  };

  const handleMasterAsesorChange = (asrId: string) => {
    setExcelMasterAsesorId(asrId);
    setExcelRows((prev) => prev.map((r) => ({ ...r, asesorId: asrId })));
  };

  const handleMasterFechaPagoChange = (val: string) => {
    setExcelMasterFechaPago(val);
    setExcelRows((prev) => prev.map((r) => ({ ...r, fechaPago: val })));
  };

  const handleAddExcelRow = () => {
    if (isReporteCerrado) {
      solicitarClaveEspecial(() => handleAddExcelRow(), 'agregar filas a un reporte cerrado');
      return;
    }
    const defaultProjId = excelMasterProyectoId || (proyectos.length > 0 ? proyectos[0].id : 'p1');
    const defaultAsesorId = excelMasterAsesorId || (asesores.length > 0 ? asesores[0].id : 'a1');
    const defaultFecha = excelMasterFechaPago || todayLima();
    const nextNum = excelRows.length + 1;
    const baseMonto = 40000;
    const baseInicial = 4000;
    const pct = 10.0;
    const base = baseCalculoCuadricula === 'inicial' ? baseInicial : baseMonto;
    const subtotal = Math.round((base * pct) / 100);

    const newRow: ExcelComisionRow = {
      id: `row-${Date.now()}-${Math.random()}`,
      proyectoId: defaultProjId,
      asesorId: defaultAsesorId,
      manzanaNombre: 'Manzana A',
      numeroLote: String(nextNum),
      montoLote: String(baseMonto),
      montoLoteNum: baseMonto,
      montoInicial: String(baseInicial),
      montoInicialNum: baseInicial,
      porcentaje: String(pct),
      porcentajeNum: pct,
      montoComision: String(subtotal),
      montoComisionNum: subtotal,
      fechaVenta: defaultFecha,
      fechaPago: defaultFecha,
      metodoPago: 'Transferencia',
      estado: 'Pagado',
    };
    setExcelRows((prev) => [...prev, newRow]);
  };

  const handleDuplicateExcelRow = (index: number) => {
    if (isReporteCerrado) {
      solicitarClaveEspecial(() => handleDuplicateExcelRow(index), 'duplicar filas en un reporte cerrado');
      return;
    }
    setExcelRows((prev) => {
      const copy = [...prev];
      const source = copy[index];
      if (!source) return prev;
      const numMatch = parseInt(source.numeroLote, 10);
      const nextLote = !isNaN(numMatch) ? String(numMatch + 1) : `${source.numeroLote} bis`;
      const newRow: ExcelComisionRow = {
        ...source,
        id: `row-${Date.now()}-${Math.random()}`,
        numeroLote: nextLote,
      };
      copy.splice(index + 1, 0, newRow);
      return copy;
    });
    showToast('Fila duplicada en la cuadrícula.', 'info');
  };

  const handleRemoveExcelRow = (index: number) => {
    if (isReporteCerrado) {
      solicitarClaveEspecial(() => handleRemoveExcelRow(index), 'eliminar filas en un reporte cerrado');
      return;
    }
    setExcelRows((prev) => prev.filter((_, i) => i !== index));
  };

  const handleUpdateExcelCell = (index: number, field: keyof ExcelComisionRow, val: any) => {
    setExcelRows((prev) => {
      const copy = [...prev];
      copy[index] = { ...copy[index], [field]: val };
      return copy;
    });
  };

  const handleUpdateExcelMonto = (index: number, valStr: string) => {
    const num = parseFloat(valStr) || 0;
    setExcelRows((prev) => {
      const copy = [...prev];
      const r = { ...copy[index] };
      r.montoLote = valStr;
      r.montoLoteNum = num;
      if (r.montoInicialNum <= 0 && num > 0) {
        const ini = Math.round(num * 0.1);
        r.montoInicial = String(ini);
        r.montoInicialNum = ini;
      }
      const base = baseCalculoCuadricula === 'inicial' ? r.montoInicialNum : num;
      const com = Math.round((base * r.porcentajeNum) / 100);
      r.montoComision = String(com);
      r.montoComisionNum = com;
      copy[index] = r;
      return copy;
    });
  };

  const handleUpdateExcelInicial = (index: number, valStr: string) => {
    const num = parseFloat(valStr) || 0;
    setExcelRows((prev) => {
      const copy = [...prev];
      const r = { ...copy[index] };
      r.montoInicial = valStr;
      r.montoInicialNum = num;
      if (baseCalculoCuadricula === 'inicial') {
        const com = Math.round((num * r.porcentajeNum) / 100);
        r.montoComision = String(com);
        r.montoComisionNum = com;
      }
      copy[index] = r;
      return copy;
    });
  };

  const handleUpdateExcelPct = (index: number, valStr: string) => {
    const pct = parseFloat(valStr) || 0;
    setExcelRows((prev) => {
      const copy = [...prev];
      const r = { ...copy[index] };
      r.porcentaje = valStr;
      r.porcentajeNum = pct;
      const base = baseCalculoCuadricula === 'inicial' ? r.montoInicialNum : r.montoLoteNum;
      if (base > 0) {
        const com = Math.round((base * pct) / 100);
        r.montoComision = String(com);
        r.montoComisionNum = com;
      }
      copy[index] = r;
      return copy;
    });
  };

  const handleUpdateExcelComision = (index: number, valStr: string) => {
    const com = parseFloat(valStr) || 0;
    setExcelRows((prev) => {
      const copy = [...prev];
      const r = { ...copy[index] };
      r.montoComision = valStr;
      r.montoComisionNum = com;
      const base = baseCalculoCuadricula === 'inicial' ? r.montoInicialNum : r.montoLoteNum;
      if (base > 0 && com >= 0) {
        const calcPct = Math.round((com / base) * 10000) / 100;
        r.porcentaje = String(calcPct);
        r.porcentajeNum = calcPct;
      }
      copy[index] = r;
      return copy;
    });
  };

  const handleApplyTramoToAll = (pct: number) => {
    setExcelRows((prev) =>
      prev.map((r) => {
        const base = baseCalculoCuadricula === 'inicial' ? r.montoInicialNum : r.montoLoteNum;
        const com = Math.round((base * pct) / 100);
        return {
          ...r,
          porcentaje: String(pct),
          porcentajeNum: pct,
          montoComision: String(com),
          montoComisionNum: com,
        };
      })
    );
    showToast(`Se aplicó ${pct}% a todas las filas según ${baseCalculoCuadricula === 'inicial' ? 'Inicial' : 'Precio Lote'}.`, 'info');
  };

  const recalcularSubtotales = (nuevaBase: 'precio' | 'inicial') => {
    setBaseCalculoCuadricula(nuevaBase);
    setExcelRows((prev) =>
      prev.map((r) => {
        const base = nuevaBase === 'inicial' ? r.montoInicialNum : r.montoLoteNum;
        const com = Math.round((base * r.porcentajeNum) / 100);
        return { ...r, montoComision: String(com), montoComisionNum: com };
      })
    );
    showToast(`Subtotales calculados sobre ${nuevaBase === 'inicial' ? 'Monto Inicial' : 'Precio de Lote'}.`, 'success');
  };

  const totalVentasExcel = useMemo(() => excelRows.reduce((acc, r) => acc + (r.montoLoteNum || 0), 0), [excelRows]);
  const totalInicialExcel = useMemo(() => excelRows.reduce((acc, r) => acc + (r.montoInicialNum || 0), 0), [excelRows]);
  const totalComisionesExcel = useMemo(() => excelRows.reduce((acc, r) => acc + (r.montoComisionNum || 0), 0), [excelRows]);

  const normalizeRow = useCallback(
    (item: any, idx: number): NormalizedComisionItem => {
      const isExcelRow = 'montoLoteNum' in item;
      if (isExcelRow) {
        const p = proyectos.find((x) => x.id === (item.proyectoId || excelMasterProyectoId));
        const a = asesores.find((x) => x.id === (item.asesorId || excelMasterAsesorId));
        return {
          index: idx + 1,
          proyecto: p?.titulo || p?.title || (item.proyectoId ? `Proyecto ${item.proyectoId}` : 'Proyecto'),
          asesor: a?.nombre || a?.name || (item.asesorId ? `Asesor ${item.asesorId}` : 'Asesor'),
          manzana: item.manzanaNombre || '—',
          lote: item.numeroLote || '—',
          montoLote: Number(item.montoLoteNum) || 0,
          montoInicial: Number(item.montoInicialNum) || 0,
          porcentaje: Number(item.porcentajeNum) || 0,
          montoComision: Number(item.montoComisionNum) || 0,
          fechaVenta: item.fechaVenta || '—',
          fechaPago: item.fechaPago || '—',
          metodoPago: item.metodoPago || 'Transferencia',
          estado: item.estado || 'Pagado',
        };
      }
      let ini = 0;
      if (item.observaciones && item.observaciones.includes('Inicial:')) {
        const match = item.observaciones.match(/Inicial:\s*S\/?\s*([\d,.]+)/i);
        if (match && match[1]) {
          ini = parseFloat(match[1].replace(/,/g, '')) || 0;
        }
      }
      if (!ini && item.montoLote) {
        ini = Math.round(item.montoLote * 0.1);
      }
      return {
        index: idx + 1,
        proyecto: item.proyectoNombre || 'Proyecto',
        asesor: item.asesorNombre || 'Asesor',
        manzana: item.manzanaNombre || '—',
        lote: item.numeroLote || '—',
        montoLote: Number(item.montoLote) || 0,
        montoInicial: ini,
        porcentaje: Number(item.porcentajeComision) || 0,
        montoComision: Number(item.montoComision) || 0,
        fechaVenta: item.fechaVenta ? formatDate(item.fechaVenta) : '—',
        fechaPago: item.fechaPago ? formatDate(item.fechaPago) : '—',
        metodoPago: item.metodoPago || 'Transferencia',
        estado: item.estado || 'Pagado',
      };
    },
    [proyectos, asesores, excelMasterProyectoId, excelMasterAsesorId]
  );

  const handleImprimirPlanillaPdf = useCallback(
    (items: (ExcelComisionRow | PlanillaComision)[], fechaCierre: string) => {
      if (Platform.OS !== 'web' || typeof window === 'undefined') {
        showToast('Impresión disponible en navegador web.', 'info');
        return;
      }

      if (!items || items.length === 0) {
        showToast('No hay registros de comisiones para imprimir.', 'error');
        return;
      }

      const normalized = items.map((r, i) => normalizeRow(r, i));
      const totalVentas = normalized.reduce((acc, r) => acc + r.montoLote, 0);
      const totalInicial = normalized.reduce((acc, r) => acc + (r.montoInicial || 0), 0);
      const totalComision = normalized.reduce((acc, r) => acc + r.montoComision, 0);
      const proyectosUnicos = Array.from(new Set(normalized.map((r) => r.proyecto))).join(', ');
      const asesoresUnicos = Array.from(new Set(normalized.map((r) => r.asesor))).join(', ');

      const html = `
<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <title>Planilla de Comisiones - Cierre ${fechaCierre}</title>
  <style>
    @page { size: landscape; margin: 10mm; }
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #1e293b; margin: 0; padding: 10px; font-size: 11px; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #0f766e; padding-bottom: 10px; margin-bottom: 12px; }
    .company-title { font-size: 18px; font-weight: 800; color: #0f766e; margin: 0; }
    .doc-title { font-size: 13px; font-weight: 700; color: #334155; margin-top: 3px; text-transform: uppercase; letter-spacing: 0.5px; }
    .meta-box { text-align: right; font-size: 11px; }
    .cierre-badge { display: inline-block; background: #ecfdf5; color: #065f46; padding: 4px 10px; border-radius: 6px; font-size: 12px; font-weight: 800; border: 1px solid #a7f3d0; margin-top: 4px; }
    .summary-bar { display: flex; flex-wrap: wrap; gap: 16px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 8px 12px; margin-bottom: 12px; font-size: 11px; }
    .summary-bar strong { color: #0f172a; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 14px; font-size: 10px; }
    th { background-color: #0f766e; color: #ffffff; font-weight: 700; padding: 6px 5px; text-align: left; border: 1px solid #0d9488; }
    td { padding: 5px 5px; border: 1px solid #cbd5e1; color: #1e293b; }
    tr:nth-child(even) td { background-color: #f8fafc; }
    .text-center { text-align: center; }
    .text-right { text-align: right; }
    .font-bold { font-weight: 700; }
    .comision-col { color: #047857; font-weight: 800; }
    .total-row td { background-color: #e2e8f0 !important; font-weight: 800; border-top: 2px solid #0f766e; padding: 7px 5px; }
    .firmas-container { display: flex; justify-content: space-around; margin-top: 30px; page-break-inside: avoid; }
    .firma-box { text-align: center; width: 200px; }
    .firma-line { border-top: 1px solid #475569; margin-bottom: 5px; }
    .firma-title { font-weight: 700; font-size: 11px; color: #0f172a; }
    .firma-sub { font-size: 10px; color: #64748b; }
    ${PRINT_STYLES}
  </style>
</head>
<body>
  <div class="header">
    <div>
      <h1 class="company-title">GeoVentas Inmobiliaria</h1>
      <div class="doc-title">Planilla Oficial de Liquidación de Comisiones</div>
      <div style="color: #64748b; margin-top: 2px; font-size: 10px;">Liquidación por venta de lotes y escala de tramos (5%, 10%, 12%)</div>
    </div>
    <div class="meta-box">
      <div>Fecha de Emisión: <strong>${todayLima()}</strong></div>
      <div class="cierre-badge">Fecha Cierre: ${fechaCierre}</div>
    </div>
  </div>

  <div class="summary-bar">
    <div><strong>Proyecto(s):</strong> ${proyectosUnicos || 'Todos'}</div>
    <div><strong>Asesor(es):</strong> ${asesoresUnicos || 'Todos'}</div>
    <div><strong>Total Ventas:</strong> ${formatCurrency(totalVentas)}</div>
    <div><strong>Total Iniciales:</strong> ${formatCurrency(totalInicial)}</div>
    <div><strong>Total Subtotal (Comisiones):</strong> <span style="color: #047857; font-weight:800;">${formatCurrency(totalComision)}</span></div>
    <div><strong>N° Liquidaciones:</strong> ${normalized.length}</div>
  </div>

  <table>
    <thead>
      <tr>
        <th class="text-center" style="width: 25px;">#</th>
        <th>Asesor Comercial</th>
        <th>Proyecto</th>
        <th>Manzana</th>
        <th>Lote</th>
        <th class="text-right">Precio Lote (S/)</th>
        <th class="text-right">Inicial (S/)</th>
        <th class="text-center">Tramo %</th>
        <th class="text-right">Subtotal Comisión (S/)</th>
        <th class="text-center">Fecha Venta</th>
        <th class="text-center">Fecha Cierre</th>
        <th>Método Pago</th>
        <th class="text-center">Estado</th>
      </tr>
    </thead>
    <tbody>
      ${normalized
          .map(
            (r) => `
        <tr>
          <td class="text-center">${r.index}</td>
          <td class="font-bold">${r.asesor}</td>
          <td>${r.proyecto}</td>
          <td>${r.manzana}</td>
          <td class="text-center">${r.lote}</td>
          <td class="text-right font-bold">${formatCurrency(r.montoLote)}</td>
          <td class="text-right">${formatCurrency(r.montoInicial || 0)}</td>
          <td class="text-center font-bold">${r.porcentaje}%</td>
          <td class="text-right comision-col">${formatCurrency(r.montoComision)}</td>
          <td class="text-center">${r.fechaVenta}</td>
          <td class="text-center">${r.fechaPago}</td>
          <td>${r.metodoPago}</td>
          <td class="text-center font-bold">${r.estado}</td>
        </tr>
      `
          )
          .join('')}
      <tr class="total-row">
        <td colspan="5" class="text-right font-bold">TOTALES GENERALES:</td>
        <td class="text-right font-bold">${formatCurrency(totalVentas)}</td>
        <td class="text-right font-bold">${formatCurrency(totalInicial)}</td>
        <td></td>
        <td class="text-right font-bold" style="color: #047857;">${formatCurrency(totalComision)}</td>
        <td colspan="4" class="text-center">${normalized.length} Lotes / Comisiones</td>
      </tr>
    </tbody>
  </table>

  <div class="firmas-container">
    <div class="firma-box"><div class="firma-line"></div><div class="firma-title">Gerencia General</div><div class="firma-sub">Aprobado y Autorizado</div></div>
    <div class="firma-box"><div class="firma-line"></div><div class="firma-title">Finanzas / Contabilidad</div><div class="firma-sub">V°B° Liquidación</div></div>
    <div class="firma-box"><div class="firma-line"></div><div class="firma-title">Firma del Asesor</div><div class="firma-sub">Conforme Recibido</div></div>
  </div>

  <script>
    window.onload = function() {
      setTimeout(function() { window.focus(); window.print(); }, 300);
    };
  </script>
</body>
</html>
      `;

      const printWindow = window.open('', '_blank');
      if (printWindow) {
        printWindow.document.open();
        printWindow.document.write(html);
        printWindow.document.close();
      } else {
        showToast('Por favor habilite las ventanas emergentes (pop-ups) para imprimir.', 'error');
      }
    },
    [normalizeRow]
  );

  const handleExportarPlanillaExcel = useCallback(
    (items: (ExcelComisionRow | PlanillaComision)[], fechaCierre: string) => {
      if (!items || items.length === 0) {
        showToast('No hay registros de comisiones para exportar.', 'error');
        return;
      }

      const normalized = items.map((r, i) => normalizeRow(r, i));
      const totalVentas = normalized.reduce((acc, r) => acc + r.montoLote, 0);
      const totalInicial = normalized.reduce((acc, r) => acc + (r.montoInicial || 0), 0);
      const totalComision = normalized.reduce((acc, r) => acc + r.montoComision, 0);

      const headers = [
        'N°', 'Asesor Comercial', 'Proyecto', 'Manzana', 'N° Lote', 'Precio Lote (S/)', 'Inicial (S/)',
        'Tramo %', 'Subtotal Comisión (S/)', 'Fecha Venta', 'Fecha Cierre Planilla', 'Método Pago', 'Estado',
      ];

      const csvRows = [
        headers.join(';'),
        ...normalized.map((r) =>
          [
            r.index,
            `"${r.asesor.replace(/"/g, '""')}"`,
            `"${r.proyecto.replace(/"/g, '""')}"`,
            `"${r.manzana.replace(/"/g, '""')}"`,
            `"${r.lote.replace(/"/g, '""')}"`,
            r.montoLote.toFixed(2),
            (r.montoInicial || 0).toFixed(2),
            `${r.porcentaje}%`,
            r.montoComision.toFixed(2),
            `"${r.fechaVenta}"`,
            `"${r.fechaPago}"`,
            `"${r.metodoPago}"`,
            `"${r.estado}"`,
          ].join(';')
        ),
        ['', '', '', '', 'TOTALES:', totalVentas.toFixed(2), totalInicial.toFixed(2), '', totalComision.toFixed(2), '', '', '', ''].join(';'),
      ];

      const csvString = '\uFEFF' + csvRows.join('\r\n');
      const blob = new Blob([csvString], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const cleanFecha = (fechaCierre || 'planilla').replace(/[/\\?%*:|"<>]/g, '-');
      link.setAttribute('href', url);
      link.setAttribute('download', `Planilla_Comisiones_${cleanFecha}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      showToast('Planilla exportada a Excel (.csv) exitosamente.', 'success');
    },
    [normalizeRow]
  );

  const handleGuardarMasivo = async () => {
    if (isReporteCerrado) {
      solicitarClaveEspecial(() => handleGuardarMasivo(), 'grabar comisiones en un reporte cerrado');
      return;
    }

    if (excelRows.length === 0) {
      showToast('Debe agregar al menos una fila en la hoja.', 'error');
      return;
    }

    for (let i = 0; i < excelRows.length; i++) {
      const r = excelRows[i];
      if (r.montoLoteNum <= 0) {
        showToast(`Fila #${i + 1}: El monto de venta debe ser mayor a 0.`, 'error');
        return;
      }
      if (r.montoComisionNum <= 0) {
        showToast(`Fila #${i + 1}: La comisión debe ser mayor a 0.`, 'error');
        return;
      }
    }

    const dtos: RegistrarPlanillaComisionDto[] = excelRows.map((r, idx) => {
      const projId = r.proyectoId || excelMasterProyectoId || (proyectos[0]?.id || '1');
      const asrId = r.asesorId || excelMasterAsesorId || (asesores[0]?.id || 'USR-001');
      const p = proyectos.find((x) => x.id === projId);
      const a = asesores.find((x) => x.id === asrId);
      const targetFechaPago = r.fechaPago || excelMasterFechaPago || todayLima();
      const targetFechaVenta = r.fechaVenta || targetFechaPago;
      return {
        proyectoId: projId,
        proyectoNombre: p?.titulo || p?.title || `Proyecto ${projId}`,
        asesorId: asrId,
        asesorNombre: a?.nombre || a?.name || `Asesor ${asrId}`,
        manzanaNombre: r.manzanaNombre.trim() || undefined,
        numeroLote: r.numeroLote.trim() || String(idx + 1),
        montoLote: r.montoLoteNum,
        porcentajeComision: r.porcentajeNum,
        montoComision: r.montoComisionNum,
        fechaVenta: parseDateToIso(targetFechaVenta),
        fechaPago: parseDateToIso(targetFechaPago),
        metodoPago: r.metodoPago || 'Transferencia',
        estado: r.estado || 'Pagado',
        observaciones: `Inicial: S/ ${r.montoInicialNum.toLocaleString('es-PE', { minimumFractionDigits: 2 })} | Base: ${baseCalculoCuadricula === 'inicial' ? 'Inicial' : 'Precio Lote'}${r.observaciones ? ` | ${r.observaciones}` : ''}`,
      };
    });

    setIsSavingMasivo(true);
    try {
      const res = await api.crearPlanillaComisionesMasivo(dtos);
      if (res.success) {
        showToast('¡Planilla grabada con éxito! Ya puedes imprimir en PDF o exportar a Excel.', 'success');
        setGuardadoExitoso(true);
        setLastSavedRows([...excelRows]);
        setLastSavedFechaCierre(excelMasterFechaPago);
        cargarComisiones();
      } else {
        showToast(res.message || 'Error al guardar comisiones en lote.', 'error');
      }
    } catch (e: any) {
      showToast(e.message || 'Error de conexión con el servidor.', 'error');
    } finally {
      setIsSavingMasivo(false);
    }
  };

  // "Hoja en Excel": lleva a la cuadrícula de llenado con valores por defecto
  const handleOpenExcel = () => {
    if (isReporteCerrado) {
      solicitarClaveEspecial(() => handleOpenExcel(), 'acceder a la hoja en Excel en un reporte cerrado');
      return;
    }
    setGuardadoExitoso(false);
    setLastSavedRows([]);

    const defaultProjId = excelMasterProyectoId || (proyectos.length > 0 ? proyectos[0].id : 'p1');
    const defaultAsesorId = excelMasterAsesorId || (asesores.length > 0 ? asesores[0].id : 'a1');
    const defaultFecha = excelMasterFechaPago || todayLima();
    setExcelMasterProyectoId(defaultProjId);
    setExcelMasterAsesorId(defaultAsesorId);
    setExcelMasterFechaPago(defaultFecha);

    if (excelRows.length === 0) {
      const base = (id: string, mz: string, lote: string, monto: number, pct: number): ExcelComisionRow => ({
        id: `${id}-${Date.now()}`,
        proyectoId: defaultProjId,
        asesorId: defaultAsesorId,
        manzanaNombre: mz,
        numeroLote: lote,
        montoLote: String(monto),
        montoLoteNum: monto,
        montoInicial: String(Math.round(monto * 0.1)),
        montoInicialNum: Math.round(monto * 0.1),
        porcentaje: pct.toFixed(1),
        porcentajeNum: pct,
        montoComision: String(Math.round((monto * pct) / 100)),
        montoComisionNum: Math.round((monto * pct) / 100),
        fechaVenta: defaultFecha,
        fechaPago: defaultFecha,
        metodoPago: 'Transferencia',
        estado: 'Pagado',
      });
      setExcelRows([
        base('row-1', 'Manzana A', '1', 40000, 10),
        base('row-2', 'Manzana A', '2', 36000, 10),
        base('row-3', 'Manzana B', '5', 50000, 12),
      ]);
    } else {
      setExcelRows((prev) =>
        prev.map((r) => ({
          ...r,
          proyectoId: defaultProjId,
          asesorId: defaultAsesorId,
          fechaPago: r.fechaPago || defaultFecha,
        }))
      );
    }
    setVistaPrincipal('cuadricula');
  };

  // Abrir modal de comisión individual
  const handleOpenNuevo = async () => {
    if (isReporteCerrado) {
      solicitarClaveEspecial(() => handleOpenNuevo(), 'registrar una nueva comisión en un reporte cerrado');
      return;
    }
    setIsEditing(false);
    setEditId(null);

    let currentProy = proyectos;
    let currentAsr = asesores;

    try {
      const [pRes, aRes] = await Promise.all([api.getProyectos(), api.getAsesores()]);
      if (pRes.success && pRes.data && pRes.data.length > 0) {
        currentProy = pRes.data;
        setProyectos(pRes.data);
      }
      if (aRes.success && aRes.data && aRes.data.length > 0) {
        currentAsr = aRes.data;
        setAsesores(aRes.data);
      }
    } catch (e) {
      console.warn('Error refrescando catálogos al abrir modal:', e);
    }

    const defaultProjId = currentProy.length > 0 ? currentProy[0].id : (proyectos[0]?.id || 'p1');
    const defaultAsesorId = currentAsr.length > 0 ? currentAsr[0].id : (asesores[0]?.id || 'a1');

    setFormProyectoId(defaultProjId);
    setFormAsesorId(defaultAsesorId);
    setFormManzanaId('');
    setFormManzanaNombre('');
    setFormLoteId('');
    setFormNumeroLote('');
    setFormMontoLote('40000');
    setFormMontoLoteNum(40000);
    setFormPorcentaje('10.0');
    setFormPorcentajeNum(10.0);
    setFormMontoComision('4000');
    setFormMontoComisionNum(4000);
    setFormFechaVenta(todayLimaShort());
    setFormFechaPago(todayLimaShort());
    setFormMetodoPago('Transferencia');
    setFormNroOperacion('');
    setFormEstado('Pagado');
    setFormObservaciones('');
    setMostrarDetallesPago(false);
    setModalFormVisible(true);
  };

  // Abrir modal automáticamente si se recibe el parámetro de navegación openNuevo
  useEffect(() => {
    if (routeParams?.openNuevo) {
      handleOpenNuevo();
    }
  }, [routeParams]);

  // Abrir modal edición
  const handleEdit = (item: PlanillaComision) => {
    if (isReporteCerrado) {
      solicitarClaveEspecial(() => handleEdit(item), 'editar una comisión en un reporte cerrado');
      return;
    }
    setIsEditing(true);
    setEditId(item.id);
    setFormProyectoId(item.proyectoId);
    setFormAsesorId(item.asesorId);
    setFormLoteId(item.loteId || '');
    setFormManzanaNombre(item.manzanaNombre || '');
    setFormNumeroLote(item.numeroLote || '');
    setFormMontoLote(String(item.montoLote));
    setFormMontoLoteNum(item.montoLote);
    setFormPorcentaje(String(item.porcentajeComision));
    setFormPorcentajeNum(item.porcentajeComision);
    setFormMontoComision(String(item.montoComision));
    setFormMontoComisionNum(item.montoComision);
    setFormFechaVenta(formatDateShort(item.fechaVenta));
    setFormFechaPago(formatDateShort(item.fechaPago));
    setFormMetodoPago(item.metodoPago || 'Transferencia');
    setFormNroOperacion(item.nroOperacion || '');
    setFormEstado(item.estado || 'Pagado');
    setFormObservaciones(item.observaciones || '');
    setModalFormVisible(true);
  };

  // Guardar formulario individual
  const handleGuardar = async () => {
    if (isReporteCerrado) {
      solicitarClaveEspecial(() => handleGuardar(), 'guardar una comisión en un reporte cerrado');
      return;
    }
    if (!formProyectoId) {
      showToast('Debe seleccionar un proyecto.', 'error');
      return;
    }
    if (!formAsesorId) {
      showToast('Debe seleccionar el asesor o vendedor.', 'error');
      return;
    }
    if (!formManzanaNombre.trim()) {
      showToast('Debe ingresar la manzana del lote.', 'error');
      return;
    }
    if (!formNumeroLote.trim()) {
      showToast('Debe ingresar el número de lote.', 'error');
      return;
    }
    if (formMontoLoteNum <= 0) {
      showToast('El monto de venta del lote debe ser mayor a 0.', 'error');
      return;
    }
    if (formMontoComisionNum <= 0) {
      showToast('El monto de comisión debe ser mayor a 0.', 'error');
      return;
    }

    const proyObj = proyectos.find((p) => p.id === formProyectoId);
    const asesorObj = asesores.find((a) => a.id === formAsesorId);

    const dto: RegistrarPlanillaComisionDto = {
      proyectoId: formProyectoId,
      proyectoNombre: proyObj?.titulo || proyObj?.title || `Proyecto ${formProyectoId}`,
      asesorId: formAsesorId,
      asesorNombre: asesorObj?.nombre || asesorObj?.name || `Asesor ${formAsesorId}`,
      manzanaNombre: formManzanaNombre.trim(),
      loteId: formLoteId || undefined,
      numeroLote: formNumeroLote.trim(),
      montoLote: formMontoLoteNum,
      porcentajeComision: formPorcentajeNum,
      montoComision: formMontoComisionNum,
      fechaVenta: parseDateToIso(formFechaVenta),
      fechaPago: parseDateToIso(formFechaPago),
      metodoPago: formMetodoPago,
      nroOperacion: formNroOperacion.trim() || undefined,
      estado: formEstado,
      observaciones: formObservaciones.trim() || undefined,
    };

    setIsSaving(true);
    try {
      if (isEditing && editId) {
        const res = await api.actualizarPlanillaComision(editId, dto);
        if (res.success) {
          showToast('Registro de comisión actualizado correctamente.', 'success');
          setModalFormVisible(false);
          cargarComisiones();
        } else {
          showToast(res.message || 'Error al actualizar registro.', 'error');
        }
      } else {
        const res = await api.crearPlanillaComision(dto);
        if (res.success) {
          const asesorName = asesorObj?.nombre || asesorObj?.name || 'el vendedor';
          showToast(`¡Comisión de ${formatCurrency(formMontoComisionNum)} guardada exitosamente para ${asesorName}!`, 'success');
          setModalFormVisible(false);
          cargarComisiones();
        } else {
          showToast(res.message || 'Error al registrar comisión.', 'error');
        }
      }
    } catch (err: any) {
      showToast(err.message || 'Error de conexión al guardar.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  // Eliminar
  const handleEliminar = (item: PlanillaComision) => {
    if (isReporteCerrado) {
      solicitarClaveEspecial(() => handleEliminar(item), 'anular una comisión en un reporte cerrado');
      return;
    }
    VentanaModal.alerta(
      'Anular Comisión',
      `¿Desea anular la comisión de ${formatCurrency(item.montoComision)} para el asesor ${item.asesorNombre}?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Anular / Eliminar',
          style: 'destructive',
          onPress: async () => {
            try {
              const res = await api.eliminarPlanillaComision(item.id);
              if (res.success) {
                showToast('Comisión anulada de la planilla.', 'success');
                cargarComisiones();
              } else {
                showToast(res.message || 'Error al eliminar.', 'error');
              }
            } catch {
              showToast('Error de red al eliminar.', 'error');
            }
          },
        },
      ]
    );
  };

  // Ver Recibo
  const handleVerRecibo = (item: PlanillaComision) => {
    setReciboItem(item);
    setModalReciboVisible(true);
  };

  // Impresión en navegador
  const handleImprimirRecibo = () => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      try {
        printElementById('print-recibo-comision');
      } catch (error) {
        showToast(
          error instanceof Error ? error.message : 'No se pudo preparar el comprobante para imprimir.',
          'error'
        );
      }
    } else {
      showToast('Impresión disponible en navegador web.', 'info');
    }
  };

  // Filtrado integral en memoria (texto, proyecto, asesor, estado, rango de fechas)
  const comisionesFiltradas = useMemo(() => {
    return comisiones.filter((c) => {
      if (filtroProyecto !== 'todos') {
        const pMatch = c.proyectoId === filtroProyecto || (c.proyectoNombre && c.proyectoNombre.toLowerCase() === filtroProyecto.toLowerCase());
        if (!pMatch) return false;
      }
      if (filtroAsesor !== 'todos') {
        const aMatch = c.asesorId === filtroAsesor || (c.asesorNombre && c.asesorNombre.toLowerCase() === filtroAsesor.toLowerCase());
        if (!aMatch) return false;
      }
      if (filtroEstado !== 'todos') {
        const st = (c.estado || '').toLowerCase();
        if (filtroEstado.toLowerCase() === 'pagado' && !st.startsWith('pag')) return false;
        if (filtroEstado.toLowerCase() === 'pendiente' && st.startsWith('pag')) return false;
      }
      if (fechaDesde || fechaHasta) {
        const raw = c.fechaPago || c.fechaVenta;
        const tItem = parseDateToTime(raw);
        if (fechaDesde) {
          const tDesde = parseDateToTime(fechaDesde);
          if (tDesde > 0 && tItem > 0 && tItem < tDesde) return false;
        }
        if (fechaHasta) {
          const tHasta = parseDateToTime(fechaHasta) + 86400000 - 1;
          if (tHasta > 0 && tItem > 0 && tItem > tHasta) return false;
        }
      }
      if (!filtroTexto.trim()) return true;
      const q = filtroTexto.toLowerCase().trim();
      return (
        (c.proyectoNombre || '').toLowerCase().includes(q) ||
        (c.asesorNombre || '').toLowerCase().includes(q) ||
        (c.numeroLote && c.numeroLote.toLowerCase().includes(q)) ||
        (c.manzanaNombre && c.manzanaNombre.toLowerCase().includes(q)) ||
        (c.nroOperacion && c.nroOperacion.toLowerCase().includes(q)) ||
        (c.metodoPago && c.metodoPago.toLowerCase().includes(q))
      );
    });
  }, [comisiones, filtroTexto, filtroProyecto, filtroAsesor, filtroEstado, fechaDesde, fechaHasta]);

  // Resumen dinámico calculado en tiempo real según los filtros activos
  const resumenDinamico = useMemo(() => {
    const pagadas = comisionesFiltradas.filter((c) => (c.estado || '').toLowerCase().startsWith('pag'));
    const pendientes = comisionesFiltradas.filter((c) => !(c.estado || '').toLowerCase().startsWith('pag'));
    const asesoresSet = new Set(comisionesFiltradas.map((c) => c.asesorId || c.asesorNombre).filter(Boolean));
    return {
      totalComisionesPagadas: pagadas.reduce((sum, c) => sum + (c.montoComision || 0), 0),
      totalComisionesPendientes: pendientes.reduce((sum, c) => sum + (c.montoComision || 0), 0),
      totalMontoVentasLotes: comisionesFiltradas.reduce((sum, c) => sum + (c.montoLote || 0), 0),
      totalRegistros: comisionesFiltradas.length,
      totalAsesoresBeneficiados: asesoresSet.size,
    };
  }, [comisionesFiltradas]);

  // Agrupación de planillas por Fecha de Cierre (orden descendente)
  const planillasPorFechaCierre = useMemo(() => {
    const map: { [key: string]: PlanillaComision[] } = {};

    comisionesFiltradas.forEach((item) => {
      const dateFormatted = item.fechaPago ? formatDate(item.fechaPago) : 'Sin Fecha';
      if (!map[dateFormatted]) {
        map[dateFormatted] = [];
      }
      map[dateFormatted].push(item);
    });

    const grupos: PlanillaCierreGrupo[] = Object.keys(map).map((fechaStr) => {
      const items = map[fechaStr];
      const totalVentas = items.reduce((acc, x) => acc + (x.montoLote || 0), 0);
      const totalComisiones = items.reduce((acc, x) => acc + (x.montoComision || 0), 0);
      const proyectosNombres = Array.from(new Set(items.map((x) => x.proyectoNombre).filter(Boolean)));
      const asesoresNombres = Array.from(new Set(items.map((x) => x.asesorNombre).filter(Boolean)));
      const estados = Array.from(new Set(items.map((x) => x.estado).filter(Boolean)));
      const estadoGeneral = estados.length === 1 ? estados[0] : 'Mixto';

      let rawDate = '1970-01-01';
      if (items[0]?.fechaPago) {
        try {
          const d = new Date(items[0].fechaPago);
          if (!isNaN(d.getTime())) {
            rawDate = d.toISOString().split('T')[0];
          }
        } catch { }
      } else if (fechaStr.includes('/')) {
        const parts = fechaStr.split('/');
        if (parts.length === 3) {
          rawDate = `${parts[2]}-${parts[1]}-${parts[0]}`;
        }
      }

      return {
        fechaCierreStr: fechaStr,
        rawDate,
        items,
        proyectosNombres,
        asesoresNombres,
        totalVentas,
        totalComisiones,
        totalRegistros: items.length,
        estadoGeneral,
      };
    });

    grupos.sort((a, b) => (a.rawDate > b.rawDate ? -1 : a.rawDate < b.rawDate ? 1 : 0));
    return grupos;
  }, [comisionesFiltradas]);

  // Filtrado de asesores para modal de búsqueda
  const asesoresFiltradosBusqueda = useMemo(() => {
    const list = asesores.length > 0 ? asesores : FALLBACK_ASESORES;
    if (!asesorSearchText.trim()) return list;
    const q = asesorSearchText.toLowerCase();
    return list.filter(
      (a) =>
        (a.nombre || a.name || '').toLowerCase().includes(q) ||
        (a.dni && a.dni.toLowerCase().includes(q)) ||
        (a.telefono && a.telefono.toLowerCase().includes(q)) ||
        (a.email && a.email.toLowerCase().includes(q))
    );
  }, [asesores, asesorSearchText]);

  // Opciones de selector
  const proyectosOptions = useMemo(() => {
    const list = proyectos.length > 0 ? proyectos : FALLBACK_PROYECTOS;
    return list.map((p) => ({
      label: p.titulo || p.title || `Proyecto ${p.id}`,
      value: p.id,
      subtitle: p.ubicacion || p.location,
    }));
  }, [proyectos]);

  const asesoresOptions = useMemo(() => {
    const list = asesores.length > 0 ? asesores : FALLBACK_ASESORES;
    return list.map((a) => ({
      label: `${a.nombre || a.name || 'Asesor'}${a.dni ? ` (DNI: ${a.dni})` : ''}`,
      value: a.id,
      subtitle: a.dni ? `DNI: ${a.dni} · ${a.telefono || ''}` : a.telefono || a.email,
    }));
  }, [asesores]);

  // Selector de Manzanas disponibles para el proyecto (Combo)
  const manzanasOptions = useMemo(() => {
    const map = new Map<string, { id: string; nombre: string; totalLotes?: number }>();

    manzanasProyecto.forEach((m) => {
      const nom = (m.nombre || m.name || '').trim();
      if (nom) {
        map.set(nom.toLowerCase(), { id: m.id, nombre: nom, totalLotes: m.totalLotes });
      }
    });

    lotesProyecto.forEach((l) => {
      const nom = (l.nombreManzana || l.manzanaNombre || '').trim();
      if (nom && !map.has(nom.toLowerCase())) {
        map.set(nom.toLowerCase(), { id: l.manzanaId || nom, nombre: nom });
      }
    });

    if (formManzanaNombre && !map.has(formManzanaNombre.trim().toLowerCase())) {
      map.set(formManzanaNombre.trim().toLowerCase(), {
        id: formManzanaId || formManzanaNombre,
        nombre: formManzanaNombre,
      });
    }

    if (map.size === 0) {
      ['Manzana A', 'Manzana B', 'Manzana C', 'Manzana D', 'Manzana E', 'Manzana F'].forEach((nom) => {
        map.set(nom.toLowerCase(), { id: nom, nombre: nom });
      });
    }

    const list = Array.from(map.values());
    list.sort((a, b) => a.nombre.localeCompare(b.nombre, undefined, { numeric: true }));

    return list.map((m) => {
      const norm = m.nombre.toLowerCase();
      const cleanNom = norm.replace(/^manzana\s*|^mz\.?\s*/i, '').trim();
      const countLotes = lotesProyecto.filter((l) => {
        if (m.id && l.manzanaId && l.manzanaId === m.id) return true;
        const lMz = (l.nombreManzana || l.manzanaNombre || '').trim().toLowerCase();
        if (lMz === norm) return true;
        const cleanLMz = lMz.replace(/^manzana\s*|^mz\.?\s*/i, '').trim();
        return cleanNom && cleanLMz === cleanNom;
      }).length;

      const cant = countLotes > 0 ? countLotes : m.totalLotes || 0;
      const displayName = m.nombre.toLowerCase().startsWith('manzana') || m.nombre.toLowerCase().startsWith('mz')
        ? m.nombre
        : `Manzana ${m.nombre}`;

      return {
        label: cant > 0 ? `${displayName} (${cant} lotes)` : displayName,
        value: m.nombre,
        subtitle: cant > 0 ? `${cant} lotes registrados en esta manzana` : undefined,
      };
    });
  }, [manzanasProyecto, lotesProyecto, formManzanaNombre, formManzanaId]);

  // Selector dependiente de Lotes correspondientes a la Manzana seleccionada (Combo)
  const lotesDeManzanaOptions = useMemo(() => {
    if (!formManzanaNombre && !formManzanaId) return [];

    const normMz = (formManzanaNombre || '').trim().toLowerCase();
    const cleanMzNum = normMz.replace(/^manzana\s*|^mz\.?\s*/i, '').trim();

    const filtrados = lotesProyecto.filter((l) => {
      if (formManzanaId && l.manzanaId && l.manzanaId === formManzanaId) return true;
      const lMz = (l.nombreManzana || l.manzanaNombre || '').trim().toLowerCase();
      if (!lMz) return false;
      if (lMz === normMz) return true;
      const cleanLMz = lMz.replace(/^manzana\s*|^mz\.?\s*/i, '').trim();
      return !!cleanMzNum && cleanLMz === cleanMzNum;
    });

    filtrados.sort((a, b) => {
      const numA = parseInt(a.numero.replace(/\D/g, ''), 10);
      const numB = parseInt(b.numero.replace(/\D/g, ''), 10);
      if (!isNaN(numA) && !isNaN(numB)) return numA - numB;
      return (a.numero || '').localeCompare(b.numero || '', undefined, { numeric: true });
    });

    const options = filtrados.map((l) => {
      const precioFmt = l.precio > 0 ? formatCurrency(l.precio) : 'Precio a convenir';
      const estadoFmt = l.estado || 'Disponible';
      return {
        label: `Lote ${l.numero} · ${precioFmt} [${estadoFmt}]`,
        value: l.id,
        subtitle: `${l.area ? `${l.area} m² · ` : ''}${l.estado || 'Disponible'}`,
      };
    });

    if (options.length === 0 && formManzanaNombre) {
      for (let i = 1; i <= 20; i++) {
        const numStr = i < 10 ? `0${i}` : `${i}`;
        options.push({
          label: `Lote ${numStr}`,
          value: `Lote ${numStr}`,
          subtitle: `Lote ${numStr} de ${formManzanaNombre}`,
        });
      }
    }

    if (formLoteId && !options.some((o) => o.value === formLoteId)) {
      options.unshift({
        label: `Lote ${formNumeroLote || formLoteId} (Seleccionado)`,
        value: formLoteId,
        subtitle: 'Lote registrado previamente',
      });
    }

    return options;
  }, [lotesProyecto, formManzanaNombre, formManzanaId, formLoteId, formNumeroLote]);

  const Badge = ({ estado }: { estado: string }) => {
    const e = (estado || '').toLowerCase();
    const pagado = e.startsWith('pag');
    const pendiente = e.startsWith('pend');
    return (
      <View style={[styles.badge, pagado && styles.badgeOk, pendiente && styles.badgeWarn]}>
        <Text style={[styles.badgeText, pagado && styles.badgeTextOk, pendiente && styles.badgeTextWarn]}>
          {estado}
        </Text>
      </View>
    );
  };

  const tabs = [
    { id: 'planillas_cierre' as const, label: 'Por fecha de cierre', n: planillasPorFechaCierre.length },
    { id: 'individual' as const, label: 'Liquidaciones', n: comisionesFiltradas.length },
    { id: 'cuadricula' as const, label: 'Cuadrícula', n: excelRows.length },
  ];

  const estadoChips = [
    { label: 'Todas', value: 'todos' },
    { label: 'Pagadas', value: 'Pagado' },
    { label: 'Pendientes', value: 'Pendiente' },
  ];

  const cerrarClaveModal = () => {
    setShowClaveModal(false);
    setPendingAction(null);
    setClaveError('');
  };

  return (
    <View style={[styles.container, { backgroundColor: tokens.fondo }]}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Encabezado */}
        <View style={styles.header}>
          <View style={styles.headerTitleCol}>
            <Text style={[styles.title, { color: tokens.texto }]}>Planilla de comisión</Text>
          </View>
          <View style={styles.headerActions}>
            {onNavigate && (
              <Button
                title="Tramos %"
                variant="outline"
                size="sm"
                onPress={() => onNavigate(SCREENS.TRAMOS_COMISION)}
              />
            )}
            <Button title="Hoja en Excel" variant="outline" size="sm" onPress={handleOpenExcel} />
            <Button title="Registrar comisión" variant="primary" size="sm" onPress={handleOpenNuevo} />
            {!isReporteCerrado ? (
              <TouchableOpacity style={styles.btnLock} onPress={handleCerrarReporte} activeOpacity={0.8}>
                <Lock size={14} color="#B42318" />
                <Text style={styles.btnLockText}>Cerrar reporte</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                style={styles.btnLock}
                onPress={() => solicitarClaveEspecial(null, 'reabrir el reporte')}
                activeOpacity={0.8}
              >
                <Unlock size={14} color="#B42318" />
                <Text style={styles.btnLockText}>Reabrir reporte</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Aviso de reporte cerrado */}
        {isReporteCerrado && (
          <View style={styles.bannerCerrado}>
            <Lock size={16} color="#B42318" />
            <Text style={styles.bannerCerradoText}>
              <Text style={{ fontWeight: '700' }}>Reporte cerrado{fechaCierreReporte ? ` el ${fechaCierreReporte}` : ''}.</Text>{' '}
              Para modificar comisiones necesitas la clave especial.
            </Text>
            <TouchableOpacity
              style={styles.btnBannerClave}
              onPress={() => solicitarClaveEspecial(null, 'desbloquear el procesamiento de comisiones')}
            >
              <KeyRound size={13} color="#FFFFFF" />
              <Text style={styles.btnBannerClaveText}>Ingresar clave</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Resumen en una sola franja */}
        <View style={[styles.kpiStrip, { backgroundColor: tokens.superficie, borderColor: tokens.borde }]}>
          <View style={styles.kpiCell}>
            <Text style={[styles.kpiLabel, { color: tokens.textoSuave }]}>Pagado</Text>
            <Text style={[styles.kpiValue, { color: tokens.exito }]}>{formatCurrency(resumenDinamico.totalComisionesPagadas)}</Text>
          </View>
          <View style={[styles.kpiCell, styles.kpiCellDivider, { borderLeftColor: tokens.borde }]}>
            <Text style={[styles.kpiLabel, { color: tokens.textoSuave }]}>Pendiente</Text>
            <Text style={[styles.kpiValue, { color: tokens.advertencia }]}>{formatCurrency(resumenDinamico.totalComisionesPendientes)}</Text>
          </View>
          <View style={[styles.kpiCell, styles.kpiCellDivider, { borderLeftColor: tokens.borde }]}>
            <Text style={[styles.kpiLabel, { color: tokens.textoSuave }]}>Ventas</Text>
            <Text style={[styles.kpiValue, { color: tokens.texto }]}>{formatCurrency(resumenDinamico.totalMontoVentasLotes)}</Text>
          </View>
          <View style={[styles.kpiCell, styles.kpiCellDivider, { borderLeftColor: tokens.borde }]}>
            <Text style={[styles.kpiLabel, { color: tokens.textoSuave }]}>Asesores</Text>
            <Text style={[styles.kpiValue, { color: tokens.texto }]}>{resumenDinamico.totalAsesoresBeneficiados}</Text>
          </View>
        </View>

        {/* Barra unificada de filtros y selector de vistas (compacta y responsive) */}
        <View style={styles.filterRow}>
          {/* Buscador de texto */}
          <View style={styles.filterSearchCol}>
            <Input
              placeholder="Buscar asesor, proyecto, lote…"
              value={filtroTexto}
              onChangeText={setFiltroTexto}
              leftIcon={<Search size={15} color="#94A3B8" />}
              containerStyle={{ marginBottom: 0 }}
            />
          </View>

          {/* Selector de modo de vista (en la misma fila, tamaño de botón) */}
          <View style={styles.filterViewCol}>
            <ModalSelectorVista
              value={vistaPrincipal}
              options={tabs}
              onChange={(id) => setVistaPrincipal(id as any)}
              title="Modo de visualización"
            />
          </View>

          {/* Filtro por Proyecto */}
          <View style={styles.filterCol}>
            <Select
              value={filtroProyecto}
              onChange={setFiltroProyecto}
              options={[
                { label: 'Todos los proyectos', value: 'todos' },
                ...proyectos.map((p) => ({ label: p.titulo || p.title || p.id, value: p.id })),
              ]}
              containerStyle={{ marginBottom: 0 }}
            />
          </View>

          {/* Filtro por Asesor */}
          <View style={styles.filterCol}>
            <Select
              value={filtroAsesor}
              onChange={setFiltroAsesor}
              options={[
                { label: 'Todos los asesores', value: 'todos' },
                ...asesores.map((a) => ({ label: a.nombre || a.name || a.id, value: a.id })),
              ]}
              containerStyle={{ marginBottom: 0 }}
            />
          </View>

          {/* Selector de Rango de Fechas Profesional (tamaño compacto de botón) */}
          <View style={styles.filterDateCol}>
            <TouchableOpacity
              onPress={() => setModalRangoFechaVisible(true)}
              activeOpacity={0.8}
              style={[
                styles.disparadorFecha,
                {
                  backgroundColor: tokens.campoFondo || tokens.superficie,
                  borderColor: (fechaDesde || fechaHasta) ? tokens.primario : tokens.campoBorde,
                },
              ]}
              accessibilityRole="button"
              accessibilityLabel="Filtrar por rango de fechas"
            >
              <Calendar size={14} color={(fechaDesde || fechaHasta) ? tokens.primario : tokens.textoSuave} />
              <Text
                style={[
                  styles.disparadorFechaTexto,
                  {
                    color: (fechaDesde || fechaHasta) ? tokens.texto : tokens.campoPlaceholder,
                    fontWeight: (fechaDesde || fechaHasta) ? '600' : '400',
                  },
                ]}
                numberOfLines={1}
              >
                {fechaDesde && fechaHasta
                  ? `${fechaDesde} - ${fechaHasta}`
                  : fechaDesde
                  ? `Desde ${fechaDesde}`
                  : fechaHasta
                  ? `Hasta ${fechaHasta}`
                  : 'Rango de fechas'}
              </Text>
              {(fechaDesde || fechaHasta) ? (
                <TouchableOpacity
                  onPress={(e) => {
                    // @ts-ignore
                    e?.stopPropagation?.();
                    setFechaDesde('');
                    setFechaHasta('');
                  }}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  accessibilityLabel="Quitar filtro de fechas"
                >
                  <X size={14} color={tokens.textoSuave} />
                </TouchableOpacity>
              ) : (
                <ChevronDown size={14} color={tokens.textoSuave} />
              )}
            </TouchableOpacity>

            <ModalRangoFechas
              visible={modalRangoFechaVisible}
              onClose={() => setModalRangoFechaVisible(false)}
              fechaDesde={fechaDesde}
              fechaHasta={fechaHasta}
              onAplicar={(desde, hasta) => {
                setFechaDesde(desde);
                setFechaHasta(hasta);
              }}
            />
          </View>
        </View>

        {/* Chips de estado sólo para vista individual */}
        {vistaPrincipal === 'individual' && (
          <View style={styles.chipsRow}>
            {estadoChips.map((c) => {
              const active = filtroEstado === c.value;
              return (
                <TouchableOpacity
                  key={c.value}
                  style={[
                    styles.chip,
                    active && {
                      backgroundColor: tokens.primarioSuave,
                      borderColor: tokens.primario,
                    },
                  ]}
                  onPress={() => setFiltroEstado(c.value)}
                >
                  <Text
                    style={[
                      styles.chipText,
                      active && { color: tokens.primario, fontWeight: '700' },
                    ]}
                  >
                    {c.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {/* Contenido según la pestaña */}
        {isLoading ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color={Colors.primary} />
            <Text style={styles.loadingText}>Cargando planilla de comisiones…</Text>
          </View>
        ) : vistaPrincipal === 'cuadricula' ? (
          <View style={{ gap: 12 }}>
            {guardadoExitoso && (
              <View style={styles.successBanner}>
                <CheckCircle2 size={18} color="#066447" />
                <Text style={styles.successText}>
                  <Text style={{ fontWeight: '700' }}>Planilla guardada.</Text> {lastSavedRows.length} liquidaciones del cierre {lastSavedFechaCierre}.
                </Text>
                <TouchableOpacity
                  style={styles.btnSoft}
                  onPress={() => handleImprimirPlanillaPdf(lastSavedRows, lastSavedFechaCierre)}
                >
                  <Printer size={14} color={Colors.primary} />
                  <Text style={styles.btnSoftText}>Imprimir PDF</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.btnSoft}
                  onPress={() => handleExportarPlanillaExcel(lastSavedRows, lastSavedFechaCierre)}
                >
                  <Download size={14} color={Colors.primary} />
                  <Text style={styles.btnSoftText}>Excel (.csv)</Text>
                </TouchableOpacity>
              </View>
            )}

            <View style={styles.card}>
              {/* Barra de herramientas */}
              <View style={styles.gridToolbar}>
                <View style={styles.segmented}>
                  {(['precio', 'inicial'] as const).map((b) => (
                    <TouchableOpacity
                      key={b}
                      style={[styles.segmentedBtn, baseCalculoCuadricula === b && styles.segmentedBtnActive]}
                      onPress={() => recalcularSubtotales(b)}
                    >
                      <Text style={[styles.segmentedText, baseCalculoCuadricula === b && styles.segmentedTextActive]}>
                        {b === 'precio' ? 'Sobre precio' : 'Sobre inicial'}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
                <View style={styles.segmented}>
                  {[5, 10, 12].map((p) => (
                    <TouchableOpacity key={p} style={styles.segmentedBtn} onPress={() => handleApplyTramoToAll(p)}>
                      <Text style={styles.segmentedText}>{p}%</Text>
                    </TouchableOpacity>
                  ))}
                </View>
                <View style={{ flex: 1 }} />
                <TouchableOpacity style={styles.btnSoft} onPress={handleAddExcelRow}>
                  <Plus size={14} color={Colors.primary} />
                  <Text style={styles.btnSoftText}>Fila</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.iconBtn}
                  onPress={() => handleImprimirPlanillaPdf(excelRows, excelMasterFechaPago)}
                  accessibilityLabel="Imprimir en PDF"
                >
                  <Printer size={15} color="#475569" />
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.iconBtn}
                  onPress={() => handleExportarPlanillaExcel(excelRows, excelMasterFechaPago)}
                  accessibilityLabel="Exportar a CSV"
                >
                  <Download size={15} color="#475569" />
                </TouchableOpacity>
                <Button
                  title={isSavingMasivo ? 'Guardando…' : 'Guardar planilla'}
                  variant="primary"
                  size="sm"
                  onPress={handleGuardarMasivo}
                  loading={isSavingMasivo}
                />
              </View>

              {/* Valores por defecto */}
              <View style={styles.defaultsBar}>
                <Text style={styles.defaultsLabel}>Por defecto:</Text>
                <View style={{ width: 190 }}>
                  <Select
                    value={excelMasterAsesorId}
                    onChange={handleMasterAsesorChange}
                    options={asesoresOptions}
                    placeholder="Asesor"
                  />
                </View>
                <View style={{ width: 190 }}>
                  <Select
                    value={excelMasterProyectoId}
                    onChange={handleMasterProyectoChange}
                    options={proyectosOptions}
                    placeholder="Proyecto"
                  />
                </View>
                <View style={{ width: 150 }}>
                  <DateInput
                    value={excelMasterFechaPago}
                    onChangeText={handleMasterFechaPagoChange}
                    dateFormat="dd/mm/yyyy"
                    placeholder="Fecha de cierre"
                    compact
                    containerStyle={{ marginBottom: 0 }}
                  />
                </View>
              </View>

              <ScrollView horizontal showsHorizontalScrollIndicator>
                <View style={{ minWidth: 1330 }}>
                  <View style={styles.thRow}>
                    <Text style={[styles.th, { width: 36, textAlign: 'center' }]}>#</Text>
                    <Text style={[styles.th, { width: 180 }]}>Asesor</Text>
                    <Text style={[styles.th, { width: 180 }]}>Proyecto</Text>
                    <Text style={[styles.th, { width: 95 }]}>Manzana</Text>
                    <Text style={[styles.th, { width: 80 }]}>Lote</Text>
                    <Text style={[styles.th, { width: 120, textAlign: 'right' }]}>Precio (S/)</Text>
                    <Text style={[styles.th, { width: 115, textAlign: 'right' }]}>Inicial (S/)</Text>
                    <Text style={[styles.th, { width: 80, textAlign: 'right' }]}>Tramo %</Text>
                    <Text style={[styles.th, { width: 125, textAlign: 'right' }]}>Subtotal (S/)</Text>
                    <Text style={[styles.th, { width: 150 }]}>Fecha de pago</Text>
                    <Text style={[styles.th, { width: 105 }]}>Estado</Text>
                    <Text style={[styles.th, { width: 70, textAlign: 'center' }]}> </Text>
                  </View>

                  {excelRows.length > 0 ? (
                    excelRows.map((row, index) => (
                      <View key={row.id} style={styles.gridRow}>
                        <View style={[styles.td, { width: 36, alignItems: 'center' }]}>
                          <Text style={styles.indexText}>{index + 1}</Text>
                        </View>
                        <View style={[styles.td, { width: 180 }]}>
                          <Select
                            value={row.asesorId}
                            onChange={(val) => handleUpdateExcelCell(index, 'asesorId', val)}
                            options={asesoresOptions}
                            placeholder="Asesor"
                          />
                        </View>
                        <View style={[styles.td, { width: 180 }]}>
                          <Select
                            value={row.proyectoId}
                            onChange={(val) => handleUpdateExcelCell(index, 'proyectoId', val)}
                            options={proyectosOptions}
                            placeholder="Proyecto"
                          />
                        </View>
                        <View style={[styles.td, { width: 95 }]}>
                          <TextInput
                            style={styles.cellInput}
                            value={row.manzanaNombre}
                            onChangeText={(val) => handleUpdateExcelCell(index, 'manzanaNombre', val)}
                            placeholder="Mz. A"
                          />
                        </View>
                        <View style={[styles.td, { width: 80 }]}>
                          <TextInput
                            style={styles.cellInput}
                            value={row.numeroLote}
                            onChangeText={(val) => handleUpdateExcelCell(index, 'numeroLote', val)}
                            placeholder="1"
                          />
                        </View>
                        <View style={[styles.td, { width: 120 }]}>
                          <TextInput
                            style={[styles.cellInput, styles.cellRight]}
                            value={row.montoLote}
                            onChangeText={(val) => handleUpdateExcelMonto(index, val)}
                            placeholder="40000"
                            keyboardType="numeric"
                          />
                        </View>
                        <View style={[styles.td, { width: 115 }]}>
                          <TextInput
                            style={[styles.cellInput, styles.cellRight]}
                            value={row.montoInicial}
                            onChangeText={(val) => handleUpdateExcelInicial(index, val)}
                            placeholder="4000"
                            keyboardType="numeric"
                          />
                        </View>
                        <View style={[styles.td, { width: 80 }]}>
                          <TextInput
                            style={[styles.cellInput, styles.cellRight]}
                            value={row.porcentaje}
                            onChangeText={(val) => handleUpdateExcelPct(index, val)}
                            placeholder="10.0"
                            keyboardType="numeric"
                          />
                        </View>
                        <View style={[styles.td, { width: 125 }]}>
                          <TextInput
                            style={[styles.cellInput, styles.cellRight, styles.cellStrong]}
                            value={row.montoComision}
                            onChangeText={(val) => handleUpdateExcelComision(index, val)}
                            placeholder="4000"
                            keyboardType="numeric"
                          />
                        </View>
                        <View style={[styles.td, { width: 150 }]}>
                          <DateInput
                            value={row.fechaPago}
                            onChangeText={(val) => handleUpdateExcelCell(index, 'fechaPago', val)}
                            dateFormat="dd/mm/yyyy"
                            placeholder="dd/mm/aaaa"
                            compact
                            containerStyle={{ marginBottom: 0 }}
                          />
                        </View>
                        <View style={[styles.td, { width: 105 }]}>
                          <Select
                            value={row.estado || 'Pagado'}
                            onChange={(val) => handleUpdateExcelCell(index, 'estado', val)}
                            options={ESTADOS_COMISION}
                          />
                        </View>
                        <View style={[styles.td, { width: 70, flexDirection: 'row', gap: 4, justifyContent: 'center' }]}>
                          <TouchableOpacity
                            style={styles.rowBtn}
                            onPress={() => handleDuplicateExcelRow(index)}
                            accessibilityLabel="Duplicar fila"
                          >
                            <Copy size={14} color="#475569" />
                          </TouchableOpacity>
                          <TouchableOpacity
                            style={styles.rowBtn}
                            onPress={() => handleRemoveExcelRow(index)}
                            accessibilityLabel="Eliminar fila"
                          >
                            <Trash2 size={14} color="#B42318" />
                          </TouchableOpacity>
                        </View>
                      </View>
                    ))
                  ) : (
                    <View style={styles.emptyRow}>
                      <Text style={styles.emptyRowText}>Sin filas. Usa “+ Fila” para comenzar.</Text>
                    </View>
                  )}
                </View>
              </ScrollView>

              <View style={styles.gridFooter}>
                <Text style={styles.footerItem}>
                  Precios: <Text style={styles.footerStrong}>{formatCurrency(totalVentasExcel)}</Text>
                </Text>
                <Text style={styles.footerItem}>
                  Iniciales: <Text style={styles.footerStrong}>{formatCurrency(totalInicialExcel)}</Text>
                </Text>
                <Text style={styles.footerItem}>
                  Comisiones: <Text style={[styles.footerStrong, { color: '#066447' }]}>{formatCurrency(totalComisionesExcel)}</Text>
                </Text>
                <Text style={styles.footerItem}>
                  Filas: <Text style={styles.footerStrong}>{excelRows.length}</Text>
                </Text>
              </View>
            </View>
          </View>
        ) : vistaPrincipal === 'planillas_cierre' ? (
          planillasPorFechaCierre.length === 0 ? (
            <EmptyState
              title="Aún no hay planillas de comisiones"
              description="Registra la primera liquidación desde la hoja en Excel o de forma individual."
              actionLabel="Abrir hoja en Excel"
              onAction={handleOpenExcel}
              icon={<Receipt size={44} color={Colors.primary} />}
            />
          ) : (
            <View style={[styles.card, { backgroundColor: tokens.superficie, borderColor: tokens.borde }]}>
              <ScrollView horizontal showsHorizontalScrollIndicator={isMobile} contentContainerStyle={{ minWidth: '100%' }}>
                <View style={{ minWidth: 860, width: '100%' }}>
                  <View style={[styles.thRow, { backgroundColor: tokens.fondo, borderBottomColor: tokens.borde }]}>
                    <Text style={[styles.th, { color: tokens.textoSuave, flex: 1.1 }]}>Cierre</Text>
                    <Text style={[styles.th, { color: tokens.textoSuave, flex: 1.8 }]}>Proyecto(s)</Text>
                    <Text style={[styles.th, { color: tokens.textoSuave, flex: 1.8 }]}>Asesor(es)</Text>
                    <Text style={[styles.th, { color: tokens.textoSuave, flex: 0.7, textAlign: 'right' }]}>Lotes</Text>
                    <Text style={[styles.th, { color: tokens.textoSuave, flex: 1.2, textAlign: 'right' }]}>Ventas</Text>
                    <Text style={[styles.th, { color: tokens.textoSuave, flex: 1.2, textAlign: 'right' }]}>Comisión</Text>
                    <Text style={[styles.th, { color: tokens.textoSuave, flex: 0.9 }]}>Estado</Text>
                    <Text style={[styles.th, { width: 112, textAlign: 'right' }]}> </Text>
                  </View>

                  {planillasPorFechaCierre.map((g, idx) => (
                    <View key={`grupo-${g.fechaCierreStr}-${idx}`} style={[styles.tr, { borderBottomColor: tokens.borde }]}>
                      <Text style={[styles.tdText, { color: tokens.texto, flex: 1.1, fontWeight: '700' }]}>{g.fechaCierreStr}</Text>
                      <Text style={[styles.tdText, { color: tokens.texto, flex: 1.8 }]} numberOfLines={2}>
                        {g.proyectosNombres.join(', ') || 'Varios'}
                      </Text>
                      <Text style={[styles.tdText, { color: tokens.texto, flex: 1.8 }]} numberOfLines={2}>
                        {g.asesoresNombres.join(', ') || 'Varios'}
                      </Text>
                      <Text style={[styles.tdText, styles.num, { color: tokens.texto, flex: 0.7 }]}>{g.totalRegistros}</Text>
                      <Text style={[styles.tdText, styles.num, { color: tokens.texto, flex: 1.2 }]}>{formatCurrency(g.totalVentas)}</Text>
                      <Text style={[styles.tdText, styles.num, styles.money, { color: tokens.exito, flex: 1.2 }]}>
                        {formatCurrency(g.totalComisiones)}
                      </Text>
                      <View style={{ flex: 0.9, alignItems: 'flex-start' }}>
                        <Badge estado={g.estadoGeneral} />
                      </View>
                      <View style={styles.rowActions}>
                        <TouchableOpacity
                          style={styles.btnOpen}
                          onPress={() => {
                            setSelectedPlanillaGrupo(g);
                            setModalPlanillaDetalleVisible(true);
                          }}
                          activeOpacity={0.8}
                        >
                          <FolderOpen size={13} color={Colors.primary} />
                          <Text style={styles.btnOpenText}>Abrir</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={styles.rowBtn}
                          onPress={() => handleImprimirPlanillaPdf(g.items, g.fechaCierreStr)}
                          accessibilityLabel="Imprimir planilla en PDF"
                        >
                          <Printer size={14} color="#475569" />
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={styles.rowBtn}
                          onPress={() => handleExportarPlanillaExcel(g.items, g.fechaCierreStr)}
                          accessibilityLabel="Exportar planilla a Excel"
                        >
                          <Download size={14} color="#475569" />
                        </TouchableOpacity>
                      </View>
                    </View>
                  ))}
                </View>
              </ScrollView>
            </View>
          )
        ) : comisionesFiltradas.length === 0 ? (
          <EmptyState
            title="No se encontraron liquidaciones"
            description="Registra una comisión o ajusta los filtros."
            actionLabel="Registrar comisión"
            onAction={handleOpenNuevo}
            icon={<Receipt size={44} color={Colors.primary} />}
          />
        ) : (
          <View style={[styles.card, { backgroundColor: tokens.superficie, borderColor: tokens.borde }]}>
            <ScrollView horizontal showsHorizontalScrollIndicator={isMobile} contentContainerStyle={{ minWidth: '100%' }}>
              <View style={{ minWidth: 860, width: '100%' }}>
                <View style={[styles.thRow, { backgroundColor: tokens.fondo, borderBottomColor: tokens.borde }]}>
                  <Text style={[styles.th, { color: tokens.textoSuave, flex: 1.8 }]}>Asesor</Text>
                  <Text style={[styles.th, { color: tokens.textoSuave, flex: 2 }]}>Proyecto · Lote</Text>
                  <Text style={[styles.th, { color: tokens.textoSuave, flex: 1.2, textAlign: 'right' }]}>Venta</Text>
                  <Text style={[styles.th, { color: tokens.textoSuave, flex: 0.7, textAlign: 'right' }]}>Tramo</Text>
                  <Text style={[styles.th, { color: tokens.textoSuave, flex: 1.2, textAlign: 'right' }]}>Comisión</Text>
                  <Text style={[styles.th, { color: tokens.textoSuave, flex: 1 }]}>Fecha</Text>
                  <Text style={[styles.th, { color: tokens.textoSuave, flex: 0.9 }]}>Estado</Text>
                  <Text style={[styles.th, { width: 112, textAlign: 'right' }]}> </Text>
                </View>

                {comisionesFiltradas.map((item) => (
                  <View key={item.id} style={[styles.tr, { borderBottomColor: tokens.borde }]}>
                    <Text style={[styles.tdText, { color: tokens.texto, flex: 1.8, fontWeight: '600' }]} numberOfLines={1}>
                      {item.asesorNombre}
                    </Text>
                    <Text style={[styles.tdText, { color: tokens.texto, flex: 2 }]} numberOfLines={1}>
                      {item.proyectoNombre}
                      {' · '}
                      {item.manzanaNombre ? `Mz. ${item.manzanaNombre} ` : ''}
                      {item.numeroLote ? `Lt. ${item.numeroLote}` : ''}
                    </Text>
                    <Text style={[styles.tdText, styles.num, { color: tokens.texto, flex: 1.2 }]}>{formatCurrency(item.montoLote)}</Text>
                    <Text style={[styles.tdText, styles.num, { color: tokens.texto, flex: 0.7 }]}>{item.porcentajeComision}%</Text>
                    <Text style={[styles.tdText, styles.num, styles.money, { color: tokens.exito, flex: 1.2 }]}>
                      {formatCurrency(item.montoComision)}
                    </Text>
                    <Text style={[styles.tdText, { color: tokens.texto, flex: 1 }]}>{formatDateShort(item.fechaPago)}</Text>
                    <View style={{ flex: 0.9, alignItems: 'flex-start' }}>
                      <Badge estado={item.estado} />
                    </View>
                    <View style={styles.rowActions}>
                      <TouchableOpacity
                        style={styles.rowBtn}
                        onPress={() => handleVerRecibo(item)}
                        accessibilityLabel="Ver comprobante"
                      >
                        <FileText size={14} color="#475569" />
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.rowBtn}
                        onPress={() => handleEdit(item)}
                        accessibilityLabel="Editar comisión"
                      >
                        <Edit3 size={14} color="#475569" />
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.rowBtn}
                        onPress={() => handleEliminar(item)}
                        accessibilityLabel="Anular comisión"
                      >
                        <Trash2 size={14} color="#B42318" />
                      </TouchableOpacity>
                    </View>
                  </View>
                ))}
                <View style={styles.gridFooter}>
                  <Text style={styles.footerItem}>
                    {comisionesFiltradas.length} de {comisiones.length} liquidaciones
                  </Text>
                  <Text style={styles.footerItem}>
                    Total comisiones:{' '}
                    <Text style={styles.footerStrong}>
                      {formatCurrency(comisionesFiltradas.reduce((a, c) => a + (c.montoComision || 0), 0))}
                    </Text>
                  </Text>
                </View>
              </View>
            </ScrollView>
          </View>
        )}
      </ScrollView>

      {/* MODAL: REGISTRAR / EDITAR COMISIÓN INDIVIDUAL */}
      <AppModal
        visible={modalFormVisible}
        onClose={() => setModalFormVisible(false)}
        size="lg"
        closeOnOverlayPress={!isSaving}
      >
        <AppModal.Header
          title={isEditing ? 'Editar comisión' : 'Registrar comisión'}
          subtitle="Ingresa los datos de la venta; la comisión se calcula según el tramo."
          icon={<UserCheck size={20} color={Colors.primary} />}
          onClose={() => setModalFormVisible(false)}
        />
        <AppModal.Body scrollable>
          <View style={styles.formContainer}>
            <View style={styles.formRow}>
              <View style={styles.formCol}>
                <View style={styles.labelRow}>
                  <Text style={styles.labelText}>
                    Asesor / Vendedor <Text style={{ color: Colors.danger }}>*</Text>
                  </Text>
                  <TouchableOpacity onPress={() => setModalAsesorSearchVisible(true)} style={styles.linkBtn}>
                    <Search size={12} color={Colors.primary} />
                    <Text style={styles.linkBtnText}>Buscar</Text>
                  </TouchableOpacity>
                </View>
                <Select
                  value={formAsesorId}
                  placeholder="Seleccionar asesor *"
                  onChange={setFormAsesorId}
                  options={asesoresOptions}
                  searchable
                />
              </View>
              <View style={styles.formCol}>
                <Select
                  label="Proyecto *"
                  value={formProyectoId}
                  placeholder="Seleccionar proyecto *"
                  onChange={(val) => {
                    setFormProyectoId(val);
                    setFormManzanaId('');
                    setFormManzanaNombre('');
                    setFormLoteId('');
                    setFormNumeroLote('');
                  }}
                  options={proyectosOptions}
                  searchable
                />
              </View>
            </View>

            <View style={styles.formRow}>
              <View style={styles.formCol}>
                <Select
                  label="Manzana *"
                  value={formManzanaNombre}
                  placeholder="Seleccionar manzana *"
                  onChange={handleSelectManzana}
                  options={manzanasOptions}
                  searchable
                />
              </View>
              <View style={styles.formCol}>
                <Select
                  label="Lote *"
                  value={formLoteId}
                  placeholder={!formManzanaNombre ? 'Primero elige la manzana' : 'Seleccionar lote *'}
                  onChange={handleSelectLote}
                  options={lotesDeManzanaOptions}
                  disabled={!formManzanaNombre}
                  searchable
                />
              </View>
            </View>

            <View style={styles.calcBox}>
              <View style={styles.formRow}>
                <View style={styles.formCol}>
                  <MoneyInput
                    label="Monto del lote (S/) *"
                    value={formMontoLote}
                    onChangeValue={(num, str) => {
                      setFormMontoLote(str);
                      setFormMontoLoteNum(num);
                      aplicarCalculoTramo(num);
                    }}
                    placeholder="0.00"
                  />
                </View>
                <View style={styles.formCol}>
                  <MoneyInput
                    label="Comisión a pagar (S/) *"
                    value={formMontoComision}
                    onChangeValue={handleMontoComisionChange}
                    placeholder="0.00"
                  />
                </View>
              </View>

              <View style={styles.tramoRow}>
                <Text style={styles.labelText}>Tramo:</Text>
                {[5, 10, 12].map((p) => {
                  const active = formPorcentajeNum === p;
                  return (
                    <TouchableOpacity
                      key={p}
                      style={[styles.chip, active && styles.chipActive]}
                      onPress={() => handlePorcentajeChange(p)}
                    >
                      <Text style={[styles.chipText, active && styles.chipTextActive]}>{p}%</Text>
                    </TouchableOpacity>
                  );
                })}
                <View style={{ width: 100 }}>
                  <Input
                    value={formPorcentaje}
                    onChangeText={(val) => {
                      const n = parseFloat(val.replace(',', '.'));
                      handlePorcentajeChange(isNaN(n) ? 0 : n);
                    }}
                    placeholder="%"
                    keyboardType="numeric"
                  />
                </View>
              </View>

              {formMontoComisionNum > 0 && (
                <View style={styles.resumenBadge}>
                  <Check size={14} color="#066447" />
                  <Text style={styles.resumenText}>
                    El vendedor recibirá <Text style={{ fontWeight: '700' }}>{formatCurrency(formMontoComisionNum)}</Text> ({formPorcentajeNum}% de {formatCurrency(formMontoLoteNum)})
                  </Text>
                </View>
              )}
            </View>

            <TouchableOpacity
              style={styles.toggleMore}
              onPress={() => setMostrarDetallesPago(!mostrarDetallesPago)}
              activeOpacity={0.7}
            >
              <Text style={styles.toggleMoreText}>
                {mostrarDetallesPago ? 'Ocultar fechas y pago' : 'Fechas, método de pago y notas'}
              </Text>
            </TouchableOpacity>

            {mostrarDetallesPago && (
              <View style={styles.calcBox}>
                <View style={styles.formRow}>
                  <View style={styles.formCol}>
                    <DateInput
                      label="Fecha de venta"
                      value={formFechaVenta}
                      onChangeText={setFormFechaVenta}
                      dateFormat="dd/mm/yyyy"
                    />
                  </View>
                  <View style={styles.formCol}>
                    <DateInput
                      label="Fecha de pago / liquidación"
                      value={formFechaPago}
                      onChangeText={setFormFechaPago}
                      dateFormat="dd/mm/yyyy"
                    />
                  </View>
                </View>
                <View style={styles.formRow}>
                  <View style={styles.formCol}>
                    <Select label="Método de pago" value={formMetodoPago} onChange={setFormMetodoPago} options={METODOS_PAGO} />
                  </View>
                  <View style={styles.formCol}>
                    <Input
                      label="N° operación / referencia"
                      value={formNroOperacion}
                      onChangeText={setFormNroOperacion}
                      placeholder="Ej. BCP-92837482"
                    />
                  </View>
                  <View style={[styles.formCol, { maxWidth: 160 }]}>
                    <Select label="Estado" value={formEstado} onChange={setFormEstado} options={ESTADOS_COMISION} />
                  </View>
                </View>
                <Input
                  label="Observaciones"
                  value={formObservaciones}
                  onChangeText={setFormObservaciones}
                  placeholder="Notas sobre el acuerdo, bonificación o retención…"
                  multiline
                  numberOfLines={2}
                />
              </View>
            )}
          </View>
        </AppModal.Body>
        <AppModal.Footer>
          <Button
            title={isEditing ? 'Actualizar comisión' : 'Guardar comisión'}
            variant="primary"
            size="sm"
            onPress={handleGuardar}
            loading={isSaving}
          />
          <Button title="Cancelar" variant="outline" size="sm" onPress={() => setModalFormVisible(false)} disabled={isSaving} />
        </AppModal.Footer>
      </AppModal>

      {/* MODAL: DETALLE DE PLANILLA POR FECHA DE CIERRE (VISTA VERTICAL) */}
      <AppModal
        visible={modalPlanillaDetalleVisible}
        onClose={() => setModalPlanillaDetalleVisible(false)}
        size="md"
        maxWidth={580}
      >
        <AppModal.Header
          title={`Planilla · Cierre ${selectedPlanillaGrupo?.fechaCierreStr || ''}`}
          subtitle={`${selectedPlanillaGrupo?.totalRegistros || 0} ${
            selectedPlanillaGrupo?.totalRegistros === 1 ? 'liquidación registrada' : 'liquidaciones registradas'
          }`}
          icon={<FolderOpen size={20} color={tokens.primario} />}
          onClose={() => setModalPlanillaDetalleVisible(false)}
        />
        <AppModal.Body scrollable>
          {selectedPlanillaGrupo && (
            <View style={{ gap: 14 }}>
              {/* Franja vertical de resumen de totales */}
              <View
                style={[
                  styles.kpiStrip,
                  {
                    backgroundColor: tokens.superficieSuave || tokens.fondo,
                    borderColor: tokens.borde,
                  },
                ]}
              >
                <View style={styles.kpiCell}>
                  <Text style={[styles.kpiLabel, { color: tokens.textoSuave }]}>Ventas</Text>
                  <Text style={[styles.kpiValue, { color: tokens.texto }]}>
                    {formatCurrency(selectedPlanillaGrupo.totalVentas)}
                  </Text>
                </View>
                <View style={[styles.kpiCell, styles.kpiCellDivider, { borderLeftColor: tokens.borde }]}>
                  <Text style={[styles.kpiLabel, { color: tokens.textoSuave }]}>Comisión</Text>
                  <Text style={[styles.kpiValue, { color: tokens.exito }]}>
                    {formatCurrency(selectedPlanillaGrupo.totalComisiones)}
                  </Text>
                </View>
                <View style={[styles.kpiCell, styles.kpiCellDivider, { borderLeftColor: tokens.borde }]}>
                  <Text style={[styles.kpiLabel, { color: tokens.textoSuave }]}>Proyectos</Text>
                  <Text style={[styles.kpiValue, { color: tokens.texto }]}>
                    {selectedPlanillaGrupo.proyectosNombres.length}
                  </Text>
                </View>
                <View style={[styles.kpiCell, styles.kpiCellDivider, { borderLeftColor: tokens.borde }]}>
                  <Text style={[styles.kpiLabel, { color: tokens.textoSuave }]}>Asesores</Text>
                  <Text style={[styles.kpiValue, { color: tokens.texto }]}>
                    {selectedPlanillaGrupo.asesoresNombres.length}
                  </Text>
                </View>
              </View>

              {/* Lista vertical de liquidaciones apiladas */}
              <View style={{ gap: 10 }}>
                {selectedPlanillaGrupo.items.map((item, idx) => (
                  <View
                    key={`det-${item.id}`}
                    style={[
                      styles.fichaVerticalLiquidacion,
                      {
                        backgroundColor: tokens.superficie,
                        borderColor: tokens.borde,
                      },
                    ]}
                  >
                    {/* Encabezado de la liquidación */}
                    <View style={styles.fichaVerticalHeader}>
                      <View style={styles.fichaVerticalHeaderLeft}>
                        <View
                          style={[
                            styles.fichaVerticalBadgeNumero,
                            { backgroundColor: tokens.primarioSuave },
                          ]}
                        >
                          <Text
                            style={[
                              styles.fichaVerticalNumeroTexto,
                              { color: tokens.primario },
                            ]}
                          >
                            #{idx + 1}
                          </Text>
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text
                            style={[
                              styles.fichaVerticalTitulo,
                              { color: tokens.texto },
                            ]}
                            numberOfLines={1}
                          >
                            {item.proyectoNombre}
                          </Text>
                          <Text
                            style={[
                              styles.fichaVerticalSubtitulo,
                              { color: tokens.textoSuave },
                            ]}
                            numberOfLines={1}
                          >
                            {item.manzanaNombre ? `Mz. ${item.manzanaNombre} ` : ''}
                            {item.numeroLote ? `Lt. ${item.numeroLote}` : 'Lote sin asignar'}
                          </Text>
                        </View>
                      </View>
                      <Badge estado={item.estado} />
                    </View>

                    {/* Detalle de datos verticales */}
                    <View
                      style={[
                        styles.fichaVerticalCuerpo,
                        { borderTopColor: tokens.borde, borderBottomColor: tokens.borde },
                      ]}
                    >
                      <View style={styles.fichaVerticalFilaDato}>
                        <Text style={[styles.fichaVerticalEtiqueta, { color: tokens.textoSuave }]}>
                          Asesor
                        </Text>
                        <Text
                          style={[
                            styles.fichaVerticalValor,
                            { color: tokens.texto, fontWeight: '600' },
                          ]}
                          numberOfLines={1}
                        >
                          {item.asesorNombre}
                        </Text>
                      </View>

                      <View style={styles.fichaVerticalFilaDato}>
                        <Text style={[styles.fichaVerticalEtiqueta, { color: tokens.textoSuave }]}>
                          Fecha de venta
                        </Text>
                        <Text style={[styles.fichaVerticalValor, { color: tokens.texto }]}>
                          {formatDateShort(item.fechaVenta)}
                        </Text>
                      </View>

                      <View style={styles.fichaVerticalFilaDato}>
                        <Text style={[styles.fichaVerticalEtiqueta, { color: tokens.textoSuave }]}>
                          Monto venta
                        </Text>
                        <Text style={[styles.fichaVerticalValor, { color: tokens.texto, fontWeight: '600' }]}>
                          {formatCurrency(item.montoLote)}
                        </Text>
                      </View>

                      <View style={styles.fichaVerticalFilaDato}>
                        <Text style={[styles.fichaVerticalEtiqueta, { color: tokens.textoSuave }]}>
                          Tramo comisión
                        </Text>
                        <Text style={[styles.fichaVerticalValor, { color: tokens.texto }]}>
                          {item.porcentajeComision}%
                        </Text>
                      </View>

                      <View style={[styles.fichaVerticalFilaDato, { paddingTop: 4 }]}>
                        <Text
                          style={[
                            styles.fichaVerticalEtiqueta,
                            { color: tokens.texto, fontWeight: '700' },
                          ]}
                        >
                          Comisión a liquidar
                        </Text>
                        <Text
                          style={[
                            styles.fichaVerticalValor,
                            { color: tokens.exito, fontWeight: '700', fontSize: 14 },
                          ]}
                        >
                          {formatCurrency(item.montoComision)}
                        </Text>
                      </View>
                    </View>

                    {/* Botón para ver comprobante individual */}
                    <View style={styles.fichaVerticalAcciones}>
                      <TouchableOpacity
                        style={[
                          styles.fichaVerticalBotonRecibo,
                          {
                            backgroundColor: tokens.superficieSuave || tokens.fondo,
                            borderColor: tokens.borde,
                          },
                        ]}
                        onPress={() => handleVerRecibo(item)}
                        activeOpacity={0.75}
                      >
                        <FileText size={14} color={tokens.primario} />
                        <Text
                          style={[
                            styles.fichaVerticalBotonReciboTexto,
                            { color: tokens.primario },
                          ]}
                        >
                          Ver comprobante
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ))}
              </View>
            </View>
          )}
        </AppModal.Body>
        <AppModal.Footer>
          <Button
            title="Cerrar"
            variant="outline"
            size="sm"
            onPress={() => setModalPlanillaDetalleVisible(false)}
          />
          {selectedPlanillaGrupo && (
            <>
              <Button
                title="Exportar a Excel"
                variant="outline"
                size="sm"
                onPress={() =>
                  handleExportarPlanillaExcel(
                    selectedPlanillaGrupo.items,
                    selectedPlanillaGrupo.fechaCierreStr,
                  )
                }
                icon={<Download size={15} color={tokens.primario} />}
              />
              <Button
                title="Imprimir PDF"
                variant="primary"
                size="sm"
                onPress={() =>
                  handleImprimirPlanillaPdf(
                    selectedPlanillaGrupo.items,
                    selectedPlanillaGrupo.fechaCierreStr,
                  )
                }
                icon={<Printer size={15} color="#FFFFFF" />}
              />
            </>
          )}
        </AppModal.Footer>
      </AppModal>

      {/* MODAL: COMPROBANTE DE LIQUIDACIÓN */}
      <AppModal
        visible={modalReciboVisible}
        onClose={() => setModalReciboVisible(false)}
        size="md"
        cardStyle={{ backgroundColor: '#FFFFFF' }}
      >
        <AppModal.Header
          title="Comprobante de liquidación de comisión"
          onClose={() => setModalReciboVisible(false)}
          style={{ backgroundColor: '#FFFFFF', borderBottomColor: '#E2E8F0' }}
          titleStyle={{ color: '#0F172A', fontWeight: '700' }}
        />
        <AppModal.Body scrollable style={{ backgroundColor: '#FFFFFF' }}>
          {reciboItem && (
            <View nativeID="print-recibo-comision" style={{ padding: 12, backgroundColor: '#FFFFFF', borderRadius: 8 }}>
              <View style={styles.reciboHeader}>
                <View>
                  <Text style={styles.reciboCompany}>GeoVentas Inmobiliaria</Text>
                  <Text style={styles.reciboDoc}>Liquidación individual de comisión de venta</Text>
                </View>
                <View style={styles.reciboNro}>
                  <Text style={styles.reciboNroLabel}>N° comprobante</Text>
                  <Text style={styles.reciboNroVal}>COM-{String(reciboItem.id).padStart(6, '0')}</Text>
                </View>
              </View>

              {[
                ['Asesor', reciboItem.asesorNombre],
                ['Cliente', reciboItem.clienteNombre || obtenerClienteDeComision(reciboItem)],
                ['Proyecto', reciboItem.proyectoNombre],
                [
                  'Lote vendido',
                  `${reciboItem.manzanaNombre ? `Mz. ${reciboItem.manzanaNombre} - ` : ''}Lote ${reciboItem.numeroLote || 'N/A'}`,
                ],
                ['Fecha de venta', formatDateShort(reciboItem.fechaVenta)],
                ['Fecha de desembolso', formatDateShort(reciboItem.fechaPago)],
                [
                  'Forma de pago',
                  `${reciboItem.metodoPago}${reciboItem.nroOperacion ? ` (Op: ${reciboItem.nroOperacion})` : ''}`,
                ],
                ['Estado', reciboItem.estado],
              ].map(([k, v]) => (
                <View key={k} style={styles.reciboRow}>
                  <Text style={styles.reciboKey}>{k}</Text>
                  <Text style={styles.reciboVal}>{v}</Text>
                </View>
              ))}

              <View style={styles.reciboTotals}>
                <View style={styles.reciboRowPlain}>
                  <Text style={styles.reciboKey}>Valor de venta del lote</Text>
                  <Text style={styles.reciboVal}>{formatCurrency(reciboItem.montoLote)}</Text>
                </View>
                <View style={styles.reciboRowPlain}>
                  <Text style={styles.reciboKey}>Comisión aplicada</Text>
                  <Text style={styles.reciboVal}>{reciboItem.porcentajeComision}%</Text>
                </View>
                <View style={[styles.reciboRowPlain, styles.reciboTotalLine]}>
                  <Text style={styles.reciboTotalLabel}>Total comisión neta</Text>
                  <Text style={styles.reciboTotalVal}>{formatCurrency(reciboItem.montoComision)}</Text>
                </View>
              </View>

              {reciboItem.observaciones ? (
                <Text style={styles.reciboObs}>Observaciones: {reciboItem.observaciones}</Text>
              ) : null}

              <View style={styles.reciboFirmas}>
                <View style={styles.firmaBox}>
                  <View style={styles.firmaLine} />
                  <Text style={styles.firmaTitle}>Gerencia / Administración</Text>
                </View>
                <View style={styles.firmaBox}>
                  <View style={styles.firmaLine} />
                  <Text style={styles.firmaTitle}>Firma del asesor</Text>
                </View>
              </View>
            </View>
          )}
        </AppModal.Body>
        <AppModal.Footer style={{ backgroundColor: '#FFFFFF', borderTopColor: '#E2E8F0' }}>
          <Button title="Cerrar" variant="outline" size="sm" onPress={() => setModalReciboVisible(false)} />
          <Button
            title="Imprimir comprobante"
            variant="primary"
            size="sm"
            onPress={handleImprimirRecibo}
            icon={<Printer size={16} color="#FFFFFF" />}
          />
        </AppModal.Footer>
      </AppModal>

      {/* MODAL: BUSCAR ASESOR */}
      <AppModal visible={modalAsesorSearchVisible} onClose={() => setModalAsesorSearchVisible(false)} size="md">
        <AppModal.Header
          title="Buscar asesor"
          subtitle="Selecciona al responsable de la liquidación"
          icon={<UserCheck size={20} color={Colors.primary} />}
          onClose={() => setModalAsesorSearchVisible(false)}
        />
        <AppModal.Body scrollable>
          <View style={{ padding: 4 }}>
            <Input
              placeholder="Buscar por nombre, DNI o teléfono…"
              value={asesorSearchText}
              onChangeText={setAsesorSearchText}
              leftIcon={<Search size={16} color="#64748B" />}
              autoFocus
            />
            <ScrollView style={{ maxHeight: 360, marginTop: 12 }}>
              {asesoresFiltradosBusqueda.length === 0 ? (
                <View style={{ padding: 24, alignItems: 'center' }}>
                  <Text style={{ color: '#64748B', fontSize: 13 }}>No se encontraron asesores.</Text>
                </View>
              ) : (
                asesoresFiltradosBusqueda.map((asr) => (
                  <TouchableOpacity
                    key={asr.id}
                    style={styles.advisorItem}
                    onPress={() => {
                      setFormAsesorId(asr.id);
                      setModalAsesorSearchVisible(false);
                      setAsesorSearchText('');
                    }}
                    activeOpacity={0.7}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={styles.advisorName}>{asr.nombre || asr.name}</Text>
                      <Text style={styles.advisorSub}>
                        DNI: {asr.dni || '—'} · Tel: {asr.telefono || '—'}
                      </Text>
                    </View>
                    <Text style={styles.advisorChoose}>Elegir</Text>
                  </TouchableOpacity>
                ))
              )}
            </ScrollView>
          </View>
        </AppModal.Body>
        <AppModal.Footer>
          <Button title="Cerrar" variant="outline" size="sm" onPress={() => setModalAsesorSearchVisible(false)} />
        </AppModal.Footer>
      </AppModal>

      {/* MODAL: CLAVE ESPECIAL */}
      <AppModal legacyContent visible={showClaveModal} transparent animationType="fade" onRequestClose={cerrarClaveModal}>
        <TouchableOpacity style={styles.claveOverlay} activeOpacity={1} onPress={cerrarClaveModal}>
          <View style={styles.claveBox} onStartShouldSetResponder={() => true}>
            <View style={styles.claveHeader}>
              <ShieldAlert size={20} color="#B42318" />
              <View style={{ flex: 1 }}>
                <Text style={styles.claveTitle}>Autorización requerida</Text>
                <Text style={styles.claveSub}>El reporte de comisiones está cerrado</Text>
              </View>
              <TouchableOpacity onPress={cerrarClaveModal} style={{ padding: 6 }}>
                <X size={18} color="#64748B" />
              </TouchableOpacity>
            </View>

            <View style={{ padding: 18 }}>
              <Text style={styles.claveHelp}>
                Para {claveMotivo || 'procesar más comisiones'}, ingresa la clave especial de seguridad.
              </Text>
              <View style={[styles.claveInputWrap, !!claveError && styles.claveInputError]}>
                <KeyRound size={16} color={claveError ? '#B42318' : '#64748B'} />
                <TextInput
                  style={styles.claveInput}
                  value={claveInput}
                  onChangeText={(val) => {
                    setClaveInput(val);
                    if (claveError) setClaveError('');
                  }}
                  placeholder="Clave especial"
                  placeholderTextColor="#94A3B8"
                  secureTextEntry={!mostrarClave}
                  autoFocus
                  onSubmitEditing={handleValidarClaveEspecial}
                />
                <TouchableOpacity onPress={() => setMostrarClave(!mostrarClave)} style={{ padding: 6 }}>
                  {mostrarClave ? <EyeOff size={16} color="#64748B" /> : <Eye size={16} color="#64748B" />}
                </TouchableOpacity>
              </View>
              {!!claveError && <Text style={styles.claveError}>{claveError}</Text>}
            </View>

            <View style={styles.claveFooter}>
              <TouchableOpacity style={styles.btnClaveCancel} onPress={cerrarClaveModal}>
                <Text style={styles.btnClaveCancelText}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.btnClaveOk} onPress={handleValidarClaveEspecial}>
                <Unlock size={14} color="#FFFFFF" />
                <Text style={styles.btnClaveOkText}>Desbloquear</Text>
              </TouchableOpacity>
            </View>
          </View>
        </TouchableOpacity>
      </AppModal>

      <Toast visible={toastVisible} message={toastMsg} type={toastType} onDismiss={() => setToastVisible(false)} />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAF9',
  },
  scrollContent: {
    gap: 16,
    width: '100%',
    alignSelf: 'center',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 12,
  },
  headerTitleCol: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: '#17212B',
  },
  subtitle: {
    fontSize: 13,
    color: '#64716D',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  btnLock: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    height: 36,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#FCA5A5',
    backgroundColor: '#FEF2F2',
  },
  btnLockText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#B42318',
  },
  bannerCerrado: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 8,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  bannerCerradoText: {
    flex: 1,
    fontSize: 12.5,
    color: '#991B1B',
  },
  btnBannerClave: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    height: 32,
    borderRadius: 6,
    backgroundColor: '#B42318',
  },
  btnBannerClaveText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  kpiStrip: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 8,
    padding: 14,
    flexWrap: 'wrap',
  },
  kpiCell: {
    flex: 1,
    minWidth: 140,
    paddingHorizontal: 12,
  },
  kpiCellDivider: {
    borderLeftWidth: 1,
    borderLeftColor: '#E2E8F0',
  },
  kpiLabel: {
    fontSize: 11.5,
    fontWeight: '500',
    color: '#64716D',
    marginBottom: 2,
  },
  kpiValue: {
    fontSize: 18,
    fontWeight: '700',
    color: '#17212B',
  },
  filterRow: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
    alignItems: 'center',
  },
  filterSearchCol: {
    minWidth: 160,
    flex: 1.4,
  },
  filterViewCol: {
    minWidth: 145,
    flexShrink: 0,
  },
  filterCol: {
    minWidth: 135,
    flex: 1,
  },
  filterDateCol: {
    minWidth: 145,
    flex: 1.1,
  },
  disparadorFecha: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 36,
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 10,
    gap: 6,
    ...(Platform.OS === 'web' ? { cursor: 'pointer' } : {}),
  },
  disparadorFechaTexto: {
    fontSize: 12.5,
    flex: 1,
    fontFamily: Fonts.regular,
  },
  filterDate: {
    width: 140,
  },
  tabsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    paddingBottom: 8,
  },
  tabsLeft: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
  },
  tab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 6,
  },
  tabActive: {
    backgroundColor: '#E6F4EA',
  },
  tabText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#64716D',
  },
  tabTextActive: {
    color: '#066447',
    fontWeight: '700',
  },
  tabCount: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 10,
    backgroundColor: '#E2E8F0',
  },
  tabCountActive: {
    backgroundColor: '#066447',
  },
  tabCountText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#475569',
  },
  tabCountTextActive: {
    color: '#FFFFFF',
  },
  chipsRow: {
    flexDirection: 'row',
    gap: 6,
  },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 14,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  chipActive: {
    backgroundColor: '#E6F4EA',
    borderColor: '#066447',
  },
  chipText: {
    fontSize: 11.5,
    color: '#475569',
    fontWeight: '500',
  },
  chipTextActive: {
    color: '#066447',
    fontWeight: '700',
  },
  loadingBox: {
    padding: 40,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  loadingText: {
    fontSize: 13,
    color: '#64716D',
  },
  successBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 8,
    backgroundColor: '#DEF7EC',
    borderWidth: 1,
    borderColor: '#BCF0DA',
    flexWrap: 'wrap',
  },
  successText: {
    flex: 1,
    fontSize: 12.5,
    color: '#03543F',
  },
  btnSoft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    height: 32,
    borderRadius: 6,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  btnSoftText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#17212B',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    overflow: 'hidden',
  },
  gridToolbar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    backgroundColor: '#F8FAF9',
    flexWrap: 'wrap',
    gap: 10,
  },
  defaultsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#FAFCFB',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    flexWrap: 'wrap',
  },
  defaultsLabel: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#64716D',
  },
  thRow: {
    flexDirection: 'row',
    backgroundColor: '#F8FAF9',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    paddingVertical: 8,
    paddingHorizontal: 8,
    alignItems: 'center',
  },
  th: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#475569',
    paddingHorizontal: 4,
  },
  tr: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    paddingVertical: 8,
    paddingHorizontal: 8,
  },
  td: {
    paddingHorizontal: 4,
    justifyContent: 'center',
  },
  tdText: {
    fontSize: 12.5,
    color: '#17212B',
    paddingHorizontal: 4,
  },
  gridRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  indexText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#64716D',
    textAlign: 'center',
  },
  cellInput: {
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 4,
    paddingHorizontal: 6,
    height: 32,
    fontSize: 12,
    backgroundColor: '#FFFFFF',
  },
  cellRight: {
    textAlign: 'right',
  },
  cellStrong: {
    fontWeight: '700',
  },
  money: {
    color: '#066447',
    fontWeight: '700',
  },
  num: {
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
  iconBtn: {
    width: 30,
    height: 30,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  gridFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 12,
    backgroundColor: '#F8FAF9',
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    flexWrap: 'wrap',
    gap: 10,
  },
  footerItem: {
    fontSize: 12,
    color: '#64716D',
  },
  footerStrong: {
    fontWeight: '700',
    color: '#17212B',
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
    backgroundColor: '#F1F5F9',
    alignSelf: 'flex-start',
  },
  badgeOk: {
    backgroundColor: '#DEF7EC',
  },
  badgeWarn: {
    backgroundColor: '#FEF08A',
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#475569',
  },
  badgeTextOk: {
    color: '#03543F',
  },
  badgeTextWarn: {
    color: '#854D0E',
  },
  rowActions: {
    flexDirection: 'row',
    gap: 4,
    alignItems: 'center',
  },
  rowBtn: {
    width: 28,
    height: 28,
    borderRadius: 4,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F1F5F9',
  },
  emptyRow: {
    padding: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyRowText: {
    fontSize: 13,
    color: '#94A3B8',
  },
  formContainer: {
    padding: 8,
    gap: 14,
  },
  formRow: {
    flexDirection: 'row',
    gap: 12,
    flexWrap: 'wrap',
  },
  formCol: {
    flex: 1,
    minWidth: 180,
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  labelText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#17212B',
  },
  linkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  linkBtnText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: Colors.primary,
  },
  calcBox: {
    backgroundColor: '#F8FAF9',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 12,
    gap: 10,
  },
  tramoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  resumenBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#DEF7EC',
    padding: 8,
    borderRadius: 6,
  },
  resumenText: {
    fontSize: 12,
    color: '#03543F',
  },
  toggleMore: {
    paddingVertical: 6,
  },
  toggleMoreText: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.primary,
  },
  reciboHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    paddingBottom: 12,
    marginBottom: 12,
  },
  reciboCompany: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
  },
  reciboDoc: {
    fontSize: 11.5,
    color: '#64748B',
  },
  reciboNro: {
    alignItems: 'flex-end',
  },
  reciboNroLabel: {
    fontSize: 9.5,
    color: '#64748B',
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  reciboNroVal: {
    fontSize: 13,
    fontWeight: '800',
    color: '#1D4ED8',
  },
  reciboRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 7,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  reciboRowPlain: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  reciboKey: {
    fontSize: 12,
    color: '#475569',
    fontWeight: '500',
  },
  reciboVal: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#0F172A',
  },
  reciboTotals: {
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    padding: 12,
    marginTop: 12,
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  reciboTotalLine: {
    borderTopWidth: 1,
    borderTopColor: '#CBD5E1',
    paddingTop: 8,
    marginTop: 6,
  },
  reciboTotalLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  reciboTotalVal: {
    fontSize: 15,
    fontWeight: '800',
    color: '#047857',
  },
  reciboObs: {
    fontSize: 11.5,
    color: '#64748B',
    marginTop: 10,
    fontStyle: 'italic',
  },
  reciboFirmas: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 24,
    gap: 20,
  },
  firmaBox: {
    flex: 1,
    alignItems: 'center',
  },
  firmaLine: {
    width: '100%',
    height: 1,
    backgroundColor: '#94A3B8',
    marginBottom: 4,
  },
  firmaTitle: {
    fontSize: 10.5,
    color: '#475569',
    fontWeight: '500',
  },
  advisorItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  advisorName: {
    fontSize: 13,
    fontWeight: '600',
    color: '#17212B',
  },
  advisorSub: {
    fontSize: 11.5,
    color: '#64716D',
  },
  advisorChoose: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.primary,
  },
  claveOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  claveBox: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    overflow: 'hidden',
  },
  claveHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    backgroundColor: '#FEF2F2',
  },
  claveTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#991B1B',
  },
  claveSub: {
    fontSize: 11.5,
    color: '#B91C1C',
  },
  claveHelp: {
    fontSize: 12.5,
    color: '#475569',
    marginBottom: 12,
  },
  claveInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 6,
    paddingHorizontal: 10,
    height: 40,
    backgroundColor: '#FFFFFF',
  },
  claveInputError: {
    borderColor: '#B42318',
  },
  claveInput: {
    flex: 1,
    fontSize: 13,
    paddingHorizontal: 8,
    height: '100%',
  },
  claveError: {
    fontSize: 11.5,
    color: '#B42318',
    marginTop: 6,
  },
  claveFooter: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    padding: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    backgroundColor: '#F8FAF9',
  },
  btnClaveCancel: {
    paddingHorizontal: 12,
    height: 34,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnClaveCancelText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  btnClaveOk: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    height: 34,
    borderRadius: 6,
    backgroundColor: '#B42318',
  },
  btnClaveOkText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  btnOpen: {
    paddingHorizontal: 10,
    height: 30,
    borderRadius: 4,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnOpenText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  segmented: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderRadius: 6,
    padding: 2,
  },
  segmentedBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 4,
  },
  segmentedBtnActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    elevation: 1,
  },
  segmentedText: {
    fontSize: 12,
    color: '#64716D',
  },
  segmentedTextActive: {
    color: '#17212B',
    fontWeight: '600',
  },
  fichaVerticalLiquidacion: {
    borderRadius: 8,
    borderWidth: 1,
    padding: 12,
    gap: 8,
  },
  fichaVerticalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  fichaVerticalHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  fichaVerticalBadgeNumero: {
    width: 28,
    height: 28,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fichaVerticalNumeroTexto: {
    fontSize: 12,
    fontWeight: '700',
  },
  fichaVerticalTitulo: {
    fontSize: 13,
    fontWeight: '700',
  },
  fichaVerticalSubtitulo: {
    fontSize: 11.5,
  },
  fichaVerticalCuerpo: {
    borderTopWidth: 1,
    borderBottomWidth: 1,
    paddingVertical: 8,
    gap: 6,
  },
  fichaVerticalFilaDato: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  fichaVerticalEtiqueta: {
    fontSize: 12,
  },
  fichaVerticalValor: {
    fontSize: 12.5,
  },
  fichaVerticalAcciones: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  fichaVerticalBotonRecibo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    borderWidth: 1,
  },
  fichaVerticalBotonReciboTexto: {
    fontSize: 11.5,
    fontWeight: '600',
  },
});

export default PlanillaComisionScreen;