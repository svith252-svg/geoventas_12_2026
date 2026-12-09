import AppModal from '../components/ui/AppModal';
import { VentanaModal } from '../components/ui/VentanaModal';
import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  Animated,
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Platform,
  Alert,
} from 'react-native';
import { useResponsive } from '../hooks/useResponsive';
import {
  Download,
  Printer,
  Edit3,
  Trash2,
  Search,
  X,
  PlusCircle,
  RotateCcw,
  CheckCircle2,
  BadgeCheck,
} from 'lucide-react-native';
import { Colors } from '../constants/Colors';
import { Fonts } from '../constants/Typography';
import {
  Button,
  Input,
  MoneyInput,
  DateInput,
  Select,
  Chip,
  Card,
  DataTable,
  ColumnDef,
  Modal,
  Toast,
} from '../components/ui';
import api from '../services/api';
import { useTheme } from '../services/themeService';
import { Cliente, Empresa } from '../types';
import { formatCurrency, todayLimaShort } from '../utils/format';
import { PRINT_STYLES } from '../utils/print';
import { useTranslation } from 'react-i18next';

export interface IngresoDiario {
  id: string;
  fecha: string; // formato dd/mm/aa
  descripcion: string;
  monto: number;
  tipoIngreso?: string;
  proyectoId?: string;
  proyectoTitulo?: string;
  manzanaId?: string;
  manzanaNombre?: string;
  numeroLote?: string;
  clienteNombre?: string;
  metodoPago: string;
  nroOperacion?: string;
  clienteId?: string;
  loteId?: string;
}

function mapearIngreso(item: any): IngresoDiario {
  return {
    ...item,
    id: String(item.id),
    nroOperacion: item.numeroOperacion || '',
    proyectoTitulo: item.proyectoTitulo || item.proyectoNombre,
    manzanaNombre: item.manzanaNombre,
    numeroLote: item.numeroLote || item.loteNumero,
  };
}

const TIPOS_INGRESO_OPCIONES = [
  { label: 'Comisión', value: 'Comisión' },
  { label: 'Cuota de financiamiento', value: 'Cuota' },
  { label: 'Mora', value: 'Mora' },
  { label: 'Otro', value: 'Otro' },
  { label: 'Préstamo', value: 'Préstamo' },
  { label: 'Separación / Inicial', value: 'Separación' },
];

const METODOS_PAGO_OPCIONES = [
  { label: 'Efectivo', value: 'Efectivo' },
  { label: 'Transferencia Bancaria', value: 'Transferencia' },
  { label: 'Depósito Bancario', value: 'Depósito Bancario' },
  { label: 'Yape / Plin', value: 'Yape' },
  { label: 'Tarjeta de Crédito / Débito', value: 'Tarjeta' },
];

const OPCIONES_METODO_FILTRO = [
  { label: 'Todos los métodos', value: '' },
  ...METODOS_PAGO_OPCIONES,
];

const OPCIONES_PERIODO = [
  { label: 'Todo el historial', value: 'todo' },
  { label: 'Hoy', value: 'hoy' },
  { label: 'Esta semana', value: 'semana' },
  { label: 'Este mes', value: 'mes' },
  { label: 'Últimos 30 días', value: '30dias' },
  { label: 'Personalizado', value: 'personalizado' },
];

// Convierte una fecha a formato dd/mm/aa
const aFechaCorta = (d: Date): string => {
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const aa = String(d.getFullYear()).slice(-2);
  return `${dd}/${mm}/${aa}`;
};

// Devuelve el rango dd/mm/aa de un período rápido
const rangoDePeriodo = (periodo: string): { desde: string; hasta: string } => {
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  if (periodo === 'hoy') {
    return { desde: aFechaCorta(hoy), hasta: aFechaCorta(hoy) };
  }
  if (periodo === 'semana') {
    const lunes = new Date(hoy);
    lunes.setDate(hoy.getDate() - ((hoy.getDay() + 6) % 7));
    return { desde: aFechaCorta(lunes), hasta: aFechaCorta(hoy) };
  }
  if (periodo === 'mes') {
    return {
      desde: aFechaCorta(new Date(hoy.getFullYear(), hoy.getMonth(), 1)),
      hasta: aFechaCorta(hoy),
    };
  }
  if (periodo === '30dias') {
    const inicio = new Date(hoy);
    inicio.setDate(hoy.getDate() - 29);
    return { desde: aFechaCorta(inicio), hasta: aFechaCorta(hoy) };
  }
  return { desde: '', hasta: '' };
};

