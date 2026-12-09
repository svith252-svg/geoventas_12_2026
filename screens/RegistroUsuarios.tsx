import AppModal from '../components/ui/AppModal';
import { VentanaModal } from '../components/ui/VentanaModal';
import React, { useState, useEffect, useMemo } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Alert,
  Switch,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { ToggleSwitch } from '../components/ui';
import {
  Users,
  UserPlus,
  Search,
  Mail,
  Phone,
  User,
  Lock,
  Edit2,
  Trash2,
  RefreshCw,
  CheckCircle2,
  XCircle,
  X,
  Shield,
  Save,
  DoorOpen,
} from 'lucide-react-native';
import { api } from '../services/api';
import { Usuario } from '../types';
import { Colors } from '../constants/Colors';
import { useTheme } from '../services/themeService';
import { useTranslation } from 'react-i18next';

export interface RegistroUsuariosProps {
  onBack?: () => void;
  onNavigate?: (screen: string, params?: any) => void;
  routeParams?: any;
}

export default function RegistroUsuarios({ onBack }: RegistroUsuariosProps) {
  const theme = useTheme();
  const tokens = theme.tokens;
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const isDesktop = width >= 768;

  // Estados de datos
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [cargando, setCargando] = useState<boolean>(true);
  const [guardando, setGuardando] = useState<boolean>(false);
  const [busqueda, setBusqueda] = useState<string>('');
  const [filtroEstado, setFiltroEstado] = useState<'todos' | 'activos' | 'inactivos'>('todos');

  // Modal Crear / Editar
  const [modalVisible, setModalVisible] = useState<boolean>(false);
  const [editandoId, setEditandoId] = useState<number | null>(null);

  // Campos de formulario
  const [nombres, setNombres] = useState<string>('');
  const [apellidos, setApellidos] = useState<string>('');
  const [correo, setCorreo] = useState<string>('');
  const [celular, setCelular] = useState<string>('');
  const [clave, setClave] = useState<string>('');
  const [activo, setActivo] = useState<boolean>(true);
  const [errorForm, setErrorForm] = useState<string>('');

  // Cargar lista de usuarios desde la API
  const cargarUsuarios = async () => {
    setCargando(true);
    try {
      const res = await api.getUsuarios();
      if (res && res.success && Array.isArray(res.data)) {
        setUsuarios(res.data);
      }
    } catch (err: any) {
      console.warn('Error cargando usuarios:', err);
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    cargarUsuarios();
  }, []);

  // Filtrado reactivo en memoria
  const usuariosFiltrados = useMemo(() => {
    return usuarios.filter((u) => {
      const q = busqueda.toLowerCase().trim();
      const matchBusqueda =
        !q ||
        (u.nombres && u.nombres.toLowerCase().includes(q)) ||
        (u.apellidos && u.apellidos.toLowerCase().includes(q)) ||
        (u.correo && u.correo.toLowerCase().includes(q)) ||
        (u.celular && u.celular.includes(q)) ||
        u.usuarioId.toString().includes(q);

      const matchEstado =
        filtroEstado === 'todos' ||
        (filtroEstado === 'activos' && u.activo !== false) ||
        (filtroEstado === 'inactivos' && u.activo === false);

      return matchBusqueda && matchEstado;
    });
  }, [usuarios, busqueda, filtroEstado]);

  // Contadores
  const totalUsuarios = usuarios.length;
  const activosCount = usuarios.filter((u) => u.activo !== false).length;
  const inactivosCount = totalUsuarios - activosCount;

  // Abrir modal para crear
  const handleNuevo = () => {
    setEditandoId(null);
    setNombres('');
    setApellidos('');
    setCorreo('');
    setCelular('');
    setClave('');
    setActivo(true);
    setErrorForm('');
    setModalVisible(true);
  };

  // Abrir modal para editar
  const handleEditar = (u: Usuario) => {
    setEditandoId(u.usuarioId);
    setNombres(u.nombres || '');
    setApellidos(u.apellidos || '');
    setCorreo(u.correo || '');
    setCelular(u.celular || '');
    setClave('');
    setActivo(u.activo !== false);
    setErrorForm('');
    setModalVisible(true);
  };

  // Guardar (Crear o Actualizar)
  const handleGuardar = async () => {
    setErrorForm('');

    const cleanNombres = nombres.replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑüÜ\s'-]/g, '').trim();
    if (!cleanNombres || cleanNombres.length < 2) {
      setErrorForm('El nombre es obligatorio y solo debe contener letras.');
      return;
    }
    const cleanApellidos = apellidos.replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑüÜ\s'-]/g, '').trim();
    if (!cleanApellidos || cleanApellidos.length < 2) {
      setErrorForm('Los apellidos son obligatorios y solo deben contener letras.');
      return;
    }
    if (!correo.trim()) {
      setErrorForm('El correo electrónico es obligatorio.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo.trim())) {
      setErrorForm('El correo electrónico no tiene un formato válido.');
      return;
    }
    const cleanCelular = celular.replace(/\D/g, '').slice(0, 9);
    if (cleanCelular && (cleanCelular.length !== 9 || !cleanCelular.startsWith('9'))) {
      setErrorForm('El celular debe tener 9 dígitos numéricos y comenzar con 9.');
      return;
    }

    if (editandoId === null && !clave.trim()) {
      setErrorForm('La contraseña es obligatoria para nuevos usuarios.');
      return;
    }

    setGuardando(true);
    try {
      if (editandoId === null) {
        // CREAR
        const payload: Partial<Usuario> = {
          nombres: nombres.trim(),
          apellidos: apellidos.trim(),
          correo: correo.trim().toLowerCase(),
          celular: celular.trim() || undefined,
          clave: clave.trim(),
        };

        const res = await api.crearUsuario(payload);
        if (res && res.success) {
          setModalVisible(false);
          cargarUsuarios();
          VentanaModal.alerta('Éxito', 'Usuario registrado correctamente.');
        } else {
          setErrorForm(res?.message || 'No se pudo crear el usuario.');
        }
      } else {
        // ACTUALIZAR
        const payload: Partial<Usuario> = {
          nombres: nombres.trim(),
          apellidos: apellidos.trim(),
          correo: correo.trim().toLowerCase(),
          celular: celular.trim() || undefined,
          clave: clave.trim() || undefined,
          activo: activo,
        };

        const res = await api.actualizarUsuario(editandoId, payload);
        if (res && res.success) {
          setModalVisible(false);
          cargarUsuarios();
          VentanaModal.alerta('Éxito', 'Usuario actualizado correctamente.');
        } else {
          setErrorForm(res?.message || 'No se pudo actualizar el usuario.');
        }
      }
    } catch (err: any) {
      setErrorForm(err?.message || 'Error de conexión con el servidor.');
    } finally {
      setGuardando(false);
    }
  };

  // Eliminar usuario con confirmación
  const handleEliminar = (u: Usuario) => {
    VentanaModal.alerta(
      'Confirmar Eliminación',
      `¿Estás seguro de que deseas eliminar al usuario "${u.nombres} ${u.apellidos}" (${u.correo})? Esta acción no se puede deshacer.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: async () => {
            try {
              const res = await api.eliminarUsuario(u.usuarioId);
              if (res && res.success) {
                cargarUsuarios();
                VentanaModal.alerta('Eliminado', 'El usuario ha sido eliminado correctamente.');
              } else {
                VentanaModal.alerta('Error', res?.message || 'No se pudo eliminar el usuario.');
              }
            } catch (err: any) {
              VentanaModal.alerta('Error', err?.message || 'Error al intentar eliminar.');
            }
          },
        },
      ]
    );
  };

  // Alternar estado activo / inactivo directamente
  const handleToggleActivo = async (u: Usuario) => {
    const nuevoEstado = !u.activo;
    try {
      const res = await api.actualizarUsuario(u.usuarioId, {
        nombres: u.nombres,
        apellidos: u.apellidos,
        correo: u.correo,
        celular: u.celular,
        activo: nuevoEstado,
      });
      if (res && res.success) {
        setUsuarios((prev) =>
          prev.map((item) => (item.usuarioId === u.usuarioId ? { ...item, activo: nuevoEstado } : item))
        );
      }
    } catch (err) {
      console.warn('Error alternando estado:', err);
    }
  };

  return (
    <View style={styles.container}>
      {/* ======================================================== */}
      {/* CABECERA PRINCIPAL                                       */}
      {/* ======================================================== */}
      <View style={[styles.header, { backgroundColor: tokens.superficie, borderBottomColor: tokens.borde }]}>
        <View style={styles.headerLeft}>
          <View style={[styles.titleIconBox, { backgroundColor: tokens.primarioSuave }]}>
            <Users size={22} color={tokens.primario} />
          </View>
          <View>
            <Text style={[styles.headerTitle, { color: tokens.texto }]}>{t('registroUsuarios.title', 'Registro de Usuarios')}</Text>
            <Text style={[styles.headerSubtitle, { color: tokens.textoSuave }]}>{t('registroUsuarios.subtitle', 'Gestión completa y control de accesos al sistema')}</Text>
          </View>
        </View>

        <View style={styles.headerRight}>
          <TouchableOpacity
            style={styles.btnRefresh}
            onPress={cargarUsuarios}
            disabled={cargando}
            activeOpacity={0.7}
          >
            <RefreshCw size={17} color="#00594C" style={cargando ? styles.spin : undefined} />
          </TouchableOpacity>

          <TouchableOpacity style={styles.btnNuevo} onPress={handleNuevo} activeOpacity={0.85}>
            <UserPlus size={18} color="#FFFFFF" />
            <Text style={styles.btnNuevoText}>{t('registroUsuarios.btnNewUser', 'Nuevo Usuario')}</Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* ======================================================== */}
        {/* TARJETAS RESUMEN DE MÉTRICAS                             */}
        {/* ======================================================== */}
        <View style={styles.metricsRow}>
          <View style={styles.metricCard}>
            <View style={[styles.metricIconBox, { backgroundColor: '#E6F0EE' }]}>
              <Users size={20} color="#00594C" />
            </View>
            <View>
              <Text style={styles.metricValue}>{totalUsuarios}</Text>
              <Text style={styles.metricLabel}>{t('registroUsuarios.metricTotal', 'Total Usuarios')}</Text>
            </View>
          </View>

          <View style={styles.metricCard}>
            <View style={[styles.metricIconBox, { backgroundColor: '#ECFDF5' }]}>
              <CheckCircle2 size={20} color="#059669" />
            </View>
            <View>
              <Text style={styles.metricValue}>{activosCount}</Text>
              <Text style={styles.metricLabel}>{t('registroUsuarios.metricActive', 'Activos')}</Text>
            </View>
          </View>

          <View style={styles.metricCard}>
            <View style={[styles.metricIconBox, { backgroundColor: '#F3F4F6' }]}>
              <XCircle size={20} color="#6B7280" />
            </View>
            <View>
              <Text style={styles.metricValue}>{inactivosCount}</Text>
              <Text style={styles.metricLabel}>{t('registroUsuarios.metricInactive', 'Inactivos')}</Text>
            </View>
          </View>
        </View>

        {/* ======================================================== */}
        {/* BARRA DE FILTROS Y BÚSQUEDA                              */}
        {/* ======================================================== */}
        <View style={[styles.filterBar, !isDesktop && styles.filterBarMobile]}>
          <View style={styles.searchBox}>
            <Search size={18} color="#9CA3AF" style={styles.searchIcon} />
            <TextInput
              style={styles.searchInput}
              placeholder={t('registroUsuarios.searchPlaceholder', 'Buscar por nombre, correo, celular o ID...')}
              placeholderTextColor="#9CA3AF"
              value={busqueda}
              onChangeText={setBusqueda}
              clearButtonMode="while-editing"
            />
            {busqueda ? (
              <TouchableOpacity onPress={() => setBusqueda('')}>
                <X size={16} color="#9CA3AF" />
              </TouchableOpacity>
            ) : null}
          </View>

          <View style={styles.filterPillsRow}>
            <TouchableOpacity
              style={[styles.filterPill, filtroEstado === 'todos' && styles.filterPillActive]}
              onPress={() => setFiltroEstado('todos')}
            >
              <Text style={[styles.filterPillText, filtroEstado === 'todos' && styles.filterPillTextActive]}>
                {t('registroUsuarios.filterAll', 'Todos')} ({totalUsuarios})
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.filterPill, filtroEstado === 'activos' && styles.filterPillActive]}
              onPress={() => setFiltroEstado('activos')}
            >
              <Text style={[styles.filterPillText, filtroEstado === 'activos' && styles.filterPillTextActive]}>
                {t('registroUsuarios.filterActive', 'Activos')} ({activosCount})
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.filterPill, filtroEstado === 'inactivos' && styles.filterPillActive]}
              onPress={() => setFiltroEstado('inactivos')}
            >
              <Text style={[styles.filterPillText, filtroEstado === 'inactivos' && styles.filterPillTextActive]}>
                {t('registroUsuarios.filterInactive', 'Inactivos')} ({inactivosCount})
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* ======================================================== */}
        {/* LISTADO / TABLA DE USUARIOS                              */}
        {/* ======================================================== */}
        {cargando ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#00594C" />
            <Text style={styles.loadingText}>{t('gestionUsuarios.loading', 'Cargando usuarios desde la base de datos...')}</Text>
          </View>
        ) : usuariosFiltrados.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Users size={48} color="#D1D5DB" />
            <Text style={styles.emptyTitle}>{t('gestionUsuarios.emptyTitle', 'No se encontraron usuarios')}</Text>
            <Text style={styles.emptySubtitle}>
              {busqueda
                ? t('gestionUsuarios.emptySearch', 'No hay registros que coincidan con los criterios de búsqueda.')
                : t('gestionUsuarios.emptyStart', 'Aún no has registrado usuarios en el sistema.')}
            </Text>
            {!busqueda && (
              <TouchableOpacity style={styles.btnEmptyCreate} onPress={handleNuevo}>
                <UserPlus size={16} color="#FFFFFF" style={{ marginRight: 6 }} />
                <Text style={styles.btnEmptyCreateText}>{t('registroUsuarios.btnCreateFirst', 'Crear Primer Usuario')}</Text>
              </TouchableOpacity>
            )}
          </View>
        ) : isDesktop ? (
          // VISTA DE TABLA PARA ESCRITORIO
          <View style={styles.tableCard}>
            <View style={styles.tableHeaderRow}>
              <Text style={[styles.th, { width: 70 }]}>{t('registroUsuarios.thId', 'ID')}</Text>
              <Text style={[styles.th, { flex: 2 }]}>{t('registroUsuarios.thName', 'Nombres y Apellidos')}</Text>
              <Text style={[styles.th, { flex: 2.5 }]}>{t('registroUsuarios.thEmail', 'Correo Electrónico')}</Text>
              <Text style={[styles.th, { flex: 1.5 }]}>{t('registroUsuarios.thPhone', 'Celular')}</Text>
              <Text style={[styles.th, { width: 110, textAlign: 'center' }]}>{t('registroUsuarios.thStatus', 'Estado')}</Text>
              <Text style={[styles.th, { width: 120, textAlign: 'center' }]}>{t('registroUsuarios.thActions', 'Acciones')}</Text>
            </View>

            <ScrollView
              style={usuariosFiltrados.length > 6 ? { maxHeight: 310 } : undefined}
              nestedScrollEnabled={true}
              showsVerticalScrollIndicator={true}
            >
              {usuariosFiltrados.map((u, index) => (
                <View
                  key={u.usuarioId}
                  style={[styles.tableRow, index % 2 === 1 && styles.tableRowEven]}
                >
                  <View style={{ width: 70 }}>
                    <Text style={styles.idBadge}>#{u.usuarioId}</Text>
                  </View>

                  <View style={{ flex: 2, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <View style={styles.avatarCircle}>
                      <Text style={styles.avatarText}>
                        {(u.nombres?.[0] || 'U').toUpperCase()}
                      </Text>
                    </View>
                    <Text style={styles.userName} numberOfLines={1}>
                      {u.nombres} {u.apellidos}
                    </Text>
                  </View>

                  <View style={{ flex: 2.5, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Mail size={14} color="#6B7280" />
                    <Text style={styles.userEmail} numberOfLines={1}>
                      {u.correo}
                    </Text>
                  </View>

                  <View style={{ flex: 1.5, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Phone size={14} color="#6B7280" />
                    <Text style={styles.userPhone}>{u.celular || '-'}</Text>
                  </View>

                  <View style={{ width: 110, alignItems: 'center' }}>
                    <TouchableOpacity
                      style={[
                        styles.statusPill,
                        u.activo !== false ? styles.statusPillActive : styles.statusPillInactive,
                      ]}
                      onPress={() => handleToggleActivo(u)}
                      activeOpacity={0.7}
                    >
                      <View
                        style={[
                          styles.statusDot,
                          { backgroundColor: u.activo !== false ? '#10B981' : '#9CA3AF' },
                        ]}
                      />
                      <Text
                        style={[
                          styles.statusText,
                          { color: u.activo !== false ? '#065F46' : '#4B5563' },
                        ]}
                      >
                        {u.activo !== false ? t('registroUsuarios.filterActive', 'Activo') : t('registroUsuarios.filterInactive', 'Inactivo')}
                      </Text>
                    </TouchableOpacity>
                  </View>

                  <View style={{ width: 120, flexDirection: 'row', justifyContent: 'center', gap: 8 }}>
                    <TouchableOpacity
                      style={styles.actionBtnEdit}
                      onPress={() => handleEditar(u)}
                      activeOpacity={0.7}
                    >
                      <Edit2 size={16} color="#00594C" />
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.actionBtnDelete}
                      onPress={() => handleEliminar(u)}
                      activeOpacity={0.7}
                    >
                      <Trash2 size={16} color="#DC2626" />
                    </TouchableOpacity>
                  </View>
                </View>
              ))}
            </ScrollView>
          </View>
        ) : (
          // VISTA DE TARJETAS PARA DISPOSITIVOS MÓVILES
          <View style={styles.cardsContainer}>
            {usuariosFiltrados.map((u) => (
              <View key={u.usuarioId} style={styles.userCard}>
                <View style={styles.userCardHeader}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <View style={styles.avatarCircle}>
                      <Text style={styles.avatarText}>
                        {(u.nombres?.[0] || 'U').toUpperCase()}
                      </Text>
                    </View>
                    <View>
                      <Text style={styles.userName}>
                        {u.nombres} {u.apellidos}
                      </Text>
                      <Text style={styles.idBadgeSmall}>ID #{u.usuarioId}</Text>
                    </View>
                  </View>

                  <TouchableOpacity
                    style={[
                      styles.statusPill,
                      u.activo !== false ? styles.statusPillActive : styles.statusPillInactive,
                    ]}
                    onPress={() => handleToggleActivo(u)}
                  >
                    <Text
                      style={[
                        styles.statusText,
                        { color: u.activo !== false ? '#065F46' : '#4B5563' },
                      ]}
                    >
                      {u.activo !== false ? t('registroUsuarios.filterActive', 'Activo') : t('registroUsuarios.filterInactive', 'Inactivo')}
                    </Text>
                  </TouchableOpacity>
                </View>

                <View style={styles.userCardBody}>
                  <View style={styles.cardInfoRow}>
                    <Mail size={15} color="#6B7280" />
                    <Text style={styles.cardInfoText}>{u.correo}</Text>
                  </View>
                  <View style={styles.cardInfoRow}>
                    <Phone size={15} color="#6B7280" />
                    <Text style={styles.cardInfoText}>{u.celular || t('contactos.noPhone', 'Sin celular registrado')}</Text>
                  </View>
                </View>

                <View style={styles.userCardFooter}>
                  <TouchableOpacity
                    style={styles.cardBtnEdit}
                    onPress={() => handleEditar(u)}
                    activeOpacity={0.7}
                  >
                    <Edit2 size={15} color="#00594C" style={{ marginRight: 6 }} />
                    <Text style={styles.cardBtnEditText}>{t('common.edit', 'Editar')}</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.cardBtnDelete}
                    onPress={() => handleEliminar(u)}
                    activeOpacity={0.7}
                  >
                    <Trash2 size={15} color="#DC2626" style={{ marginRight: 6 }} />
                    <Text style={styles.cardBtnDeleteText}>{t('common.delete', 'Eliminar')}</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))}
          </View>
        )}
      </ScrollView>

      {/* ======================================================== */}
      {/* MODAL CREAR / EDITAR USUARIO                             */}
      {/* ======================================================== */}
      <AppModal legacyContent
        visible={modalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, !isDesktop && styles.modalCardMobile]}>
            {/* Cabecera Modal */}
            <View style={styles.modalHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <View style={styles.modalIconBox}>
                  {editandoId ? <Edit2 size={20} color="#00594C" /> : <UserPlus size={20} color="#00594C" />}
                </View>
                <View>
                  <Text style={styles.modalTitle}>
                    {editandoId
                      ? t('gestionUsuarios.modalEditTitle', 'Editar Usuario')
                      : t('gestionUsuarios.modalCreateTitle', 'Registrar Nuevo Usuario')}
                  </Text>
                  <Text style={styles.modalSubtitle}>
                    {editandoId
                      ? t('gestionUsuarios.modalEditSubtitle', 'Modificando datos del usuario #{{id}}', { id: editandoId })
                      : t('gestionUsuarios.modalCreateSubtitle', 'Completa los campos para crear el registro')}
                  </Text>
                </View>
              </View>

              <TouchableOpacity style={styles.modalCloseBtn} onPress={() => setModalVisible(false)}>
                <X size={20} color="#6B7280" />
              </TouchableOpacity>
            </View>

            {errorForm ? (
              <View style={styles.errorBanner}>
                <Text style={styles.errorBannerText}>{errorForm}</Text>
              </View>
            ) : null}

            <ScrollView style={styles.modalBody} showsVerticalScrollIndicator={false}>
              {/* Campo Nombres */}
              <View style={styles.inputGroup}>
                <Text style={styles.fieldLabel}>
                  {t('gestionUsuarios.fieldName', 'Nombres')} <Text style={styles.requiredMark}>*</Text>
                </Text>
                <View style={styles.inputBox}>
                  <User size={18} color="#9CA3AF" style={styles.inputIcon} />
                  <TextInput
                    style={styles.textInput}
                    placeholder="Ej. Elvis"
                    placeholderTextColor="#9CA3AF"
                    value={nombres}
                    onChangeText={(val) => setNombres(val.replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑüÜ\s'-]/g, ''))}
                    autoCapitalize="words"
                  />
                </View>
              </View>

              {/* Campo Apellidos */}
              <View style={styles.inputGroup}>
                <Text style={styles.fieldLabel}>
                  {t('gestionUsuarios.fieldLastName', 'Apellidos')} <Text style={styles.requiredMark}>*</Text>
                </Text>
                <View style={styles.inputBox}>
                  <User size={18} color="#9CA3AF" style={styles.inputIcon} />
                  <TextInput
                    style={styles.textInput}
                    placeholder="Ej. del Aguila"
                    placeholderTextColor="#9CA3AF"
                    value={apellidos}
                    onChangeText={(val) => setApellidos(val.replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑüÜ\s'-]/g, ''))}
                    autoCapitalize="words"
                  />
                </View>
              </View>

              {/* Campo Correo */}
              <View style={styles.inputGroup}>
                <Text style={styles.fieldLabel}>
                  {t('gestionUsuarios.fieldEmail', 'Correo Electrónico')} <Text style={styles.requiredMark}>*</Text>
                </Text>
                <View style={styles.inputBox}>
                  <Mail size={18} color="#9CA3AF" style={styles.inputIcon} />
                  <TextInput
                    style={styles.textInput}
                    placeholder="correo@ejemplo.com"
                    placeholderTextColor="#9CA3AF"
                    value={correo}
                    onChangeText={(val) => setCorreo(val.trim().toLowerCase())}
                    keyboardType="email-address"
                    autoCapitalize="none"
                  />
                </View>
              </View>

              {/* Campo Celular */}
              <View style={styles.inputGroup}>
                <Text style={styles.fieldLabel}>{t('gestionUsuarios.fieldPhone', 'Celular / Teléfono (9 dígitos)')}</Text>
                <View style={styles.inputBox}>
                  <Phone size={18} color="#9CA3AF" style={styles.inputIcon} />
                  <TextInput
                    style={styles.textInput}
                    placeholder="Ej. 987654321"
                    placeholderTextColor="#9CA3AF"
                    value={celular}
                    onChangeText={(val) => setCelular(val.replace(/\D/g, '').slice(0, 9))}
                    keyboardType="phone-pad"
                    maxLength={9}
                  />
                </View>
              </View>

              {/* Campo Clave */}
              <View style={styles.inputGroup}>
                <Text style={styles.fieldLabel}>
                  {t('gestionUsuarios.fieldPassword', 'Contraseña de Acceso')} {editandoId ? `(${t('common.details', 'Opcional')})` : ''}
                </Text>
                <View style={styles.inputBox}>
                  <Lock size={18} color="#9CA3AF" style={styles.inputIcon} />
                  <TextInput
                    style={styles.textInput}
                    placeholder={t('gestionUsuarios.placeholderPassEnter', 'Contraseña del usuario')}
                    placeholderTextColor="#9CA3AF"
                    value={clave}
                    onChangeText={setClave}
                    secureTextEntry
                  />
                </View>
              </View>

              {/* Switch Estado Activo (solo al editar o configurar) */}
              {editandoId !== null && (
                <View style={styles.switchRow}>
                  <View>
                    <Text style={styles.switchLabel}>{t('gestionUsuarios.accountStatus', 'Estado del Usuario')}</Text>
                    <Text style={styles.switchSubtext}>
                      {activo
                        ? t('gestionUsuarios.accountStatusActiveDesc', 'El usuario tiene acceso activo al sistema')
                        : t('gestionUsuarios.accountStatusInactiveDesc', 'El usuario está inactivo')}
                    </Text>
                  </View>
                  <ToggleSwitch
                    value={activo}
                    onValueChange={setActivo}
                  />
                </View>
              )}
            </ScrollView>

            {/* Botones de acción modal */}
            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={[styles.btnSave, guardando && { opacity: 0.7 }]}
                onPress={handleGuardar}
                disabled={guardando}
              >
                {guardando ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <Save size={16} color="#FFFFFF" style={{ marginRight: 6 }} />
                    <Text style={styles.btnSaveText}>
                      {editandoId
                        ? t('common.saveChanges', 'Guardar Cambios')
                        : t('registroUsuarios.btnSave', 'Registrar Usuario')}
                    </Text>
                  </>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.btnCancel}
                onPress={() => setModalVisible(false)}
                disabled={guardando}
              >
                <DoorOpen size={16} color={Colors.textSecondary} />
                <Text style={styles.btnCancelText}>{t('common.cancel', 'Cancelar')}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </AppModal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 14,
    backgroundColor: Colors.background,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  backButton: {
    padding: 6,
    borderRadius: 6,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    marginRight: 4,
  },
  titleIconBox: {
    width: 36,
    height: 36,
    borderRadius: 6,
    backgroundColor: Colors.accentMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.text,
  },
  headerSubtitle: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  btnRefresh: {
    width: 38,
    height: 38,
    borderRadius: 6,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  spin: {
    opacity: 0.6,
  },
  btnNuevo: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.primary,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 6,
    gap: 6,
  },
  btnNuevoText: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 12,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
  },
  metricsRow: {
    flexDirection: 'row',
    gap: 14,
    marginBottom: 20,
  },
  metricCard: {
    flex: 1,
    backgroundColor: Colors.background,
    borderRadius: 6,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  metricIconBox: {
    width: 38,
    height: 38,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metricValue: {
    fontSize: 20,
    fontWeight: '700',
    color: Colors.text,
  },
  metricLabel: {
    fontSize: 12,
    color: Colors.textSecondary,
    fontWeight: '500',
  },
  filterBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 14,
    marginBottom: 16,
  },
  filterBarMobile: {
    flexDirection: 'column',
    alignItems: 'stretch',
  },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 6,
    paddingHorizontal: 11,
    height: 38,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: Colors.text,
    paddingVertical: 0,
    outlineWidth: 0 as any,
  },
  filterPillsRow: {
    flexDirection: 'row',
    gap: 6,
  },
  filterPill: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 6,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  filterPillActive: {
    backgroundColor: Colors.accentMuted,
    borderColor: Colors.primary,
  },
  filterPillText: {
    fontSize: 12,
    fontWeight: '500',
    color: Colors.textSecondary,
  },
  filterPillTextActive: {
    color: Colors.primary,
    fontWeight: '600',
  },
  loadingContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  loadingText: {
    marginTop: 10,
    fontSize: 13,
    color: Colors.textSecondary,
  },
  emptyContainer: {
    backgroundColor: Colors.background,
    borderRadius: 6,
    padding: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.text,
    marginTop: 12,
  },
  emptySubtitle: {
    fontSize: 12,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginTop: 4,
    maxWidth: 360,
  },
  btnEmptyCreate: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.primary,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 6,
    marginTop: 14,
  },
  btnEmptyCreateText: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 12,
  },
  tableCard: {
    backgroundColor: Colors.background,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
  },
  tableHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  th: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    backgroundColor: Colors.background,
  },
  tableRowEven: {
    backgroundColor: Colors.surface,
  },
  idBadge: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.primary,
    backgroundColor: Colors.accentMuted,
    paddingVertical: 2,
    paddingHorizontal: 6,
    borderRadius: 4,
    alignSelf: 'flex-start',
  },
  avatarCircle: {
    width: 30,
    height: 30,
    borderRadius: 6,
    backgroundColor: Colors.accentMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: Colors.primary,
    fontWeight: '700',
    fontSize: 11,
  },
  userName: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.text,
  },
  userEmail: {
    fontSize: 12,
    color: Colors.textSecondary,
  },
  userPhone: {
    fontSize: 12,
    color: Colors.textSecondary,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 4,
    borderWidth: 1,
  },
  statusPillActive: {
    backgroundColor: Colors.accentMuted,
    borderColor: Colors.border,
  },
  statusPillInactive: {
    backgroundColor: Colors.surface,
    borderColor: Colors.border,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusText: {
    fontSize: 10.5,
    fontWeight: '600',
  },
  actionBtnEdit: {
    width: 30,
    height: 30,
    borderRadius: 6,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionBtnDelete: {
    width: 30,
    height: 30,
    borderRadius: 6,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardsContainer: {
    gap: 12,
  },
  userCard: {
    backgroundColor: Colors.background,
    borderRadius: 6,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  userCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  idBadgeSmall: {
    fontSize: 11,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  userCardBody: {
    gap: 6,
    paddingVertical: 8,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: Colors.border,
    marginBottom: 10,
  },
  cardInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cardInfoText: {
    fontSize: 12,
    color: Colors.textSecondary,
  },
  userCardFooter: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
  },
  cardBtnEdit: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 5,
    paddingHorizontal: 10,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 6,
  },
  cardBtnEditText: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.primary,
  },
  cardBtnDelete: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 5,
    paddingHorizontal: 10,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 6,
  },
  cardBtnDeleteText: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.error,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: Colors.overlay,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  modalCard: {
    width: '100%',
    maxWidth: 500,
    backgroundColor: Colors.background,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
  },
  modalCardMobile: {
    maxHeight: '90%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    backgroundColor: Colors.background,
  },
  modalIconBox: {
    width: 34,
    height: 34,
    borderRadius: 6,
    backgroundColor: Colors.accentMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.text,
  },
  modalSubtitle: {
    fontSize: 11,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  modalCloseBtn: {
    padding: 6,
    borderRadius: 6,
    backgroundColor: Colors.surface,
  },
  errorBanner: {
    backgroundColor: Colors.surface,
    marginHorizontal: 16,
    marginTop: 12,
    padding: 10,
    borderRadius: 6,
    borderLeftWidth: 3,
    borderLeftColor: Colors.error,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  errorBannerText: {
    color: Colors.error,
    fontSize: 12,
    fontWeight: '600',
  },
  modalBody: {
    padding: 16,
    maxHeight: 420,
  },
  inputGroup: {
    marginBottom: 12,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.textSecondary,
    marginBottom: 5,
  },
  requiredMark: {
    color: Colors.error,
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 6,
    paddingHorizontal: 11,
    height: 38,
  },
  inputIcon: {
    marginRight: 8,
  },
  textInput: {
    flex: 1,
    fontSize: 13,
    color: Colors.text,
    paddingVertical: 0,
    outlineWidth: 0 as any,
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
    backgroundColor: Colors.surface,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: Colors.border,
    marginVertical: 6,
  },
  switchLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.text,
  },
  switchSubtext: {
    fontSize: 11,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  modalFooter: {
    flexDirection: 'row',
    justifyContent: 'flex-start',
    gap: 10,
    padding: 14,
    backgroundColor: Colors.background,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  btnCancel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 6,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  btnCancelText: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  btnSave: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 6,
    backgroundColor: Colors.primary,
  },
  btnSaveText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#FFFFFF',
  },
});
