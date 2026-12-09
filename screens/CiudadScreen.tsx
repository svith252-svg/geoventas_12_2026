import { VentanaModal } from '../components/ui/VentanaModal';
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  TextInput,
  Platform,
  Alert,
  Switch,
} from 'react-native';
import {
  Building2,
  Plus,
  Search,
  RefreshCw,
  Compass,
  MapPin,
  Pencil,
  Trash2,
  CheckCircle,
  XCircle,
  X,
  Layers,
  Check,
} from 'lucide-react-native';
import { useTheme } from '../services/themeService';
import { useMarcoPaginaContext } from '../components/ui/MarcoPagina';
import { Layout } from '../constants/Layout';
import { Fonts } from '../constants/Typography';
import { Button, Input, Select, Card, AppModal, Toast, EmptyState } from '../components/ui';
import api from '../services/api';
import {
  Ciudad,
  RegistrarCiudadDto,
  ActualizarCiudadDto,
  Departamento,
  DepartamentoCatalogoOficial,
  Distrito,
  Provincia,
  UbicacionCatalogoOficial,
} from '../types';
import { SCREENS } from '../constants/Screens';

export interface CiudadScreenProps {
  onBack?: () => void;
  onNavigate?: (screenName: string, params?: any) => void;
  routeParams?: any;
}

