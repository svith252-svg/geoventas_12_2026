import AppModal from '../components/ui/AppModal';
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Platform,
  Switch,
} from 'react-native';
import { Layout, useResponsive } from '../constants/Layout';
import { Colors } from '../constants/Colors';
import {
  UserPlus,
  Edit3,
  Trash2,
  RefreshCw,
  Search,
  Users,
  CheckCircle2,
  Phone,
  Mail,
  Save,
  DoorOpen,
  X,
  Star,
  Award,
  ShieldCheck,
  UserCheck,
  ToggleLeft,
  ToggleRight,
  SlidersHorizontal,
  Copy,
  Check,
  DollarSign,
} from 'lucide-react-native';
import CustomModal, { ModalDetailItem } from '../components/CustomModal';
import { api } from '../services/api';
import { Asesor } from '../types';
import { useTranslation } from 'react-i18next';
import { SCREENS } from '../constants/Screens';
import { useTheme } from '../services/themeService';

export interface RegistroAsesorScreenProps {
  onBack?: () => void;
  onNavigate?: (screenName: string, params?: any) => void;
  routeParams?: any;
}

export default function RegistroAsesorScreen({ onBack, onNavigate }: RegistroAsesorScreenProps) {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const tokens = theme.tokens;

  const ui = {
    fondo: tokens.fondo,
    superficie: tokens.superficie,
    superficieElevada: tokens.superficieElevada || tokens.superficie,
    superficieSuave: tokens.superficieSuave,
    borde: tokens.borde,
    bordeFuerte: tokens.bordeFuerte,
    texto: tokens.texto,
    textoSuave: tokens.textoSuave,
    textoDeshabilitado: tokens.textoDeshabilitado,
    primario: tokens.primario,
    primarioSuave: tokens.primarioSuave,
    textoSobrePrimario: tokens.textoSobrePrimario || '#FFFFFF',
    exito: tokens.exito,
    exitoSuave: tokens.exitoSuave,
    error: tokens.error,
    errorSuave: tokens.errorSuave,
    campoFondo: tokens.campoFondo || tokens.superficie,
    campoBorde: tokens.campoBorde || tokens.borde,
    campoPlaceholder: tokens.campoPlaceholder || tokens.textoSuave,
    tablaCabeceraFondo: tokens.tablaCabeceraFondo || tokens.superficieSuave,
    tablaCabeceraTexto: tokens.tablaCabeceraTexto || tokens.texto,
    tablaFilaAlterna: tokens.tablaFilaAlterna || tokens.superficieSuave,
  };

  // El ancho se mide dentro del módulo y respeta la barra lateral del sistema.
  const { width: initialWidth } = useResponsive();
  const [layout, setLayout] = useState({ width: initialWidth, height: 720 });
  const [listHeight, setListHeight] = useState(320);
  const isMobile = layout.width < Layout.breakpoints.tabletMin;
  const isShort = layout.height < 590;

  // =========================================================================
  // ESTADOS PRINCIPALES: LISTADO DESDE BASE DE DATOS
  // =========================================================================
  const [asesores, setAsesores] = useState<Asesor[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [filtroTexto, setFiltroTexto] = useState<string>('');
  const [filtroEstado, setFiltroEstado] = useState<'todos' | 'activos' | 'inactivos'>('todos');
  const [selectedAsesor, setSelectedAsesor] = useState<Asesor | null>(null);

  // =========================================================================
  // EMPRESAS ASOCIADAS
  // =========================================================================
  const [empresas, setEmpresas] = useState<any[]>([]);
  const [selectedEmpresaId, setSelectedEmpresaId] = useState<number>(1);
  const [editEmpresaId, setEditEmpresaId] = useState<number>(1);

  // =========================================================================
  // MODAL 1: REGISTRAR NUEVO ASESOR
  // =========================================================================
  const [modalNuevoVisible, setModalNuevoVisible] = useState<boolean>(false);
  const [nuevoNombre, setNuevoNombre] = useState<string>('');
  const [nuevoDni, setNuevoDni] = useState<string>('');
  const [nuevoTelefono, setNuevoTelefono] = useState<string>('');
  const [nuevoEmail, setNuevoEmail] = useState<string>('');
  const [nuevoActivo, setNuevoActivo] = useState<boolean>(true);
  const [isSavingNuevo, setIsSavingNuevo] = useState<boolean>(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const handleCopiarTexto = async (texto: string, keyId: string) => {
    if (!texto || texto === '—' || texto === 'Sin registrar') return;
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(texto);
      } else if (typeof document !== 'undefined') {
        const textarea = document.createElement('textarea');
        textarea.value = texto;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.focus();
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      setCopiedKey(keyId);
      setTimeout(() => {
        setCopiedKey((prev) => (prev === keyId ? null : prev));
      }, 2000);
    } catch (err) {
      console.warn('Error al copiar texto:', err);
    }
  };

  // =========================================================================
  // MODAL 2: EDITAR DATOS DEL ASESOR
  // =========================================================================
  const [modalEditarVisible, setModalEditarVisible] = useState<boolean>(false);
  const [editId, setEditId] = useState<string>('');
  const [editNombre, setEditNombre] = useState<string>('');
  const [editDni, setEditDni] = useState<string>('');
  const [editTelefono, setEditTelefono] = useState<string>('');
  const [editEmail, setEditEmail] = useState<string>('');
  const [editActivo, setEditActivo] = useState<boolean>(true);
  const [isSavingEditar, setIsSavingEditar] = useState<boolean>(false);

  // =========================================================================
  // MODAL DE ALERTAS Y FEEDBACK
  // =========================================================================
  const [alertVisible, setAlertVisible] = useState<boolean>(false);
  const [alertTitle, setAlertTitle] = useState<string>('');
  const [alertMessage, setAlertMessage] = useState<string>('');
  const [alertDetails, setAlertDetails] = useState<ModalDetailItem[] | undefined>(undefined);
  const [alertQuestion, setAlertQuestion] = useState<string | undefined>(undefined);
  const [alertType, setAlertType] = useState<'success' | 'error' | 'info'>('info');
  const [showCancel, setShowCancel] = useState<boolean>(false);
  const [confirmText, setConfirmText] = useState<string>('Aceptar');
  const [cancelText, setCancelText] = useState<string>('Cancelar');
  const [onConfirmCallback, setOnConfirmCallback] = useState<(() => void) | null>(null);
  const [onCloseCallback, setOnCloseCallback] = useState<(() => void) | null>(null);

  const triggerAlert = (
    title: string,
    message: string = '',
    type: 'success' | 'error' | 'info' = 'info',
    hasCancel: boolean = false,
    confirmTxt: string = 'Aceptar',
    cancelTxt: string = 'Cancelar',
    details?: ModalDetailItem[],
    question?: string,
    onConfirm: (() => void) | null = null,
    onClose: (() => void) | null = null
  ) => {
    setAlertTitle(title);
    setAlertMessage(message);
    setAlertType(type);
    setShowCancel(hasCancel);
    setConfirmText(confirmTxt);
    setCancelText(cancelTxt);
    setAlertDetails(details);
    setAlertQuestion(question);
    setOnConfirmCallback(() => onConfirm);
    setOnCloseCallback(() => onClose);
    setAlertVisible(true);
  };

  // =========================================================================
  // CONSULTA A LA BASE DE DATOS SQL SERVER
  // =========================================================================
  const cargarAsesores = useCallback(async (silencioso = false) => {
    if (!silencioso) setIsLoading(true);
    try {
      const res = await api.getAsesores();
      if (res && res.success && Array.isArray(res.data)) {
        setAsesores(res.data);
      } else if (Array.isArray(res)) {
        setAsesores(res);
      } else {
        setAsesores([]);
      }
    } catch (err: any) {
      console.warn('Error al consultar asesores de la base de datos:', err);
      triggerAlert(
        'Error al Cargar Asesores',
        `No se pudo sincronizar con la base de datos SQL: ${err?.message || err}`,
        'error'
      );
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    cargarAsesores();
    api.getEmpresas().then((res) => {
      if (res && res.success && Array.isArray(res.data) && res.data.length > 0) {
        setEmpresas(res.data);
        setSelectedEmpresaId(res.data[0].id);
        setEditEmpresaId(res.data[0].id);
      }
    }).catch(() => { });
  }, [cargarAsesores]);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await cargarAsesores(true);
  };

  // =========================================================================
  // FILTRADO DINÁMICO
  // =========================================================================
  const asesoresFiltrados = useMemo(() => {
    return asesores.filter((a) => {
      // Filtro de estado
      const estaActivo = a.active !== undefined ? a.active : a.activo !== undefined ? a.activo : true;
      if (filtroEstado === 'activos' && !estaActivo) return false;
      if (filtroEstado === 'inactivos' && estaActivo) return false;

      // Filtro de texto
      if (!filtroTexto.trim()) return true;
      const q = filtroTexto.toLowerCase().trim();
      const nom = (a.name || a.nombre || '').toLowerCase();
      const tel = (a.phone || a.telefono || '').toLowerCase();
      const mail = (a.email || a.correo || '').toLowerCase();
      const doc = (a.dni || '').toLowerCase();
      return nom.includes(q) || tel.includes(q) || mail.includes(q) || doc.includes(q);
    });
  }, [asesores, filtroTexto, filtroEstado]);

  // KPIs
  const totalAsesores = asesores.length;
  const totalActivos = asesores.filter((a) => (a.active !== undefined ? a.active : a.activo !== undefined ? a.activo : true)).length;
  const totalVentas = asesores.reduce((acc, curr) => acc + (curr.totalVentas || 0), 0);
  const valoraciones = asesores.map((a) => Number(a.calificacion)).filter((v) => Number.isFinite(v) && v > 0 && v <= 5);
  const promedioRating = valoraciones.length > 0
    ? (valoraciones.reduce((acc, value) => acc + value, 0) / valoraciones.length).toFixed(1)
    : '—';

  // =========================================================================
  // ACCIONES MODAL 1: REGISTRAR NUEVO ASESOR
  // =========================================================================
  const handleAbrirModalNuevo = () => {
    setNuevoNombre('');
    setNuevoDni('');
    setNuevoTelefono('');
    setNuevoEmail('');
    setNuevoActivo(true);
    if (empresas.length > 0) setSelectedEmpresaId(empresas[0].id);
    setModalNuevoVisible(true);
  };

  const handleGuardarNuevoAsesor = async () => {
    const cleanNombre = nuevoNombre.replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑüÜ\s'-]/g, '').trim();
    if (!cleanNombre || cleanNombre.length < 3) {
      triggerAlert('Nombre Inválido', 'Por favor ingrese el Nombre Completo del asesor (solo letras).', 'error');
      return;
    }
    const cleanDni = nuevoDni.replace(/\D/g, '').slice(0, 8);
    if (cleanDni && cleanDni.length !== 8) {
      triggerAlert('DNI Inválido', 'El DNI debe tener exactamente 8 dígitos numéricos.', 'error');
      return;
    }
    const cleanTelefono = nuevoTelefono.replace(/\D/g, '').slice(0, 9);
    if (!cleanTelefono || cleanTelefono.length !== 9 || !cleanTelefono.startsWith('9')) {
      triggerAlert('Teléfono Inválido', 'Por favor ingrese un teléfono celular válido de 9 dígitos que comience con 9.', 'error');
      return;
    }
    if (nuevoEmail.trim()) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(nuevoEmail.trim())) {
        triggerAlert('Formato Inválido', 'El correo corporativo no tiene un formato válido.', 'error');
        return;
      }
    }

    setIsSavingNuevo(true);
    try {
      const emailCalculado = nuevoEmail.trim() || `${nuevoNombre.trim().toLowerCase().replace(/\s+/g, '.')}@appterrenos.com`;
      const matchEmp = empresas.find(e => e.id === selectedEmpresaId) || empresas[0];
      const datos = {
        nombre: nuevoNombre.trim(),
        telefono: nuevoTelefono.trim(),
        email: emailCalculado,
        dni: nuevoDni.trim() || undefined,
        activo: nuevoActivo,
        empresaId: matchEmp?.id || selectedEmpresaId || 1,
        empresa: matchEmp?.nombre || 'Inmobiliaria Geoventas',
      };

      const res = await api.crearAsesor(datos);
      if (res && res.success) {
        setModalNuevoVisible(false);
        await cargarAsesores(true);

        const detalles: ModalDetailItem[] = [
          { label: 'DNI', value: nuevoDni.trim() || 'Sin registrar' },
          { label: 'Nombre Asesor', value: nuevoNombre.trim() },
          { label: 'Empresa', value: matchEmp?.nombre || 'Inmobiliaria Geoventas' },
          { label: 'Teléfono', value: nuevoTelefono.trim() },
          { label: 'Correo', value: emailCalculado },
          { label: 'Estado Inicial', value: nuevoActivo ? 'Activo' : 'Inactivo' },
        ];

        triggerAlert(
          '¡Asesor Registrado!',
          'El asesor ha sido guardado correctamente en la base de datos SQL.',
          'success',
          false,
          'Entendido',
          '',
          detalles
        );
      } else {
        triggerAlert('Error al Registrar', res?.message || 'No se pudo guardar el asesor.', 'error');
      }
    } catch (err: any) {
      triggerAlert('Error de Conexión', `Error al comunicar con la base de datos: ${err?.message || err}`, 'error');
    } finally {
      setIsSavingNuevo(false);
    }
  };

  // =========================================================================
  // ACCIONES MODAL 2: EDITAR DATOS DEL ASESOR
  // =========================================================================
  const handleAbrirModalEditar = (asesorAEditar?: Asesor) => {
    const target = asesorAEditar || selectedAsesor;
    if (!target) {
      triggerAlert('Selección Requerida', 'Seleccione un asesor de la lista para editar sus datos.', 'info');
      return;
    }

    setSelectedAsesor(target);
    setEditId(target.id);
    setEditNombre(target.name || target.nombre || '');
    setEditDni(target.dni || '');
    setEditTelefono(target.phone || target.telefono || '');
    setEditEmail(target.email || target.correo || '');
    setEditActivo(target.active !== undefined ? target.active : target.activo !== undefined ? target.activo : true);
    setEditEmpresaId(target.empresaId || (empresas.length > 0 ? empresas[0].id : 1));
    setModalEditarVisible(true);
  };

  const handleGuardarEditarAsesor = async () => {
    const cleanNombre = editNombre.replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑüÜ\s'-]/g, '').trim();
    if (!cleanNombre || cleanNombre.length < 3) {
      triggerAlert('Nombre Inválido', 'El nombre completo es obligatorio y solo debe contener letras.', 'error');
      return;
    }
    const cleanDni = editDni.replace(/\D/g, '').slice(0, 8);
    if (cleanDni && cleanDni.length !== 8) {
      triggerAlert('DNI Inválido', 'El DNI debe tener exactamente 8 dígitos numéricos.', 'error');
      return;
    }
    const cleanTelefono = editTelefono.replace(/\D/g, '').slice(0, 9);
    if (cleanTelefono && (cleanTelefono.length !== 9 || !cleanTelefono.startsWith('9'))) {
      triggerAlert('Teléfono Inválido', 'El teléfono celular debe tener 9 dígitos y comenzar con 9.', 'error');
      return;
    }
    if (editEmail.trim()) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(editEmail.trim())) {
        triggerAlert('Formato Inválido', 'El correo electrónico no tiene un formato válido.', 'error');
        return;
      }
    }

    setIsSavingEditar(true);
    try {
      const matchEditEmp = empresas.find(e => e.id === editEmpresaId) || empresas[0];
      const datos = {
        nombre: editNombre.trim(),
        telefono: editTelefono.trim(),
        email: editEmail.trim(),
        dni: editDni.trim() || undefined,
        activo: editActivo,
        empresaId: matchEditEmp?.id || editEmpresaId || 1,
        empresa: matchEditEmp?.nombre || 'Inmobiliaria Geoventas',
      };

      const res = await api.actualizarAsesor(editId, datos);
      if (res && res.success) {
        setModalEditarVisible(false);
        await cargarAsesores(true);

        const detalles: ModalDetailItem[] = [
          { label: 'ID Asesor', value: editId },
          { label: 'Nombre Actualizado', value: editNombre.trim() },
          { label: 'DNI', value: editDni.trim() || 'Sin registrar' },
          { label: 'Empresa', value: matchEditEmp?.nombre || 'Inmobiliaria Geoventas' },
          { label: 'Teléfono', value: editTelefono.trim() || '-' },
          { label: 'Correo', value: editEmail.trim() || '-' },
          { label: 'Estado', value: editActivo ? 'Activo' : 'Inactivo' },
        ];

        triggerAlert(
          '¡Datos Actualizados!',
          'Los datos del asesor se modificaron exitosamente en la base de datos.',
          'success',
          false,
          'Aceptar',
          '',
          detalles
        );
      } else {
        triggerAlert('Error al Actualizar', res?.message || 'No se pudo actualizar el asesor.', 'error');
      }
    } catch (err: any) {
      triggerAlert('Error de Servidor', `Fallo al actualizar en la base de datos: ${err?.message || err}`, 'error');
    } finally {
      setIsSavingEditar(false);
    }
  };

  // Toggle rápido de estado
  const handleToggleEstado = async (asesor: Asesor) => {
    const estadoActual = asesor.active !== undefined ? asesor.active : asesor.activo !== undefined ? asesor.activo : true;
    const nuevoEstado = !estadoActual;

    try {
      const res = await api.cambiarEstadoAsesor(asesor.id, nuevoEstado);
      if (res && res.success) {
        // Actualizar localmente de inmediato y recargar
        setAsesores((prev) =>
          prev.map((a) => (a.id === asesor.id ? { ...a, activo: nuevoEstado, active: nuevoEstado } : a))
        );
      } else {
        triggerAlert('Aviso', res?.message || 'No se pudo cambiar el estado en base de datos.', 'error');
      }
    } catch (err: any) {
      triggerAlert('Error', `Fallo al cambiar estado: ${err?.message || err}`, 'error');
    }
  };

  // Eliminar asesor con confirmación
  const handleEliminarAsesor = (asesor: Asesor) => {
    triggerAlert(
      '¿Eliminar Asesor?',
      `¿Está seguro que desea dar de baja al asesor "${asesor.name || asesor.nombre}" de la base de datos?`,
      'info',
      true,
      'Eliminar',
      'Cancelar',
      undefined,
      'Esta acción no se puede deshacer.',
      async () => {
        try {
          const res = await api.eliminarAsesor(asesor.id);
          if (res && res.success) {
            setSelectedAsesor((actual) => String(actual?.id) === String(asesor.id) ? null : actual);
            await cargarAsesores(true);
            triggerAlert('Asesor Eliminado', 'El registro fue retirado exitosamente.', 'success');
          } else {
            triggerAlert('Error', res?.message || 'No se pudo eliminar el asesor.', 'error');
          }
        } catch (err: any) {
          triggerAlert('Error', `Fallo al eliminar: ${err?.message || err}`, 'error');
        }
      }
    );
  };

  return (
    <View
      style={[styles.container, { backgroundColor: ui.fondo }]}
      onLayout={(event) => {
        const { width, height } = event.nativeEvent.layout;
        if (width > 0 && height > 0) {
          setLayout((previous) =>
            Math.abs(previous.width - width) > 1 || Math.abs(previous.height - height) > 1
              ? { width, height }
              : previous
          );
        }
      }}
    >
      {/* Modal original para notificaciones y confirmación de eliminación. */}
      {/* Alerta Modal Central */}
      <CustomModal
        visible={alertVisible}
        title={alertTitle}
        message={alertMessage}
        details={alertDetails}
        question={alertQuestion}
        type={alertType}
        showCancel={showCancel}
        confirmText={confirmText}
        cancelText={cancelText}
        onConfirm={() => {
          setAlertVisible(false);
          if (onConfirmCallback) onConfirmCallback();
        }}
        onClose={() => {
          setAlertVisible(false);
          if (onCloseCallback) onCloseCallback();
        }}
      />

      {/* Encabezado: título, regreso y actualización con colores semánticos del tema. */}
      <View style={[styles.cHeader, isMobile && styles.cHeaderMobile, { backgroundColor: ui.superficie, borderBottomColor: ui.borde }]}>
        <View style={styles.cHeaderStart}>
          <View style={[styles.cHeaderIcon, { backgroundColor: ui.primarioSuave }]}>
            <Users size={19} color={ui.primario} />
          </View>
          <View style={styles.cHeaderText}>
            <Text style={[styles.cTitle, isMobile && styles.cTitleMobile, { color: ui.texto }]} numberOfLines={1}>
              {isMobile ? 'Gestión de asesores' : 'Gestión y Registro de Asesores'}
            </Text>
            {!isMobile && (
              <Text style={[styles.cSubtitle, { color: ui.textoSuave }]} numberOfLines={1}>
                Base de Datos SQL Server en tiempo real
              </Text>
            )}
          </View>
        </View>
        <TouchableOpacity
          style={[styles.cRefresh, { borderColor: ui.borde, backgroundColor: ui.superficie }]}
          onPress={handleRefresh}
          disabled={isRefreshing || isLoading}
          accessibilityLabel="Actualizar asesores"
          accessibilityRole="button"
        >
          {isRefreshing ? <ActivityIndicator size="small" color={ui.primario} /> : <RefreshCw size={16} color={ui.primario} />}
          {!isMobile && <Text style={[styles.cRefreshText, { color: ui.primario }]}>{isRefreshing ? 'Actualizando' : 'Actualizar'}</Text>}
        </TouchableOpacity>
      </View>

      {/* Página fija: scroll vertical únicamente dentro del listado. */}
      <View style={[styles.cBody, isMobile && styles.cBodyMobile, isShort && styles.cBodyShort, { backgroundColor: ui.fondo }]}>
        {/* Misma acciones del módulo original, sin duplicaciones. */}
        <View style={[styles.cActions, isMobile && styles.cActionsMobile, isShort && styles.cActionsShort]}>
          <TouchableOpacity
            onPress={handleAbrirModalNuevo}
            style={[
              styles.cAction,
              styles.cActionPrimary,
              isMobile && styles.cActionMobile,
              isShort && styles.cActionShort,
              { backgroundColor: ui.primario, borderColor: ui.primario },
            ]}
            accessibilityRole="button"
            accessibilityLabel="Registrar nuevo asesor"
          >
            <UserPlus size={17} color={ui.textoSobrePrimario} />
            <Text style={[styles.cActionPrimaryText, { color: ui.textoSobrePrimario }]} numberOfLines={2}>
              {isShort ? 'Nuevo asesor' : 'Registrar asesor'}
            </Text>
          </TouchableOpacity>

          {onNavigate && (
            <TouchableOpacity
              onPress={() => onNavigate(SCREENS.PLANILLA_COMISION, { openNuevo: true })}
              style={[
                styles.cAction,
                isMobile && styles.cActionMobile,
                isShort && styles.cActionShort,
                { backgroundColor: ui.superficie, borderColor: ui.borde },
              ]}
              accessibilityRole="button"
              accessibilityLabel="Registrar comisión del vendedor"
            >
              <DollarSign size={17} color={ui.primario} />
              <Text style={[styles.cActionText, { color: ui.primario }]} numberOfLines={2}>
                {isShort ? 'Comisión' : 'Registrar comisión'}
              </Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity
            onPress={() => handleAbrirModalEditar()}
            style={[
              styles.cAction,
              isMobile && styles.cActionMobile,
              isShort && styles.cActionShort,
              { backgroundColor: ui.superficie, borderColor: ui.borde },
            ]}
            accessibilityRole="button"
            accessibilityLabel="Editar datos del asesor seleccionado"
          >
            <Edit3 size={17} color={ui.primario} />
            <Text style={[styles.cActionText, { color: ui.primario }]} numberOfLines={2}>
              Editar asesor
            </Text>
          </TouchableOpacity>
        </View>

        {/* Indicadores existentes: sin métricas ni tarjetas nuevas. */}
        <View style={[styles.cStats, isMobile && styles.cStatsMobile, isShort && styles.cStatsShort]}>
          {[
            { label: isShort ? 'Total' : 'Total asesores', value: String(totalAsesores) },
            { label: 'Activos', value: String(totalActivos) },
            { label: isShort ? 'Ventas' : 'Ventas cerradas', value: String(totalVentas) },
            { label: isShort ? 'Rating' : 'Rating promedio', value: promedioRating === '—' ? '—' : `${promedioRating} / 5` },
          ].map((stat) => (
            <View
              key={stat.label}
              style={[
                styles.cStatCard,
                isMobile && styles.cStatCardMobile,
                isShort && styles.cStatCardShort,
                { backgroundColor: ui.superficie, borderColor: ui.borde },
              ]}
            >
              <Text numberOfLines={1} style={[styles.cStatLabel, { color: ui.textoSuave }]}>{stat.label}</Text>
              <Text numberOfLines={1} style={[styles.cStatValue, isMobile && styles.cStatValueMobile, { color: ui.texto }]}>{stat.value}</Text>
            </View>
          ))}
        </View>

        {/* Búsqueda y filtros ORIGINALES; adaptados a los tokens del tema. */}
        <View style={[styles.cFilterCard, isMobile && styles.cFilterCardMobile, { backgroundColor: ui.superficie, borderColor: ui.borde }]}>
          <View style={styles.cFilterHeading}>
            <Text style={[styles.cFilterTitle, { color: ui.texto }]} numberOfLines={1}>Asesores registrados</Text>
            <Text style={[styles.cFilterCount, { color: ui.textoSuave }]}>{asesoresFiltrados.length} registros</Text>
          </View>
          <View style={[styles.cFilterRow, isMobile && styles.cFilterRowMobile]}>
            <View style={[styles.cSearchBox, { backgroundColor: ui.campoFondo, borderColor: ui.campoBorde }]}>
              <Search size={15} color={ui.textoSuave} />
              <TextInput
                style={[styles.cSearchInput, { color: ui.texto }]}
                placeholder="Nombre, DNI, teléfono o correo"
                placeholderTextColor={ui.campoPlaceholder}
                value={filtroTexto}
                onChangeText={setFiltroTexto}
                autoCapitalize="none"
              />
              {!!filtroTexto && (
                <TouchableOpacity onPress={() => setFiltroTexto('')} accessibilityLabel="Limpiar búsqueda">
                  <X size={15} color={ui.textoSuave} />
                </TouchableOpacity>
              )}
            </View>
            <View style={styles.cFilterPills}>
              {([
                ['todos', 'Todos'],
                ['activos', 'Activos'],
                ['inactivos', 'Inactivos'],
              ] as const).map(([key, label]) => {
                const activo = filtroEstado === key;
                return (
                  <TouchableOpacity
                    key={key}
                    onPress={() => setFiltroEstado(key)}
                    style={[
                      styles.cFilterPill,
                      activo && styles.cFilterPillActive,
                      {
                        backgroundColor: activo ? ui.primarioSuave : ui.superficie,
                        borderColor: activo ? ui.primario : ui.borde,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.cFilterPillText,
                        activo && styles.cFilterPillTextActive,
                        { color: activo ? ui.primario : ui.textoSuave },
                      ]}
                    >
                      {label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </View>

        {/* El listado ocupa el espacio restante. Máximo 4 filas visibles; sin scroll de página. */}
        <View
          style={[styles.cListCard, { backgroundColor: ui.superficie, borderColor: ui.borde }]}
          onLayout={(e) => { const h = Math.round(e.nativeEvent.layout.height); if (h > 0 && Math.abs(listHeight - h) > 1) setListHeight(h); }}
        >
          {isLoading ? (
            <View style={styles.cListMessage}>
              <ActivityIndicator size="small" color={ui.primario} />
              <Text style={[styles.cListMessageText, { color: ui.textoSuave }]}>Consultando asesores desde SQL Server...</Text>
            </View>
          ) : asesoresFiltrados.length === 0 ? (
            <View style={styles.cListMessage}>
              <Users size={24} color={ui.textoSuave} />
              <Text style={[styles.cListMessageTitle, { color: ui.texto }]}>No se encontraron asesores</Text>
              <Text style={[styles.cListMessageText, { color: ui.textoSuave }]} numberOfLines={3}>
                {asesores.length === 0 ? 'Aún no hay asesores registrados.' : 'No hay coincidencias con los filtros.'}
              </Text>
              {asesores.length === 0 && (
                <TouchableOpacity style={[styles.cEmptyAction, { backgroundColor: ui.primario }]} onPress={handleAbrirModalNuevo}>
                  <Text style={[styles.cEmptyActionText, { color: ui.textoSobrePrimario }]}>Registrar primer asesor</Text>
                </TouchableOpacity>
              )}
            </View>
          ) : isMobile ? (
            <ScrollView
              style={styles.cScrollMobile}
              nestedScrollEnabled
              showsVerticalScrollIndicator={asesoresFiltrados.length > 4}
              keyboardShouldPersistTaps="handled"
            >
              {asesoresFiltrados.map((item, index) => {
                const isActivo = item.active !== undefined ? item.active : item.activo !== undefined ? item.activo : true;
                const seleccionado = selectedAsesor?.id === item.id;
                const nombre = item.name || item.nombre || 'Asesor';
                const iniciales = nombre.split(/\s+/).slice(0, 2).map(p => p[0] || '').join('').toUpperCase();
                return (
                  <TouchableOpacity
                    key={String(item.id || index)}
                    onPress={() => setSelectedAsesor(item)}
                    style={[
                      styles.cMobileRow,
                      {
                        backgroundColor: seleccionado ? ui.primarioSuave : ui.superficie,
                        borderBottomColor: ui.borde,
                        borderLeftColor: seleccionado ? ui.primario : 'transparent',
                        borderLeftWidth: seleccionado ? 3 : 0,
                      },
                    ]}
                    activeOpacity={0.8}
                  >
                    <View style={styles.cMobileTop}>
                      <View style={[styles.cAvatar, { backgroundColor: ui.primarioSuave }]}>
                        <Text style={[styles.cAvatarText, { color: ui.primario }]}>{iniciales}</Text>
                      </View>
                      <View style={styles.cMobileMain}>
                        <View style={styles.cMobileNameLine}>
                          <Text style={[styles.cPersonName, { color: ui.texto }]} numberOfLines={1}>{nombre}</Text>
                          <TouchableOpacity onPress={(e: any) => { e?.stopPropagation?.(); void handleCopiarTexto(nombre, `nombre_${item.id}`); }} style={styles.cCopy} accessibilityLabel="Copiar nombre">
                            {copiedKey === `nombre_${item.id}` ? <Check size={12} color={ui.exito} /> : <Copy size={12} color={ui.textoSuave} />}
                          </TouchableOpacity>
                        </View>
                        <View style={styles.cMobileNameLine}>
                          <Text style={[styles.cMobileSecondary, { color: ui.textoSuave }]} numberOfLines={1}>
                            {item.dni || 'Sin DNI'} · {item.phone || item.telefono || 'Sin teléfono'}
                          </Text>
                          {!!item.dni && (
                            <TouchableOpacity onPress={(e: any) => { e?.stopPropagation?.(); void handleCopiarTexto(item.dni!, `dni_${item.id}`); }} style={styles.cCopy} accessibilityLabel="Copiar DNI">
                              {copiedKey === `dni_${item.id}` ? <Check size={12} color={ui.exito} /> : <Copy size={12} color={ui.textoSuave} />}
                            </TouchableOpacity>
                          )}
                        </View>
                        <Text style={[styles.cMobileSecondary, { color: ui.textoSuave }]} numberOfLines={1}>
                          {item.email || item.correo || 'Sin correo'}
                        </Text>
                        <Text style={[styles.cMobileSecondary, { color: ui.textoSuave }]} numberOfLines={1}>
                          {item.totalVentas || 0} ventas · {item.calificacion ? `${item.calificacion} ★` : 'Sin rating'} · {item.empresa || item.empresaNombre || 'Asesor comercial'}
                        </Text>
                      </View>
                      <View style={styles.cMobileRight}>
                        <View style={[styles.cStatusBadge, { backgroundColor: isActivo ? ui.exitoSuave : ui.superficieSuave }]}>
                          <Text style={[styles.cStatusText, { color: isActivo ? ui.exito : ui.textoSuave }]}>
                            {isActivo ? 'Activo' : 'Inactivo'}
                          </Text>
                        </View>
                        <View style={styles.cMobileRightButtons}>
                          <TouchableOpacity
                            onPress={(e: any) => { e?.stopPropagation?.(); void handleToggleEstado(item); }}
                            accessibilityLabel={isActivo ? 'Desactivar asesor' : 'Activar asesor'}
                            style={[styles.cTinyButton, { backgroundColor: ui.superficie, borderColor: ui.borde }]}
                          >
                            {isActivo ? <ToggleRight size={17} color={ui.exito} /> : <ToggleLeft size={17} color={ui.textoSuave} />}
                          </TouchableOpacity>
                          <TouchableOpacity
                            onPress={(e: any) => { e?.stopPropagation?.(); handleAbrirModalEditar(item); }}
                            accessibilityLabel="Editar asesor"
                            style={[styles.cTinyButton, { backgroundColor: ui.superficie, borderColor: ui.borde }]}
                          >
                            <Edit3 size={16} color={ui.primario} />
                          </TouchableOpacity>
                          <TouchableOpacity
                            onPress={(e: any) => { e?.stopPropagation?.(); handleEliminarAsesor(item); }}
                            accessibilityLabel="Eliminar asesor"
                            style={[styles.cTinyButton, { backgroundColor: ui.superficie, borderColor: ui.borde }]}
                          >
                            <Trash2 size={16} color={ui.error} />
                          </TouchableOpacity>
                        </View>
                      </View>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          ) : (
            <ScrollView
              horizontal
              style={styles.cTableOuter}
              contentContainerStyle={{ flexGrow: 1, minWidth: '100%' }}
              nestedScrollEnabled
              showsHorizontalScrollIndicator
            >
              <View style={styles.cTableWidth}>
                <View style={[styles.cTableHeader, { backgroundColor: ui.tablaCabeceraFondo, borderBottomColor: ui.borde }]}>
                  <Text style={[styles.cColumnHead, { width: 56, color: ui.tablaCabeceraTexto }]}>ID</Text>
                  <Text style={[styles.cColumnHead, { width: 222, color: ui.tablaCabeceraTexto }]}>ASESOR</Text>
                  <Text style={[styles.cColumnHead, { width: 110, color: ui.tablaCabeceraTexto }]}>DNI</Text>
                  <Text style={[styles.cColumnHead, { width: 130, color: ui.tablaCabeceraTexto }]}>TELÉFONO</Text>
                  <Text style={[styles.cColumnHead, { width: 198, color: ui.tablaCabeceraTexto }]}>CORREO</Text>
                  <Text style={[styles.cColumnHead, { width: 68, color: ui.tablaCabeceraTexto }]}>VENTAS</Text>
                  <Text style={[styles.cColumnHead, { width: 76, color: ui.tablaCabeceraTexto }]}>RATING</Text>
                  <Text style={[styles.cColumnHead, { width: 110, color: ui.tablaCabeceraTexto }]}>ESTADO</Text>
                  <Text style={[styles.cColumnHead, { width: 120, color: ui.tablaCabeceraTexto }]}>ACCIONES</Text>
                </View>
                <ScrollView
                  style={[styles.cTableScroll, { height: Math.max(40, Math.min(4 * 55, listHeight - 39)) }]}
                  showsVerticalScrollIndicator={asesoresFiltrados.length > 4}
                  nestedScrollEnabled
                  keyboardShouldPersistTaps="handled"
                >
                  {asesoresFiltrados.map((item, index) => {
                    const isActivo = item.active !== undefined ? item.active : item.activo !== undefined ? item.activo : true;
                    const seleccionado = selectedAsesor?.id === item.id;
                    const nombre = item.name || item.nombre || 'Asesor';
                    const filaFondo = seleccionado
                      ? ui.primarioSuave
                      : index % 2 === 1
                      ? ui.tablaFilaAlterna
                      : ui.superficie;

                    return (
                      <TouchableOpacity
                        key={String(item.id || index)}
                        onPress={() => setSelectedAsesor(item)}
                        style={[
                          styles.cTableRow,
                          {
                            backgroundColor: filaFondo,
                            borderBottomColor: ui.borde,
                            borderLeftColor: seleccionado ? ui.primario : 'transparent',
                            borderLeftWidth: seleccionado ? 3 : 0,
                          },
                        ]}
                        activeOpacity={0.8}
                      >
                        <Text style={[styles.cCellText, { width: 56, color: ui.texto }]} numberOfLines={1}>{item.id}</Text>
                        <View style={[styles.cTablePerson, { width: 222 }]}>
                          <View style={styles.cMobileNameLine}>
                            <Text style={[styles.cPersonName, { color: ui.texto }]} numberOfLines={1}>{nombre}</Text>
                            <TouchableOpacity style={styles.cCopy} onPress={(e: any) => { e?.stopPropagation?.(); void handleCopiarTexto(nombre, `nombre_${item.id}`); }} accessibilityLabel="Copiar nombre">
                              {copiedKey === `nombre_${item.id}` ? <Check size={12} color={ui.exito} /> : <Copy size={12} color={ui.textoSuave} />}
                            </TouchableOpacity>
                          </View>
                          <Text style={[styles.cMobileSecondary, { color: ui.textoSuave }]} numberOfLines={1}>
                            {item.empresa || item.empresaNombre || 'Asesor comercial'}
                          </Text>
                        </View>
                        <View style={[styles.cTableDni, { width: 110 }]}>
                          <Text style={[styles.cCellText, { color: ui.texto }]} numberOfLines={1}>{item.dni || '—'}</Text>
                          {!!item.dni && (
                            <TouchableOpacity style={styles.cCopy} onPress={(e: any) => { e?.stopPropagation?.(); void handleCopiarTexto(item.dni!, `dni_${item.id}`); }} accessibilityLabel="Copiar DNI">
                              {copiedKey === `dni_${item.id}` ? <Check size={12} color={ui.exito} /> : <Copy size={12} color={ui.textoSuave} />}
                            </TouchableOpacity>
                          )}
                        </View>
                        <Text style={[styles.cCellText, { width: 130, color: ui.texto }]} numberOfLines={1}>{item.phone || item.telefono || '—'}</Text>
                        <Text style={[styles.cCellText, { width: 198, color: ui.texto }]} numberOfLines={1}>{item.email || item.correo || '—'}</Text>
                        <Text style={[styles.cCellText, { width: 68, color: ui.texto }]}>{item.totalVentas || 0}</Text>
                        <Text style={[styles.cCellText, { width: 76, color: ui.texto }]}>{item.calificacion ? String(item.calificacion) : '—'}</Text>
                        <TouchableOpacity style={[styles.cTableState, { width: 110 }]} onPress={(e: any) => { e?.stopPropagation?.(); void handleToggleEstado(item); }} accessibilityLabel={isActivo ? 'Desactivar asesor' : 'Activar asesor'}>
                          {isActivo ? <ToggleRight size={16} color={ui.exito} /> : <ToggleLeft size={16} color={ui.textoSuave} />}
                          <Text style={[styles.cCellText, { color: isActivo ? ui.exito : ui.textoSuave }]}>{isActivo ? 'Activo' : 'Inactivo'}</Text>
                        </TouchableOpacity>
                        <View style={[styles.cTableActions, { width: 120 }]}>
                          <TouchableOpacity
                            onPress={(e: any) => { e?.stopPropagation?.(); handleAbrirModalEditar(item); }}
                            style={[styles.cTinyButton, { backgroundColor: ui.superficie, borderColor: ui.borde }]}
                            accessibilityLabel="Editar asesor"
                          >
                            <Edit3 size={16} color={ui.primario} />
                          </TouchableOpacity>
                          <TouchableOpacity
                            onPress={(e: any) => { e?.stopPropagation?.(); handleEliminarAsesor(item); }}
                            style={[styles.cTinyButton, { backgroundColor: ui.superficie, borderColor: ui.borde }]}
                            accessibilityLabel="Eliminar asesor"
                          >
                            <Trash2 size={16} color={ui.error} />
                          </TouchableOpacity>
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </View>
            </ScrollView>
          )}
        </View>
      </View>

      {/* Formularios originales de registro y edición, solo se ajusta su presentación. */}
      {/* ========================================================================= */}
      {/* MODAL 1: REGISTRAR NUEVO ASESOR (PROPIO MODAL)                            */}
      {/* ========================================================================= */}
      <AppModal legacyContent
        visible={modalNuevoVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setModalNuevoVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, isMobile && styles.modalCardMobile, { backgroundColor: ui.superficie, borderColor: ui.borde }]}>
            {/* Header del Modal */}
            <View style={[styles.modalHeaderNuevo, { backgroundColor: ui.superficie, borderBottomColor: ui.borde }]}>
              <View style={styles.modalHeaderTitleGroup}>
                <View style={[styles.modalHeaderIconBadgeNuevo, { backgroundColor: ui.primarioSuave }]}>
                  <UserPlus size={20} color={ui.primario} />
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={[styles.modalTitle, { color: ui.texto }]}>Registrar Nuevo Asesor</Text>
                  <Text style={[styles.modalSubtitle, { color: ui.textoSuave }]}>Alta directa en la base de datos SQL</Text>
                </View>
              </View>
              <TouchableOpacity
                style={[styles.modalCloseBtn, { backgroundColor: ui.fondo }]}
                onPress={() => setModalNuevoVisible(false)}
                accessibilityLabel="Cerrar ventana"
              >
                <X size={20} color={ui.textoSuave} />
              </TouchableOpacity>
            </View>

            {/* Formulario Modal Nuevo */}
            <ScrollView style={styles.modalBody} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              {/* DNI / Documento (AL INICIO) */}
              <View style={styles.inputGroup}>
                <Text style={[styles.inputLabel, { color: ui.textoSuave }]}>DNI / Documento de Identidad (8 dígitos)</Text>
                <TextInput
                  style={[styles.formInput, { backgroundColor: ui.campoFondo, borderColor: ui.campoBorde, color: ui.texto }]}
                  placeholder="Ej: 45892147"
                  placeholderTextColor={ui.campoPlaceholder}
                  value={nuevoDni}
                  onChangeText={(val) => setNuevoDni(val.replace(/\D/g, '').slice(0, 8))}
                  keyboardType="numeric"
                  maxLength={8}
                />
              </View>

              {/* Nombre Completo */}
              <View style={styles.inputGroup}>
                <Text style={[styles.inputLabel, { color: ui.textoSuave }]}>Nombre Completo del Asesor *</Text>
                <TextInput
                  style={[styles.formInput, { backgroundColor: ui.campoFondo, borderColor: ui.campoBorde, color: ui.texto }]}
                  placeholder="Ej: Pedro Infante"
                  placeholderTextColor={ui.campoPlaceholder}
                  value={nuevoNombre}
                  onChangeText={(val) => setNuevoNombre(val.replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑüÜ\s'-]/g, ''))}
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={[styles.inputLabel, { color: ui.textoSuave }]}>Teléfono de Contacto (9 dígitos) *</Text>
                <TextInput
                  style={[styles.formInput, { backgroundColor: ui.campoFondo, borderColor: ui.campoBorde, color: ui.texto }]}
                  placeholder="Ej: 987654321"
                  placeholderTextColor={ui.campoPlaceholder}
                  value={nuevoTelefono}
                  onChangeText={(val) => setNuevoTelefono(val.replace(/\D/g, '').slice(0, 9))}
                  keyboardType="phone-pad"
                  maxLength={9}
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={[styles.inputLabel, { color: ui.textoSuave }]}>Correo Corporativo</Text>
                <TextInput
                  style={[styles.formInput, { backgroundColor: ui.campoFondo, borderColor: ui.campoBorde, color: ui.texto }]}
                  placeholder="Ej: pedro.i@appterrenos.com (autogenerado si vacío)"
                  placeholderTextColor={ui.campoPlaceholder}
                  value={nuevoEmail}
                  onChangeText={(val) => setNuevoEmail(val.trim().toLowerCase())}
                  keyboardType="email-address"
                  autoCapitalize="none"
                />
              </View>

              {/* Empresa Asociada */}
              {empresas.length > 0 && (
                <View style={styles.inputGroup}>
                  <Text style={[styles.inputLabel, { color: ui.textoSuave }]}>Empresa Asociada</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 4 }}>
                    {empresas.map((emp) => {
                      const isSel = selectedEmpresaId === emp.id;
                      return (
                        <TouchableOpacity
                          key={emp.id}
                          style={[
                            styles.modalPill,
                            isSel
                              ? { borderColor: ui.primario, backgroundColor: ui.primarioSuave }
                              : { borderColor: ui.borde, backgroundColor: ui.fondo }
                          ]}
                          onPress={() => setSelectedEmpresaId(emp.id)}
                        >
                          <Text style={[styles.modalPillText, { color: isSel ? ui.primario : ui.texto }]}>
                            {emp.nombre || emp.name || `Empresa ${emp.id}`}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                </View>
              )}

              {/* Botón de Encendido y Apagado (Switch Activo / Inactivo) */}
              <View style={[styles.toggleEstadoContainer, { borderColor: ui.borde, backgroundColor: ui.fondo }]}>
                <View style={{ flex: 1, marginRight: 12 }}>
                  <Text style={[styles.toggleEstadoTitle, { color: ui.texto }]}>Estado del Asesor</Text>
                  <Text style={[styles.toggleEstadoSubtext, { color: ui.textoSuave }]}>
                    {nuevoActivo
                      ? 'Asesor encendido/activo: habilitado para ventas, asignaciones y comisiones.'
                      : 'Asesor apagado/inactivo: suspendido temporalmente en el sistema.'}
                  </Text>
                </View>

                <View style={{ alignItems: 'center', gap: 4 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <View style={[styles.statusDot, { backgroundColor: nuevoActivo ? ui.exito : ui.error }]} />
                    <Text style={[styles.toggleBadgeText, { color: nuevoActivo ? ui.exito : ui.error }]}>
                      {nuevoActivo ? 'ACTIVO' : 'INACTIVO'}
                    </Text>
                  </View>
                  <Switch
                    value={nuevoActivo}
                    onValueChange={setNuevoActivo}
                    trackColor={{ false: ui.borde, true: ui.exito }}
                    thumbColor={nuevoActivo ? ui.textoSobrePrimario : ui.textoSuave}
                  />
                </View>
              </View>
            </ScrollView>

            {/* Footer Modal Nuevo */}
            <View style={[styles.modalFooter, { borderTopColor: ui.borde }]}>
              <TouchableOpacity
                style={[styles.btnModalSaveNuevo, { backgroundColor: ui.primario }, isSavingNuevo && { opacity: 0.7 }]}
                onPress={handleGuardarNuevoAsesor}
                disabled={isSavingNuevo}
              >
                {isSavingNuevo ? (
                  <ActivityIndicator size="small" color={ui.textoSobrePrimario} />
                ) : (
                  <>
                    <Save size={18} color={ui.textoSobrePrimario} />
                    <Text style={[styles.btnModalSaveText, { color: ui.textoSobrePrimario }]}>Guardar Asesor en BD</Text>
                  </>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.btnModalCancel, { backgroundColor: ui.superficie, borderColor: ui.borde }]}
                onPress={() => setModalNuevoVisible(false)}
                disabled={isSavingNuevo}
              >
                <DoorOpen size={16} color={ui.textoSuave} />
                <Text style={[styles.btnModalCancelText, { color: ui.texto }]}>Cancelar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </AppModal>

      {/* ========================================================================= */}
      {/* MODAL 2: EDITAR DATOS DEL ASESOR (PROPIO MODAL)                           */}
      {/* ========================================================================= */}
      <AppModal legacyContent
        visible={modalEditarVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setModalEditarVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, isMobile && styles.modalCardMobile, { backgroundColor: ui.superficie, borderColor: ui.borde }]}>
            {/* Header del Modal */}
            <View style={[styles.modalHeaderEditar, { backgroundColor: ui.superficie, borderBottomColor: ui.borde }]}>
              <View style={styles.modalHeaderTitleGroup}>
                <View style={[styles.modalHeaderIconBadgeEditar, { backgroundColor: ui.primarioSuave }]}>
                  <Edit3 size={19} color={ui.primario} />
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={[styles.modalTitle, { color: ui.texto }]}>Editar Datos del Asesor</Text>
                  <Text style={[styles.modalSubtitle, { color: ui.textoSuave }]}>ID Asesor en Base de Datos: {editId}</Text>
                </View>
              </View>
              <TouchableOpacity
                style={[styles.modalCloseBtn, { backgroundColor: ui.fondo }]}
                onPress={() => setModalEditarVisible(false)}
                accessibilityLabel="Cerrar ventana"
              >
                <X size={20} color={ui.textoSuave} />
              </TouchableOpacity>
            </View>

            {/* Formulario Modal Editar */}
            <ScrollView style={styles.modalBody} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              {/* DNI / Documento (AL INICIO) */}
              <View style={styles.inputGroup}>
                <Text style={[styles.inputLabel, { color: ui.textoSuave }]}>DNI / Documento de Identidad (8 dígitos)</Text>
                <TextInput
                  style={[styles.formInput, { backgroundColor: ui.campoFondo, borderColor: ui.campoBorde, color: ui.texto }]}
                  placeholder="Número de DNI (8 dígitos)"
                  placeholderTextColor={ui.campoPlaceholder}
                  value={editDni}
                  onChangeText={(val) => setEditDni(val.replace(/\D/g, '').slice(0, 8))}
                  keyboardType="numeric"
                  maxLength={8}
                />
              </View>

              {/* Nombre Completo */}
              <View style={styles.inputGroup}>
                <Text style={[styles.inputLabel, { color: ui.textoSuave }]}>Nombre Completo *</Text>
                <TextInput
                  style={[styles.formInput, { backgroundColor: ui.campoFondo, borderColor: ui.campoBorde, color: ui.texto }]}
                  placeholder="Nombre y Apellidos"
                  placeholderTextColor={ui.campoPlaceholder}
                  value={editNombre}
                  onChangeText={(val) => setEditNombre(val.replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑüÜ\s'-]/g, ''))}
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={[styles.inputLabel, { color: ui.textoSuave }]}>Teléfono de Contacto (9 dígitos)</Text>
                <TextInput
                  style={[styles.formInput, { backgroundColor: ui.campoFondo, borderColor: ui.campoBorde, color: ui.texto }]}
                  placeholder="Ej: 987654321"
                  placeholderTextColor={ui.campoPlaceholder}
                  value={editTelefono}
                  onChangeText={(val) => setEditTelefono(val.replace(/\D/g, '').slice(0, 9))}
                  keyboardType="phone-pad"
                  maxLength={9}
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={[styles.inputLabel, { color: ui.textoSuave }]}>Correo Electrónico</Text>
                <TextInput
                  style={[styles.formInput, { backgroundColor: ui.campoFondo, borderColor: ui.campoBorde, color: ui.texto }]}
                  placeholder="correo@ejemplo.com"
                  placeholderTextColor={ui.campoPlaceholder}
                  value={editEmail}
                  onChangeText={(val) => setEditEmail(val.trim().toLowerCase())}
                  keyboardType="email-address"
                  autoCapitalize="none"
                />
              </View>

              {/* Empresa Asociada */}
              {empresas.length > 0 && (
                <View style={styles.inputGroup}>
                  <Text style={[styles.inputLabel, { color: ui.textoSuave }]}>Empresa Asociada</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 4 }}>
                    {empresas.map((emp) => {
                      const isSel = editEmpresaId === emp.id;
                      return (
                        <TouchableOpacity
                          key={emp.id}
                          style={[
                            styles.modalPill,
                            isSel
                              ? { borderColor: ui.primario, backgroundColor: ui.primarioSuave }
                              : { borderColor: ui.borde, backgroundColor: ui.fondo }
                          ]}
                          onPress={() => setEditEmpresaId(emp.id)}
                        >
                          <Text style={[styles.modalPillText, { color: isSel ? ui.primario : ui.texto }]}>
                            {emp.nombre || emp.name || `Empresa ${emp.id}`}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                </View>
              )}

              {/* Switch de Encendido y Apagado: Estado Activo / Inactivo */}
              <View style={[styles.toggleEstadoContainer, { borderColor: ui.borde, backgroundColor: ui.fondo }]}>
                <View style={{ flex: 1, marginRight: 12 }}>
                  <Text style={[styles.toggleEstadoTitle, { color: ui.texto }]}>Estado en el Sistema</Text>
                  <Text style={[styles.toggleEstadoSubtext, { color: ui.textoSuave }]}>
                    {editActivo
                      ? 'Asesor encendido/activo: habilitado para ventas, asignaciones y comisiones.'
                      : 'Asesor apagado/inactivo: suspendido temporalmente en el sistema.'}
                  </Text>
                </View>

                <View style={{ alignItems: 'center', gap: 4 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <View style={[styles.statusDot, { backgroundColor: editActivo ? ui.exito : ui.error }]} />
                    <Text style={[styles.toggleBadgeText, { color: editActivo ? ui.exito : ui.error }]}>
                      {editActivo ? 'ACTIVO' : 'INACTIVO'}
                    </Text>
                  </View>
                  <Switch
                    value={editActivo}
                    onValueChange={setEditActivo}
                    trackColor={{ false: ui.borde, true: ui.exito }}
                    thumbColor={editActivo ? ui.textoSobrePrimario : ui.textoSuave}
                  />
                </View>
              </View>
            </ScrollView>

            {/* Footer Modal Editar */}
            <View style={[styles.modalFooter, { borderTopColor: ui.borde }]}>
              <TouchableOpacity
                style={[styles.btnModalSaveEditar, { backgroundColor: ui.primario }, isSavingEditar && { opacity: 0.7 }]}
                onPress={handleGuardarEditarAsesor}
                disabled={isSavingEditar}
              >
                {isSavingEditar ? (
                  <ActivityIndicator size="small" color={ui.textoSobrePrimario} />
                ) : (
                  <>
                    <Save size={18} color={ui.textoSobrePrimario} />
                    <Text style={[styles.btnModalSaveText, { color: ui.textoSobrePrimario }]}>Guardar Cambios en BD</Text>
                  </>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.btnModalCancel, { backgroundColor: ui.superficie, borderColor: ui.borde }]}
                onPress={() => setModalEditarVisible(false)}
                disabled={isSavingEditar}
              >
                <DoorOpen size={16} color={ui.textoSuave} />
                <Text style={[styles.btnModalCancelText, { color: ui.texto }]}>Cancelar</Text>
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
    minHeight: 0,
    overflow: 'hidden',
    backgroundColor: '#F6F8FB',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 14,
    backgroundColor: Colors.background,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 6,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  backBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.text,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.text,
  },
  headerSubtitle: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 1,
  },
  refreshBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 6,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  refreshBtnSpinning: {
    opacity: 0.7,
  },
  refreshBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.text,
  },
  scrollContent: {
    padding: 20,
    gap: 16,
  },

  // =========================================================================
  // BOTONES DE ACCIÓN PRINCIPALES
  // =========================================================================
  actionButtonsContainer: {
    flexDirection: 'row',
    gap: 12,
    flexWrap: 'wrap',
  },
  primaryActionButton: {
    flex: 1,
    minWidth: 280,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: Colors.primary,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 6,
  },
  comisionActionButton: {
    flex: 1,
    minWidth: 280,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#059669',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 6,
  },
  btnComisionVendedorHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#059669',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 6,
  },
  btnComisionVendedorHeaderText: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 12.5,
  },
  secondaryActionButton: {
    flex: 1,
    minWidth: 280,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: Colors.surface,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  actionBtnIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 6,
    backgroundColor: Colors.accentMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionBtnTextCol: {
    flex: 1,
  },
  actionBtnTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: 0.2,
  },
  actionBtnSubtitle: {
    fontSize: 11,
    color: 'rgba(255, 255, 255, 0.90)',
    marginTop: 2,
  },

  // =========================================================================
  // KPIS
  // =========================================================================
  kpiGrid: {
    flexDirection: 'row',
    gap: 12,
    flexWrap: 'wrap',
  },
  kpiCard: {
    flex: 1,
    minWidth: 160,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: Colors.background,
    padding: 12,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  kpiIconBox: {
    width: 36,
    height: 36,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.textSecondary,
    textTransform: 'uppercase',
  },
  kpiValue: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.text,
    marginTop: 1,
  },

  // =========================================================================
  // FILTROS
  // =========================================================================
  filterCard: {
    backgroundColor: Colors.background,
    borderRadius: 6,
    padding: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: 12,
  },
  filterCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    paddingBottom: 8,
  },
  filterCardTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.text,
  },
  filterCardCount: {
    fontSize: 12,
    color: Colors.textSecondary,
    fontWeight: '500',
  },
  filterControlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flexWrap: 'wrap',
  },
  searchBox: {
    flex: 1,
    minWidth: 260,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 6,
    paddingHorizontal: 11,
    height: 38,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 12.5,
    color: Colors.text,
    outlineStyle: 'none' as any,
  },
  statusButtonsGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  statusBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  statusBtnActive: {
    backgroundColor: Colors.accentMuted,
    borderColor: Colors.primary,
  },
  statusBtnText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  statusBtnTextActive: {
    color: Colors.primary,
    fontWeight: '600',
  },

  // =========================================================================
  // TABLA
  // =========================================================================
  tableCard: {
    backgroundColor: Colors.background,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
  },
  tableHeaderRow: {
    flexDirection: 'row',
    backgroundColor: Colors.surface,
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  th: {
    color: Colors.textSecondary,
    fontSize: 11,
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    backgroundColor: Colors.background,
  },
  tableRowAlt: {
    backgroundColor: Colors.surface,
  },
  tableRowSelected: {
    backgroundColor: Colors.accentMuted,
    borderLeftWidth: 3,
    borderLeftColor: Colors.primary,
  },
  td: {
    fontSize: 12,
    color: Colors.text,
  },
  tdCell: {
    justifyContent: 'center',
  },
  avatarCircle: {
    width: 30,
    height: 30,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.accentMuted,
  },
  avatarInitials: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.primary,
  },
  asesorNombreText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: Colors.text,
  },
  asesorRolText: {
    fontSize: 10.5,
    color: Colors.textSecondary,
    marginTop: 1,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 3,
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
  statusPillText: {
    fontSize: 10.5,
    fontWeight: '600',
  },
  statusPillTextActive: {
    color: Colors.primary,
  },
  statusPillTextInactive: {
    color: Colors.textSecondary,
  },
  actionRowBtnEdit: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.surface,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  actionRowBtnEditText: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.primary,
  },
  actionRowBtnDelete: {
    padding: 5,
    borderRadius: 6,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  copySmallBtn: {
    width: 22,
    height: 22,
    borderRadius: 5,
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  copySmallBtnCopied: {
    backgroundColor: '#DCFCE7',
    borderColor: '#86EFAC',
  },
  toggleEstadoContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginTop: 6,
    marginBottom: 8,
  },
  toggleEstadoTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1E293B',
    marginBottom: 2,
  },
  toggleEstadoSubtext: {
    fontSize: 11,
    color: '#64748B',
    lineHeight: 15,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  toggleBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.5,
  },

  // Estados Vacío / Cargando
  loadingContainer: {
    padding: 50,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  loadingText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  emptyContainer: {
    padding: 40,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.background,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: 8,
  },
  emptyTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.text,
    marginTop: 6,
  },
  emptySubtitle: {
    fontSize: 12,
    color: Colors.textSecondary,
    textAlign: 'center',
    maxWidth: 420,
  },
  btnEmptyCreate: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.primary,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 6,
    marginTop: 8,
  },
  btnEmptyCreateText: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 12,
  },

  // =========================================================================
  // MODALES (NUEVO Y EDITAR)
  // =========================================================================
  modalOverlay: {
    flex: 1,
    backgroundColor: Colors.overlay,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  modalCard: {
    width: '100%',
    maxWidth: 520,
    maxHeight: '92%',
    backgroundColor: Colors.background,
    borderRadius: 8,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  modalHeaderNuevo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 14,
    backgroundColor: Colors.background,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  modalHeaderEditar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 14,
    backgroundColor: Colors.background,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  modalHeaderTitleGroup: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  modalHeaderIconBadgeNuevo: {
    width: 34,
    height: 34,
    borderRadius: 6,
    backgroundColor: '#EAF0F7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalHeaderIconBadgeEditar: {
    width: 34,
    height: 34,
    borderRadius: 6,
    backgroundColor: '#EAF0F7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.text,
  },
  modalSubtitle: {
    fontSize: 11,
    color: Colors.textSecondary,
    marginTop: 1,
  },
  modalCloseBtn: {
    padding: 6,
    borderRadius: 6,
    backgroundColor: Colors.surface,
  },
  modalBody: {
    padding: 14,
    minHeight: 0,
    flexShrink: 1,
    maxHeight: 440,
    gap: 12,
  },
  inputGroup: {
    marginBottom: 10,
  },
  inputLabel: {
    fontSize: 11.5,
    fontWeight: '600',
    color: Colors.textSecondary,
    marginBottom: 5,
  },
  formInput: {
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 6,
    paddingHorizontal: 11,
    paddingVertical: 8,
    fontSize: 13,
    color: Colors.text,
    outlineStyle: 'none' as any,
  },
  modalInfoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: Colors.accentMuted,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 6,
    padding: 9,
    marginTop: 4,
    marginBottom: 10,
  },
  modalInfoBannerText: {
    flex: 1,
    fontSize: 11.5,
    color: Colors.primary,
    lineHeight: 16,
  },
  toggleEstadoBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 6,
    borderWidth: 1,
  },
  toggleEstadoBoxActivo: {
    backgroundColor: Colors.accentMuted,
    borderColor: Colors.border,
  },
  toggleEstadoBoxInactivo: {
    backgroundColor: Colors.surface,
    borderColor: Colors.border,
  },
  toggleEstadoText: {
    fontSize: 12,
    fontWeight: '600',
  },
  toggleClickHint: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.primary,
    textDecorationLine: 'underline',
  },
  modalFooter: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-start',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 18,
    paddingVertical: 12,
    backgroundColor: Colors.background,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  btnModalCancel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 6,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  btnModalCancelText: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  btnModalSaveNuevo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.primary,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 6,
  },
  btnModalSaveEditar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.primary,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 6,
  },
  btnModalSaveText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  modalPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
  },
  modalPillActive: {
    borderColor: '#244D75',
    backgroundColor: '#EAF0F7',
  },
  modalPillText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  modalPillTextActive: {
    color: '#244D75',
    fontWeight: '700',
  },
  // Sistema de diseño corporativo: jerarquía compacta y sin scroll exterior.
  cHeader: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 18, paddingVertical: 11, backgroundColor: '#FFFFFF',
    borderBottomWidth: 1, borderBottomColor: '#E2E8F0', gap: 10,
  },
  cHeaderMobile: { paddingHorizontal: 10, paddingVertical: 8 },
  cHeaderStart: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 9 },
  cHeaderIcon: { width: 34, height: 34, borderRadius: 7, backgroundColor: '#EAF0F7', alignItems: 'center', justifyContent: 'center' },
  cHeaderText: { flex: 1, minWidth: 0 },
  cTitle: { fontSize: 18, fontWeight: '700', color: '#172C42' },
  cTitleMobile: { fontSize: 15 },
  cSubtitle: { fontSize: 11, color: '#687B8D', marginTop: 2 },
  cRefresh: { minWidth: 37, height: 36, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10, gap: 6, borderWidth: 1, borderColor: '#D6E0EA', backgroundColor: '#FFFFFF', borderRadius: 7 },
  cRefreshText: { fontSize: 12, color: '#244D75', fontWeight: '600' },
  cBody: { flex: 1, minHeight: 0, overflow: 'hidden', gap: 12, padding: 16, backgroundColor: '#F6F8FB' },
  cBodyMobile: { padding: 9, gap: 7 },
  cBodyShort: { paddingTop: 6, paddingBottom: 6, gap: 5 },
  cActions: { flexDirection: 'row', flexWrap: 'nowrap', gap: 10, flexShrink: 0 },
  cActionsMobile: { flexWrap: 'wrap', gap: 7 },
  cAction: { flex: 1, minWidth: 0, minHeight: 48, borderRadius: 8, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderWidth: 1, borderColor: '#DCE4EC', backgroundColor: '#FFFFFF' },
  cActionMobile: { flexGrow: 0, flexBasis: '48%', minHeight: 44, paddingHorizontal: 7, gap: 6 },
  cActionPrimary: { borderColor: '#244D75', backgroundColor: '#244D75' },
  cActionText: { flexShrink: 1, fontSize: 12.5, color: '#244D75', fontWeight: '700', textAlign: 'center' },
  cActionPrimaryText: { flexShrink: 1, fontSize: 12.5, color: '#FFFFFF', fontWeight: '700', textAlign: 'center' },
  cStats: { flexDirection: 'row', alignItems: 'stretch', gap: 10, flexShrink: 0 },
  cStatsMobile: { flexWrap: 'wrap', columnGap: 7, rowGap: 7 },
  cStatCard: { flex: 1, minWidth: 0, backgroundColor: '#FFFFFF', borderColor: '#E1E7EE', borderWidth: 1, borderRadius: 8, paddingHorizontal: 13, paddingVertical: 10 },
  cStatCardMobile: { flexGrow: 0, flexBasis: '48%', paddingHorizontal: 10, paddingVertical: 5, minHeight: 43 },
  cStatLabel: { color: '#6D7D90', fontSize: 10.5, fontWeight: '600' },
  cStatValue: { color: '#182F48', fontSize: 21, fontWeight: '700', marginTop: 3 },
  cStatValueMobile: { fontSize: 16, marginTop: 0 },
  cFilterCard: { padding: 12, backgroundColor: '#FFFFFF', borderRadius: 8, borderWidth: 1, borderColor: '#E1E7EE', gap: 9, flexShrink: 0 },
  cFilterCardMobile: { padding: 8, gap: 6 },
  cFilterHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  cFilterTitle: { flex: 1, minWidth: 0, fontSize: 13, fontWeight: '700', color: '#20364C' },
  cFilterCount: { fontSize: 10.5, color: '#718196' },
  cFilterRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  cFilterRowMobile: { flexDirection: 'column', alignItems: 'stretch', gap: 7 },
  cSearchBox: { flex: 1, minWidth: 0, minHeight: 35, borderWidth: 1, borderColor: '#D6E0EA', backgroundColor: '#FFFFFF', borderRadius: 6, paddingHorizontal: 9, flexDirection: 'row', alignItems: 'center', gap: 8 },
  cSearchInput: { flex: 1, minWidth: 0, fontSize: 12, color: '#20364C', paddingVertical: 5, ...(Platform.OS === 'web' ? { outlineStyle: 'none' as any } : {}) },
  cFilterPills: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  cFilterPill: { minHeight: 30, flexShrink: 1, flexGrow: 1, alignItems: 'center', justifyContent: 'center', borderRadius: 6, paddingHorizontal: 9, borderColor: '#DCE4EC', borderWidth: 1, backgroundColor: '#FFFFFF' },
  cFilterPillActive: { backgroundColor: '#EAF0F7', borderColor: '#A7BDD2' },
  cFilterPillText: { color: '#66788A', fontSize: 11, fontWeight: '600' },
  cFilterPillTextActive: { color: '#244D75' },
  cListCard: { flex: 1, minHeight: 0, maxWidth: '100%', overflow: 'hidden', backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E1E7EE', borderRadius: 8 },
  cListMessage: { flex: 1, minHeight: 75, alignItems: 'center', justifyContent: 'center', gap: 7, padding: 12 },
  cListMessageText: { fontSize: 12, color: '#65778B', textAlign: 'center' },
  cListMessageTitle: { fontSize: 13, fontWeight: '700', color: '#23374D' },
  cEmptyAction: { backgroundColor: '#244D75', borderRadius: 6, paddingVertical: 8, paddingHorizontal: 12 },
  cEmptyActionText: { fontWeight: '600', color: '#FFFFFF', fontSize: 12 },
  cScrollMobile: { flex: 1, minHeight: 0, maxHeight: 4 * 98 },
  cMobileRow: { minHeight: 98, paddingHorizontal: 9, paddingVertical: 8, borderBottomColor: '#E8EDF2', borderBottomWidth: 1, backgroundColor: '#FFFFFF', gap: 8 },
  cSelectedRow: { backgroundColor: '#EEF4FA', borderLeftWidth: 3, borderLeftColor: '#244D75' },
  cMobileTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cAvatar: { width: 32, height: 32, borderRadius: 7, backgroundColor: '#EAF0F7', alignItems: 'center', justifyContent: 'center' },
  cAvatarText: { fontWeight: '700', color: '#244D75', fontSize: 11 },
  cMobileMain: { flex: 1, minWidth: 0 },
  cMobileNameLine: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  cPersonName: { flexShrink: 1, minWidth: 0, color: '#20364C', fontSize: 12.5, fontWeight: '700' },
  cMobileSecondary: { color: '#718196', fontSize: 10.5, marginTop: 2 },
  cCopy: { width: 22, height: 22, alignItems: 'center', justifyContent: 'center' },
  cStatusBadge: { borderRadius: 5, backgroundColor: '#E8F2EC', paddingHorizontal: 7, paddingVertical: 4 },
  cStatusOff: { backgroundColor: '#EEF1F5' },
  cStatusText: { fontSize: 10, fontWeight: '700', color: '#176A4A' },
  cStatusTextOff: { color: '#6C7B8C' },
  cMobileBottom: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingLeft: 40 },
  cMobileSmall: { flexShrink: 1, color: '#637589', fontSize: 10 },
  cMobileRowActions: { marginLeft: 'auto', flexDirection: 'row', alignItems: 'center', gap: 4 },
  cTinyButton: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 6, borderWidth: 1, borderColor: '#E1E7EE', backgroundColor: '#FFFFFF' },
  cTableOuter: { flex: 1, minHeight: 0 },
  cTableWidth: { minWidth: 1090, width: '100%', minHeight: 0 },
  cTableHeader: { height: 37, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, backgroundColor: '#F2F5F9', borderBottomWidth: 1, borderBottomColor: '#E1E7EE' },
  cColumnHead: { fontSize: 10.5, fontWeight: '700', color: '#697B90', paddingHorizontal: 4 },
  cTableScroll: { flex: 1, minHeight: 0, maxHeight: 4 * 55 },
  cTableRow: { flexDirection: 'row', alignItems: 'center', minHeight: 55, paddingHorizontal: 10, borderBottomWidth: 1, borderBottomColor: '#EBEFF4', backgroundColor: '#FFFFFF' },
  cTableRowAlt: { backgroundColor: '#FBFCFE' },
  cCellText: { paddingHorizontal: 4, fontSize: 11.5, color: '#344A60' },
  cTablePerson: { paddingHorizontal: 4 },
  cTableDni: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 4, gap: 4 },
  cTableState: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 },
  cTableActions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7 },
  cActionsShort: { flexWrap: 'nowrap', gap: 5 },
  cActionShort: { flex: 1, flexGrow: 1, flexBasis: 0, minWidth: 0, paddingHorizontal: 4, gap: 4, minHeight: 41 },
  cStatsShort: { flexWrap: 'nowrap', gap: 5 },
  cStatCardShort: { flex: 1, flexGrow: 1, flexBasis: 0, paddingHorizontal: 6, paddingVertical: 4, minWidth: 0, minHeight: 42 },
  cMobileRight: { alignItems: 'flex-end', justifyContent: 'space-between', gap: 12, paddingVertical: 2 },
  cMobileRightButtons: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  modalCardMobile: { maxWidth: '100%', maxHeight: '92%', borderRadius: 9 },
});
