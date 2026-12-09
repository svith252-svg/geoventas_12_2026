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
  MapPin,
  Plus,
  Search,
  RefreshCw,
  Compass,
  Pencil,
  Trash2,
  CheckCircle,
  XCircle,
  X,
  Layers,
  Building2,
  Check,
  ChevronRight,
} from 'lucide-react-native';
import { useTheme } from '../services/themeService';
import { useMarcoPaginaContext } from '../components/ui/MarcoPagina';
import { Layout } from '../constants/Layout';
import { Fonts } from '../constants/Typography';
import { Button, Input, Select, Card, AppModal, Toast, EmptyState } from '../components/ui';
import api from '../services/api';
import {
  Departamento,
  DepartamentoCatalogoOficial,
  Distrito,
  RegistrarDistritoDto,
  ActualizarDistritoDto,
  Provincia,
  UbicacionCatalogoOficial,
} from '../types';
import { SCREENS } from '../constants/Screens';

export interface DistritoScreenProps {
  onBack?: () => void;
  onNavigate?: (screenName: string, params?: any) => void;
  routeParams?: any;
}

export default function DistritoScreen({ onBack, onNavigate, routeParams }: DistritoScreenProps) {
  const { theme } = useTheme();
  const tokens = theme.tokens;
  const { estiloScrollContenido } = useMarcoPaginaContext();
  const styles = useMemo(() => crearEstilos(tokens), [tokens]);
  const [distritos, setDistritos] = useState<Distrito[]>([]);
  const [provincias, setProvincias] = useState<Provincia[]>([]);
  const [departamentos, setDepartamentos] = useState<Departamento[]>([]);
  const [departamentosCatalogo, setDepartamentosCatalogo] = useState<DepartamentoCatalogoOficial[]>([]);
  const [provinciasCatalogo, setProvinciasCatalogo] = useState<UbicacionCatalogoOficial[]>([]);
  const [distritosCatalogo, setDistritosCatalogo] = useState<UbicacionCatalogoOficial[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedProvinciaFiltro, setSelectedProvinciaFiltro] = useState<string>(() => {
    return routeParams?.provinciaId ? String(routeParams.provinciaId) : 'todos';
  });
  const [filtroEstado, setFiltroEstado] = useState<'todos' | 'activos' | 'inactivos'>('todos');

  // Modal Crear / Editar
  const [modalVisible, setModalVisible] = useState<boolean>(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [modalDepartamentoId, setModalDepartamentoId] = useState<string>('');
  const [modalProvinciaId, setModalProvinciaId] = useState<string>('');
  const [distritoCatalogoCodigo, setDistritoCatalogoCodigo] = useState<string>('');
  const [nombre, setNombre] = useState<string>('');
  const [codigo, setCodigo] = useState<string>('');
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
      const [resDistritos, resProvincias, resDepartamentos, resCatalogoDepartamentos] = await Promise.all([
        api.getDistritos(),
        api.getProvincias(),
        api.getDepartamentos(),
        api.getCatalogoOficialDepartamentos(),
      ]);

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
      setModalProvinciaId('');
      setDistritoCatalogoCodigo('');
      return;
    }

    let cancelado = false;
    api.getCatalogoOficialProvincias(departamentoCatalogoSeleccionado.codigo)
      .then((response) => {
        if (cancelado) return;
        if (!response.success || !Array.isArray(response.data)) {
          setProvinciasCatalogo([]);
          showToast(response.message || 'No se pudo cargar el catálogo oficial de provincias.', 'error');
          return;
        }
        setProvinciasCatalogo(response.data);
        const provinciaActual = provincias.find(
          (provincia) => String(provincia.id) === modalProvinciaId
        );
        if (provinciaActual) {
          const provinciaOficial = response.data.find(
            (item) => normalizarNombre(item.nombre) === normalizarNombre(provinciaActual.nombre)
          );
          if (provinciaOficial) {
            api.getCatalogoOficialDistritos(provinciaOficial.codigo)
              .then((distritosResponse) => {
                if (cancelado) return;
                if (distritosResponse.success && Array.isArray(distritosResponse.data)) {
                  setDistritosCatalogo(distritosResponse.data);
                  const distritoExistente = distritosResponse.data.find(
                    (item) => normalizarNombre(item.nombre) === normalizarNombre(nombre)
                  );
                  if (distritoExistente) {
                    setDistritoCatalogoCodigo(distritoExistente.codigo);
                    setNombre(distritoExistente.nombre);
                    setCodigo(distritoExistente.codigo);
                  } else if (!editingId) {
                    setDistritoCatalogoCodigo('');
                    setNombre('');
                    setCodigo('');
                  }
                } else {
                  showToast(distritosResponse.message || 'No se pudo cargar el catálogo oficial de distritos.', 'error');
                }
              })
              .catch((error: Error) => {
                if (!cancelado) showToast(error.message || 'No se pudo cargar el catálogo oficial de distritos.', 'error');
              });
          }
        }
      })
      .catch((error: Error) => {
        if (!cancelado) showToast(error.message || 'No se pudo cargar el catálogo oficial de provincias.', 'error');
      });

    return () => {
      cancelado = true;
    };
  }, [departamentoCatalogoSeleccionado, modalProvinciaId, provincias, editingId]);

  useEffect(() => {
    cargarDatos();
  }, [cargarDatos]);

  useEffect(() => {
    if (routeParams?.provinciaId) {
      setSelectedProvinciaFiltro(String(routeParams.provinciaId));
    }
  }, [routeParams?.provinciaId]);

  const provinciaOptions = useMemo(() => {
    return [
      { label: 'Todas las Provincias', value: 'todos' },
      ...provincias.map((p) => ({
        label: p.nombre + (p.departamento ? ` (${p.departamento})` : ''),
        value: String(p.id),
      })),
    ];
  }, [provincias]);

  const provinciaModalOptions = useMemo(() => {
    const provinciasCatalogadas = provinciasCatalogo.filter((item) =>
      provincias.some((provincia) =>
        normalizarNombre(provincia.nombre) === normalizarNombre(item.nombre)
        && normalizarNombre(provincia.departamento || '') === normalizarNombre(
          departamentos.find((departamento) => String(departamento.id) === modalDepartamentoId)?.nombre || ''
        )
      )
    );
    return provinciasCatalogadas.map((item) => {
      const provincia = provincias.find(
        (registro) => normalizarNombre(registro.nombre) === normalizarNombre(item.nombre)
          && normalizarNombre(registro.departamento || '') === normalizarNombre(
            departamentos.find((departamento) => String(departamento.id) === modalDepartamentoId)?.nombre || ''
          )
      );
      return {
        label: item.nombre,
        value: provincia ? String(provincia.id) : '',
      };
    }).filter((option) => option.value);
  }, [provincias, provinciasCatalogo, departamentos, modalDepartamentoId]);

  const distritoModalOptions = useMemo(() => {
    return distritosCatalogo.map((distrito) => ({
      label: distrito.nombre,
      value: distrito.codigo,
    }));
  }, [distritosCatalogo]);

  const departamentoOptions = useMemo(() =>
    departamentos.filter((departamento) => departamento.activo)
      .map((departamento) => ({ label: departamento.nombre, value: String(departamento.id) })),
  [departamentos]);

  const handleOpenCrear = () => {
    setEditingId(null);
    const provinciaInicial = provincias.find(
      (provincia) => String(provincia.id) === selectedProvinciaFiltro
    ) || provincias[0];
    const departamentoInicial = departamentos.find(
      (departamento) => normalizarNombre(departamento.nombre) === normalizarNombre(provinciaInicial?.departamento || '')
    );
    setModalDepartamentoId(departamentoInicial ? String(departamentoInicial.id) : '');
    setModalProvinciaId(provinciaInicial ? String(provinciaInicial.id) : '');
    setDistritoCatalogoCodigo('');
    setNombre('');
    setCodigo('');
    setActivo(true);
    if (!departamentoInicial) {
      showToast('Seleccione primero un departamento con provincias registradas.', 'info');
      return;
    }
    setModalVisible(true);
  };

  const handleOpenEditar = (d: Distrito) => {
    setEditingId(d.id);
    const provincia = provincias.find((item) => item.id === d.provinciaId);
    const departamento = departamentos.find(
      (item) => normalizarNombre(item.nombre) === normalizarNombre(provincia?.departamento || '')
    );
    setModalDepartamentoId(departamento ? String(departamento.id) : '');
    setModalProvinciaId(String(d.provinciaId));
    setDistritoCatalogoCodigo('');
    setNombre(d.nombre);
    setCodigo(d.codigo || '');
    setActivo(d.activo);
    setModalVisible(true);
  };

  const handleDepartamentoChange = (value: string) => {
    setModalDepartamentoId(value);
    setModalProvinciaId('');
    setDistritoCatalogoCodigo('');
    setDistritosCatalogo([]);
    setNombre('');
    setCodigo('');
  };

  const handleProvinciaChange = (value: string) => {
    setModalProvinciaId(value);
    setDistritoCatalogoCodigo('');
    setDistritosCatalogo([]);
    setNombre('');
    setCodigo('');
  };

  const handleDistritoCatalogoChange = (value: string) => {
    const seleccionado = distritosCatalogo.find((item) => item.codigo === value);
    setDistritoCatalogoCodigo(value);
    setNombre(seleccionado?.nombre || '');
    setCodigo(seleccionado?.codigo || '');
  };

  const handleGuardar = async () => {
    if (!modalProvinciaId) {
      showToast('Seleccione una provincia para el distrito.', 'error');
      return;
    }
    const distritoSeleccionado = distritosCatalogo.find((item) => item.codigo === distritoCatalogoCodigo);
    if (!distritoSeleccionado) {
      showToast('Seleccione un distrito del catálogo oficial del INEI.', 'error');
      return;
    }

    setIsSaving(true);
    try {
      const provIdNum = parseInt(modalProvinciaId, 10);
      if (editingId) {
        const dto: ActualizarDistritoDto = {
          provinciaId: provIdNum,
          nombre: distritoSeleccionado.nombre,
          codigo: distritoSeleccionado.codigo,
          activo,
          empresaId: 1,
        };
        const res = await api.actualizarDistrito(editingId, dto);
        if (res.success) {
          showToast(`Distrito "${nombre}" actualizado con éxito.`, 'success');
          setModalVisible(false);
          cargarDatos();
        } else {
          showToast(res.message || 'Error al actualizar distrito.', 'error');
        }
      } else {
        const dto: RegistrarDistritoDto = {
          provinciaId: provIdNum,
          nombre: distritoSeleccionado.nombre,
          codigo: distritoSeleccionado.codigo,
          activo,
          empresaId: 1,
        };
        const res = await api.crearDistrito(dto);
        if (res.success) {
          showToast(`Distrito "${nombre}" registrado con éxito.`, 'success');
          setModalVisible(false);
          cargarDatos();
        } else {
          showToast(res.message || 'Error al registrar distrito.', 'error');
        }
      }
    } catch (err: any) {
      showToast(err.message || 'Error de conexión al guardar.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleEliminar = (d: Distrito) => {
    const advertencia = (d.totalCiudades ?? 0) > 0
      ? `\n\nATENCIÓN: Tiene ${d.totalCiudades} ciudades dependientes que también se eliminarán.`
      : '';

    VentanaModal.alerta(
      '¿Eliminar Distrito?',
      `¿Desea eliminar el distrito "${d.nombre}" (${d.provinciaNombre})?${advertencia}`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: async () => {
            try {
              const res = await api.eliminarDistrito(d.id);
              if (res.success) {
                showToast(`Distrito "${d.nombre}" eliminado.`, 'success');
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

  // Filtrado
  const distritosFiltrados = useMemo(() => {
    return distritos.filter((d) => {
      if (selectedProvinciaFiltro !== 'todos' && String(d.provinciaId) !== selectedProvinciaFiltro) {
        return false;
      }

      const matchSearch =
        d.nombre.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (d.provinciaNombre && d.provinciaNombre.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (d.codigo && d.codigo.toLowerCase().includes(searchQuery.toLowerCase()));

      if (!matchSearch) return false;

      if (filtroEstado === 'activos') return d.activo;
      if (filtroEstado === 'inactivos') return !d.activo;
      return true;
    });
  }, [distritos, selectedProvinciaFiltro, searchQuery, filtroEstado]);

  // Métricas
  const totalActivos = useMemo(() => distritos.filter((d) => d.activo).length, [distritos]);
  const totalCiudadesSum = useMemo(() => {
    return distritos.reduce((acc, curr) => acc + (curr.totalCiudades || 0), 0);
  }, [distritos]);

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
            <MapPin size={22} color={tokens.primario} />
          </View>
          <View>
            <Text style={styles.headerTitle}>Gestión de Distritos</Text>
            <Text style={styles.headerSubtitle}>
              Catálogo de distritos organizados por provincia para delimitación de proyectos
            </Text>
          </View>
        </View>

        <View style={styles.headerActions}>
          <Button
            title="Ver Provincias"
            variant="outline"
            size="sm"
            icon={<Compass size={14} color={tokens.primario} />}
            onPress={() => onNavigate?.(SCREENS.PROVINCIAS)}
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
            title="Nuevo Distrito"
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
              <MapPin size={18} color={tokens.primario} />
            </View>
            <View>
              <Text style={styles.metricLabel}>Total Distritos</Text>
              <Text style={styles.metricVal}>{distritos.length}</Text>
            </View>
          </View>

          <View style={styles.metricCard}>
            <View style={styles.metricIconWrap}>
              <CheckCircle size={18} color={tokens.primario} />
            </View>
            <View>
              <Text style={styles.metricLabel}>Distritos Activos</Text>
              <Text style={styles.metricVal}>{totalActivos}</Text>
            </View>
          </View>

          <View style={styles.metricCard}>
            <View style={styles.metricIconWrap}>
              <Compass size={18} color={tokens.primario} />
            </View>
            <View>
              <Text style={styles.metricLabel}>Provincias Cobertura</Text>
              <Text style={styles.metricVal}>{provincias.length}</Text>
            </View>
          </View>

          <View style={styles.metricCard}>
            <View style={styles.metricIconWrap}>
              <Building2 size={18} color={tokens.primario} />
            </View>
            <View>
              <Text style={styles.metricLabel}>Ciudades / Sectores</Text>
              <Text style={styles.metricVal}>{totalCiudadesSum}</Text>
            </View>
          </View>
        </View>

        {/* FILTROS Y SELECTOR DE PROVINCIA */}
        <Card style={styles.filterCard}>
          <View style={styles.filterGrid}>
            {/* Selector de Provincia Padre */}
            <View style={styles.provinciaSelectCol}>
              <Select
                label="Filtrar por Provincia"
                value={selectedProvinciaFiltro}
                options={provinciaOptions}
                onChange={setSelectedProvinciaFiltro}
                compact={true}
                searchable={true}
              />
            </View>

            {/* Búsqueda */}
            <View style={styles.searchCol}>
              <Text style={styles.filterLabel}>Buscar Distrito</Text>
              <View style={styles.searchInputWrap}>
                <Search size={15} color={tokens.campoPlaceholder} style={styles.searchIcon} />
                <TextInput
                  style={styles.searchInput}
                  placeholder="Buscar por nombre, código UBIGEO..."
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

            {/* Filtro por Estado */}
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
                        {estado === 'todos' ? 'Todos' : estado === 'activos' ? 'Activos' : 'Inactivos'}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          </View>
        </Card>

        {/* TABLA PRINCIPAL DE DISTRITOS */}
        <Card style={styles.tableCard}>
          <View style={styles.tableHeaderRow}>
            <Text style={[styles.thText, { flex: 2 }]}>DISTRITO</Text>
            <Text style={[styles.thText, { flex: 1.5 }]}>PROVINCIA (PADRE)</Text>
            <Text style={[styles.thText, { width: 100, textAlign: 'center' }]}>UBIGEO</Text>
            <Text style={[styles.thText, { width: 140, textAlign: 'center' }]}>CIUDADES</Text>
            <Text style={[styles.thText, { width: 90, textAlign: 'center' }]}>ESTADO</Text>
            <Text style={[styles.thText, { width: 150, textAlign: 'right' }]}>ACCIONES</Text>
          </View>

          {loading ? (
            <View style={styles.loadingBox}>
              <ActivityIndicator size="large" color={tokens.primario} />
              <Text style={styles.loadingTxt}>Cargando catálogo de distritos...</Text>
            </View>
          ) : distritosFiltrados.length === 0 ? (
            <EmptyState
              title="No se encontraron distritos"
              description={
                searchQuery || selectedProvinciaFiltro !== 'todos'
                  ? 'No hay distritos que coincidan con los filtros aplicados.'
                  : 'Presiona "Nuevo Distrito" para registrar el primero.'
              }
              actionLabel="Registrar Distrito"
              onAction={handleOpenCrear}
            />
          ) : (
            distritosFiltrados.map((d, idx) => (
              <View
                key={d.id}
                style={[
                  styles.tableRow,
                  idx % 2 === 1 && styles.tableRowAlt,
                ]}
              >
                {/* Nombre y Empresa */}
                <View style={[styles.tdCell, { flex: 2, flexDirection: 'column', justifyContent: 'center' }]}>
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <View style={styles.rowDot} />
                    <Text style={styles.tdTextBold}>{d.nombre}</Text>
                  </View>
                  {(d.empresa || d.empresaNombre) ? (
                    <Text style={{ fontSize: 11, color: tokens.primario, marginTop: 2, marginLeft: 12 }}>
                      🏢 {d.empresa || d.empresaNombre}
                    </Text>
                  ) : null}
                </View>

                {/* Provincia */}
                <View style={[styles.tdCell, { flex: 1.5 }]}>
                  <View style={styles.provinciaBadge}>
                    <Compass size={12} color={tokens.textoSuave} style={{ marginRight: 5 }} />
                    <Text style={styles.provinciaBadgeText}>{d.provinciaNombre || 'Lima'}</Text>
                  </View>
                </View>

                {/* UBIGEO / Código */}
                <View style={[styles.tdCell, { width: 100, alignItems: 'center' }]}>
                  <View style={styles.codeBadge}>
                    <Text style={styles.codeBadgeText}>{d.codigo || '—'}</Text>
                  </View>
                </View>

                {/* Ciudades Vinculadas */}
                <View style={[styles.tdCell, { width: 140, alignItems: 'center' }]}>
                  <TouchableOpacity
                    style={styles.ciudadesBadge}
                    activeOpacity={0.7}
                    onPress={() => onNavigate?.(SCREENS.CIUDADES, { distritoId: d.id, distritoNombre: d.nombre, provinciaId: d.provinciaId })}
                  >
                    <Building2 size={13} color={tokens.primario} style={{ marginRight: 4 }} />
                    <Text style={styles.ciudadesBadgeText}>{d.totalCiudades ?? 0} Ciudades</Text>
                  </TouchableOpacity>
                </View>

                {/* Estado */}
                <View style={[styles.tdCell, { width: 90, alignItems: 'center' }]}>
                  <View style={[styles.statusBadge, d.activo ? styles.statusActive : styles.statusInactive]}>
                    <Text style={[styles.statusText, d.activo ? styles.statusTextActive : styles.statusTextInactive]}>
                      {d.activo ? 'Prendido' : 'Apagado'}
                    </Text>
                  </View>
                </View>

                {/* Acciones */}
                <View style={[styles.tdCell, { width: 150, flexDirection: 'row', justifyContent: 'flex-end', gap: 6 }]}>
                  <TouchableOpacity
                    style={[styles.actionBtn, styles.actionBtnCiudades]}
                    onPress={() => onNavigate?.(SCREENS.CIUDADES, { distritoId: d.id, distritoNombre: d.nombre, provinciaId: d.provinciaId })}
                  >
                    <Building2 size={14} color={tokens.textoSuave} />
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.actionBtn, styles.actionBtnEdit]}
                    onPress={() => handleOpenEditar(d)}
                  >
                    <Pencil size={14} color={tokens.primario} />
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.actionBtn, styles.actionBtnDelete]}
                    onPress={() => handleEliminar(d)}
                  >
                    <Trash2 size={14} color={tokens.error} />
                  </TouchableOpacity>
                </View>
              </View>
            ))
          )}
        </Card>
      </ScrollView>

      {/* MODAL CREAR / EDITAR DISTRITO */}
      <AppModal
        visible={modalVisible}
        onClose={() => setModalVisible(false)}
        size="sm"
      >
        <AppModal.Header
          title={editingId ? 'Editar Distrito' : 'Nuevo Distrito'}
          subtitle={
            editingId
              ? 'Modifica los datos del distrito y su provincia asociada'
              : 'Registra un nuevo distrito dependiente de una provincia'
          }
          icon={editingId ? <Pencil size={18} color={tokens.primario} /> : <Plus size={18} color={tokens.primario} />}
          onClose={() => setModalVisible(false)}
        />
        <AppModal.Body>
          <View style={styles.formContainer}>
            <Select
              label="Departamento"
              value={modalDepartamentoId}
              options={departamentoOptions}
              onChange={handleDepartamentoChange}
              placeholder="Seleccionar departamento..."
              searchable
              required
            />

            <Select
              label="Provincia de Pertenencia"
              value={modalProvinciaId}
              options={provinciaModalOptions}
              onChange={handleProvinciaChange}
              placeholder={modalDepartamentoId ? 'Seleccionar provincia...' : 'Primero seleccione departamento'}
              disabled={!modalDepartamentoId || provinciaModalOptions.length === 0}
              searchable
              required
            />

            <Select
              label="Distrito"
              value={distritoCatalogoCodigo}
              options={distritoModalOptions}
              onChange={handleDistritoCatalogoChange}
              placeholder={modalProvinciaId ? 'Seleccionar distrito...' : 'Primero seleccione provincia'}
              disabled={!modalProvinciaId || distritoModalOptions.length === 0}
              searchable
              required
            />

            <Input
              label="Nombre del Distrito"
              value={nombre}
              editable={false}
              placeholder="Se completa al seleccionar el distrito"
              required={true}
            />

            <Input
              label="Código UBIGEO"
              value={codigo}
              editable={false}
              placeholder="Se completa al seleccionar el distrito"
              helperText="Código oficial del INEI; no editable."
            />

            {/* Switch de Encendido y Apagado: Distrito Activo (Prendido / Apagado) */}
            <TouchableOpacity
              style={[styles.switchCard, activo ? styles.switchCardOn : styles.switchCardOff]}
              activeOpacity={0.85}
              onPress={() => setActivo(!activo)}
            >
              <View style={{ flex: 1, paddingRight: 10 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 3 }}>
                  <Text style={styles.switchTitle}>Distrito Activo</Text>
                  <View style={[styles.switchBadge, activo ? styles.switchBadgeOn : styles.switchBadgeOff]}>
                    <View style={[styles.switchDot, { backgroundColor: activo ? tokens.exito : tokens.error }]} />
                    <Text style={[styles.switchBadgeText, { color: activo ? tokens.exito : tokens.error }]}>
                      {activo ? 'PRENDIDO' : 'APAGADO'}
                    </Text>
                  </View>
                </View>
                <Text style={styles.switchDesc}>
                  {activo
                    ? 'Prendido: Distrito habilitado para seleccionar en proyectos y crear ciudades'
                    : 'Apagado: Distrito deshabilitado temporalmente para nuevas operaciones'}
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
            title={editingId ? 'Guardar Cambios' : 'Registrar Distrito'}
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
    gap: 14,
  },
  provinciaSelectCol: {
    flex: 1.2,
    minWidth: 220,
  },
  searchCol: {
    flex: 1.5,
    minWidth: 240,
  },
  statusCol: {
    minWidth: 190,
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
  ciudadesBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: tokens.primarioSuave,
    borderWidth: 1,
    borderColor: tokens.borde,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  ciudadesBadgeText: {
    fontSize: 12,
    fontWeight: '600',
    color: tokens.primario,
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
  actionBtnCiudades: {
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
