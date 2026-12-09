import AppModal from '../components/ui/AppModal';
import { VentanaModal } from '../components/ui/VentanaModal';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Building2, Check, ChevronRight, MapPin, Pencil, Plus, RefreshCw, Search, Trash2, X } from 'lucide-react-native';
import { useTheme } from '../services/themeService';
import { useMarcoPaginaContext } from '../components/ui/MarcoPagina';
import { Button, Card, Select, Toast } from '../components/ui';
import { SCREENS } from '../constants/Screens';
import api from '../services/api';
import { Departamento, DepartamentoCatalogoOficial } from '../types';

interface DepartamentoScreenProps {
  onNavigate?: (screenName: string, params?: any) => void;
  onBack?: () => void;
}

export default function DepartamentoScreen({ onNavigate }: DepartamentoScreenProps) {
  const { theme } = useTheme();
  const tokens = theme.tokens;
  const { estiloScrollContenido } = useMarcoPaginaContext();
  const [departamentos, setDepartamentos] = useState<Departamento[]>([]);
  const [catalogoOficial, setCatalogoOficial] = useState<DepartamentoCatalogoOficial[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [modalVisible, setModalVisible] = useState(false);
  const [editingDepartamento, setEditingDepartamento] = useState<Departamento | null>(null);
  const [codigoSeleccionado, setCodigoSeleccionado] = useState('');
  const [loadingCatalogo, setLoadingCatalogo] = useState(false);
  const [activo, setActivo] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toastVisible, setToastVisible] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const [toastType, setToastType] = useState<'success' | 'error' | 'info'>('success');

  const showToast = (message: string, type: 'success' | 'error' | 'info' = 'success') => {
    setToastMessage(message);
    setToastType(type);
    setToastVisible(true);
  };

  const cargarDepartamentos = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getDepartamentos();
      if (!res?.success || !Array.isArray(res.data)) {
        showToast(res?.message || 'No se pudieron cargar los departamentos.', 'error');
        return;
      }

      setDepartamentos(res.data);
    } catch (error) {
      console.error('Error cargando departamentos:', error);
      showToast('No se pudieron cargar los departamentos. Verifica la conexión e inténtalo nuevamente.', 'error');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    cargarDepartamentos();
  }, [cargarDepartamentos]);

  const departamentosFiltrados = useMemo(
    () => departamentos
      .filter((departamento) =>
        departamento.nombre.toLocaleLowerCase().includes(searchQuery.trim().toLocaleLowerCase())
      )
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es', { sensitivity: 'base' })),
    [departamentos, searchQuery]
  );

  const opcionesCatalogo = useMemo(
    () => {
      const normalizar = (valor: string) => valor.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLocaleUpperCase();
      const nombresRegistrados = new Set(departamentos.map((departamento) => normalizar(departamento.nombre)));
      return catalogoOficial
        .filter((departamento) => editingDepartamento
          || !nombresRegistrados.has(normalizar(departamento.nombre)))
        .map((departamento) => ({
          label: departamento.nombre,
          value: departamento.codigo,
        }));
    },
    [catalogoOficial, departamentos, editingDepartamento]
  );

  const cargarCatalogoOficial = async () => {
    setLoadingCatalogo(true);
    try {
      const res = await api.getCatalogoOficialDepartamentos();
      if (!res?.success || !Array.isArray(res.data) || res.data.length === 0) {
        showToast(res?.message || 'No se pudo cargar el catálogo oficial del INEI.', 'error');
        return null;
      }

      setCatalogoOficial(res.data);
      return res.data;
    } catch (error) {
      console.error('Error cargando catálogo oficial de departamentos:', error);
      showToast('No se pudo conectar con el catálogo oficial del INEI.', 'error');
      return null;
    } finally {
      setLoadingCatalogo(false);
    }
  };

  const abrirCrear = async () => {
    const catalogo = await cargarCatalogoOficial();
    if (!catalogo) return;
    setEditingDepartamento(null);
    setCodigoSeleccionado('');
    setActivo(true);
    setModalVisible(true);
  };

  const abrirEditar = async (departamento: Departamento) => {
    const catalogo = await cargarCatalogoOficial();
    if (!catalogo) return;
    const normalizar = (valor: string) => valor.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLocaleUpperCase();
    const opcionOficial = catalogo.find(
      (item) => normalizar(item.nombre) === normalizar(departamento.nombre)
    );
    if (!opcionOficial) {
      showToast('El departamento guardado no coincide con el catálogo oficial del INEI.', 'error');
      return;
    }
    setEditingDepartamento(departamento);
    setCodigoSeleccionado(opcionOficial.codigo);
    setActivo(departamento.activo);
    setModalVisible(true);
  };

  const guardarDepartamento = async () => {
    const departamentoOficial = catalogoOficial.find(
      (departamento) => departamento.codigo === codigoSeleccionado
    );
    if (!departamentoOficial) {
      showToast('Selecciona un departamento del catálogo oficial del INEI.', 'error');
      return;
    }

    setSaving(true);
    try {
      const res = editingDepartamento
        ? await api.actualizarDepartamento(editingDepartamento.id, { nombre: departamentoOficial.nombre, codigo: departamentoOficial.codigo, activo })
        : await api.crearDepartamento({ nombre: departamentoOficial.nombre, codigo: departamentoOficial.codigo, activo });
      if (!res.success) {
        showToast(res.message || 'No se pudo guardar el departamento.', 'error');
        return;
      }

      setModalVisible(false);
      showToast(editingDepartamento ? 'Departamento actualizado.' : 'Departamento creado.', 'success');
      await cargarDepartamentos();
    } catch (error) {
      console.error('Error guardando departamento:', error);
      showToast('No se pudo guardar el departamento. Verifica la conexión.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const confirmarEliminar = (departamento: Departamento) => {
    VentanaModal.alerta(
      'Eliminar departamento',
      `¿Deseas eliminar "${departamento.nombre}"?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: async () => {
            try {
              const res = await api.eliminarDepartamento(departamento.id);
              if (!res.success) {
                showToast(res.message || 'No se pudo eliminar el departamento.', 'error');
                return;
              }
              showToast('Departamento eliminado.', 'success');
              await cargarDepartamentos();
            } catch (error) {
              console.error('Error eliminando departamento:', error);
              showToast('No se pudo eliminar el departamento. Verifica la conexión.', 'error');
            }
          },
        },
      ]
    );
  };

  const navegarAProvincias = (departamento?: string) => {
    onNavigate?.(
      SCREENS.PROVINCIAS,
      departamento ? { departamentoNombre: departamento } : undefined
    );
  };

  const styles = useMemo(
    () => ({
      container: { flex: 1, backgroundColor: tokens.fondo },
      content: { padding: 20, gap: 18, maxWidth: 1200, width: '100%' as const, alignSelf: 'center' as const },
      header: {
        flexDirection: 'row' as const,
        alignItems: 'center' as const,
        justifyContent: 'space-between' as const,
        gap: 16,
        flexWrap: 'wrap' as const,
      },
      headerTitleRow: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 12 },
      icon: {
        width: 44,
        height: 44,
        borderRadius: 13,
        backgroundColor: tokens.primarioSuave,
        alignItems: 'center' as const,
        justifyContent: 'center' as const,
      },
      title: { color: tokens.texto, fontSize: 22, fontWeight: '800' as const },
      subtitle: { color: tokens.textoSuave, fontSize: 13, marginTop: 3 },
      headerActions: { flexDirection: 'row' as const, gap: 8, flexWrap: 'wrap' as const },
      shortcuts: { flexDirection: 'row' as const, gap: 8, flexWrap: 'wrap' as const },
      shortcut: {
        borderWidth: 1,
        borderColor: tokens.borde,
        borderRadius: 8,
        paddingHorizontal: 12,
        paddingVertical: 8,
        backgroundColor: tokens.superficie,
      },
      shortcutText: { color: tokens.primario, fontSize: 12, fontWeight: '700' as const },
      searchRow: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 9 },
      searchBox: {
        flex: 1,
        minHeight: 40,
        flexDirection: 'row' as const,
        alignItems: 'center' as const,
        gap: 8,
        borderWidth: 1,
        borderColor: tokens.campoBorde,
        borderRadius: 8,
        paddingHorizontal: 11,
        backgroundColor: tokens.campoFondo,
      },
      searchInput: { flex: 1, color: tokens.texto, fontSize: 13, paddingVertical: 8 },
      list: { gap: 10 },
      item: {
        flexDirection: 'row' as const,
        alignItems: 'center' as const,
        gap: 12,
        padding: 14,
        borderWidth: 1,
        borderColor: tokens.borde,
        borderRadius: 10,
        backgroundColor: tokens.superficie,
      },
      itemIcon: {
        width: 42,
        height: 42,
        alignItems: 'center' as const,
        justifyContent: 'center' as const,
        borderRadius: 11,
        backgroundColor: tokens.primarioSuave,
      },
      itemBody: { flex: 1, minWidth: 0 },
      itemTitle: { color: tokens.texto, fontSize: 15, fontWeight: '700' as const },
      itemDetail: { color: tokens.textoSuave, fontSize: 12, marginTop: 4 },
      empty: { alignItems: 'center' as const, padding: 30, gap: 8 },
      emptyTitle: { color: tokens.texto, fontSize: 15, fontWeight: '700' as const },
      emptyText: { color: tokens.textoSuave, fontSize: 13, textAlign: 'center' as const },
      loading: { padding: 36, alignItems: 'center' as const, gap: 10 },
      itemActions: { flexDirection: 'row' as const, gap: 6 },
      actionButton: {
        width: 34,
        height: 34,
        alignItems: 'center' as const,
        justifyContent: 'center' as const,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: tokens.borde,
        backgroundColor: tokens.superficieSuave,
      },
      overlay: {
        flex: 1,
        alignItems: 'center' as const,
        justifyContent: 'center' as const,
        padding: 18,
        backgroundColor: tokens.overlay,
      },
      modal: {
        width: '100%' as const,
        maxWidth: 480,
        padding: 20,
        gap: 16,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: tokens.borde,
        backgroundColor: tokens.superficie,
      },
      modalHeader: { flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'space-between' as const },
      modalTitle: { color: tokens.texto, fontSize: 18, fontWeight: '800' as const },
      activeToggle: {
        flexDirection: 'row' as const,
        alignItems: 'center' as const,
        justifyContent: 'space-between' as const,
        padding: 11,
        borderWidth: 1,
        borderColor: tokens.borde,
        borderRadius: 8,
        backgroundColor: tokens.superficieSuave,
      },
      modalActions: { flexDirection: 'row' as const, justifyContent: 'flex-end' as const, gap: 8 },
    }),
    [tokens]
  );

  return (
    <View style={styles.container}>
      <Toast
        visible={toastVisible}
        message={toastMessage}
        type={toastType}
        onDismiss={() => setToastVisible(false)}
      />

      <AppModal legacyContent
        visible={modalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.overlay}>
          <View style={styles.modal}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {editingDepartamento ? 'Editar departamento' : 'Nuevo departamento'}
              </Text>
              <TouchableOpacity onPress={() => setModalVisible(false)} accessibilityLabel="Cerrar">
                <X size={20} color={tokens.textoSuave} />
              </TouchableOpacity>
            </View>
            <Select
              label="Departamento oficial *"
              value={codigoSeleccionado}
              options={opcionesCatalogo}
              onChange={setCodigoSeleccionado}
              placeholder={loadingCatalogo ? 'Cargando catálogo...' : 'Selecciona un departamento'}
              required
              searchable
              disabled={loadingCatalogo || saving}
            />
            <Text style={{ color: tokens.textoSuave, fontSize: 12 }}>
              Opciones oficiales del INEI; no se permiten nombres libres.
            </Text>
            <TouchableOpacity
              style={styles.activeToggle}
              onPress={() => setActivo((actual) => !actual)}
              accessibilityRole="switch"
              accessibilityState={{ checked: activo }}
            >
              <Text style={{ color: tokens.texto, fontSize: 13, fontWeight: '600' }}>
                {activo ? 'Departamento activo' : 'Departamento inactivo'}
              </Text>
              {activo
                ? <Check size={17} color={tokens.exito} />
                : <X size={17} color={tokens.textoDeshabilitado} />}
            </TouchableOpacity>
            <View style={styles.modalActions}>
              <Button
                title="Cancelar"
                variant="outline"
                size="sm"
                onPress={() => setModalVisible(false)}
                disabled={saving}
              />
              <Button
                title={editingDepartamento ? 'Guardar' : 'Agregar departamento'}
                variant="primary"
                size="sm"
                onPress={guardarDepartamento}
                loading={saving}
                disabled={!codigoSeleccionado || loadingCatalogo}
              />
            </View>
          </View>
        </View>
      </AppModal>

      <ScrollView contentContainerStyle={[styles.content, estiloScrollContenido]}>
        <View style={styles.header}>
          <View style={styles.headerTitleRow}>
            <View style={styles.icon}>
              <MapPin size={22} color={tokens.primario} />
            </View>
            <View>
              <Text style={styles.title}>Departamentos</Text>
              <Text style={styles.subtitle}>Registra primero el departamento y asígnalo a sus provincias</Text>
            </View>
          </View>
          <View style={styles.headerActions}>
            <Button
              title="Actualizar"
              variant="outline"
              size="sm"
              icon={<RefreshCw size={14} color={tokens.primario} />}
              onPress={cargarDepartamentos}
              loading={loading}
            />
            <Button
              title="Nuevo departamento"
              variant="primary"
              size="sm"
              icon={<Plus size={14} color={tokens.textoSobrePrimario} />}
              onPress={abrirCrear}
            />
          </View>
        </View>

        <View style={styles.shortcuts}>
          <TouchableOpacity style={styles.shortcut} onPress={() => navegarAProvincias()}>
            <Text style={styles.shortcutText}>Provincias</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.shortcut} onPress={() => onNavigate?.(SCREENS.DISTRITOS)}>
            <Text style={styles.shortcutText}>Distritos</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.shortcut} onPress={() => onNavigate?.(SCREENS.CIUDADES)}>
            <Text style={styles.shortcutText}>Ciudades</Text>
          </TouchableOpacity>
        </View>

        <Card style={{ padding: 14, gap: 14 }}>
          <View style={styles.searchRow}>
            <View style={styles.searchBox}>
              <Search size={16} color={tokens.textoSuave} />
              <TextInput
                style={styles.searchInput}
                placeholder="Buscar departamento..."
                placeholderTextColor={tokens.campoPlaceholder}
                value={searchQuery}
                onChangeText={setSearchQuery}
              />
              {searchQuery.length > 0 && (
                <TouchableOpacity onPress={() => setSearchQuery('')} accessibilityLabel="Limpiar búsqueda">
                  <X size={15} color={tokens.textoSuave} />
                </TouchableOpacity>
              )}
            </View>
            <Text style={{ color: tokens.textoSuave, fontSize: 12 }}>
              {departamentosFiltrados.length} {departamentosFiltrados.length === 1 ? 'departamento' : 'departamentos'}
            </Text>
          </View>

          {loading ? (
            <View style={styles.loading}>
              <ActivityIndicator color={tokens.primario} />
              <Text style={styles.itemDetail}>Cargando ubicaciones...</Text>
            </View>
          ) : departamentosFiltrados.length === 0 ? (
            <View style={styles.empty}>
              <Building2 size={30} color={tokens.textoDeshabilitado} />
              <Text style={styles.emptyTitle}>
                {searchQuery ? 'No hay coincidencias' : 'Aún no hay departamentos registrados'}
              </Text>
              <Text style={styles.emptyText}>
                {searchQuery
                  ? 'Prueba con otro nombre.'
                  : 'Crea el primer departamento aquí. Luego podrás seleccionarlo al registrar una provincia.'}
              </Text>
              {!searchQuery && (
                <Button
                  title="Crear departamento"
                  variant="primary"
                  size="sm"
                  onPress={abrirCrear}
                />
              )}
            </View>
          ) : (
            <View style={styles.list}>
              {departamentosFiltrados.map((departamento) => (
                <View key={departamento.id} style={styles.item}>
                  <View style={styles.itemIcon}>
                    <Building2 size={19} color={tokens.primario} />
                  </View>
                  <TouchableOpacity
                    style={styles.itemBody}
                    onPress={() => navegarAProvincias(departamento.nombre)}
                    activeOpacity={0.75}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <Text style={styles.itemTitle} numberOfLines={1}>{departamento.nombre}</Text>
                      {!!departamento.codigo && (
                        <View style={{ backgroundColor: tokens.primarioSuave, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, borderWidth: 1, borderColor: tokens.borde }}>
                          <Text style={{ fontSize: 11, fontWeight: '700', color: tokens.primario }}>
                            Ubigeo {departamento.codigo}
                          </Text>
                        </View>
                      )}
                    </View>
                    <Text style={styles.itemDetail}>
                      {departamento.totalProvincias} {departamento.totalProvincias === 1 ? 'provincia' : 'provincias'}
                      {' · '}{departamento.activo ? 'Activo' : 'Inactivo'}
                    </Text>
                  </TouchableOpacity>
                  <View style={styles.itemActions}>
                    <TouchableOpacity
                      style={styles.actionButton}
                      onPress={() => abrirEditar(departamento)}
                      accessibilityLabel={`Editar ${departamento.nombre}`}
                    >
                      <Pencil size={15} color={tokens.primario} />
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.actionButton}
                      onPress={() => confirmarEliminar(departamento)}
                      accessibilityLabel={`Eliminar ${departamento.nombre}`}
                    >
                      <Trash2 size={15} color={tokens.error} />
                    </TouchableOpacity>
                  </View>
                  <TouchableOpacity
                    onPress={() => navegarAProvincias(departamento.nombre)}
                    accessibilityLabel={`Ver provincias de ${departamento.nombre}`}
                  >
                    <ChevronRight size={18} color={tokens.textoSuave} />
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          )}
        </Card>
      </ScrollView>
    </View>
  );
}