export default function CiudadScreen({ onBack, onNavigate, routeParams }: CiudadScreenProps) {
  const { theme } = useTheme();
  const tokens = theme.tokens;
  const { estiloScrollContenido } = useMarcoPaginaContext();
  const styles = useMemo(() => crearEstilos(tokens), [tokens]);
  const [ciudades, setCiudades] = useState<Ciudad[]>([]);
  const [distritos, setDistritos] = useState<Distrito[]>([]);
  const [provincias, setProvincias] = useState<Provincia[]>([]);
  const [departamentos, setDepartamentos] = useState<Departamento[]>([]);
  const [departamentosCatalogo, setDepartamentosCatalogo] = useState<DepartamentoCatalogoOficial[]>([]);
  const [provinciasCatalogo, setProvinciasCatalogo] = useState<UbicacionCatalogoOficial[]>([]);
  const [distritosCatalogo, setDistritosCatalogo] = useState<UbicacionCatalogoOficial[]>([]);
  const [centrosPobladosCatalogo, setCentrosPobladosCatalogo] = useState<UbicacionCatalogoOficial[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Filtros en cascada superiores
  const [filtroProvinciaId, setFiltroProvinciaId] = useState<string>(() => {
    return routeParams?.provinciaId ? String(routeParams.provinciaId) : 'todos';
  });
  const [filtroDistritoId, setFiltroDistritoId] = useState<string>(() => {
    return routeParams?.distritoId ? String(routeParams.distritoId) : 'todos';
  });
  const [filtroEstado, setFiltroEstado] = useState<'todos' | 'activos' | 'inactivos'>('todos');

  // Modal Crear / Editar
  const [modalVisible, setModalVisible] = useState<boolean>(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [modalDepartamentoId, setModalDepartamentoId] = useState<string>('');
  const [modalProvinciaId, setModalProvinciaId] = useState<string>('');
  const [modalDistritoId, setModalDistritoId] = useState<string>('');
  const [centroPobladoCodigo, setCentroPobladoCodigo] = useState<string>('');
  const [nombre, setNombre] = useState<string>('');
  const [codigoPostal, setCodigoPostal] = useState<string>('');
  const [activo, setActivo] = useState<boolean>(true);
  const [isSaving, setIsSaving] = useState<boolean>(false);

  // Toast
  const [toastVisible, setToastVisible] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const [toastType, setToastType] = useState<'success' | 'error' | 'info'>('success');

  const showToast = (msg: string, type: 'success' | 'error' | 'info' = 'success') => {
    setToastMessage(msg);
    setToastType(type);
    setToastVisible(true);
  };

  const normalizarNombre = (valor: string) =>
    valor.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLocaleUpperCase();

  const cargarDatos = useCallback(async () => {
    setLoading(true);
    try {
      const [resCiudades, resDistritos, resProvincias, resDepartamentos, resCatalogoDepartamentos] = await Promise.all([
        api.getCiudades(),
        api.getDistritos(),
        api.getProvincias(),
        api.getDepartamentos(),
        api.getCatalogoOficialDepartamentos(),
      ]);

      if (resCiudades && resCiudades.success && Array.isArray(resCiudades.data)) {
        setCiudades(resCiudades.data);
      } else {
        setCiudades([]);
      }

      if (resDistritos && resDistritos.success && Array.isArray(resDistritos.data)) {
        setDistritos(resDistritos.data);
      } else {
        setDistritos([]);
      }

      if (resProvincias && resProvincias.success && Array.isArray(resProvincias.data)) {
        setProvincias(resProvincias.data);
      } else {
        setProvincias([]);
      }
      if (resDepartamentos.success && Array.isArray(resDepartamentos.data)) {
        setDepartamentos(resDepartamentos.data);
      } else {
        setDepartamentos([]);
        showToast(resDepartamentos.message || 'No se pudieron cargar los departamentos.', 'error');
      }
      if (resCatalogoDepartamentos.success && Array.isArray(resCatalogoDepartamentos.data)) {
        setDepartamentosCatalogo(resCatalogoDepartamentos.data);
      } else {
        setDepartamentosCatalogo([]);
        showToast(resCatalogoDepartamentos.message || 'No se pudo cargar el catálogo oficial del INEI.', 'error');
      }
    } catch (err: any) {
      showToast(err.message || 'Error al conectar con el servidor.', 'error');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    cargarDatos();
  }, [cargarDatos]);

  useEffect(() => {
    if (routeParams?.provinciaId) {
      setFiltroProvinciaId(String(routeParams.provinciaId));
    }
    if (routeParams?.distritoId) {
      setFiltroDistritoId(String(routeParams.distritoId));
    }
  }, [routeParams?.provinciaId, routeParams?.distritoId]);

  // Opciones de Provincias para filtro
  const provinciaFiltroOptions = useMemo(() => {
    return [
      { label: 'Todas las Provincias', value: 'todos' },
      ...provincias.map((p) => ({
        label: p.nombre + (p.departamento ? ` (${p.departamento})` : ''),
        value: String(p.id),
      })),
    ];
  }, [provincias]);

  // Distritos filtrados según la provincia elegida en el filtro
  const distritosDisponiblesFiltro = useMemo(() => {
    if (filtroProvinciaId === 'todos') {
      return distritos;
    }
    return distritos.filter((d) => String(d.provinciaId) === filtroProvinciaId);
  }, [distritos, filtroProvinciaId]);

  const distritoFiltroOptions = useMemo(() => {
    return [
      { label: 'Todos los Distritos', value: 'todos' },
      ...distritosDisponiblesFiltro.map((d) => ({
        label: `${d.nombre} (${d.provinciaNombre || ''})`,
        value: String(d.id),
      })),
    ];
  }, [distritosDisponiblesFiltro]);

  const departamentoOptions = useMemo(() =>
    departamentos.filter((departamento) => departamento.activo)
      .map((departamento) => ({ label: departamento.nombre, value: String(departamento.id) })),
  [departamentos]);

  const departamentoCatalogoSeleccionado = useMemo(() => {
    const departamento = departamentos.find((item) => String(item.id) === modalDepartamentoId);
    if (!departamento) return undefined;
    return departamentosCatalogo.find(
      (item) => normalizarNombre(item.nombre) === normalizarNombre(departamento.nombre)
    );
  }, [modalDepartamentoId, departamentos, departamentosCatalogo]);

  useEffect(() => {
    if (!departamentoCatalogoSeleccionado) {
      setProvinciasCatalogo([]);
      setDistritosCatalogo([]);
      setCentrosPobladosCatalogo([]);
      return;
    }

    let cancelado = false;
    api.getCatalogoOficialProvincias(departamentoCatalogoSeleccionado.codigo)
      .then((response) => {
        if (cancelado) return;
        if (response.success && Array.isArray(response.data)) {
          setProvinciasCatalogo(response.data);
        } else {
          setProvinciasCatalogo([]);
          showToast(response.message || 'No se pudo cargar el catálogo oficial de provincias.', 'error');
        }
      })
      .catch((error: Error) => {
        if (!cancelado) showToast(error.message || 'No se pudo cargar el catálogo oficial de provincias.', 'error');
      });

    return () => {
      cancelado = true;
    };
  }, [departamentoCatalogoSeleccionado]);

  const provinciaModalOptions = useMemo(() => {
    const departamento = departamentos.find((item) => String(item.id) === modalDepartamentoId);
    return provinciasCatalogo.map((item) => {
      const provincia = provincias.find((registro) =>
        normalizarNombre(registro.nombre) === normalizarNombre(item.nombre)
        && normalizarNombre(registro.departamento || '') === normalizarNombre(departamento?.nombre || '')
      );
      return provincia
        ? { label: item.nombre, value: String(provincia.id) }
        : null;
    }).filter((option): option is { label: string; value: string } => option !== null);
  }, [provincias, provinciasCatalogo, departamentos, modalDepartamentoId]);

  const provinciaCatalogoSeleccionada = useMemo(() => {
    const provincia = provincias.find((item) => String(item.id) === modalProvinciaId);
    if (!provincia) return undefined;
    return provinciasCatalogo.find(
      (item) => normalizarNombre(item.nombre) === normalizarNombre(provincia.nombre)
    );
  }, [modalProvinciaId, provincias, provinciasCatalogo]);

  useEffect(() => {
    if (!provinciaCatalogoSeleccionada) {
      setDistritosCatalogo([]);
      setCentrosPobladosCatalogo([]);
      return;
    }

    let cancelado = false;
    api.getCatalogoOficialDistritos(provinciaCatalogoSeleccionada.codigo)
      .then((response) => {
        if (cancelado) return;
        if (response.success && Array.isArray(response.data)) {
          setDistritosCatalogo(response.data);
        } else {
          setDistritosCatalogo([]);
          showToast(response.message || 'No se pudo cargar el catálogo oficial de distritos.', 'error');
        }
      })
      .catch((error: Error) => {
        if (!cancelado) showToast(error.message || 'No se pudo cargar el catálogo oficial de distritos.', 'error');
      });

    return () => {
      cancelado = true;
    };
  }, [provinciaCatalogoSeleccionada]);

  const distritosModalDisponibles = useMemo(() => {
    if (!modalProvinciaId) return [];
    return distritosCatalogo.map((item) => {
      const distrito = distritos.find((registro) =>
        String(registro.provinciaId) === modalProvinciaId
        && (registro.codigo === item.codigo
          || normalizarNombre(registro.nombre) === normalizarNombre(item.nombre))
      );
      return distrito ? { catalogo: item, registro: distrito } : null;
    }).filter((item): item is { catalogo: UbicacionCatalogoOficial; registro: Distrito } => item !== null);
  }, [distritos, distritosCatalogo, modalProvinciaId]);

  const distritoModalOptions = useMemo(() => {
    return distritosModalDisponibles.map(({ catalogo, registro }) => ({
      label: catalogo.nombre,
      value: String(registro.id),
    }));
  }, [distritosModalDisponibles]);

  const distritoCatalogoSeleccionado = useMemo(() => {
    const distrito = distritos.find((item) => String(item.id) === modalDistritoId);
    if (!distrito) return undefined;
    return distritosCatalogo.find(
      (item) => item.codigo === distrito.codigo
        || normalizarNombre(item.nombre) === normalizarNombre(distrito.nombre)
    );
  }, [modalDistritoId, distritos, distritosCatalogo]);

  useEffect(() => {
    if (!distritoCatalogoSeleccionado) {
      setCentrosPobladosCatalogo([]);
      setCentroPobladoCodigo('');
      return;
    }

    let cancelado = false;
    api.getCatalogoOficialCentrosPoblados(distritoCatalogoSeleccionado.codigo)
      .then((response) => {
        if (cancelado) return;
        if (response.success && Array.isArray(response.data)) {
          setCentrosPobladosCatalogo(response.data);
          const centroExistente = response.data.find(
            (item) => normalizarNombre(item.nombre) === normalizarNombre(nombre)
          );
          if (centroExistente) {
            setCentroPobladoCodigo(centroExistente.codigo);
            setNombre(centroExistente.nombre);
          } else if (!editingId) {
            setCentroPobladoCodigo('');
            setNombre('');
          }
        } else {
          setCentrosPobladosCatalogo([]);
          showToast(response.message || 'No se pudo cargar el catálogo oficial de centros poblados.', 'error');
        }
      })
      .catch((error: Error) => {
        if (!cancelado) showToast(error.message || 'No se pudo cargar el catálogo oficial de centros poblados.', 'error');
      });

    return () => {
      cancelado = true;
    };
  }, [distritoCatalogoSeleccionado, editingId]);

  const centroPobladoOptions = useMemo(
    () => centrosPobladosCatalogo.map((item) => ({ label: item.nombre, value: item.codigo })),
    [centrosPobladosCatalogo]
  );

  const handleModalDepartamentoChange = (value: string) => {
    setModalDepartamentoId(value);
    setModalProvinciaId('');
    setModalDistritoId('');
    setCentroPobladoCodigo('');
    setNombre('');
    setCodigoPostal('');
  };

  // Al cambiar provincia en filtro
  const handleProvinciaFiltroChange = (val: string) => {
    setFiltroProvinciaId(val);
    setFiltroDistritoId('todos');
  };

  // Al cambiar provincia en modal
  const handleModalProvinciaChange = (val: string) => {
    setModalProvinciaId(val);
    setModalDistritoId('');
    setCentroPobladoCodigo('');
    setNombre('');
    setCodigoPostal('');
  };

  const handleModalDistritoChange = (value: string) => {
    setModalDistritoId(value);
    setCentroPobladoCodigo('');
    setNombre('');
    setCodigoPostal('');
  };

  const handleCentroPobladoChange = (value: string) => {
    const seleccionado = centrosPobladosCatalogo.find((item) => item.codigo === value);
    setCentroPobladoCodigo(value);
    setNombre(seleccionado?.nombre || '');
  };

  const handleOpenCrear = () => {
    setEditingId(null);
    let initProv = filtroProvinciaId !== 'todos' ? filtroProvinciaId : provincias[0] ? String(provincias[0].id) : '';
    let initDist = filtroDistritoId !== 'todos' ? filtroDistritoId : '';

    if (initProv && !initDist) {
      const dists = distritos.filter((d) => String(d.provinciaId) === initProv);
      if (dists.length > 0) initDist = String(dists[0].id);
    }

    const provinciaInicial = provincias.find((item) => String(item.id) === initProv);
    const departamentoInicial = departamentos.find(
      (item) => normalizarNombre(item.nombre) === normalizarNombre(provinciaInicial?.departamento || '')
    );
    setModalDepartamentoId(departamentoInicial ? String(departamentoInicial.id) : '');
    setModalProvinciaId(initProv);
    setModalDistritoId(initDist);
    setCentroPobladoCodigo('');
    setNombre('');
    setCodigoPostal('');
    setActivo(true);
    if (!departamentoInicial) {
      showToast('Seleccione primero un departamento con provincias registradas.', 'info');
      return;
    }
    setModalVisible(true);
  };

  const handleOpenEditar = (c: Ciudad) => {
    setEditingId(c.id);
    const provincia = provincias.find((item) => item.id === c.provinciaId);
    const departamento = departamentos.find(
      (item) => normalizarNombre(item.nombre) === normalizarNombre(provincia?.departamento || '')
    );
    setModalDepartamentoId(departamento ? String(departamento.id) : '');
    setModalProvinciaId(c.provinciaId ? String(c.provinciaId) : '');
    setModalDistritoId(String(c.distritoId));
    setNombre(c.nombre);
    setCentroPobladoCodigo('');
    setCodigoPostal(c.codigoPostal || '');
    setActivo(c.activo);
    setModalVisible(true);
  };

  const handleGuardar = async () => {
    if (!modalDistritoId) {
      showToast('Seleccione el distrito de pertenencia.', 'error');
      return;
    }
    const centroSeleccionado = centrosPobladosCatalogo.find((item) => item.codigo === centroPobladoCodigo);
    if (!centroSeleccionado) {
      showToast('Seleccione un centro poblado del catálogo oficial del INEI.', 'error');
      return;
    }

    setIsSaving(true);
    try {
      const distIdNum = parseInt(modalDistritoId, 10);
      if (editingId) {
        const dto: ActualizarCiudadDto = {
          distritoId: distIdNum,
          nombre: centroSeleccionado.nombre,
          codigoPostal: codigoPostal.trim() || null,
          activo,
          empresaId: 1,
        };
        const res = await api.actualizarCiudad(editingId, dto);
        if (res.success) {
          showToast(`Ciudad "${nombre}" actualizada con éxito.`, 'success');
          setModalVisible(false);
          cargarDatos();
        } else {
          showToast(res.message || 'Error al actualizar ciudad.', 'error');
        }
      } else {
        const dto: RegistrarCiudadDto = {
          distritoId: distIdNum,
          nombre: centroSeleccionado.nombre,
          codigoPostal: codigoPostal.trim() || null,
          activo,
          empresaId: 1,
        };
        const res = await api.crearCiudad(dto);
        if (res.success) {
          showToast(`Ciudad "${nombre}" registrada con éxito.`, 'success');
          setModalVisible(false);
          cargarDatos();
        } else {
          showToast(res.message || 'Error al registrar ciudad.', 'error');
        }
      }
    } catch (err: any) {
      showToast(err.message || 'Error de conexión al guardar.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleEliminar = (c: Ciudad) => {
    VentanaModal.alerta(
      '¿Eliminar Ciudad / Localidad?',
      `¿Desea eliminar "${c.nombre}" (${c.distritoNombre})?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: async () => {
            try {
              const res = await api.eliminarCiudad(c.id);
              if (res.success) {
                showToast(`Ciudad "${c.nombre}" eliminada.`, 'success');
                cargarDatos();
              } else {
                showToast(res.message || 'No se pudo eliminar.', 'error');
              }
            } catch (err: any) {
              showToast(err.message || 'Error al eliminar.', 'error');
            }
          },
        },
      ]
    );
  };

  // Filtrado final
  const ciudadesFiltradas = useMemo(() => {
    return ciudades.filter((c) => {
      if (filtroProvinciaId !== 'todos' && String(c.provinciaId) !== filtroProvinciaId) {
        return false;
      }
      if (filtroDistritoId !== 'todos' && String(c.distritoId) !== filtroDistritoId) {
        return false;
      }

      const matchSearch =
        c.nombre.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (c.distritoNombre && c.distritoNombre.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (c.provinciaNombre && c.provinciaNombre.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (c.codigoPostal && c.codigoPostal.toLowerCase().includes(searchQuery.toLowerCase()));

      if (!matchSearch) return false;

      if (filtroEstado === 'activos') return c.activo;
      if (filtroEstado === 'inactivos') return !c.activo;
      return true;
    });
  }, [ciudades, filtroProvinciaId, filtroDistritoId, searchQuery, filtroEstado]);

  // Métricas
  const totalActivas = useMemo(() => ciudades.filter((c) => c.activo).length, [ciudades]);
  const totalDistritosCubiertos = useMemo(() => {
    const set = new Set(ciudades.map((c) => c.distritoId));
    return set.size;
  }, [ciudades]);
  const totalProvinciasCubiertas = useMemo(() => {
    const set = new Set(ciudades.map((c) => c.provinciaId));
    return set.size;
  }, [ciudades]);

  return (
    <View style={styles.container}>
      <Toast
        visible={toastVisible}
        message={toastMessage}
        type={toastType}
        onDismiss={() => setToastVisible(false)}
      />

      {/* HEADER */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <View style={styles.headerIconCircle}>
            <Building2 size={22} color={tokens.primario} />
          </View>
          <View>
            <Text style={styles.headerTitle}>Gestión de Ciudades / Localidades</Text>
            <Text style={styles.headerSubtitle}>
              Sectores, urbanizaciones y centros poblados vinculados a cada distrito
            </Text>
          </View>
        </View>

        <View style={styles.headerActions}>
          <Button
            title="Ver Distritos"
            variant="outline"
            size="sm"
            icon={<MapPin size={14} color={tokens.primario} />}
            onPress={() => onNavigate?.(SCREENS.DISTRITOS)}
          />
          <Button
            title="Actualizar"
            variant="outline"
            size="sm"
            icon={<RefreshCw size={14} color={tokens.primario} />}
            onPress={cargarDatos}
            loading={loading}
          />
          <Button
            title="Nueva Ciudad"
            variant="primary"
            size="sm"
            icon={<Plus size={15} color={tokens.textoSobrePrimario} />}
            onPress={handleOpenCrear}
          />
        </View>
      </View>

      <ScrollView contentContainerStyle={[styles.scrollContent, estiloScrollContenido]}>
        {/* MÉTRICAS */}
        <View style={styles.metricsRow}>
          <View style={styles.metricCard}>
            <View style={styles.metricIconWrap}>
              <Building2 size={18} color={tokens.primario} />
            </View>
            <View>
              <Text style={styles.metricLabel}>Total Ciudades / Sectores</Text>
              <Text style={styles.metricVal}>{ciudades.length}</Text>
            </View>
          </View>

          <View style={styles.metricCard}>
            <View style={styles.metricIconWrap}>
              <CheckCircle size={18} color={tokens.primario} />
            </View>
            <View>
              <Text style={styles.metricLabel}>Ciudades Activas</Text>
              <Text style={styles.metricVal}>{totalActivas}</Text>
            </View>
          </View>

          <View style={styles.metricCard}>
            <View style={styles.metricIconWrap}>
              <MapPin size={18} color={tokens.primario} />
            </View>
            <View>
              <Text style={styles.metricLabel}>Distritos Cubiertos</Text>
              <Text style={styles.metricVal}>{totalDistritosCubiertos}</Text>
            </View>
          </View>

          <View style={styles.metricCard}>
            <View style={styles.metricIconWrap}>
              <Compass size={18} color={tokens.primario} />
            </View>
            <View>
              <Text style={styles.metricLabel}>Provincias Cubiertas</Text>
              <Text style={styles.metricVal}>{totalProvinciasCubiertas}</Text>
            </View>
          </View>
        </View>

        {/* FILTROS EN CASCADA (PROVINCIA -> DISTRITO) */}
        <Card style={styles.filterCard}>
          <View style={styles.filterGrid}>
            {/* 1. Provincia */}
            <View style={styles.selectCol}>
              <Select
                label="1. Filtrar Provincia"
                value={filtroProvinciaId}
                options={provinciaFiltroOptions}
                onChange={handleProvinciaFiltroChange}
                compact={true}
                searchable={true}
              />
            </View>

            {/* 2. Distrito (Depende de Provincia) */}
            <View style={styles.selectCol}>
              <Select
                label="2. Filtrar Distrito"
                value={filtroDistritoId}
                options={distritoFiltroOptions}
                onChange={setFiltroDistritoId}
                compact={true}
                searchable={true}
                disabled={distritoFiltroOptions.length <= 1}
              />
            </View>

            {/* 3. Búsqueda por texto */}
            <View style={styles.searchCol}>
              <Text style={styles.filterLabel}>Buscar Ciudad</Text>
              <View style={styles.searchInputWrap}>
                <Search size={15} color={tokens.campoPlaceholder} style={styles.searchIcon} />
                <TextInput
                  style={styles.searchInput}
                  placeholder="Buscar por ciudad, código postal..."
                  placeholderTextColor={tokens.campoPlaceholder}
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                />
                {searchQuery.length > 0 && (
                  <TouchableOpacity onPress={() => setSearchQuery('')}>
                    <X size={14} color={tokens.campoPlaceholder} />
                  </TouchableOpacity>
                )}
              </View>
            </View>

            {/* 4. Estado */}
            <View style={styles.statusCol}>
              <Text style={styles.filterLabel}>Estado</Text>
              <View style={styles.filterPills}>
                {(['todos', 'activos', 'inactivos'] as const).map((estado) => {
                  const isSelected = filtroEstado === estado;
                  return (
                    <TouchableOpacity
                      key={estado}
                      style={[styles.filterPill, isSelected && styles.filterPillActive]}
                      onPress={() => setFiltroEstado(estado)}
                    >
                      <Text
                        style={[
                          styles.filterPillText,
                          isSelected && styles.filterPillTextActive,
                        ]}
                      >
                        {estado === 'todos' ? 'Todas' : estado === 'activos' ? 'Activas' : 'Inactivas'}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          </View>
        </Card>

        {/* TABLA PRINCIPAL DE CIUDADES */}
        <Card style={styles.tableCard}>
          <View style={styles.tableHeaderRow}>
            <Text style={[styles.thText, { flex: 2 }]}>CIUDAD / SECTOR</Text>
            <Text style={[styles.thText, { flex: 1.5 }]}>DISTRITO (PADRE)</Text>
            <Text style={[styles.thText, { flex: 1.3 }]}>PROVINCIA</Text>
            <Text style={[styles.thText, { width: 100, textAlign: 'center' }]}>CÓDIGO POSTAL</Text>
            <Text style={[styles.thText, { width: 90, textAlign: 'center' }]}>ESTADO</Text>
            <Text style={[styles.thText, { width: 110, textAlign: 'right' }]}>ACCIONES</Text>
          </View>

          {loading ? (
            <View style={styles.loadingBox}>
              <ActivityIndicator size="large" color={tokens.primario} />
              <Text style={styles.loadingTxt}>Cargando catálogo de ciudades...</Text>
            </View>
          ) : ciudadesFiltradas.length === 0 ? (
            <EmptyState
              title="No se encontraron ciudades"
              description={
                searchQuery || filtroProvinciaId !== 'todos' || filtroDistritoId !== 'todos'
                  ? 'No hay ciudades o sectores que coincidan con los filtros seleccionados.'
                  : 'Presiona "Nueva Ciudad" para registrar la primera.'
              }
              actionLabel="Registrar Ciudad"
              onAction={handleOpenCrear}
            />
          ) : (
            ciudadesFiltradas.map((c, idx) => (
              <View
                key={c.id}
                style={[
                  styles.tableRow,
                  idx % 2 === 1 && styles.tableRowAlt,
                ]}
              >
                {/* Nombre y Empresa */}
                <View style={[styles.tdCell, { flex: 2, flexDirection: 'column', justifyContent: 'center' }]}>
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <View style={styles.rowDot} />
                    <Text style={styles.tdTextBold}>{c.nombre}</Text>
                  </View>
                  {(c.empresa || c.empresaNombre) ? (
                    <Text style={{ fontSize: 11, color: tokens.primario, marginTop: 2, marginLeft: 12 }}>
                      🏢 {c.empresa || c.empresaNombre}
                    </Text>
                  ) : null}
                </View>

                {/* Distrito */}
                <View style={[styles.tdCell, { flex: 1.5 }]}>
                  <View style={styles.distritoBadge}>
                    <MapPin size={12} color={tokens.primario} style={{ marginRight: 5 }} />
                    <Text style={styles.distritoBadgeText}>{c.distritoNombre || 'Distrito'}</Text>
                  </View>
                </View>

                {/* Provincia */}
                <View style={[styles.tdCell, { flex: 1.3 }]}>
                  <View style={styles.provinciaBadge}>
                    <Compass size={12} color={tokens.textoSuave} style={{ marginRight: 5 }} />
                    <Text style={styles.provinciaBadgeText}>{c.provinciaNombre || 'Provincia'}</Text>
                  </View>
                </View>

                {/* Código Postal */}
                <View style={[styles.tdCell, { width: 100, alignItems: 'center' }]}>
                  <View style={styles.codeBadge}>
                    <Text style={styles.codeBadgeText}>{c.codigoPostal || '—'}</Text>
                  </View>
                </View>

                {/* Estado */}
                <View style={[styles.tdCell, { width: 90, alignItems: 'center' }]}>
                  <View style={[styles.statusBadge, c.activo ? styles.statusActive : styles.statusInactive]}>
                    <Text style={[styles.statusText, c.activo ? styles.statusTextActive : styles.statusTextInactive]}>
                      {c.activo ? 'Activa' : 'Inactiva'}
                    </Text>
                  </View>
                </View>

                {/* Acciones */}
                <View style={[styles.tdCell, { width: 110, flexDirection: 'row', justifyContent: 'flex-end', gap: 6 }]}>
                  <TouchableOpacity
                    style={[styles.actionBtn, styles.actionBtnEdit]}
                    onPress={() => handleOpenEditar(c)}
                  >
                    <Pencil size={14} color={tokens.primario} />
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.actionBtn, styles.actionBtnDelete]}
                    onPress={() => handleEliminar(c)}
                  >
                    <Trash2 size={14} color={tokens.error} />
                  </TouchableOpacity>
                </View>
              </View>
            ))
          )}
        </Card>
      </ScrollView>

      {/* MODAL CREAR / EDITAR CIUDAD */}
      <AppModal
        visible={modalVisible}
        onClose={() => setModalVisible(false)}
        size="sm"
      >
        <AppModal.Header
          title={editingId ? 'Editar Ciudad / Sector' : 'Nueva Ciudad / Localidad'}
          subtitle={
            editingId
              ? 'Modifica los datos de la ciudad y su distrito dependiente'
              : 'Registra una nueva localidad dependiente de un distrito'
          }
          icon={editingId ? <Pencil size={18} color={tokens.primario} /> : <Plus size={18} color={tokens.primario} />}
          onClose={() => setModalVisible(false)}
        />
        <AppModal.Body>
          <View style={styles.formContainer}>
            <Select
              label="1. Departamento"
              value={modalDepartamentoId}
              options={departamentoOptions}
              onChange={handleModalDepartamentoChange}
              placeholder="Seleccionar departamento..."
              searchable
              required
            />

            <Select
              label="2. Provincia"
              value={modalProvinciaId}
              options={provinciaModalOptions}
              onChange={handleModalProvinciaChange}
              placeholder={modalDepartamentoId ? 'Seleccionar provincia...' : 'Primero seleccione departamento'}
              disabled={!modalDepartamentoId || provinciaModalOptions.length === 0}
              searchable
              required
            />

            <Select
              label="3. Distrito"
              value={modalDistritoId}
              options={distritoModalOptions}
              onChange={handleModalDistritoChange}
              placeholder={modalProvinciaId ? 'Seleccionar distrito...' : 'Primero seleccione provincia'}
              disabled={!modalProvinciaId || distritoModalOptions.length === 0}
              searchable
              required
            />

            <Select
              label="4. Centro poblado / Ciudad"
              value={centroPobladoCodigo}
              options={centroPobladoOptions}
              onChange={handleCentroPobladoChange}
              placeholder={modalDistritoId ? 'Seleccionar centro poblado...' : 'Primero seleccione distrito'}
              disabled={!modalDistritoId || centroPobladoOptions.length === 0}
              searchable
              required={true}
            />

            <Input
              label="Código Postal"
              value={codigoPostal}
              editable={false}
              placeholder="Se completará desde el catálogo oficial del MTC"
              helperText="Dato oficial; no editable."
            />

            {/* Switch de Encendido y Apagado: Ciudad Activa (Prendido / Apagado) */}
            <TouchableOpacity
              style={[styles.switchCard, activo ? styles.switchCardOn : styles.switchCardOff]}
              activeOpacity={0.85}
              onPress={() => setActivo(!activo)}
            >
              <View style={{ flex: 1, paddingRight: 10 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 3 }}>
                  <Text style={styles.switchTitle}>Ciudad Activa</Text>
                  <View style={[styles.switchBadge, activo ? styles.switchBadgeOn : styles.switchBadgeOff]}>
                    <View style={[styles.switchDot, { backgroundColor: activo ? tokens.exito : tokens.error }]} />
                    <Text style={[styles.switchBadgeText, { color: activo ? tokens.exito : tokens.error }]}>
                      {activo ? 'PRENDIDO' : 'APAGADO'}
                    </Text>
                  </View>
                </View>
                <Text style={styles.switchDesc}>
                  {activo
                    ? 'Prendido: Ciudad habilitada para asociar a proyectos inmobiliarios y direcciones'
                    : 'Apagado: Ciudad deshabilitada temporalmente en el sistema'}
                </Text>
              </View>

              <Switch
                value={activo}
                onValueChange={setActivo}
                trackColor={{ false: tokens.campoDeshabilitado, true: tokens.exitoSuave }}
                thumbColor={activo ? tokens.exito : tokens.textoDeshabilitado}
              />
            </TouchableOpacity>
          </View>
        </AppModal.Body>
        <AppModal.Footer>
          <Button
            title={editingId ? 'Guardar Cambios' : 'Registrar Ciudad'}
            variant="primary"
            onPress={handleGuardar}
            loading={isSaving}
          />
          <Button
            title="Cancelar"
            variant="outline"
            onPress={() => setModalVisible(false)}
            disabled={isSaving}
          />
        </AppModal.Footer>
      </AppModal>
    </View>
  );
}

const crearEstilos = (tokens: any) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: tokens.superficie,
  },
  header: {
    backgroundColor: tokens.superficie,
    borderBottomWidth: 1,
    borderBottomColor: tokens.borde,
    paddingHorizontal: Layout.pagePadding,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 12,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  headerIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 8,
    backgroundColor: tokens.primarioSuave,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: tokens.borde,
  },
  headerTitle: {
    fontSize: 18,
    fontFamily: Fonts.bold,
    color: tokens.texto,
  },
  headerSubtitle: {
    fontSize: 13,
    color: tokens.textoSuave,
    marginTop: 2,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  scrollContent: {
    padding: Layout.pagePadding,
    paddingBottom: 40,
    gap: 16,
  },
  metricsRow: {
    flexDirection: 'row',
    gap: 12,
    flexWrap: 'wrap',
  },
  metricCard: {
    flex: 1,
    minWidth: 160,
    backgroundColor: tokens.tablaCabeceraFondo || tokens.superficieSuave,
    borderRadius: 8,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderColor: tokens.borde,
  },
  metricIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: tokens.primarioSuave,
    borderWidth: 1,
    borderColor: tokens.borde,
  },
  metricLabel: {
    fontSize: 12,
    color: tokens.textoSuave,
    fontWeight: '500',
  },
  metricVal: {
    fontSize: 18,
    fontFamily: Fonts.bold,
    color: tokens.texto,
    marginTop: 2,
  },
  filterCard: {
    padding: 14,
    backgroundColor: tokens.tablaCabeceraFondo || tokens.superficieSuave,
    borderWidth: 1,
    borderColor: tokens.borde,
    borderRadius: 8,
    boxShadow: 'none',
    elevation: 0,
  },
  filterGrid: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    flexWrap: 'wrap',
    gap: 12,
  },
  selectCol: {
    flex: 1.1,
    minWidth: 180,
  },
  searchCol: {
    flex: 1.4,
    minWidth: 200,
  },
  statusCol: {
    minWidth: 180,
  },
  filterLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: tokens.texto,
    marginBottom: 6,
  },
  searchInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: tokens.superficie,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: tokens.borde,
    paddingHorizontal: 10,
    height: 36,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: tokens.texto,
    outlineStyle: 'none' as any,
  },
  filterPills: {
    flexDirection: 'row',
    gap: 6,
    height: 36,
    alignItems: 'center',
  },
  filterPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    backgroundColor: tokens.superficie,
    borderWidth: 1,
    borderColor: tokens.borde,
  },
  filterPillActive: {
    backgroundColor: tokens.primario,
    borderColor: tokens.primario,
  },
  filterPillText: {
    fontSize: 12,
    fontWeight: '500',
    color: tokens.textoSuave,
  },
  filterPillTextActive: {
    color: tokens.textoSobrePrimario,
  },
  tableCard: {
    padding: 0,
    overflow: 'hidden',
    backgroundColor: tokens.superficie,
    borderWidth: 1,
    borderColor: tokens.borde,
    borderRadius: 8,
    boxShadow: 'none',
    elevation: 0,
  },
  tableHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: tokens.tablaCabeceraFondo || tokens.superficieSuave,
    borderBottomWidth: 1,
    borderBottomColor: tokens.borde,
    paddingVertical: 10,
    paddingHorizontal: 14,
  },
  thText: {
    fontSize: 11,
    fontFamily: Fonts.bold,
    color: tokens.textoSuave,
    letterSpacing: 0.5,
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    borderBottomColor: tokens.borde,
    backgroundColor: tokens.superficie,
  },
  tableRowAlt: {
    backgroundColor: tokens.tablaCabeceraFondo || tokens.superficieSuave,
  },
  tdCell: {
    justifyContent: 'center',
  },
  rowDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: tokens.primario,
    marginRight: 10,
  },
  tdTextBold: {
    fontSize: 13,
    fontFamily: Fonts.bold,
    color: tokens.texto,
  },
  distritoBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: tokens.primarioSuave,
    borderWidth: 1,
    borderColor: tokens.borde,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
  },
  distritoBadgeText: {
    fontSize: 12,
    fontWeight: '500',
    color: tokens.primario,
  },
  provinciaBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: tokens.tablaCabeceraFondo || tokens.superficieSuave,
    borderWidth: 1,
    borderColor: tokens.borde,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
  },
  provinciaBadgeText: {
    fontSize: 12,
    fontWeight: '500',
    color: tokens.texto,
  },
  codeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
    backgroundColor: tokens.tablaCabeceraFondo || tokens.superficieSuave,
    borderWidth: 1,
    borderColor: tokens.borde,
  },
  codeBadgeText: {
    fontSize: 12,
    fontFamily: Fonts.medium,
    color: tokens.textoSuave,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
  },
  statusActive: {
    backgroundColor: tokens.exitoSuave,
    borderWidth: 1,
    borderColor: tokens.exito,
  },
  statusInactive: {
    backgroundColor: tokens.errorSuave,
    borderWidth: 1,
    borderColor: tokens.error,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '600',
  },
  statusTextActive: {
    color: tokens.exito,
  },
  statusTextInactive: {
    color: tokens.error,
  },
  actionBtn: {
    width: 30,
    height: 30,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: tokens.borde,
    backgroundColor: tokens.tablaCabeceraFondo || tokens.superficieSuave,
  },
  actionBtnEdit: {
    backgroundColor: tokens.tablaCabeceraFondo || tokens.superficieSuave,
  },
  actionBtnDelete: {
    backgroundColor: tokens.errorSuave,
    borderColor: tokens.error,
  },
  loadingBox: {
    padding: 40,
    alignItems: 'center',
    gap: 12,
  },
  loadingTxt: {
    fontSize: 13,
    color: tokens.textoSuave,
  },
  formContainer: {
    gap: 12,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 6,
    paddingVertical: 6,
  },
  checkbox: {
    width: 18,
    height: 18,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: tokens.borde,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: tokens.superficie,
  },
  checkboxActive: {
    backgroundColor: tokens.primario,
    borderColor: tokens.primario,
  },
  toggleLabel: {
    fontSize: 13,
    fontFamily: Fonts.bold,
    color: tokens.texto,
  },
  toggleDesc: {
    fontSize: 11,
    color: tokens.textoSuave,
    marginTop: 1,
  },
  switchCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    marginTop: 6,
  },
  switchCardOn: {
    backgroundColor: tokens.exitoSuave,
    borderColor: tokens.exito,
  },
  switchCardOff: {
    backgroundColor: tokens.superficieSuave,
    borderColor: tokens.borde,
  },
  switchTitle: {
    fontSize: 13,
    fontFamily: Fonts.bold,
    color: tokens.texto,
  },
  switchBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  switchBadgeOn: {
    backgroundColor: tokens.exitoSuave,
  },
  switchBadgeOff: {
    backgroundColor: tokens.errorSuave,
  },
  switchDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  switchBadgeText: {
    fontSize: 10,
    fontFamily: Fonts.bold,
    letterSpacing: 0.5,
  },
  switchDesc: {
    fontSize: 11,
    color: tokens.textoSuave,
    marginTop: 1,
    lineHeight: 15,
  },
});
