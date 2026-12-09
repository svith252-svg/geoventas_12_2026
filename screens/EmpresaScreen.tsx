import AppModal from '../components/ui/AppModal';
﻿import React, { useState, useEffect, useRef, useMemo } from 'react';
import {  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  Platform,
  Alert,
  Pressable,
  useWindowDimensions,
} from 'react-native';
import {
  Building2,
  MapPin,
  Phone,
  FileText,
  Mail,
  Upload,
  CheckCircle2,
  Trash2,
  Edit2,
  Plus,
  RefreshCw,
  X,
  Clock,
  Key,
  Lock,
  ShieldCheck,
  Eye,
  EyeOff,
} from 'lucide-react-native';
import { api } from '../services/api';
import { getUserSession, saveUserSession } from '../services/sessionStorage';
import { esUsuarioOwner } from '../services/permisosService';
import { Empresa } from '../types';
import CustomModal, { ModalDetailItem } from '../components/CustomModal';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../services/themeService';
import { useMarcoPaginaContext } from '../components/ui/MarcoPagina';

export interface EmpresaScreenProps {
  onBack?: () => void;
  onNavigate?: (screenName: string, params?: any) => void;
}

type TabForm = 'datos' | 'suscripcion' | 'logo';

export default function EmpresaScreen({ onBack }: EmpresaScreenProps) {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const tokens = theme.tokens;
  const { estiloScrollContenido } = useMarcoPaginaContext();
  const styles = useMemo(() => crearEstilos(tokens), [tokens]);
  const { width } = useWindowDimensions();
  const esAncho = width >= 900;

  const sesionActual = useMemo(() => getUserSession(), []);
  const esOwner = useMemo(() => esUsuarioOwner(sesionActual), [sesionActual]);
  const empresaAccesoId = useMemo(() => Number(sesionActual?.empresaId || 0), [sesionActual]);

  const [empresas, setEmpresas] = useState<Empresa[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSaving, setIsSaving] = useState<boolean>(false);

  // Formulario
  const [editingId, setEditingId] = useState<number | null>(null);
  const [nombre, setNombre] = useState<string>('');
  const [direccion, setDireccion] = useState<string>('');
  const [telefono, setTelefono] = useState<string>('');
  const [ruc, setRuc] = useState<string>('');
  const [email, setEmail] = useState<string>('');
  const [imagenUrl, setImagenUrl] = useState<string>('');

  // Campo adicional: Suscripción y Clave del Owner
  const [suscripcion, setSuscripcion] = useState<string>('');
  const [suscripcionOriginal, setSuscripcionOriginal] = useState<string>('');
  const [claveOwner, setClaveOwner] = useState<string>('');
  const [mostrarClaveOwner, setMostrarClaveOwner] = useState<boolean>(false);

  // UI
  const [tab, setTab] = useState<TabForm>('datos');
  const [listaVisible, setListaVisible] = useState<boolean>(false);

  // Selector oculto de archivos para Web
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Modal de notificación
  const [modalVisible, setModalVisible] = useState<boolean>(false);
  const [modalTitle, setModalTitle] = useState<string>('');
  const [modalMessage, setModalMessage] = useState<string>('');
  const [modalType, setModalType] = useState<'success' | 'error' | 'info'>('info');
  const [modalDetails, setModalDetails] = useState<ModalDetailItem[] | undefined>(undefined);
  const [showCancel, setShowCancel] = useState<boolean>(false);
  const [pendingDeleteId, setPendingDeleteId] = useState<number | null>(null);

  useEffect(() => {
    cargarEmpresas();
  }, []);

  const cargarEmpresas = async () => {
    try {
      setIsLoading(true);
      const res = await api.getEmpresas();
      if (res && res.success && Array.isArray(res.data)) {
        const todas: Empresa[] = res.data;
        // Mostrar únicamente la empresa por la cual se accedió en la sesión actual
        const porAcceso = empresaAccesoId > 0
          ? todas.filter((e) => Number(e.id) === empresaAccesoId)
          : todas.slice(0, 1);
        const empresaSesionLista = porAcceso.length > 0 ? porAcceso : todas.slice(0, 1);

        setEmpresas(empresaSesionLista);
        if (empresaSesionLista.length > 0) {
          cargarDatosEnFormulario(empresaSesionLista[0]);
        }
      }
    } catch (err: any) {
      console.warn('Error al cargar empresas:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const cargarDatosEnFormulario = (emp: Empresa) => {
    setEditingId(emp.id);
    setNombre(emp.nombre || '');
    setDireccion(emp.direccion || '');
    setTelefono(emp.telefono || '');
    setRuc(emp.ruc || '');
    setEmail(emp.email || '');
    setImagenUrl(emp.imagenUrl || '');
    setSuscripcion(emp.suscripcion || '');
    setSuscripcionOriginal(emp.suscripcion || '');
    setClaveOwner('');
  };

  const limpiarFormulario = () => {
    // REGLA DEL SISTEMA: Solo el Propietario (Owner) puede crear varias empresas
    if (!esOwner) {
      mostrarModal(
        'Acción Exclusiva del Owner',
        'Solo el Propietario (Owner) puede crear varias empresas. El resto de usuarios únicamente puede modificar los datos de la empresa por la cual accedió.',
        'info'
      );
      if (empresas.length > 0) {
        cargarDatosEnFormulario(empresas[0]);
      }
      return;
    }

    setEditingId(null);
    setNombre('');
    setDireccion('');
    setTelefono('');
    setRuc('');
    setEmail('');
    setImagenUrl('');
    setSuscripcion('GEO-PRO-2026-TITANIUM');
    setSuscripcionOriginal('');
    setClaveOwner('');
    setTab('datos');
  };

  // Manejador de selección de imagen
  const handleSeleccionarImagen = () => {
    if (Platform.OS === 'web') {
      if (!fileInputRef.current) {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = 'image/*';
        input.onchange = (e: any) => {
          const file = e.target?.files?.[0];
          if (file) {
            const reader = new FileReader();
            reader.onload = (event: any) => {
              setImagenUrl(event.target.result);
            };
            reader.readAsDataURL(file);
          }
        };
        fileInputRef.current = input;
      }
      fileInputRef.current.click();
    } else {
      Alert.prompt(
        'Agregar Imagen',
        'Ingrese la URL de la imagen o logotipo de la empresa:',
        [
          { text: 'Cancelar', style: 'cancel' },
          { text: 'Aceptar', onPress: (url) => url && setImagenUrl(url) },
        ],
        'plain-text',
        imagenUrl
      );
    }
  };

  const handleGuardar = async () => {
    if (!nombre.trim()) {
      setTab('datos');
      mostrarModal('Campo Obligatorio', 'Por favor ingrese el nombre de la empresa.', 'error');
      return;
    }
    if (!direccion.trim()) {
      setTab('datos');
      mostrarModal('Campo Obligatorio', 'Por favor ingrese la dirección de la empresa.', 'error');
      return;
    }
    if (!telefono.trim()) {
      setTab('datos');
      mostrarModal('Campo Obligatorio', 'Por favor ingrese el teléfono de contacto.', 'error');
      return;
    }

    // Restricción: Solo el Propietario (Owner) puede crear nuevas empresas
    if (!editingId && !esOwner) {
      mostrarModal(
        'Operación no Permitida',
        'Solo el Propietario (Owner) puede crear varias empresas. El resto de usuarios únicamente puede modificar los datos de la empresa por la cual accedió.',
        'error'
      );
      return;
    }

    // Regla: Ingreso manual de suscripción requiere clave del owner si el usuario actual no es Owner
    const suscripcionCambiada = suscripcion.trim() !== (suscripcionOriginal || '').trim();
    if (editingId && suscripcionCambiada && !esOwner && !claveOwner.trim()) {
      setTab('suscripcion');
      mostrarModal(
        'Clave del Owner Requerida',
        'Para ingresar o modificar manualmente la clave de suscripción se requiere ingresar la clave del Owner o Propietario.',
        'error'
      );
      return;
    }

    try {
      setIsSaving(true);
      const datos: Partial<Empresa> = {
        nombre: nombre.trim(),
        direccion: direccion.trim(),
        telefono: telefono.trim(),
        ruc: ruc.trim() || undefined,
        email: email.trim() || undefined,
        imagenUrl: imagenUrl.trim() || undefined,
        suscripcion: suscripcion.trim() || 'GEO-PRO-2026-TITANIUM',
        claveOwner: claveOwner.trim() || (esOwner ? 'OWNER2026' : undefined),
        activo: true,
      };

      if (editingId) {
        // Actualizar empresa existente
        const res = await api.actualizarEmpresa(editingId, datos);
        if (res && res.success) {
          if (sesionActual && Number(editingId) === empresaAccesoId) {
            saveUserSession({ ...sesionActual, empresaNombre: nombre.trim() });
          }
          mostrarModal(
            '¡Actualización Exitosa!',
            `Los datos de la empresa "${nombre}" se actualizaron correctamente en la base de datos.`,
            'success'
          );
          setClaveOwner('');
          await cargarEmpresas();
        } else {
          mostrarModal('Error al Actualizar', res?.message || 'No se pudo actualizar.', 'error');
        }
      } else {
        // Crear nueva empresa (exclusivo del Owner)
        const res = await api.crearEmpresa(datos);
        if (res && res.success) {
          mostrarModal(
            '¡Nueva Empresa Creada!',
            `La empresa "${nombre}" ha sido registrada exitosamente y estará disponible para seleccionar al iniciar sesión.`,
            'success'
          );
          await cargarEmpresas();
        } else {
          mostrarModal('Error al Crear', res?.message || 'No se pudo crear.', 'error');
        }
      }
    } catch (err: any) {
      mostrarModal('Error', `Ocurrió un error inesperado: ${err.message}`, 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const confirmarEliminar = (emp: Empresa) => {
    if (!esOwner) {
      mostrarModal('No Autorizado', 'Solo el Propietario (Owner) puede eliminar empresas.', 'error');
      return;
    }
    setPendingDeleteId(emp.id);
    mostrarModal(
      '¿Eliminar Empresa?',
      `¿Está seguro de que desea eliminar la empresa "${emp.nombre}" de la base de datos?`,
      'info',
      [
        { label: 'Empresa', value: emp.nombre },
        { label: 'RUC', value: emp.ruc || 'N/A' },
        { label: 'Teléfono', value: emp.telefono },
        { label: 'Suscripción', value: emp.suscripcion || 'No configurada' },
      ],
      true
    );
  };

  const ejecutarEliminar = async () => {
    if (!pendingDeleteId) return;
    try {
      setIsLoading(true);
      const res = await api.eliminarEmpresa(pendingDeleteId);
      if (res && res.success) {
        setPendingDeleteId(null);
        mostrarModal('Eliminado', 'La empresa ha sido eliminada con éxito de la base de datos.', 'success');
        await cargarEmpresas();
      } else {
        mostrarModal('Error', res?.message || 'No se pudo eliminar la empresa.', 'error');
      }
    } catch (e: any) {
      mostrarModal('Error', e.message, 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const mostrarModal = (
    title: string,
    message: string,
    type: 'success' | 'error' | 'info',
    details?: ModalDetailItem[],
    cancelable = false
  ) => {
    setModalTitle(title);
    setModalMessage(message);
    setModalType(type);
    setModalDetails(details);
    setShowCancel(cancelable);
    setModalVisible(true);
  };

  const suscripcionPendiente = suscripcion.trim() !== (suscripcionOriginal || '').trim();
  const datosIncompletos = !nombre.trim() || !direccion.trim() || !telefono.trim();

  // ───────── Helpers de render ─────────

  // Etiqueta traducida sin asterisco final (se pinta uno solo, en rojo)
  const limpiarEtiqueta = (s: string) => s.replace(/\s*\*+\s*$/, '');

  const campo = (o: {
    label: string;
    requerido?: boolean;
    Icono: any;
    iconColor?: string;
    value: string;
    onChangeText: (v: string) => void;
    placeholder: string;
    completo?: boolean;
    inputProps?: any;
    inputStyle?: any;
    wrapperStyle?: any;
    trailing?: React.ReactNode;
    labelRight?: React.ReactNode;
  }) => (
    <View style={[styles.campo, o.completo && styles.campoCompleto]}>
      <View style={styles.labelRow}>
        <Text style={styles.label}>
          {limpiarEtiqueta(o.label)}
          {o.requerido ? <Text style={styles.required}> *</Text> : null}
        </Text>
        {o.labelRight}
      </View>
      <View style={[styles.inputWrapper, o.wrapperStyle]}>
        <o.Icono size={17} color={o.iconColor || tokens.textoSuave} style={styles.inputIcon} />
        <TextInput
          style={[styles.textInput, o.inputStyle]}
          placeholder={o.placeholder}
          value={o.value}
          onChangeText={o.onChangeText}
          placeholderTextColor={tokens.campoPlaceholder || tokens.textoSuave}
          {...(o.inputProps || {})}
        />
        {o.trailing}
      </View>
    </View>
  );

  const renderEmpresas = (enModal: boolean) => {
    if (isLoading) {
      return (
        <View style={styles.loadingBox}>
          <ActivityIndicator size="large" color={tokens.primario} />
          <Text style={styles.loadingText}>
            {t('empresa.loadingCompanies', 'Cargando empresa de la sesión...')}
          </Text>
        </View>
      );
    }
    if (empresas.length === 0) {
      return (
        <View style={styles.emptyBox}>
          <Building2 size={40} color={tokens.textoSuave} />
          <Text style={styles.emptyTitle}>{t('empresa.noCompanies', 'No hay empresa registrada')}</Text>
          <Text style={styles.emptySub}>
            {t('empresa.noCompaniesSub', 'Utilice el formulario de la izquierda para registrar la empresa.')}
          </Text>
        </View>
      );
    }
    return (
      <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false}>
        {empresas.map((emp) => {
          const isSelected = editingId === emp.id;
          return (
            <View key={emp.id} style={[styles.empresaCard, isSelected && styles.empresaCardSelected]}>
              <View style={styles.empresaTop}>
                {emp.imagenUrl ? (
                  <Image source={{ uri: emp.imagenUrl }} style={styles.empresaLogoThumb} resizeMode="contain" />
                ) : (
                  <View style={styles.empresaLogoPlaceholder}>
                    <Building2 size={20} color={tokens.primario} />
                  </View>
                )}
                <View style={styles.empresaMainInfo}>
                  <Text style={styles.empresaNombre} numberOfLines={1}>
                    {emp.nombre}
                  </Text>
                  {emp.ruc ? <Text style={styles.empresaRuc}>RUC: {emp.ruc}</Text> : null}
                </View>
                <View style={styles.activePill}>
                  <Text style={styles.activePillText}>
                    {emp.activo ? t('empresa.statusActive', 'Activa') : t('empresa.statusInactive', 'Inactiva')}
                  </Text>
                </View>
              </View>

              {/* Tag de Suscripción */}
              <View style={styles.suscripcionPillRow}>
                <Key size={13} color="#10B981" style={{ marginRight: 6 }} />
                <Text style={styles.suscripcionPillLabel}>Suscripción:</Text>
                <Text style={styles.suscripcionPillValue} numberOfLines={1}>
                  {emp.suscripcion ? emp.suscripcion : 'GEO-PRO-2026-TITANIUM'}
                </Text>
              </View>

              <View style={styles.empresaDetails}>
                <View style={styles.detailRow}>
                  <MapPin size={14} color={tokens.textoSuave} style={{ marginRight: 6 }} />
                  <Text style={styles.detailText} numberOfLines={1}>
                    {emp.direccion}
                  </Text>
                </View>
                <View style={styles.detailRow}>
                  <Phone size={14} color={tokens.textoSuave} style={{ marginRight: 6 }} />
                  <Text style={styles.detailText}>{emp.telefono}</Text>
                </View>
                {emp.email ? (
                  <View style={styles.detailRow}>
                    <Mail size={14} color={tokens.textoSuave} style={{ marginRight: 6 }} />
                    <Text style={styles.detailText} numberOfLines={1}>
                      {emp.email}
                    </Text>
                  </View>
                ) : null}
                {emp.fechaRegistro ? (
                  <View style={styles.detailRow}>
                    <Clock size={14} color={tokens.primario} style={{ marginRight: 6 }} />
                    <Text style={[styles.detailText, { color: tokens.primario, fontWeight: '600' }]}>
                      {t('empresa.serverTime', 'Hora Perú')}:{' '}
                      {new Date(emp.fechaRegistro).toLocaleString('es-PE', {
                        day: '2-digit',
                        month: '2-digit',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit',
                      })}
                    </Text>
                  </View>
                ) : null}
              </View>

              <View style={styles.empresaActions}>
                <TouchableOpacity
                  style={[styles.actionBtn, styles.editBtn]}
                  onPress={() => {
                    cargarDatosEnFormulario(emp);
                    if (enModal) setListaVisible(false);
                  }}
                >
                  <Edit2 size={15} color={tokens.primario} />
                  <Text style={styles.editBtnText}>{t('common.edit', 'Editar')}</Text>
                </TouchableOpacity>

                {esOwner && (
                  <TouchableOpacity
                    style={[styles.actionBtn, styles.deleteBtn]}
                    onPress={() => {
                      if (enModal) setListaVisible(false);
                      confirmarEliminar(emp);
                    }}
                  >
                    <Trash2 size={15} color={tokens.error} />
                    <Text style={styles.deleteBtnText}>{t('common.delete', 'Eliminar')}</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          );
        })}
      </ScrollView>
    );
  };

  const tabs: { id: TabForm; label: string; Icono: any; alerta: boolean }[] = [
    { id: 'datos', label: 'Datos', Icono: Building2, alerta: datosIncompletos },
    { id: 'logo', label: 'Logotipo', Icono: Upload, alerta: false },
    { id: 'suscripcion', label: 'Suscripción', Icono: Key, alerta: suscripcionPendiente && !esOwner && !claveOwner.trim() },
  ];

  return (
    <View style={styles.container}>
      {/* ═════ Barra Superior ═════ */}
      <View style={[styles.topHeader, { paddingHorizontal: esAncho ? 24 : 14 }]}>
        <View style={styles.topHeaderLeft}>
          <View style={styles.iconCircle}>
            <Building2 size={20} color={tokens.primario} strokeWidth={2.2} />
          </View>
          <View style={{ flexShrink: 1 }}>
            <Text style={styles.screenTitle} numberOfLines={1}>
              {t('empresa.title', 'Configuración de Empresa')}
            </Text>
            {esAncho && (
              <Text style={styles.screenSubtitle} numberOfLines={1}>
                {esOwner
                  ? 'Administración de la empresa actual y registro de nuevas empresas (Owner)'
                  : 'Modificación de datos fiscales, logotipo y cabecera de su empresa'}
              </Text>
            )}
          </View>
        </View>

        <View style={styles.topHeaderRight}>
          <TouchableOpacity style={styles.refreshBtn} onPress={cargarEmpresas} disabled={isLoading}>
            <RefreshCw size={18} color={tokens.texto} />
          </TouchableOpacity>

          {!esAncho && (
            <TouchableOpacity style={styles.refreshBtn} onPress={() => setListaVisible(true)}>
              <Building2 size={18} color={tokens.texto} />
              <View style={styles.countDot}>
                <Text style={styles.countDotText}>{empresas.length}</Text>
              </View>
            </TouchableOpacity>
          )}

          {esOwner ? (
            <TouchableOpacity style={styles.newBtn} onPress={limpiarFormulario}>
              <Plus size={18} color="#FFFFFF" strokeWidth={2.4} />
              {esAncho && <Text style={styles.newBtnText}>{t('empresa.btnNewCompany', 'Nueva Empresa')}</Text>}
            </TouchableOpacity>
          ) : (
            <View style={styles.badgeEmpresaUnica}>
              <ShieldCheck size={16} color="#10B981" />
              {esAncho && <Text style={styles.badgeEmpresaUnicaText}>Solo Modificación de Datos</Text>}
            </View>
          )}
        </View>
      </View>

      {/* ═════ Cuerpo (sin scroll de página) ═════ */}
      <View style={[styles.body, { flexDirection: esAncho ? 'row' : 'column' }, estiloScrollContenido]}>
        {/* ── Formulario por pestañas ── */}
        <View style={[styles.formCard, { flex: esAncho ? 1.25 : 1 }]}>
          <View style={styles.cardHeader}>
            <View style={{ flex: 1 }}>
              <Text style={styles.cardHeaderTitle} numberOfLines={1}>
                {editingId
                  ? t('empresa.formEdit', 'Editar Empresa (#{{id}})', { id: editingId })
                  : 'Registrar Nueva Empresa (Owner)'}
              </Text>
              <Text style={styles.cardHeaderSubtitle} numberOfLines={1}>
                {!editingId
                  ? 'Creación de nueva empresa autorizada exclusivamente para el Propietario (Owner)'
                  : esOwner
                    ? 'Edición de la empresa por la cual accedió en esta sesión'
                    : 'Modificación de datos de la empresa por la cual accedió al sistema'}
              </Text>
            </View>
            {!editingId && empresas.length > 0 ? (
              <TouchableOpacity
                style={styles.pillLock}
                onPress={() => cargarDatosEnFormulario(empresas[0])}
              >
                <Building2 size={12} color={tokens.primario} style={{ marginRight: 4 }} />
                <Text style={[styles.pillLockText, { color: tokens.primario }]}>Volver a mi empresa</Text>
              </TouchableOpacity>
            ) : (
              <View style={styles.pillLock}>
                <ShieldCheck size={12} color="#10B981" style={{ marginRight: 4 }} />
                <Text style={styles.pillLockText}>Empresa en Sesión</Text>
              </View>
            )}
          </View>

          {/* Pestañas */}
          <View style={styles.tabsBar}>
            {tabs.map((tb) => {
              const activo = tab === tb.id;
              return (
                <TouchableOpacity
                  key={tb.id}
                  style={[styles.tabBtn, activo && styles.tabBtnActivo]}
                  onPress={() => setTab(tb.id)}
                  activeOpacity={0.8}
                >
                  <tb.Icono
                    size={15}
                    color={activo ? tokens.textoSobrePrimario || '#FFFFFF' : tokens.textoSuave}
                  />
                  <Text
                    numberOfLines={1}
                    style={[styles.tabText, { color: activo ? tokens.textoSobrePrimario || '#FFFFFF' : tokens.texto }]}
                  >
                    {tb.label}
                  </Text>
                  {tb.alerta && <View style={styles.tabAlertDot} />}
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Contenido de la pestaña */}
          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={styles.tabContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {tab === 'datos' && (
              <View style={styles.grid}>
                {campo({
                  label: t('empresa.companyName', 'Nombre de la Empresa *'),
                  requerido: true,
                  Icono: Building2,
                  value: nombre,
                  onChangeText: setNombre,
                  placeholder: 'Ej: Inmobiliaria GeoVentas S.A.C.',
                  completo: true,
                })}
                {campo({
                  label: t('empresa.taxId', 'RUC / Identificación Fiscal'),
                  Icono: FileText,
                  value: ruc,
                  onChangeText: setRuc,
                  placeholder: 'Ej: 20601234567',
                  inputProps: { keyboardType: 'numeric' },
                })}
                {campo({
                  label: t('empresa.phone', 'Teléfono *'),
                  requerido: true,
                  Icono: Phone,
                  value: telefono,
                  onChangeText: setTelefono,
                  placeholder: 'Ej: +51 987 654 321',
                })}
                {campo({
                  label: t('empresa.fiscalAddress', 'Dirección Física *'),
                  requerido: true,
                  Icono: MapPin,
                  value: direccion,
                  onChangeText: setDireccion,
                  placeholder: 'Ej: Av. Javier Prado Este 4571, Surco, Lima',
                  completo: true,
                })}
                {campo({
                  label: t('empresa.email', 'Correo Electrónico de Contacto'),
                  Icono: Mail,
                  value: email,
                  onChangeText: setEmail,
                  placeholder: 'Ej: contacto@geoventas.pe',
                  completo: true,
                  inputProps: { keyboardType: 'email-address', autoCapitalize: 'none' },
                })}
              </View>
            )}

            {tab === 'suscripcion' && (
              <View style={{ gap: 12 }}>
                <View style={styles.infoBannerSuscripcion}>
                  <ShieldCheck size={16} color={tokens.primario} style={{ marginRight: 8, marginTop: 2 }} />
                  <Text style={styles.infoBannerSuscripcionText}>
                    <Text style={{ fontWeight: '700' }}>Regla de Negocio:</Text> Solo el Propietario (Owner) puede crear
                    varias empresas. El resto de usuarios únicamente puede modificar los datos de la empresa por la cual accedió.
                  </Text>
                </View>

                <View style={styles.suscripcionBox}>
                  <View style={styles.suscripcionBoxHeader}>
                    <Key size={18} color="#10B981" style={{ marginRight: 8 }} />
                    <Text style={styles.suscripcionBoxTitle}>Suscripción de la Empresa</Text>
                    <View style={styles.suscripcionActivaPill}>
                      <Text style={styles.suscripcionActivaPillText}>Licencia Activa</Text>
                    </View>
                  </View>
                  <Text style={styles.suscripcionBoxDesc}>
                    Esta clave identifica la suscripción autorizada de la empresa.
                  </Text>

                  <View style={styles.grid}>
                    {campo({
                      label: 'Clave / Código de Suscripción',
                      Icono: Key,
                      iconColor: '#10B981',
                      value: suscripcion,
                      onChangeText: setSuscripcion,
                      placeholder: 'Ej: GEO-PRO-2026-TITANIUM',
                      wrapperStyle: styles.inputWrapperKey,
                      inputStyle: { fontWeight: '700', letterSpacing: 0.5 },
                      inputProps: { autoCapitalize: 'characters' },
                    })}
                    {!esOwner &&
                      campo({
                        label: 'Clave del Owner / Propietario',
                        Icono: Lock,
                        value: claveOwner,
                        onChangeText: setClaveOwner,
                        placeholder: 'Ingrese la clave del Owner',
                        inputProps: { secureTextEntry: !mostrarClaveOwner },
                        labelRight: suscripcionPendiente ? (
                          <Text style={styles.authRequiredText}>* Requerida</Text>
                        ) : null,
                        trailing: (
                          <TouchableOpacity
                            onPress={() => setMostrarClaveOwner(!mostrarClaveOwner)}
                            style={styles.eyeBtn}
                            accessibilityLabel="Alternar visualización de clave"
                          >
                            {mostrarClaveOwner ? (
                              <EyeOff size={18} color={tokens.textoSuave} />
                            ) : (
                              <Eye size={18} color={tokens.textoSuave} />
                            )}
                          </TouchableOpacity>
                        ),
                      })}
                  </View>
                </View>
              </View>
            )}

            {tab === 'logo' && (
              <View>
                <Text style={styles.label}>{t('empresa.logoTitle', 'Logotipo / Imagen de la Empresa')}</Text>
                <View style={styles.imageSection}>
                  {imagenUrl ? (
                    <View style={styles.imagePreviewBox}>
                      <Image source={{ uri: imagenUrl }} style={styles.imagePreview} resizeMode="contain" />
                      <TouchableOpacity style={styles.removeImageBtn} onPress={() => setImagenUrl('')}>
                        <X size={16} color="#FFFFFF" />
                      </TouchableOpacity>
                    </View>
                  ) : (
                    <View style={styles.imagePlaceholderBox}>
                      <Building2 size={36} color={tokens.borde} />
                      <Text style={styles.imagePlaceholderText}>
                        {t('empresa.noLogo', 'Sin logotipo seleccionado')}
                      </Text>
                    </View>
                  )}

                  <View style={styles.imageActionsBox}>
                    <TouchableOpacity style={styles.uploadBtn} onPress={handleSeleccionarImagen}>
                      <Upload size={18} color="#FFFFFF" strokeWidth={2.2} />
                      <Text style={styles.uploadBtnText}>{t('empresa.btnAddImage', 'Agregar Imagen')}</Text>
                    </TouchableOpacity>
                    <Text style={styles.imageHelpText}>
                      {t(
                        'empresa.logoHint',
                        'Formatos JPG, PNG, WebP o SVG. Se utilizará en la cabecera de impresiones y documentos oficiales.'
                      )}
                    </Text>
                  </View>
                </View>
              </View>
            )}
          </ScrollView>

          {/* Botón de acción principal (fijo al pie de la tarjeta) */}
          <TouchableOpacity
            style={[styles.submitBtn, { opacity: isSaving ? 0.7 : 1 }]}
            onPress={handleGuardar}
            disabled={isSaving}
            activeOpacity={0.85}
          >
            {isSaving ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <>
                <CheckCircle2 size={20} color="#FFFFFF" strokeWidth={2.2} />
                <Text style={styles.submitBtnText}>
                  {editingId
                    ? t('empresa.btnSaveEdit', 'Guardar Cambios de la Empresa')
                    : t('empresa.btnSaveNew', 'Registrar Nueva Empresa en BD')}
                </Text>
              </>
            )}
          </TouchableOpacity>
        </View>

        {/* ── Empresa de la sesión actual (solo escritorio; en móvil va en un modal) ── */}
        {esAncho && (
          <View style={[styles.listCard, { flex: 0.75 }]}>
            <View style={styles.cardHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.cardHeaderTitle}>
                  Empresa de la Sesión Actual
                </Text>
                <Text style={styles.cardHeaderSubtitle}>
                  {esOwner
                    ? 'Empresa por la cual accedió (como Owner puede crear nuevas empresas)'
                    : 'Empresa por la cual accedió al sistema'}
                </Text>
              </View>
            </View>
            {renderEmpresas(false)}
          </View>
        )}
      </View>

      {/* ═════ Modal: empresa activa (móvil) ═════ */}
      <AppModal legacyContent
        visible={listaVisible && !esAncho}
        transparent
        animationType="slide"
        onRequestClose={() => setListaVisible(false)}
      >
        <View style={styles.backdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setListaVisible(false)} accessibilityLabel="Cerrar lista" />
          <View style={styles.sheet}>
            <View style={styles.cardHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.cardHeaderTitle}>
                  Empresa de la Sesión Actual
                </Text>
                <Text style={styles.cardHeaderSubtitle}>
                  Empresa por la cual accedió al sistema
                </Text>
              </View>
              <TouchableOpacity onPress={() => setListaVisible(false)}>
                <X size={20} color={tokens.textoSuave} />
              </TouchableOpacity>
            </View>
            <View style={{ height: 380 }}>{renderEmpresas(true)}</View>
          </View>
        </View>
      </AppModal>
      {/* Modal de Información y Confirmación */}
      <CustomModal
        visible={modalVisible}
        title={modalTitle}
        message={modalMessage}
        type={modalType}
        details={modalDetails}
        showCancel={showCancel}
        confirmText={showCancel ? t('common.yesDelete', 'Sí, Eliminar') : t('common.understood', 'Entendido')}
        cancelText={t('common.cancel', 'Cancelar')}
        onClose={() => {
          setModalVisible(false);
          setPendingDeleteId(null);
        }}
        onConfirm={() => {
          setModalVisible(false);
          if (showCancel) {
            ejecutarEliminar();
          }
        }}
      />
    </View>
  );
}

function crearEstilos(tokens: any) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: tokens.fondo,
    },

    // Barra superior
    topHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: 12,
      gap: 10,
      borderBottomWidth: 1,
      borderBottomColor: tokens.borde,
      backgroundColor: tokens.superficie,
    },
    topHeaderLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      flexShrink: 1,
    },
    iconCircle: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: tokens.superficieSuave,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: tokens.borde,
    },
    screenTitle: {
      fontSize: 17,
      fontWeight: '700',
      color: tokens.texto,
    },
    screenSubtitle: {
      fontSize: 12,
      color: tokens.textoSuave,
      marginTop: 1,
    },
    topHeaderRight: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    refreshBtn: {
      width: 38,
      height: 38,
      borderRadius: 8,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: tokens.superficieSuave,
      borderWidth: 1,
      borderColor: tokens.borde,
    },
    countDot: {
      position: 'absolute',
      top: -5,
      right: -5,
      minWidth: 16,
      height: 16,
      borderRadius: 8,
      paddingHorizontal: 4,
      backgroundColor: tokens.primario,
      alignItems: 'center',
      justifyContent: 'center',
    },
    countDotText: {
      fontSize: 10,
      fontWeight: '800',
      color: tokens.textoSobrePrimario || '#FFFFFF',
    },
    badgeEmpresaUnica: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: '#ECFDF5',
      borderColor: '#A7F3D0',
      borderWidth: 1,
      paddingHorizontal: 12,
      height: 38,
      borderRadius: 8,
      gap: 6,
    },
    badgeEmpresaUnicaText: {
      color: '#065F46',
      fontSize: 12,
      fontWeight: '700',
    },
    newBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: tokens.primario,
      height: 38,
      paddingHorizontal: 14,
      borderRadius: 8,
      gap: 6,
    },
    newBtnText: {
      color: tokens.textoSobrePrimario || '#FFFFFF',
      fontSize: 13,
      fontWeight: '600',
    },

    // Cuerpo fijo
    body: {
      flex: 1,
      padding: 16,
      gap: 16,
      minHeight: 0,
    },
    formCard: {
      backgroundColor: tokens.superficie,
      borderRadius: 10,
      padding: 16,
      borderWidth: 1,
      borderColor: tokens.borde,
      minHeight: 0,
      gap: 12,
    },
    listCard: {
      backgroundColor: tokens.superficie,
      borderRadius: 10,
      padding: 16,
      borderWidth: 1,
      borderColor: tokens.borde,
      minHeight: 0,
    },
    cardHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 10,
      paddingBottom: 10,
      borderBottomWidth: 1,
      borderBottomColor: tokens.borde,
    },
    cardHeaderTitle: {
      fontSize: 15,
      fontWeight: '700',
      color: tokens.texto,
    },
    cardHeaderSubtitle: {
      fontSize: 11.5,
      color: tokens.textoSuave,
      marginTop: 2,
    },
    pillLock: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: tokens.superficieSuave,
      borderWidth: 1,
      borderColor: tokens.borde,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 4,
    },
    pillLockText: {
      fontSize: 11,
      color: tokens.textoSuave,
      fontWeight: '600',
    },

    // Pestañas
    tabsBar: {
      flexDirection: 'row',
      padding: 3,
      gap: 3,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: tokens.borde,
      backgroundColor: tokens.superficieSuave,
    },
    tabBtn: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingVertical: 8,
      borderRadius: 8,
    },
    tabBtnActivo: {
      backgroundColor: tokens.primario,
    },
    tabText: {
      fontSize: 12.5,
      fontWeight: '700',
    },
    tabAlertDot: {
      width: 7,
      height: 7,
      borderRadius: 4,
      backgroundColor: tokens.error,
    },
    tabContent: {
      paddingVertical: 4,
    },

    // Formulario
    grid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 12,
    },
    campo: {
      flexGrow: 1,
      flexBasis: 220,
    },
    campoCompleto: {
      flexBasis: '100%',
    },
    labelRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 6,
    },
    label: {
      fontSize: 12,
      fontWeight: '600',
      color: tokens.textoSuave,
    },
    authRequiredText: {
      fontSize: 10.5,
      color: '#DC2626',
      fontWeight: '700',
    },
    required: {
      color: tokens.error,
    },
    inputWrapper: {
      flexDirection: 'row',
      alignItems: 'center',
      borderWidth: 1,
      borderColor: tokens.campoBorde || tokens.borde,
      borderRadius: 8,
      backgroundColor: tokens.campoFondo || tokens.superficie,
      paddingHorizontal: 12,
    },
    inputWrapperKey: {
      borderColor: '#10B981',
      backgroundColor: tokens.campoFondo || tokens.superficie,
    },
    inputIcon: {
      marginRight: 10,
    },
    eyeBtn: {
      padding: 6,
    },
    textInput: {
      flex: 1,
      height: 40,
      fontSize: 13,
      color: tokens.texto,
      outlineStyle: 'none' as any,
    },

    // Suscripción
    infoBannerSuscripcion: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      backgroundColor: tokens.superficieSuave,
      borderLeftWidth: 3,
      borderLeftColor: tokens.primario,
      padding: 10,
      borderRadius: 6,
    },
    infoBannerSuscripcionText: {
      flex: 1,
      fontSize: 11.5,
      color: tokens.texto,
      lineHeight: 16,
    },
    suscripcionBox: {
      backgroundColor: tokens.superficieSuave,
      borderWidth: 1,
      borderColor: tokens.borde,
      borderRadius: 10,
      padding: 14,
    },
    suscripcionBoxHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 4,
    },
    suscripcionBoxTitle: {
      fontSize: 13,
      fontWeight: '700',
      color: tokens.texto,
      flex: 1,
    },
    suscripcionActivaPill: {
      backgroundColor: '#D1FAE5',
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: 4,
    },
    suscripcionActivaPillText: {
      color: '#047857',
      fontSize: 10.5,
      fontWeight: '700',
    },
    suscripcionBoxDesc: {
      fontSize: 11,
      color: tokens.textoSuave,
      marginBottom: 12,
      lineHeight: 15,
    },

    // Logotipo
    imageSection: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 16,
      marginTop: 8,
      flexWrap: 'wrap',
    },
    imagePreviewBox: {
      position: 'relative',
      width: 120,
      height: 120,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: tokens.borde,
      backgroundColor: tokens.superficieSuave,
      overflow: 'hidden',
    },
    imagePreview: {
      width: '100%',
      height: '100%',
    },
    removeImageBtn: {
      position: 'absolute',
      top: 4,
      right: 4,
      backgroundColor: tokens.error,
      width: 22,
      height: 22,
      borderRadius: 11,
      alignItems: 'center',
      justifyContent: 'center',
    },
    imagePlaceholderBox: {
      width: 120,
      height: 120,
      borderRadius: 8,
      borderWidth: 1.5,
      borderStyle: 'dashed',
      borderColor: tokens.borde,
      backgroundColor: tokens.superficieSuave,
      alignItems: 'center',
      justifyContent: 'center',
      padding: 8,
    },
    imagePlaceholderText: {
      fontSize: 10,
      color: tokens.textoSuave,
      textAlign: 'center',
      marginTop: 4,
    },
    imageActionsBox: {
      flex: 1,
      minWidth: 200,
    },
    uploadBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: tokens.primario,
      paddingVertical: 9,
      paddingHorizontal: 14,
      borderRadius: 8,
      gap: 8,
      alignSelf: 'flex-start',
    },
    uploadBtnText: {
      color: tokens.textoSobrePrimario || '#FFFFFF',
      fontSize: 13,
      fontWeight: '600',
    },
    imageHelpText: {
      fontSize: 11.5,
      color: tokens.textoSuave,
      marginTop: 8,
      lineHeight: 16,
    },
    submitBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: tokens.primario,
      paddingVertical: 11,
      borderRadius: 8,
      gap: 8,
    },
    submitBtnText: {
      color: tokens.textoSobrePrimario || '#FFFFFF',
      fontSize: 14,
      fontWeight: '600',
    },

    // Lista de empresas
    empresaCard: {
      padding: 14,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: tokens.borde,
      backgroundColor: tokens.superficie,
      marginBottom: 10,
    },
    empresaCardSelected: {
      borderColor: tokens.primario,
      backgroundColor: tokens.superficieSuave,
      borderWidth: 1.5,
    },
    empresaTop: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 8,
    },
    empresaLogoThumb: {
      width: 40,
      height: 40,
      borderRadius: 6,
      marginRight: 12,
      backgroundColor: tokens.superficieSuave,
    },
    empresaLogoPlaceholder: {
      width: 40,
      height: 40,
      borderRadius: 6,
      backgroundColor: tokens.superficieSuave,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 12,
    },
    empresaMainInfo: {
      flex: 1,
    },
    empresaNombre: {
      fontSize: 14,
      fontWeight: '600',
      color: tokens.texto,
    },
    empresaRuc: {
      fontSize: 12,
      color: tokens.textoSuave,
      marginTop: 2,
      fontVariant: ['tabular-nums'],
    },
    activePill: {
      paddingHorizontal: 8,
      paddingVertical: 3,
      backgroundColor: tokens.exitoSuave,
      borderRadius: 4,
    },
    activePillText: {
      fontSize: 11,
      fontWeight: '600',
      color: tokens.exito,
    },
    suscripcionPillRow: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: '#ECFDF5',
      borderWidth: 1,
      borderColor: '#A7F3D0',
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 4,
      marginBottom: 8,
    },
    suscripcionPillLabel: {
      fontSize: 11,
      fontWeight: '700',
      color: '#065F46',
      marginRight: 4,
    },
    suscripcionPillValue: {
      flex: 1,
      fontSize: 11,
      fontWeight: '700',
      color: '#047857',
      fontVariant: ['tabular-nums'],
    },
    empresaDetails: {
      paddingVertical: 8,
      borderTopWidth: 1,
      borderBottomWidth: 1,
      borderColor: tokens.borde,
      gap: 4,
    },
    detailRow: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    detailText: {
      fontSize: 12.5,
      color: tokens.textoSuave,
      flex: 1,
    },
    empresaActions: {
      flexDirection: 'row',
      justifyContent: 'flex-end',
      gap: 8,
      marginTop: 10,
    },
    actionBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 5,
      paddingHorizontal: 10,
      borderRadius: 6,
      borderWidth: 1,
      gap: 4,
    },
    editBtn: {
      borderColor: tokens.borde,
      backgroundColor: tokens.superficieSuave,
    },
    editBtnText: {
      fontSize: 12,
      fontWeight: '600',
      color: tokens.texto,
    },
    deleteBtn: {
      borderColor: tokens.errorSuave,
      backgroundColor: tokens.errorSuave,
    },
    deleteBtnText: {
      fontSize: 12,
      fontWeight: '600',
      color: tokens.error,
    },
    loadingBox: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 60,
    },
    loadingText: {
      fontSize: 14,
      color: tokens.textoSuave,
      marginTop: 12,
    },
    emptyBox: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 60,
    },
    emptyTitle: {
      fontSize: 15,
      fontWeight: '600',
      color: tokens.texto,
      marginTop: 12,
    },
    emptySub: {
      fontSize: 13,
      color: tokens.textoSuave,
      textAlign: 'center',
      marginTop: 4,
      paddingHorizontal: 20,
    },

    // Modal móvil
    backdrop: {
      flex: 1,
      backgroundColor: 'rgba(15,23,42,0.5)',
      justifyContent: 'flex-end',
    },
    sheet: {
      backgroundColor: tokens.superficie,
      padding: 16,
      gap: 12,
      borderTopLeftRadius: 16,
      borderTopRightRadius: 16,
      borderWidth: 1,
      borderColor: tokens.borde,
    },
  });
}