export const IngresosDiariosScreen: React.FC<{
  onBack?: () => void;
  onNavigate?: (screenName: string, params?: any) => void;
}> = ({ onBack, onNavigate }) => {
  const { t } = useTranslation();
  const { width, isMobile, isTablet } = useResponsive();

  // Integracion de tema activo y tokens semanticos
  const tema = useTheme();
  const tokensTema = tema.tokens;
  const colorFondo = tokensTema?.fondo || tema.backgroundColor || Colors.bgPage;
  const colorTarjeta = tokensTema?.superficie || tema.cardColor || Colors.cardBg;
  const colorBorde = tokensTema?.borde || tema.borderColor || Colors.border;
  const colorTexto = tokensTema?.texto || tema.textColor || Colors.textPrimary;
  const colorTextoSuave = tokensTema?.textoSuave || tema.textSecondary || Colors.textSecondary;
  const colorPrimario = tokensTema?.primario || tema.primaryColor || Colors.primary;
  const colorAcento = tokensTema?.acento || tema.accentColor || Colors.accent;
  const colorSuperficieSuave = tokensTema?.superficieSuave || tokensTema?.cabeceraFondo || Colors.bgLight;
  const colorError = tokensTema?.error || Colors.danger;

  // Puntos de quiebre responsive
  const isCompact = isMobile || isTablet;
  const anchoKpiCompacto = Math.min(280, width * 0.82);

  // Estado del modal de nuevo ingreso
  const [nuevoModalVisible, setNuevoModalVisible] = useState<boolean>(false);

  // Estado del formulario de registro
  const [fecha, setFecha] = useState<string>(todayLimaShort());
  const [descripcion, setDescripcion] = useState<string>('');
  const [monto, setMonto] = useState<string>('');
  const [montoNumerico, setMontoNumerico] = useState<number>(0);
  const [tipoIngreso, setTipoIngreso] = useState<string>('Otro');
  const [metodoPago, setMetodoPago] = useState<string>('Efectivo');
  const [nroOperacion, setNroOperacion] = useState<string>('');
  const [clienteNombre, setClienteNombre] = useState<string>('');
  const [clienteId, setClienteId] = useState<string>('');

  // Errores de validación
  const [formErrors, setFormErrors] = useState<{
    fecha?: string;
    descripcion?: string;
    monto?: string;
  }>({});

  // Catálogos desde el backend
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [empresa, setEmpresa] = useState<Empresa | null>(null);

  // Listado de ingresos
  const [ingresos, setIngresos] = useState<IngresoDiario[]>([]);

  // Filtros: valores en edición (borrador) y valores aplicados al pulsar "Buscar"
  const [filtroInput, setFiltroInput] = useState<string>('');
  const [filtroMetodo, setFiltroMetodo] = useState<string>('');
  const [filtroPeriodo, setFiltroPeriodo] = useState<string>('todo');
  const [filtroDesde, setFiltroDesde] = useState<string>('');
  const [filtroHasta, setFiltroHasta] = useState<string>('');
  const [filtros, setFiltros] = useState<{
    texto: string;
    metodo: string;
    desde: string;
    hasta: string;
  }>({ texto: '', metodo: '', desde: '', hasta: '' });

  // Toast de notificación
  const [toastVisible, setToastVisible] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const [toastType, setToastType] = useState<'success' | 'error' | 'info'>('success');

  const showToast = useCallback((msg: string, type: 'success' | 'error' | 'info' = 'success') => {
    setToastMessage(msg);
    setToastType(type);
    setToastVisible(true);
  }, []);

  // Modal de edición
  const [editModalVisible, setEditModalVisible] = useState<boolean>(false);
  const [editingItem, setEditingItem] = useState<IngresoDiario | null>(null);
  const [editErrors, setEditErrors] = useState<{ descripcion?: string; monto?: string; fecha?: string }>({});

  // Modal de confirmación de eliminación
  const [deleteModalVisible, setDeleteModalVisible] = useState<boolean>(false);
  const [itemToDelete, setItemToDelete] = useState<IngresoDiario | null>(null);

  // Estado de proceso
  const [guardando, setGuardando] = useState<boolean>(false);

  // Modal de éxito con barra de progreso
  const [successModal, setSuccessModal] = useState<{ visible: boolean; descripcion: string; monto: number; tipo: string }>(
    { visible: false, descripcion: '', monto: 0, tipo: '' }
  );
  const progressAnim = useRef(new Animated.Value(0)).current;

  const openSuccessModal = (desc: string, montoOk: number, tipo: string) => {
    progressAnim.setValue(0);
    setSuccessModal({ visible: true, descripcion: desc, monto: montoOk, tipo });
    Animated.timing(progressAnim, {
      toValue: 1,
      duration: 2400,
      useNativeDriver: false,
    }).start();
    setTimeout(() => setSuccessModal(prev => ({ ...prev, visible: false })), 2800);
  };

  // Cargar datos reales con AbortController
  useEffect(() => {
    const abortController = new AbortController();

    const cargarDatos = async () => {
      try {
        const [cliRes, empRes] = await Promise.all([
          api.getClientes(),
          api.getEmpresaPrincipal(),
        ]);

        if (abortController.signal.aborted) return;

        if (cliRes?.success && cliRes.data) {
          setClientes(cliRes.data);
        }
        if (empRes?.success && empRes.data) {
          setEmpresa(empRes.data);
        }

        const res = await api.getIngresosDiarios();
        if (abortController.signal.aborted) return;
        if (!res.success) throw new Error(res.message);
        const items = [...(res.data?.items || [])];
        for (let page = 2; page <= (res.data?.totalPaginas || 1); page++) {
          const siguiente = await api.getIngresosDiarios(page);
          if (abortController.signal.aborted) return;
          if (!siguiente.success) throw new Error(siguiente.message);
          items.push(...(siguiente.data?.items || []));
        }
        setIngresos(items.map(mapearIngreso));
      } catch (e) {
        showToast(e instanceof Error ? e.message : 'No se pudieron consultar los ingresos.', 'error');
      }
    };

    cargarDatos();

    return () => {
      abortController.abort();
    };
  }, []);

  // Validar y parsear fechas dd/mm/aa a Date
  const parseFecha = (str: string): Date | null => {
    const parts = (str || '').trim().split(/[/.-]/);
    if (parts.length === 3) {
      const day = parseInt(parts[0], 10);
      const month = parseInt(parts[1], 10) - 1;
      let year = parseInt(parts[2], 10);
      if (year < 100) year = year < 50 ? 2000 + year : 1900 + year;
      const d = new Date(year, month, day);
      if (!isNaN(d.getTime())) return d;
    }
    return null;
  };

  // Filtrado de ingresos (usa los filtros aplicados)
  const ingresosFiltrados = useMemo(() => {
    return ingresos.filter((item) => {
      // 1. Filtro por texto
      if (filtros.texto.trim()) {
        const query = filtros.texto.toLowerCase();
        const coincide =
          item.descripcion.toLowerCase().includes(query) ||
          (item.clienteNombre && item.clienteNombre.toLowerCase().includes(query)) ||
          (item.proyectoTitulo && item.proyectoTitulo.toLowerCase().includes(query)) ||
          (item.manzanaNombre && item.manzanaNombre.toLowerCase().includes(query)) ||
          (item.numeroLote && item.numeroLote.toLowerCase().includes(query)) ||
          (item.nroOperacion && item.nroOperacion.toLowerCase().includes(query)) ||
          item.metodoPago.toLowerCase().includes(query);
        if (!coincide) return false;
      }

      // 2. Filtro por método de pago
      if (filtros.metodo) {
        if (!(item.metodoPago || '').toLowerCase().includes(filtros.metodo.toLowerCase())) return false;
      }

      // 3. Filtro por fecha Desde
      if (filtros.desde.trim()) {
        const itemDate = parseFecha(item.fecha);
        const desdeDate = parseFecha(filtros.desde);
        if (itemDate && desdeDate) {
          desdeDate.setHours(0, 0, 0, 0);
          itemDate.setHours(0, 0, 0, 0);
          if (itemDate < desdeDate) return false;
        }
      }

      // 4. Filtro por fecha Hasta
      if (filtros.hasta.trim()) {
        const itemDate = parseFecha(item.fecha);
        const hastaDate = parseFecha(filtros.hasta);
        if (itemDate && hastaDate) {
          hastaDate.setHours(23, 59, 59, 999);
          itemDate.setHours(0, 0, 0, 0);
          if (itemDate > hastaDate) return false;
        }
      }

      return true;
    }).sort((a, b) => {
      const dA = parseFecha(a.fecha);
      const dB = parseFecha(b.fecha);
      if (!dA && !dB) return 0;
      if (!dA) return 1;
      if (!dB) return -1;
      return dB.getTime() - dA.getTime(); // descendente: más reciente primero
    });
  }, [ingresos, filtros]);

  // Cálculos de KPIs (Efectivo + Transferencia + Otros = Total)
  const totalMontoFiltrado = useMemo(() => {
    return ingresosFiltrados.reduce((acc, curr) => acc + (Number(curr.monto) || 0), 0);
  }, [ingresosFiltrados]);

  const { totalEfectivo, totalTransferencia, totalOtros } = useMemo(() => {
    let ef = 0;
    let tr = 0;
    let ot = 0;
    ingresosFiltrados.forEach((item) => {
      const m = (item.metodoPago || '').toLowerCase();
      const val = Number(item.monto) || 0;
      if (m.includes('efectivo')) {
        ef += val;
      } else if (m.includes('transferencia')) {
        tr += val;
      } else {
        ot += val;
      }
    });
    return { totalEfectivo: ef, totalTransferencia: tr, totalOtros: ot };
  }, [ingresosFiltrados]);

  const tieneFiltrosActivos =
    filtros.texto.length > 0 ||
    filtros.metodo.length > 0 ||
    filtros.desde.length > 0 ||
    filtros.hasta.length > 0;

  const aplicarFiltros = () => {
    setFiltros({
      texto: filtroInput.trim(),
      metodo: filtroMetodo,
      desde: filtroDesde,
      hasta: filtroHasta,
    });
  };

  const limpiarFiltros = () => {
    setFiltroInput('');
    setFiltroMetodo('');
    setFiltroPeriodo('todo');
    setFiltroDesde('');
    setFiltroHasta('');
    setFiltros({ texto: '', metodo: '', desde: '', hasta: '' });
  };

  const alCambiarPeriodo = (valor: string) => {
    setFiltroPeriodo(valor);
    if (valor !== 'personalizado') {
      const rango = rangoDePeriodo(valor);
      setFiltroDesde(rango.desde);
      setFiltroHasta(rango.hasta);
    }
  };

  // Limpia el formulario de registro
  const limpiarFormulario = () => {
    setFecha(todayLimaShort());
    setDescripcion('');
    setMonto('');
    setMontoNumerico(0);
    setTipoIngreso('Otro');
    setMetodoPago('Efectivo');
    setNroOperacion('');
    setClienteNombre('');
    setClienteId('');
    setFormErrors({});
  };

  // Abrir modal de registro de nuevo ingreso
  const abrirNuevoModal = () => {
    limpiarFormulario();
    setNuevoModalVisible(true);
  };

  // Registrar nuevo ingreso
  const handleRegistrarIngreso = async () => {
    if (guardando) return;
    const errs: { fecha?: string; descripcion?: string; monto?: string } = {};

    if (!fecha.trim()) {
      errs.fecha = 'La fecha es obligatoria';
    } else if (!parseFecha(fecha)) {
      errs.fecha = 'Formato dd/mm/aa inválido';
    }

    if (!descripcion.trim()) {
      errs.descripcion = 'La descripción o concepto es requerida';
    }

    const mVal = montoNumerico || parseFloat(monto) || 0;
    if (mVal <= 0) {
      errs.monto = 'Ingrese un monto mayor a 0';
    }

    if (Object.keys(errs).length > 0) {
      setFormErrors(errs);
      return;
    }

    setFormErrors({});
    setGuardando(true);

    try {
      const nuevoIngreso: IngresoDiario = {
        id: `ing-${Date.now()}`,
        fecha: fecha.trim(),
        descripcion: descripcion.trim(),
        monto: mVal,
        tipoIngreso: tipoIngreso || 'Otro',
        clienteNombre: clienteNombre.trim() || undefined,
        metodoPago: metodoPago || 'Efectivo',
        nroOperacion: nroOperacion.trim() || undefined,
      };

      const res = await api.crearIngresoDiario({
        ...nuevoIngreso,
        tipoIngreso: nuevoIngreso.tipoIngreso,
        proyectoId: null,
        manzanaId: null,
        loteId: null,
        clienteId: clienteId || null,
        numeroOperacion: nuevoIngreso.nroOperacion || null,
      });
      if (!res.success || !res.data) throw new Error(res.message || 'No se guardó el ingreso.');
      setIngresos(prev => [mapearIngreso(res.data), ...prev]);

      // Limpiar formulario y cerrar modal
      limpiarFormulario();
      setNuevoModalVisible(false);

      openSuccessModal(descripcion.trim(), mVal, tipoIngreso || 'Otro');
      showToast('Ingreso registrado correctamente en tesorería', 'success');
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'No se pudo guardar el ingreso.', 'error');
    } finally {
      setGuardando(false);
    }
  };

  // Modal de edición
  const abrirEditar = (item: IngresoDiario) => {
    setEditingItem({ ...item });
    setEditErrors({});
    setEditModalVisible(true);
  };

  const guardarEdicion = async () => {
    if (!editingItem || guardando) return;

    const errs: { descripcion?: string; monto?: string; fecha?: string } = {};
    if (!editingItem.descripcion.trim()) errs.descripcion = 'Descripción requerida';
    if (!editingItem.monto || editingItem.monto <= 0) errs.monto = 'Monto debe ser mayor a 0';
    if (!editingItem.fecha.trim() || !parseFecha(editingItem.fecha)) errs.fecha = 'Fecha inválida (dd/mm/aa)';

    if (Object.keys(errs).length > 0) {
      setEditErrors(errs);
      return;
    }

    setGuardando(true);
    try {
      const res = await api.actualizarIngresoDiario(editingItem.id, {
        ...editingItem,
        proyectoId: null,
        manzanaId: null,
        loteId: null,
        numeroOperacion: editingItem.nroOperacion || null,
      });
      if (!res.success || !res.data) throw new Error(res.message || 'No se guardaron los cambios.');
      setIngresos(prev => prev.map(i => i.id === editingItem.id ? mapearIngreso(res.data) : i));
      setEditModalVisible(false);
      setEditingItem(null);
      showToast('Ingreso actualizado en la base de datos', 'success');
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'No se pudo actualizar.', 'error');
    } finally {
      setGuardando(false);
    }
  };

  // Modal de eliminación
  const confirmarEliminar = (item: IngresoDiario) => {
    setItemToDelete(item);
    setDeleteModalVisible(true);
  };

  const ejecutarEliminar = async () => {
    if (!itemToDelete || guardando) return;
    setGuardando(true);
    try {
      const res = await api.eliminarIngresoDiario(itemToDelete.id);
      if (!res.success) throw new Error(res.message || 'No se pudo eliminar el ingreso.');
      setIngresos(prev => prev.filter(i => i.id !== itemToDelete.id));
      setDeleteModalVisible(false);
      setItemToDelete(null);
      showToast('Ingreso anulado en la base de datos', 'success');
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'No se pudo eliminar.', 'error');
    } finally {
      setGuardando(false);
    }
  };

  // Exportar Excel (.CSV)
  const handleExportarExcel = () => {
    if (ingresosFiltrados.length === 0) {
      VentanaModal.alerta('Sin Datos', 'No hay ingresos para exportar.');
      return;
    }

    let csv = 'Fecha,Tipo de Ingreso,Descripcion,Cliente,Metodo de Pago,Nro Operacion,Monto (S/)\n';
    ingresosFiltrados.forEach((i) => {
      csv += `"${i.fecha}","${i.tipoIngreso || 'Otro'}","${i.descripcion.replace(/"/g, '""')}","${i.clienteNombre || ''}","${i.metodoPago}","${i.nroOperacion || ''}",${i.monto.toFixed(2)}\n`;
    });
    csv += `"TOTAL","TOTAL OTROS INGRESOS","","","",${totalMontoFiltrado.toFixed(2)}\n`;

    if (Platform.OS === 'web') {
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `Otros_Ingresos_${new Date().toISOString().slice(0, 10)}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      showToast('Archivo Excel (.CSV) generado con éxito');
    } else {
      VentanaModal.alerta('Éxito', 'Exportación generada.');
    }
  };

  // Imprimir informe oficial en soles
  const handleImprimir = () => {
    if (Platform.OS === 'web') {
      const empNombre = empresa?.nombre || 'GeoVentas Inmobiliaria S.A.C.';
      const empRuc = empresa?.ruc || '20601234567';
      const empDir = empresa?.direccion || 'Av. La Molina 1250, Lima, Perú';
      const empTel = empresa?.telefono || '+51 987 654 321';
      const fechaActual = new Date().toLocaleString('es-PE', { timeZone: 'America/Lima' });

      let rowsHtml = '';
      ingresosFiltrados.forEach((item, idx) => {
        rowsHtml += `
          <tr style="background-color: ${idx % 2 === 0 ? '#FFFFFF' : '#F9FAFB'};">
            <td style="text-align: left; font-weight: 500; color: #111827;">${item.fecha}</td>
            <td style="font-weight: 600; color: #111827;">${item.descripcion}</td>
            <td>${item.clienteNombre || '-'}</td>
            <td style="text-align: center;"><span style="background: #F3F4F6; color: #374151; padding: 2px 8px; border-radius: 4px; font-weight: 600; font-size: 11px;">${item.metodoPago}</span></td>
            <td style="text-align: center; color: #6B7280;">${item.nroOperacion || '-'}</td>
            <td style="text-align: right; font-weight: 700; color: #111827; font-variant-numeric: tabular-nums;">${formatCurrency(item.monto)}</td>
          </tr>
        `;
      });

      const printWindow = window.open('', '_blank');
      if (!printWindow) {
        VentanaModal.alerta('Atención', 'Por favor habilite las ventanas emergentes para imprimir.');
        return;
      }

      printWindow.document.write(`
        <!DOCTYPE html>
        <html lang="es">
          <head>
            <meta charset="utf-8" />
            <title>Informe de Otros Ingresos - ${empNombre}</title>
            <style>
              @page { size: portrait; margin: 12mm; }
              body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; margin: 0; padding: 12px; color: #111827; }
              .header { border-bottom: 2px solid #1F2937; padding-bottom: 10px; margin-bottom: 14px; display: flex; justify-content: space-between; align-items: center; }
              .header-title h1 { margin: 0; font-size: 17px; color: #111827; letter-spacing: -0.2px; }
              .header-title p { margin: 3px 0 0 0; font-size: 11px; color: #6B7280; }
              .header-empresa { text-align: right; font-size: 11px; color: #374151; }
              .summary-cards { display: flex; gap: 10px; margin-bottom: 14px; }
              .card { flex: 1; background: #F9FAFB; border: 1px solid #E5E7EB; border-radius: 6px; padding: 8px 12px; }
              .card span { font-size: 10.5px; color: #6B7280; font-weight: 600; display: block; margin-bottom: 2px; }
              .card strong { font-size: 15px; color: #111827; }
              table { width: 100%; border-collapse: collapse; font-size: 11px; margin-top: 10px; border: 1px solid #E5E7EB; }
              th { background-color: #F3F4F6; color: #374151; padding: 8px 10px; text-align: left; font-size: 11px; font-weight: 700; border-bottom: 1px solid #D1D5DB; }
              td { padding: 7px 10px; border-bottom: 1px solid #E5E7EB; }
              .total-row { background: #1F2937; color: #FFFFFF; font-weight: bold; }
              .total-row td { color: #FFFFFF; padding: 9px 10px; }
              .footer { margin-top: 24px; display: flex; justify-content: space-between; font-size: 10px; color: #6B7280; border-top: 1px solid #E5E7EB; padding-top: 8px; }
              ${PRINT_STYLES}
            </style>
          </head>
          <body>
            <div class="header">
              <div class="header-title">
                <h1>Informe de Otros Ingresos</h1>
                <p>Fecha de emisión: ${fechaActual}</p>
              </div>
              <div class="header-empresa">
                <strong>${empNombre}</strong><br/>
                RUC: ${empRuc}<br/>
                ${empDir} • Tel: ${empTel}
              </div>
            </div>

            <div class="summary-cards">
              <div class="card">
                <span>Total recaudado</span>
                <strong>${formatCurrency(totalMontoFiltrado)}</strong>
              </div>
              <div class="card">
                <span>Operaciones registradas</span>
                <strong>${ingresosFiltrados.length} registros</strong>
              </div>
              <div class="card">
                <span>Efectivo / Transferencia / Otros</span>
                <strong style="font-size: 12px;">Ef: ${formatCurrency(totalEfectivo)} · Tr: ${formatCurrency(totalTransferencia)} · Ot: ${formatCurrency(totalOtros)}</strong>
              </div>
            </div>

            <table>
              <thead>
                <tr>
                  <th style="width: 12%;">Fecha</th>
                  <th style="width: 32%;">Descripción / Concepto</th>
                  <th style="width: 20%;">Cliente</th>
                  <th style="width: 12%; text-align: center;">Método</th>
                  <th style="width: 10%; text-align: center;">N° Op.</th>
                  <th style="width: 14%; text-align: right;">Monto</th>
                </tr>
              </thead>
              <tbody>
                ${rowsHtml}
                <tr class="total-row">
                  <td colspan="5" style="text-align: right; padding-right: 14px;">TOTAL OTROS INGRESOS:</td>
                  <td style="text-align: right;">${formatCurrency(totalMontoFiltrado)}</td>
                </tr>
              </tbody>
            </table>

            <div class="footer">
              <span>GeoVentas ERP · Módulo Tesorería</span>
              <span>Página 1 de 1</span>
            </div>
          </body>
        </html>
      `);
      printWindow.document.close();
      setTimeout(() => {
        printWindow.focus();
        printWindow.print();
      }, 350);
    } else {
      VentanaModal.alerta('Impresión', 'Disponible en entorno Web.');
    }
  };

  // Definición de columnas de la DataTable con soporte de temas
  const tableColumns: ColumnDef<IngresoDiario>[] = useMemo(
    () => [
      {
        key: 'fecha',
        header: 'Fecha',
        width: 90,
        align: 'left',
        render: (item) => (
          <Text style={[styles.cellFecha, { color: colorTexto }]}>{item.fecha}</Text>
        ),
      },
      {
        key: 'descripcion',
        header: 'Descripción / concepto',
        minWidth: 200,
        flex: 1,
        align: 'left',
        render: (item) => (
          <Text style={[styles.cellDescripcion, { color: colorTexto }]} numberOfLines={1}>
            {item.descripcion}
          </Text>
        ),
      },
      {
        key: 'clienteNombre',
        header: 'Cliente',
        width: 170,
        align: 'left',
        render: (item) => (
          <Text style={[styles.cellCliente, { color: colorTexto }]} numberOfLines={1}>
            {item.clienteNombre || '-'}
          </Text>
        ),
      },
      {
        key: 'metodoPago',
        header: 'Método',
        width: 110,
        align: 'center',
        render: (item) => (
          <Chip label={item.metodoPago} variant={item.metodoPago} size="sm" />
        ),
      },
      {
        key: 'nroOperacion',
        header: 'N° operación',
        width: 115,
        align: 'center',
        render: (item) => (
          <Text style={[styles.cellNroOperacion, { color: colorTextoSuave }]} numberOfLines={1}>
            {item.nroOperacion || '-'}
          </Text>
        ),
      },
      {
        key: 'monto',
        header: 'Monto',
        width: 120,
        align: 'right',
        render: (item) => (
          <Text style={[styles.cellMonto, { color: colorAcento }]}>
            + {formatCurrency(item.monto)}
          </Text>
        ),
      },
      {
        key: 'acciones',
        header: 'Acción',
        width: 75,
        align: 'center',
        render: (item) => (
          <View style={styles.actionRow}>
            <TouchableOpacity
              style={[styles.actionBtn, { backgroundColor: colorTarjeta, borderColor: colorBorde }]}
              onPress={() => abrirEditar(item)}
              accessibilityLabel="Editar ingreso"
              accessibilityRole="button"
            >
              <Edit3 size={13} color={colorTextoSuave} />
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.actionBtn, { backgroundColor: colorTarjeta, borderColor: colorBorde }]}
              onPress={() => confirmarEliminar(item)}
              accessibilityLabel="Eliminar ingreso"
              accessibilityRole="button"
            >
              <Trash2 size={13} color={colorError} />
            </TouchableOpacity>
          </View>
        ),
      },
    ],
    [colorTexto, colorTextoSuave, colorAcento, colorTarjeta, colorBorde, colorError]
  );

  // Tarjetas de totales (se reutilizan en escritorio y en el carrusel compacto)
  const tarjetaTotal = (
    <View
      style={[
        styles.kpiCard,
        styles.kpiCardDestacada,
        {
          backgroundColor: colorTarjeta,
          borderColor: colorBorde,
          borderLeftColor: colorPrimario,
        },
        isCompact ? { width: anchoKpiCompacto } : { flex: 1 },
      ]}
    >
      <Text style={[styles.kpiLabel, { color: colorTextoSuave }]}>
        {t('ingresosDiarios.totalDay', 'Total otros ingresos (filtrado)')}
      </Text>
      <Text style={[styles.kpiValor, { color: colorTexto }]}>{formatCurrency(totalMontoFiltrado)}</Text>
      <Text style={[styles.kpiSub, { color: colorTextoSuave }]}>
        {tieneFiltrosActivos ? 'Según los filtros aplicados' : 'Acumulado registrado'}
      </Text>
    </View>
  );

  const tarjetaRegistros = (
    <View
      style={[
        styles.kpiCard,
        {
          backgroundColor: colorTarjeta,
          borderColor: colorBorde,
        },
        isCompact ? { width: anchoKpiCompacto } : { flex: 1 },
      ]}
    >
      <Text style={[styles.kpiLabel, { color: colorTextoSuave }]}>N.º de registros</Text>
      <Text style={[styles.kpiValor, { color: colorTexto }]}>{ingresosFiltrados.length}</Text>
      <Text style={[styles.kpiSub, { color: colorTextoSuave }]}>
        {ingresosFiltrados.length === 1 ? 'ingreso registrado' : 'ingresos registrados'}
      </Text>
    </View>
  );

  const tarjetaMedios = (
    <View
      style={[
        styles.kpiCard,
        {
          backgroundColor: colorTarjeta,
          borderColor: colorBorde,
        },
        isCompact ? { width: anchoKpiCompacto } : { flex: 1 },
      ]}
    >
      <Text style={[styles.kpiLabel, { color: colorTextoSuave }]}>Efectivo / Transferencia</Text>
      <View style={styles.kpiMediosFila}>
        <View style={styles.kpiMedio}>
          <Text style={[styles.kpiMedioEtiqueta, { color: colorTextoSuave }]}>Efectivo</Text>
          <Text
            style={[styles.kpiMedioValor, { color: colorTexto }]}
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {formatCurrency(totalEfectivo)}
          </Text>
        </View>
        <View style={styles.kpiMedio}>
          <Text style={[styles.kpiMedioEtiqueta, { color: colorTextoSuave }]}>Transferencia</Text>
          <Text
            style={[styles.kpiMedioValor, { color: colorTexto }]}
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {formatCurrency(totalTransferencia)}
          </Text>
        </View>
        <View style={styles.kpiMedio}>
          <Text style={[styles.kpiMedioEtiqueta, { color: colorTextoSuave }]}>Otros</Text>
          <Text
            style={[styles.kpiMedioValor, { color: colorTexto }]}
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {formatCurrency(totalOtros)}
          </Text>
        </View>
      </View>
    </View>
  );

  return (
    <View style={[styles.container, { backgroundColor: colorFondo }]}>
      <Toast
        visible={toastVisible}
        message={toastMessage}
        type={toastType}
        onDismiss={() => setToastVisible(false)}
      />

      {/* ===== MODAL DE CONFIRMACIÓN DE REGISTRO ===== */}
      <AppModal legacyContent
        visible={successModal.visible}
        transparent
        animationType="fade"
        onRequestClose={() => setSuccessModal(p => ({ ...p, visible: false }))}
      >
        <View style={styles.smOverlay}>
          <View style={[styles.smCard, { backgroundColor: colorTarjeta, borderColor: colorBorde }]}>
            <View style={styles.smHeaderRow}>
              <BadgeCheck size={20} color={colorAcento} strokeWidth={2} />
              <Text style={[styles.smTitle, { color: colorTexto }]}>Ingreso registrado</Text>
            </View>
            <Text style={[styles.smSubtitle, { color: colorTextoSuave }]}>El ingreso se guardó correctamente en el sistema.</Text>

            {/* Detalle del ingreso */}
            <View style={[styles.smDetail, { backgroundColor: colorSuperficieSuave, borderColor: colorBorde }]}>
              <View style={styles.smDetailRow}>
                <Text style={[styles.smDetailLabel, { color: colorTextoSuave }]}>Tipo</Text>
                <Text style={[styles.smDetailVal, { color: colorTexto }]}>{successModal.tipo}</Text>
              </View>
              <View style={styles.smDetailRow}>
                <Text style={[styles.smDetailLabel, { color: colorTextoSuave }]}>Descripción</Text>
                <Text style={[styles.smDetailVal, { color: colorTexto }]} numberOfLines={1}>{successModal.descripcion}</Text>
              </View>
              <View style={styles.smDetailRow}>
                <Text style={[styles.smDetailLabel, { color: colorTextoSuave }]}>Monto</Text>
                <Text style={[styles.smDetailVal, styles.smMonto, { color: colorAcento }]}>
                  S/ {successModal.monto.toLocaleString('es-PE', { minimumFractionDigits: 2 })}
                </Text>
              </View>
            </View>

            {/* Barra de progreso */}
            <View style={[styles.smProgressTrack, { backgroundColor: colorBorde }]}>
              <Animated.View
                style={[
                  styles.smProgressBar,
                  {
                    backgroundColor: colorAcento,
                    width: progressAnim.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }),
                  },
                ]}
              />
            </View>
            <Text style={[styles.smProgressLabel, { color: colorTextoSuave }]}>Cerrando automáticamente…</Text>

            <TouchableOpacity
              style={[styles.smCloseBtn, { backgroundColor: colorPrimario }]}
              onPress={() => setSuccessModal(p => ({ ...p, visible: false }))}
            >
              <Text style={styles.smCloseBtnText}>Cerrar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </AppModal>

      {/* ===== CONTENIDO SIN SCROLL DE PÁGINA ===== */}
      <View style={[styles.contenido, isMobile && styles.contenidoMovil]}>
        {/* 1. TARJETAS DE TOTALES */}
        {isCompact ? (
          <View style={styles.kpiCarruselWrap}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.kpiCarrusel}
            >
              {tarjetaTotal}
              {tarjetaRegistros}
              {tarjetaMedios}
            </ScrollView>
          </View>
        ) : (
          <View style={styles.kpiFila}>
            {tarjetaTotal}
            {tarjetaRegistros}
            {tarjetaMedios}
          </View>
        )}

        {/* 2. FILA DE ACCIONES */}
        <View style={styles.accionesFila}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Button
              title="Nuevo ingreso"
              icon={<PlusCircle size={15} color="#FFFFFF" />}
              variant="primary"
              size="sm"
              onPress={abrirNuevoModal}
              accessibilityLabel="Nuevo ingreso"
            />
          </View>

          <View style={styles.accionesDerecha}>
            <Button
              title={isMobile ? 'Excel' : 'Exportar Excel'}
              icon={<Download size={14} color={colorTextoSuave} />}
              variant="outline"
              size="sm"
              onPress={handleExportarExcel}
              accessibilityLabel="Exportar Excel"
            />
            <Button
              title={isMobile ? 'Imprimir' : 'Imprimir informe'}
              icon={<Printer size={14} color={colorTextoSuave} />}
              variant="outline"
              size="sm"
              onPress={handleImprimir}
              accessibilityLabel="Imprimir informe"
            />
          </View>
        </View>

        {/* 3. HISTORIAL (única zona con scroll: máximo 5 filas visibles) */}
        <Card
          style={[styles.tableCard, { backgroundColor: colorTarjeta, borderColor: colorBorde }]}
          padding={14}
          title={t('ingresosDiarios.historyTitle', 'Historial de Otros Ingresos Registrados')}
          titleRight={
            <Text style={[styles.countText, { color: colorTextoSuave }]}>
              {ingresosFiltrados.length} {ingresosFiltrados.length === 1 ? 'registro' : 'registros'}
            </Text>
          }
        >
          {/* BARRA DE FILTROS */}
          <View style={styles.filtersBar}>
            <Input
              placeholder={t('ingresosDiarios.searchPlaceholder', 'Buscar por descripción, cliente o N° operación...')}
              value={filtroInput}
              onChangeText={setFiltroInput}
              leftIcon={<Search size={15} color={Colors.textPlaceholder} />}
              rightIcon={
                filtroInput.length > 0 ? (
                  <TouchableOpacity
                    onPress={() => setFiltroInput('')}
                    style={styles.clearSearchBtn}
                    accessibilityLabel="Borrar búsqueda"
                  >
                    <X size={14} color={Colors.textSecondary} />
                  </TouchableOpacity>
                ) : null
              }
              containerStyle={{ flex: 1, minWidth: isMobile ? '100%' : 240, marginBottom: 0 }}
              inputStyle={{ fontSize: 12.5 }}
            />

            <View style={[styles.filtroSelect, isMobile && styles.filtroSelectMovil]}>
              <Select
                value={filtroMetodo}
                options={OPCIONES_METODO_FILTRO}
                onChange={setFiltroMetodo}
                compact
              />
            </View>

            <View style={[styles.filtroSelect, isMobile && styles.filtroSelectMovil]}>
              <Select
                value={filtroPeriodo}
                options={OPCIONES_PERIODO}
                onChange={alCambiarPeriodo}
                compact
              />
            </View>

            {filtroPeriodo === 'personalizado' && (
              <>
                <View style={[styles.dateFilterCol, isMobile && styles.filtroSelectMovil]}>
                  <DateInput
                    value={filtroDesde}
                    onChangeText={setFiltroDesde}
                    placeholder="Desde (dd/mm/aa)"
                    compact
                    containerStyle={{ marginBottom: 0 }}
                  />
                </View>
                <View style={[styles.dateFilterCol, isMobile && styles.filtroSelectMovil]}>
                  <DateInput
                    value={filtroHasta}
                    onChangeText={setFiltroHasta}
                    placeholder="Hasta (dd/mm/aa)"
                    compact
                    containerStyle={{ marginBottom: 0 }}
                  />
                </View>
              </>
            )}

            <Button
              title="Buscar"
              icon={<Search size={14} color="#FFFFFF" />}
              variant="primary"
              size="sm"
              onPress={aplicarFiltros}
              accessibilityLabel="Buscar"
            />

            {tieneFiltrosActivos && (
              <Button
                title="Limpiar"
                icon={<X size={13} color={colorTextoSuave} />}
                variant="ghost"
                size="sm"
                onPress={limpiarFiltros}
              />
            )}
          </View>

          {/* TABLA DE RESULTADOS */}
          <DataTable
            columns={tableColumns}
            data={ingresosFiltrados}
            keyExtractor={(item) => item.id}
            maxVisibleRows={5}
            rowHeight={48}
            emptyTitle="Aún no hay ingresos registrados"
            emptySubtitle={
              tieneFiltrosActivos
                ? 'No se encontraron resultados con los filtros actuales.'
                : 'Utilice el botón "Nuevo ingreso" para registrar el primero.'
            }
            totalRow={
              <View style={styles.totalRowLayout}>
                <Text style={[styles.tfText, { color: colorTexto, width: 90 }]}>Total</Text>
                <Text style={[styles.tfSub, { color: colorTextoSuave, minWidth: 200, flex: 1 }]}>
                  {ingresosFiltrados.length} ingresos en el período
                </Text>
                <View style={{ width: 170 }} />
                <View style={{ width: 110 }} />
                <View style={{ width: 115 }} />
                <Text style={[styles.tfMonto, { color: colorAcento, width: 120 }]}>
                  {formatCurrency(totalMontoFiltrado)}
                </Text>
                <View style={{ width: 75 }} />
              </View>
            }
          />
        </Card>
      </View>

      {/* 4. MODAL DE NUEVO INGRESO */}
      <Modal
        visible={nuevoModalVisible}
        onClose={() => setNuevoModalVisible(false)}
        size="md"
      >
        <Modal.Header
          title={t('ingresosDiarios.formTitle', 'Nuevo ingreso')}
          subtitle={t('ingresosDiarios.formSubtitle', 'Complete los datos del cobro o abono recibido')}
          onClose={() => setNuevoModalVisible(false)}
        />
        <Modal.Body>
          <View style={styles.formGrid}>
            <View style={[styles.formFila, isMobile && styles.formFilaMovil]}>
              <View style={styles.formCelda}>
                <DateInput
                  label="Fecha"
                  required
                  value={fecha}
                  onChangeText={(val) => {
                    setFecha(val);
                    if (formErrors.fecha) setFormErrors((e) => ({ ...e, fecha: undefined }));
                  }}
                  error={formErrors.fecha}
                />
              </View>
              <View style={styles.formCelda}>
                <Select
                  label="Tipo de ingreso"
                  value={tipoIngreso}
                  options={TIPOS_INGRESO_OPCIONES}
                  onChange={setTipoIngreso}
                />
              </View>
            </View>

            <Input
              label="Descripción / Concepto"
              required
              placeholder="Ej: Pago cuota inicial lote 101..."
              value={descripcion}
              onChangeText={(val) => {
                setDescripcion(val);
                if (formErrors.descripcion) setFormErrors((e) => ({ ...e, descripcion: undefined }));
              }}
              error={formErrors.descripcion}
            />

            <View style={[styles.formFila, isMobile && styles.formFilaMovil]}>
              <View style={styles.formCelda}>
                <MoneyInput
                  label="Monto"
                  required
                  value={monto}
                  onChangeText={(val) => {
                    setMonto(val);
                    if (formErrors.monto) setFormErrors((e) => ({ ...e, monto: undefined }));
                  }}
                  onChangeValue={(numVal) => setMontoNumerico(numVal)}
                  error={formErrors.monto}
                />
              </View>
              <View style={styles.formCelda}>
                <Select
                  label="Método de pago"
                  value={metodoPago}
                  options={METODOS_PAGO_OPCIONES}
                  onChange={setMetodoPago}
                />
              </View>
            </View>

            <Input
              label="N° Operación / Vale"
              placeholder="Ej: OP-98402"
              value={nroOperacion}
              onChangeText={setNroOperacion}
            />

            <Select
              label="Cliente"
              value={clienteId}
              searchable
              options={[
                { value: '', label: '-- Sin cliente / General --' },
                ...clientes.map(c => ({ value: c.id, label: c.nombre }))
              ]}
              placeholder="Seleccionar cliente (opcional)..."
              onChange={id => {
                setClienteId(id);
                setClienteNombre(clientes.find(c => c.id === id)?.nombre || '');
              }}
            />

            <Text style={styles.reqLegend}>* Campos obligatorios</Text>
          </View>
        </Modal.Body>
        <Modal.Footer>
          <Button
            title="Guardar ingreso"
            icon={<CheckCircle2 size={15} color="#FFFFFF" />}
            variant="primary"
            size="sm"
            onPress={handleRegistrarIngreso}
            loading={guardando}
          />
          <Button
            title="Limpiar"
            icon={<RotateCcw size={14} color={Colors.textSecondary} />}
            variant="ghost"
            size="sm"
            onPress={limpiarFormulario}
          />
          <Button
            title="Cancelar"
            variant="outline"
            size="sm"
            onPress={() => setNuevoModalVisible(false)}
          />
        </Modal.Footer>
      </Modal>

      {/* 5. MODAL DE EDICIÓN */}
      <Modal
        visible={editModalVisible}
        onClose={() => setEditModalVisible(false)}
        size="md"
      >
        <Modal.Header
          title="Editar Ingreso"
          subtitle="Modifique los datos registrados del ingreso"
          onClose={() => setEditModalVisible(false)}
        />
        <Modal.Body>
          {editingItem && (
            <View style={{ gap: 10 }}>
              <DateInput
                label="Fecha"
                required
                value={editingItem.fecha}
                onChangeText={(val) =>
                  setEditingItem((prev) => (prev ? { ...prev, fecha: val } : null))
                }
                error={editErrors.fecha}
              />

              <Input
                label="Descripción / Concepto"
                required
                value={editingItem.descripcion}
                onChangeText={(val) =>
                  setEditingItem((prev) => (prev ? { ...prev, descripcion: val } : null))
                }
                error={editErrors.descripcion}
              />

              <MoneyInput
                label="Monto"
                required
                value={editingItem.monto}
                onChangeValue={(numVal) =>
                  setEditingItem((prev) => (prev ? { ...prev, monto: numVal } : null))
                }
                error={editErrors.monto}
              />

              <Select
                label="Método de pago"
                value={editingItem.metodoPago}
                options={METODOS_PAGO_OPCIONES}
                onChange={(val) =>
                  setEditingItem((prev) => (prev ? { ...prev, metodoPago: val } : null))
                }
              />

              <Input
                label="N° Operación / Vale"
                value={editingItem.nroOperacion || ''}
                onChangeText={(val) =>
                  setEditingItem((prev) => (prev ? { ...prev, nroOperacion: val } : null))
                }
              />

              <Select
                label="Cliente"
                value={editingItem.clienteId || ''}
                searchable
                options={[
                  { value: '', label: '-- Sin cliente / General --' },
                  ...clientes.map(c => ({ value: c.id, label: c.nombre }))
                ]}
                onChange={(id) =>
                  setEditingItem((prev) => (prev ? { ...prev, clienteId: id || undefined, clienteNombre: clientes.find(c => c.id === id)?.nombre || undefined } : null))
                }
              />
            </View>
          )}
        </Modal.Body>
        <Modal.Footer>
          <Button
            title="Guardar cambios"
            variant="primary"
            size="sm"
            onPress={guardarEdicion}
            loading={guardando}
          />
          <Button
            title="Cancelar"
            variant="outline"
            size="sm"
            onPress={() => setEditModalVisible(false)}
          />
        </Modal.Footer>
      </Modal>

      {/* 6. MODAL DE CONFIRMACIÓN DE ELIMINACIÓN */}
      <Modal.Confirm
        visible={deleteModalVisible}
        onClose={() => setDeleteModalVisible(false)}
        onConfirm={ejecutarEliminar}
        title="Eliminar Ingreso"
        message={`¿Está seguro de eliminar el ingreso "${itemToDelete?.descripcion}" por ${formatCurrency(itemToDelete?.monto)}? Esta acción no se puede deshacer.`}
        confirmText="Sí, Eliminar"
        cancelText="Cancelar"
        isDestructive={true}
      />
    </View>
  );
};

export default IngresosDiariosScreen;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    width: '100%',
    minHeight: '100%',
  },
  contenido: {
    flex: 1,
    minHeight: 0,
    width: '100%',
    alignSelf: 'center',
    gap: 12,
  },
  contenidoMovil: {
    gap: 10,
  },

  /* ===== TARJETAS DE TOTALES ===== */
  kpiFila: {
    flexDirection: 'row',
    gap: 12,
  },
  kpiCarruselWrap: {
    flexGrow: 0,
    flexShrink: 0,
  },
  kpiCarrusel: {
    gap: 10,
  },
  kpiCard: {
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
    minHeight: 74,
    justifyContent: 'center',
  },
  kpiCardDestacada: {
    borderLeftWidth: 3,
  },
  kpiLabel: {
    fontSize: 10.5,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    fontFamily: Fonts.semiBold,
    fontWeight: '600',
    marginBottom: 2,
  },
  kpiValor: {
    fontSize: 22,
    fontWeight: '700',
    fontFamily: Fonts.bold,
    marginTop: 1,
    fontVariant: ['tabular-nums'],
  },
  kpiSub: {
    fontSize: 11.5,
    marginTop: 1,
  },
  kpiMediosFila: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 2,
    alignItems: 'center',
  },
  kpiMedio: {
    flex: 1,
    minWidth: 0,
  },
  kpiMedioEtiqueta: {
    fontSize: 10.5,
    fontWeight: '500',
  },
  kpiMedioValor: {
    fontSize: 13.5,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    marginTop: 1,
  },

  /* ===== FILA DE ACCIONES ===== */
  accionesFila: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  accionesDerecha: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },

  /* ===== HISTORIAL ===== */
  tableCard: {
    flexShrink: 1,
    minHeight: 0,
    borderRadius: 10,
  },
  countText: {
    fontSize: 12,
    fontWeight: '500',
    color: Colors.textSecondary,
  },
  filtersBar: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 10,
  },
  clearSearchBtn: {
    padding: 4,
  },
  filtroSelect: {
    width: 170,
  },
  filtroSelectMovil: {
    flex: 1,
    width: undefined,
    minWidth: 140,
  },
  dateFilterCol: {
    width: 150,
  },
  cellFecha: {
    fontSize: 12,
    fontWeight: '500',
    color: Colors.textPrimary,
  },
  cellDescripcion: {
    fontSize: 12.5,
    fontWeight: '600',
    color: Colors.textPrimary,
  },
  cellCliente: {
    fontSize: 12,
    color: Colors.textPrimary,
  },
  cellNroOperacion: {
    fontSize: 11.5,
    color: Colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  cellMonto: {
    fontSize: 12.5,
    fontWeight: '700',
    color: Colors.accent,
    fontVariant: ['tabular-nums'],
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  actionBtn: {
    width: 26,
    height: 26,
    borderRadius: 6,
    backgroundColor: Colors.cardBg,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  totalRowLayout: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    minWidth: '100%',
    paddingHorizontal: 8,
  },
  tfText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  tfSub: {
    fontSize: 11.5,
    fontWeight: '500',
    color: Colors.textSecondary,
  },
  tfMonto: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.accent,
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },

  /* ===== FORMULARIO (MODAL NUEVO INGRESO) ===== */
  formGrid: {
    gap: 10,
  },
  formFila: {
    flexDirection: 'row',
    gap: 10,
  },
  formFilaMovil: {
    flexDirection: 'column',
  },
  formCelda: {
    flex: 1,
    minWidth: 0,
  },
  reqLegend: {
    fontSize: 11,
    color: Colors.textSecondary,
    marginTop: 2,
  },

  /* ===== MODAL DE CONFIRMACIÓN DE REGISTRO ===== */
  smOverlay: {
    flex: 1,
    backgroundColor: Colors.overlay,
    alignItems: 'center',
    justifyContent: 'center',
  },
  smCard: {
    backgroundColor: Colors.cardBg,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 20,
    width: '100%',
    maxWidth: 340,
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  smHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  smTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  smSubtitle: {
    fontSize: 12.5,
    color: Colors.textSecondary,
    marginBottom: 14,
    lineHeight: 18,
  },
  smDetail: {
    width: '100%',
    backgroundColor: Colors.bgPage,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 10,
    marginBottom: 14,
    gap: 6,
  },
  smDetailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  smDetailLabel: {
    fontSize: 12,
    fontWeight: '500',
    color: Colors.textSecondary,
  },
  smDetailVal: {
    fontSize: 12.5,
    fontWeight: '600',
    color: Colors.textPrimary,
    flex: 1,
    textAlign: 'right',
  },
  smMonto: {
    color: Colors.accent,
    fontSize: 13.5,
    fontVariant: ['tabular-nums'],
  },
  smProgressTrack: {
    width: '100%',
    height: 4,
    backgroundColor: Colors.border,
    borderRadius: 2,
    overflow: 'hidden',
    marginBottom: 6,
  },
  smProgressBar: {
    height: 4,
    backgroundColor: Colors.accent,
    borderRadius: 2,
  },
  smProgressLabel: {
    fontSize: 11,
    color: Colors.textSecondary,
    marginBottom: 14,
  },
  smCloseBtn: {
    alignSelf: 'flex-end',
    paddingVertical: 7,
    paddingHorizontal: 20,
    backgroundColor: Colors.primary,
    borderRadius: 6,
  },
  smCloseBtnText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#FFFFFF',
  },
});