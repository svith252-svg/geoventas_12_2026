import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {  ActivityIndicator,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { useResponsive } from '../hooks/useResponsive';
import {
  Building2,
  Camera,
  ChevronRight,
  FolderOpen,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
  UploadCloud,
  Check,
  FileText,
  CheckCircle2,
  AlertCircle,
  Tag,
  Save,
} from 'lucide-react-native';
import * as DocumentPicker from 'expo-document-picker';
import CustomModal, { ModalDetailItem } from '../components/CustomModal';
import { AppModal, Input, Select, BotonGuardar, BotonCancelar } from '../components/ui';
import ImportarPlanoModal from '../components/modals/ImportarPlanoModal';
import { api } from '../services/api';
import { planosService, ArchivoParaSubir } from '../services/planosService';
import { subirImagenRegistro } from '../services/imagenesService';
import {
  Ciudad,
  Distrito,
  DepartamentoCatalogoOficial,
  LoteDetectado,
  ManzanaDetectada,
  Provincia,
  ResultadoProcesamientoPlano,
  ResultadoImportacionFinal,
  UbicacionCatalogoOficial,
} from '../types';
import { SCREENS } from '../constants/Screens';
import { Colors } from '../constants/Colors';
import { formatNumber } from '../utils/format';
import { useTranslation } from 'react-i18next';
import { useTheme, getTemaActual, TEMAS_DISPONIBLES, onCambioTema } from '../services/themeService';
import { getUserSession } from '../services/sessionStorage';

// ======================================================
// TIPOS Y COLORES
// ======================================================

export interface RegistroProyectoScreenProps {
  onNavigate?: (screenName: string, params?: any) => void;
  routeParams?: any;
}

interface ProyectoVista {
  id: string;
  title: string;
  location: string;
  description: string;
  partidaRegistral: string;
  areaTotal: string;
  perimetro: string;
  priceRange: string;
  image: string;
  availableLots: number | null;
  soldLots: number | null;
  totalLots: number | null;
  provinciaId?: string | number;
  distritoId?: string | number;
  ciudadId?: string | number;
  provincia?: string;
  distrito?: string;
  ciudad?: string;
}

interface Formulario {
  title: string;
  location: string;
  provinciaNombre: string;
  distritoNombre: string;
  ciudadNombre: string;
  partidaRegistral: string;
  areaTotal: string;
  perimetro: string;
  description: string;
  totalLots: string;
  priceRange: string;
  imageUrl: string;
  provinciaId: string;
  distritoId: string;
  ciudadId: string;
}

interface ArchivoPlanoEstado {
  nombre: string;
  tamanioBytes?: number;
  extension: string;
  estado: 'subiendo' | 'procesando' | 'listo' | 'error';
  progreso: number;
  mensajeEstado?: string;
  mensajeError?: string;
  archivoId?: string;
}

interface DatosPlanoExtraidos {
  archivoId: string;
  totalLotes: number;
  totalManzanas: number;
  areaTotalM2: number;
  elementosDescartados: number;
  lotes: LoteDetectado[];
  manzanas: ManzanaDetectada[];
  advertencias: string[];
  capasDisponibles: string[];
}

function mapearDatosExtraidos(
  archivoId: string,
  data: ResultadoProcesamientoPlano,
): DatosPlanoExtraidos {
  return {
    archivoId,
    totalLotes: data.totalLotes ?? 0,
    totalManzanas: data.totalManzanas ?? 0,
    areaTotalM2: data.areaTotalM2 ?? 0,
    elementosDescartados: data.elementosDescartados ?? 0,
    lotes: data.lotes ?? [],
    manzanas: data.manzanas ?? [],
    advertencias: data.advertencias ?? [],
    capasDisponibles: data.capasDisponibles ?? [],
  };
}

interface ElementoRevisionPlano {
  id: string;
  tipo: 'Manzana' | 'Lote';
  nombre: string;
  detalle: string;
}

interface Aviso {
  visible: boolean;
  title: string;
  message: string;
  type: 'success' | 'error' | 'info';
  details?: ModalDetailItem[];
  showCancel: boolean;
  confirmText: string;
  cancelText: string;
  onConfirm?: () => void;
}

const obtenerTokensActuales = () => {
  const id = getTemaActual();
  return (TEMAS_DISPONIBLES[id] || TEMAS_DISPONIBLES.ecologico).tokens;
};

const UI = {
  get background() { return obtenerTokensActuales().fondo; },
  get surface() { return obtenerTokensActuales().superficie; },
  get text() { return obtenerTokensActuales().texto; },
  get muted() { return obtenerTokensActuales().textoSuave; },
  get border() { return obtenerTokensActuales().borde; },
  get primary() { return obtenerTokensActuales().primario; },
  get primarySoft() { return obtenerTokensActuales().primarioSuave; },
  get danger() { return obtenerTokensActuales().error; },
  get dangerSoft() { return obtenerTokensActuales().errorSuave; },
};

const FORMULARIO_VACIO: Formulario = {
  title: '',
  location: '',
  provinciaNombre: '',
  distritoNombre: '',
  ciudadNombre: '',
  partidaRegistral: '',
  areaTotal: '',
  perimetro: '',
  description: '',
  totalLots: '',
  priceRange: '',
  imageUrl: '',
  provinciaId: '',
  distritoId: '',
  ciudadId: '',
};

// ======================================================
// UTILIDADES: NO SE AÑADEN DATOS FICTICIOS
// ======================================================

function leerCantidad(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;

  const number = Number(value);
  return Number.isSafeInteger(number) && number >= 0 ? number : null;
}

function normalizarProyecto(project: any): ProyectoVista {
  return {
    id: String(project.id),
    title: String(project.titulo ?? project.title ?? ''),
    location: String(project.ubicacion ?? project.location ?? ''),
    description: String(project.descripcion ?? project.description ?? ''),
    partidaRegistral: String(
      project.partidaRegistral ?? project.partida_registral ?? '',
    ),
    areaTotal: String(project.areaTotal ?? project.area ?? ''),
    perimetro: String(project.perimetro ?? ''),
    priceRange: String(project.rangoPrecio ?? project.priceRange ?? ''),
    image: String(project.imagenUrl ?? project.image ?? ''),
    availableLots: leerCantidad(
      project.lotesDisponibles ?? project.availableLots,
    ),
    soldLots: leerCantidad(project.lotesVendidos ?? project.soldLots),
    totalLots: leerCantidad(project.totalLotes ?? project.totalLots),
    provinciaId: project.provinciaId,
    distritoId: project.distritoId,
    ciudadId: project.ciudadId,
    provincia: project.provincia,
    distrito: project.distrito,
    ciudad: project.ciudad,
  };
}

// Permite buscar sin distinguir mayúsculas ni tildes.
function textoBusqueda(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function normalizarNombreUbicacion(value?: string | null): string {
  return (value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLocaleLowerCase();
}

interface BorradorProyectoPersistido {
  version: 1;
  proyectoId: string;
  proyectoCreado: boolean;
  form: Formulario;
  archivoPlano?: Pick<ArchivoPlanoEstado, 'nombre' | 'tamanioBytes' | 'extension' | 'archivoId'>;
}

function obtenerClaveBorradorProyecto(): string {
  const session = getUserSession();
  const user = session?.user ?? session;
  const owner = user?.id ?? user?.usuarioId ?? user?.email ?? user?.correo ?? 'sesion';
  return `appterrenos:proyecto:borrador:v1:${String(owner)}`;
}

function nuevoIdBorradorProyecto(): string {
  return `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

// ======================================================
// COMPONENTES PEQUEÑOS COMPARTIDOS
// ======================================================

function Accion({
  title,
  onPress,
  icon,
  primary = false,
  danger = false,
  disabled = false,
}: {
  title: string;
  onPress: () => void;
  icon?: React.ReactNode;
  primary?: boolean;
  danger?: boolean;
  disabled?: boolean;
}) {
  const [focused, setFocused] = useState(false);

  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled }}
      disabled={disabled}
      activeOpacity={0.8}
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={[
        styles.button,
        primary && styles.buttonPrimary,
        danger && styles.buttonDanger,
        focused && styles.buttonFocused,
        disabled && styles.disabled,
      ]}
    >
      {icon}
      <Text
        style={[
          styles.buttonText,
          primary && styles.buttonTextPrimary,
          danger && styles.buttonTextDanger,
        ]}
      >
        {title}
      </Text>
    </TouchableOpacity>
  );
}

// La miniatura de portada: 72x72 px, radio 8 px, borde punteado colorBordeFuerte, fondo superficie secundaria.
function Miniatura({ uri }: { uri: string }) {
  const [failed, setFailed] = useState(false);
  const theme = useTheme();
  const isDark = theme.id === 'oscuro';
  const borderStrong = theme.tokens?.borderStrong || (isDark ? '#3E464F' : '#8ECBA1');
  const surfaceSecondary = theme.tokens?.surfaceSecondary || (isDark ? '#20252A' : '#F8FAFC');
  const textSecondary = theme.tokens?.textoSecundario || theme.textSecondary || '#64748B';

  useEffect(() => {
    setFailed(false);
  }, [uri]);

  return (
    <View
      style={[
        styles.modalThumbnail,
        {
          backgroundColor: surfaceSecondary,
          borderColor: borderStrong,
        },
      ]}
    >
      {uri && !failed ? (
        <Image
          source={{ uri }}
          style={styles.modalThumbnailImage}
          resizeMode="cover"
          accessibilityLabel="Imagen del proyecto"
          onError={() => setFailed(true)}
        />
      ) : (
        <Building2 size={24} color={textSecondary} />
      )}
    </View>
  );
}

// Botón secundario corporativo para seleccionar o quitar imagen (sin fondos negros ajenos al sistema)
function BotonSeleccionarImagen({
  title,
  onPress,
  icon,
  danger = false,
}: {
  title: string;
  onPress: () => void;
  icon?: React.ReactNode;
  danger?: boolean;
}) {
  const theme = useTheme();
  const [isHovered, setIsHovered] = useState(false);
  const isDark = theme.id === 'oscuro';
  const borderColor = theme.tokens?.borde || theme.borderColor || '#E2E8F0';
  const textPrimary = danger
    ? (theme.tokens?.error || '#EF4444')
    : (theme.tokens?.textoPrimario || theme.textColor || '#0F172A');
  const surfaceSecondary = theme.tokens?.surfaceSecondary || (isDark ? '#20252A' : '#F8FAFC');

  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={title}
      activeOpacity={0.8}
      onPress={onPress}
      {...({
        onMouseEnter: Platform.OS === 'web' ? () => setIsHovered(true) : undefined,
        onMouseLeave: Platform.OS === 'web' ? () => setIsHovered(false) : undefined,
      } as any)}
      style={[
        styles.imageSelectButton,
        {
          borderColor: danger ? (theme.tokens?.error || '#EF4444') : borderColor,
          backgroundColor: isHovered ? surfaceSecondary : 'transparent',
        },
      ]}
    >
      {icon}
      <Text style={[styles.imageSelectButtonText, { color: textPrimary }]}>
        {title}
      </Text>
    </TouchableOpacity>
  );
}

// ======================================================
// PANTALLA PRINCIPAL
// ======================================================

export default function RegistroProyectoScreen({
  onNavigate,
  routeParams,
}: RegistroProyectoScreenProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { width, height, isMobile } = useResponsive();
  const { fontScale } = useWindowDimensions();

  const esMovil = isMobile;
  const styles = useMemo(() => crearEstilos(UI), [theme]);
  const isDark = theme.id === 'oscuro';
  const progressFillColor =
    theme.id === 'azul'
      ? '#1D4ED8'
      : isDark
        ? '#3B82F6'
        : (theme.primaryColor || '#2563EB');
  const progressTrackBg = isDark ? '#2C3238' : '#DBEAFE';
  const progressBadgeBg = isDark
    ? '#1E293B'
    : theme.id === 'azul'
      ? '#EFF6FF'
      : '#EFF6FF';
  const progressBadgeBorder = isDark
    ? '#3B82F6'
    : theme.id === 'azul'
      ? '#BFDBFE'
      : '#BFDBFE';
  const cardBg = theme.tokens?.tarjeta || theme.cardColor || (isDark ? '#1C2024' : '#FFFFFF');
  const textPrimary = theme.tokens?.textoPrimario || theme.textColor || (isDark ? '#E8EAED' : '#0F172A');
  const textSecondary = theme.tokens?.textoSecundario || theme.textSecondary || (isDark ? '#9AA3AD' : '#64748B');
  const borderColor = theme.tokens?.borde || theme.borderColor || (isDark ? '#2C3238' : '#E2E8F0');
  const borderStrong = theme.tokens?.borderStrong || (isDark ? '#3E464F' : '#8ECBA1');
  const surfaceSecondary = theme.tokens?.surfaceSecondary || (isDark ? '#20252A' : '#F8FAFC');
  const primaryColor = theme.tokens?.botonPrimarioFondo || theme.primaryColor || '#1D4ED8';
  const primaryTextColor = theme.tokens?.botonPrimarioTexto || '#FFFFFF';
  const modalBorderColor = borderColor;

  const [availableWidth, setAvailableWidth] = useState(width);
  const [formWidth, setFormWidth] = useState(0);

  const compact = availableWidth / Math.max(fontScale, 1) < 760;
  const compactForm = esMovil || formWidth / Math.max(fontScale, 1) < 420;

  // Datos cargados desde la API.
  const [proyectos, setProyectos] = useState<ProyectoVista[]>([]);
  const [loadingProyectos, setLoadingProyectos] = useState(true);
  const [projectsError, setProjectsError] = useState('');

  // Búsqueda independiente: nunca filtra la lista principal.
  const [showSearchModal, setShowSearchModal] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Registro y edición.
  const [showStandardModal, setShowStandardModal] = useState(false);
  const [editingProjectId, setEditingProjectId] = useState<string | null>(null);
  const [form, setForm] = useState<Formulario>({ ...FORMULARIO_VACIO });
  const [draftProjectId, setDraftProjectId] = useState<string | null>(null);
  const [draftPersistenceError, setDraftPersistenceError] = useState('');
  const [planoImportacionPendiente, setPlanoImportacionPendiente] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [progressVisible, setProgressVisible] = useState(false);
  const [saveProgress, setSaveProgress] = useState(0);
  const [saveProgressMsg, setSaveProgressMsg] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Catálogos geográficos.
  const [provincias, setProvincias] = useState<Provincia[]>([]);
  const [distritos, setDistritos] = useState<Distrito[]>([]);
  const [ciudades, setCiudades] = useState<Ciudad[]>([]);
  const [loadingCatalogos, setLoadingCatalogos] = useState(true);
  const [catalogosError, setCatalogosError] = useState('');
  const [loadingCatalogoUbigeo, setLoadingCatalogoUbigeo] = useState(true);
  const [departamentosUbigeo, setDepartamentosUbigeo] = useState<DepartamentoCatalogoOficial[]>([]);
  const [provinciasUbigeo, setProvinciasUbigeo] = useState<UbicacionCatalogoOficial[]>([]);
  const [distritosUbigeo, setDistritosUbigeo] = useState<UbicacionCatalogoOficial[]>([]);
  const [centrosPobladosUbigeo, setCentrosPobladosUbigeo] = useState<UbicacionCatalogoOficial[]>([]);
  const [departamentoUbigeoCodigo, setDepartamentoUbigeoCodigo] = useState('');
  const [provinciaUbigeoCodigo, setProvinciaUbigeoCodigo] = useState('');
  const [distritoUbigeoCodigo, setDistritoUbigeoCodigo] = useState('');
  const [centroPobladoUbigeoCodigo, setCentroPobladoUbigeoCodigo] = useState('');
  const [usarCatalogoUbigeo, setUsarCatalogoUbigeo] = useState(false);
  const [loadingUbigeoProvincias, setLoadingUbigeoProvincias] = useState(false);
  const [loadingUbigeoDistritos, setLoadingUbigeoDistritos] = useState(false);
  const [loadingUbigeoCentros, setLoadingUbigeoCentros] = useState(false);
  const [catalogoUbigeoError, setCatalogoUbigeoError] = useState('');
  const provinciaUbigeoRequestRef = useRef(0);
  const distritoUbigeoRequestRef = useRef(0);
  const centroUbigeoRequestRef = useRef(0);

  // Importador existente.
  const [showImportarModal, setShowImportarModal] = useState(
    routeParams?.mode === 'dwg',
  );
  const [selectedProyectoForPlano, setSelectedProyectoForPlano] =
    useState<ProyectoVista | null>(null);

  // Estados para subida y extracción automática de planos (CAD / Vectorial)
  const [archivoPlano, setArchivoPlano] = useState<ArchivoPlanoEstado | null>(null);
  const [datosExtraidos, setDatosExtraidos] = useState<DatosPlanoExtraidos | null>(null);
  const [mostrarRevisionPlano, setMostrarRevisionPlano] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const [isDropzoneHovered, setIsDropzoneHovered] = useState(false);
  const [isBrowseHovered, setIsBrowseHovered] = useState(false);
  const [modalMontoPromedioVisible, setModalMontoPromedioVisible] = useState(false);
  const [montoPromedioInput, setMontoPromedioInput] = useState('');
  const [montoPromedioError, setMontoPromedioError] = useState('');
  const abortPlanoRef = useRef<AbortController | null>(null);

  const elementosRevisionPlano = useMemo<ElementoRevisionPlano[]>(() => {
    if (!datosExtraidos) return [];

    return [
      ...datosExtraidos.manzanas.map((manzana, index) => ({
        id: `manzana-${index}-${manzana.nombre}`,
        tipo: 'Manzana' as const,
        nombre: manzana.nombre,
        detalle: `${manzana.totalLotes} lotes · ${formatNumber(manzana.areaM2)} m²`,
      })),
      ...datosExtraidos.lotes.map((lote, index) => ({
        id: `lote-${index}-${lote.manzanaNombre}-${lote.numero}`,
        tipo: 'Lote' as const,
        nombre: `${lote.manzanaNombre} / Lote ${lote.numero}`,
        detalle: `${formatNumber(lote.areaM2)} m² · ${lote.estado || 'Estado no indicado'}`,
      })),
    ];
  }, [datosExtraidos]);

  // Control de operaciones y respuestas pendientes.
  const mountedRef = useRef(true);
  const savingRef = useRef(false);
  const deletingRef = useRef(false);
  const projectsRequestRef = useRef(0);
  const formSessionRef = useRef(0);
  const handledEditRouteRef = useRef('');
  const draftProjectIdRef = useRef<string | null>(null);
  const draftHydratedRef = useRef(false);
  const draftStorageKey = useMemo(obtenerClaveBorradorProyecto, []);

  const [aviso, setAviso] = useState<Aviso>({
    visible: false,
    title: '',
    message: '',
    type: 'info',
    showCancel: false,
    confirmText: 'ENTENDIDO',
    cancelText: 'CANCELAR',
  });

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const aplicarResultadoPlano = useCallback((
    archivoId: string,
    resultado: ResultadoProcesamientoPlano,
    nombre: string,
    tamanioBytes: number | undefined,
    extension: string,
  ) => {
    const datos = mapearDatosExtraidos(archivoId, resultado);
    setDatosExtraidos(datos);
    setArchivoPlano({
      nombre,
      tamanioBytes,
      extension,
      estado: 'listo',
      progreso: 100,
      mensajeEstado: 'Extracción completada con éxito',
      archivoId,
    });
    if (datos.totalLotes > 0 || datos.areaTotalM2 > 0) {
      setForm(previous => ({
        ...previous,
        totalLots: datos.totalLotes > 0 ? String(datos.totalLotes) : previous.totalLots,
        areaTotal: datos.areaTotalM2 > 0 ? datos.areaTotalM2.toFixed(2) : previous.areaTotal,
      }));
    }
  }, []);

  useEffect(() => {
    if (Platform.OS !== 'web') {
      draftHydratedRef.current = true;
      return;
    }

    try {
      const saved = window.sessionStorage.getItem(draftStorageKey);
      if (!saved) {
        draftHydratedRef.current = true;
        return;
      }

      const parsed = JSON.parse(saved) as Partial<BorradorProyectoPersistido>;
      const savedForm = parsed.form;
      const fieldsValidos = savedForm &&
        Object.values(savedForm).every(value => typeof value === 'string');
      if (
        parsed.version !== 1 ||
        typeof parsed.proyectoId !== 'string' ||
        !parsed.proyectoId ||
        !fieldsValidos
      ) {
        window.sessionStorage.removeItem(draftStorageKey);
        draftHydratedRef.current = true;
        return;
      }

      const proyectoId = parsed.proyectoId;
      const archivoGuardado = parsed.archivoPlano;
      draftProjectIdRef.current = proyectoId;
      setDraftProjectId(proyectoId);
      setForm({ ...FORMULARIO_VACIO, ...savedForm });
      setEditingProjectId(parsed.proyectoCreado ? proyectoId : null);
      setPlanoImportacionPendiente(Boolean(parsed.proyectoCreado && archivoGuardado?.archivoId));
      setShowStandardModal(true);

      if (archivoGuardado?.archivoId) {
        if (parsed.proyectoCreado) {
          void planosService.obtenerArchivo(archivoGuardado.archivoId).then(response => {
            if (!mountedRef.current) return;
            setPlanoImportacionPendiente(
              !response.success || response.data?.proyectoId !== proyectoId,
            );
          }).catch(error => {
            console.error('[RegistroProyecto] No se pudo verificar el vínculo del plano con el proyecto.', error);
            if (mountedRef.current) setPlanoImportacionPendiente(true);
          });
        }

        setArchivoPlano({
          nombre: archivoGuardado.nombre,
          tamanioBytes: archivoGuardado.tamanioBytes,
          extension: archivoGuardado.extension,
          estado: 'procesando',
          progreso: 50,
          mensajeEstado: 'Recuperando el plano ya subido...',
          archivoId: archivoGuardado.archivoId,
        });

        void planosService.obtenerEstado(archivoGuardado.archivoId).then(response => {
          if (!mountedRef.current) return;
          if (response.success && response.data?.resultado) {
            aplicarResultadoPlano(
              archivoGuardado.archivoId!,
              response.data.resultado,
              archivoGuardado.nombre,
              archivoGuardado.tamanioBytes,
              archivoGuardado.extension,
            );
            return;
          }

          setArchivoPlano(previous => previous?.archivoId === archivoGuardado.archivoId
            ? {
              ...previous,
              estado: 'error',
              progreso: 0,
              mensajeError: response.message || 'El plano sigue en el servidor; puede reintentar su lectura sin subirlo otra vez.',
            }
            : previous);
        }).catch(error => {
          if (!mountedRef.current) return;
          setArchivoPlano(previous => previous?.archivoId === archivoGuardado.archivoId
            ? {
              ...previous,
              estado: 'error',
              progreso: 0,
              mensajeError: error instanceof Error
                ? `${error.message}. El plano guardado puede leerse nuevamente sin volver a subirlo.`
                : 'No se pudo recuperar el resultado. Reintente la lectura sin subir el plano otra vez.',
            }
            : previous);
        });
      }
    } catch (error) {
      console.error('[RegistroProyecto] No se pudo recuperar el borrador guardado.', error);
      setDraftPersistenceError('No se pudo recuperar el borrador guardado en este navegador.');
    } finally {
      draftHydratedRef.current = true;
    }
  }, [aplicarResultadoPlano, draftStorageKey]);

  useEffect(() => {
    if (!draftHydratedRef.current || !draftProjectId || Platform.OS !== 'web') return;

    const borrador: BorradorProyectoPersistido = {
      version: 1,
      proyectoId: draftProjectId,
      proyectoCreado: editingProjectId === draftProjectId,
      form,
      ...(archivoPlano?.archivoId
        ? {
          archivoPlano: {
            nombre: archivoPlano.nombre,
            tamanioBytes: archivoPlano.tamanioBytes,
            extension: archivoPlano.extension,
            archivoId: archivoPlano.archivoId,
          },
        }
        : {}),
    };

    try {
      window.sessionStorage.setItem(draftStorageKey, JSON.stringify(borrador));
      setDraftPersistenceError('');
    } catch (error) {
      console.error('[RegistroProyecto] No se pudo conservar el borrador del proyecto.', error);
      setDraftPersistenceError('No se pudo conservar el borrador. Mantenga esta pantalla abierta y no vuelva a subir el plano.');
    }
  }, [archivoPlano, draftProjectId, draftStorageKey, editingProjectId, form]);

  const cambiarCampo = (field: keyof Formulario, value: string) => {
    if (savingRef.current) return;
    setForm(previous => ({ ...previous, [field]: value }));
  };

  const mostrarAviso = useCallback(
    (
      title: string,
      message: string,
      type: Aviso['type'] = 'error',
      options: Partial<Aviso> = {},
    ) => {
      if (!mountedRef.current) return;

      setAviso({
        visible: true,
        title,
        message,
        type,
        showCancel: false,
        confirmText: 'ENTENDIDO',
        cancelText: 'CANCELAR',
        ...options,
      });
    },
    [],
  );

  // ======================================================
  // CARGA DE DATOS
  // ======================================================

  const cargarProyectos = useCallback(async () => {
    const requestId = ++projectsRequestRef.current;
    setLoadingProyectos(true);
    setProjectsError('');

    try {
      const response = await api.getProyectos();

      if (
        !mountedRef.current ||
        requestId !== projectsRequestRef.current
      ) {
        return;
      }

      if (!response?.success || !Array.isArray(response.data)) {
        setProjectsError('No se pudo actualizar la lista de proyectos.');
        return;
      }

      // No se recortan resultados: se conserva toda la lista recibida.
      setProyectos(response.data.map(normalizarProyecto));
    } catch {
      if (
        mountedRef.current &&
        requestId === projectsRequestRef.current
      ) {
        setProjectsError(
          'No se pudieron cargar los proyectos. Revise su conexión e intente nuevamente.',
        );
      }
    } finally {
      if (
        mountedRef.current &&
        requestId === projectsRequestRef.current
      ) {
        setLoadingProyectos(false);
      }
    }
  }, []);

  const cargarCatalogosUbicacion = useCallback(async () => {
    setLoadingCatalogos(true);
    setLoadingCatalogoUbigeo(true);
    setCatalogosError('');
    setCatalogoUbigeoError('');

    try {
      const [prov, dist, ciud] = await Promise.all([
        api.getProvincias(true),
        api.getDistritos(undefined, true),
        api.getCiudades(undefined, undefined, true),
      ]);

      if (!mountedRef.current) return;

      const provOK = prov?.success && Array.isArray(prov.data);
      const distOK = dist?.success && Array.isArray(dist.data);
      const ciudOK = ciud?.success && Array.isArray(ciud.data);

      if (provOK) setProvincias(prov.data);
      if (distOK) setDistritos(dist.data);
      if (ciudOK) setCiudades(ciud.data);

      if (!provOK || !distOK || !ciudOK) {
        setCatalogosError('No se cargaron todos los catálogos de ubicación.');
      }
    } catch {
      if (mountedRef.current) {
        setCatalogosError('No se pudieron cargar las ubicaciones.');
      }
    } finally {
      if (mountedRef.current) setLoadingCatalogos(false);
    }

    try {
      const departamentos = await api.getCatalogoOficialDepartamentos();
      if (!mountedRef.current) return;

      if (departamentos?.success && Array.isArray(departamentos.data) && departamentos.data.length > 0) {
        setDepartamentosUbigeo(departamentos.data);
      } else {
        setDepartamentosUbigeo([]);
        setCatalogoUbigeoError(
          departamentos?.message || 'El catálogo oficial del INEI no tiene departamentos disponibles. Se mantienen las ubicaciones registradas.',
        );
      }
    } catch (error) {
      if (mountedRef.current) {
        setDepartamentosUbigeo([]);
        setCatalogoUbigeoError(
          error instanceof Error
            ? `No se pudo cargar el catálogo oficial del INEI: ${error.message}`
            : 'No se pudo cargar el catálogo oficial del INEI. Se mantienen las ubicaciones registradas.',
        );
      }
    } finally {
      if (mountedRef.current) setLoadingCatalogoUbigeo(false);
    }
  }, []);

  useEffect(() => {
    cargarProyectos();
    cargarCatalogosUbicacion();
  }, [cargarProyectos, cargarCatalogosUbicacion]);

  // ======================================================
  // UBICACIONES EN CASCADA
  // ======================================================

  const provinciaOptions = useMemo(
    () =>
      provincias.map(item => ({
        label:
          item.nombre +
          (item.departamento ? ` (${item.departamento})` : ''),
        value: String(item.id),
      })),
    [provincias],
  );

  const distritoOptions = useMemo(
    () =>
      distritos
        .filter(item => String(item.provinciaId) === form.provinciaId)
        .map(item => ({
          label: item.nombre,
          value: String(item.id),
        })),
    [distritos, form.provinciaId],
  );

  const ciudadOptions = useMemo(
    () =>
      ciudades
        .filter(item => String(item.distritoId) === form.distritoId)
        .map(item => ({
          label:
            item.nombre +
            (item.codigoPostal ? ` (CP: ${item.codigoPostal})` : ''),
          value: String(item.id),
        })),
    [ciudades, form.distritoId],
  );

  const departamentoUbigeoOptions = useMemo(
    () => departamentosUbigeo.map(item => ({ label: item.nombre, value: item.codigo })),
    [departamentosUbigeo],
  );
  const provinciaUbigeoOptions = useMemo(
    () => provinciasUbigeo.map(item => ({ label: item.nombre, value: item.codigo })),
    [provinciasUbigeo],
  );
  const distritoUbigeoOptions = useMemo(
    () => distritosUbigeo.map(item => ({ label: item.nombre, value: item.codigo })),
    [distritosUbigeo],
  );
  const centroPobladoUbigeoOptions = useMemo(
    () => centrosPobladosUbigeo.map(item => ({ label: item.nombre, value: item.codigo })),
    [centrosPobladosUbigeo],
  );

  const cambiarDepartamentoUbigeo = async (value: string) => {
    if (savingRef.current) return;

    provinciaUbigeoRequestRef.current += 1;
    distritoUbigeoRequestRef.current += 1;
    centroUbigeoRequestRef.current += 1;
    setUsarCatalogoUbigeo(true);
    setDepartamentoUbigeoCodigo(value);
    setProvinciaUbigeoCodigo('');
    setDistritoUbigeoCodigo('');
    setCentroPobladoUbigeoCodigo('');
    setProvinciasUbigeo([]);
    setDistritosUbigeo([]);
    setCentrosPobladosUbigeo([]);
    setCatalogoUbigeoError('');
    setForm(previous => ({
      ...previous,
      provinciaId: '',
      distritoId: '',
      ciudadId: '',
      provinciaNombre: '',
      distritoNombre: '',
      ciudadNombre: '',
    }));

    if (!value) return;

    const requestId = provinciaUbigeoRequestRef.current;
    setLoadingUbigeoProvincias(true);
    try {
      const response = await api.getCatalogoOficialProvincias(value);
      if (!mountedRef.current || requestId !== provinciaUbigeoRequestRef.current) return;
      if (!response?.success || !Array.isArray(response.data) || response.data.length === 0) {
        setUsarCatalogoUbigeo(false);
        setCatalogoUbigeoError(
          response?.message ||
            (Array.isArray(response?.data) && response.data.length === 0
              ? 'El catálogo oficial no devolvió provincias para este departamento. Se usarán las ubicaciones registradas.'
              : 'No se pudieron cargar las provincias oficiales. Se usarán las ubicaciones registradas.'),
        );
        return;
      }
      setProvinciasUbigeo(response.data);
    } catch (error) {
      if (mountedRef.current && requestId === provinciaUbigeoRequestRef.current) {
        setUsarCatalogoUbigeo(false);
        setCatalogoUbigeoError(error instanceof Error ? error.message : 'No se pudieron cargar las provincias oficiales.');
      }
    } finally {
      if (mountedRef.current && requestId === provinciaUbigeoRequestRef.current) {
        setLoadingUbigeoProvincias(false);
      }
    }
  };

  const cambiarProvinciaUbigeo = async (value: string) => {
    if (savingRef.current) return;

    distritoUbigeoRequestRef.current += 1;
    centroUbigeoRequestRef.current += 1;
    setProvinciaUbigeoCodigo(value);
    setDistritoUbigeoCodigo('');
    setCentroPobladoUbigeoCodigo('');
    setDistritosUbigeo([]);
    setCentrosPobladosUbigeo([]);
    setCatalogoUbigeoError('');
    setForm(previous => ({
      ...previous,
      provinciaId: '',
      distritoId: '',
      ciudadId: '',
      provinciaNombre: provinciasUbigeo.find(item => item.codigo === value)?.nombre || '',
      distritoNombre: '',
      ciudadNombre: '',
    }));

    const provincia = provinciasUbigeo.find(item => item.codigo === value);
    const departamento = departamentosUbigeo.find(item => item.codigo === departamentoUbigeoCodigo);
    if (provincia) {
      setForm(previous => ({
        ...previous,
        location: !previous.location || previous.location.includes(',')
          ? [provincia.nombre, departamento?.nombre].filter(Boolean).join(', ')
          : previous.location,
      }));
    }
    if (!value) return;

    const requestId = distritoUbigeoRequestRef.current;
    setLoadingUbigeoDistritos(true);
    try {
      const response = await api.getCatalogoOficialDistritos(value);
      if (!mountedRef.current || requestId !== distritoUbigeoRequestRef.current) return;
      if (!response?.success || !Array.isArray(response.data)) {
        setUsarCatalogoUbigeo(false);
        setCatalogoUbigeoError(response?.message || 'No se pudieron cargar los distritos oficiales.');
        return;
      }
      setDistritosUbigeo(response.data);
    } catch (error) {
      if (mountedRef.current && requestId === distritoUbigeoRequestRef.current) {
        setUsarCatalogoUbigeo(false);
        setCatalogoUbigeoError(error instanceof Error ? error.message : 'No se pudieron cargar los distritos oficiales.');
      }
    } finally {
      if (mountedRef.current && requestId === distritoUbigeoRequestRef.current) {
        setLoadingUbigeoDistritos(false);
      }
    }
  };

  const cambiarDistritoUbigeo = async (value: string) => {
    if (savingRef.current) return;

    centroUbigeoRequestRef.current += 1;
    setDistritoUbigeoCodigo(value);
    setCentroPobladoUbigeoCodigo('');
    setCentrosPobladosUbigeo([]);
    setCatalogoUbigeoError('');
    setForm(previous => ({
      ...previous,
      distritoId: '',
      ciudadId: '',
      distritoNombre: distritosUbigeo.find(item => item.codigo === value)?.nombre || '',
      ciudadNombre: '',
    }));

    const provincia = provinciasUbigeo.find(item => item.codigo === provinciaUbigeoCodigo);
    const distrito = distritosUbigeo.find(item => item.codigo === value);
    if (distrito) {
      setForm(previous => ({
        ...previous,
        location: [distrito.nombre, provincia?.nombre].filter(Boolean).join(', '),
      }));
    }
    if (!value) return;

    const requestId = centroUbigeoRequestRef.current;
    setLoadingUbigeoCentros(true);
    try {
      const response = await api.getCatalogoOficialCentrosPoblados(value);
      if (!mountedRef.current || requestId !== centroUbigeoRequestRef.current) return;
      if (!response?.success || !Array.isArray(response.data)) {
        setUsarCatalogoUbigeo(false);
        setCatalogoUbigeoError(response?.message || 'No se pudieron cargar los centros poblados oficiales.');
        return;
      }
      setCentrosPobladosUbigeo(response.data);
    } catch (error) {
      if (mountedRef.current && requestId === centroUbigeoRequestRef.current) {
        setUsarCatalogoUbigeo(false);
        setCatalogoUbigeoError(error instanceof Error ? error.message : 'No se pudieron cargar los centros poblados oficiales.');
      }
    } finally {
      if (mountedRef.current && requestId === centroUbigeoRequestRef.current) {
        setLoadingUbigeoCentros(false);
      }
    }
  };

  const cambiarCentroPobladoUbigeo = (value: string) => {
    if (savingRef.current) return;
    setCentroPobladoUbigeoCodigo(value);
    const centro = centrosPobladosUbigeo.find(item => item.codigo === value);
    const distrito = distritosUbigeo.find(item => item.codigo === distritoUbigeoCodigo);
    const provincia = provinciasUbigeo.find(item => item.codigo === provinciaUbigeoCodigo);
    if (!centro) return;
    setForm(previous => ({
      ...previous,
      ciudadNombre: centro.nombre,
      location: [centro.nombre, distrito?.nombre, provincia?.nombre]
        .filter(Boolean)
        .join(', '),
    }));
  };

  const cambiarProvincia = (value: string) => {
    if (savingRef.current) return;

    const provincia = provincias.find(item => String(item.id) === value);

    setForm(previous => ({
      ...previous,
      provinciaId: value,
      distritoId: '',
      ciudadId: '',
      provinciaNombre: provincia?.nombre || '',
      distritoNombre: '',
      ciudadNombre: '',
      location:
        provincia && (!previous.location || previous.location.includes(','))
          ? provincia.nombre
          : previous.location,
    }));
  };

  const cambiarDistrito = (value: string) => {
    if (savingRef.current) return;

    const provincia = provincias.find(
      item => String(item.id) === form.provinciaId,
    );
    const distrito = distritos.find(item => String(item.id) === value);

    setForm(previous => ({
      ...previous,
      distritoId: value,
      ciudadId: '',
      distritoNombre: distrito?.nombre || '',
      ciudadNombre: '',
      location: distrito
        ? [distrito.nombre, provincia?.nombre].filter(Boolean).join(', ')
        : previous.location,
    }));
  };

  const cambiarCiudad = (value: string) => {
    if (savingRef.current) return;

    const provincia = provincias.find(
      item => String(item.id) === form.provinciaId,
    );
    const distrito = distritos.find(
      item => String(item.id) === form.distritoId,
    );
    const ciudad = ciudades.find(item => String(item.id) === value);

    setForm(previous => ({
      ...previous,
      ciudadId: value,
      ciudadNombre: ciudad?.nombre || '',
      location: ciudad
        ? [ciudad.nombre, distrito?.nombre, provincia?.nombre]
          .filter(Boolean)
          .join(', ')
        : previous.location,
    }));
  };

  // ======================================================
  // REGISTRO Y EDICIÓN
  // ======================================================

  const eliminarArchivoPlano = useCallback(() => {
    if (abortPlanoRef.current) {
      abortPlanoRef.current.abort();
      abortPlanoRef.current = null;
    }
    setArchivoPlano(null);
    setDatosExtraidos(null);
  }, []);

  const limpiarBorradorPersistido = useCallback(() => {
    draftProjectIdRef.current = null;
    setDraftProjectId(null);
    setDraftPersistenceError('');
    if (Platform.OS === 'web') {
      try {
        window.sessionStorage.removeItem(draftStorageKey);
      } catch (error) {
        console.error('[RegistroProyecto] No se pudo limpiar el borrador guardado.', error);
        setDraftPersistenceError('No se pudo limpiar el borrador guardado de este navegador.');
      }
    }
  }, [draftStorageKey]);

  const procesarArchivoPlano = useCallback(async (
    archivo: File | { name: string; size?: number; uri?: string; type?: string }
  ) => {
    if (archivoPlano?.archivoId) return;

    const nombre = archivo.name;
    const match = nombre.trim().toLowerCase().match(/\.[^.]+$/);
    const extension = match ? match[0] : '';
    const FORMATOS_VALIDOS = [
      '.dwg', '.dxf', '.geojson', '.json', '.kml', '.kmz', '.zip',
      '.svg', '.png', '.jpg', '.jpeg', '.webp', '.tif', '.tiff',
      '.pdf', '.csv', '.txt',
    ];

    if (!FORMATOS_VALIDOS.includes(extension)) {
      mostrarAviso(
        'Formato no compatible',
        `El archivo "${nombre}" no tiene un formato admitido. Use DWG, DXF, GeoJSON/JSON, KML/KMZ, ZIP, CSV/TXT, SVG, PDF o una imagen compatible.`,
      );
      return;
    }

    if (archivo.size != null && archivo.size > 50 * 1024 * 1024) {
      mostrarAviso('Archivo demasiado grande', 'Cada archivo debe pesar como máximo 50 MB.');
      return;
    }

    if (abortPlanoRef.current) {
      abortPlanoRef.current.abort();
    }
    const controller = new AbortController();
    abortPlanoRef.current = controller;

    setArchivoPlano({
      nombre,
      tamanioBytes: archivo.size,
      extension,
      estado: 'subiendo',
      progreso: 0,
      mensajeEstado: 'Subiendo archivo...',
    });
    setDatosExtraidos(null);

    try {
      const archivoParaSubir: ArchivoParaSubir = {
        name: nombre,
        size: archivo.size,
        uri: 'uri' in archivo ? archivo.uri : undefined,
        file: archivo instanceof File ? archivo : undefined,
      };

      const resSubida = await planosService.subirArchivos(
        [archivoParaSubir],
        editingProjectId ?? undefined,
        (pct) => {
          if (!mountedRef.current) return;
          setArchivoPlano(prev => prev ? {
            ...prev,
            progreso: Math.min(95, pct),
            mensajeEstado: pct < 100 ? `Subiendo plano (${pct}%)...` : 'Extrayendo geometría...',
          } : null);
        },
        controller.signal,
        { procesarEnBackground: false },
      );

      if (!mountedRef.current) return;

      if (!resSubida?.success || !Array.isArray(resSubida.data) || resSubida.data.length === 0) {
        setArchivoPlano(prev => prev ? {
          ...prev,
          estado: 'error',
          progreso: 0,
          mensajeError: resSubida?.message || 'No se pudo subir el archivo.',
        } : null);
        return;
      }

      const archivoId = resSubida.data[0].id;

      setArchivoPlano(prev => prev ? {
        ...prev,
        estado: 'procesando',
        progreso: 85,
        mensajeEstado: 'Extrayendo lotes, manzanas y áreas...',
        archivoId,
      } : null);

      const resProcesamiento = await planosService.procesarPlano(
        archivoId,
        {
          toleranciaMetros: 0.05,
          factorConversionMetros: 1.0,
        },
        controller.signal
      );

      if (!mountedRef.current) return;

      if (!resProcesamiento?.success || !resProcesamiento.data) {
        setArchivoPlano(prev => prev ? {
          ...prev,
          estado: 'error',
          progreso: 0,
          mensajeError: resProcesamiento?.message || 'No se pudieron extraer los datos geométricos del plano.',
        } : null);
        return;
      }

      const data = resProcesamiento.data;
      aplicarResultadoPlano(archivoId, data, nombre, archivo.size, extension);

    } catch (error: any) {
      if (!mountedRef.current) return;
      if (error?.name === 'AbortError') return;
      setArchivoPlano(prev => prev ? {
        ...prev,
        estado: 'error',
        progreso: 0,
        mensajeError: error?.message || 'Error durante la extracción de datos.',
      } : null);
    }
  }, [aplicarResultadoPlano, archivoPlano?.archivoId, editingProjectId, mostrarAviso]);

  const reintentarProcesamientoPlano = useCallback(async () => {
    const archivo = archivoPlano;
    if (!archivo?.archivoId || savingRef.current) return;

    const controller = new AbortController();
    abortPlanoRef.current?.abort();
    abortPlanoRef.current = controller;
    setArchivoPlano(previous => previous ? {
      ...previous,
      estado: 'procesando',
      progreso: 50,
      mensajeEstado: 'Volviendo a leer el plano guardado en el servidor...',
      mensajeError: undefined,
    } : null);

    try {
      const response = await planosService.procesarPlano(
        archivo.archivoId,
        {
          toleranciaMetros: 0.05,
          factorConversionMetros: 1.0,
        },
        controller.signal,
      );
      if (!mountedRef.current || controller.signal.aborted) return;
      if (!response.success || !response.data) {
        throw new Error(response.message || 'No se pudo leer el plano guardado.');
      }
      aplicarResultadoPlano(
        archivo.archivoId,
        response.data,
        archivo.nombre,
        archivo.tamanioBytes,
        archivo.extension,
      );
    } catch (error) {
      if (!mountedRef.current || controller.signal.aborted) return;
      setArchivoPlano(previous => previous?.archivoId === archivo.archivoId
        ? {
          ...previous,
          estado: 'error',
          progreso: 0,
          mensajeError: error instanceof Error ? error.message : 'No se pudo reintentar la lectura del plano.',
        }
        : previous);
    } finally {
      if (abortPlanoRef.current === controller) abortPlanoRef.current = null;
    }
  }, [aplicarResultadoPlano, archivoPlano]);

  const abrirSelectorPlano = useCallback(async () => {
    if (savingRef.current || archivoPlano?.archivoId) return;

    if (Platform.OS === 'web') {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.dwg,.dxf,.geojson,.json,.kml,.kmz,.zip,.svg,.png,.jpg,.jpeg,.webp,.tif,.tiff,.pdf,.csv,.txt';
      input.onchange = () => {
        const file = input.files?.[0];
        if (file) {
          procesarArchivoPlano(file);
        }
      };
      input.click();
    } else {
      try {
        const res = await DocumentPicker.getDocumentAsync({
          type: '*/*',
          copyToCacheDirectory: true,
        });
        if (!res.canceled && res.assets && res.assets.length > 0) {
          const asset = res.assets[0];
          procesarArchivoPlano({
            name: asset.name,
            size: asset.size,
            uri: asset.uri,
            type: asset.mimeType,
          });
        }
      } catch {
        mostrarAviso('Error', 'No se pudo seleccionar el archivo de plano.');
      }
    }
  }, [archivoPlano?.archivoId, procesarArchivoPlano, mostrarAviso]);

  const dropzoneWebHandlers = useMemo(() => {
    if (Platform.OS !== 'web') return {};
    return {
      onDragOver: (e: any) => {
        e.preventDefault();
        e.stopPropagation();
        if (!isDragOver) setIsDragOver(true);
      },
      onDragLeave: (e: any) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragOver(false);
      },
      onDrop: (e: any) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragOver(false);
        const files = e.dataTransfer?.files;
        if (files && files.length > 0) {
          procesarArchivoPlano(files[0]);
        }
      },
    };
  }, [isDragOver, procesarArchivoPlano]);

  const abrirNuevo = () => {
    if (draftProjectIdRef.current) {
      setShowStandardModal(true);
      return;
    }

    formSessionRef.current += 1;
    provinciaUbigeoRequestRef.current += 1;
    distritoUbigeoRequestRef.current += 1;
    centroUbigeoRequestRef.current += 1;
    const nuevoDraftId = nuevoIdBorradorProyecto();
    draftProjectIdRef.current = nuevoDraftId;
    setDraftProjectId(nuevoDraftId);
    setDraftPersistenceError('');
    setPlanoImportacionPendiente(false);
    setEditingProjectId(null);
    eliminarArchivoPlano();
    setForm({ ...FORMULARIO_VACIO });
    setUsarCatalogoUbigeo(departamentosUbigeo.length > 0);
    setDepartamentoUbigeoCodigo('');
    setProvinciaUbigeoCodigo('');
    setDistritoUbigeoCodigo('');
    setCentroPobladoUbigeoCodigo('');
    setProvinciasUbigeo([]);
    setDistritosUbigeo([]);
    setCentrosPobladosUbigeo([]);
    setCatalogoUbigeoError('');
    setLoadingUbigeoProvincias(false);
    setLoadingUbigeoDistritos(false);
    setLoadingUbigeoCentros(false);
    setShowStandardModal(true);
  };

  const abrirEdicion = useCallback(
    async (project: ProyectoVista) => {
      if (draftProjectIdRef.current) {
        mostrarAviso(
          'Hay un proyecto pendiente',
          'Guarde o continúe el borrador actual antes de abrir otro proyecto.',
          'info',
        );
        return;
      }

      formSessionRef.current += 1;
      provinciaUbigeoRequestRef.current += 1;
      distritoUbigeoRequestRef.current += 1;
      centroUbigeoRequestRef.current += 1;
      const sessionId = formSessionRef.current;
      eliminarArchivoPlano();

      const provinciaId =
        project.provinciaId != null
          ? String(project.provinciaId)
          : String(
            provincias.find(
              item =>
                item.nombre.toLowerCase() ===
                project.provincia?.toLowerCase(),
            )?.id ?? '',
          );

      const distritoId =
        project.distritoId != null
          ? String(project.distritoId)
          : String(
            distritos.find(
              item =>
                String(item.provinciaId) === provinciaId &&
                item.nombre.toLowerCase() ===
                project.distrito?.toLowerCase(),
            )?.id ?? '',
          );

      const ciudadId =
        project.ciudadId != null
          ? String(project.ciudadId)
          : String(
            ciudades.find(
              item =>
                String(item.distritoId) === distritoId &&
                item.nombre.toLowerCase() ===
                project.ciudad?.toLowerCase(),
            )?.id ?? '',
          );

      setEditingProjectId(project.id);
      setForm({
        title: project.title,
        location: project.location,
        provinciaNombre: project.provincia || '',
        distritoNombre: project.distrito || '',
        ciudadNombre: project.ciudad || '',
        partidaRegistral: project.partidaRegistral,
        areaTotal: project.areaTotal,
        perimetro: project.perimetro,
        description: project.description,
        totalLots:
          project.totalLots === null ? '' : String(project.totalLots),
        priceRange: project.priceRange,
        imageUrl: project.image,
        provinciaId,
        distritoId,
        ciudadId,
      });
      setUsarCatalogoUbigeo(false);
      setDepartamentoUbigeoCodigo('');
      setProvinciaUbigeoCodigo('');
      setDistritoUbigeoCodigo('');
      setCentroPobladoUbigeoCodigo('');
      setProvinciasUbigeo([]);
      setDistritosUbigeo([]);
      setCentrosPobladosUbigeo([]);
      setCatalogoUbigeoError('');
      setLoadingUbigeoProvincias(false);
      setLoadingUbigeoDistritos(false);
      setLoadingUbigeoCentros(false);
      setShowStandardModal(true);

      const provinciaInterna = provincias.find(item =>
        String(item.id) === provinciaId ||
        normalizarNombreUbicacion(item.nombre) === normalizarNombreUbicacion(project.provincia),
      );
      const departamento = departamentosUbigeo.find(item =>
        normalizarNombreUbicacion(item.nombre) === normalizarNombreUbicacion(provinciaInterna?.departamento),
      );
      if (!departamento || !departamento.codigo || !departamento.nombre) return;

      setUsarCatalogoUbigeo(true);
      setDepartamentoUbigeoCodigo(departamento.codigo);
      setLoadingUbigeoProvincias(true);
      try {
        const respuestaProvincias = await api.getCatalogoOficialProvincias(departamento.codigo);
        if (!mountedRef.current || sessionId !== formSessionRef.current) return;
        if (!respuestaProvincias?.success || !Array.isArray(respuestaProvincias.data)) {
          throw new Error(respuestaProvincias?.message || 'No se pudieron cargar las provincias oficiales.');
        }

        const provinciaOficial = respuestaProvincias.data.find(item =>
          normalizarNombreUbicacion(item.nombre) === normalizarNombreUbicacion(provinciaInterna?.nombre || project.provincia),
        );
        if (!provinciaOficial) throw new Error('La provincia guardada no coincide con el catálogo oficial; se conservará el catálogo actual.');
        setProvinciasUbigeo(respuestaProvincias.data);
        setProvinciaUbigeoCodigo(provinciaOficial.codigo);
        setLoadingUbigeoProvincias(false);

        setLoadingUbigeoDistritos(true);
        const respuestaDistritos = await api.getCatalogoOficialDistritos(provinciaOficial.codigo);
        if (!mountedRef.current || sessionId !== formSessionRef.current) return;
        if (!respuestaDistritos?.success || !Array.isArray(respuestaDistritos.data)) {
          throw new Error(respuestaDistritos?.message || 'No se pudieron cargar los distritos oficiales.');
        }

        const distritoOficial = respuestaDistritos.data.find(item =>
          normalizarNombreUbicacion(item.nombre) === normalizarNombreUbicacion(project.distrito),
        );
        if (project.distrito && !distritoOficial) throw new Error('El distrito guardado no coincide con el catálogo oficial; se conservará el catálogo actual.');
        setDistritosUbigeo(respuestaDistritos.data);
        if (distritoOficial) {
          setDistritoUbigeoCodigo(distritoOficial.codigo);
          setLoadingUbigeoDistritos(false);

          setLoadingUbigeoCentros(true);
          const respuestaCentros = await api.getCatalogoOficialCentrosPoblados(distritoOficial.codigo);
          if (!mountedRef.current || sessionId !== formSessionRef.current) return;
          if (!respuestaCentros?.success || !Array.isArray(respuestaCentros.data)) {
            throw new Error(respuestaCentros?.message || 'No se pudieron cargar los centros poblados oficiales.');
          }

          const centroOficial = respuestaCentros.data.find(item =>
            normalizarNombreUbicacion(item.nombre) === normalizarNombreUbicacion(project.ciudad),
          );
          if (project.ciudad && !centroOficial) throw new Error('La ciudad guardada no coincide con el catálogo oficial; se conservará el catálogo actual.');
          setCentrosPobladosUbigeo(respuestaCentros.data);
          if (centroOficial) setCentroPobladoUbigeoCodigo(centroOficial.codigo);
        }
      } catch (error) {
        if (mountedRef.current && sessionId === formSessionRef.current) {
          setUsarCatalogoUbigeo(false);
          setCatalogoUbigeoError(
            error instanceof Error
              ? `${error.message} Puede continuar editando con las ubicaciones guardadas.`
              : 'No se pudo reconstruir la ubicación oficial. Puede continuar editando con las ubicaciones guardadas.',
          );
        }
      } finally {
        if (mountedRef.current && sessionId === formSessionRef.current) {
          setLoadingUbigeoProvincias(false);
          setLoadingUbigeoDistritos(false);
          setLoadingUbigeoCentros(false);
        }
      }
    },
    [provincias, distritos, ciudades, departamentosUbigeo, eliminarArchivoPlano, mostrarAviso],
  );

  const cerrarFormulario = () => {
    if (savingRef.current) return;

    formSessionRef.current += 1;
    provinciaUbigeoRequestRef.current += 1;
    distritoUbigeoRequestRef.current += 1;
    centroUbigeoRequestRef.current += 1;
    setShowStandardModal(false);
    if (!draftProjectIdRef.current) {
      setEditingProjectId(null);
      eliminarArchivoPlano();
    }
  };

  // Permite seguir abriendo la edición desde otras pantallas.
  useEffect(() => {
    if (routeParams?.action !== 'edit' || !routeParams?.projectId) {
      handledEditRouteRef.current = '';
      return;
    }

    if (loadingProyectos || loadingCatalogos) return;

    const id = String(routeParams.projectId);
    if (handledEditRouteRef.current === id) return;

    const project = proyectos.find(item => item.id === id);
    if (project) {
      handledEditRouteRef.current = id;
      abrirEdicion(project);
    }
  }, [
    routeParams?.action,
    routeParams?.projectId,
    loadingProyectos,
    loadingCatalogos,
    proyectos,
    abrirEdicion,
  ]);

  // ======================================================
  // SELECCIÓN DE IMAGEN
  // ======================================================

  const seleccionarImagen = () => {
    if (Platform.OS !== 'web' || savingRef.current) return;

    const session = formSessionRef.current;
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';

    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) return;

      if (file.size > 5 * 1024 * 1024) {
        mostrarAviso('Imagen demasiado grande', 'La imagen de portada debe pesar como máximo 5 MB.');
        return;
      }

      if (!file.type.startsWith('image/')) {
        mostrarAviso('Archivo no válido', 'Seleccione una imagen.');
        return;
      }

      const reader = new FileReader();

      reader.onload = () => {
        if (
          mountedRef.current &&
          session === formSessionRef.current &&
          !savingRef.current &&
          typeof reader.result === 'string'
        ) {
          const image = reader.result;
          setForm(previous => ({ ...previous, imageUrl: image }));
        }
      };

      reader.onerror = () => {
        if (session === formSessionRef.current) {
          mostrarAviso(
            'No se pudo cargar la imagen',
            'Intente seleccionar el archivo nuevamente.',
          );
        }
      };

      if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/svg+xml'].includes(file.type)) {
        mostrarAviso('Formato de imagen no compatible', 'Use JPG, PNG, WEBP, GIF o SVG.');
        return;
      }

      reader.readAsDataURL(file);
    };

    input.click();
  };

  // ======================================================
  // GUARDAR PROYECTO
  // ======================================================

  const extraerMontoPromedio = (textoRango?: string | null): number => {
    if (!textoRango) return 0;
    const coincidencias = textoRango.replace(/[S\$\/]/gi, '').match(/\d[\d,]*(?:\.\d+)?/g);
    if (!coincidencias || coincidencias.length === 0) return 0;
    const numeros = coincidencias
      .map(item => parseFloat(item.replace(/,/g, '')))
      .filter(n => !isNaN(n) && n > 0);
    if (numeros.length === 0) return 0;
    if (numeros.length === 1) return numeros[0];
    const suma = numeros.reduce((acc, n) => acc + n, 0);
    return Math.round((suma / numeros.length) * 100) / 100;
  };

  const guardarProyecto = async (rangoPrecioOverride?: string) => {
    if (savingRef.current) return;

    if (archivoPlano?.estado === 'subiendo' || archivoPlano?.estado === 'procesando') {
      mostrarAviso(
        'Procesando plano',
        'Espere a que termine la extracción de geometría del plano antes de guardar.',
        'info',
      );
      return;
    }

    if (!form.title.trim()) {
      mostrarAviso(
        'Complete los campos obligatorios',
        'Ingrese el nombre del proyecto.',
      );
      return;
    }

    const textoPrecioEfectivo = (
      typeof rangoPrecioOverride === 'string' ? rangoPrecioOverride : form.priceRange
    ).trim();
    const montoPromedioCalculado = extraerMontoPromedio(textoPrecioEfectivo);

    if (!textoPrecioEfectivo || montoPromedioCalculado <= 0) {
      setMontoPromedioInput('');
      setMontoPromedioError('');
      setModalMontoPromedioVisible(true);
      return;
    }

    // Se toma la cantidad de lotes extraída automáticamente o la ingresada; por defecto 0
    const lots = datosExtraidos && datosExtraidos.totalLotes > 0
      ? datosExtraidos.totalLotes
      : leerCantidad(form.totalLots.trim()) ?? 0;
    const areaTotalFinal = datosExtraidos && datosExtraidos.areaTotalM2 > 0
      ? datosExtraidos.areaTotalM2.toFixed(2)
      : form.areaTotal.trim();
    const imagenEsBase64 = form.imageUrl.startsWith('data:image/');

    const provinciaInternaSeleccionada = provincias.find(
      item => String(item.id) === form.provinciaId,
    );
    const distritoInternoSeleccionado = distritos.find(
      item => String(item.id) === form.distritoId,
    );
    const ciudadInternaSeleccionada = ciudades.find(
      item => String(item.id) === form.ciudadId,
    );
    const provinciaUbigeoSeleccionada = provinciasUbigeo.find(
      item => item.codigo === provinciaUbigeoCodigo,
    );
    const distritoUbigeoSeleccionado = distritosUbigeo.find(
      item => item.codigo === distritoUbigeoCodigo,
    );
    const centroPobladoUbigeoSeleccionado = centrosPobladosUbigeo.find(
      item => item.codigo === centroPobladoUbigeoCodigo,
    );
    const provinciaInternaEquivalente = usarCatalogoUbigeo && provinciaUbigeoSeleccionada
      ? provincias.find(item =>
          normalizarNombreUbicacion(item.nombre) === normalizarNombreUbicacion(provinciaUbigeoSeleccionada.nombre) &&
          normalizarNombreUbicacion(item.departamento) === normalizarNombreUbicacion(
            departamentosUbigeo.find(departamento => departamento.codigo === departamentoUbigeoCodigo)?.nombre,
          ),
        )
      : provinciaInternaSeleccionada;
    const distritoInternoEquivalente = usarCatalogoUbigeo && distritoUbigeoSeleccionado
      ? distritos.find(item =>
          normalizarNombreUbicacion(item.nombre) === normalizarNombreUbicacion(distritoUbigeoSeleccionado.nombre) &&
          (provinciaInternaEquivalente
            ? String(item.provinciaId) === String(provinciaInternaEquivalente.id)
            : true),
        )
      : distritoInternoSeleccionado;
    const ciudadInternaEquivalente = usarCatalogoUbigeo && centroPobladoUbigeoSeleccionado
      ? ciudades.find(item =>
          normalizarNombreUbicacion(item.nombre) === normalizarNombreUbicacion(centroPobladoUbigeoSeleccionado.nombre) &&
          (distritoInternoEquivalente
            ? String(item.distritoId) === String(distritoInternoEquivalente.id)
            : true),
        )
      : ciudadInternaSeleccionada;

    // Se conservan los nombres de campos de la API original.
    const ubicacionPendiente = 'Ubicación pendiente';
    const ubicacionFinal = form.location.trim() || ubicacionPendiente;
    const datosProyecto = {
      titulo: form.title.trim(),
      ubicacion: ubicacionFinal,
      provincia: usarCatalogoUbigeo
        ? provinciaUbigeoSeleccionada?.nombre || form.provinciaNombre || undefined
        : provinciaInternaSeleccionada?.nombre || form.provinciaNombre || undefined,
      distrito: usarCatalogoUbigeo
        ? distritoUbigeoSeleccionado?.nombre || form.distritoNombre || undefined
        : distritoInternoSeleccionado?.nombre || form.distritoNombre || undefined,
      ciudad: usarCatalogoUbigeo
        ? centroPobladoUbigeoSeleccionado?.nombre || form.ciudadNombre || undefined
        : ciudadInternaSeleccionada?.nombre || form.ciudadNombre || undefined,
      provinciaId: provinciaInternaEquivalente?.id,
      distritoId: distritoInternoEquivalente?.id,
      ciudadId: ciudadInternaEquivalente?.id,
      descripcion: form.description.trim(),
      totalLotes: lots,
      rangoPrecio: textoPrecioEfectivo,
      areaTotal: areaTotalFinal,
      partidaRegistral: form.partidaRegistral.trim(),
      perimetro: form.perimetro.trim(),
      imagenUrl: imagenEsBase64
        ? proyectos.find(project => project.id === editingProjectId)?.image
        : form.imageUrl.trim(),
    };

    const projectId = editingProjectId;
    const projectIdOperacion = projectId ?? draftProjectId ?? nuevoIdBorradorProyecto();
    if (!projectId && !draftProjectId) {
      draftProjectIdRef.current = projectIdOperacion;
      setDraftProjectId(projectIdOperacion);
    }
    savingRef.current = true;
    setIsSaving(true);
    setProgressVisible(true);
    setSaveProgress(15);
    setSaveProgressMsg('Validando parámetros del proyecto...');

    try {
      await new Promise(r => setTimeout(r, 200));
      setSaveProgress(40);
      setSaveProgressMsg(
        projectId
          ? 'Actualizando datos del proyecto en el servidor...'
          : 'Registrando proyecto en el servidor central...',
      );

      let response: Awaited<ReturnType<typeof api.crearProyecto>>;
      try {
        response = projectId
          ? await api.actualizarProyecto(projectId, datosProyecto)
          : await api.crearProyecto({ ...datosProyecto, id: projectIdOperacion });
      } catch (error) {
        if (projectId) throw error;
        const recuperado = await api.getProyectoPorId(projectIdOperacion);
        if (!recuperado?.success || !recuperado.data) throw error;
        response = recuperado;
      }

      if (!response?.success && !projectId) {
        const recuperado = await api.getProyectoPorId(projectIdOperacion);
        if (recuperado?.success && recuperado.data) response = recuperado;
      }

      if (!mountedRef.current) return;

      if (!response?.success) {
        setProgressVisible(false);
        mostrarAviso(
          'No se confirmó el guardado',
          response?.message ||
          'El servidor no confirmó la operación. Sus datos permanecen en el formulario.',
        );
        return;
      }

      const idFinalProyecto = projectId ?? response.data?.id ?? projectIdOperacion;
      draftProjectIdRef.current = idFinalProyecto;
      setDraftProjectId(idFinalProyecto);
      setEditingProjectId(idFinalProyecto);
      setPlanoImportacionPendiente(Boolean(archivoPlano?.archivoId));
      let errorImportacion = archivoPlano?.archivoId && !datosExtraidos
        ? 'El plano ya está subido, pero su lectura está pendiente. Reintente la lectura; no vuelva a subirlo.'
        : '';
      let errorImagen = '';

      if (imagenEsBase64) {
        if (!idFinalProyecto) {
          errorImagen = 'El proyecto se guardó, pero no se pudo asociar la imagen porque el servidor no devolvió su identificador.';
        } else {
          try {
            const formato = form.imageUrl.match(/^data:image\/([^;,]+)/i)?.[1]?.toLowerCase();
            const formatosImagen: Record<string, string> = {
              'jpeg': 'jpg',
              'jpg': 'jpg',
              'png': 'png',
              'webp': 'webp',
              'gif': 'gif',
              'svg+xml': 'svg',
            };
            const subida = await subirImagenRegistro(
              'proyectos',
              idFinalProyecto,
              form.imageUrl,
              formatosImagen[formato ?? ''] ?? 'jpg',
            );
            if (!subida.success) {
              errorImagen = 'El proyecto se guardó, pero el servidor no confirmó la carga de la imagen.';
            }
          } catch (error) {
            errorImagen = error instanceof Error
              ? `El proyecto se guardó, pero no se pudo cargar la imagen: ${error.message}`
              : 'El proyecto se guardó, pero no se pudo cargar la imagen.';
          }
        }
      }

      // Si se cargó un plano, confirmar explícitamente la importación de su geometría.
      if (
        datosExtraidos &&
        archivoPlano?.archivoId &&
        !(projectId && !planoImportacionPendiente)
      ) {
        if (!idFinalProyecto) {
          errorImportacion = 'El proyecto se guardó, pero no se pudieron asociar los elementos del plano porque falta el identificador del proyecto.';
        } else {
          setSaveProgress(65);
          setSaveProgressMsg('Sincronizando lotes y manzanas del plano con el proyecto...');
          const precioDefecto = montoPromedioCalculado;
          try {
            const resultadoImportacion = await planosService.confirmarImportacion(archivoPlano.archivoId, {
              archivoIds: [archivoPlano.archivoId],
              proyectoId: String(idFinalProyecto),
              tituloProyecto: form.title.trim(),
              ubicacionProyecto: ubicacionFinal,
              descripcionProyecto: form.description.trim(),
              rangoPrecioProyecto: textoPrecioEfectivo,
              politicaColision: 'actualizar_disponibles',
              manzanas: datosExtraidos.manzanas.map(m => ({
                nombre: m.nombre,
                totalLotes: m.totalLotes ?? (
                  datosExtraidos.lotes.filter(l => l.manzanaNombre === m.nombre).length
                ),
                areaM2: m.areaM2,
                perimetroM: m.perimetroM,
                vertices: m.vertices,
              })),
              lotes: datosExtraidos.lotes.map(l => ({
                ...l,
                archivoId: archivoPlano.archivoId,
                numero: String(l.numero).trim(),
                manzanaNombre: String(l.manzanaNombre).trim(),
                areaM2: Number(l.areaM2) || 0,
                precioSoles: (Number(l.precioSoles) && Number(l.precioSoles) > 0) ? Number(l.precioSoles) : precioDefecto,
                estado: l.estado || 'Disponible',
                coordX: Number(l.centroideX ?? (l as any).coordX) || 0,
                coordY: Number(l.centroideY ?? (l as any).coordY) || 0,
                perimetroM: Number(l.perimetroM) || 0,
                vertices: l.vertices,
                verticesOriginales: l.verticesOriginales,
                huecos: l.huecos ?? [],
                partes: l.partes ?? [],
              })),
            });
            if (!resultadoImportacion?.success) {
              errorImportacion = resultadoImportacion?.message || 'El servidor no confirmó la importación de los elementos del plano.';
            } else {
              setPlanoImportacionPendiente(false);
            }
          } catch (error) {
            errorImportacion = error instanceof Error
              ? error.message
              : 'No se pudo completar la importación de los elementos del plano.';
          }
        }
      }

      if (errorImportacion) {
        setPlanoImportacionPendiente(Boolean(archivoPlano?.archivoId));
        setProgressVisible(false);
        await cargarProyectos();
        mostrarAviso(
          'Proyecto guardado; plano pendiente',
          `El proyecto ya se guardó, pero no se confirmó la importación del plano. El archivo "${archivoPlano?.nombre || 'subido'}" quedó conservado; vuelva a pulsar Guardar proyecto para reintentar sin subirlo otra vez.\n\n${errorImportacion}`,
        );
        return;
      }

      setSaveProgress(85);
      setSaveProgressMsg('Sincronizando información y actualizando lista...');
      formSessionRef.current += 1;
      await cargarProyectos();

      setSaveProgress(100);
      setSaveProgressMsg('¡Proyecto guardado exitosamente!');
      await new Promise(r => setTimeout(r, 380));
      setProgressVisible(false);

      setShowStandardModal(false);
      setEditingProjectId(null);
      eliminarArchivoPlano();
      limpiarBorradorPersistido();
      setMostrarRevisionPlano(false);

      const erroresParciales = [errorImportacion, errorImagen].filter(Boolean);
      mostrarAviso(
        erroresParciales.length > 0
          ? 'Proyecto guardado con incidencias'
          : projectId ? 'Proyecto actualizado' : 'Proyecto registrado',
        [
          erroresParciales.length > 0
            ? 'El proyecto se guardó, pero algunas acciones adicionales no se completaron.'
            : datosExtraidos
              ? `El proyecto se guardó con ${datosExtraidos.totalLotes} lotes y ${formatNumber(datosExtraidos.areaTotalM2)} m² detectados.`
              : 'Los datos se guardaron correctamente.',
          ...erroresParciales,
        ].join('\n\n'),
        erroresParciales.length > 0 ? 'error' : 'success',
      );
    } catch (error) {
      setProgressVisible(false);
      if (!projectId && projectIdOperacion) {
        try {
          const recuperado = await api.getProyectoPorId(projectIdOperacion);
          if (recuperado?.success && recuperado.data) {
            draftProjectIdRef.current = projectIdOperacion;
            setDraftProjectId(projectIdOperacion);
            setEditingProjectId(projectIdOperacion);
          }
        } catch (recoveryError) {
          console.error('[RegistroProyecto] No se pudo verificar si el proyecto alcanzó a guardarse.', recoveryError);
        }
      }
      mostrarAviso(
        'No se pudo confirmar el guardado',
        error instanceof Error
          ? `${error.message} Verifique si el proyecto se guardó antes de volver a intentarlo.`
          : 'Verifique si el proyecto se guardó antes de volver a intentarlo. Sus datos permanecen en el formulario.',
      );
    } finally {
      savingRef.current = false;
      if (mountedRef.current) setIsSaving(false);
    }
  };

  // ======================================================
  // ELIMINAR PROYECTO
  // ======================================================

  const confirmarEliminacion = (project: ProyectoVista) => {
    if (deletingRef.current) return;

    mostrarAviso(
      'Eliminar proyecto',
      `¿Desea eliminar "${project.title || 'Proyecto sin nombre'}"?`,
      'error',
      {
        showCancel: true,
        confirmText: 'ELIMINAR',
        cancelText: 'CANCELAR',
        onConfirm: async () => {
          if (deletingRef.current) return;

          deletingRef.current = true;
          setDeletingId(project.id);

          try {
            const response = await api.eliminarProyecto(project.id);
            if (!mountedRef.current) return;

            if (!response?.success) {
              mostrarAviso(
                'No se confirmó la eliminación',
                response?.message ||
                'El servidor no confirmó la eliminación del proyecto.',
              );
              return;
            }

            setProyectos(previous =>
              previous.filter(item => item.id !== project.id),
            );

            mostrarAviso(
              'Proyecto eliminado',
              'El proyecto se eliminó correctamente.',
              'success',
            );
          } catch {
            mostrarAviso(
              'No se pudo confirmar la eliminación',
              'Actualice la lista para comprobar el estado del proyecto.',
            );
          } finally {
            deletingRef.current = false;
            if (mountedRef.current) setDeletingId(null);
          }
        },
      },
    );
  };

  // ======================================================
  // BÚSQUEDA Y APERTURA DEL PLANO
  // ======================================================

  const abrirBusqueda = () => {
    setSearchQuery('');
    setShowSearchModal(true);
  };

  const coincidencias = useMemo(() => {
    const query = textoBusqueda(searchQuery);
    if (!query) return [];

    return proyectos.filter(project =>
      [
        project.title,
        project.location,
        project.description,
        project.partidaRegistral,
      ].some(value => textoBusqueda(value).includes(query)),
    );
  }, [proyectos, searchQuery]);

  // Todas las aperturas utilizan la misma ruta y el mismo ID.
  // Se envían ambos nombres porque estaban presentes en el código original.
  const abrirPlano = (project: ProyectoVista) => {
    if (!onNavigate || deletingId === project.id) return;

    setShowSearchModal(false);

    onNavigate(SCREENS.AUTOCAD, {
      projectId: project.id,
      proyectoId: project.id,
    });
  };

  // ======================================================
  // IMPORTADOR EXISTENTE
  // ======================================================

  useEffect(() => {
    if (routeParams?.mode === 'dwg') {
      setSelectedProyectoForPlano(null);
      setShowImportarModal(true);
    }
  }, [routeParams?.mode]);

  const abrirImportador = () => {
    if (savingRef.current) return;

    const project = editingProjectId
      ? proyectos.find(item => item.id === editingProjectId) || null
      : null;

    setSelectedProyectoForPlano(project);
    formSessionRef.current += 1;
    setShowStandardModal(false);
    setShowImportarModal(true);
  };

  const handleImportacionExitosa = async (
    resultado: ResultadoImportacionFinal,
  ) => {
    setShowImportarModal(false);
    setSelectedProyectoForPlano(null);
    await cargarProyectos();

    mostrarAviso(
      'Plano importado',
      'La importación se completó correctamente.',
      'success',
      {
        showCancel: Boolean(onNavigate),
        confirmText: onNavigate ? 'VER MANZANAS' : 'ENTENDIDO',
        cancelText: 'CONTINUAR',
        details: [
          { label: 'Proyecto ID', value: String(resultado.proyectoId) },
          {
            label: 'Manzanas creadas',
            value: String(resultado.totalManzanasCreadas),
          },
          {
            label: 'Lotes guardados',
            value: String(resultado.totalLotesCreados),
          },
          {
            label: 'Lotes actualizados',
            value: String(resultado.totalLotesActualizados),
          },
          {
            label: 'Área total',
            value: `${formatNumber(resultado.areaTotalM2)} m²`,
          },
        ],
        onConfirm: () =>
          onNavigate?.('GestionManzanas', {
            proyectoId: resultado.proyectoId,
          }),
      },
    );
  };

  // ======================================================
  // LISTA PRINCIPAL: FILAS COMPACTAS
  // ======================================================

  const renderProyecto = ({ item }: { item: ProyectoVista }) => (
    <View style={[styles.projectRow, compact && styles.projectRowCompact]}>
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel={`Abrir plano de ${item.title || 'proyecto'}`}
        disabled={!onNavigate || deletingId === item.id}
        onPress={() => abrirPlano(item)}
        activeOpacity={0.8}
        style={styles.projectMain}
      >
        <Miniatura uri={item.image} />

        <View style={styles.projectInfo}>
          <Text style={styles.projectTitle}>
            {item.title || 'Proyecto sin nombre'}
          </Text>

          <Text style={styles.projectLocation}>
            {item.location || 'Ubicación no especificada'}
          </Text>

          <Text style={styles.projectDetails}>
            Libres: {item.availableLots ?? '—'}
            {'  ·  '}
            Vendidos: {item.soldLots ?? '—'}
            {item.priceRange ? `  ·  ${item.priceRange}` : ''}
          </Text>
        </View>
      </TouchableOpacity>

      <View style={styles.rowActions}>
        <Accion
          title="Ver plano"
          onPress={() => abrirPlano(item)}
          disabled={!onNavigate || deletingId !== null}
          icon={<FolderOpen size={16} color={UI.primary} />}
        />

        <Accion
          title={t('common.edit', 'Modificar')}
          onPress={() => abrirEdicion(item)}
          disabled={deletingId !== null}
          icon={<Pencil size={15} color={UI.primary} />}
        />

        <Accion
          title={
            deletingId === item.id
              ? 'Eliminando…'
              : t('common.delete', 'Eliminar')
          }
          onPress={() => confirmarEliminacion(item)}
          disabled={deletingId !== null}
          danger
          icon={<Trash2 size={15} color={UI.danger} />}
        />
      </View>
    </View>
  );

  return (
    <View
      style={styles.container}
      onLayout={event => setAvailableWidth(event.nativeEvent.layout.width)}
    >
      {progressVisible && (
        <View style={[styles.topProgressBarTrack, { backgroundColor: progressTrackBg }]}>
          <View
            style={[
              styles.topProgressBarFill,
              { width: `${saveProgress}%`, backgroundColor: progressFillColor },
            ]}
          />
        </View>
      )}
      <View style={[styles.content, compact && styles.contentCompact]}>
        {/* Título simple. Sin banner ni caja decorativa. */}
        <View style={styles.header}>
          <Text style={styles.pageTitle}>Proyectos</Text>

          <View style={styles.headerActions}>
            <Accion
              title="Buscar proyecto"
              onPress={abrirBusqueda}
              icon={<Search size={17} color={UI.primary} />}
            />
            <Accion
              title={t('menu.newProject', 'Nuevo proyecto')}
              onPress={abrirNuevo}
              primary
              icon={<Plus size={17} color="#FFFFFF" />}
            />
          </View>
        </View>

        {/* Única caja del listado. Ocupa el espacio disponible. */}
        <View style={styles.listBox}>
          <View style={styles.listHeader}>
            <Text style={styles.listTitle}>
              Proyectos registrados
              {!loadingProyectos ? ` (${proyectos.length})` : ''}
            </Text>

            <Accion
              title="Actualizar"
              onPress={cargarProyectos}
              disabled={loadingProyectos || deletingId !== null}
            />
          </View>

          {projectsError ? (
            <View style={styles.errorLine}>
              <Text style={styles.errorText}>{projectsError}</Text>
            </View>
          ) : null}

          {loadingProyectos ? (
            <View style={styles.emptyState}>
              <ActivityIndicator color={UI.primary} />
              <Text style={styles.mutedText}>Cargando proyectos…</Text>
            </View>
          ) : (
            <FlatList
              style={styles.internalList}
              data={proyectos}
              keyExtractor={item => item.id}
              renderItem={renderProyecto}
              extraData={{ compact, deletingId, onNavigate }}
              ItemSeparatorComponent={() => <View style={styles.separator} />}
              showsVerticalScrollIndicator
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={
                proyectos.length === 0 ? styles.emptyListContent : undefined
              }
              ListEmptyComponent={
                <View style={styles.emptyState}>
                  <Text style={styles.mutedText}>
                    {projectsError
                      ? 'No se pudo obtener la lista.'
                      : 'No hay proyectos registrados.'}
                  </Text>
                  {!projectsError && (
                    <Accion
                      title="Nuevo proyecto"
                      onPress={abrirNuevo}
                      primary
                    />
                  )}
                </View>
              }
            />
          )}
        </View>
      </View>

      {/* ==================================================
          MODAL DE BÚSQUEDA
          Las coincidencias tienen su propio scroll.
         ================================================== */}
      <AppModal legacyContent
        visible={showSearchModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowSearchModal(false)}
      >
        <KeyboardAvoidingView
          style={styles.searchOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View
            accessibilityViewIsModal
            style={[
              styles.searchDialog,
              {
                width: Math.min(720, width - 24),
                height: Math.min(560, height * 0.82),
              },
            ]}
          >
            <View style={styles.searchHeader}>
              <Text style={styles.dialogTitle}>Buscar proyecto</Text>

              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Cerrar búsqueda"
                style={styles.iconButton}
                onPress={() => setShowSearchModal(false)}
              >
                <X size={20} color={UI.text} />
              </TouchableOpacity>
            </View>

            <View style={styles.searchField}>
              <Search size={19} color={UI.muted} />

              <TextInput
                accessibilityLabel="Buscar por nombre, ubicación o partida"
                autoFocus
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder="Nombre, ubicación o partida registral"
                placeholderTextColor={UI.muted}
                autoCorrect={false}
                autoCapitalize="none"
                returnKeyType="search"
                style={styles.searchInput}
              />

              {searchQuery.length > 0 && (
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel="Limpiar búsqueda"
                  style={styles.iconButton}
                  onPress={() => setSearchQuery('')}
                >
                  <X size={17} color={UI.muted} />
                </TouchableOpacity>
              )}
            </View>

            {projectsError ? (
              <View style={styles.searchNotice}>
                <Text style={styles.errorText}>
                  {projectsError}
                  {proyectos.length > 0
                    ? ' Se muestran coincidencias de la última lista cargada.'
                    : ''}
                </Text>
                <Accion
                  title="Reintentar"
                  onPress={cargarProyectos}
                  disabled={loadingProyectos}
                />
              </View>
            ) : null}

            <Text style={styles.searchSummary} accessibilityLiveRegion="polite">
              {!searchQuery.trim()
                ? 'Escriba para buscar entre los proyectos cargados.'
                : `${coincidencias.length} ${coincidencias.length === 1 ? 'coincidencia' : 'coincidencias'
                }`}
            </Text>

            {loadingProyectos ? (
              <View style={styles.emptyState}>
                <ActivityIndicator color={UI.primary} />
                <Text style={styles.mutedText}>Cargando proyectos…</Text>
              </View>
            ) : (
              <FlatList
                style={styles.internalList}
                data={coincidencias}
                keyExtractor={item => item.id}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator
                ItemSeparatorComponent={() => (
                  <View style={styles.separator} />
                )}
                renderItem={({ item }) => (
                  <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel={`Abrir plano de ${item.title || 'proyecto'}`}
                    disabled={!onNavigate}
                    onPress={() => abrirPlano(item)}
                    style={styles.searchResult}
                  >
                    <View style={styles.projectInfo}>
                      <Text style={styles.projectTitle}>
                        {item.title || 'Proyecto sin nombre'}
                      </Text>
                      <Text style={styles.projectLocation}>
                        {item.location || 'Ubicación no especificada'}
                      </Text>
                      {item.partidaRegistral ? (
                        <Text style={styles.projectDetails}>
                          Partida: {item.partidaRegistral}
                        </Text>
                      ) : null}
                      <Text style={styles.openPlanText}>
                        {onNavigate ? 'Abrir plano' : 'Navegación no disponible'}
                      </Text>
                    </View>
                    <ChevronRight size={20} color={UI.primary} />
                  </TouchableOpacity>
                )}
                ListEmptyComponent={
                  searchQuery.trim() ? (
                    <View style={styles.searchEmpty}>
                      <Text style={styles.mutedText}>
                        No se encontraron proyectos que coincidan con la búsqueda.
                      </Text>
                    </View>
                  ) : null
                }
              />
            )}
          </View>
        </KeyboardAvoidingView>
      </AppModal>

      {/* ==================================================
          FORMULARIO DE REGISTRO Y EDICIÓN
         ================================================== */}
      <AppModal
        visible={showStandardModal}
        onClose={cerrarFormulario}
        size="xl"
        maxWidth={920}
      >
        <AppModal.Header
          title={editingProjectId ? 'Editar proyecto' : 'Nuevo proyecto'}
          subtitle="Completa la información del terreno y agrega su plano"
          icon={
            <View style={[styles.projectModalIcon, { backgroundColor: primaryColor + '20' }]}>
              <Building2 size={19} color={primaryColor} />
            </View>
          }
          titleStyle={styles.modalTitleBold}
          onClose={cerrarFormulario}
        />

        {progressVisible && (
          <View style={[styles.topProgressBarTrack, { backgroundColor: progressTrackBg }]}>
            <View
              style={[
                styles.topProgressBarFill,
                { width: `${saveProgress}%`, backgroundColor: progressFillColor },
              ]}
            />
          </View>
        )}

        <AppModal.Body
          scrollable
          contentContainerStyle={[
            styles.projectModalBodyContent,
            esMovil && styles.projectModalBodyContentMobile,
          ]}
        >
          <View
            style={styles.form}
            onLayout={event => setFormWidth(event.nativeEvent.layout.width)}
            pointerEvents={isSaving ? 'none' : 'auto'}
            accessibilityElementsHidden={isSaving}
            importantForAccessibility={isSaving ? 'no-hide-descendants' : 'auto'}
          >
            {draftPersistenceError ? (
              <Text style={[styles.errorText, { marginBottom: 12 }]}>
                {draftPersistenceError}
              </Text>
            ) : null}
            <View style={[styles.formSection, { backgroundColor: surfaceSecondary, borderColor }]}>
              <View style={styles.formSectionHeading}>
                <View style={[styles.sectionAccent, { backgroundColor: primaryColor }]} />
                <Text style={[styles.modalSectionTitle, { color: textPrimary }]}>
                  Datos generales
                </Text>
              </View>

              <View style={[styles.formRow, compactForm && styles.stack]}>
                <View style={styles.flexible}>
                  <Input
                    label="Nombre del proyecto"
                    value={form.title}
                    onChangeText={value => cambiarCampo('title', value)}
                    placeholder="Nombre del proyecto"
                    required
                  />
                </View>

                <View style={styles.flexible}>
                  <Input
                    label="Descripción"
                    value={form.description}
                    onChangeText={value => cambiarCampo('description', value)}
                    placeholder="Descripción del proyecto"
                  />
                </View>
              </View>
            </View>

            <View style={[styles.formSection, { backgroundColor: surfaceSecondary, borderColor }]}>
              <View style={styles.formSectionHeading}>
                <View style={[styles.sectionAccent, { backgroundColor: primaryColor }]} />
                <Text style={[styles.modalSectionTitle, { color: textPrimary }]}>
                  Ubicación
                </Text>
              </View>

              {loadingCatalogos && (
                <Text style={[styles.helperText, { color: textSecondary, marginBottom: 8 }]}>Cargando ubicaciones…</Text>
              )}
              {loadingCatalogoUbigeo && (
                <Text style={[styles.helperText, { color: textSecondary, marginBottom: 8 }]}>Consultando catálogo oficial de ubigeo…</Text>
              )}

              {catalogosError ? (
                <View style={{ marginBottom: 12 }}>
                  <Text style={styles.errorText}>{catalogosError}</Text>
                  <Accion
                    title="Reintentar"
                    onPress={cargarCatalogosUbicacion}
                    disabled={loadingCatalogos}
                  />
                </View>
              ) : null}

              {catalogoUbigeoError ? (
                <View style={{ marginBottom: 12 }}>
                  <Text style={styles.errorText}>{catalogoUbigeoError}</Text>
                  <Accion
                    title="Reintentar catálogo oficial"
                    onPress={cargarCatalogosUbicacion}
                    disabled={loadingCatalogos || loadingCatalogoUbigeo}
                  />
                </View>
              ) : null}

              {usarCatalogoUbigeo ? (
                <>
                  <View style={[styles.formRow, compactForm && styles.stack]}>
                    <View style={styles.flexible}>
                      <Select
                        label="Departamento"
                        value={departamentoUbigeoCodigo}
                        options={departamentoUbigeoOptions}
                        onChange={cambiarDepartamentoUbigeo}
                        placeholder={loadingCatalogoUbigeo ? 'Cargando catálogo…' : 'Seleccionar departamento'}
                        disabled={loadingCatalogoUbigeo || departamentosUbigeo.length === 0}
                        searchable
                      />
                    </View>

                    <View style={styles.flexible}>
                      <Select
                        label="Provincia"
                        value={provinciaUbigeoCodigo}
                        options={provinciaUbigeoOptions}
                        onChange={cambiarProvinciaUbigeo}
                        placeholder={
                          departamentoUbigeoCodigo
                            ? loadingUbigeoProvincias ? 'Cargando provincias…' : 'Seleccionar provincia'
                            : 'Primero seleccione departamento'
                        }
                        disabled={!departamentoUbigeoCodigo || loadingUbigeoProvincias || provinciaUbigeoOptions.length === 0}
                        searchable
                      />
                    </View>
                  </View>

                  <View style={[styles.formRow, compactForm && styles.stack]}>
                    <View style={styles.flexible}>
                      <Select
                        label="Distrito"
                        value={distritoUbigeoCodigo}
                        options={distritoUbigeoOptions}
                        onChange={cambiarDistritoUbigeo}
                        placeholder={
                          provinciaUbigeoCodigo
                            ? loadingUbigeoDistritos ? 'Cargando distritos…' : 'Seleccionar distrito'
                            : 'Primero seleccione provincia'
                        }
                        disabled={!provinciaUbigeoCodigo || loadingUbigeoDistritos || distritoUbigeoOptions.length === 0}
                        searchable
                      />
                    </View>

                    <View style={styles.flexible}>
                      <Select
                        label="Centro poblado / Ciudad"
                        value={centroPobladoUbigeoCodigo}
                        options={centroPobladoUbigeoOptions}
                        onChange={cambiarCentroPobladoUbigeo}
                        placeholder={
                          distritoUbigeoCodigo
                            ? loadingUbigeoCentros ? 'Cargando centros poblados…' : 'Seleccionar centro poblado'
                            : 'Primero seleccione distrito'
                        }
                        disabled={!distritoUbigeoCodigo || loadingUbigeoCentros || centroPobladoUbigeoOptions.length === 0}
                        searchable
                      />
                    </View>
                  </View>

                  <View style={[styles.formRow, compactForm && styles.stack]}>
                    <View style={styles.flexible}>
                      <Input
                        label="Ubicación / Dirección"
                        value={form.location}
                        onChangeText={value => cambiarCampo('location', value)}
                        placeholder="Dirección del proyecto"
                      />
                    </View>
                  </View>
                </>
              ) : (
                <>
                  <View style={[styles.formRow, compactForm && styles.stack]}>
                    <View style={styles.flexible}>
                      <Select
                        label="Provincia"
                        value={form.provinciaId}
                        options={provinciaOptions}
                        onChange={cambiarProvincia}
                        placeholder="Seleccionar provincia"
                        disabled={loadingCatalogos}
                        searchable
                      />
                    </View>

                    <View style={styles.flexible}>
                      <Select
                        label="Distrito"
                        value={form.distritoId}
                        options={distritoOptions}
                        onChange={cambiarDistrito}
                        placeholder={
                          form.provinciaId
                            ? 'Seleccionar distrito'
                            : 'Primero seleccione provincia'
                        }
                        disabled={
                          loadingCatalogos ||
                          !form.provinciaId ||
                          distritoOptions.length === 0
                        }
                        searchable
                      />
                    </View>
                  </View>

                  <View style={[styles.formRow, compactForm && styles.stack]}>
                    <View style={styles.flexible}>
                      <Select
                        label="Ciudad / Sector"
                        value={form.ciudadId}
                        options={ciudadOptions}
                        onChange={cambiarCiudad}
                        placeholder={
                          form.distritoId
                            ? 'Seleccionar ciudad o sector'
                            : 'Primero seleccione distrito'
                        }
                        disabled={
                          loadingCatalogos ||
                          !form.distritoId ||
                          ciudadOptions.length === 0
                        }
                        searchable
                      />
                    </View>

                    <View style={styles.flexible}>
                      <Input
                        label="Ubicación / Dirección"
                        value={form.location}
                        onChangeText={value => cambiarCampo('location', value)}
                        placeholder="Dirección del proyecto"
                      />
                    </View>
                  </View>
                </>
              )}
              <Text style={[styles.helperText, { color: textSecondary, marginTop: 4 }]}>
                La ubicación es opcional. Si la dejas vacía, el proyecto aparecerá como “Ubicación pendiente” hasta que la completes.
              </Text>
            </View>

            {/* ==================================================
                PLANO DEL PROYECTO (EXTRACCIÓN AUTOMÁTICA CAD / VECTORIAL)
                DISEÑO BASADO EN CAPTURA 2 (TRANSFER FILES)
               ================================================== */}
            <View style={[styles.formSection, { backgroundColor: surfaceSecondary, borderColor }]}>
              <View style={styles.formSectionHeading}>
                <View style={[styles.sectionAccent, { backgroundColor: primaryColor }]} />
                <Text style={[styles.modalSectionTitle, { color: textPrimary }]}>
                  Plano del proyecto
                </Text>
              </View>
              <Text style={[styles.planoHelperText, { color: textSecondary }]}>
                Los archivos vectoriales pueden proporcionar lotes y manzanas. PDF e imágenes se guardan como referencia y no generan geometría.
              </Text>

              {/* Lista de archivos cargados */}
              {archivoPlano && (
                <View style={styles.uploadItemList}>
                  <View
                    style={[
                      styles.uploadItemRow,
                      { backgroundColor: surfaceSecondary, borderColor },
                    ]}
                  >
                    <View
                      style={[
                        styles.uploadItemIconContainer,
                        { backgroundColor: cardBg, borderColor, borderWidth: 1 },
                      ]}
                    >
                      <FileText size={20} color={textSecondary} />
                    </View>

                    <View style={styles.uploadItemInfo}>
                      <View style={styles.uploadItemHeaderRow}>
                        <Text
                          style={[
                            styles.uploadItemName,
                            { color: textPrimary },
                          ]}
                          numberOfLines={1}
                        >
                          {archivoPlano.nombre}
                        </Text>

                        {archivoPlano.estado === 'listo' ? (
                          <CheckCircle2 size={18} color="#10B981" />
                        ) : archivoPlano.estado === 'error' && !archivoPlano.archivoId ? (
                          <TouchableOpacity
                            onPress={eliminarArchivoPlano}
                            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                            accessibilityLabel="Quitar archivo con error"
                          >
                            <X size={18} color="#EF4444" />
                          </TouchableOpacity>
                        ) : (
                          <Text style={[styles.uploadItemProgressText, { color: primaryColor }]}>
                            {Math.round(archivoPlano.progreso)}%
                          </Text>
                        )}
                      </View>

                      {(archivoPlano.estado === 'subiendo' ||
                        archivoPlano.estado === 'procesando') && (
                          <>
                            <View
                              style={[
                                styles.uploadItemProgressBarTrack,
                                { backgroundColor: borderColor },
                              ]}
                            >
                              <View
                                style={[
                                  styles.uploadItemProgressBarFill,
                                  { width: `${archivoPlano.progreso}%`, backgroundColor: primaryColor },
                                ]}
                              />
                            </View>
                            <Text
                              style={[
                                styles.uploadItemStatusText,
                                { color: textSecondary },
                              ]}
                            >
                              {archivoPlano.mensajeEstado}
                            </Text>
                          </>
                        )}

                      {archivoPlano.estado === 'error' && (
                        <>
                          <Text style={styles.uploadItemErrorText}>
                            {archivoPlano.mensajeError || 'Error al procesar el archivo.'}
                          </Text>
                          {archivoPlano.archivoId && (
                            <Accion
                              title="Reintentar lectura sin volver a subir"
                              onPress={reintentarProcesamientoPlano}
                              disabled={isSaving}
                            />
                          )}
                        </>
                      )}
                    </View>
                  </View>

                  {/* Tarjeta de datos extraídos automáticamente */}
                  {datosExtraidos && (
                    <View
                      style={[
                        styles.extractedCard,
                        { backgroundColor: surfaceSecondary, borderColor },
                      ]}
                    >
                      <View style={styles.extractedHeader}>
                        <CheckCircle2 size={16} color="#10B981" />
                        <Text
                          style={[
                            styles.extractedTitle,
                            { color: textPrimary },
                          ]}
                        >
                          Datos extraídos automáticamente del plano:
                        </Text>
                      </View>

                      <View style={styles.extractedGrid}>
                        <View
                          style={[
                            styles.extractedStatBadge,
                            { backgroundColor: cardBg, borderColor },
                          ]}
                        >
                          <Text
                            style={[
                              styles.extractedStatLabel,
                              { color: textSecondary },
                            ]}
                          >
                            Lotes detectados
                          </Text>
                          <Text
                            style={[
                              styles.extractedStatValue,
                              { color: textPrimary },
                            ]}
                          >
                            {datosExtraidos.totalLotes}
                          </Text>
                        </View>

                        <View
                          style={[
                            styles.extractedStatBadge,
                            { backgroundColor: cardBg, borderColor },
                          ]}
                        >
                          <Text
                            style={[
                              styles.extractedStatLabel,
                              { color: textSecondary },
                            ]}
                          >
                            Área total calculada
                          </Text>
                          <Text
                            style={[
                              styles.extractedStatValue,
                              { color: textPrimary },
                            ]}
                          >
                            {formatNumber(datosExtraidos.areaTotalM2)} m²
                          </Text>
                        </View>

                        <View
                          style={[
                            styles.extractedStatBadge,
                            { backgroundColor: cardBg, borderColor },
                          ]}
                        >
                          <Text
                            style={[
                              styles.extractedStatLabel,
                              { color: textSecondary },
                            ]}
                          >
                            Manzanas detectadas
                          </Text>
                          <Text
                            style={[
                              styles.extractedStatValue,
                              { color: textPrimary },
                            ]}
                          >
                            {datosExtraidos.totalManzanas}
                          </Text>
                        </View>
                      </View>
                      {(datosExtraidos.advertencias.length > 0 ||
                        datosExtraidos.elementosDescartados > 0) && (
                        <Text style={[styles.extractionWarningSummary, { color: textSecondary }]}>
                          {datosExtraidos.elementosDescartados > 0
                            ? `${datosExtraidos.elementosDescartados} elementos descartados. `
                            : ''}
                          {datosExtraidos.advertencias.length > 0
                            ? `${datosExtraidos.advertencias.length} advertencias.`
                            : ''}
                        </Text>
                      )}
                      <TouchableOpacity
                        accessibilityRole="button"
                        onPress={() => setMostrarRevisionPlano(true)}
                        style={[styles.reviewExtractedButton, { borderColor }]}
                      >
                        <Text style={[styles.reviewExtractedButtonText, { color: primaryColor }]}>
                          Revisar manzanas, lotes y advertencias
                        </Text>
                      </TouchableOpacity>
                    </View>
                  )}
                </View>
              )}

              {/* Zona de Dropzone corporativa y minimalista */}
              {!archivoPlano && (
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={abrirSelectorPlano}
                onMouseEnter={Platform.OS === 'web' ? () => setIsDropzoneHovered(true) : undefined}
                onMouseLeave={Platform.OS === 'web' ? () => setIsDropzoneHovered(false) : undefined}
                style={[
                  styles.uploadDropzone,
                  {
                    borderColor: (isDragOver || isDropzoneHovered) ? primaryColor : borderStrong,
                    backgroundColor: (isDragOver || isDropzoneHovered) ? `${primaryColor}0F` : surfaceSecondary,
                  },
                ]}
                {...(dropzoneWebHandlers as any)}
              >
                <View
                  style={[
                    styles.uploadCloudIconWrap,
                    {
                      backgroundColor: cardBg,
                      borderColor: borderColor,
                    },
                  ]}
                >
                  <UploadCloud size={20} color={textSecondary} />
                </View>

                <Text
                  style={[
                    styles.uploadDropzoneTitle,
                    { color: textPrimary },
                  ]}
                >
                  Arrastra y suelta aquí tu archivo de plano{' '}
                  <Text style={{ fontSize: 13, color: textSecondary, fontWeight: '400' }}>o</Text>{' '}
                  <Text
                    {...({
                      onMouseEnter: Platform.OS === 'web' ? () => setIsBrowseHovered(true) : undefined,
                      onMouseLeave: Platform.OS === 'web' ? () => setIsBrowseHovered(false) : undefined,
                    } as any)}
                    style={{
                      color: primaryColor,
                      fontWeight: '500',
                      textDecorationLine: isBrowseHovered ? 'underline' : 'none',
                    }}
                  >
                    explorar archivos
                  </Text>
                </Text>

                <Text
                  style={[
                    styles.uploadDropzoneFormats,
                    { color: textSecondary },
                  ]}
                >
                  Extracción: DWG, DXF, GeoJSON, JSON, KML, KMZ, ZIP, CSV, TXT. Referencia: SVG, imágenes y PDF. Máx. 50 MB.
                </Text>
              </TouchableOpacity>
              )}
              {archivoPlano?.archivoId && (
                <Text style={[styles.helperText, { color: textSecondary, marginTop: 8 }]}>
                  {planoImportacionPendiente && editingProjectId && !datosExtraidos
                    ? 'El proyecto ya existe y el plano está pendiente de lectura. Reintenta la lectura desde el archivo guardado; no hace falta volver a subirlo.'
                    : planoImportacionPendiente && editingProjectId
                      ? 'El proyecto ya existe y la importación del plano sigue pendiente. Reintenta Guardar proyecto; el archivo se reutilizará sin volver a subirlo.'
                    : 'Este plano ya está subido y asociado al borrador. Se reutilizará al guardar o reintentar; no necesitas seleccionarlo de nuevo.'}
                </Text>
              )}
            </View>

            {/* ==================================================
                DATOS COMPLEMENTARIOS (OPCIONAL)
               ================================================== */}
            <View style={[styles.formSection, { backgroundColor: surfaceSecondary, borderColor }]}>
              <View style={styles.formSectionHeading}>
                <View style={[styles.sectionAccent, { backgroundColor: primaryColor }]} />
                <Text style={[styles.modalSectionTitle, { color: textPrimary }]}>
                  Datos complementarios
                </Text>
              </View>

              <View style={[styles.formRow, compactForm && styles.stack]}>
                <View style={styles.flexible}>
                  <Input
                    label="Partida registral (opcional)"
                    value={form.partidaRegistral}
                    onChangeText={value => cambiarCampo('partidaRegistral', value)}
                    placeholder="Ej. Partida N° 11048293"
                    leftIcon={<FileText size={16} color={textSecondary} />}
                  />
                </View>

                <View style={styles.flexible}>
                  <Input
                    label="Monto promedio / Rango de precios (S/) *"
                    value={form.priceRange}
                    onChangeText={value => cambiarCampo('priceRange', value)}
                    placeholder="Ej. 15000 o S/ 35,000 - S/ 85,000"
                    leftIcon={<Tag size={16} color={textSecondary} />}
                  />
                </View>
              </View>

              <View style={[styles.formRow, compactForm && styles.stack, { marginTop: 12 }]}>
                <View style={styles.flexible}>
                  <Input
                    label="Total de lotes estimado (opcional)"
                    value={form.totalLots}
                    onChangeText={value => cambiarCampo('totalLots', value.replace(/[^0-9]/g, ''))}
                    placeholder="Ej. 12 (o se detectará del plano)"
                    keyboardType="numeric"
                  />
                </View>

                <View style={styles.flexible}>
                  <Input
                    label="Área total del terreno (m²) (opcional)"
                    value={form.areaTotal}
                    onChangeText={value => cambiarCampo('areaTotal', value)}
                    placeholder="Ej. 25000.00"
                    keyboardType="numeric"
                  />
                </View>
              </View>
            </View>

            {/* ==================================================
                IMAGEN DE PORTADA DEL PROYECTO
               ================================================== */}
            <View style={[styles.formSection, { backgroundColor: surfaceSecondary, borderColor }]}>
              <View style={styles.formSectionHeading}>
                <View style={[styles.sectionAccent, { backgroundColor: primaryColor }]} />
                <Text style={[styles.modalSectionTitle, { color: textPrimary }]}>
                  Imagen de portada
                </Text>
              </View>

              <View style={styles.imageRow}>
                <Miniatura uri={form.imageUrl} />
                <View style={styles.rowActions}>
                  {Platform.OS === 'web' && (
                    <BotonSeleccionarImagen
                      title={form.imageUrl ? 'Cambiar imagen' : 'Seleccionar imagen'}
                      onPress={seleccionarImagen}
                      icon={<Camera size={16} color={textSecondary} />}
                    />
                  )}
                  {form.imageUrl ? (
                    <BotonSeleccionarImagen
                      title="Quitar imagen"
                      onPress={() => cambiarCampo('imageUrl', '')}
                      danger
                    />
                  ) : null}
                </View>
              </View>

              {!form.imageUrl.startsWith('data:') && (
                <Input
                  label="URL de la imagen"
                  value={form.imageUrl}
                  onChangeText={value => cambiarCampo('imageUrl', value)}
                  placeholder="https://..."
                  maxLength={500}
                  helperText="También puede cargar JPG, PNG, WEBP, GIF o SVG (máx. 5 MB)."
                />
              )}
            </View>
          </View>
        </AppModal.Body>

        <AppModal.Footer>
          {progressVisible && (
            <View
              style={[
                styles.inlineProgressContainer,
                { backgroundColor: surfaceSecondary, borderColor },
              ]}
            >
              <View style={styles.inlineProgressHeader}>
                <View style={styles.inlineProgressLabelRow}>
                  <ActivityIndicator
                    size="small"
                    color={progressFillColor}
                    style={{ marginRight: 8 }}
                  />
                  <Text
                    style={[
                      styles.inlineProgressMsg,
                      { color: textPrimary },
                    ]}
                    numberOfLines={1}
                  >
                    {saveProgressMsg}
                  </Text>
                </View>
                <View
                  style={[
                    styles.inlineProgressBadge,
                    {
                      backgroundColor: progressBadgeBg,
                      borderColor: progressBadgeBorder,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.inlineProgressPercentText,
                      { color: progressFillColor },
                    ]}
                  >
                    {Math.round(saveProgress)}%
                  </Text>
                </View>
              </View>
              <View
                style={[
                  styles.inlineProgressBarTrack,
                  { backgroundColor: progressTrackBg },
                ]}
              >
                <View
                  style={[
                    styles.inlineProgressBarFill,
                    {
                      width: `${saveProgress}%`,
                      backgroundColor: progressFillColor,
                    },
                  ]}
                />
              </View>
            </View>
          )}

          <View style={[styles.modalFooterActions, esMovil && styles.modalFooterActionsMobile]}>
            <BotonCancelar
              title={t('common.cancel', 'Cancelar')}
              onPress={cerrarFormulario}
              disabled={isSaving}
              style={[
                styles.modalBtn,
                {
                  height: 44,
                  borderRadius: 10,
                  paddingHorizontal: 20,
                  backgroundColor: 'transparent',
                  borderColor: borderColor,
                  borderWidth: 1,
                },
                esMovil && styles.modalBtnMobile,
              ]}
              textStyle={{
                color: textPrimary,
                fontSize: 14,
                fontWeight: '600',
              }}
            />
            <BotonGuardar
              title={
                isSaving
                  ? 'Guardando…'
                  : archivoPlano?.estado === 'subiendo' || archivoPlano?.estado === 'procesando'
                    ? 'Procesando plano…'
                  : planoImportacionPendiente && editingProjectId && datosExtraidos
                    ? 'Reintentar importación'
                  : editingProjectId
                    ? 'Guardar cambios'
                    : 'Guardar proyecto'
              }
              onPress={guardarProyecto}
              loading={isSaving || archivoPlano?.estado === 'subiendo' || archivoPlano?.estado === 'procesando'}
              disabled={isSaving || archivoPlano?.estado === 'subiendo' || archivoPlano?.estado === 'procesando'}
              style={[
                styles.modalBtn,
                {
                  height: 44,
                  borderRadius: 10,
                  paddingHorizontal: 20,
                  backgroundColor: primaryColor,
                  borderColor: primaryColor,
                  opacity: (isSaving || archivoPlano?.estado === 'subiendo' || archivoPlano?.estado === 'procesando') ? 0.6 : 1,
                },
                esMovil && styles.modalBtnMobile,
              ]}
              textStyle={{
                color: primaryTextColor,
                fontSize: 14,
                fontWeight: '600',
              }}
            />
          </View>
        </AppModal.Footer>
      </AppModal>

      <AppModal legacyContent
        visible={mostrarRevisionPlano}
        transparent
        animationType="fade"
        onRequestClose={() => setMostrarRevisionPlano(false)}
      >
        <View style={styles.progressModalOverlay}>
          <View style={[styles.reviewDialog, { backgroundColor: cardBg, borderColor }]}>
            <View style={[styles.reviewHeader, { borderBottomColor: borderColor }]}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.reviewTitle, { color: textPrimary }]}>Revisión de elementos detectados</Text>
                <Text style={[styles.reviewSubtitle, { color: textSecondary }]}>
                  {elementosRevisionPlano.length} elementos · {datosExtraidos?.totalManzanas ?? 0} manzanas · {datosExtraidos?.totalLotes ?? 0} lotes
                </Text>
              </View>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Cerrar revisión del plano"
                onPress={() => setMostrarRevisionPlano(false)}
                style={styles.reviewCloseButton}
              >
                <X size={20} color={textSecondary} />
              </TouchableOpacity>
            </View>
            <FlatList
              data={elementosRevisionPlano}
              keyExtractor={item => item.id}
              style={styles.reviewList}
              ListHeaderComponent={
                <View style={styles.reviewWarnings}>
                  <Text style={[styles.reviewSectionTitle, { color: textPrimary }]}>Advertencias de lectura</Text>
                  {datosExtraidos?.advertencias.length ? (
                    datosExtraidos.advertencias.map((advertencia, index) => (
                      <Text key={`${index}-${advertencia}`} style={[styles.reviewWarning, { color: textSecondary }]}>
                        • {advertencia}
                      </Text>
                    ))
                  ) : (
                    <Text style={[styles.reviewWarning, { color: textSecondary }]}>
                      El lector no reportó advertencias.
                    </Text>
                  )}
                  {datosExtraidos?.capasDisponibles.length ? (
                    <Text style={[styles.reviewWarning, { color: textSecondary }]}>
                      Capas leídas: {datosExtraidos.capasDisponibles.join(', ')}
                    </Text>
                  ) : null}
                </View>
              }
              renderItem={({ item }) => (
                <View style={[styles.reviewRow, { borderTopColor: borderColor }]}>
                  <View style={[styles.reviewTypeBadge, { backgroundColor: surfaceSecondary }]}>
                    <Text style={[styles.reviewTypeText, { color: primaryColor }]}>{item.tipo}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.reviewItemName, { color: textPrimary }]}>{item.nombre}</Text>
                    <Text style={[styles.reviewItemDetail, { color: textSecondary }]}>{item.detalle}</Text>
                  </View>
                </View>
              )}
              ListEmptyComponent={
                <Text style={[styles.reviewEmpty, { color: textSecondary }]}>
                  No se detectaron manzanas ni lotes importables en este archivo.
                </Text>
              }
            />
            <View style={[styles.reviewFooter, { borderTopColor: borderColor }]}>
              <BotonCancelar title="Cerrar" onPress={() => setMostrarRevisionPlano(false)} />
            </View>
          </View>
        </View>
      </AppModal>

      <ImportarPlanoModal
        visible={showImportarModal}
        onClose={() => {
          setShowImportarModal(false);
        }}
        proyectoId={selectedProyectoForPlano?.id}
        proyectoTituloExistente={selectedProyectoForPlano?.title}
        onImportacionExitosa={handleImportacionExitosa}
      />

      {/* Modal de Avance / Progreso al guardar */}
      <AppModal legacyContent visible={progressVisible} transparent animationType="fade">
        <View style={styles.progressModalOverlay}>
          <View
            style={[
              styles.progressModalCard,
              { backgroundColor: cardBg, borderColor: modalBorderColor },
            ]}
          >
            <View style={styles.progressModalHeader}>
              <View
                style={[
                  styles.progressIconWrap,
                  { backgroundColor: progressBadgeBg },
                ]}
              >
                <Building2 size={24} color={progressFillColor} />
              </View>
              <View style={{ flex: 1 }}>
                <Text
                  style={[
                    styles.progressModalTitle,
                    { color: textPrimary },
                  ]}
                >
                  {editingProjectId ? 'Actualizando Proyecto' : 'Guardando Proyecto'}
                </Text>
                <Text
                  style={[
                    styles.progressModalSubtitle,
                    { color: textSecondary },
                  ]}
                >
                  Por favor espere mientras se guardan los datos...
                </Text>
              </View>
              <View
                style={[
                  styles.progressPercentBadge,
                  {
                    backgroundColor: progressBadgeBg,
                    borderColor: progressBadgeBorder,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.progressPercentText,
                    { color: progressFillColor },
                  ]}
                >
                  {Math.round(saveProgress)}%
                </Text>
              </View>
            </View>

            <View
              style={[
                styles.progressBarTrack,
                { backgroundColor: progressTrackBg, borderColor: modalBorderColor },
              ]}
            >
              <View
                style={[
                  styles.progressBarFill,
                  { width: `${saveProgress}%`, backgroundColor: progressFillColor },
                ]}
              />
            </View>

            <View style={styles.progressStatusRow}>
              <ActivityIndicator
                size="small"
                color={progressFillColor}
                style={{ marginRight: 8 }}
              />
              <Text
                style={[
                  styles.progressStatusText,
                  { color: isDark ? '#CBD5E1' : '#475569' },
                ]}
                numberOfLines={2}
              >
                {saveProgressMsg}
              </Text>
            </View>
          </View>
        </View>
      </AppModal>

      <AppModal
        visible={modalMontoPromedioVisible}
        onClose={() => setModalMontoPromedioVisible(false)}
        size="sm"
        title="Monto promedio requerido"
        subtitle="No ingresó un monto o rango de precios para el proyecto"
        icon={<Tag size={18} color={primaryColor} />}
        footer={
          <View style={styles.modalFooterActions}>
            <Accion
              title="Cancelar"
              onPress={() => setModalMontoPromedioVisible(false)}
            />
            <Accion
              title="Aplicar monto y guardar"
              primary
              icon={<Save size={16} color="#FFFFFF" />}
              onPress={() => {
                const montoVal = extraerMontoPromedio(montoPromedioInput);
                if (montoVal <= 0) {
                  setMontoPromedioError('Ingrese un monto promedio válido mayor a S/ 0.00 (ej. 15000).');
                  return;
                }
                const valorFormateado = montoPromedioInput.trim();
                cambiarCampo('priceRange', valorFormateado);
                setModalMontoPromedioVisible(false);
                void guardarProyecto(valorFormateado);
              }}
            />
          </View>
        }
      >
        <AppModal.Body scrollable={false}>
          <View style={{ gap: 12 }}>
            <Text style={{ fontSize: 13.5, lineHeight: 20, color: textSecondary }}>
              Por favor, ingrese un monto promedio referencial por lote (S/) para asignarlo al proyecto y a los lotes extraídos del plano:
            </Text>
            <Input
              label="Monto promedio por lote (S/) *"
              value={montoPromedioInput}
              onChangeText={(val: string) => {
                setMontoPromedioInput(val);
                if (montoPromedioError) setMontoPromedioError('');
              }}
              placeholder="Ej. 15000"
              keyboardType="numeric"
              leftIcon={<Tag size={16} color={textSecondary} />}
            />
            {montoPromedioError ? (
              <Text style={{ fontSize: 12.5, color: '#EF4444', fontWeight: '600' }}>
                {montoPromedioError}
              </Text>
            ) : null}
          </View>
        </AppModal.Body>
      </AppModal>

      <CustomModal
        visible={aviso.visible}
        title={aviso.title}
        message={aviso.message}
        details={aviso.details}
        type={aviso.type}
        showCancel={aviso.showCancel}
        confirmText={aviso.confirmText}
        cancelText={aviso.cancelText}
        onConfirm={() => {
          const callback = aviso.onConfirm;
          setAviso(previous => ({ ...previous, visible: false }));
          callback?.();
        }}
        onClose={() =>
          setAviso(previous => ({ ...previous, visible: false }))
        }
      />
    </View>
  );
}

// ======================================================
// ESTILOS
// No hay ScrollView exterior: el desplazamiento pertenece
// a la lista, dentro del espacio disponible de la pantalla.
// ======================================================

const crearEstilos = (UI: any) =>
  StyleSheet.create({
  container: {
    flex: 1,
    minHeight: 0,
    minWidth: 0,
    backgroundColor: UI.background,
  },
  content: {
    flex: 1,
    minHeight: 0,
    minWidth: 0,
    width: '100%',
    padding: 20,
    gap: 16,
  },
  contentCompact: {
    padding: 12,
    gap: 12,
  },
  flexible: {
    flex: 1,
    minWidth: 0,
  },
  stack: {
    flexDirection: 'column',
    alignItems: 'stretch',
  },
  disabled: {
    opacity: 0.5,
  },

  // Título y acciones superiores.
  header: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  pageTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: UI.text,
  },
  headerActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    maxWidth: '100%',
  },

  // Botones de tamaño contenido.
  button: {
    minHeight: 44,
    maxWidth: '100%',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 7,
    borderWidth: 1,
    borderColor: UI.border,
    backgroundColor: UI.surface,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  buttonPrimary: {
    backgroundColor: UI.primary,
    borderColor: UI.primary,
  },
  buttonDanger: {
    backgroundColor: UI.dangerSoft,
    borderColor: '#F0D9DE',
  },
  buttonFocused: {
    borderColor: UI.primary,
    borderWidth: 2,
  },
  buttonText: {
    fontSize: 13,
    fontWeight: '600',
    color: UI.primary,
    flexShrink: 1,
    textAlign: 'center',
  },
  buttonTextPrimary: {
    color: '#FFFFFF',
  },
  buttonTextDanger: {
    color: UI.danger,
  },

  // Caja funcional con scroll interno.
  listBox: {
    flex: 1,
    minHeight: 0,
    minWidth: 0,
    backgroundColor: UI.surface,
    borderWidth: 1,
    borderColor: UI.border,
    borderRadius: 8,
    overflow: 'hidden',
  },
  listHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: UI.border,
  },
  listTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: UI.text,
    flexShrink: 1,
  },
  internalList: {
    flex: 1,
    minHeight: 0,
  },
  separator: {
    height: 1,
    backgroundColor: UI.border,
  },

  // Fila del proyecto.
  projectRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    gap: 16,
  },
  projectRowCompact: {
    flexDirection: 'column',
    alignItems: 'stretch',
    gap: 10,
    padding: 12,
  },
  projectMain: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  thumbnail: {
    width: 56,
    height: 56,
    flexShrink: 0,
    borderRadius: 6,
    backgroundColor: '#F0F1F5',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbnailImage: {
    width: '100%',
    height: '100%',
  },
  projectInfo: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  projectTitle: {
    color: UI.text,
    fontSize: 15,
    fontWeight: '600',
  },
  projectLocation: {
    color: UI.muted,
    fontSize: 12,
    lineHeight: 18,
  },
  projectDetails: {
    color: UI.muted,
    fontSize: 12,
    lineHeight: 18,
  },
  rowActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 7,
    maxWidth: '100%',
    flexShrink: 1,
  },

  // Carga y errores.
  emptyListContent: {
    flexGrow: 1,
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
    gap: 12,
  },
  mutedText: {
    fontSize: 13,
    lineHeight: 20,
    color: UI.muted,
    textAlign: 'center',
  },
  errorLine: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: UI.dangerSoft,
  },
  errorText: {
    fontSize: 12,
    lineHeight: 18,
    color: UI.danger,
  },

  // Modal de búsqueda.
  searchOverlay: {
    flex: 1,
    backgroundColor: Colors.overlay,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
  },
  searchDialog: {
    maxWidth: '100%',
    maxHeight: '100%',
    minHeight: 0,
    backgroundColor: UI.surface,
    borderRadius: 10,
    overflow: 'hidden',
  },
  reviewDialog: {
    width: '100%',
    maxWidth: 720,
    maxHeight: '88%',
    minHeight: 0,
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden',
  },
  reviewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 18,
    paddingRight: 6,
    paddingVertical: 12,
    borderBottomWidth: 1,
    gap: 12,
  },
  reviewTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  reviewSubtitle: {
    fontSize: 12,
    marginTop: 3,
  },
  reviewCloseButton: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reviewList: {
    flexShrink: 1,
    minHeight: 0,
  },
  reviewWarnings: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 6,
  },
  reviewSectionTitle: {
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 2,
  },
  reviewWarning: {
    fontSize: 12,
    lineHeight: 18,
  },
  reviewRow: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: 10,
  },
  reviewTypeBadge: {
    minWidth: 74,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 6,
    alignItems: 'center',
  },
  reviewTypeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  reviewItemName: {
    fontSize: 12,
    fontWeight: '600',
  },
  reviewItemDetail: {
    fontSize: 11,
    marginTop: 2,
  },
  reviewEmpty: {
    padding: 18,
    fontSize: 13,
    textAlign: 'center',
  },
  reviewFooter: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    alignItems: 'flex-end',
    borderTopWidth: 1,
  },
  searchHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingLeft: 16,
    paddingRight: 6,
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: UI.border,
  },
  dialogTitle: {
    fontSize: 17,
    fontWeight: '600',
    color: UI.text,
    flexShrink: 1,
  },
  iconButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchField: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    margin: 14,
    marginBottom: 8,
    paddingLeft: 12,
    paddingRight: 4,
    minHeight: 46,
    borderWidth: 1,
    borderColor: UI.border,
    borderRadius: 7,
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    minHeight: 44,
    paddingVertical: 10,
    paddingHorizontal: 4,
    fontSize: 14,
    color: UI.text,
  },
  searchSummary: {
    fontSize: 12,
    lineHeight: 18,
    color: UI.muted,
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  searchResult: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 13,
  },
  openPlanText: {
    color: UI.primary,
    fontSize: 12,
    fontWeight: '600',
    marginTop: 3,
  },
  searchEmpty: {
    padding: 22,
  },
  searchNotice: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    gap: 8,
  },

  // Formulario del modal de proyecto: corporativo, minimalista y sobrio.
  form: {
    width: '100%',
    minWidth: 0,
    gap: 16,
  },
  projectModalBodyContent: {
    padding: 24,
  },
  projectModalBodyContentMobile: {
    padding: 16,
  },
  projectModalIcon: {
    width: 32,
    height: 32,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  formSection: {
    minWidth: 0,
    padding: 18,
    borderWidth: 1,
    borderRadius: 14,
  },
  formSectionHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    marginBottom: 14,
  },
  sectionAccent: {
    width: 4,
    height: 17,
    borderRadius: 2,
  },
  modalSectionTitle: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.7,
  },
  planoHelperText: {
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 8,
  },
  formTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: UI.text,
  },
  formRow: {
    flexDirection: 'row',
    gap: 16,
    minWidth: 0,
  },
  imageRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    marginVertical: 4,
  },
  modalThumbnail: {
    width: 72,
    height: 72,
    borderRadius: 8,
    borderWidth: 1,
    borderStyle: 'dashed',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  modalThumbnailImage: {
    width: '100%',
    height: '100%',
    borderRadius: 7,
  },
  imageSelectButton: {
    height: 36,
    paddingHorizontal: 14,
    borderRadius: 8,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: 'transparent',
  },
  imageSelectButtonText: {
    fontSize: 13,
    fontWeight: '500',
  },
  helperText: {
    fontSize: 12,
    lineHeight: 18,
    color: UI.muted,
  },
  modalFooterActions: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 8,
  },
  modalFooterActionsMobile: {
    flexDirection: 'column-reverse',
    gap: 8,
  },
  modalBtn: {
    minWidth: 90,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalBtnMobile: {
    width: '100%',
  },
  formFooter: {
    width: '100%',
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-start',
    gap: 10,
  },
  modalTitleBold: {
    fontWeight: 'bold',
  },
  topProgressBarTrack: {
    height: 4,
    backgroundColor: Colors.primary50,
    width: '100%',
    overflow: 'hidden',
  },
  topProgressBarFill: {
    height: '100%',
    backgroundColor: Colors.primary,
  },
  inlineProgressContainer: {
    width: '100%',
    marginBottom: 14,
    padding: 12,
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  inlineProgressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  inlineProgressLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 10,
  },
  inlineProgressMsg: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#334155',
    flex: 1,
  },
  inlineProgressBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
  },
  inlineProgressPercentText: {
    fontSize: 12,
    fontWeight: '800',
  },
  inlineProgressBarTrack: {
    height: 8,
    backgroundColor: '#E2E8F0',
    borderRadius: 4,
    overflow: 'hidden',
  },
  inlineProgressBarFill: {
    height: '100%',
    borderRadius: 4,
  },
  progressModalOverlay: {
    flex: 1,
    backgroundColor: Colors.overlay,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    zIndex: 9999,
  },
  progressModalCard: {
    width: '100%',
    maxWidth: 440,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 24,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.2,
    shadowRadius: 24,
    elevation: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  progressModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    gap: 12,
  },
  progressIconWrap: {
    width: 46,
    height: 46,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  progressModalTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  progressModalSubtitle: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  progressPercentBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
  },
  progressPercentText: {
    fontSize: 14,
    fontWeight: '800',
  },
  progressBarTrack: {
    height: 10,
    backgroundColor: '#F1F5F9',
    borderRadius: 6,
    overflow: 'hidden',
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 6,
  },
  progressStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  progressStatusText: {
    flex: 1,
    fontSize: 12.5,
    color: '#475569',
    fontWeight: '600',
  },

  // Tarjeta de subida de archivos inspirada en la Captura 2
  uploadCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
    marginVertical: 6,
  },
  uploadItemList: {
    gap: 12,
    marginBottom: 12,
  },
  uploadItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 12,
  },
  uploadItemIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 8,
    backgroundColor: '#EFF6FF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  uploadItemInfo: {
    flex: 1,
    justifyContent: 'center',
  },
  uploadItemHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  uploadItemName: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#1E293B',
    flex: 1,
    marginRight: 8,
  },
  uploadItemProgressText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#D97706',
  },
  uploadItemProgressBarTrack: {
    height: 4,
    backgroundColor: '#E2E8F0',
    borderRadius: 2,
    overflow: 'hidden',
    marginTop: 6,
  },
  uploadItemProgressBarFill: {
    height: '100%',
    backgroundColor: '#F59E0B',
    borderRadius: 2,
  },
  uploadItemStatusText: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 3,
  },
  uploadItemErrorText: {
    fontSize: 11,
    color: '#DC2626',
    marginTop: 3,
    fontWeight: '500',
  },
  uploadDropzone: {
    width: '100%',
    minHeight: 140,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: 10,
    paddingVertical: 20,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  uploadCloudIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  uploadDropzoneTitle: {
    fontSize: 13,
    fontWeight: '500',
    textAlign: 'center',
  },
  uploadDropzoneFormats: {
    fontSize: 12,
    marginTop: 6,
    textAlign: 'center',
  },
  extractedCard: {
    backgroundColor: '#F0FDF4',
    borderColor: '#BBF7D0',
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    marginTop: 10,
  },
  extractedHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    gap: 6,
  },
  extractedTitle: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#166534',
  },
  extractedGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  extractionWarningSummary: {
    fontSize: 11,
    lineHeight: 16,
    marginTop: 8,
  },
  reviewExtractedButton: {
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 7,
    marginTop: 10,
  },
  reviewExtractedButtonText: {
    fontSize: 12,
    fontWeight: '600',
  },
  extractedStatBadge: {
    backgroundColor: '#FFFFFF',
    borderColor: '#DCFCE7',
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    flex: 1,
    minWidth: 120,
  },
  extractedStatLabel: {
    fontSize: 11,
    color: '#15803D',
    fontWeight: '500',
  },
  extractedStatValue: {
    fontSize: 14,
    fontWeight: '800',
    color: '#14532D',
    marginTop: 2,
  },
});
let styles = crearEstilos(UI);
onCambioTema(() => {
  styles = crearEstilos(UI);
});
