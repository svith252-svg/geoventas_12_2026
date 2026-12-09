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
  Compass,
  Plus,
  Search,
  RefreshCw,
  MapPin,
  Pencil,
  Trash2,
  CheckCircle,
  XCircle,
  X,
  Layers,
  Building,
  Check,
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
  UbicacionCatalogoOficial,
  Provincia,
  RegistrarProvinciaDto,
  ActualizarProvinciaDto,
} from '../types';
import { SCREENS } from '../constants/Screens';

export interface ProvinciaScreenProps {
  onNavigate?: (screenName: string, params?: any) => void;
  routeParams?: any;
  onBack?: () => void;
}

export default function ProvinciaScreen({ onNavigate, routeParams, onBack }: ProvinciaScreenProps) {
  const { theme } = useTheme();
  const tokens = theme.tokens;
  const { estiloScrollContenido } = useMarcoPaginaContext();
  const styles = useMemo(() => crearEstilos(tokens), [tokens]);
  const [provincias, setProvincias] = useState<Provincia[]>([]);
  const [departamentos, setDepartamentos] = useState<Departamento[]>([]);
  const [departamentosCatalogo, setDepartamentosCatalogo] = useState<DepartamentoCatalogoOficial[]>([]);
  const [provinciasCatalogo, setProvinciasCatalogo] = useState<UbicacionCatalogoOficial[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [filtroDepartamento, setFiltroDepartamento] = useState<string>(() =>
    String(routeParams?.departamentoNombre || '').trim()
  );
  const [filtroEstado, setFiltroEstado] = useState<'todos' | 'activos' | 'inactivos'>('todos');

  // Modal Crear / Editar
  const [modalVisible, setModalVisible] = useState<boolean>(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [nombre, setNombre] = useState<string>('');
  const [codigo, setCodigo] = useState<string>('');
  const [departamentoId, setDepartamentoId] = useState<string>('');
  const [provinciaCatalogoCodigo, setProvinciaCatalogoCodigo] = useState<string>('');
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

  const departamentoOptions = useMemo(
    () => departamentos
      .filter((departamento) => departamento.activo)
      .map((departamento) => ({ label: departamento.nombre, value: String(departamento.id) })),
    [departamentos]
  );

  const normalizarNombre = (valor: string) =>
    valor.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLocaleUpperCase();

  const departamentoCatalogoSeleccionado = useMemo(() => {
    const departamento = departamentos.find((item) => String(item.id) === departamentoId);
    if (!departamento) return undefined;
    return departamentosCatalogo.find(
      (item) => normalizarNombre(item.nombre) === normalizarNombre(departamento.nombre)
    );
  }, [departamentoId, departamentos, departamentosCatalogo]);

  const provinciaCatalogoOptions = useMemo(
    () => provinciasCatalogo.map((provincia) => ({ label: provincia.nombre, value: provincia.codigo })),
    [provinciasCatalogo]
  );

  const cargarProvincias = useCallback(async () => {
    setLoading(true);
    try {
      const [resProvincias, resDepartamentos, resCatalogoDepartamentos] = await Promise.all([
        api.getProvincias(),
        api.getDepartamentos(),
        api.getCatalogoOficialDepartamentos(),
      ]);
      if (resProvincias?.success && Array.isArray(resProvincias.data)) {
        setProvincias(resProvincias.data);
      } else {
        showToast(resProvincias?.message || 'No se pudieron cargar las provincias.', 'error');
      }
      if (resDepartamentos?.success && Array.isArray(resDepartamentos.data)) {
        setDepartamentos(resDepartamentos.data);
      } else {
        showToast(resDepartamentos?.message || 'No se pudieron cargar los departamentos.', 'error');
      }
      if (resCatalogoDepartamentos?.success && Array.isArray(resCatalogoDepartamentos.data)) {
        setDepartamentosCatalogo(resCatalogoDepartamentos.data);
      } else {
        showToast(resCatalogoDepartamentos?.message || 'No se pudo cargar el catálogo oficial del INEI.', 'error');
      }
    } catch (err: any) {
      showToast(err.message || 'Error al conectar con el servidor.', 'error');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!departamentoCatalogoSeleccionado) {
      setProvinciasCatalogo([]);
      setProvinciaCatalogoCodigo('');
      return;
    }

    let cancelado = false;
    api.getCatalogoOficialProvincias(departamentoCatalogoSeleccionado.codigo)
      .then((response) => {
        if (cancelado) return;
        if (response.success && Array.isArray(response.data)) {
          setProvinciasCatalogo(response.data);
          const provinciaExistente = response.data.find(
            (item) => normalizarNombre(item.nombre) === normalizarNombre(nombre)
          );
          if (provinciaExistente) {
            setProvinciaCatalogoCodigo(provinciaExistente.codigo);
            setNombre(provinciaExistente.nombre);
            setCodigo(provinciaExistente.codigo);
          } else if (!editingId) {
            setProvinciaCatalogoCodigo('');
            setNombre('');
            setCodigo('');
          }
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
  }, [departamentoCatalogoSeleccionado, editingId]);

  useEffect(() => {
    cargarProvincias();
  }, [cargarProvincias]);

  useEffect(() => {
    setFiltroDepartamento(String(routeParams?.departamentoNombre || '').trim());
  }, [routeParams?.departamentoNombre]);

  const handleOpenCrear = () => {
    setEditingId(null);
    setNombre('');
    setCodigo('');
    setProvinciaCatalogoCodigo('');
    const departamentoFiltrado = departamentos.find(
      (departamento) => normalizarNombre(departamento.nombre) === normalizarNombre(filtroDepartamento)
    );
    setDepartamentoId(departamentoFiltrado ? String(departamentoFiltrado.id) : '');
    if (departamentoOptions.length === 0) {
      showToast('Registra primero un departamento para poder crear provincias.', 'info');
      onNavigate?.(SCREENS.DEPARTAMENTOS);
      return;
    }
    setActivo(true);
    setModalVisible(true);
  };

  const handleOpenEditar = (p: Provincia) => {
    setEditingId(p.id);
    setNombre(p.nombre);
    setCodigo(p.codigo || '');
    setProvinciaCatalogoCodigo('');
    const departamentoRegistrado = departamentos.find(
      (departamento) => departamento.nombre.toLocaleLowerCase() === (p.departamento || '').trim().toLocaleLowerCase()
    );
    setDepartamentoId(departamentoRegistrado ? String(departamentoRegistrado.id) : '');
    setActivo(p.activo);
    setModalVisible(true);
  };

  const handleGuardar = async () => {
    const departamentoSeleccionado = departamentos.find((departamento) => String(departamento.id) === departamentoId);
    if (!departamentoSeleccionado) {
      showToast('Seleccione el departamento al que pertenece la provincia.', 'error');
      return;
    }
    const provinciaSeleccionada = provinciasCatalogo.find(
      (provincia) => provincia.codigo === provinciaCatalogoCodigo
    );
    if (!provinciaSeleccionada) {
      showToast('Seleccione una provincia del catálogo oficial del INEI.', 'error');
      return;
    }

    setIsSaving(true);
    try {
      if (editingId) {
        const dto: ActualizarProvinciaDto = {
          nombre: provinciaSeleccionada.nombre,
          codigo: provinciaSeleccionada.codigo,
          departamentoId: departamentoSeleccionado.id,
          departamento: departamentoSeleccionado.nombre,
          activo,
          empresaId: 1,
        };
        const res = await api.actualizarProvincia(editingId, dto);
        if (res.success) {
          showToast(`Provincia "${nombre}" actualizada exitosamente.`, 'success');
          setModalVisible(false);
          cargarProvincias();
        } else {
          showToast(res.message || 'Error al actualizar provincia.', 'error');
        }
      } else {
        const dto: RegistrarProvinciaDto = {
          nombre: provinciaSeleccionada.nombre,
          codigo: provinciaSeleccionada.codigo,
          departamentoId: departamentoSeleccionado.id,
          departamento: departamentoSeleccionado.nombre,
          activo,
          empresaId: 1,
        };
        const res = await api.crearProvincia(dto);
        if (res.success) {
          showToast(`Provincia "${nombre}" registrada exitosamente.`, 'success');
          setModalVisible(false);
          cargarProvincias();
        } else {
          showToast(res.message || 'Error al registrar provincia.', 'error');
        }
      }
    } catch (err: any) {
      showToast(err.message || 'Error de conexión al guardar.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleEliminar = (p: Provincia) => {
    const advertencia = (p.totalDistritos ?? 0) > 0
      ? `\n\nATENCIÓN: Tiene ${p.totalDistritos} distritos dependientes que también se eliminarán.`
      : '';

    VentanaModal.alerta(
      '¿Eliminar Provincia?',
      `¿Desea eliminar la provincia "${p.nombre}"?${advertencia}`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: async () => {
            try {
              const res = await api.eliminarProvincia(p.id);
              if (res.success) {
                showToast(`Provincia "${p.nombre}" eliminada.`, 'success');
                cargarProvincias();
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
  const provinciasFiltradas = useMemo(() => {
    return provincias.filter((p) => {
      if (
        filtroDepartamento &&
        p.departamento?.trim().toLocaleLowerCase() !== filtroDepartamento.toLocaleLowerCase()
      ) {
        return false;
      }

      const matchSearch =
        p.nombre.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (p.departamento && p.departamento.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (p.codigo && p.codigo.toLowerCase().includes(searchQuery.toLowerCase()));

      if (!matchSearch) return false;

      if (filtroEstado === 'activos') return p.activo;
      if (filtroEstado === 'inactivos') return !p.activo;
      return true;
    });
  }, [provincias, searchQuery, filtroEstado, filtroDepartamento]);

  // Métricas
  const totalActivas = useMemo(() => provincias.filter((p) => p.activo).length, [provincias]);
  const totalDepartamentos = useMemo(() => {
    const set = new Set(provincias.map((p) => p.departamento).filter(Boolean));
    return set.size;
  }, [provincias]);
  const totalDistritosSum = useMemo(() => {
    return provincias.reduce((acc, curr) => acc + (curr.totalDistritos || 0), 0);
  }, [provincias]);

  return (
    <View style={styles.container}>
      <Toast
        visible={toastVisible}
        message={toastMessage}
        type={toastType}
        onDismiss={() => setToastVisible(false)}
      />

      {/* HEADER PRINCIPAL */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <View style={styles.headerIconCircle}>
            <Compass size={22} color={tokens.primario} />
          </View>
          <View>
            <Text style={styles.headerTitle}>Gestión de Provincias</Text>
            <Text style={styles.headerSubtitle}>
              Catálogo maestro de provincias para proyectos, lotizaciones y zonificación
            </Text>
          </View>
        </View>

        <View style={styles.headerActions}>
          <Button
            title="Actualizar"
            variant="outline"
            size="sm"
            icon={<RefreshCw size={14} color={tokens.primario} />}
            onPress={cargarProvincias}
            loading={loading}
          />
          <Button
            title="Nueva Provincia"
            variant="primary"
            size="sm"
            icon={<Plus size={15} color={tokens.textoSobrePrimario} />}
            onPress={handleOpenCrear}
          />
        </View>
      </View>

      {filtroDepartamento ? (
        <View
          style={{
            marginHorizontal: 20,
            marginTop: 12,
            paddingHorizontal: 12,
            paddingVertical: 9,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderRadius: 8,
            borderWidth: 1,
            borderColor: tokens.borde,
            backgroundColor: tokens.primarioSuave,
          }}
        >
          <Text style={{ color: tokens.texto, fontSize: 13 }}>
            Departamento: <Text style={{ color: tokens.primario, fontWeight: '700' }}>{filtroDepartamento}</Text>
          </Text>
          <TouchableOpacity onPress={() => setFiltroDepartamento('')}>
            <Text style={{ color: tokens.primario, fontSize: 12, fontWeight: '700' }}>Quitar filtro</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      <ScrollView contentContainerStyle={[styles.scrollContent, estiloScrollContenido]}>
        {/* CARDS DE RESUMEN / MÉTRICAS */}
        <View style={styles.metricsRow}>
          <View style={styles.metricCard}>
            <View style={[styles.metricIconWrap, { backgroundColor: tokens.infoSuave }]}>
              <Compass size={18} color={tokens.info} />
            </View>
            <View>
              <Text style={styles.metricLabel}>Total Provincias</Text>
              <Text style={styles.metricVal}>{provincias.length}</Text>
            </View>
          </View>

          <View style={styles.metricCard}>
            <View style={[styles.metricIconWrap, { backgroundColor: tokens.exitoSuave }]}>
              <CheckCircle size={18} color={tokens.exito} />
            </View>
            <View>
              <Text style={styles.metricLabel}>Provincias Activas</Text>
              <Text style={styles.metricVal}>{totalActivas}</Text>
            </View>
          </View>

          <View style={styles.metricCard}>
            <View style={[styles.metricIconWrap, { backgroundColor: tokens.primarioSuave }]}>
              <Building size={18} color={tokens.primario} />
            </View>
            <View>
              <Text style={styles.metricLabel}>Departamentos</Text>
              <Text style={styles.metricVal}>{totalDepartamentos}</Text>
            </View>
          </View>

          <View style={styles.metricCard}>
            <View style={[styles.metricIconWrap, { backgroundColor: tokens.advertenciaSuave }]}>
              <Layers size={18} color={tokens.advertencia} />
            </View>
            <View>
              <Text style={styles.metricLabel}>Distritos Vinculados</Text>
              <Text style={styles.metricVal}>{totalDistritosSum}</Text>
            </View>
          </View>
        </View>

        {/* FILTROS Y BÚSQUEDA */}
        <Card style={styles.filterCard}>
          <View style={styles.searchRow}>
            <View style={styles.searchInputWrap}>
              <Search size={16} color={tokens.campoPlaceholder} style={styles.searchIcon} />
              <TextInput
                style={styles.searchInput}
                placeholder="Buscar por nombre, código o departamento..."
                placeholderTextColor={tokens.campoPlaceholder}
                value={searchQuery}
                onChangeText={setSearchQuery}
              />
              {searchQuery.length > 0 && (
                <TouchableOpacity onPress={() => setSearchQuery('')}>
                  <X size={15} color={tokens.campoPlaceholder} />
                </TouchableOpacity>
              )}
            </View>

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
        </Card>

        {/* TABLA PRINCIPAL DE PROVINCIAS */}
        <Card style={styles.tableCard}>
          <View style={styles.tableHeaderRow}>
            <Text style={[styles.thText, { flex: 2 }]}>PROVINCIA</Text>
            <Text style={[styles.thText, { flex: 1.5 }]}>DEPARTAMENTO</Text>
            <Text style={[styles.thText, { width: 90, textAlign: 'center' }]}>CÓDIGO</Text>
            <Text style={[styles.thText, { width: 140, textAlign: 'center' }]}>DISTRITOS</Text>
            <Text style={[styles.thText, { width: 100, textAlign: 'center' }]}>ESTADO</Text>
            <Text style={[styles.thText, { width: 150, textAlign: 'right' }]}>ACCIONES</Text>
          </View>

          {loading ? (
            <View style={styles.loadingBox}>
              <ActivityIndicator size="large" color={tokens.primario} />
              <Text style={styles.loadingTxt}>Cargando catálogo de provincias...</Text>
            </View>
          ) : provinciasFiltradas.length === 0 ? (
            <EmptyState
              title="No se encontraron provincias"
              description={
                searchQuery
                  ? 'Intenta con otro término de búsqueda o limpia el filtro.'
                  : 'Presiona "Nueva Provincia" para registrar la primera.'
              }
              actionLabel="Registrar Provincia"
              onAction={handleOpenCrear}
            />
          ) : (
            provinciasFiltradas.map((p, idx) => (
              <View
                key={p.id}
                style={[
                  styles.tableRow,
                  idx % 2 === 1 && styles.tableRowAlt,
                ]}
              >
                {/* Nombre y Empresa */}
                <View style={[styles.tdCell, { flex: 2, flexDirection: 'column', justifyContent: 'center' }]}>
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <View style={styles.rowDot} />
                    <Text style={styles.tdTextBold}>{p.nombre}</Text>
                  </View>
                  {(p.empresa || p.empresaNombre) ? (
                    <Text style={{ fontSize: 11, color: tokens.primario, marginTop: 2, marginLeft: 12 }}>
                      🏢 {p.empresa || p.empresaNombre}
                    </Text>
                  ) : null}
                </View>

                {/* Departamento */}
                <View style={[styles.tdCell, { flex: 1.5 }]}>
                  <Text style={styles.tdTextMuted}>{p.departamento || 'Sin especificar'}</Text>
                </View>

                {/* Código */}
                <View style={[styles.tdCell, { width: 90, alignItems: 'center' }]}>
                  <View style={styles.codeBadge}>
                    <Text style={styles.codeBadgeText}>{p.codigo || '—'}</Text>
                  </View>
                </View>

                {/* Distritos Vinculados */}
                <View style={[styles.tdCell, { width: 140, alignItems: 'center' }]}>
                  <TouchableOpacity
                    style={styles.distritosBadge}
                    activeOpacity={0.7}
                    onPress={() => onNavigate?.(SCREENS.DISTRITOS, { provinciaId: p.id, provinciaNombre: p.nombre })}
                  >
                    <Layers size={13} color={tokens.primario} style={{ marginRight: 4 }} />
                    <Text style={styles.distritosBadgeText}>{p.totalDistritos ?? 0} Distritos</Text>
                  </TouchableOpacity>
                </View>

                {/* Estado */}
                <View style={[styles.tdCell, { width: 100, alignItems: 'center' }]}>
                  <View style={[styles.statusBadge, p.activo ? styles.statusActive : styles.statusInactive]}>
                    <Text style={[styles.statusText, p.activo ? styles.statusTextActive : styles.statusTextInactive]}>
                      {p.activo ? 'Activa' : 'Inactiva'}
                    </Text>
                  </View>
                </View>

                {/* Acciones */}
                <View style={[styles.tdCell, { width: 150, flexDirection: 'row', justifyContent: 'flex-end', gap: 6 }]}>
                  <TouchableOpacity
                    style={[styles.actionBtn, styles.actionBtnDistritos]}
                    onPress={() => onNavigate?.(SCREENS.DISTRITOS, { provinciaId: p.id, provinciaNombre: p.nombre })}
                  >
                    <MapPin size={14} color={tokens.info} />
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.actionBtn, styles.actionBtnEdit]}
                    onPress={() => handleOpenEditar(p)}
                  >
                    <Pencil size={14} color={tokens.primario} />
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.actionBtn, styles.actionBtnDelete]}
                    onPress={() => handleEliminar(p)}
                  >
                    <Trash2 size={14} color={tokens.error} />
                  </TouchableOpacity>
                </View>
              </View>
            ))
          )}
        </Card>
      </ScrollView>

      {/* MODAL CREAR / EDITAR PROVINCIA */}
      <AppModal
        visible={modalVisible}
        onClose={() => setModalVisible(false)}
        size="sm"
      >
        <AppModal.Header
          title={editingId ? 'Editar Provincia' : 'Nueva Provincia'}
          subtitle={
            editingId
              ? 'Modifica los datos de la provincia seleccionada'
              : 'Registra una nueva provincia para el catálogo territorial'
          }
          icon={editingId ? <Pencil size={18} color={tokens.primario} /> : <Plus size={18} color={tokens.primario} />}
          onClose={() => setModalVisible(false)}
        />
        <AppModal.Body>
          <View style={styles.formContainer}>
            <Select
              label="Departamento"
              value={departamentoId}
              options={departamentoOptions}
              onChange={(value) => {
                setDepartamentoId(value);
                setProvinciaCatalogoCodigo('');
                setNombre('');
                setCodigo('');
              }}
              placeholder="Seleccionar departamento..."
              required
              searchable
            />

            <Select
              label="Provincia"
              value={provinciaCatalogoCodigo}
              options={provinciaCatalogoOptions}
              onChange={(value) => {
                const seleccionada = provinciasCatalogo.find((item) => item.codigo === value);
                setProvinciaCatalogoCodigo(value);
                setNombre(seleccionada?.nombre || '');
                setCodigo(seleccionada?.codigo || '');
              }}
              placeholder={departamentoId ? 'Seleccionar provincia...' : 'Primero seleccione departamento'}
              disabled={!departamentoId || provinciaCatalogoOptions.length === 0}
              searchable
              required
            />

            <Input
              label="UBIGEO de Provincia"
              value={codigo}
              editable={false}
              placeholder="Se completa al seleccionar la provincia"
              helperText="Código oficial del INEI; no editable."
            />

            {/* Switch de Encendido y Apagado: Provincia Activa (Prendido / Apagado) */}
            <TouchableOpacity
              style={[styles.switchCard, activo ? styles.switchCardOn : styles.switchCardOff]}
              activeOpacity={0.85}
              onPress={() => setActivo(!activo)}
            >
              <View style={{ flex: 1, paddingRight: 10 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 3 }}>
                  <Text style={styles.switchTitle}>Provincia Activa</Text>
                  <View style={[styles.switchBadge, activo ? styles.switchBadgeOn : styles.switchBadgeOff]}>
                    <View style={[styles.switchDot, { backgroundColor: activo ? tokens.exito : tokens.error }]} />
                    <Text style={[styles.switchBadgeText, { color: activo ? tokens.exito : tokens.error }]}>
                      {activo ? 'PRENDIDO' : 'APAGADO'}
                    </Text>
                  </View>
                </View>
                <Text style={styles.switchDesc}>
                  {activo
                    ? 'Prendido: Provincia habilitada para seleccionar en proyectos y lotizaciones'
                    : 'Apagado: Provincia deshabilitada temporalmente en el sistema'}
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
            title={editingId ? 'Guardar Cambios' : 'Registrar Provincia'}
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
    borderRadius: 6,
    backgroundColor: tokens.primarioSuave,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 20,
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
    backgroundColor: tokens.superficie,
    borderRadius: 8,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderColor: tokens.borde,
  },
  metricIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: tokens.primarioSuave,
  },
  metricLabel: {
    fontSize: 11.5,
    color: tokens.textoSuave,
    fontWeight: '600',
  },
  metricVal: {
    fontSize: 18,
    fontFamily: Fonts.bold,
    color: tokens.texto,
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  filterCard: {
    padding: 12,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 12,
  },
  searchInputWrap: {
    flex: 1,
    minWidth: 260,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: tokens.superficie,
    borderWidth: 1,
    borderColor: tokens.borde,
    borderRadius: 6,
    paddingHorizontal: 10,
    height: 38,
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
  },
  filterPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    backgroundColor: tokens.tablaCabeceraFondo || tokens.superficieSuave,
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
    fontWeight: '600',
  },
  tableCard: {
    padding: 0,
    overflow: 'hidden',
  },
  tableHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: tokens.tablaCabeceraFondo || tokens.superficieSuave,
    borderBottomWidth: 1,
    borderBottomColor: tokens.borde,
    paddingVertical: 11,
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
  tdTextMuted: {
    fontSize: 13,
    color: tokens.textoSuave,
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
    color: tokens.texto,
  },
  distritosBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: tokens.primarioSuave,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  distritosBadgeText: {
    fontSize: 12,
    fontWeight: '600',
    color: tokens.primario,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  statusActive: {
    backgroundColor: tokens.exitoSuave,
  },
  statusInactive: {
    backgroundColor: tokens.errorSuave,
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
  },
  actionBtnDistritos: {
    backgroundColor: tokens.tablaCabeceraFondo || tokens.superficieSuave,
    borderWidth: 1,
    borderColor: tokens.borde,
  },
  actionBtnEdit: {
    backgroundColor: tokens.tablaCabeceraFondo || tokens.superficieSuave,
    borderWidth: 1,
    borderColor: tokens.borde,
  },
  actionBtnDelete: {
    backgroundColor: tokens.errorSuave,
    borderWidth: 1,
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
    width: 20,
    height: 20,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: tokens.borde,
    backgroundColor: tokens.superficie,
    alignItems: 'center',
    justifyContent: 'center',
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
