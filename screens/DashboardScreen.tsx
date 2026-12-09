import AppModal from '../components/ui/AppModal';
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Layout, useResponsive } from '../constants/Layout';
import {
  Calculator,
  CreditCard,
  FolderOpen,
  Map,
  MapPin,
  MoreVertical,
  Pencil,
  Plus,
  Search,
  Trash2,
  TrendingUp,
  Users,
  X,
} from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Colors } from '../constants/Colors';
import { useMarcoContenido } from '../constants/Layout';
import { Fonts } from '../constants/Typography';
import { DateInput, obtenerFechaHoyDDMMYYYY } from '../components/ui/DateInput';
import { api } from '../services/api';
import { DashboardResumen } from '../types';
import { useTheme } from '../services/themeService';
import { conAlfa } from '../utils/coloresNavegador';
import { useMarcoPaginaContext } from '../components/ui/MarcoPagina';

// ============================================================
// 01. PROPIEDADES, TIPOS Y CONFIGURACIÓN
// ============================================================

export interface DashboardScreenProps {
  user: any;
  onNavigate: (screenName: string, params?: any) => void;
  routeParams?: any;
}

type Project = {
  id: string | number;
  title: string;
  location: string;
  description: string;
  priceRange: string;
  image: string;
  availableLots: number;
  soldLots: number;
  fechaRegistro: string | null;
};

type ModalView = 'search' | 'actions' | 'delete' | null;

const MAX_VISIBLE_ROWS = 5;

// ============================================================
// 02. NORMALIZACIÓN DE DATOS Y FECHAS
// ============================================================

function normalizeText(value: unknown): string {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase()
    .trim();
}

function numericValue(value: unknown): number {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
}

function validDateKey(year: number, month: number, day: number): string {
  if (
    year < 1000 ||
    year > 9999 ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31
  ) {
    return '';
  }

  const date = new Date(year, month - 1, day);

  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return '';
  }

  return [
    String(year),
    String(month).padStart(2, '0'),
    String(day).padStart(2, '0'),
  ].join('-');
}

function inputDateKey(value: string): string {
  const input = value.trim();
  if (!input) return '';

  const iso = input.match(/^(\d{4})-(\d{2})-(\d{2})$/);

  if (iso) {
    return validDateKey(Number(iso[1]), Number(iso[2]), Number(iso[3]));
  }

  const local = input.match(/^(\d{2})\/(\d{2})\/(\d{2}|\d{4})$/);

  if (!local) return '';

  let year = Number(local[3]);

  if (local[3].length === 2) {
    year += year < 50 ? 2000 : 1900;
  }

  return validDateKey(year, Number(local[2]), Number(local[1]));
}

function projectDateKey(value: string | null): string {
  if (!value) return '';

  const iso = String(value).match(/^(\d{4})-(\d{2})-(\d{2})/);

  if (iso) {
    return validDateKey(Number(iso[1]), Number(iso[2]), Number(iso[3]));
  }

  const local = inputDateKey(String(value));
  if (local) return local;

  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return '';

  return validDateKey(
    parsed.getFullYear(),
    parsed.getMonth() + 1,
    parsed.getDate(),
  );
}

function normalizeProject(project: any): Project {
  return {
    id: project.id,
    title: String(project.titulo || project.title || ''),
    location: String(project.ubicacion || project.location || ''),
    description: String(project.descripcion || project.description || ''),
    priceRange: String(project.rangoPrecio || project.priceRange || ''),
    image: String(project.imagenUrl || project.image || ''),
    availableLots: numericValue(project.lotesDisponibles),
    soldLots: numericValue(project.lotesVendidos),
    fechaRegistro: project.fechaRegistro || project.FechaRegistro || null,
  };
}

// ============================================================
// 03. COMPONENTE DE FILA DE PROYECTO (DISEÑO SEGÚN MAQUETA)
// ============================================================

interface ProjectRowProps {
  project: Project;
  compact: boolean;
  theme: any;
  onOpen: (project: Project) => void;
  onActions: (project: Project) => void;
}

