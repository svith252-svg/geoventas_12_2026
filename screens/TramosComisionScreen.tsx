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
} from 'react-native';
import { useResponsive } from '../hooks/useResponsive';
import {
  Percent,
  PlusCircle,
  Edit3,
  Trash2,
  RefreshCw,
  Calculator,
  Building2,
  CheckCircle2,
  ChevronLeft,
  ArrowRight,
  ShieldCheck,
  Info,
  DollarSign,
  Layers,
  Sparkles,
  UserCheck,
  User,
  Users,
  Search,
  X,
  CreditCard,
  Phone,
  FileSpreadsheet,
  Save,
  Check,
  Plus,
} from 'lucide-react-native';
import { Colors } from '../constants/Colors';
import { useTheme } from '../services/themeService';
import { useMarcoPaginaContext } from '../components/ui/MarcoPagina';
import { Layout } from '../constants/Layout';
import { Fonts } from '../constants/Typography';
import {
  Button,
  Input,
  MoneyInput,
  ThemedTextInput,
  Select,
  Card,
  AppModal,
  Toast,
  EmptyState,
} from '../components/ui';
import api from '../services/api';
import { TramoComision, RegistrarTramoComisionDto, Proyecto, Asesor } from '../types';
import { formatCurrency } from '../utils/format';
import { useTranslation } from 'react-i18next';
import { SCREENS } from '../constants/Screens';

export interface TramosComisionScreenProps {
  onBack?: () => void;
  onNavigate?: (screenName: string, params?: any) => void;
}

export interface ExcelRowItem {
  key: string;
  id?: number;
  proyectoId: string;
  proyectoNombre: string;
  asesorId: string;
  asesorNombre: string;
  porcentaje: number;
  porcentajeStr: string;
  monto: number;
  montoStr: string;
  montoMinimo: number;
  isModified: boolean;
  isNew: boolean;
  isSaving: boolean;
}

