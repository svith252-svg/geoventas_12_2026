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
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Layout, useResponsive } from '../constants/Layout';
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  Check,
  ChevronDown,
  DollarSign,
  Droplets,
  Edit3,
  Eye,
  Layers,
  MoreVertical,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Trash2,
  UserCheck,
  Waves,
  Wifi,
  X,
  DoorOpen,
  Zap,
} from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Colors } from '../constants/Colors';
import type { TokensTema } from '../constants/Colors';
import { api, invalidarCacheApi } from '../services/api';
import { ModalSeleccionConBuscador } from '../components/ui';
import { useTheme } from '../services/themeService';
import { getUserSession } from '../services/sessionStorage';
import { esUsuarioOwner, normalizarRol } from '../services/permisosService';
import { useMarcoPaginaContext } from '../components/ui/MarcoPagina';

export interface LotesScreenProps {
  onNavigate: (screenName: string, params?: any) => void;
  routeParams?: any;
}

type Estado = 'Disponible' | 'Reservado' | 'En Financiamiento' | 'Vendido' | 'Liberado';
type Selector = 'proyecto' | 'manzana' | null;

interface ProyectoVista {
  id: string;
  title: string;
}

interface ManzanaVista {
  id: string;
  projectId: string;
  name: string;
}

interface LoteVista {
  id: string;
  projectId: string;
  blockId: string;
  number: string;
  area: number | null;
  price: number | null;
  status: string;
  x: number | null;
  y: number | null;
  services: {
    water: boolean | null;
    light: boolean | null;
    sewer: boolean | null;
    internet: boolean | null;
  };
}

const ESTADOS: Estado[] = ['Disponible', 'Reservado', 'En Financiamiento', 'Vendido', 'Liberado'];

function texto(value: unknown): string {
  return value == null ? '' : String(value).trim();
}