function ProjectRow({
  project,
  compact,
  theme,
  onOpen,
  onActions,
}: ProjectRowProps) {
  const totalLotes = Number(project.availableLots || 0) + Number(project.soldLots || 0);
  const ocupacion =
    totalLotes > 0
      ? Math.round((Number(project.soldLots || 0) / totalLotes) * 100)
      : 0;

  // Badge de estado según stock de lotes
  const estadoBadge = useMemo(() => {
    if (totalLotes === 0) {
      return {
        texto: 'Sin lotes',
        fondo: conAlfa(theme.textColor || '#17201D', 0.08),
        color: theme.textSecondary || '#6B7280',
      };
    }
    if (project.availableLots > 0) {
      return {
        texto: 'Disponible',
        fondo: conAlfa(theme.tokens?.exito || '#10B981', 0.16),
        color: theme.tokens?.exito || '#059669',
      };
    }
    return {
      texto: 'Agotado',
      fondo: conAlfa(theme.tokens?.error || '#EF4444', 0.16),
      color: theme.tokens?.error || '#DC2626',
    };
  }, [totalLotes, project.availableLots, theme]);

  const fondoIcono = useMemo(() => {
    return conAlfa(theme.primaryColor || '#93003A', 0.12);
  }, [theme.primaryColor]);

  return (
    <View
      style={[
        styles.filaProyecto,
        compact && styles.filaProyectoCompacta,
        { borderBottomColor: theme.borderColor },
      ]}
    >
      {/* Contenedor principal cliqueable */}
      <TouchableOpacity
        style={styles.areaPrincipalProyecto}
        activeOpacity={0.75}
        accessibilityRole="button"
        accessibilityLabel={`Abrir proyecto ${project.title}`}
        onPress={() => onOpen(project)}
      >
        {/* Cuadro de ícono estilo plano/mapa */}
        <View style={[styles.cuadroIconoProyecto, { backgroundColor: fondoIcono }]}>
          <Map size={22} color={theme.primaryColor || Colors.primary} strokeWidth={2} />
        </View>

        {/* Información del proyecto: solo nombre con puntos suspensivos y badge de estado */}
        <View style={styles.columnaInfoProyecto}>
          <View style={styles.filaTituloYBadge}>
            <Text
              style={[styles.tituloProyecto, { color: theme.textColor }]}
              numberOfLines={1}
              ellipsizeMode="tail"
            >
              {project.title || 'Sin título'}
            </Text>

            <View style={[styles.badgeEstado, { backgroundColor: estadoBadge.fondo }]}>
              <Text style={[styles.textoBadgeEstado, { color: estadoBadge.color }]}>
                {estadoBadge.texto}
              </Text>
            </View>
          </View>
        </View>
      </TouchableOpacity>

      {/* Lado derecho: Métricas de Libres, Vendidos, Ocupación y Menú */}
      <View style={[styles.columnaEstadisticas, compact && styles.columnaEstadisticasCompacta]}>
        {/* Columna Libres */}
        <View style={styles.cajaMetricaProyecto}>
          <Text style={[styles.numeroMetricaProyecto, { color: theme.textColor }]}>
            {project.availableLots}
          </Text>
          <Text style={[styles.etiquetaMetricaProyecto, { color: theme.textSecondary }]}>
            LIBRES
          </Text>
        </View>

        {/* Columna Vendidos */}
        <View style={styles.cajaMetricaProyecto}>
          <Text style={[styles.numeroMetricaProyecto, { color: theme.textColor }]}>
            {project.soldLots}
          </Text>
          <Text style={[styles.etiquetaMetricaProyecto, { color: theme.textSecondary }]}>
            VENDIDOS
          </Text>
        </View>

        {/* Columna Barra Ocupación */}
        <View style={styles.cajaOcupacionProyecto}>
          <View
            style={[
              styles.barraOcupacionFondo,
              { backgroundColor: conAlfa(theme.textColor || '#000000', 0.1) },
            ]}
          >
            <View
              style={[
                styles.barraOcupacionRelleno,
                {
                  width: `${Math.min(100, Math.max(0, ocupacion))}%`,
                  backgroundColor: theme.accentColor || theme.primaryColor,
                },
              ]}
            />
          </View>
          <Text style={[styles.etiquetaMetricaProyecto, { color: theme.textSecondary, marginTop: 4 }]}>
            OCUPACIÓN {ocupacion} %
          </Text>
        </View>

        {/* Botón de acciones adicionales (3 puntos) */}
        <TouchableOpacity
          style={styles.botonMasOpciones}
          accessibilityRole="button"
          accessibilityLabel={`Acciones de ${project.title}`}
          onPress={() => onActions(project)}
        >
          <MoreVertical size={18} color={theme.textSecondary} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

// ============================================================
// 04. PANTALLA PRINCIPAL: DASHBOARD
// ============================================================

export default function DashboardScreen({
  user,
  onNavigate,
}: DashboardScreenProps) {
  const { estiloScrollContenido } = useMarcoPaginaContext();
  const { t } = useTranslation();
  const theme = useTheme();
  const window = useResponsive();
  const margen = useMarcoContenido();

  const [layout, setLayout] = useState({ width: 0, height: 0 });
  const [projects, setProjects] = useState<Project[]>([]);
  const [metrics, setMetrics] = useState<DashboardResumen>({
    totalLotesVendidos: 0,
    totalClientes: 0,
    totalRecaudado: 0,
    totalLotesDisponibles: 0,
  });

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [loadError, setLoadError] = useState('');

  const [modalView, setModalView] = useState<ModalView>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDate, setSelectedDate] = useState('');
  const [activeProject, setActiveProject] = useState<Project | null>(null);
  const [returnToSearch, setReturnToSearch] = useState(false);

  const [isDeletingProject, setIsDeletingProject] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const mounted = useRef(true);
  const requestVersion = useRef(0);
  const inFlight = useRef(false);

  const anchoEfectivo = layout.width || window.width;
  const compact = anchoEfectivo < Layout.breakpoints.tabletMin;
  const modalCompact = window.isMobile;
  const modalHeight = Math.min(720, Math.max(180, window.height - 32));

  const userRole = String(user?.role || user?.rol || '')
    .trim()
    .toLocaleLowerCase();

  const canManageProjects = [
    'administrador',
    'gerente',
    'asesor principal',
    'owner',
    'propietario',
  ].includes(userRole);

  const canDeleteProjects = canManageProjects;

  // ==========================================================
  // 05. CONSULTAS A LOS SERVICIOS EXISTENTES
  // ==========================================================

  const loadData = useCallback(async (force = false) => {
    if (inFlight.current && !force) return;

    inFlight.current = true;
    const version = ++requestVersion.current;

    if (mounted.current) {
      setSyncing(true);
    }

    const isCurrent = () =>
      mounted.current && version === requestVersion.current;

    try {
      const [dashboardResult, projectsResult] = await Promise.allSettled([
        api.getDashboardResumen(),
        api.getProyectos(),
      ]);

      if (!isCurrent()) return;

      let hasError = false;

      if (dashboardResult.status === 'fulfilled' && dashboardResult.value?.success) {
        setMetrics(dashboardResult.value.data);
      } else {
        hasError = true;
      }

      if (projectsResult.status === 'fulfilled' && projectsResult.value?.success) {
        const raw = Array.isArray(projectsResult.value.data)
          ? projectsResult.value.data
          : [];
        setProjects(raw.map(normalizeProject));
      } else {
        hasError = true;
      }

      if (hasError && isCurrent()) {
        setLoadError('No se pudieron actualizar algunos datos.');
      } else if (isCurrent()) {
        setLoadError('');
      }
    } catch {
      if (isCurrent()) {
        setLoadError('Error de conexión al cargar datos.');
      }
    } finally {
      if (isCurrent()) {
        setLoading(false);
        setRefreshing(false);
        setSyncing(false);
      }
      inFlight.current = false;
    }
  }, []);

  useEffect(() => {
    mounted.current = true;
    loadData(true);

    if (Platform.OS === 'web' && typeof globalThis.addEventListener === 'function') {
      const handleFocus = () => {
        void loadData(true);
      };
      const handleVisibilityChange = () => {
        if (typeof document !== 'undefined' && !document.hidden) {
          void loadData(true);
        }
      };

      globalThis.addEventListener('focus', handleFocus);
      if (typeof document !== 'undefined') {
        document.addEventListener('visibilitychange', handleVisibilityChange);
      }

      return () => {
        mounted.current = false;
        globalThis.removeEventListener('focus', handleFocus);
        if (typeof document !== 'undefined') {
          document.removeEventListener('visibilitychange', handleVisibilityChange);
        }
      };
    }

    return () => {
      mounted.current = false;
    };
  }, [loadData]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadData(true);
  }, [loadData]);

  // ==========================================================
  // 06. FILTROS Y BÚSQUEDA
  // ==========================================================

  const selectedDateKey = inputDateKey(selectedDate);
  const invalidDate = !!selectedDate.trim() && !selectedDateKey;

  const filteredProjects = useMemo(() => {
    if (invalidDate) return [];

    const query = normalizeText(searchQuery);

    return projects.filter((project) => {
      const matchesText =
        !query ||
        normalizeText(project.title).includes(query) ||
        normalizeText(project.location).includes(query) ||
        normalizeText(project.description).includes(query);

      const matchesDate =
        !selectedDateKey ||
        projectDateKey(project.fechaRegistro) === selectedDateKey;

      return matchesText && matchesDate;
    });
  }, [projects, searchQuery, selectedDateKey, invalidDate]);

  const clearFilters = () => {
    setSearchQuery('');
    setSelectedDate('');
  };

  // ==========================================================
  // 07. NAVEGACIÓN Y ACCIONES
  // ==========================================================

  const openProject = (project: Project) => {
    setModalView(null);
    setActiveProject(null);
    onNavigate('AutoCad', { projectId: project.id });
  };

  const editProject = (project: Project) => {
    if (!canManageProjects) return;

    setModalView(null);
    setActiveProject(null);
    onNavigate('RegistroProyecto', {
      action: 'edit',
      projectId: project.id,
    });
  };

  const openActions = (project: Project, fromSearch: boolean) => {
    setActiveProject(project);
    setReturnToSearch(fromSearch);
    setDeleteError('');
    setModalView('actions');
  };

  const closeDialog = () => {
    if (isDeletingProject) return;

    if (modalView === 'delete') {
      setDeleteError('');
      setModalView('actions');
      return;
    }

    if (modalView === 'actions' && returnToSearch) {
      setActiveProject(null);
      setModalView('search');
      return;
    }

    setActiveProject(null);
    setModalView(null);
  };

  const confirmDeleteProject = async () => {
    if (!activeProject || !canDeleteProjects || isDeletingProject) return;

    const projectId = activeProject.id;

    setIsDeletingProject(true);
    setDeleteError('');

    requestVersion.current += 1;
    inFlight.current = false;
    setSyncing(false);

    try {
      const result = await api.eliminarProyecto(String(projectId));

      if (!mounted.current) return;

      if (!result?.success) {
        setDeleteError(result?.message || 'No se pudo eliminar el proyecto.');
        return;
      }

      setProjects((current) =>
        current.filter((project) => String(project.id) !== String(projectId)),
      );

      setActiveProject(null);
      setModalView(returnToSearch ? 'search' : null);
      await loadData(true);
    } catch {
      if (mounted.current) {
        setDeleteError('No se pudo eliminar el proyecto. Inténtalo nuevamente.');
      }
    } finally {
      if (mounted.current) setIsDeletingProject(false);
    }
  };

  // Función para determinar el saludo según las 3 etapas del día (mañana, tarde y noche)
  const calcularSaludo = useCallback((): string => {
    const hora = new Date().getHours();
    // 1. Mañana (temprano): de 05:00 a 11:59
    if (hora >= 5 && hora < 12) {
      return t('dashboard.greetingMorning', 'Buenos días');
    }
    // 2. Tarde: de 12:00 a 18:59 (hasta las 7:00 PM)
    if (hora >= 12 && hora < 19) {
      return t('dashboard.greetingAfternoon', 'Buenas tardes');
    }
    // 3. Noche: de 19:00 a 04:59
    return t('dashboard.greetingEvening', 'Buenas noches');
  }, [t]);

  const [saludoBienvenida, setSaludoBienvenida] = useState<string>(calcularSaludo);

  // Actualiza el saludo reactivamente si la página sigue abierta al cambiar de etapa del día
  useEffect(() => {
    setSaludoBienvenida(calcularSaludo());
    const intervaloSaludo = setInterval(() => {
      setSaludoBienvenida(calcularSaludo());
    }, 60000);
    return () => clearInterval(intervaloSaludo);
  }, [calcularSaludo]);

  const userName =
    user?.nombre ||
    user?.name ||
    (userRole ? userRole.charAt(0).toUpperCase() + userRole.slice(1) : 'Elvis del Águila');

  // Colores calculados para la tarjeta destacada "Recaudado" (según tema)
  const fondoTarjetaRecaudado = useMemo(() => {
    return (
      theme.tokens?.barraFondo ||
      theme.sidebarBg ||
      (theme.id === 'oscuro' ? '#111827' : '#201410')
    );
  }, [theme]);

  const colorAcentoRecaudado = useMemo(() => {
    return theme.tokens?.acento || theme.accentColor || theme.primaryColor || '#E27396';
  }, [theme]);

  // ==========================================================
  // 08. RENDER DE LA LISTA DE PROYECTOS
  // ==========================================================

  const renderProjects = (data: Project[], insideSearch: boolean) => {
    return (
      <View
        style={[
          styles.tarjetaContenedoraProyectos,
          {
            backgroundColor: theme.cardColor,
            borderColor: theme.borderColor,
          },
        ]}
      >
        <FlatList<Project>
          data={data}
          style={styles.listaProyectos}
          keyExtractor={(project) => String(project.id)}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={insideSearch}
          nestedScrollEnabled
          initialNumToRender={MAX_VISIBLE_ROWS}
          refreshControl={
            !insideSearch ? (
              <RefreshControl
                refreshing={refreshing}
                onRefresh={onRefresh}
                tintColor={theme.primaryColor}
                colors={[theme.primaryColor]}
              />
            ) : undefined
          }
          renderItem={({ item }) => (
            <ProjectRow
              project={item}
              compact={compact || insideSearch}
              theme={theme}
              onOpen={openProject}
              onActions={(project) => openActions(project, insideSearch)}
            />
          )}
          ListEmptyComponent={
            <View style={styles.estadoVacio}>
              {loading ? (
                <ActivityIndicator color={theme.primaryColor} />
              ) : (
                <Text style={[styles.textoVacio, { color: theme.textSecondary }]}>
                  {insideSearch
                    ? 'No se encontraron proyectos con ese criterio.'
                    : 'No hay proyectos registrados aún.'}
                </Text>
              )}
            </View>
          }
        />
      </View>
    );
  };

  // ==========================================================
  // 09. ESTRUCTURA VISUAL PRINCIPAL
  // ==========================================================

  return (
    <ScrollView
      style={[styles.pantalla, { backgroundColor: theme.backgroundColor }]}
      contentContainerStyle={[
        styles.contenedorContenido,
        compact && styles.contenedorContenidoCompacto,
        estiloScrollContenido,
      ]}
      onLayout={(e) => {
        const { width, height } = e.nativeEvent.layout;
        setLayout({ width, height });
      }}
      showsVerticalScrollIndicator={false}
    >
      {/* 1. Cabecera: Bienvenida + Píldoras de acción rápida */}
      <View
        style={[
          styles.cabeceraBienvenida,
          compact && { flexDirection: 'column', alignItems: 'stretch', gap: 10 },
        ]}
      >
        <View style={[styles.columnaBienvenida, compact && { minWidth: 0, width: '100%' }]}>
          <Text style={[styles.textoSaludo, { color: theme.textColor }]}>
            {saludoBienvenida}, {userName}
          </Text>
        </View>

        {/* Píldoras: scroll horizontal para no cortarse nunca */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filaPildorasAccion}
          style={[styles.scrollPildoras, compact && styles.scrollPildorasCompacto]}
          keyboardShouldPersistTaps="handled"
        >
          <TouchableOpacity
            style={[styles.pildoraAccionPrimaria, { backgroundColor: theme.primaryColor }]}
            onPress={() => onNavigate('RegistroPago')}
            activeOpacity={0.8}
          >
            <Plus size={13} color="#FFFFFF" strokeWidth={2.4} />
            <Text style={styles.textoPildoraPrimaria}>Nueva venta</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.pildoraAccionSecundaria,
              { backgroundColor: theme.cardColor, borderColor: theme.borderColor },
            ]}
            onPress={() => onNavigate('RegistroProyecto')}
            activeOpacity={0.8}
          >
            <FolderOpen size={13} color={theme.textColor} strokeWidth={2} />
            <Text style={[styles.textoPildoraSecundaria, { color: theme.textColor }]}>
              Proyecto
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.pildoraAccionSecundaria,
              { backgroundColor: theme.cardColor, borderColor: theme.borderColor },
            ]}
            onPress={() => onNavigate('SimuladorCredito')}
            activeOpacity={0.8}
          >
            <Calculator size={13} color={theme.textColor} strokeWidth={2} />
            <Text style={[styles.textoPildoraSecundaria, { color: theme.textColor }]}>
              Simulador
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </View>

      {/* 2. Cuadrícula de 4 Tarjetas KPI */}
      <View style={styles.grillaKpi}>
        {/* Tarjeta 1: Recaudado (Destacada en fondo oscuro) */}
        <TouchableOpacity
          activeOpacity={0.9}
          onPress={() => onNavigate('ReportePagos')}
          style={[
            styles.tarjetaKpiBase,
            styles.tarjetaKpiDestacada,
            {
              backgroundColor: fondoTarjetaRecaudado,
              flexBasis: compact ? '47%' : 220,
            },
          ]}
        >
          <View style={styles.cabeceraKpi}>
            <CreditCard size={15} color="rgba(255, 255, 255, 0.75)" strokeWidth={2.2} />
            <Text style={styles.etiquetaKpiDestacada}>Recaudado</Text>
          </View>

          <Text style={styles.valorKpiDestacado} numberOfLines={1}>
            {`S/ ${numericValue(metrics.totalRecaudado).toLocaleString('es-PE', {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}`}
          </Text>

          <View style={styles.pieKpi}>
            <Text style={[styles.enlaceKpiDestacado, { color: colorAcentoRecaudado }]}>
              Ver detalle →
            </Text>
          </View>
        </TouchableOpacity>

        {/* Tarjeta 2: Lotes vendidos */}
        <TouchableOpacity
          activeOpacity={0.9}
          onPress={() => onNavigate('Lotes')}
          style={[
            styles.tarjetaKpiBase,
            {
              backgroundColor: theme.cardColor,
              borderColor: theme.borderColor,
              flexBasis: compact ? '47%' : 220,
            },
          ]}
        >
          <View style={styles.cabeceraKpi}>
            <TrendingUp size={15} color={theme.textSecondary} strokeWidth={2.2} />
            <Text style={[styles.etiquetaKpiNormal, { color: theme.textSecondary }]}>
              Lotes vendidos
            </Text>
          </View>

          <Text style={[styles.valorKpiNormal, { color: theme.textColor }]} numberOfLines={1}>
            {metrics.totalLotesVendidos}
          </Text>

          <View style={styles.pieKpi}>
            <Text style={[styles.enlaceKpiNormal, { color: theme.primaryColor }]}>
              Ver detalle →
            </Text>
          </View>
        </TouchableOpacity>

        {/* Tarjeta 3: Clientes */}
        <TouchableOpacity
          activeOpacity={0.9}
          onPress={() => onNavigate('ReporteClientes')}
          style={[
            styles.tarjetaKpiBase,
            {
              backgroundColor: theme.cardColor,
              borderColor: theme.borderColor,
              flexBasis: compact ? '47%' : 220,
            },
          ]}
        >
          <View style={styles.cabeceraKpi}>
            <Users size={15} color={theme.textSecondary} strokeWidth={2.2} />
            <Text style={[styles.etiquetaKpiNormal, { color: theme.textSecondary }]}>
              Clientes
            </Text>
          </View>

          <Text style={[styles.valorKpiNormal, { color: theme.textColor }]} numberOfLines={1}>
            {metrics.totalClientes}
          </Text>

          <View style={styles.pieKpi}>
            <Text style={[styles.enlaceKpiNormal, { color: theme.primaryColor }]}>
              Ver detalle →
            </Text>
          </View>
        </TouchableOpacity>

        {/* Tarjeta 4: Lotes libres */}
        <TouchableOpacity
          activeOpacity={0.9}
          onPress={() => onNavigate('Lotes')}
          style={[
            styles.tarjetaKpiBase,
            {
              backgroundColor: theme.cardColor,
              borderColor: theme.borderColor,
              flexBasis: compact ? '47%' : 220,
            },
          ]}
        >
          <View style={styles.cabeceraKpi}>
            <Map size={15} color={theme.textSecondary} strokeWidth={2.2} />
            <Text style={[styles.etiquetaKpiNormal, { color: theme.textSecondary }]}>
              Lotes libres
            </Text>
          </View>

          <Text style={[styles.valorKpiNormal, { color: theme.textColor }]} numberOfLines={1}>
            {metrics.totalLotesDisponibles}
          </Text>

          <View style={styles.pieKpi}>
            <Text style={[styles.enlaceKpiNormal, { color: theme.primaryColor }]}>
              Ver detalle →
            </Text>
          </View>
        </TouchableOpacity>
      </View>

      {/* 3. Sección "Proyectos disponibles" */}
      <View style={styles.seccionProyectos}>
        <View style={styles.cabeceraSeccionProyectos}>
          <View style={styles.filaTituloSeccion}>
            <Text style={[styles.tituloSeccion, { color: theme.textColor }]}>
              Proyectos disponibles
            </Text>
            <View
              style={[
                styles.pildoraContador,
                { backgroundColor: conAlfa(theme.textColor || '#000000', 0.08) },
              ]}
            >
              <Text style={[styles.textoContador, { color: theme.textSecondary }]}>
                {projects.length}
              </Text>
            </View>
          </View>

          {/* Botón Buscar en cabecera de proyectos */}
          <View style={styles.filaAccionesCabeceraSeccion}>
            <TouchableOpacity
              style={[
                styles.botonBuscarCabecera,
                { borderColor: theme.borderColor, backgroundColor: theme.cardColor },
              ]}
              accessibilityRole="button"
              accessibilityLabel="Buscar proyectos por texto y fecha"
              onPress={() => setModalView('search')}
              activeOpacity={0.8}
            >
              <Search size={14} color={theme.textSecondary} strokeWidth={2.2} />
              <Text style={[styles.textoBuscarCabecera, { color: theme.textSecondary }]}>
                Buscar
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {!!loadError && (
          <Text accessibilityLiveRegion="polite" style={styles.errorCarga}>
            {loadError}
          </Text>
        )}

        {/* Lista contenedora unificada de proyectos */}
        {renderProjects(projects, false)}
      </View>

      {/* =====================================================
          10. MODAL: CONSULTA, ACCIONES Y CONFIRMACIÓN
          ===================================================== */}
      <AppModal legacyContent
        visible={modalView !== null}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={closeDialog}
      >
        <KeyboardAvoidingView
          style={styles.overlayModal}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <Pressable
            style={StyleSheet.absoluteFill}
            accessibilityLabel="Cerrar ventana"
            onPress={closeDialog}
          />

          {modalView === 'search' ? (
            <View
              accessibilityViewIsModal
              style={[
                styles.dialogoBusqueda,
                {
                  height: modalHeight,
                  backgroundColor: theme.cardColor,
                  borderColor: theme.borderColor,
                },
                modalCompact && styles.dialogoBusquedaCompacto,
              ]}
            >
              <View style={styles.cabeceraModal}>
                <Text style={[styles.tituloModal, { color: theme.textColor }]}>
                  Consultar proyectos
                </Text>

                <TouchableOpacity
                  style={[styles.botonCerrarModal, { backgroundColor: theme.backgroundColor }]}
                  accessibilityRole="button"
                  accessibilityLabel="Cerrar consulta"
                  onPress={closeDialog}
                >
                  <X size={18} color={theme.textSecondary} />
                </TouchableOpacity>
              </View>

              {/* Filtros de texto y fecha */}
              <View style={[styles.filaFiltros, modalCompact && styles.filaFiltrosApilada]}>
                <View
                  style={[
                    styles.campoBusquedaModal,
                    { backgroundColor: theme.backgroundColor, borderColor: theme.borderColor },
                  ]}
                >
                  <Search size={16} color={theme.textSecondary} />
                  <TextInput
                    value={searchQuery}
                    onChangeText={setSearchQuery}
                    placeholder="Buscar proyectos..."
                    placeholderTextColor={theme.textSecondary}
                    accessibilityLabel="Buscar por nombre, ubicación o descripción"
                    style={[styles.inputBusquedaModal, { color: theme.textColor }]}
                    autoCorrect={false}
                    autoCapitalize="none"
                    returnKeyType="search"
                  />
                  {!!searchQuery && (
                    <TouchableOpacity
                      style={styles.botonLimpiarCampo}
                      accessibilityLabel="Limpiar búsqueda"
                      onPress={() => setSearchQuery('')}
                    >
                      <X size={14} color={theme.textSecondary} />
                    </TouchableOpacity>
                  )}
                </View>

                <View style={[styles.campoFechaModal, modalCompact && styles.campoFechaModalCompacto]}>
                  <DateInput
                    value={selectedDate}
                    onChangeText={setSelectedDate}
                    placeholder="Seleccionar fecha"
                    accessibilityLabel="Fecha de registro del proyecto"
                    containerStyle={styles.dateInputWrapper}
                  />
                  {!!selectedDate && (
                    <TouchableOpacity
                      style={[styles.botonLimpiarFecha, { borderColor: theme.borderColor }]}
                      accessibilityLabel="Quitar fecha"
                      onPress={() => setSelectedDate('')}
                    >
                      <X size={15} color={theme.textSecondary} />
                    </TouchableOpacity>
                  )}
                </View>
              </View>

              {!!invalidDate && (
                <Text style={styles.avisoFechaInvalida}>
                  Introduce una fecha válida: DD/MM/AAAA.
                </Text>
              )}

              {/* Cabecera de resultados */}
              <View style={styles.cabeceraResultadosModal}>
                <View style={styles.resumenConteoModal}>
                  <Text style={[styles.textoConteoModal, { color: theme.textSecondary }]}>
                    {filteredProjects.length}{' '}
                    {filteredProjects.length === 1 ? 'resultado' : 'resultados'}
                  </Text>
                  {syncing && <ActivityIndicator size="small" color={theme.primaryColor} />}
                </View>

                {!!(searchQuery || selectedDate) && (
                  <TouchableOpacity
                    onPress={clearFilters}
                    accessibilityRole="button"
                    style={styles.botonLimpiarFiltros}
                  >
                    <Text style={[styles.textoLimpiarFiltros, { color: theme.primaryColor }]}>
                      Limpiar filtros
                    </Text>
                  </TouchableOpacity>
                )}
              </View>

              {!!loadError && <Text style={styles.errorCarga}>{loadError}</Text>}

              {renderProjects(filteredProjects, true)}
            </View>
          ) : modalView === 'actions' ? (
            <View
              accessibilityViewIsModal
              style={[
                styles.dialogoAcciones,
                { backgroundColor: theme.cardColor, borderColor: theme.borderColor },
              ]}
            >
              <View style={styles.cabeceraModal}>
                <Text
                  style={[styles.tituloAccionesModal, { color: theme.textColor }]}
                  numberOfLines={1}
                >
                  {activeProject?.title || 'Proyecto'}
                </Text>
                <TouchableOpacity
                  style={styles.botonCerrarModal}
                  onPress={closeDialog}
                  accessibilityLabel="Cerrar acciones"
                >
                  <X size={17} color={theme.textSecondary} />
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                style={styles.opcionMenuAccion}
                onPress={() => activeProject && openProject(activeProject)}
              >
                <MapPin size={17} color={theme.primaryColor} />
                <Text style={[styles.textoOpcionMenu, { color: theme.textColor }]}>
                  Ver proyecto
                </Text>
              </TouchableOpacity>

              {canManageProjects && (
                <TouchableOpacity
                  style={styles.opcionMenuAccion}
                  onPress={() => activeProject && editProject(activeProject)}
                >
                  <Pencil size={17} color={theme.textSecondary} />
                  <Text style={[styles.textoOpcionMenu, { color: theme.textColor }]}>
                    Editar
                  </Text>
                </TouchableOpacity>
              )}

              {canDeleteProjects && (
                <TouchableOpacity
                  style={styles.opcionMenuAccion}
                  onPress={() => {
                    setDeleteError('');
                    setModalView('delete');
                  }}
                >
                  <Trash2 size={17} color={Colors.danger || '#EF4444'} />
                  <Text style={[styles.textoOpcionMenu, { color: Colors.danger || '#EF4444' }]}>
                    Eliminar
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          ) : modalView === 'delete' ? (
            <View
              accessibilityViewIsModal
              style={[
                styles.dialogoConfirmar,
                { backgroundColor: theme.cardColor, borderColor: theme.borderColor },
              ]}
            >
              <Text style={[styles.tituloModal, { color: theme.textColor }]}>
                Eliminar proyecto
              </Text>

              <Text style={[styles.mensajeConfirmacion, { color: theme.textSecondary }]}>
                ¿Seguro que deseas eliminar “{activeProject?.title}”?
              </Text>

              {!!deleteError && (
                <Text accessibilityLiveRegion="polite" style={styles.errorCarga}>
                  {deleteError}
                </Text>
              )}

              <View style={styles.accionesConfirmacion}>
                <TouchableOpacity
                  style={[
                    styles.botonCancelarModal,
                    { borderColor: theme.borderColor, backgroundColor: theme.cardColor },
                  ]}
                  disabled={isDeletingProject}
                  onPress={closeDialog}
                >
                  <Text style={[styles.textoBotonCancelar, { color: theme.textColor }]}>
                    Cancelar
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.botonEliminarModal, isDeletingProject && styles.deshabilitado]}
                  disabled={isDeletingProject}
                  onPress={confirmDeleteProject}
                >
                  {isDeletingProject ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Text style={styles.textoBotonEliminar}>Eliminar</Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          ) : null}
        </KeyboardAvoidingView>
      </AppModal>
    </ScrollView>
  );
}