export const TramosComisionScreen: React.FC<TramosComisionScreenProps> = ({
  onBack,
  onNavigate,
}) => {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const tokens = theme.tokens;
  const { estiloScrollContenido } = useMarcoPaginaContext();
  const styles = useMemo(() => crearEstilos(tokens), [tokens]);
  const { isMobile } = useResponsive();

  // Catálogos
  const [proyectos, setProyectos] = useState<Proyecto[]>([]);
  const [asesores, setAsesores] = useState<Asesor[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [isSavingAll, setIsSavingAll] = useState<boolean>(false);

  // Filas en formato Hoja de Cálculo Excel
  const [rows, setRows] = useState<ExcelRowItem[]>([]);

  // Filtros rápidos
  const [filtroProyecto, setFiltroProyecto] = useState<string>('todos');
  const [filtroAsesor, setFiltroAsesor] = useState<string>('todos');

  // Estado del Simulador interactivo en pantalla
  const [simProyectoId, setSimProyectoId] = useState<string>('');
  const [simAsesor, setSimAsesor] = useState<Asesor | null>(null);
  const [simMontoLote, setSimMontoLote] = useState<string>('50000');
  const [simMontoLoteNum, setSimMontoLoteNum] = useState<number>(50000);
  const [simResultado, setSimResultado] = useState<{
    porcentaje: number;
    comision: number;
    tramoNombre: string;
  } | null>(null);

  // Modal Búsqueda de Asesor para fila específica o simulador
  const [modalAsesorVisible, setModalAsesorVisible] = useState<boolean>(false);
  const [searchAsesorQuery, setSearchAsesorQuery] = useState<string>('');
  const [activeRowKeyForAsesor, setActiveRowKeyForAsesor] = useState<string | null>(null);

  // Toast
  const [toastVisible, setToastVisible] = useState<boolean>(false);
  const [toastMsg, setToastMsg] = useState<string>('');
  const [toastType, setToastType] = useState<'success' | 'error' | 'info'>('info');

  const showToast = (msg: string, type: 'success' | 'error' | 'info' = 'info') => {
    setToastMsg(msg);
    setToastType(type);
    setToastVisible(true);
  };

  // Cargar Tramos desde BD y convertirlos en filas de Excel
  const cargarDatos = useCallback(async (isRefresh = false) => {
    if (isRefresh) setIsRefreshing(true);
    else setIsLoading(true);

    try {
      const [tramosSettled, proyectosSettled, asesoresSettled] = await Promise.allSettled([
        api.getTramosComision(),
        api.getProyectos(),
        api.getAsesores(),
      ]);

      // 1. Catálogo de Proyectos
      if (
        proyectosSettled.status === 'fulfilled' &&
        proyectosSettled.value?.success &&
        Array.isArray(proyectosSettled.value.data) &&
        proyectosSettled.value.data.length > 0
      ) {
        setProyectos(proyectosSettled.value.data);
      } else {
        setProyectos((prev) =>
          prev.length > 0
            ? prev
            : ([
                {
                  id: 'p31967',
                  titulo: 'Las brisas del titicaca',
                  title: 'Las brisas del titicaca',
                  ubicacion: 'Bagua',
                  totalLotes: 27,
                  lotesDisponibles: 27,
                  activo: true,
                } as Proyecto,
              ])
        );
      }

      // 2. Catálogo de Asesores
      if (
        asesoresSettled.status === 'fulfilled' &&
        asesoresSettled.value?.success &&
        Array.isArray(asesoresSettled.value.data) &&
        asesoresSettled.value.data.length > 0
      ) {
        const asrs = asesoresSettled.value.data;
        setAsesores(asrs);
        setSimAsesor((prev) => asrs.find((a) => a.id === prev?.id) || asrs[0] || null);
      }

      // 3. Tramos de Comisión de la BD
      if (
        tramosSettled.status === 'fulfilled' &&
        tramosSettled.value?.success &&
        Array.isArray(tramosSettled.value.data) &&
        tramosSettled.value.data.length > 0
      ) {
        const mappedRows: ExcelRowItem[] = tramosSettled.value.data.map((t, idx) => ({
          key: `row-${t.id || idx}`,
          id: t.id,
          proyectoId: t.proyectoId || '',
          proyectoNombre: t.proyectoNombre || 'Todos los Proyectos',
          asesorId: t.asesorId || '',
          asesorNombre: t.asesorNombre || 'Todos los Asesores',
          porcentaje: t.porcentaje,
          porcentajeStr: String(t.porcentaje),
          monto: t.montoMaximo ?? (t.montoMinimo || 30000),
          montoStr: String(t.montoMaximo ?? (t.montoMinimo || 30000)),
          montoMinimo: t.montoMinimo,
          isModified: false,
          isNew: false,
          isSaving: false,
        }));
        setRows(mappedRows);
      } else {
        setRows([]);
      }
    } catch (error) {
      console.error('Error al cargar tramos de comisión:', error);
      showToast('No se pudieron cargar todos los datos.', 'error');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    cargarDatos();
  }, [cargarDatos]);

  // Actualizar simulador cuando cambian las filas o los valores de prueba
  useEffect(() => {
    if (simMontoLoteNum <= 0 || rows.length === 0) {
      setSimResultado(null);
      return;
    }

    const match = rows.filter(r => !r.isNew && !r.isModified &&
      (!r.proyectoId || r.proyectoId === simProyectoId) &&
      (!r.asesorId || r.asesorId === simAsesor?.id) &&
      simMontoLoteNum >= r.montoMinimo && simMontoLoteNum <= r.monto)
      .sort((a, b) => Number(!!b.asesorId) - Number(!!a.asesorId) || Number(!!b.proyectoId) - Number(!!a.proyectoId))[0];
    setSimResultado(null);

    if (match) {
      const com = (simMontoLoteNum * match.porcentaje) / 100;
      setSimResultado({
        porcentaje: match.porcentaje,
        comision: com,
        tramoNombre: `${match.porcentaje}% (${match.proyectoNombre} • Hasta ${formatCurrency(match.monto)})`,
      });
    }
  }, [simMontoLoteNum, simProyectoId, simAsesor, rows]);

  // Opciones de Proyectos para celda Excel
  const proyectoSelectOptions = useMemo(() => {
    return [
      { label: 'Todos los Proyectos (General)', value: '' },
      ...proyectos.map((p) => ({
        label: p.titulo || p.title || `Proyecto ${p.id}`,
        value: p.id,
      })),
    ];
  }, [proyectos]);

  // Opciones de Asesores para celda Excel
  const asesorSelectOptions = useMemo(() => {
    return [
      { label: 'Todos los Asesores (Global)', value: '' },
      ...asesores.map((a) => ({
        label: a.nombre || a.name || `Asesor ${a.id}`,
        value: a.id,
      })),
    ];
  }, [asesores]);

  // Filtrado de Asesores en modal de búsqueda
  const filteredAsesores = useMemo(() => {
    const q = searchAsesorQuery.trim().toLowerCase();
    if (!q) return asesores;
    return asesores.filter((a) => {
      const nom = (a.nombre || a.name || '').toLowerCase();
      const dni = (a.dni || '').toLowerCase();
      const tel = (a.telefono || a.phone || '').toLowerCase();
      return nom.includes(q) || dni.includes(q) || tel.includes(q);
    });
  }, [asesores, searchAsesorQuery]);

  // Agregar nueva fila estilo Excel
  const handleAddRow = (presetPorc?: number) => {
    let p = 5.0;
    let m = 30000;
    if (presetPorc === 10) {
      p = 10.0;
      m = 80000;
    } else if (presetPorc === 12) {
      p = 12.0;
      m = 120000;
    } else if (rows.length > 0) {
      const last = rows[rows.length - 1];
      p = Math.min(100, last.porcentaje + 2);
      m = last.monto + 30000;
    }

    const newRow: ExcelRowItem = {
      key: `new-${Date.now()}-${Math.random()}`,
      proyectoId: '',
      proyectoNombre: 'Todos los Proyectos',
      asesorId: '',
      asesorNombre: 'Todos los Asesores',
      porcentaje: p,
      porcentajeStr: String(p),
      monto: m,
      montoStr: String(m),
      montoMinimo: 0,
      isModified: true,
      isNew: true,
      isSaving: false,
    };

    setRows((prev) => [...prev, newRow]);
    showToast(`Fila agregada (${p}% - S/ ${m.toLocaleString()}). Haz clic en Guardar.`, 'info');
  };

  // Modificar valor de una celda en una fila
  const handleUpdateRowCell = (key: string, field: keyof ExcelRowItem, value: any) => {
    setRows((prev) =>
      prev.map((row) => {
        if (row.key !== key) return row;
        const updated = { ...row, [field]: value, isModified: true };

        if (field === 'proyectoId') {
          const matchProj = proyectos.find((p) => p.id === value);
          updated.proyectoNombre = matchProj ? (matchProj.titulo || matchProj.title || 'Proyecto') : 'Todos los Proyectos';
        }

        if (field === 'asesorId') {
          const matchAsr = asesores.find((a) => a.id === value);
          updated.asesorNombre = matchAsr ? (matchAsr.nombre || matchAsr.name || 'Asesor') : 'Todos los Asesores';
        }

        if (field === 'porcentajeStr') {
          const num = parseFloat(String(value).replace(',', '.'));
          updated.porcentaje = isNaN(num) ? 0 : num;
        }

        if (field === 'montoStr') {
          const num = parseFloat(String(value).replace(/[^0-9.]/g, ''));
          updated.monto = isNaN(num) ? 0 : num;
        }

        return updated;
      })
    );
  };

  // Abrir selector de asesor para una fila específica o simulador
  const handleOpenAsesorModalForRow = (key: string | null) => {
    setActiveRowKeyForAsesor(key);
    setSearchAsesorQuery('');
    setModalAsesorVisible(true);
  };

  // Asignar asesor desde el modal
  const handleSelectAsesorFromModal = (asr: Asesor) => {
    if (activeRowKeyForAsesor === 'simulador') {
      setSimAsesor(asr);
    } else if (activeRowKeyForAsesor) {
      handleUpdateRowCell(activeRowKeyForAsesor, 'asesorId', asr.id);
      handleUpdateRowCell(activeRowKeyForAsesor, 'asesorNombre', asr.nombre || asr.name || 'Asesor');
    }
    setModalAsesorVisible(false);
  };

  // Guardar una fila individual en la base de datos SQL
  const handleSaveRow = async (row: ExcelRowItem) => {
    if (row.porcentaje <= 0 || row.porcentaje > 100) {
      showToast('El porcentaje debe estar entre 0.1% y 100%.', 'error');
      return;
    }
    if (row.monto <= 0) {
      showToast('El monto debe ser mayor a 0.', 'error');
      return;
    }

    setRows((prev) =>
      prev.map((r) => (r.key === row.key ? { ...r, isSaving: true } : r))
    );

    try {
      const dto: RegistrarTramoComisionDto = {
        nombre: `Tramo ${row.porcentaje}% (Hasta S/ ${row.monto.toLocaleString()})`,
        montoMinimo: row.montoMinimo || 0,
        montoMaximo: row.monto,
        porcentaje: row.porcentaje,
        proyectoId: row.proyectoId || null,
        asesorId: row.asesorId || null,
        asesorNombre: row.asesorId ? row.asesorNombre : null,
        descripcion: `Regla de comisión Excel: Proyecto ${row.proyectoNombre}, Asesor ${row.asesorNombre}, ${row.porcentaje}%, Monto S/ ${row.monto}`,
        orden: 1,
      };

      if (row.id) {
        const res = await api.actualizarTramoComision(row.id, dto);
        if (res.success) {
          showToast(`Fila ${row.porcentaje}% guardada en la base de datos.`, 'success');
          setRows((prev) =>
            prev.map((r) =>
              r.key === row.key ? { ...r, isModified: false, isSaving: false } : r
            )
          );
        } else {
          showToast(res.message || 'Error al actualizar fila.', 'error');
        }
      } else {
        const res = await api.crearTramoComision(dto);
        if (res.success && res.data) {
          showToast(`Nueva fila ${row.porcentaje}% registrada en BD SQL Server.`, 'success');
          setRows((prev) =>
            prev.map((r) =>
              r.key === row.key
                ? { ...r, id: res.data.id, isModified: false, isNew: false, isSaving: false }
                : r
            )
          );
        } else {
          showToast(res.message || 'Error al crear fila.', 'error');
        }
      }
    } catch (err: any) {
      showToast(err.message || 'Error de conexión al guardar.', 'error');
    } finally {
      setRows((prev) =>
        prev.map((r) => (r.key === row.key ? { ...r, isSaving: false } : r))
      );
    }
  };

  // Guardar TODAS las filas modificadas a la vez
  const handleSaveAll = async () => {
    const modifiedRows = rows.filter((r) => r.isModified || r.isNew);
    if (modifiedRows.length === 0) {
      showToast('No hay cambios pendientes por guardar.', 'info');
      return;
    }

    setIsSavingAll(true);
    let guardados = 0;

    for (const r of modifiedRows) {
      try {
        const dto: RegistrarTramoComisionDto = {
          nombre: `Tramo ${r.porcentaje}% (Hasta S/ ${r.monto.toLocaleString()})`,
          montoMinimo: r.montoMinimo || 0,
          montoMaximo: r.monto,
          porcentaje: r.porcentaje,
          proyectoId: r.proyectoId || null,
          asesorId: r.asesorId || null,
          asesorNombre: r.asesorId ? r.asesorNombre : null,
          descripcion: `Excel comisiones: ${r.proyectoNombre} • ${r.asesorNombre} • ${r.porcentaje}% • S/ ${r.monto}`,
          orden: 1,
        };

        if (r.id) {
          const res = await api.actualizarTramoComision(r.id, dto);
          if (res.success) guardados++;
        } else {
          const res = await api.crearTramoComision(dto);
          if (res.success) guardados++;
        }
      } catch (e) {
        console.warn('Error guardando fila Excel:', e);
      }
    }

    setIsSavingAll(false);
    showToast(`Se guardaron exitosamente ${guardados} filas en la base de datos SQL.`, 'success');
    cargarDatos(true);
  };

  // Eliminar fila
  const handleDeleteRow = (row: ExcelRowItem) => {
    VentanaModal.alerta(
      'Eliminar Fila de Comisión',
      `¿Desea eliminar la regla de ${row.porcentaje}% (Monto: S/ ${row.monto.toLocaleString()})?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: async () => {
            if (row.id) {
              try {
                const res = await api.eliminarTramoComision(row.id);
                if (res.success) {
                  showToast('Fila eliminada de la base de datos.', 'success');
                }
              } catch (e) {
                console.warn('Error eliminando tramo:', e);
              }
            }
            setRows((prev) => prev.filter((r) => r.key !== row.key));
          },
        },
      ]
    );
  };

  // Filtrado de filas si el usuario aplica selector superior
  const displayedRows = useMemo(() => {
    return rows.filter((r) => {
      const matchProj = filtroProyecto === 'todos' || !r.proyectoId || r.proyectoId === filtroProyecto;
      const matchAsr = filtroAsesor === 'todos' || !r.asesorId || r.asesorId === filtroAsesor;
      return matchProj && matchAsr;
    });
  }, [rows, filtroProyecto, filtroAsesor]);

  return (
    <View style={styles.container}>
      {/* Barra superior con navegación */}
      <View style={styles.topHeader}>
        <View style={[styles.headerLeftCol, isMobile && { minWidth: 0, width: '100%' }]}>
          <View style={styles.titleIconBadge}>
            <FileSpreadsheet size={24} color={tokens.primario} />
          </View>
          <View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Text style={styles.screenTitle}>Planilla de Tramos de Comisión</Text>
              <View style={styles.excelTag}>
                <Text style={styles.excelTagText}>FORMATO EXCEL</Text>
              </View>
            </View>
            <Text style={styles.screenSubtitle}>
              Configura los montos y porcentajes (Proyecto, Asesor, Porcentaje, Monto) directamente en la hoja de cálculo
            </Text>
          </View>
        </View>

        <View style={styles.headerActionsRow}>
          {onNavigate && (
            <Button
              title="Ir a Planilla Liquidación"
              variant="outline"
              size="sm"
              onPress={() => onNavigate(SCREENS.PLANILLA_COMISION)}
              icon={<ArrowRight size={16} color={Colors.primary} />}
            />
          )}
          <TouchableOpacity
            style={styles.saveAllBtn}
            onPress={handleSaveAll}
            disabled={isSavingAll}
          >
            {isSavingAll ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <>
                <Save size={16} color="#FFFFFF" />
                <Text style={styles.saveAllBtnText}>Guardar Todo en BD</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[styles.scrollContent, estiloScrollContenido]}
        showsVerticalScrollIndicator={false}
      >
        {/* Barra de herramientas estilo Excel */}
        <Card style={styles.excelToolbarCard}>
          <View style={styles.toolbarInnerRow}>
            <View style={styles.toolbarLeftGroup}>
              <Text style={styles.toolbarTitle}>Filas de Comisión ({rows.length})</Text>

              <TouchableOpacity
                style={styles.toolbarAddBtn}
                onPress={() => handleAddRow()}
              >
                <Plus size={15} color="#FFFFFF" />
                <Text style={styles.toolbarAddBtnText}>+ Agregar Fila</Text>
              </TouchableOpacity>

              {/* Botones de acceso rápido estándar 5%, 10%, 12% */}
              <View style={styles.presetButtonsRow}>
                <TouchableOpacity
                  style={[styles.presetChip, { borderColor: '#10B981', backgroundColor: '#ECFDF5' }]}
                  onPress={() => handleAddRow(5)}
                >
                  <Text style={[styles.presetChipText, { color: '#047857' }]}>+ Fila 5%</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.presetChip, { borderColor: '#3B82F6', backgroundColor: '#EFF6FF' }]}
                  onPress={() => handleAddRow(10)}
                >
                  <Text style={[styles.presetChipText, { color: '#1D4ED8' }]}>+ Fila 10%</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.presetChip, { borderColor: '#8B5CF6', backgroundColor: '#F5F3FF' }]}
                  onPress={() => handleAddRow(12)}
                >
                  <Text style={[styles.presetChipText, { color: '#6D28D9' }]}>+ Fila 12%</Text>
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.toolbarRightGroup}>
              <TouchableOpacity
                onPress={() => cargarDatos(true)}
                style={styles.reloadBtn}
                accessibilityLabel="Refrescar datos"
              >
                <RefreshCw
                  size={16}
                  color={Colors.textSecondary}
                  style={isRefreshing ? { transform: [{ rotate: '45deg' }] } : undefined}
                />
              </TouchableOpacity>
            </View>
          </View>
        </Card>

        {/* TABLA ESTILO EXCEL (COLUMNAS: PROYECTO | ASESOR | PORCENTAJE | MONTO) */}
        <Card style={[styles.excelTableCard, isMobile && { overflow: 'visible' }]}>
          {isLoading ? (
            <View style={styles.loadingBox}>
              <ActivityIndicator size="large" color={tokens.primario} />
              <Text style={styles.loadingText}>Cargando hoja de cálculo de comisiones...</Text>
            </View>
          ) : displayedRows.length === 0 ? (
            <View style={styles.emptyTableBox}>
              <FileSpreadsheet size={44} color="#94A3B8" />
              <Text style={styles.emptyTableTitle}>No hay filas en la hoja de cálculo</Text>
              <Text style={styles.emptyTableSub}>
                Haz clic en "+ Agregar Fila" para comenzar a colocar montos y porcentajes.
              </Text>
              <TouchableOpacity
                style={styles.emptyAddBtn}
                onPress={() => handleAddRow(5)}
              >
                <Plus size={16} color="#FFFFFF" />
                <Text style={styles.emptyAddBtnText}>Crear Primera Fila (5%)</Text>
              </TouchableOpacity>
            </View>
          ) : isMobile ? (
            <View style={styles.listaTarjetasMovil}>
              {displayedRows.map((row, idx) => (
                <View
                  key={row.key}
                  style={[
                    styles.tarjetaTramoMovil,
                    row.isModified && styles.excelRowModified,
                  ]}
                >
                  <View style={styles.tarjetaTramoCabecera}>
                    <Text style={styles.tarjetaTramoTitulo}>Regla #{idx + 1}</Text>
                    {(row.isModified || row.isNew) && (
                      <View style={styles.insigniaSinGuardar}>
                        <Text style={styles.insigniaSinGuardarTexto}>Sin guardar</Text>
                      </View>
                    )}
                  </View>

                  <View>
                    <Text style={styles.etiquetaCampoMovil}>Proyecto</Text>
                    <Select
                      value={row.proyectoId}
                      onChange={(val) => handleUpdateRowCell(row.key, 'proyectoId', val)}
                      options={proyectoSelectOptions}
                    />
                  </View>

                  <View>
                    <Text style={styles.etiquetaCampoMovil}>Asesor</Text>
                    <View style={styles.filaAsesorMovil}>
                      <TouchableOpacity
                        style={[styles.advisorCellBtn, styles.selectorAsesorMovil]}
                        onPress={() => handleOpenAsesorModalForRow(row.key)}
                        activeOpacity={0.75}
                      >
                        <View style={styles.advisorCellAvatar}>
                          <User size={14} color={tokens.primario} />
                        </View>
                        <View style={{ flex: 1, minWidth: 0 }}>
                          <Text style={styles.advisorCellName} numberOfLines={1}>
                            {row.asesorId ? row.asesorNombre : 'Todos los Asesores (Global)'}
                          </Text>
                          <Text style={styles.advisorCellSub} numberOfLines={1}>
                            {row.asesorId ? 'Asesor Específico' : 'Toca para buscar'}
                          </Text>
                        </View>
                        <View style={styles.cellSearchIconBtn}>
                          <Search size={14} color="#FFFFFF" />
                        </View>
                      </TouchableOpacity>
                      {Boolean(row.asesorId) && (
                        <TouchableOpacity
                          style={styles.botonLimpiarAsesorMovil}
                          onPress={() => {
                            handleUpdateRowCell(row.key, 'asesorId', '');
                            handleUpdateRowCell(row.key, 'asesorNombre', 'Todos los Asesores');
                          }}
                          accessibilityLabel="Limpiar asesor"
                        >
                          <X size={16} color="#EF4444" />
                        </TouchableOpacity>
                      )}
                    </View>
                  </View>

                  <View style={styles.filaDosColumnasMovil}>
                    <View style={styles.columnaCampoMovil}>
                      <Text style={styles.etiquetaCampoMovil}>Porcentaje (%)</Text>
                      <ThemedTextInput
                        value={row.porcentajeStr}
                        onChangeText={(val) => handleUpdateRowCell(row.key, 'porcentajeStr', val)}
                        keyboardType="numeric"
                        placeholder="5.0"
                        suffix="%"
                        compact
                        containerStyle={{ width: '100%' }}
                      />
                    </View>
                    <View style={styles.columnaCampoMovil}>
                      <Text style={styles.etiquetaCampoMovil}>Monto (S/)</Text>
                      <ThemedTextInput
                        value={row.montoStr}
                        onChangeText={(val) => handleUpdateRowCell(row.key, 'montoStr', val)}
                        keyboardType="numeric"
                        placeholder="30000"
                        prefix="S/"
                        compact
                        containerStyle={{ width: '100%' }}
                      />
                    </View>
                  </View>

                  <View style={styles.filaAccionesMovil}>
                    <TouchableOpacity
                      style={[
                        styles.botonGuardarMovil,
                        row.isModified && styles.rowSaveBtnActive,
                        row.isSaving && { opacity: 0.6 },
                      ]}
                      onPress={() => handleSaveRow(row)}
                      disabled={row.isSaving}
                      accessibilityLabel="Guardar fila en BD"
                    >
                      {row.isSaving ? (
                        <ActivityIndicator size="small" color="#FFFFFF" />
                      ) : (
                        <>
                          <Check size={15} color="#FFFFFF" />
                          <Text style={styles.textoBotonGuardarMovil}>Guardar</Text>
                        </>
                      )}
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.botonEliminarMovil}
                      onPress={() => handleDeleteRow(row)}
                      accessibilityLabel="Eliminar fila"
                    >
                      <Trash2 size={15} color="#EF4444" />
                      <Text style={styles.textoBotonEliminarMovil}>Eliminar</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ))}
            </View>
          ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator={true} contentContainerStyle={{ minWidth: '100%' }}>
            <View style={{ minWidth: 1030, width: '100%' }}>
              {/* Encabezado de Columnas Excel */}
              <View style={styles.excelHeaderRow}>
                <View style={[styles.excelTh, { width: 50, justifyContent: 'center' }]}>
                  <Text style={styles.excelThText}>#</Text>
                </View>
                <View style={[styles.excelTh, { width: 260 }]}>
                  <Building2 size={14} color={tokens.primario} style={{ marginRight: 6 }} />
                  <Text style={styles.excelThText}>PROYECTO</Text>
                </View>
                <View style={[styles.excelTh, { width: 280 }]}>
                  <UserCheck size={14} color={tokens.primario} style={{ marginRight: 6 }} />
                  <Text style={styles.excelThText}>ASESOR</Text>
                </View>
                <View style={[styles.excelTh, { width: 150 }]}>
                  <Percent size={14} color={tokens.primario} style={{ marginRight: 6 }} />
                  <Text style={styles.excelThText}>PORCENTAJE (%)</Text>
                </View>
                <View style={[styles.excelTh, { width: 180 }]}>
                  <DollarSign size={14} color={tokens.primario} style={{ marginRight: 6 }} />
                  <Text style={styles.excelThText}>MONTO (S/)</Text>
                </View>
                <View style={[styles.excelTh, { width: 110, justifyContent: 'center' }]}>
                  <Text style={styles.excelThText}>ACCIONES</Text>
                </View>
              </View>

              {/* Filas de la Hoja de Cálculo Excel */}
              {displayedRows.map((row, idx) => {
                  const isEven = idx % 2 === 0;
                  return (
                    <View
                      key={row.key}
                      style={[
                        styles.excelDataRow,
                        isEven ? { backgroundColor: '#FFFFFF' } : { backgroundColor: '#F8FAFC' },
                        row.isModified && styles.excelRowModified,
                      ]}
                    >
                      {/* Columna #: Número de Fila */}
                      <View style={[styles.excelCell, { width: 50, justifyContent: 'center' }]}>
                        <Text style={styles.rowNumberText}>{idx + 1}</Text>
                      </View>

                      {/* Columna 1: PROYECTO */}
                      <View style={[styles.excelCell, { width: 260 }]}>
                        <View style={styles.cellSelectWrap}>
                          <Select
                            value={row.proyectoId}
                            onChange={(val) => handleUpdateRowCell(row.key, 'proyectoId', val)}
                            options={proyectoSelectOptions}
                          />
                        </View>
                      </View>

                      {/* Columna 2: ASESOR (Searchable & Editable) */}
                      <View style={[styles.excelCell, { width: 280 }]}>
                        <TouchableOpacity
                          style={styles.advisorCellBtn}
                          onPress={() => handleOpenAsesorModalForRow(row.key)}
                          activeOpacity={0.75}
                        >
                          <View style={styles.advisorCellAvatar}>
                            <User size={14} color={tokens.primario} />
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.advisorCellName} numberOfLines={1}>
                              {row.asesorId ? row.asesorNombre : 'Todos los Asesores (Global)'}
                            </Text>
                            <Text style={styles.advisorCellSub} numberOfLines={1}>
                              {row.asesorId ? 'Asesor Específico' : 'Haga clic para buscar'}
                            </Text>
                          </View>

                          <View style={styles.advisorCellActionBox}>
                            {Boolean(row.asesorId) && (
                              <TouchableOpacity
                                style={styles.cellClearBtn}
                                onPress={(e) => {
                                  e.stopPropagation();
                                  handleUpdateRowCell(row.key, 'asesorId', '');
                                  handleUpdateRowCell(row.key, 'asesorNombre', 'Todos los Asesores');
                                }}
                              >
                                <X size={12} color="#EF4444" />
                              </TouchableOpacity>
                            )}
                            <View style={styles.cellSearchIconBtn}>
                              <Search size={13} color="#FFFFFF" />
                            </View>
                          </View>
                        </TouchableOpacity>
                      </View>

                      {/* Columna 3: PORCENTAJE (%) */}
                      <View style={[styles.excelCell, { width: 150 }]}>
                        <ThemedTextInput
                          value={row.porcentajeStr}
                          onChangeText={(val) => handleUpdateRowCell(row.key, 'porcentajeStr', val)}
                          keyboardType="numeric"
                          placeholder="5.0"
                          suffix="%"
                          compact
                          containerStyle={{ width: '100%' }}
                        />
                      </View>

                      {/* Columna 4: MONTO (S/) */}
                      <View style={[styles.excelCell, { width: 180 }]}>
                        <ThemedTextInput
                          value={row.montoStr}
                          onChangeText={(val) => handleUpdateRowCell(row.key, 'montoStr', val)}
                          keyboardType="numeric"
                          placeholder="30000"
                          prefix="S/"
                          compact
                          containerStyle={{ width: '100%' }}
                        />
                      </View>

                      {/* Columna: ACCIONES */}
                      <View style={[styles.excelCell, { width: 110, justifyContent: 'center', gap: 6 }]}>
                        <TouchableOpacity
                          style={[
                            styles.rowSaveBtn,
                            row.isModified && styles.rowSaveBtnActive,
                            row.isSaving && { opacity: 0.6 },
                          ]}
                          onPress={() => handleSaveRow(row)}
                          disabled={row.isSaving}
                          accessibilityLabel="Guardar fila en BD"
                        >
                          {row.isSaving ? (
                            <ActivityIndicator size="small" color="#FFFFFF" />
                          ) : (
                            <Check size={14} color="#FFFFFF" />
                          )}
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={styles.rowDeleteBtn}
                          onPress={() => handleDeleteRow(row)}
                          accessibilityLabel="Eliminar fila"
                        >
                          <Trash2 size={14} color="#EF4444" />
                        </TouchableOpacity>
                      </View>
                    </View>
                  );
                })}
            </View>
          </ScrollView>
          )}

          {/* Pie de tabla con botón para agregar otra fila */}
          <View style={[styles.excelTableFooter, { flexWrap: 'wrap', gap: 8 }]}>
            <TouchableOpacity
              style={[styles.footerAddBtn, isMobile && { minHeight: 44 }]}
              onPress={() => handleAddRow()}
            >
              <Plus size={15} color={tokens.primario} />
              <Text style={styles.footerAddBtnText}>+ Agregar Fila al Final</Text>
            </TouchableOpacity>

            <Text style={styles.footerInfoText}>
              Total de Reglas: {rows.length} • Modificadas: {rows.filter((r) => r.isModified || r.isNew).length}
            </Text>
          </View>
        </Card>

        {/* Simulador Interactivo de Cálculo en Tiempo Real */}
        <Card style={styles.simulatorCard}>
          <View style={styles.simHeader}>
            <View style={styles.simIconBadge}>
              <Calculator size={20} color={tokens.primario} />
            </View>
            <View>
              <Text style={styles.simTitle}>Probador / Simulador en Tiempo Real</Text>
              <Text style={styles.simSubtitle}>
                Prueba un monto de venta y verifica al instante qué fila del Excel aplica y la comisión generada
              </Text>
            </View>
          </View>

          <View style={styles.simBody}>
            <View style={styles.simControlsRow}>
              <View style={styles.simSelectCol}>
                <Select
                  label="Proyecto del Lote"
                  value={simProyectoId}
                  onChange={setSimProyectoId}
                  options={proyectoSelectOptions}
                />
              </View>

              <View style={styles.simInputCol}>
                <MoneyInput
                  label="Monto de Venta del Lote (S/)"
                  value={simMontoLote}
                  onChangeValue={(num, str) => {
                    setSimMontoLote(str);
                    setSimMontoLoteNum(num);
                  }}
                  placeholder="Ej. 45000"
                />
              </View>
            </View>

            {/* Asesor Seleccionado para la Simulación */}
            <View style={styles.advisorSelectorWrap}>
              <Text style={styles.advisorSelectorLabel}>Asesor / Vendedor Responsable *</Text>
              <View style={styles.advisorCardContainer}>
                <View style={styles.advisorCardLeft}>
                  <View style={styles.advisorAvatarCircle}>
                    <UserCheck size={20} color={tokens.primario} />
                  </View>
                  <View style={styles.advisorMetaCol}>
                    <Text style={styles.advisorNameText}>
                      {simAsesor ? (simAsesor.nombre || simAsesor.name) : 'Elvis del Aguila'}
                    </Text>
                    <Text style={styles.advisorDetailsText}>
                      {simAsesor
                        ? `DNI: ${simAsesor.dni || '43036648'} • Tel: ${simAsesor.telefono || '+51 912 345 678'} • ${simAsesor.totalVentas !== undefined ? `${simAsesor.totalVentas} ventas` : '5 ventas'}`
                        : 'DNI: 43036648 • Tel: +51 912 345 678 • 5 ventas'}
                    </Text>
                  </View>
                </View>

                <TouchableOpacity
                  style={styles.advisorSearchActionBtn}
                  onPress={() => handleOpenAsesorModalForRow('simulador')}
                  activeOpacity={0.8}
                >
                  <Search size={15} color="#FFFFFF" />
                  <Text style={styles.advisorSearchActionBtnText}>Buscar</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Resultados del Cálculo */}
            <View style={styles.simResultBox}>
              <View style={styles.simResultItem}>
                <Text style={styles.simResultLabel}>Tramo / Fila Aplicable</Text>
                <Text style={styles.simResultTramo}>
                  {simResultado?.tramoNombre || 'Calculando...'}
                </Text>
              </View>

              <View style={styles.simResultItem}>
                <Text style={styles.simResultLabel}>% Comisión</Text>
                <Text style={styles.simResultPorc}>
                  {simResultado ? `${simResultado.porcentaje}%` : '0%'}
                </Text>
              </View>

              <View style={[styles.simResultItem, styles.simResultItemHighlight]}>
                <Text style={styles.simResultLabelHighlight}>Comisión al Asesor</Text>
                <Text style={styles.simResultComision}>
                  {formatCurrency(simResultado?.comision || 0)}
                </Text>
              </View>
            </View>
          </View>
        </Card>
      </ScrollView>

      {/* Modal Emergente para Buscar Asesor (DNI o Nombre) */}
      <AppModal
        visible={modalAsesorVisible}
        onClose={() => setModalAsesorVisible(false)}
        size="md"
      >
        <AppModal.Header
          title="Buscar y Seleccionar Asesor"
          onClose={() => setModalAsesorVisible(false)}
        />
        <AppModal.Body scrollable>
          <View style={{ padding: 12 }}>
            <View style={styles.modalSearchBox}>
              <Search size={18} color="#64748B" />
              <TextInput
                style={styles.modalSearchInput}
                placeholder="Buscar por DNI o Nombre del asesor..."
                value={searchAsesorQuery}
                onChangeText={setSearchAsesorQuery}
                autoFocus
              />
              {searchAsesorQuery.length > 0 && (
                <TouchableOpacity onPress={() => setSearchAsesorQuery('')}>
                  <X size={16} color="#64748B" />
                </TouchableOpacity>
              )}
            </View>

            {/* Opción de asignar a Todos los Asesores */}
            {activeRowKeyForAsesor !== 'simulador' && (
              <TouchableOpacity
                style={styles.modalAllAdvisorsOption}
                onPress={() => {
                  if (activeRowKeyForAsesor) {
                    handleUpdateRowCell(activeRowKeyForAsesor, 'asesorId', '');
                    handleUpdateRowCell(activeRowKeyForAsesor, 'asesorNombre', 'Todos los Asesores');
                  }
                  setModalAsesorVisible(false);
                }}
              >
                <Users size={18} color={tokens.primario} />
                <View style={{ flex: 1, marginLeft: 10 }}>
                  <Text style={styles.modalAllAdvisorsTitle}>Todos los Asesores (Global)</Text>
                  <Text style={styles.modalAllAdvisorsSub}>
                    Esta escala de comisión aplicará a cualquier asesor comercial
                  </Text>
                </View>
                <View style={styles.modalAdvisorSelectBtn}>
                  <Text style={styles.modalAdvisorSelectBtnText}>Elegir</Text>
                </View>
              </TouchableOpacity>
            )}

            <ScrollView style={{ maxHeight: 380, marginTop: 10 }}>
              {filteredAsesores.length === 0 ? (
                <View style={{ padding: 30, alignItems: 'center' }}>
                  <Text style={{ color: '#64748B', fontSize: 13 }}>No se encontraron asesores coincidentes.</Text>
                </View>
              ) : (
                filteredAsesores.map((asr) => (
                  <TouchableOpacity
                    key={asr.id}
                    style={styles.modalAdvisorItem}
                    onPress={() => handleSelectAsesorFromModal(asr)}
                    activeOpacity={0.7}
                  >
                    <View style={styles.advisorAvatarCircle}>
                      <UserCheck size={18} color={tokens.primario} />
                    </View>
                    <View style={{ flex: 1, marginLeft: 10 }}>
                      <Text style={styles.advisorNameText}>{asr.nombre || asr.name}</Text>
                      <Text style={styles.advisorDetailsText}>
                        DNI: {asr.dni || '43036648'} • Tel: {asr.telefono || '+51 912 345 678'} • {asr.totalVentas || 0} ventas
                      </Text>
                    </View>
                    <View style={styles.modalAdvisorSelectBtn}>
                      <Text style={styles.modalAdvisorSelectBtnText}>Elegir</Text>
                    </View>
                  </TouchableOpacity>
                ))
              )}
            </ScrollView>
          </View>
        </AppModal.Body>
        <AppModal.Footer>
          <Button
            title="Cerrar"
            variant="outline"
            size="sm"
            onPress={() => setModalAsesorVisible(false)}
          />
        </AppModal.Footer>
      </AppModal>

      {/* Toast Feedback */}
      <Toast
        visible={toastVisible}
        message={toastMsg}
        type={toastType}
        onDismiss={() => setToastVisible(false)}
      />
    </View>
  );
};

const crearEstilos = (tokens: any) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: tokens.superficie,
  },
  topHeader: {
    backgroundColor: tokens.superficie,
    borderBottomWidth: 1,
    borderBottomColor: tokens.borde,
    paddingHorizontal: 24,
    paddingVertical: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 12,
  },
  headerLeftCol: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
    minWidth: 280,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 6,
    backgroundColor: tokens.tablaCabeceraFondo || tokens.superficieSuave,
    borderWidth: 1,
    borderColor: tokens.borde,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleIconBadge: {
    width: 40,
    height: 40,
    borderRadius: 6,
    backgroundColor: tokens.primarioSuave,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: tokens.borde,
  },
  excelTag: {
    backgroundColor: tokens.primario,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  excelTagText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
  },
  screenTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: tokens.texto,
    fontFamily: Fonts.bold,
  },
  screenSubtitle: {
    fontSize: 13,
    color: tokens.textoSuave,
    marginTop: 2,
  },
  headerActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  saveAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: tokens.primario,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 6,
    gap: 6,
  },
  saveAllBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
  },
  scrollContent: {
    padding: 24,
    gap: 20,
  },

  // Barra de herramientas Excel
  excelToolbarCard: {
    padding: 14,
    backgroundColor: tokens.superficie,
    borderWidth: 1,
    borderColor: tokens.borde,
    borderRadius: 8,
  },
  toolbarInnerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 12,
  },
  toolbarLeftGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 10,
  },
  toolbarTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: tokens.texto,
    marginRight: 6,
  },
  toolbarAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: tokens.primario,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    gap: 6,
  },
  toolbarAddBtnText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '600',
  },
  presetButtonsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  presetChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: tokens.borde,
    backgroundColor: tokens.tablaCabeceraFondo || tokens.superficieSuave,
  },
  presetChipText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: tokens.textoSuave,
  },
  toolbarRightGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  reloadBtn: {
    width: 36,
    height: 36,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: tokens.borde,
    backgroundColor: tokens.tablaCabeceraFondo || tokens.superficieSuave,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Tabla Estilo Excel Minimalista
  excelTableCard: {
    padding: 0,
    overflow: 'hidden',
    backgroundColor: tokens.superficie,
    borderWidth: 1,
    borderColor: tokens.borde,
    borderRadius: 8,
  },
  excelHeaderRow: {
    flexDirection: 'row',
    backgroundColor: tokens.tablaCabeceraFondo || tokens.superficieSuave,
    borderBottomWidth: 1,
    borderBottomColor: tokens.borde,
  },
  excelTh: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 10,
    borderRightWidth: 1,
    borderRightColor: tokens.borde,
  },
  excelThText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: tokens.textoSuave,
    letterSpacing: 0.3,
  },
  excelDataRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: tokens.borde,
    minHeight: 46,
  },
  excelRowModified: {
    backgroundColor: '#FEFCE8',
  },
  excelCell: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRightWidth: 1,
    borderRightColor: tokens.borde,
    minHeight: 46,
  },
  rowNumberText: {
    fontSize: 12,
    fontWeight: '600',
    color: tokens.textoSuave,
  },
  cellSelectWrap: {
    width: '100%',
  },
  advisorCellBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: tokens.superficie,
    borderWidth: 1,
    borderColor: tokens.borde,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
    width: '100%',
    gap: 8,
  },
  advisorCellAvatar: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: tokens.primarioSuave,
    justifyContent: 'center',
    alignItems: 'center',
  },
  advisorCellName: {
    fontSize: 12,
    fontWeight: '600',
    color: tokens.texto,
  },
  advisorCellSub: {
    fontSize: 10,
    color: tokens.textoSuave,
  },
  advisorCellActionBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  cellClearBtn: {
    padding: 3,
    backgroundColor: '#FEF3F2',
    borderRadius: 4,
  },
  cellSearchIconBtn: {
    backgroundColor: tokens.primario,
    padding: 5,
    borderRadius: 4,
  },
  cellInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: tokens.superficie,
    borderWidth: 1,
    borderColor: tokens.borde,
    borderRadius: 6,
    paddingHorizontal: 8,
    height: 36,
    width: '100%',
  },
  cellNumberInput: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: tokens.texto,
    height: 34,
    fontVariant: ['tabular-nums'],
  },
  currencyPrefix: {
    fontSize: 12,
    fontWeight: '600',
    color: tokens.textoSuave,
    marginRight: 4,
  },
  cellPercentBadge: {
    backgroundColor: tokens.primarioSuave,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: tokens.borde,
  },
  cellPercentBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: tokens.primario,
  },
  rowSaveBtn: {
    backgroundColor: '#E5EAE7',
    width: 30,
    height: 30,
    borderRadius: 6,
    justifyContent: 'center',
    alignItems: 'center',
  },
  rowSaveBtnActive: {
    backgroundColor: tokens.primario,
  },
  rowDeleteBtn: {
    backgroundColor: '#FEF3F2',
    borderWidth: 1,
    borderColor: '#FECDCA',
    width: 30,
    height: 30,
    borderRadius: 6,
    justifyContent: 'center',
    alignItems: 'center',
  },
  excelTableFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 10,
    backgroundColor: tokens.tablaCabeceraFondo || tokens.superficieSuave,
    borderTopWidth: 1,
    borderTopColor: tokens.borde,
  },
  footerAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  footerAddBtnText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: tokens.primario,
  },
  footerInfoText: {
    fontSize: 11.5,
    color: tokens.textoSuave,
    fontWeight: '500',
  },
  loadingBox: {
    padding: 40,
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 10,
    fontSize: 13,
    color: tokens.textoSuave,
  },
  emptyTableBox: {
    padding: 40,
    alignItems: 'center',
    gap: 8,
  },
  emptyTableTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: tokens.texto,
  },
  emptyTableSub: {
    fontSize: 13,
    color: tokens.textoSuave,
    textAlign: 'center',
    maxWidth: 360,
  },
  emptyAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: tokens.primario,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 6,
    gap: 6,
    marginTop: 6,
  },
  emptyAddBtnText: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 13,
  },
  listaTarjetasMovil: {
    padding: 12,
    gap: 12,
  },
  tarjetaTramoMovil: {
    borderWidth: 1,
    borderColor: tokens.borde,
    borderRadius: 8,
    padding: 12,
    gap: 10,
    backgroundColor: tokens.superficie,
  },
  tarjetaTramoCabecera: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  tarjetaTramoTitulo: {
    fontSize: 13.5,
    fontWeight: '700',
    color: tokens.texto,
  },
  insigniaSinGuardar: {
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#F59E0B',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  insigniaSinGuardarTexto: {
    fontSize: 11,
    fontWeight: '700',
    color: '#B45309',
  },
  etiquetaCampoMovil: {
    fontSize: 11.5,
    fontWeight: '600',
    color: tokens.textoSuave,
    marginBottom: 4,
  },
  filaAsesorMovil: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  selectorAsesorMovil: {
    flex: 1,
    minHeight: 44,
    paddingVertical: 6,
  },
  botonLimpiarAsesorMovil: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FEF3F2',
    borderWidth: 1,
    borderColor: '#FECDCA',
    borderRadius: 6,
  },
  filaDosColumnasMovil: {
    flexDirection: 'row',
    gap: 10,
  },
  columnaCampoMovil: {
    flex: 1,
    minWidth: 0,
  },
  filaAccionesMovil: {
    flexDirection: 'row',
    gap: 10,
    borderTopWidth: 1,
    borderTopColor: tokens.borde,
    paddingTop: 10,
  },
  botonGuardarMovil: {
    flex: 1,
    minHeight: 44,
    borderRadius: 6,
    backgroundColor: '#94A3B8',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  textoBotonGuardarMovil: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  botonEliminarMovil: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 6,
    backgroundColor: '#FEF3F2',
    borderWidth: 1,
    borderColor: '#FECDCA',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  textoBotonEliminarMovil: {
    color: '#EF4444',
    fontSize: 13,
    fontWeight: '700',
  },

  // Simulador
  simulatorCard: {
    padding: 16,
    backgroundColor: tokens.superficie,
    borderWidth: 1,
    borderColor: tokens.borde,
    borderRadius: 8,
  },
  simHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: tokens.borde,
  },
  simIconBadge: {
    width: 38,
    height: 38,
    borderRadius: 6,
    backgroundColor: tokens.primarioSuave,
    alignItems: 'center',
    justifyContent: 'center',
  },
  simTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: tokens.texto,
  },
  simSubtitle: {
    fontSize: 12,
    color: tokens.textoSuave,
  },
  simBody: {
    gap: 14,
  },
  simControlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    flexWrap: 'wrap',
    width: '100%',
  },
  simSelectCol: {
    flex: 1,
    minWidth: 220,
  },
  simInputCol: {
    flex: 1,
    minWidth: 240,
  },
  advisorSelectorWrap: {
    width: '100%',
    marginVertical: 4,
  },
  advisorSelectorLabel: {
    fontSize: 12.5,
    fontWeight: '600',
    color: tokens.textoSuave,
    marginBottom: 6,
  },
  advisorCardContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: tokens.superficie,
    borderWidth: 1,
    borderColor: tokens.borde,
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  advisorCardLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 12,
  },
  advisorAvatarCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: tokens.primarioSuave,
    justifyContent: 'center',
    alignItems: 'center',
  },
  advisorMetaCol: {
    flex: 1,
  },
  advisorNameText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: tokens.texto,
  },
  advisorDetailsText: {
    fontSize: 11,
    color: tokens.textoSuave,
    marginTop: 2,
  },
  advisorSearchActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: tokens.primario,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 6,
    gap: 6,
    marginLeft: 10,
  },
  advisorSearchActionBtnText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '600',
  },
  simResultBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: tokens.tablaCabeceraFondo || tokens.superficieSuave,
    borderRadius: 6,
    padding: 12,
    borderWidth: 1,
    borderColor: tokens.borde,
    gap: 12,
    justifyContent: 'space-between',
    flexWrap: 'wrap',
  },
  simResultItem: {
    flex: 1,
    minWidth: 160,
  },
  simResultItemHighlight: {
    backgroundColor: tokens.primarioSuave,
    padding: 8,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: tokens.borde,
  },
  simResultLabel: {
    fontSize: 11,
    color: tokens.textoSuave,
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  simResultLabelHighlight: {
    fontSize: 11,
    color: tokens.primario,
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  simResultTramo: {
    fontSize: 13,
    fontWeight: '600',
    color: tokens.texto,
    marginTop: 2,
  },
  simResultPorc: {
    fontSize: 16,
    fontWeight: '700',
    color: tokens.primario,
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  simResultComision: {
    fontSize: 16,
    fontWeight: '700',
    color: tokens.primario,
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },

  // Modal Búsqueda Asesor
  modalSearchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: tokens.superficie,
    borderWidth: 1,
    borderColor: tokens.borde,
    borderRadius: 6,
    paddingHorizontal: 12,
    height: 38,
    gap: 8,
  },
  modalSearchInput: {
    flex: 1,
    fontSize: 13,
    color: tokens.texto,
  },
  modalAllAdvisorsOption: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: tokens.primarioSuave,
    borderWidth: 1,
    borderColor: tokens.borde,
    borderRadius: 6,
    padding: 10,
    marginTop: 10,
  },
  modalAllAdvisorsTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: tokens.primario,
  },
  modalAllAdvisorsSub: {
    fontSize: 11,
    color: tokens.primario,
    marginTop: 2,
  },
  modalAdvisorItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: tokens.superficie,
    borderWidth: 1,
    borderColor: tokens.borde,
    borderRadius: 6,
    padding: 10,
    marginBottom: 8,
  },
  modalAdvisorSelectBtn: {
    backgroundColor: tokens.primario,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  modalAdvisorSelectBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
  },
});

export default TramosComisionScreen;
