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
import {
  AlertTriangle,
  Check,
  ChevronDown,
  Edit3,
  Eye,
  FolderOpen,
  Layers,
  MoreVertical,
  Plus,
  RefreshCw,
  Search,
  Slash,
  Trash2,
  X,
} from 'lucide-react-native';
import { useTranslation } from 'react-i18next';

import type { TokensTema } from '../constants/Colors';
import { SCREENS } from '../constants/Screens';
import { api } from '../services/api';
import { useTheme } from '../services/themeService';
import { Layout, useResponsive } from '../constants/Layout';
import { Manzana, Proyecto } from '../types';

export interface GestionManzanasScreenProps {
  onBack?: () => void;
  onNavigate?: (screenName: string, params?: any) => void;
  routeParams?: any;
}

type EstadoVisual = {
  texto: string;
  fondo: string;
  color: string;
};

function texto(valor: unknown): string {
  return valor == null ? '' : String(valor).trim();
}

function normalizar(valor: unknown): string {
  return texto(valor)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function nombreProyecto(proyecto?: Proyecto): string {
  return texto(proyecto?.titulo || proyecto?.title) || 'Proyecto sin nombre';
}

function nombreManzana(manzana: Manzana): string {
  return texto(manzana.nombre) || 'Manzana sin nombre';
}

function cantidadLotes(valor: unknown): number | null {
  if (valor == null || texto(valor) === '') return null;

  const cantidad = Number(valor);

  return Number.isInteger(cantidad) && cantidad >= 0 ? cantidad : null;
}

/**
 * No asigna "Liberada" a todas las manzanas.
 * Muestra el estado únicamente cuando existe en los datos recibidos.
 */
function obtenerEstado(manzana: Manzana, tokens: TokensTema): EstadoVisual {
  const datos = manzana as unknown as Record<string, unknown>;
  const valor = texto(datos.estado);
  const estado = normalizar(valor);

  if (['liberada', 'liberado', 'disponible', 'libre'].includes(estado)) {
    return {
      texto: valor,
      fondo: tokens.exitoSuave,
      color: tokens.exito,
    };
  }

  if (['bloqueada', 'bloqueado'].includes(estado)) {
    return {
      texto: valor,
      fondo: tokens.advertenciaSuave,
      color: tokens.advertencia,
    };
  }

  return {
    texto: valor || 'Sin estado',
    fondo: tokens.superficieSuave,
    color: tokens.textoSuave,
  };
}

function EtiquetaEstado({ manzana }: { manzana: Manzana }) {
  const { tokens } = useTheme();
  const estado = obtenerEstado(manzana, tokens);

  return (
    <View style={[estilosEstado.statusBadge, { backgroundColor: estado.fondo }]}>
      <View style={[estilosEstado.statusDot, { backgroundColor: estado.color }]} />
      <Text style={[estilosEstado.statusText, { color: estado.color }]}>
        {estado.texto}
      </Text>
    </View>
  );
}

export default function GestionManzanasScreen({
  onBack,
  onNavigate,
  routeParams,
}: GestionManzanasScreenProps) {
  const { t } = useTranslation();
  const { tokens } = useTheme();
  const styles = useMemo(() => crearEstilosGestionManzanas(tokens), [tokens]);
  const { width: windowWidth, height: windowHeight, isMobile } = useResponsive();

  const [projects, setProjects] = useState<Proyecto[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState('');
  const [manzanas, setManzanas] = useState<Manzana[]>([]);
  const [filterText, setFilterText] = useState('');
  const [projectSearch, setProjectSearch] = useState('');

  const [loadingProjects, setLoadingProjects] = useState(true);
  const [loadingManzanas, setLoadingManzanas] = useState(false);
  const [projectsError, setProjectsError] = useState('');
  const [manzanasError, setManzanasError] = useState('');

  const [projectModalVisible, setProjectModalVisible] = useState(false);

  const [editingManzanaId, setEditingManzanaId] = useState<string | null>(null);
  const [deletingManzanaId, setDeletingManzanaId] = useState<string | null>(null);
  const [editNombre, setEditNombre] = useState('');
  const [editTotalLotes, setEditTotalLotes] = useState('');
  const [isSavingManzana, setIsSavingManzana] = useState(false);
  const [isDeletingManzana, setIsDeletingManzana] = useState(false);
  const [actionError, setActionError] = useState('');
  const [actionSuccess, setActionSuccess] = useState('');

  const [contentWidth, setContentWidth] = useState(0);
  const [gridWidth, setGridWidth] = useState(0);

  const mountedRef = useRef(true);
  const projectRequestRef = useRef(0);
  const manzanasRequestRef = useRef(0);
  const currentProjectRef = useRef('');

  const requestedProjectId = texto(
    routeParams?.projectId ?? routeParams?.proyectoId,
  );

  const incomingProjectRef = useRef(requestedProjectId);
  incomingProjectRef.current = requestedProjectId;

  const availableWidth = contentWidth || Math.min(windowWidth, 1440);
  const compact = isMobile || availableWidth < Layout.breakpoints.tabletMin;
  const modalAsSheet = isMobile;

  const columns =
    gridWidth >= 1160
      ? 4
      : gridWidth >= 850
        ? 3
        : gridWidth >= 550
          ? 2
          : 1;

  const cardWidth = Math.max(
    0,
    (gridWidth - Math.max(0, columns - 1) * 10) / columns,
  );

  const busy = loadingProjects || loadingManzanas;

  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;
      projectRequestRef.current += 1;
      manzanasRequestRef.current += 1;
    };
  }, []);

  const selectProject = useCallback((projectId: string) => {
    const nextId = texto(projectId);

    if (nextId !== currentProjectRef.current) {
      // Invalida de inmediato cualquier respuesta del proyecto anterior.
      manzanasRequestRef.current += 1;
      currentProjectRef.current = nextId;

      setManzanas([]);
      setManzanasError('');
      setFilterText('');
      setEditingManzanaId(null);
      setDeletingManzanaId(null);
      setLoadingManzanas(!!nextId);
      setSelectedProjectId(nextId);
    }

    setProjectModalVisible(false);
    setProjectSearch('');
  }, []);

  const loadProjects = useCallback(async () => {
    const requestId = ++projectRequestRef.current;

    setLoadingProjects(true);
    setProjectsError('');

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

      const sorted: Proyecto[] = [...response.data].sort((a, b) =>
        nombreProyecto(a).localeCompare(nombreProyecto(b), 'es', {
          numeric: true,
          sensitivity: 'base',
        }),
      );

      setProjects(sorted);

      const requested = incomingProjectRef.current;
      const current = currentProjectRef.current;

      const nextId =
        requested && sorted.some((project) => texto(project.id) === requested)
          ? requested
          : current && sorted.some((project) => texto(project.id) === current)
            ? current
            : texto(sorted[0]?.id);

      selectProject(nextId);
    } catch (error) {
      if (
        mountedRef.current &&
        requestId === projectRequestRef.current
      ) {
        setProjectsError(
          error instanceof Error
            ? error.message
            : 'No se pudieron cargar los proyectos.',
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
  }, [selectProject]);

  const loadManzanas = useCallback(async (projectId: string) => {
    if (!projectId) return;

    const requestId = ++manzanasRequestRef.current;

    const isCurrent = () =>
      mountedRef.current &&
      requestId === manzanasRequestRef.current &&
      currentProjectRef.current === projectId;

    setLoadingManzanas(true);
    setManzanasError('');

    try {
      const response = await api.getManzanasPorProyecto(projectId);

      if (!isCurrent()) return;

      if (!response?.success || !Array.isArray(response.data)) {
        throw new Error('No se pudieron cargar las manzanas.');
      }

      setManzanas(response.data);
    } catch (error) {
      if (isCurrent()) {
        setManzanas([]);
        setManzanasError(
          error instanceof Error
            ? error.message
            : 'No se pudieron cargar las manzanas.',
        );
      }
    } finally {
      if (isCurrent()) setLoadingManzanas(false);
    }
  }, []);

  useEffect(() => {
    void loadProjects();
  }, [loadProjects, requestedProjectId]);

  useEffect(() => {
    if (selectedProjectId) {
      void loadManzanas(selectedProjectId);
    } else {
      setManzanas([]);
      setLoadingManzanas(false);
    }
  }, [selectedProjectId, loadManzanas]);

  const currentProject = useMemo(
    () =>
      projects.find(
        (project) => texto(project.id) === selectedProjectId,
      ),
    [projects, selectedProjectId],
  );

  const filteredProjects = useMemo(() => {
    const query = normalizar(projectSearch);

    return query
      ? projects.filter((project) =>
        normalizar(nombreProyecto(project)).includes(query),
      )
      : projects;
  }, [projects, projectSearch]);

  const filteredManzanas = useMemo(() => {
    const query = normalizar(filterText);

    return manzanas
      .filter((manzana) =>
        normalizar(nombreManzana(manzana)).includes(query),
      )
      .sort((a, b) =>
        nombreManzana(a).localeCompare(nombreManzana(b), 'es', {
          numeric: true,
          sensitivity: 'base',
        }),
      );
  }, [manzanas, filterText]);

  const canCreate =
    !!onNavigate &&
    !!selectedProjectId &&
    !!currentProject &&
    !loadingProjects;

  const createManzana = () => {
    if (!canCreate) return;

    // Se conserva la ruta y el parámetro del archivo original.
    onNavigate?.(SCREENS.REGISTRO_MANZANA, {
      projectId: selectedProjectId,
    });
  };

  const handleStartEdit = (manzana: Manzana) => {
    setDeletingManzanaId(null);
    setEditingManzanaId(manzana.id);
    setEditNombre(manzana.nombre || '');
    setEditTotalLotes(String(manzana.totalLotes ?? 0));
    setActionError('');
  };

  const handleCancelEdit = () => {
    if (isSavingManzana) return;
    setEditingManzanaId(null);
    setActionError('');
  };

  const handleSaveEdit = async (manzanaId: string) => {
    if (isSavingManzana) return;
    const nombre = editNombre.trim();
    if (!nombre) {
      setActionError('El nombre de la manzana es obligatorio.');
      return;
    }
    const total = parseInt(editTotalLotes, 10);
    if (isNaN(total) || total < 0) {
      setActionError('El total de lotes debe ser un número entero mayor o igual a 0.');
      return;
    }

    setIsSavingManzana(true);
    setActionError('');

    try {
      const response = await api.actualizarManzana(manzanaId, {
        nombre,
        totalLotes: total,
      });

      if (response && (response.success === false || (response as any).ok === false)) {
        throw new Error(response.message || 'No se pudo actualizar la manzana.');
      }

      setManzanas((prev) =>
        prev.map((m) =>
          texto(m.id) === texto(manzanaId)
            ? { ...m, nombre, totalLotes: total }
            : m,
        ),
      );

      setEditingManzanaId(null);
      setActionSuccess(`Manzana "${nombre}" actualizada correctamente.`);
      setTimeout(() => setActionSuccess(''), 3500);
    } catch (err: any) {
      setActionError(err instanceof Error ? err.message : 'Error al actualizar la manzana.');
    } finally {
      setIsSavingManzana(false);
    }
  };

  const handleStartDelete = (manzana: Manzana) => {
    setEditingManzanaId(null);
    setDeletingManzanaId(manzana.id);
    setActionError('');
  };

  const handleCancelDelete = () => {
    if (isDeletingManzana) return;
    setDeletingManzanaId(null);
    setActionError('');
  };

  const handleConfirmDelete = async (manzana: Manzana) => {
    if (isDeletingManzana) return;

    setIsDeletingManzana(true);
    setActionError('');

    try {
      const response = await api.eliminarManzana(manzana.id);

      if (response && (response.success === false || (response as any).ok === false)) {
        throw new Error(response.message || 'No se pudo eliminar la manzana.');
      }

      setManzanas((prev) => prev.filter((m) => texto(m.id) !== texto(manzana.id)));
      const deletedName = manzana.nombre;
      setDeletingManzanaId(null);
      setActionSuccess(`Manzana "${deletedName}" eliminada con éxito.`);
      setTimeout(() => setActionSuccess(''), 3500);
    } catch (err: any) {
      setActionError(err instanceof Error ? err.message : 'Error al eliminar la manzana.');
    } finally {
      setIsDeletingManzana(false);
    }
  };

  const refresh = () => {
    if (busy) return;

    if (projectsError || !selectedProjectId) {
      void loadProjects();
    } else {
      void loadManzanas(selectedProjectId);
    }
  };

  const openProjectSelector = () => {
    setProjectSearch('');
    setProjectModalVisible(true);
  };

  const renderEmpty = () => {
    if (busy) {
      return (
        <View style={styles.emptyState}>
          <ActivityIndicator size="small" color={tokens.primario} />
          <Text style={styles.emptyDescription}>
            {loadingProjects ? 'Cargando proyectos…' : 'Cargando manzanas…'}
          </Text>
        </View>
      );
    }

    const error = projectsError || manzanasError;

    if (error) {
      return (
        <View style={styles.emptyState}>
          <View style={styles.emptyIcon}>
            <RefreshCw size={23} color={tokens.textoSuave} />
          </View>
          <Text style={styles.emptyTitle}>No se pudo cargar la información</Text>
          <Text style={styles.emptyDescription}>{error}</Text>

          <TouchableOpacity
            style={styles.secondaryButton}
            onPress={refresh}
            accessibilityRole="button"
          >
            <RefreshCw size={15} color={tokens.textoSuave} />
            <Text style={styles.secondaryText}>Reintentar</Text>
          </TouchableOpacity>
        </View>
      );
    }

    if (filterText.trim()) {
      return (
        <View style={styles.emptyState}>
          <View style={styles.emptyIcon}>
            <Search size={24} color={tokens.textoDeshabilitado} />
          </View>
          <Text style={styles.emptyTitle}>Sin coincidencias</Text>
          <Text style={styles.emptyDescription}>
            Prueba con otro nombre de manzana.
          </Text>

          <TouchableOpacity
            style={styles.secondaryButton}
            onPress={() => setFilterText('')}
            accessibilityRole="button"
          >
            <Text style={styles.secondaryText}>Limpiar búsqueda</Text>
          </TouchableOpacity>
        </View>
      );
    }

    return (
      <View style={styles.emptyState}>
        <View style={styles.emptyIcon}>
          {selectedProjectId ? (
            <Layers size={25} color={tokens.textoDeshabilitado} />
          ) : (
            <FolderOpen size={25} color={tokens.textoDeshabilitado} />
          )}
        </View>

        <Text style={styles.emptyTitle}>
          {selectedProjectId ? 'Aún no hay manzanas' : 'No hay proyectos disponibles'}
        </Text>

        <Text style={styles.emptyDescription}>
          {selectedProjectId
            ? 'Registra la primera manzana de este proyecto.'
            : 'Los proyectos registrados aparecerán en el selector.'}
        </Text>

        {canCreate && (
          <TouchableOpacity
            style={styles.primaryButton}
            onPress={createManzana}
            accessibilityRole="button"
          >
            <Plus size={16} color={tokens.textoSobrePrimario} />
            <Text style={styles.primaryText}>Crear manzana</Text>
          </TouchableOpacity>
        )}
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <View
        style={[
          styles.content,
          { paddingHorizontal: isMobile ? 12 : 20 },
        ]}
        onLayout={({ nativeEvent }) => {
          const width = nativeEvent.layout.width;
          setContentWidth((previous) => (previous === width ? previous : width));
        }}
      >
        {/* Encabezado compacto: sin banner ni tarjetas de resumen. */}
        <View style={styles.header}>
          <View style={styles.headerTitleArea}>
            <Text style={[styles.title, compact && styles.titleCompact]}>
              {t('gestionManzanas.title', 'Gestión de Manzanas')}
            </Text>
          </View>

          <TouchableOpacity
            style={[
              styles.primaryButton,
              !canCreate && styles.disabledButton,
            ]}
            onPress={createManzana}
            disabled={!canCreate}
            accessibilityRole="button"
            accessibilityLabel="Crear manzana"
            accessibilityState={{ disabled: !canCreate }}
          >
            <Plus size={17} color={tokens.textoSobrePrimario} />
            <Text style={styles.primaryText}>{compact ? 'Crear' : 'Nueva manzana'}</Text>
          </TouchableOpacity>
        </View>

        {!!actionSuccess && (
          <View style={styles.successBanner}>
            <Check size={16} color={tokens.exito} />
            <Text style={styles.successBannerText}>{actionSuccess}</Text>
          </View>
        )}

        {/* Selector y búsqueda se acomodan al ancho real del contenido. */}
        <View style={[styles.toolbar, compact && styles.toolbarCompact]}>
          <TouchableOpacity
            style={[
              styles.projectSelector,
              compact && styles.projectSelectorCompact,
            ]}
            onPress={openProjectSelector}
            accessibilityRole="button"
            accessibilityLabel={`Seleccionar proyecto. Actual: ${currentProject ? nombreProyecto(currentProject) : 'Ninguno'
              }`}
            accessibilityState={{ expanded: projectModalVisible }}
          >
            <View style={styles.projectIcon}>
              <FolderOpen size={17} color={tokens.primario} />
            </View>

            <View style={styles.flex}>
              <Text style={styles.fieldCaption}>Proyecto</Text>
              <Text style={styles.projectSelectorText} numberOfLines={1}>
                {currentProject
                  ? nombreProyecto(currentProject)
                  : loadingProjects
                    ? 'Cargando…'
                    : 'Seleccionar proyecto'}
              </Text>
            </View>

            <ChevronDown size={16} color={tokens.textoSuave} />
          </TouchableOpacity>

          <View style={styles.searchActions}>
            <View style={styles.searchBox}>
              <Search size={17} color={tokens.textoDeshabilitado} />

              <TextInput
                style={styles.searchInput}
                value={filterText}
                onChangeText={setFilterText}
                placeholder="Buscar manzana…"
                placeholderTextColor={tokens.campoPlaceholder}
                autoCorrect={false}
                autoCapitalize="none"
                returnKeyType="search"
                accessibilityLabel="Buscar manzana por nombre"
              />

              {!!filterText && (
                <TouchableOpacity
                  style={styles.clearButton}
                  onPress={() => setFilterText('')}
                  accessibilityRole="button"
                  accessibilityLabel="Limpiar búsqueda"
                >
                  <X size={15} color={tokens.textoSuave} />
                </TouchableOpacity>
              )}
            </View>

            <TouchableOpacity
              style={styles.refreshButton}
              onPress={refresh}
              disabled={busy}
              accessibilityRole="button"
              accessibilityLabel="Actualizar información"
              accessibilityState={{ disabled: busy, busy }}
            >
              {busy ? (
                <ActivityIndicator size="small" color={tokens.primario} />
              ) : (
                <RefreshCw size={17} color={tokens.textoSuave} />
              )}
            </TouchableOpacity>
          </View>
        </View>

        {!!actionSuccess && (
          <View style={styles.successBanner}>
            <Check size={16} color={tokens.exito} />
            <Text style={styles.successBannerText}>{actionSuccess}</Text>
          </View>
        )}

        {/* Conteo discreto, sin bloque de resumen adicional. */}
        <View style={styles.listHeading}>
          <View style={styles.listHeadingLeft}>
            <Text style={styles.listTitle}>Manzanas</Text>
            <View style={styles.countBadge}>
              <Text style={styles.countText}>{manzanas.length}</Text>
            </View>
          </View>

          {!!filterText.trim() && !busy && (
            <Text style={styles.resultsText}>
              {filteredManzanas.length} coincidencias
            </Text>
          )}
        </View>

        {/* Solo esta región se desplaza; encabezado y filtros permanecen visibles. */}
        <View
          style={styles.listRegion}
          onLayout={({ nativeEvent }) => {
            const width = Math.floor(nativeEvent.layout.width);
            setGridWidth((previous) => (previous === width ? previous : width));
          }}
        >
          <FlatList
            key={`manzanas-${columns}`}
            data={busy || projectsError || manzanasError ? [] : filteredManzanas}
            numColumns={columns}
            keyExtractor={(item) => texto(item.id)}
            style={styles.list}
            contentContainerStyle={[
              styles.listContent,
              (busy ||
                !!projectsError ||
                !!manzanasError ||
                !filteredManzanas.length) &&
              styles.listContentEmpty,
            ]}
            columnWrapperStyle={columns > 1 ? styles.columnRow : undefined}
            ItemSeparatorComponent={() => <View style={styles.rowSeparator} />}
            ListEmptyComponent={renderEmpty}
            showsVerticalScrollIndicator
            keyboardShouldPersistTaps="handled"
            initialNumToRender={16}
            maxToRenderPerBatch={16}
            extraData={[cardWidth, editingManzanaId, deletingManzanaId, isSavingManzana, isDeletingManzana]}
            renderItem={({ item }) => {
              const total = cantidadLotes(item.totalLotes);
              const isEditing = editingManzanaId === item.id;
              const isDeleting = deletingManzanaId === item.id;

              if (isEditing) {
                return (
                  <View
                    style={[
                      styles.card,
                      styles.cardActiveInline,
                      { width: gridWidth > 0 ? cardWidth : '100%' },
                    ]}
                  >
                    <View style={styles.inlineHeader}>
                      <View style={styles.inlineTitleRow}>
                        <Edit3 size={15} color={tokens.primario} />
                        <Text style={styles.inlineTitle}>Modificar Manzana</Text>
                      </View>
                      <TouchableOpacity
                        onPress={handleCancelEdit}
                        disabled={isSavingManzana}
                        style={styles.inlineCloseBtn}
                        accessibilityRole="button"
                        accessibilityLabel="Cerrar edición"
                      >
                        <X size={15} color={tokens.textoSuave} />
                      </TouchableOpacity>
                    </View>

                    <View style={styles.inlineBody}>
                      <View style={styles.inlineField}>
                        <Text style={styles.inlineLabel}>Nombre</Text>
                        <TextInput
                          style={styles.inlineInput}
                          value={editNombre}
                          onChangeText={(val) => {
                            setEditNombre(val);
                            if (actionError) setActionError('');
                          }}
                          placeholder="Ej: Manzana A"
                          placeholderTextColor={tokens.campoPlaceholder}
                          autoCapitalize="words"
                          editable={!isSavingManzana}
                        />
                      </View>

                      <View style={styles.inlineField}>
                        <Text style={styles.inlineLabel}>Total de lotes</Text>
                        <TextInput
                          style={styles.inlineInput}
                          value={editTotalLotes}
                          onChangeText={(val) => {
                            setEditTotalLotes(val);
                            if (actionError) setActionError('');
                          }}
                          keyboardType="numeric"
                          placeholder="0"
                          placeholderTextColor={tokens.campoPlaceholder}
                          editable={!isSavingManzana}
                        />
                      </View>

                      {!!actionError && editingManzanaId === item.id && (
                        <View style={styles.inlineErrorBox}>
                          <AlertTriangle size={13} color={tokens.error} />
                          <Text style={styles.inlineErrorText}>{actionError}</Text>
                        </View>
                      )}

                      <View style={styles.inlineButtons}>
                        <TouchableOpacity
                          style={styles.inlineCancelBtn}
                          onPress={handleCancelEdit}
                          disabled={isSavingManzana}
                        >
                          <Text style={styles.inlineCancelBtnText}>Cancelar</Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={styles.inlineSaveBtn}
                          onPress={() => void handleSaveEdit(item.id)}
                          disabled={isSavingManzana}
                        >
                          {isSavingManzana ? (
                            <ActivityIndicator size="small" color={tokens.textoSobrePrimario} />
                          ) : (
                            <>
                              <Check size={14} color={tokens.textoSobrePrimario} />
                              <Text style={styles.inlineSaveBtnText}>Guardar</Text>
                            </>
                          )}
                        </TouchableOpacity>
                      </View>
                    </View>
                  </View>
                );
              }

              if (isDeleting) {
                return (
                  <View
                    style={[
                      styles.card,
                      styles.cardActiveDeleteInline,
                      { width: gridWidth > 0 ? cardWidth : '100%' },
                    ]}
                  >
                    <View style={styles.inlineHeader}>
                      <View style={styles.inlineDeleteTitleRow}>
                        <Trash2 size={15} color={tokens.error} />
                        <Text style={styles.inlineDeleteTitle}>¿Eliminar manzana?</Text>
                      </View>
                      <TouchableOpacity
                        onPress={handleCancelDelete}
                        disabled={isDeletingManzana}
                        style={styles.inlineCloseBtn}
                        accessibilityRole="button"
                        accessibilityLabel="Cancelar eliminación"
                      >
                        <X size={15} color={tokens.textoSuave} />
                      </TouchableOpacity>
                    </View>

                    <View style={styles.inlineBody}>
                      <Text style={styles.inlineDeleteText}>
                        ¿Seguro que deseas eliminar{' '}
                        <Text style={{ fontWeight: '700', color: tokens.texto }}>
                          {nombreManzana(item)}
                        </Text>? {total ? `Se afectarán sus ${total} lotes.` : ''}
                      </Text>

                      {!!actionError && deletingManzanaId === item.id && (
                        <View style={styles.inlineErrorBox}>
                          <AlertTriangle size={13} color={tokens.error} />
                          <Text style={styles.inlineErrorText}>{actionError}</Text>
                        </View>
                      )}

                      <View style={styles.inlineButtons}>
                        <TouchableOpacity
                          style={styles.inlineCancelBtn}
                          onPress={handleCancelDelete}
                          disabled={isDeletingManzana}
                        >
                          <Text style={styles.inlineCancelBtnText}>Cancelar</Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={styles.inlineDangerBtn}
                          onPress={() => void handleConfirmDelete(item)}
                          disabled={isDeletingManzana}
                        >
                          {isDeletingManzana ? (
                            <ActivityIndicator size="small" color={tokens.textoSobreError} />
                          ) : (
                            <>
                              <Trash2 size={14} color={tokens.textoSobreError} />
                              <Text style={styles.inlineDangerBtnText}>Eliminar</Text>
                            </>
                          )}
                        </TouchableOpacity>
                      </View>
                    </View>
                  </View>
                );
              }

              return (
                <View
                  style={[
                    styles.card,
                    { width: gridWidth > 0 ? cardWidth : '100%' },
                  ]}
                >
                  <View style={styles.cardTop}>
                    <View style={styles.blockIcon}>
                      <Layers size={18} color={tokens.primario} />
                    </View>

                    <View style={styles.flex}>
                      <Text style={styles.cardTitle}>{nombreManzana(item)}</Text>
                      <Text style={styles.cardSubtitle}>
                        {total === null
                          ? 'Cantidad de lotes sin informar'
                          : `${total} ${total === 1 ? 'lote vinculado' : 'lotes vinculados'}`}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.cardBottom}>
                    <EtiquetaEstado manzana={item} />
                  </View>

                  {/* Acciones en el mismo card */}
                  <View style={styles.cardActionsRow}>
                    <TouchableOpacity
                      style={[styles.cardActionBtn, styles.cardActionBtnView]}
                      onPress={() =>
                        onNavigate?.(SCREENS.LOTES, {
                          projectId: selectedProjectId,
                          manzanaId: item.id,
                        })
                      }
                      accessibilityRole="button"
                      accessibilityLabel={`Ver lotes de ${nombreManzana(item)}`}
                    >
                      <Eye size={13} color={tokens.exito} />
                      <Text style={[styles.cardActionBtnText, { color: tokens.exito }]}>Ver lotes</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[styles.cardActionBtn, styles.cardActionBtnEdit]}
                      onPress={() => handleStartEdit(item)}
                      accessibilityRole="button"
                      accessibilityLabel={`Modificar ${nombreManzana(item)}`}
                    >
                      <Edit3 size={13} color={tokens.primario} />
                      <Text style={[styles.cardActionBtnText, { color: tokens.primario }]}>Modificar</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[styles.cardActionBtn, styles.cardActionBtnDelete]}
                      onPress={() => handleStartDelete(item)}
                      accessibilityRole="button"
                      accessibilityLabel={`Eliminar ${nombreManzana(item)}`}
                    >
                      <Trash2 size={13} color={tokens.error} />
                      <Text style={[styles.cardActionBtnText, { color: tokens.error }]}>Eliminar</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              );
            }}
          />
        </View>
      </View>

      {/* Selector de proyectos con búsqueda y scroll interno. */}
      <AppModal legacyContent
        visible={projectModalVisible}
        transparent
        animationType={modalAsSheet ? 'slide' : 'fade'}
        onRequestClose={() => setProjectModalVisible(false)}
        statusBarTranslucent
      >
        <View style={[styles.modalBackdrop, modalAsSheet && styles.sheetBackdrop]}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setProjectModalVisible(false)}
            accessibilityRole="button"
            accessibilityLabel="Cerrar selector de proyectos"
          />

          <View
            style={[
              styles.modalCard,
              { maxHeight: Math.max(160, windowHeight * 0.86) },
              modalAsSheet && styles.modalSheet,
            ]}
          >
            <View style={styles.modalHeader}>
              <View style={styles.flex}>
                <Text style={styles.modalTitle}>Seleccionar proyecto</Text>
                <Text style={styles.modalSubtitle}>
                  {projects.length} proyectos registrados
                </Text>
              </View>

              <TouchableOpacity
                style={styles.modalClose}
                onPress={() => setProjectModalVisible(false)}
                accessibilityRole="button"
                accessibilityLabel="Cerrar"
              >
                <X size={18} color={tokens.textoSuave} />
              </TouchableOpacity>
            </View>

            <View style={styles.modalSearchContainer}>
              <View style={styles.searchBox}>
                <Search size={17} color={tokens.textoDeshabilitado} />
                <TextInput
                  style={styles.searchInput}
                  value={projectSearch}
                  onChangeText={setProjectSearch}
                  placeholder="Buscar proyecto…"
                  placeholderTextColor={tokens.campoPlaceholder}
                  autoCorrect={false}
                  autoCapitalize="none"
                  returnKeyType="search"
                  accessibilityLabel="Buscar proyecto"
                />

                {!!projectSearch && (
                  <TouchableOpacity
                    style={styles.clearButton}
                    onPress={() => setProjectSearch('')}
                    accessibilityLabel="Limpiar búsqueda de proyectos"
                  >
                    <X size={15} color={tokens.textoSuave} />
                  </TouchableOpacity>
                )}
              </View>
            </View>

            {loadingProjects ? (
              <View style={styles.modalEmpty}>
                <ActivityIndicator size="small" color={tokens.primario} />
                <Text style={styles.emptyDescription}>Cargando proyectos…</Text>
              </View>
            ) : projectsError ? (
              <View style={styles.modalEmpty}>
                <Text style={styles.emptyDescription}>{projectsError}</Text>
                <TouchableOpacity
                  style={styles.secondaryButton}
                  onPress={() => void loadProjects()}
                >
                  <RefreshCw size={15} color={tokens.textoSuave} />
                  <Text style={styles.secondaryText}>Reintentar</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <FlatList
                data={filteredProjects}
                keyExtractor={(item) => texto(item.id)}
                style={styles.projectList}
                contentContainerStyle={styles.projectListContent}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator
                ListEmptyComponent={
                  <View style={styles.modalEmpty}>
                    <Text style={styles.emptyDescription}>
                      {projectSearch.trim()
                        ? 'No se encontraron proyectos con ese nombre.'
                        : 'No hay proyectos registrados.'}
                    </Text>
                  </View>
                }
                renderItem={({ item }) => {
                  const selected = texto(item.id) === selectedProjectId;

                  return (
                    <TouchableOpacity
                      style={[
                        styles.projectOption,
                        selected && styles.projectOptionSelected,
                      ]}
                      onPress={() => selectProject(texto(item.id))}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                    >
                      <FolderOpen
                        size={17}
                        color={selected ? tokens.primario : tokens.textoDeshabilitado}
                      />

                      <Text
                        style={[
                          styles.projectOptionText,
                          selected && styles.projectOptionTextSelected,
                        ]}
                      >
                        {nombreProyecto(item)}
                      </Text>

                      {selected && <Check size={17} color={tokens.primario} />}
                    </TouchableOpacity>
                  );
                }}
              />
            )}
          </View>
        </View>
      </AppModal>
    </View>
  );
}