function normalizar(value: unknown): string {
  return texto(value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function numero(value: unknown): number | null {
  if (value == null || texto(value) === '') return null;

  const result =
    typeof value === 'number'
      ? value
      : Number(texto(value).replace(',', '.'));

  return Number.isFinite(result) ? result : null;
}

function servicio(value: unknown): boolean | null {
  if (typeof value === 'boolean') return value;
  if (value === 1) return true;
  if (value === 0) return false;

  const normalized = normalizar(value);

  if (['true', 'si', '1', 'disponible', 'activo'].includes(normalized)) {
    return true;
  }

  if (['false', 'no', '0', 'no disponible', 'inactivo'].includes(normalized)) {
    return false;
  }

  return null;
}

function estadoCanonico(value: unknown): Estado | null {
  const normalized = normalizar(value);

  if (['disponible', 'libre'].includes(normalized)) return 'Disponible';
  if (normalized === 'reservado') return 'Reservado';
  if (['en financiamiento', 'financiamiento', 'financiado'].includes(normalized)) return 'En Financiamiento';
  if (normalized === 'vendido') return 'Vendido';
  if (['liberado'].includes(normalized)) return 'Liberado';

  return null;
}

function estiloEstado(value: unknown, tokens: TokensTema) {
  const estado = estadoCanonico(value);
  switch (estado) {
    case 'Disponible':
      return { color: tokens.exito, background: tokens.superficie, badge: tokens.exitoSuave, border: tokens.borde };
    case 'Reservado':
      return { color: tokens.advertencia, background: tokens.superficie, badge: tokens.advertenciaSuave, border: tokens.borde };
    case 'En Financiamiento':
      return { color: tokens.info, background: tokens.superficie, badge: tokens.infoSuave, border: tokens.borde };
    case 'Vendido':
      return { color: tokens.error, background: tokens.superficie, badge: tokens.errorSuave, border: tokens.borde };
    case 'Liberado':
      return { color: tokens.primario, background: tokens.superficie, badge: tokens.primarioSuave, border: tokens.borde };
    default:
      return { color: tokens.textoSuave, background: tokens.superficie, badge: tokens.superficieSuave, border: tokens.borde };
  }
}

function areaTexto(value: number | null): string {
  return value === null
    ? 'Área sin registrar'
    : `${value.toLocaleString('es-PE', { maximumFractionDigits: 2 })} m²`;
}

/** Formato estándar en Soles peruanos (S/) según la regla de localización. */
function dinero(value: number | null): string {
  return value === null
    ? 'Sin precio'
    : `S/ ${value.toLocaleString('es-PE', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
}

function normalizarLote(raw: any, projectId: string): LoteVista {
  return {
    id: texto(raw.id),
    projectId: texto(raw.proyectoId ?? raw.projectId) || projectId,
    blockId: texto(raw.manzanaId ?? raw.blockId),
    number: texto(raw.numero ?? raw.number) || '—',
    area: numero(raw.area ?? raw.areaM2),
    price: numero(raw.precio ?? raw.price),
    status: texto(raw.estado ?? raw.status),
    x: numero(raw.coordX ?? raw.x),
    y: numero(raw.coordY ?? raw.y),
    services: {
      water: servicio(raw.agua ?? raw.services?.water),
      light: servicio(raw.luz ?? raw.services?.light),
      sewer: servicio(raw.desague ?? raw.services?.sewer),
      internet: servicio(raw.internet ?? raw.services?.internet),
    },
  };
}

function BadgeEstado({ status, tokens }: { status: string; tokens: TokensTema }) {
  const palette = estiloEstado(status, tokens);

  return (
    <View style={[styles.badge, { backgroundColor: palette.badge }]}>
      <View style={[styles.dot, { backgroundColor: palette.color }]} />
      <Text style={[styles.badgeText, { color: palette.color }]}>
        {estadoCanonico(status) || status || 'Sin estado'}
      </Text>
    </View>
  );
}

function ModalBase({
  visible,
  title,
  subtitle,
  onClose,
  children,
  footer,
  locked = false,
}: {
  visible: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
  locked?: boolean;
}) {
  const { isMobile } = useResponsive();
  const { tokens } = useTheme();
  const mobile = isMobile;

  return (
    <AppModal legacyContent
      visible={visible}
      transparent
      animationType={mobile ? 'slide' : 'fade'}
      onRequestClose={() => {
        if (!locked) onClose();
      }}
      statusBarTranslucent
    >
      <View style={[styles.modalBackdrop, mobile && styles.modalBackdropMobile]}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          disabled={locked}
          accessibilityRole="button"
          accessibilityLabel="Cerrar ventana"
        />

        <View style={[styles.modalCard, mobile && styles.modalCardMobile, { backgroundColor: tokens.superficie, borderColor: tokens.borde }]}>
          <View style={[styles.modalHeader, { borderBottomColor: tokens.borde }]}>
            <View style={styles.flex}>
              <Text style={[styles.modalTitle, { color: tokens.texto }]}>{title}</Text>
              {!!subtitle && <Text style={[styles.muted, { color: tokens.textoSuave }]}>{subtitle}</Text>}
            </View>

            <TouchableOpacity
              style={styles.iconButton}
              onPress={onClose}
              disabled={locked}
              accessibilityRole="button"
              accessibilityLabel="Cerrar"
              accessibilityState={{ disabled: locked }}
            >
              <X size={18} color={tokens.textoSuave} />
            </TouchableOpacity>
          </View>

          {children}

          {!!footer && <View style={styles.modalFooter}>{footer}</View>}
        </View>
      </View>
    </AppModal>
  );
}

export default function LotesScreen({
  onNavigate,
  routeParams,
}: LotesScreenProps) {
  const { estiloScrollContenido } = useMarcoPaginaContext();
  const { t } = useTranslation();
  const { tokens } = useTheme();
  const { width: windowWidth, isMobile } = useResponsive();

  const [projects, setProjects] = useState<ProyectoVista[]>([]);
  const [selectedProject, setSelectedProject] = useState('');
  const [manzanas, setManzanas] = useState<ManzanaVista[]>([]);
  const [selectedManzana, setSelectedManzana] = useState('');
  const [lots, setLots] = useState<LoteVista[]>([]);

  const [loadingProjects, setLoadingProjects] = useState(true);
  const [loadingLots, setLoadingLots] = useState(false);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<Estado | null>(null);
  const [selector, setSelector] = useState<Selector>(null);
  const [selectorSearch, setSelectorSearch] = useState('');
  const [showMenu, setShowMenu] = useState(false);

  const [selectedLotId, setSelectedLotId] = useState<string | null>(null);
  const [showLotOptions, setShowLotOptions] = useState(false);
  const [confirmStatus, setConfirmStatus] = useState(false);
  const [savingStatus, setSavingStatus] = useState(false);
  const [statusError, setStatusError] = useState('');
  const [statusSuccess, setStatusSuccess] = useState('');

  const [isEditingLot, setIsEditingLot] = useState(false);
  const [editLotNumber, setEditLotNumber] = useState('');
  const [editLotBlockId, setEditLotBlockId] = useState('');
  const [editLotArea, setEditLotArea] = useState('');
  const [editLotPrice, setEditLotPrice] = useState('');
  const [editLotStatus, setEditLotStatus] = useState<Estado>('Disponible');
  const [editLotCoordX, setEditLotCoordX] = useState('');
  const [editLotCoordY, setEditLotCoordY] = useState('');
  const [editLotServices, setEditLotServices] = useState({
    water: true,
    light: true,
    sewer: true,
    internet: true,
  });
  const [savingLotEdit, setSavingLotEdit] = useState(false);
  const [editLotError, setEditLotError] = useState('');

  const [deletingLotId, setDeletingLotId] = useState<string | null>(null);
  const [isDeletingLot, setIsDeletingLot] = useState(false);
  const [lotActionSuccess, setLotActionSuccess] = useState('');
  const [lotActionError, setLotActionError] = useState('');

  const [layoutWidth, setLayoutWidth] = useState(0);
  const [gridWidth, setGridWidth] = useState(0);

  const mountedRef = useRef(true);
  const projectRequestRef = useRef(0);
  const dataRequestRef = useRef(0);
  const projectIdRef = useRef('');
  const blockIdRef = useRef('');
  const savingRef = useRef(false);
  const requestedBlockRef = useRef('');

  const requestedProject = texto(
    routeParams?.projectId ?? routeParams?.proyectoId,
  );
  const requestedBlock = texto(
    routeParams?.manzanaId ?? routeParams?.blockId,
  );

  const availableWidth = layoutWidth || Math.min(windowWidth, 1440);
  const compact = availableWidth < Layout.breakpoints.tabletMin;
  const loading = loadingProjects || loadingLots;

  const columns = Math.max(
    1,
    Math.min(5, Math.floor((gridWidth + 12) / 260)),
  );
  const itemWidth =
    gridWidth > 0 ? (gridWidth - (columns - 1) * 12) / columns : 260;

  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;
      projectRequestRef.current += 1;
      dataRequestRef.current += 1;
    };
  }, []);

  const closeDetail = () => {
    if (savingRef.current || savingLotEdit) return;
    setSelectedLotId(null);
    setIsEditingLot(false);
    setShowLotOptions(false);
    setConfirmStatus(false);
    setStatusError('');
    setStatusSuccess('');
    setEditLotError('');
  };

  const changeProject = useCallback((id: string) => {
    if (savingRef.current) return;

    if (id !== projectIdRef.current) {
      dataRequestRef.current += 1;
      projectIdRef.current = id;
      blockIdRef.current = '';

      setSelectedProject(id);
      setSelectedManzana('');
      setManzanas([]);
      setLots([]);
      setSelectedLotId(null);
      setSearch('');
      setStatusFilter(null);
      setLoadingLots(!!id);
    }

    setSelector(null);
    setSelectorSearch('');
  }, []);

  const loadProjectData = useCallback(async (id: string) => {
    if (!id) return;

    const requestId = ++dataRequestRef.current;
    const isCurrent = () =>
      mountedRef.current &&
      requestId === dataRequestRef.current &&
      id === projectIdRef.current;

    setLoadingLots(true);
    setError('');

    try {
      const [blocksResponse, lotsResponse] = await Promise.all([
        api.getManzanasPorProyecto(id),
        api.getLotesPorProyecto(id),
      ]);

      if (!isCurrent()) return;

      if (
        !blocksResponse?.success ||
        !Array.isArray(blocksResponse.data) ||
        !lotsResponse?.success ||
        !Array.isArray(lotsResponse.data)
      ) {
        throw new Error('No se pudieron cargar los lotes del proyecto.');
      }

      const blocks: ManzanaVista[] = blocksResponse.data
        .map((raw: any) => ({
          id: texto(raw.id),
          projectId: texto(raw.proyectoId ?? raw.projectId) || id,
          name: texto(raw.nombre ?? raw.name) || 'Sin nombre',
        }))
        .filter((block: ManzanaVista) => block.projectId === id)
        .sort((a: ManzanaVista, b: ManzanaVista) =>
          a.name.localeCompare(b.name, 'es', {
            numeric: true,
            sensitivity: 'base',
          }),
        );

      const normalizedLots = lotsResponse.data
        .map((raw: any) => normalizarLote(raw, id))
        .filter((lot: LoteVista) => lot.projectId === id)
        .sort((a: LoteVista, b: LoteVista) => {
          const matchA = String(a.number || '').match(/\d+/);
          const matchB = String(b.number || '').match(/\d+/);
          const numA = matchA ? parseInt(matchA[0], 10) : 0;
          const numB = matchB ? parseInt(matchB[0], 10) : 0;
          if (numA !== numB) return numA - numB;
          return String(a.number || '').localeCompare(String(b.number || ''), 'es', { numeric: true, sensitivity: 'base' });
        });

      const requested = requestedBlockRef.current;
      const current = blockIdRef.current;

      const nextBlock =
        requested && blocks.some((block) => block.id === requested)
          ? requested
          : current && blocks.some((block) => block.id === current)
            ? current
            : current === '__all__'
              ? '__all__'
              : blocks[0]?.id || '__all__';

      requestedBlockRef.current = '';
      blockIdRef.current = nextBlock;

      setManzanas(blocks);
      setSelectedManzana(nextBlock);
      setLots(normalizedLots);

      setSelectedLotId((previous) =>
        normalizedLots.some((lot: LoteVista) => lot.id === previous)
          ? previous
          : null,
      );
    } catch (err) {
      if (isCurrent()) {
        setManzanas([]);
        setLots([]);
        setSelectedLotId(null);
        setError(
          err instanceof Error ? err.message : 'No se pudo cargar la información.',
        );
      }
    } finally {
      if (isCurrent()) setLoadingLots(false);
    }
  }, []);

  const loadProjects = useCallback(
    async (preferredId = '', refreshData = false) => {
      const requestId = ++projectRequestRef.current;
      setLoadingProjects(true);
      setError('');

      try {
        const response = await api.getProyectos();

        if (
          !mountedRef.current ||
          requestId !== projectRequestRef.current
        ) {
          return;
        }

        if (!response?.success || !Array.isArray(response.data)) {
          throw new Error('No se pudieron cargar los proyectos.');
        }

        const list: ProyectoVista[] = response.data
          .map((raw: any) => ({
            id: texto(raw.id),
            title: texto(raw.titulo ?? raw.title) || 'Proyecto sin nombre',
          }))
          .sort((a: ProyectoVista, b: ProyectoVista) =>
            a.title.localeCompare(b.title, 'es', {
              numeric: true,
              sensitivity: 'base',
            }),
          );

        setProjects(list);

        const current = projectIdRef.current;
        const nextId =
          preferredId && list.some((project) => project.id === preferredId)
            ? preferredId
            : list.some((project) => project.id === current)
              ? current
              : list[0]?.id || '';

        if (nextId !== current) {
          changeProject(nextId);
        } else if (nextId && refreshData) {
          await loadProjectData(nextId);
        }

        if (!nextId) {
          setLots([]);
          setManzanas([]);
          setSelectedLotId(null);
          setSelectedManzana('');
          blockIdRef.current = '';
          setLoadingLots(false);
        }
      } catch (err) {
        if (
          mountedRef.current &&
          requestId === projectRequestRef.current
        ) {
          setError(
            err instanceof Error ? err.message : 'No se pudieron cargar los proyectos.',
          );
        }
      } finally {
        if (
          mountedRef.current &&
          requestId === projectRequestRef.current
        ) {
          setLoadingProjects(false);
        }
      }
    },
    [changeProject, loadProjectData],
  );

  useEffect(() => {
    requestedBlockRef.current = requestedBlock;
    void loadProjects(requestedProject, true);
  }, [requestedProject, requestedBlock, loadProjects]);

  useEffect(() => {
    if (selectedProject) {
      void loadProjectData(selectedProject);
    }
  }, [selectedProject, loadProjectData]);

  const currentProject = projects.find(
    (project) => project.id === selectedProject,
  );
  const currentBlock = manzanas.find(
    (block) => block.id === selectedManzana,
  );
  const selectedLot = lots.find((lot) => lot.id === selectedLotId) ?? null;

  const blockNames = useMemo(
    () => new Map(manzanas.map((block) => [block.id, block.name])),
    [manzanas],
  );

  const blockLots = useMemo(
    () =>
      lots.filter(
        (lot) =>
          lot.projectId === selectedProject &&
          (selectedManzana === '__all__' || lot.blockId === selectedManzana),
      ),
    [lots, selectedProject, selectedManzana],
  );

  const counts = useMemo(() => {
    const result: Record<Estado, number> = {
      Disponible: 0,
      Reservado: 0,
      'En Financiamiento': 0,
      Vendido: 0,
      Liberado: 0,
    };

    blockLots.forEach((lot) => {
      const status = estadoCanonico(lot.status);
      if (status) result[status] += 1;
    });

    return result;
  }, [blockLots]);

  const filteredLots = useMemo(() => {
    const query = normalizar(search);

    return blockLots
      .filter((lot) => {
        if (statusFilter && estadoCanonico(lot.status) !== statusFilter) {
          return false;
        }

        return (
          !query ||
          normalizar(
            `Lote ${lot.number} ${blockNames.get(lot.blockId) || ''}`,
          ).includes(query)
        );
      })
      .sort((a, b) =>
        a.number.localeCompare(b.number, 'es', {
          numeric: true,
          sensitivity: 'base',
        }),
      );
  }, [blockLots, search, statusFilter, blockNames]);

  const selectorOptions = useMemo(() => {
    const options =
      selector === 'proyecto'
        ? projects.map((project) => ({
          id: project.id,
          name: project.title,
        }))
        : [
          { id: '__all__', name: 'Todas las manzanas' },
          ...manzanas.map((block) => ({
            id: block.id,
            name: block.name,
          })),
        ];

    const query = normalizar(selectorSearch);

    return options.filter((option) =>
      normalizar(option.name).includes(query),
    );
  }, [selector, projects, manzanas, selectorSearch]);

  const nextStatus: Estado | null = selectedLot
    ? {
      Disponible: 'Reservado' as Estado,
      Reservado: 'Vendido' as Estado,
      Vendido: 'Disponible' as Estado,
    }[estadoCanonico(selectedLot.status) as Estado] || null
    : null;

  const openSelector = (type: Exclude<Selector, null>) => {
    setSelectorSearch('');
    setSelector(type);
  };

  const openLot = (lot: LoteVista, editMode = false) => {
    setSelectedLotId(lot.id);
    setShowLotOptions(false);
    setConfirmStatus(false);
    setStatusError('');
    setStatusSuccess('');
    setEditLotError('');

    setEditLotNumber(lot.number === '—' ? '' : lot.number);
    setEditLotBlockId(lot.blockId || '');
    setEditLotArea(lot.area != null ? String(lot.area) : '');
    setEditLotPrice(lot.price != null ? String(lot.price) : '');
    setEditLotStatus(estadoCanonico(lot.status) || 'Disponible');
    setEditLotCoordX(lot.x != null ? String(lot.x) : '0');
    setEditLotCoordY(lot.y != null ? String(lot.y) : '0');
    setEditLotServices({
      water: lot.services.water ?? true,
      light: lot.services.light ?? true,
      sewer: lot.services.sewer ?? true,
      internet: lot.services.internet ?? true,
    });

    setIsEditingLot(editMode);
  };

  const startEditingLot = () => {
    if (!selectedLot) return;
    setEditLotNumber(selectedLot.number === '—' ? '' : selectedLot.number);
    setEditLotBlockId(selectedLot.blockId || '');
    setEditLotArea(selectedLot.area != null ? String(selectedLot.area) : '');
    setEditLotPrice(selectedLot.price != null ? String(selectedLot.price) : '');
    setEditLotStatus(estadoCanonico(selectedLot.status) || 'Disponible');
    setEditLotCoordX(selectedLot.x != null ? String(selectedLot.x) : '0');
    setEditLotCoordY(selectedLot.y != null ? String(selectedLot.y) : '0');
    setEditLotServices({
      water: selectedLot.services.water ?? true,
      light: selectedLot.services.light ?? true,
      sewer: selectedLot.services.sewer ?? true,
      internet: selectedLot.services.internet ?? true,
    });
    setEditLotError('');
    setIsEditingLot(true);
    setShowLotOptions(false);
  };

  const handleDeleteLot = async (lotId: string) => {
    if (isDeletingLot) return;
    setIsDeletingLot(true);
    setLotActionError('');

    try {
      const response = await api.eliminarLote(lotId);
      if (response && (response.success === false || (response as any).ok === false)) {
        throw new Error(response.message || 'No se pudo eliminar el lote.');
      }

      setLots((prev) => prev.filter((l) => l.id !== lotId));
      if (selectedLotId === lotId) {
        setSelectedLotId(null);
      }
      setDeletingLotId(null);
      setLotActionSuccess('Lote eliminado con éxito.');
      setTimeout(() => setLotActionSuccess(''), 3500);
    } catch (err: any) {
      setLotActionError(err instanceof Error ? err.message : 'Error al eliminar el lote.');
    } finally {
      setIsDeletingLot(false);
    }
  };

  const saveLotEdit = async () => {
    if (!selectedLot || savingLotEdit) return;

    const sessionUser = getUserSession();
    const rolSesion = normalizarRol(sessionUser?.rol || sessionUser?.role || sessionUser?.perfil);
    const esAutorizado = esUsuarioOwner(sessionUser) || rolSesion === 'Owner' || rolSesion === 'Administrador' || rolSesion === 'Gerente';
    if (!esAutorizado) {
      setEditLotError('Solo el Administrador o el Propietario / Owner pueden modificar o revertir el estado de un lote.');
      return;
    }

    const num = editLotNumber.trim();
    if (!num) {
      setEditLotError('El número de lote es obligatorio.');
      return;
    }

    const areaNum = parseFloat(editLotArea.replace(',', '.'));
    if (isNaN(areaNum) || areaNum <= 0) {
      setEditLotError('El área debe ser un número positivo.');
      return;
    }

    const priceNum = parseFloat(editLotPrice.replace(',', '.'));
    if (isNaN(priceNum) || priceNum < 0) {
      setEditLotError('El precio debe ser un número válido mayor o igual a 0.');
      return;
    }

    setSavingLotEdit(true);
    setEditLotError('');

    try {
      const payload: any = {
        numero: num,
        area: areaNum,
        precio: priceNum,
        agua: !!editLotServices.water,
        luz: !!editLotServices.light,
        desague: !!editLotServices.sewer,
        internet: !!editLotServices.internet,
        manzanaId: editLotBlockId || selectedLot.blockId,
        estado: editLotStatus,
        coordX: parseInt(editLotCoordX, 10) || 0,
        coordY: parseInt(editLotCoordY, 10) || 0,
      };

      const response = await api.actualizarLote(selectedLot.id, payload);

      if (response && (response.success === false || (response as any).ok === false)) {
        throw new Error(response.message || 'No se pudo actualizar los datos del lote.');
      }

      setLots((prev) =>
        prev.map((lot) =>
          lot.id === selectedLot.id
            ? {
                ...lot,
                number: num,
                blockId: editLotBlockId || lot.blockId,
                area: areaNum,
                price: priceNum,
                status: editLotStatus,
                x: payload.coordX,
                y: payload.coordY,
                services: { ...editLotServices },
              }
            : lot,
        ),
      );

      setIsEditingLot(false);
      setStatusSuccess(`Lote ${num} actualizado exitosamente.`);
      setTimeout(() => setStatusSuccess(''), 4000);
    } catch (err: any) {
      setEditLotError(
        err instanceof Error ? err.message : 'Error al actualizar el lote.',
      );
    } finally {
      setSavingLotEdit(false);
    }
  };

  const navigate = (screen: string, params?: any) => {
    if (savingRef.current) return;

    setShowMenu(false);
    setSelectedLotId(null);
    setShowLotOptions(false);
    setConfirmStatus(false);
    onNavigate(screen, params);
  };

  const updateLotStatus = async () => {
    if (!selectedLot || !nextStatus || savingRef.current) return;

    const sessionUser = getUserSession();
    const rolSesion = normalizarRol(sessionUser?.rol || sessionUser?.role || sessionUser?.perfil);
    const esAutorizado = esUsuarioOwner(sessionUser) || rolSesion === 'Owner' || rolSesion === 'Administrador' || rolSesion === 'Gerente';
    if (!esAutorizado) {
      setStatusError('Solo el Administrador o el Propietario / Owner pueden modificar o revertir el estado de un lote.');
      return;
    }

    const lotId = selectedLot.id;
    const projectId = selectedLot.projectId;
    const newStatus = nextStatus;

    savingRef.current = true;
    setSavingStatus(true);
    setStatusError('');
    setStatusSuccess('');

    try {
      const response: unknown = await api.actualizarEstadoLote(
        lotId,
        newStatus,
      );

      const result =
        response && typeof response === 'object'
          ? (response as Record<string, unknown>)
          : null;

      if (
        response === false ||
        result?.success === false ||
        result?.ok === false
      ) {
        throw new Error('No se pudo guardar el nuevo estado.');
      }

      /*
       * Si el servicio no devuelve confirmación, se consulta el registro
       * antes de mostrar el cambio como guardado.
       */
      if (result?.success !== true && result?.ok !== true) {
        const verification = await api.getLotesPorProyecto(projectId);

        if (!verification?.success || !Array.isArray(verification.data)) {
          throw new Error(
            'No se pudo verificar el cambio. Actualiza los datos antes de volver a intentarlo.',
          );
        }

        const updated = verification.data.find(
          (raw: any) => texto(raw.id) === lotId,
        );

        if (
          !updated ||
          estadoCanonico(updated.estado ?? (updated as any).status) !== newStatus
        ) {
          throw new Error('El servidor no confirmó el nuevo estado del lote.');
        }
      }

      if (!mountedRef.current || projectIdRef.current !== projectId) return;

      setLots((previous) =>
        previous.map((lot) =>
          lot.id === lotId ? { ...lot, status: newStatus } : lot,
        ),
      );

      setConfirmStatus(false);
      setShowLotOptions(false);
      setStatusSuccess(`Estado actualizado a ${newStatus.toLowerCase()}.`);
    } catch (err) {
      if (mountedRef.current) {
        setStatusError(
          err instanceof Error ? err.message : 'No se pudo actualizar el estado.',
        );
      }
    } finally {
      savingRef.current = false;
      if (mountedRef.current) setSavingStatus(false);
    }
  };

  const renderEmpty = () => {
    if (loading) {
      return (
        <View style={styles.empty}>
          <ActivityIndicator size="small" color={tokens.primario} />
          <Text style={[styles.muted, { color: tokens.textoSuave }]}>Cargando información…</Text>
        </View>
      );
    }

    if (error) {
      return (
        <View style={styles.empty}>
          <Text style={[styles.emptyTitle, { color: tokens.texto }]}>No se pudo cargar la información</Text>
          <Text style={[styles.muted, styles.centerText, { color: tokens.textoSuave }]}>{error}</Text>
          <TouchableOpacity
            style={styles.secondaryButton}
            onPress={() => void loadProjects('', true)}
          >
            <RefreshCw size={15} color={tokens.textoSuave} />
            <Text style={[styles.secondaryText, { color: tokens.textoSuave }]}>Reintentar</Text>
          </TouchableOpacity>
        </View>
      );
    }

    if (!projects.length) {
      return (
        <View style={styles.empty}>
          <Building2 size={28} color={tokens.textoSuave} />
          <Text style={[styles.emptyTitle, { color: tokens.texto }]}>Aún no hay proyectos</Text>
          <Text style={[styles.muted, { color: tokens.textoSuave }]}>Registra un proyecto para organizar sus lotes.</Text>
          <TouchableOpacity
            style={[styles.primaryButton, { backgroundColor: tokens.primario }]}
            onPress={() => navigate('RegistroProyecto')}
          >
            <Plus size={16} color={tokens.textoSobrePrimario} />
            <Text style={[styles.primaryText, { color: tokens.textoSobrePrimario }]}>Registrar proyecto</Text>
          </TouchableOpacity>
        </View>
      );
    }

    const filtering = !!search.trim() || !!statusFilter;

    return (
      <View style={styles.empty}>
        <Layers size={27} color={tokens.textoSuave} />
        <Text style={[styles.emptyTitle, { color: tokens.texto }]}>
          {filtering ? 'Sin coincidencias' : 'No hay lotes en esta selección'}
        </Text>
        <Text style={[styles.muted, styles.centerText, { color: tokens.textoSuave }]}>
          {filtering
            ? 'Prueba con otro número, manzana o estado.'
            : 'Selecciona otra manzana o registra un lote.'}
        </Text>

        <TouchableOpacity
          style={[styles.secondaryButton, { backgroundColor: tokens.superficie, borderColor: tokens.borde }]}
          onPress={() => {
            if (filtering) {
              setSearch('');
              setStatusFilter(null);
            } else {
              navigate('RegistroLote');
            }
          }}
        >
          <Text style={[styles.secondaryText, { color: tokens.textoSuave }]}>
            {filtering ? 'Limpiar filtros' : 'Registrar lote'}
          </Text>
        </TouchableOpacity>
      </View>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: tokens.fondo }]}>
      <View
        style={[
          styles.content,
          { paddingHorizontal: isMobile ? 12 : 20 },
        ]}
        onLayout={({ nativeEvent }) => {
          const width = nativeEvent.layout.width;
          setLayoutWidth((previous) => previous === width ? previous : width);
        }}
      >
        <View style={styles.header}>
          <Text style={[styles.title, compact && styles.titleCompact, { color: tokens.texto }]}>
            {t('lotes.title', 'Buscador de Lotes')}
          </Text>

          <TouchableOpacity
            style={[styles.primaryButton, { backgroundColor: tokens.primario }]}
            onPress={() => navigate('RegistroLote')}
            accessibilityRole="button"
            accessibilityLabel="Registrar lote"
          >
            <Plus size={17} color={tokens.textoSobrePrimario} />
            <Text style={[styles.primaryText, { color: tokens.textoSobrePrimario }]}>
              {compact ? 'Lote' : 'Nuevo lote'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.iconButton, { backgroundColor: tokens.superficie, borderColor: tokens.borde }]}
            onPress={() => setShowMenu(true)}
            accessibilityRole="button"
            accessibilityLabel="Más opciones"
          >
            <MoreVertical size={19} color={tokens.textoSuave} />
          </TouchableOpacity>
        </View>

        <View style={[styles.selectorsRow, compact && styles.selectorsStack]}>
          <TouchableOpacity
            style={[styles.selector, { backgroundColor: tokens.superficie, borderColor: tokens.borde }]}
            onPress={() => openSelector('proyecto')}
            accessibilityRole="button"
            accessibilityLabel="Seleccionar proyecto"
          >
            <Building2 size={18} color={tokens.primario} />
            <View style={styles.flex}>
              <Text style={[styles.caption, { color: tokens.textoSuave }]}>Proyecto</Text>
              <Text style={[styles.selectorText, { color: tokens.texto }]} numberOfLines={1}>
                {currentProject?.title || 'Seleccionar proyecto'}
              </Text>
            </View>
            <ChevronDown size={16} color={tokens.textoSuave} />
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.selector, { backgroundColor: tokens.superficie, borderColor: tokens.borde }]}
            onPress={() => openSelector('manzana')}
            disabled={!selectedProject || loading}
            accessibilityRole="button"
            accessibilityLabel="Seleccionar manzana"
          >
            <Layers size={17} color={tokens.primario} />
            <View style={styles.flex}>
              <Text style={[styles.caption, { color: tokens.textoSuave }]}>Manzana</Text>
              <Text style={[styles.selectorText, { color: tokens.texto }]} numberOfLines={1}>
                {selectedManzana === '__all__'
                  ? 'Todas las manzanas'
                  : currentBlock?.name || 'Seleccionar manzana'}
              </Text>
            </View>
            <ChevronDown size={16} color={tokens.textoSuave} />
          </TouchableOpacity>
        </View>

        <View style={styles.searchRow}>
          <View style={[styles.searchBox, { backgroundColor: tokens.campoFondo, borderColor: tokens.campoBorde }]}>
            <Search size={17} color={tokens.textoSuave} />
            <TextInput
              style={[styles.input, { backgroundColor: tokens.campoFondo, color: tokens.texto }]}
              value={search}
              onChangeText={setSearch}
              placeholder="Buscar lote o manzana…"
              placeholderTextColor={tokens.campoPlaceholder}
              autoCorrect={false}
              autoCapitalize="none"
              accessibilityLabel="Buscar lote o manzana"
            />
            {!!search && (
              <TouchableOpacity
                style={styles.clearButton}
                onPress={() => setSearch('')}
                accessibilityLabel="Limpiar búsqueda"
              >
                <X size={15} color={tokens.textoSuave} />
              </TouchableOpacity>
            )}
          </View>

          <TouchableOpacity
            style={[styles.refreshButton, { backgroundColor: tokens.superficie, borderColor: tokens.borde }]}
            onPress={() => void loadProjects('', true)}
            disabled={loading || savingStatus}
            accessibilityRole="button"
            accessibilityLabel="Actualizar proyectos y lotes"
          >
            {loading ? (
              <ActivityIndicator size="small" color={Colors.primary} />
            ) : (
              <RefreshCw size={17} color={tokens.textoSuave} />
            )}
          </TouchableOpacity>
        </View>

        <View style={styles.listHeading}>
          <View style={styles.headingLabel}>
            <Text style={[styles.sectionTitle, { color: tokens.texto }]}>Lotes</Text>
            <Text style={[styles.count, { color: tokens.primario, backgroundColor: tokens.primarioSuave }]}>{loading ? '—' : filteredLots.length}</Text>
          </View>

          <ScrollView
            horizontal
            style={styles.filtersScroll}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filtersContent}
          >
            <TouchableOpacity
              style={[styles.filterChip, { backgroundColor: tokens.superficie, borderColor: tokens.borde }, !statusFilter && styles.filterActive, !statusFilter && { backgroundColor: tokens.primarioSuave, borderColor: tokens.primario }]}
              onPress={() => setStatusFilter(null)}
              accessibilityRole="button"
              accessibilityState={{ selected: !statusFilter }}
            >
              <Text style={[styles.filterText, { color: !statusFilter ? tokens.primario : tokens.textoSuave }]}>Todos</Text>
            </TouchableOpacity>

            {ESTADOS.map((status) => (
              <TouchableOpacity
                key={status}
                style={[
                  styles.filterChip,
                  { backgroundColor: tokens.superficie, borderColor: tokens.borde },
                  statusFilter === status && styles.filterActive,
                  statusFilter === status && { backgroundColor: tokens.primarioSuave, borderColor: tokens.primario },
                ]}
                onPress={() =>
                  setStatusFilter((previous) => previous === status ? null : status)
                }
                accessibilityRole="button"
                accessibilityState={{ selected: statusFilter === status }}
              >
                <View
                  style={[styles.dot, { backgroundColor: estiloEstado(status, tokens).color }]}
                />
                <Text style={[styles.filterText, { color: tokens.textoSuave }]}>
                  {status} · {counts[status]}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        <View
          style={styles.listRegion}
          onLayout={({ nativeEvent }) => {
            const width = Math.floor(nativeEvent.layout.width);
            setGridWidth((previous) => previous === width ? previous : width);
          }}
        >
          <FlatList
            key={`lots-${columns}`}
            data={loading || error ? [] : filteredLots}
            numColumns={columns}
            keyExtractor={(lot) => lot.id}
            style={styles.list}
            contentContainerStyle={[
              styles.listContent,
              (loading || !!error || !filteredLots.length) && styles.emptyList,
              estiloScrollContenido,
            ]}
            columnWrapperStyle={columns > 1 ? styles.gridRow : undefined}
            ItemSeparatorComponent={() => <View style={styles.separator} />}
            ListEmptyComponent={renderEmpty}
            showsVerticalScrollIndicator
            keyboardShouldPersistTaps="handled"
            initialNumToRender={24}
            maxToRenderPerBatch={24}
            extraData={[itemWidth, deletingLotId, isDeletingLot]}
            renderItem={({ item }) => {
              const palette = estiloEstado(item.status, tokens);
              const isDeletingThisLot = deletingLotId === item.id;

              if (isDeletingThisLot) {
                return (
                  <View
                    style={[
                      styles.lotCard,
                      styles.lotCardDeleting,
                      {
                        width: itemWidth,
                        backgroundColor: '#FFF5F5',
                        borderColor: '#FECACA',
                      },
                    ]}
                  >
                    <View style={styles.lotDeleteHeader}>
                      <Trash2 size={15} color="#DC2626" />
                      <Text style={styles.lotDeleteTitle}>¿Eliminar Lote {item.number}?</Text>
                    </View>
                    <Text style={styles.lotDeleteSubtitle}>
                      Esta acción no se puede deshacer.
                    </Text>

                    {!!lotActionError && (
                      <Text style={styles.lotDeleteError}>{lotActionError}</Text>
                    )}

                    <View style={styles.lotDeleteButtons}>
                      <TouchableOpacity
                        style={styles.lotDeleteCancelBtn}
                        onPress={() => setDeletingLotId(null)}
                        disabled={isDeletingLot}
                      >
                        <Text style={styles.lotDeleteCancelText}>Cancelar</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={styles.lotDeleteConfirmBtn}
                        onPress={() => void handleDeleteLot(item.id)}
                        disabled={isDeletingLot}
                      >
                        {isDeletingLot ? (
                          <ActivityIndicator size="small" color="#FFFFFF" />
                        ) : (
                          <Text style={styles.lotDeleteConfirmText}>Eliminar</Text>
                        )}
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              }

              return (
                <View
                  style={[
                    styles.lotCard,
                    {
                      width: itemWidth,
                      backgroundColor: palette.background,
                      borderColor: palette.border,
                    },
                  ]}
                >
                  <View style={styles.cardHeading}>
                    <View style={styles.cardTitleWrap}>
                      <Text style={styles.lotTitle} numberOfLines={1}>Lote {item.number}</Text>
                      <Text style={styles.cardBlock} numberOfLines={1}>
                        {blockNames.get(item.blockId) || 'Sin manzana'}
                      </Text>
                    </View>
                    <BadgeEstado status={item.status} tokens={tokens} />
                  </View>

                  <View style={[styles.cardMetricsRow, { backgroundColor: tokens.superficieSuave, borderColor: tokens.borde }]}>
                    <View style={styles.cardMetricCol}>
                      <Text style={[styles.cardMetricLabel, { color: tokens.textoSuave }]}>Área</Text>
                      <Text style={[styles.cardAreaValue, { color: tokens.texto }]}>{areaTexto(item.area)}</Text>
                    </View>
                    <View style={[styles.cardMetricCol, { alignItems: 'flex-end' }]}>
                      <Text style={[styles.cardMetricLabel, { color: tokens.textoSuave }]}>Precio</Text>
                      <Text style={[styles.cardPriceValue, { color: tokens.primario }]}>{dinero(item.price)}</Text>
                    </View>
                  </View>

                  {/* Acciones en el mismo card estrictamente en una sola línea horizontal */}
                  <View style={styles.lotCardActionsRow}>
                    <TouchableOpacity
                      style={[styles.lotCardActionBtn, styles.lotCardActionBtnView]}
                      onPress={() => openLot(item, false)}
                      accessibilityRole="button"
                      accessibilityLabel={`Ver detalle de Lote ${item.number}`}
                    >
                      <Eye size={12} color={tokens.primario} style={styles.actionIcon} />
                      <Text style={[styles.lotCardActionText, { color: tokens.primario }]} numberOfLines={1}>
                        Ver
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[styles.lotCardActionBtn, styles.lotCardActionBtnEdit]}
                      onPress={() => openLot(item, true)}
                      accessibilityRole="button"
                      accessibilityLabel={`Modificar datos de Lote ${item.number}`}
                    >
                      <Edit3 size={12} color={tokens.primario} style={styles.actionIcon} />
                      <Text style={[styles.lotCardActionText, { color: tokens.primario }]} numberOfLines={1}>
                        Modificar
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[styles.lotCardActionBtn, styles.lotCardActionBtnDelete]}
                      onPress={() => {
                        setLotActionError('');
                        setDeletingLotId(item.id);
                      }}
                      accessibilityRole="button"
                      accessibilityLabel={`Eliminar Lote ${item.number}`}
                    >
                      <Trash2 size={12} color="#DC2626" style={styles.actionIcon} />
                      <Text style={[styles.lotCardActionText, { color: '#DC2626' }]} numberOfLines={1}>
                        Eliminar
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              );
            }}
          />
        </View>
      </View>

      <ModalSeleccionConBuscador
        visible={selector !== null}
        title={selector === 'proyecto' ? 'Seleccionar proyecto' : 'Seleccionar manzana'}
        options={
          selector === 'proyecto'
            ? projects.map((p) => ({ label: p.title, value: p.id }))
            : [
                { label: 'Todas las manzanas', value: '__all__' },
                ...manzanas.map((b) => ({ label: b.name, value: b.id })),
              ]
        }
        value={selector === 'proyecto' ? selectedProject : selectedManzana}
        onClose={() => setSelector(null)}
        placeholderBusqueda={selector === 'proyecto' ? 'Buscar proyecto…' : 'Buscar manzana…'}
        onSelect={(val) => {
          if (selector === 'proyecto') {
            changeProject(val);
          } else {
            blockIdRef.current = val;
            setSelectedManzana(val);
            setSearch('');
          }
        }}
      />

      <ModalBase
        visible={showMenu}
        title="Opciones"
        onClose={() => setShowMenu(false)}
      >
        <ScrollView contentContainerStyle={styles.menuBody}>
          <TouchableOpacity
            style={styles.menuAction}
            onPress={() => navigate('RegistroManzana')}
          >
            <Plus size={18} color={Colors.primary} />
            <Text style={styles.optionText}>Registrar manzana</Text>
            <ArrowRight size={15} color="#94A3B8" />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.menuAction}
            onPress={() => navigate('GestionManzanas')}
          >
            <Settings size={18} color={Colors.primary} />
            <Text style={styles.optionText}>Gestión de manzanas</Text>
            <ArrowRight size={15} color="#94A3B8" />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.menuAction}
            onPress={() => navigate('RegistroProyecto')}
          >
            <Building2 size={18} color={Colors.primary} />
            <Text style={styles.optionText}>Registrar proyecto</Text>
            <ArrowRight size={15} color="#94A3B8" />
          </TouchableOpacity>
        </ScrollView>
      </ModalBase>

      <ModalBase
        visible={selectedLot !== null}
        title={
          selectedLot
            ? isEditingLot
              ? `Modificar Lote ${selectedLot.number}`
              : `Lote ${selectedLot.number}`
            : 'Detalle del lote'
        }
        subtitle={
          selectedLot
            ? `${blockNames.get(selectedLot.blockId) || 'Sin manzana'} · ${
                currentProject?.title || 'Proyecto'
              }`
            : undefined
        }
        onClose={closeDetail}
        locked={savingStatus || savingLotEdit}
        footer={
          selectedLot ? (
            <View style={styles.detailFooter}>
              {isEditingLot ? (
                <>
                  <TouchableOpacity
                    style={[styles.secondaryButton, styles.flex]}
                    onPress={() => setIsEditingLot(false)}
                    disabled={savingLotEdit}
                  >
                    <Text style={styles.secondaryText}>Cancelar</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.primaryButton, styles.flex]}
                    onPress={() => void saveLotEdit()}
                    disabled={savingLotEdit}
                  >
                    {savingLotEdit ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <Check size={16} color="#FFFFFF" />
                    )}
                    <Text style={styles.primaryText}>
                      {savingLotEdit ? 'Guardando…' : 'Guardar cambios'}
                    </Text>
                  </TouchableOpacity>
                </>
              ) : (
                <>
                  <TouchableOpacity
                    style={[styles.primaryButton, styles.flex]}
                    onPress={startEditingLot}
                    disabled={savingStatus}
                    accessibilityRole="button"
                    accessibilityLabel="Modificar datos del lote"
                  >
                    <Edit3 size={15} color="#FFFFFF" />
                    <Text style={styles.primaryText}>Modificar lote</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.secondaryButton, styles.flex]}
                    onPress={() => navigate('Pagos', { lotId: selectedLot.id })}
                    disabled={savingStatus}
                  >
                    <DollarSign size={15} color={Colors.textSecondary} />
                    <Text style={styles.secondaryText}>
                      {t('lotes.btnSimulatePayment', 'Simular Pago')}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.iconButton,
                      showLotOptions && styles.optionSelected,
                    ]}
                    onPress={() => {
                      setShowLotOptions((previous) => !previous);
                      setConfirmStatus(false);
                      setStatusError('');
                    }}
                    disabled={savingStatus}
                    accessibilityRole="button"
                    accessibilityLabel="Más acciones del lote"
                    accessibilityState={{ expanded: showLotOptions }}
                  >
                    <MoreVertical size={19} color="#475569" />
                  </TouchableOpacity>
                </>
              )}
            </View>
          ) : undefined
        }
      >
        {selectedLot && (
          isEditingLot ? (
            /* ================= VISTA DE EDICIÓN DEL LOTE ================= */
            <ScrollView
              style={styles.detailScroll}
              contentContainerStyle={styles.editLotScroll}
              showsVerticalScrollIndicator
              keyboardShouldPersistTaps="handled"
            >
              <View style={styles.editLotGrid}>
                {/* Número de Lote */}
                <View style={styles.editLotFieldHalf}>
                  <Text style={styles.editLotLabel}>Número de Lote *</Text>
                  <TextInput
                    style={styles.editLotInput}
                    value={editLotNumber}
                    onChangeText={setEditLotNumber}
                    placeholder="Ej: A-01"
                    placeholderTextColor="#94A3B8"
                    autoCapitalize="characters"
                    editable={!savingLotEdit}
                  />
                </View>

                {/* Manzana */}
                <View style={styles.editLotFieldHalf}>
                  <Text style={styles.editLotLabel}>Manzana</Text>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.blockChipsScroll}
                  >
                    {manzanas.map((m) => {
                      const selected = (editLotBlockId || selectedLot.blockId) === m.id;
                      return (
                        <TouchableOpacity
                          key={m.id}
                          style={[styles.blockChip, selected && styles.blockChipActive]}
                          onPress={() => setEditLotBlockId(m.id)}
                          disabled={savingLotEdit}
                        >
                          <Text
                            style={[
                              styles.blockChipText,
                              selected && styles.blockChipTextActive,
                            ]}
                          >
                            {m.name}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                </View>

                {/* Área */}
                <View style={styles.editLotFieldHalf}>
                  <Text style={styles.editLotLabel}>Área (m²) *</Text>
                  <TextInput
                    style={styles.editLotInput}
                    value={editLotArea}
                    onChangeText={setEditLotArea}
                    placeholder="Ej: 120.00"
                    placeholderTextColor="#94A3B8"
                    keyboardType="numeric"
                    editable={!savingLotEdit}
                  />
                </View>

                {/* Precio */}
                <View style={styles.editLotFieldHalf}>
                  <Text style={styles.editLotLabel}>Precio (S/) *</Text>
                  <TextInput
                    style={styles.editLotInput}
                    value={editLotPrice}
                    onChangeText={setEditLotPrice}
                    placeholder="Ej: 35000.00"
                    placeholderTextColor="#94A3B8"
                    keyboardType="numeric"
                    editable={!savingLotEdit}
                  />
                </View>

                {/* Estado */}
                <View style={styles.editLotFieldFull}>
                  <Text style={styles.editLotLabel}>Estado Comercial</Text>
                  <View style={styles.statusChipsRow}>
                    {(['Disponible', 'Reservado', 'Vendido'] as Estado[]).map((st) => {
                      const active = editLotStatus === st;
                      const pal = estiloEstado(st, tokens);
                      return (
                        <TouchableOpacity
                          key={st}
                          style={[
                            styles.statusChipSelect,
                            active && {
                              backgroundColor: pal.badge,
                              borderColor: pal.border,
                            },
                          ]}
                          onPress={() => setEditLotStatus(st)}
                          disabled={savingLotEdit}
                        >
                          <View
                            style={[styles.dot, { backgroundColor: pal.color }]}
                          />
                          <Text
                            style={[
                              styles.statusChipSelectText,
                              active && { color: pal.color, fontWeight: '700' },
                            ]}
                          >
                            {st}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>

                {/* Coordenadas */}
                <View style={styles.editLotFieldHalf}>
                  <Text style={styles.editLotLabel}>Coordenada X</Text>
                  <TextInput
                    style={styles.editLotInput}
                    value={editLotCoordX}
                    onChangeText={setEditLotCoordX}
                    placeholder="0"
                    placeholderTextColor="#94A3B8"
                    keyboardType="numeric"
                    editable={!savingLotEdit}
                  />
                </View>

                <View style={styles.editLotFieldHalf}>
                  <Text style={styles.editLotLabel}>Coordenada Y</Text>
                  <TextInput
                    style={styles.editLotInput}
                    value={editLotCoordY}
                    onChangeText={setEditLotCoordY}
                    placeholder="0"
                    placeholderTextColor="#94A3B8"
                    keyboardType="numeric"
                    editable={!savingLotEdit}
                  />
                </View>

                {/* Servicios Básicos */}
                <View style={styles.editLotFieldFull}>
                  <Text style={styles.editLotLabel}>Servicios Básicos</Text>
                  <View style={styles.servicesToggleGrid}>
                    {[
                      { key: 'water', label: 'Agua', Icon: Droplets },
                      { key: 'light', label: 'Luz', Icon: Zap },
                      { key: 'sewer', label: 'Desagüe', Icon: Waves },
                      { key: 'internet', label: 'Internet', Icon: Wifi },
                    ].map(({ key, label, Icon }) => {
                      const enabled = !!(editLotServices as any)[key];
                      return (
                        <TouchableOpacity
                          key={key}
                          style={[
                            styles.serviceToggleItem,
                            enabled && styles.serviceToggleItemActive,
                          ]}
                          onPress={() => {
                            setEditLotServices((prev) => ({
                              ...prev,
                              [key]: !enabled,
                            }));
                          }}
                          disabled={savingLotEdit}
                        >
                          <Icon
                            size={16}
                            color={enabled ? '#047857' : '#94A3B8'}
                          />
                          <Text
                            style={[
                              styles.serviceToggleLabel,
                              enabled && styles.serviceToggleLabelActive,
                            ]}
                          >
                            {label}
                          </Text>
                          <View
                            style={[
                              styles.serviceCheckbox,
                              enabled && styles.serviceCheckboxActive,
                            ]}
                          >
                            {enabled && <Check size={11} color="#FFFFFF" />}
                          </View>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              </View>

              {!!editLotError && (
                <View style={styles.lotErrorBanner}>
                  <AlertTriangle size={15} color="#DC2626" />
                  <Text style={styles.lotErrorBannerText}>{editLotError}</Text>
                </View>
              )}
            </ScrollView>
          ) : (
            /* ================= VISTA DE DETALLE NORMAL ================= */
            <ScrollView
              style={styles.detailScroll}
              contentContainerStyle={styles.detailBody}
              showsVerticalScrollIndicator
            >
              <View style={styles.detailSummary}>
                <View style={styles.flex}>
                  <Text style={styles.caption}>Precio del lote</Text>
                  <Text style={styles.detailPrice}>{dinero(selectedLot.price)}</Text>
                </View>
                <View style={styles.detailSummaryRight}>
                  <BadgeEstado status={selectedLot.status} tokens={tokens} />
                  <TouchableOpacity
                    style={styles.modalQuickEditBtn}
                    onPress={startEditingLot}
                    accessibilityRole="button"
                    accessibilityLabel="Modificar datos de este lote"
                  >
                    <Edit3 size={13} color={Colors.primary} />
                    <Text style={styles.modalQuickEditBtnText}>Modificar datos</Text>
                  </TouchableOpacity>
                </View>
              </View>

              <View style={styles.detailsGrid}>
                <View style={styles.detailCell}>
                  <Text style={styles.caption}>Área</Text>
                  <Text style={styles.detailValue}>{areaTexto(selectedLot.area)}</Text>
                </View>

                <View style={styles.detailCell}>
                  <Text style={styles.caption}>Precio por m²</Text>
                  <Text style={styles.detailValue}>
                    {selectedLot.price !== null &&
                      selectedLot.area !== null &&
                      selectedLot.area > 0
                      ? dinero(selectedLot.price / selectedLot.area)
                      : 'Sin información'}
                  </Text>
                </View>

                <View style={styles.detailCell}>
                  <Text style={styles.caption}>Coordenada X</Text>
                  <Text selectable style={styles.detailValue}>
                    {selectedLot.x ?? 'Sin información'}
                  </Text>
                </View>

                <View style={styles.detailCell}>
                  <Text style={styles.caption}>Coordenada Y</Text>
                  <Text selectable style={styles.detailValue}>
                    {selectedLot.y ?? 'Sin información'}
                  </Text>
                </View>
              </View>

              <Text style={styles.detailSection}>Servicios</Text>

              <View style={styles.servicesGrid}>
                {[
                  { name: 'Agua', value: selectedLot.services.water, Icon: Droplets },
                  { name: 'Electricidad', value: selectedLot.services.light, Icon: Zap },
                  { name: 'Desagüe', value: selectedLot.services.sewer, Icon: Waves },
                  { name: 'Internet', value: selectedLot.services.internet, Icon: Wifi },
                ].map(({ name, value, Icon }) => (
                  <View
                    key={name}
                    style={[styles.service, value === true && styles.serviceActive]}
                  >
                    <Icon size={16} color={value === true ? '#047857' : '#94A3B8'} />
                    <View style={styles.flex}>
                      <Text style={styles.serviceName}>{name}</Text>
                      <Text style={styles.serviceStatus}>
                        {value === null
                          ? 'Sin información'
                          : value
                            ? 'Disponible'
                            : 'No disponible'}
                      </Text>
                    </View>
                  </View>
                ))}
              </View>

              {showLotOptions && (
                <View style={styles.lotOptions}>
                  <TouchableOpacity
                    style={styles.menuAction}
                    onPress={startEditingLot}
                    disabled={savingStatus}
                  >
                    <Edit3 size={17} color={Colors.primary} />
                    <Text style={styles.optionText}>Modificar datos del lote</Text>
                    <ArrowRight size={14} color="#94A3B8" />
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.menuAction}
                    onPress={() =>
                      navigate('RegistroCliente', {
                        lotNumber: selectedLot.number,
                        projectId: selectedLot.projectId,
                      })
                    }
                    disabled={savingStatus}
                  >
                    <UserCheck size={17} color={Colors.primary} />
                    <Text style={styles.optionText}>Registrar cliente</Text>
                    <ArrowRight size={14} color="#94A3B8" />
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.menuAction, !nextStatus && styles.disabled]}
                    onPress={() => {
                      setConfirmStatus(true);
                      setStatusError('');
                      setStatusSuccess('');
                    }}
                    disabled={!nextStatus || savingStatus}
                  >
                    <RefreshCw size={16} color={Colors.primary} />
                    <Text style={styles.optionText}>Cambiar estado</Text>
                    <ArrowRight size={14} color="#94A3B8" />
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.menuAction, { borderTopWidth: 1, borderTopColor: '#FEE2E2', marginTop: 4 }]}
                    onPress={() => {
                      setShowLotOptions(false);
                      if (selectedLot) {
                        void handleDeleteLot(selectedLot.id);
                      }
                    }}
                    disabled={savingStatus || isDeletingLot}
                  >
                    <Trash2 size={16} color="#DC2626" />
                    <Text style={[styles.optionText, { color: '#DC2626', fontWeight: '600' }]}>
                      Eliminar este lote
                    </Text>
                    <ArrowRight size={14} color="#DC2626" />
                  </TouchableOpacity>
                </View>
              )}

              {confirmStatus && nextStatus && (
                <View style={styles.confirmBox}>
                  <Text style={styles.confirmTitle}>
                    ¿Cambiar a {nextStatus.toLowerCase()}?
                  </Text>
                  <Text style={styles.muted}>
                    Se actualizará el estado del lote {selectedLot.number}.
                  </Text>

                  <View style={styles.confirmActions}>
                    <TouchableOpacity
                      style={[styles.secondaryButton, styles.flex]}
                      onPress={() => {
                        setConfirmStatus(false);
                        setStatusError('');
                      }}
                      disabled={savingStatus}
                    >
                      <DoorOpen size={16} color={Colors.textSecondary} />
                      <Text style={styles.secondaryText}>Cancelar</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[styles.primaryButton, styles.flex]}
                      onPress={() => void updateLotStatus()}
                      disabled={savingStatus}
                    >
                      {savingStatus ? (
                        <ActivityIndicator size="small" color="#FFFFFF" />
                      ) : (
                        <Check size={16} color="#FFFFFF" />
                      )}
                      <Text style={styles.primaryText}>
                        {savingStatus ? 'Guardando…' : 'Confirmar'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              )}

              {!!statusError && (
                <Text accessibilityRole="alert" style={styles.errorText}>
                  {statusError}
                </Text>
              )}

              {!!statusSuccess && (
                <Text accessibilityLiveRegion="polite" style={styles.successText}>
                  {statusSuccess}
                </Text>
              )}
            </ScrollView>
          )
        )}
      </ModalBase>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    minHeight: 0,
    backgroundColor: Colors.background,
  },
  content: {
    flex: 1,
    minHeight: 0,
    width: '100%',
    alignSelf: 'center',
  },
  flex: {
    flex: 1,
    minWidth: 0,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 16,
  },
  title: {
    flex: 1,
    fontSize: 20,
    lineHeight: 26,
    fontWeight: '700',
    color: Colors.text,
    letterSpacing: -0.3,
  },
  titleCompact: {
    fontSize: 16,
    lineHeight: 22,
  },
  primaryButton: {
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 6,
    backgroundColor: Colors.primary,
  },
  primaryText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#FFFFFF',
    textAlign: 'center',
  },
  secondaryButton: {
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 6,
    backgroundColor: Colors.background,
  },
  secondaryText: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  iconButton: {
    width: 38,
    height: 38,
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 6,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.background,
  },
  selectorsRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 10,
  },
  selectorsStack: {
    flexDirection: 'column',
  },
  selector: {
    flexGrow: 1,
    flexBasis: 0,
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.background,
  },
  caption: {
    fontSize: 10,
    lineHeight: 14,
    color: Colors.textSecondary,
    marginBottom: 2,
  },
  selectorText: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
    color: Colors.text,
  },
  searchRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
  },
  searchBox: {
    flex: 1,
    minWidth: 0,
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 11,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 6,
    backgroundColor: Colors.background,
  },
  input: {
    flex: 1,
    minWidth: 0,
    minHeight: 36,
    paddingVertical: 8,
    paddingHorizontal: 0,
    fontSize: 13,
    color: Colors.text,
  },
  clearButton: {
    width: 30,
    height: 36,
    justifyContent: 'center',
    alignItems: 'center',
  },
  refreshButton: {
    width: 38,
    height: 38,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 6,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.background,
  },
  listHeading: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 10,
    marginBottom: 12,
  },
  headingLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.text,
  },
  count: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.primary,
    paddingHorizontal: 7,
    paddingVertical: 2,
    backgroundColor: Colors.accentMuted,
    borderRadius: 4,
  },
  filtersScroll: {
    flexGrow: 1,
    flexShrink: 1,
  },
  filtersContent: {
    flexGrow: 1,
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 6,
  },
  filterChip: {
    minHeight: 30,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
  },
  filterActive: {
    borderColor: Colors.primary,
    backgroundColor: Colors.accentMuted,
  },
  filterText: {
    fontSize: 11,
    color: Colors.textSecondary,
  },
  listRegion: {
    flex: 1,
    minHeight: 0,
  },
  list: {
    flex: 1,
  },
  listContent: {
    paddingBottom: 16,
  },
  emptyList: {
    flexGrow: 1,
  },
  gridRow: {
    gap: 10,
    alignItems: 'stretch',
  },
  separator: {
    height: 10,
  },
  lotCard: {
    padding: 12,
    borderWidth: 1,
    borderRadius: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 2,
    elevation: 1,
  },
  cardHeading: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  cardTitleWrap: {
    flex: 1,
    minWidth: 0,
  },
  lotTitle: {
    fontSize: 14.5,
    lineHeight: 20,
    fontWeight: '700',
    color: Colors.text,
  },
  cardBlock: {
    fontSize: 11.5,
    lineHeight: 16,
    color: Colors.textSecondary,
    marginTop: 1,
  },
  cardMetricsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
    paddingVertical: 6,
    paddingHorizontal: 8,
    backgroundColor: 'rgba(248, 250, 252, 0.85)',
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(226, 232, 240, 0.85)',
  },
  cardMetricCol: {
    minWidth: 0,
  },
  cardMetricLabel: {
    fontSize: 9.5,
    fontWeight: '600',
    color: '#64748B',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  cardAreaValue: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.text,
    marginTop: 1,
  },
  cardPriceValue: {
    fontSize: 13,
    fontWeight: '700',
    color: '#065F46',
    marginTop: 1,
  },
  cardArea: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 10,
  },
  cardPrice: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '600',
    color: Colors.text,
    marginTop: 2,
  },
  cardStatus: {
    marginTop: 10,
    alignItems: 'flex-start',
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 1,
    gap: 5,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 4,
  },
  badgeText: {
    flexShrink: 1,
    fontSize: 10,
    lineHeight: 14,
    fontWeight: '600',
  },
  dot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    flexShrink: 0,
  },
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    padding: 24,
  },
  emptyTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.text,
    textAlign: 'center',
  },
  muted: {
    fontSize: 12,
    lineHeight: 18,
    color: Colors.textSecondary,
  },
  centerText: {
    textAlign: 'center',
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    backgroundColor: Colors.overlay,
  },
  modalBackdropMobile: {
    justifyContent: 'flex-end',
    padding: 0,
  },
  modalCard: {
    width: '100%',
    maxWidth: 440,
    maxHeight: '88%',
    backgroundColor: Colors.background,
    borderRadius: 8,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  modalCardMobile: {
    maxWidth: 600,
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 14,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  modalTitle: {
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '600',
    color: Colors.text,
    marginBottom: 2,
  },
  modalFooter: {
    padding: 12,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    backgroundColor: Colors.background,
  },
  modalSearch: {
    paddingHorizontal: 13,
    paddingTop: 10,
    paddingBottom: 8,
    minHeight: 56,
  },
  selectorList: {
    flexGrow: 0,
    flexShrink: 1,
    maxHeight: 380,
  },
  selectorListContent: {
    paddingHorizontal: 10,
    paddingBottom: 14,
  },
  option: {
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    marginVertical: 1,
    borderRadius: 6,
  },
  optionSelected: {
    backgroundColor: Colors.accentMuted,
  },
  optionText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
    color: Colors.text,
  },
  modalEmpty: {
    padding: 24,
    textAlign: 'center',
  },
  menuBody: {
    padding: 12,
  },
  menuAction: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 9,
    paddingVertical: 10,
    borderRadius: 6,
  },
  detailScroll: {
    flexGrow: 0,
    flexShrink: 1,
  },
  detailBody: {
    padding: 14,
  },
  detailSummary: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 10,
    marginBottom: 14,
  },
  detailPrice: {
    fontSize: 20,
    lineHeight: 26,
    fontWeight: '700',
    color: Colors.text,
  },
  detailsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    padding: 12,
    borderRadius: 6,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  detailCell: {
    flexBasis: '45%',
    flexGrow: 1,
    minWidth: 100,
  },
  detailValue: {
    fontSize: 12,
    lineHeight: 18,
    fontWeight: '600',
    color: Colors.text,
  },
  detailSection: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.text,
    marginTop: 14,
    marginBottom: 8,
  },
  servicesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },
  service: {
    flexBasis: '46%',
    flexGrow: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 8,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
  },
  serviceActive: {
    backgroundColor: Colors.accentMuted,
    borderColor: Colors.border,
  },
  serviceName: {
    fontSize: 11,
    lineHeight: 16,
    fontWeight: '600',
    color: Colors.text,
  },
  serviceStatus: {
    fontSize: 10,
    lineHeight: 14,
    color: Colors.textSecondary,
  },
  detailFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  lotOptions: {
    marginTop: 12,
    padding: 5,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
  },
  confirmBox: {
    marginTop: 12,
    padding: 12,
    backgroundColor: Colors.surface,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  confirmTitle: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
    color: Colors.text,
    marginBottom: 4,
  },
  confirmActions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
  },
  errorText: {
    fontSize: 12,
    lineHeight: 18,
    color: Colors.error,
    marginTop: 10,
  },
  successText: {
    fontSize: 12,
    lineHeight: 18,
    color: Colors.primary,
    marginTop: 10,
  },
  disabled: {
    opacity: 0.45,
  },
  editLotScroll: {
    padding: 14,
  },
  editLotGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  editLotField: {
    width: '100%',
    gap: 5,
  },
  editLotFieldHalf: {
    flexBasis: '47%',
    flexGrow: 1,
    gap: 5,
  },
  editLotFieldFull: {
    width: '100%',
    gap: 6,
    marginTop: 4,
  },
  editLotLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.text,
  },
  editLotInput: {
    minHeight: 38,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 7,
    fontSize: 13,
    color: Colors.text,
    backgroundColor: Colors.surface,
  },
  blockChipsScroll: {
    gap: 6,
    paddingVertical: 2,
  },
  blockChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    marginRight: 6,
  },
  blockChipActive: {
    backgroundColor: Colors.accentMuted,
    borderColor: Colors.primary,
  },
  blockChipText: {
    fontSize: 12,
    color: Colors.textSecondary,
  },
  blockChipTextActive: {
    fontWeight: '600',
    color: Colors.primary,
  },
  statusChipsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  statusChipSelect: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
  },
  statusChipSelectText: {
    fontSize: 11,
    color: Colors.textSecondary,
  },
  servicesToggleGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  serviceToggleItem: {
    flexBasis: '47%',
    flexGrow: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 8,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
  },
  serviceToggleItemActive: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
  },
  serviceToggleLabel: {
    flex: 1,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  serviceToggleLabelActive: {
    fontWeight: '600',
    color: '#065F46',
  },
  serviceCheckbox: {
    width: 18,
    height: 18,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.background,
  },
  serviceCheckboxActive: {
    backgroundColor: '#047857',
    borderColor: '#047857',
  },
  lotErrorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
    padding: 10,
    borderRadius: 6,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  lotErrorBannerText: {
    fontSize: 12,
    color: '#DC2626',
    flex: 1,
  },
  lotCardActionsRow: {
    flexDirection: 'row',
    flexWrap: 'nowrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 4,
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0,0,0,0.06)',
    width: '100%',
  },
  lotCardActionBtn: {
    flex: 1,
    minWidth: 0,
    height: 28,
    flexDirection: 'row',
    flexWrap: 'nowrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    paddingVertical: 4,
    paddingHorizontal: 2,
    borderRadius: 6,
    borderWidth: 1,
    overflow: 'hidden',
  },
  actionIcon: {
    flexShrink: 0,
  },
  lotCardActionBtnView: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
  },
  lotCardActionBtnEdit: {
    backgroundColor: '#EFF6FF',
    borderColor: '#BFDBFE',
  },
  lotCardActionBtnDelete: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
  },
  lotCardActionText: {
    fontSize: 10.5,
    fontWeight: '600',
    flexShrink: 0,
  },
  lotCardDeleting: {
    padding: 10,
    gap: 6,
  },
  lotDeleteHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  lotDeleteTitle: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#DC2626',
  },
  lotDeleteSubtitle: {
    fontSize: 11,
    color: '#64748B',
    lineHeight: 14,
  },
  lotDeleteError: {
    fontSize: 11,
    color: '#DC2626',
  },
  lotDeleteButtons: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 4,
  },
  lotDeleteCancelBtn: {
    flex: 1,
    minHeight: 28,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 5,
    backgroundColor: '#F1F5F9',
  },
  lotDeleteCancelText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#475569',
  },
  lotDeleteConfirmBtn: {
    flex: 1,
    minHeight: 28,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 5,
    backgroundColor: '#DC2626',
  },
  lotDeleteConfirmText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  modalQuickEditBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 5,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    marginTop: 4,
  },
  modalQuickEditBtnText: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.primary,
  },
  detailSummaryRight: {
    alignItems: 'flex-end',
    gap: 4,
  },
});