// ============================================================
// 11. HOJA DE ESTILOS PROFESIONAL Y RESPONSIVE
// ============================================================

const styles = StyleSheet.create({
  pantalla: {
    flex: 1,
  },
  contenedorContenido: {
    gap: 22,
    width: '100%',
    alignSelf: 'center',
  },
  contenedorContenidoCompacto: {
    gap: 16,
  },

  // 1. Cabecera y bienvenida
  cabeceraBienvenida: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 14,
  },
  columnaBienvenida: {
    flex: 1,
    minWidth: 260,
  },
  textoSaludo: {
    fontFamily: Fonts.bold,
    fontSize: 23,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  subtituloBienvenida: {
    fontFamily: Fonts.regular,
    fontSize: 13,
    marginTop: 4,
  },
  numeroResaltado: {
    fontWeight: '700',
  },

  // Píldoras de acción rápida
  scrollPildoras: {
    flexShrink: 1,
    flexGrow: 0,
  },
  // Ancho completo en móvil para no recortar la última píldora
  scrollPildorasCompacto: {
    flexShrink: 0,
    flexGrow: 0,
    alignSelf: 'stretch',
  },
  filaPildorasAccion: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingRight: 4,
  },
  pildoraAccionPrimaria: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 1,
  },
  textoPildoraPrimaria: {
    color: '#FFFFFF',
    fontFamily: Fonts.semiBold,
    fontSize: 12.5,
    fontWeight: '600',
  },
  pildoraAccionSecundaria: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
  },
  textoPildoraSecundaria: {
    fontFamily: Fonts.medium,
    fontSize: 12.5,
    fontWeight: '500',
  },

  // Speed Dial FAB (móvil)
  fabContenedor: {
    position: 'absolute',
    bottom: 20,
    right: 20,
    alignItems: 'flex-end',
    zIndex: 100,
  },
  fabOverlay: {
    position: 'absolute',
    top: -9999,
    left: -9999,
    right: -9999,
    bottom: -9999,
    backgroundColor: 'rgba(0,0,0,0.25)',
  },
  fabOpciones: {
    alignItems: 'flex-end',
    gap: 10,
    marginBottom: 12,
  },
  fabOpcionFila: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  fabEtiqueta: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 3,
  },
  fabEtiquetaTexto: {
    fontFamily: Fonts.semiBold,
    fontSize: 13,
    fontWeight: '600',
  },
  fabOpcionBoton: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 4,
  },
  fabBotonPrincipal: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 8,
  },

  // 2. Grilla de 4 Tarjetas KPI
  grillaKpi: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
  },
  tarjetaKpiBase: {
    flexGrow: 1,
    flexBasis: 220,
    minHeight: 126,
    paddingHorizontal: 18,
    paddingVertical: 16,
    borderRadius: 16,
    borderWidth: 1,
    justifyContent: 'space-between',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  tarjetaKpiDestacada: {
    borderWidth: 0,
    shadowOpacity: 0.14,
    shadowRadius: 10,
    elevation: 4,
  },
  cabeceraKpi: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  etiquetaKpiDestacada: {
    color: 'rgba(255, 255, 255, 0.75)',
    fontSize: 12.5,
    fontWeight: '500',
    fontFamily: Fonts.medium,
  },
  etiquetaKpiNormal: {
    fontSize: 12.5,
    fontWeight: '500',
    fontFamily: Fonts.medium,
  },
  valorKpiDestacado: {
    color: '#FFFFFF',
    fontFamily: Fonts.bold,
    fontSize: 27,
    fontWeight: '800',
    letterSpacing: -0.4,
    marginVertical: 4,
  },
  valorKpiNormal: {
    fontFamily: Fonts.bold,
    fontSize: 27,
    fontWeight: '800',
    letterSpacing: -0.4,
    marginVertical: 4,
  },
  pieKpi: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
  enlaceKpiDestacado: {
    fontSize: 12,
    fontWeight: '600',
    fontFamily: Fonts.semiBold,
  },
  enlaceKpiNormal: {
    fontSize: 12,
    fontWeight: '600',
    fontFamily: Fonts.semiBold,
  },

  // 3. Sección "Proyectos disponibles"
  seccionProyectos: {
    marginTop: 4,
  },
  cabeceraSeccionProyectos: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 12,
    flexWrap: 'wrap',
  },
  filaTituloSeccion: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  tituloSeccion: {
    fontFamily: Fonts.bold,
    fontSize: 18,
    fontWeight: '700',
  },
  pildoraContador: {
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  textoContador: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  filaAccionesCabeceraSeccion: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  botonBuscarCabecera: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  textoBuscarCabecera: {
    fontSize: 12.5,
    fontWeight: '500',
  },
  botonNuevoCabecera: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  textoNuevoCabecera: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  enlaceVerTodos: {
    paddingVertical: 6,
    paddingHorizontal: 4,
  },
  textoVerTodos: {
    fontSize: 12.5,
    fontWeight: '500',
  },

  // Tarjeta unificada contenedora de proyectos
  tarjetaContenedoraProyectos: {
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  listaProyectos: {
    width: '100%',
  },

  // Fila de proyecto
  filaProyecto: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
    flexWrap: 'wrap',
    gap: 12,
  },
  filaProyectoCompacta: {
    flexDirection: 'column',
    alignItems: 'stretch',
    paddingVertical: 12,
  },
  areaPrincipalProyecto: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  cuadroIconoProyecto: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  columnaInfoProyecto: {
    flex: 1,
    minWidth: 0,
    justifyContent: 'center',
  },
  filaTituloYBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minWidth: 0,
    flex: 1,
  },
  tituloProyecto: {
    fontSize: 15,
    fontWeight: '700',
    fontFamily: Fonts.bold,
    flexShrink: 1,
    minWidth: 0,
  },
  badgeEstado: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
    flexShrink: 0,
  },
  textoBadgeEstado: {
    fontSize: 10.5,
    fontWeight: '600',
  },

  // Estadísticas del proyecto (lado derecho)
  columnaEstadisticas: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 24,
  },
  columnaEstadisticasCompacta: {
    justifyContent: 'space-between',
    paddingTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(0,0,0,0.06)',
    gap: 12,
  },
  cajaMetricaProyecto: {
    alignItems: 'center',
    minWidth: 44,
  },
  numeroMetricaProyecto: {
    fontSize: 17,
    fontWeight: '800',
    fontFamily: Fonts.bold,
  },
  etiquetaMetricaProyecto: {
    fontSize: 9.5,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  cajaOcupacionProyecto: {
    alignItems: 'center',
    minWidth: 96,
  },
  barraOcupacionFondo: {
    width: 90,
    height: 4,
    borderRadius: 2,
    overflow: 'hidden',
  },
  barraOcupacionRelleno: {
    height: '100%',
    borderRadius: 2,
  },
  botonMasOpciones: {
    padding: 6,
    borderRadius: 6,
  },

  // Estados vacíos y error
  estadoVacio: {
    minHeight: 120,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  textoVacio: {
    fontSize: 13,
  },
  errorCarga: {
    color: '#EF4444',
    fontSize: 11.5,
    marginBottom: 8,
  },

  // Modales
  overlayModal: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    backgroundColor: Colors.overlay,
  },
  dialogoBusqueda: {
    width: '100%',
    maxWidth: 960,
    padding: 20,
    borderRadius: 14,
    borderWidth: 1,
    overflow: 'hidden',
  },
  dialogoBusquedaCompacto: {
    padding: 12,
  },
  cabeceraModal: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 12,
  },
  tituloModal: {
    fontSize: 16,
    fontWeight: '700',
    fontFamily: Fonts.bold,
  },
  botonCerrarModal: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
  },
  filaFiltros: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 10,
  },
  filaFiltrosApilada: {
    flexDirection: 'column',
    alignItems: 'stretch',
  },
  campoBusquedaModal: {
    flex: 1,
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    gap: 8,
    borderWidth: 1,
    borderRadius: 8,
  },
  inputBusquedaModal: {
    flex: 1,
    fontSize: 13,
    paddingVertical: 0,
  },
  botonLimpiarCampo: {
    padding: 4,
  },
  campoFechaModal: {
    width: 240,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  campoFechaModalCompacto: {
    width: '100%',
  },
  dateInputWrapper: {
    flex: 1,
    marginBottom: 0,
  },
  botonLimpiarFecha: {
    width: 34,
    height: 40,
    borderWidth: 1,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avisoFechaInvalida: {
    color: '#EF4444',
    fontSize: 11,
    marginBottom: 8,
  },
  cabeceraResultadosModal: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  resumenConteoModal: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  textoConteoModal: {
    fontSize: 12,
  },
  botonLimpiarFiltros: {
    paddingVertical: 4,
  },
  textoLimpiarFiltros: {
    fontSize: 12,
    fontWeight: '600',
  },

  // Acciones y confirmación
  dialogoAcciones: {
    width: '100%',
    maxWidth: 340,
    padding: 16,
    borderRadius: 14,
    borderWidth: 1,
    gap: 4,
  },
  tituloAccionesModal: {
    fontSize: 14.5,
    fontWeight: '700',
    flex: 1,
  },
  opcionMenuAccion: {
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 8,
    borderRadius: 8,
  },
  textoOpcionMenu: {
    fontSize: 13,
    fontWeight: '500',
  },
  dialogoConfirmar: {
    width: '100%',
    maxWidth: 420,
    padding: 20,
    borderRadius: 14,
    borderWidth: 1,
  },
  mensajeConfirmacion: {
    fontSize: 13,
    lineHeight: 19,
    marginVertical: 14,
  },
  accionesConfirmacion: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 8,
  },
  botonCancelarModal: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
  },
  textoBotonCancelar: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  botonEliminarModal: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#EF4444',
    minWidth: 84,
    alignItems: 'center',
  },
  textoBotonEliminar: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '600',
  },
  deshabilitado: {
    opacity: 0.6,
  },
});