const estilosEstado = StyleSheet.create({
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    flexShrink: 1,
    gap: 5,
    borderRadius: 4,
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  statusDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    flexShrink: 0,
  },
  statusText: {
    flexShrink: 1,
    fontSize: 10,
    lineHeight: 14,
    fontWeight: '600',
  },
});

function crearEstilosGestionManzanas(tokens: TokensTema) {
  return StyleSheet.create({
  container: {
    flex: 1,
    minHeight: 0,
    backgroundColor: tokens.fondo,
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
    gap: 10,
    marginBottom: 18,
  },
  headerTitleArea: {
    flex: 1,
    minWidth: 0,
  },
  title: {
    fontSize: 20,
    lineHeight: 26,
    fontWeight: '700',
    letterSpacing: -0.3,
    color: tokens.texto,
  },
  titleCompact: {
    fontSize: 16,
    lineHeight: 22,
    letterSpacing: -0.2,
  },
  iconButton: {
    width: 38,
    height: 38,
    borderRadius: 6,
    backgroundColor: tokens.superficie,
    borderWidth: 1,
    borderColor: tokens.borde,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryButton: {
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    paddingHorizontal: 13,
    borderRadius: 6,
    backgroundColor: tokens.primario,
  },
  primaryText: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '600',
    color: tokens.textoSobrePrimario,
  },
  disabledButton: {
    opacity: 0.45,
  },

  toolbar: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 10,
    marginBottom: 16,
  },
  toolbarCompact: {
    flexDirection: 'column',
  },
  projectSelector: {
    flex: 1,
    minWidth: 0,
    maxWidth: 480,
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: tokens.borde,
    backgroundColor: tokens.superficie,
  },
  projectSelectorCompact: {
    flex: 0,
    width: '100%',
    maxWidth: '100%',
  },
  projectIcon: {
    width: 30,
    height: 30,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: tokens.primarioSuave,
  },
  fieldCaption: {
    fontSize: 10,
    lineHeight: 14,
    color: tokens.textoSuave,
    marginBottom: 1,
  },
  projectSelectorText: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
    color: tokens.texto,
  },
  searchActions: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  searchBox: {
    flex: 1,
    minWidth: 0,
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 11,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: tokens.campoBorde,
    backgroundColor: tokens.campoFondo,
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    minHeight: 36,
    paddingVertical: 8,
    paddingHorizontal: 0,
    fontSize: 13,
    color: tokens.texto,
  },
  clearButton: {
    width: 32,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  refreshButton: {
    width: 38,
    height: 38,
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 6,
    borderWidth: 1,
    borderColor: tokens.borde,
    backgroundColor: tokens.superficie,
  },

  listHeading: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 11,
  },
  listHeadingLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  listTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: tokens.texto,
  },
  countBadge: {
    minWidth: 23,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 4,
    backgroundColor: tokens.primarioSuave,
    alignItems: 'center',
  },
  countText: {
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '600',
    color: tokens.primario,
  },
  resultsText: {
    fontSize: 11,
    color: tokens.textoSuave,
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
  listContentEmpty: {
    flexGrow: 1,
  },
  columnRow: {
    gap: 10,
    alignItems: 'stretch',
  },
  rowSeparator: {
    height: 10,
  },

  card: {
    padding: 12,
    borderWidth: 1,
    borderColor: tokens.borde,
    borderRadius: 6,
    backgroundColor: tokens.superficie,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 9,
  },
  blockIcon: {
    width: 32,
    height: 32,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: tokens.primarioSuave,
  },
  cardTitle: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '600',
    color: tokens.texto,
  },
  cardSubtitle: {
    marginTop: 2,
    fontSize: 11,
    lineHeight: 16,
    color: tokens.textoSuave,
  },
  moreButton: {
    width: 32,
    height: 32,
    flexShrink: 0,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: tokens.superficieElevada,
  },
  cardBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10,
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingVertical: 30,
    gap: 10,
  },
  emptyIcon: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    backgroundColor: tokens.primarioSuave,
    marginBottom: 3,
  },
  emptyTitle: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '600',
    color: tokens.texto,
    textAlign: 'center',
  },
  emptyDescription: {
    maxWidth: 370,
    fontSize: 12,
    lineHeight: 18,
    color: tokens.textoSuave,
    textAlign: 'center',
  },
  secondaryButton: {
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: tokens.borde,
    backgroundColor: tokens.superficie,
    marginTop: 3,
  },
  secondaryText: {
    fontSize: 12,
    fontWeight: '600',
    color: tokens.textoSuave,
  },

  modalBackdrop: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    backgroundColor: tokens.overlay,
  },
  sheetBackdrop: {
    justifyContent: 'flex-end',
    padding: 0,
  },
  modalCard: {
    width: '100%',
    maxWidth: 460,
    backgroundColor: tokens.superficie,
    borderRadius: 8,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: tokens.borde,
  },
  modalSheet: {
    maxWidth: 600,
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 14,
    borderBottomWidth: 1,
    borderBottomColor: tokens.borde,
  },
  modalTitle: {
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '600',
    color: tokens.texto,
  },
  modalSubtitle: {
    marginTop: 2,
    fontSize: 11,
    lineHeight: 15,
    color: tokens.textoSuave,
  },
  modalClose: {
    width: 32,
    height: 32,
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 6,
    backgroundColor: tokens.superficieElevada,
  },
  modalSearchContainer: {
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 8,
    minHeight: 56,
  },
  projectList: {
    flexGrow: 0,
    flexShrink: 1,
    maxHeight: 390,
  },
  projectListContent: {
    paddingHorizontal: 10,
    paddingBottom: 14,
  },
  projectOption: {
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 10,
    paddingVertical: 9,
    borderRadius: 6,
    marginVertical: 1,
  },
  projectOptionSelected: {
    backgroundColor: tokens.primarioSuave,
  },
  projectOptionText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
    color: tokens.texto,
  },
  projectOptionTextSelected: {
    fontWeight: '600',
    color: tokens.primario,
  },
  modalEmpty: {
    padding: 24,
    gap: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  successBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 6,
    backgroundColor: tokens.exitoSuave,
    borderWidth: 1,
    borderColor: tokens.exito,
    marginBottom: 12,
  },
  successBannerText: {
    fontSize: 13,
    fontWeight: '500',
    color: tokens.exito,
    flex: 1,
  },

  // In-Card Actions and Inline Editing/Deleting
  cardActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: tokens.borde,
  },
  cardActionBtn: {
    flex: 1,
    minHeight: 28,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 5,
    paddingHorizontal: 6,
    borderRadius: 6,
    borderWidth: 1,
  },
  cardActionBtnView: {
    backgroundColor: tokens.exitoSuave,
    borderColor: tokens.exito,
  },
  cardActionBtnEdit: {
    backgroundColor: tokens.infoSuave,
    borderColor: tokens.info,
  },
  cardActionBtnDelete: {
    backgroundColor: tokens.errorSuave,
    borderColor: tokens.error,
  },
  cardActionBtnText: {
    fontSize: 11,
    fontWeight: '600',
  },
  cardActiveInline: {
    borderColor: tokens.primario,
    borderWidth: 1.5,
    backgroundColor: tokens.superficie,
  },
  cardActiveDeleteInline: {
    borderColor: tokens.error,
    borderWidth: 1.5,
    backgroundColor: tokens.superficie,
  },
  inlineHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  inlineTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  inlineTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: tokens.primario,
  },
  inlineDeleteTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  inlineDeleteTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: tokens.error,
  },
  inlineCloseBtn: {
    padding: 3,
    borderRadius: 4,
  },
  inlineBody: {
    gap: 8,
  },
  inlineField: {
    gap: 3,
  },
  inlineLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: tokens.textoSuave,
  },
  inlineInput: {
    minHeight: 34,
    borderWidth: 1,
    borderColor: tokens.campoBorde,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
    fontSize: 13,
    color: tokens.texto,
    backgroundColor: tokens.campoFondo,
  },
  inlineDeleteText: {
    fontSize: 12,
    lineHeight: 16,
    color: tokens.textoSuave,
  },
  inlineErrorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    padding: 6,
    borderRadius: 5,
    backgroundColor: tokens.errorSuave,
    borderWidth: 1,
    borderColor: tokens.error,
  },
  inlineErrorText: {
    fontSize: 11,
    color: tokens.error,
    flex: 1,
  },
  inlineButtons: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
  inlineCancelBtn: {
    flex: 1,
    minHeight: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 6,
    backgroundColor: tokens.superficieSuave,
  },
  inlineCancelBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: tokens.textoSuave,
  },
  inlineSaveBtn: {
    flex: 1,
    minHeight: 32,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    borderRadius: 6,
    backgroundColor: tokens.primario,
  },
  inlineSaveBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: tokens.textoSobrePrimario,
  },
  inlineDangerBtn: {
    flex: 1,
    minHeight: 32,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    borderRadius: 6,
    backgroundColor: tokens.error,
  },
  inlineDangerBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: tokens.textoSobreError,
  },
  });
}