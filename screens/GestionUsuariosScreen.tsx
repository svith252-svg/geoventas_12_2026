import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Pressable,
  TextInput,
  ActivityIndicator,
  Platform,
  DimensionValue,
} from 'react-native';
import { Layout, useResponsive } from '../constants/Layout';
import {
  Search,
  UserPlus,
  Edit2,
  Trash2,
  RefreshCw,
  X,
  User,
  Mail,
  Phone,
  ShieldCheck,
  Lock,
  Eye,
  EyeOff,
  Shield,
  Briefcase,
  DollarSign,
  Crown,
  Building2,
  Check,
  ChevronDown,
  LogOut,
  Monitor,
  Smartphone,
  Tablet,
  Globe,
  Clock,
  Info,
  Laptop,
  AlertCircle,
  Sparkles,
} from 'lucide-react-native';
import { api } from '../services/api';
import { Usuario, Empresa } from '../types';
import { getUserSession } from '../services/sessionStorage';
import { useTheme } from '../services/themeService';
import { useTranslation } from 'react-i18next';
import { FlagIcon } from '../components/FlagIcon';
import { AppModal } from '../components/ui/AppModal';
import CustomModal, { ModalDetailItem } from '../components/CustomModal';

export const PERFILES_DISPONIBLES = [
  { id: 'Owner', label: 'Dueño / Propietario', icon: Crown, color: '#D97706', bg: '#FEF3C7' },
  { id: 'Administrador', label: 'Administrador', icon: Shield, color: '#2563EB', bg: '#EFF6FF' },
  { id: 'Cajero', label: 'Cajero', icon: DollarSign, color: '#059669', bg: '#ECFDF5' },
  { id: 'Vendedor', label: 'Vendedor / Asesor', icon: Briefcase, color: '#D97706', bg: '#FFFBEB' },
  { id: 'Cliente', label: 'Cliente', icon: User, color: '#7C3AED', bg: '#F5F3FF' },
  { id: 'Gerente', label: 'Gerente', icon: ShieldCheck, color: '#DB2777', bg: '#FDF2F8' },
];

export interface GestionUsuariosScreenProps {
  onBack?: () => void;
  onNavigate?: (screenName: string, params?: any) => void;
  onCerrarSesion?: () => void;
}

const IDIOMAS_DISPONIBLES = [
  { codigo: 'es', nombre: 'Español', codigoBandera: 'es', subtitulo: 'Español (Perú / Internacional)' },
  { codigo: 'en', nombre: 'Inglés', codigoBandera: 'us', subtitulo: 'English (United States)' },
  { codigo: 'pt', nombre: 'Portugués', codigoBandera: 'br', subtitulo: 'Português (Brasil)' },
];

const OPCIONES_ESTADO = [
  { valor: 'Todos', etiqueta: 'Todos' },
  { valor: 'Activado', etiqueta: 'Activado' },
  { valor: 'Desactivado', etiqueta: 'Desactivado' },
];

const OPCIONES_ROL = [
  { valor: 'Todos', etiqueta: 'Todos' },
  { valor: 'Dueño', etiqueta: 'Dueño' },
  { valor: 'Administrador', etiqueta: 'Administrador' },
  { valor: 'Cajero', etiqueta: 'Cajero' },
  { valor: 'Vendedor', etiqueta: 'Vendedor' },
  { valor: 'Cliente', etiqueta: 'Cliente' },
  { valor: 'Gerente', etiqueta: 'Gerente' },
];

/**
 * Normaliza y compara si el perfil de un usuario coincide con el filtro seleccionado
 */
function coincideRol(perfilUsuario: string, rolFiltro: string, correoUsuario?: string): boolean {
  if (rolFiltro === 'Todos') return true;
  const perfilNorm = (perfilUsuario || '').trim().toLowerCase();
  const filtroNorm = rolFiltro.trim().toLowerCase();
  const correoNorm = (correoUsuario || '').trim().toLowerCase();

  if (filtroNorm === 'dueño' || filtroNorm === 'owner' || filtroNorm === 'propietario') {
    return (
      perfilNorm === 'dueño' ||
      perfilNorm === 'owner' ||
      perfilNorm === 'propietario' ||
      correoNorm === 'elvisdelaguila@gmail.com' ||
      correoNorm === 'edelaguila@gmail.com'
    );
  }

  if (
    filtroNorm === 'administrador' ||
    filtroNorm === 'admin'
  ) {
    return perfilNorm === 'administrador' || perfilNorm === 'admin';
  }

  if (
    filtroNorm === 'vendedor' ||
    filtroNorm === 'asesor' ||
    filtroNorm === 'asesor de ventas' ||
    filtroNorm === 'asesor principal'
  ) {
    return (
      perfilNorm === 'vendedor' ||
      perfilNorm === 'asesor' ||
      perfilNorm === 'asesor de ventas' ||
      perfilNorm === 'asesor principal'
    );
  }

  return perfilNorm === filtroNorm;
}

function rolPrivilegiado(perfil?: string): boolean {
  const rol = (perfil || '').trim().toLowerCase();
  return ['owner', 'propietario', 'dueño', 'administrador', 'gerente'].includes(rol);
}

/**
 * Paleta corporativa basada estrictamente en los tokens del tema
 */
const obtenerPaleta = (tokens: any) => ({
  fondo: tokens.fondo || '#F8FAFC',
  superficie: tokens.superficie || '#FFFFFF',
  superficieSuave: tokens.superficieSuave || '#F1F5F9',
  superficieElevada: tokens.superficieElevada || '#FFFFFF',
  borde: tokens.borde || '#E2E8F0',
  bordeFuerte: tokens.bordeFuerte || '#CBD5E1',
  texto: tokens.texto || '#0F172A',
  textoSuave: tokens.textoSuave || '#64748B',
  primario: tokens.primario || '#12355B',
  primarioHover: tokens.primarioHover || '#0B2545',
  primarioSuave: tokens.primarioSuave || '#EEF2FF',
  exito: tokens.exito || '#16A34A',
  exitoSuave: tokens.exitoSuave || '#DCFCE7',
  error: tokens.error || '#DC2626',
  errorSuave: tokens.errorSuave || '#FEE2E2',
  advertencia: tokens.advertencia || '#D97706',
  hoverFila: tokens.tablaFilaHover || tokens.superficieSuave || '#F8FAFC',
  campoFondo: tokens.campoFondo || tokens.superficie || '#FFFFFF',
  campoBorde: tokens.campoBorde || tokens.borde || '#E2E8F0',
});

/**
 * Obtiene la información técnica del dispositivo y la sesión desde el entorno del cliente
 */
function obtenerDatosDispositivo(ancho: number, sessionUser: any) {
  let tipoDispositivo = 'Computadora';
  let IconoDispositivo = Monitor;

  if (ancho < Layout.breakpoints.tabletMin) {
    tipoDispositivo = 'Teléfono móvil';
    IconoDispositivo = Smartphone;
  } else if (ancho <= Layout.breakpoints.tabletMax) {
    tipoDispositivo = 'Tablet';
    IconoDispositivo = Tablet;
  } else {
    tipoDispositivo = 'Computadora';
    IconoDispositivo = Platform.OS === 'web' ? Laptop : Monitor;
  }

  let sistemaOperativo = 'No disponible';
  let navegador = 'No disponible';
  let agenteUsuario = 'No disponible';

  if (typeof window !== 'undefined' && window.navigator) {
    agenteUsuario = window.navigator.userAgent || 'No disponible';
    const ua = agenteUsuario;

    // Detección de Sistema Operativo
    if (ua.includes('Windows NT 10.0')) sistemaOperativo = 'Windows 10/11';
    else if (ua.includes('Windows')) sistemaOperativo = 'Windows';
    else if (ua.includes('Mac OS X') || ua.includes('Macintosh')) sistemaOperativo = 'macOS';
    else if (ua.includes('Android')) sistemaOperativo = 'Android';
    else if (ua.includes('iPhone') || ua.includes('iPad')) sistemaOperativo = 'iOS';
    else if (ua.includes('Linux')) sistemaOperativo = 'Linux';

    // Detección de Navegador Web
    if (ua.includes('Edg/')) navegador = 'Microsoft Edge';
    else if (ua.includes('Chrome/') && !ua.includes('Edg/')) navegador = 'Google Chrome';
    else if (ua.includes('Firefox/')) navegador = 'Mozilla Firefox';
    else if (ua.includes('Safari/') && !ua.includes('Chrome/')) navegador = 'Apple Safari';
    else if (ua.includes('Opera/') || ua.includes('OPR/')) navegador = 'Opera';
  }

  // Detección de fecha y hora de inicio de sesión
  let fechaInicioSesion = 'No disponible';
  try {
    if (typeof window !== 'undefined') {
      let marcaTiempo = 0;
      const sesionGuardada =
        window.sessionStorage?.getItem('appterrenos_user_session') ||
        window.localStorage?.getItem('appterrenos_user_session');

      if (sesionGuardada) {
        const datosParseados = JSON.parse(sesionGuardada);
        if (datosParseados.createdAt) marcaTiempo = datosParseados.createdAt;
      }
      if (!marcaTiempo && sessionUser?.fechaLogin) {
        marcaTiempo = new Date(sessionUser.fechaLogin).getTime();
      }
      if (!marcaTiempo) {
        marcaTiempo = Date.now();
      }

      const fecha = new Date(marcaTiempo);
      fechaInicioSesion = fecha.toLocaleString('es-PE', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      });
    }
  } catch {
    fechaInicioSesion = 'No disponible';
  }

  const direccionIp = sessionUser?.ip || sessionUser?.direccionIp || 'No disponible';

  return {
    tipoDispositivo,
    IconoDispositivo,
    sistemaOperativo,
    navegador,
    direccionIp,
    fechaInicioSesion,
    agenteUsuario,
  };
}

/**
 * Interruptor interactivo propio con animación y buen contraste
 */
function Interruptor({
  valor,
  alCambiar,
  etiqueta,
  paleta,
  deshabilitado = false,
}: {
  valor: boolean;
  alCambiar: (nuevoValor: boolean) => void;
  etiqueta: string;
  paleta: any;
  deshabilitado?: boolean;
}) {
  return (
    <Pressable
      onPress={() => alCambiar(!valor)}
      disabled={deshabilitado}
      accessibilityRole="switch"
      accessibilityState={{ checked: valor, disabled: deshabilitado }}
      accessibilityLabel={etiqueta}
      style={{
        width: 36,
        height: 20,
        borderRadius: 10,
        paddingHorizontal: 2,
        justifyContent: 'center',
        alignItems: valor ? 'flex-end' : 'flex-start',
        backgroundColor: valor ? paleta.exito : paleta.bordeFuerte,
        cursor: 'pointer',
        opacity: deshabilitado ? 0.45 : 1,
      }}
    >
      <View
        style={{
          width: 16,
          height: 16,
          borderRadius: 8,
          backgroundColor: '#FFFFFF',
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 1 },
          shadowOpacity: 0.15,
          shadowRadius: 1,
          elevation: 2,
        }}
      />
    </Pressable>
  );
}

/**
 * Selector desplegable con caja sólida, altura igual al buscador y z-index controlado
 */
function SelectorFiltro({
  titulo,
  valor,
  opciones,
  abierto,
  alAlternar,
  alSeleccionar,
  ancho,
  flex,
  paleta,
}: {
  titulo: string;
  valor: string;
  opciones: { valor: string; etiqueta: string }[];
  abierto: boolean;
  alAlternar: () => void;
  alSeleccionar: (valor: string) => void;
  ancho?: DimensionValue;
  flex?: number;
  paleta: any;
}) {
  const seleccion = opciones.find((o) => o.valor === valor);
  const textoMostrado = valor === 'Todos' ? `${titulo}: Todos` : `${titulo}: ${seleccion?.etiqueta ?? valor}`;

  return (
    <View
      style={[
        { width: ancho || 'auto', position: 'relative', zIndex: abierto ? 200 : 1 },
        flex !== undefined ? { flex } : {},
      ]}
    >
      <TouchableOpacity
        style={[
          estilosBase.controlFiltro,
          {
            backgroundColor: paleta.superficie,
            borderColor: abierto ? paleta.primario : paleta.borde,
          },
        ]}
        onPress={alAlternar}
        activeOpacity={0.8}
        accessibilityRole="button"
        accessibilityLabel={textoMostrado}
      >
        <Text
          style={[
            estilosBase.controlFiltroTexto,
            { color: valor === 'Todos' ? paleta.textoSuave : paleta.texto },
          ]}
          numberOfLines={1}
        >
          {textoMostrado}
        </Text>
        <ChevronDown size={14} color={paleta.textoSuave} />
      </TouchableOpacity>

      {abierto && (
        <View
          style={[
            estilosBase.menuFiltro,
            {
              backgroundColor: paleta.superficieElevada,
              borderColor: paleta.borde,
              shadowColor: '#000',
            },
          ]}
        >
          {opciones.map((opc) => {
            const esSeleccionado = opc.valor === valor;
            return (
              <Pressable
                key={opc.valor}
                onPress={() => alSeleccionar(opc.valor)}
                style={(estado: any) => [
                  estilosBase.menuFiltroItem,
                  (estado.hovered || esSeleccionado) && { backgroundColor: paleta.superficieSuave },
                ]}
              >
                <Text
                  style={[
                    estilosBase.menuFiltroItemTexto,
                    {
                      color: esSeleccionado ? paleta.primario : paleta.texto,
                      fontWeight: esSeleccionado ? '600' : '400',
                    },
                  ]}
                >
                  {opc.etiqueta}
                </Text>
                {esSeleccionado && <Check size={14} color={paleta.primario} />}
              </Pressable>
            );
          })}
        </View>
      )}
    </View>
  );
}

