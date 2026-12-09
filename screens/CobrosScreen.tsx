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
} from 'react-native';
import { CalendarDays, Check, Filter, RotateCcw, Search, X } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../services/themeService';
import { useResponsive } from '../hooks/useResponsive';
import { api } from '../services/api';
import { SCREENS } from '../constants/Screens';
import ControlFecha, { obtenerFechaHoyDDMMYYYY } from '../components/ControlFecha';
import IconoMenu from '../components/ui/IconoMenu';
import { AppModal } from '../components/ui/AppModal';
import type { CobroItem } from '../types';

export type ItemCobro = CobroItem;

export interface CobrosScreenProps {
  onNavigate?: (pantalla: string, params?: any) => void;
  onBack?: () => void;
}

type ColumnaOrden = 'cliente' | 'lote' | 'cuota' | 'monto' | 'fecha' | 'dias' | 'estado';
type DireccionOrden = 'asc' | 'desc';

const parseDDMMYYYY = (str: string): Date | null => {
  if (!str) return null;
  const parts = str.split('/');
  if (parts.length === 3) {
    const [dia, mes, anio] = parts.map(Number);
    const date = new Date(anio, mes - 1, dia);
    return date.getFullYear() === anio && date.getMonth() === mes - 1 && date.getDate() === dia
      ? date
      : null;
  }
  const date = new Date(str);
  return Number.isNaN(date.getTime()) ? null : date;
};

