import AppModal from '../components/ui/AppModal';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { Layout, useResponsive } from '../constants/Layout';
import {
  Building2,
  Check,
  ChevronDown,
  ChevronUp,
  Layers,
  MoreVertical,
  Plus,
  RotateCcw,
  Save,
  Search,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react-native';
import CustomModal, { ModalDetailItem } from '../components/CustomModal';
import { Colors } from '../constants/Colors';
import { api } from '../services/api';
import { emitirTresPitidos } from '../services/soundService';
import { useTranslation } from 'react-i18next';
import { useTheme, getTemaActual, TEMAS_DISPONIBLES, onCambioTema } from '../services/themeService';
import { useMarcoPaginaContext } from '../components/ui/MarcoPagina';

export interface RegistroManzanaScreenProps {
  onBack?: () => void;
  onNavigate?: (screenName: string, params?: any) => void;
  routeParams?: any;
}

const obtenerTokensActuales = () => {
  const id = getTemaActual();
  return (TEMAS_DISPONIBLES[id] || TEMAS_DISPONIBLES.ecologico).tokens;
};

type Mode = 'rango' | 'individual';
type AlertType = 'success' | 'error' | 'info';

interface Project {
  id: string;
  title: string;
}

interface BlockDraft {
  id: number;
  name: string;
  lotsCount?: string;
}

interface AlertState {
  visible: boolean;
  title: string;
  message: string;
  type: AlertType;
  details?: ModalDetailItem[];
  question?: string;
  showCancel: boolean;
  confirmText: string;
  cancelText: string;
  onConfirm?: () => void;
  onClose?: () => void;
}

const MAX_RANGE = 150;

function lettersToIndex(value: string): number {
  const clean = value.trim().toUpperCase();
  if (!/^[A-Z]{1,3}$/.test(clean)) return 0;

  return [...clean].reduce(
    (result, letter) => result * 26 + letter.charCodeAt(0) - 64,
    0,
  );
}

function indexToLetters(value: number): string {
  let result = '';
  let remaining = value;

  while (remaining > 0) {
    const remainder = (remaining - 1) % 26;
    result = String.fromCharCode(65 + remainder) + result;
    remaining = Math.floor((remaining - 1) / 26);
  }

  return result;
}

function generateSequence(from: string, to: string): string[] {
  const start = lettersToIndex(from);
  const end = lettersToIndex(to);

  if (!start || !end || start > end || end - start + 1 > MAX_RANGE) {
    return [];
  }

  return Array.from(
    { length: end - start + 1 },
    (_, index) => indexToLetters(start + index),
  );
}

function parseLots(value: string): number | null {
  const clean = value.trim();
  if (!/^\d+$/.test(clean)) return null;

  const parsed = Number(clean);
  return Number.isSafeInteger(parsed) && parsed >= 0 ? parsed : null;
}

function normalizeName(value: string): string {
  return value.trim().toLocaleLowerCase();
}

function normalizeSearch(value: string): string {
  return value
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase();
}

interface FieldProps {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  helper?: string;
  numeric?: boolean;
  uppercase?: boolean;
  disabled?: boolean;
  maxLength?: number;
}

function Field({
  label,
  value,
  onChangeText,
  placeholder,
  helper,
  numeric = false,
  uppercase = false,
  disabled = false,
  maxLength,
}: FieldProps) {
  const [focused, setFocused] = useState(false);

  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>

      <TextInput
        accessibilityLabel={label}
        editable={!disabled}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#94A3B8"
        keyboardType={numeric ? 'number-pad' : 'default'}
        autoCapitalize={uppercase ? 'characters' : 'sentences'}
        autoCorrect={false}
        maxLength={maxLength}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={[
          styles.input,
          focused && styles.inputFocused,
          disabled && styles.disabled,
        ]}
      />

      {!!helper && <Text style={styles.helper}>{helper}</Text>}
    </View>
  );
}