export default function GestionUsuariosScreen({ onBack, onCerrarSesion }: GestionUsuariosScreenProps) {
  const { t, i18n } = useTranslation();
  const { width: anchoVentana, height: altoVentana } = useResponsive();
  const [anchoContenedor, setAnchoContenedor] = useState<number>(0);
  const anchoEfectivo = anchoContenedor || anchoVentana;

  const esMovil = anchoEfectivo < Layout.breakpoints.tabletMin;
  const esTablet =
    anchoEfectivo >= Layout.breakpoints.tabletMin &&
    anchoEfectivo <= Layout.breakpoints.tabletMax;

  const sessionUser = getUserSession() || {};
  const { theme } = useTheme();
  const tokens = theme.tokens;
  const paleta = useMemo(() => obtenerPaleta(tokens), [tokens]);

  // Detección de permisos del usuario en sesión
  const esDuenioActual = useMemo(() => {
    const p = (sessionUser.rol || sessionUser.perfil || '').toLowerCase();
    const c = (sessionUser.correo || sessionUser.email || '').toLowerCase();
    const id = sessionUser.usuarioId ?? sessionUser.id ?? sessionUser.userId;
    return (
      p.includes('owner') ||
      p.includes('propietario') ||
      p.includes('dueño') ||
      String(id) === '1' ||
      c === 'elvisdelaguila@gmail.com' ||
      c === 'edelaguila@gmail.com'
    );
  }, [sessionUser]);

  const esAdminActual = useMemo(() => {
    const p = (sessionUser.rol || sessionUser.perfil || '').toLowerCase();
    return p.includes('administrador');
  }, [sessionUser]);

  const puedeGestionarUsuarios = esDuenioActual || esAdminActual;

  // Comprueba si un usuario dado es la propia cuenta autenticada
  const esUsuarioActual = useCallback(
    (u: Usuario) => {
      if (!u) return false;
      const sId = sessionUser.usuarioId ?? sessionUser.id ?? sessionUser.userId;
      if (sId !== undefined && sId !== null && String(u.usuarioId) === String(sId)) {
        return true;
      }
      const correoSesion = (sessionUser.correo || sessionUser.email || '').trim().toLowerCase();
      const correoU = (u.correo || '').trim().toLowerCase();
      if (correoSesion && correoU && correoSesion === correoU) return true;
      if (
        (correoU === 'elvisdelaguila@gmail.com' || correoU === 'edelaguila@gmail.com') &&
        (correoSesion === 'elvisdelaguila@gmail.com' || correoSesion === 'edelaguila@gmail.com')
      ) {
        return true;
      }
      return false;
    },
    [sessionUser]
  );

  // Comprueba si un usuario dado tiene rango de Dueño
  const esUsuarioDuenio = useCallback((u: Usuario) => {
    if (!u) return false;
    const p = (u.perfil || '').toLowerCase();
    const c = (u.correo || '').toLowerCase();
    return (
      p === 'owner' ||
      p === 'propietario' ||
      p === 'dueño' ||
      c === 'elvisdelaguila@gmail.com' ||
      c === 'edelaguila@gmail.com' ||
      String(u.usuarioId) === '1'
    );
  }, []);

  const puedeEditarUsuario = useCallback((u: Usuario) => {
    if (esUsuarioActual(u)) return true;
    if (esUsuarioDuenio(u)) return false;
    if (esDuenioActual) return true;
    return esAdminActual && !rolPrivilegiado(u.perfil);
  }, [esAdminActual, esDuenioActual, esUsuarioActual, esUsuarioDuenio]);

  const puedeEliminarUsuario = useCallback((u: Usuario) => {
    if (!puedeGestionarUsuarios || esUsuarioActual(u) || esUsuarioDuenio(u)) return false;
    return esDuenioActual || (esAdminActual && !rolPrivilegiado(u.perfil));
  }, [esAdminActual, esDuenioActual, esUsuarioActual, esUsuarioDuenio, puedeGestionarUsuarios]);

  // Datos técnicos del dispositivo y la sesión
  const datosDispositivo = useMemo(
    () => obtenerDatosDispositivo(anchoEfectivo, sessionUser),
    [anchoEfectivo, sessionUser]
  );
  const IconoDispositivo = datosDispositivo.IconoDispositivo;

  // Estados de datos principales
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [empresas, setEmpresas] = useState<Empresa[]>([]);
  const [empresaIdSeleccionada, setEmpresaIdSeleccionada] = useState<number>(1);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSaving, setIsSaving] = useState<boolean>(false);

  // Estados de búsqueda y filtros interactivos
  const [filtroTexto, setFiltroTexto] = useState<string>('');
  const [filtroRol, setFiltroRol] = useState<string>('Todos');
  const [filtroEstado, setFiltroEstado] = useState<string>('Todos');
  const [menuFiltroAbierto, setMenuFiltroAbierto] = useState<'rol' | 'estado' | null>(null);

  // Modales
  const [formModalVisible, setFormModalVisible] = useState<boolean>(false);
  const [modalDetallesDispositivo, setModalDetallesDispositivo] = useState<boolean>(false);
  const [modalIdiomaVisible, setModalIdiomaVisible] = useState<boolean>(false);
  const [idiomaSeleccionadoTemporal, setIdiomaSeleccionadoTemporal] = useState<string>(
    (i18n?.language || 'es').slice(0, 2)
  );

  // Formulario Crear / Editar
  const [editingUserId, setEditingUserId] = useState<number | null>(null);
  const [nombres, setNombres] = useState<string>('');
  const [apellidos, setApellidos] = useState<string>('');
  const [correo, setCorreo] = useState<string>('');
  const [celular, setCelular] = useState<string>('');
  const [activo, setActivo] = useState<boolean>(true);
  const [perfil, setPerfil] = useState<string>('Vendedor');
  const [clave, setClave] = useState<string>('');
  const [confirmarClave, setConfirmarClave] = useState<string>('');
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [erroresForm, setErroresForm] = useState<{
    nombres?: string;
    apellidos?: string;
    correo?: string;
    clave?: string;
    confirmarClave?: string;
    general?: string;
  }>({});

  const validarPoliticaClave = (pwd: string): string | null => {
    if (!pwd || pwd.length < 8) return 'La contraseña debe tener al menos 8 caracteres.';
    if (pwd.length > 100) return 'La contraseña no puede exceder 100 caracteres.';
    if (!/[A-Z]/.test(pwd)) return 'Debe contener al menos una letra mayúscula (A-Z).';
    if (!/[a-z]/.test(pwd)) return 'Debe contener al menos una letra minúscula (a-z).';
    if (!/[0-9]/.test(pwd)) return 'Debe contener al menos un número (0-9).';
    if (!/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?~`]/.test(pwd)) {
      return 'Debe contener al menos un carácter especial (@, $, !, %, *, #, etc.).';
    }
    return null;
  };

  const generarClaveSegura = () => {
    const charsUpper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
    const charsLower = 'abcdefghijkmnpqrstuvwxyz';
    const charsNum = '23456789';
    const charsSym = '!@#$%*';
    let res = '';
    res += charsUpper[Math.floor(Math.random() * charsUpper.length)];
    res += charsLower[Math.floor(Math.random() * charsLower.length)];
    res += charsLower[Math.floor(Math.random() * charsLower.length)];
    res += charsNum[Math.floor(Math.random() * charsNum.length)];
    res += charsNum[Math.floor(Math.random() * charsNum.length)];
    res += charsSym[Math.floor(Math.random() * charsSym.length)];
    res += '2026';
    setClave(res);
    setConfirmarClave(res);
    setShowPassword(true);
    setErroresForm((prev) => ({ ...prev, clave: undefined, confirmarClave: undefined }));
  };

  const usuarioEnEdicion = editingUserId
    ? usuarios.find((usuario) => usuario.usuarioId === editingUserId)
    : undefined;
  const puedeCambiarDatosAdministrativos = !editingUserId ||
    (!!usuarioEnEdicion &&
      !esUsuarioActual(usuarioEnEdicion) &&
      (esDuenioActual || (esAdminActual && !rolPrivilegiado(usuarioEnEdicion.perfil))));
  const perfilesPermitidos = esDuenioActual
    ? PERFILES_DISPONIBLES
    : PERFILES_DISPONIBLES.filter((opcion) => !rolPrivilegiado(opcion.id));
  const perfilesFormulario = puedeCambiarDatosAdministrativos
    ? perfilesPermitidos
    : PERFILES_DISPONIBLES.filter((opcion) => coincideRol(opcion.id, perfil));

  // Alertas y Confirmaciones
  const [alertVisible, setAlertVisible] = useState<boolean>(false);
  const [alertTitle, setAlertTitle] = useState<string>('');
  const [alertMessage, setAlertMessage] = useState<string>('');
  const [alertType, setAlertType] = useState<'success' | 'error' | 'info'>('info');
  const [alertDetails, setAlertDetails] = useState<ModalDetailItem[] | undefined>(undefined);
  const [showCancel, setShowCancel] = useState<boolean>(false);
  const [pendingDeleteId, setPendingDeleteId] = useState<number | null>(null);

  const cargarUsuarios = useCallback(async () => {
    try {
      setIsLoading(true);
      const [resUsers, resEmp] = await Promise.all([api.getUsuarios(), api.getEmpresas()]);
      if (resEmp && resEmp.success && resEmp.data) {
        setEmpresas(resEmp.data);
      }
      if (resUsers && resUsers.success && resUsers.data) {
        setUsuarios(resUsers.data);
      } else {
        setUsuarios([]);
      }
    } catch (err: any) {
      console.warn('Error al cargar usuarios:', err);
      setUsuarios([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    cargarUsuarios();
  }, [cargarUsuarios]);

  // Cierre de dropdown con Escape en web
  useEffect(() => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const manejarTeclaEscape = (e: KeyboardEvent) => {
        if (e.key === 'Escape') {
          if (menuFiltroAbierto) setMenuFiltroAbierto(null);
        }
      };
      window.addEventListener('keydown', manejarTeclaEscape);
      return () => window.removeEventListener('keydown', manejarTeclaEscape);
    }
  }, [menuFiltroAbierto]);

  // Filtrado de usuarios en vivo combinando texto, rol y estado
  const usuariosFiltrados = useMemo(() => {
    const query = filtroTexto.trim().toLowerCase();
    return usuarios.filter((u) => {
      // 1. Filtro Rol
      if (filtroRol !== 'Todos' && !coincideRol(u.perfil || '', filtroRol, u.correo)) {
        return false;
      }

      // 2. Filtro Estado
      const estaActivo = u.activo ?? true;
      if (filtroEstado === 'Activado' && !estaActivo) return false;
      if (filtroEstado === 'Desactivado' && estaActivo) return false;

      // 3. Buscador en vivo
      if (!query) return true;
      const nom = (u.nombres || '').toLowerCase();
      const ape = (u.apellidos || '').toLowerCase();
      const cor = (u.correo || '').toLowerCase();
      const cel = (u.celular || '').toLowerCase();
      const per = (u.perfil || '').toLowerCase();
      const emp = (u.empresaNombre || '').toLowerCase();
      const idCadena = `#${u.usuarioId}`.toLowerCase();

      return (
        nom.includes(query) ||
        ape.includes(query) ||
        `${nom} ${ape}`.includes(query) ||
        cor.includes(query) ||
        cel.includes(query) ||
        per.includes(query) ||
        emp.includes(query) ||
        idCadena.includes(query)
      );
    });
  }, [usuarios, filtroTexto, filtroRol, filtroEstado]);

  // Contadores actualizados según los datos reales y filtros aplicados
  const totalUsuariosFiltrados = usuariosFiltrados.length;
  const totalActivados = useMemo(
    () => usuariosFiltrados.filter((u) => u.activo ?? true).length,
    [usuariosFiltrados]
  );
  const totalDesactivados = totalUsuariosFiltrados - totalActivados;

  const hayFiltrosActivos =
    filtroTexto.trim() !== '' || filtroRol !== 'Todos' || filtroEstado !== 'Todos';

  const limpiarFiltros = () => {
    setFiltroTexto('');
    setFiltroRol('Todos');
    setFiltroEstado('Todos');
    setMenuFiltroAbierto(null);
  };

  const cerrarMenus = () => {
    setMenuFiltroAbierto(null);
  };

  // Manejador para abrir formulario crear
  const handleAbrirCrear = () => {
    cerrarMenus();
    if (!puedeGestionarUsuarios) {
      mostrarAlerta('Permiso insuficiente', 'Tu rol no tiene permiso para crear usuarios.', 'info');
      return;
    }
    setEditingUserId(null);
    setNombres('');
    setApellidos('');
    setCorreo('');
    setCelular('');
    setPerfil('Vendedor');
    setEmpresaIdSeleccionada(sessionUser.empresaId || (empresas.length > 0 ? empresas[0].id : 1));
    setClave('');
    setConfirmarClave('');
    setShowPassword(false);
    setActivo(true);
    setErroresForm({});
    setFormModalVisible(true);
  };

  // Manejador para abrir formulario editar
  const handleAbrirEditar = (u: Usuario) => {
    cerrarMenus();
    if (!puedeEditarUsuario(u)) {
      mostrarAlerta('Acceso de solo lectura', 'Tu rol no puede modificar esta cuenta.', 'info');
      return;
    }
    setEditingUserId(u.usuarioId);
    setNombres(u.nombres || '');
    setApellidos(u.apellidos || '');
    setCorreo(u.correo || '');
    setCelular(u.celular || '');
    setPerfil(u.perfil || 'Administrador');
    setEmpresaIdSeleccionada(
      u.empresaId || sessionUser.empresaId || (empresas.length > 0 ? empresas[0].id : 1)
    );
    setClave('');
    setConfirmarClave('');
    setShowPassword(false);
    setActivo(u.activo ?? true);
    setErroresForm({});
    setFormModalVisible(true);
  };

  // Guardar usuario
  const handleGuardar = async () => {
    const nuevosErrores: typeof erroresForm = {};

    if (!nombres.trim()) {
      nuevosErrores.nombres = 'Por favor ingrese el nombre del usuario.';
    }
    if (!apellidos.trim()) {
      nuevosErrores.apellidos = 'Por favor ingrese los apellidos del usuario.';
    }
    if (!correo.trim()) {
      nuevosErrores.correo = 'Por favor ingrese el correo electrónico.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo.trim())) {
      nuevosErrores.correo = 'El formato del correo electrónico no es válido.';
    }

    if (!editingUserId) {
      if (!clave.trim()) {
        nuevosErrores.clave = 'Por favor ingrese una contraseña.';
      } else {
        const errPol = validarPoliticaClave(clave.trim());
        if (errPol) {
          nuevosErrores.clave = errPol;
        } else if (clave.trim() !== confirmarClave.trim()) {
          nuevosErrores.confirmarClave = 'Las contraseñas no coinciden.';
        }
      }
    } else if (clave.trim()) {
      const errPol = validarPoliticaClave(clave.trim());
      if (errPol) {
        nuevosErrores.clave = errPol;
      } else if (clave.trim() !== confirmarClave.trim()) {
        nuevosErrores.confirmarClave = 'Las contraseñas no coinciden.';
      }
    }

    if (Object.keys(nuevosErrores).length > 0) {
      setErroresForm(nuevosErrores);
      return;
    }

    setErroresForm({});
    try {
      setIsSaving(true);
      if (editingUserId) {
        const datosActualizar: any = {
          nombres: nombres.trim(),
          apellidos: apellidos.trim(),
          correo: correo.trim().toLowerCase(),
          celular: celular.trim() || undefined,
          activo: activo,
          perfil: perfil,
          empresaId: empresaIdSeleccionada || 1,
        };
        if (clave.trim()) {
          datosActualizar.clave = clave.trim();
        }

        const res = await api.actualizarUsuario(editingUserId, datosActualizar);
        if (res && res.success) {
          setFormModalVisible(false);
          mostrarAlerta(
            '¡Usuario Actualizado!',
            `Los datos de "${nombres} ${apellidos}" se actualizaron correctamente.`,
            'success'
          );
          await cargarUsuarios();
        } else {
          setErroresForm({ general: res?.message || 'No se pudo actualizar el usuario.' });
        }
      } else {
        const datosCrear = {
          nombres: nombres.trim(),
          apellidos: apellidos.trim(),
          correo: correo.trim().toLowerCase(),
          celular: celular.trim() || undefined,
          clave: clave.trim(),
          perfil: perfil,
          empresaId: empresaIdSeleccionada || 1,
        };

        const res = await api.crearUsuario(datosCrear);
        if (res && res.success) {
          setFormModalVisible(false);
          mostrarAlerta(
            '¡Usuario Creado!',
            `El usuario "${nombres} ${apellidos}" se registró exitosamente.`,
            'success'
          );
          await cargarUsuarios();
        } else {
          setErroresForm({ general: res?.message || 'No se pudo crear el usuario.' });
        }
      }
    } catch (err: any) {
      setErroresForm({ general: `Ocurrió un error inesperado: ${err.message}` });
    } finally {
      setIsSaving(false);
    }
  };

  // Toggle directo de estado activado / desactivado
  const handleToggleEstadoDirecto = async (u: Usuario) => {
    if (!puedeEditarUsuario(u) || esUsuarioActual(u)) {
      mostrarAlerta('Acción no permitida', 'No tienes permiso para cambiar el estado de esta cuenta.', 'info');
      return;
    }
    const nuevoEstado = !u.activo;
    // Actualización optimista inmediata en estado para reflejar contadores al instante
    setUsuarios((prev) =>
      prev.map((item) => (item.usuarioId === u.usuarioId ? { ...item, activo: nuevoEstado } : item))
    );

    try {
      const res = await api.actualizarUsuario(u.usuarioId, {
        nombres: u.nombres,
        apellidos: u.apellidos,
        correo: u.correo,
        celular: u.celular,
        perfil: u.perfil,
        activo: nuevoEstado,
      });
      if (!res || !res.success) {
        // Revertir si falló la API
        setUsuarios((prev) =>
          prev.map((item) => (item.usuarioId === u.usuarioId ? { ...item, activo: !nuevoEstado } : item))
        );
        mostrarAlerta('Error', res?.message || 'No se pudo actualizar el estado del usuario.', 'error');
      }
    } catch (e: any) {
      setUsuarios((prev) =>
        prev.map((item) => (item.usuarioId === u.usuarioId ? { ...item, activo: !nuevoEstado } : item))
      );
      mostrarAlerta('Error', e.message || 'Error de conexión al actualizar estado.', 'error');
    }
  };

  // Confirmar eliminación con modal y validación de reglas
  const handleConfirmarEliminar = (u: Usuario) => {
    cerrarMenus();

    // 1. Validar que nadie pueda eliminar su propia cuenta
    if (esUsuarioActual(u)) {
      mostrarAlerta(
        'Acción Denegada',
        'No puedes eliminar tu propia cuenta de usuario.',
        'info'
      );
      return;
    }

    // 2. Validar que los dueños no puedan ser eliminados por nadie
    if (esUsuarioDuenio(u)) {
      mostrarAlerta(
        'Usuario Protegido',
        'Los usuarios con rol Dueño / Propietario están protegidos y no pueden ser eliminados del sistema.',
        'info'
      );
      return;
    }

    // 3. Validar que solo los roles autorizados puedan eliminar
    if (!puedeEliminarUsuario(u)) {
      mostrarAlerta(
        'Permiso Insuficiente',
        'Tu rol no puede eliminar esta cuenta. Solo el Dueño puede administrar cuentas con privilegios administrativos.',
        'info'
      );
      return;
    }

    setPendingDeleteId(u.usuarioId);
    mostrarAlerta(
      '¿Eliminar Usuario?',
      `¿Está seguro de que desea eliminar al usuario "${u.nombres} ${u.apellidos}"? Esta acción no se puede deshacer.`,
      'info',
      [
        { label: 'Usuario', value: `${u.nombres} ${u.apellidos}` },
        { label: 'Rol', value: u.perfil || 'Administrador' },
        { label: 'Correo', value: u.correo },
        { label: 'Celular', value: u.celular || 'N/A' },
      ],
      true
    );
  };

  const ejecutarEliminar = async () => {
    if (!pendingDeleteId) return;
    try {
      setIsLoading(true);
      const res = await api.eliminarUsuario(pendingDeleteId);
      if (res && res.success) {
        setPendingDeleteId(null);
        mostrarAlerta('Usuario Eliminado', 'El usuario fue eliminado correctamente.', 'success');
        await cargarUsuarios();
      } else {
        mostrarAlerta('Error al Eliminar', res?.message || 'No se pudo eliminar el usuario.', 'error');
      }
    } catch (e: any) {
      mostrarAlerta('Error', e.message || 'Error en la petición de eliminación.', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const mostrarAlerta = (
    title: string,
    message: string,
    type: 'success' | 'error' | 'info',
    details?: ModalDetailItem[],
    cancelable = false
  ) => {
    setAlertTitle(title);
    setAlertMessage(message);
    setAlertType(type);
    setAlertDetails(details);
    setShowCancel(cancelable);
    setAlertVisible(true);
  };

  // Texto contador en vivo reactivo
  const textoContador = isLoading
    ? t('common.loading', 'Cargando...')
    : totalUsuariosFiltrados === 0
    ? t('gestionUsuarios.ceroUsuarios', '0 usuarios')
    : totalUsuariosFiltrados === 1
    ? t('gestionUsuarios.userCountSingle', '1 usuario')
    : t('gestionUsuarios.usersCount', '{{count}} usuarios', { count: totalUsuariosFiltrados });

  const idiomaActualCodigo = (i18n?.language || 'es').slice(0, 2);
  const idiomaActual =
    IDIOMAS_DISPONIBLES.find((item) => item.codigo === idiomaActualCodigo) || IDIOMAS_DISPONIBLES[0];

  const inicialesSesion = useMemo(() => {
    const nom = (sessionUser.nombres || sessionUser.nombre || 'U')[0] || 'U';
    const ape = (sessionUser.apellidos || '')[0] || '';
    return `${nom}${ape}`.toUpperCase();
  }, [sessionUser]);

  return (
    <View
      style={[estilosBase.contenedorPrincipal, { backgroundColor: paleta.fondo }]}
      onLayout={(e) => setAnchoContenedor(e.nativeEvent.layout.width)}
    >
      {/* Telón transparente para cerrar menús desplegables al hacer clic fuera */}
      {menuFiltroAbierto && (
        <Pressable
          style={estilosBase.telonFiltroTransparente}
          onPress={() => setMenuFiltroAbierto(null)}
          accessibilityLabel="Cerrar menú desplegable"
        />
      )}

      {/* ==================================================================== */}
      {/* 1. ENCABEZADO COMPACTO DE LA PÁGINA                                  */}
      {/* ==================================================================== */}
      <View style={estilosBase.encabezado}>
        <View style={estilosBase.encabezadoTextos}>
          <Text style={[estilosBase.tituloPagina, { color: paleta.texto }]}>
            {t('gestionUsuarios.title', 'Gestión y control de usuarios')}
          </Text>
          <Text style={[estilosBase.subtituloPagina, { color: paleta.textoSuave }]}>
            {t('gestionUsuarios.subtitle', 'Administra accesos, roles y estados de cuenta')}
          </Text>
        </View>

        <View style={estilosBase.encabezadoAcciones}>
          {/* Botón de Idioma con Bandera */}
          <Pressable
            onPress={() => {
              setIdiomaSeleccionadoTemporal(idiomaActualCodigo);
              setModalIdiomaVisible(true);
            }}
            accessibilityRole="button"
            accessibilityLabel={t('login.changeLanguage', 'Cambiar idioma')}
            style={(estado: any) => [
              estilosBase.botonIdioma,
              {
                backgroundColor: paleta.superficie,
                borderColor: paleta.borde,
              },
              estado.hovered && { backgroundColor: paleta.superficieSuave },
            ]}
          >
            <FlagIcon code={idiomaActual.codigoBandera} width={18} height={13} />
            <Text style={[estilosBase.botonIdiomaTexto, { color: paleta.texto }]}>
              {idiomaActual.nombre}
            </Text>
            <ChevronDown size={14} color={paleta.textoSuave} />
          </Pressable>

          {onCerrarSesion && (
            <Pressable
              onPress={onCerrarSesion}
              accessibilityRole="button"
              accessibilityLabel="Cerrar sesión"
              {...({ title: 'Cerrar sesión' } as any)}
              style={(estado: any) => [
                estilosBase.botonCerrarSesion,
                {
                  backgroundColor: paleta.superficie,
                  borderColor: paleta.error,
                },
                estado.hovered && { backgroundColor: paleta.errorSuave },
              ]}
            >
              <LogOut size={15} color={paleta.error} />
              <Text style={[estilosBase.botonCerrarSesionTexto, { color: paleta.error }]}>
                {esMovil ? 'Salir' : 'Cerrar sesión'}
              </Text>
            </Pressable>
          )}

          {/* Botón Actualizar */}
          <Pressable
            onPress={cargarUsuarios}
            disabled={isLoading}
            accessibilityRole="button"
            accessibilityLabel={t('gestionUsuarios.refresh', 'Actualizar')}
            {...({ title: t('gestionUsuarios.refresh', 'Actualizar') } as any)}
            style={(estado: any) => [
              estilosBase.botonSecundario,
              {
                backgroundColor: paleta.superficie,
                borderColor: paleta.borde,
              },
              estado.hovered && { backgroundColor: paleta.superficieSuave },
              isLoading && { opacity: 0.6 },
            ]}
          >
            <RefreshCw size={16} color={paleta.texto} />
          </Pressable>

          {/* Botón Crear Usuario */}
          {puedeGestionarUsuarios && (
            <Pressable
              onPress={handleAbrirCrear}
              accessibilityRole="button"
              style={(estado: any) => [
                estilosBase.botonPrimario,
                { backgroundColor: paleta.primario },
                estado.hovered && { backgroundColor: paleta.primarioHover },
              ]}
            >
              <UserPlus size={16} color="#FFFFFF" strokeWidth={2.2} />
              <Text style={estilosBase.botonPrimarioTexto}>
                {esMovil ? t('common.add', 'Crear') : t('gestionUsuarios.createBtn', 'Crear Nuevo Usuario')}
              </Text>
            </Pressable>
          )}
        </View>
      </View>

      <View
        style={{
          flexDirection: 'row',
          alignItems: 'flex-start',
          gap: 10,
          marginBottom: 14,
          padding: 12,
          borderWidth: 1,
          borderColor: paleta.borde,
          borderRadius: 12,
          backgroundColor: paleta.superficie,
        }}
      >
        <Info size={17} color={paleta.primario} />
        <Text style={{ flex: 1, color: paleta.textoSuave, fontSize: 12, lineHeight: 18 }}>
          La cuenta del Dueño está protegida. Administradores y Gerentes solo gestionan cuentas de menor privilegio; nadie puede eliminar su propia cuenta.
        </Text>
      </View>

      {/* ==================================================================== */}
      {/* 2. BLOQUE 1 – CUENTA PROPIA SEPARADA DEL RESTO                        */}
      {/* ==================================================================== */}
      <View
        style={[
          estilosBase.tarjetaBloque1,
          {
            backgroundColor: paleta.superficie,
            borderColor: paleta.borde,
          },
        ]}
      >
        <View style={estilosBase.filaUsuarioDispositivo}>
          {/* Identidad del usuario actual autenticado */}
          <View style={estilosBase.usuarioColumna}>
            <View
              style={[
                estilosBase.avatarUsuarioActual,
                { backgroundColor: paleta.primarioSuave },
              ]}
            >
              <Text style={[estilosBase.avatarIniciales, { color: paleta.primario }]}>
                {inicialesSesion}
              </Text>
            </View>

            <View style={{ flexShrink: 1 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <Text style={[estilosBase.nombreUsuarioActual, { color: paleta.texto }]} numberOfLines={1}>
                  {sessionUser.nombres
                    ? `${sessionUser.nombres} ${sessionUser.apellidos || ''}`.trim()
                    : sessionUser.nombre || sessionUser.correo || 'Usuario del Sistema'}
                </Text>
                <View style={[estilosBase.insigniaRol, { backgroundColor: paleta.superficieSuave }]}>
                  <Text style={[estilosBase.insigniaRolTexto, { color: paleta.texto }]}>
                    {esDuenioActual ? 'Dueño' : sessionUser.rol || sessionUser.perfil || 'Usuario'}
                  </Text>
                </View>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <Text style={[estilosBase.correoUsuarioActual, { color: paleta.textoSuave }]} numberOfLines={1}>
                  {sessionUser.correo || sessionUser.email || 'correo@ejemplo.com'}
                </Text>
                <Text style={{ color: paleta.bordeFuerte, fontSize: 11 }}>•</Text>
                <Text style={[estilosBase.empresaUsuarioActual, { color: paleta.textoSuave }]} numberOfLines={1}>
                  {sessionUser.empresaNombre || 'Inmobiliaria Geoventas'}
                </Text>
              </View>
            </View>
          </View>

          {/* Separador vertical sutil en escritorio */}
          {!esMovil && <View style={[estilosBase.separadorVertical, { backgroundColor: paleta.borde }]} />}

          {/* Estado de sesión y datos clave del dispositivo */}
          <View style={[estilosBase.dispositivoInfoFila, esMovil && { justifyContent: 'flex-start', width: '100%' }]}>
            {/* Estado de sesión activa */}
            <View style={estilosBase.itemMeta}>
              <View style={[estilosBase.puntoVerde, { backgroundColor: paleta.exito }]} />
              <Text style={[estilosBase.textoMetaValor, { color: paleta.texto, fontWeight: '600' }]}>
                Sesión activa
              </Text>
            </View>

            {/* Tipo de dispositivo */}
            <View style={estilosBase.itemMeta}>
              <IconoDispositivo size={15} color={paleta.textoSuave} />
              <Text style={[estilosBase.textoMetaEtiqueta, { color: paleta.textoSuave }]}>Dispositivo:</Text>
              <Text style={[estilosBase.textoMetaValor, { color: paleta.texto }]}>
                {datosDispositivo.tipoDispositivo}
              </Text>
            </View>

            {/* Sistema operativo y Navegador (desktop y tablet) */}
            {!esMovil && (
              <>
                <View style={estilosBase.itemMeta}>
                  <Laptop size={15} color={paleta.textoSuave} />
                  <Text
                    style={[estilosBase.textoMetaEtiqueta, { color: paleta.textoSuave }]}
                    {...({ translate: 'no' } as any)}
                  >
                    Sistema operativo:
                  </Text>
                  <Text style={[estilosBase.textoMetaValor, { color: paleta.texto }]}>
                    {datosDispositivo.sistemaOperativo}
                  </Text>
                </View>

                <View style={estilosBase.itemMeta}>
                  <Globe size={15} color={paleta.textoSuave} />
                  <Text style={[estilosBase.textoMetaEtiqueta, { color: paleta.textoSuave }]}>Navegador:</Text>
                  <Text style={[estilosBase.textoMetaValor, { color: paleta.texto }]}>
                    {datosDispositivo.navegador}
                  </Text>
                </View>
              </>
            )}

            {/* IP y Fecha/Hora (desktop grande) */}
            {!esMovil && !esTablet && (
              <>
                <View style={estilosBase.itemMeta}>
                  <Text style={[estilosBase.textoMetaEtiqueta, { color: paleta.textoSuave }]}>IP:</Text>
                  <Text style={[estilosBase.textoMetaValor, { color: paleta.texto }]}>
                    {datosDispositivo.direccionIp}
                  </Text>
                </View>

                <View style={estilosBase.itemMeta}>
                  <Clock size={15} color={paleta.textoSuave} />
                  <Text style={[estilosBase.textoMetaEtiqueta, { color: paleta.textoSuave }]}>Inicio:</Text>
                  <Text style={[estilosBase.textoMetaValor, { color: paleta.texto }]}>
                    {datosDispositivo.fechaInicioSesion}
                  </Text>
                </View>
              </>
            )}

            {/* Botón Ver detalles */}
            <TouchableOpacity
              onPress={() => setModalDetallesDispositivo(true)}
              style={[
                estilosBase.botonDetallesDispositivo,
                {
                  backgroundColor: paleta.superficieSuave,
                  borderColor: paleta.borde,
                },
              ]}
              accessibilityRole="button"
              accessibilityLabel="Ver detalles de sesión y dispositivo"
            >
              <Info size={14} color={paleta.primario} />
              <Text style={[estilosBase.botonDetallesDispositivoTexto, { color: paleta.primario }]}>
                Ver detalles
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {/* ==================================================================== */}
      {/* 3. BLOQUE 2 – GESTIÓN DE USUARIOS                                    */}
      {/* ==================================================================== */}
      <View
        style={[
          estilosBase.tarjetaBloque2,
          {
            backgroundColor: paleta.superficie,
            borderColor: paleta.borde,
          },
        ]}
      >
        {/* SUB-BLOQUE 2A: MÉTRICAS COMPACTAS (ACTUALIZADAS SEGÚN FILTROS) */}
        <View style={[estilosBase.metricasFila, { borderColor: paleta.borde }]}>
          {/* Métrica: Total de usuarios */}
          <View style={estilosBase.metricaItem}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <View style={[estilosBase.indicadorColor, { backgroundColor: paleta.primario }]} />
              <Text style={[estilosBase.metricaEtiqueta, { color: paleta.textoSuave }]}>
                {esMovil ? 'TOTAL' : 'TOTAL DE USUARIOS'}
              </Text>
            </View>
            <Text style={[estilosBase.metricaValor, { color: paleta.texto }]}>
              {totalUsuariosFiltrados}
            </Text>
          </View>

          <View style={[estilosBase.separadorMetrica, { backgroundColor: paleta.borde }]} />

          {/* Métrica: Activados */}
          <View style={estilosBase.metricaItem}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <View style={[estilosBase.indicadorColor, { backgroundColor: paleta.exito }]} />
              <Text style={[estilosBase.metricaEtiqueta, { color: paleta.textoSuave }]}>
                ACTIVADOS
              </Text>
            </View>
            <Text style={[estilosBase.metricaValor, { color: paleta.texto }]}>
              {totalActivados}
            </Text>
          </View>

          <View style={[estilosBase.separadorMetrica, { backgroundColor: paleta.borde }]} />

          {/* Métrica: Desactivados */}
          <View style={estilosBase.metricaItem}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <View
                style={[
                  estilosBase.indicadorColor,
                  { backgroundColor: totalDesactivados > 0 ? paleta.error : paleta.bordeFuerte },
                ]}
              />
              <Text style={[estilosBase.metricaEtiqueta, { color: paleta.textoSuave }]}>
                DESACTIVADOS
              </Text>
            </View>
            <Text style={[estilosBase.metricaValor, { color: paleta.texto }]}>
              {totalDesactivados}
            </Text>
          </View>
        </View>

        {/* SUB-BLOQUE 2B: BUSCADOR, FILTROS Y CONTADOR CON Z-INDEX ELEVADO */}
        <View style={estilosBase.barraHerramientas}>
          <View style={[estilosBase.buscadorWrap, { backgroundColor: paleta.superficie, borderColor: paleta.borde }]}>
            <Search size={16} color={paleta.textoSuave} />
            <TextInput
              style={[estilosBase.buscadorInput, { color: paleta.texto }]}
              placeholder={t('gestionUsuarios.searchPlaceholder', 'Buscar por nombre, apellidos, correo o número de celular...')}
              value={filtroTexto}
              onChangeText={setFiltroTexto}
              onFocus={cerrarMenus}
              placeholderTextColor={paleta.textoSuave}
              accessibilityLabel="Buscar usuarios"
            />
            {filtroTexto.length > 0 && (
              <TouchableOpacity onPress={() => setFiltroTexto('')} accessibilityLabel="Limpiar búsqueda">
                <X size={15} color={paleta.textoSuave} />
              </TouchableOpacity>
            )}
          </View>

          <View style={[estilosBase.filtrosGrupo, esMovil && { width: '100%', flexWrap: 'nowrap' }]}>
            <SelectorFiltro
              titulo="Rol"
              valor={filtroRol}
              opciones={OPCIONES_ROL}
              abierto={menuFiltroAbierto === 'rol'}
              alAlternar={() => setMenuFiltroAbierto(menuFiltroAbierto === 'rol' ? null : 'rol')}
              alSeleccionar={(v) => {
                setFiltroRol(v);
                setMenuFiltroAbierto(null);
              }}
              ancho={esMovil ? undefined : 160}
              flex={esMovil ? 1 : undefined}
              paleta={paleta}
            />

            <SelectorFiltro
              titulo="Estado"
              valor={filtroEstado}
              opciones={OPCIONES_ESTADO}
              abierto={menuFiltroAbierto === 'estado'}
              alAlternar={() => setMenuFiltroAbierto(menuFiltroAbierto === 'estado' ? null : 'estado')}
              alSeleccionar={(v) => {
                setFiltroEstado(v);
                setMenuFiltroAbierto(null);
              }}
              ancho={esMovil ? undefined : 165}
              flex={esMovil ? 1 : undefined}
              paleta={paleta}
            />

            {!esMovil && (
              <Text style={[estilosBase.textoContador, { color: paleta.textoSuave }]}>
                {textoContador}
              </Text>
            )}
          </View>

          {esMovil && (
            <View style={estilosBase.filaContadorMovil}>
              <Text style={[estilosBase.textoContador, { color: paleta.textoSuave }]}>
                {textoContador}
              </Text>
            </View>
          )}
        </View>

        {/* SUB-BLOQUE 2C: TABLA CON SCROLL INTERNO (MÁXIMO ~5 FILAS VISIBLES) */}
        <View style={[estilosBase.tablaContenedorExterno, { borderColor: paleta.borde }]}>
          {isLoading ? (
            <View style={{ padding: 32, alignItems: 'center', justifyContent: 'center', gap: 12 }}>
              <ActivityIndicator size="small" color={paleta.primario} />
              <Text style={{ fontSize: 13, color: paleta.textoSuave }}>
                {t('gestionUsuarios.loading', 'Cargando usuarios...')}
              </Text>
            </View>
          ) : usuariosFiltrados.length === 0 ? (
            <View style={estilosBase.estadoVacio}>
              <User size={36} color={paleta.textoSuave} />
              <Text style={[estilosBase.vacioTitulo, { color: paleta.texto }]}>
                {t('gestionUsuarios.emptyTitle', 'No se encontraron usuarios')}
              </Text>
              <Text style={[estilosBase.vacioSubtitulo, { color: paleta.textoSuave }]}>
                {hayFiltrosActivos
                  ? t('gestionUsuarios.emptySearch', 'Ningún usuario coincide con el criterio ingresado.')
                  : t('gestionUsuarios.emptyStart', 'Aún no hay usuarios registrados.')}
              </Text>
              {hayFiltrosActivos && (
                <TouchableOpacity
                  onPress={limpiarFiltros}
                  style={[estilosBase.botonLimpiarFiltros, { backgroundColor: paleta.superficieSuave, borderColor: paleta.borde }]}
                >
                  <Text style={[estilosBase.botonLimpiarFiltrosTexto, { color: paleta.texto }]}>
                    Limpiar filtros de búsqueda
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          ) : esMovil ? (
            /* Vista Móvil: Tarjetas compactas con scroll interno */
            <ScrollView
              style={{ flex: 1 }}
              contentContainerStyle={{ padding: 10, gap: 10 }}
              showsVerticalScrollIndicator={true}
            >
              {usuariosFiltrados.map((u) => {
                const estaActivo = u.activo ?? true;
                const iniciales = `${(u.nombres || 'U')[0]}${(u.apellidos || '')[0] || ''}`.toUpperCase();
                const esPropio = esUsuarioActual(u);
                const esObjetivoDuenio = esUsuarioDuenio(u);

                return (
                  <View
                    key={u.usuarioId}
                    style={[
                      estilosBase.tarjetaUsuarioMovil,
                      {
                        backgroundColor: paleta.superficie,
                        borderColor: esPropio ? paleta.primario : paleta.borde,
                      },
                    ]}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                      <View style={[estilosBase.avatarTabla, { backgroundColor: paleta.superficieSuave }]}>
                        <Text style={[estilosBase.avatarTablaTexto, { color: paleta.texto }]}>
                          {iniciales}
                        </Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                          <Text style={[estilosBase.filaNombre, { color: paleta.texto }]} numberOfLines={1}>
                            {u.nombres} {u.apellidos}
                          </Text>
                          {esPropio && (
                            <View style={[estilosBase.badgeTu, { backgroundColor: paleta.primarioSuave, borderColor: paleta.primario }]}>
                              <Text style={[estilosBase.badgeTuTexto, { color: paleta.primario }]}>Tú</Text>
                            </View>
                          )}
                        </View>
                        <Text style={[estilosBase.filaCorreo, { color: paleta.textoSuave }]} numberOfLines={1}>
                          {u.correo}
                        </Text>
                      </View>
                      <View style={{ flexDirection: 'row', gap: 8 }}>
                        <TouchableOpacity
                          onPress={() => handleAbrirEditar(u)}
                          disabled={!puedeEditarUsuario(u)}
                          style={[estilosBase.botonAccionMovil, { backgroundColor: paleta.superficieSuave }]}
                          accessibilityLabel="Editar usuario"
                        >
                          <Edit2 size={16} color={puedeEditarUsuario(u) ? paleta.texto : paleta.textoSuave} />
                        </TouchableOpacity>
                        {puedeGestionarUsuarios && (
                          <TouchableOpacity
                            onPress={() => handleConfirmarEliminar(u)}
                            disabled={!puedeEliminarUsuario(u)}
                            style={[
                              estilosBase.botonAccionMovil,
                              {
                                backgroundColor: puedeEliminarUsuario(u) ? paleta.errorSuave : paleta.superficieSuave,
                                opacity: puedeEliminarUsuario(u) ? 1 : 0.4,
                              },
                            ]}
                            accessibilityLabel={
                              puedeEliminarUsuario(u)
                                ? 'Eliminar usuario'
                                : esPropio
                                  ? 'No puedes eliminar tu propia cuenta'
                                  : esObjetivoDuenio
                                    ? 'No se puede eliminar a un usuario con rol Dueño'
                                    : 'Tu rol no puede eliminar esta cuenta'
                            }
                          >
                            <Trash2 size={16} color={puedeEliminarUsuario(u) ? paleta.error : paleta.textoSuave} />
                          </TouchableOpacity>
                        )}
                      </View>
                    </View>

                    <View style={estilosBase.detallesTarjetaMovil}>
                      <View style={estilosBase.detalleItemTarjetaMovil}>
                        <Text style={[estilosBase.detalleEtiquetaMovil, { color: paleta.textoSuave }]}>
                          Teléfono
                        </Text>
                        <Text style={[estilosBase.detalleValorMovil, { color: paleta.texto }]} numberOfLines={1}>
                          {u.celular || 'Sin teléfono'}
                        </Text>
                      </View>
                      <View style={estilosBase.detalleItemTarjetaMovil}>
                        <Text style={[estilosBase.detalleEtiquetaMovil, { color: paleta.textoSuave }]}>
                          Empresa
                        </Text>
                        <Text style={[estilosBase.detalleValorMovil, { color: paleta.texto }]} numberOfLines={1}>
                          {u.empresaNombre || 'Sin empresa'}
                        </Text>
                      </View>
                    </View>

                    <View style={[estilosBase.pieTarjetaMovil, { borderTopColor: paleta.borde }]}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <View style={[estilosBase.badgeId, { backgroundColor: paleta.superficieSuave, borderColor: paleta.borde }]}>
                          <Text style={[estilosBase.textoBadgeId, { color: paleta.textoSuave }]}>
                            #{u.usuarioId}
                          </Text>
                        </View>
                        <View style={[estilosBase.etiquetaRol, { backgroundColor: paleta.superficieSuave }]}>
                          <Text style={[estilosBase.etiquetaRolTexto, { color: paleta.texto }]}>
                            {u.perfil || 'Administrador'}
                          </Text>
                        </View>
                      </View>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                        <Interruptor
                          valor={estaActivo}
                          alCambiar={() => handleToggleEstadoDirecto(u)}
                          etiqueta="Estado"
                          paleta={paleta}
                          deshabilitado={!puedeEditarUsuario(u) || esPropio}
                        />
                        <View style={[estilosBase.punto, { backgroundColor: estaActivo ? paleta.exito : paleta.bordeFuerte }]} />
                        <Text style={[estilosBase.textoEstado, { color: paleta.textoSuave }]}>
                          {estaActivo ? 'Activado' : 'Desactivado'}
                        </Text>
                      </View>
                    </View>
                  </View>
                );
              })}
            </ScrollView>
          ) : (
            /* Vista Escritorio / Tablet: Tabla con encabezado fijo y scroll interno */
            <ScrollView
              horizontal={true}
              showsHorizontalScrollIndicator={true}
              contentContainerStyle={{ minWidth: '100%' }}
            >
              <View style={{ flex: 1, minWidth: 880, display: 'flex', flexDirection: 'column' }}>
                {/* Encabezado fijo de la tabla */}
                <View style={[estilosBase.filaCabeceraTabla, { backgroundColor: paleta.superficieSuave, borderBottomColor: paleta.borde }]}>
                  <Text style={[estilosBase.cabeceraColumna, { flex: 2.4, color: paleta.textoSuave }]}>
                    USUARIO
                  </Text>
                  <Text style={[estilosBase.cabeceraColumna, { flex: 1.1, color: paleta.textoSuave }]}>
                    TELÉFONO
                  </Text>
                  <Text style={[estilosBase.cabeceraColumna, { flex: 1.1, color: paleta.textoSuave }]}>
                    ROL
                  </Text>
                  <Text style={[estilosBase.cabeceraColumna, { flex: 1.5, color: paleta.textoSuave }]}>
                    EMPRESA
                  </Text>
                  <Text style={[estilosBase.cabeceraColumna, { flex: 1.4, color: paleta.textoSuave }]}>
                    ESTADO
                  </Text>
                  <Text style={[estilosBase.cabeceraColumna, { flex: 0.7, textAlign: 'center', color: paleta.textoSuave }]}>
                    ID
                  </Text>
                  <Text style={[estilosBase.cabeceraColumna, { width: 84, textAlign: 'right', color: paleta.textoSuave }]}>
                    ACCIONES
                  </Text>
                </View>

                {/* Cuerpo scrollable con altura máxima de 5 filas */}
                <ScrollView
                  style={{ maxHeight: 290 }}
                  showsVerticalScrollIndicator={true}
                  nestedScrollEnabled={true}
                >
                  {usuariosFiltrados.map((u, indice) => {
                    const estaActivo = u.activo ?? true;
                    const iniciales = `${(u.nombres || 'U')[0]}${(u.apellidos || '')[0] || ''}`.toUpperCase();
                    const esPropio = esUsuarioActual(u);
                    const esObjetivoDuenio = esUsuarioDuenio(u);

                    return (
                      <Pressable
                        key={u.usuarioId}
                        style={(estado: any) => [
                          estilosBase.filaDatoTabla,
                          {
                            borderBottomColor: paleta.borde,
                            borderBottomWidth: indice === usuariosFiltrados.length - 1 ? 0 : 1,
                            backgroundColor: estado.hovered ? paleta.hoverFila : paleta.superficie,
                          },
                        ]}
                      >
                        {/* Usuario: Avatar, Nombre y Correo */}
                        <View style={[estilosBase.celdaTabla, { flex: 2.4, flexDirection: 'row', alignItems: 'center', gap: 10 }]}>
                          <View style={[estilosBase.avatarTabla, { backgroundColor: paleta.superficieSuave }]}>
                            <Text style={[estilosBase.avatarTablaTexto, { color: paleta.texto }]}>
                              {iniciales}
                            </Text>
                          </View>
                          <View style={{ flex: 1 }}>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                              <Text style={[estilosBase.filaNombre, { color: paleta.texto }]} numberOfLines={1}>
                                {u.nombres} {u.apellidos}
                              </Text>
                              {esPropio && (
                                <View style={[estilosBase.badgeTu, { backgroundColor: paleta.primarioSuave, borderColor: paleta.primario }]}>
                                  <Text style={[estilosBase.badgeTuTexto, { color: paleta.primario }]}>Tú</Text>
                                </View>
                              )}
                            </View>
                            <Text style={[estilosBase.filaCorreo, { color: paleta.textoSuave }]} numberOfLines={1}>
                              {u.correo}
                            </Text>
                          </View>
                        </View>

                        {/* Teléfono */}
                        <View style={[estilosBase.celdaTabla, { flex: 1.1 }]}>
                          <Text style={[estilosBase.celdaTexto, { color: paleta.texto }]} numberOfLines={1}>
                            {u.celular || '—'}
                          </Text>
                        </View>

                        {/* Rol */}
                        <View style={[estilosBase.celdaTabla, { flex: 1.1, alignItems: 'flex-start' }]}>
                          <View style={[estilosBase.etiquetaRol, { backgroundColor: paleta.superficieSuave }]}>
                            <Text style={[estilosBase.etiquetaRolTexto, { color: paleta.texto }]}>
                              {u.perfil || 'Administrador'}
                            </Text>
                          </View>
                        </View>

                        {/* Empresa */}
                        <View style={[estilosBase.celdaTabla, { flex: 1.5 }]}>
                          <Text style={[estilosBase.celdaTexto, { color: paleta.textoSuave }]} numberOfLines={1}>
                            {u.empresaNombre || 'Inmobiliaria Geoventas'}
                          </Text>
                        </View>

                        {/* Estado: Interruptor + Punto + Texto juntos ordenadamente */}
                        <View style={[estilosBase.celdaTabla, { flex: 1.4, flexDirection: 'row', alignItems: 'center', gap: 8 }]}>
                          <Interruptor
                            valor={estaActivo}
                            alCambiar={() => handleToggleEstadoDirecto(u)}
                            etiqueta="Estado del usuario"
                            paleta={paleta}
                            deshabilitado={!puedeEditarUsuario(u) || esPropio}
                          />
                          <View style={[estilosBase.punto, { backgroundColor: estaActivo ? paleta.exito : paleta.bordeFuerte }]} />
                          <Text style={[estilosBase.textoEstado, { color: paleta.texto }]} numberOfLines={1}>
                            {estaActivo ? 'Activado' : 'Desactivado'}
                          </Text>
                        </View>

                        {/* Identificación (Badge centrado) */}
                        <View style={[estilosBase.celdaTabla, { flex: 0.7, alignItems: 'center' }]}>
                          <View style={[estilosBase.badgeId, { backgroundColor: paleta.superficieSuave, borderColor: paleta.borde }]}>
                            <Text style={[estilosBase.textoBadgeId, { color: paleta.textoSuave }]}>
                              #{u.usuarioId}
                            </Text>
                          </View>
                        </View>

                        {/* Acciones con tooltip y validación de permisos */}
                        <View style={[estilosBase.celdaTabla, { width: 84, flexDirection: 'row', justifyContent: 'flex-end', gap: 6 }]}>
                          <TouchableOpacity
                            onPress={() => handleAbrirEditar(u)}
                            disabled={!puedeEditarUsuario(u)}
                            style={[estilosBase.botonIconoAccion, { backgroundColor: paleta.superficieSuave }]}
                            accessibilityRole="button"
                            accessibilityLabel="Editar usuario"
                            {...({ title: 'Editar usuario' } as any)}
                          >
                            <Edit2 size={15} color={puedeEditarUsuario(u) ? paleta.texto : paleta.textoSuave} />
                          </TouchableOpacity>

                          {puedeGestionarUsuarios && (
                            <TouchableOpacity
                              onPress={() => handleConfirmarEliminar(u)}
                              disabled={!puedeEliminarUsuario(u)}
                              style={[
                                estilosBase.botonIconoAccion,
                                {
                                  backgroundColor: puedeEliminarUsuario(u) ? paleta.errorSuave : paleta.superficieSuave,
                                  opacity: puedeEliminarUsuario(u) ? 1 : 0.4,
                                },
                              ]}
                              accessibilityRole="button"
                              accessibilityLabel={
                                puedeEliminarUsuario(u)
                                  ? 'Eliminar usuario'
                                  : esPropio
                                    ? 'No puedes eliminar tu propia cuenta'
                                    : esObjetivoDuenio
                                      ? 'No se puede eliminar a un usuario con rol Dueño'
                                      : 'Tu rol no puede eliminar esta cuenta'
                              }
                              {...({
                                title: puedeEliminarUsuario(u)
                                  ? 'Eliminar usuario'
                                  : esPropio
                                    ? 'No puedes eliminar tu propia cuenta'
                                    : esObjetivoDuenio
                                      ? 'No se puede eliminar a un usuario con rol Dueño'
                                      : 'Tu rol no puede eliminar esta cuenta',
                              } as any)}
                            >
                              <Trash2 size={15} color={puedeEliminarUsuario(u) ? paleta.error : paleta.textoSuave} />
                            </TouchableOpacity>
                          )}
                        </View>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>
            </ScrollView>
          )}
        </View>
      </View>

      {/* ==================================================================== */}
      {/* 4. MODAL: DETALLES DE SESIÓN Y DISPOSITIVO                          */}
      {/* ==================================================================== */}
      <AppModal
        visible={modalDetallesDispositivo}
        onClose={() => setModalDetallesDispositivo(false)}
        size="md"
        title="Información de Sesión y Dispositivo"
        subtitle="Detalles técnicos capturados desde el entorno del cliente"
        icon={<Monitor size={20} color={paleta.primario} />}
        footer={
          <TouchableOpacity
            onPress={() => setModalDetallesDispositivo(false)}
            style={[estilosBase.botonModalAccionPrincipal, { backgroundColor: paleta.primario }]}
          >
            <Text style={estilosBase.botonModalAccionPrincipalTexto}>Entendido</Text>
          </TouchableOpacity>
        }
      >
        <AppModal.Body scrollable={true} style={{ maxHeight: 420 }}>
          <View style={{ gap: 14 }}>
            {/* Bloque: Cuenta y Sesión */}
            <View style={[estilosBase.seccionDetallesCaja, { backgroundColor: paleta.superficieSuave, borderColor: paleta.borde }]}>
              <Text style={[estilosBase.seccionDetallesTitulo, { color: paleta.primario }]}>
                USUARIO Y AUTENTICACIÓN
              </Text>
              <View style={{ gap: 8, marginTop: 6 }}>
                <View style={estilosBase.filaDetalleModal}>
                  <Text style={[estilosBase.detalleEtiqueta, { color: paleta.textoSuave }]}>Usuario autenticado:</Text>
                  <Text style={[estilosBase.detalleValor, { color: paleta.texto }]}>
                    {sessionUser.nombres ? `${sessionUser.nombres} ${sessionUser.apellidos || ''}`.trim() : sessionUser.nombre || 'Elvis del Águila'}
                  </Text>
                </View>
                <View style={estilosBase.filaDetalleModal}>
                  <Text style={[estilosBase.detalleEtiqueta, { color: paleta.textoSuave }]}>Correo electrónico:</Text>
                  <Text style={[estilosBase.detalleValor, { color: paleta.texto }]}>
                    {sessionUser.correo || sessionUser.email || 'edelaguila@gmail.com'}
                  </Text>
                </View>
                <View style={estilosBase.filaDetalleModal}>
                  <Text style={[estilosBase.detalleEtiqueta, { color: paleta.textoSuave }]}>Rol en el sistema:</Text>
                  <Text style={[estilosBase.detalleValor, { color: paleta.texto }]}>
                    {esDuenioActual ? 'Dueño / Propietario' : sessionUser.rol || sessionUser.perfil || 'Administrador'}
                  </Text>
                </View>
                <View style={estilosBase.filaDetalleModal}>
                  <Text style={[estilosBase.detalleEtiqueta, { color: paleta.textoSuave }]}>Empresa asignada:</Text>
                  <Text style={[estilosBase.detalleValor, { color: paleta.texto }]}>
                    {sessionUser.empresaNombre || 'Inmobiliaria Geoventas S.A.C.'}
                  </Text>
                </View>
                <View style={estilosBase.filaDetalleModal}>
                  <Text style={[estilosBase.detalleEtiqueta, { color: paleta.textoSuave }]}>Estado de sesión:</Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <View style={[estilosBase.puntoVerde, { backgroundColor: paleta.exito }]} />
                    <Text style={[estilosBase.detalleValor, { color: paleta.exito }]}>Sesión activa (Token válido)</Text>
                  </View>
                </View>
              </View>
            </View>

            {/* Bloque: Entorno y Dispositivo */}
            <View style={[estilosBase.seccionDetallesCaja, { backgroundColor: paleta.superficieSuave, borderColor: paleta.borde }]}>
              <Text style={[estilosBase.seccionDetallesTitulo, { color: paleta.primario }]}>
                DISPOSITIVO Y ENTORNO DE NAVEGACIÓN
              </Text>
              <View style={{ gap: 8, marginTop: 6 }}>
                <View style={estilosBase.filaDetalleModal}>
                  <Text style={[estilosBase.detalleEtiqueta, { color: paleta.textoSuave }]}>Tipo de dispositivo:</Text>
                  <Text style={[estilosBase.detalleValor, { color: paleta.texto }]}>{datosDispositivo.tipoDispositivo}</Text>
                </View>
                <View style={estilosBase.filaDetalleModal}>
                  <Text style={[estilosBase.detalleEtiqueta, { color: paleta.textoSuave }]}>Sistema operativo:</Text>
                  <Text style={[estilosBase.detalleValor, { color: paleta.texto }]}>{datosDispositivo.sistemaOperativo}</Text>
                </View>
                <View style={estilosBase.filaDetalleModal}>
                  <Text style={[estilosBase.detalleEtiqueta, { color: paleta.textoSuave }]}>Navegador web:</Text>
                  <Text style={[estilosBase.detalleValor, { color: paleta.texto }]}>{datosDispositivo.navegador}</Text>
                </View>
                <View style={estilosBase.filaDetalleModal}>
                  <Text style={[estilosBase.detalleEtiqueta, { color: paleta.textoSuave }]}>Resolución de pantalla:</Text>
                  <Text style={[estilosBase.detalleValor, { color: paleta.texto }]}>{anchoVentana} × {altoVentana} px</Text>
                </View>
                <View style={estilosBase.filaDetalleModal}>
                  <Text style={[estilosBase.detalleEtiqueta, { color: paleta.textoSuave }]}>Dirección IP:</Text>
                  <Text style={[estilosBase.detalleValor, { color: paleta.texto }]}>{datosDispositivo.direccionIp}</Text>
                </View>
                <View style={estilosBase.filaDetalleModal}>
                  <Text style={[estilosBase.detalleEtiqueta, { color: paleta.textoSuave }]}>Hora de inicio:</Text>
                  <Text style={[estilosBase.detalleValor, { color: paleta.texto }]}>{datosDispositivo.fechaInicioSesion}</Text>
                </View>
              </View>
            </View>

            {/* Bloque: User Agent */}
            <View>
              <Text style={[estilosBase.campoEtiqueta, { color: paleta.textoSuave, marginBottom: 4 }]}>
                Agente de usuario completo (User Agent):
              </Text>
              <View style={[estilosBase.cajaMonospace, { backgroundColor: paleta.superficieSuave, borderColor: paleta.borde }]}>
                <Text style={[estilosBase.textoMonospace, { color: paleta.texto }]}>
                  {datosDispositivo.agenteUsuario}
                </Text>
              </View>
            </View>
          </View>
        </AppModal.Body>
      </AppModal>

      {/* ==================================================================== */}
      {/* 5. MODAL: SELECCIÓN DE IDIOMA (3 IDIOMAS: ES, EN, PT)                */}
      {/* ==================================================================== */}
      <AppModal
        visible={modalIdiomaVisible}
        onClose={() => setModalIdiomaVisible(false)}
        size="sm"
        title="Seleccionar Idioma"
        subtitle="Elige el idioma preferido para la interfaz"
        icon={<Globe size={20} color={paleta.primario} />}
        footer={
          <View style={{ flexDirection: 'row', gap: 10, width: '100%', justifyContent: 'flex-end' }}>
            <TouchableOpacity
              onPress={() => setModalIdiomaVisible(false)}
              style={[estilosBase.botonModalAccionSecundario, { borderColor: paleta.borde }]}
            >
              <Text style={[estilosBase.botonModalAccionSecundarioTexto, { color: paleta.textoSuave }]}>
                Cancelar
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => {
                i18n.changeLanguage(idiomaSeleccionadoTemporal);
                setModalIdiomaVisible(false);
              }}
              style={[estilosBase.botonModalAccionPrincipal, { backgroundColor: paleta.primario }]}
            >
              <Text style={estilosBase.botonModalAccionPrincipalTexto}>Aplicar</Text>
            </TouchableOpacity>
          </View>
        }
      >
        <AppModal.Body>
          <View style={{ gap: 10, paddingVertical: 4 }}>
            {IDIOMAS_DISPONIBLES.map((idioma) => {
              const esSeleccionado = idioma.codigo === idiomaSeleccionadoTemporal;
              return (
                <TouchableOpacity
                  key={idioma.codigo}
                  onPress={() => setIdiomaSeleccionadoTemporal(idioma.codigo)}
                  activeOpacity={0.8}
                  style={[
                    estilosBase.tarjetaOpcionIdioma,
                    {
                      backgroundColor: esSeleccionado ? paleta.primarioSuave : paleta.superficie,
                      borderColor: esSeleccionado ? paleta.primario : paleta.borde,
                    },
                  ]}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 }}>
                    <FlagIcon code={idioma.codigoBandera} width={28} height={20} />
                    <View style={{ flex: 1 }}>
                      <Text
                        style={[
                          estilosBase.nombreIdiomaTexto,
                          {
                            color: esSeleccionado ? paleta.primario : paleta.texto,
                            fontWeight: esSeleccionado ? '700' : '500',
                          },
                        ]}
                      >
                        {idioma.nombre}
                      </Text>
                      <Text style={[estilosBase.subtituloIdiomaTexto, { color: paleta.textoSuave }]}>
                        {idioma.subtitulo}
                      </Text>
                    </View>
                  </View>
                  <View
                    style={[
                      estilosBase.radioCirculo,
                      {
                        borderColor: esSeleccionado ? paleta.primario : paleta.bordeFuerte,
                        backgroundColor: esSeleccionado ? paleta.primario : 'transparent',
                      },
                    ]}
                  >
                    {esSeleccionado && <View style={estilosBase.radioPuntoInterior} />}
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        </AppModal.Body>
      </AppModal>

      {/* ==================================================================== */}
      {/* 6. MODAL: CREAR / EDITAR USUARIO (MÁXIMO 5 FILAS CON SCROLL INTERNO) */}
      {/* ==================================================================== */}
      <AppModal
        visible={formModalVisible}
        onClose={() => setFormModalVisible(false)}
        size="lg"
        title={editingUserId ? t('gestionUsuarios.modalEditTitle', 'Editar Usuario') : t('gestionUsuarios.modalCreateTitle', 'Crear Nuevo Usuario')}
        subtitle={
          editingUserId
            ? t('gestionUsuarios.modalEditSubtitle', 'Modificando datos del usuario #{{id}}', { id: editingUserId })
            : t('gestionUsuarios.modalCreateSubtitle', 'Complete los datos para registrar un usuario')
        }
        icon={editingUserId ? <Edit2 size={20} color={paleta.primario} /> : <UserPlus size={20} color={paleta.primario} />}
        footer={
          <View style={{ flexDirection: 'row', gap: 10, width: '100%', justifyContent: 'flex-end' }}>
            <TouchableOpacity
              onPress={() => setFormModalVisible(false)}
              style={[estilosBase.botonModalAccionSecundario, { borderColor: paleta.borde }]}
            >
              <Text style={[estilosBase.botonModalAccionSecundarioTexto, { color: paleta.textoSuave }]}>
                Cancelar
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={handleGuardar}
              disabled={isSaving}
              style={[estilosBase.botonModalAccionPrincipal, { backgroundColor: paleta.primario }]}
            >
              {isSaving ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text style={estilosBase.botonModalAccionPrincipalTexto}>
                  {editingUserId ? 'Guardar Cambios' : 'Guardar Usuario'}
                </Text>
              )}
            </TouchableOpacity>
          </View>
        }
      >
        <AppModal.Body scrollable={true} style={{ maxHeight: Math.min(680, Math.max(480, altoVentana - 140)) }}>
          <View style={{ gap: 14 }}>
          {/* Banner de error general si ocurre al guardar */}
          {!!erroresForm.general && (
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 8,
                padding: 12,
                borderRadius: 8,
                backgroundColor: 'rgba(239, 68, 68, 0.12)',
                borderWidth: 1,
                borderColor: paleta.error,
              }}
            >
              <AlertCircle size={18} color={paleta.error} />
              <Text style={{ flex: 1, color: paleta.error, fontSize: 13, fontWeight: '500' }}>
                {erroresForm.general}
              </Text>
              <TouchableOpacity onPress={() => setErroresForm((prev) => ({ ...prev, general: undefined }))}>
                <X size={15} color={paleta.error} />
              </TouchableOpacity>
            </View>
          )}

          {editingUserId && !puedeCambiarDatosAdministrativos && (
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'flex-start',
                gap: 8,
                padding: 12,
                borderRadius: 10,
                backgroundColor: paleta.primarioSuave,
              }}
            >
              <Info size={16} color={paleta.primario} />
              <Text style={{ flex: 1, color: paleta.texto, fontSize: 12, lineHeight: 18 }}>
                Puedes actualizar tus datos personales, pero no cambiar tu rol, empresa ni estado.
              </Text>
            </View>
          )}

          {/* Nombres y Apellidos */}
            <View style={{ flexDirection: esMovil ? 'column' : 'row', gap: 12 }}>
              <View style={{ flex: 1 }}>
                <Text style={[estilosBase.campoEtiqueta, { color: paleta.textoSuave }]}>
                  Nombre <Text style={{ color: paleta.error }}>*</Text>
                </Text>
                <View
                  style={[
                    estilosBase.campoInputWrap,
                    {
                      backgroundColor: paleta.campoFondo,
                      borderColor: erroresForm.nombres ? paleta.error : paleta.campoBorde,
                    },
                  ]}
                >
                  <User size={16} color={erroresForm.nombres ? paleta.error : paleta.textoSuave} />
                  <TextInput
                    style={[estilosBase.campoInput, { color: paleta.texto }]}
                    placeholder="Ingrese nombres"
                    value={nombres}
                    onChangeText={(val) => {
                      setNombres(val);
                      if (erroresForm.nombres) setErroresForm((prev) => ({ ...prev, nombres: undefined }));
                    }}
                    placeholderTextColor={paleta.textoSuave}
                  />
                </View>
                {!!erroresForm.nombres && (
                  <Text style={{ color: paleta.error, fontSize: 11, marginTop: 3 }}>
                    {erroresForm.nombres}
                  </Text>
                )}
              </View>

              <View style={{ flex: 1 }}>
                <Text style={[estilosBase.campoEtiqueta, { color: paleta.textoSuave }]}>
                  Apellidos <Text style={{ color: paleta.error }}>*</Text>
                </Text>
                <View
                  style={[
                    estilosBase.campoInputWrap,
                    {
                      backgroundColor: paleta.campoFondo,
                      borderColor: erroresForm.apellidos ? paleta.error : paleta.campoBorde,
                    },
                  ]}
                >
                  <User size={16} color={erroresForm.apellidos ? paleta.error : paleta.textoSuave} />
                  <TextInput
                    style={[estilosBase.campoInput, { color: paleta.texto }]}
                    placeholder="Ingrese apellidos"
                    value={apellidos}
                    onChangeText={(val) => {
                      setApellidos(val);
                      if (erroresForm.apellidos) setErroresForm((prev) => ({ ...prev, apellidos: undefined }));
                    }}
                    placeholderTextColor={paleta.textoSuave}
                  />
                </View>
                {!!erroresForm.apellidos && (
                  <Text style={{ color: paleta.error, fontSize: 11, marginTop: 3 }}>
                    {erroresForm.apellidos}
                  </Text>
                )}
              </View>
            </View>

            {/* Correo y Celular */}
            <View style={{ flexDirection: esMovil ? 'column' : 'row', gap: 12 }}>
              <View style={{ flex: 1.2 }}>
                <Text style={[estilosBase.campoEtiqueta, { color: paleta.textoSuave }]}>
                  Correo Electrónico <Text style={{ color: paleta.error }}>*</Text>
                </Text>
                <View
                  style={[
                    estilosBase.campoInputWrap,
                    {
                      backgroundColor: paleta.campoFondo,
                      borderColor: erroresForm.correo ? paleta.error : paleta.campoBorde,
                    },
                  ]}
                >
                  <Mail size={16} color={erroresForm.correo ? paleta.error : paleta.textoSuave} />
                  <TextInput
                    style={[estilosBase.campoInput, { color: paleta.texto }]}
                    placeholder="usuario@geoventas.pe"
                    value={correo}
                    onChangeText={(val) => {
                      setCorreo(val);
                      if (erroresForm.correo) setErroresForm((prev) => ({ ...prev, correo: undefined }));
                    }}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    placeholderTextColor={paleta.textoSuave}
                  />
                </View>
                {!!erroresForm.correo && (
                  <Text style={{ color: paleta.error, fontSize: 11, marginTop: 3 }}>
                    {erroresForm.correo}
                  </Text>
                )}
              </View>

              <View style={{ flex: 1 }}>
                <Text style={[estilosBase.campoEtiqueta, { color: paleta.textoSuave }]}>
                  Número de Celular
                </Text>
                <View style={[estilosBase.campoInputWrap, { backgroundColor: paleta.campoFondo, borderColor: paleta.campoBorde }]}>
                  <Phone size={16} color={paleta.textoSuave} />
                  <TextInput
                    style={[estilosBase.campoInput, { color: paleta.texto }]}
                    placeholder="9 dígitos (opcional)"
                    value={celular}
                    onChangeText={setCelular}
                    keyboardType="phone-pad"
                    placeholderTextColor={paleta.textoSuave}
                  />
                </View>
              </View>
            </View>

            {/* Perfil / Rol */}
            <View>
              <Text style={[estilosBase.campoEtiqueta, { color: paleta.textoSuave }]}>
                Perfil <Text style={{ color: paleta.error }}>*</Text>
              </Text>
              <View style={estilosBase.gridPerfiles}>
                {perfilesFormulario.map((p) => {
                  const IconComp = p.icon;
                  const esSeleccionado = perfil.toLowerCase() === p.id.toLowerCase();
                  return (
                    <TouchableOpacity
                      key={p.id}
                      disabled={!puedeCambiarDatosAdministrativos}
                      style={[
                        estilosBase.pillPerfil,
                        {
                          backgroundColor: esSeleccionado ? paleta.primarioSuave : paleta.superficie,
                          borderColor: esSeleccionado ? paleta.primario : paleta.borde,
                          opacity: puedeCambiarDatosAdministrativos ? 1 : 0.65,
                        },
                      ]}
                      onPress={() => setPerfil(p.id)}
                      activeOpacity={0.7}
                    >
                      <IconComp size={14} color={esSeleccionado ? paleta.primario : paleta.textoSuave} />
                      <Text
                        style={[
                          estilosBase.pillPerfilTexto,
                          {
                            color: esSeleccionado ? paleta.primario : paleta.texto,
                            fontWeight: esSeleccionado ? '600' : '400',
                          },
                        ]}
                      >
                        {p.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {/* Empresa asignada */}
            {empresas.length > 0 && (
              <View>
                <Text style={[estilosBase.campoEtiqueta, { color: paleta.textoSuave }]}>
                  Empresa Asignada <Text style={{ color: paleta.error }}>*</Text>
                </Text>
                <View style={estilosBase.gridPerfiles}>
                  {empresas.map((emp) => {
                    const esSeleccionado = empresaIdSeleccionada === emp.id;
                    return (
                      <TouchableOpacity
                        key={emp.id}
                        disabled={!puedeCambiarDatosAdministrativos}
                        style={[
                          estilosBase.pillPerfil,
                          {
                            backgroundColor: esSeleccionado ? paleta.primarioSuave : paleta.superficie,
                            borderColor: esSeleccionado ? paleta.primario : paleta.borde,
                            opacity: puedeCambiarDatosAdministrativos ? 1 : 0.65,
                          },
                        ]}
                        onPress={() => setEmpresaIdSeleccionada(emp.id)}
                        activeOpacity={0.7}
                      >
                        <Building2 size={14} color={esSeleccionado ? paleta.primario : paleta.textoSuave} />
                        <Text
                          style={[
                            estilosBase.pillPerfilTexto,
                            {
                              color: esSeleccionado ? paleta.primario : paleta.texto,
                              fontWeight: esSeleccionado ? '600' : '400',
                            },
                          ]}
                        >
                          {emp.nombre}
                        </Text>
                        {esSeleccionado && <Check size={13} color={paleta.primario} />}
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            )}

            {/* Contraseñas en 2 columnas en desktop */}
            <View style={{ flexDirection: esMovil ? 'column' : 'row', gap: 12 }}>
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
                  <Text style={[estilosBase.campoEtiqueta, { color: paleta.textoSuave, marginBottom: 0 }]}>
                    {editingUserId
                      ? t('gestionUsuarios.fieldPasswordNew', 'Nueva Contraseña (Opcional)')
                      : t('gestionUsuarios.fieldPassword', 'Contraseña')}{' '}
                    <Text style={{ color: paleta.error }}>{editingUserId ? '' : '*'}</Text>
                  </Text>
                  {!editingUserId && (
                    <TouchableOpacity
                      onPress={generarClaveSegura}
                      style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 2, paddingHorizontal: 8, borderRadius: 6, backgroundColor: paleta.primarioSuave }}
                    >
                      <Sparkles size={12} color={paleta.primario} />
                      <Text style={{ fontSize: 11, color: paleta.primario, fontWeight: '600' }}>
                        Generar clave
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>
                <View
                  style={[
                    estilosBase.campoInputWrap,
                    {
                      backgroundColor: paleta.campoFondo,
                      borderColor: erroresForm.clave ? paleta.error : paleta.campoBorde,
                    },
                  ]}
                >
                  <Lock size={16} color={erroresForm.clave ? paleta.error : paleta.textoSuave} />
                  <TextInput
                    style={[estilosBase.campoInput, { color: paleta.texto }]}
                    placeholder={
                      editingUserId
                        ? t('gestionUsuarios.placeholderPassKeep', 'Dejar en blanco para conservar actual')
                        : 'Mínimo 8 caracteres (Ej: Clave#2026)'
                    }
                    value={clave}
                    onChangeText={(val) => {
                      setClave(val);
                      if (erroresForm.clave) setErroresForm((prev) => ({ ...prev, clave: undefined }));
                    }}
                    secureTextEntry={!showPassword}
                    placeholderTextColor={paleta.textoSuave}
                  />
                  <TouchableOpacity onPress={() => setShowPassword(!showPassword)} style={{ padding: 4 }}>
                    {showPassword ? <EyeOff size={16} color={paleta.textoSuave} /> : <Eye size={16} color={paleta.textoSuave} />}
                  </TouchableOpacity>
                </View>
                {!!erroresForm.clave && (
                  <Text style={{ color: paleta.error, fontSize: 11, marginTop: 3 }}>
                    {erroresForm.clave}
                  </Text>
                )}
              </View>

              <View style={{ flex: 1 }}>
                <Text style={[estilosBase.campoEtiqueta, { color: paleta.textoSuave, marginBottom: 4 }]}>
                  {t('gestionUsuarios.fieldPasswordConfirm', 'Validar Contraseña')}{' '}
                  <Text style={{ color: paleta.error }}>{editingUserId && !clave ? '' : '*'}</Text>
                </Text>
                <View
                  style={[
                    estilosBase.campoInputWrap,
                    {
                      backgroundColor: paleta.campoFondo,
                      borderColor: erroresForm.confirmarClave ? paleta.error : paleta.campoBorde,
                    },
                  ]}
                >
                  <Lock size={16} color={erroresForm.confirmarClave ? paleta.error : paleta.textoSuave} />
                  <TextInput
                    style={[estilosBase.campoInput, { color: paleta.texto }]}
                    placeholder={t('gestionUsuarios.placeholderPassRepeat', 'Repita la contraseña')}
                    value={confirmarClave}
                    onChangeText={(val) => {
                      setConfirmarClave(val);
                      if (erroresForm.confirmarClave) setErroresForm((prev) => ({ ...prev, confirmarClave: undefined }));
                    }}
                    secureTextEntry={!showPassword}
                    placeholderTextColor={paleta.textoSuave}
                  />
                  <TouchableOpacity onPress={() => setShowPassword(!showPassword)} style={{ padding: 4 }}>
                    {showPassword ? <EyeOff size={16} color={paleta.textoSuave} /> : <Eye size={16} color={paleta.textoSuave} />}
                  </TouchableOpacity>
                </View>
                {!!erroresForm.confirmarClave && (
                  <Text style={{ color: paleta.error, fontSize: 11, marginTop: 3 }}>
                    {erroresForm.confirmarClave}
                  </Text>
                )}
              </View>
            </View>

            {/* Ayuda sobre requisitos de robustez */}
            {(!editingUserId || !!clave) && (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: -4 }}>
                <Info size={13} color={paleta.textoSuave} />
                <Text style={{ fontSize: 11.5, color: paleta.textoSuave, flex: 1 }}>
                  Mínimo 8 caracteres, al menos 1 mayúscula, 1 minúscula, 1 número y 1 símbolo especial (!@#$%*).
                </Text>
              </View>
            )}

            {/* Estado activado / desactivado */}
            <View
              style={[
                estilosBase.cajaEstadoFormulario,
                { backgroundColor: paleta.superficieSuave, borderColor: paleta.borde },
              ]}
            >
              <View style={{ flex: 1 }}>
                <Text style={[estilosBase.cajaEstadoTitulo, { color: paleta.texto }]}>
                  Estado de la Cuenta
                </Text>
                <Text style={[estilosBase.cajaEstadoDesc, { color: paleta.textoSuave }]}>
                  {activo
                    ? 'Usuario activo: cuenta habilitada para ingresar al sistema.'
                    : 'Usuario inactivo: el acceso al sistema se encuentra suspendido.'}
                </Text>
              </View>
              <Interruptor
                valor={activo}
                alCambiar={setActivo}
                etiqueta="Estado de la Cuenta"
                paleta={paleta}
                deshabilitado={!puedeCambiarDatosAdministrativos}
              />
            </View>
          </View>
        </AppModal.Body>
      </AppModal>

      {/* ==================================================================== */}
      {/* 7. MODAL DE CONFIRMACIÓN Y ALERTA (CUSTOM MODAL)                     */}
      {/* ==================================================================== */}
      <CustomModal
        visible={alertVisible}
        type={alertType}
        title={alertTitle}
        message={alertMessage}
        details={alertDetails}
        showCancel={showCancel}
        confirmText="Eliminar"
        cancelText="Cancelar"
        onClose={() => setAlertVisible(false)}
        onConfirm={showCancel ? ejecutarEliminar : undefined}
      />
    </View>
  );
}

const estilosBase = StyleSheet.create({
  contenedorPrincipal: {
    flex: 1,
    height: '100%',
    width: '100%',
    minHeight: 0,
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
    overflow: 'hidden',
    position: 'relative',
    ...(Platform.OS === 'web' ? ({ boxSizing: 'border-box' } as any) : {}),
  },

  telonFiltroTransparente: {
    ...(Platform.OS === 'web'
      ? ({
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          width: '100%',
          height: '100%',
          zIndex: 150,
          backgroundColor: 'transparent',
          cursor: 'default',
        } as any)
      : {
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          zIndex: 150,
          backgroundColor: 'transparent',
        }),
  },

  // 1. Encabezado de la página
  encabezado: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 2,
  },
  encabezadoTextos: {
    flexShrink: 1,
  },
  tituloPagina: {
    fontSize: 21,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  subtituloPagina: {
    fontSize: 13,
    marginTop: 2,
  },
  encabezadoAcciones: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flexWrap: 'wrap',
  },
  botonIdioma: {
    height: 38,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : {}),
  },
  botonIdiomaTexto: {
    fontSize: 13,
    fontWeight: '500',
  },
  botonCerrarSesion: {
    height: 38,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : {}),
  },
  botonCerrarSesionTexto: {
    fontSize: 13,
    fontWeight: '600',
  },
  botonSecundario: {
    width: 38,
    height: 38,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : {}),
  },
  botonPrimario: {
    height: 38,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 16,
    borderRadius: 8,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : {}),
  },
  botonPrimarioTexto: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
  },

  // 2. Bloque 1 - Usuario y dispositivo
  tarjetaBloque1: {
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  filaUsuarioDispositivo: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 14,
  },
  usuarioColumna: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatarUsuarioActual: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarIniciales: {
    fontSize: 14,
    fontWeight: '700',
  },
  nombreUsuarioActual: {
    fontSize: 14,
    fontWeight: '600',
  },
  correoUsuarioActual: {
    fontSize: 12,
  },
  empresaUsuarioActual: {
    fontSize: 12,
    fontWeight: '500',
  },
  insigniaRol: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
  },
  insigniaRolTexto: {
    fontSize: 11,
    fontWeight: '600',
  },
  separadorVertical: {
    width: 1,
    height: 32,
  },
  dispositivoInfoFila: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    flexWrap: 'wrap',
    flex: 1,
    justifyContent: 'flex-end',
  },
  itemMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  puntoVerde: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  textoMetaEtiqueta: {
    fontSize: 12,
  },
  textoMetaValor: {
    fontSize: 12,
    fontWeight: '500',
  },
  botonDetallesDispositivo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
    borderWidth: 1,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : {}),
  },
  botonDetallesDispositivoTexto: {
    fontSize: 11.5,
    fontWeight: '600',
  },

  // 3. Bloque 2 - Gestión de usuarios
  tarjetaBloque2: {
    flex: 1,
    minHeight: 0,
    borderRadius: 8,
    borderWidth: 1,
    padding: 14,
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
    position: 'relative',
    overflow: 'hidden',
  },

  // Métricas
  metricasFila: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 8,
    paddingVertical: 8,
  },
  metricaItem: {
    flex: 1,
    gap: 2,
  },
  indicadorColor: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  metricaEtiqueta: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.4,
  },
  metricaValor: {
    fontSize: 22,
    fontWeight: '700',
  },
  separadorMetrica: {
    width: 1,
    height: 30,
    marginHorizontal: 14,
  },

  // Barra de herramientas (Búsqueda + Filtros + Contador)
  barraHerramientas: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flexWrap: 'wrap',
    position: 'relative',
    zIndex: 180,
  },
  buscadorWrap: {
    flex: 1,
    minWidth: 220,
    height: 38,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
  },
  buscadorInput: {
    flex: 1,
    height: '100%',
    fontSize: 13,
    outlineStyle: 'none' as any,
  },
  filtrosGrupo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flexWrap: 'wrap',
    position: 'relative',
    zIndex: 190,
  },
  controlFiltro: {
    height: 38,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
    gap: 8,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : {}),
  },
  controlFiltroTexto: {
    fontSize: 13,
    fontWeight: '500',
  },
  menuFiltro: {
    position: 'absolute',
    top: 42,
    left: 0,
    minWidth: 180,
    borderRadius: 8,
    borderWidth: 1,
    paddingVertical: 4,
    zIndex: 9999,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.15,
    shadowRadius: 14,
    elevation: 20,
  },
  menuFiltroItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 8,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : {}),
  },
  menuFiltroItemTexto: {
    fontSize: 13,
  },
  textoContador: {
    fontSize: 13,
    fontWeight: '600',
    marginLeft: 'auto',
  },
  filaContadorMovil: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'flex-end',
    paddingTop: 2,
  },

  // Tabla con scroll interno
  tablaContenedorExterno: {
    flex: 1,
    minHeight: 0,
    borderRadius: 8,
    borderWidth: 1,
    overflow: 'hidden',
    position: 'relative',
    zIndex: 1,
  },
  filaCabeceraTabla: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 40,
    paddingHorizontal: 16,
    gap: 12,
    borderBottomWidth: 1,
    ...(Platform.OS === 'web' ? ({ position: 'sticky', top: 0, zIndex: 10 } as any) : {}),
  },
  cabeceraColumna: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  filaDatoTabla: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 52,
    paddingHorizontal: 16,
    gap: 12,
    ...(Platform.OS === 'web' ? ({ transition: 'background-color 120ms ease' } as any) : {}),
  },
  celdaTabla: {
    justifyContent: 'center',
  },
  avatarTabla: {
    width: 32,
    height: 32,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarTablaTexto: {
    fontSize: 12,
    fontWeight: '700',
  },
  filaNombre: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  badgeTu: {
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 4,
    borderWidth: 1,
  },
  badgeTuTexto: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  filaCorreo: {
    fontSize: 12,
    marginTop: 1,
  },
  celdaTexto: {
    fontSize: 13,
  },
  etiquetaRol: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
  },
  etiquetaRolTexto: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  punto: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  textoEstado: {
    fontSize: 12.5,
    fontWeight: '500',
  },
  badgeId: {
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: 4,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textoBadgeId: {
    fontSize: 12,
    fontWeight: '600',
  },
  botonIconoAccion: {
    width: 32,
    height: 32,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : {}),
  },

  // Móvil
  tarjetaUsuarioMovil: {
    borderRadius: 8,
    borderWidth: 1,
    padding: 12,
    gap: 10,
  },
  botonAccionMovil: {
    width: 44,
    height: 44,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  detallesTarjetaMovil: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  detalleItemTarjetaMovil: {
    flex: 1,
    minWidth: '45%',
  },
  detalleEtiquetaMovil: {
    fontSize: 10.5,
    fontWeight: '600',
  },
  detalleValorMovil: {
    fontSize: 12.5,
    fontWeight: '500',
    marginTop: 2,
  },
  pieTarjetaMovil: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    paddingTop: 8,
  },

  // Estados de carga y vacío
  estadoVacio: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
    gap: 8,
  },
  vacioTitulo: {
    fontSize: 15,
    fontWeight: '600',
  },
  vacioSubtitulo: {
    fontSize: 13,
    textAlign: 'center',
  },
  botonLimpiarFiltros: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 6,
    borderWidth: 1,
    marginTop: 6,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : {}),
  },
  botonLimpiarFiltrosTexto: {
    fontSize: 12.5,
    fontWeight: '600',
  },

  // Modales profesionales
  seccionDetallesCaja: {
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
  },
  seccionDetallesTitulo: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  filaDetalleModal: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 3,
    gap: 12,
  },
  detalleEtiqueta: {
    fontSize: 12.5,
    fontWeight: '500',
  },
  detalleValor: {
    fontSize: 12.5,
    fontWeight: '600',
    textAlign: 'right',
  },
  cajaMonospace: {
    padding: 10,
    borderRadius: 6,
    borderWidth: 1,
  },
  textoMonospace: {
    fontSize: 11,
    fontFamily: Platform.OS === 'web' ? 'monospace' : undefined,
    lineHeight: 16,
  },

  // Opciones de idioma
  tarjetaOpcionIdioma: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    borderRadius: 8,
    borderWidth: 1.5,
    gap: 12,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : {}),
  },
  nombreIdiomaTexto: {
    fontSize: 14,
  },
  subtituloIdiomaTexto: {
    fontSize: 11.5,
    marginTop: 1,
  },
  radioCirculo: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioPuntoInterior: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#FFFFFF',
  },

  // Botones de modales
  botonModalAccionPrincipal: {
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 6,
    minWidth: 95,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : {}),
  },
  botonModalAccionPrincipalTexto: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
  },
  botonModalAccionSecundario: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 6,
    borderWidth: 1,
    minWidth: 85,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : {}),
  },
  botonModalAccionSecundarioTexto: {
    fontSize: 13,
    fontWeight: '600',
  },

  // Campos de formulario
  campoEtiqueta: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 5,
  },
  campoInputWrap: {
    height: 38,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    borderRadius: 6,
    borderWidth: 1,
  },
  campoInput: {
    flex: 1,
    height: '100%',
    fontSize: 13,
    outlineStyle: 'none' as any,
  },
  gridPerfiles: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  pillPerfil: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    borderWidth: 1,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : {}),
  },
  pillPerfilTexto: {
    fontSize: 12,
  },
  cajaEstadoFormulario: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    gap: 12,
  },
  cajaEstadoTitulo: {
    fontSize: 13,
    fontWeight: '600',
  },
  cajaEstadoDesc: {
    fontSize: 11.5,
    marginTop: 2,
    lineHeight: 16,
  },
});