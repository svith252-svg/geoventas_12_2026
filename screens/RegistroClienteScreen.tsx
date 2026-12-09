import AppModal from '../components/ui/AppModal';
import React, { useState, useEffect, useMemo, useRef } from 'react';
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
import { Colors } from '../constants/Colors';
import {
  UserPlus,
  Edit3,
  Trash2,
  RefreshCw,
  Search,
  Users,
  CheckCircle2,
  Clock,
  Sparkles,
  MapPin,
  Phone,
  Mail,
  Home,
  Save,
  DoorOpen,
  X,
  FileText,
  Check,
  Building,
  Copy,
  Power,
  MoreHorizontal,
} from 'lucide-react-native';
import CustomModal, { ModalDetailItem } from '../components/CustomModal';
import { api } from '../services/api';
import { Cliente } from '../types';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../services/themeService';
import { Layout, useResponsive } from '../constants/Layout';

export interface RegistroClienteScreenProps {
  routeParams?: any;
  onBack?: () => void;
  onNavigate?: (screenName: string, params?: any) => void;
}

const ESTADOS_CLIENTE = ['Todos', 'Interesado', 'Nuevo', 'Activo', 'Por Firmar', 'Inactivo'];

export default function RegistroClienteScreen({ routeParams, onBack }: RegistroClienteScreenProps) {
  const { t } = useTranslation();
  const { theme } = useTheme();

  // Tokens semánticos reactivos al tema seleccionado (ecológico, azul, repostería, tienda online, oscuro)
  const ui = useMemo(() => {
    const tok = theme.tokens;
    const isDark = theme.id === 'oscuro';
    return {
      fondo: tok.fondo,
      superficie: tok.superficie,
      superficieElevada: tok.superficieElevada,
      borde: tok.borde,
      texto: tok.texto,
      textoSuave: tok.textoSuave,
      primario: tok.primario,
      primarioSuave: tok.primarioSuave,
      textoSobrePrimario: tok.textoSobrePrimario,
      exito: tok.exito,
      exitoSuave: tok.exitoSuave,
      error: tok.error,
      errorSuave: tok.errorSuave,
      advertencia: tok.advertencia,
      advertenciaSuave: tok.advertenciaSuave,
      info: tok.info,
      infoSuave: tok.infoSuave,
      tablaCabeceraFondo: tok.tablaCabeceraFondo,
      tablaCabeceraTexto: tok.tablaCabeceraTexto,
      tablaFilaHover: tok.tablaFilaHover,
      campoFondo: tok.campoFondo,
      campoBorde: tok.campoBorde,
      campoPlaceholder: tok.campoPlaceholder,
      isDark,
    };
  }, [theme]);

  // Medidas del espacio real del módulo (inicializadas con useResponsive para evitar parpadeo en móvil).
  const { width: winWidth, height: winHeight } = useResponsive();
  const [areaWidth, setAreaWidth] = useState(0);
  const [areaHeight, setAreaHeight] = useState(0);
  const anchoEfectivo = areaWidth > 0 ? areaWidth : winWidth;
  const altoEfectivo = areaHeight > 0 ? areaHeight : winHeight;
  const isPhone = anchoEfectivo < Layout.breakpoints.tabletMin;
  const isTabletView =
    anchoEfectivo >= Layout.breakpoints.tabletMin &&
    anchoEfectivo <= Layout.breakpoints.tabletMax;
  const isShort = altoEfectivo < 630;
  const [clienteOpciones, setClienteOpciones] = useState<Cliente | null>(null);

  // Lista y Estado de Datos
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [filtroTexto, setFiltroTexto] = useState<string>('');
  const [filtroEstado, setFiltroEstado] = useState<string>('Todos');
  const [selectedCliente, setSelectedCliente] = useState<Cliente | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const handleCopiarTexto = async (texto: string, keyId: string) => {
    if (!texto || texto === '—') return;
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

  // Modal 1: Registro de Nuevo Cliente
  const [newModalVisible, setNewModalVisible] = useState<boolean>(false);
  const [newName, setNewName] = useState<string>('');
  const [newDni, setNewDni] = useState<string>('');
  const [newPhone, setNewPhone] = useState<string>('');
  const [newEmail, setNewEmail] = useState<string>('');
  const [newAddress, setNewAddress] = useState<string>('');
  const [newLot, setNewLot] = useState<string>(routeParams?.lotNumber || '');
  const [newProjectId, setNewProjectId] = useState<string>(routeParams?.projectId || '');
  const [newEstado, setNewEstado] = useState<string>(routeParams?.lotNumber ? 'Nuevo' : 'Interesado');
  const [newActivo, setNewActivo] = useState<boolean>(true);
  const [isSaving, setIsSaving] = useState<boolean>(false);

  // Modal 2: Actualización de Datos Personales
  const [editModalVisible, setEditModalVisible] = useState<boolean>(false);
  const [editId, setEditId] = useState<string>('');
  const [editName, setEditName] = useState<string>('');
  const [editDni, setEditDni] = useState<string>('');
  const [editPhone, setEditPhone] = useState<string>('');
  const [editEmail, setEditEmail] = useState<string>('');
  const [editAddress, setEditAddress] = useState<string>('');
  const [editLot, setEditLot] = useState<string>('');
  const [editProjectId, setEditProjectId] = useState<string>('');
  const [editEstado, setEditEstado] = useState<string>('Interesado');
  const [editActivo, setEditActivo] = useState<boolean>(true);
  const [isUpdating, setIsUpdating] = useState<boolean>(false);
  const [proyectos, setProyectos] = useState<any[]>([]);
  const [empresas, setEmpresas] = useState<any[]>([]);
  const [selectedEmpresaId, setSelectedEmpresaId] = useState<number>(1);
  const [editEmpresaId, setEditEmpresaId] = useState<number>(1);

  // Modal de Alertas y Confirmaciones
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

  // Carga Inicial
  useEffect(() => {
    cargarClientes();
    api.getEmpresas().then((res) => {
      if (res && res.success && res.data && res.data.length > 0) {
        setEmpresas(res.data);
        setSelectedEmpresaId(res.data[0].id);
        setEditEmpresaId(res.data[0].id);
      }
    }).catch(() => { });
    api.getProyectos().then((res) => {
      if (res && res.success && res.data && res.data.length > 0) {
        setProyectos(res.data);
        if (!routeParams?.projectId) {
          setNewProjectId(res.data[0].id);
        }
      }
    }).catch(() => { });
    // Si viene con lote asignado desde LotesScreen, abrir modal de registro con estado 'Nuevo' (separación de lote)
    if (routeParams?.lotNumber) {
      setNewLot(routeParams.lotNumber);
      if (routeParams.projectId) setNewProjectId(routeParams.projectId);
      setNewEstado('Nuevo');
      setNewModalVisible(true);
    }
  }, [routeParams]);

  const cargarClientes = async () => {
    try {
      setIsLoading(true);
      const res = await api.getClientes();
      if (res && res.success && res.data) {
        setClientes(res.data);
        if (res.data.length > 0 && !selectedCliente) {
          setSelectedCliente(res.data[0]);
        }
      } else {
        setClientes([]);
      }
    } catch (err: any) {
      console.warn('Error al cargar clientes desde SQL:', err);
      setClientes([]);
    } finally {
      setIsLoading(false);
    }
  };

  const triggerAlert = (
    title: string,
    message: string = '',
    type: 'success' | 'error' | 'info' = 'info',
    hasCancel: boolean = false,
    confirmTxt: string = 'Aceptar',
    cancelTxt: string = 'Cancelar',
    details?: ModalDetailItem[],
    question?: string,
    onConfirm: (() => void) | null = null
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
    setAlertVisible(true);
  };

  const lastDniVerificadoRef = useRef<string>('');

  // Verificar si un DNI ya existe en la base de datos de clientes
  const verificarDniExistente = (dniIngresado: string, force: boolean = false): boolean => {
    const dniLimpio = dniIngresado.replace(/[^0-9]/g, '').trim();
    if (dniLimpio.length < 8 && !force) return false;
    if (dniLimpio === lastDniVerificadoRef.current && !force) return false;

    const clienteExistente = clientes.find(
      (c) => c.dni && c.dni.replace(/[^0-9]/g, '').trim() === dniLimpio
    );

    if (clienteExistente) {
      lastDniVerificadoRef.current = dniLimpio;
      const nombreCliente = clienteExistente.nombre || clienteExistente.name || 'Cliente';
      triggerAlert(
        'Cliente ya registrado',
        `El DNI ${dniLimpio} ya se encuentra registrado a nombre de "${nombreCliente}".`,
        'info',
        true,
        'Sí, ver datos',
        'Cancelar',
        [
          { label: 'Nombre Completo', value: nombreCliente },
          { label: 'DNI / Documento', value: clienteExistente.dni || dniLimpio },
          { label: 'Teléfono Móvil', value: clienteExistente.telefono || clienteExistente.phone || '—' },
          { label: 'Correo', value: clienteExistente.correo || clienteExistente.email || '—' },
          { label: 'Estado', value: clienteExistente.estado || 'Nuevo' },
        ],
        '¿Desea ver los datos de este cliente?',
        () => {
          setNewModalVisible(false);
          handleOpenEditModal(clienteExistente);
        }
      );
      return true;
    }
    return false;
  };

  // Abrir modal de nuevo cliente (por defecto: Interesado, si viene con lote pasa a Nuevo)
  const handleOpenNewModal = () => {
    lastDniVerificadoRef.current = '';
    setNewName('');
    setNewDni('');
    setNewPhone('');
    setNewEmail('');
    setNewAddress('');
    const lot = routeParams?.lotNumber || '';
    setNewLot(lot);
    const defaultProjId = (routeParams?.projectId && proyectos.some(p => p.id === routeParams.projectId))
      ? routeParams.projectId
      : (proyectos.length > 0 ? proyectos[0].id : '');
    setNewProjectId(defaultProjId);
    setNewEstado(lot ? 'Nuevo' : 'Interesado');
    setNewActivo(true);
    setNewModalVisible(true);
  };

  // Abrir modal de edición con cliente especificado o seleccionado
  const handleOpenEditModal = (clienteAEditar?: Cliente) => {
    const target = clienteAEditar || selectedCliente;
    if (!target) {
      triggerAlert(
        'Selección Requerida',
        t('registroCliente.selectClientToUpdate', 'Por favor seleccione un cliente de la lista para actualizar sus datos personales.'),
        'info'
      );
      return;
    }
    setSelectedCliente(target);
    setEditId(target.id);
    setEditName(target.nombre || target.name || '');
    setEditDni(target.dni || '');
    setEditPhone(target.telefono || target.phone || '');
    setEditEmail(target.correo || target.email || '');
    setEditAddress(target.direccion || target.address || '');
    setEditLot(target.loteInteresado || '');
    const currentProy = proyectos.find(p => p.id === target.proyectoInteresadoId);
    setEditProjectId(currentProy ? currentProy.id : (target.proyectoInteresadoId || (proyectos.length > 0 ? proyectos[0].id : '')));
    setEditEmpresaId(target.empresaId || (empresas.length > 0 ? empresas[0].id : 1));
    const targetEstado = target.estado || (target.loteInteresado ? 'Nuevo' : 'Interesado');
    setEditEstado(targetEstado);
    setEditActivo(targetEstado.toLowerCase() !== 'inactivo');
    setEditModalVisible(true);
  };

  // Guardar Nuevo Cliente
  const handleSaveNuevo = async () => {
    const cleanName = newName.replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑüÜ\s'-]/g, '').trim();
    if (!cleanName || cleanName.length < 3) {
      triggerAlert('Campos Incompletos', 'El nombre completo del cliente es obligatorio y solo debe contener letras.', 'error');
      return;
    }
    const cleanDni = newDni.replace(/\D/g, '').slice(0, 8);
    const cleanPhone = newPhone.replace(/\D/g, '').slice(0, 9);

    if (cleanDni && cleanDni.length !== 8) {
      triggerAlert('DNI Inválido', 'El DNI debe tener exactamente 8 dígitos numéricos.', 'error');
      return;
    }

    if (cleanDni) {
      const yaExiste = verificarDniExistente(cleanDni, true);
      if (yaExiste) return;
    }

    if (!cleanPhone || cleanPhone.length !== 9 || !cleanPhone.startsWith('9')) {
      triggerAlert('Teléfono Inválido', 'El teléfono celular debe tener 9 dígitos numéricos y comenzar con 9.', 'error');
      return;
    }

    if (newEmail.trim()) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(newEmail.trim())) {
        triggerAlert('Formato Inválido', 'El correo electrónico ingresado no tiene un formato válido.', 'error');
        return;
      }
    }

    setIsSaving(true);
    try {
      const matchProy = proyectos.find(p => p.id === newProjectId);
      const proyectoFinalId = matchProy ? matchProy.id : (routeParams?.projectId || (proyectos.length > 0 ? proyectos[0].id : null));
      const matchEmp = empresas.find(e => e.id === selectedEmpresaId) || empresas[0];
      const empresaIdFinal = matchEmp ? matchEmp.id : 1;
      const empresaNombreFinal = matchEmp ? (matchEmp.nombre || matchEmp.name) : 'Inmobiliaria Geoventas';

      const payload = {
        nombre: cleanName,
        dni: cleanDni.trim() || null,
        telefono: cleanPhone.trim(),
        email: newEmail.trim().toLowerCase() || null,
        direccion: newAddress.trim() || null,
        proyectoInteresadoId: proyectoFinalId,
        loteInteresado: newLot.trim() || null,
        estado: newEstado || 'Nuevo',
        empresaId: empresaIdFinal,
        empresa: empresaNombreFinal,
      };

      const res = await api.registrarCliente(payload);
      if (res && res.success) {
        setNewModalVisible(false);
        await cargarClientes();
        triggerAlert(
          t('registroCliente.successTitle', '¡Cliente Registrado!'),
          `El cliente "${newName.trim()}" ha sido registrado correctamente en la base de datos SQL.`,
          'success',
          false,
          'Aceptar'
        );
      } else {
        triggerAlert('Error al Registrar', res?.message || 'No se pudo guardar el cliente en el servidor.', 'error');
      }
    } catch (err: any) {
      triggerAlert('Error de Servidor', `Fallo de conexión: ${err?.message || err}`, 'error');
    } finally {
      setIsSaving(false);
    }
  };

  // Actualizar Datos del Cliente
  const handleUpdateCliente = async () => {
    if (!editId) return;
    const cleanName = editName.replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑüÜ\s'-]/g, '').trim();
    if (!cleanName || cleanName.length < 3) {
      triggerAlert('Campos Incompletos', 'El nombre completo del cliente es obligatorio y solo debe contener letras.', 'error');
      return;
    }
    const cleanDni = editDni.replace(/\D/g, '').slice(0, 8);
    const cleanPhone = editPhone.replace(/\D/g, '').slice(0, 9);

    if (cleanDni && cleanDni.length !== 8) {
      triggerAlert('DNI Inválido', 'El DNI debe tener exactamente 8 dígitos numéricos.', 'error');
      return;
    }

    if (!cleanPhone || cleanPhone.length !== 9 || !cleanPhone.startsWith('9')) {
      triggerAlert('Teléfono Inválido', 'El teléfono celular debe tener 9 dígitos numéricos y comenzar con 9.', 'error');
      return;
    }

    if (editEmail.trim()) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(editEmail.trim())) {
        triggerAlert('Formato Inválido', 'El correo electrónico ingresado no es válido.', 'error');
        return;
      }
    }

    setIsUpdating(true);
    try {
      const matchEditProy = proyectos.find(p => p.id === editProjectId);
      const proyectoEditFinalId = matchEditProy ? matchEditProy.id : (editProjectId ? editProjectId : null);
      const matchEditEmp = empresas.find(e => e.id === editEmpresaId) || empresas[0];
      const editEmpresaIdFinal = matchEditEmp ? matchEditEmp.id : (selectedCliente?.empresaId || 1);
      const editEmpresaNombreFinal = matchEditEmp ? (matchEditEmp.nombre || matchEditEmp.name) : (selectedCliente?.empresa || 'Inmobiliaria Geoventas');

      const payload = {
        nombre: cleanName,
        dni: cleanDni.trim() || null,
        telefono: cleanPhone.trim(),
        email: editEmail.trim().toLowerCase() || null,
        direccion: editAddress.trim() || null,
        proyectoInteresadoId: proyectoEditFinalId,
        loteInteresado: editLot.trim() || null,
        estado: editEstado || 'Nuevo',
        empresaId: editEmpresaIdFinal,
        empresa: editEmpresaNombreFinal,
      };

      const res = await api.actualizarCliente(editId, payload);
      if (res && res.success) {
        setEditModalVisible(false);
        await cargarClientes();
        triggerAlert(
          t('registroCliente.updateSuccessTitle', '¡Datos Actualizados!'),
          `Los datos personales de "${editName.trim()}" fueron actualizados con éxito en SQL Server.`,
          'success'
        );
      } else {
        triggerAlert('Error al Actualizar', res?.message || 'No se pudo actualizar el cliente.', 'error');
      }
    } catch (err: any) {
      triggerAlert('Error de Servidor', `Fallo de conexión: ${err?.message || err}`, 'error');
    } finally {
      setIsUpdating(false);
    }
  };

  // Eliminar Cliente
  const handleDeleteCliente = (cliente: Cliente) => {
    triggerAlert(
      'Confirmar Eliminación',
      `¿Desea eliminar al cliente "${cliente.nombre || cliente.name}" de la base de datos?`,
      'error',
      true,
      'Sí, Eliminar',
      'Cancelar',
      undefined,
      'Esta acción no se puede deshacer.',
      async () => {
        try {
          const res = await api.eliminarCliente(cliente.id);
          if (res && res.success) {
            if (selectedCliente?.id === cliente.id) {
              setSelectedCliente(null);
            }
            await cargarClientes();
            triggerAlert('Eliminado', t('registroCliente.deleteSuccess', 'Cliente eliminado correctamente.'), 'success');
          } else {
            triggerAlert('Error', res?.message || 'No se pudo eliminar el cliente.', 'error');
          }
        } catch (err: any) {
          triggerAlert('Error', `Fallo: ${err?.message || err}`, 'error');
        }
      }
    );
  };

  // Toggle directo del botón de encendido/apagado (Switch Activo / Inactivo en BD)
  const handleToggleClienteActivo = async (cliente: Cliente) => {
    const estaActivo = cliente.estado?.toLowerCase() !== 'inactivo';
    const nuevoEstado = estaActivo ? 'Inactivo' : 'Activo';

    // Actualización optimista inmediata en la UI
    setClientes((prev) =>
      prev.map((c) => (c.id === cliente.id ? { ...c, estado: nuevoEstado } : c))
    );

    try {
      const res = await api.actualizarCliente(cliente.id, {
        nombre: (cliente.nombre || cliente.name || '').trim(),
        dni: cliente.dni ? cliente.dni.replace(/[^0-9]/g, '') : null,
        telefono: (cliente.telefono || cliente.phone || '').trim(),
        email: cliente.correo || cliente.email || null,
        direccion: cliente.direccion || cliente.address || null,
        proyectoInteresadoId: cliente.proyectoInteresadoId || null,
        loteInteresado: cliente.loteInteresado || null,
        estado: nuevoEstado,
        empresaId: cliente.empresaId || 1,
        empresa: cliente.empresa || cliente.empresaNombre || 'Inmobiliaria Geoventas',
      });

      if (!res?.success) {
        await cargarClientes();
      }
    } catch (e: any) {
      console.warn('Error al cambiar estado de cliente:', e);
      await cargarClientes();
    }
  };

  // Filtrado reactivo en tiempo real
  const clientesFiltrados = useMemo(() => {
    return clientes.filter((c) => {
      const matchEstado = filtroEstado === 'Todos' || c.estado?.toLowerCase() === filtroEstado.toLowerCase();
      if (!matchEstado) return false;

      if (!filtroTexto.trim()) return true;
      const query = filtroTexto.trim().toLowerCase();
      const nom = (c.nombre || c.name || '').toLowerCase();
      const dni = (c.dni || '').toLowerCase();
      const tel = (c.telefono || c.phone || '').toLowerCase();
      const email = (c.correo || c.email || '').toLowerCase();
      const dir = (c.direccion || c.address || '').toLowerCase();
      const lote = (c.loteInteresado || '').toLowerCase();
      const proy = (c.proyectoInteresadoTitulo || '').toLowerCase();

      return (
        nom.includes(query) ||
        dni.includes(query) ||
        tel.includes(query) ||
        email.includes(query) ||
        dir.includes(query) ||
        lote.includes(query) ||
        proy.includes(query)
      );
    });
  }, [clientes, filtroTexto, filtroEstado]);

  // Métricas / KPIs
  const totalCount = clientes.length;
  const nuevosCount = clientes.filter((c) => c.estado?.toLowerCase() === 'nuevo').length;
  const activosCount = clientes.filter((c) => c.estado?.toLowerCase() === 'activo').length;
  const conLoteCount = clientes.filter((c) => Boolean(c.loteInteresado && c.loteInteresado.trim())).length;

  const getStatusColor = (estado?: string) => {
    switch (estado?.toLowerCase()) {
      case 'activo':
        return {
          bg: ui.exitoSuave,
          text: ui.exito,
          border: ui.isDark ? '#2E5A44' : '#86EFAC',
        };
      case 'nuevo':
        return {
          bg: ui.primarioSuave,
          text: ui.primario,
          border: ui.isDark ? '#2A4365' : '#7DD3FC',
        };
      case 'interesado':
        return {
          bg: ui.advertenciaSuave,
          text: ui.advertencia,
          border: ui.isDark ? '#5C4813' : '#FDE68A',
        };
      case 'por firmar':
        return {
          bg: ui.infoSuave,
          text: ui.info,
          border: ui.isDark ? '#3D2D54' : '#D8B4FE',
        };
      case 'inactivo':
        return {
          bg: ui.errorSuave,
          text: ui.error,
          border: ui.isDark ? '#5A2222' : '#FCA5A5',
        };
      default:
        return {
          bg: ui.fondo,
          text: ui.textoSuave,
          border: ui.borde,
        };
    }
  };

  const getInitials = (name?: string) => {
    if (!name) return 'CL';
    const parts = name.trim().split(' ');
    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    return name.substring(0, 2).toUpperCase();
  };

  return (
    <View
      style={[corp.page, { backgroundColor: ui.fondo }]}
      onLayout={(e) => {
        const { width, height } = e.nativeEvent.layout;
        if (width > 0 && Math.abs(width - areaWidth) > 2) setAreaWidth(width);
        if (height > 0 && Math.abs(height - areaHeight) > 2) setAreaHeight(height);
      }}
    >
      {/* Modal original de avisos y confirmaciones: mismo contrato. */}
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
        onClose={() => setAlertVisible(false)}
      />

      {/* Encabezado independiente con colores del tema activo. */}
      <View style={[corp.header, isPhone && corp.headerPhone, { backgroundColor: ui.superficie, borderBottomColor: ui.borde }]}>
        <View style={corp.headerMain}>
          <View style={corp.headingGroup}>
            <Text style={[corp.pageTitle, isPhone && corp.pageTitlePhone, { color: ui.texto }]} numberOfLines={1}>
              {isPhone ? t('registroCliente.title', 'Clientes') : t('registroCliente.title', 'Registrador de Clientes')}
            </Text>
            {!isPhone && (
              <Text style={[corp.pageSubtitle, { color: ui.textoSuave }]} numberOfLines={1}>
                {t('registroCliente.databaseSubtitle', 'Base de datos y control de clientes registrados')}
              </Text>
            )}
          </View>
        </View>
        <View style={[corp.actions, isPhone && corp.actionsPhone]}>
          <TouchableOpacity
            style={[corp.smallButton, isPhone && corp.smallButtonPhone, isPhone && corp.iconOnly, { backgroundColor: ui.superficie, borderColor: ui.borde }]}
            onPress={() => cargarClientes()}
            disabled={isLoading}
            accessibilityRole="button"
            accessibilityLabel={t('common.refresh', 'Refrescar')}
          >
            {isLoading ? <ActivityIndicator size="small" color={ui.primario} /> : <RefreshCw size={16} color={ui.primario} />}
            {!isPhone && <Text style={[corp.smallButtonText, { color: ui.primario }]}>{t('common.refresh', 'Refrescar')}</Text>}
          </TouchableOpacity>
          <TouchableOpacity
            style={[corp.smallButton, isPhone && corp.smallButtonPhone, isPhone && corp.iconOnly, !selectedCliente && corp.disabledButton, { backgroundColor: ui.superficie, borderColor: ui.borde }]}
            onPress={() => handleOpenEditModal()}
            disabled={!selectedCliente}
            accessibilityRole="button"
            accessibilityLabel={t('registroCliente.btnUpdateClient', 'Actualizar Cliente')}
          >
            <Edit3 size={16} color={ui.primario} />
            {!isPhone && <Text style={[corp.smallButtonText, { color: ui.primario }]}>{t('registroCliente.btnUpdateClient', 'Actualizar Cliente')}</Text>}
          </TouchableOpacity>
          <TouchableOpacity
            style={[corp.mainButton, isPhone && corp.mainButtonPhone, { backgroundColor: ui.primario }]}
            onPress={handleOpenNewModal}
            accessibilityRole="button"
          >
            <UserPlus size={16} color={ui.textoSobrePrimario} />
            <Text style={[corp.mainButtonText, { color: ui.textoSobrePrimario }]} numberOfLines={1}>
              {isPhone ? 'Nuevo cliente' : t('registroCliente.btnNewClient', 'Registrar Nuevo Cliente')}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={[corp.body, isPhone && corp.bodyPhone, isShort && corp.bodyShort, { backgroundColor: ui.fondo }]}>
        {/* Métricas con colores de fondo y bordes semánticos. */}
        <View style={[corp.metrics, (isPhone || isTabletView) && corp.metricsPhone]}>
          {[
            { label: isPhone ? 'Total' : t('registroCliente.totalClients', 'Total clientes'), val: totalCount },
            { label: isPhone ? 'Nuevos' : t('registroCliente.newProspects', 'Nuevos leads'), val: nuevosCount },
            { label: isPhone ? 'Activos' : t('registroCliente.activeClients', 'Activos'), val: activosCount },
            { label: isPhone ? 'Con lote' : t('registroCliente.withLot', 'Con lote asignado'), val: conLoteCount },
          ].map((m) => (
            <View style={[corp.metric, (isPhone || isTabletView) && corp.metricPhone, isShort && corp.metricShort, { backgroundColor: ui.superficie, borderColor: ui.borde }]} key={m.label}>
              <Text style={[corp.metricLabel, { color: ui.textoSuave }]} numberOfLines={1}>{m.label}</Text>
              <Text style={[corp.metricValue, isPhone && corp.metricValuePhone, { color: ui.texto }]} numberOfLines={1}>{m.val}</Text>
            </View>
          ))}
        </View>

        {/* Búsqueda y estados originales con soporte temático completo. */}
        <View style={[corp.filters, isPhone && corp.filtersPhone, { backgroundColor: ui.superficie, borderColor: ui.borde }]}>
          <View style={[corp.searchBox, isPhone && corp.searchBoxPhone, { backgroundColor: ui.campoFondo, borderColor: ui.campoBorde }]}>
            <Search size={16} color={ui.textoSuave} />
            <TextInput
              style={[corp.searchInput, { color: ui.texto }]}
              placeholder={isPhone ? 'Buscar clientes...' : 'Buscar por nombre, DNI, teléfono, correo, dirección o lote'}
              placeholderTextColor={ui.campoPlaceholder}
              value={filtroTexto}
              onChangeText={setFiltroTexto}
              autoCapitalize="none"
            />
            {!!filtroTexto && (
              <TouchableOpacity
                onPress={() => setFiltroTexto('')}
                accessibilityLabel="Limpiar búsqueda"
                style={isPhone ? { minWidth: 36, minHeight: 36, alignItems: 'center', justifyContent: 'center' } : undefined}
              >
                <X size={16} color={ui.textoSuave} />
              </TouchableOpacity>
            )}
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            style={corp.filterScroll}
            contentContainerStyle={corp.filterChips}
          >
            {ESTADOS_CLIENTE.map((estado) => {
              const marcado = filtroEstado.toLowerCase() === estado.toLowerCase();
              return (
                <TouchableOpacity
                  key={estado}
                  style={[
                    corp.filterChip,
                    isPhone && corp.filterChipPhone,
                    marcado
                      ? { backgroundColor: ui.primarioSuave, borderColor: ui.primario }
                      : { backgroundColor: ui.fondo, borderColor: ui.borde }
                  ]}
                  onPress={() => setFiltroEstado(estado)}
                  accessibilityRole="button"
                >
                  <Text style={[corp.filterChipText, { color: marcado ? ui.primario : ui.textoSuave, fontWeight: marcado ? '700' : '600' }]}>{estado}</Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>

        {/* La tabla ocupa el espacio disponible con cabecera y filas adaptadas al tema. */}
        <View style={[corp.listCard, { backgroundColor: ui.superficie, borderColor: ui.borde }]}>
          <View style={[corp.listHeader, { borderBottomColor: ui.borde }]}>
            <View style={corp.listHeaderTitleGroup}>
              <FileText size={17} color={ui.primario} />
              <Text style={[corp.listTitle, { color: ui.texto }]} numberOfLines={1}>
                {t('registroCliente.databaseTitle', 'Clientes registrados')}
              </Text>
              <Text style={[corp.count, { color: ui.primario, backgroundColor: ui.primarioSuave }]}>{clientesFiltrados.length}</Text>
            </View>
            {selectedCliente && !isPhone && (
              <Text style={[corp.selectedText, { color: ui.textoSuave }]} numberOfLines={1}>
                Seleccionado: {selectedCliente.nombre || selectedCliente.name || 'Cliente'}
              </Text>
            )}
          </View>

          {isLoading ? (
            <View style={corp.emptyArea}>
              <ActivityIndicator size="small" color={ui.primario} />
              <Text style={[corp.emptyText, { color: ui.textoSuave }]}>Cargando clientes...</Text>
            </View>
          ) : clientesFiltrados.length === 0 ? (
            <View style={corp.emptyArea}>
              <Users size={28} color={ui.textoSuave} />
              <Text style={[corp.emptyTitle, { color: ui.texto }]}>No se encontraron clientes</Text>
              <Text style={[corp.emptyText, { color: ui.textoSuave }]} numberOfLines={2}>
                {filtroTexto || filtroEstado !== 'Todos' ? 'Prueba con otros criterios de búsqueda.' : 'Todavía no hay clientes registrados.'}
              </Text>
            </View>
          ) : isPhone ? (
            <ScrollView
              style={corp.rowsScroll}
              nestedScrollEnabled
              showsVerticalScrollIndicator={clientesFiltrados.length > 4}
              keyboardShouldPersistTaps="handled"
            >
              {clientesFiltrados.map((cliente, idx) => {
                const nombre = cliente.nombre || cliente.name || 'Sin nombre';
                const selected = selectedCliente?.id === cliente.id;
                const esInteresado = (cliente.estado || '').trim().toLowerCase() === 'interesado';
                const estado = getStatusColor(cliente.estado);
                return (
                  <TouchableOpacity
                    key={String(cliente.id || idx)}
                    style={[
                      corp.clientMobile,
                      { borderBottomColor: ui.borde },
                      esInteresado && !selected && {
                        backgroundColor: ui.isDark ? 'rgba(250, 204, 21, 0.16)' : '#FEF9C3',
                        borderLeftColor: '#EAB308',
                        borderLeftWidth: 3,
                      },
                      selected && { backgroundColor: ui.primarioSuave, borderLeftColor: ui.primario, borderLeftWidth: 3 }
                    ]}
                    onPress={() => setSelectedCliente(cliente)}
                    accessibilityRole="button"
                  >
                    <View style={[corp.avatar, { backgroundColor: ui.primarioSuave }]}>
                      <Text style={[corp.avatarText, { color: ui.primario }]}>{getInitials(nombre)}</Text>
                    </View>
                    <View style={corp.clientMobileDetails}>
                      <Text style={[corp.clientName, { color: ui.texto }]} numberOfLines={1}>{nombre}</Text>
                      <Text style={[corp.clientMeta, { color: ui.textoSuave }]} numberOfLines={1}>
                        {cliente.dni || 'Sin DNI'} · {cliente.telefono || cliente.phone || 'Sin teléfono'}
                      </Text>
                      {!!(cliente.correo || cliente.email) && (
                        <Text style={[corp.clientMeta, { color: ui.textoSuave }]} numberOfLines={1}>
                          {cliente.correo || cliente.email}
                        </Text>
                      )}
                      <Text style={[corp.clientMeta, { color: estado.text }]} numberOfLines={1}>
                        {cliente.estado || 'Sin estado'}
                        {cliente.loteInteresado ? ` · Lote ${cliente.loteInteresado}` : ''}
                        {cliente.proyectoInteresadoTitulo ? ` (${cliente.proyectoInteresadoTitulo})` : ''}
                      </Text>
                    </View>
                    <TouchableOpacity
                      style={corp.moreButton}
                      onPress={() => { setSelectedCliente(cliente); setClienteOpciones(cliente); }}
                      accessibilityLabel={`Acciones de ${nombre}`}
                    >
                      <MoreHorizontal size={21} color={ui.primario} />
                    </TouchableOpacity>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          ) : (
            <ScrollView horizontal style={corp.tableHorizontal} showsHorizontalScrollIndicator>
              <View style={corp.tableWidth}>
                <View style={[corp.tableHead, { backgroundColor: ui.tablaCabeceraFondo, borderBottomColor: ui.borde }]}>
                  <Text style={[corp.th, { width: 56, color: ui.tablaCabeceraTexto }]}>#</Text>
                  <Text style={[corp.th, { width: 120, color: ui.tablaCabeceraTexto }]}>DNI</Text>
                  <Text style={[corp.th, { flex: 1.6, color: ui.tablaCabeceraTexto }]}>CLIENTE</Text>
                  <Text style={[corp.th, { width: 125, color: ui.tablaCabeceraTexto }]}>TELÉFONO</Text>
                  <Text style={[corp.th, { flex: 1.3, color: ui.tablaCabeceraTexto }]}>CORREO</Text>
                  <Text style={[corp.th, { width: 128, color: ui.tablaCabeceraTexto }]}>LOTE</Text>
                  <Text style={[corp.th, { width: 108, color: ui.tablaCabeceraTexto }]}>ESTADO</Text>
                  <Text style={[corp.th, { width: 56, textAlign: 'center', color: ui.tablaCabeceraTexto }]}>⋯</Text>
                </View>
                <ScrollView style={[corp.rowsScroll, { maxHeight: 61 * 4 }]} nestedScrollEnabled showsVerticalScrollIndicator={clientesFiltrados.length > 4}>
                  {clientesFiltrados.map((cliente, idx) => {
                    const nombre = cliente.nombre || cliente.name || 'Sin nombre';
                    const selected = selectedCliente?.id === cliente.id;
                    const estado = getStatusColor(cliente.estado);
                    return (
                      <TouchableOpacity
                        key={String(cliente.id || idx)}
                        style={[
                          corp.dataRow,
                          {
                            borderBottomColor: ui.borde,
                            backgroundColor: selected
                              ? ui.primarioSuave
                              : (cliente.estado || '').trim().toLowerCase() === 'interesado'
                              ? (ui.isDark ? 'rgba(250, 204, 21, 0.24)' : '#FEF08A')
                              : idx % 2 === 1
                              ? (ui.isDark ? ui.superficieElevada : '#FAFBFD')
                              : ui.superficie,
                          },
                          (cliente.estado || '').trim().toLowerCase() === 'interesado' && !selected && { borderLeftWidth: 3, borderLeftColor: '#EAB308' },
                          selected && { borderLeftWidth: 3, borderLeftColor: ui.primario }
                        ]}
                        onPress={() => setSelectedCliente(cliente)}
                      >
                        <Text style={[corp.td, { width: 56, color: ui.texto }]}>{idx + 1}</Text>
                        <View style={[corp.cell, { width: 120, flexDirection: 'row' }]}>
                          <Text style={[corp.td, { color: ui.texto }]} numberOfLines={1}>{cliente.dni || '—'}</Text>
                          {!!cliente.dni && (
                            <TouchableOpacity style={corp.copyIcon} onPress={(e: any) => {
                              e?.stopPropagation?.(); void handleCopiarTexto(cliente.dni!, `dni_${cliente.id}`);
                            }} accessibilityLabel="Copiar DNI">
                              {copiedKey === `dni_${cliente.id}` ? <Check size={12} color={ui.exito} /> : <Copy size={12} color={ui.textoSuave} />}
                            </TouchableOpacity>
                          )}
                        </View>
                        <View style={[corp.cell, { flex: 1.6, minWidth: 0 }]}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', minWidth: 0 }}>
                            <Text style={[corp.clientName, { color: ui.texto, flexShrink: 1 }]} numberOfLines={1}>{nombre}</Text>
                            {nombre !== 'Sin nombre' && <TouchableOpacity
                              style={corp.copyIcon}
                              onPress={(e: any) => { e?.stopPropagation?.(); void handleCopiarTexto(nombre, `nombre_${cliente.id}`); }}
                              accessibilityLabel="Copiar nombre"
                            >
                              {copiedKey === `nombre_${cliente.id}` ? <Check size={12} color={ui.exito} /> : <Copy size={12} color={ui.textoSuave} />}
                            </TouchableOpacity>}
                          </View>
                          <Text style={[corp.clientMeta, { color: ui.textoSuave }]} numberOfLines={1}>{cliente.empresaNombre || cliente.empresa || `ID: ${cliente.id}`}</Text>
                        </View>
                        <Text style={[corp.td, { width: 125, color: ui.texto }]} numberOfLines={1}>{cliente.telefono || cliente.phone || '—'}</Text>
                        <Text style={[corp.td, { flex: 1.3, color: ui.texto }]} numberOfLines={1}>{cliente.correo || cliente.email || '—'}</Text>
                        <View style={[corp.cell, { width: 128 }]}>
                          <Text style={[corp.td, { color: ui.texto }]} numberOfLines={1}>{cliente.loteInteresado ? `Lote ${cliente.loteInteresado}` : '—'}</Text>
                          <Text style={[corp.clientMeta, { color: ui.textoSuave }]} numberOfLines={1}>{cliente.proyectoInteresadoTitulo || '—'}</Text>
                        </View>
                        <View style={[corp.cell, { width: 108 }]}>
                          <View style={[corp.statePill, { backgroundColor: estado.bg, borderColor: estado.border }]}>
                            <Text style={[corp.stateText, { color: estado.text }]} numberOfLines={1}>{cliente.estado || 'Nuevo'}</Text>
                          </View>
                        </View>
                        <TouchableOpacity style={corp.moreButton}
                          onPress={(e: any) => { e?.stopPropagation?.(); setSelectedCliente(cliente); setClienteOpciones(cliente); }}
                          accessibilityLabel={`Acciones de ${nombre}`}>
                          <MoreHorizontal size={20} color={ui.primario} />
                        </TouchableOpacity>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </View>
            </ScrollView>
          )}
          <View style={[corp.listFooter, { borderTopColor: ui.borde }]}>
            <Text style={[corp.footerText, { color: ui.textoSuave }]} numberOfLines={1}>
              {selectedCliente ? `Seleccionado: ${selectedCliente.nombre || selectedCliente.name || 'Cliente'}` : 'Selecciona un cliente para editarlo'}
            </Text>
            <Text style={[corp.footerText, { color: ui.textoSuave }]}>{clientesFiltrados.length} registros</Text>
          </View>
        </View>
      </View>

      {/* Acciones ya existentes, agrupadas en un modal para móvil y escritorio con tema semántico. */}
      <AppModal legacyContent
        visible={!!clienteOpciones}
        transparent
        animationType="fade"
        onRequestClose={() => setClienteOpciones(null)}
      >
        <View style={corp.overlay}>
          <View style={[corp.dialog, { backgroundColor: ui.superficie, borderColor: ui.borde }]}>
            <View style={[corp.dialogHeading, { borderBottomColor: ui.borde }]}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={[corp.dialogTitle, { color: ui.texto }]} numberOfLines={2}>
                  {clienteOpciones?.nombre || clienteOpciones?.name || 'Cliente'}
                </Text>
                <Text style={[corp.dialogSubtitle, { color: ui.textoSuave }]}>Datos y acciones del registro</Text>
              </View>
              <TouchableOpacity
                style={[corp.dialogClose, { backgroundColor: ui.fondo }]}
                onPress={() => setClienteOpciones(null)}
                accessibilityLabel="Cerrar"
              >
                <X size={19} color={ui.textoSuave} />
              </TouchableOpacity>
            </View>
            {clienteOpciones && (
              <ScrollView style={corp.dialogBody} nestedScrollEnabled>
                {[
                  ['DNI', clienteOpciones.dni || '—'],
                  ['Teléfono', clienteOpciones.telefono || clienteOpciones.phone || '—'],
                  ['Correo', clienteOpciones.correo || clienteOpciones.email || '—'],
                  ['Dirección', clienteOpciones.direccion || clienteOpciones.address || '—'],
                  ['Proyecto', clienteOpciones.proyectoInteresadoTitulo || '—'],
                  ['Lote', clienteOpciones.loteInteresado || '—'],
                  ['Estado', clienteOpciones.estado || '—'],
                ].map(([label, value]) => (
                  <View key={label} style={[corp.detailRow, { borderBottomColor: ui.borde }]}>
                    <Text style={[corp.detailLabel, { color: ui.textoSuave }]}>{label}</Text>
                    <Text style={[corp.detailValue, { color: ui.texto }]} numberOfLines={2} selectable>{value}</Text>
                  </View>
                ))}
                <View style={corp.dialogActions}>
                  <TouchableOpacity style={[corp.dialogAction, { backgroundColor: ui.fondo }]} onPress={() => {
                    void handleCopiarTexto(clienteOpciones.nombre || clienteOpciones.name || '', `nombre_${clienteOpciones.id}`);
                  }}>
                    {copiedKey === `nombre_${clienteOpciones.id}` ? <Check size={17} color={ui.exito} /> : <Copy size={17} color={ui.primario} />}
                    <Text style={[corp.dialogActionText, { color: ui.texto }]}>Copiar nombre</Text>
                  </TouchableOpacity>
                  {!!clienteOpciones.dni && (
                    <TouchableOpacity style={[corp.dialogAction, { backgroundColor: ui.fondo }]} onPress={() => {
                      void handleCopiarTexto(clienteOpciones.dni!, `dni_${clienteOpciones.id}`);
                    }}>
                      {copiedKey === `dni_${clienteOpciones.id}` ? <Check size={17} color={ui.exito} /> : <Copy size={17} color={ui.primario} />}
                      <Text style={[corp.dialogActionText, { color: ui.texto }]}>Copiar DNI</Text>
                    </TouchableOpacity>
                  )}
                  <TouchableOpacity style={[corp.dialogAction, { backgroundColor: ui.fondo }]} onPress={() => {
                    const c = clienteOpciones;
                    setClienteOpciones(null);
                    handleOpenEditModal(c);
                  }}>
                    <Edit3 size={17} color={ui.primario} />
                    <Text style={[corp.dialogActionText, { color: ui.texto }]}>Modificar cliente</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={[corp.dialogAction, { backgroundColor: ui.fondo }]} onPress={() => {
                    const c = clienteOpciones;
                    setClienteOpciones(null);
                    void handleToggleClienteActivo(c);
                  }}>
                    <Power size={17} color={ui.primario} />
                    <Text style={[corp.dialogActionText, { color: ui.texto }]}>
                      {clienteOpciones.estado?.toLowerCase() === 'inactivo' ? 'Activar cliente' : 'Desactivar cliente'}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={[corp.dialogAction, { backgroundColor: ui.fondo }]} onPress={() => {
                    const c = clienteOpciones;
                    setClienteOpciones(null);
                    handleDeleteCliente(c);
                  }}>
                    <Trash2 size={17} color={ui.error} />
                    <Text style={[corp.dialogActionText, { color: ui.error }]}>Eliminar cliente</Text>
                  </TouchableOpacity>
                </View>
              </ScrollView>
            )}
          </View>
        </View>
      </AppModal>

      {/* ========================================================================= */}
      {/* MODAL 1: REGISTRO DE NUEVO CLIENTE (SOLICITADO EN UN MODAL)               */}
      {/* ========================================================================= */}
      <AppModal legacyContent
        visible={newModalVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => !isSaving && setNewModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContainer, { backgroundColor: ui.superficie, borderColor: ui.borde }]}>
            {/* Modal Header */}
            <View style={[styles.modalHeader, { backgroundColor: ui.superficie, borderBottomColor: ui.borde }]}>
              <View style={[styles.modalHeaderTitleWrap, { minWidth: 0 }]}>
                <View style={[styles.modalHeaderIcon, { backgroundColor: ui.primarioSuave }]}>
                  <UserPlus size={22} color={ui.primario} />
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={[styles.modalTitle, isPhone && corp.modalTitlePhone, { color: ui.texto }]} numberOfLines={2}>
                    {t('registroCliente.modalNewTitle', 'Registro de Nuevo Cliente')}
                  </Text>
                  <Text style={[styles.modalSubtitle, isPhone && corp.modalSubtitlePhone, { color: ui.textoSuave }]} numberOfLines={2}>
                    Ingrese los datos para dar de alta al prospecto en la base de datos
                  </Text>
                </View>
              </View>
              <TouchableOpacity
                style={[styles.modalCloseBtn, { backgroundColor: ui.fondo }]}
                onPress={() => !isSaving && setNewModalVisible(false)}
                disabled={isSaving}
                accessibilityLabel="Cerrar ventana"
              >
                <X size={20} color={ui.textoSuave} />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody} showsVerticalScrollIndicator={false}>
              {/* Fila 1: DNI / Documento + Nombres y Apellidos */}
              <View style={[styles.modalFormRow, isPhone && corp.formRowMobile]}>
                <View style={[styles.modalFormGroup, isPhone ? corp.fullFormCol : { flex: 1, marginRight: 8 }]}>
                  <Text style={[styles.modalLabel, { color: ui.textoSuave }]}>DNI / Documento</Text>
                  <TextInput
                    style={[styles.modalInput, { backgroundColor: ui.campoFondo, borderColor: ui.campoBorde, color: ui.texto }]}
                    placeholder="Ej: 47856932 (8 dígitos)"
                    placeholderTextColor={ui.campoPlaceholder}
                    value={newDni}
                    onChangeText={(val) => {
                      const numeric = val.replace(/\D/g, '').slice(0, 8);
                      setNewDni(numeric);
                      if (numeric.length === 8) {
                        verificarDniExistente(numeric);
                      }
                    }}
                    onBlur={() => {
                      if (newDni.trim().length === 8) {
                        verificarDniExistente(newDni);
                      }
                    }}
                    keyboardType="numeric"
                    maxLength={8}
                  />
                </View>

                <View style={[styles.modalFormGroup, isPhone ? corp.fullFormCol : { flex: 1.8, marginLeft: 8 }]}>
                  <Text style={[styles.modalLabel, { color: ui.textoSuave }]}>Nombres y Apellidos *</Text>
                  <TextInput
                    style={[styles.modalInput, { backgroundColor: ui.campoFondo, borderColor: ui.campoBorde, color: ui.texto }]}
                    placeholder="Ej: Juan Pérez Morales"
                    placeholderTextColor={ui.campoPlaceholder}
                    value={newName}
                    onChangeText={(val) => setNewName(val.replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑüÜ\s'-]/g, ''))}
                    autoCapitalize="words"
                  />
                </View>
              </View>

              {/* Fila 2: Teléfono Móvil + Correo Electrónico */}
              <View style={[styles.modalFormRow, isPhone && corp.formRowMobile]}>
                <View style={[styles.modalFormGroup, isPhone ? corp.fullFormCol : { flex: 1, marginRight: 8 }]}>
                  <Text style={[styles.modalLabel, { color: ui.textoSuave }]}>Teléfono Móvil *</Text>
                  <TextInput
                    style={[styles.modalInput, { backgroundColor: ui.campoFondo, borderColor: ui.campoBorde, color: ui.texto }]}
                    placeholder="Ej: 987654321 (9 dígitos)"
                    placeholderTextColor={ui.campoPlaceholder}
                    value={newPhone}
                    onChangeText={(val) => setNewPhone(val.replace(/\D/g, '').slice(0, 9))}
                    keyboardType="phone-pad"
                    maxLength={9}
                  />
                </View>

                <View style={[styles.modalFormGroup, isPhone ? corp.fullFormCol : { flex: 1, marginLeft: 8 }]}>
                  <Text style={[styles.modalLabel, { color: ui.textoSuave }]}>Correo Electrónico</Text>
                  <TextInput
                    style={[styles.modalInput, { backgroundColor: ui.campoFondo, borderColor: ui.campoBorde, color: ui.texto }]}
                    placeholder="Ej: juan.perez@gmail.com"
                    placeholderTextColor={ui.campoPlaceholder}
                    value={newEmail}
                    onChangeText={(val) => setNewEmail(val.trim().toLowerCase())}
                    keyboardType="email-address"
                    autoCapitalize="none"
                  />
                </View>
              </View>

              {/* Dirección Domiciliaria */}
              <View style={styles.modalFormGroup}>
                <Text style={[styles.modalLabel, { color: ui.textoSuave }]}>Dirección Domiciliaria</Text>
                <TextInput
                  style={[styles.modalInput, { backgroundColor: ui.campoFondo, borderColor: ui.campoBorde, color: ui.texto }]}
                  placeholder="Ej: Av. Larco 123, Miraflores, Lima"
                  placeholderTextColor={ui.campoPlaceholder}
                  value={newAddress}
                  onChangeText={setNewAddress}
                />
              </View>

              {/* Proyecto Interesado */}
              {proyectos.length > 0 && (
                <View style={styles.modalFormGroup}>
                  <Text style={[styles.modalLabel, { color: ui.textoSuave }]}>Proyecto de Interés</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 4 }}>
                    {proyectos.map((proy) => {
                      const isSel = newProjectId === proy.id;
                      return (
                        <TouchableOpacity
                          key={proy.id}
                          style={[
                            styles.modalPill,
                            isSel
                              ? { borderColor: ui.primario, backgroundColor: ui.primarioSuave }
                              : { borderColor: ui.borde, backgroundColor: ui.fondo }
                          ]}
                          onPress={() => setNewProjectId(proy.id)}
                        >
                          <Text style={[styles.modalPillText, { color: isSel ? ui.primario : ui.texto }]}>
                            {proy.titulo || proy.title || proy.id}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                </View>
              )}

              {/* Empresa Asociada */}
              {empresas.length > 0 && (
                <View style={styles.modalFormGroup}>
                  <Text style={[styles.modalLabel, { color: ui.textoSuave }]}>Empresa Asociada</Text>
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

              {/* Estado Inicial */}
              <View style={styles.modalFormGroup}>
                <View style={[{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }, isPhone && { flexWrap: 'wrap', gap: 6 }]}>
                  <Text style={[styles.modalLabel, { marginBottom: 0, color: ui.textoSuave }]}>Estado del Cliente</Text>

                  {/* Botón de encendido / apagado inline */}
                  <View style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 6,
                    backgroundColor: newActivo ? ui.exitoSuave : ui.errorSuave,
                    paddingHorizontal: 10,
                    paddingVertical: 4,
                    borderRadius: 20,
                    borderWidth: 1,
                    borderColor: newActivo ? ui.exito : ui.error
                  }}>
                    <Power size={13} color={newActivo ? ui.exito : ui.error} />
                    <Text style={{ fontSize: 11, fontWeight: '800', color: newActivo ? ui.exito : ui.error }}>
                      {newActivo ? 'ACTIVADO' : 'DESACTIVADO'}
                    </Text>
                    <Switch
                      value={newActivo}
                      onValueChange={(val) => {
                        setNewActivo(val);
                        if (!val) {
                          setNewEstado('Inactivo');
                        } else if (newEstado.toLowerCase() === 'inactivo') {
                          setNewEstado('Interesado');
                        }
                      }}
                      trackColor={{ false: ui.borde, true: ui.exito }}
                      thumbColor={newActivo ? ui.textoSobrePrimario : ui.textoSuave}
                    />
                  </View>
                </View>

                <View style={styles.pillsRow}>
                  {['Interesado', 'Nuevo', 'Activo', 'Por Firmar', 'Inactivo'].map((est) => {
                    const isSel = newEstado.toLowerCase() === est.toLowerCase();
                    const isInactivo = est.toLowerCase() === 'inactivo';
                    return (
                      <TouchableOpacity
                        key={est}
                        style={[
                          styles.modalPill,
                          isSel
                            ? (isInactivo
                                ? { borderColor: ui.error, backgroundColor: ui.errorSuave }
                                : { borderColor: ui.primario, backgroundColor: ui.primarioSuave })
                            : { borderColor: ui.borde, backgroundColor: ui.fondo }
                        ]}
                        onPress={() => {
                          setNewEstado(est);
                          setNewActivo(est.toLowerCase() !== 'inactivo');
                        }}
                      >
                        <Text
                          style={[
                            styles.modalPillText,
                            { color: isSel ? (isInactivo ? ui.error : ui.primario) : ui.texto, fontWeight: isSel ? '700' : '500' }
                          ]}
                        >
                          {est}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

            </ScrollView>

            {/* Modal Footer */}
            <View style={[styles.modalFooter, isPhone && corp.modalFooterPhone, { backgroundColor: ui.superficie, borderTopColor: ui.borde }]}>
              <TouchableOpacity
                style={[styles.modalSubmitBtn, { backgroundColor: ui.primario }, isSaving && { opacity: 0.75 }]}
                onPress={handleSaveNuevo}
                disabled={isSaving}
              >
                {isSaving ? (
                  <ActivityIndicator color={ui.textoSobrePrimario} size="small" />
                ) : (
                  <>
                    <Save size={18} color={ui.textoSobrePrimario} />
                    <Text style={[styles.modalSubmitBtnText, { color: ui.textoSobrePrimario }]}>Guardar Cliente</Text>
                  </>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.modalCancelBtn, { backgroundColor: ui.superficie, borderColor: ui.borde }]}
                onPress={() => setNewModalVisible(false)}
                disabled={isSaving}
              >
                <DoorOpen size={16} color={ui.textoSuave} />
                <Text style={[styles.modalCancelBtnText, { color: ui.texto }]}>Cancelar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </AppModal>

      {/* ========================================================================= */}
      {/* MODAL 2: ACTUALIZACIÓN DE DATOS PERSONALES DEL CLIENTE (SOLICITADO)       */}
      {/* ========================================================================= */}
      <AppModal legacyContent
        visible={editModalVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => !isUpdating && setEditModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContainer, { backgroundColor: ui.superficie, borderColor: ui.borde }]}>
            {/* Modal Header */}
            <View style={[styles.modalHeader, { backgroundColor: ui.superficie, borderBottomColor: ui.borde }]}>
              <View style={[styles.modalHeaderTitleWrap, { minWidth: 0 }]}>
                <View style={[styles.modalHeaderIcon, { backgroundColor: ui.primarioSuave }]}>
                  <Edit3 size={22} color={ui.primario} />
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={[styles.modalTitle, isPhone && corp.modalTitlePhone, { color: ui.texto }]} numberOfLines={2}>
                    {t('registroCliente.modalUpdateTitle', 'Actualizar Datos Personales')}
                  </Text>
                  <Text style={[styles.modalSubtitle, isPhone && corp.modalSubtitlePhone, { color: ui.textoSuave }]} numberOfLines={2}>
                    Editando información del cliente registrado (ID: {editId})
                  </Text>
                </View>
              </View>
              <TouchableOpacity
                style={[styles.modalCloseBtn, { backgroundColor: ui.fondo }]}
                onPress={() => !isUpdating && setEditModalVisible(false)}
                disabled={isUpdating}
                accessibilityLabel="Cerrar ventana"
              >
                <X size={20} color={ui.textoSuave} />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody} showsVerticalScrollIndicator={false}>
              {/* Fila 1: DNI / Documento + Nombres y Apellidos */}
              <View style={[styles.modalFormRow, isPhone && corp.formRowMobile]}>
                <View style={[styles.modalFormGroup, isPhone ? corp.fullFormCol : { flex: 1, marginRight: 8 }]}>
                  <Text style={[styles.modalLabel, { color: ui.textoSuave }]}>DNI / Documento</Text>
                  <TextInput
                    style={[styles.modalInput, { backgroundColor: ui.campoFondo, borderColor: ui.campoBorde, color: ui.texto }]}
                    placeholder="Ej: 47856932 (8 dígitos)"
                    placeholderTextColor={ui.campoPlaceholder}
                    value={editDni}
                    onChangeText={(val) => setEditDni(val.replace(/\D/g, '').slice(0, 8))}
                    keyboardType="numeric"
                    maxLength={8}
                  />
                </View>

                <View style={[styles.modalFormGroup, isPhone ? corp.fullFormCol : { flex: 1.8, marginLeft: 8 }]}>
                  <Text style={[styles.modalLabel, { color: ui.textoSuave }]}>Nombres y Apellidos *</Text>
                  <TextInput
                    style={[styles.modalInput, { backgroundColor: ui.campoFondo, borderColor: ui.campoBorde, color: ui.texto }]}
                    placeholder="Ej: Juan Pérez Morales"
                    placeholderTextColor={ui.campoPlaceholder}
                    value={editName}
                    onChangeText={(val) => setEditName(val.replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑüÜ\s'-]/g, ''))}
                    autoCapitalize="words"
                  />
                </View>
              </View>

              {/* Fila 2: Teléfono Móvil + Correo Electrónico */}
              <View style={[styles.modalFormRow, isPhone && corp.formRowMobile]}>
                <View style={[styles.modalFormGroup, isPhone ? corp.fullFormCol : { flex: 1, marginRight: 8 }]}>
                  <Text style={[styles.modalLabel, { color: ui.textoSuave }]}>Teléfono Móvil *</Text>
                  <TextInput
                    style={[styles.modalInput, { backgroundColor: ui.campoFondo, borderColor: ui.campoBorde, color: ui.texto }]}
                    placeholder="Ej: 987654321 (9 dígitos)"
                    placeholderTextColor={ui.campoPlaceholder}
                    value={editPhone}
                    onChangeText={(val) => setEditPhone(val.replace(/\D/g, '').slice(0, 9))}
                    keyboardType="phone-pad"
                    maxLength={9}
                  />
                </View>

                <View style={[styles.modalFormGroup, isPhone ? corp.fullFormCol : { flex: 1, marginLeft: 8 }]}>
                  <Text style={[styles.modalLabel, { color: ui.textoSuave }]}>Correo Electrónico</Text>
                  <TextInput
                    style={[styles.modalInput, { backgroundColor: ui.campoFondo, borderColor: ui.campoBorde, color: ui.texto }]}
                    placeholder="Ej: juan.perez@gmail.com"
                    placeholderTextColor={ui.campoPlaceholder}
                    value={editEmail}
                    onChangeText={(val) => setEditEmail(val.trim().toLowerCase())}
                    keyboardType="email-address"
                    autoCapitalize="none"
                  />
                </View>
              </View>

              {/* Dirección Domiciliaria */}
              <View style={styles.modalFormGroup}>
                <Text style={[styles.modalLabel, { color: ui.textoSuave }]}>Dirección Domiciliaria</Text>
                <TextInput
                  style={[styles.modalInput, { backgroundColor: ui.campoFondo, borderColor: ui.campoBorde, color: ui.texto }]}
                  placeholder="Ej: Av. Larco 123, Miraflores, Lima"
                  placeholderTextColor={ui.campoPlaceholder}
                  value={editAddress}
                  onChangeText={setEditAddress}
                />
              </View>

              {/* Proyecto Interesado */}
              {proyectos.length > 0 && (
                <View style={styles.modalFormGroup}>
                  <Text style={[styles.modalLabel, { color: ui.textoSuave }]}>Proyecto de Interés</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 4 }}>
                    {proyectos.map((proy) => {
                      const isSel = editProjectId === proy.id;
                      return (
                        <TouchableOpacity
                          key={proy.id}
                          style={[
                            styles.modalPill,
                            isSel
                              ? { borderColor: ui.primario, backgroundColor: ui.primarioSuave }
                              : { borderColor: ui.borde, backgroundColor: ui.fondo }
                          ]}
                          onPress={() => setEditProjectId(proy.id)}
                        >
                          <Text style={[styles.modalPillText, { color: isSel ? ui.primario : ui.texto }]}>
                            {proy.titulo || proy.title || proy.id}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                </View>
              )}

              {/* Empresa Asociada */}
              {empresas.length > 0 && (
                <View style={styles.modalFormGroup}>
                  <Text style={[styles.modalLabel, { color: ui.textoSuave }]}>Empresa Asociada</Text>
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

              {/* Estado */}
              <View style={styles.modalFormGroup}>
                <View style={[{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }, isPhone && { flexWrap: 'wrap', gap: 6 }]}>
                  <Text style={[styles.modalLabel, { marginBottom: 0, color: ui.textoSuave }]}>Estado del Cliente</Text>

                  {/* Botón de encendido / apagado inline */}
                  <View style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 6,
                    backgroundColor: editActivo ? ui.exitoSuave : ui.errorSuave,
                    paddingHorizontal: 10,
                    paddingVertical: 4,
                    borderRadius: 20,
                    borderWidth: 1,
                    borderColor: editActivo ? ui.exito : ui.error
                  }}>
                    <Power size={13} color={editActivo ? ui.exito : ui.error} />
                    <Text style={{ fontSize: 11, fontWeight: '800', color: editActivo ? ui.exito : ui.error }}>
                      {editActivo ? 'ACTIVADO' : 'DESACTIVADO'}
                    </Text>
                    <Switch
                      value={editActivo}
                      onValueChange={(val) => {
                        setEditActivo(val);
                        if (!val) {
                          setEditEstado('Inactivo');
                        } else if (editEstado.toLowerCase() === 'inactivo') {
                          setEditEstado('Activo');
                        }
                      }}
                      trackColor={{ false: ui.borde, true: ui.exito }}
                      thumbColor={editActivo ? ui.textoSobrePrimario : ui.textoSuave}
                    />
                  </View>
                </View>

                <View style={styles.pillsRow}>
                  {['Interesado', 'Nuevo', 'Activo', 'Por Firmar', 'Inactivo'].map((est) => {
                    const isSel = editEstado.toLowerCase() === est.toLowerCase();
                    const isInactivo = est.toLowerCase() === 'inactivo';
                    return (
                      <TouchableOpacity
                        key={est}
                        style={[
                          styles.modalPill,
                          isSel
                            ? (isInactivo
                                ? { borderColor: ui.error, backgroundColor: ui.errorSuave }
                                : { borderColor: ui.primario, backgroundColor: ui.primarioSuave })
                            : { borderColor: ui.borde, backgroundColor: ui.fondo }
                        ]}
                        onPress={() => {
                          setEditEstado(est);
                          setEditActivo(est.toLowerCase() !== 'inactivo');
                        }}
                      >
                        <Text
                          style={[
                            styles.modalPillText,
                            { color: isSel ? (isInactivo ? ui.error : ui.primario) : ui.texto, fontWeight: isSel ? '700' : '500' }
                          ]}
                        >
                          {est}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

            </ScrollView>

            {/* Modal Footer */}
            <View style={[styles.modalFooter, isPhone && corp.modalFooterPhone, { backgroundColor: ui.superficie, borderTopColor: ui.borde }]}>
              <TouchableOpacity
                style={[styles.modalSubmitBtn, { backgroundColor: ui.primario }, isUpdating && { opacity: 0.75 }]}
                onPress={handleUpdateCliente}
                disabled={isUpdating}
              >
                {isUpdating ? (
                  <ActivityIndicator color={ui.textoSobrePrimario} size="small" />
                ) : (
                  <>
                    <Check size={18} color={ui.textoSobrePrimario} />
                    <Text style={[styles.modalSubmitBtnText, { color: ui.textoSobrePrimario }]}>Actualizar Datos</Text>
                  </>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.modalCancelBtn, { backgroundColor: ui.superficie, borderColor: ui.borde }]}
                onPress={() => setEditModalVisible(false)}
                disabled={isUpdating}
              >
                <DoorOpen size={16} color={ui.textoSuave} />
                <Text style={[styles.modalCancelBtnText, { color: ui.texto }]}>Cancelar</Text>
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
  topHeader: {
    backgroundColor: Colors.background,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    paddingHorizontal: 20,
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
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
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
    marginLeft: 4,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: Colors.text,
    letterSpacing: -0.3,
  },
  headerSubtitle: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  btnSecondary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 6,
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  btnSecondaryText: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.text,
  },
  btnAccent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 6,
    backgroundColor: Colors.accentMuted,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  btnAccentText: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.primary,
  },
  btnPrimary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 6,
    backgroundColor: Colors.primary,
  },
  btnPrimaryText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  btnPrimaryEmpty: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 6,
    backgroundColor: Colors.primary,
    marginTop: 16,
  },
  scrollBody: {
    flex: 1,
  },
  scrollBodyContent: {
    padding: 20,
    paddingBottom: 40,
  },
  kpiRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
    marginBottom: 20,
  },
  kpiCard: {
    flex: 1,
    minWidth: 160,
    backgroundColor: Colors.background,
    borderRadius: 6,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  kpiIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 6,
    justifyContent: 'center',
    alignItems: 'center',
  },
  kpiInfo: {
    flex: 1,
  },
  kpiValue: {
    fontSize: 20,
    fontWeight: '700',
    color: Colors.text,
  },
  kpiLabel: {
    fontSize: 12,
    fontWeight: '500',
    color: Colors.textSecondary,
    marginTop: 2,
  },
  filterSection: {
    backgroundColor: Colors.background,
    borderRadius: 6,
    padding: 14,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: 12,
  },
  searchBox: {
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
    fontSize: 13,
    color: Colors.text,
    outlineWidth: 0,
  },
  statusChipsScroll: {
    flexDirection: 'row',
  },
  statusChip: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 6,
    backgroundColor: Colors.surface,
    marginRight: 8,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  statusChipActive: {
    backgroundColor: Colors.accentMuted,
    borderColor: Colors.primary,
  },
  statusChipText: {
    fontSize: 12,
    fontWeight: '500',
    color: Colors.textSecondary,
  },
  statusChipTextActive: {
    color: Colors.primary,
    fontWeight: '600',
  },
  tableCard: {
    backgroundColor: Colors.background,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
  },
  tableCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    backgroundColor: Colors.surface,
    flexWrap: 'wrap',
    gap: 10,
  },
  tableHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  tableCardTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.text,
  },
  countBadge: {
    backgroundColor: Colors.accentMuted,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 4,
  },
  countBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.primary,
  },
  selectedBanner: {
    backgroundColor: Colors.accentMuted,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  selectedBannerText: {
    fontSize: 11,
    color: Colors.primary,
  },
  loadingContainer: {
    padding: 48,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  loadingText: {
    fontSize: 13,
    color: Colors.textSecondary,
    fontWeight: '600',
  },
  emptyContainer: {
    padding: 48,
    alignItems: 'center',
    justifyContent: 'center',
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
    marginTop: 4,
    textAlign: 'center',
  },
  tableHeadRow: {
    flexDirection: 'row',
    backgroundColor: Colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    paddingVertical: 9,
    paddingHorizontal: 12,
  },
  tableHeadCell: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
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
  tableRowEven: {
    backgroundColor: Colors.surface,
  },
  tableRowSelected: {
    backgroundColor: Colors.accentMuted,
    borderLeftWidth: 3,
    borderLeftColor: Colors.primary,
  },
  tableCell: {
    paddingHorizontal: 6,
    justifyContent: 'center',
  },
  rowNumberText: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  clientAvatar: {
    width: 30,
    height: 30,
    borderRadius: 6,
    backgroundColor: Colors.accentMuted,
    justifyContent: 'center',
    alignItems: 'center',
  },
  clientAvatarText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.primary,
  },
  clientNameText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.text,
  },
  clientIdText: {
    fontSize: 11,
    color: Colors.textSecondary,
    marginTop: 1,
  },
  cellText: {
    fontSize: 12,
    color: Colors.text,
  },
  cellTextBold: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.text,
  },
  cellTextSmall: {
    fontSize: 11,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
    borderWidth: 1,
  },
  statusBadgeText: {
    fontSize: 10,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  rowActionBtnUpdate: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
    backgroundColor: '#0284C7',
  },
  rowActionBtnUpdateText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  rowActionBtnDelete: {
    padding: 5,
    borderRadius: 6,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    justifyContent: 'center',
    alignItems: 'center',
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

  /* ESTILOS DE MODALES */
  modalOverlay: {
    flex: 1,
    backgroundColor: Colors.overlay,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  modalContainer: {
    width: '100%',
    maxWidth: 620,
    maxHeight: '90%',
    backgroundColor: Colors.background,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
    display: 'flex',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    backgroundColor: Colors.background,
  },
  modalHeaderTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  modalHeaderIcon: {
    width: 36,
    height: 36,
    borderRadius: 6,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.text,
  },
  modalSubtitle: {
    fontSize: 11,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  modalCloseBtn: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 6,
    borderRadius: 6,
    backgroundColor: Colors.surface,
  },
  modalBody: {
    padding: 18,
    maxHeight: 520,
  },
  modalFormGroup: {
    marginBottom: 12,
  },
  modalFormRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  modalLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.textSecondary,
    marginBottom: 5,
    textTransform: 'uppercase',
    letterSpacing: 0.2,
  },
  modalInput: {
    minHeight: 44,
    borderRadius: 6,
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: 11,
    fontSize: 13,
    color: Colors.text,
    outlineWidth: 0,
  },
  pillsRow: {
    flexDirection: 'row',
    gap: 6,
    flexWrap: 'wrap',
  },
  modalPill: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    minHeight: 40,
    justifyContent: 'center',
    borderRadius: 6,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  modalPillActive: {
    backgroundColor: Colors.accentMuted,
    borderColor: Colors.primary,
  },
  modalPillText: {
    fontSize: 12,
    fontWeight: '500',
    color: Colors.textSecondary,
  },
  modalPillTextActive: {
    color: Colors.primary,
    fontWeight: '600',
  },
  modalPillInactive: {
    backgroundColor: '#FEF2F2',
    borderColor: '#DC2626',
  },
  modalPillTextInactive: {
    color: '#DC2626',
    fontWeight: '700',
  },
  modalFooter: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: 10,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    backgroundColor: Colors.background,
  },
  modalCancelBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 6,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  modalCancelBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  modalSubmitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 6,
    backgroundColor: Colors.primary,
  },
  modalSubmitBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#FFFFFF',
  },
});


// Estilos de la pantalla fija: no se modifican los servicios, rutas ni los formularios.
const corpColors = { blue: '#285B8D', dark: '#182C40', border: '#DEE5ED', muted: '#64748B' };
const corp = StyleSheet.create({
  page: { flex: 1, minHeight: 0, backgroundColor: '#F4F6F9', overflow: 'hidden' },
  header: { backgroundColor: '#FFFFFF', borderBottomWidth: 1, borderBottomColor: '#DEE5ED', paddingVertical: 11, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  headerPhone: { paddingVertical: 7, paddingHorizontal: 10, gap: 5, flexDirection: 'column', alignItems: 'stretch' },
  headerMain: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 10 },
  headingGroup: { flex: 1, minWidth: 0 },
  pageTitle: { fontSize: 19, fontWeight: '700', color: '#172C41', letterSpacing: -0.3 },
  pageTitlePhone: { fontSize: 15 },
  pageSubtitle: { fontSize: 11.5, marginTop: 2, color: '#718096' },
  actions: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  actionsPhone: { gap: 6, justifyContent: 'flex-end', width: '100%' },
  smallButton: { height: 36, paddingHorizontal: 11, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 6, borderWidth: 1, borderColor: '#DDE5EF', backgroundColor: '#FFFFFF', borderRadius: 7 },
  smallButtonPhone: { minHeight: 44, height: 44 },
  iconOnly: { width: 44, height: 44, paddingHorizontal: 0 },
  smallButtonText: { fontSize: 12, fontWeight: '600', color: '#285B8D' },
  disabledButton: { opacity: 0.45 },
  mainButton: { minHeight: 36, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: '#285B8D', borderRadius: 7 },
  mainButtonPhone: { minHeight: 44, paddingHorizontal: 12 },
  mainButtonText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  body: { flex: 1, minHeight: 0, paddingHorizontal: 18, paddingTop: 12, paddingBottom: 12, gap: 10 },
  bodyPhone: { paddingHorizontal: 10, paddingTop: 8, paddingBottom: 8, gap: 7 },
  bodyShort: { gap: 6, paddingTop: 5, paddingBottom: 5 },
  metrics: { flexDirection: 'row', gap: 9 },
  metricsPhone: { flexWrap: 'wrap', gap: 6 },
  metric: { flex: 1, minWidth: 0, backgroundColor: '#FFFFFF', paddingVertical: 10, paddingHorizontal: 14, borderRadius: 8, borderWidth: 1, borderColor: '#DEE5ED', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  metricPhone: { flex: 0, flexBasis: '48%', flexGrow: 1, flexDirection: 'column', alignItems: 'flex-start', gap: 1, paddingVertical: 8, paddingHorizontal: 10 },
  metricShort: { paddingVertical: 5 },
  metricLabel: { fontSize: 10.5, fontWeight: '600', color: '#637388' },
  metricValue: { fontSize: 21, fontWeight: '800', color: '#1F3F5E' },
  metricValuePhone: { fontSize: 17 },
  filters: { flexDirection: 'row', gap: 9, padding: 9, borderRadius: 8, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DEE5ED', alignItems: 'center', minHeight: 55 },
  filtersPhone: { flexDirection: 'column', alignItems: 'stretch', gap: 6, minHeight: 0, padding: 8 },
  searchBox: { flex: 1, minWidth: 140, height: 36, flexDirection: 'row', alignItems: 'center', gap: 7, borderWidth: 1, borderColor: '#DDE5EF', backgroundColor: '#FFFFFF', borderRadius: 6, paddingHorizontal: 9 },
  searchBoxPhone: { flex: 0, width: '100%', minWidth: 0, minHeight: 44, height: 44 },
  searchInput: { flex: 1, minWidth: 0, fontSize: 12.5, color: '#182C40', paddingVertical: 0, outlineWidth: 0 },
  filterScroll: { flexGrow: 0, flexShrink: 1 },
  filterChips: { gap: 5, alignItems: 'center', paddingVertical: 1 },
  filterChip: { backgroundColor: '#F5F7FA', borderRadius: 5, borderWidth: 1, borderColor: '#E2E8F0', paddingHorizontal: 9, paddingVertical: 7, justifyContent: 'center', minHeight: 31 },
  filterChipPhone: { minHeight: 44, paddingHorizontal: 12 },
  filterChipActive: { backgroundColor: '#EAF1F9', borderColor: '#93B0CB' },
  filterChipText: { color: '#5A6B7F', fontSize: 11, fontWeight: '600' },
  filterChipTextActive: { color: '#285B8D', fontWeight: '700' },
  listCard: { flex: 1, minHeight: 0, borderRadius: 9, borderWidth: 1, borderColor: '#DEE5ED', backgroundColor: '#FFFFFF', overflow: 'hidden' },
  listHeader: { minHeight: 46, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingHorizontal: 13, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#DEE5ED' },
  listHeaderTitleGroup: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 8 },
  listTitle: { flexShrink: 1, color: '#1C334A', fontWeight: '700', fontSize: 13.5 },
  count: { color: '#285B8D', fontSize: 11, fontWeight: '700', backgroundColor: '#EAF1F9', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 5, overflow: 'hidden' },
  selectedText: { color: '#718096', maxWidth: '35%', fontSize: 11 },
  tableHorizontal: { flex: 1, minHeight: 0, width: '100%' },
  tableWidth: { flex: 1, minWidth: 950, minHeight: 0 },
  tableHead: { flexDirection: 'row', alignItems: 'center', minHeight: 37, backgroundColor: '#F5F7FA', borderBottomWidth: 1, borderBottomColor: '#DEE5ED', paddingHorizontal: 10 },
  th: { color: '#5D6D7E', fontSize: 10, fontWeight: '700', letterSpacing: 0.3, paddingHorizontal: 5 },
  rowsScroll: { flex: 1, minHeight: 0 },
  dataRow: { flexDirection: 'row', alignItems: 'center', height: 61, paddingHorizontal: 10, borderBottomWidth: 1, borderBottomColor: '#EDF0F4', backgroundColor: '#FFFFFF' },
  alternateRow: { backgroundColor: '#FAFBFD' },
  selectedRow: { backgroundColor: '#F0F5FB', borderLeftWidth: 3, borderLeftColor: '#285B8D' },
  cell: { justifyContent: 'center', paddingHorizontal: 5 },
  td: { fontSize: 12, color: '#394B5E', paddingHorizontal: 5, flexShrink: 1 },
  clientName: { fontSize: 12.8, fontWeight: '700', color: '#1C334A' },
  clientMeta: { fontSize: 10.5, color: '#718096', marginTop: 2 },
  statePill: { borderRadius: 4, borderWidth: 1, paddingHorizontal: 6, paddingVertical: 4, alignSelf: 'flex-start', maxWidth: '100%' },
  stateText: { fontSize: 10, fontWeight: '700' },
  moreButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  copyIcon: { width: 28, height: 28, justifyContent: 'center', alignItems: 'center' },
  clientMobile: { flexDirection: 'row', alignItems: 'center', minHeight: 74, gap: 9, paddingHorizontal: 9, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#EDF0F4' },
  clientMobileDetails: { flex: 1, minWidth: 0 },
  avatar: { width: 34, height: 34, borderRadius: 7, backgroundColor: '#EAF1F9', alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontWeight: '800', color: '#285B8D', fontSize: 11.5 },
  emptyArea: { flex: 1, minHeight: 0, alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 18 },
  emptyTitle: { fontSize: 13.5, color: '#294157', fontWeight: '700' },
  emptyText: { fontSize: 11.5, color: '#728097', textAlign: 'center' },
  listFooter: { minHeight: 29, borderTopWidth: 1, borderTopColor: '#DEE5ED', paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  footerText: { color: '#7A8A9D', fontSize: 10.5, flexShrink: 1 },
  overlay: { flex: 1, backgroundColor: 'rgba(15, 26, 40, 0.48)', justifyContent: 'center', alignItems: 'center', padding: 12 },
  dialog: { width: '100%', maxWidth: 470, maxHeight: '88%', minHeight: 0, backgroundColor: '#FFFFFF', borderRadius: 11, borderWidth: 1, borderColor: '#D9E3ED', overflow: 'hidden' },
  dialogHeading: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 15, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#E2E8F0' },
  dialogTitle: { color: '#182C40', fontSize: 16, fontWeight: '700' },
  dialogSubtitle: { color: '#728097', fontSize: 11, marginTop: 2 },
  dialogClose: { height: 44, width: 44, justifyContent: 'center', alignItems: 'center', borderRadius: 6, backgroundColor: '#F4F6F9' },
  dialogBody: { flexShrink: 1, minHeight: 0 },
  detailRow: { flexDirection: 'row', gap: 10, paddingVertical: 9, paddingHorizontal: 16, borderBottomWidth: 1, borderBottomColor: '#EFF2F5' },
  detailLabel: { width: 74, color: '#718096', fontSize: 11.5 },
  detailValue: { flex: 1, color: '#1F3448', fontSize: 11.5, fontWeight: '600' },
  dialogActions: { padding: 10, gap: 6 },
  dialogAction: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 6, paddingHorizontal: 12, backgroundColor: '#F7F9FC' },
  dialogActionText: { color: '#244766', fontWeight: '600', fontSize: 12.5 },
  formRowMobile: { flexDirection: 'column', alignItems: 'stretch', width: '100%' },
  fullFormCol: { width: '100%', flexGrow: 0, flexShrink: 0, marginLeft: 0, marginRight: 0 },
  modalTitlePhone: { fontSize: 13.5 },
  modalSubtitlePhone: { fontSize: 10.5 },
  modalFooterPhone: { flexWrap: 'wrap', gap: 8, paddingVertical: 9, paddingHorizontal: 10 },
});