function SmallModal({
  visible,
  title,
  subtitle,
  onClose,
  children,
}: {
  visible: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const { isMobile } = useResponsive();
  const compact = isMobile;

  return (
    <AppModal legacyContent
      visible={visible}
      transparent
      animationType={compact ? 'slide' : 'fade'}
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View
        style={[
          styles.modalBackdrop,
          compact && styles.modalBackdropCompact,
        ]}
      >
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Cerrar ventana"
        />

        <View
          style={[
            styles.modalCard,
            compact && styles.modalCardCompact,
          ]}
        >
          <View style={styles.modalHeader}>
            <View style={styles.flex}>
              <Text style={styles.modalTitle}>{title}</Text>
              {!!subtitle && <Text style={styles.helper}>{subtitle}</Text>}
            </View>

            <TouchableOpacity
              style={styles.closeButton}
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Cerrar"
            >
              <X size={18} color="#64748B" />
            </TouchableOpacity>
          </View>

          {children}
        </View>
      </View>
    </AppModal>
  );
}

export default function RegistroManzanaScreen({
  onBack,
  routeParams,
}: RegistroManzanaScreenProps) {
  const { t } = useTranslation();
  const { width, isMobile } = useResponsive();
  const { fontScale } = useWindowDimensions();
  const { theme } = useTheme();
  const tokens = theme.tokens;
  const { estiloScrollContenido } = useMarcoPaginaContext();
  const styles = useMemo(() => crearEstilos(tokens), [tokens]);

  const [availableWidth, setAvailableWidth] = useState(width);
  const [workspaceHeight, setWorkspaceHeight] = useState(0);

  const effectiveWidth = availableWidth / Math.max(fontScale, 1);
  const wide = effectiveWidth >= 960;
  const compact = effectiveWidth < Layout.breakpoints.tabletMin;

  const requestedProject = String(
    routeParams?.projectId ?? routeParams?.proyectoId ?? '',
  );

  const [projects, setProjects] = useState<Project[]>([]);
  const [projectId, setProjectId] = useState(requestedProject);
  const [loadingProjects, setLoadingProjects] = useState(true);
  const [projectsError, setProjectsError] = useState('');
  const [reloadProjects, setReloadProjects] = useState(0);

  const [projectModal, setProjectModal] = useState(false);
  const [projectSearch, setProjectSearch] = useState('');
  const [listMenu, setListMenu] = useState(false);
  const [rowMenuId, setRowMenuId] = useState<number | null>(null);
  const [settingsExpanded, setSettingsExpanded] = useState(true);

  const [modo, setModo] = useState<Mode>('rango');
  const [name, setName] = useState('');
  const [lotsCount, setLotsCount] = useState('40');

  const [prefijo, setPrefijo] = useState('Manzana ');
  const [desdeLetra, setDesdeLetra] = useState('A');
  const [hastaLetra, setHastaLetra] = useState('Z');
  const [rangoLotsCount, setRangoLotsCount] = useState('40');

  const nextId = useRef(27);
  const [drafts, setDrafts] = useState<BlockDraft[]>(() =>
    generateSequence('A', 'Z').map((letter, index) => ({
      id: index + 1,
      name: `Manzana ${letter}`,
      lotsCount: '40',
    })),
  );

  const savingRef = useRef(false);
  const mountedRef = useRef(true);
  const [isSaving, setIsSaving] = useState(false);
  const [saveProgress, setSaveProgress] = useState('');
  const [progressCount, setProgressCount] = useState(0);
  const [progressTotal, setProgressTotal] = useState(0);

  const [alert, setAlert] = useState<AlertState>({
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

  useEffect(() => {
    let active = true;

    async function loadProjects() {
      setLoadingProjects(true);
      setProjectsError('');

      try {
        const response = await api.getProyectos();
        if (!active) return;

        if (!response?.success || !Array.isArray(response.data)) {
          throw new Error('No se pudieron cargar los proyectos.');
        }

        const list: Project[] = response.data
          .map((item: any) => ({
            id: String(item.id),
            title: String(
              item.titulo || item.title || 'Proyecto sin título',
            ),
          }))
          .sort((a: Project, b: Project) =>
            a.title.localeCompare(b.title, 'es', {
              numeric: true,
              sensitivity: 'base',
            }),
          );

        setProjects(list);
        setProjectId((previous) => {
          if (requestedProject) {
            return list.some((item) => item.id === requestedProject)
              ? requestedProject
              : '';
          }

          return list.some((item) => item.id === previous)
            ? previous
            : list[0]?.id || '';
        });
      } catch {
        if (!active) return;

        setProjects([]);
        setProjectId('');
        setProjectsError(
          'No se pudieron cargar los proyectos. Intente nuevamente.',
        );
      } finally {
        if (active) setLoadingProjects(false);
      }
    }

    void loadProjects();

    return () => {
      active = false;
    };
  }, [requestedProject, reloadProjects]);

  const project = projects.find((item) => item.id === projectId);
  const rowMenuDraft = drafts.find((item) => item.id === rowMenuId);

  const filteredProjects = useMemo(() => {
    const query = normalizeSearch(projectSearch);
    return projects.filter((item) =>
      normalizeSearch(item.title).includes(query),
    );
  }, [projects, projectSearch]);

  const activeDrafts = useMemo(
    () =>
      drafts
        .map((item) => ({ ...item, name: item.name.trim() }))
        .filter((item) => item.name.length > 0),
    [drafts],
  );

  const nameCounts = useMemo(() => {
    const counts = new Map<string, number>();

    activeDrafts.forEach((item) => {
      const key = normalizeName(item.name);
      counts.set(key, (counts.get(key) || 0) + 1);
    });

    return counts;
  }, [activeDrafts]);

  const totalLots = useMemo(() => {
    if (modo === 'individual') {
      const singleCount = parseLots(lotsCount);
      return singleCount !== null ? singleCount : null;
    }
    let sum = 0;
    for (const draft of activeDrafts) {
      const c = parseLots(draft.lotsCount ?? rangoLotsCount);
      if (c === null) return null;
      sum += c;
    }
    return sum;
  }, [modo, lotsCount, activeDrafts, rangoLotsCount]);

  const draftCount = useMemo(() => {
    return modo === 'individual'
      ? (name.trim().length > 0 ? 1 : 0)
      : activeDrafts.length;
  }, [modo, name, activeDrafts]);

  const lotsValue = useMemo(() => {
    return modo === 'individual' ? parseLots(lotsCount) : parseLots(rangoLotsCount);
  }, [modo, lotsCount, rangoLotsCount]);

  const rangeSequence = useMemo(
    () => generateSequence(desdeLetra, hastaLetra),
    [desdeLetra, hastaLetra],
  );

  const showAlert = (
    title: string,
    message: string,
    type: AlertType = 'error',
    extra: Partial<AlertState> = {},
  ) => {
    if (!mountedRef.current) return;

    setAlert({
      visible: true,
      title,
      message,
      type,
      showCancel: false,
      confirmText: 'ENTENDIDO',
      cancelText: 'CANCELAR',
      ...extra,
    });
  };

  const replaceDrafts = (sequence: string[]) => {
    if (savingRef.current) return;

    setDrafts(
      sequence.map((letter) => ({
        id: nextId.current++,
        name: `${prefijo}${letter}`.trim(),
        lotsCount: rangoLotsCount,
      })),
    );
  };

  const confirmReplacement = (action: () => void) => {
    if (savingRef.current) return;

    if (!drafts.length) {
      action();
      return;
    }

    showAlert(
      'Reemplazar la lista',
      'Se reemplazarán los nombres actuales y sus cambios manuales. Los registros guardados no se modificarán.',
      'info',
      {
        showCancel: true,
        confirmText: 'REEMPLAZAR',
        onConfirm: action,
      },
    );
  };

  const handleGenerate = () => {
    if (savingRef.current) return;

    const start = lettersToIndex(desdeLetra);
    const end = lettersToIndex(hastaLetra);

    if (!start || !end || start > end) {
      showAlert(
        'Revise el rango',
        'Use letras de A a Z, con un máximo de tres caracteres. El final debe ser igual o posterior al inicio. Ejemplos: A a Z o AA a AZ.',
      );
      return;
    }

    if (end - start + 1 > MAX_RANGE) {
      showAlert(
        'Rango demasiado amplio',
        `Puede generar hasta ${MAX_RANGE} manzanas por rango.`,
      );
      return;
    }

    confirmReplacement(() =>
      replaceDrafts(generateSequence(desdeLetra, hastaLetra)),
    );
  };

  const applyPreset = (
    from: string,
    to: string,
    confirm = true,
  ) => {
    if (savingRef.current) return;

    const apply = () => {
      if (savingRef.current) return;
      setDesdeLetra(from);
      setHastaLetra(to);
      replaceDrafts(generateSequence(from, to));
    };

    if (confirm) confirmReplacement(apply);
    else apply();
  };

  const addDraft = () => {
    if (savingRef.current) return;

    const existing = new Set(
      drafts.map((item) => normalizeName(item.name)),
    );

    let index = lettersToIndex(desdeLetra) || 1;
    let candidate = `${prefijo}${indexToLetters(index)}`.trim();

    while (existing.has(normalizeName(candidate))) {
      index += 1;
      candidate = `${prefijo}${indexToLetters(index)}`.trim();
    }

    setDrafts((previous) => [
      ...previous,
      { id: nextId.current++, name: candidate, lotsCount: rangoLotsCount },
    ]);
  };

  const clearDrafts = () => {
    if (savingRef.current) return;
    setListMenu(false);

    showAlert(
      'Limpiar la lista',
      'Se quitarán los nombres pendientes. Los registros guardados no se eliminarán.',
      'info',
      {
        showCancel: true,
        confirmText: 'LIMPIAR LISTA',
        onConfirm: () => {
          if (!savingRef.current) setDrafts([]);
        },
      },
    );
  };

  const removeDraft = () => {
    if (savingRef.current || rowMenuId === null) return;

    const id = rowMenuId;
    setRowMenuId(null);
    setDrafts((previous) => previous.filter((item) => item.id !== id));
  };

  const handleSave = async () => {
    if (savingRef.current) return;

    if (!project) {
      showAlert(
        'Seleccione un proyecto',
        'Seleccione un proyecto disponible antes de guardar.',
      );
      return;
    }

    const savingMode = modo;
    const targetProject = { ...project };

    const pending: BlockDraft[] =
      savingMode === 'individual'
        ? [{ id: -1, name: name.trim() }]
        : activeDrafts.map((item) => ({ ...item }));

    if (!pending.length || !pending[0].name) {
      showAlert(
        'Ingrese una manzana',
        savingMode === 'individual'
          ? 'Escriba el nombre de la manzana.'
          : 'Genere una lista o agregue una manzana.',
      );
      return;
    }

    if (
      savingMode === 'rango' &&
      activeDrafts.length !== drafts.length
    ) {
      showAlert(
        'Hay nombres vacíos',
        'Complete o quite los campos vacíos antes de guardar.',
      );
      return;
    }

    const uniqueNames = new Set<string>();

    for (const item of pending) {
      const normalized = normalizeName(item.name);

      if (uniqueNames.has(normalized)) {
        showAlert(
          'Nombre repetido',
          `"${item.name}" aparece más de una vez. Corrija el nombre antes de guardar.`,
        );
        return;
      }

      uniqueNames.add(normalized);
    }

    let totalLotesCalculado = 0;
    if (savingMode === 'individual') {
      const singleCount = parseLots(lotsCount);
      if (singleCount === null) {
        showAlert(
          'Revise la cantidad de lotes',
          'Ingrese un número entero igual o mayor que cero, sin letras ni decimales.',
        );
        return;
      }
      totalLotesCalculado = singleCount;
    } else {
      for (const item of pending) {
        const itemLotsStr = item.lotsCount !== undefined ? item.lotsCount : rangoLotsCount;
        const c = parseLots(itemLotsStr);
        if (c === null) {
          showAlert(
            'Revise la cantidad de lotes',
            `La manzana "${item.name}" tiene una cantidad de lotes no válida. Ingrese un número entero igual o mayor que cero.`,
          );
          return;
        }
        totalLotesCalculado += c;
      }
    }

    if (!Number.isSafeInteger(totalLotesCalculado)) {
      showAlert(
        'Cantidad demasiado grande',
        'Reduzca la cantidad de lotes para obtener un total válido.',
      );
      return;
    }

    const savedIds = new Set<number>();
    let currentName = '';
    let uncertainResponse = false;

    savingRef.current = true;
    setIsSaving(true);
    setProgressCount(0);
    setProgressTotal(pending.length);
    setProjectModal(false);
    setListMenu(false);
    setRowMenuId(null);

    try {
      for (let index = 0; index < pending.length; index += 1) {
        const item = pending[index];
        currentName = item.name;

        if (mountedRef.current) {
          setSaveProgress(
            `Guardando ${index + 1} de ${pending.length}: ${item.name}`,
          );
        }

        uncertainResponse = true;

        const lotsForThisDraft = savingMode === 'individual'
          ? (parseLots(lotsCount) ?? 0)
          : (parseLots(item.lotsCount !== undefined ? item.lotsCount : rangoLotsCount) ?? 0);

        const response = await api.crearManzana({
          proyectoId: targetProject.id,
          nombre: item.name,
          totalLotes: lotsForThisDraft,
        });

        if (!response?.success) {
          uncertainResponse = response?.success !== false;
          throw new Error('Registro no confirmado');
        }

        uncertainResponse = false;
        savedIds.add(item.id);

        if (mountedRef.current) {
          setProgressCount(savedIds.size);
        }
      }

      if (!mountedRef.current) return;

      if (savingMode === 'rango') {
        setDrafts((previous) =>
          previous.filter((item) => !savedIds.has(item.id)),
        );
      } else {
        setName('');
      }

      const details: ModalDetailItem[] = [
        { label: 'Proyecto', value: targetProject.title },
        {
          label: 'Manzanas registradas',
          value: String(savedIds.size),
        },
        {
          label: savingMode === 'individual' ? 'Lotes' : 'Total de lotes',
          value: String(totalLotesCalculado),
        },
      ];

      if (savingMode === 'individual') {
        details.push({
          label: 'Manzana',
          value: pending[0].name,
        });
      } else {
        details.push(
          { label: 'Primera manzana', value: pending[0].name },
          {
            label: 'Última manzana',
            value: pending[pending.length - 1].name,
          },
        );
      }

      emitirTresPitidos();

      showAlert(
        pending.length === 1
          ? 'Manzana registrada'
          : 'Manzanas registradas',
        pending.length === 1
          ? 'El registro se guardó correctamente.'
          : `Se confirmaron ${savedIds.size} registros correctamente.`,
        'success',
        {
          details,
          question: '¿Desea preparar un nuevo registro?',
          showCancel: true,
          confirmText: 'NUEVO REGISTRO',
          cancelText: onBack ? 'SALIR' : 'CERRAR',
          onConfirm: () => {
            if (savingMode === 'individual') {
              setName('');
              setLotsCount('40');
            } else {
              applyPreset('AA', 'AZ', false);
            }
          },
          onClose: onBack,
        },
      );
    } catch {
      if (!mountedRef.current) return;

      if (savingMode === 'rango' && savedIds.size > 0) {
        setDrafts((previous) =>
          previous.filter((item) => !savedIds.has(item.id)),
        );
      }

      const savedMessage =
        savedIds.size > 0
          ? `Se confirmaron ${savedIds.size} de ${pending.length} registros. Los confirmados se retiraron de la lista. `
          : 'No se confirmó ningún registro de esta operación. ';

      showAlert(
        savedIds.size > 0
          ? 'Guardado incompleto'
          : 'No se completó el guardado',
        `${savedMessage}No se pudo confirmar "${currentName}". ${uncertainResponse
          ? 'La respuesta no permite saber si llegó a guardarse. Verifique ese nombre en el proyecto antes de volver a intentarlo para evitar duplicados.'
          : 'Revise si ese nombre ya existe en el proyecto antes de volver a intentarlo.'
        }`,
      );
    } finally {
      savingRef.current = false;

      if (mountedRef.current) {
        setIsSaving(false);
        setSaveProgress('');
        setProgressCount(0);
        setProgressTotal(0);
      }
    }
  };

  const saveDisabled =
    isSaving ||
    loadingProjects ||
    !project ||
    draftCount === 0;

  const saveLabel =
    modo === 'individual'
      ? 'Guardar manzana'
      : `Guardar ${draftCount}`;

  const settingsMaxHeight =
    !wide && modo === 'rango'
      ? Math.max(135, Math.min(310, workspaceHeight * 0.48))
      : undefined;

  const configuration = (
    <>
      {modo === 'rango' ? (
        <>
          <Field
            label="Prefijo del nombre"
            value={prefijo}
            onChangeText={setPrefijo}
            placeholder="Manzana "
            disabled={isSaving}
          />

          <View style={styles.fieldRow}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Field
                label="Desde"
                value={desdeLetra}
                onChangeText={(value) => setDesdeLetra(value.toUpperCase())}
                placeholder="A"
                uppercase
                maxLength={3}
                disabled={isSaving}
              />
            </View>

            <View style={{ flex: 1, minWidth: 0 }}>
              <Field
                label="Hasta"
                value={hastaLetra}
                onChangeText={(value) => setHastaLetra(value.toUpperCase())}
                placeholder="Z"
                uppercase
                maxLength={3}
                disabled={isSaving}
              />
            </View>

            <View style={{ flex: 1.25, minWidth: 0 }}>
              <Field
                label="Lotes por mz."
                value={rangoLotsCount}
                onChangeText={(value) => {
                  setRangoLotsCount(value);
                  setDrafts((previous) =>
                    previous.map((draft) => ({
                      ...draft,
                      lotsCount: value,
                    })),
                  );
                }}
                placeholder="40"
                numeric
                disabled={isSaving}
              />
            </View>
          </View>

          <View style={styles.presets}>
            <Text style={styles.presetLabel}>Rangos rápidos</Text>

            {[
              ['A', 'Z'],
              ['AA', 'AZ'],
            ].map(([from, to]) => (
              <TouchableOpacity
                key={`${from}-${to}`}
                style={styles.presetButton}
                disabled={isSaving}
                onPress={() => applyPreset(from, to)}
                accessibilityRole="button"
                accessibilityLabel={`Generar de ${from} a ${to}`}
              >
                <Text style={styles.presetText}>
                  {from}–{to}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <TouchableOpacity
            style={[styles.generateButton, isSaving && styles.disabled]}
            onPress={handleGenerate}
            disabled={isSaving}
            accessibilityRole="button"
          >
            <RotateCcw size={15} color={Colors.primary} />
            <Text style={styles.generateText}>
              Generar lista
              {rangeSequence.length ? ` · ${rangeSequence.length}` : ''}
            </Text>
          </TouchableOpacity>

          <Text style={styles.helper}>
            Hasta {MAX_RANGE} manzanas por rango. Puede editar los nombres
            antes de guardar.
          </Text>
        </>
      ) : (
        <>
          <Field
            label="Nombre de la manzana"
            value={name}
            onChangeText={setName}
            placeholder="Ej. Manzana A"
            disabled={isSaving}
          />

          <Field
            label="Cantidad de lotes"
            value={lotsCount}
            onChangeText={setLotsCount}
            placeholder="40"
            numeric
            disabled={isSaving}
          />

          <Text style={styles.helper}>
            La manzana se registrará en el proyecto seleccionado.
          </Text>
        </>
      )}
    </>
  );

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <CustomModal
        visible={alert.visible}
        title={alert.title}
        message={alert.message}
        details={alert.details}
        question={alert.question}
        type={alert.type}
        showCancel={alert.showCancel}
        confirmText={alert.confirmText}
        cancelText={alert.cancelText}
        onConfirm={() => {
          const callback = alert.onConfirm;
          setAlert((previous) => ({ ...previous, visible: false }));
          callback?.();
        }}
        onClose={() => {
          const callback = alert.onClose;
          setAlert((previous) => ({ ...previous, visible: false }));
          callback?.();
        }}
      />

      <View
        style={[
          styles.page,
          { paddingHorizontal: isMobile ? 12 : 20 },
        ]}
        onLayout={({ nativeEvent }) => {
          const nextWidth = nativeEvent.layout.width;

          setAvailableWidth((previous) =>
            previous === nextWidth ? previous : nextWidth,
          );
        }}
      >
        <View style={styles.header}>
          <View style={styles.flex}>
            <Text style={[styles.title, compact && styles.titleCompact]}>
              {t('registroManzana.title', 'Registro de manzanas')}
            </Text>
          </View>

          <View style={styles.modeTabs} accessibilityRole="tablist">
            {([
              ['rango', 'Por rango'],
              ['individual', 'Individual'],
            ] as const).map(([value, label]) => (
              <TouchableOpacity
                key={value}
                style={[
                  styles.modeTab,
                  modo === value && styles.modeTabActive,
                ]}
                disabled={isSaving}
                onPress={() => {
                  setModo(value);
                  setSettingsExpanded(true);
                }}
                accessibilityRole="tab"
                accessibilityState={{
                  selected: modo === value,
                  disabled: isSaving,
                }}
              >
                <Text
                  style={[
                    styles.modeText,
                    modo === value && styles.modeTextActive,
                  ]}
                >
                  {label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View style={styles.projectRow}>
          <TouchableOpacity
            style={[
              styles.projectSelector,
              isSaving && styles.disabled,
            ]}
            onPress={() => {
              setProjectSearch('');
              setProjectModal(true);
            }}
            disabled={isSaving || loadingProjects}
            accessibilityRole="button"
            accessibilityLabel={`Seleccionar proyecto. ${project?.title || 'Sin seleccionar'
              }`}
          >
            <View style={styles.projectIcon}>
              <Building2 size={17} color={Colors.primary} />
            </View>

            <View style={styles.flex}>
              <Text style={styles.caption}>Proyecto</Text>
              <Text style={styles.projectName} numberOfLines={1}>
                {loadingProjects
                  ? 'Cargando proyectos…'
                  : project?.title || 'Seleccionar proyecto'}
              </Text>
            </View>

            {loadingProjects ? (
              <ActivityIndicator size="small" color={Colors.primary} />
            ) : (
              <ChevronDown size={16} color="#94A3B8" />
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.refreshButton}
            onPress={() => setReloadProjects((value) => value + 1)}
            disabled={isSaving || loadingProjects}
            accessibilityRole="button"
            accessibilityLabel="Actualizar proyectos"
          >
            <RotateCcw size={16} color="#64748B" />
          </TouchableOpacity>
        </View>

        {!!projectsError && (
          <Text accessibilityRole="alert" style={styles.projectError}>
            {projectsError}
          </Text>
        )}

        {!loadingProjects && !projectsError && !projects.length && (
          <Text style={styles.projectError}>
            No hay proyectos disponibles. Registre un proyecto antes de
            agregar manzanas.
          </Text>
        )}

        <View
          style={[
            styles.workspace,
            wide && modo === 'rango' && styles.workspaceWide,
          ]}
          onLayout={({ nativeEvent }) => {
            const nextHeight = nativeEvent.layout.height;

            setWorkspaceHeight((previous) =>
              previous === nextHeight ? previous : nextHeight,
            );
          }}
        >
          <View
            style={[
              styles.settingsPanel,
              wide && modo === 'rango' && styles.settingsPanelWide,
              modo === 'individual' && styles.individualPanel,
            ]}
          >
            <TouchableOpacity
              style={styles.settingsHeader}
              onPress={() => {
                if (!wide && modo === 'rango') {
                  setSettingsExpanded((previous) => !previous);
                }
              }}
              disabled={wide || modo === 'individual'}
              accessibilityRole="button"
              accessibilityLabel="Configuración del registro"
              accessibilityState={{
                expanded: wide || settingsExpanded || modo === 'individual',
              }}
            >
              <SlidersHorizontal size={16} color="#64748B" />
              <Text style={styles.sectionTitle}>
                {modo === 'rango' ? 'Configurar rango' : 'Datos de la manzana'}
              </Text>

              {!wide && modo === 'rango' && (
                settingsExpanded ? (
                  <ChevronUp size={16} color="#94A3B8" />
                ) : (
                  <ChevronDown size={16} color="#94A3B8" />
                )
              )}
            </TouchableOpacity>

            {(wide || settingsExpanded || modo === 'individual') && (
              <ScrollView
                style={[
                  styles.settingsScroll,
                  settingsMaxHeight !== undefined && {
                    maxHeight: settingsMaxHeight,
                  },
                ]}
                contentContainerStyle={styles.settingsBody}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator
                nestedScrollEnabled
              >
                {configuration}
              </ScrollView>
            )}
          </View>

          {modo === 'rango' && (
            <View style={styles.listPanel}>
              <View style={styles.listHeader}>
                <View style={styles.listHeading}>
                  <Text style={styles.sectionTitle}>Manzanas pendientes</Text>
                  <View style={styles.countBadge}>
                    <Text style={styles.countText}>{drafts.length}</Text>
                  </View>
                </View>

                <TouchableOpacity
                  style={styles.addButton}
                  onPress={addDraft}
                  disabled={isSaving}
                  accessibilityRole="button"
                  accessibilityLabel="Agregar manzana a la lista"
                >
                  <Plus size={16} color={Colors.primary} />
                  {!compact && (
                    <Text style={styles.addText}>Agregar</Text>
                  )}
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.moreButton}
                  onPress={() => setListMenu(true)}
                  disabled={isSaving}
                  accessibilityRole="button"
                  accessibilityLabel="Opciones de la lista"
                >
                  <MoreVertical size={18} color="#64748B" />
                </TouchableOpacity>
              </View>

              <View style={styles.tableHeader}>
                <Text style={styles.indexHeading}>N.º</Text>
                <Text style={[styles.tableHeading, styles.flex]}>
                  Nombre de la manzana
                </Text>
                {!compact && (
                  <Text style={styles.lotsHeading}>Lotes</Text>
                )}
                <View style={styles.actionSpacer} />
              </View>

              <FlatList
                data={drafts}
                keyExtractor={(item) => String(item.id)}
                style={styles.draftList}
                contentContainerStyle={[
                  styles.draftListContent,
                  !drafts.length && styles.emptyList,
                ]}
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode={
                  Platform.OS === 'ios' ? 'interactive' : 'on-drag'
                }
                showsVerticalScrollIndicator
                initialNumToRender={30}
                maxToRenderPerBatch={30}
                extraData={drafts}
                ListEmptyComponent={
                  <View style={styles.emptyState}>
                    <View style={styles.emptyIcon}>
                      <Layers size={25} color="#94A3B8" />
                    </View>

                    <Text style={styles.emptyTitle}>La lista está vacía</Text>
                    <Text style={styles.emptyText}>
                      Genere un rango o agregue una manzana.
                    </Text>

                    <TouchableOpacity
                      style={styles.secondaryButton}
                      onPress={addDraft}
                      disabled={isSaving}
                    >
                      <Plus size={15} color={Colors.primary} />
                      <Text style={styles.secondaryText}>Agregar manzana</Text>
                    </TouchableOpacity>
                  </View>
                }
                renderItem={({ item, index }) => {
                  const empty = !item.name.trim();
                  const duplicated =
                    !empty &&
                    (nameCounts.get(normalizeName(item.name)) || 0) > 1;
                  const itemLotsVal = item.lotsCount !== undefined ? item.lotsCount : rangoLotsCount;
                  const lotsValid = parseLots(itemLotsVal) !== null;

                  return (
                    <View
                      style={[
                        styles.draftRow,
                        index % 2 === 1 && styles.draftRowAlternate,
                      ]}
                    >
                      <Text style={styles.rowIndex}>
                        {String(index + 1).padStart(2, '0')}
                      </Text>

                      <View style={styles.draftNameCell}>
                        <TextInput
                          value={item.name}
                          editable={!isSaving}
                          autoCorrect={false}
                          placeholder="Nombre de manzana"
                          placeholderTextColor="#94A3B8"
                          accessibilityLabel={`Nombre de la manzana ${index + 1}`}
                          style={[
                            styles.draftInput,
                            (empty || duplicated) && styles.draftInputError,
                          ]}
                          onChangeText={(value) =>
                            setDrafts((previous) =>
                              previous.map((draft) =>
                                draft.id === item.id
                                  ? { ...draft, name: value }
                                  : draft,
                              ),
                            )
                          }
                        />

                        {(empty || duplicated) && (
                          <Text style={styles.rowError}>
                            {empty ? 'Complete el nombre' : 'Nombre repetido'}
                          </Text>
                        )}
                      </View>

                      {!compact && (
                        <View style={styles.draftLotsCell}>
                          <TextInput
                            value={itemLotsVal}
                            editable={!isSaving}
                            keyboardType="number-pad"
                            placeholder="0"
                            placeholderTextColor="#94A3B8"
                            maxLength={5}
                            accessibilityLabel={`Lotes de la manzana ${index + 1}`}
                            style={[
                              styles.draftLotsInput,
                              !lotsValid && styles.draftInputError,
                            ]}
                            onChangeText={(value) => {
                              const clean = value.replace(/[^0-9]/g, '');
                              setDrafts((previous) =>
                                previous.map((draft) =>
                                  draft.id === item.id
                                    ? { ...draft, lotsCount: clean }
                                    : draft,
                                ),
                              );
                            }}
                          />
                        </View>
                      )}

                      <TouchableOpacity
                        style={styles.rowMenuButton}
                        onPress={() => setRowMenuId(item.id)}
                        disabled={isSaving}
                        accessibilityRole="button"
                        accessibilityLabel={`Opciones de ${item.name || `manzana ${index + 1}`
                          }`}
                      >
                        <MoreVertical size={17} color="#94A3B8" />
                      </TouchableOpacity>
                    </View>
                  );
                }}
              />

              <View style={styles.listFooter}>
                <Text style={styles.listFooterText}>
                  {activeDrafts.length} con nombre
                  {' · '}
                  {drafts.length - activeDrafts.length} pendientes de completar
                </Text>
              </View>
            </View>
          )}
        </View>

        <View style={styles.saveBar}>
          <TouchableOpacity
            style={[
              styles.saveButton,
              saveDisabled && styles.disabled,
            ]}
            onPress={() => void handleSave()}
            disabled={saveDisabled}
            accessibilityRole="button"
            accessibilityState={{ disabled: saveDisabled, busy: isSaving }}
          >
            {isSaving ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Save size={16} color="#FFFFFF" />
            )}

            <Text style={styles.saveButtonText}>
              {isSaving ? 'Guardando…' : saveLabel}
            </Text>
          </TouchableOpacity>

          <View style={[styles.saveSummary, { marginLeft: 8 }]}>
            {isSaving ? (
              <View style={styles.progressRow} accessibilityLiveRegion="polite">
                <ActivityIndicator size="small" color={Colors.primary} />
                <View style={styles.flex}>
                  <Text style={styles.saveSummaryTitle}>
                    {saveProgress || 'Preparando el registro…'}
                  </Text>
                  <Text style={styles.saveSummarySub}>
                    {progressCount} de {progressTotal} confirmadas
                  </Text>
                </View>
              </View>
            ) : (
              <>
                <Text style={styles.saveSummaryTitle}>
                  {draftCount} {draftCount === 1 ? 'manzana' : 'manzanas'}
                  {modo === 'individual' ? ` · ${lotsValue === null ? '—' : lotsValue} lotes` : ''}
                </Text>

                <Text style={styles.saveSummarySub}>
                  Total previsto: {totalLots === null ? '—' : totalLots} lotes
                </Text>
              </>
            )}
          </View>
        </View>
      </View>

      <SmallModal
        visible={projectModal}
        title="Seleccionar proyecto"
        subtitle={`${projects.length} proyectos registrados`}
        onClose={() => setProjectModal(false)}
      >
        <View style={styles.modalSearch}>
          <View style={styles.searchBox}>
            <Search size={17} color="#94A3B8" />

            <TextInput
              style={styles.searchInput}
              value={projectSearch}
              onChangeText={setProjectSearch}
              placeholder="Buscar proyecto…"
              placeholderTextColor="#94A3B8"
              autoCapitalize="none"
              autoCorrect={false}
              accessibilityLabel="Buscar proyecto"
            />

            {!!projectSearch && (
              <TouchableOpacity
                style={styles.clearSearch}
                onPress={() => setProjectSearch('')}
                accessibilityLabel="Limpiar búsqueda"
              >
                <X size={15} color="#64748B" />
              </TouchableOpacity>
            )}
          </View>
        </View>

        <FlatList
          data={filteredProjects}
          keyExtractor={(item) => item.id}
          style={styles.projectList}
          contentContainerStyle={styles.projectListContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator
          ListEmptyComponent={
            <Text style={styles.modalEmpty}>
              No se encontraron proyectos.
            </Text>
          }
          renderItem={({ item }) => {
            const selected = item.id === projectId;

            return (
              <TouchableOpacity
                style={[
                  styles.projectOption,
                  selected && styles.projectOptionActive,
                ]}
                onPress={() => {
                  if (savingRef.current) return;
                  setProjectId(item.id);
                  setProjectModal(false);
                }}
                accessibilityRole="button"
                accessibilityState={{ selected }}
              >
                <Building2 size={17} color="#94A3B8" />
                <Text style={styles.optionText}>{item.title}</Text>
                {selected && <Check size={17} color={Colors.primary} />}
              </TouchableOpacity>
            );
          }}
        />
      </SmallModal>

      <SmallModal
        visible={listMenu}
        title="Opciones de la lista"
        onClose={() => setListMenu(false)}
      >
        <ScrollView contentContainerStyle={styles.menuBody}>
          <TouchableOpacity
            style={styles.menuAction}
            disabled={isSaving}
            onPress={() => {
              setListMenu(false);
              handleGenerate();
            }}
          >
            <RotateCcw size={17} color={Colors.primary} />
            <Text style={styles.optionText}>Regenerar el rango actual</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.menuAction,
              !drafts.length && styles.disabled,
            ]}
            disabled={isSaving || !drafts.length}
            onPress={clearDrafts}
          >
            <Trash2 size={17} color="#B91C1C" />
            <Text style={[styles.optionText, styles.dangerText]}>
              Limpiar lista pendiente
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </SmallModal>

      <SmallModal
        visible={rowMenuId !== null && !!rowMenuDraft}
        title={rowMenuDraft?.name.trim() || 'Manzana sin nombre'}
        subtitle="Este registro todavía no se ha guardado."
        onClose={() => setRowMenuId(null)}
      >
        <View style={styles.menuBody}>
          <TouchableOpacity
            style={styles.menuAction}
            onPress={removeDraft}
            disabled={isSaving}
          >
            <Trash2 size={17} color="#B91C1C" />
            <Text style={[styles.optionText, styles.dangerText]}>
              Quitar de la lista
            </Text>
          </TouchableOpacity>
        </View>
      </SmallModal>
    </KeyboardAvoidingView>
  );
}

const crearEstilos = (tokens: any) =>
  StyleSheet.create({
  root: {
    flex: 1,
    minHeight: 0,
    backgroundColor: tokens.fondo,
  },
  page: {
    flex: 1,
    minHeight: 0,
    width: '100%',
    maxWidth: 1440,
    alignSelf: 'center',
    paddingTop: 16,
    paddingBottom: 12,
  },
  flex: {
    flex: 1,
    minWidth: 0,
  },
  header: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 10,
    marginBottom: 16,
  },
  title: {
    fontSize: 21,
    lineHeight: 28,
    fontWeight: '700',
    color: tokens.texto,
    letterSpacing: -0.4,
  },
  titleCompact: {
    fontSize: 17,
    lineHeight: 23,
  },
  iconButton: {
    width: 40,
    height: 40,
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: tokens.borde,
    backgroundColor: tokens.superficie,
  },
  modeTabs: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    padding: 3,
    backgroundColor: tokens.superficieSuave,
    borderRadius: 10,
  },
  modeTab: {
    minHeight: 34,
    paddingHorizontal: 11,
    paddingVertical: 8,
    justifyContent: 'center',
    borderRadius: 8,
  },
  modeTabActive: {
    backgroundColor: tokens.superficie,
  },
  modeText: {
    fontSize: 11,
    fontWeight: '500',
    color: tokens.textoSuave,
  },
  modeTextActive: {
    fontWeight: '600',
    color: tokens.primario,
  },

  projectRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 14,
  },
  projectSelector: {
    flex: 1,
    minWidth: 0,
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: tokens.borde,
    borderRadius: 12,
    backgroundColor: tokens.superficie,
  },
  projectIcon: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 9,
    backgroundColor: tokens.superficieSuave,
  },
  caption: {
    fontSize: 10,
    lineHeight: 14,
    color: tokens.textoSuave,
    marginBottom: 1,
  },
  projectName: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
    color: tokens.texto,
  },
  refreshButton: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 11,
    borderWidth: 1,
    borderColor: tokens.borde,
    backgroundColor: tokens.superficie,
  },
  projectError: {
    fontSize: 12,
    lineHeight: 18,
    color: tokens.error,
    marginBottom: 10,
  },

  workspace: {
    flex: 1,
    minHeight: 0,
    minWidth: 0,
    gap: 12,
  },
  workspaceWide: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  settingsPanel: {
    flexShrink: 1,
    minHeight: 0,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: tokens.borde,
    backgroundColor: tokens.superficie,
    overflow: 'hidden',
  },
  settingsPanelWide: {
    width: '100%',
    maxWidth: 292,
    flexShrink: 0,
  },
  individualPanel: {
    width: '100%',
    maxWidth: 620,
    alignSelf: 'center',
    flexShrink: 1,
  },
  settingsHeader: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 13,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: tokens.borde,
  },
  sectionTitle: {
    flexShrink: 1,
    fontSize: 12,
    lineHeight: 18,
    fontWeight: '600',
    color: tokens.texto,
  },
  settingsScroll: {
    flexGrow: 0,
    flexShrink: 1,
    minHeight: 0,
  },
  settingsBody: {
    padding: 14,
    gap: 14,
  },
  field: {
    minWidth: 0,
    gap: 5,
  },
  fieldRow: {
    flexDirection: 'row',
    gap: 10,
  },
  label: {
    fontSize: 11,
    lineHeight: 16,
    fontWeight: '600',
    color: tokens.textoSuave,
  },
  input: {
    minWidth: 0,
    minHeight: 41,
    paddingHorizontal: 10,
    paddingVertical: 9,
    borderWidth: 1,
    borderColor: tokens.campoBorde || tokens.borde,
    borderRadius: 8,
    backgroundColor: tokens.campoFondo || tokens.superficie,
    fontSize: 13,
    color: tokens.texto,
  },
  inputFocused: {
    borderColor: tokens.primario,
    backgroundColor: tokens.superficie,
  },
  helper: {
    fontSize: 11,
    lineHeight: 17,
    color: tokens.textoSuave,
  },
  presets: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  presetLabel: {
    fontSize: 10,
    color: tokens.textoSuave,
    marginRight: 3,
  },
  presetButton: {
    minHeight: 32,
    paddingHorizontal: 9,
    paddingVertical: 7,
    borderRadius: 7,
    backgroundColor: tokens.superficieSuave,
    alignItems: 'center',
    justifyContent: 'center',
  },
  presetText: {
    fontSize: 11,
    fontWeight: '600',
    color: tokens.textoSuave,
  },
  generateButton: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: tokens.borde,
    backgroundColor: tokens.superficieSuave,
  },
  generateText: {
    fontSize: 12,
    fontWeight: '600',
    color: tokens.primario,
  },

  listPanel: {
    flex: 1,
    minHeight: 0,
    minWidth: 0,
    overflow: 'hidden',
    borderRadius: 13,
    borderWidth: 1,
    borderColor: tokens.borde,
    backgroundColor: tokens.superficie,
  },
  listHeader: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: tokens.borde,
  },
  listHeading: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  countBadge: {
    minWidth: 23,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
    alignItems: 'center',
    backgroundColor: tokens.superficieSuave,
  },
  countText: {
    fontSize: 10,
    fontWeight: '600',
    color: tokens.textoSuave,
  },
  addButton: {
    minWidth: 34,
    minHeight: 34,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 7,
    borderRadius: 8,
    backgroundColor: tokens.superficieSuave,
  },
  addText: {
    fontSize: 11,
    fontWeight: '600',
    color: tokens.primario,
  },
  moreButton: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    backgroundColor: tokens.superficieSuave,
  },
  tableHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 9,
    backgroundColor: tokens.tablaCabeceraFondo || tokens.superficieSuave,
    borderBottomWidth: 1,
    borderBottomColor: tokens.borde,
  },
  indexHeading: {
    width: 34,
    fontSize: 10,
    fontWeight: '600',
    color: tokens.textoSuave,
  },
  tableHeading: {
    fontSize: 10,
    fontWeight: '600',
    color: tokens.tablaCabeceraTexto || tokens.textoSuave,
  },
  lotsHeading: {
    width: 70,
    marginRight: 6,
    textAlign: 'center',
    fontSize: 10,
    fontWeight: '600',
    color: tokens.tablaCabeceraTexto || tokens.textoSuave,
  },
  actionSpacer: {
    width: 34,
  },
  draftList: {
    flex: 1,
    minHeight: 0,
  },
  draftListContent: {
    paddingBottom: 8,
  },
  emptyList: {
    flexGrow: 1,
  },
  draftRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 4,
    minHeight: 49,
    borderBottomWidth: 1,
    borderBottomColor: tokens.borde,
    backgroundColor: tokens.superficie,
  },
  draftRowAlternate: {
    backgroundColor: tokens.tablaFilaAlterna || tokens.superficieSuave,
  },
  rowIndex: {
    width: 34,
    fontSize: 11,
    color: tokens.textoSuave,
  },
  draftNameCell: {
    flex: 1,
    minWidth: 0,
    marginRight: 8,
  },
  draftLotsCell: {
    width: 70,
    marginRight: 6,
  },
  draftLotsInput: {
    minHeight: 39,
    paddingHorizontal: 6,
    paddingVertical: 9,
    borderWidth: 1,
    borderColor: tokens.campoBorde || tokens.borde,
    borderRadius: 7,
    backgroundColor: tokens.campoFondo || tokens.superficie,
    fontSize: 12,
    fontWeight: '600',
    color: tokens.texto,
    textAlign: 'center',
  },
  draftInput: {
    minHeight: 39,
    minWidth: 0,
    paddingHorizontal: 8,
    paddingVertical: 9,
    borderWidth: 1,
    borderColor: tokens.campoBorde || tokens.borde,
    borderRadius: 7,
    backgroundColor: tokens.campoFondo || tokens.superficie,
    fontSize: 12,
    color: tokens.texto,
  },
  draftInputError: {
    borderColor: tokens.error,
  },
  rowError: {
    marginTop: 2,
    marginBottom: 2,
    fontSize: 10,
    lineHeight: 14,
    color: tokens.error,
  },
  rowLots: {
    width: 70,
    fontSize: 12,
    fontWeight: '500',
    color: tokens.textoSuave,
    textAlign: 'center',
  },
  rowMenuButton: {
    width: 34,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listFooter: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: tokens.borde,
    backgroundColor: tokens.superficieSuave,
  },
  listFooterText: {
    fontSize: 10,
    lineHeight: 15,
    color: tokens.textoSuave,
  },

  saveBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 10,
    paddingTop: 13,
    paddingBottom: 3,
  },
  saveSummary: {
    flexGrow: 1,
    flexShrink: 1,
    minWidth: 150,
  },
  saveSummaryTitle: {
    fontSize: 11,
    lineHeight: 17,
    fontWeight: '600',
    color: tokens.texto,
  },
  saveSummarySub: {
    marginTop: 2,
    fontSize: 10,
    lineHeight: 15,
    color: tokens.textoSuave,
  },
  progressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  saveButton: {
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: tokens.primario,
  },
  saveButtonText: {
    fontSize: 12,
    fontWeight: '600',
    color: tokens.textoSobrePrimario || '#FFFFFF',
  },
  disabled: {
    opacity: 0.5,
  },

  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
    gap: 9,
  },
  emptyIcon: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    backgroundColor: tokens.superficieSuave,
  },
  emptyTitle: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '600',
    color: tokens.texto,
  },
  emptySubtitle: {
    maxWidth: 260,
    fontSize: 12,
    lineHeight: 17,
    textAlign: 'center',
    color: tokens.textoSuave,
  },
  emptyText: {
    maxWidth: 260,
    fontSize: 12,
    lineHeight: 17,
    textAlign: 'center',
    color: tokens.textoSuave,
  },
  secondaryButton: {
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 14,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: tokens.borde,
    backgroundColor: tokens.superficieSuave,
  },
  secondaryText: {
    fontSize: 12,
    fontWeight: '600',
    color: tokens.primario,
  },

  modalBackdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    backgroundColor: tokens.overlay || 'rgba(15, 23, 42, 0.45)',
  },
  modalBackdropCompact: {
    justifyContent: 'flex-end',
    padding: 0,
  },
  modalCard: {
    width: '100%',
    maxWidth: 450,
    maxHeight: '88%',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: tokens.borde,
    backgroundColor: tokens.superficie,
    overflow: 'hidden',
  },
  modalCardCompact: {
    maxWidth: 600,
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 15,
    borderBottomWidth: 1,
    borderBottomColor: tokens.borde,
  },
  modalTitle: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '700',
    color: tokens.texto,
    marginBottom: 3,
  },
  closeButton: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    backgroundColor: tokens.superficieSuave,
  },
  modalSearch: {
    paddingHorizontal: 13,
    paddingTop: 12,
    paddingBottom: 8,
    minHeight: 64,
  },
  searchBox: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 11,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: tokens.campoBorde || tokens.borde,
    backgroundColor: tokens.campoFondo || tokens.superficie,
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    minHeight: 42,
    paddingVertical: 10,
    paddingHorizontal: 0,
    fontSize: 13,
    color: tokens.texto,
  },
  clearSearch: {
    width: 30,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  projectList: {
    flexGrow: 0,
    flexShrink: 1,
    maxHeight: 380,
  },
  projectListContent: {
    paddingHorizontal: 10,
    paddingBottom: 14,
  },
  projectOption: {
    minHeight: 45,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 11,
    borderRadius: 9,
    marginVertical: 2,
  },
  projectOptionActive: {
    backgroundColor: tokens.superficieSuave,
  },
  optionText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 18,
    color: tokens.texto,
  },
  modalEmpty: {
    padding: 24,
    textAlign: 'center',
    fontSize: 12,
    lineHeight: 18,
    color: tokens.textoSuave,
  },
  menuBody: {
    padding: 12,
  },
  menuAction: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 9,
    paddingVertical: 11,
    borderRadius: 9,
  },
  dangerText: {
    color: tokens.error,
  },
});

let styles = crearEstilos(obtenerTokensActuales());
onCambioTema(() => {
  styles = crearEstilos(obtenerTokensActuales());
});