const formatearMonto = (monto: number): string =>
  (Number(monto) || 0).toLocaleString('es-PE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const formatearDDMMYYYY = (date: Date): string =>
  `${String(date.getDate()).padStart(2, '0')}/${String(date.getMonth() + 1).padStart(2, '0')}/${date.getFullYear()}`;

export const CobrosScreen: React.FC<CobrosScreenProps> = ({ onNavigate, onBack }) => {
  const { t } = useTranslation();
  const tema = useTheme();
  const tokens = tema.tokens;
  const { isMobile } = useResponsive();
  const esCompacto = isMobile;

  // Estados de datos
  const [items, setItems] = useState<ItemCobro[]>([]);
  const [cargando, setCargando] = useState<boolean>(true);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [busqueda, setBusqueda] = useState<string>('');

  // Estados de Ordenamiento interactivo por columnas
  const [columnaOrden, setColumnaOrden] = useState<ColumnaOrden>('fecha');
  const [direccionOrden, setDireccionOrden] = useState<DireccionOrden>('asc');

  // Estados de filtro por rango de fechas y estado
  const [fechaDesde, setFechaDesde] = useState<string>('');
  const [fechaHasta, setFechaHasta] = useState<string>('');
  const [filtroEstadoFechas, setFiltroEstadoFechas] = useState<'todos' | 'vencidos' | 'por_vencer'>('todos');
  const [mostrarModalFechas, setMostrarModalFechas] = useState(false);
  const [mostrarModalEstado, setMostrarModalEstado] = useState(false);
  const [mostrarModalBusqueda, setMostrarModalBusqueda] = useState(false);
  const [fechaDesdeBorrador, setFechaDesdeBorrador] = useState('');
  const [fechaHastaBorrador, setFechaHastaBorrador] = useState('');

  const etiquetaEstado = filtroEstadoFechas === 'vencidos'
    ? 'Vencidos'
    : filtroEstadoFechas === 'por_vencer'
      ? 'Por vencer'
      : 'Todos';
  const etiquetaRangoFechas = fechaDesde && fechaHasta
    ? `${fechaDesde} - ${fechaHasta}`
    : fechaDesde
      ? `Desde ${fechaDesde}`
      : fechaHasta
        ? `Hasta ${fechaHasta}`
        : 'Cualquier fecha';
  const fechaDesdeBorradorParseada = fechaDesdeBorrador ? parseDDMMYYYY(fechaDesdeBorrador) : null;
  const fechaHastaBorradorParseada = fechaHastaBorrador ? parseDDMMYYYY(fechaHastaBorrador) : null;
  const rangoBorradorInvalido = Boolean(
    (fechaDesdeBorrador && !fechaDesdeBorradorParseada) ||
    (fechaHastaBorrador && !fechaHastaBorradorParseada) ||
    (fechaDesdeBorradorParseada &&
      fechaHastaBorradorParseada &&
      fechaDesdeBorradorParseada.getTime() > fechaHastaBorradorParseada.getTime()),
  );

  const abrirModalFechas = () => {
    setFechaDesdeBorrador(fechaDesde);
    setFechaHastaBorrador(fechaHasta);
    setMostrarModalFechas(true);
  };

  const aplicarAccesoRapidoFecha = (preset: 'hoy' | 'proximos' | 'mes') => {
    const hoy = new Date();
    let inicio = hoy;
    let fin = hoy;

    if (preset === 'proximos') {
      fin = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + 7);
    } else if (preset === 'mes') {
      inicio = new Date(hoy.getFullYear(), hoy.getMonth(), 1);
      fin = new Date(hoy.getFullYear(), hoy.getMonth() + 1, 0);
    }

    setFechaDesdeBorrador(formatearDDMMYYYY(inicio));
    setFechaHastaBorrador(formatearDDMMYYYY(fin));
  };

  // El endpoint consulta cronogramas, clientes y pagos en la base de datos activa.
  const cargarCobros = useCallback(async () => {
    setCargando(true);
    setErrorCarga(null);
    try {
      const res = await api.getCobros('tab=todos');
      if (!res.success || !res.data || !Array.isArray(res.data.items)) {
        throw new Error(res.message || 'El servidor devolvió una respuesta de cobros inválida.');
      }
      setItems(res.data.items);
    } catch (err) {
      console.error('Error cargando cobros:', err);
      setErrorCarga(err instanceof Error ? err.message : 'No se pudieron cargar los cobros.');
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargarCobros();
  }, [cargarCobros]);

  // Alternar ordenamiento por clic en columnas
  const alternarOrden = (columna: ColumnaOrden) => {
    if (columnaOrden === columna) {
      setDireccionOrden(direccionOrden === 'asc' ? 'desc' : 'asc');
    } else {
      setColumnaOrden(columna);
      // Días y monto por defecto desc, otros asc
      setDireccionOrden(columna === 'dias' || columna === 'monto' ? 'desc' : 'asc');
    }
  };

  // KPIs Resumen (Regla: por vencerse abarca desde hoy hasta un máximo de 7 días)
  const resumen = useMemo(() => {
    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);
    const limite7Dias = new Date(hoy.getTime() + 7 * 24 * 60 * 60 * 1000);
    limite7Dias.setHours(23, 59, 59, 999);

    const vencidos = items.filter((x) => x.estado === 'Vencido');
    const porVencer7Dias = items.filter((x) => {
      if (x.estado !== 'Por Vencer') return false;
      const itemDate = parseDDMMYYYY(x.fechaVencimiento);
      if (!itemDate || isNaN(itemDate.getTime())) return false;
      return itemDate >= hoy && itemDate <= limite7Dias;
    });

    const totalVencido = vencidos.reduce((acc, cur) => acc + cur.saldoPendiente, 0);
    const totalPorVencer = porVencer7Dias.reduce((acc, cur) => acc + cur.saldoPendiente, 0);
    const maxAtraso = vencidos.length > 0 ? Math.max(...vencidos.map((x) => x.diasVencido)) : 0;

    return {
      totalVencido,
      cantVencidos: vencidos.length,
      totalPorVencer,
      cantPorVencer: porVencer7Dias.length,
      maxAtraso,
    };
  }, [items]);

  // Filtrado y Ordenamiento
  const itemsFiltrados = useMemo(() => {
    let filtrados = [...items];

    // 1. Filtrar por rango de fechas
    const fDesde = parseDDMMYYYY(fechaDesde);
    const fHasta = parseDDMMYYYY(fechaHasta);

    if (fDesde && !isNaN(fDesde.getTime())) {
      fDesde.setHours(0, 0, 0, 0);
      filtrados = filtrados.filter((x) => {
        const itemDate = parseDDMMYYYY(x.fechaVencimiento);
        return itemDate ? itemDate >= fDesde : true;
      });
    }
    if (fHasta && !isNaN(fHasta.getTime())) {
      fHasta.setHours(23, 59, 59, 999);
      filtrados = filtrados.filter((x) => {
        const itemDate = parseDDMMYYYY(x.fechaVencimiento);
        return itemDate ? itemDate <= fHasta : true;
      });
    }

    // Filtro por estado
    if (filtroEstadoFechas === 'vencidos') {
      filtrados = filtrados.filter((x) => x.estado === 'Vencido');
    } else if (filtroEstadoFechas === 'por_vencer') {
      filtrados = filtrados.filter((x) => x.estado === 'Por Vencer');
    }

    // 2. Filtro por texto de búsqueda
    if (busqueda.trim()) {
      const q = busqueda.toLowerCase().trim();
      filtrados = filtrados.filter(
        (x) =>
          (x.clienteNombre || '').toLowerCase().includes(q) ||
          (x.clienteDocumento || '').toLowerCase().includes(q) ||
          (x.proyectoTitulo || '').toLowerCase().includes(q) ||
          (x.manzana || '').toLowerCase().includes(q) ||
          (x.loteNumero || '').toLowerCase().includes(q) ||
          `cuota ${x.cuotaNumero}`.includes(q)
      );
    }

    // 3. Ordenamiento dinámico según columna clicada
    filtrados.sort((a, b) => {
      let valA: any = 0;
      let valB: any = 0;

      switch (columnaOrden) {
        case 'cliente':
          valA = (a.clienteNombre || '').toLowerCase();
          valB = (b.clienteNombre || '').toLowerCase();
          return direccionOrden === 'asc' ? valA.localeCompare(valB) : valB.localeCompare(valA);

        case 'lote':
          valA = `${a.proyectoTitulo || ''} ${a.manzana || ''} ${a.loteNumero || ''}`.toLowerCase();
          valB = `${b.proyectoTitulo || ''} ${b.manzana || ''} ${b.loteNumero || ''}`.toLowerCase();
          return direccionOrden === 'asc' ? valA.localeCompare(valB) : valB.localeCompare(valA);

        case 'cuota':
          valA = a.cuotaNumero;
          valB = b.cuotaNumero;
          break;

        case 'monto':
          valA = a.saldoPendiente;
          valB = b.saldoPendiente;
          break;

        case 'fecha': {
          const dateA = parseDDMMYYYY(a.fechaVencimiento)?.getTime() || 0;
          const dateB = parseDDMMYYYY(b.fechaVencimiento)?.getTime() || 0;
          valA = dateA;
          valB = dateB;
          break;
        }

        case 'dias':
          valA = a.diasVencido;
          valB = b.diasVencido;
          break;

        case 'estado':
          valA = a.estado;
          valB = b.estado;
          return direccionOrden === 'asc' ? valA.localeCompare(valB) : valB.localeCompare(valA);

        default:
          valA = a.diasVencido;
          valB = b.diasVencido;
      }

      if (valA < valB) return direccionOrden === 'asc' ? -1 : 1;
      if (valA > valB) return direccionOrden === 'asc' ? 1 : -1;
      return 0;
    });

    return filtrados;
  }, [items, busqueda, columnaOrden, direccionOrden, fechaDesde, fechaHasta, filtroEstadoFechas]);

  // Acción para ir directo a cobrar en Registro de Pagos
  const handleCobrar = (item: ItemCobro) => {
    if (onNavigate) {
      onNavigate(SCREENS.REGISTRO_PAGO, {
        loteId: item.loteId,
        proyectoId: item.proyectoId,
        manzana: item.manzana,
        loteNumero: item.loteNumero,
        montoSugerido: item.saldoPendiente,
        cuotaNumero: item.cuotaNumero,
      });
    }
  };

  // Renderizador de flecha de ordenamiento
  const renderIconoOrden = (columna: ColumnaOrden) => {
    if (columnaOrden !== columna) {
      return <Text style={[styles.headerSortInactive, { color: tokens.textoSuave }]}> ↕</Text>;
    }
    return (
      <Text style={[styles.headerSortActive, { color: tokens.primario }]}>
        {direccionOrden === 'asc' ? ' ▲' : ' ▼'}
      </Text>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: tokens.fondo, padding: esCompacto ? 10 : 14 }]}>
      {/* ── 1. CABECERA PRINCIPAL ── */}
      <View style={[styles.headerCard, { backgroundColor: tokens.card, borderColor: tokens.borde }]}>
        <View style={styles.headerTopRow}>
          <View style={{ flex: 1 }}>
            <View style={styles.headerTitleWrap}>
              <View style={[styles.headerBadgeIcon, { backgroundColor: tokens.primarioSuave }]}>
                <IconoMenu nombre="rec" tamano={20} color={tokens.primario} activo />
              </View>
              <View style={styles.headerTextos}>
                <Text style={[styles.headerTitle, esCompacto && styles.headerTitleCompact, { color: tokens.texto }]}>
                  {t('cobros.title', 'Cobros y Cuentas por Cobrar')}
                </Text>
              </View>
            </View>
          </View>

          <TouchableOpacity
            style={[styles.btnActualizar, { backgroundColor: tokens.primario }]}
            onPress={cargarCobros}
            activeOpacity={0.8}
            disabled={cargando}
          >
            {cargando ? (
              <ActivityIndicator size="small" color="#FFFFFF" style={{ marginRight: 6 }} />
            ) : (
              <Search size={15} color="#FFFFFF" style={{ marginRight: 6 }} />
            )}
            <Text style={{ color: '#FFFFFF', fontWeight: '700', fontSize: 13 }}>Buscar</Text>
          </TouchableOpacity>
        </View>

        {/* ── 2. KPI RESUMEN ── */}
        <View style={styles.kpiContainer}>
          <TouchableOpacity
            style={[
              styles.kpiCard,
              {
                backgroundColor: tokens.errorSuave,
                borderColor: tokens.error,
                borderWidth: filtroEstadoFechas === 'vencidos' ? 2 : 1,
              },
            ]}
            onPress={() => setFiltroEstadoFechas(filtroEstadoFechas === 'vencidos' ? 'todos' : 'vencidos')}
            activeOpacity={0.8}
          >
            <Text style={[styles.kpiLabel, { color: tokens.error }]}>Deuda vencida</Text>
            <Text style={[styles.kpiValue, { color: tokens.error }]}>
              S/ {formatearMonto(resumen.totalVencido)}
            </Text>
            <Text style={[styles.kpiSub, { color: tokens.error }]}>{resumen.cantVencidos} cuotas con retraso</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.kpiCard,
              {
                backgroundColor: tokens.advertenciaSuave,
                borderColor: tokens.advertencia,
                borderWidth: filtroEstadoFechas === 'por_vencer' ? 2 : 1,
              },
            ]}
            onPress={() => {
              const hoy = new Date();
              const en7 = new Date(hoy.getTime() + 7 * 24 * 60 * 60 * 1000);
              setFechaDesde(formatearDDMMYYYY(hoy));
              setFechaHasta(formatearDDMMYYYY(en7));
              setFiltroEstadoFechas('por_vencer');
            }}
            activeOpacity={0.8}
          >
            <Text style={[styles.kpiLabel, { color: tokens.advertencia }]}>Por vencer · próximos 7 días</Text>
            <Text style={[styles.kpiValue, { color: tokens.advertencia }]}>
              S/ {formatearMonto(resumen.totalPorVencer)}
            </Text>
            <Text style={[styles.kpiSub, { color: tokens.advertencia }]}>{resumen.cantPorVencer} cuotas pendientes</Text>
          </TouchableOpacity>

          <View style={[styles.kpiCard, { backgroundColor: tokens.infoSuave, borderColor: tokens.info }]}>
            <Text style={[styles.kpiLabel, { color: tokens.info }]}>Mayor retraso</Text>
            <Text style={[styles.kpiValue, { color: tokens.info }]}>{resumen.maxAtraso} días</Text>
            <Text style={[styles.kpiSub, { color: tokens.info }]}>Antigüedad de deuda vencida</Text>
          </View>
        </View>

        {/* ── 3. FILTRO POR RANGO DE FECHAS Y ESTADO ── */}
        <View style={styles.filtroAcciones}>
            <TouchableOpacity
              style={[
                styles.filtroSelector,
                (fechaDesde || fechaHasta) && { backgroundColor: tokens.primarioSuave },
              ]}
              onPress={abrirModalFechas}
              activeOpacity={0.75}
              accessibilityRole="button"
              accessibilityLabel={`Seleccionar rango de fechas. ${etiquetaRangoFechas}`}
            >
              <CalendarDays
                size={19}
                color={fechaDesde || fechaHasta ? tokens.primario : tokens.textoSuave}
              />
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.filtroSelector,
                filtroEstadoFechas !== 'todos' && { backgroundColor: tokens.primarioSuave },
              ]}
              onPress={() => setMostrarModalEstado(true)}
              activeOpacity={0.75}
              accessibilityRole="button"
              accessibilityLabel={`Seleccionar estado. ${etiquetaEstado}`}
            >
              <Filter
                size={19}
                color={filtroEstadoFechas !== 'todos' ? tokens.primario : tokens.textoSuave}
              />
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.filtroSelector, busqueda.length > 0 && { backgroundColor: tokens.primarioSuave }]}
              onPress={() => setMostrarModalBusqueda(true)}
              activeOpacity={0.75}
              accessibilityRole="button"
              accessibilityLabel={busqueda ? `Buscar cobros. Búsqueda actual: ${busqueda}` : 'Buscar cobros'}
            >
              <Search size={19} color={busqueda ? tokens.primario : tokens.textoSuave} />
            </TouchableOpacity>

            {(fechaDesde || fechaHasta || filtroEstadoFechas !== 'todos') && (
              <TouchableOpacity
                style={styles.filtroSelector}
                onPress={() => {
                  setFechaDesde('');
                  setFechaHasta('');
                  setFiltroEstadoFechas('todos');
                }}
                activeOpacity={0.75}
                accessibilityRole="button"
                accessibilityLabel="Limpiar filtros"
              >
                <RotateCcw size={15} color={tokens.textoSuave} />
              </TouchableOpacity>
            )}
        </View>
      </View>

      {/* ── 5. TABLA PRINCIPAL DE COBROS CON ENCABEZADOS CLICABLES ── */}
      <View style={[styles.tableContainer, { backgroundColor: tokens.card, borderColor: tokens.borde }]}>
        {cargando ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color={tokens.primario} />
            <Text style={[styles.loadingText, { color: tokens.textoSuave }]}>Cargando cuentas por cobrar...</Text>
          </View>
        ) : errorCarga ? (
          <View style={styles.emptyBox}>
            <Text style={[styles.emptyTitle, { color: tokens.texto }]}>No se pudieron cargar los cobros</Text>
            <Text style={[styles.emptySub, { color: tokens.textoSuave }]}>{errorCarga}</Text>
            <TouchableOpacity
              style={[styles.btnActualizar, { backgroundColor: tokens.primario, marginTop: 10 }]}
              onPress={cargarCobros}
              activeOpacity={0.8}
            >
              <Text style={{ color: tokens.textoSobrePrimario, fontWeight: '700', fontSize: 13 }}>Reintentar</Text>
            </TouchableOpacity>
          </View>
        ) : itemsFiltrados.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={[styles.emptyTitle, { color: tokens.texto }]}>
              No se encontraron registros de cobro con los filtros actuales
            </Text>
            <Text style={[styles.emptySub, { color: tokens.textoSuave }]}>
              Intente ajustando las fechas o el término de búsqueda.
            </Text>
          </View>
        ) : esCompacto ? (
          <ScrollView
            style={styles.listaMovil}
            contentContainerStyle={styles.listaMovilContenido}
            showsVerticalScrollIndicator={false}
          >
            {itemsFiltrados.map((item) => {
              const esVencido = item.estado === 'Vencido';
              const colorEstado = esVencido ? tokens.error : tokens.advertencia;
              const fondoEstado = esVencido ? tokens.errorSuave : tokens.advertenciaSuave;
              return (
                <View
                  key={item.id}
                  style={[styles.tarjetaCobroMovil, { backgroundColor: tokens.card, borderColor: tokens.borde }]}
                >
                  <View style={styles.tarjetaCobroEncabezado}>
                    <View style={styles.tarjetaCobroCliente}>
                      <Text style={[styles.tdCliente, { color: tokens.texto }]} numberOfLines={1}>
                        {item.clienteNombre || 'Sin cliente asignado'}
                      </Text>
                      <Text style={[styles.tdSub, { color: tokens.textoSuave }]}>
                        Documento: {item.clienteDocumento || '-'}
                      </Text>
                      {item.clienteTelefono ? (
                        <Text style={[styles.tdSub, { color: tokens.textoSuave }]} numberOfLines={1}>
                          Teléfono: {item.clienteTelefono}
                        </Text>
                      ) : null}
                    </View>
                    <View style={[styles.badgeEstado, { backgroundColor: fondoEstado }]}>
                      <Text style={[styles.badgeEstadoText, { color: colorEstado }]}>{item.estado}</Text>
                    </View>
                  </View>

                  <View style={[styles.tarjetaCobroDetalle, { borderTopColor: tokens.borde }]}>
                    <View style={styles.tarjetaCobroDato}>
                      <Text style={[styles.tarjetaCobroEtiqueta, { color: tokens.textoSuave }]}>Proyecto y lote</Text>
                      <Text style={[styles.tdProyecto, { color: tokens.texto }]} numberOfLines={1}>
                        {item.proyectoTitulo || 'Proyecto'}
                      </Text>
                      <Text style={[styles.tdSub, { color: tokens.textoSuave }]}>
                        Mz. {item.manzana || '-'} · Lote {item.loteNumero || '-'}
                      </Text>
                    </View>
                    <View style={[styles.tarjetaCobroDato, styles.tarjetaCobroDatoDerecha]}>
                      <Text style={[styles.tarjetaCobroEtiqueta, { color: tokens.textoSuave }]}>Saldo pendiente</Text>
                      <Text style={[styles.tdMonto, { color: tokens.texto }]}>
                        S/ {formatearMonto(item.saldoPendiente)}
                      </Text>
                      <Text style={[styles.tdSub, { color: tokens.textoSuave }]}>
                        Cuota {item.cuotaNumero}/{item.totalCuotas}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.tarjetaCobroAcciones}>
                    <View style={styles.tarjetaCobroVencimientoWrap}>
                      <Text style={[styles.tarjetaCobroEtiqueta, { color: tokens.textoSuave }]}>Vencimiento</Text>
                      <View style={styles.tarjetaCobroFechaFila}>
                        <Text style={[styles.tdFecha, { color: esVencido ? tokens.error : tokens.texto }]}>
                          {item.fechaVencimiento || '-'}
                        </Text>
                        {esVencido ? (
                          <View style={[styles.badgeDias, { backgroundColor: tokens.errorSuave }]}>
                            <Text style={[styles.badgeDiasText, { color: tokens.error }]}>
                              {item.diasVencido} d de atraso
                            </Text>
                          </View>
                        ) : item.diasVencido >= -7 ? (
                          <View style={[styles.badgeDias, { backgroundColor: tokens.advertenciaSuave }]}>
                            <Text style={[styles.badgeDiasText, { color: tokens.advertencia }]}>
                              En {Math.abs(item.diasVencido)} d
                            </Text>
                          </View>
                        ) : (
                          <View style={[styles.badgeDias, { backgroundColor: tokens.superficieSuave }]}>
                            <Text style={[styles.badgeDiasText, { color: tokens.textoSuave }]}>
                              En {Math.abs(item.diasVencido)} d
                            </Text>
                          </View>
                        )}
                      </View>
                    </View>
                    <TouchableOpacity
                      style={[styles.btnCobrar, { backgroundColor: tokens.primario }]}
                      onPress={() => handleCobrar(item)}
                      activeOpacity={0.8}
                    >
                      <Text style={[styles.btnCobrarText, { color: tokens.textoSobrePrimario }]}>Registrar pago</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })}
          </ScrollView>
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator={true} contentContainerStyle={{ minWidth: '100%' }}>
            <View style={{ minWidth: 960, width: '100%' }}>
              {/* ENCABEZADOS ORDENABLES (CLIC PARA ORDENAR) */}
              <View style={[styles.tableHeaderRow, { backgroundColor: tokens.fondo, borderBottomColor: tokens.borde }]}>
                {/* 1. Cliente */}
                <TouchableOpacity
                  style={[styles.thCell, { flex: 2.2 }]}
                  onPress={() => alternarOrden('cliente')}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.thText, { color: tokens.texto }]}>
                    Cliente / Titular {renderIconoOrden('cliente')}
                  </Text>
                </TouchableOpacity>

                {/* 2. Terreno / Lote */}
                <TouchableOpacity
                  style={[styles.thCell, { flex: 2 }]}
                  onPress={() => alternarOrden('lote')}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.thText, { color: tokens.texto }]}>
                    Proyecto y Terreno {renderIconoOrden('lote')}
                  </Text>
                </TouchableOpacity>

                {/* 3. Cuota */}
                <TouchableOpacity
                  style={[styles.thCell, { width: 90, justifyContent: 'center' }]}
                  onPress={() => alternarOrden('cuota')}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.thText, { textAlign: 'center', color: tokens.texto }]}>
                    Cuota {renderIconoOrden('cuota')}
                  </Text>
                </TouchableOpacity>

                {/* 4. Monto (S/) */}
                <TouchableOpacity
                  style={[styles.thCell, { width: 120, justifyContent: 'flex-end' }]}
                  onPress={() => alternarOrden('monto')}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.thText, { textAlign: 'right', color: tokens.texto }]}>
                    Saldo pendiente {renderIconoOrden('monto')}
                  </Text>
                </TouchableOpacity>

                {/* 5. Fecha Vencimiento */}
                <TouchableOpacity
                  style={[styles.thCell, { width: 130, justifyContent: 'center' }]}
                  onPress={() => alternarOrden('fecha')}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.thText, { textAlign: 'center', color: tokens.texto }]}>
                    Vencimiento {renderIconoOrden('fecha')}
                  </Text>
                </TouchableOpacity>

                {/* 6. Días Vencido (Requisito clave: ordenado por días vencidos) */}
                <TouchableOpacity
                  style={[styles.thCell, { width: 120, justifyContent: 'center' }]}
                  onPress={() => alternarOrden('dias')}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.thText, { textAlign: 'center', color: tokens.texto }]}>
                    Atraso / Días {renderIconoOrden('dias')}
                  </Text>
                </TouchableOpacity>

                {/* 7. Estado */}
                <TouchableOpacity
                  style={[styles.thCell, { width: 110, justifyContent: 'center' }]}
                  onPress={() => alternarOrden('estado')}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.thText, { textAlign: 'center', color: tokens.texto }]}>
                    Estado {renderIconoOrden('estado')}
                  </Text>
                </TouchableOpacity>

                {/* 8. Acciones */}
                <View style={[styles.thCell, { width: 130, justifyContent: 'center' }]}>
                  <Text style={[styles.thText, { textAlign: 'center', color: tokens.texto }]}>Acción</Text>
                </View>
              </View>

              {/* FILAS DE DATOS */}
              <ScrollView style={{ maxHeight: 520 }} nestedScrollEnabled>
                {itemsFiltrados.map((item, idx) => {
                  const esVencido = item.estado === 'Vencido';
                  return (
                    <View
                      key={item.id}
                      style={[
                        styles.tableRow,
                        {
                          backgroundColor: idx % 2 === 0 ? tokens.card : tokens.tablaFilaAlterna,
                          borderBottomColor: tokens.borde,
                        },
                      ]}
                    >
                      {/* Cliente */}
                      <View style={[styles.tdCell, { flex: 2.2 }]}>
                        <Text style={[styles.tdCliente, { color: tokens.texto }]} numberOfLines={1}>
                          {item.clienteNombre || 'Sin cliente asignado'}
                        </Text>
                        <Text style={[styles.tdSub, { color: tokens.textoSuave }]}>
                          Documento: {item.clienteDocumento || '-'}
                        </Text>
                        {item.clienteTelefono ? (
                          <Text style={[styles.tdSub, { color: tokens.textoSuave }]} numberOfLines={1}>
                            Teléfono: {item.clienteTelefono}
                          </Text>
                        ) : null}
                      </View>

                      {/* Lote */}
                      <View style={[styles.tdCell, { flex: 2 }]}>
                        <Text style={[styles.tdProyecto, { color: tokens.texto }]} numberOfLines={1}>
                          {item.proyectoTitulo || 'Proyecto'}
                        </Text>
                        <Text style={[styles.tdSub, { color: tokens.textoSuave }]}>
                          Mz. {item.manzana || '-'} · Lote {item.loteNumero || '-'}
                        </Text>
                      </View>

                      {/* Cuota */}
                      <View style={[styles.tdCell, { width: 90, alignItems: 'center' }]}>
                        <View style={[styles.badgeCuota, { backgroundColor: tokens.primarioSuave, borderColor: tokens.borde }]}>
                          <Text style={[styles.badgeCuotaText, { color: tokens.primario }]}>
                            {String(item.cuotaNumero).padStart(2, '0')}/{item.totalCuotas || 12}
                          </Text>
                        </View>
                      </View>

                      {/* Monto */}
                      <View style={[styles.tdCell, { width: 120, alignItems: 'flex-end' }]}>
                        <Text style={[styles.tdMonto, { color: tokens.texto }]}>
                          S/ {formatearMonto(item.saldoPendiente)}
                        </Text>
                      </View>

                      {/* Fecha Vencimiento */}
                      <View style={[styles.tdCell, { width: 130, alignItems: 'center' }]}>
                        <Text style={[styles.tdFecha, { color: esVencido ? tokens.error : tokens.texto }]}>
                          {item.fechaVencimiento || '-'}
                        </Text>
                      </View>

                      {/* Días Vencido / Atraso */}
                      <View style={[styles.tdCell, { width: 120, alignItems: 'center' }]}>
                        {esVencido ? (
                          <View style={[styles.badgeDias, { backgroundColor: tokens.errorSuave }]}>
                            <Text style={[styles.badgeDiasText, { color: tokens.error }]}>
                              {item.diasVencido} d de atraso
                            </Text>
                          </View>
                        ) : item.diasVencido >= -7 ? (
                          <View style={[styles.badgeDias, { backgroundColor: tokens.advertenciaSuave }]}>
                            <Text style={[styles.badgeDiasText, { color: tokens.advertencia }]}>
                              En {Math.abs(item.diasVencido)} d
                            </Text>
                          </View>
                        ) : (
                          <View style={[styles.badgeDias, { backgroundColor: tokens.superficieSuave }]}>
                            <Text style={[styles.badgeDiasText, { color: tokens.textoSuave }]}>
                              En {Math.abs(item.diasVencido)} d
                            </Text>
                          </View>
                        )}
                      </View>

                      {/* Estado */}
                      <View style={[styles.tdCell, { width: 110, alignItems: 'center' }]}>
                        <View
                          style={[
                            styles.badgeEstado,
                            { backgroundColor: esVencido ? tokens.errorSuave : tokens.advertenciaSuave },
                          ]}
                        >
                          <Text
                            style={[
                              styles.badgeEstadoText,
                              { color: esVencido ? tokens.error : tokens.advertencia },
                            ]}
                          >
                            {item.estado}
                          </Text>
                        </View>
                      </View>

                      {/* Acción Cobrar */}
                      <View style={[styles.tdCell, { width: 130, alignItems: 'center' }]}>
                        <TouchableOpacity
                          style={[styles.btnCobrar, { backgroundColor: tokens.primario }]}
                          onPress={() => handleCobrar(item)}
                          activeOpacity={0.8}
                        >
                          <Text style={[styles.btnCobrarText, { color: tokens.textoSobrePrimario }]}>Registrar pago</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  );
                })}
              </ScrollView>
            </View>
          </ScrollView>
        )}

        {/* Resumen al pie de la tabla */}
        {!cargando && !errorCarga && itemsFiltrados.length > 0 && (
        <View style={[styles.tableFooter, { backgroundColor: tokens.fondo, borderTopColor: tokens.borde }]}>
          <Text style={[styles.tableFooterText, { color: tokens.textoSuave }]}>
            Mostrando <Text style={{ fontWeight: '700', color: tokens.texto }}>{itemsFiltrados.length}</Text> cuotas
          </Text>
          <Text style={[styles.tableFooterMonto, { color: tokens.primario }]}>
            Total: S/{' '}
            {formatearMonto(itemsFiltrados.reduce((acc, cobro) => acc + cobro.saldoPendiente, 0))}
          </Text>
        </View>
        )}
      </View>

      <AppModal
        visible={mostrarModalFechas}
        onClose={() => setMostrarModalFechas(false)}
        size="md"
        accessibilityLabel="Seleccionar rango de fechas para cobros"
      >
        <AppModal.Header
          title="Filtrar por fechas"
          subtitle="Elige un rango o usa un acceso rápido"
          icon={<CalendarDays size={18} color={tokens.primario} />}
          onClose={() => setMostrarModalFechas(false)}
        />
        <AppModal.Body scrollable={false}>
          <View style={styles.fechaInputs}>
            <View style={styles.fechaInputWrap}>
              <ControlFecha
                label="Desde"
                value={fechaDesdeBorrador}
                onChangeText={setFechaDesdeBorrador}
                placeholder="Seleccionar inicio"
                defaultToday={false}
              />
            </View>
            <View style={styles.fechaInputWrap}>
              <ControlFecha
                label="Hasta"
                value={fechaHastaBorrador}
                onChangeText={setFechaHastaBorrador}
                placeholder="Seleccionar fin"
                defaultToday={false}
              />
            </View>
          </View>
          {rangoBorradorInvalido && (
            <Text style={[styles.filtroError, { color: tokens.error }]}>
              Verifica que las fechas sean válidas y que el inicio no sea posterior al fin.
            </Text>
          )}
          <Text style={[styles.accesosRapidosTitulo, { color: tokens.texto }]}>Accesos rápidos</Text>
          <View style={styles.accesosRapidos}>
            {([
              ['hoy', 'Hoy'],
              ['proximos', 'Próximos 7 días'],
              ['mes', 'Este mes'],
            ] as const).map(([preset, label]) => (
              <TouchableOpacity
                key={preset}
                style={[
                  styles.accesoRapidoButton,
                  { borderColor: tokens.borde, backgroundColor: tokens.superficieSuave },
                ]}
                onPress={() => aplicarAccesoRapidoFecha(preset)}
                activeOpacity={0.75}
              >
                <Text style={[styles.accesoRapidoTexto, { color: tokens.primario }]}>{label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </AppModal.Body>
        <AppModal.Footer>
          <TouchableOpacity
            style={[styles.modalSecondaryButton, { borderColor: tokens.borde }]}
            onPress={() => {
              setFechaDesdeBorrador('');
              setFechaHastaBorrador('');
            }}
            activeOpacity={0.75}
          >
            <Text style={[styles.modalSecondaryText, { color: tokens.textoSuave }]}>Quitar fechas</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.modalPrimaryButton,
              { backgroundColor: tokens.primario, opacity: rangoBorradorInvalido ? 0.5 : 1 },
            ]}
            disabled={rangoBorradorInvalido}
            onPress={() => {
              setFechaDesde(fechaDesdeBorrador);
              setFechaHasta(fechaHastaBorrador);
              setMostrarModalFechas(false);
            }}
            activeOpacity={0.8}
          >
            <Text style={[styles.modalPrimaryText, { color: tokens.textoSobrePrimario }]}>Aplicar</Text>
          </TouchableOpacity>
        </AppModal.Footer>
      </AppModal>

      <AppModal
        visible={mostrarModalEstado}
        onClose={() => setMostrarModalEstado(false)}
        size="sm"
        accessibilityLabel="Seleccionar estado de cobros"
      >
        <AppModal.Header
          title="Estado de las cuotas"
          subtitle="Selecciona qué cobros mostrar"
          icon={<Filter size={18} color={tokens.primario} />}
          onClose={() => setMostrarModalEstado(false)}
        />
        <AppModal.Body scrollable={false}>
          {([
            ['todos', 'Todos', 'Mostrar cuotas vencidas y próximas a vencer'],
            ['vencidos', 'Vencidos', 'Mostrar cuotas que ya superaron su fecha de pago'],
            ['por_vencer', 'Por vencer', 'Mostrar cuotas pendientes dentro de los próximos 7 días'],
          ] as const).map(([value, title, description]) => {
            const seleccionado = filtroEstadoFechas === value;
            return (
              <TouchableOpacity
                key={value}
                style={[
                  styles.estadoOption,
                  {
                    borderColor: seleccionado ? tokens.primario : tokens.borde,
                    backgroundColor: seleccionado ? tokens.primarioSuave : tokens.superficie,
                  },
                ]}
                onPress={() => {
                  setFiltroEstadoFechas(value);
                  setMostrarModalEstado(false);
                }}
                activeOpacity={0.75}
                accessibilityRole="button"
                accessibilityState={{ selected: seleccionado }}
              >
                <View style={styles.estadoOptionTexto}>
                  <Text style={[styles.estadoOptionTitulo, { color: tokens.texto }]}>{title}</Text>
                  <Text style={[styles.estadoOptionDetalle, { color: tokens.textoSuave }]}>{description}</Text>
                </View>
                {seleccionado && <Check size={18} color={tokens.primario} />}
              </TouchableOpacity>
            );
          })}
        </AppModal.Body>
      </AppModal>

      <AppModal
        visible={mostrarModalBusqueda}
        onClose={() => setMostrarModalBusqueda(false)}
        size="sm"
        accessibilityLabel="Buscar cobros"
      >
        <AppModal.Header
          title="Buscar cobros"
          subtitle="Cliente, documento, proyecto, manzana, lote o cuota"
          icon={<Search size={18} color={tokens.primario} />}
          onClose={() => setMostrarModalBusqueda(false)}
        />
        <AppModal.Body scrollable={false}>
          <View style={[styles.searchModalInput, { backgroundColor: tokens.campoFondo }]}>
            <Search size={17} color={tokens.textoSuave} />
            <TextInput
              autoFocus
              style={[styles.searchInput, { color: tokens.texto }]}
              placeholder="Escribe para buscar"
              placeholderTextColor={tokens.campoPlaceholder}
              value={busqueda}
              onChangeText={setBusqueda}
              accessibilityLabel="Texto para buscar cobros"
            />
            {busqueda.length > 0 && (
              <TouchableOpacity
                onPress={() => setBusqueda('')}
                accessibilityRole="button"
                accessibilityLabel="Limpiar búsqueda"
                hitSlop={8}
              >
                <X size={16} color={tokens.textoSuave} />
              </TouchableOpacity>
            )}
          </View>
        </AppModal.Body>
      </AppModal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 14,
    gap: 12,
  },
  headerCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    gap: 12,
  },
  headerTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 10,
  },
  headerTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    minWidth: 0,
  },
  headerTextos: {
    flex: 1,
    minWidth: 0,
  },
  headerBadgeIcon: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  headerTitleCompact: {
    fontSize: 16,
  },
  btnActualizar: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  kpiCard: {
    flex: 1,
    minWidth: 170,
    borderRadius: 10,
    borderWidth: 1,
    padding: 12,
    gap: 4,
  },
  kpiLabel: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  kpiValue: {
    fontSize: 19,
    fontWeight: '900',
    letterSpacing: -0.5,
  },
  kpiSub: {
    fontSize: 11,
    fontWeight: '500',
  },
  filtroAcciones: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  filtroSelector: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 21,
  },
  fechaInputs: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  fechaInputWrap: {
    flex: 1,
    minWidth: 190,
  },
  filtroError: {
    fontSize: 12,
    marginTop: 8,
  },
  accesosRapidosTitulo: {
    fontSize: 12,
    fontWeight: '700',
    marginTop: 20,
    marginBottom: 8,
  },
  accesosRapidos: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  accesoRapidoButton: {
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 8,
    borderWidth: 1,
  },
  accesoRapidoTexto: {
    fontSize: 12,
    fontWeight: '700',
  },
  modalSecondaryButton: {
    minHeight: 38,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
  },
  modalSecondaryText: {
    fontSize: 12,
    fontWeight: '700',
  },
  modalPrimaryButton: {
    minHeight: 38,
    minWidth: 100,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 18,
    borderRadius: 8,
  },
  modalPrimaryText: {
    fontSize: 12,
    fontWeight: '700',
  },
  estadoOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    padding: 12,
    marginBottom: 8,
    borderRadius: 9,
    borderWidth: 1,
  },
  estadoOptionTexto: {
    flex: 1,
  },
  estadoOptionTitulo: {
    fontSize: 13,
    fontWeight: '700',
  },
  estadoOptionDetalle: {
    fontSize: 11,
    lineHeight: 16,
    marginTop: 3,
  },
  searchModalInput: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    padding: 0,
    ...(Platform.OS === 'web' ? ({ outlineWidth: 0 } as any) : {}),
  },
  tableContainer: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1,
    overflow: 'hidden',
  },
  tableHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  thCell: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 6,
  },
  thText: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  headerSortActive: {
    fontSize: 11,
    fontWeight: '900',
  },
  headerSortInactive: {
    fontSize: 11,
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderBottomWidth: 1,
  },
  tdCell: {
    paddingHorizontal: 6,
    justifyContent: 'center',
  },
  tdCliente: {
    fontSize: 13,
    fontWeight: '700',
  },
  tdProyecto: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  tdSub: {
    fontSize: 11,
    marginTop: 2,
  },
  badgeCuota: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
  },
  badgeCuotaText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  tdMonto: {
    fontSize: 13.5,
    fontWeight: '800',
  },
  tdFecha: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  badgeDias: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  badgeDiasText: {
    fontSize: 11,
    fontWeight: '600',
  },
  badgeEstado: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  badgeEstadoText: {
    fontSize: 11,
    fontWeight: '700',
  },
  btnCobrar: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    minHeight: 44,
    justifyContent: 'center',
    borderRadius: 8,
  },
  btnCobrarText: {
    fontSize: 12,
    fontWeight: '800',
  },
  listaMovil: {
    flex: 1,
  },
  listaMovilContenido: {
    padding: 10,
    gap: 10,
  },
  tarjetaCobroMovil: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
    gap: 12,
  },
  tarjetaCobroEncabezado: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  tarjetaCobroCliente: {
    flex: 1,
    minWidth: 0,
  },
  tarjetaCobroDetalle: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    borderTopWidth: 1,
    paddingTop: 10,
  },
  tarjetaCobroDato: {
    flex: 1,
    minWidth: 0,
  },
  tarjetaCobroDatoDerecha: {
    alignItems: 'flex-end',
  },
  tarjetaCobroEtiqueta: {
    fontSize: 10,
    fontWeight: '600',
    marginBottom: 3,
  },
  tarjetaCobroAcciones: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  tarjetaCobroVencimientoWrap: {
    flex: 1,
    minWidth: 140,
  },
  tarjetaCobroFechaFila: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  loadingBox: {
    padding: 40,
    alignItems: 'center',
    gap: 12,
  },
  loadingText: {
    fontSize: 13,
  },
  emptyBox: {
    padding: 40,
    alignItems: 'center',
    gap: 6,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '800',
  },
  emptySub: {
    fontSize: 12,
    textAlign: 'center',
    maxWidth: 400,
  },
  tableFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderTopWidth: 1,
  },
  tableFooterText: {
    fontSize: 12,
  },
  tableFooterMonto: {
    fontSize: 14,
    fontWeight: '900',
  },
});

export default CobrosScreen;
