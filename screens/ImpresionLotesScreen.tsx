import AppModal from '../components/ui/AppModal';
import { VentanaModal } from '../components/ui/VentanaModal';
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Platform,
  Image,
  Alert,
  Switch,
} from 'react-native';
import { Colors } from '../constants/Colors';
import {
  Printer,
  FileSpreadsheet,
  FileText,
  Filter,
  RefreshCw,
  Building2,
  Calendar,
  CheckCircle,
  Clock,
  Search,
  Check,
  X,
  Layers,
  MapPin,
  User,
  Users,
  Award,
  DollarSign,
  Wallet,
  Receipt,
  Star,
  ChevronDown,
  UserCheck,
  Grid,
  SlidersHorizontal,
  ToggleLeft,
  ToggleRight,
  ListFilter,
  CreditCard,
  Sliders,
  ChevronUp,
} from 'lucide-react-native';
import { api } from '../services/api';
import { Empresa, Proyecto, Manzana, Lote, ReporteLoteImpresion, Cliente, Asesor, Prestamo, Pago, PlanillaComision } from '../types';
import CustomModal from '../components/CustomModal';
import { useTranslation } from 'react-i18next';
import { useResponsive } from '../constants/Layout';
import { SCREENS } from '../constants/Screens';
import { PRINT_STYLES } from '../utils/print';
import { useTheme } from '../services/themeService';

export type TipoReporteImpresion = 'lotes' | 'clientes' | 'asesores' | 'comisiones' | 'prestamos' | 'pagos';

export interface ImpresionLotesScreenProps {
  onBack?: () => void;
  onNavigate?: (screenName: string, params?: any) => void;
  initialTab?: TipoReporteImpresion;
  routeParams?: any;
}

export interface ComisionReporte {
  id: string;
  asesorNombre: string;
  asesorDni: string;
  proyectoTitulo: string;
  loteNumero: string;
  montoVenta: number;
  tasaComision: number;
  montoComision: number;
  estadoPago: 'Pagada' | 'Pendiente';
  fechaVenta: string;
}

export interface GrupoFechaComisionDetalle {
  fecha: string;
  fechaTimestamp: number;
  totalVentasFecha: number;
  totalMontoVentaFecha: number;
  totalComisionFecha: number;
  comisionPagadaFecha: number;
  comisionPendienteFecha: number;
  lotes: ComisionReporte[];
}

export interface GrupoAsesorComisionDetalle {
  asesorNombre: string;
  asesorDni: string;
  totalVentas: number;
  totalMontoVentas: number;
  totalComision: number;
  comisionPagada: number;
  comisionPendiente: number;
  lotes: ComisionReporte[];
  gruposFecha: GrupoFechaComisionDetalle[];
}

export default function ImpresionLotesScreen({ onBack, onNavigate, initialTab, routeParams }: ImpresionLotesScreenProps) {
  const { t } = useTranslation();
  const temaActivo = useTheme();
  const tokens = temaActivo.tokens;
  const [anchoDisponible, setAnchoDisponible] = useState(0);
  const [seccionFiltros, setSeccionFiltros] = useState<'buscar' | 'ubicacion' | 'periodo'>('buscar');
  const [fechaEditando, setFechaEditando] = useState<'desde' | 'hasta' | null>(null);
  const [mesCalendario, setMesCalendario] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const styles = useMemo(() => createStyles(tokens), [tokens]);
  const { width: windowWidth, height: windowHeight, isSmallMobile } = useResponsive();
  // La altura se mide dentro del contenedor del navegador / menú existente.
  const [altoDisponible, setAltoDisponible] = useState(windowHeight);
  const [altoTabla, setAltoTabla] = useState(320);
  const [modalTiposReporte, setModalTiposReporte] = useState(false);
  const altoFilas = Math.max(80, altoTabla - 104);
  const altoFormulario = Math.max(96, Math.min(4 * 72, windowHeight - 200));
  const compacto = (anchoDisponible || windowWidth) < 850 || altoDisponible < 650;
  const esPantallaPequena = (anchoDisponible || windowWidth) < 640;

  // Estados visuales de tarjetas y filtros
  const [mostrarFiltros, setMostrarFiltros] = useState<boolean>(false);
  const [modalEmpresaVisible, setModalEmpresaVisible] = useState<boolean>(false);
  const [orientacionHoja, setOrientacionHoja] = useState<'landscape' | 'portrait'>('landscape');

  // Pestaña activa del Centro de Impresiones
  const [activeTab, setActiveTab] = useState<TipoReporteImpresion>(() => {
    return initialTab || routeParams?.initialTab || routeParams?.tab || 'lotes';
  });

  // El modo general lista cada registro; el detallado agrega sus movimientos asociados.
  const [modoReporte, setModoReporte] = useState<'general' | 'detallado'>('general');

  // Datos de Empresa y Catálogos
  const [empresa, setEmpresa] = useState<Empresa | null>(null);
  const [proyectos, setProyectos] = useState<Proyecto[]>([]);
  const [manzanas, setManzanas] = useState<Manzana[]>([]);

  // Datos de los Reportes
  const [lotesData, setLotesData] = useState<ReporteLoteImpresion[]>([]);
  const [clientesData, setClientesData] = useState<Cliente[]>([]);
  const [asesoresData, setAsesoresData] = useState<Asesor[]>([]);
  const [planillaComisionesData, setPlanillaComisionesData] = useState<PlanillaComision[]>([]);
  const [prestamosData, setPrestamosData] = useState<Prestamo[]>([]);
  const [pagosData, setPagosData] = useState<Pago[]>([]);

  // Lista de Lotes del proyecto actual
  const [lotesProyectoList, setLotesProyectoList] = useState<Lote[]>([]);

  // Filtros compartidos y específicos
  const [selectedProyectoId, setSelectedProyectoId] = useState<string>(''); // '' = Todos
  const [selectedManzanaId, setSelectedManzanaId] = useState<string>(''); // '' = Todas
  const [selectedLoteNumero, setSelectedLoteNumero] = useState<string>(''); // '' = Todos
  const [selectedEstado, setSelectedEstado] = useState<string>(''); // '' = Todos
  const [busquedaGeneral, setBusquedaGeneral] = useState<string>('');
  const [fechaDesde, setFechaDesde] = useState<string>('');
  const [fechaHasta, setFechaHasta] = useState<string>('');
  const [filtroMetodoPago, setFiltroMetodoPago] = useState<string>('');
  const [tipoResultadoComision, setTipoResultadoComision] = useState<'detallado' | 'consolidado'>('consolidado');
  const metodosPagoDisponibles = useMemo(
    () => [...new Set(pagosData.map((pago) => pago.metodoPago?.trim()).filter((metodo): metodo is string => !!metodo))].sort(),
    [pagosData],
  );

  // Sincronizar tipoResultadoComision con modoReporte
  useEffect(() => {
    setTipoResultadoComision(modoReporte === 'general' ? 'consolidado' : 'detallado');
  }, [modoReporte]);

  const [selectedClienteId, setSelectedClienteId] = useState<string>(''); // '' = Todos
  const [selectedAsesorId, setSelectedAsesorId] = useState<string>(''); // '' = Todos
  const [modalProyectoVisible, setModalProyectoVisible] = useState<boolean>(false);
  const [modalManzanaVisible, setModalManzanaVisible] = useState<boolean>(false);
  const [modalLoteVisible, setModalLoteVisible] = useState<boolean>(false);
  const [modalClienteVisible, setModalClienteVisible] = useState<boolean>(false);
  const [modalAsesorVisible, setModalAsesorVisible] = useState<boolean>(false);
  const [searchProyectoModal, setSearchProyectoModal] = useState<string>('');
  const [searchManzanaModal, setSearchManzanaModal] = useState<string>('');
  const [searchLoteModal, setSearchLoteModal] = useState<string>('');
  const [searchClienteModal, setSearchClienteModal] = useState<string>('');
  const [searchAsesorModal, setSearchAsesorModal] = useState<string>('');

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [dropdownOpen, setDropdownOpen] = useState<boolean>(false);
  const estadosDisponibles = useMemo(() => {
    if (activeTab === 'clientes') {
      return [...new Set(clientesData.map((cliente) => cliente.estado).filter((estado): estado is string => !!estado?.trim()))].sort();
    }
    if (activeTab === 'asesores') return ['Activo', 'Inactivo'];
    if (activeTab === 'comisiones') return ['Pagada', 'Pendiente'];
    if (activeTab === 'prestamos') return ['Activo', 'Cancelado'];
    return ['Vendido', 'Disponible', 'Reservado', 'En Financiamiento'];
  }, [activeTab, clientesData]);

  // Modal de notificación
  const [modalVisible, setModalVisible] = useState<boolean>(false);
  const [modalTitle, setModalTitle] = useState<string>('');
  const [modalMessage, setModalMessage] = useState<string>('');
  const [modalType, setModalType] = useState<'success' | 'error' | 'info'>('info');

  // Sincronizar initialTab si cambia por navegación
  useEffect(() => {
    if (initialTab) setActiveTab(initialTab);
    else if (routeParams?.initialTab) setActiveTab(routeParams.initialTab);
    else if (routeParams?.tab) setActiveTab(routeParams.tab);
  }, [initialTab, routeParams]);

  useEffect(() => {
    setSelectedEstado('');
  }, [activeTab]);

  useEffect(() => {
    cargarDatosGenerales();
  }, []);

  // Recargar manzanas y lotes cuando cambia el proyecto seleccionado
  useEffect(() => {
    if (selectedProyectoId) {
      cargarManzanasPorProyecto(selectedProyectoId);
    } else {
      setManzanas([]);
      setLotesProyectoList([]);
      setSelectedManzanaId('');
      setSelectedLoteNumero('');
    }
  }, [selectedProyectoId]);

  // Recargar reporte de lotes cuando cambian los filtros principales
  useEffect(() => {
    if (activeTab === 'lotes') {
      cargarReporteLotes();
    }
  }, [selectedProyectoId, selectedManzanaId, selectedEstado, activeTab]);

  const cargarDatosGenerales = async (): Promise<boolean> => {
    try {
      setIsLoading(true);
      const [empRes, proyRes, cliRes, aseRes, comRes, presRes, pagosRes] = await Promise.all([
        api.getEmpresaPrincipal(),
        api.getProyectos(),
        api.getClientes(),
        api.getAsesores(),
        api.getPlanillaComisiones(),
        api.getPrestamos(),
        api.getPagos(),
      ]);

      const fallida = [
        { fuente: 'empresa', response: empRes },
        { fuente: 'proyectos', response: proyRes },
        { fuente: 'clientes', response: cliRes },
        { fuente: 'asesores', response: aseRes },
        { fuente: 'planilla de comisiones', response: comRes },
        { fuente: 'préstamos', response: presRes },
        { fuente: 'pagos', response: pagosRes },
      ].find(({ response }) => !response?.success || response.data == null);
      if (fallida) {
        throw new Error(`No se pudieron cargar ${fallida.fuente}: ${fallida.response?.message || 'respuesta inválida del servidor.'}`);
      }

      if (![proyRes, cliRes, aseRes, comRes, presRes, pagosRes].every((res) => Array.isArray(res.data))) {
        throw new Error('El servidor devolvió datos incompletos para los reportes.');
      }

      setEmpresa(empRes.data);
      setProyectos(proyRes.data);
      setClientesData(cliRes.data);
      setAsesoresData(aseRes.data);
      setPlanillaComisionesData(comRes.data);
      setPrestamosData(presRes.data);
      setPagosData(pagosRes.data);
      setErrorCarga(null);

      return await cargarReporteLotes();
    } catch (e: any) {
      const mensaje = e?.message || 'No se pudieron cargar los datos de impresión.';
      console.error('Error al cargar datos generales de impresión:', e);
      setErrorCarga(mensaje);
      return false;
    } finally {
      setIsLoading(false);
    }
  };

  const cargarManzanasPorProyecto = async (proyectoId: string): Promise<boolean> => {
    try {
      const [mzRes, ltRes] = await Promise.all([
        api.getManzanasPorProyecto(proyectoId),
        api.getLotesPorProyecto(proyectoId),
      ]);
      if (mzRes && mzRes.success && mzRes.data) {
        setManzanas(mzRes.data);
      } else {
        throw new Error(mzRes?.message || 'No se pudieron cargar las manzanas del proyecto.');
      }
      if (ltRes && ltRes.success && ltRes.data) {
        setLotesProyectoList(ltRes.data);
      } else {
        throw new Error(ltRes?.message || 'No se pudieron cargar los lotes del proyecto.');
      }
      return true;
    } catch (e: any) {
      console.error('Error cargando manzanas y lotes:', e);
      setErrorCarga(e?.message || 'No se pudieron cargar los filtros de ubicación.');
      setManzanas([]);
      setLotesProyectoList([]);
      return false;
    }
  };

  const cargarReporteLotes = async (): Promise<boolean> => {
    try {
      setIsLoading(true);
      const params: { proyectoId?: string; manzanaId?: string; estado?: string } = {};
      if (activeTab === 'lotes') {
        if (selectedProyectoId) params.proyectoId = selectedProyectoId;
        if (selectedManzanaId) params.manzanaId = selectedManzanaId;
        if (selectedEstado) params.estado = selectedEstado;
      }

      const res = await api.getReporteImpresionLotes(params);
      if (res && res.success && res.data) {
        setLotesData(res.data);
        setErrorCarga(null);
        return true;
      } else {
        throw new Error(res?.message || 'El servidor no pudo generar el reporte de lotes.');
      }
    } catch (e: any) {
      console.error('Error cargando reporte de lotes:', e);
      setErrorCarga(e?.message || 'No se pudo cargar el reporte de lotes.');
      setLotesData([]);
      return false;
    } finally {
      setIsLoading(false);
    }
  };

  const recargarDatos = async () => {
    const reportesCorrectos = await cargarDatosGenerales();
    const ubicacionCorrecta = selectedProyectoId
      ? await cargarManzanasPorProyecto(selectedProyectoId)
      : true;
    if (reportesCorrectos && ubicacionCorrecta) setErrorCarga(null);
  };

  // Helper formateo moneda
  const formatearMoneda = (monto: number): string => {
    return `S/ ${monto.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  // =========================================================================
  // 1. DATA Y FILTRADO: LOTES (CASCADA COMPLETA PROYECTO -> MANZANA -> LOTE)
  // =========================================================================
  const lotesDeManzana = useMemo(() => {
    if (lotesProyectoList && lotesProyectoList.length > 0) {
      if (!selectedManzanaId) return lotesProyectoList;
      const cleanMzId = selectedManzanaId.trim().toLowerCase();
      const mzObj = manzanas.find(m => m.id === selectedManzanaId);
      const cleanMzNombre = (mzObj?.nombre || mzObj?.name || '').trim().toLowerCase();

      return lotesProyectoList.filter(l => {
        const lid = (l.manzanaId || '').trim().toLowerCase();
        const lnombre = (l.nombreManzana || (l as any).manzanaNombre || '').trim().toLowerCase();
        return (lid && lid === cleanMzId) || (cleanMzNombre && lnombre === cleanMzNombre);
      });
    }

    // Fallback: derivado desde lotesData
    const items = lotesData.filter(r => {
      if (selectedProyectoId && r.proyectoId !== selectedProyectoId) return false;
      if (selectedManzanaId && r.manzanaId !== selectedManzanaId) return false;
      return true;
    });

    return items.map(r => ({
      id: r.loteId,
      numeroLote: r.loteNumero,
      manzanaId: r.manzanaId,
      nombreManzana: r.manzanaNombre,
      estado: r.estado,
      precio: r.precio,
      area: r.area,
    } as any));
  }, [lotesProyectoList, lotesData, selectedProyectoId, selectedManzanaId, manzanas]);

  const proyectoSeleccionado = useMemo(() => {
    return proyectos.find(p => p.id === selectedProyectoId);
  }, [proyectos, selectedProyectoId]);

  const manzanaSeleccionada = useMemo(() => {
    return manzanas.find(m => m.id === selectedManzanaId);
  }, [manzanas, selectedManzanaId]);

  const loteSeleccionado = useMemo(() => {
    if (!selectedLoteNumero) return null;
    const qLot = selectedLoteNumero.trim().toLowerCase().replace(/^lote\s+/i, '');
    return lotesDeManzana.find(l => {
      const num = (l.numeroLote || (l as any).loteNumero || '').trim().toLowerCase().replace(/^lote\s+/i, '');
      return num === qLot || l.id === selectedLoteNumero;
    });
  }, [lotesDeManzana, selectedLoteNumero]);

  const clienteSeleccionado = useMemo(() => {
    return clientesData.find(c => c.id === selectedClienteId);
  }, [clientesData, selectedClienteId]);

  const asesorSeleccionado = useMemo(() => {
    return asesoresData.find(a => a.id === selectedAsesorId);
  }, [asesoresData, selectedAsesorId]);

  const handleLimpiarFiltrosLotes = () => {
    setSelectedProyectoId('');
    setSelectedManzanaId('');
    setSelectedLoteNumero('');
    setSelectedClienteId('');
    setSelectedAsesorId('');
    setSelectedEstado('');
    setFechaDesde('');
    setFechaHasta('');
    setBusquedaGeneral('');
  };

  const lotesFiltrados = useMemo(() => {
    let result = lotesData;

    // 1. Filtro por Proyecto
    if (selectedProyectoId) {
      result = result.filter(r => r.proyectoId === selectedProyectoId);
    }

    // 2. Filtro por Manzana
    if (selectedManzanaId) {
      result = result.filter(r => r.manzanaId === selectedManzanaId);
    }

    // 3. Filtro por Lote Seleccionado
    if (selectedLoteNumero) {
      const qLot = selectedLoteNumero.trim().toLowerCase().replace(/^lote\s+/i, '');
      result = result.filter(r => {
        const itemLot = (r.loteNumero || '').trim().toLowerCase().replace(/^lote\s+/i, '');
        return itemLot === qLot || r.loteId === selectedLoteNumero;
      });
    }

    // 4. Filtro por Cliente
    if (selectedClienteId) {
      const qCli = selectedClienteId.trim().toLowerCase();
      const cliObj = clientesData.find(c => c.id === selectedClienteId);
      const cliNom = (cliObj?.nombre || cliObj?.name || '').trim().toLowerCase();
      result = result.filter(r => {
        const cId = (r.clienteId || '').trim().toLowerCase();
        const cNom = (r.clienteNombre || '').trim().toLowerCase();
        return cId === qCli || (cliNom && cNom.includes(cliNom)) || cNom.includes(qCli);
      });
    }

    // 5. Filtro por Asesor
    if (selectedAsesorId) {
      const qAse = selectedAsesorId.trim().toLowerCase();
      const aseObj = asesoresData.find(a => a.id === selectedAsesorId);
      const aseNom = (aseObj?.name || aseObj?.nombre || '').trim().toLowerCase();
      result = result.filter(r => {
        const aId = (r.asesorId || '').trim().toLowerCase();
        const aNom = (r.asesorNombre || '').trim().toLowerCase();
        return aId === qAse || (aseNom && aNom.includes(aseNom)) || aNom.includes(qAse);
      });
    }

    // 6. Filtro por Estado Comercial
    if (selectedEstado && selectedEstado !== '') {
      const st = selectedEstado.toLowerCase().trim();
      result = result.filter(r => {
        if (st === 'vendido') return r.estaVendido || (r.estado || '').toLowerCase().includes('vend');
        if (st === 'disponible') return !r.estaVendido && (r.estado || '').toLowerCase().includes('disp');
        if (st === 'reservado') return (r.estado || '').toLowerCase().includes('reser');
        if (st === 'en financiamiento' || st === 'financiamiento') return (r.estado || '').toLowerCase().includes('financ');
        return (r.estado || '').toLowerCase().includes(st);
      });
    }

    // 7. Filtro por Rango de Fechas (Desde / Hasta)
    if (fechaDesde.trim() || fechaHasta.trim()) {
      const parsearFecha = (str: string) => {
        if (!str) return null;
        const parts = str.split('/');
        if (parts.length === 3) {
          const d = parseInt(parts[0], 10);
          const m = parseInt(parts[1], 10) - 1;
          const y = parseInt(parts[2], 10);
          return new Date(y, m, d);
        }
        const dt = new Date(str);
        return isNaN(dt.getTime()) ? null : dt;
      };

      const dDesde = parsearFecha(fechaDesde);
      const dHasta = parsearFecha(fechaHasta);
      if (dHasta) dHasta.setHours(23, 59, 59, 999);

      result = result.filter((r: any) => {
        const rawF = r.fechaRegistro || r.fechaCreacion || r.fechaVenta || r.fecha;
        if (!rawF) return true;
        const dt = new Date(rawF);
        if (isNaN(dt.getTime())) return true;
        if (dDesde && dt < dDesde) return false;
        if (dHasta && dt > dHasta) return false;
        return true;
      });
    }

    // 8. Búsqueda General por texto libre
    if (busquedaGeneral.trim()) {
      const q = busquedaGeneral.toLowerCase().trim();
      result = result.filter((r) => {
        const lote = (r.loteNumero || '').toLowerCase();
        const mz = (r.manzanaNombre || '').toLowerCase();
        const proy = (r.proyectoTitulo || '').toLowerCase();
        const est = (r.estado || '').toLowerCase();
        const cli = (r.clienteNombre || '').toLowerCase();
        const ase = (r.asesorNombre || '').toLowerCase();
        return lote.includes(q) || mz.includes(q) || proy.includes(q) || est.includes(q) || cli.includes(q) || ase.includes(q);
      });
    }

    // Ordenamiento estricto ascendente correlativo: PROYECTO -> MANZANA -> LOTE (1, 2, 3... 10, 11...)
    return [...result].sort((a, b) => {
      const pDiff = (a.proyectoTitulo || '').localeCompare(b.proyectoTitulo || '', undefined, { sensitivity: 'base' });
      if (pDiff !== 0) return pDiff;

      const mDiff = (a.manzanaNombre || '').localeCompare(b.manzanaNombre || '', undefined, { numeric: true, sensitivity: 'base' });
      if (mDiff !== 0) return mDiff;

      const numA = parseFloat(String(a.loteNumero || '').replace(/[^0-9.]/g, ''));
      const numB = parseFloat(String(b.loteNumero || '').replace(/[^0-9.]/g, ''));
      if (!isNaN(numA) && !isNaN(numB) && numA !== numB) {
        return numA - numB;
      }
      return String(a.loteNumero || '').localeCompare(String(b.loteNumero || ''), undefined, { numeric: true, sensitivity: 'base' });
    });
  }, [lotesData, selectedProyectoId, selectedManzanaId, selectedLoteNumero, selectedClienteId, selectedAsesorId, selectedEstado, fechaDesde, fechaHasta, busquedaGeneral, clientesData, asesoresData]);

  const totalesLotes = useMemo(() => {
    const totalPrecio = lotesFiltrados.reduce((acc, curr) => acc + (curr.precio || 0), 0);
    const totalPagos = lotesFiltrados.reduce((acc, curr) => acc + (curr.sumaPagos || 0), 0);
    const totalResto = lotesFiltrados.reduce((acc, curr) => acc + (curr.resto || 0), 0);
    const totalVendidos = lotesFiltrados.filter((x) => x.estaVendido || (x.estado || '').toLowerCase().includes('vend')).length;
    const totalDisponibles = lotesFiltrados.filter((x) => !x.estaVendido && (x.estado || '').toLowerCase().includes('disp')).length;
    const totalReservados = lotesFiltrados.filter((x) => (x.estado || '').toLowerCase().includes('reser')).length;
    return {
      totalRegistros: lotesFiltrados.length,
      totalPrecio,
      totalPagos,
      totalResto,
      totalVendidos,
      totalDisponibles,
      totalReservados,
    };
  }, [lotesFiltrados]);

  // Agrupado Detallado por Lote con desglose completo de Separaciones, Cuotas, Pagos y Saldos
  const lotesDetalladosConMovimientos = useMemo(() => {
    return lotesFiltrados.map((lote) => {
      const lId = (lote.loteId || '').trim().toLowerCase();
      const lNum = (lote.loteNumero || '')
        .toLowerCase()
        .replace(/^lote\s+/i, '')
        .replace(/^lt\.?\s*/i, '')
        .trim();

      // Buscar pagos correspondientes a este lote
      const pagosLote = pagosData.filter((p) => {
        // 1. Por ID directo de lote
        if (p.loteId && lId && p.loteId.trim().toLowerCase() === lId) {
          return true;
        }

        // 2. Por número de lote y correspondencia de proyecto / manzana
        const pNum = (p.numeroLote || '')
          .toLowerCase()
          .replace(/^lote\s+/i, '')
          .replace(/^lt\.?\s*/i, '')
          .trim();

        if (!pNum || pNum !== lNum) return false;
        const mismoProyecto = (candidate: ReporteLoteImpresion) => p.proyectoId
          ? candidate.proyectoId.trim().toLowerCase() === p.proyectoId.trim().toLowerCase()
          : !!p.proyectoNombre && candidate.proyectoTitulo.toLowerCase().trim() === p.proyectoNombre.toLowerCase().trim();
        const candidatos = lotesData.filter((candidate) => {
          const candidateNum = candidate.loteNumero.toLowerCase().replace(/^lote\s+/i, '').replace(/^lt\.?\s*/i, '').trim();
          return candidateNum === pNum &&
            mismoProyecto(candidate) &&
            (!p.manzanaNombre || candidate.manzanaNombre.toLowerCase().trim() === p.manzanaNombre.toLowerCase().trim());
        });
        return candidatos.length === 1 && candidatos[0].loteId === lote.loteId;
      });

      const separaciones: {
        id: string;
        tipo: 'separacion' | 'pago';
        fecha: string;
        concepto: string;
        nroOperacion: string;
        metodoPago: string;
        monto: number;
        clienteNombre: string;
      }[] = [];

      const pagos: {
        id: string;
        tipo: 'separacion' | 'pago';
        fecha: string;
        concepto: string;
        nroOperacion: string;
        metodoPago: string;
        monto: number;
        clienteNombre: string;
      }[] = [];

      pagosLote.forEach((p) => {
        const conc = (p.concepto || '').toLowerCase();
        const esSep = conc.includes('separaci') || conc.includes('reserva') || conc.includes('seña');
        const item = {
          id: String(p.id),
          tipo: (esSep ? 'separacion' : 'pago') as 'separacion' | 'pago',
          fecha: p.fechaPago
            ? (p.fechaPago.includes('T') ? p.fechaPago.split('T')[0] : p.fechaPago.split(' ')[0])
            : '-',
          concepto: p.concepto || '-',
          nroOperacion: p.nroOperacion || p.numeroOperacion || '-',
          metodoPago: p.metodoPago || '-',
          monto: Number(p.monto) || 0,
          clienteNombre: p.clientesNombres || p.clienteNombre || lote.clienteNombre || '-',
        };

        if (esSep) {
          separaciones.push(item);
        } else {
          pagos.push(item);
        }
      });

      const totalSeparaciones = separaciones.reduce((acc, curr) => acc + curr.monto, 0);
      const totalPagosCuotas = pagos.reduce((acc, curr) => acc + curr.monto, 0);
      const totalCobrado = (totalSeparaciones + totalPagosCuotas) > 0
        ? (totalSeparaciones + totalPagosCuotas)
        : (Number(lote.sumaPagos) || 0);

      const precioLote = Number(lote.precio) || 0;
      const resto = precioLote > totalCobrado ? precioLote - totalCobrado : (Number(lote.resto) || 0);

      const clienteNombre = lote.clienteNombre ||
        (pagosLote.length > 0 ? (pagosLote[0].clientesNombres || pagosLote[0].clienteNombre) : '') ||
        '';

      const asesorNombre = lote.asesorNombre ||
        (pagosLote.length > 0 ? pagosLote[0].asesorNombre : '') ||
        '';

      return {
        loteId: lote.loteId,
        proyectoId: lote.proyectoId,
        proyectoTitulo: lote.proyectoTitulo,
        manzanaId: lote.manzanaId,
        manzanaNombre: lote.manzanaNombre,
        loteNumero: lote.loteNumero,
        estado: lote.estado || '-',
        estaVendido: lote.estaVendido || (lote.estado || '').toLowerCase().includes('vend'),
        precio: precioLote,
        totalSeparaciones,
        totalPagosCuotas,
        totalCobrado,
        resto,
        clienteNombre,
        asesorNombre,
        separaciones,
        pagos,
        tieneMovimientos: pagosLote.length > 0,
      };
    }).sort((a, b) => {
      const pDiff = (a.proyectoTitulo || '').localeCompare(b.proyectoTitulo || '', undefined, { sensitivity: 'base' });
      if (pDiff !== 0) return pDiff;

      const mDiff = (a.manzanaNombre || '').localeCompare(b.manzanaNombre || '', undefined, { numeric: true, sensitivity: 'base' });
      if (mDiff !== 0) return mDiff;

      const matchA = String(a.loteNumero || '').match(/\d+/);
      const matchB = String(b.loteNumero || '').match(/\d+/);
      const numA = matchA ? parseInt(matchA[0], 10) : 0;
      const numB = matchB ? parseInt(matchB[0], 10) : 0;
      if (numA !== numB) {
        return numA - numB;
      }
      return String(a.loteNumero || '').localeCompare(String(b.loteNumero || ''), undefined, { numeric: true, sensitivity: 'base' });
    });
  }, [lotesFiltrados, pagosData]);

  // División del reporte en 2 secciones: Lotes con pagos/separaciones y Lotes sin movimientos (disponibles)
  const { lotesConPagos, lotesSinPagos, resumenConPagos, resumenSinPagos } = useMemo(() => {
    const con = lotesDetalladosConMovimientos.filter(
      (l) => (l.totalCobrado > 0) || (l.separaciones && l.separaciones.length > 0) || (l.pagos && l.pagos.length > 0)
    );
    const sin = lotesDetalladosConMovimientos.filter(
      (l) => (l.totalCobrado === 0 || !l.totalCobrado) && (!l.separaciones || l.separaciones.length === 0) && (!l.pagos || l.pagos.length === 0)
    );

    const valorConPagos = con.reduce((acc, c) => acc + (c.precio || 0), 0);
    const totalCobradoConPagos = con.reduce((acc, c) => acc + (c.totalCobrado || 0), 0);
    const totalSepConPagos = con.reduce((acc, c) => acc + (c.totalSeparaciones || 0), 0);
    const totalCuotasConPagos = con.reduce((acc, c) => acc + (c.totalPagosCuotas || 0), 0);
    const saldoRestoConPagos = con.reduce((acc, c) => acc + (c.resto || 0), 0);

    const valorSinPagos = sin.reduce((acc, c) => acc + (c.precio || 0), 0);

    return {
      lotesConPagos: con,
      lotesSinPagos: sin,
      resumenConPagos: {
        totalLotes: con.length,
        valorTotal: valorConPagos,
        totalCobrado: totalCobradoConPagos,
        totalSeparaciones: totalSepConPagos,
        totalPagosCuotas: totalCuotasConPagos,
        saldoResto: saldoRestoConPagos,
      },
      resumenSinPagos: {
        totalLotes: sin.length,
        valorTotal: valorSinPagos,
      },
    };
  }, [lotesDetalladosConMovimientos]);

  // =========================================================================
  // 2. DATA Y FILTRADO: CLIENTES (REAL SQL SERVER)
  // =========================================================================
  // Helper para consolidar el Proyecto de Interés y todos los Proyectos con Separación / Financiamiento
  const obtenerProyectosDelCliente = useCallback((cli: any): string => {
    if (!cli) return '-';
    const cId = String(cli.id || cli.clienteId || '').trim().toLowerCase();
    const cNom = String(cli.nombre || cli.name || '').trim().toLowerCase();

    const proyectosMap = new Map<string, Set<string>>(); // NombreProyecto -> Set de operaciones ('Interés', 'Separación', 'En Financiamiento', 'Vendido')

    // 1. Proyecto de interés original
    const pInteres = String(cli.proyectoInteresadoTitulo || cli.proyectoInteres || '').trim();
    if (pInteres && !pInteres.toLowerCase().includes('sin proyecto') && pInteres !== '-') {
      if (!proyectosMap.has(pInteres)) proyectosMap.set(pInteres, new Set());
      proyectosMap.get(pInteres)!.add('Interés');
    }

    // 2. Revisar lotes asociados al cliente en lotesData (separación, financiamiento o venta)
    lotesData.forEach((lt) => {
      const ltCliId = String(lt.clienteId || '').trim().toLowerCase();
      const ltCliNom = String(lt.clienteNombre || '').trim().toLowerCase();
      const coincide = (cId && ltCliId === cId) || 
        (cNom && ltCliNom && (ltCliNom === cNom || ltCliNom.includes(cNom) || cNom.includes(ltCliNom)));

      if (coincide && lt.proyectoTitulo) {
        const pNom = lt.proyectoTitulo.trim();
        if (!proyectosMap.has(pNom)) proyectosMap.set(pNom, new Set());

        const estadoLote = String(lt.estado || '').toLowerCase();
        if (lt.estaVendido || estadoLote.includes('vend')) {
          proyectosMap.get(pNom)!.add('Vendido');
        } else if (estadoLote.includes('financ')) {
          proyectosMap.get(pNom)!.add('En Financiamiento');
        } else if (estadoLote.includes('reser') || estadoLote.includes('separ')) {
          proyectosMap.get(pNom)!.add('Separación');
        } else if (lt.sumaPagos > 0) {
          proyectosMap.get(pNom)!.add('En Financiamiento');
        }
      }
    });

    // 3. Revisar pagos asociados al cliente en pagosData (separaciones o cuotas)
    pagosData.forEach((p) => {
      const pCliId = String(p.clienteId || '').trim().toLowerCase();
      const pCliNom = String(p.clientesNombres || p.clienteNombre || '').trim().toLowerCase();
      const coincide = (cId && pCliId === cId) || 
        (cNom && pCliNom && (pCliNom === cNom || pCliNom.includes(cNom) || cNom.includes(pCliNom)));

      if (coincide) {
        let pNom = String(p.proyectoNombre || '').trim();
        if (!pNom && p.loteId) {
          const lt = lotesData.find((l) => l.loteId === p.loteId);
          if (lt) pNom = lt.proyectoTitulo;
        }
        if (pNom) {
          if (!proyectosMap.has(pNom)) proyectosMap.set(pNom, new Set());
          const conc = String(p.concepto || '').toLowerCase();
          if (conc.includes('separaci') || conc.includes('reserva') || conc.includes('seña')) {
            proyectosMap.get(pNom)!.add('Separación');
          } else {
            proyectosMap.get(pNom)!.add('En Financiamiento');
          }
        }
      }
    });

    // 4. Revisar financiamientos / préstamos
    prestamosData.forEach((pr: any) => {
      const prCliId = String(pr.clienteId || '').trim().toLowerCase();
      const prCliNom = String(pr.clienteNombre || pr.titular || '').trim().toLowerCase();
      const coincide = (cId && prCliId === cId) || 
        (cNom && prCliNom && (prCliNom === cNom || prCliNom.includes(cNom) || cNom.includes(prCliNom)));

      if (coincide) {
        const pNom = String(pr.proyectoNombre || pr.proyectoTitulo || '').trim();
        if (pNom) {
          if (!proyectosMap.has(pNom)) proyectosMap.set(pNom, new Set());
          proyectosMap.get(pNom)!.add('En Financiamiento');
        }
      }
    });

    if (proyectosMap.size === 0) {
      return pInteres || 'Sin proyecto asignado';
    }

    const items: string[] = [];
    proyectosMap.forEach((estadosSet, pNombre) => {
      const estados = Array.from(estadosSet);
      if (estados.length === 1 && estados[0] === 'Interés') {
        items.push(`${pNombre} (Interés)`);
      } else {
        const ops = estados.filter((e) => e !== 'Interés');
        const desc = ops.length > 0 ? ops.join(' / ') : 'Interés';
        items.push(`${pNombre} (${desc})`);
      }
    });

    return items.join(', ');
  }, [lotesData, pagosData, prestamosData]);

  const clientesFiltrados = useMemo(() => {
    return clientesData.filter((c) => {
      if (selectedEstado && selectedEstado !== '') {
        if ((c.estado || '').toLowerCase() !== selectedEstado.toLowerCase()) return false;
      }
      if (!busquedaGeneral.trim()) return true;
      const q = busquedaGeneral.toLowerCase().trim();
      const n = (c.nombre || '').toLowerCase();
      const d = (c.dni || '').toLowerCase();
      const t = (c.telefono || '').toLowerCase();
      const e = (c.email || c.correo || '').toLowerCase();
      const p = obtenerProyectosDelCliente(c).toLowerCase();
      return n.includes(q) || d.includes(q) || t.includes(q) || e.includes(q) || p.includes(q);
    });
  }, [clientesData, busquedaGeneral, selectedEstado, obtenerProyectosDelCliente]);

  // Agrupado Jerárquico: CLIENTE -> LOTE(S) -> PAGOS / SEPARACIONES
  const clientesDetalladosConLotesYPagos = useMemo(() => {
    return clientesFiltrados.map((cli) => {
      const cId = (cli.id || '').trim().toLowerCase();
      const cNom = (cli.nombre || cli.name || '').trim().toLowerCase();

      // 1. Pagos pertenecientes a este cliente
      const pagosDelCliente = pagosData.filter((p) => {
        if (p.clienteId && p.clienteId.trim().toLowerCase() === cId) return true;
        if (p.clienteIds?.some((id) => id.trim().toLowerCase() === cId)) return true;
        if (p.clientesIds) {
          const ids = p.clientesIds.split(/[\s,;[\]"]+/).filter(Boolean).map((id) => id.toLowerCase());
          return ids.includes(cId);
        }
        if (p.clienteId) return false;
        const pNom = (p.clientesNombres || p.clienteNombre || '').trim().toLowerCase();
        return !!pNom && !!cNom && pNom === cNom;
      });
      const buscarLoteDelPago = (p: Pago) => {
        if (p.loteId) return lotesData.find((lt) => lt.loteId === p.loteId);
        if (!p.numeroLote) return undefined;
        const pNum = p.numeroLote.toLowerCase().replace(/^lote\s+/i, '').replace(/^lt\.?\s*/i, '').trim();
        const candidatos = lotesData.filter((lt) => {
          const lNum = lt.loteNumero.toLowerCase().replace(/^lote\s+/i, '').replace(/^lt\.?\s*/i, '').trim();
          if (lNum !== pNum) return false;
          if (p.proyectoId ? lt.proyectoId !== p.proyectoId : !p.proyectoNombre || lt.proyectoTitulo.toLowerCase().trim() !== p.proyectoNombre.toLowerCase().trim()) return false;
          if (p.manzanaNombre && lt.manzanaNombre.toLowerCase().trim() !== p.manzanaNombre.toLowerCase().trim()) return false;
          return true;
        });
        return candidatos.length === 1 ? candidatos[0] : undefined;
      };

      // 2. Lotes asociados a este cliente (desde lotesData y desde los pagos)
      const lotesMap = new Map<string, ReporteLoteImpresion>();

      // A. Desde lotesData:
      lotesData.forEach((lt) => {
        const ltCliId = (lt.clienteId || '').trim().toLowerCase();
        const ltCliNom = (lt.clienteNombre || '').trim().toLowerCase();
        const perteneceAlCliente = ltCliId
          ? ltCliId === cId
          : !!ltCliNom && !!cNom && ltCliNom === cNom;
        if (perteneceAlCliente) {
          const key = `${(lt.proyectoId || lt.proyectoTitulo || '').toLowerCase()}___${(lt.manzanaNombre || '').toLowerCase()}___${(lt.loteNumero || '').toLowerCase().replace(/^lote\s+/i, '')}`;
          lotesMap.set(key, lt);
        }
      });

      // Asociar pagos únicamente a lotes que existan en el reporte real.
      pagosDelCliente.forEach((p) => {
        const found = buscarLoteDelPago(p);
        if (found) {
          const key = `${(found.proyectoId || found.proyectoTitulo).toLowerCase()}___${found.manzanaNombre.toLowerCase()}___${found.loteNumero.toLowerCase()}`;
          if (!lotesMap.has(key)) lotesMap.set(key, found);
        }
      });

      // Para cada lote del cliente, desglosamos separaciones y pagos
      const lotesDetalle = Array.from(lotesMap.values()).map((lt) => {
        const ltNumClean = (lt.loteNumero || '').toLowerCase().replace(/^lote\s+/i, '').replace(/^lt\.?\s*/i, '').trim();
        // Pagos de este lote hechos por este cliente
        const pagosLote = pagosDelCliente.filter((p) => {
          return buscarLoteDelPago(p)?.loteId === lt.loteId && lt.loteNumero.toLowerCase().replace(/^lote\s+/i, '').replace(/^lt\.?\s*/i, '').trim() === ltNumClean;
        });

        const separaciones: {
          id: string;
          tipo: 'separacion' | 'pago';
          fecha: string;
          concepto: string;
          nroOperacion: string;
          metodoPago: string;
          monto: number;
          clienteNombre: string;
        }[] = [];

        const pagos: {
          id: string;
          tipo: 'separacion' | 'pago';
          fecha: string;
          concepto: string;
          nroOperacion: string;
          metodoPago: string;
          monto: number;
          clienteNombre: string;
        }[] = [];

        pagosLote.forEach((p) => {
          const conc = (p.concepto || '').toLowerCase();
          const esSep = conc.includes('separaci') || conc.includes('reserva') || conc.includes('seña');
          const item = {
            id: String(p.id),
            tipo: (esSep ? 'separacion' : 'pago') as 'separacion' | 'pago',
            fecha: p.fechaPago
              ? (p.fechaPago.includes('T') ? p.fechaPago.split('T')[0] : p.fechaPago.split(' ')[0])
              : '-',
            concepto: p.concepto || '-',
            nroOperacion: p.nroOperacion || p.numeroOperacion || '-',
            metodoPago: p.metodoPago || '-',
            monto: Number(p.monto) || 0,
            clienteNombre: cli.nombre || '-',
          };

          if (esSep) {
            separaciones.push(item);
          } else {
            pagos.push(item);
          }
        });

        const totalSeparaciones = separaciones.reduce((acc, curr) => acc + curr.monto, 0);
        const totalPagosCuotas = pagos.reduce((acc, curr) => acc + curr.monto, 0);
        const totalCobrado = (totalSeparaciones + totalPagosCuotas) > 0
          ? (totalSeparaciones + totalPagosCuotas)
          : (Number(lt.sumaPagos) || 0);

        const precio = Number(lt.precio) || 0;
        const resto = precio > totalCobrado ? precio - totalCobrado : (Number(lt.resto) || 0);

        return {
          loteId: lt.loteId,
          proyectoId: lt.proyectoId,
          proyectoTitulo: lt.proyectoTitulo,
          manzanaId: lt.manzanaId,
          manzanaNombre: lt.manzanaNombre,
          loteNumero: lt.loteNumero,
          estado: lt.estado || '',
          precio,
          totalSeparaciones,
          totalPagosCuotas,
          totalCobrado,
          resto,
          separaciones,
          pagos,
        };
      });

      const totalPrecioLotes = lotesDetalle.reduce((acc, l) => acc + l.precio, 0);
      const totalSeparaciones = lotesDetalle.reduce((acc, l) => acc + l.totalSeparaciones, 0);
      const totalPagosCuotas = lotesDetalle.reduce((acc, l) => acc + l.totalPagosCuotas, 0);
      const totalAbonado = lotesDetalle.reduce((acc, l) => acc + l.totalCobrado, 0);
      const saldoPendiente = lotesDetalle.reduce((acc, l) => acc + l.resto, 0);

      return {
        clienteId: cli.id,
        nombre: cli.nombre || cli.name || '-',
        dni: cli.dni || '-',
        telefono: cli.telefono || cli.phone || '-',
        email: cli.email || cli.correo || '-',
        proyectoInteresadoTitulo: obtenerProyectosDelCliente(cli),
        estado: cli.estado || '-',
        fechaRegistro: cli.fechaRegistro || '-',
        lotes: lotesDetalle,
        totalLotes: lotesDetalle.length,
        totalPrecioLotes,
        totalSeparaciones,
        totalPagosCuotas,
        totalAbonado,
        saldoPendiente,
        tieneLotes: lotesDetalle.length > 0,
      };
    });
  }, [clientesFiltrados, lotesData, pagosData, obtenerProyectosDelCliente]);

  // =========================================================================
  // 3. DATA Y FILTRADO: ASESORES (REAL SQL SERVER)
  // =========================================================================
  const asesoresFiltrados = useMemo(() => {
    return asesoresData.filter((a) => {
      if (selectedEstado && Boolean(a.active ?? a.activo) !== (selectedEstado === 'Activo')) return false;
      if (!busquedaGeneral.trim()) return true;
      const q = busquedaGeneral.toLowerCase().trim();
      const n = (a.name || a.nombre || '').toLowerCase();
      const d = (a.dni || '').toLowerCase();
      const t = (a.phone || a.telefono || '').toLowerCase();
      const e = (a.email || '').toLowerCase();
      return n.includes(q) || d.includes(q) || t.includes(q) || e.includes(q);
    });
  }, [asesoresData, busquedaGeneral, selectedEstado]);

  // Agrupado Resumido para Modo General en Asesores (Ranking de Rendimiento y Ventas)
  const resumenAsesoresGeneral = useMemo(() => {
    return [...asesoresFiltrados].sort((a, b) => (b.totalVentas || 0) - (a.totalVentas || 0));
  }, [asesoresFiltrados]);

  // =========================================================================
  // 4. DATA Y FILTRADO: COMISIONES (PLANILLA REAL DEL SERVIDOR)
  // =========================================================================
  const comisionesData: ComisionReporte[] = useMemo(() => {
    return planillaComisionesData
      .filter((registro) => registro.activo && ['pagado', 'pendiente'].includes(registro.estado?.toLowerCase() || ''))
      .map((registro) => {
        const asesor = asesoresData.find((item) => item.id === registro.asesorId);
        const proyecto = proyectos.find((item) => item.id === registro.proyectoId);
        return {
          id: String(registro.id),
          asesorNombre: registro.asesorNombre || asesor?.nombre || asesor?.name || '',
          asesorDni: asesor?.dni || '',
          proyectoTitulo: registro.proyectoNombre || proyecto?.titulo || proyecto?.title || '',
          loteNumero: registro.numeroLote || '',
          montoVenta: Number(registro.montoLote) || 0,
          tasaComision: Number(registro.porcentajeComision) || 0,
          montoComision: Number(registro.montoComision) || 0,
          estadoPago: registro.estado.toLowerCase() === 'pagado' ? 'Pagada' : 'Pendiente',
          fechaVenta: registro.fechaVenta || '',
        };
      });
  }, [planillaComisionesData, asesoresData, proyectos]);

  // Helper para comparar fechas dd/mm/aaaa o ISO
  const parseDateToTime = (str: string): number => {
    if (!str) return 0;
    try {
      const trimmed = str.trim();
      if (trimmed.includes('/')) {
        const parts = trimmed.split(/[-/]/);
        if (parts.length === 3) {
          let y = parseInt(parts[2], 10);
          if (y < 100) y = y < 50 ? 2000 + y : 1900 + y;
          const m = parseInt(parts[1], 10) - 1;
          const d = parseInt(parts[0], 10);
          return new Date(y, m, d).getTime();
        }
      }
      const d = new Date(trimmed);
      if (!isNaN(d.getTime())) return d.getTime();
    } catch { }
    return 0;
  };

  const comisionesFiltradas = useMemo(() => {
    return comisionesData.filter((c) => {
      if (selectedEstado && selectedEstado !== '') {
        if (c.estadoPago.toLowerCase() !== selectedEstado.toLowerCase()) return false;
      }
      if (selectedProyectoId && selectedProyectoId !== '') {
        const registro = planillaComisionesData.find((item) => String(item.id) === c.id);
        if (registro?.proyectoId !== selectedProyectoId) return false;
      }
      if (selectedAsesorId) {
        const registro = planillaComisionesData.find((item) => String(item.id) === c.id);
        if (registro?.asesorId !== selectedAsesorId) return false;
      }
      // Filtro por Rango de Fechas (Desde / Hasta)
      if (fechaDesde || fechaHasta) {
        const tItem = parseDateToTime(c.fechaVenta);
        if (tItem <= 0) return false;
        if (fechaDesde) {
          const tDesde = parseDateToTime(fechaDesde);
          if (tDesde > 0 && tItem > 0 && tItem < tDesde) return false;
        }
        if (fechaHasta) {
          const tHasta = parseDateToTime(fechaHasta) + 86400000 - 1;
          if (tHasta > 0 && tItem > 0 && tItem > tHasta) return false;
        }
      }
      if (!busquedaGeneral.trim()) return true;
      const q = busquedaGeneral.toLowerCase().trim();
      return (
        c.asesorNombre.toLowerCase().includes(q) ||
        c.asesorDni.includes(q) ||
        c.proyectoTitulo.toLowerCase().includes(q) ||
        c.loteNumero.includes(q)
      );
    });
  }, [comisionesData, planillaComisionesData, busquedaGeneral, selectedEstado, selectedProyectoId, selectedAsesorId, fechaDesde, fechaHasta]);

  // Consolidado de Comisiones Agrupado por Asesor (por asesor monto)
  const comisionesConsolidadas = useMemo(() => {
    const map = new Map<string, {
      asesorNombre: string;
      asesorDni: string;
      totalVentas: number;
      montoTotalVentas: number;
      comisionPagada: number;
      comisionPendiente: number;
      totalComision: number;
      proyectosNombres: string[];
    }>();

    comisionesFiltradas.forEach((c) => {
      const key = (c.asesorNombre || 'Sin Asesor').trim();
      if (!map.has(key)) {
        map.set(key, {
          asesorNombre: key,
          asesorDni: c.asesorDni || '—',
          totalVentas: 0,
          montoTotalVentas: 0,
          comisionPagada: 0,
          comisionPendiente: 0,
          totalComision: 0,
          proyectosNombres: [],
        });
      }
      const item = map.get(key)!;
      item.totalVentas += 1;
      item.montoTotalVentas += (c.montoVenta || 0);
      const isPagada = (c.estadoPago || '').toLowerCase().startsWith('pag');
      if (isPagada) {
        item.comisionPagada += (c.montoComision || 0);
      } else {
        item.comisionPendiente += (c.montoComision || 0);
      }
      item.totalComision += (c.montoComision || 0);
      if (c.proyectoTitulo && !item.proyectosNombres.includes(c.proyectoTitulo)) {
        item.proyectosNombres.push(c.proyectoTitulo);
      }
    });

    return Array.from(map.values()).sort((a, b) => b.totalComision - a.totalComision);
  }, [comisionesFiltradas]);

  const totalesConsolidadas = useMemo(() => {
    const totalAsesores = comisionesConsolidadas.length;
    const totalVentas = comisionesConsolidadas.reduce((acc, curr) => acc + curr.totalVentas, 0);
    const totalMontoVentas = comisionesConsolidadas.reduce((acc, curr) => acc + curr.montoTotalVentas, 0);
    const totalPagadas = comisionesConsolidadas.reduce((acc, curr) => acc + curr.comisionPagada, 0);
    const totalPendientes = comisionesConsolidadas.reduce((acc, curr) => acc + curr.comisionPendiente, 0);
    const totalComision = comisionesConsolidadas.reduce((acc, curr) => acc + curr.totalComision, 0);
    return {
      totalAsesores,
      totalVentas,
      totalMontoVentas,
      totalPagadas,
      totalPendientes,
      totalComision,
    };
  }, [comisionesConsolidadas]);

  const totalesComisiones = useMemo(() => {
    const totalVentas = comisionesFiltradas.reduce((acc, curr) => acc + curr.montoVenta, 0);
    const totalComision = comisionesFiltradas.reduce((acc, curr) => acc + curr.montoComision, 0);
    const pagadas = comisionesFiltradas
      .filter((x) => x.estadoPago === 'Pagada')
      .reduce((acc, curr) => acc + curr.montoComision, 0);
    const pendientes = comisionesFiltradas
      .filter((x) => x.estadoPago === 'Pendiente')
      .reduce((acc, curr) => acc + curr.montoComision, 0);
    return {
      registros: comisionesFiltradas.length,
      totalVentas,
      totalComision,
      pagadas,
      pendientes,
    };
  }, [comisionesFiltradas]);

  // Agrupado Detallado Estilo Hoja de Excel: ASESOR (A-Z) -> LOTES (FECHA, LOTE, MONTO)
  const comisionesDetalladasAgrupadas: GrupoAsesorComisionDetalle[] = useMemo(() => {
    const asesoresMap = new Map<string, {
      asesorNombre: string;
      asesorDni: string;
      totalVentas: number;
      totalMontoVentas: number;
      totalComision: number;
      comisionPagada: number;
      comisionPendiente: number;
      lotes: ComisionReporte[];
      fechasMap: Map<string, {
        fecha: string;
        fechaTimestamp: number;
        totalVentasFecha: number;
        totalMontoVentaFecha: number;
        totalComisionFecha: number;
        comisionPagadaFecha: number;
        comisionPendienteFecha: number;
        lotes: ComisionReporte[];
      }>;
    }>();

    comisionesFiltradas.forEach((c) => {
      const aKey = (c.asesorNombre || 'Sin Asesor Asignado').trim();
      if (!asesoresMap.has(aKey)) {
        asesoresMap.set(aKey, {
          asesorNombre: aKey,
          asesorDni: c.asesorDni || '—',
          totalVentas: 0,
          totalMontoVentas: 0,
          totalComision: 0,
          comisionPagada: 0,
          comisionPendiente: 0,
          lotes: [],
          fechasMap: new Map(),
        });
      }

      const aseGroup = asesoresMap.get(aKey)!;
      aseGroup.totalVentas += 1;
      aseGroup.totalMontoVentas += (c.montoVenta || 0);
      aseGroup.totalComision += (c.montoComision || 0);

      const isPagada = (c.estadoPago || '').toLowerCase().startsWith('pag');
      if (isPagada) {
        aseGroup.comisionPagada += (c.montoComision || 0);
      } else {
        aseGroup.comisionPendiente += (c.montoComision || 0);
      }

      aseGroup.lotes.push(c);

      const fKey = (c.fechaVenta || 'Sin Fecha').trim();
      if (!aseGroup.fechasMap.has(fKey)) {
        aseGroup.fechasMap.set(fKey, {
          fecha: fKey,
          fechaTimestamp: parseDateToTime(fKey),
          totalVentasFecha: 0,
          totalMontoVentaFecha: 0,
          totalComisionFecha: 0,
          comisionPagadaFecha: 0,
          comisionPendienteFecha: 0,
          lotes: [],
        });
      }

      const fGroup = aseGroup.fechasMap.get(fKey)!;
      fGroup.totalVentasFecha += 1;
      fGroup.totalMontoVentaFecha += (c.montoVenta || 0);
      fGroup.totalComisionFecha += (c.montoComision || 0);
      if (isPagada) {
        fGroup.comisionPagadaFecha += (c.montoComision || 0);
      } else {
        fGroup.comisionPendienteFecha += (c.montoComision || 0);
      }

      fGroup.lotes.push(c);
    });

    const resultado: GrupoAsesorComisionDetalle[] = Array.from(asesoresMap.values()).map((ase) => {
      // Ordenar lotes del asesor: fecha desc -> loteNumero asc -> montoVenta desc
      ase.lotes.sort((a, b) => {
        const timeA = parseDateToTime(a.fechaVenta);
        const timeB = parseDateToTime(b.fechaVenta);
        if (timeA !== timeB) return timeB - timeA;
        const numA = a.loteNumero || '';
        const numB = b.loteNumero || '';
        const cmpNum = numA.localeCompare(numB, undefined, { numeric: true, sensitivity: 'base' });
        if (cmpNum !== 0) return cmpNum;
        return (b.montoVenta || 0) - (a.montoVenta || 0);
      });

      const gruposFecha: GrupoFechaComisionDetalle[] = Array.from(ase.fechasMap.values())
        .map((gf) => {
          gf.lotes.sort((a, b) => {
            const numA = a.loteNumero || '';
            const numB = b.loteNumero || '';
            return numA.localeCompare(numB, undefined, { numeric: true, sensitivity: 'base' });
          });
          return gf;
        })
        .sort((f1, f2) => f2.fechaTimestamp - f1.fechaTimestamp);

      return {
        asesorNombre: ase.asesorNombre,
        asesorDni: ase.asesorDni,
        totalVentas: ase.totalVentas,
        totalMontoVentas: ase.totalMontoVentas,
        totalComision: ase.totalComision,
        comisionPagada: ase.comisionPagada,
        comisionPendiente: ase.comisionPendiente,
        lotes: ase.lotes,
        gruposFecha,
      };
    });

    // Ordenar asesores alfabéticamente A-Z de forma estricta
    resultado.sort((a, b) => a.asesorNombre.localeCompare(b.asesorNombre, 'es', { sensitivity: 'base' }));

    return resultado;
  }, [comisionesFiltradas]);

  // =========================================================================
  // 5. DATA Y FILTRADO: PRÉSTAMOS (REAL SQL SERVER)
  // =========================================================================
  const prestamosFiltrados = useMemo(() => {
    return prestamosData.filter((p) => {
      if (selectedEstado && (p.cancelado ? 'Cancelado' : 'Activo') !== selectedEstado) return false;
      if (!busquedaGeneral.trim()) return true;
      const q = busquedaGeneral.toLowerCase().trim();
      const conc = (p.concepto || '').toLowerCase();
      const op = (p.numeroOperacion || p.numeroCheque || '').toLowerCase();
      const obs = (p.observaciones || '').toLowerCase();
      return conc.includes(q) || op.includes(q) || obs.includes(q);
    });
  }, [prestamosData, busquedaGeneral, selectedEstado]);

  const totalesPrestamos = useMemo(() => {
    const totalMonto = prestamosFiltrados.reduce((acc, curr) => acc + (Number(curr.monto) || 0), 0);
    return {
      registros: prestamosFiltrados.length,
      totalMonto,
    };
  }, [prestamosFiltrados]);

  // =========================================================================
  // 6. DATA Y FILTRADO: PAGOS Y COBRANZAS (POR FECHA, PROYECTO Y MÉTODO)
  // =========================================================================
  const parseFechaFlexible = (val?: string): Date | null => {
    if (!val) return null;
    const trimmed = val.trim();
    if (trimmed.includes('-')) {
      const datePart = trimmed.split('T')[0];
      const parts = datePart.split('-');
      if (parts.length === 3 && parts[0].length === 4) {
        const y = parseInt(parts[0], 10);
        const m = parseInt(parts[1], 10) - 1;
        const d = parseInt(parts[2], 10);
        const dt = new Date(y, m, d);
        if (!isNaN(dt.getTime())) return dt;
      }
    }
    if (trimmed.includes('/')) {
      const datePart = trimmed.split(' ')[0];
      const parts = datePart.split('/');
      if (parts.length === 3) {
        const d = parseInt(parts[0], 10);
        const m = parseInt(parts[1], 10) - 1;
        const y = parseInt(parts[2], 10);
        const dt = new Date(y, m, d);
        if (!isNaN(dt.getTime())) return dt;
      }
    }
    const fallback = new Date(trimmed);
    return isNaN(fallback.getTime()) ? null : fallback;
  };

  // Pagos efectivos: si la tabla de pagos viene vacía, deriva cobros/pagos registrados en lotes
  const pagosFiltrados = useMemo(() => {
    return pagosData.filter((p) => {
      // 1. Filtro por Rango de Fecha
      if (fechaDesde.trim() || fechaHasta.trim()) {
        const pDate = parseFechaFlexible(p.fechaPago);
        if (!pDate) return false;
        if (fechaDesde.trim()) {
          const dDesde = parseFechaFlexible(fechaDesde.trim());
          if (dDesde) {
            dDesde.setHours(0, 0, 0, 0);
            if (pDate < dDesde) return false;
          }
        }
        if (fechaHasta.trim()) {
          const dHasta = parseFechaFlexible(fechaHasta.trim());
          if (dHasta) {
            dHasta.setHours(23, 59, 59, 999);
            if (pDate > dHasta) return false;
          }
        }
      }

      // 2. Filtro por Proyecto
      if (selectedProyectoId) {
        if (p.proyectoId) {
          if (String(p.proyectoId) !== String(selectedProyectoId)) return false;
        } else {
          const proyectoSeleccionado = proyectos.find((proyecto) => proyecto.id === selectedProyectoId);
          const nombreProyecto = proyectoSeleccionado?.titulo || proyectoSeleccionado?.title;
          if (!nombreProyecto || p.proyectoNombre !== nombreProyecto) return false;
        }
      }

      // 3. Filtro por Método de Pago
      if (filtroMetodoPago) {
        if ((p.metodoPago || '').toLowerCase() !== filtroMetodoPago.toLowerCase()) return false;
      }

      // 4. Búsqueda General
      if (busquedaGeneral.trim()) {
        const q = busquedaGeneral.toLowerCase().trim();
        const cli = (p.clientesNombres || p.clienteNombre || '').toLowerCase();
        const op = (p.nroOperacion || p.numeroOperacion || '').toLowerCase();
        const conc = (p.concepto || '').toLowerCase();
        const proy = (p.proyectoNombre || '').toLowerCase();
        const mz = (p.manzanaNombre || '').toLowerCase();
        const lote = (p.numeroLote || '').toLowerCase();
        const ase = (p.asesorNombre || '').toLowerCase();
        if (
          !cli.includes(q) &&
          !op.includes(q) &&
          !conc.includes(q) &&
          !proy.includes(q) &&
          !mz.includes(q) &&
          !lote.includes(q) &&
          !ase.includes(q)
        ) {
          return false;
        }
      }

      return true;
    });
  }, [pagosData, proyectos, fechaDesde, fechaHasta, selectedProyectoId, filtroMetodoPago, busquedaGeneral]);

  const totalesPagos = useMemo(() => {
    const totalMonto = pagosFiltrados.reduce((acc, curr) => acc + (Number(curr.monto) || 0), 0);
    const efectivo = pagosFiltrados
      .filter((p) => (p.metodoPago || '').toLowerCase().includes('efectivo'))
      .reduce((acc, curr) => acc + (Number(curr.monto) || 0), 0);
    const bancarizado = totalMonto - efectivo;
    return {
      totalRegistros: pagosFiltrados.length,
      totalMonto,
      efectivo,
      bancarizado,
    };
  }, [pagosFiltrados]);

  // Normalizador de Fechas y Timestamps para orden descendente
  const normalizarFechaYTimestamp = (rawDate?: string): { fechaTexto: string; timestamp: number } => {
    if (!rawDate) {
      return {
        fechaTexto: '-',
        timestamp: 0,
      };
    }
    const str = rawDate.trim();
    if (str.includes('-')) {
      const datePart = str.split('T')[0];
      const parts = datePart.split('-');
      if (parts.length === 3) {
        const y = parseInt(parts[0], 10);
        const m = parseInt(parts[1], 10) - 1;
        const d = parseInt(parts[2], 10);
        const dt = new Date(y, m, d);
        return {
          fechaTexto: `${String(d).padStart(2, '0')}/${String(m + 1).padStart(2, '0')}/${y}`,
          timestamp: dt.getTime(),
        };
      }
    }
    if (str.includes('/')) {
      const parts = str.split(/[-/]/);
      if (parts.length === 3) {
        const d = parseInt(parts[0], 10);
        const m = parseInt(parts[1], 10) - 1;
        let y = parseInt(parts[2], 10);
        if (y < 100) y = y < 50 ? 2000 + y : 1900 + y;
        const dt = new Date(y, m, d);
        return {
          fechaTexto: `${String(d).padStart(2, '0')}/${String(m + 1).padStart(2, '0')}/${y}`,
          timestamp: dt.getTime(),
        };
      }
    }
    const dt = new Date(str);
    if (!isNaN(dt.getTime())) {
      return {
        fechaTexto: `${String(dt.getDate()).padStart(2, '0')}/${String(dt.getMonth() + 1).padStart(2, '0')}/${dt.getFullYear()}`,
        timestamp: dt.getTime(),
      };
    }
    return { fechaTexto: str, timestamp: 0 };
  };

  // =========================================================================
  // AGRUPACIÓN: REPORTE DETALLADO DE PAGOS (FECHA DESC -> CLIENTE ASC -> MONTO)
  // =========================================================================
  const pagosDetalladosConFechaYCliente = useMemo(() => {
    const fechaMap = new Map<string, {
      fecha: string;
      fechaTimestamp: number;
      totalMontoFecha: number;
      totalOperacionesFecha: number;
      clientesMap: Map<string, {
        clienteNombre: string;
        totalMontoCliente: number;
        pagos: Array<{
          id: string;
          fecha: string;
          nroOperacion: string;
          loteTexto: string;
          loteSortKey: string;
          proyectoNombre: string;
          manzanaNombre: string;
          concepto: string;
          metodoPago: string;
          monto: number;
        }>;
      }>;
    }>();

    pagosFiltrados.forEach((p) => {
      const { fechaTexto, timestamp } = normalizarFechaYTimestamp(p.fechaPago);
      const cliNom = (p.clientesNombres || p.clienteNombre || '-').trim();
      const numLote = p.numeroLote ? (p.numeroLote.toLowerCase().includes('lote') ? p.numeroLote : `Lote ${p.numeroLote}`) : '-';
      const proy = p.proyectoNombre || '-';
      const mz = p.manzanaNombre ? `Mz. ${p.manzanaNombre}` : '';
      const loteCompleto = `${proy} • ${mz ? `${mz} · ` : ''}${numLote}`;
      const monto = Number(p.monto) || 0;

      if (!fechaMap.has(fechaTexto)) {
        fechaMap.set(fechaTexto, {
          fecha: fechaTexto,
          fechaTimestamp: timestamp,
          totalMontoFecha: 0,
          totalOperacionesFecha: 0,
          clientesMap: new Map(),
        });
      }

      const fGrp = fechaMap.get(fechaTexto)!;
      fGrp.totalMontoFecha += monto;
      fGrp.totalOperacionesFecha += 1;

      if (!fGrp.clientesMap.has(cliNom)) {
        fGrp.clientesMap.set(cliNom, {
          clienteNombre: cliNom,
          totalMontoCliente: 0,
          pagos: [],
        });
      }

      const cGrp = fGrp.clientesMap.get(cliNom)!;
      cGrp.totalMontoCliente += monto;
      cGrp.pagos.push({
        id: `p-${p.id}`,
        fecha: fechaTexto,
        nroOperacion: p.nroOperacion || p.numeroOperacion || '-',
        loteTexto: loteCompleto,
        loteSortKey: p.numeroLote || '0',
        proyectoNombre: proy,
        manzanaNombre: mz,
        concepto: p.concepto || '-',
        metodoPago: p.metodoPago || '-',
        monto,
      });
    });

    const listaFechas = Array.from(fechaMap.values()).map((fGrp) => {
      const clientes = Array.from(fGrp.clientesMap.values()).sort((c1, c2) => {
        return c1.clienteNombre.localeCompare(c2.clienteNombre, undefined, { sensitivity: 'base' });
      });

      return {
        fecha: fGrp.fecha,
        fechaTimestamp: fGrp.fechaTimestamp,
        totalMontoFecha: fGrp.totalMontoFecha,
        totalOperacionesFecha: fGrp.totalOperacionesFecha,
        clientes,
      };
    });

    return listaFechas.sort((a, b) => b.fechaTimestamp - a.fechaTimestamp);
  }, [pagosFiltrados]);

  // =========================================================================
  // AGRUPACIÓN: REPORTE DETALLADO DE ASESORES (ASESOR ASC -> FECHA DESC -> LOTE ASC -> MONTO)
  // =========================================================================
  const asesoresDetalladosConFechasYLotes = useMemo(() => {
    const baseAsesores = [...asesoresFiltrados].sort((a, b) => {
      const nA = a.name || a.nombre || '';
      const nB = b.name || b.nombre || '';
      return nA.localeCompare(nB, undefined, { sensitivity: 'base' });
    });

    return baseAsesores.map((ase) => {
      const aId = (ase.id || '').trim().toLowerCase();
      const aNombre = (ase.name || ase.nombre || '').trim().toLowerCase();

      const operaciones: Array<{
        id: string;
        fecha: string;
        fechaTimestamp: number;
        loteNumero: string;
        loteSortKey: string;
        proyectoTitulo: string;
        manzanaNombre: string;
        clienteNombre: string;
        concepto: string;
        nroOperacion: string;
        metodoPago: string;
        monto: number;
        estado: string;
      }> = [];

      // A) Lotes asignados al Asesor
      lotesData.forEach((lt) => {
        const matchId = lt.asesorId
          ? lt.asesorId.trim().toLowerCase() === aId
          : !!lt.asesorNombre && lt.asesorNombre.trim().toLowerCase() === aNombre;
        if (matchId) {
          const { fechaTexto, timestamp } = normalizarFechaYTimestamp(lt.fechaRegistro);
          const numLote = lt.loteNumero ? (lt.loteNumero.toLowerCase().includes('lote') ? lt.loteNumero : `Lote ${lt.loteNumero}`) : '-';
          operaciones.push({
            id: `lt-${lt.loteId}`,
            fecha: fechaTexto,
            fechaTimestamp: timestamp,
            loteNumero: numLote,
            loteSortKey: lt.loteNumero || '0',
            proyectoTitulo: lt.proyectoTitulo || '-',
            manzanaNombre: lt.manzanaNombre ? `Mz. ${lt.manzanaNombre}` : '-',
            clienteNombre: lt.clienteNombre || '-',
            concepto: lt.estaVendido || (lt.estado || '').toLowerCase().includes('vend') ? 'Venta de Lote' : `Asignación (${lt.estado || '-'})`,
            nroOperacion: '-',
            metodoPago: '-',
            monto: Number(lt.precio) || Number(lt.sumaPagos) || 0,
            estado: lt.estado || (lt.estaVendido ? 'Vendido' : '-'),
          });
        }
      });

      // B) Pagos asignados al Asesor
      pagosData.forEach((p) => {
        const matchId = p.asesorId
          ? p.asesorId.trim().toLowerCase() === aId
          : !!p.asesorNombre && p.asesorNombre.trim().toLowerCase() === aNombre;
        if (matchId) {
          const { fechaTexto, timestamp } = normalizarFechaYTimestamp(p.fechaPago);
          const numLote = p.numeroLote ? (p.numeroLote.toLowerCase().includes('lote') ? p.numeroLote : `Lote ${p.numeroLote}`) : '-';
          operaciones.push({
            id: `pg-${p.id}`,
            fecha: fechaTexto,
            fechaTimestamp: timestamp,
            loteNumero: numLote,
            loteSortKey: p.numeroLote || '0',
            proyectoTitulo: p.proyectoNombre || '-',
            manzanaNombre: p.manzanaNombre ? `Mz. ${p.manzanaNombre}` : '-',
            clienteNombre: p.clientesNombres || p.clienteNombre || '-',
            concepto: p.concepto || '-',
            nroOperacion: p.nroOperacion || p.numeroOperacion || '-',
            metodoPago: p.metodoPago || '-',
            monto: Number(p.monto) || 0,
            estado: 'Cobrado',
          });
        }
      });

      const fechaMap = new Map<string, {
        fecha: string;
        fechaTimestamp: number;
        totalMontoFecha: number;
        lotes: typeof operaciones;
      }>();

      operaciones.forEach((op) => {
        if (!fechaMap.has(op.fecha)) {
          fechaMap.set(op.fecha, {
            fecha: op.fecha,
            fechaTimestamp: op.fechaTimestamp,
            totalMontoFecha: 0,
            lotes: [],
          });
        }
        const grp = fechaMap.get(op.fecha)!;
        grp.lotes.push(op);
        grp.totalMontoFecha += op.monto;
      });

      fechaMap.forEach((grp) => {
        grp.lotes.sort((x, y) => x.loteNumero.localeCompare(y.loteNumero, undefined, { numeric: true, sensitivity: 'base' }));
      });

      const gruposFecha = Array.from(fechaMap.values()).sort((d1, d2) => d2.fechaTimestamp - d1.fechaTimestamp);
      const totalMontoOperaciones = operaciones.reduce((acc, curr) => acc + curr.monto, 0);

      return {
        id: ase.id,
        nombre: ase.name || ase.nombre || '-',
        dni: ase.dni || '-',
        telefono: ase.phone || ase.telefono || '-',
        email: ase.email || ase.correo || '-',
        activo: Boolean(ase.active || ase.activo),
        calificacion: ase.calificacion,
        totalVentas: Number(ase.totalVentas) || 0,
        totalMontoOperaciones,
        gruposFecha,
        tieneOperaciones: operaciones.length > 0,
      };
    });
  }, [asesoresFiltrados, lotesData, pagosData]);


  // =========================================================================
  // EXPORTACIONES E IMPRESIONES DINÁMICAS POR TAB
  // =========================================================================
  const handleExportarCSV = () => {
    if (Platform.OS !== 'web') {
      VentanaModal.alerta('Exportación CSV', 'La descarga de archivos CSV está disponible en la versión web.');
      return;
    }

    try {
      setIsExporting(true);
      let csvContent = '';
      const fechaHoy = new Date().toISOString().slice(0, 10);

      if (activeTab === 'lotes') {
        if (modoReporte === 'general') {
          let lines: string[] = ['"Proyecto","Manzana","Lote","Estado","Cliente","Asesor","Precio (S/)","Cobrado (S/)","Saldo (S/)"'];
          lotesFiltrados.forEach((r) => {
            lines.push(`"${r.proyectoTitulo}","${r.manzanaNombre}","${r.loteNumero}","${r.estaVendido ? 'Vendido' : r.estado}","${r.clienteNombre || ''}","${r.asesorNombre || ''}","${r.precio.toFixed(2)}","${r.sumaPagos.toFixed(2)}","${r.resto.toFixed(2)}"`);
          });
          lines.push(`"TOTAL","${totalesLotes.totalRegistros} lotes","","${totalesLotes.totalVendidos} vendidos","","","${totalesLotes.totalPrecio.toFixed(2)}","${totalesLotes.totalPagos.toFixed(2)}","${totalesLotes.totalResto.toFixed(2)}"`);
          csvContent = '\uFEFF' + lines.join('\r\n');
        } else {
          let lines: string[] = [
            '"Sección","Proyecto","Manzana","Lote","Estado","Cliente Titular","Asesor","Tipo Movimiento","Fecha Movimiento","Concepto / Detalle","N° Operacion","Metodo de Pago","Monto Movimiento (S/)","Precio Lote (S/)","Total Separacion (S/)","Total Pagos (S/)","Total Cobrado (S/)","Saldo Pendiente (S/)"'
          ];
          // Sección 1: Con pagos y separaciones
          lotesConPagos.forEach((r) => {
            const movs = [...r.separaciones, ...r.pagos];
            if (movs.length === 0) {
              lines.push(`"1. CON PAGOS Y SEPARACIONES","${r.proyectoTitulo}","${r.manzanaNombre}","${r.loteNumero}","${r.estaVendido ? 'Vendido' : r.estado}","${r.clienteNombre}","${r.asesorNombre}","Sin Movimientos","-","Sin movimientos registrados","-","-","0.00","${r.precio.toFixed(2)}","${r.totalSeparaciones.toFixed(2)}","${r.totalPagosCuotas.toFixed(2)}","${r.totalCobrado.toFixed(2)}","${r.resto.toFixed(2)}"`);
            } else {
              movs.forEach((m) => {
                const tipo = m.tipo === 'separacion' ? 'Separación' : 'Pago / Cuota';
                lines.push(`"1. CON PAGOS Y SEPARACIONES","${r.proyectoTitulo}","${r.manzanaNombre}","${r.loteNumero}","${r.estaVendido ? 'Vendido' : r.estado}","${r.clienteNombre}","${r.asesorNombre}","${tipo}","${m.fecha}","${m.concepto}","${m.nroOperacion}","${m.metodoPago}","${m.monto.toFixed(2)}","${r.precio.toFixed(2)}","${r.totalSeparaciones.toFixed(2)}","${r.totalPagosCuotas.toFixed(2)}","${r.totalCobrado.toFixed(2)}","${r.resto.toFixed(2)}"`);
              });
            }
          });
          // Sección 2: Sin pagos / disponibles
          lotesSinPagos.forEach((r) => {
            lines.push(`"2. SIN MOVIMIENTOS / DISPONIBLES","${r.proyectoTitulo}","${r.manzanaNombre}","${r.loteNumero}","${r.estaVendido ? 'Vendido' : r.estado}","${r.clienteNombre || 'Sin cliente'}","${r.asesorNombre || 'Sin asesor'}","Sin Movimientos","-","Sin movimientos registrados","-","-","0.00","${r.precio.toFixed(2)}","0.00","0.00","0.00","${r.precio.toFixed(2)}"`);
          });
          const totSep = lotesDetalladosConMovimientos.reduce((a, c) => a + c.totalSeparaciones, 0);
          lines.push(`"TOTALES GENERALES","","${totalesLotes.totalRegistros} Lotes (${resumenConPagos.totalLotes} con pagos, ${resumenSinPagos.totalLotes} sin pagos)","${totalesLotes.totalVendidos} Vendidos","","","","","","","","","${totalesLotes.totalPrecio.toFixed(2)}","${totSep.toFixed(2)}","${totalesLotes.totalPagos.toFixed(2)}","${totalesLotes.totalPagos.toFixed(2)}","${totalesLotes.totalResto.toFixed(2)}"`);
          csvContent = '\uFEFF' + lines.join('\r\n');
        }
      } else if (activeTab === 'clientes') {
        if (modoReporte === 'general') {
          let lines: string[] = ['"Cliente","DNI / Documento","Proyectos (Interés / Operación)","Telefono","Correo","Estado"'];
          clientesFiltrados.forEach((c) => {
            lines.push(`"${c.nombre || c.name || ''}","${c.dni || ''}","${obtenerProyectosDelCliente(c).replace(/"/g, '""')}","${c.telefono || c.phone || ''}","${c.email || c.correo || ''}","${c.estado || ''}"`);
          });
          csvContent = '\uFEFF' + lines.join('\r\n');
        } else {
          let lines: string[] = [
            '"DNI / Doc","Cliente","Telefono","Email","Proyecto Interes","Estado Cliente","Lote","Proyecto Lote","Manzana Lote","Estado Lote","Precio Lote (S/)","Tipo Registro","Fecha","Concepto / Detalle","N° Operacion","Metodo de Pago","Monto Movimiento (S/)","Total Separacion (S/)","Total Pagos (S/)","Total Cobrado (S/)","Saldo Pendiente (S/)"'
          ];
          clientesDetalladosConLotesYPagos.forEach((cli) => {
            if (cli.lotes.length === 0) {
              lines.push(`"${cli.dni}","${cli.nombre}","${cli.telefono}","${cli.email}","${cli.proyectoInteresadoTitulo}","${cli.estado}","Sin lote asociado","-","-","-","0.00","Sin Movimientos","-","Sin lotes registrados","-","-","0.00","0.00","0.00","0.00","0.00"`);
            } else {
              cli.lotes.forEach((lt) => {
                const movs = [...lt.separaciones, ...lt.pagos];
                if (movs.length === 0) {
                  lines.push(`"${cli.dni}","${cli.nombre}","${cli.telefono}","${cli.email}","${cli.proyectoInteresadoTitulo}","${cli.estado}","Lote ${lt.loteNumero}","${lt.proyectoTitulo}","${lt.manzanaNombre}","${lt.estado}","${lt.precio.toFixed(2)}","Sin Movimientos","-","Lote sin pagos registrados","-","-","0.00","0.00","0.00","0.00","${lt.resto.toFixed(2)}"`);
                } else {
                  movs.forEach((m) => {
                    const tipo = m.tipo === 'separacion' ? 'Separación' : 'Pago / Cuota';
                    lines.push(`"${cli.dni}","${cli.nombre}","${cli.telefono}","${cli.email}","${cli.proyectoInteresadoTitulo}","${cli.estado}","Lote ${lt.loteNumero}","${lt.proyectoTitulo}","${lt.manzanaNombre}","${lt.estado}","${lt.precio.toFixed(2)}","${tipo}","${m.fecha}","${m.concepto}","${m.nroOperacion}","${m.metodoPago}","${m.monto.toFixed(2)}","${lt.totalSeparaciones.toFixed(2)}","${lt.totalPagosCuotas.toFixed(2)}","${lt.totalCobrado.toFixed(2)}","${lt.resto.toFixed(2)}"`);
                  });
                }
              });
            }
          });
          const totValorLotes = clientesDetalladosConLotesYPagos.reduce((a, c) => a + c.totalPrecioLotes, 0);
          const totSep = clientesDetalladosConLotesYPagos.reduce((a, c) => a + c.totalSeparaciones, 0);
          const totPag = clientesDetalladosConLotesYPagos.reduce((a, c) => a + c.totalPagosCuotas, 0);
          const totAbo = clientesDetalladosConLotesYPagos.reduce((a, c) => a + c.totalAbonado, 0);
          const totSal = clientesDetalladosConLotesYPagos.reduce((a, c) => a + c.saldoPendiente, 0);
          lines.push(`"TOTAL GENERAL CARTERA","${clientesFiltrados.length} Clientes","","","","","","","","","${totValorLotes.toFixed(2)}","","","","","","","${totSep.toFixed(2)}","${totPag.toFixed(2)}","${totAbo.toFixed(2)}","${totSal.toFixed(2)}"`);
          csvContent = '\uFEFF' + lines.join('\r\n');
        }
      } else if (activeTab === 'asesores') {
        if (modoReporte === 'general') {
          let lines: string[] = ['"Ranking","Asesor Comercial","DNI / Doc","Ventas Cerradas","Rating","Estado"'];
          resumenAsesoresGeneral.forEach((a, idx) => {
            lines.push(`"${idx + 1}","${a.name || a.nombre}","${a.dni || ''}","${a.totalVentas || 0}","${a.calificacion ?? ''}","${a.active || a.activo ? 'Activo' : 'Inactivo'}"`);
          });
          lines.push(`"TOTAL","${asesoresFiltrados.length} Asesores","","${asesoresFiltrados.reduce((acc, curr) => acc + (curr.totalVentas || 0), 0)} Ventas","",""`);
          csvContent = '\uFEFF' + lines.join('\r\n');
        } else {
          let lines: string[] = [
            '"DNI Asesor","Nombre Asesor","Telefono","Email","Estado Asesor","Rating","Fecha Operacion","Lote","Proyecto","Manzana","Cliente Titular","Concepto / Operacion","N° Operacion","Metodo de Pago","Estado Operacion","Monto (S/)","Subtotal Fecha (S/)","Total Asesor (S/)"'
          ];
          asesoresDetalladosConFechasYLotes.forEach((ase) => {
            if (!ase.tieneOperaciones) {
              lines.push(`"${ase.dni}","${ase.nombre}","${ase.telefono}","${ase.email}","${ase.activo ? 'Activo' : 'Inactivo'}","${ase.calificacion}","-","Sin Lotes Asignados","-","-","-","Sin operaciones registradas","-","-","-","0.00","0.00","0.00"`);
            } else {
              ase.gruposFecha.forEach((grp) => {
                grp.lotes.forEach((lt) => {
                  lines.push(`"${ase.dni}","${ase.nombre}","${ase.telefono}","${ase.email}","${ase.activo ? 'Activo' : 'Inactivo'}","${ase.calificacion}","${grp.fecha}","${lt.loteNumero}","${lt.proyectoTitulo}","${lt.manzanaNombre}","${lt.clienteNombre}","${lt.concepto}","${lt.nroOperacion}","${lt.metodoPago}","${lt.estado}","${lt.monto.toFixed(2)}","${grp.totalMontoFecha.toFixed(2)}","${ase.totalMontoOperaciones.toFixed(2)}"`);
                });
              });
            }
          });
          const totMonto = asesoresDetalladosConFechasYLotes.reduce((a, c) => a + c.totalMontoOperaciones, 0);
          lines.push(`"TOTAL GENERAL AUDITORIA","${asesoresDetalladosConFechasYLotes.length} Asesores","","","","","","","","","","","","","","${totMonto.toFixed(2)}","","${totMonto.toFixed(2)}"`);
          csvContent = '\uFEFF' + lines.join('\r\n');
        }
      } else if (activeTab === 'comisiones') {
        const esConsolidado = modoReporte === 'general' || tipoResultadoComision === 'consolidado';
        if (esConsolidado) {
          let lines: string[] = ['"N°","Asesor Comercial","DNI / Doc","Proyecto","Lote","Fecha Venta","Monto Venta (S/)","% Comision","Comision (S/)","Estado"'];
          comisionesFiltradas.forEach((c, idx) => {
            lines.push(`"${idx + 1}","${c.asesorNombre}","${c.asesorDni}","${c.proyectoTitulo}","${c.loteNumero}","${c.fechaVenta}","${c.montoVenta.toFixed(2)}","${c.tasaComision}","${c.montoComision.toFixed(2)}","${c.estadoPago}"`);
          });
          lines.push(`"TOTAL","","","","","${totalesComisiones.registros} comisiones","${totalesComisiones.totalVentas.toFixed(2)}","","${totalesComisiones.totalComision.toFixed(2)}"`);
          csvContent = '\uFEFF' + lines.join('\r\n');
        } else {
          let lines: string[] = ['"N°","Asesor Comercial","DNI","Fecha Venta","Proyecto Inmobiliario","Lote","Monto Venta (S/)","% Comision","Comision Ganada (S/)","Estado Pago"'];
          comisionesDetalladasAgrupadas.forEach((ase) => {
            lines.push(`"ASESOR: ${ase.asesorNombre}","DNI: ${ase.asesorDni}","","","","","${ase.totalVentas} Ventas","","",""`);
            ase.lotes.forEach((lt, ltIdx) => {
              lines.push(`"${ltIdx + 1}","${ase.asesorNombre}","${ase.asesorDni}","${lt.fechaVenta}","${lt.proyectoTitulo}","Lote ${lt.loteNumero}","${lt.montoVenta.toFixed(2)}","${lt.tasaComision}%","${lt.montoComision.toFixed(2)}","${lt.estadoPago}"`);
            });
            lines.push(`"SUBTOTAL ${ase.asesorNombre}","${ase.asesorDni}","","","","${ase.totalVentas} Ventas","${ase.totalMontoVentas.toFixed(2)}","-","${ase.totalComision.toFixed(2)}","Pagadas: ${ase.comisionPagada.toFixed(2)} | Pend: ${ase.comisionPendiente.toFixed(2)}"`);
          });
          lines.push(`"TOTAL GENERAL COMISIONES","","","","","${totalesComisiones.registros} Ventas","${totalesComisiones.totalVentas.toFixed(2)}","-","${totalesComisiones.totalComision.toFixed(2)}","Pagadas: ${totalesComisiones.pagadas.toFixed(2)} | Pend: ${totalesComisiones.pendientes.toFixed(2)}"`);
          csvContent = '\uFEFF' + lines.join('\r\n');
        }
      } else if (activeTab === 'pagos') {
        if (modoReporte === 'general') {
          let lines: string[] = ['"Fecha","Cliente","Proyecto","Manzana","Lote","Concepto","Metodo de Pago","N° Operacion","Monto (S/)"'];
          pagosFiltrados.forEach((p) => {
            const fecha = normalizarFechaYTimestamp(p.fechaPago).fechaTexto;
            lines.push(`"${fecha}","${p.clientesNombres || p.clienteNombre || ''}","${p.proyectoNombre || ''}","${p.manzanaNombre || ''}","${p.numeroLote || ''}","${p.concepto || ''}","${p.metodoPago || ''}","${p.nroOperacion || p.numeroOperacion || ''}","${(Number(p.monto) || 0).toFixed(2)}"`);
          });
          csvContent = '\uFEFF' + lines.join('\r\n');
        } else {
          let lines: string[] = [
            '"Fecha","Cliente Titular","N° Operacion","Proyecto","Manzana","Lote","Concepto / Detalle","Metodo de Pago","Monto Pago (S/)","Subtotal Cliente en Fecha (S/)","Subtotal Fecha (S/)"'
          ];
          pagosDetalladosConFechaYCliente.forEach((grp) => {
            grp.clientes.forEach((cli) => {
              cli.pagos.forEach((p) => {
                lines.push(`"${grp.fecha}","${cli.clienteNombre}","${p.nroOperacion}","${p.proyectoNombre}","${p.manzanaNombre}","${p.loteTexto}","${p.concepto}","${p.metodoPago}","${p.monto.toFixed(2)}","${cli.totalMontoCliente.toFixed(2)}","${grp.totalMontoFecha.toFixed(2)}"`);
              });
            });
          });
          const totRecaudado = pagosDetalladosConFechaYCliente.reduce((a, c) => a + c.totalMontoFecha, 0);
          const totOps = pagosDetalladosConFechaYCliente.reduce((a, c) => a + c.totalOperacionesFecha, 0);
          lines.push(`"TOTAL GENERAL RECAUDADO","${totOps} Operaciones","","","","","","","${totRecaudado.toFixed(2)}","","${totRecaudado.toFixed(2)}"`);
          csvContent = '\uFEFF' + lines.join('\r\n');
        }
      } else if (activeTab === 'prestamos') {
        if (modoReporte === 'general') {
          let lines: string[] = ['"Fecha","Concepto","Metodo","N° Operacion / Cheque","Monto Otorgado (S/)","Total Abonado (S/)","Saldo Pendiente (S/)","Estado"'];
          prestamosFiltrados.forEach((p) => {
            const metodo = p.metodoPago || (p.esEfectivo ? 'Efectivo' : p.esTransferencia ? 'Transferencia' : p.esCheque ? 'Cheque' : '-');
            const saldo = p.saldoPendiente != null ? p.saldoPendiente : (Number(p.monto) || 0) - (Number(p.totalAbonado) || 0);
            lines.push(`"${p.fecha || ''}","${p.concepto || ''}","${metodo}","${p.numeroOperacion || p.numeroCheque || ''}","${(Number(p.monto) || 0).toFixed(2)}","${(Number(p.totalAbonado) || 0).toFixed(2)}","${saldo.toFixed(2)}","${p.cancelado ? 'Cancelado' : 'Activo'}"`);
          });
          csvContent = '\uFEFF' + lines.join('\r\n');
        } else {
          let lines: string[] = [
            '"ID","Fecha","Concepto","Metodo de Pago","N° Operacion / Cheque","Monto Otorgado (S/)","Total Abonado (S/)","Saldo Pendiente (S/)","Estado","Observaciones"'
          ];
          prestamosFiltrados.forEach((p) => {
            lines.push(`"${p.id}","${p.fecha || '-'}","${p.concepto || '-'}","${p.metodoPago || '-'}","${p.numeroOperacion || p.numeroCheque || '-'}","${(Number(p.monto) || 0).toFixed(2)}","${(Number(p.totalAbonado) || 0).toFixed(2)}","${(Number(p.saldoPendiente) || 0).toFixed(2)}","${p.cancelado ? 'Cancelado' : 'Activo'}","${p.observaciones || '-'}"`);
          });
          lines.push(`"TOTAL GENERAL","${totalesPrestamos.registros} Préstamos","","","","${totalesPrestamos.totalMonto.toFixed(2)}","","","",""`);
          csvContent = '\uFEFF' + lines.join('\r\n');
        }
      }

      if (Platform.OS === 'web') {
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.setAttribute('download', `Reporte_${activeTab.toUpperCase()}_${modoReporte === 'general' ? 'CONSOLIDADO' : 'DETALLADO'}_${fechaHoy}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
      } else {
        VentanaModal.alerta('Éxito', `Exportación de ${activeTab} (${modoReporte.toUpperCase()}) generada exitosamente.`);
      }
    } catch (e: any) {
      VentanaModal.alerta('Error', e.message || 'No se pudo exportar el archivo.');
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportarPDF = () => {
    if (Platform.OS !== 'web') {
      VentanaModal.alerta('Impresión', 'Disponible en entorno Web.');
      return;
    }

    const empNombre = empresa?.nombre || '—';
    const empRuc = empresa?.ruc || '—';
    const empDir = empresa?.direccion || '—';
    const empTel = empresa?.telefono || '—';
    const fechaActual = new Date().toLocaleString('es-PE');

    let reportTitle = '';
    let thHtml = '';
    let rowsHtml = '';
    let footerSummaryHtml = '';
    let customReportBodyHtml = '';

    if (activeTab === 'lotes') {
      if (modoReporte === 'general') {
        reportTitle = 'Reporte Consolidado de Lotes y Terrenos';
        thHtml = `
          <th>Proyecto</th><th>Manzana</th><th>Lote</th><th>Cliente</th><th>Asesor</th>
          <th>Estado</th><th style="text-align: right;">Precio</th><th style="text-align: right;">Cobrado</th><th style="text-align: right;">Saldo</th>
        `;
        lotesFiltrados.forEach((r, i) => {
          const bg = i % 2 === 0 ? '#FFFFFF' : '#F8FAFC';
          rowsHtml += `
            <tr style="background-color: ${bg};">
              <td style="font-weight: 700; color: #1E40AF;">${r.proyectoTitulo}</td>
              <td style="font-weight: 600;">${r.manzanaNombre}</td>
              <td style="text-align: center; font-weight: 700;">${r.loteNumero}</td>
              <td>${r.clienteNombre || 'Sin cliente'}</td>
              <td>${r.asesorNombre || 'Sin asesor'}</td>
              <td style="text-align: center;">${r.estaVendido ? 'Vendido' : r.estado}</td>
              <td style="text-align: right;">${formatearMoneda(r.precio)}</td>
              <td style="text-align: right; color: #15803D; font-weight: 600;">${formatearMoneda(r.sumaPagos)}</td>
              <td style="text-align: right; color: #DC2626; font-weight: 700;">${formatearMoneda(r.resto)}</td>
            </tr>
          `;
        });
      } else {
        reportTitle = 'Reporte Detallado de Lotes con Separaciones y Pagos';
        const totalSepGlobal = lotesDetalladosConMovimientos.reduce((a, c) => a + c.totalSeparaciones, 0);

        const renderLoteHtmlCard = (r: any) => {
          const stBadge = r.estaVendido ? 'VENDIDO' : r.estado === 'Reservado' ? 'RESERVADO' : r.estado === 'En Financiamiento' ? 'EN FINANCIAMIENTO' : 'DISPONIBLE';
          const stColor = r.estaVendido ? '#DC2626' : r.estado === 'Reservado' ? '#D97706' : r.estado === 'En Financiamiento' ? '#2563EB' : '#15803D';

          return `
              <div style="margin-bottom: 14px; border: 1.5px solid #CBD5E1; border-radius: 6px; overflow: hidden; page-break-inside: avoid; background: #FFFFFF;">
                <!-- Cabecera del Lote -->
                <div style="background: #1E40AF; color: #FFFFFF; padding: 7px 12px; display: flex; justify-content: space-between; align-items: center;">
                  <div style="display: flex; align-items: center; gap: 8px;">
                    <span style="background: #FFFFFF; color: #1E40AF; font-weight: 900; padding: 2px 8px; border-radius: 4px; font-size: 11.5px;">
                      LOTE ${r.loteNumero}
                    </span>
                    <span style="font-size: 12.5px; font-weight: 700;">
                      ${r.proyectoTitulo} • ${r.manzanaNombre}
                    </span>
                  </div>
                  <div>
                    <span style="background: ${stColor}; color: #FFFFFF; padding: 2px 10px; border-radius: 12px; font-weight: 800; font-size: 10.5px;">
                      ${stBadge}
                    </span>
                  </div>
                </div>

                <!-- Barra Financiera y de Cliente -->
                <div style="background: #F8FAFC; padding: 6px 12px; border-bottom: 1px solid #E2E8F0; display: flex; justify-content: space-between; flex-wrap: wrap; font-size: 10.5px; gap: 8px;">
                  <div>
                    <strong>Cliente / Titular:</strong> ${r.clienteNombre || 'Sin cliente asignado'}
                    ${r.asesorNombre ? `<span style="color: #64748B; margin-left: 8px;">• Asesor: ${r.asesorNombre}</span>` : ''}
                  </div>
                  <div style="display: flex; gap: 12px; font-weight: 700;">
                    <span>Precio: ${formatearMoneda(r.precio)}</span>
                    <span style="color: #B45309;">Separación: ${formatearMoneda(r.totalSeparaciones)}</span>
                    <span style="color: #15803D;">Pagos: ${formatearMoneda(r.totalPagosCuotas)}</span>
                    <span style="color: #1E40AF;">Total Cobrado: ${formatearMoneda(r.totalCobrado)}</span>
                    <span style="color: #DC2626;">Saldo Resto: ${formatearMoneda(r.resto)}</span>
                  </div>
                </div>

                <!-- 1. SEPARACIONES DEL LOTE -->
                <div style="padding: 6px 12px 4px 12px;">
                  <div style="font-weight: 800; font-size: 10px; color: #92400E; margin-bottom: 3px;">
                    <span style="background: #FEF3C7; padding: 1px 6px; border-radius: 3px;">1. SEPARACIONES Y RESERVAS</span>
                    <span style="margin-left: 6px;">${r.separaciones.length > 0 ? `(${r.separaciones.length} registro(s) • Total: ${formatearMoneda(r.totalSeparaciones)})` : '(Sin separación)'}</span>
                  </div>

                  ${r.separaciones.length > 0 ? `
                    <table style="width: 100%; border-collapse: collapse; font-size: 9.5px; margin-bottom: 6px; border: 1px solid #FDE68A;">
                      <thead>
                        <tr style="background: #FFFBEB; color: #78350F; text-transform: uppercase;">
                          <th style="padding: 4px 6px; width: 5%; text-align: center; border: 1px solid #FDE68A;">#</th>
                          <th style="padding: 4px 6px; width: 15%; border: 1px solid #FDE68A;">Fecha</th>
                          <th style="padding: 4px 6px; width: 30%; border: 1px solid #FDE68A;">Concepto</th>
                          <th style="padding: 4px 6px; width: 18%; border: 1px solid #FDE68A;">N° Operación / Voucher</th>
                          <th style="padding: 4px 6px; width: 17%; border: 1px solid #FDE68A;">Medio de Pago</th>
                          <th style="padding: 4px 6px; width: 15%; text-align: right; border: 1px solid #FDE68A;">Monto Separación</th>
                        </tr>
                      </thead>
                      <tbody>
                        ${r.separaciones.map((s: any, sIdx: number) => `
                          <tr style="background: ${sIdx % 2 === 0 ? '#FFFFFF' : '#FFFDF5'};">
                            <td style="padding: 3px 6px; text-align: center; border: 1px solid #FEF3C7;">${sIdx + 1}</td>
                            <td style="padding: 3px 6px; border: 1px solid #FEF3C7; font-weight: 600;">${s.fecha}</td>
                            <td style="padding: 3px 6px; border: 1px solid #FEF3C7; color: #92400E; font-weight: 700;">${s.concepto}</td>
                            <td style="padding: 3px 6px; border: 1px solid #FEF3C7; font-family: monospace;">${s.nroOperacion}</td>
                            <td style="padding: 3px 6px; border: 1px solid #FEF3C7;">${s.metodoPago}</td>
                            <td style="padding: 3px 6px; text-align: right; border: 1px solid #FEF3C7; font-weight: 800; color: #B45309;">${formatearMoneda(s.monto)}</td>
                          </tr>
                        `).join('')}
                      </tbody>
                    </table>
                  ` : `
                    <div style="font-size: 9.5px; color: #64748B; font-style: italic; padding: 3px 8px; background: #F8FAFC; border-radius: 4px; margin-bottom: 4px;">
                      No registra pagos de separación (${r.estado === 'Disponible' ? 'Lote Disponible' : 'Sin separación previa'}).
                    </div>
                  `}
                </div>

                <!-- 2. PAGOS Y CUOTAS DEL LOTE -->
                <div style="padding: 4px 12px 6px 12px;">
                  <div style="font-weight: 800; font-size: 10px; color: #166534; margin-bottom: 3px;">
                    <span style="background: #DCFCE7; padding: 1px 6px; border-radius: 3px;">2. PAGOS, CUOTAS Y AMORTIZACIONES</span>
                    <span style="margin-left: 6px;">${r.pagos.length > 0 ? `(${r.pagos.length} pago(s) • Total: ${formatearMoneda(r.totalPagosCuotas)})` : '(Sin pagos)'}</span>
                  </div>

                  ${r.pagos.length > 0 ? `
                    <table style="width: 100%; border-collapse: collapse; font-size: 9.5px; border: 1px solid #BBF7D0;">
                      <thead>
                        <tr style="background: #F0FDF4; color: #14532D; text-transform: uppercase;">
                          <th style="padding: 4px 6px; width: 5%; text-align: center; border: 1px solid #BBF7D0;">#</th>
                          <th style="padding: 4px 6px; width: 15%; border: 1px solid #BBF7D0;">Fecha de Pago</th>
                          <th style="padding: 4px 6px; width: 30%; border: 1px solid #BBF7D0;">Concepto / Detalle</th>
                          <th style="padding: 4px 6px; width: 18%; border: 1px solid #BBF7D0;">N° Operación / Voucher</th>
                          <th style="padding: 4px 6px; width: 17%; border: 1px solid #BBF7D0;">Medio de Pago</th>
                          <th style="padding: 4px 6px; width: 15%; text-align: right; border: 1px solid #BBF7D0;">Monto Pagado</th>
                        </tr>
                      </thead>
                      <tbody>
                        ${r.pagos.map((p: any, pIdx: number) => `
                          <tr style="background: ${pIdx % 2 === 0 ? '#FFFFFF' : '#F9FDF9'};">
                            <td style="padding: 3px 6px; text-align: center; border: 1px solid #DCFCE7;">${pIdx + 1}</td>
                            <td style="padding: 3px 6px; border: 1px solid #DCFCE7; font-weight: 600;">${p.fecha}</td>
                            <td style="padding: 3px 6px; border: 1px solid #DCFCE7; color: #166534; font-weight: 700;">${p.concepto}</td>
                            <td style="padding: 3px 6px; border: 1px solid #DCFCE7; font-family: monospace;">${p.nroOperacion}</td>
                            <td style="padding: 3px 6px; border: 1px solid #DCFCE7;">${p.metodoPago}</td>
                            <td style="padding: 3px 6px; text-align: right; border: 1px solid #DCFCE7; font-weight: 800; color: #15803D;">${formatearMoneda(p.monto)}</td>
                          </tr>
                        `).join('')}
                      </tbody>
                    </table>
                  ` : `
                    <div style="font-size: 9.5px; color: #64748B; font-style: italic; padding: 3px 8px; background: #F8FAFC; border-radius: 4px;">
                      No registra pagos ni cuotas a la fecha.
                    </div>
                  `}
                </div>
              </div>
            `;
        };

        customReportBodyHtml = `
          <!-- Resumen Superior de Auditoría de Lotes -->
          <div style="background: #F1F5F9; border: 1.5px solid #CBD5E1; border-radius: 6px; padding: 10px 14px; margin-bottom: 16px; display: flex; justify-content: space-between; flex-wrap: wrap; gap: 10px; font-size: 11px;">
            <div><strong>Total Lotes:</strong> ${totalesLotes.totalRegistros} Lotes</div>
            <div style="color: #DC2626;"><strong>Vendidos:</strong> ${totalesLotes.totalVendidos}</div>
            <div style="color: #15803D;"><strong>Disponibles:</strong> ${totalesLotes.totalDisponibles}</div>
            <div style="color: #D97706;"><strong>Reservados:</strong> ${totalesLotes.totalReservados}</div>
            <div><strong>Valor Total:</strong> ${formatearMoneda(totalesLotes.totalPrecio)}</div>
            <div style="color: #B45309;"><strong>Separación:</strong> ${formatearMoneda(totalSepGlobal)}</div>
            <div style="color: #15803D;"><strong>Pagos/Cuotas:</strong> ${formatearMoneda(totalesLotes.totalPagos)}</div>
            <div style="color: #DC2626; font-weight: 800;"><strong>Saldo Pendiente:</strong> ${formatearMoneda(totalesLotes.totalResto)}</div>
          </div>

          <!-- SECCIÓN 1: LOTES CON PAGOS Y SEPARACIONES REGISTRADAS -->
          <div style="background: linear-gradient(90deg, #166534, #15803D); color: #FFFFFF; padding: 9px 14px; border-radius: 6px; margin: 18px 0 12px 0; display: flex; justify-content: space-between; align-items: center; page-break-inside: avoid;">
            <div style="font-size: 12.5px; font-weight: 800; letter-spacing: 0.5px;">
              SECCIÓN 1: LOTES CON PAGOS Y SEPARACIONES REGISTRADAS (${resumenConPagos.totalLotes} LOTES)
            </div>
            <div style="font-size: 11px; display: flex; gap: 14px; font-weight: 700;">
              <span>Recaudado: ${formatearMoneda(resumenConPagos.totalCobrado)}</span>
              <span>Saldo: ${formatearMoneda(resumenConPagos.saldoResto)}</span>
            </div>
          </div>

          ${lotesConPagos.length > 0 ? lotesConPagos.map((r) => renderLoteHtmlCard(r)).join('') : `
            <div style="padding: 12px; background: #F8FAFC; border: 1px dashed #CBD5E1; border-radius: 6px; text-align: center; color: #64748B; font-size: 11px; margin-bottom: 14px;">
              No se encontraron lotes con pagos o separaciones registradas para los filtros aplicados.
            </div>
          `}

          <!-- SECCIÓN 2: LOTES DISPONIBLES (SIN PAGOS REGISTRADOS) -->
          <div style="background: linear-gradient(90deg, #334155, #475569); color: #FFFFFF; padding: 9px 14px; border-radius: 6px; margin: 24px 0 12px 0; display: flex; justify-content: space-between; align-items: center; page-break-inside: avoid;">
            <div style="font-size: 12.5px; font-weight: 800; letter-spacing: 0.5px;">
              SECCIÓN 2: LOTES DISPONIBLES (SIN PAGOS REGISTRADOS) (${resumenSinPagos.totalLotes} LOTES)
            </div>
            <div style="font-size: 11px; font-weight: 700;">
              <span>Valorización Total Disponible: ${formatearMoneda(resumenSinPagos.valorTotal)}</span>
            </div>
          </div>

          ${lotesSinPagos.length > 0 ? lotesSinPagos.map((r) => renderLoteHtmlCard(r)).join('') : `
            <div style="padding: 12px; background: #F8FAFC; border: 1px dashed #CBD5E1; border-radius: 6px; text-align: center; color: #64748B; font-size: 11px; margin-bottom: 14px;">
              Todos los lotes cuentan con pagos registrados.
            </div>
          `}

          <!-- Totales Generales Finales -->
          <div style="background: #1E3A8A; color: #FFFFFF; padding: 10px 14px; border-radius: 6px; display: flex; justify-content: space-between; align-items: center; font-weight: bold; margin-top: 14px; font-size: 11px;">
            <div>TOTAL GENERAL (${totalesLotes.totalRegistros} Lotes • ${totalesLotes.totalVendidos} Vendidos • ${totalesLotes.totalReservados} Reservados)</div>
            <div style="display: flex; gap: 14px;">
              <span>Valor: ${formatearMoneda(totalesLotes.totalPrecio)}</span>
              <span style="color: #FDE68A;">Separación: ${formatearMoneda(totalSepGlobal)}</span>
              <span style="color: #86EFAC;">Cobrado: ${formatearMoneda(totalesLotes.totalPagos)}</span>
              <span style="color: #FCA5A5;">Saldo Resto: ${formatearMoneda(totalesLotes.totalResto)}</span>
            </div>
          </div>
        `;
      }
    } else if (activeTab === 'clientes') {
      if (modoReporte === 'general') {
        reportTitle = 'Reporte Consolidado de Cartera de Clientes';
        thHtml = `
          <th>Cliente</th><th>DNI / Documento</th><th>Proyectos (Interés / Operación)</th><th>Teléfono</th><th>Correo</th><th>Estado</th>
        `;
        clientesFiltrados.forEach((c, i) => {
          const bg = i % 2 === 0 ? '#FFFFFF' : '#F8FAFC';
          rowsHtml += `
            <tr style="background-color: ${bg};">
              <td style="font-weight: 700; color: #1E40AF;">${c.nombre || c.name || '-'}</td>
              <td>${c.dni || '-'}</td>
              <td style="font-weight: 600;">${obtenerProyectosDelCliente(c)}</td>
              <td>${c.telefono || c.phone || '-'}</td>
              <td>${c.email || c.correo || '-'}</td>
              <td style="text-align: center;">${c.estado || '-'}</td>
            </tr>
          `;
        });
      } else {
        reportTitle = 'Reporte Detallado de Clientes con Lotes y Pagos';
        const totalLotesGlobal = clientesDetalladosConLotesYPagos.reduce((a, c) => a + c.totalLotes, 0);
        const totalPrecioGlobal = clientesDetalladosConLotesYPagos.reduce((a, c) => a + c.totalPrecioLotes, 0);
        const totalSepGlobal = clientesDetalladosConLotesYPagos.reduce((a, c) => a + c.totalSeparaciones, 0);
        const totalPagGlobal = clientesDetalladosConLotesYPagos.reduce((a, c) => a + c.totalPagosCuotas, 0);
        const totalAboGlobal = clientesDetalladosConLotesYPagos.reduce((a, c) => a + c.totalAbonado, 0);
        const totalSaldoGlobal = clientesDetalladosConLotesYPagos.reduce((a, c) => a + c.saldoPendiente, 0);

        customReportBodyHtml = `
          <!-- Resumen Maestro de Cartera -->
          <div style="background: #F1F5F9; border: 1.5px solid #CBD5E1; border-radius: 6px; padding: 10px 14px; margin-bottom: 16px; display: flex; justify-content: space-between; flex-wrap: wrap; gap: 10px; font-size: 11px;">
            <div><strong>Total Clientes:</strong> ${clientesFiltrados.length} Clientes</div>
            <div><strong>Lotes Asignados:</strong> ${totalLotesGlobal} Lotes</div>
            <div><strong>Valor Cartera:</strong> ${formatearMoneda(totalPrecioGlobal)}</div>
            <div style="color: #B45309;"><strong>Separaciones:</strong> ${formatearMoneda(totalSepGlobal)}</div>
            <div style="color: #15803D;"><strong>Pagos / Cuotas:</strong> ${formatearMoneda(totalPagGlobal)}</div>
            <div style="color: #1E40AF;"><strong>Total Cobrado:</strong> ${formatearMoneda(totalAboGlobal)}</div>
            <div style="color: #DC2626; font-weight: 800;"><strong>Saldo Pendiente:</strong> ${formatearMoneda(totalSaldoGlobal)}</div>
          </div>

          <!-- Jerarquía: CLIENTE -> LOTE -> PAGOS -->
          ${clientesDetalladosConLotesYPagos.map((cli, i) => {
          return `
              <div style="margin-bottom: 16px; border: 1.5px solid #CBD5E1; border-radius: 6px; overflow: hidden; page-break-inside: avoid; background: #FFFFFF;">
                <!-- 1. CABECERA DEL CLIENTE -->
                <div style="background: #0F172A; color: #FFFFFF; padding: 8px 12px; display: flex; justify-content: space-between; align-items: center;">
                  <div style="display: flex; align-items: center; gap: 8px;">
                    <span style="background: #3B82F6; color: #FFFFFF; font-weight: 900; padding: 2px 8px; border-radius: 4px; font-size: 11.5px;">
                      CLIENTE ${i + 1}
                    </span>
                    <span style="font-size: 13.5px; font-weight: 800; letter-spacing: 0.3px;">
                      ${cli.nombre}
                    </span>
                    <span style="background: rgba(255,255,255,0.15); padding: 2px 8px; border-radius: 4px; font-size: 11px;">
                      DNI: ${cli.dni}
                    </span>
                  </div>
                  <div>
                    <span style="background: #10B981; color: #FFFFFF; padding: 2px 10px; border-radius: 12px; font-weight: 800; font-size: 10.5px;">
                      ${(cli.estado || '-').toUpperCase()}
                    </span>
                  </div>
                </div>

                <!-- Barra de Datos de Contacto y Métricas Globales del Cliente -->
                <div style="background: #F8FAFC; padding: 6px 12px; border-bottom: 1px solid #E2E8F0; display: flex; justify-content: space-between; flex-wrap: wrap; font-size: 10.5px; gap: 8px;">
                  <div>
                    <strong>Tel:</strong> ${cli.telefono} • <strong>Email:</strong> ${cli.email} • <strong>Interés:</strong> ${cli.proyectoInteresadoTitulo}
                  </div>
                  <div style="display: flex; gap: 12px; font-weight: 700;">
                    <span>Lotes: ${cli.totalLotes}</span>
                    <span>Valor: ${formatearMoneda(cli.totalPrecioLotes)}</span>
                    <span style="color: #B45309;">Sep: ${formatearMoneda(cli.totalSeparaciones)}</span>
                    <span style="color: #15803D;">Pagos: ${formatearMoneda(cli.totalPagosCuotas)}</span>
                    <span style="color: #1E40AF;">Cobrado: ${formatearMoneda(cli.totalAbonado)}</span>
                    <span style="color: #DC2626;">Saldo: ${formatearMoneda(cli.saldoPendiente)}</span>
                  </div>
                </div>

                <!-- 2. LOTES ASOCIADOS AL CLIENTE -->
                <div style="padding: 10px 12px;">
                  ${cli.lotes.length > 0 ? cli.lotes.map((lt, ltIdx) => {
            const stColor = lt.estado.toLowerCase().includes('vend') ? '#DC2626' : lt.estado.toLowerCase().includes('reser') ? '#D97706' : '#2563EB';

            return `
                      <div style="margin-bottom: 10px; border: 1px solid #CBD5E1; border-radius: 5px; overflow: hidden; background: #FAFAFA;">
                        <!-- Cabecera de Lote del Cliente -->
                        <div style="background: #1E40AF; color: #FFFFFF; padding: 6px 10px; display: flex; justify-content: space-between; align-items: center; font-size: 11px;">
                          <div style="display: flex; align-items: center; gap: 8px;">
                            <span style="background: #FFFFFF; color: #1E40AF; font-weight: 800; padding: 1px 6px; border-radius: 3px; font-size: 11px;">
                              Lote ${lt.loteNumero}
                            </span>
                            <span style="font-weight: 700;">
                              ${lt.proyectoTitulo} • ${lt.manzanaNombre}
                            </span>
                          </div>
                          <div style="display: flex; align-items: center; gap: 10px;">
                            <span style="background: ${stColor}; color: #FFFFFF; padding: 1px 8px; border-radius: 10px; font-size: 10px; font-weight: 800;">
                              ${lt.estado.toUpperCase()}
                            </span>
                            <span><strong>Precio:</strong> ${formatearMoneda(lt.precio)}</span>
                            <span style="color: #86EFAC;"><strong>Cobrado:</strong> ${formatearMoneda(lt.totalCobrado)}</span>
                            <span style="color: #FCA5A5;"><strong>Saldo:</strong> ${formatearMoneda(lt.resto)}</span>
                          </div>
                        </div>

                        <!-- 3. PAGOS DEL LOTE (SEPARACIONES Y CUOTAS) -->
                        <div style="padding: 6px 10px;">
                          <!-- Subsección Separaciones -->
                          <div style="font-weight: 800; font-size: 9.5px; color: #92400E; margin-bottom: 3px;">
                            <span style="background: #FEF3C7; padding: 1px 6px; border-radius: 3px;">• SEPARACIONES Y RESERVAS</span>
                            <span style="margin-left: 6px;">${lt.separaciones.length > 0 ? `(${lt.separaciones.length} pago(s) • Total: ${formatearMoneda(lt.totalSeparaciones)})` : '(Sin separaciones)'}</span>
                          </div>

                          ${lt.separaciones.length > 0 ? `
                            <table style="width: 100%; border-collapse: collapse; font-size: 9px; margin-bottom: 6px; border: 1px solid #FDE68A;">
                              <thead>
                                <tr style="background: #FFFBEB; color: #78350F; text-transform: uppercase;">
                                  <th style="padding: 3px 6px; width: 5%; text-align: center; border: 1px solid #FDE68A;">#</th>
                                  <th style="padding: 3px 6px; width: 15%; border: 1px solid #FDE68A;">Fecha</th>
                                  <th style="padding: 3px 6px; width: 32%; border: 1px solid #FDE68A;">Concepto</th>
                                  <th style="padding: 3px 6px; width: 18%; border: 1px solid #FDE68A;">N° Operación / Voucher</th>
                                  <th style="padding: 3px 6px; width: 15%; border: 1px solid #FDE68A;">Método</th>
                                  <th style="padding: 3px 6px; width: 15%; text-align: right; border: 1px solid #FDE68A;">Monto</th>
                                </tr>
                              </thead>
                              <tbody>
                                ${lt.separaciones.map((s, sIdx) => `
                                  <tr style="background: ${sIdx % 2 === 0 ? '#FFFFFF' : '#FFFDF5'};">
                                    <td style="padding: 3px 6px; text-align: center; border: 1px solid #FEF3C7;">${sIdx + 1}</td>
                                    <td style="padding: 3px 6px; border: 1px solid #FEF3C7; font-weight: 600;">${s.fecha}</td>
                                    <td style="padding: 3px 6px; border: 1px solid #FEF3C7; color: #92400E; font-weight: 700;">${s.concepto}</td>
                                    <td style="padding: 3px 6px; border: 1px solid #FEF3C7; font-family: monospace;">${s.nroOperacion}</td>
                                    <td style="padding: 3px 6px; border: 1px solid #FEF3C7;">${s.metodoPago}</td>
                                    <td style="padding: 3px 6px; text-align: right; border: 1px solid #FEF3C7; font-weight: 800; color: #B45309;">${formatearMoneda(s.monto)}</td>
                                  </tr>
                                `).join('')}
                              </tbody>
                            </table>
                          ` : `
                            <div style="font-size: 9px; color: #64748B; font-style: italic; padding: 2px 6px; background: #FFFFFF; border-radius: 3px; margin-bottom: 4px;">
                              No registra pagos de separación para este lote.
                            </div>
                          `}

                          <!-- Subsección Pagos / Cuotas -->
                          <div style="font-weight: 800; font-size: 9.5px; color: #166534; margin-bottom: 3px; margin-top: 4px;">
                            <span style="background: #DCFCE7; padding: 1px 6px; border-radius: 3px;">• HISTORIAL DE PAGOS Y CUOTAS</span>
                            <span style="margin-left: 6px;">${lt.pagos.length > 0 ? `(${lt.pagos.length} pago(s) • Total: ${formatearMoneda(lt.totalPagosCuotas)})` : '(Sin pagos)'}</span>
                          </div>

                          ${lt.pagos.length > 0 ? `
                            <table style="width: 100%; border-collapse: collapse; font-size: 9px; border: 1px solid #BBF7D0;">
                              <thead>
                                <tr style="background: #F0FDF4; color: #14532D; text-transform: uppercase;">
                                  <th style="padding: 3px 6px; width: 5%; text-align: center; border: 1px solid #BBF7D0;">#</th>
                                  <th style="padding: 3px 6px; width: 15%; border: 1px solid #BBF7D0;">Fecha de Pago</th>
                                  <th style="padding: 3px 6px; width: 32%; border: 1px solid #BBF7D0;">Concepto / Detalle</th>
                                  <th style="padding: 3px 6px; width: 18%; border: 1px solid #BBF7D0;">N° Operación / Voucher</th>
                                  <th style="padding: 3px 6px; width: 15%; border: 1px solid #BBF7D0;">Método</th>
                                  <th style="padding: 3px 6px; width: 15%; text-align: right; border: 1px solid #BBF7D0;">Monto</th>
                                </tr>
                              </thead>
                              <tbody>
                                ${lt.pagos.map((p, pIdx) => `
                                  <tr style="background: ${pIdx % 2 === 0 ? '#FFFFFF' : '#F9FDF9'};">
                                    <td style="padding: 3px 6px; text-align: center; border: 1px solid #DCFCE7;">${pIdx + 1}</td>
                                    <td style="padding: 3px 6px; border: 1px solid #DCFCE7; font-weight: 600;">${p.fecha}</td>
                                    <td style="padding: 3px 6px; border: 1px solid #DCFCE7; color: #166534; font-weight: 700;">${p.concepto}</td>
                                    <td style="padding: 3px 6px; border: 1px solid #DCFCE7; font-family: monospace;">${p.nroOperacion}</td>
                                    <td style="padding: 3px 6px; border: 1px solid #DCFCE7;">${p.metodoPago}</td>
                                    <td style="padding: 3px 6px; text-align: right; border: 1px solid #DCFCE7; font-weight: 800; color: #15803D;">${formatearMoneda(p.monto)}</td>
                                  </tr>
                                `).join('')}
                              </tbody>
                            </table>
                          ` : `
                            <div style="font-size: 9px; color: #64748B; font-style: italic; padding: 2px 6px; background: #FFFFFF; border-radius: 3px;">
                              No registra pagos ni cuotas a la fecha para este lote.
                            </div>
                          `}
                        </div>
                      </div>
                    `;
          }).join('') : `
                    <div style="font-size: 10px; color: #64748B; font-style: italic; padding: 6px 10px; background: #F8FAFC; border-radius: 4px; border: 1px dashed #CBD5E1;">
                      ℹ️ Sin lotes asociados ni pagos registrados a la fecha.
                    </div>
                  `}
                </div>
              </div>
            `;
        }).join('')}

          <!-- Totales Finales Cartera de Clientes -->
          <div style="background: #1E3A8A; color: #FFFFFF; padding: 10px 14px; border-radius: 6px; display: flex; justify-content: space-between; align-items: center; font-weight: bold; margin-top: 14px; font-size: 11px;">
            <div>TOTAL CARTERA AUDITADA (${clientesFiltrados.length} Clientes • ${totalLotesGlobal} Lotes)</div>
            <div style="display: flex; gap: 14px;">
              <span>Valor: ${formatearMoneda(totalPrecioGlobal)}</span>
              <span style="color: #FDE68A;">Sep: ${formatearMoneda(totalSepGlobal)}</span>
              <span style="color: #86EFAC;">Cobrado: ${formatearMoneda(totalAboGlobal)}</span>
              <span style="color: #FCA5A5;">Saldo Resto: ${formatearMoneda(totalSaldoGlobal)}</span>
            </div>
          </div>
        `;
      }
    } else if (activeTab === 'asesores') {
      if (modoReporte === 'general') {
        reportTitle = 'Reporte Consolidado de Rendimiento y Ranking de Asesores';
        thHtml = `
          <th style="width: 8%; text-align: center;">Ranking</th>
          <th style="width: 35%;">Asesor Comercial</th>
          <th style="width: 17%;">DNI / Documento</th>
          <th style="width: 15%; text-align: center;">Ventas Cerradas</th>
          <th style="width: 15%; text-align: center;">Calificación</th>
          <th style="width: 10%; text-align: center;">Estado</th>
        `;
        resumenAsesoresGeneral.forEach((a, i) => {
          const bg = i % 2 === 0 ? '#FFFFFF' : '#F8FAFC';
          rowsHtml += `
            <tr style="background-color: ${bg};">
              <td style="text-align: center; font-weight: 800; color: #1E40AF;">#${i + 1}</td>
              <td style="font-weight: 700;">${a.name || a.nombre}</td>
              <td>${a.dni || '-'}</td>
              <td style="text-align: center; font-weight: 800; color: #15803D;">${a.totalVentas || 0}</td>
              <td style="text-align: center; color: #D97706; font-weight: 700;">${a.calificacion ?? '—'}${a.calificacion != null ? ' / 5' : ''}</td>
              <td style="text-align: center;"><span style="color: ${a.active || a.activo ? '#15803D' : '#94A3B8'}; font-weight: 700;">${a.active || a.activo ? 'Activo' : 'Inactivo'}</span></td>
            </tr>
          `;
        });
        const totalV = asesoresFiltrados.reduce((acc, curr) => acc + (curr.totalVentas || 0), 0);
        footerSummaryHtml = `
          <tr style="background: #1E3A8A; color: #FFFFFF; font-weight: bold;">
            <td colspan="3" style="padding: 8px;">TOTAL ASESORES (${asesoresFiltrados.length})</td>
            <td style="text-align: center; padding: 8px; color: #86EFAC;">${totalV} Ventas</td>
            <td colspan="2"></td>
          </tr>
        `;
      } else {
        reportTitle = 'Reporte Detallado de Asesores (Agrupado por Asesor, Fecha y Lote)';
        const totalOperacionesGlobal = asesoresDetalladosConFechasYLotes.reduce((a, c) => a + c.gruposFecha.reduce((acc, g) => acc + g.lotes.length, 0), 0);
        const totalMontoGlobal = asesoresDetalladosConFechasYLotes.reduce((a, c) => a + c.totalMontoOperaciones, 0);

        customReportBodyHtml = `
          <!-- Resumen Maestro de Asesores -->
          <div style="background: #F1F5F9; border: 1.5px solid #CBD5E1; border-radius: 6px; padding: 10px 14px; margin-bottom: 16px; display: flex; justify-content: space-between; flex-wrap: wrap; gap: 10px; font-size: 11px;">
            <div><strong>Total Asesores:</strong> ${asesoresDetalladosConFechasYLotes.length} Asesores (Orden Alfabético)</div>
            <div><strong>Total Operaciones / Lotes:</strong> ${totalOperacionesGlobal} Registros</div>
            <div style="color: #15803D; font-weight: 800;"><strong>Monto Total Operado:</strong> ${formatearMoneda(totalMontoGlobal)}</div>
          </div>

          <!-- Jerarquía: ASESOR (A-Z) -> FECHA (desc) -> LOTE (asc) -> MONTO -->
          ${asesoresDetalladosConFechasYLotes.map((ase, i) => {
          return `
              <div style="margin-bottom: 16px; border: 1.5px solid #CBD5E1; border-radius: 6px; overflow: hidden; page-break-inside: avoid; background: #FFFFFF;">
                <!-- 1. CABECERA DEL ASESOR (NIVEL 1: ASESOR) -->
                <div style="background: #0F172A; color: #FFFFFF; padding: 8px 12px; display: flex; justify-content: space-between; align-items: center;">
                  <div style="display: flex; align-items: center; gap: 8px;">
                    <span style="background: #3B82F6; color: #FFFFFF; font-weight: 900; padding: 2px 8px; border-radius: 4px; font-size: 11px;">
                      ASESOR ${i + 1}
                    </span>
                    <span style="font-size: 13.5px; font-weight: 800; letter-spacing: 0.3px;">
                      ${ase.nombre}
                    </span>
                    <span style="background: rgba(255,255,255,0.15); padding: 2px 8px; border-radius: 4px; font-size: 11px;">
                      DNI: ${ase.dni}
                    </span>
                  </div>
                  <div style="display: flex; align-items: center; gap: 8px;">
                    <span style="background: #D97706; color: #FFFFFF; padding: 2px 8px; border-radius: 12px; font-weight: 800; font-size: 10.5px;">
                      ⭐ ${ase.calificacion ?? '—'}${ase.calificacion != null ? ' / 5' : ''}
                    </span>
                    <span style="background: #10B981; color: #FFFFFF; padding: 2px 10px; border-radius: 12px; font-weight: 800; font-size: 10.5px;">
                      ${ase.activo ? 'ACTIVO' : 'INACTIVO'}
                    </span>
                  </div>
                </div>

                <!-- Barra de Contacto y Métricas del Asesor -->
                <div style="background: #F8FAFC; padding: 6px 12px; border-bottom: 1px solid #E2E8F0; display: flex; justify-content: space-between; flex-wrap: wrap; font-size: 10.5px; gap: 8px;">
                  <div>
                    <strong>Teléfono:</strong> ${ase.telefono} • <strong>Correo:</strong> ${ase.email}
                  </div>
                  <div style="display: flex; gap: 14px; font-weight: 700;">
                    <span>Fechas Activas: ${ase.gruposFecha.length}</span>
                    <span>Operaciones / Lotes: ${ase.gruposFecha.reduce((acc, g) => acc + g.lotes.length, 0)}</span>
                    <span style="color: #15803D;">Monto Total: ${formatearMoneda(ase.totalMontoOperaciones)}</span>
                  </div>
                </div>

                <!-- 2. AGRUPADO POR FECHA (NIVEL 2: FECHA - ORDEN DESC) -->
                <div style="padding: 10px 12px;">
                  ${ase.tieneOperaciones ? ase.gruposFecha.map((grp) => {
            return `
                      <div style="margin-bottom: 12px; border: 1px solid #E2E8F0; border-radius: 6px; overflow: hidden; background: #FAFAFA;">
                        <!-- Cabecera de Fecha (Orden Desc) -->
                        <div style="background: #EEF2FF; border-left: 4px solid #1E40AF; padding: 6px 10px; display: flex; justify-content: space-between; align-items: center; font-size: 11px;">
                          <div style="display: flex; align-items: center; gap: 6px;">
                            <span style="font-weight: 800; color: #1E40AF;">📅 FECHA: ${grp.fecha}</span>
                            <span style="color: #64748B; font-size: 10px;">(${grp.lotes.length} lote(s) operado(s))</span>
                          </div>
                          <div>
                            <span style="font-weight: 800; color: #15803D;">Subtotal Fecha: ${formatearMoneda(grp.totalMontoFecha)}</span>
                          </div>
                        </div>

                        <!-- 3. TABLA DE LOTES (NIVEL 3: LOTE - ORDEN ASC & NIVEL 4: MONTO) -->
                        <table style="width: 100%; border-collapse: collapse; font-size: 9.5px; margin: 0; border: none;">
                          <thead>
                            <tr style="background: #F1F5F9; color: #334155; text-transform: uppercase;">
                              <th style="padding: 4px 6px; width: 4%; text-align: center; border: 1px solid #E2E8F0;">#</th>
                              <th style="padding: 4px 6px; width: 10%; text-align: center; border: 1px solid #E2E8F0;">Fecha</th>
                              <th style="padding: 4px 6px; width: 12%; border: 1px solid #E2E8F0;">Lote</th>
                              <th style="padding: 4px 6px; width: 20%; border: 1px solid #E2E8F0;">Proyecto / Mz</th>
                              <th style="padding: 4px 6px; width: 20%; border: 1px solid #E2E8F0;">Cliente Titular</th>
                              <th style="padding: 4px 6px; width: 15%; border: 1px solid #E2E8F0;">Concepto / Operación</th>
                              <th style="padding: 4px 6px; width: 9%; text-align: center; border: 1px solid #E2E8F0;">Estado</th>
                              <th style="padding: 4px 6px; width: 10%; text-align: right; border: 1px solid #E2E8F0;">Monto</th>
                            </tr>
                          </thead>
                          <tbody>
                            ${grp.lotes.map((lt, ltIdx) => `
                              <tr style="background: ${ltIdx % 2 === 0 ? '#FFFFFF' : '#F8FAFC'};">
                                <td style="padding: 4px 6px; text-align: center; border: 1px solid #E2E8F0;">${ltIdx + 1}</td>
                                <td style="padding: 4px 6px; text-align: center; border: 1px solid #E2E8F0; font-weight: 700; color: #1E40AF;">
                                  ${lt.fecha}
                                </td>
                                <td style="padding: 4px 6px; border: 1px solid #E2E8F0; font-weight: 800; color: #1E40AF;">
                                  ${lt.loteNumero}
                                </td>
                                <td style="padding: 4px 6px; border: 1px solid #E2E8F0; font-weight: 600;">
                                  ${lt.proyectoTitulo} • ${lt.manzanaNombre}
                                </td>
                                <td style="padding: 4px 6px; border: 1px solid #E2E8F0;">
                                  ${lt.clienteNombre}
                                </td>
                                <td style="padding: 4px 6px; border: 1px solid #E2E8F0; color: #046A38; font-weight: 600;">
                                  ${lt.concepto}
                                </td>
                                <td style="padding: 4px 6px; text-align: center; border: 1px solid #E2E8F0; font-size: 9px;">
                                  ${lt.estado}
                                </td>
                                <td style="padding: 4px 6px; text-align: right; border: 1px solid #E2E8F0; font-weight: 800; color: #15803D;">
                                  ${formatearMoneda(lt.monto)}
                                </td>
                              </tr>
                            `).join('')}
                          </tbody>
                        </table>
                      </div>
                    `;
          }).join('') : `
                    <div style="font-size: 10px; color: #64748B; font-style: italic; padding: 8px 10px; background: #F8FAFC; border-radius: 4px; border: 1px dashed #CBD5E1;">
                      ℹ️ Asesor comercial sin ventas, lotes u operaciones registradas a la fecha.
                    </div>
                  `}
                </div>
              </div>
            `;
        }).join('')}

          <!-- Totales Finales Auditoría Asesores -->
          <div style="background: #1E3A8A; color: #FFFFFF; padding: 10px 14px; border-radius: 6px; display: flex; justify-content: space-between; align-items: center; font-weight: bold; margin-top: 14px; font-size: 11px;">
            <div>TOTAL ASESORES AUDITADOS (${asesoresDetalladosConFechasYLotes.length} Asesores • ${totalOperacionesGlobal} Lotes Operados)</div>
            <div>
              <span style="color: #86EFAC;">Monto Total: ${formatearMoneda(totalMontoGlobal)}</span>
            </div>
          </div>
        `;
      }
    } else if (activeTab === 'comisiones') {
      const rangoTexto = fechaDesde || fechaHasta
        ? `Período: ${fechaDesde || 'Inicio'} al ${fechaHasta || 'Actualidad'}`
        : 'Período: Todo el Historial';

      const esConsolidado = modoReporte === 'general' || tipoResultadoComision === 'consolidado';
      if (modoReporte === 'general') {
        reportTitle = 'Reporte Consolidado de Comisiones';
        thHtml = `
          <th>#</th><th>Asesor</th><th>DNI / Doc</th><th>Proyecto</th><th>Lote</th>
          <th>Fecha Venta</th><th style="text-align: right;">Monto Venta</th><th style="text-align: center;">% Comisión</th>
          <th style="text-align: right;">Comisión</th><th style="text-align: center;">Estado</th>
        `;
        comisionesFiltradas.forEach((c, i) => {
          const bg = i % 2 === 0 ? '#FFFFFF' : '#F8FAFC';
          rowsHtml += `
            <tr style="background-color: ${bg};">
              <td style="text-align: center;">${i + 1}</td>
              <td style="font-weight: 700; color: #1E3A8A;">${c.asesorNombre}</td>
              <td>${c.asesorDni || '-'}</td><td>${c.proyectoTitulo || '-'}</td><td>${c.loteNumero || '-'}</td>
              <td>${c.fechaVenta || '-'}</td><td style="text-align: right;">${formatearMoneda(c.montoVenta)}</td>
              <td style="text-align: center;">${c.tasaComision}%</td><td style="text-align: right;">${formatearMoneda(c.montoComision)}</td>
              <td style="text-align: center;">${c.estadoPago}</td>
            </tr>
          `;
        });
      } else if (esConsolidado) {
        reportTitle = 'Reporte Consolidado General de Comisiones por Asesor';
        thHtml = `
          <th style="width: 5%; text-align: center;">#</th>
          <th style="width: 25%;">Asesor Comercial</th>
          <th style="width: 12%;">DNI / Doc</th>
          <th style="width: 18%;">Proyectos</th>
          <th style="width: 8%; text-align: center;">N° Ventas</th>
          <th style="width: 11%; text-align: right;">Monto Ventas</th>
          <th style="width: 10%; text-align: right;">Com. Pagada</th>
          <th style="width: 10%; text-align: right;">Com. Pendiente</th>
          <th style="width: 11%; text-align: right;">Total Comisión</th>
        `;
        comisionesConsolidadas.forEach((c, i) => {
          const bg = i % 2 === 0 ? '#FFFFFF' : '#F8FAFC';
          rowsHtml += `
            <tr style="background-color: ${bg};">
              <td style="text-align: center;">${i + 1}</td><td>${c.asesorNombre}</td><td>${c.asesorDni}</td>
              <td>${c.proyectosNombres.join(', ') || 'General'}</td><td style="text-align: center;">${c.totalVentas}</td>
              <td style="text-align: right;">${formatearMoneda(c.montoTotalVentas)}</td><td style="text-align: right;">${formatearMoneda(c.comisionPagada)}</td>
              <td style="text-align: right;">${formatearMoneda(c.comisionPendiente)}</td><td style="text-align: right;">${formatearMoneda(c.totalComision)}</td>
            </tr>
          `;
        });
      } else {
        reportTitle = 'Liquidación y Reporte Detallado de Comisiones (Agrupado por Asesor A-Z)';
        thHtml = `
          <th style="width: 4%; text-align: center;">#</th>
          <th style="width: 10%; text-align: center;">Fecha</th>
          <th style="width: 12%; text-align: center;">Lote</th>
          <th style="width: 26%;">Proyecto Inmobiliario</th>
          <th style="width: 13%; text-align: right;">Monto Venta</th>
          <th style="width: 7%; text-align: center;">% Com.</th>
          <th style="width: 14%; text-align: right;">Comisión (S/)</th>
          <th style="width: 14%; text-align: center;">Estado</th>
        `;

        comisionesDetalladasAgrupadas.forEach((ase) => {
          // Fila cabecera de Asesor estilo sección Excel
          rowsHtml += `
            <tr style="background: #F1F5F9; border-top: 2px solid #CBD5E1; border-bottom: 1.5px solid #CBD5E1;">
              <td colspan="8" style="padding: 6px 10px; font-weight: 800; font-size: 11px; color: #0F172A;">
                <div style="display: flex; justify-content: space-between; align-items: center;">
                  <span>👤 ASESOR: <strong>${ase.asesorNombre}</strong> • DNI: ${ase.asesorDni}</span>
                  <span style="font-size: 10.5px; color: #475569; font-weight: 700;">(${ase.totalVentas} ${ase.totalVentas === 1 ? 'Venta' : 'Ventas'})</span>
                </div>
              </td>
            </tr>
          `;

          // Filas de lotes / ventas del asesor
          ase.lotes.forEach((lt, ltIdx) => {
            const bg = ltIdx % 2 === 0 ? '#FFFFFF' : '#F8FAFC';
            const stColor = lt.estadoPago === 'Pagada' ? '#15803D' : '#D97706';
            rowsHtml += `
              <tr style="background-color: ${bg};">
                <td style="text-align: center; color: #64748B;">${ltIdx + 1}</td>
                <td style="text-align: center; font-weight: 500;">${lt.fechaVenta}</td>
                <td style="text-align: center; font-weight: 700; color: #1E40AF;">Lote ${lt.loteNumero}</td>
                <td style="font-weight: 600;">${lt.proyectoTitulo}</td>
                <td style="text-align: right; font-weight: 700;">${formatearMoneda(lt.montoVenta)}</td>
                <td style="text-align: center;">${lt.tasaComision}%</td>
                <td style="text-align: right; font-weight: 800; color: #15803D;">${formatearMoneda(lt.montoComision)}</td>
                <td style="text-align: center; font-weight: 700; color: ${stColor}; font-size: 9.5px;">${lt.estadoPago}</td>
              </tr>
            `;
          });

          // Fila Subtotal Asesor estilo Excel
          rowsHtml += `
            <tr style="background: #F8FAFC; border-top: 1px solid #CBD5E1; border-bottom: 2px solid #CBD5E1; font-weight: bold; font-size: 10.5px;">
              <td colspan="4" style="padding: 6px 8px; color: #0F172A;">
                Subtotal ${ase.asesorNombre} (${ase.totalVentas} ${ase.totalVentas === 1 ? 'venta' : 'ventas'}):
              </td>
              <td style="text-align: right; padding: 6px 8px; color: #0F172A;">
                ${formatearMoneda(ase.totalMontoVentas)}
              </td>
              <td style="text-align: center; color: #94A3B8;">-</td>
              <td style="text-align: right; padding: 6px 8px; color: #15803D; font-weight: 900;">
                ${formatearMoneda(ase.totalComision)}
              </td>
              <td style="text-align: center; font-size: 9.5px; padding: 6px 8px;">
                <span style="color: #15803D;">Pag: ${formatearMoneda(ase.comisionPagada)}</span> • <span style="color: #D97706;">Pend: ${formatearMoneda(ase.comisionPendiente)}</span>
              </td>
            </tr>
          `;
        });

        // Gran Total al pie de la tabla
        footerSummaryHtml = `
          <tr style="background: #1E3A8A; color: #FFFFFF; font-weight: bold; font-size: 11px;">
            <td colspan="4" style="padding: 8px 10px;">
              TOTAL COMISIONES CALCULADAS (${comisionesDetalladasAgrupadas.length} Asesores • ${totalesComisiones.registros} Ventas)
            </td>
            <td style="text-align: right; padding: 8px 10px; color: #FFFFFF;">
              ${formatearMoneda(totalesComisiones.totalVentas)}
            </td>
            <td style="text-align: center; color: #93C5FD;">-</td>
            <td style="text-align: right; padding: 8px 10px; color: #86EFAC; font-weight: 900; font-size: 11.5px;">
              ${formatearMoneda(totalesComisiones.totalComision)}
            </td>
            <td style="text-align: center; padding: 8px 10px; font-size: 9.5px;">
              <span style="color: #86EFAC;">Pag: ${formatearMoneda(totalesComisiones.pagadas)}</span> • <span style="color: #FDE68A;">Pend: ${formatearMoneda(totalesComisiones.pendientes)}</span>
            </td>
          </tr>
        `;
      }
    } else if (activeTab === 'pagos') {
      const rangoTexto = fechaDesde || fechaHasta
        ? `Período: ${fechaDesde || 'Inicio'} al ${fechaHasta || 'Actualidad'}`
        : 'Período: Todo el Historial';

      if (modoReporte === 'general') {
        reportTitle = 'Reporte Consolidado de Pagos y Cobranzas';
        thHtml = `
          <th>Fecha</th><th>Cliente</th><th>Proyecto</th><th>Manzana</th><th>Lote</th>
          <th>Concepto</th><th>Método</th><th>N° Operación</th><th style="text-align: right;">Monto</th>
        `;
        pagosFiltrados.forEach((p, i) => {
          const bg = i % 2 === 0 ? '#FFFFFF' : '#F8FAFC';
          rowsHtml += `
            <tr style="background-color: ${bg};">
              <td>${normalizarFechaYTimestamp(p.fechaPago).fechaTexto}</td><td style="font-weight: 700;">${p.clientesNombres || p.clienteNombre || '-'}</td>
              <td>${p.proyectoNombre || '-'}</td><td>${p.manzanaNombre || '-'}</td><td>${p.numeroLote || '-'}</td>
              <td>${p.concepto || '-'}</td><td>${p.metodoPago || '-'}</td><td>${p.nroOperacion || p.numeroOperacion || '-'}</td>
              <td style="text-align: right; font-weight: 800; color: #15803D;">${formatearMoneda(Number(p.monto) || 0)}</td>
            </tr>
          `;
        });
      } else {
        reportTitle = 'Reporte Detallado de Pagos, Cobranzas y Amortizaciones';
        const totalMontoPagosGlobal = pagosDetalladosConFechaYCliente.reduce((a, c) => a + c.totalMontoFecha, 0);
        const totalOpsPagosGlobal = pagosDetalladosConFechaYCliente.reduce((a, c) => a + c.totalOperacionesFecha, 0);

        customReportBodyHtml = `
          <!-- Resumen Maestro de Pagos y Recaudación -->
          <div style="background: #F1F5F9; border: 1.5px solid #CBD5E1; border-radius: 6px; padding: 10px 14px; margin-bottom: 16px; display: flex; justify-content: space-between; flex-wrap: wrap; gap: 10px; font-size: 11px;">
            <div><strong>Período:</strong> ${rangoTexto}</div>
            <div><strong>Fechas con Recaudación:</strong> ${pagosDetalladosConFechaYCliente.length} Fechas (Orden Descendente)</div>
            <div><strong>Total Cobranzas:</strong> ${totalOpsPagosGlobal} Operaciones</div>
            <div style="color: #15803D; font-weight: 800;"><strong>Total Recaudado:</strong> ${formatearMoneda(totalMontoPagosGlobal)}</div>
          </div>

          <!-- Jerarquía: FECHA (orden desc) -> CLIENTE (orden asc) -> MONTO -->
          ${pagosDetalladosConFechaYCliente.length > 0 ? pagosDetalladosConFechaYCliente.map((grp, fIdx) => {
          return `
              <div style="margin-bottom: 16px; border: 1.5px solid #CBD5E1; border-radius: 6px; overflow: hidden; page-break-inside: avoid; background: #FFFFFF;">
                <!-- 1. CABECERA DE FECHA (NIVEL 1: FECHA - ORDEN DESC) -->
                <div style="background: #0F172A; color: #FFFFFF; padding: 8px 12px; display: flex; justify-content: space-between; align-items: center;">
                  <div style="display: flex; align-items: center; gap: 8px;">
                    <span style="background: #3B82F6; color: #FFFFFF; font-weight: 900; padding: 2px 8px; border-radius: 4px; font-size: 11px;">
                      FECHA ${fIdx + 1}
                    </span>
                    <span style="font-size: 13px; font-weight: 800; letter-spacing: 0.3px;">
                      📅 ${grp.fecha}
                    </span>
                    <span style="background: rgba(255,255,255,0.15); padding: 2px 8px; border-radius: 4px; font-size: 11px;">
                      ${grp.clientes.length} Cliente(s) • ${grp.totalOperacionesFecha} Operación(es)
                    </span>
                  </div>
                  <div>
                    <span style="background: #10B981; color: #FFFFFF; padding: 2px 10px; border-radius: 12px; font-weight: 800; font-size: 11px;">
                      Subtotal Fecha: ${formatearMoneda(grp.totalMontoFecha)}
                    </span>
                  </div>
                </div>

                <!-- 2. AGRUPADO POR CLIENTE (NIVEL 2: CLIENTE - ORDEN ASC) -->
                <div style="padding: 10px 12px;">
                  ${grp.clientes.map((cli) => {
            return `
                      <div style="margin-bottom: 10px; border: 1px solid #E2E8F0; border-radius: 6px; overflow: hidden; background: #FAFAFA;">
                        <!-- Barra de Cliente -->
                        <div style="background: #F8FAFC; border-bottom: 1px solid #E2E8F0; padding: 6px 10px; display: flex; justify-content: space-between; align-items: center; font-size: 11px;">
                          <div style="display: flex; align-items: center; gap: 6px;">
                            <span style="font-weight: 800; color: #1E40AF;">👤 ${cli.clienteNombre}</span>
                            <span style="color: #64748B; font-size: 10px;">(${cli.pagos.length} pago(s))</span>
                          </div>
                          <div>
                            <span style="font-weight: 800; color: #15803D;">Subtotal Cliente: ${formatearMoneda(cli.totalMontoCliente)}</span>
                          </div>
                        </div>

                        <!-- 3. TABLA DE PAGOS Y MONTOS (NIVEL 3: MONTO) -->
                        <table style="width: 100%; border-collapse: collapse; font-size: 9.5px; margin: 0; border: none;">
                          <thead>
                            <tr style="background: #F1F5F9; color: #334155; text-transform: uppercase;">
                              <th style="padding: 4px 6px; width: 4%; text-align: center; border: 1px solid #E2E8F0;">#</th>
                              <th style="padding: 4px 6px; width: 10%; text-align: center; border: 1px solid #E2E8F0;">Fecha</th>
                              <th style="padding: 4px 6px; width: 14%; border: 1px solid #E2E8F0;">N° Operación</th>
                              <th style="padding: 4px 6px; width: 26%; border: 1px solid #E2E8F0;">Lote / Ubicación</th>
                              <th style="padding: 4px 6px; width: 20%; border: 1px solid #E2E8F0;">Concepto</th>
                              <th style="padding: 4px 6px; width: 12%; text-align: center; border: 1px solid #E2E8F0;">Método</th>
                              <th style="padding: 4px 6px; width: 14%; text-align: right; border: 1px solid #E2E8F0;">Monto</th>
                            </tr>
                          </thead>
                          <tbody>
                            ${cli.pagos.map((pgo, pIdx) => `
                              <tr style="background: ${pIdx % 2 === 0 ? '#FFFFFF' : '#F8FAFC'};">
                                <td style="padding: 4px 6px; text-align: center; border: 1px solid #E2E8F0;">${pIdx + 1}</td>
                                <td style="padding: 4px 6px; text-align: center; border: 1px solid #E2E8F0; font-weight: 700; color: #1E40AF;">
                                  ${pgo.fecha}
                                </td>
                                <td style="padding: 4px 6px; border: 1px solid #E2E8F0; font-family: monospace; font-weight: 700; color: #1E40AF;">
                                  ${pgo.nroOperacion}
                                </td>
                                <td style="padding: 4px 6px; border: 1px solid #E2E8F0; font-weight: 600;">
                                  ${pgo.loteTexto}
                                </td>
                                <td style="padding: 4px 6px; border: 1px solid #E2E8F0; color: #046A38; font-weight: 600;">
                                  ${pgo.concepto}
                                </td>
                                <td style="padding: 4px 6px; text-align: center; border: 1px solid #E2E8F0;">
                                  <span style="background: #EFF6FF; color: #1E40AF; padding: 1px 6px; border-radius: 3px; font-weight: 700;">
                                    ${pgo.metodoPago}
                                  </span>
                                </td>
                                <td style="padding: 4px 6px; text-align: right; border: 1px solid #E2E8F0; font-weight: 800; color: #15803D;">
                                  ${formatearMoneda(pgo.monto)}
                                </td>
                              </tr>
                            `).join('')}
                          </tbody>
                        </table>
                      </div>
                    `;
          }).join('')}
                </div>
              </div>
            `;
        }).join('') : `
            <div style="font-size: 11px; color: #64748B; font-style: italic; padding: 14px; background: #F8FAFC; border-radius: 6px; border: 1px dashed #CBD5E1; text-align: center;">
              ℹ️ No se registran pagos ni amortizaciones para el período y filtros seleccionados.
            </div>
          `}

          <!-- Totales Finales Recaudación -->
          <div style="background: #1E3A8A; color: #FFFFFF; padding: 10px 14px; border-radius: 6px; display: flex; justify-content: space-between; align-items: center; font-weight: bold; margin-top: 14px; font-size: 11px;">
            <div>TOTAL RECAUDADO (${totalOpsPagosGlobal} Operaciones • ${rangoTexto})</div>
            <div>
              <span style="color: #86EFAC;">Total: ${formatearMoneda(totalMontoPagosGlobal)}</span>
            </div>
          </div>
        `;
      }
    } else if (activeTab === 'prestamos') {
      reportTitle = modoReporte === 'general'
        ? 'Reporte Consolidado de Préstamos y Financiamientos'
        : 'Reporte Detallado de Préstamos, Amortizaciones y Saldos';

      if (modoReporte === 'general') {
        thHtml = `
          <th>#</th><th>Fecha</th><th>Concepto</th><th>Método</th><th>N° Operación / Cheque</th>
          <th style="text-align: right;">Monto Otorgado</th><th style="text-align: right;">Total Abonado</th>
          <th style="text-align: right;">Saldo Pendiente</th><th style="text-align: center;">Estado</th>
        `;
        prestamosFiltrados.forEach((p, i) => {
          const bg = i % 2 === 0 ? '#FFFFFF' : '#F8FAFC';
          const metodo = p.metodoPago || (p.esEfectivo ? 'Efectivo' : p.esTransferencia ? 'Transferencia' : p.esCheque ? 'Cheque' : '-');
          const saldo = p.saldoPendiente != null ? p.saldoPendiente : (Number(p.monto) || 0) - (Number(p.totalAbonado) || 0);
          rowsHtml += `
            <tr style="background-color: ${bg};">
              <td style="text-align: center;">${i + 1}</td><td>${p.fecha || '-'}</td><td>${p.concepto || '-'}</td><td>${metodo}</td>
              <td>${p.numeroOperacion || p.numeroCheque || '-'}</td><td style="text-align: right;">${formatearMoneda(Number(p.monto) || 0)}</td>
              <td style="text-align: right;">${formatearMoneda(Number(p.totalAbonado) || 0)}</td><td style="text-align: right;">${formatearMoneda(saldo)}</td>
              <td style="text-align: center;">${p.cancelado ? 'Cancelado' : 'Activo'}</td>
            </tr>
          `;
        });
      } else {
        thHtml = `
          <th style="width: 5%; text-align: center;">#</th>
          <th style="width: 10%; text-align: center;">Fecha</th>
          <th style="width: 25%;">Concepto / Detalle</th>
          <th style="width: 15%; text-align: center;">Método</th>
          <th style="width: 15%;">N° Operación / Cheque</th>
          <th style="width: 15%; text-align: right;">Monto Otorgado</th>
          <th style="width: 15%; text-align: center;">Estado</th>
        `;
        prestamosFiltrados.forEach((p, i) => {
          const bg = i % 2 === 0 ? '#FFFFFF' : '#F8FAFC';
          rowsHtml += `
            <tr style="background-color: ${bg};">
              <td style="text-align: center; color: #64748B;">${i + 1}</td>
              <td style="text-align: center; font-weight: 600;">${p.fecha || '-'}</td>
              <td style="font-weight: 700; color: #1E40AF;">${p.concepto || '-'}</td>
              <td style="text-align: center;"><span style="background: #EFF6FF; color: #1E40AF; padding: 2px 6px; border-radius: 4px; font-weight: 700;">${p.metodoPago || '-'}</span></td>
              <td style="font-family: monospace;">${p.numeroOperacion || p.numeroCheque || '-'}</td>
              <td style="text-align: right; font-weight: 800; color: #15803D;">${formatearMoneda(p.monto)}</td>
              <td style="text-align: center; font-weight: 700; color: ${p.cancelado ? '#DC2626' : '#15803D'};">${p.cancelado ? 'Cancelado' : 'Activo'}</td>
            </tr>
          `;
        });
        footerSummaryHtml = `
          <tr style="background: #1E3A8A; color: #FFFFFF; font-weight: bold;">
            <td colspan="5" style="padding: 8px;">TOTAL GENERAL (${totalesPrestamos.registros} Préstamos)</td>
            <td style="text-align: right; padding: 8px; color: #86EFAC;">${formatearMoneda(totalesPrestamos.totalMonto)}</td>
            <td></td>
          </tr>
        `;
      }
    }

    const printHtml = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>${reportTitle} - ${empNombre}</title>
        <meta charset="utf-8" />
        <style>
          @page { size: ${orientacionHoja === 'landscape' ? 'A4 landscape' : 'A4 portrait'}; margin: 10mm; }
          body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #0F172A; margin: 0; padding: 8px; }
          .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid ${tokens.primario || '#1E40AF'}; padding-bottom: 10px; margin-bottom: 12px; }
          .header-left h1 { margin: 0; font-size: 18px; color: ${tokens.primario || '#1E40AF'}; text-transform: uppercase; }
          .header-left p { margin: 2px 0 0 0; font-size: 11px; color: #64748B; }
          .header-right { text-align: right; font-size: 11px; color: #334155; }
          table { width: 100%; border-collapse: collapse; font-size: 11px; margin-top: 10px; border: 1.5px solid #CBD5E1; }
          th { background-color: ${tokens.primario || '#1E40AF'}; color: #FFFFFF; padding: 8px 6px; text-align: left; font-size: 10.5px; text-transform: uppercase; }
          td { padding: 6px 8px; border-bottom: 1px solid #E2E8F0; }
          .signatures { margin-top: 40px; display: flex; justify-content: space-around; }
          .sign-box { width: 200px; text-align: center; border-top: 1px solid #94A3B8; padding-top: 6px; font-size: 11px; color: #475569; }
          .footer { margin-top: 20px; font-size: 10px; color: #94A3B8; display: flex; justify-content: space-between; border-top: 1px solid #E2E8F0; padding-top: 6px; }
          ${PRINT_STYLES}
        </style>
      </head>
      <body>
        <div class="header">
          <div class="header-left">
            <h1>${reportTitle}</h1>
            <p>Emisión: ${fechaActual} • Centro de impresiones</p>
          </div>
          <div class="header-right">
            <strong>${empNombre}</strong><br/>
            RUC: ${empRuc}<br/>
            ${empDir} • Tel: ${empTel}
          </div>
        </div>

        ${customReportBodyHtml ? customReportBodyHtml : `
        <table>
          <thead>
            <tr>${thHtml}</tr>
          </thead>
          <tbody>
            ${rowsHtml}
            ${footerSummaryHtml}
          </tbody>
        </table>
        `}

        <div class="signatures">
          <div class="sign-box">Responsable de Emisión</div>
          <div class="sign-box">Gerencia de Operaciones</div>
          <div class="sign-box">Auditoría / Tesorería</div>
        </div>

        <div class="footer">
          <span>Reporte generado por la plataforma</span>
          <span>Página 1 de 1</span>
        </div>
      </body>
      </html>
    `;

    const printWindow = window.open('', '_blank');
    if (printWindow) {
      printWindow.document.open();
      printWindow.document.write(printHtml);
      printWindow.document.close();
      setTimeout(() => {
        printWindow.focus();
        printWindow.print();
      }, 400);
    } else {
      VentanaModal.alerta('Error de impresión', 'Habilite las ventanas emergentes para imprimir este informe.');
    }
  };

  const tiposReporte: Array<{ key: TipoReporteImpresion; label: string; count: number; IconComp: typeof Users }> = [
    { key: 'lotes', label: 'Lotes / Terrenos', count: totalesLotes.totalRegistros, IconComp: MapPin },
    { key: 'clientes', label: 'Clientes', count: clientesFiltrados.length, IconComp: User },
    { key: 'asesores', label: 'Asesores', count: asesoresFiltrados.length, IconComp: Award },
    { key: 'comisiones', label: 'Comisiones', count: comisionesFiltradas.length, IconComp: FileSpreadsheet },
    { key: 'prestamos', label: 'Préstamos', count: totalesPrestamos.registros, IconComp: CreditCard },
    { key: 'pagos', label: 'Pagos / Cobranzas', count: pagosFiltrados.length, IconComp: Receipt },
  ];

  // Presentación únicamente: se conserva el formato dd/mm/aaaa que consume el filtrado.
  const fechaTexto = (date: Date) => `${String(date.getDate()).padStart(2, '0')}/${String(date.getMonth() + 1).padStart(2, '0')}/${date.getFullYear()}`;
  const abrirCalendario = (campo: 'desde' | 'hasta') => {
    const value = campo === 'desde' ? fechaDesde : fechaHasta;
    const parts = value.split('/').map(Number);
    const date = parts.length === 3 ? new Date(parts[2], parts[1] - 1, parts[0]) : new Date();
    setMesCalendario(new Date(date.getFullYear(), date.getMonth(), 1));
    setFechaEditando(campo);
  };
  const aplicarPeriodo = (index: number) => {
    const today = new Date();
    const start = new Date(today);
    if (index === 2) start.setDate(today.getDate() - 6);
    if (index === 3) start.setDate(1);
    setFechaDesde(index ? fechaTexto(start) : '');
    setFechaHasta(index ? fechaTexto(today) : '');
  };
  const renderSelector = (label: string, value: string, onPress: () => void, disabled = false, date = false) => (
    <View style={styles.fieldRow}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TouchableOpacity accessibilityRole="button" accessibilityLabel={`${label}: ${value}`} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} style={[styles.fieldControl, disabled && { opacity: 0.45 }]}>
        <Text numberOfLines={1} style={[styles.fieldValue, { flex: 1 }]}>{value}</Text>
        {date ? <Calendar size={17} color={tokens.textoSuave} /> : <ChevronDown size={17} color={tokens.textoSuave} />}
      </TouchableOpacity>
    </View>
  );

  return (
    <View onLayout={({ nativeEvent: { layout } }) => { setAltoDisponible(layout.height); setAnchoDisponible(layout.width); }} style={[styles.container, { maxHeight: windowHeight, backgroundColor: tokens.fondo || (tokens.superficie || '#FFFFFF') }]}>
      {/* 1. Barra Superior con Volver, Título e Impresora */}
      <View style={[styles.topHeader, compacto && styles.topHeaderCompact, { backgroundColor: tokens.superficie || (tokens.superficie || '#FFFFFF'), borderBottomColor: tokens.borde || '#DDE3DF' }]}>
        <View style={styles.topHeaderLeft}>
          <View style={[styles.headerIconCircle, { backgroundColor: tokens.primarioSuave || (tokens.superficie || '#FFFFFF') }]}>
            <Printer size={22} color={tokens.primario || (tokens.texto || '#26302B')} strokeWidth={2.2} />
          </View>
          <View style={{ flex: 1 }}>
            <Text numberOfLines={1} style={[styles.screenTitleText, { color: tokens.texto || '#26302B' }]}>
              {activeTab === 'lotes'
                ? 'Impresión de Lotes y Terrenos'
                : activeTab === 'clientes'
                  ? 'Impresión y Reporte de Clientes'
                  : activeTab === 'asesores'
                    ? 'Impresión y Reporte de Asesores'
                    : activeTab === 'comisiones'
                      ? 'Impresión de Comisiones Inmobiliarias'
                      : activeTab === 'prestamos'
                        ? 'Impresión y Reporte de Préstamos'
                        : 'Impresión y Reporte de Pagos / Cobranzas'}
            </Text>
            <Text style={[compacto && { display: 'none' }, styles.screenSubtitleText, { color: tokens.textoSuave || (tokens.texto || '#26302B') }]}>
              Centro de impresiones · Reportes y documentos
            </Text>
          </View>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <TouchableOpacity
            style={[styles.refreshRoundBtn, { borderColor: tokens.borde || '#DDE3DF', backgroundColor: tokens.superficie || (tokens.superficie || '#FFFFFF') }]}
            onPress={recargarDatos}
            disabled={isLoading}
            activeOpacity={0.8}
          >
            <RefreshCw size={17} color={tokens.texto || '#26302B'} />
          </TouchableOpacity>
        </View>
      </View>

      <View style={[styles.scrollContent, esPantallaPequena && styles.scrollContentMobile]}>
        {errorCarga && (
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: 12, marginBottom: 12, borderRadius: 10, borderWidth: 1, borderColor: '#B42318', backgroundColor: tokens.superficie || '#FFFFFF' }}>
            <Text accessibilityRole="alert" style={{ flex: 1, color: '#B42318' }}>{errorCarga}</Text>
            <TouchableOpacity accessibilityRole="button" onPress={recargarDatos} disabled={isLoading}>
              <Text style={{ color: '#B42318', fontWeight: '700' }}>{isLoading ? 'Cargando…' : 'Reintentar'}</Text>
            </TouchableOpacity>
          </View>
        )}
        {/* 3. Fila de 4 Tarjetas KPI */}
        <View style={styles.kpiCardsRow}>
          {activeTab === 'lotes' && (
            <>
              <View style={[styles.modernKpiCard, esPantallaPequena && styles.kpiCardMobile, { backgroundColor: tokens.superficie || (tokens.superficie || '#FFFFFF'), borderColor: tokens.borde || '#DDE3DF' }]}>
                <View style={[styles.kpiIconBox, { backgroundColor: tokens.primarioSuave || (tokens.superficie || '#FFFFFF') }]}>
                  <Layers size={22} color={tokens.primario || (tokens.texto || '#26302B')} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.kpiCardLabel, { color: tokens.textoSuave || (tokens.texto || '#26302B') }]}>LOTES TOTALES</Text>
                  <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.65} style={[styles.kpiCardNumber, { color: tokens.texto || '#26302B' }]}>{totalesLotes.totalRegistros}</Text>
                  <Text style={[styles.kpiCardSub, { color: tokens.textoSuave || (tokens.texto || '#26302B') }]}>Lotes registrados en sistema</Text>
                </View>
              </View>

              <View style={[styles.modernKpiCard, esPantallaPequena && styles.kpiCardMobile, { backgroundColor: tokens.superficie || (tokens.superficie || '#FFFFFF'), borderColor: tokens.borde || '#DDE3DF' }]}>
                <View style={[styles.kpiIconBox, { backgroundColor: (tokens.superficie || '#FFFFFF') }]}>
                  <CheckCircle size={22} color={(tokens.texto || '#26302B')} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.kpiCardLabel, { color: tokens.textoSuave || (tokens.texto || '#26302B') }]}>VENDIDOS</Text>
                  <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.65} style={[styles.kpiCardNumber, { color: (tokens.texto || '#26302B') }]}>{totalesLotes.totalVendidos}</Text>
                  <Text style={[styles.kpiCardSub, { color: tokens.textoSuave || (tokens.texto || '#26302B') }]}>Colocados comercialmente</Text>
                </View>
              </View>

              <View style={[styles.modernKpiCard, esPantallaPequena && styles.kpiCardMobile, { backgroundColor: tokens.superficie || (tokens.superficie || '#FFFFFF'), borderColor: tokens.borde || '#DDE3DF' }]}>
                <View style={[styles.kpiIconBox, { backgroundColor: tokens.primarioSuave || (tokens.superficie || '#FFFFFF') }]}>
                  <MapPin size={22} color={tokens.primario || (tokens.texto || '#26302B')} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.kpiCardLabel, { color: tokens.textoSuave || (tokens.texto || '#26302B') }]}>DISPONIBLES</Text>
                  <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.65} style={[styles.kpiCardNumber, { color: tokens.primario || (tokens.texto || '#26302B') }]}>{totalesLotes.totalDisponibles}</Text>
                  <Text style={[styles.kpiCardSub, { color: tokens.textoSuave || (tokens.texto || '#26302B') }]}>Listos para la venta</Text>
                </View>
              </View>

              <View style={[styles.modernKpiCard, esPantallaPequena && styles.kpiCardMobile, { backgroundColor: tokens.superficie || (tokens.superficie || '#FFFFFF'), borderColor: tokens.borde || '#DDE3DF' }]}>
                <View style={[styles.kpiIconBox, { backgroundColor: (tokens.superficie || '#FFFFFF') }]}>
                  <DollarSign size={22} color={(tokens.texto || '#26302B')} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.kpiCardLabel, { color: tokens.textoSuave || (tokens.texto || '#26302B') }]}>TOTAL RECAUDADO</Text>
                  <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.65} style={[styles.kpiCardNumber, { color: (tokens.texto || '#26302B'), fontSize: 18 }]}>{formatearMoneda(totalesLotes.totalPagos)}</Text>
                  <Text style={[styles.kpiCardSub, { color: tokens.textoSuave || (tokens.texto || '#26302B') }]}>Cobranza acumulada</Text>
                </View>
              </View>
            </>
          )}

          {activeTab === 'clientes' && (
            <>
              <View style={[styles.modernKpiCard, esPantallaPequena && styles.kpiCardMobile, { backgroundColor: tokens.superficie || (tokens.superficie || '#FFFFFF'), borderColor: tokens.borde || '#DDE3DF' }]}>
                <View style={[styles.kpiIconBox, { backgroundColor: tokens.primarioSuave || (tokens.superficie || '#FFFFFF') }]}>
                  <Users size={22} color={tokens.primario || (tokens.texto || '#26302B')} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.kpiCardLabel, { color: tokens.textoSuave || (tokens.texto || '#26302B') }]}>TOTAL CLIENTES</Text>
                  <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.65} style={[styles.kpiCardNumber, { color: tokens.texto || '#26302B' }]}>{clientesFiltrados.length}</Text>
                  <Text style={[styles.kpiCardSub, { color: tokens.textoSuave || (tokens.texto || '#26302B') }]}>Cartera registrada</Text>
                </View>
              </View>

              <View style={[styles.modernKpiCard, esPantallaPequena && styles.kpiCardMobile, { backgroundColor: tokens.superficie || (tokens.superficie || '#FFFFFF'), borderColor: tokens.borde || '#DDE3DF' }]}>
                <View style={[styles.kpiIconBox, { backgroundColor: (tokens.superficie || '#FFFFFF') }]}>
                  <UserCheck size={22} color={(tokens.texto || '#26302B')} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.kpiCardLabel, { color: tokens.textoSuave || (tokens.texto || '#26302B') }]}>CLIENTES ACTIVOS</Text>
                  <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.65} style={[styles.kpiCardNumber, { color: (tokens.texto || '#26302B') }]}>
                    {clientesFiltrados.filter((c) => (c.estado || '').toLowerCase() === 'activo').length}
                  </Text>
                  <Text style={[styles.kpiCardSub, { color: tokens.textoSuave || (tokens.texto || '#26302B') }]}>En seguimiento o vigentes</Text>
                </View>
              </View>

              <View style={[styles.modernKpiCard, esPantallaPequena && styles.kpiCardMobile, { backgroundColor: tokens.superficie || (tokens.superficie || '#FFFFFF'), borderColor: tokens.borde || '#DDE3DF' }]}>
                <View style={[styles.kpiIconBox, { backgroundColor: (tokens.superficie || '#FFFFFF') }]}>
                  <Building2 size={22} color={(tokens.texto || '#26302B')} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.kpiCardLabel, { color: tokens.textoSuave || (tokens.texto || '#26302B') }]}>CON PROYECTO</Text>
                  <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.65} style={[styles.kpiCardNumber, { color: (tokens.texto || '#26302B') }]}>
                    {clientesFiltrados.filter((c) => Boolean(c.proyectoInteresadoTitulo || c.proyectoInteresadoId)).length}
                  </Text>
                  <Text style={[styles.kpiCardSub, { color: tokens.textoSuave || (tokens.texto || '#26302B') }]}>Interesados con lote</Text>
                </View>
              </View>

              <View style={[styles.modernKpiCard, esPantallaPequena && styles.kpiCardMobile, { backgroundColor: tokens.superficie || (tokens.superficie || '#FFFFFF'), borderColor: tokens.borde || '#DDE3DF' }]}>
                <View style={[styles.kpiIconBox, { backgroundColor: tokens.primarioSuave || (tokens.superficie || '#FFFFFF') }]}>
                  <DollarSign size={22} color={tokens.primario || (tokens.texto || '#26302B')} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.kpiCardLabel, { color: tokens.textoSuave || (tokens.texto || '#26302B') }]}>TOTAL INVERSIÓN</Text>
                  <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.65} style={[styles.kpiCardNumber, { color: tokens.primario || (tokens.texto || '#26302B'), fontSize: 18 }]}>
                    {formatearMoneda(clientesDetalladosConLotesYPagos.reduce((a, c) => a + c.totalPrecioLotes, 0))}
                  </Text>
                  <Text style={[styles.kpiCardSub, { color: tokens.textoSuave || (tokens.texto || '#26302B') }]}>Valor cartera comprometida</Text>
                </View>
              </View>
            </>
          )}

          {activeTab === 'asesores' && (
            <>
              <View style={[styles.modernKpiCard, esPantallaPequena && styles.kpiCardMobile, { backgroundColor: tokens.superficie || (tokens.superficie || '#FFFFFF'), borderColor: tokens.borde || '#DDE3DF' }]}>
                <View style={[styles.kpiIconBox, { backgroundColor: tokens.primarioSuave || (tokens.superficie || '#FFFFFF') }]}>
                  <Users size={22} color={tokens.primario || (tokens.texto || '#26302B')} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.kpiCardLabel, { color: tokens.textoSuave || (tokens.texto || '#26302B') }]}>TOTAL ASESORES</Text>
                  <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.65} style={[styles.kpiCardNumber, { color: tokens.texto || '#26302B' }]}>{asesoresFiltrados.length}</Text>
                  <Text style={[styles.kpiCardSub, { color: tokens.textoSuave || (tokens.texto || '#26302B') }]}>Fuerza de ventas comercial</Text>
                </View>
              </View>

              <View style={[styles.modernKpiCard, esPantallaPequena && styles.kpiCardMobile, { backgroundColor: tokens.superficie || (tokens.superficie || '#FFFFFF'), borderColor: tokens.borde || '#DDE3DF' }]}>
                <View style={[styles.kpiIconBox, { backgroundColor: (tokens.superficie || '#FFFFFF') }]}>
                  <CheckCircle size={22} color={(tokens.texto || '#26302B')} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.kpiCardLabel, { color: tokens.textoSuave || (tokens.texto || '#26302B') }]}>ASESORES ACTIVOS</Text>
                  <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.65} style={[styles.kpiCardNumber, { color: (tokens.texto || '#26302B') }]}>
                    {asesoresFiltrados.filter((a) => a.active || a.activo).length}
                  </Text>
                  <Text style={[styles.kpiCardSub, { color: tokens.textoSuave || (tokens.texto || '#26302B') }]}>Personal comercial vigente</Text>
                </View>
              </View>

              <View style={[styles.modernKpiCard, esPantallaPequena && styles.kpiCardMobile, { backgroundColor: tokens.superficie || (tokens.superficie || '#FFFFFF'), borderColor: tokens.borde || '#DDE3DF' }]}>
                <View style={[styles.kpiIconBox, { backgroundColor: (tokens.superficie || '#FFFFFF') }]}>
                  <Award size={22} color={(tokens.texto || '#26302B')} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.kpiCardLabel, { color: tokens.textoSuave || (tokens.texto || '#26302B') }]}>VENTAS TOTALES</Text>
                  <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.65} style={[styles.kpiCardNumber, { color: (tokens.texto || '#26302B') }]}>
                    {asesoresFiltrados.reduce((acc, curr) => acc + (curr.totalVentas || 0), 0)}
                  </Text>
                  <Text style={[styles.kpiCardSub, { color: tokens.textoSuave || (tokens.texto || '#26302B') }]}>Lotes comercializados</Text>
                </View>
              </View>

              <View style={[styles.modernKpiCard, esPantallaPequena && styles.kpiCardMobile, { backgroundColor: tokens.superficie || (tokens.superficie || '#FFFFFF'), borderColor: tokens.borde || '#DDE3DF' }]}>
                <View style={[styles.kpiIconBox, { backgroundColor: tokens.primarioSuave || (tokens.superficie || '#FFFFFF') }]}>
                  <Star size={22} color={tokens.primario || (tokens.texto || '#26302B')} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.kpiCardLabel, { color: tokens.textoSuave || (tokens.texto || '#26302B') }]}>DESEMPEÑO</Text>
                  <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.65} style={[styles.kpiCardNumber, { color: tokens.primario || (tokens.texto || '#26302B') }]}>
                    {(() => {
                      const calificados = asesoresFiltrados.filter((asesor) => asesor.calificacion != null);
                      return calificados.length
                        ? `${(calificados.reduce((total, asesor) => total + Number(asesor.calificacion), 0) / calificados.length).toFixed(1)} ⭐`
                        : '—';
                    })()}
                  </Text>
                  <Text style={[styles.kpiCardSub, { color: tokens.textoSuave || (tokens.texto || '#26302B') }]}>Rating promedio de equipo</Text>
                </View>
              </View>
            </>
          )}

          {activeTab === 'comisiones' && (
            <>
              <View style={[styles.modernKpiCard, esPantallaPequena && styles.kpiCardMobile, { backgroundColor: tokens.superficie || (tokens.superficie || '#FFFFFF'), borderColor: tokens.borde || '#DDE3DF' }]}>
                <View style={[styles.kpiIconBox, { backgroundColor: (tokens.superficie || '#FFFFFF') }]}>
                  <Receipt size={22} color={(tokens.texto || '#26302B')} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.kpiCardLabel, { color: tokens.textoSuave || (tokens.texto || '#26302B') }]}>TOTAL COMISIONES</Text>
                  <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.65} style={[styles.kpiCardNumber, { color: (tokens.texto || '#26302B'), fontSize: 18 }]}>{formatearMoneda(totalesComisiones.totalComision)}</Text>
                  <Text style={[styles.kpiCardSub, { color: tokens.textoSuave || (tokens.texto || '#26302B') }]}>Monto global liquidado</Text>
                </View>
              </View>

              <View style={[styles.modernKpiCard, esPantallaPequena && styles.kpiCardMobile, { backgroundColor: tokens.superficie || (tokens.superficie || '#FFFFFF'), borderColor: tokens.borde || '#DDE3DF' }]}>
                <View style={[styles.kpiIconBox, { backgroundColor: tokens.primarioSuave || (tokens.superficie || '#FFFFFF') }]}>
                  <CheckCircle size={22} color={tokens.primario || (tokens.texto || '#26302B')} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.kpiCardLabel, { color: tokens.textoSuave || (tokens.texto || '#26302B') }]}>COMISIONES PAGADAS</Text>
                  <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.65} style={[styles.kpiCardNumber, { color: tokens.primario || (tokens.texto || '#26302B'), fontSize: 18 }]}>{formatearMoneda(totalesComisiones.pagadas)}</Text>
                  <Text style={[styles.kpiCardSub, { color: tokens.textoSuave || (tokens.texto || '#26302B') }]}>Abonado a asesores</Text>
                </View>
              </View>

              <View style={[styles.modernKpiCard, esPantallaPequena && styles.kpiCardMobile, { backgroundColor: tokens.superficie || (tokens.superficie || '#FFFFFF'), borderColor: tokens.borde || '#DDE3DF' }]}>
                <View style={[styles.kpiIconBox, { backgroundColor: (tokens.superficie || '#FFFFFF') }]}>
                  <Clock size={22} color={(tokens.texto || '#26302B')} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.kpiCardLabel, { color: tokens.textoSuave || (tokens.texto || '#26302B') }]}>PENDIENTES</Text>
                  <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.65} style={[styles.kpiCardNumber, { color: (tokens.texto || '#26302B'), fontSize: 18 }]}>{formatearMoneda(totalesComisiones.pendientes)}</Text>
                  <Text style={[styles.kpiCardSub, { color: tokens.textoSuave || (tokens.texto || '#26302B') }]}>Pendiente por liquidar</Text>
                </View>
              </View>

              <View style={[styles.modernKpiCard, esPantallaPequena && styles.kpiCardMobile, { backgroundColor: tokens.superficie || (tokens.superficie || '#FFFFFF'), borderColor: tokens.borde || '#DDE3DF' }]}>
                <View style={[styles.kpiIconBox, { backgroundColor: tokens.primarioSuave || (tokens.superficie || '#FFFFFF') }]}>
                  <FileSpreadsheet size={22} color={tokens.primario || (tokens.texto || '#26302B')} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.kpiCardLabel, { color: tokens.textoSuave || (tokens.texto || '#26302B') }]}>OPERACIONES</Text>
                  <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.65} style={[styles.kpiCardNumber, { color: tokens.texto || '#26302B' }]}>{totalesComisiones.registros}</Text>
                  <Text style={[styles.kpiCardSub, { color: tokens.textoSuave || (tokens.texto || '#26302B') }]}>Ventas con comisión</Text>
                </View>
              </View>
            </>
          )}

          {activeTab === 'prestamos' && (
            <>
              <View style={[styles.modernKpiCard, esPantallaPequena && styles.kpiCardMobile, { backgroundColor: tokens.superficie || (tokens.superficie || '#FFFFFF'), borderColor: tokens.borde || '#DDE3DF' }]}>
                <View style={[styles.kpiIconBox, { backgroundColor: tokens.primarioSuave || (tokens.superficie || '#FFFFFF') }]}>
                  <CreditCard size={22} color={tokens.primario || (tokens.texto || '#26302B')} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.kpiCardLabel, { color: tokens.textoSuave || (tokens.texto || '#26302B') }]}>TOTAL PRÉSTAMOS</Text>
                  <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.65} style={[styles.kpiCardNumber, { color: tokens.texto || '#26302B' }]}>{totalesPrestamos.registros}</Text>
                  <Text style={[styles.kpiCardSub, { color: tokens.textoSuave || (tokens.texto || '#26302B') }]}>Registros en sistema</Text>
                </View>
              </View>

              <View style={[styles.modernKpiCard, esPantallaPequena && styles.kpiCardMobile, { backgroundColor: tokens.superficie || (tokens.superficie || '#FFFFFF'), borderColor: tokens.borde || '#DDE3DF' }]}>
                <View style={[styles.kpiIconBox, { backgroundColor: (tokens.superficie || '#FFFFFF') }]}>
                  <DollarSign size={22} color={(tokens.texto || '#26302B')} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.kpiCardLabel, { color: tokens.textoSuave || (tokens.texto || '#26302B') }]}>CAPITAL OTORGADO</Text>
                  <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.65} style={[styles.kpiCardNumber, { color: (tokens.texto || '#26302B'), fontSize: 18 }]}>{formatearMoneda(totalesPrestamos.totalMonto)}</Text>
                  <Text style={[styles.kpiCardSub, { color: tokens.textoSuave || (tokens.texto || '#26302B') }]}>Desembolso total</Text>
                </View>
              </View>

              <View style={[styles.modernKpiCard, esPantallaPequena && styles.kpiCardMobile, { backgroundColor: tokens.superficie || (tokens.superficie || '#FFFFFF'), borderColor: tokens.borde || '#DDE3DF' }]}>
                <View style={[styles.kpiIconBox, { backgroundColor: tokens.primarioSuave || (tokens.superficie || '#FFFFFF') }]}>
                  <CheckCircle size={22} color={tokens.primario || (tokens.texto || '#26302B')} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.kpiCardLabel, { color: tokens.textoSuave || (tokens.texto || '#26302B') }]}>TOTAL ABONADO</Text>
                  <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.65} style={[styles.kpiCardNumber, { color: tokens.primario || (tokens.texto || '#26302B'), fontSize: 18 }]}>
                    {formatearMoneda(prestamosFiltrados.reduce((a, c) => a + (Number(c.totalAbonado) || 0), 0))}
                  </Text>
                  <Text style={[styles.kpiCardSub, { color: tokens.textoSuave || (tokens.texto || '#26302B') }]}>Amortización recuperada</Text>
                </View>
              </View>

              <View style={[styles.modernKpiCard, esPantallaPequena && styles.kpiCardMobile, { backgroundColor: tokens.superficie || (tokens.superficie || '#FFFFFF'), borderColor: tokens.borde || '#DDE3DF' }]}>
                <View style={[styles.kpiIconBox, { backgroundColor: (tokens.superficie || '#FFFFFF') }]}>
                  <Clock size={22} color={(tokens.texto || '#26302B')} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.kpiCardLabel, { color: tokens.textoSuave || (tokens.texto || '#26302B') }]}>SALDO PENDIENTE</Text>
                  <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.65} style={[styles.kpiCardNumber, { color: (tokens.texto || '#26302B'), fontSize: 18 }]}>
                    {formatearMoneda(prestamosFiltrados.reduce((a, c) => a + (Number(c.saldoPendiente) || 0), 0))}
                  </Text>
                  <Text style={[styles.kpiCardSub, { color: tokens.textoSuave || (tokens.texto || '#26302B') }]}>Cartera activa por cobrar</Text>
                </View>
              </View>
            </>
          )}

          {activeTab === 'pagos' && (
            <>
              <View style={[styles.modernKpiCard, esPantallaPequena && styles.kpiCardMobile, { backgroundColor: tokens.superficie || (tokens.superficie || '#FFFFFF'), borderColor: tokens.borde || '#DDE3DF' }]}>
                <View style={[styles.kpiIconBox, { backgroundColor: (tokens.superficie || '#FFFFFF') }]}>
                  <DollarSign size={22} color={(tokens.texto || '#26302B')} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.kpiCardLabel, { color: tokens.textoSuave || (tokens.texto || '#26302B') }]}>TOTAL RECAUDADO</Text>
                  <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.65} style={[styles.kpiCardNumber, { color: (tokens.texto || '#26302B'), fontSize: 18 }]}>{formatearMoneda(totalesPagos.totalMonto)}</Text>
                  <Text style={[styles.kpiCardSub, { color: tokens.textoSuave || (tokens.texto || '#26302B') }]}>Cobranza consolidada</Text>
                </View>
              </View>

              <View style={[styles.modernKpiCard, esPantallaPequena && styles.kpiCardMobile, { backgroundColor: tokens.superficie || (tokens.superficie || '#FFFFFF'), borderColor: tokens.borde || '#DDE3DF' }]}>
                <View style={[styles.kpiIconBox, { backgroundColor: tokens.primarioSuave || (tokens.superficie || '#FFFFFF') }]}>
                  <Receipt size={22} color={tokens.primario || (tokens.texto || '#26302B')} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.kpiCardLabel, { color: tokens.textoSuave || (tokens.texto || '#26302B') }]}>TOTAL COBRANZAS</Text>
                  <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.65} style={[styles.kpiCardNumber, { color: tokens.texto || '#26302B' }]}>{totalesPagos.totalRegistros}</Text>
                  <Text style={[styles.kpiCardSub, { color: tokens.textoSuave || (tokens.texto || '#26302B') }]}>Transacciones procesadas</Text>
                </View>
              </View>

              <View style={[styles.modernKpiCard, esPantallaPequena && styles.kpiCardMobile, { backgroundColor: tokens.superficie || (tokens.superficie || '#FFFFFF'), borderColor: tokens.borde || '#DDE3DF' }]}>
                <View style={[styles.kpiIconBox, { backgroundColor: (tokens.superficie || '#FFFFFF') }]}>
                  <Wallet size={22} color={(tokens.texto || '#26302B')} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.kpiCardLabel, { color: tokens.textoSuave || (tokens.texto || '#26302B') }]}>EFECTIVO EN CAJA</Text>
                  <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.65} style={[styles.kpiCardNumber, { color: (tokens.texto || '#26302B'), fontSize: 18 }]}>{formatearMoneda(totalesPagos.efectivo)}</Text>
                  <Text style={[styles.kpiCardSub, { color: tokens.textoSuave || (tokens.texto || '#26302B') }]}>Pagos directos en caja</Text>
                </View>
              </View>

              <View style={[styles.modernKpiCard, esPantallaPequena && styles.kpiCardMobile, { backgroundColor: tokens.superficie || (tokens.superficie || '#FFFFFF'), borderColor: tokens.borde || '#DDE3DF' }]}>
                <View style={[styles.kpiIconBox, { backgroundColor: tokens.primarioSuave || (tokens.superficie || '#FFFFFF') }]}>
                  <CreditCard size={22} color={tokens.primario || (tokens.texto || '#26302B')} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.kpiCardLabel, { color: tokens.textoSuave || (tokens.texto || '#26302B') }]}>BANCARIZADO</Text>
                  <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.65} style={[styles.kpiCardNumber, { color: tokens.primario || (tokens.texto || '#26302B'), fontSize: 18 }]}>{formatearMoneda(totalesPagos.bancarizado)}</Text>
                  <Text style={[styles.kpiCardSub, { color: tokens.textoSuave || (tokens.texto || '#26302B') }]}>Depósitos y transferencias</Text>
                </View>
              </View>
            </>
          )}
        </View>

        {/* Acciones visibles bajo las cuatro tarjetas, siguiendo el boceto. */}
        <View style={[styles.reportToolbar, esPantallaPequena && styles.reportToolbarMobile]}>
          <View style={[styles.reportToolbarLeft, esPantallaPequena && styles.reportToolbarLeftMobile]}>
            <TouchableOpacity accessibilityRole="button" accessibilityLabel="Ver empresa emisora" style={[styles.commandButton, esPantallaPequena && styles.toolbarMobileButton]} onPress={() => setModalEmpresaVisible(true)}>
              <Building2 size={16} color={tokens.texto} />
              <Text numberOfLines={1} style={styles.commandText}>Empresa emisora</Text>
            </TouchableOpacity>
            <TouchableOpacity accessibilityRole="button" accessibilityLabel="Seleccionar tipo de reporte" style={[styles.commandButton, esPantallaPequena && styles.toolbarMobileButton]} onPress={() => setModalTiposReporte(true)}>
              <Users size={16} color={tokens.texto} />
              <Text numberOfLines={1} style={styles.commandText}>{tiposReporte.find(item => item.key === activeTab)?.label || 'Clientes'}</Text>
              <ChevronDown size={15} color={tokens.textoSuave} />
            </TouchableOpacity>
            <TouchableOpacity accessibilityRole="button" style={[styles.commandButton, esPantallaPequena && styles.toolbarMobileButton]} onPress={() => { setSeccionFiltros('buscar'); setMostrarFiltros(true); }}>
              <SlidersHorizontal size={16} color={tokens.texto} />
              <Text numberOfLines={1} style={styles.commandText}>Filtros y búsqueda</Text>
            </TouchableOpacity>
          </View>
          <View style={[styles.reportOutputActions, esPantallaPequena && styles.reportOutputActionsMobile]}>
            <TouchableOpacity accessibilityRole="button" accessibilityLabel="Exportar reporte a Excel" accessibilityState={{ disabled: isExporting || isLoading || !!errorCarga }} style={[styles.commandButton, esPantallaPequena && styles.reportOutputButtonMobile, (isExporting || isLoading || errorCarga) && { opacity: 0.5 }]} disabled={isExporting || isLoading || !!errorCarga} onPress={handleExportarCSV}>
              <FileSpreadsheet size={16} color="#107C41" />
              <Text style={[styles.commandText, { fontWeight: '700', color: tokens.texto }]}>{isExporting ? 'Exportando…' : 'Exportar a Excel'}</Text>
            </TouchableOpacity>
            <TouchableOpacity accessibilityRole="button" accessibilityLabel="Imprimir reporte" accessibilityState={{ disabled: isLoading || !!errorCarga }} style={[styles.commandButton, styles.commandPrimary, styles.printToolbarButton, esPantallaPequena && styles.printToolbarButtonMobile, (isLoading || errorCarga) && { opacity: 0.5 }]} disabled={isLoading || !!errorCarga} onPress={handleExportarPDF}>
              <Printer size={16} color={tokens.textoSobrePrimario} />
              <Text style={[styles.commandText, { color: tokens.textoSobrePrimario }]}>Imprimir</Text>
            </TouchableOpacity>
          </View>
        </View>
        {/* Tabla de Datos según Tab Activo con Barra de Control de Modo */}
        <View style={styles.tableCard} onLayout={(event) => setAltoTabla(event.nativeEvent.layout.height)}>
          {/* Barra de Selección de Formato: Consolidado vs Detallado */}
          <View style={styles.tableControlBar}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <SlidersHorizontal size={16} color={(tokens.texto || '#26302B')} />
              <Text style={styles.tableControlTitle}>Formato de Reporte:</Text>

              <View style={[
                styles.modoBadge,
                modoReporte === 'general' ? styles.modoBadgeGeneral : styles.modoBadgeDetallado
              ]}>
                <Text style={[
                  styles.modoBadgeText,
                  modoReporte === 'general' ? styles.modoBadgeTextGeneral : styles.modoBadgeTextDetallado
                ]}>
                  {modoReporte === 'general'
                    ? 'Consolidado'
                    : 'Detalle'}
                </Text>
              </View>
            </View>

            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              {/* Escala Segmentada en la Cabecera de la Tabla */}
              <View style={styles.segmentedScaleWrapper}>
                <TouchableOpacity
                  style={[
                    styles.scaleOptionBtn,
                    modoReporte === 'general' && styles.scaleOptionBtnActive,
                  ]}
                  onPress={() => setModoReporte('general')}
                  activeOpacity={0.8}
                >
                  <FileText size={13} color={modoReporte === 'general' ? '#FFFFFF' : (tokens.texto || '#26302B')} />
                  <Text
                    style={[
                      styles.scaleOptionText,
                      modoReporte === 'general' && styles.scaleOptionTextActive,
                    ]}
                  >
                    Consolidado
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.scaleOptionBtn,
                    modoReporte === 'detallado' && styles.scaleOptionBtnActive,
                  ]}
                  onPress={() => setModoReporte('detallado')}
                  activeOpacity={0.8}
                >
                  <Grid size={13} color={modoReporte === 'detallado' ? '#FFFFFF' : (tokens.texto || '#26302B')} />
                  <Text
                    style={[
                      styles.scaleOptionText,
                      modoReporte === 'detallado' && styles.scaleOptionTextActive,
                    ]}
                  >
                    Detallado
                  </Text>
                </TouchableOpacity>
              </View>


            </View>
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={true} style={{ flexShrink: 1, minHeight: 0 }}>
            <View style={{ minWidth: Math.max(960, (anchoDisponible || windowWidth) - 26) }}>
              {/* TAB 1: LOTES */}
              {activeTab === 'lotes' && (
                <>
                  {modoReporte === 'general' ? (
                    <>
                      <View style={styles.tableHeaderRow}>
                        <Text style={[styles.th, { width: 220 }]}>Proyecto</Text>
                        <Text style={[styles.th, { width: 150 }]}>Manzana</Text>
                        <Text style={[styles.th, { width: 100, textAlign: 'center' }]}>Lote</Text>
                        <Text style={[styles.th, { width: 130 }]}>Cliente</Text>
                        <Text style={[styles.th, { width: 130 }]}>Asesor</Text>
                        <Text style={[styles.th, { width: 120, textAlign: 'center' }]}>Estado</Text>
                        <Text style={[styles.th, { width: 130, textAlign: 'right' }]}>Precio</Text>
                        <Text style={[styles.th, { width: 130, textAlign: 'right' }]}>Cobrado</Text>
                        <Text style={[styles.th, { width: 130, textAlign: 'right' }]}>Saldo</Text>
                      </View>
                      {lotesFiltrados.length === 0 ? (
                        <View style={styles.emptyRow}><Text style={styles.emptyText}>No hay lotes con los filtros aplicados.</Text></View>
                      ) : (
                        <ScrollView
                          style={{ maxHeight: altoFilas }}
                          nestedScrollEnabled={true}
                          showsVerticalScrollIndicator={true}
                        >
                          {lotesFiltrados.map((r, i) => (
                            <View key={`res-lote-${i}`} style={[styles.tableRow, i % 2 === 1 && styles.tableRowAlt]}>
                              <Text style={[styles.td, { width: 220, fontWeight: '700', color: (tokens.texto || '#26302B') }]}>{r.proyectoTitulo}</Text>
                              <Text style={[styles.td, { width: 150, fontWeight: '600' }]}>{r.manzanaNombre}</Text>
                              <Text style={[styles.td, { width: 100, textAlign: 'center', fontWeight: '700' }]}>{r.loteNumero}</Text>
                              <Text style={[styles.td, { width: 130 }]}>{r.clienteNombre || 'Sin cliente'}</Text>
                              <Text style={[styles.td, { width: 130 }]}>{r.asesorNombre || 'Sin asesor'}</Text>
                              <Text style={[styles.td, { width: 120, textAlign: 'center' }]}>{r.estaVendido ? 'Vendido' : r.estado}</Text>
                              <Text style={[styles.td, { width: 130, textAlign: 'right', fontWeight: '600' }]}>{formatearMoneda(r.precio)}</Text>
                              <Text style={[styles.td, { width: 130, textAlign: 'right', color: (tokens.texto || '#26302B'), fontWeight: '700' }]}>{formatearMoneda(r.sumaPagos)}</Text>
                              <Text style={[styles.td, { width: 130, textAlign: 'right', color: (tokens.texto || '#26302B'), fontWeight: '700' }]}>{formatearMoneda(r.resto)}</Text>
                            </View>
                          ))}
                        </ScrollView>
                      )}
                      
                    </>
                  ) : (
                    <>
                      {lotesDetalladosConMovimientos.length === 0 ? (
                        <View style={styles.emptyRow}><Text style={styles.emptyText}>No hay lotes con los filtros aplicados.</Text></View>
                      ) : (
                        <ScrollView
                          style={{ maxHeight: altoFilas }}
                          nestedScrollEnabled={true}
                          showsVerticalScrollIndicator={true}
                        >
                          {/* Banner Sección 1: Lotes con Pagos y Separaciones */}
                          <View style={{ backgroundColor: '#15803D', paddingVertical: 10, paddingHorizontal: 16, borderRadius: 8, marginTop: 8, marginBottom: 12, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                              <Text style={{ color: '#FFFFFF', fontWeight: '800', fontSize: 13, letterSpacing: 0.5 }}>
                                SECCIÓN 1: LOTES CON PAGOS Y SEPARACIONES REGISTRADAS ({lotesConPagos.length})
                              </Text>
                            </View>
                            <Text style={{ color: '#DCFCE7', fontWeight: '700', fontSize: 12 }}>
                              Cobrado: {formatearMoneda(resumenConPagos.totalCobrado)} • Saldo: {formatearMoneda(resumenConPagos.saldoResto)}
                            </Text>
                          </View>

                          {lotesConPagos.length === 0 ? (
                            <View style={[styles.emptyRow, { marginBottom: 16 }]}><Text style={styles.emptyText}>No hay lotes con pagos registrados para los filtros aplicados.</Text></View>
                          ) : (
                            lotesConPagos.map((r, i) => (
                              <View key={r.loteId || `lote-conpago-${i}`} style={styles.loteGroupCard}>
                                {/* Cabecera del Lote */}
                                <View style={styles.loteGroupHeader}>
                                  <View style={styles.loteGroupHeaderLeft}>
                                    <View style={styles.loteNumberBadge}>
                                      <Text style={styles.loteNumberBadgeText}>Lote {r.loteNumero}</Text>
                                    </View>
                                    <Text style={styles.loteGroupTitle}>
                                      {r.proyectoTitulo} • {r.manzanaNombre}
                                    </Text>
                                  </View>

                                  <View style={[
                                    styles.loteStatusBadge,
                                    r.estaVendido ? styles.loteStatusVendido : r.estado === 'Reservado' ? styles.loteStatusReservado : r.estado === 'En Financiamiento' ? styles.loteStatusFinanciamiento : styles.loteStatusDisponible
                                  ]}>
                                    <Text style={styles.loteStatusText}>
                                      {(r.estaVendido ? 'Vendido' : r.estado).toUpperCase()}
                                    </Text>
                                  </View>
                                </View>

                                {/* Barra Financiera y de Cliente */}
                                <View style={styles.loteFinanceBar}>
                                  <View style={styles.loteClientCol}>
                                    <Text style={styles.loteClientLabel}>Cliente / Titular:</Text>
                                    <Text style={styles.loteClientValue}>{r.clienteNombre || 'Sin cliente asignado'}</Text>
                                    {r.asesorNombre ? (
                                      <Text style={styles.loteAsesorSub}>• Asesor: {r.asesorNombre}</Text>
                                    ) : null}
                                  </View>

                                  <View style={styles.lotePillsRow}>
                                    <View style={styles.loteFinancePill}>
                                      <Text style={styles.loteFinancePillLabel}>Precio:</Text>
                                      <Text style={styles.loteFinancePillVal}>{formatearMoneda(r.precio)}</Text>
                                    </View>
                                    <View style={[styles.loteFinancePill, { backgroundColor: (tokens.superficie || '#FFFFFF') }]}>
                                      <Text style={[styles.loteFinancePillLabel, { color: (tokens.texto || '#26302B') }]}>Separación:</Text>
                                      <Text style={[styles.loteFinancePillVal, { color: (tokens.texto || '#26302B') }]}>{formatearMoneda(r.totalSeparaciones)}</Text>
                                    </View>
                                    <View style={[styles.loteFinancePill, { backgroundColor: (tokens.superficie || '#FFFFFF') }]}>
                                      <Text style={[styles.loteFinancePillLabel, { color: (tokens.texto || '#26302B') }]}>Pagos/Cuotas:</Text>
                                      <Text style={[styles.loteFinancePillVal, { color: (tokens.texto || '#26302B') }]}>{formatearMoneda(r.totalPagosCuotas)}</Text>
                                    </View>
                                    <View style={[styles.loteFinancePill, { backgroundColor: (tokens.superficie || '#FFFFFF') }]}>
                                      <Text style={[styles.loteFinancePillLabel, { color: (tokens.texto || '#26302B') }]}>Total Cobrado:</Text>
                                      <Text style={[styles.loteFinancePillVal, { color: (tokens.texto || '#26302B'), fontWeight: '700' }]}>{formatearMoneda(r.totalCobrado)}</Text>
                                    </View>
                                    <View style={[styles.loteFinancePill, { backgroundColor: (tokens.superficie || '#FFFFFF') }]}>
                                      <Text style={[styles.loteFinancePillLabel, { color: (tokens.texto || '#26302B') }]}>Saldo Resto:</Text>
                                      <Text style={[styles.loteFinancePillVal, { color: (tokens.texto || '#26302B'), fontWeight: '700' }]}>{formatearMoneda(r.resto)}</Text>
                                    </View>
                                  </View>
                                </View>

                                {/* 1. SECCIÓN SEPARACIONES DEL LOTE */}
                                <View style={styles.loteSubSection}>
                                  <View style={styles.loteSubSectionHeaderAmber}>
                                    <Receipt size={14} color={(tokens.texto || '#26302B')} />
                                    <Text style={styles.loteSubSectionTitleAmber}>
                                      1. Separaciones y Reservas ({r.separaciones.length})
                                    </Text>
                                  </View>

                                  {r.separaciones.length > 0 ? (
                                    <View style={styles.subTableBox}>
                                      <View style={styles.subTableHeaderRowAmber}>
                                        <Text style={[styles.subTh, { width: 35, textAlign: 'center' }]}>#</Text>
                                        <Text style={[styles.subTh, { width: 95 }]}>Fecha</Text>
                                        <Text style={[styles.subTh, { width: 220 }]}>Concepto</Text>
                                        <Text style={[styles.subTh, { width: 140 }]}>N° Operación</Text>
                                        <Text style={[styles.subTh, { width: 130 }]}>Método</Text>
                                        <Text style={[styles.subTh, { width: 130, textAlign: 'right' }]}>Monto</Text>
                                      </View>
                                      {r.separaciones.map((sep, sIdx) => (
                                        <View key={sep.id || sIdx} style={[styles.subTableRow, sIdx % 2 === 1 && styles.subTableRowAlt]}>
                                          <Text style={[styles.subTd, { width: 35, textAlign: 'center' }]}>{sIdx + 1}</Text>
                                          <Text style={[styles.subTd, { width: 95, fontWeight: '700' }]}>{sep.fecha}</Text>
                                          <Text style={[styles.subTd, { width: 220, color: (tokens.texto || '#26302B'), fontWeight: '700' }]}>{sep.concepto}</Text>
                                          <Text style={[styles.subTd, { width: 140, fontFamily: 'monospace' }]}>{sep.nroOperacion}</Text>
                                          <Text style={[styles.subTd, { width: 130 }]}>{sep.metodoPago}</Text>
                                          <Text style={[styles.subTd, { width: 130, textAlign: 'right', fontWeight: '700', color: (tokens.texto || '#26302B') }]}>
                                            {formatearMoneda(sep.monto)}
                                          </Text>
                                        </View>
                                      ))}
                                    </View>
                                  ) : (
                                    <Text style={styles.subTableEmptyText}>
                                      ℹ️ No registra pagos de separación ({r.estado === 'Disponible' ? 'Lote Disponible' : 'Sin separación previa'}).
                                    </Text>
                                  )}
                                </View>

                                {/* 2. SECCIÓN PAGOS Y CUOTAS */}
                                <View style={styles.loteSubSection}>
                                  <View style={styles.loteSubSectionHeaderGreen}>
                                    <DollarSign size={14} color={(tokens.texto || '#26302B')} />
                                    <Text style={styles.loteSubSectionTitleGreen}>
                                      2. Historial de Pagos, Cuotas y Amortizaciones ({r.pagos.length})
                                    </Text>
                                  </View>

                                  {r.pagos.length > 0 ? (
                                    <View style={styles.subTableBox}>
                                      <View style={styles.subTableHeaderRowGreen}>
                                        <Text style={[styles.subTh, { width: 35, textAlign: 'center' }]}>#</Text>
                                        <Text style={[styles.subTh, { width: 95 }]}>Fecha</Text>
                                        <Text style={[styles.subTh, { width: 220 }]}>Concepto / Detalle</Text>
                                        <Text style={[styles.subTh, { width: 140 }]}>N° Operación</Text>
                                        <Text style={[styles.subTh, { width: 130 }]}>Método</Text>
                                        <Text style={[styles.subTh, { width: 130, textAlign: 'right' }]}>Monto</Text>
                                      </View>
                                      {r.pagos.map((pgo, pIdx) => (
                                        <View key={pgo.id || pIdx} style={[styles.subTableRow, pIdx % 2 === 1 && styles.subTableRowAlt]}>
                                          <Text style={[styles.subTd, { width: 35, textAlign: 'center' }]}>{pIdx + 1}</Text>
                                          <Text style={[styles.subTd, { width: 95, fontWeight: '700' }]}>{pgo.fecha}</Text>
                                          <Text style={[styles.subTd, { width: 220, color: (tokens.texto || '#26302B'), fontWeight: '700' }]}>{pgo.concepto}</Text>
                                          <Text style={[styles.subTd, { width: 140, fontFamily: 'monospace' }]}>{pgo.nroOperacion}</Text>
                                          <Text style={[styles.subTd, { width: 130 }]}>{pgo.metodoPago}</Text>
                                          <Text style={[styles.subTd, { width: 130, textAlign: 'right', fontWeight: '700', color: (tokens.texto || '#26302B') }]}>
                                            {formatearMoneda(pgo.monto)}
                                          </Text>
                                        </View>
                                      ))}
                                    </View>
                                  ) : (
                                    <Text style={styles.subTableEmptyText}>
                                      ℹ️ No registra pagos ni cuotas a la fecha.
                                    </Text>
                                  )}
                                </View>
                              </View>
                            ))
                          )}

                          {/* Banner Sección 2: Lotes Disponibles (Sin Pagos) */}
                          <View style={{ backgroundColor: '#334155', paddingVertical: 10, paddingHorizontal: 16, borderRadius: 8, marginTop: 20, marginBottom: 12, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                              <Text style={{ color: '#FFFFFF', fontWeight: '800', fontSize: 13, letterSpacing: 0.5 }}>
                                SECCIÓN 2: LOTES DISPONIBLES (SIN PAGOS REGISTRADOS) ({lotesSinPagos.length})
                              </Text>
                            </View>
                            <Text style={{ color: '#F1F5F9', fontWeight: '700', fontSize: 12 }}>
                              Valor Total Disponible: {formatearMoneda(resumenSinPagos.valorTotal)}
                            </Text>
                          </View>

                          {lotesSinPagos.length === 0 ? (
                            <View style={[styles.emptyRow, { marginBottom: 16 }]}><Text style={styles.emptyText}>Todos los lotes cuentan con pagos registrados.</Text></View>
                          ) : (
                            lotesSinPagos.map((r, i) => (
                              <View key={r.loteId || `lote-sinpago-${i}`} style={styles.loteGroupCard}>
                                {/* Cabecera del Lote */}
                                <View style={styles.loteGroupHeader}>
                                  <View style={styles.loteGroupHeaderLeft}>
                                    <View style={styles.loteNumberBadge}>
                                      <Text style={styles.loteNumberBadgeText}>Lote {r.loteNumero}</Text>
                                    </View>
                                    <Text style={styles.loteGroupTitle}>
                                      {r.proyectoTitulo} • {r.manzanaNombre}
                                    </Text>
                                  </View>

                                  <View style={[
                                    styles.loteStatusBadge,
                                    r.estaVendido ? styles.loteStatusVendido : r.estado === 'Reservado' ? styles.loteStatusReservado : r.estado === 'En Financiamiento' ? styles.loteStatusFinanciamiento : styles.loteStatusDisponible
                                  ]}>
                                    <Text style={styles.loteStatusText}>
                                      {(r.estaVendido ? 'Vendido' : r.estado).toUpperCase()}
                                    </Text>
                                  </View>
                                </View>

                                {/* Barra Financiera y de Cliente */}
                                <View style={styles.loteFinanceBar}>
                                  <View style={styles.loteClientCol}>
                                    <Text style={styles.loteClientLabel}>Cliente / Titular:</Text>
                                    <Text style={styles.loteClientValue}>{r.clienteNombre || 'Sin cliente asignado'}</Text>
                                    {r.asesorNombre ? (
                                      <Text style={styles.loteAsesorSub}>• Asesor: {r.asesorNombre}</Text>
                                    ) : null}
                                  </View>

                                  <View style={styles.lotePillsRow}>
                                    <View style={styles.loteFinancePill}>
                                      <Text style={styles.loteFinancePillLabel}>Precio:</Text>
                                      <Text style={styles.loteFinancePillVal}>{formatearMoneda(r.precio)}</Text>
                                    </View>
                                    <View style={[styles.loteFinancePill, { backgroundColor: (tokens.superficie || '#FFFFFF') }]}>
                                      <Text style={[styles.loteFinancePillLabel, { color: (tokens.texto || '#26302B') }]}>Separación:</Text>
                                      <Text style={[styles.loteFinancePillVal, { color: (tokens.texto || '#26302B') }]}>{formatearMoneda(r.totalSeparaciones)}</Text>
                                    </View>
                                    <View style={[styles.loteFinancePill, { backgroundColor: (tokens.superficie || '#FFFFFF') }]}>
                                      <Text style={[styles.loteFinancePillLabel, { color: (tokens.texto || '#26302B') }]}>Pagos/Cuotas:</Text>
                                      <Text style={[styles.loteFinancePillVal, { color: (tokens.texto || '#26302B') }]}>{formatearMoneda(r.totalPagosCuotas)}</Text>
                                    </View>
                                    <View style={[styles.loteFinancePill, { backgroundColor: (tokens.superficie || '#FFFFFF') }]}>
                                      <Text style={[styles.loteFinancePillLabel, { color: (tokens.texto || '#26302B') }]}>Total Cobrado:</Text>
                                      <Text style={[styles.loteFinancePillVal, { color: (tokens.texto || '#26302B'), fontWeight: '700' }]}>{formatearMoneda(r.totalCobrado)}</Text>
                                    </View>
                                    <View style={[styles.loteFinancePill, { backgroundColor: (tokens.superficie || '#FFFFFF') }]}>
                                      <Text style={[styles.loteFinancePillLabel, { color: (tokens.texto || '#26302B') }]}>Saldo Resto:</Text>
                                      <Text style={[styles.loteFinancePillVal, { color: (tokens.texto || '#26302B'), fontWeight: '700' }]}>{formatearMoneda(r.resto)}</Text>
                                    </View>
                                  </View>
                                </View>

                                {/* 1. SECCIÓN SEPARACIONES DEL LOTE */}
                                <View style={styles.loteSubSection}>
                                  <View style={styles.loteSubSectionHeaderAmber}>
                                    <Receipt size={14} color={(tokens.texto || '#26302B')} />
                                    <Text style={styles.loteSubSectionTitleAmber}>
                                      1. Separaciones y Reservas ({r.separaciones.length})
                                    </Text>
                                  </View>
                                  <Text style={styles.subTableEmptyText}>
                                    ℹ️ No registra pagos de separación ({r.estado === 'Disponible' ? 'Lote Disponible' : 'Sin separación previa'}).
                                  </Text>
                                </View>

                                {/* 2. SECCIÓN PAGOS Y CUOTAS */}
                                <View style={styles.loteSubSection}>
                                  <View style={styles.loteSubSectionHeaderGreen}>
                                    <DollarSign size={14} color={(tokens.texto || '#26302B')} />
                                    <Text style={styles.loteSubSectionTitleGreen}>
                                      2. Historial de Pagos, Cuotas y Amortizaciones ({r.pagos.length})
                                    </Text>
                                  </View>
                                  <Text style={styles.subTableEmptyText}>
                                    ℹ️ No registra pagos ni cuotas a la fecha.
                                  </Text>
                                </View>
                              </View>
                            ))
                          )}
                        </ScrollView>
                      )}
                      
                    </>
                  )}
                </>
              )}

              {/* TAB 2: CLIENTES */}
              {activeTab === 'clientes' && (
                <>
                  {modoReporte === 'general' ? (
                    <>
                      <View style={styles.tableHeaderRow}>
                        <Text style={[styles.th, { width: 250 }]}>Cliente</Text>
                        <Text style={[styles.th, { width: 130 }]}>DNI / Documento</Text>
                        <Text style={[styles.th, { width: 340 }]}>Proyectos (Interés / Operación)</Text>
                        <Text style={[styles.th, { width: 150 }]}>Teléfono</Text>
                        <Text style={[styles.th, { width: 220 }]}>Correo</Text>
                        <Text style={[styles.th, { width: 120, textAlign: 'center' }]}>Estado</Text>
                      </View>
                      {clientesFiltrados.length === 0 ? (
                        <View style={styles.emptyRow}><Text style={styles.emptyText}>No hay datos de clientes registrados.</Text></View>
                      ) : (
                        <ScrollView
                          style={{ maxHeight: altoFilas }}
                          nestedScrollEnabled={true}
                          showsVerticalScrollIndicator={true}
                        >
                          {clientesFiltrados.map((c, i) => (
                              <View key={`res-cli-${c.id || i}`} style={[styles.tableRow, i % 2 === 1 && styles.tableRowAlt]}>
                                <Text style={[styles.td, { width: 250, fontWeight: '700', color: (tokens.texto || '#26302B') }]}>{c.nombre || c.name || '-'}</Text>
                                <Text style={[styles.td, { width: 130 }]}>{c.dni || '-'}</Text>
                                <Text style={[styles.td, { width: 340, fontWeight: '600' }]}>{obtenerProyectosDelCliente(c)}</Text>
                                <Text style={[styles.td, { width: 150 }]}>{c.telefono || c.phone || '-'}</Text>
                                <Text style={[styles.td, { width: 220 }]}>{c.email || c.correo || '-'}</Text>
                                <Text style={[styles.td, { width: 120, textAlign: 'center' }]}>{c.estado || '-'}</Text>
                              </View>
                          ))}
                        </ScrollView>
                      )}
                      
                    </>
                  ) : (
                    <>
                      {clientesDetalladosConLotesYPagos.length === 0 ? (
                        <View style={styles.emptyRow}><Text style={styles.emptyText}>No hay clientes con los filtros aplicados.</Text></View>
                      ) : (
                        <ScrollView
                          style={{ maxHeight: altoFilas }}
                          nestedScrollEnabled={true}
                          showsVerticalScrollIndicator={true}
                        >
                          {clientesDetalladosConLotesYPagos.map((cli, i) => (
                            <View key={cli.clienteId || `cli-card-${i}`} style={styles.clienteGroupCard}>
                              {/* 1. Cabecera del Cliente */}
                              <View style={styles.clienteGroupHeader}>
                                <View style={styles.clienteGroupHeaderLeft}>
                                  <View style={styles.clienteNumberBadge}>
                                    <Text style={styles.clienteNumberBadgeText}>CLIENTE {i + 1}</Text>
                                  </View>
                                  <Text style={styles.clienteGroupTitle}>
                                    {cli.nombre}
                                  </Text>
                                  <View style={styles.clienteDniPill}>
                                    <Text style={styles.clienteDniPillText}>DNI: {cli.dni}</Text>
                                  </View>
                                </View>

                                <View style={styles.clienteStatusBadge}>
                                  <Text style={styles.clienteStatusText}>
                                    {(cli.estado || '-').toUpperCase()}
                                  </Text>
                                </View>
                              </View>

                              {/* Barra de Contacto y Métricas Globales del Cliente */}
                              <View style={styles.clienteMetaBar}>
                                <View style={styles.clienteContactCol}>
                                  <Text style={styles.clienteMetaText}>
                                    📞 <Text style={{ fontWeight: '700' }}>{cli.telefono}</Text> • ✉️ <Text style={{ fontWeight: '700' }}>{cli.email}</Text>
                                  </Text>
                                  <Text style={styles.clienteMetaSub}>
                                    Proyecto de Interés: <Text style={{ fontWeight: '700', color: (tokens.texto || '#26302B') }}>{cli.proyectoInteresadoTitulo}</Text>
                                  </Text>
                                </View>

                                <View style={styles.lotePillsRow}>
                                  <View style={styles.loteFinancePill}>
                                    <Text style={styles.loteFinancePillLabel}>Lotes:</Text>
                                    <Text style={styles.loteFinancePillVal}>{cli.totalLotes}</Text>
                                  </View>
                                  <View style={styles.loteFinancePill}>
                                    <Text style={styles.loteFinancePillLabel}>Valor Total:</Text>
                                    <Text style={styles.loteFinancePillVal}>{formatearMoneda(cli.totalPrecioLotes)}</Text>
                                  </View>
                                  <View style={[styles.loteFinancePill, { backgroundColor: (tokens.superficie || '#FFFFFF') }]}>
                                    <Text style={[styles.loteFinancePillLabel, { color: (tokens.texto || '#26302B') }]}>Separación:</Text>
                                    <Text style={[styles.loteFinancePillVal, { color: (tokens.texto || '#26302B') }]}>{formatearMoneda(cli.totalSeparaciones)}</Text>
                                  </View>
                                  <View style={[styles.loteFinancePill, { backgroundColor: (tokens.superficie || '#FFFFFF') }]}>
                                    <Text style={[styles.loteFinancePillLabel, { color: (tokens.texto || '#26302B') }]}>Pagos/Cuotas:</Text>
                                    <Text style={[styles.loteFinancePillVal, { color: (tokens.texto || '#26302B') }]}>{formatearMoneda(cli.totalPagosCuotas)}</Text>
                                  </View>
                                  <View style={[styles.loteFinancePill, { backgroundColor: (tokens.superficie || '#FFFFFF') }]}>
                                    <Text style={[styles.loteFinancePillLabel, { color: (tokens.texto || '#26302B') }]}>Total Cobrado:</Text>
                                    <Text style={[styles.loteFinancePillVal, { color: (tokens.texto || '#26302B'), fontWeight: '700' }]}>{formatearMoneda(cli.totalAbonado)}</Text>
                                  </View>
                                  <View style={[styles.loteFinancePill, { backgroundColor: (tokens.superficie || '#FFFFFF') }]}>
                                    <Text style={[styles.loteFinancePillLabel, { color: (tokens.texto || '#26302B') }]}>Saldo Pendiente:</Text>
                                    <Text style={[styles.loteFinancePillVal, { color: (tokens.texto || '#26302B'), fontWeight: '700' }]}>{formatearMoneda(cli.saldoPendiente)}</Text>
                                  </View>
                                </View>
                              </View>

                              {/* 2. Lotes del Cliente */}
                              <View style={styles.clienteLotesContainer}>
                                {cli.lotes.length > 0 ? (
                                  cli.lotes.map((lt, ltIdx) => (
                                    <View key={lt.loteId || `cli-lote-${ltIdx}`} style={styles.clienteLoteInnerCard}>
                                      {/* Cabecera del Lote */}
                                      <View style={styles.clienteLoteHeader}>
                                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                                          <View style={styles.loteNumberBadge}>
                                            <Text style={styles.loteNumberBadgeText}>Lote {lt.loteNumero}</Text>
                                          </View>
                                          <Text style={styles.clienteLoteTitle}>
                                            {lt.proyectoTitulo} • {lt.manzanaNombre}
                                          </Text>
                                        </View>

                                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                                          <View style={[styles.loteStatusBadge, { backgroundColor: tokens.primario }]}>
                                            <Text style={styles.loteStatusText}>{lt.estado.toUpperCase()}</Text>
                                          </View>
                                          <Text style={{ fontSize: 11, fontWeight: '700', color: (tokens.texto || '#26302B') }}>
                                            Precio: <Text style={{ fontWeight: '700' }}>{formatearMoneda(lt.precio)}</Text>
                                          </Text>
                                          <Text style={{ fontSize: 11, fontWeight: '700', color: (tokens.texto || '#26302B') }}>
                                            Cobrado: <Text style={{ fontWeight: '700' }}>{formatearMoneda(lt.totalCobrado)}</Text>
                                          </Text>
                                          <Text style={{ fontSize: 11, fontWeight: '700', color: (tokens.texto || '#26302B') }}>
                                            Saldo: <Text style={{ fontWeight: '700' }}>{formatearMoneda(lt.resto)}</Text>
                                          </Text>
                                        </View>
                                      </View>

                                      {/* 3. Pagos del Lote: Separaciones y Cuotas */}
                                      <View style={{ padding: 8 }}>
                                        {/* Separaciones */}
                                        <View style={styles.loteSubSectionHeaderAmber}>
                                          <Receipt size={13} color={(tokens.texto || '#26302B')} />
                                          <Text style={styles.loteSubSectionTitleAmber}>
                                            • Separaciones y Reservas ({lt.separaciones.length})
                                          </Text>
                                        </View>

                                        {lt.separaciones.length > 0 ? (
                                          <View style={[styles.subTableBox, { marginBottom: 8 }]}>
                                            <View style={styles.subTableHeaderRowAmber}>
                                              <Text style={[styles.subTh, { width: 35, textAlign: 'center' }]}>#</Text>
                                              <Text style={[styles.subTh, { width: 95 }]}>Fecha</Text>
                                              <Text style={[styles.subTh, { width: 220 }]}>Concepto</Text>
                                              <Text style={[styles.subTh, { width: 140 }]}>N° Operación</Text>
                                              <Text style={[styles.subTh, { width: 130 }]}>Método</Text>
                                              <Text style={[styles.subTh, { width: 120, textAlign: 'right' }]}>Monto</Text>
                                            </View>
                                            {lt.separaciones.map((sep, sIdx) => (
                                              <View key={sep.id || sIdx} style={[styles.subTableRow, sIdx % 2 === 1 && styles.subTableRowAlt]}>
                                                <Text style={[styles.subTd, { width: 35, textAlign: 'center' }]}>{sIdx + 1}</Text>
                                                <Text style={[styles.subTd, { width: 95, fontWeight: '700' }]}>{sep.fecha}</Text>
                                                <Text style={[styles.subTd, { width: 220, color: (tokens.texto || '#26302B'), fontWeight: '700' }]}>{sep.concepto}</Text>
                                                <Text style={[styles.subTd, { width: 140, fontFamily: 'monospace' }]}>{sep.nroOperacion}</Text>
                                                <Text style={[styles.subTd, { width: 130 }]}>{sep.metodoPago}</Text>
                                                <Text style={[styles.subTd, { width: 120, textAlign: 'right', fontWeight: '700', color: (tokens.texto || '#26302B') }]}>
                                                  {formatearMoneda(sep.monto)}
                                                </Text>
                                              </View>
                                            ))}
                                          </View>
                                        ) : (
                                          <Text style={[styles.subTableEmptyText, { marginBottom: 6 }]}>
                                            ℹ️ No registra pagos de separación para este lote.
                                          </Text>
                                        )}

                                        {/* Historial de Pagos y Cuotas */}
                                        <View style={styles.loteSubSectionHeaderGreen}>
                                          <DollarSign size={13} color={(tokens.texto || '#26302B')} />
                                          <Text style={styles.loteSubSectionTitleGreen}>
                                            • Historial de Pagos, Cuotas y Amortizaciones ({lt.pagos.length})
                                          </Text>
                                        </View>

                                        {lt.pagos.length > 0 ? (
                                          <View style={styles.subTableBox}>
                                            <View style={styles.subTableHeaderRowGreen}>
                                              <Text style={[styles.subTh, { width: 35, textAlign: 'center' }]}>#</Text>
                                              <Text style={[styles.subTh, { width: 95 }]}>Fecha</Text>
                                              <Text style={[styles.subTh, { width: 220 }]}>Concepto / Detalle</Text>
                                              <Text style={[styles.subTh, { width: 140 }]}>N° Operación</Text>
                                              <Text style={[styles.subTh, { width: 130 }]}>Método</Text>
                                              <Text style={[styles.subTh, { width: 120, textAlign: 'right' }]}>Monto</Text>
                                            </View>
                                            {lt.pagos.map((pgo, pIdx) => (
                                              <View key={pgo.id || pIdx} style={[styles.subTableRow, pIdx % 2 === 1 && styles.subTableRowAlt]}>
                                                <Text style={[styles.subTd, { width: 35, textAlign: 'center' }]}>{pIdx + 1}</Text>
                                                <Text style={[styles.subTd, { width: 95, fontWeight: '700' }]}>{pgo.fecha}</Text>
                                                <Text style={[styles.subTd, { width: 220, color: (tokens.texto || '#26302B'), fontWeight: '700' }]}>{pgo.concepto}</Text>
                                                <Text style={[styles.subTd, { width: 140, fontFamily: 'monospace' }]}>{pgo.nroOperacion}</Text>
                                                <Text style={[styles.subTd, { width: 130 }]}>{pgo.metodoPago}</Text>
                                                <Text style={[styles.subTd, { width: 120, textAlign: 'right', fontWeight: '700', color: (tokens.texto || '#26302B') }]}>
                                                  {formatearMoneda(pgo.monto)}
                                                </Text>
                                              </View>
                                            ))}
                                          </View>
                                        ) : (
                                          <Text style={styles.subTableEmptyText}>
                                            ℹ️ No registra pagos ni cuotas a la fecha para este lote.
                                          </Text>
                                        )}
                                      </View>
                                    </View>
                                  ))
                                ) : (
                                  <View style={styles.clienteSinLotesBox}>
                                    <Text style={styles.clienteSinLotesText}>
                                      ℹ️ Sin lotes asociados ni pagos registrados a la fecha.
                                    </Text>
                                  </View>
                                )}
                              </View>
                            </View>
                          ))}
                        </ScrollView>
                      )}
                      
                    </>
                  )}
                </>
              )}

              {/* TAB 3: ASESORES */}
              {activeTab === 'asesores' && (
                <>
                  {modoReporte === 'general' ? (
                    <>
                      <View style={styles.tableHeaderRow}>
                        <Text style={[styles.th, { width: 70, textAlign: 'center' }]}>Ranking</Text>
                        <Text style={[styles.th, { width: 270 }]}>Asesor Comercial</Text>
                        <Text style={[styles.th, { width: 140 }]}>DNI / Doc</Text>
                        <Text style={[styles.th, { width: 150, textAlign: 'center' }]}>Ventas Cerradas</Text>
                        <Text style={[styles.th, { width: 140, textAlign: 'center' }]}>Rating</Text>
                        <Text style={[styles.th, { width: 150, textAlign: 'center' }]}>Desempeño</Text>
                        <Text style={[styles.th, { width: 120, textAlign: 'center' }]}>Estado</Text>
                      </View>
                      {resumenAsesoresGeneral.length === 0 ? (
                        <View style={styles.emptyRow}><Text style={styles.emptyText}>No hay asesores registrados.</Text></View>
                      ) : (
                        <ScrollView
                          style={{ maxHeight: altoFilas }}
                          nestedScrollEnabled={true}
                          showsVerticalScrollIndicator={true}
                        >
                          {resumenAsesoresGeneral.map((a, i) => {
                            const rankBadge = i === 0 ? '🥇 1°' : i === 1 ? '🥈 2°' : i === 2 ? '🥉 3°' : `#${i + 1}`;
                            return (
                              <View key={`res-ase-${a.id || i}`} style={[styles.tableRow, i % 2 === 1 && styles.tableRowAlt]}>
                                <Text style={[styles.td, { width: 70, textAlign: 'center', fontWeight: '700', color: i < 3 ? (tokens.texto || '#26302B') : (tokens.texto || '#26302B') }]}>{rankBadge}</Text>
                                <Text style={[styles.td, { width: 270, fontWeight: '700', color: (tokens.texto || '#26302B') }]}>{a.name || a.nombre}</Text>
                                <Text style={[styles.td, { width: 140 }]}>{a.dni || '-'}</Text>
                                <Text style={[styles.td, { width: 150, textAlign: 'center', fontWeight: '700', color: (tokens.texto || '#26302B') }]}>{a.totalVentas || 0} lotes</Text>
                                <View style={[styles.tdCell, { width: 140, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 }]}>
                                  <Star size={13} color={(tokens.texto || '#26302B')} fill="#D97706" />
                                  <Text style={{ color: (tokens.texto || '#26302B'), fontWeight: '700' }}>{a.calificacion ?? '—'}</Text>
                                </View>
                                <View style={[styles.tdCell, { width: 150, alignItems: 'center' }]}>
                                  <Text style={{
                                    backgroundColor: (a.totalVentas || 0) >= 10 ? (tokens.superficie || '#FFFFFF') : (tokens.superficie || '#FFFFFF'),
                                    color: (a.totalVentas || 0) >= 10 ? (tokens.texto || '#26302B') : (tokens.texto || '#26302B'),
                                    paddingHorizontal: 8,
                                    paddingVertical: 2,
                                    borderRadius: 4,
                                    fontWeight: '700',
                                    fontSize: 11
                                  }}>
                                    {(a.totalVentas || 0) >= 10 ? '⭐ Destacado' : 'Estándar'}
                                  </Text>
                                </View>
                                <View style={[styles.tdCell, { width: 120, alignItems: 'center' }]}>
                                  <Text style={{ fontWeight: '700', color: a.active || a.activo ? (tokens.texto || '#26302B') : (tokens.texto || '#26302B') }}>
                                    {a.active || a.activo ? 'Activo' : 'Inactivo'}
                                  </Text>
                                </View>
                              </View>
                            );
                          })}
                        </ScrollView>
                      )}
                      
                    </>
                  ) : (
                    <>
                      {asesoresDetalladosConFechasYLotes.length === 0 ? (
                        <View style={styles.emptyRow}><Text style={styles.emptyText}>No hay asesores con los filtros aplicados.</Text></View>
                      ) : (
                        <ScrollView
                          style={{ maxHeight: altoFilas }}
                          nestedScrollEnabled={true}
                          showsVerticalScrollIndicator={true}
                        >
                          {asesoresDetalladosConFechasYLotes.map((ase, i) => (
                            <View key={ase.id || `ase-card-${i}`} style={styles.clienteGroupCard}>
                              {/* 1. Cabecera del Asesor (Nivel 1: Asesor asc) */}
                              <View style={styles.clienteGroupHeader}>
                                <View style={styles.clienteGroupHeaderLeft}>
                                  <View style={[styles.clienteNumberBadge, { backgroundColor: tokens.primario }]}>
                                    <Text style={styles.clienteNumberBadgeText}>ASESOR {i + 1}</Text>
                                  </View>
                                  <Text style={styles.clienteGroupTitle}>
                                    {ase.nombre}
                                  </Text>
                                  <View style={styles.clienteDniPill}>
                                    <Text style={styles.clienteDniPillText}>DNI: {ase.dni}</Text>
                                  </View>
                                </View>

                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                  <View style={[styles.clienteStatusBadge, { backgroundColor: tokens.primario }]}>
                                    <Text style={styles.clienteStatusText}>⭐ {ase.calificacion ?? '—'}{ase.calificacion != null ? ' / 5' : ''}</Text>
                                  </View>
                                  <View style={[styles.clienteStatusBadge, { backgroundColor: ase.activo ? tokens.primario : tokens.primario }]}>
                                    <Text style={styles.clienteStatusText}>
                                      {ase.activo ? 'ACTIVO' : 'INACTIVO'}
                                    </Text>
                                  </View>
                                </View>
                              </View>

                              {/* Barra de Contacto y Métricas */}
                              <View style={styles.clienteMetaBar}>
                                <View style={styles.clienteContactCol}>
                                  <Text style={styles.clienteMetaText}>
                                    📞 <Text style={{ fontWeight: '700' }}>{ase.telefono}</Text> • ✉️ <Text style={{ fontWeight: '700' }}>{ase.email}</Text>
                                  </Text>
                                </View>

                                <View style={styles.lotePillsRow}>
                                  <View style={styles.loteFinancePill}>
                                    <Text style={styles.loteFinancePillLabel}>Fechas Activas:</Text>
                                    <Text style={styles.loteFinancePillVal}>{ase.gruposFecha.length}</Text>
                                  </View>
                                  <View style={styles.loteFinancePill}>
                                    <Text style={styles.loteFinancePillLabel}>Lotes Operados:</Text>
                                    <Text style={styles.loteFinancePillVal}>{ase.gruposFecha.reduce((acc, g) => acc + g.lotes.length, 0)}</Text>
                                  </View>
                                  <View style={[styles.loteFinancePill, { backgroundColor: (tokens.superficie || '#FFFFFF') }]}>
                                    <Text style={[styles.loteFinancePillLabel, { color: (tokens.texto || '#26302B') }]}>Monto Total:</Text>
                                    <Text style={[styles.loteFinancePillVal, { color: (tokens.texto || '#26302B'), fontWeight: '700' }]}>{formatearMoneda(ase.totalMontoOperaciones)}</Text>
                                  </View>
                                </View>
                              </View>

                              {/* 2. Bloques Agrupados por FECHA (Nivel 2: Fecha desc) */}
                              <View style={styles.clienteLotesContainer}>
                                {ase.tieneOperaciones ? (
                                  ase.gruposFecha.map((grp, fIdx) => (
                                    <View key={`grp-fecha-${grp.fecha}-${fIdx}`} style={[styles.clienteLoteInnerCard, { marginBottom: 12 }]}>
                                      {/* Cabecera de Fecha */}
                                      <View style={[styles.clienteLoteHeader, { backgroundColor: (tokens.superficie || '#FFFFFF'), borderBottomWidth: 1, borderBottomColor: (tokens.borde || '#DDE3DF') }]}>
                                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                                          <Calendar size={14} color={(tokens.texto || '#26302B')} />
                                          <Text style={{ fontSize: 12, fontWeight: '700', color: (tokens.texto || '#26302B') }}>
                                            FECHA: {grp.fecha}
                                          </Text>
                                          <Text style={{ fontSize: 11, color: (tokens.texto || '#26302B') }}>
                                            ({grp.lotes.length} lote(s) operado(s))
                                          </Text>
                                        </View>
                                        <View>
                                          <Text style={{ fontSize: 11.5, fontWeight: '700', color: (tokens.texto || '#26302B') }}>
                                            Subtotal Fecha: {formatearMoneda(grp.totalMontoFecha)}
                                          </Text>
                                        </View>
                                      </View>

                                      {/* 3. Tabla de Lotes de esa Fecha (Nivel 3: Lote asc & Nivel 4: Monto) */}
                                      <View style={[styles.subTableBox, { margin: 8, marginTop: 6 }]}>
                                        <View style={[styles.subTableHeaderRowGreen, { backgroundColor: (tokens.superficie || '#FFFFFF'), borderBottomColor: (tokens.borde || '#DDE3DF') }]}>
                                          <Text style={[styles.subTh, { width: 35, textAlign: 'center' }]}>#</Text>
                                          <Text style={[styles.subTh, { width: 95, textAlign: 'center' }]}>Fecha</Text>
                                          <Text style={[styles.subTh, { width: 105 }]}>Lote</Text>
                                          <Text style={[styles.subTh, { width: 190 }]}>Proyecto / Manzana</Text>
                                          <Text style={[styles.subTh, { width: 180 }]}>Cliente Titular</Text>
                                          <Text style={[styles.subTh, { width: 160 }]}>Concepto / Operación</Text>
                                          <Text style={[styles.subTh, { width: 105, textAlign: 'center' }]}>Estado</Text>
                                          <Text style={[styles.subTh, { width: 120, textAlign: 'right' }]}>Monto</Text>
                                        </View>
                                        {grp.lotes.map((lt, ltIdx) => (
                                          <View key={lt.id || ltIdx} style={[styles.subTableRow, ltIdx % 2 === 1 && styles.subTableRowAlt]}>
                                            <Text style={[styles.subTd, { width: 35, textAlign: 'center' }]}>{ltIdx + 1}</Text>
                                            <Text style={[styles.subTd, { width: 95, textAlign: 'center', fontWeight: '700', color: (tokens.texto || '#26302B') }]}>{lt.fecha}</Text>
                                            <Text style={[styles.subTd, { width: 105, fontWeight: '700', color: (tokens.texto || '#26302B') }]}>{lt.loteNumero}</Text>
                                            <Text style={[styles.subTd, { width: 190, fontWeight: '600' }]}>{lt.proyectoTitulo} • {lt.manzanaNombre}</Text>
                                            <Text style={[styles.subTd, { width: 180 }]}>{lt.clienteNombre}</Text>
                                            <Text style={[styles.subTd, { width: 160, color: (tokens.texto || '#26302B'), fontWeight: '600' }]}>{lt.concepto}</Text>
                                            <Text style={[styles.subTd, { width: 105, textAlign: 'center', fontSize: 10.5 }]}>{lt.estado}</Text>
                                            <Text style={[styles.subTd, { width: 120, textAlign: 'right', fontWeight: '700', color: (tokens.texto || '#26302B') }]}>
                                              {formatearMoneda(lt.monto)}
                                            </Text>
                                          </View>
                                        ))}
                                      </View>
                                    </View>
                                  ))
                                ) : (
                                  <View style={styles.clienteSinLotesBox}>
                                    <Text style={styles.clienteSinLotesText}>
                                      ℹ️ Asesor comercial sin ventas, lotes u operaciones registradas a la fecha.
                                    </Text>
                                  </View>
                                )}
                              </View>
                            </View>
                          ))}
                        </ScrollView>
                      )}
                      
                    </>
                  )}
                </>
              )}

              {/* TAB 4: COMISIONES */}
              {activeTab === 'comisiones' && (
                <>
                  {modoReporte === 'general' ? (
                    <>
                      <View style={styles.tableHeaderRow}>
                        <Text style={[styles.th, { width: 45, textAlign: 'center' }]}>#</Text>
                        <Text style={[styles.th, { width: 200 }]}>Asesor Comercial</Text>
                        <Text style={[styles.th, { width: 100 }]}>DNI / Doc</Text>
                        <Text style={[styles.th, { width: 190 }]}>Proyecto</Text>
                        <Text style={[styles.th, { width: 90, textAlign: 'center' }]}>Lote</Text>
                        <Text style={[styles.th, { width: 100, textAlign: 'center' }]}>Fecha</Text>
                        <Text style={[styles.th, { width: 130, textAlign: 'right' }]}>Monto Venta</Text>
                        <Text style={[styles.th, { width: 85, textAlign: 'center' }]}>% Comisión</Text>
                        <Text style={[styles.th, { width: 130, textAlign: 'right' }]}>Comisión</Text>
                        <Text style={[styles.th, { width: 100, textAlign: 'center' }]}>Estado</Text>
                      </View>
                      {comisionesFiltradas.length === 0 ? (
                        <View style={styles.emptyRow}>
                          <Text style={styles.emptyText}>No hay comisiones para los filtros aplicados.</Text>
                        </View>
                      ) : (
                        <ScrollView
                          style={{ maxHeight: altoFilas }}
                          nestedScrollEnabled={true}
                          showsVerticalScrollIndicator={true}
                        >
                          {comisionesFiltradas.map((c, idx) => (
                            <View key={`com-${c.id}`} style={[styles.tableRow, idx % 2 === 1 && styles.tableRowAlt]}>
                              <Text style={[styles.td, { width: 45, textAlign: 'center' }]}>{idx + 1}</Text>
                              <Text style={[styles.td, { width: 200, fontWeight: '700' }]}>{c.asesorNombre}</Text>
                              <Text style={[styles.td, { width: 100 }]}>{c.asesorDni || '-'}</Text>
                              <Text style={[styles.td, { width: 190 }]}>{c.proyectoTitulo || '-'}</Text>
                              <Text style={[styles.td, { width: 90, textAlign: 'center' }]}>{c.loteNumero || '-'}</Text>
                              <Text style={[styles.td, { width: 100, textAlign: 'center' }]}>{c.fechaVenta || '-'}</Text>
                              <Text style={[styles.td, { width: 130, textAlign: 'right' }]}>{formatearMoneda(c.montoVenta)}</Text>
                              <Text style={[styles.td, { width: 85, textAlign: 'center' }]}>{c.tasaComision}%</Text>
                              <Text style={[styles.td, { width: 130, textAlign: 'right', fontWeight: '700' }]}>{formatearMoneda(c.montoComision)}</Text>
                              <Text style={[styles.td, { width: 100, textAlign: 'center' }]}>{c.estadoPago}</Text>
                            </View>
                          ))}
                          
                        </ScrollView>
                      )}
                    </>
                  ) : (
                    <>
                      {comisionesDetalladasAgrupadas.length === 0 ? (
                        <View style={styles.emptyRow}><Text style={styles.emptyText}>No hay comisiones con los filtros aplicados.</Text></View>
                      ) : (
                        <ScrollView horizontal showsHorizontalScrollIndicator={true} style={{ flexShrink: 1, minHeight: 0 }}>
                          <ScrollView
                            style={{ maxHeight: altoFilas }}
                            nestedScrollEnabled={true}
                            showsVerticalScrollIndicator={true}
                          >
                            {/* Cabecera Única de Tabla Estilo Hoja de Excel */}
                            <View style={[styles.tableHeaderRow, { width: 950 }]}>
                              <Text style={[styles.th, { width: 40, textAlign: 'center' }]}>#</Text>
                              <Text style={[styles.th, { width: 95, textAlign: 'center' }]}>Fecha</Text>
                              <Text style={[styles.th, { width: 105, textAlign: 'center' }]}>Lote</Text>
                              <Text style={[styles.th, { width: 230 }]}>Proyecto Inmobiliario</Text>
                              <Text style={[styles.th, { width: 130, textAlign: 'right' }]}>Monto Venta</Text>
                              <Text style={[styles.th, { width: 80, textAlign: 'center' }]}>% Com.</Text>
                              <Text style={[styles.th, { width: 130, textAlign: 'right' }]}>Comisión (S/)</Text>
                              <Text style={[styles.th, { width: 140, textAlign: 'center' }]}>Estado</Text>
                            </View>

                            {/* Agrupación por Asesor en Orden Alfabético (A-Z) */}
                            {comisionesDetalladasAgrupadas.map((ase, aIdx) => (
                              <View key={`ase-com-grp-${ase.asesorNombre}-${aIdx}`}>
                                {/* Fila de Agrupación / Sección Asesor Estilo Excel */}
                                <View
                                  style={{
                                    backgroundColor: (tokens.superficie || '#FFFFFF'),
                                    borderTopWidth: 2,
                                    borderTopColor: (tokens.borde || '#DDE3DF'),
                                    borderBottomWidth: 1,
                                    borderBottomColor: (tokens.borde || '#DDE3DF'),
                                    borderLeftWidth: 4,
                                    borderLeftColor: (tokens.borde || '#DDE3DF'),
                                    paddingVertical: 7,
                                    paddingHorizontal: 12,
                                    flexDirection: 'row',
                                    justifyContent: 'space-between',
                                    alignItems: 'center',
                                    width: 950,
                                  }}
                                >
                                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                                    <Award size={15} color={(tokens.texto || '#26302B')} />
                                    <Text style={{ fontSize: 12.5, fontWeight: '700', color: (tokens.texto || '#26302B') }}>
                                      ASESOR: {ase.asesorNombre}
                                    </Text>
                                    <View style={{ backgroundColor: (tokens.superficie || '#FFFFFF'), paddingHorizontal: 6, paddingVertical: 1, borderRadius: 3 }}>
                                      <Text style={{ fontSize: 10.5, color: (tokens.texto || '#26302B'), fontWeight: '600' }}>DNI: {ase.asesorDni}</Text>
                                    </View>
                                  </View>
                                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                                    <View style={{ backgroundColor: (tokens.superficie || '#FFFFFF'), paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10 }}>
                                      <Text style={{ fontSize: 10.5, fontWeight: '700', color: (tokens.texto || '#26302B') }}>
                                        {ase.totalVentas} {ase.totalVentas === 1 ? 'VENTA' : 'VENTAS'}
                                      </Text>
                                    </View>
                                  </View>
                                </View>

                                {/* Filas de Ventas / Lotes del Asesor (Minimalistas estilo celdas Excel) */}
                                {ase.lotes.map((lt, ltIdx) => (
                                  <View
                                    key={lt.id || `${aIdx}-${ltIdx}`}
                                    style={[
                                      styles.tableRow,
                                      { width: 950, borderBottomWidth: 1, borderBottomColor: (tokens.borde || '#DDE3DF'), paddingVertical: 5.5 },
                                      ltIdx % 2 === 1 && { backgroundColor: (tokens.superficie || '#FFFFFF') },
                                    ]}
                                  >
                                    <Text style={[styles.td, { width: 40, textAlign: 'center', color: (tokens.texto || '#26302B'), fontSize: 11 }]}>
                                      {ltIdx + 1}
                                    </Text>
                                    <Text style={[styles.td, { width: 95, textAlign: 'center', color: (tokens.texto || '#26302B'), fontSize: 11 }]}>
                                      {lt.fechaVenta}
                                    </Text>
                                    <Text style={[styles.td, { width: 105, textAlign: 'center', fontWeight: '700', color: (tokens.texto || '#26302B'), fontSize: 11.5 }]}>
                                      Lote {lt.loteNumero}
                                    </Text>
                                    <Text style={[styles.td, { width: 230, fontWeight: '600', color: (tokens.texto || '#26302B'), fontSize: 11 }]} numberOfLines={1}>
                                      {lt.proyectoTitulo}
                                    </Text>
                                    <Text style={[styles.td, { width: 130, textAlign: 'right', fontWeight: '700', color: (tokens.texto || '#26302B'), fontSize: 11.5 }]}>
                                      {formatearMoneda(lt.montoVenta)}
                                    </Text>
                                    <Text style={[styles.td, { width: 80, textAlign: 'center', fontWeight: '600', color: (tokens.texto || '#26302B'), fontSize: 11 }]}>
                                      {lt.tasaComision}%
                                    </Text>
                                    <Text style={[styles.td, { width: 130, textAlign: 'right', fontWeight: '700', color: (tokens.texto || '#26302B'), fontSize: 12 }]}>
                                      {formatearMoneda(lt.montoComision)}
                                    </Text>
                                    <View style={[styles.tdCell, { width: 140, alignItems: 'center' }]}>
                                      <View
                                        style={{
                                          backgroundColor: lt.estadoPago === 'Pagada' ? (tokens.superficie || '#FFFFFF') : (tokens.superficie || '#FFFFFF'),
                                          paddingHorizontal: 8,
                                          paddingVertical: 2,
                                          borderRadius: 4,
                                        }}
                                      >
                                        <Text
                                          style={{
                                            fontWeight: '700',
                                            fontSize: 10.5,
                                            color: lt.estadoPago === 'Pagada' ? (tokens.texto || '#26302B') : (tokens.texto || '#26302B'),
                                          }}
                                        >
                                          {lt.estadoPago}
                                        </Text>
                                      </View>
                                    </View>
                                  </View>
                                ))}

                                {/* Fila de Subtotal Asesor (Estilo Subtotal Excel) */}
                                <View
                                  style={{
                                    backgroundColor: (tokens.superficie || '#FFFFFF'),
                                    borderTopWidth: 1,
                                    borderTopColor: (tokens.borde || '#DDE3DF'),
                                    borderBottomWidth: 1.5,
                                    borderBottomColor: (tokens.borde || '#DDE3DF'),
                                    width: 950,
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    paddingVertical: 6,
                                  }}
                                >
                                  <Text style={[styles.td, { width: 470, fontWeight: '700', color: (tokens.texto || '#26302B'), fontSize: 11.5, paddingLeft: 12 }]} numberOfLines={1}>
                                    Subtotal {ase.asesorNombre} ({ase.totalVentas} {ase.totalVentas === 1 ? 'venta' : 'ventas'}):
                                  </Text>
                                  <Text style={[styles.td, { width: 130, textAlign: 'right', fontWeight: '700', color: (tokens.texto || '#26302B'), fontSize: 11.5 }]}>
                                    {formatearMoneda(ase.totalMontoVentas)}
                                  </Text>
                                  <Text style={[styles.td, { width: 80, textAlign: 'center', color: (tokens.texto || '#26302B') }]}>-</Text>
                                  <Text style={[styles.td, { width: 130, textAlign: 'right', fontWeight: '700', color: (tokens.texto || '#26302B'), fontSize: 12 }]}>
                                    {formatearMoneda(ase.totalComision)}
                                  </Text>
                                  <View style={[styles.tdCell, { width: 140, alignItems: 'center' }]}>
                                    <Text style={{ fontSize: 9.5, color: (tokens.texto || '#26302B'), fontWeight: '700', textAlign: 'center' }}>
                                      <Text style={{ color: (tokens.texto || '#26302B') }}>Pag: {formatearMoneda(ase.comisionPagada)}</Text>
                                      {'\n'}
                                      <Text style={{ color: (tokens.texto || '#26302B') }}>Pend: {formatearMoneda(ase.comisionPendiente)}</Text>
                                    </Text>
                                  </View>
                                </View>
                              </View>
                            ))}

                            {/* Fila de Gran Total al Pie (Estilo Total General Excel) */}
                            
                          </ScrollView>
                        </ScrollView>
                      )}
                    </>
                  )}
                </>
              )}

              {/* TAB 5: PAGOS / COBRANZAS (FILTRADO POR FECHA) */}
              {activeTab === 'pagos' && (
                <>
                  {modoReporte === 'general' ? (
                    <>
                      <View style={styles.tableHeaderRow}>
                        <Text style={[styles.th, { width: 100, textAlign: 'center' }]}>Fecha</Text>
                        <Text style={[styles.th, { width: 220 }]}>Cliente</Text>
                        <Text style={[styles.th, { width: 180 }]}>Proyecto</Text>
                        <Text style={[styles.th, { width: 120 }]}>Manzana / Lote</Text>
                        <Text style={[styles.th, { width: 180 }]}>Concepto</Text>
                        <Text style={[styles.th, { width: 130 }]}>Método</Text>
                        <Text style={[styles.th, { width: 130 }]}>N° Operación</Text>
                        <Text style={[styles.th, { width: 150, textAlign: 'right' }]}>Monto</Text>
                      </View>
                      {pagosFiltrados.length === 0 ? (
                        <View style={styles.emptyRow}><Text style={styles.emptyText}>No hay pagos con los filtros aplicados.</Text></View>
                      ) : (
                        <ScrollView
                          style={{ maxHeight: altoFilas }}
                          nestedScrollEnabled={true}
                          showsVerticalScrollIndicator={true}
                        >
                          {pagosFiltrados.map((p, i) => (
                              <View key={`pago-${p.id}`} style={[styles.tableRow, i % 2 === 1 && styles.tableRowAlt]}>
                                <Text style={[styles.td, { width: 100, textAlign: 'center' }]}>{normalizarFechaYTimestamp(p.fechaPago).fechaTexto}</Text>
                                <Text style={[styles.td, { width: 220, fontWeight: '700' }]}>{p.clientesNombres || p.clienteNombre || '-'}</Text>
                                <Text style={[styles.td, { width: 180 }]}>{p.proyectoNombre || '-'}</Text>
                                <Text style={[styles.td, { width: 120 }]}>{[p.manzanaNombre, p.numeroLote].filter(Boolean).join(' / ') || '-'}</Text>
                                <Text style={[styles.td, { width: 180 }]}>{p.concepto || '-'}</Text>
                                <Text style={[styles.td, { width: 130 }]}>{p.metodoPago || '-'}</Text>
                                <Text style={[styles.td, { width: 130 }]}>{p.nroOperacion || p.numeroOperacion || '-'}</Text>
                                <Text style={[styles.td, { width: 150, textAlign: 'right', fontWeight: '700' }]}>{formatearMoneda(Number(p.monto) || 0)}</Text>
                              </View>
                          ))}
                        </ScrollView>
                      )}
                      
                    </>
                  ) : (
                    <>
                      {pagosDetalladosConFechaYCliente.length === 0 ? (
                        <View style={styles.emptyRow}>
                          <Text style={styles.emptyText}>
                            No hay pagos o cobranzas con los filtros de fecha seleccionados.
                          </Text>
                        </View>
                      ) : (
                        <ScrollView
                          style={{ maxHeight: altoFilas }}
                          nestedScrollEnabled={true}
                          showsVerticalScrollIndicator={true}
                        >
                          {pagosDetalladosConFechaYCliente.map((grp, fIdx) => (
                            <View key={`grp-pgo-${grp.fecha}-${fIdx}`} style={styles.clienteGroupCard}>
                              {/* 1. Cabecera de Fecha (Nivel 1: Fecha desc) */}
                              <View style={styles.clienteGroupHeader}>
                                <View style={styles.clienteGroupHeaderLeft}>
                                  <View style={[styles.clienteNumberBadge, { backgroundColor: tokens.primario }]}>
                                    <Text style={styles.clienteNumberBadgeText}>FECHA {fIdx + 1}</Text>
                                  </View>
                                  <Calendar size={15} color={'#FFFFFF'} />
                                  <Text style={styles.clienteGroupTitle}>
                                    {grp.fecha}
                                  </Text>
                                  <View style={styles.clienteDniPill}>
                                    <Text style={styles.clienteDniPillText}>
                                      {grp.clientes.length} Cliente(s) • {grp.totalOperacionesFecha} Pago(s)
                                    </Text>
                                  </View>
                                </View>

                                <View style={[styles.clienteStatusBadge, { backgroundColor: tokens.primario }]}>
                                  <Text style={styles.clienteStatusText}>
                                    Subtotal: {formatearMoneda(grp.totalMontoFecha)}
                                  </Text>
                                </View>
                              </View>

                              {/* 2. Clientes dentro de esa fecha (Nivel 2: Cliente asc) */}
                              <View style={styles.clienteLotesContainer}>
                                {grp.clientes.map((cli, cIdx) => (
                                  <View key={`cli-pgo-${cli.clienteNombre}-${cIdx}`} style={[styles.clienteLoteInnerCard, { marginBottom: 10 }]}>
                                    {/* Cabecera del Cliente */}
                                    <View style={[styles.clienteLoteHeader, { backgroundColor: (tokens.superficie || '#FFFFFF'), borderBottomWidth: 1, borderBottomColor: (tokens.borde || '#DDE3DF') }]}>
                                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                        <User size={14} color={(tokens.texto || '#26302B')} />
                                        <Text style={{ fontSize: 12.5, fontWeight: '700', color: (tokens.texto || '#26302B') }}>
                                          {cli.clienteNombre}
                                        </Text>
                                        <Text style={{ fontSize: 11, color: (tokens.texto || '#26302B') }}>
                                          ({cli.pagos.length} pago(s))
                                        </Text>
                                      </View>

                                      <View>
                                        <Text style={{ fontSize: 11.5, fontWeight: '700', color: (tokens.texto || '#26302B') }}>
                                          Subtotal Cliente: {formatearMoneda(cli.totalMontoCliente)}
                                        </Text>
                                      </View>
                                    </View>

                                    {/* 3. Subtabla de Pagos y Montos (Nivel 3: Monto) */}
                                    <View style={[styles.subTableBox, { margin: 8, marginTop: 6 }]}>
                                      <View style={[styles.subTableHeaderRowGreen, { backgroundColor: (tokens.superficie || '#FFFFFF'), borderBottomColor: (tokens.borde || '#DDE3DF') }]}>
                                        <Text style={[styles.subTh, { width: 35, textAlign: 'center' }]}>#</Text>
                                        <Text style={[styles.subTh, { width: 95, textAlign: 'center' }]}>Fecha</Text>
                                        <Text style={[styles.subTh, { width: 125 }]}>N° Operación</Text>
                                        <Text style={[styles.subTh, { width: 210 }]}>Lote / Ubicación</Text>
                                        <Text style={[styles.subTh, { width: 190 }]}>Concepto</Text>
                                        <Text style={[styles.subTh, { width: 130, textAlign: 'center' }]}>Método</Text>
                                        <Text style={[styles.subTh, { width: 120, textAlign: 'right' }]}>Monto</Text>
                                      </View>
                                      {cli.pagos.map((pgo, pIdx) => (
                                        <View key={pgo.id || pIdx} style={[styles.subTableRow, pIdx % 2 === 1 && styles.subTableRowAlt]}>
                                          <Text style={[styles.subTd, { width: 35, textAlign: 'center' }]}>{pIdx + 1}</Text>
                                          <Text style={[styles.subTd, { width: 95, textAlign: 'center', fontWeight: '700', color: (tokens.texto || '#26302B') }]}>{pgo.fecha}</Text>
                                          <Text style={[styles.subTd, { width: 125, fontWeight: '700', color: (tokens.texto || '#26302B'), fontFamily: Platform.OS === 'web' ? 'monospace' : undefined }]}>
                                            {pgo.nroOperacion}
                                          </Text>
                                          <Text style={[styles.subTd, { width: 210, fontWeight: '600' }]}>{pgo.loteTexto}</Text>
                                          <Text style={[styles.subTd, { width: 190, color: (tokens.texto || '#26302B'), fontWeight: '600' }]}>{pgo.concepto}</Text>
                                          <View style={[styles.tdCell, { width: 130, alignItems: 'center' }]}>
                                            <Text style={{ backgroundColor: (tokens.superficie || '#FFFFFF'), color: (tokens.texto || '#26302B'), paddingHorizontal: 8, paddingVertical: 2, borderRadius: 3, fontWeight: '700', fontSize: 11 }}>
                                              {pgo.metodoPago}
                                            </Text>
                                          </View>
                                          <Text style={[styles.subTd, { width: 120, textAlign: 'right', fontWeight: '700', color: (tokens.texto || '#26302B') }]}>
                                            {formatearMoneda(pgo.monto)}
                                          </Text>
                                        </View>
                                      ))}
                                    </View>
                                  </View>
                                ))}
                              </View>
                            </View>
                          ))}
                        </ScrollView>
                      )}
                      
                    </>
                  )}
                </>
              )}

              {/* TAB 6: PRÉSTAMOS */}
              {activeTab === 'prestamos' && (
                <>
                  {modoReporte === 'general' ? (
                    <>
                      <View style={[styles.tableHeaderRow, { backgroundColor: tokens.superficieSuave || (tokens.superficie || '#FFFFFF') }]}>
                        <Text style={[styles.th, { width: 50, textAlign: 'center', color: tokens.texto }]}>#</Text>
                        <Text style={[styles.th, { width: 100, textAlign: 'center', color: tokens.texto }]}>Fecha</Text>
                        <Text style={[styles.th, { width: 220, color: tokens.texto }]}>Concepto / Detalle</Text>
                        <Text style={[styles.th, { width: 130, color: tokens.texto }]}>Método</Text>
                        <Text style={[styles.th, { width: 140, color: tokens.texto }]}>N° Operación / Cheque</Text>
                        <Text style={[styles.th, { width: 140, textAlign: 'right', color: tokens.texto }]}>Monto Otorgado</Text>
                        <Text style={[styles.th, { width: 130, textAlign: 'right', color: tokens.texto }]}>Total Abonado</Text>
                        <Text style={[styles.th, { width: 130, textAlign: 'right', color: tokens.texto }]}>Saldo Restante</Text>
                        <Text style={[styles.th, { width: 100, textAlign: 'center', color: tokens.texto }]}>Estado</Text>
                      </View>
                      {prestamosFiltrados.length === 0 ? (
                        <View style={styles.emptyRow}><Text style={styles.emptyText}>No hay préstamos con los filtros aplicados.</Text></View>
                      ) : (
                        <ScrollView
                          style={{ maxHeight: altoFilas }}
                          nestedScrollEnabled={true}
                          showsVerticalScrollIndicator={true}
                        >
                          {prestamosFiltrados.map((p, idx) => (
                            <View key={`pres-row-${p.id || idx}`} style={[styles.tableRow, idx % 2 === 1 && styles.tableRowAlt]}>
                              <Text style={[styles.td, { width: 50, textAlign: 'center' }]}>{idx + 1}</Text>
                              <Text style={[styles.td, { width: 100, textAlign: 'center' }]}>{p.fecha || '-'}</Text>
                              <Text style={[styles.td, { width: 220, fontWeight: '700' }]}>{p.concepto || '-'}</Text>
                              <Text style={[styles.td, { width: 130 }]}>{p.metodoPago || (p.esEfectivo ? 'Efectivo' : p.esTransferencia ? 'Transferencia' : p.esCheque ? 'Cheque' : '-')}</Text>
                              <Text style={[styles.td, { width: 140 }]}>{p.numeroOperacion || p.numeroCheque || '-'}</Text>
                              <Text style={[styles.td, { width: 140, textAlign: 'right', fontWeight: '700' }]}>{formatearMoneda(Number(p.monto) || 0)}</Text>
                              <Text style={[styles.td, { width: 130, textAlign: 'right' }]}>{formatearMoneda(Number(p.totalAbonado) || 0)}</Text>
                              <Text style={[styles.td, { width: 130, textAlign: 'right' }]}>{formatearMoneda(p.saldoPendiente != null ? p.saldoPendiente : (Number(p.monto) || 0) - (Number(p.totalAbonado) || 0))}</Text>
                              <Text style={[styles.td, { width: 100, textAlign: 'center' }]}>{p.cancelado ? 'Cancelado' : 'Activo'}</Text>
                            </View>
                          ))}
                        </ScrollView>
                      )}
                      
                    </>
                  ) : (
                    <>
                      <View style={[styles.tableHeaderRow, { backgroundColor: tokens.superficieSuave || (tokens.superficie || '#FFFFFF') }]}>
                        <Text style={[styles.th, { width: 50, textAlign: 'center', color: tokens.texto }]}>#</Text>
                        <Text style={[styles.th, { width: 100, textAlign: 'center', color: tokens.texto }]}>Fecha</Text>
                        <Text style={[styles.th, { width: 220, color: tokens.texto }]}>Concepto / Detalle</Text>
                        <Text style={[styles.th, { width: 130, textAlign: 'center', color: tokens.texto }]}>Método</Text>
                        <Text style={[styles.th, { width: 140, color: tokens.texto }]}>N° Operación / Cheque</Text>
                        <Text style={[styles.th, { width: 140, textAlign: 'right', color: tokens.texto }]}>Monto Otorgado</Text>
                        <Text style={[styles.th, { width: 130, textAlign: 'right', color: tokens.texto }]}>Total Abonado</Text>
                        <Text style={[styles.th, { width: 130, textAlign: 'right', color: tokens.texto }]}>Saldo Restante</Text>
                        <Text style={[styles.th, { width: 100, textAlign: 'center', color: tokens.texto }]}>Estado</Text>
                      </View>
                      {prestamosFiltrados.length === 0 ? (
                        <View style={styles.emptyRow}><Text style={styles.emptyText}>No hay préstamos con los filtros aplicados.</Text></View>
                      ) : (
                        <ScrollView
                          style={{ maxHeight: altoFilas }}
                          nestedScrollEnabled={true}
                          showsVerticalScrollIndicator={true}
                        >
                          {prestamosFiltrados.map((p, idx) => (
                            <View key={`pres-row-${p.id || idx}`} style={[styles.tableRow, idx % 2 === 1 && styles.tableRowAlt]}>
                              <Text style={[styles.td, { width: 50, textAlign: 'center', color: (tokens.texto || '#26302B') }]}>{idx + 1}</Text>
                              <Text style={[styles.td, { width: 100, textAlign: 'center', fontWeight: '600' }]}>{p.fecha || '-'}</Text>
                              <Text style={[styles.td, { width: 220, fontWeight: '700', color: tokens.primario || (tokens.texto || '#26302B') }]}>{p.concepto || '-'}</Text>
                              <View style={[styles.tdCell, { width: 130, alignItems: 'center' }]}>
                                <Text style={{ backgroundColor: tokens.primarioSuave || (tokens.superficie || '#FFFFFF'), color: tokens.primario || (tokens.texto || '#26302B'), paddingHorizontal: 8, paddingVertical: 2, borderRadius: 3, fontWeight: '700', fontSize: 11 }}>
                                  {p.metodoPago || (p.esEfectivo ? 'Efectivo' : p.esTransferencia ? 'Transferencia' : p.esCheque ? 'Cheque' : '-')}
                                </Text>
                              </View>
                              <Text style={[styles.td, { width: 140, fontFamily: Platform.OS === 'web' ? 'monospace' : undefined }]}>
                                {p.numeroOperacion || p.numeroCheque || '-'}
                              </Text>
                              <Text style={[styles.td, { width: 140, textAlign: 'right', fontWeight: '700', color: (tokens.texto || '#26302B') }]}>
                                {formatearMoneda(p.monto)}
                              </Text>
                              <Text style={[styles.td, { width: 130, textAlign: 'right', fontWeight: '700', color: tokens.primario || (tokens.texto || '#26302B') }]}>
                                {formatearMoneda(p.totalAbonado || 0)}
                              </Text>
                              <Text style={[styles.td, { width: 130, textAlign: 'right', fontWeight: '700', color: (tokens.texto || '#26302B') }]}>
                                {formatearMoneda(p.saldoPendiente != null ? p.saldoPendiente : (Number(p.monto) || 0) - (Number(p.totalAbonado) || 0))}
                              </Text>
                              <View style={[styles.tdCell, { width: 100, alignItems: 'center' }]}>
                                <Text style={{
                                  backgroundColor: p.cancelado ? (tokens.superficie || '#FFFFFF') : (tokens.superficie || '#FFFFFF'),
                                  color: p.cancelado ? (tokens.texto || '#26302B') : (tokens.texto || '#26302B'),
                                  paddingHorizontal: 8,
                                  paddingVertical: 2,
                                  borderRadius: 4,
                                  fontWeight: '700',
                                  fontSize: 11
                                }}>
                                  {p.cancelado ? 'Cancelado' : 'Activo'}
                                </Text>
                              </View>
                            </View>
                          ))}
                        </ScrollView>
                      )}
                      
                    </>
                  )}
                </>
              )}
            </View>
          </ScrollView>
        </View>
      </View>

      <AppModal legacyContent visible={fechaEditando !== null} transparent animationType="fade" onRequestClose={() => setFechaEditando(null)}>
        <View style={[styles.modalOverlay, { padding: isSmallMobile ? 12 : 24 }]}><View style={[styles.modalCard, { maxWidth: 400 }]}>
          <View style={styles.modalHeader}><Text style={styles.modalHeaderTitle}>{fechaEditando === 'desde' ? 'Fecha inicial' : 'Fecha final'}</Text><TouchableOpacity accessibilityLabel="Cerrar calendario" style={styles.modalCloseBtn} onPress={() => setFechaEditando(null)}><X size={20} color={tokens.texto} /></TouchableOpacity></View>
          <ScrollView style={{ maxHeight: Math.max(100, windowHeight - 200) }}>
            <View style={styles.calendarNav}>
              <TouchableOpacity accessibilityLabel="Año anterior" style={styles.calendarArrow} onPress={() => setMesCalendario(new Date(mesCalendario.getFullYear() - 1, mesCalendario.getMonth(), 1))}><Text style={styles.commandText}>«</Text></TouchableOpacity>
              <TouchableOpacity accessibilityLabel="Mes anterior" style={styles.calendarArrow} onPress={() => setMesCalendario(new Date(mesCalendario.getFullYear(), mesCalendario.getMonth() - 1, 1))}><Text style={styles.commandText}>‹</Text></TouchableOpacity>
              <Text style={[styles.fieldLabel, { flex: 1, textAlign: 'center' }]}>{mesCalendario.toLocaleDateString('es-PE', { month: 'long', year: 'numeric' })}</Text>
              <TouchableOpacity accessibilityLabel="Mes siguiente" style={styles.calendarArrow} onPress={() => setMesCalendario(new Date(mesCalendario.getFullYear(), mesCalendario.getMonth() + 1, 1))}><Text style={styles.commandText}>›</Text></TouchableOpacity>
              <TouchableOpacity accessibilityLabel="Año siguiente" style={styles.calendarArrow} onPress={() => setMesCalendario(new Date(mesCalendario.getFullYear() + 1, mesCalendario.getMonth(), 1))}><Text style={styles.commandText}>»</Text></TouchableOpacity>
            </View>
            <View style={styles.calendarGrid}>
              {['L', 'M', 'X', 'J', 'V', 'S', 'D'].map(day => <View key={day} style={styles.calendarDay}><Text style={styles.fieldLabel}>{day}</Text></View>)}
              {Array.from({ length: 42 }, (_, index) => {
                const day = index - ((mesCalendario.getDay() + 6) % 7) + 1;
                const date = new Date(mesCalendario.getFullYear(), mesCalendario.getMonth(), day);
                const inMonth = date.getMonth() === mesCalendario.getMonth();
                const value = fechaTexto(date);
                const selected = value === (fechaEditando === 'desde' ? fechaDesde : fechaHasta);
                return <TouchableOpacity key={index} accessibilityLabel={value} accessibilityState={{ selected, disabled: !inMonth }} disabled={!inMonth} style={[styles.calendarDay, selected && styles.choiceActive]} onPress={() => { if (fechaEditando === 'desde') setFechaDesde(value); else setFechaHasta(value); setFechaEditando(null); }}><Text style={[styles.choiceText, !inMonth && { opacity: 0.25 }, selected && styles.choiceTextActive]}>{date.getDate()}</Text></TouchableOpacity>;
              })}
            </View>
          </ScrollView>
          <View style={styles.modalFooter}>
            <TouchableOpacity style={styles.commandButton} onPress={() => { if (fechaEditando === 'desde') setFechaDesde(''); else setFechaHasta(''); setFechaEditando(null); }}><Text style={styles.commandText}>Quitar fecha</Text></TouchableOpacity>
            <TouchableOpacity style={styles.commandButton} onPress={() => { const today = new Date(); setMesCalendario(new Date(today.getFullYear(), today.getMonth(), 1)); }}><Text style={styles.commandText}>Ir a hoy</Text></TouchableOpacity>
          </View>
        </View></View>
      </AppModal>
      {/* Formularios acotados; cabecera y cierre siempre visibles. */}
      <AppModal legacyContent visible={mostrarFiltros && !fechaEditando && !modalProyectoVisible && !modalManzanaVisible && !modalLoteVisible && !modalClienteVisible && !modalAsesorVisible}
        transparent animationType="fade" onRequestClose={() => setMostrarFiltros(false)}>
        <View style={[styles.modalOverlay, { padding: isSmallMobile ? 12 : 24 }]}>
          <View style={[styles.modalCard, { maxWidth: 860 }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalHeaderTitle}>Buscar y filtrar</Text>
              <TouchableOpacity accessibilityLabel="Cerrar filtros" style={styles.modalCloseBtn} onPress={() => setMostrarFiltros(false)}><X size={20} color={tokens.texto || '#26302B'} /></TouchableOpacity>
            </View>
            <View style={[styles.choiceRow, { marginBottom: 12 }]}>
              {(['buscar', ...(['lotes', 'pagos', 'comisiones'].includes(activeTab) ? ['ubicacion', 'periodo'] : [])] as Array<'buscar' | 'ubicacion' | 'periodo'>).map(section => (
                <TouchableOpacity key={section} accessibilityRole="tab" accessibilityState={{ selected: seccionFiltros === section }} style={[styles.choice, seccionFiltros === section && styles.choiceActive]} onPress={() => setSeccionFiltros(section)}><Text style={[styles.choiceText, seccionFiltros === section && styles.choiceTextActive]}>{section === 'buscar' ? 'Búsqueda' : section === 'ubicacion' ? 'Ubicación' : 'Fechas'}</Text></TouchableOpacity>
              ))}
            </View>
            <ScrollView nestedScrollEnabled keyboardShouldPersistTaps="handled" style={{ maxHeight: altoFormulario }}>
              <View style={styles.filterFields}>
                {seccionFiltros === 'buscar' && <>
                  <View style={styles.fieldRow}>
                    <Text style={styles.fieldLabel}>Buscar en {activeTab}</Text>
                    <View style={styles.fieldControl}>
                      <Search size={16} color={tokens.textoSuave} />
                      <TextInput accessibilityLabel="Buscar registros" placeholder="Nombre, documento o referencia" placeholderTextColor={tokens.textoSuave}
                        style={styles.fieldInput} value={busquedaGeneral} onChangeText={setBusquedaGeneral} />
                      {!!busquedaGeneral && <TouchableOpacity accessibilityLabel="Borrar búsqueda" onPress={() => setBusquedaGeneral('')}><X size={16} color={tokens.textoSuave} /></TouchableOpacity>}
                    </View>
                  </View>
                  {activeTab === 'lotes' && <>
                    {renderSelector('Cliente', clienteSeleccionado?.nombre || clienteSeleccionado?.name || 'Todos los clientes', () => { setSearchClienteModal(''); setModalClienteVisible(true); })}
                    {renderSelector('Asesor', asesorSeleccionado?.nombre || asesorSeleccionado?.name || 'Todos los asesores', () => { setSearchAsesorModal(''); setModalAsesorVisible(true); })}
                  </>}
                  {activeTab !== 'pagos' && <View style={styles.fieldRow}>
                    <Text style={styles.fieldLabel}>Estado</Text>
                    <ScrollView horizontal showsHorizontalScrollIndicator keyboardShouldPersistTaps="handled" style={{ flexGrow: 0 }}>
                      <View style={styles.choiceRow}>{['', ...estadosDisponibles].map(value => (
                        <TouchableOpacity key={value} accessibilityRole="button" accessibilityState={{ selected: selectedEstado === value }} style={[styles.choice, selectedEstado === value && styles.choiceActive]} onPress={() => setSelectedEstado(value)}>
                          <Text style={[styles.choiceText, selectedEstado === value && styles.choiceTextActive]}>{value || 'Todos'}</Text>
                        </TouchableOpacity>
                      ))}</View>
                    </ScrollView>
                  </View>}
                  {activeTab === 'pagos' && <View style={styles.fieldRow}>
                    <Text style={styles.fieldLabel}>Método de pago</Text>
                    <ScrollView horizontal style={{ flexGrow: 0 }}><View style={styles.choiceRow}>{['', ...metodosPagoDisponibles].map(value => (
                      <TouchableOpacity key={value} style={[styles.choice, filtroMetodoPago === value && styles.choiceActive]} onPress={() => setFiltroMetodoPago(value)}><Text style={[styles.choiceText, filtroMetodoPago === value && styles.choiceTextActive]}>{value || 'Todos'}</Text></TouchableOpacity>
                    ))}</View></ScrollView>
                  </View>}
                  {activeTab === 'comisiones' && <View style={styles.fieldRow}>
                    <Text style={styles.fieldLabel}>Modalidad</Text>
                    <View style={styles.choiceRow}>{(['consolidado', 'detallado'] as const).map(value => (
                      <TouchableOpacity key={value} style={[styles.choice, tipoResultadoComision === value && styles.choiceActive]} onPress={() => { setTipoResultadoComision(value); setModoReporte(value === 'consolidado' ? 'general' : 'detallado'); }}><Text style={[styles.choiceText, tipoResultadoComision === value && styles.choiceTextActive]}>{value === 'consolidado' ? 'Lista completa' : 'Por venta / lote'}</Text></TouchableOpacity>
                    ))}</View>
                  </View>}
                  {activeTab === 'comisiones' && onNavigate && <TouchableOpacity style={styles.fieldControl} onPress={() => { setMostrarFiltros(false); onNavigate(SCREENS.PLANILLA_COMISION, { openNuevo: true }); }}><UserCheck size={16} color={tokens.texto} /><Text style={styles.commandText}>Registrar comisión del vendedor</Text></TouchableOpacity>}
                </>}
                {seccionFiltros === 'ubicacion' && <>
                  {renderSelector('Proyecto', proyectoSeleccionado?.titulo || proyectoSeleccionado?.title || 'Todos los proyectos', () => { setSearchProyectoModal(''); setModalProyectoVisible(true); })}
                  {activeTab === 'lotes' && <>
                    {renderSelector('Manzana', manzanaSeleccionada?.nombre || manzanaSeleccionada?.name || 'Todas las manzanas', () => { setSearchManzanaModal(''); setModalManzanaVisible(true); }, !selectedProyectoId)}
                    {renderSelector('Lote', selectedLoteNumero || 'Todos los lotes', () => { setSearchLoteModal(''); setModalLoteVisible(true); }, !selectedManzanaId)}
                  </>}
                </>}
                {seccionFiltros === 'periodo' && <>
                  {renderSelector('Desde', fechaDesde || 'Sin fecha inicial', () => abrirCalendario('desde'), false, true)}
                  {renderSelector('Hasta', fechaHasta || 'Sin fecha final', () => abrirCalendario('hasta'), false, true)}
                  <View style={styles.fieldRow}><Text style={styles.fieldLabel}>Períodos rápidos</Text><View style={styles.choiceRow}>
                    {['Todo', 'Hoy', '7 días', 'Este mes'].map((label, index) => <TouchableOpacity key={label} style={styles.choice} onPress={() => aplicarPeriodo(index)}><Text style={styles.choiceText}>{label}</Text></TouchableOpacity>)}
                  </View></View>
                </>}
              </View>


            </ScrollView>
            <View style={styles.modalFooter}>
              <TouchableOpacity accessibilityLabel="Limpiar todos los filtros" style={styles.commandButton} onPress={() => { handleLimpiarFiltrosLotes(); setFiltroMetodoPago(''); }}><Text style={styles.commandText}>Limpiar filtros</Text></TouchableOpacity>
              <TouchableOpacity style={[styles.commandButton, styles.commandPrimary]} onPress={() => setMostrarFiltros(false)}><Text style={[styles.commandText, { color: '#FFFFFF' }]}>Ver resultados</Text></TouchableOpacity>
            </View>
          </View>
        </View>
      </AppModal>
      <AppModal legacyContent visible={modalTiposReporte} transparent animationType="fade" onRequestClose={() => setModalTiposReporte(false)}>
        <View style={[styles.modalOverlay, { padding: isSmallMobile ? 12 : 24 }]}>
          <View style={[styles.modalCard, { maxWidth: 480 }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalHeaderTitle}>Seleccionar reporte</Text>
              <TouchableOpacity accessibilityRole="button" accessibilityLabel="Cerrar tipos de reporte" style={styles.modalCloseBtn} onPress={() => setModalTiposReporte(false)}><X size={20} color={tokens.texto} /></TouchableOpacity>
            </View>
            <ScrollView nestedScrollEnabled keyboardShouldPersistTaps="handled" style={{ maxHeight: Math.max(56, Math.min(4 * 56, windowHeight - 200)) }}>
              {tiposReporte.map(item => {
                const selected = item.key === activeTab;
                const Icon = item.IconComp;
                return <TouchableOpacity key={item.key} accessibilityRole="button" accessibilityState={{ selected }} style={[styles.reportTypeOption, selected && { borderColor: tokens.primario }]} onPress={() => { setActiveTab(item.key); setSelectedEstado(''); setSeccionFiltros('buscar'); setModalTiposReporte(false); }}>
                  <Icon size={18} color={tokens.texto} />
                  <Text style={[styles.commandText, { flex: 1 }]}>{item.label}</Text>
                  <Text style={styles.modalFooterCount}>{item.count}</Text>
                  {selected && <Check size={17} color={tokens.texto} />}
                </TouchableOpacity>;
              })}
            </ScrollView>
          </View>
        </View>
      </AppModal>

      {/* ======================================================== */}
      {/* MODAL PARA SELECCIONAR PROYECTO                          */}
      {/* ======================================================== */}
      <AppModal legacyContent
        visible={modalProyectoVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setModalProyectoVisible(false)}
      >
        <View style={[styles.modalOverlay, { padding: isSmallMobile ? 12 : 24 }]}>
          <View style={[styles.modalCard, { maxWidth: 540 }]}>
            <View style={styles.modalHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <View style={[styles.modalHeaderIconBox, { backgroundColor: tokens.primario }]}>
                  <Building2 size={20} color={'#FFFFFF'} />
                </View>
                <View>
                  <Text style={styles.modalHeaderTitle}>Seleccionar Proyecto</Text>
                  <Text style={styles.modalHeaderSub}>Elija el proyecto para filtrar lotes y manzanas</Text>
                </View>
              </View>
              <TouchableOpacity
                style={styles.modalCloseBtn}
                onPress={() => setModalProyectoVisible(false)}
              >
                <X size={20} color={tokens.texto} />
              </TouchableOpacity>
            </View>

            {/* Buscador dentro del modal */}
            <View style={styles.modalSearchBar}>
              <Search size={16} color={(tokens.texto || '#26302B')} />
              <TextInput
                style={styles.modalSearchInput}
                placeholder="Buscar proyecto..."
                value={searchProyectoModal}
                onChangeText={setSearchProyectoModal}
              />
              {searchProyectoModal.length > 0 && (
                <TouchableOpacity onPress={() => setSearchProyectoModal('')}>
                  <X size={15} color={(tokens.texto || '#26302B')} />
                </TouchableOpacity>
              )}
            </View>

            <ScrollView style={[styles.modalListScroll, { maxHeight: Math.max(72, Math.min(4 * 72, windowHeight - 260)) }]} nestedScrollEnabled keyboardShouldPersistTaps="handled">
              {/* Opción Todos los Proyectos */}
              <TouchableOpacity
                style={[styles.pickerItemCard, selectedProyectoId === '' && styles.pickerItemCardSelected]}
                onPress={() => {
                  setSelectedProyectoId('');
                  setSelectedManzanaId('');
                  setSelectedLoteNumero('');
                  setModalProyectoVisible(false);
                }}
              >
                <View style={[styles.modalItemIconBox, { backgroundColor: (tokens.superficie || '#FFFFFF') }]}>
                  <Building2 size={20} color={selectedProyectoId === '' ? (tokens.texto || '#26302B') : (tokens.texto || '#26302B')} />
                </View>
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <Text style={[styles.pickerItemTitle, selectedProyectoId === '' && { color: (tokens.texto || '#26302B'), fontWeight: '700' }]}>
                    Todos los Proyectos
                  </Text>
                  <Text style={styles.pickerItemSub}>Mostrar lotes de todos los proyectos inmobiliarios</Text>
                </View>
                {selectedProyectoId === '' && (
                  <View style={[styles.checkPill, { backgroundColor: tokens.primario }]}>
                    <Check size={14} color={'#FFFFFF'} />
                  </View>
                )}
              </TouchableOpacity>

              {proyectos
                .filter(p => {
                  if (!searchProyectoModal.trim()) return true;
                  const q = searchProyectoModal.toLowerCase().trim();
                  const t = (p.titulo || p.title || '').toLowerCase();
                  const u = (p.ubicacion || p.location || '').toLowerCase();
                  return t.includes(q) || u.includes(q);
                })
                .sort((a, b) =>
                  (a.titulo || a.title || '').trim().localeCompare((b.titulo || b.title || '').trim(), 'es', { sensitivity: 'base', numeric: true })
                )
                .map((p) => {
                  const isSelected = p.id === selectedProyectoId;
                  return (
                    <TouchableOpacity
                      key={p.id}
                      style={[styles.pickerItemCard, isSelected && styles.pickerItemCardSelected]}
                      onPress={() => {
                        setSelectedProyectoId(p.id);
                        setSelectedManzanaId('');
                        setSelectedLoteNumero('');
                        setModalProyectoVisible(false);
                      }}
                    >
                      <View style={[styles.modalItemIconBox, isSelected && { backgroundColor: (tokens.superficie || '#FFFFFF') }]}>
                        <Building2 size={20} color={isSelected ? (tokens.texto || '#26302B') : (tokens.texto || '#26302B')} />
                      </View>
                      <View style={{ flex: 1, marginLeft: 12 }}>
                        <Text style={[styles.pickerItemTitle, isSelected && { color: (tokens.texto || '#26302B'), fontWeight: '700' }]}>
                          {p.titulo || p.title}
                        </Text>
                        <Text style={styles.pickerItemSub}>
                          {p.ubicacion || p.location || 'Proyecto inmobiliario'}
                        </Text>
                      </View>
                      {isSelected && (
                        <View style={[styles.checkPill, { backgroundColor: tokens.primario }]}>
                          <Check size={14} color={'#FFFFFF'} />
                        </View>
                      )}
                    </TouchableOpacity>
                  );
                })}
            </ScrollView>

            <View style={styles.modalFooter}>
              <Text style={styles.modalFooterCount}>{proyectos.length} proyectos registrados</Text>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={() => setModalProyectoVisible(false)}
              >
                <Text style={styles.modalCancelBtnText}>Cerrar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </AppModal>

      {/* ======================================================== */}
      {/* MODAL PARA SELECCIONAR MANZANA                           */}
      {/* ======================================================== */}
      <AppModal legacyContent
        visible={modalManzanaVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setModalManzanaVisible(false)}
      >
        <View style={[styles.modalOverlay, { padding: isSmallMobile ? 12 : 24 }]}>
          <View style={[styles.modalCard, { maxWidth: 520 }]}>
            <View style={styles.modalHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <View style={[styles.modalHeaderIconBox, { backgroundColor: tokens.primario }]}>
                  <Layers size={20} color={'#FFFFFF'} />
                </View>
                <View>
                  <Text style={styles.modalHeaderTitle}>Seleccionar Manzana</Text>
                  <Text style={styles.modalHeaderSub}>
                    {proyectoSeleccionado ? (proyectoSeleccionado.titulo || proyectoSeleccionado.title) : 'Todas las manzanas'}
                  </Text>
                </View>
              </View>
              <TouchableOpacity
                style={styles.modalCloseBtn}
                onPress={() => setModalManzanaVisible(false)}
              >
                <X size={20} color={tokens.texto} />
              </TouchableOpacity>
            </View>

            {/* Buscador dentro del modal */}
            <View style={styles.modalSearchBar}>
              <Search size={16} color={(tokens.texto || '#26302B')} />
              <TextInput
                style={styles.modalSearchInput}
                placeholder="Buscar manzana..."
                value={searchManzanaModal}
                onChangeText={setSearchManzanaModal}
              />
              {searchManzanaModal.length > 0 && (
                <TouchableOpacity onPress={() => setSearchManzanaModal('')}>
                  <X size={15} color={(tokens.texto || '#26302B')} />
                </TouchableOpacity>
              )}
            </View>

            <ScrollView style={[styles.modalListScroll, { maxHeight: Math.max(72, Math.min(4 * 72, windowHeight - 260)) }]} nestedScrollEnabled keyboardShouldPersistTaps="handled">
              {/* Opción Todas las Manzanas */}
              <TouchableOpacity
                style={[styles.pickerItemCard, selectedManzanaId === '' && styles.pickerItemCardSelected]}
                onPress={() => {
                  setSelectedManzanaId('');
                  setSelectedLoteNumero('');
                  setModalManzanaVisible(false);
                }}
              >
                <View style={[styles.modalItemIconBox, { backgroundColor: (tokens.superficie || '#FFFFFF') }]}>
                  <Layers size={20} color={selectedManzanaId === '' ? (tokens.texto || '#26302B') : (tokens.texto || '#26302B')} />
                </View>
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <Text style={[styles.pickerItemTitle, selectedManzanaId === '' && { color: (tokens.texto || '#26302B'), fontWeight: '700' }]}>
                    Todas las Manzanas
                  </Text>
                  <Text style={styles.pickerItemSub}>Mostrar lotes de todas las manzanas del proyecto</Text>
                </View>
                {selectedManzanaId === '' && (
                  <View style={[styles.checkPill, { backgroundColor: tokens.primario }]}>
                    <Check size={14} color={'#FFFFFF'} />
                  </View>
                )}
              </TouchableOpacity>

              {manzanas
                .filter(m => {
                  if (!searchManzanaModal.trim()) return true;
                  const q = searchManzanaModal.toLowerCase().trim();
                  return (m.nombre || m.name || '').toLowerCase().includes(q);
                })
                .sort((a, b) => (a.nombre || a.name || '').localeCompare(b.nombre || b.name || '', 'es', { numeric: true, sensitivity: 'base' }))
                .map((m) => {
                  const isSelected = m.id === selectedManzanaId;
                  return (
                    <TouchableOpacity
                      key={m.id}
                      style={[styles.pickerItemCard, isSelected && styles.pickerItemCardSelected]}
                      onPress={() => {
                        setSelectedManzanaId(m.id);
                        setSelectedLoteNumero('');
                        setModalManzanaVisible(false);
                      }}
                    >
                      <View style={[styles.modalItemIconBox, isSelected && { backgroundColor: (tokens.superficie || '#FFFFFF') }]}>
                        <Layers size={20} color={isSelected ? (tokens.texto || '#26302B') : (tokens.texto || '#26302B')} />
                      </View>
                      <View style={{ flex: 1, marginLeft: 12 }}>
                        <Text style={[styles.pickerItemTitle, isSelected && { color: (tokens.texto || '#26302B'), fontWeight: '700' }]}>
                          {m.nombre || m.name}
                        </Text>
                        <Text style={styles.pickerItemSub}>
                          {m.lotesDisponibles !== undefined && m.lotesDisponibles !== null ? `${m.lotesDisponibles} disponibles` : ''} {m.totalLotes ? `• ${m.totalLotes} lotes en total` : ''}
                        </Text>
                      </View>
                      {isSelected && (
                        <View style={[styles.checkPill, { backgroundColor: tokens.primario }]}>
                          <Check size={14} color={'#FFFFFF'} />
                        </View>
                      )}
                    </TouchableOpacity>
                  );
                })}
            </ScrollView>

            <View style={styles.modalFooter}>
              <Text style={styles.modalFooterCount}>{manzanas.length} manzanas encontradas</Text>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={() => setModalManzanaVisible(false)}
              >
                <Text style={styles.modalCancelBtnText}>Cerrar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </AppModal>

      {/* ======================================================== */}
      {/* MODAL PARA SELECCIONAR LOTE                              */}
      {/* ======================================================== */}
      <AppModal legacyContent
        visible={modalLoteVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setModalLoteVisible(false)}
      >
        <View style={[styles.modalOverlay, { padding: isSmallMobile ? 12 : 24 }]}>
          <View style={[styles.modalCard, { maxWidth: 580 }]}>
            <View style={styles.modalHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <View style={[styles.modalHeaderIconBox, { backgroundColor: tokens.primario }]}>
                  <Grid size={20} color={'#FFFFFF'} />
                </View>
                <View>
                  <Text style={styles.modalHeaderTitle}>Seleccionar Lote</Text>
                  <Text style={styles.modalHeaderSub}>
                    {manzanaSeleccionada ? `Lotes de ${manzanaSeleccionada.nombre || manzanaSeleccionada.name}` : (proyectoSeleccionado ? `Lotes en ${proyectoSeleccionado.titulo || proyectoSeleccionado.title}` : 'Lotes disponibles')}
                  </Text>
                </View>
              </View>
              <TouchableOpacity
                style={styles.modalCloseBtn}
                onPress={() => setModalLoteVisible(false)}
              >
                <X size={20} color={tokens.texto} />
              </TouchableOpacity>
            </View>

            {/* Buscador dentro del modal */}
            <View style={styles.modalSearchBar}>
              <Search size={16} color={(tokens.texto || '#26302B')} />
              <TextInput
                style={styles.modalSearchInput}
                placeholder="Buscar lote (ej: A-01, 15)..."
                value={searchLoteModal}
                onChangeText={setSearchLoteModal}
              />
              {searchLoteModal.length > 0 && (
                <TouchableOpacity onPress={() => setSearchLoteModal('')}>
                  <X size={15} color={(tokens.texto || '#26302B')} />
                </TouchableOpacity>
              )}
            </View>

            <ScrollView style={[styles.modalListScroll, { maxHeight: Math.max(72, Math.min(4 * 72, windowHeight - 260)) }]} nestedScrollEnabled keyboardShouldPersistTaps="handled">
              {/* Opción Todos los Lotes */}
              <TouchableOpacity
                style={[styles.pickerItemCard, selectedLoteNumero === '' && styles.pickerItemCardSelected]}
                onPress={() => {
                  setSelectedLoteNumero('');
                  setModalLoteVisible(false);
                }}
              >
                <View style={[styles.modalItemIconBox, { backgroundColor: (tokens.superficie || '#FFFFFF') }]}>
                  <Grid size={20} color={selectedLoteNumero === '' ? (tokens.texto || '#26302B') : (tokens.texto || '#26302B')} />
                </View>
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <Text style={[styles.pickerItemTitle, selectedLoteNumero === '' && { color: (tokens.texto || '#26302B'), fontWeight: '700' }]}>
                    Todos los Lotes
                  </Text>
                  <Text style={styles.pickerItemSub}>Mostrar todos los lotes sin filtrar por lote específico</Text>
                </View>
                {selectedLoteNumero === '' && (
                  <View style={[styles.checkPill, { backgroundColor: tokens.primario }]}>
                    <Check size={14} color={'#FFFFFF'} />
                  </View>
                )}
              </TouchableOpacity>

              {lotesDeManzana
                .filter(lt => {
                  if (!searchLoteModal.trim()) return true;
                  const q = searchLoteModal.toLowerCase().trim().replace(/^lote\s+/i, '');
                  const num = (lt.numeroLote || (lt as any).loteNumero || '').toLowerCase().replace(/^lote\s+/i, '');
                  const est = (lt.estado || '').toLowerCase();
                  return num.includes(q) || est.includes(q);
                })
                .sort((a, b) => {
                  const numA = (a.numeroLote || (a as any).loteNumero || '').trim();
                  const numB = (b.numeroLote || (b as any).loteNumero || '').trim();
                  return numA.localeCompare(numB, 'es', { numeric: true, sensitivity: 'base' });
                })
                .map((lt) => {
                  const lotNum = lt.numeroLote || (lt as any).loteNumero || '';
                  const isSelected = selectedLoteNumero === lotNum || (selectedLoteNumero && selectedLoteNumero.replace(/^lote\s+/i, '') === lotNum.replace(/^lote\s+/i, ''));
                  const stColor = (lt.estado || '').toLowerCase().includes('vend')
                    ? '#DC2626'
                    : (lt.estado || '').toLowerCase().includes('reser')
                      ? '#D97706'
                      : (lt.estado || '').toLowerCase().includes('financ')
                        ? '#2563EB'
                        : '#15803D';
                  return (
                    <TouchableOpacity
                      key={lt.id || lotNum}
                      style={[styles.pickerItemCard, isSelected && styles.pickerItemCardSelected]}
                      onPress={() => {
                        setSelectedLoteNumero(lotNum);
                        setModalLoteVisible(false);
                      }}
                    >
                      <View style={[styles.modalItemIconBox, isSelected && { backgroundColor: (tokens.superficie || '#FFFFFF') }]}>
                        <Grid size={20} color={isSelected ? (tokens.texto || '#26302B') : (tokens.texto || '#26302B')} />
                      </View>
                      <View style={{ flex: 1, marginLeft: 12 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                          <Text style={[styles.pickerItemTitle, isSelected && { color: (tokens.texto || '#26302B'), fontWeight: '700' }]}>
                            {lotNum.startsWith('Lote') ? lotNum : `Lote ${lotNum}`}
                          </Text>
                          <View style={{ paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, backgroundColor: `${stColor}15` }}>
                            <Text style={{ fontSize: 11, fontWeight: '700', color: stColor }}>
                              {lt.estado || '-'}
                            </Text>
                          </View>
                        </View>
                        <Text style={styles.pickerItemSub}>
                          {lt.area ? `Área: ${lt.area} m²  ` : ''}
                          {lt.precio ? `• S/ ${Number(lt.precio).toLocaleString('es-PE', { minimumFractionDigits: 2 })}` : ''}
                        </Text>
                      </View>
                      {isSelected && (
                        <View style={[styles.checkPill, { backgroundColor: tokens.primario }]}>
                          <Check size={14} color={'#FFFFFF'} />
                        </View>
                      )}
                    </TouchableOpacity>
                  );
                })}
            </ScrollView>

            <View style={styles.modalFooter}>
              <Text style={styles.modalFooterCount}>{lotesDeManzana.length} lotes listados</Text>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={() => setModalLoteVisible(false)}
              >
                <Text style={styles.modalCancelBtnText}>Cerrar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </AppModal>

      {/* ======================================================== */}
      {/* MODAL PARA SELECCIONAR CLIENTE                           */}
      {/* ======================================================== */}
      <AppModal legacyContent
        visible={modalClienteVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setModalClienteVisible(false)}
      >
        <View style={[styles.modalOverlay, { padding: isSmallMobile ? 12 : 24 }]}>
          <View style={[styles.modalCard, { maxWidth: 540 }]}>
            <View style={styles.modalHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <View style={[styles.modalHeaderIconBox, { backgroundColor: tokens.primario }]}>
                  <User size={20} color={'#FFFFFF'} />
                </View>
                <View>
                  <Text style={styles.modalHeaderTitle}>Seleccionar Cliente</Text>
                  <Text style={styles.modalHeaderSub}>Filtre los lotes por comprador asignado</Text>
                </View>
              </View>
              <TouchableOpacity
                style={styles.modalCloseBtn}
                onPress={() => setModalClienteVisible(false)}
              >
                <X size={20} color={tokens.texto} />
              </TouchableOpacity>
            </View>

            {/* Buscador de clientes */}
            <View style={styles.modalSearchBar}>
              <Search size={16} color={(tokens.texto || '#26302B')} />
              <TextInput
                style={styles.modalSearchInput}
                placeholder="Buscar por nombre, DNI o teléfono..."
                value={searchClienteModal}
                onChangeText={setSearchClienteModal}
              />
              {searchClienteModal.length > 0 && (
                <TouchableOpacity onPress={() => setSearchClienteModal('')}>
                  <X size={15} color={(tokens.texto || '#26302B')} />
                </TouchableOpacity>
              )}
            </View>

            {/* Lista de clientes */}
            <ScrollView style={[styles.modalListScroll, { maxHeight: Math.max(72, Math.min(4 * 72, windowHeight - 260)) }]} nestedScrollEnabled keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
              {/* Opción Todos los clientes */}
              <TouchableOpacity
                style={[styles.pickerItemCard, !selectedClienteId && styles.pickerItemCardSelected]}
                onPress={() => {
                  setSelectedClienteId('');
                  setModalClienteVisible(false);
                }}
              >
                <View style={[styles.modalItemIconBox, !selectedClienteId && { backgroundColor: (tokens.superficie || '#FFFFFF') }]}>
                  <User size={20} color={!selectedClienteId ? (tokens.texto || '#26302B') : (tokens.texto || '#26302B')} />
                </View>
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <Text style={[styles.pickerItemTitle, !selectedClienteId && { color: (tokens.texto || '#26302B'), fontWeight: '700' }]}>
                    Todos los Clientes
                  </Text>
                  <Text style={styles.pickerItemSub}>Mostrar lotes de todos los clientes o sin asignar</Text>
                </View>
                {!selectedClienteId && (
                  <View style={[styles.checkPill, { backgroundColor: tokens.primario }]}>
                    <Check size={14} color={'#FFFFFF'} />
                  </View>
                )}
              </TouchableOpacity>

              {clientesData
                .filter((c) => {
                  if (!searchClienteModal.trim()) return true;
                  const q = searchClienteModal.toLowerCase();
                  return (
                    (c.nombre || c.name || '').toLowerCase().includes(q) ||
                    (c.dni || '').toLowerCase().includes(q) ||
                    (c.telefono || c.phone || '').toLowerCase().includes(q) ||
                    (c.email || '').toLowerCase().includes(q)
                  );
                })
                .map((c) => {
                  const isSelected = selectedClienteId === c.id;
                  const cNombre = c.nombre || c.name || 'Sin Nombre';
                  return (
                    <TouchableOpacity
                      key={c.id}
                      style={[styles.pickerItemCard, isSelected && styles.pickerItemCardSelected]}
                      onPress={() => {
                        setSelectedClienteId(c.id);
                        setModalClienteVisible(false);
                      }}
                    >
                      <View style={[styles.modalItemIconBox, isSelected && { backgroundColor: (tokens.superficie || '#FFFFFF') }]}>
                        <User size={20} color={isSelected ? (tokens.texto || '#26302B') : (tokens.texto || '#26302B')} />
                      </View>
                      <View style={{ flex: 1, marginLeft: 12 }}>
                        <Text style={[styles.pickerItemTitle, isSelected && { color: (tokens.texto || '#26302B'), fontWeight: '700' }]}>
                          {cNombre}
                        </Text>
                        <Text style={styles.pickerItemSub}>
                          {c.dni ? `DNI: ${c.dni}` : ''}
                          {c.telefono || c.phone ? ` • Tel: ${c.telefono || c.phone}` : ''}
                          {c.email ? ` • ${c.email}` : ''}
                        </Text>
                      </View>
                      {isSelected && (
                        <View style={[styles.checkPill, { backgroundColor: tokens.primario }]}>
                          <Check size={14} color={'#FFFFFF'} />
                        </View>
                      )}
                    </TouchableOpacity>
                  );
                })}
            </ScrollView>

            <View style={styles.modalFooter}>
              <Text style={styles.modalFooterCount}>{clientesData.length} clientes registrados</Text>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={() => setModalClienteVisible(false)}
              >
                <Text style={styles.modalCancelBtnText}>Cerrar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </AppModal>

      {/* ======================================================== */}
      {/* MODAL PARA SELECCIONAR ASESOR                            */}
      {/* ======================================================== */}
      <AppModal legacyContent
        visible={modalAsesorVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setModalAsesorVisible(false)}
      >
        <View style={[styles.modalOverlay, { padding: isSmallMobile ? 12 : 24 }]}>
          <View style={[styles.modalCard, { maxWidth: 540 }]}>
            <View style={styles.modalHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <View style={[styles.modalHeaderIconBox, { backgroundColor: tokens.primario }]}>
                  <Award size={20} color={'#FFFFFF'} />
                </View>
                <View>
                  <Text style={styles.modalHeaderTitle}>Seleccionar Asesor</Text>
                  <Text style={styles.modalHeaderSub}>Filtre los lotes por asesor comercial asignado</Text>
                </View>
              </View>
              <TouchableOpacity
                style={styles.modalCloseBtn}
                onPress={() => setModalAsesorVisible(false)}
              >
                <X size={20} color={tokens.texto} />
              </TouchableOpacity>
            </View>

            {/* Buscador de asesores */}
            <View style={styles.modalSearchBar}>
              <Search size={16} color={(tokens.texto || '#26302B')} />
              <TextInput
                style={styles.modalSearchInput}
                placeholder="Buscar por nombre, DNI o teléfono..."
                value={searchAsesorModal}
                onChangeText={setSearchAsesorModal}
              />
              {searchAsesorModal.length > 0 && (
                <TouchableOpacity onPress={() => setSearchAsesorModal('')}>
                  <X size={15} color={(tokens.texto || '#26302B')} />
                </TouchableOpacity>
              )}
            </View>

            {/* Lista de asesores */}
            <ScrollView style={[styles.modalListScroll, { maxHeight: Math.max(72, Math.min(4 * 72, windowHeight - 260)) }]} nestedScrollEnabled keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
              {/* Opción Todos los asesores */}
              <TouchableOpacity
                style={[styles.pickerItemCard, !selectedAsesorId && styles.pickerItemCardSelected]}
                onPress={() => {
                  setSelectedAsesorId('');
                  setModalAsesorVisible(false);
                }}
              >
                <View style={[styles.modalItemIconBox, !selectedAsesorId && { backgroundColor: (tokens.superficie || '#FFFFFF') }]}>
                  <Award size={20} color={!selectedAsesorId ? (tokens.texto || '#26302B') : (tokens.texto || '#26302B')} />
                </View>
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <Text style={[styles.pickerItemTitle, !selectedAsesorId && { color: (tokens.texto || '#26302B'), fontWeight: '700' }]}>
                    Todos los Asesores
                  </Text>
                  <Text style={styles.pickerItemSub}>Mostrar lotes de todos los asesores comerciales</Text>
                </View>
                {!selectedAsesorId && (
                  <View style={[styles.checkPill, { backgroundColor: tokens.primario }]}>
                    <Check size={14} color={'#FFFFFF'} />
                  </View>
                )}
              </TouchableOpacity>

              {asesoresData
                .filter((a) => {
                  if (!searchAsesorModal.trim()) return true;
                  const q = searchAsesorModal.toLowerCase();
                  return (
                    (a.name || a.nombre || '').toLowerCase().includes(q) ||
                    (a.dni || '').toLowerCase().includes(q) ||
                    (a.phone || a.telefono || '').toLowerCase().includes(q) ||
                    (a.email || '').toLowerCase().includes(q)
                  );
                })
                .map((a) => {
                  const isSelected = selectedAsesorId === a.id;
                  const aNombre = a.name || a.nombre || 'Sin Nombre';
                  return (
                    <TouchableOpacity
                      key={a.id}
                      style={[styles.pickerItemCard, isSelected && styles.pickerItemCardSelected]}
                      onPress={() => {
                        setSelectedAsesorId(a.id);
                        setModalAsesorVisible(false);
                      }}
                    >
                      <View style={[styles.modalItemIconBox, isSelected && { backgroundColor: (tokens.superficie || '#FFFFFF') }]}>
                        <Award size={20} color={isSelected ? (tokens.texto || '#26302B') : (tokens.texto || '#26302B')} />
                      </View>
                      <View style={{ flex: 1, marginLeft: 12 }}>
                        <Text style={[styles.pickerItemTitle, isSelected && { color: (tokens.texto || '#26302B'), fontWeight: '700' }]}>
                          {aNombre}
                        </Text>
                        <Text style={styles.pickerItemSub}>
                          {a.dni ? `DNI: ${a.dni}` : ''}
                          {a.phone || a.telefono ? ` • Tel: ${a.phone || a.telefono}` : ''}
                          {a.totalVentas !== undefined ? ` • ${a.totalVentas} ventas` : ''}
                        </Text>
                      </View>
                      {isSelected && (
                        <View style={[styles.checkPill, { backgroundColor: tokens.primario }]}>
                          <Check size={14} color={'#FFFFFF'} />
                        </View>
                      )}
                    </TouchableOpacity>
                  );
                })}
            </ScrollView>

            <View style={styles.modalFooter}>
              <Text style={styles.modalFooterCount}>{asesoresData.length} asesores registrados</Text>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={() => setModalAsesorVisible(false)}
              >
                <Text style={styles.modalCancelBtnText}>Cerrar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </AppModal>

      {/* ======================================================== */}
      {/* MODAL CONFIGURACIÓN / VISTA DE DATOS DE LA EMPRESA        */}
      {/* ======================================================== */}
      <AppModal legacyContent
        visible={modalEmpresaVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setModalEmpresaVisible(false)}
      >
        <View style={[styles.modalOverlay, { padding: isSmallMobile ? 12 : 24 }]}>
          <View style={[styles.modalCard, { maxWidth: 520, backgroundColor: tokens.superficie || (tokens.superficie || '#FFFFFF') }]}>
            <View style={[styles.modalHeader, { borderBottomColor: tokens.borde || '#DDE3DF' }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <View style={[styles.modalHeaderIconBox, { backgroundColor: tokens.primarioSuave || (tokens.superficie || '#FFFFFF') }]}>
                  <Building2 size={20} color={tokens.primario || (tokens.texto || '#26302B')} />
                </View>
                <View>
                  <Text style={[styles.modalHeaderTitle, { color: tokens.texto || '#26302B' }]}>Datos de la Empresa Emisora</Text>
                  <Text style={[styles.modalHeaderSub, { color: tokens.textoSuave || (tokens.texto || '#26302B') }]}>Encabezado oficial para reportes y formatos PDF</Text>
                </View>
              </View>
              <TouchableOpacity
                style={styles.modalCloseBtn}
                onPress={() => setModalEmpresaVisible(false)}
              >
                <X size={20} color={tokens.texto || '#26302B'} />
              </TouchableOpacity>
            </View>

            <View style={styles.companyPrintSettings}>
              <Text style={styles.filterLabel}>Orientación de la hoja A4</Text>
              <View style={[styles.commandBar, { marginVertical: 12 }]}>
                {(['landscape', 'portrait'] as const).map((value) => (
                  <TouchableOpacity key={value} accessibilityRole="button" accessibilityState={{ selected: orientacionHoja === value }}
                    style={[styles.commandButton, orientacionHoja === value && styles.commandPrimary]} onPress={() => setOrientacionHoja(value)}>
                    <Text style={[styles.commandText, orientacionHoja === value && { color: '#FFFFFF' }]}>{value === 'landscape' ? 'Horizontal' : 'Vertical'}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
            <ScrollView style={{ maxHeight: altoFormulario, paddingHorizontal: 16, paddingVertical: 14 }}>
              <View style={{ alignItems: 'center', marginBottom: 16 }}>
                {empresa?.imagenUrl ? (
                  <Image source={{ uri: empresa.imagenUrl }} style={{ width: 80, height: 80, borderRadius: 8 }} resizeMode="contain" />
                ) : (
                  <View style={{ width: 70, height: 70, borderRadius: 35, backgroundColor: tokens.primarioSuave || (tokens.superficie || '#FFFFFF'), justifyContent: 'center', alignItems: 'center' }}>
                    <Building2 size={36} color={tokens.primario || (tokens.texto || '#26302B')} />
                  </View>
                )}
                <Text style={{ fontSize: 16, fontWeight: '700', color: tokens.texto || '#26302B', marginTop: 8, textAlign: 'center' }}>
                  {empresa?.nombre || '—'}
                </Text>
                <Text style={{ fontSize: 12, color: tokens.textoSuave || (tokens.texto || '#26302B') }}>
                  RUC: {empresa?.ruc || '—'}
                </Text>
              </View>

              <View style={{ gap: 10 }}>
                <View style={{ backgroundColor: tokens.superficieSuave || (tokens.superficie || '#FFFFFF'), padding: 12, borderRadius: 8, borderWidth: 1, borderColor: tokens.borde || '#DDE3DF' }}>
                  <Text style={{ fontSize: 11, fontWeight: '700', color: tokens.textoSuave || (tokens.texto || '#26302B'), textTransform: 'uppercase' }}>Dirección Fiscal</Text>
                  <Text style={{ fontSize: 13, fontWeight: '600', color: tokens.texto || '#26302B', marginTop: 2 }}>{empresa?.direccion || 'Av. Principal 123, Lima, Perú'}</Text>
                </View>

                <View style={{ backgroundColor: tokens.superficieSuave || (tokens.superficie || '#FFFFFF'), padding: 12, borderRadius: 8, borderWidth: 1, borderColor: tokens.borde || '#DDE3DF' }}>
                  <Text style={{ fontSize: 11, fontWeight: '700', color: tokens.textoSuave || (tokens.texto || '#26302B'), textTransform: 'uppercase' }}>Teléfono de Contacto</Text>
                  <Text style={{ fontSize: 13, fontWeight: '600', color: tokens.texto || '#26302B', marginTop: 2 }}>{empresa?.telefono || '+51 987 654 321'}</Text>
                </View>

                <View style={{ backgroundColor: tokens.superficieSuave || (tokens.superficie || '#FFFFFF'), padding: 12, borderRadius: 8, borderWidth: 1, borderColor: tokens.borde || '#DDE3DF' }}>
                  <Text style={{ fontSize: 11, fontWeight: '700', color: tokens.textoSuave || (tokens.texto || '#26302B'), textTransform: 'uppercase' }}>Correo Institucional</Text>
                  <Text style={{ fontSize: 13, fontWeight: '600', color: tokens.texto || '#26302B', marginTop: 2 }}>{empresa?.email || 'contacto@geoventas.pe'}</Text>
                </View>
              </View>
            </ScrollView>

            <View style={[styles.modalFooter, { borderTopColor: tokens.borde || '#DDE3DF' }]}>
              <Text style={[styles.modalFooterCount, { color: tokens.textoSuave || (tokens.texto || '#26302B') }]}>Datos sincronizados con base de datos</Text>
              <TouchableOpacity
                style={[styles.modalCancelBtn, { backgroundColor: tokens.primario, borderColor: tokens.primario || (tokens.borde || '#DDE3DF') }]}
                onPress={() => setModalEmpresaVisible(false)}
              >
                <Text style={{ color: '#FFFFFF', fontWeight: '700', fontSize: 13 }}>Entendido</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </AppModal>
    </View>
  );
}

const createStyles = (tokens: ReturnType<typeof useTheme>['tokens']) => StyleSheet.create({
  filterFields: { gap: 0 },
  fieldRow: { minHeight: 72, justifyContent: 'center', gap: 6 },
  fieldLabel: { fontSize: 12, fontWeight: '600', color: tokens.textoSuave || (tokens.texto || '#26302B') },
  fieldControl: { minHeight: 42, borderRadius: 6, borderWidth: 1, borderColor: tokens.borde || '#DDE3DF', backgroundColor: tokens.superficie || (tokens.superficie || '#FFFFFF'), paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 10 },
  fieldInput: { flex: 1, minWidth: 0, fontSize: 14, color: tokens.texto || '#26302B', paddingVertical: 10 },
  fieldValue: { fontSize: 14, color: tokens.texto || '#26302B' },
  choiceRow: { flexDirection: 'row', gap: 6, alignItems: 'center', flexWrap: 'wrap' },
  choice: { minHeight: 36, paddingHorizontal: 10, paddingVertical: 8, borderWidth: 1, borderColor: tokens.borde || '#DDE3DF', borderRadius: 6, justifyContent: 'center' },
  choiceActive: { backgroundColor: tokens.primario, borderColor: (tokens.borde || '#DDE3DF') },
  choiceText: { fontSize: 12, color: tokens.texto || '#26302B' },
  choiceTextActive: { color: '#FFFFFF' },
  calendarGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  calendarDay: { width: '14.285714%', height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 5 },
  calendarNav: { flexDirection: 'row', alignItems: 'center', gap: 2, marginBottom: 10 },
  calendarArrow: { width: 34, height: 40, alignItems: 'center', justifyContent: 'center' },

  // Estructura del boceto: indicadores > acciones > panel de resultados.
  kpiCardMobile: { flexBasis: '47%', flexGrow: 1, flexShrink: 1, minHeight: 66, paddingHorizontal: 10, paddingVertical: 8 },
  reportToolbar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexShrink: 0 },
  reportToolbarMobile: { flexDirection: 'column', alignItems: 'stretch', gap: 8 },
  reportToolbarLeft: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1, minWidth: 0, flexWrap: 'wrap' },
  reportToolbarLeftMobile: { gap: 6 },
  toolbarMobileButton: { minHeight: 38, paddingHorizontal: 8, gap: 5 },
  reportOutputButtonMobile: { flex: 1 },
  printToolbarButton: { minWidth: 112, flexShrink: 0 },
  printToolbarButtonMobile: { minWidth: 86, minHeight: 38, paddingHorizontal: 10, flex: 1 },
  filterDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: tokens.primario },
  reportOutputActions: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 0 },
  reportOutputActionsMobile: { justifyContent: 'space-between', width: '100%' },
  reportTypeOption: { height: 56, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, borderWidth: 1, borderColor: tokens.borde, borderRadius: 6 },
  companyPrintSettings: { flexShrink: 0, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: tokens.borde },
  commandBar: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, flexShrink: 0 },
  commandButton: { minHeight: 40, paddingHorizontal: 12, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 6, borderWidth: 1, borderColor: tokens.borde || '#DDE3DF', backgroundColor: tokens.superficie || (tokens.superficie || '#FFFFFF') },
  commandPrimary: { backgroundColor: tokens.primario, borderColor: tokens.primario || (tokens.borde || '#DDE3DF') },
  commandText: { fontSize: 12, fontWeight: '600', color: tokens.texto || '#26302B' },
  container: {
    flex: 1, width: '100%', alignSelf: 'stretch', minHeight: 0, overflow: 'hidden', backgroundColor: tokens.superficie || (tokens.superficie || '#FFFFFF'),
  },
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: tokens.superficie || (tokens.superficie || '#FFFFFF'),
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: tokens.borde || '#DDE3DF',
    flexWrap: 'wrap',
    gap: 10,
  },
  topHeaderCompact: {
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  topHeaderLeft: {
    flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1, minWidth: 0,
  },
  backBtnPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
  },
  backBtnPillText: {
    fontSize: 13,
    fontWeight: '700',
  },
  headerIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  screenTitleText: {
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  screenSubtitleText: {
    fontSize: 12,
    marginTop: 2,
  },
  refreshRoundBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabSelectorBarWrapper: {
    borderBottomWidth: 1,
    paddingHorizontal: 12,
  },
  tabNavButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderBottomWidth: 2.5,
    borderBottomColor: 'transparent',
  },
  tabNavButtonActive: {
    borderBottomWidth: 2.5,
  },
  tabNavButtonText: {
    fontSize: 13,
    fontWeight: '600',
  },
  kpiCardsRow: {
    flexDirection: 'row', flexWrap: 'wrap', gap: 8, flexShrink: 0,
  },
  modernKpiCard: {
    flex: 1, minWidth: 0, minHeight: 78, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 10, borderRadius: 6, borderWidth: 1,
  },
  kpiIconBox: { display: 'none' },
  kpiCardLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  kpiCardNumber: {
    fontSize: 20, fontWeight: '700', marginTop: 4,
  },
  kpiCardSub: {
    display: 'none',
  },
  actionCardsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  actionCard: {
    flex: 1,
    minWidth: 190,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    gap: 10,
  },
  actionIconBox: {
    width: 38,
    height: 38,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionCardTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  actionCardDesc: {
    fontSize: 11,
    marginTop: 1,
  },
  actionSmallBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
    borderWidth: 1,
  },
  actionSmallBtnText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  actionCtaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 6,
  },
  actionCtaBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 6,
  },
  backBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: tokens.texto || '#26302B',
  },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 6,
    backgroundColor: (tokens.superficie || '#FFFFFF'),
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: tokens.borde || '#DDE3DF',
  },
  screenTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: tokens.texto || '#26302B',
  },
  screenSubtitle: {
    fontSize: 12,
    color: tokens.textoSuave || (tokens.texto || '#26302B'),
  },
  topHeaderRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  exportBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: tokens.borde || '#DDE3DF',
  },
  excelBtn: {
    backgroundColor: tokens.superficie || (tokens.superficie || '#FFFFFF'),
    borderColor: tokens.borde || '#DDE3DF',
  },
  pdfBtn: {
    backgroundColor: tokens.primario,
    borderColor: (tokens.borde || '#DDE3DF'),
  },
  exportBtnText: {
    color: tokens.texto || '#26302B',
    fontWeight: '600',
    fontSize: 12,
  },
  refreshBtn: {
    padding: 8,
    borderRadius: 6,
    backgroundColor: tokens.superficie || (tokens.superficie || '#FFFFFF'),
    borderWidth: 1,
    borderColor: tokens.borde || '#DDE3DF',
  },
  tabSelectorBar: {
    backgroundColor: tokens.superficie || (tokens.superficie || '#FFFFFF'),
    borderBottomWidth: 1,
    borderBottomColor: tokens.borde || '#DDE3DF',
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  tabSelectorScroll: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  tabButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 6,
    backgroundColor: tokens.superficie || (tokens.superficie || '#FFFFFF'),
    borderWidth: 1,
    borderColor: tokens.borde || '#DDE3DF',
  },
  tabButtonActive: {
    backgroundColor: tokens.primario,
    borderColor: (tokens.borde || '#DDE3DF'),
  },
  tabButtonText: {
    fontSize: 12,
    fontWeight: '500',
    color: tokens.textoSuave || (tokens.texto || '#26302B'),
  },
  tabButtonTextActive: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
  scrollContent: {
    flex: 1, minHeight: 0, overflow: 'hidden', padding: 12, gap: 10,
  },
  scrollContentMobile: {
    padding: 8,
    gap: 8,
  },
  companyHeaderCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: tokens.superficie || (tokens.superficie || '#FFFFFF'),
    borderRadius: 8,
    padding: 14,
    borderWidth: 1,
    borderColor: tokens.borde || '#DDE3DF',
    flexWrap: 'wrap',
    gap: 12,
  },
  companyHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
    minWidth: 0,
  },
  companyLogo: {
    width: 44,
    height: 44,
    borderRadius: 6,
  },
  companyLogoPlaceholder: {
    width: 44,
    height: 44,
    borderRadius: 6,
    backgroundColor: tokens.superficie || (tokens.superficie || '#FFFFFF'),
    borderWidth: 1,
    borderColor: tokens.borde || '#DDE3DF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  companyDetailsCol: {
    gap: 2,
  },
  companyNameText: {
    fontSize: 14,
    fontWeight: '700',
    color: tokens.texto || '#26302B',
  },
  companySubRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  companySubText: {
    fontSize: 11,
    color: tokens.textoSuave || (tokens.texto || '#26302B'),
  },
  companyAddressText: {
    fontSize: 11,
    color: tokens.textoSuave || (tokens.texto || '#26302B'),
  },
  companyHeaderRight: {
    alignItems: 'flex-end',
    gap: 4,
  },
  officialBadge: {
    backgroundColor: (tokens.superficie || '#FFFFFF'),
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: (tokens.borde || '#DDE3DF'),
  },
  officialBadgeText: {
    fontSize: 10,
    fontWeight: '600',
    color: (tokens.texto || '#26302B'),
  },
  reportDateText: {
    fontSize: 11,
    color: tokens.textoSuave || (tokens.texto || '#26302B'),
  },
  kpiRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  kpiCard: {
    flex: 1,
    minWidth: 140,
    backgroundColor: tokens.superficie || (tokens.superficie || '#FFFFFF'),
    borderRadius: 6,
    padding: 10,
    borderWidth: 1,
    borderColor: tokens.borde || '#DDE3DF',
    alignItems: 'center',
  },
  kpiLabel: {
    fontSize: 11,
    fontWeight: '500',
    color: tokens.textoSuave || (tokens.texto || '#26302B'),
    textTransform: 'uppercase',
  },
  kpiValue: {
    fontSize: 16,
    fontWeight: '700',
    marginTop: 2,
    color: tokens.texto || '#26302B',
  },
  filterCard: {
    backgroundColor: tokens.superficie || (tokens.superficie || '#FFFFFF'),
    borderRadius: 8,
    padding: 12,
    borderWidth: 1,
    borderColor: tokens.borde || '#DDE3DF',
    gap: 10,
  },
  filterCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderBottomWidth: 1,
    borderBottomColor: tokens.borde || '#DDE3DF',
    paddingBottom: 6,
  },
  filterCardTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: tokens.texto || '#26302B',
  },
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 12,
  },
  searchBox: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: tokens.superficie || (tokens.superficie || '#FFFFFF'),
    borderWidth: 1,
    borderColor: tokens.borde || '#DDE3DF',
    borderRadius: 6,
    paddingHorizontal: 10,
    height: 36,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: tokens.texto || '#26302B',
    outlineStyle: 'none' as any,
  },
  statusButtonsGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  filterLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: tokens.texto || '#26302B',
  },
  statusPills: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  statusBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
    backgroundColor: tokens.superficie || (tokens.superficie || '#FFFFFF'),
    borderWidth: 1,
    borderColor: tokens.borde || '#DDE3DF',
  },
  statusBtnActive: {
    backgroundColor: tokens.primario,
    borderColor: (tokens.borde || '#DDE3DF'),
  },
  statusBtnText: {
    fontSize: 11,
    fontWeight: '500',
    color: tokens.textoSuave || (tokens.texto || '#26302B'),
  },
  statusBtnTextActive: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
  tableCard: {
    flex: 1, minHeight: 0, backgroundColor: tokens.superficie || (tokens.superficie || '#FFFFFF'), borderRadius: 6, borderWidth: 1, borderColor: tokens.borde || '#DDE3DF', overflow: 'hidden',
  },
  tableHeaderRow: {
    flexDirection: 'row',
    backgroundColor: tokens.superficie || (tokens.superficie || '#FFFFFF'),
    borderBottomWidth: 1,
    borderBottomColor: tokens.borde || '#DDE3DF',
    paddingVertical: 7,
    paddingHorizontal: 10,
  },
  th: {
    color: tokens.textoSuave || (tokens.texto || '#26302B'),
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  tableRow: {
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderBottomWidth: 1,
    borderBottomColor: tokens.borde || '#DDE3DF',
    backgroundColor: tokens.superficie || (tokens.superficie || '#FFFFFF'),
  },
  tableRowAlt: {
    backgroundColor: tokens.superficie || (tokens.superficie || '#FFFFFF'),
  },
  td: {
    fontSize: 12,
    color: tokens.texto || '#26302B',
  },
  emptyRow: {
    padding: 30,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 13,
    color: tokens.textoSuave || (tokens.texto || '#26302B'),
  },
  tdCell: {
    justifyContent: 'center',
  },
  dropdownToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: tokens.superficie || (tokens.superficie || '#FFFFFF'),
    borderWidth: 1,
    borderColor: tokens.borde || '#DDE3DF',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 6,
  },
  dropdownToggleText: {
    fontSize: 12,
    fontWeight: '600',
    color: tokens.texto || '#26302B',
  },
  dropdownMenuBox: {
    position: 'absolute',
    top: 42,
    right: 0,
    width: 220,
    backgroundColor: tokens.superficie || (tokens.superficie || '#FFFFFF'),
    borderRadius: 8,
    padding: 6,
    borderWidth: 1,
    borderColor: tokens.borde || '#DDE3DF',
    boxShadow: '0 4px 12px rgba(0, 0, 0, 0.08)',
    elevation: 4,
    zIndex: 9999,
  },
  dropdownMenuHeaderTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: tokens.textoSuave || (tokens.texto || '#26302B'),
    paddingHorizontal: 8,
    paddingVertical: 4,
    textTransform: 'uppercase',
  },
  dropdownMenuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 6,
  },
  dropdownMenuItemActive: {
    backgroundColor: (tokens.superficie || '#FFFFFF'),
  },
  dropdownMenuItemText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '500',
    color: tokens.texto || '#26302B',
  },
  dropdownMenuItemTextActive: {
    fontWeight: '600',
    color: (tokens.texto || '#26302B'),
  },
  tipoResultadoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: tokens.superficie || (tokens.superficie || '#FFFFFF'),
    borderWidth: 1,
    borderColor: tokens.borde || '#DDE3DF',
    padding: 3,
    borderRadius: 6,
  },
  tipoResultadoLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    color: tokens.textoSuave || (tokens.texto || '#26302B'),
    paddingHorizontal: 6,
  },
  tipoResultadoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 4,
  },
  tipoResultadoBtnActive: {
    backgroundColor: tokens.primario,
  },
  tipoResultadoBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: (tokens.texto || '#26302B'),
  },
  tipoResultadoBtnTextActive: {
    color: '#FFFFFF',
  },
  btnRegistrarComisionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: tokens.primario,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  btnRegistrarComisionHeaderText: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 12.5,
  },
  // Selectores en Cascada para Lotes (Proyecto -> Manzana -> Lote)
  cascadeItem: {
    marginBottom: 10,
  },
  subLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    color: tokens.texto || '#26302B',
    marginBottom: 5,
  },
  rowTwoCols: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  pickButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: tokens.superficie || (tokens.superficie || '#FFFFFF'),
    borderWidth: 1,
    borderColor: tokens.borde || '#DDE3DF',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    minHeight: 46,
  },
  pickButtonLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  pickButtonText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: tokens.texto || '#26302B',
  },
  pickButtonHint: {
    fontSize: 11,
    color: tokens.textoSuave || (tokens.texto || '#26302B'),
    marginTop: 1,
  },
  iconBoxGreen: {
    width: 32,
    height: 32,
    borderRadius: 6,
    backgroundColor: (tokens.superficie || '#FFFFFF'),
    justifyContent: 'center',
    alignItems: 'center',
  },
  iconBoxTeal: {
    width: 32,
    height: 32,
    borderRadius: 6,
    backgroundColor: (tokens.superficie || '#FFFFFF'),
    justifyContent: 'center',
    alignItems: 'center',
  },
  iconBoxPurple: {
    width: 32,
    height: 32,
    borderRadius: 6,
    backgroundColor: (tokens.superficie || '#FFFFFF'),
    justifyContent: 'center',
    alignItems: 'center',
  },
  iconBoxBlue: {
    width: 32,
    height: 32,
    borderRadius: 6,
    backgroundColor: (tokens.superficie || '#FFFFFF'),
    justifyContent: 'center',
    alignItems: 'center',
  },
  iconBoxAmber: {
    width: 32,
    height: 32,
    borderRadius: 6,
    backgroundColor: (tokens.superficie || '#FFFFFF'),
    justifyContent: 'center',
    alignItems: 'center',
  },
  chevronBox: {
    padding: 4,
    borderRadius: 4,
    backgroundColor: tokens.superficie || (tokens.superficie || '#FFFFFF'),
    marginLeft: 6,
  },
  btnClearFilters: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
    backgroundColor: (tokens.superficie || '#FFFFFF'),
    borderWidth: 1,
    borderColor: (tokens.borde || '#DDE3DF'),
  },
  btnClearFiltersText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: (tokens.texto || '#26302B'),
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: Colors.overlay,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  modalCard: {
    width: '100%', maxHeight: '92%', backgroundColor: tokens.superficie || (tokens.superficie || '#FFFFFF'), borderRadius: 8, padding: 16, borderWidth: 1, borderColor: tokens.borde || '#DDE3DF',
  },
  modalHeader: {
    gap: 10, flexShrink: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: tokens.borde || '#DDE3DF',
  },
  modalHeaderIconBox: {
    width: 36,
    height: 36,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalHeaderTitle: {
    flexShrink: 1,
    fontSize: 15,
    fontWeight: '700',
    color: tokens.texto || '#26302B',
  },
  modalHeaderSub: {
    fontSize: 11.5,
    color: tokens.textoSuave || (tokens.texto || '#26302B'),
  },
  modalCloseBtn: {
    minWidth: 40, minHeight: 40, flexShrink: 0,
    padding: 6,
    borderRadius: 6,
    backgroundColor: tokens.superficie || (tokens.superficie || '#FFFFFF'),
  },
  modalSearchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: tokens.superficie || (tokens.superficie || '#FFFFFF'),
    borderWidth: 1,
    borderColor: tokens.borde || '#DDE3DF',
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginBottom: 10,
    gap: 8,
  },
  modalSearchInput: {
    flex: 1,
    fontSize: 12.5,
    color: tokens.texto || '#26302B',
    padding: 0,
  },
  modalListScroll: {
    maxHeight: 288, flexShrink: 1,
  },
  pickerItemCard: {
    minHeight: 66,
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: tokens.borde || '#DDE3DF',
    marginBottom: 6,
    backgroundColor: tokens.superficie || (tokens.superficie || '#FFFFFF'),
    ...Platform.select({
      web: {
        cursor: 'pointer',
        transition: 'all 0.15s ease-in-out',
      } as any,
      default: {},
    }),
  },
  pickerItemCardSelected: {
    borderColor: (tokens.borde || '#DDE3DF'),
    backgroundColor: (tokens.superficie || '#FFFFFF'),
  },
  modalItemIconBox: {
    width: 34,
    height: 34,
    borderRadius: 6,
    backgroundColor: tokens.superficie || (tokens.superficie || '#FFFFFF'),
    justifyContent: 'center',
    alignItems: 'center',
  },
  pickerItemTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: tokens.texto || '#26302B',
  },
  pickerItemSub: {
    fontSize: 11,
    color: tokens.textoSuave || (tokens.texto || '#26302B'),
    marginTop: 1,
  },
  checkPill: {
    width: 22,
    height: 22,
    borderRadius: 11,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 8,
  },
  modalFooter: {
    flexDirection: 'row', flexWrap: 'wrap', gap: 10, alignItems: 'center', justifyContent: 'space-between', marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: tokens.borde || '#DDE3DF',
  },
  modalFooterCount: {
    fontSize: 11.5,
    color: tokens.textoSuave || (tokens.texto || '#26302B'),
    fontWeight: '600',
  },
  modalCancelBtn: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 6,
    backgroundColor: tokens.superficie || (tokens.superficie || '#FFFFFF'),
  },
  modalCancelBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: tokens.textoSuave || (tokens.texto || '#26302B'),
  },
  toggleModoContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: tokens.superficie || (tokens.superficie || '#FFFFFF'),
    borderWidth: 1,
    borderColor: tokens.borde || '#DDE3DF',
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 4,
  },
  segmentedScaleWrapper: {
    flexDirection: 'row',
    backgroundColor: (tokens.superficie || '#FFFFFF'),
    borderRadius: 6,
    padding: 2,
    gap: 2,
  },
  scaleOptionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 5,
    backgroundColor: 'transparent',
  },
  scaleOptionBtnActive: {
    backgroundColor: tokens.primario,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.15,
    shadowRadius: 2,
    elevation: 2,
  },
  scaleOptionText: {
    fontSize: 12,
    fontWeight: '700',
    color: (tokens.texto || '#26302B'),
  },
  scaleOptionTextActive: {
    color: '#FFFFFF',
  },
  switchControlBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingLeft: 4,
    borderLeftWidth: 1,
    borderLeftColor: (tokens.borde || '#DDE3DF'),
  },
  switchControlLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: tokens.textoSuave || (tokens.texto || '#26302B'),
  },
  tableControlBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: tokens.superficie || (tokens.superficie || '#FFFFFF'),
    borderBottomWidth: 1,
    borderBottomColor: tokens.borde || '#DDE3DF',
    flexWrap: 'wrap',
    gap: 10,
  },
  tableControlTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: tokens.texto || '#26302B',
  },
  modoBadge: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 12,
  },
  modoBadgeGeneral: {
    backgroundColor: (tokens.superficie || '#FFFFFF'),
    borderWidth: 1,
    borderColor: (tokens.borde || '#DDE3DF'),
  },
  modoBadgeDetallado: {
    backgroundColor: (tokens.superficie || '#FFFFFF'),
    borderWidth: 1,
    borderColor: (tokens.borde || '#DDE3DF'),
  },
  modoBadgeText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  modoBadgeTextGeneral: {
    color: (tokens.texto || '#26302B'),
  },
  modoBadgeTextDetallado: {
    color: (tokens.texto || '#26302B'),
  },
  loteGroupCard: {
    backgroundColor: tokens.superficie || (tokens.superficie || '#FFFFFF'),
    borderWidth: 1.5,
    borderColor: tokens.borde || '#DDE3DF',
    borderRadius: 8,
    marginBottom: 8,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 3,
    elevation: 2,
  },
  loteGroupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: tokens.primario,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  loteGroupHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  loteNumberBadge: {
    backgroundColor: tokens.superficie || (tokens.superficie || '#FFFFFF'),
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 5,
  },
  loteNumberBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: (tokens.texto || '#26302B'),
  },
  loteGroupTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  loteStatusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 12,
  },
  loteStatusVendido: {
    backgroundColor: tokens.primario,
  },
  loteStatusReservado: {
    backgroundColor: tokens.primario,
  },
  loteStatusFinanciamiento: {
    backgroundColor: tokens.primario,
  },
  loteStatusDisponible: {
    backgroundColor: tokens.primario,
  },
  loteStatusText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  loteFinanceBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingVertical: 5,
    backgroundColor: tokens.superficie || (tokens.superficie || '#FFFFFF'),
    borderBottomWidth: 1,
    borderBottomColor: tokens.borde || '#DDE3DF',
    flexWrap: 'wrap',
    gap: 10,
  },
  loteClientCol: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  loteClientLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: tokens.textoSuave || (tokens.texto || '#26302B'),
  },
  loteClientValue: {
    fontSize: 11.5,
    fontWeight: '700',
    color: tokens.texto || '#26302B',
  },
  loteAsesorSub: {
    fontSize: 11,
    color: tokens.textoSuave || (tokens.texto || '#26302B'),
    fontWeight: '600',
    marginLeft: 6,
  },
  lotePillsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  loteFinancePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
    backgroundColor: (tokens.superficie || '#FFFFFF'),
  },
  loteFinancePillLabel: {
    fontSize: 10.5,
    fontWeight: '700',
    color: tokens.textoSuave || (tokens.texto || '#26302B'),
  },
  loteFinancePillVal: {
    fontSize: 11,
    fontWeight: '700',
    color: tokens.texto || '#26302B',
  },
  loteSubSection: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderBottomWidth: 1,
    borderBottomColor: tokens.borde || '#DDE3DF',
  },
  loteSubSectionHeaderAmber: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  loteSubSectionTitleAmber: {
    fontSize: 11.5,
    fontWeight: '700',
    color: (tokens.texto || '#26302B'),
  },
  loteSubSectionHeaderGreen: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  loteSubSectionTitleGreen: {
    fontSize: 11.5,
    fontWeight: '700',
    color: (tokens.texto || '#26302B'),
  },
  subTableBox: {
    borderWidth: 1,
    borderColor: tokens.borde || '#DDE3DF',
    borderRadius: 6,
    overflow: 'hidden',
    marginTop: 4,
  },
  subTableHeaderRowAmber: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: (tokens.superficie || '#FFFFFF'),
    paddingVertical: 5,
    paddingHorizontal: 8,
    borderBottomWidth: 1,
    borderBottomColor: (tokens.borde || '#DDE3DF'),
  },
  subTableHeaderRowGreen: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: (tokens.superficie || '#FFFFFF'),
    paddingVertical: 5,
    paddingHorizontal: 8,
    borderBottomWidth: 1,
    borderBottomColor: (tokens.borde || '#DDE3DF'),
  },
  subTh: {
    fontSize: 10,
    fontWeight: '700',
    color: tokens.texto || '#26302B',
    textTransform: 'uppercase',
  },
  subTableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: tokens.superficie || (tokens.superficie || '#FFFFFF'),
    paddingVertical: 3,
    paddingHorizontal: 6,
    borderTopWidth: 1,
    borderTopColor: tokens.borde || '#DDE3DF',
  },
  subTableRowAlt: {
    backgroundColor: tokens.superficie || (tokens.superficie || '#FFFFFF'),
  },
  subTd: {
    fontSize: 11,
    color: (tokens.texto || '#26302B'),
  },
  subTableEmptyText: {
    fontSize: 11,
    color: tokens.textoSuave || (tokens.texto || '#26302B'),
    fontStyle: 'italic',
    paddingVertical: 4,
  },
  clienteGroupCard: {
    backgroundColor: tokens.superficie || (tokens.superficie || '#FFFFFF'),
    borderWidth: 1.5,
    borderColor: tokens.borde || '#DDE3DF',
    borderRadius: 8,
    marginBottom: 8,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 3,
    elevation: 2,
  },
  clienteGroupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: tokens.primario,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  clienteGroupHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    flexWrap: 'wrap',
  },
  clienteNumberBadge: {
    backgroundColor: tokens.primario,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
  },
  clienteNumberBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  clienteGroupTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: 0.3,
  },
  clienteDniPill: {
    backgroundColor: 'rgba(255,255,255,0.15)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
  },
  clienteDniPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  clienteStatusBadge: {
    backgroundColor: tokens.primario,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 12,
  },
  clienteStatusText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  clienteMetaBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingVertical: 5,
    backgroundColor: tokens.superficie || (tokens.superficie || '#FFFFFF'),
    borderBottomWidth: 1,
    borderBottomColor: tokens.borde || '#DDE3DF',
    flexWrap: 'wrap',
    gap: 10,
  },
  clienteContactCol: {
    gap: 2,
  },
  clienteMetaText: {
    fontSize: 11,
    color: (tokens.texto || '#26302B'),
  },
  clienteMetaSub: {
    fontSize: 11,
    color: tokens.textoSuave || (tokens.texto || '#26302B'),
  },
  clienteLotesContainer: {
    padding: 7,
    backgroundColor: tokens.superficie || (tokens.superficie || '#FFFFFF'),
  },
  clienteLoteInnerCard: {
    marginBottom: 7,
    borderWidth: 1,
    borderColor: tokens.borde || '#DDE3DF',
    borderRadius: 6,
    overflow: 'hidden',
    backgroundColor: (tokens.superficie || '#FFFFFF'),
  },
  clienteLoteHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: tokens.primario,
    paddingHorizontal: 10,
    paddingVertical: 6,
    flexWrap: 'wrap',
    gap: 8,
  },
  clienteLoteTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  clienteSinLotesBox: {
    padding: 10,
    backgroundColor: tokens.superficie || (tokens.superficie || '#FFFFFF'),
    borderRadius: 6,
    borderWidth: 1,
    borderColor: tokens.borde || '#DDE3DF',
    borderStyle: 'dashed',
  },
  clienteSinLotesText: {
    fontSize: 11,
    color: tokens.textoSuave || (tokens.texto || '#26302B'),
    fontStyle: 'italic',
    textAlign: 'center',
  },
});
