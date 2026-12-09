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
  Platform,
  Pressable,
} from 'react-native';
import { useResponsive } from '../hooks/useResponsive';
import {
  ShieldCheck,
  Search,
  User,
  Check,
  X,
  Save,
  Sliders,
  CheckCircle2,
  Lock,
  Unlock,
  Layers,
  Coins,
  DollarSign,
  Users,
  Grid,
  FileText,
  Printer,
  Palette,
  Trash2,
  Archive,
  Calculator,
  Building,
  ChevronDown,
  Wand2,
} from 'lucide-react-native';
import api from '../services/api';
import { emitirTresPitidos } from '../services/soundService';
import { useTheme } from '../services/themeService';
import { esRolGerente, SCREENS } from '../constants/Screens';
import { PRESETS_POR_ROL, normalizarRol } from '../services/permisosService';
import { getUserSession, saveUserSession } from '../services/sessionStorage';
import { Usuario } from '../types';

interface VentanaSistema {
  id: string;
  nombre: string;
  modulo: string;
  descripcion: string;
  icono: any;
}

const TODAS_LAS_VENTANAS: VentanaSistema[] = [
  // VISTAS PRINCIPALES
  {
    id: SCREENS.DASHBOARD,
    nombre: 'Inicio / Dashboard',
    modulo: 'VISTAS PRINCIPALES',
    descripcion: 'Resumen ejecutivo de ventas, cobros y mapa general.',
    icono: Layers,
  },

  // TESORERÍA
  {
    id: SCREENS.CAJA,
    nombre: 'Apertura y Cierre de Caja',
    modulo: 'TESORERÍA',
    descripcion: 'Gestión diaria de turnos, arqueos físicos y desgloses de efectivo.',
    icono: Coins,
  },
  {
    id: SCREENS.INGRESOS_DIARIOS,
    nombre: 'Ingresos ( Venta/Pago )',
    modulo: 'TESORERÍA',
    descripcion: 'Cobros diarios, abonos de clientes y pagos directos.',
    icono: DollarSign,
  },
  {
    id: SCREENS.PAGOS,
    nombre: 'Egresos y Gastos',
    modulo: 'TESORERÍA',
    descripcion: 'Control de egresos, gastos operativos y proveedores.',
    icono: DollarSign,
  },
  {
    id: SCREENS.PLANILLA_COMISION,
    nombre: 'Planilla Comisión',
    modulo: 'TESORERÍA',
    descripcion: 'Cálculo y liquidación de comisiones de asesores.',
    icono: FileText,
  },

  // ASESOR Y VENTAS
  {
    id: SCREENS.SIMULADOR_CREDITO,
    nombre: 'Simulador de Crédito',
    modulo: 'ASESOR Y VENTAS',
    descripcion: 'Cálculo de cronogramas, cuotas iniciales y financiamiento.',
    icono: Calculator,
  },
  {
    id: SCREENS.REGISTRO_PROYECTO,
    nombre: 'Proyectos Inmobiliarios',
    modulo: 'ASESOR Y VENTAS',
    descripcion: 'Catálogo de proyectos, ubicaciones y planos CAD.',
    icono: Building,
  },
  {
    id: SCREENS.GESTION_MANZANAS,
    nombre: 'Gestión de Manzanas',
    modulo: 'ASESOR Y VENTAS',
    descripcion: 'Organización de manzanas y sectores de cada proyecto.',
    icono: Grid,
  },
  {
    id: SCREENS.LOTES,
    nombre: 'Gestión de Lotes / Terrenos',
    modulo: 'ASESOR Y VENTAS',
    descripcion: 'Inventario de lotes, precios, áreas y estados (libre/reservado/vendido).',
    icono: Grid,
  },
  {
    id: SCREENS.CLIENTES,
    nombre: 'Clientes / Compradores',
    modulo: 'ASESOR Y VENTAS',
    descripcion: 'Registro de clientes, documentos de identidad y contactos.',
    icono: Users,
  },
  {
    id: SCREENS.REGISTRO_ASESOR,
    nombre: 'Asesores de Ventas',
    modulo: 'ASESOR Y VENTAS',
    descripcion: 'Equipo de asesores, comisiones y metas de ventas.',
    icono: User,
  },

  // INFORMES E IMPRESIONES
  {
    id: SCREENS.IMPRIMIR_LOTES,
    nombre: 'Informes de Terrenos',
    modulo: 'INFORMES E IMPRESIONES',
    descripcion: 'Reportes impresos y exportación de lotes disponibles.',
    icono: Printer,
  },
  {
    id: SCREENS.IMPRIMIR_CLIENTES,
    nombre: 'Informes de Clientes',
    modulo: 'INFORMES E IMPRESIONES',
    descripcion: 'Reporte de compradores y estados de cuenta.',
    icono: Printer,
  },
  {
    id: SCREENS.IMPRIMIR_PAGOS,
    nombre: 'Informes de Pagos',
    modulo: 'INFORMES E IMPRESIONES',
    descripcion: 'Histórico de recaudación y cobros por fechas.',
    icono: Printer,
  },
  {
    id: SCREENS.IMPRIMIR_ARQUEO,
    nombre: 'Reporte de Arqueo de Caja',
    modulo: 'INFORMES E IMPRESIONES',
    descripcion: 'Ticket de cierre de caja, desglose y descuadre.',
    icono: Printer,
  },
  {
    id: SCREENS.IMPRIMIR_EGRESOS,
    nombre: 'Reporte de Egresos',
    modulo: 'INFORMES E IMPRESIONES',
    descripcion: 'Control e impresión de gastos detallados y consolidados.',
    icono: Printer,
  },

  // TABLAS MAESTRAS
  {
    id: SCREENS.DEPARTAMENTOS,
    nombre: 'Departamentos',
    modulo: 'TABLAS MAESTRAS',
    descripcion: 'Departamentos deducidos de las provincias registradas.',
    icono: Building,
  },
  {
    id: SCREENS.PROVINCIAS,
    nombre: 'Ubicación Geográfica',
    modulo: 'TABLAS MAESTRAS',
    descripcion: 'Departamentos, provincias y distritos del Perú.',
    icono: Building,
  },
  {
    id: SCREENS.TRAMOS_COMISION,
    nombre: 'Tramos de Comisión',
    modulo: 'TABLAS MAESTRAS',
    descripcion: 'Porcentajes y escalas de comisiones por volumen.',
    icono: Sliders,
  },

  // CONFIGURACIÓN Y UTILIDADES
  {
    id: SCREENS.EMPRESA,
    nombre: 'Datos de la Empresa',
    modulo: 'CONFIGURACIÓN Y UTILIDADES',
    descripcion: 'Razón social, RUC, logo y cuentas bancarias.',
    icono: Building,
  },
  {
    id: SCREENS.GESTION_USUARIOS,
    nombre: 'Usuarios del Sistema',
    modulo: 'CONFIGURACIÓN Y UTILIDADES',
    descripcion: 'Administración de cuentas, correos y contraseñas.',
    icono: Users,
  },
  {
    id: SCREENS.PERFILES,
    nombre: 'Perfiles y Permisos',
    modulo: 'CONFIGURACIÓN Y UTILIDADES',
    descripcion: 'Control granular de encendido y apagado de ventanas por usuario.',
    icono: ShieldCheck,
  },
  {
    id: SCREENS.TEMA,
    nombre: 'Tema y Apariencia',
    modulo: 'CONFIGURACIÓN Y UTILIDADES',
    descripcion: 'Personalización de colores, modo oscuro y tipografías.',
    icono: Palette,
  },
  {
    id: SCREENS.LIMPIAR_DATOS,
    nombre: 'Limpiar Datos',
    modulo: 'CONFIGURACIÓN Y UTILIDADES',
    descripcion: 'Vaciado selectivo de transacciones o registros de prueba.',
    icono: Trash2,
  },
  {
    id: SCREENS.BACKUP_DB,
    nombre: 'Copia de Seguridad (.ZIP)',
    modulo: 'CONFIGURACIÓN Y UTILIDADES',
    descripcion: 'Exportación de respaldo de base de datos en archivo comprimido.',
    icono: Archive,
  },
];

// Etiquetas cortas para las pestañas de módulo
const ETIQUETA_MODULO: Record<string, string> = {
  'VISTAS PRINCIPALES': 'Principal',
  'TESORERÍA': 'Tesorería',
  'ASESOR Y VENTAS': 'Ventas',
  'INFORMES E IMPRESIONES': 'Informes',
  'TABLAS MAESTRAS': 'Maestras',
  'CONFIGURACIÓN Y UTILIDADES': 'Config.',
};

const ROLES = ['Administrador', 'Gerente', 'Cajero', 'Vendedor', 'Cliente'];

// Presets centralizados desde permisosService
const PRESET_ADMIN = PRESETS_POR_ROL.Administrador;
const PRESET_GERENTE = PRESETS_POR_ROL.Gerente;
const PRESET_CAJERO = PRESETS_POR_ROL.Cajero;
const PRESET_VENDEDOR = PRESETS_POR_ROL.Vendedor;
const PRESET_CLIENTE = PRESETS_POR_ROL.Cliente;

const ACCENT = '#0D9488';
const ON = '#10B981';
const OFF = '#64748B';

export const PerfilesScreen: React.FC = () => {
  const tema = useTheme();
  const tokens = tema.tokens;
  const { isMobile } = useResponsive();
  const esMovil = isMobile;

  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [cargando, setCargando] = useState<boolean>(true);
  const [guardando, setGuardando] = useState<boolean>(false);

  const [busqueda, setBusqueda] = useState<string>('');
  const [usuarioSeleccionado, setUsuarioSeleccionado] = useState<Usuario | null>(null);

  const [rolSeleccionado, setRolSeleccionado] = useState<string>('Vendedor');
  const [permisos, setPermisos] = useState<Record<string, boolean>>({});

  // UI
  const [moduloActivo, setModuloActivo] = useState<string>('TODOS');
  const [busquedaVentana, setBusquedaVentana] = useState<string>('');
  const [modalUsuarios, setModalUsuarios] = useState<boolean>(false);
  const [modalPresets, setModalPresets] = useState<boolean>(false);

  const cargarUsuarios = async () => {
    try {
      setCargando(true);
      const res = await api.getUsuarios();
      if (res && res.success && Array.isArray(res.data)) {
        setUsuarios(res.data);
        if (res.data.length > 0 && !usuarioSeleccionado) {
          seleccionarUsuario(res.data[0]);
        }
      }
    } catch (e) {
      console.error('Error al cargar usuarios:', e);
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    cargarUsuarios();
  }, []);

  const seleccionarUsuario = (u: Usuario) => {
    setUsuarioSeleccionado(u);
    const rolActual = u.perfil || 'Vendedor';
    setRolSeleccionado(rolActual);

    if (esRolGerente(rolActual)) {
      setPermisos(PRESET_GERENTE);
      return;
    }

    // Si tiene permisosJson guardados en BD, los cargamos
    if (u.permisosJson) {
      try {
        const parsed = JSON.parse(u.permisosJson);
        if (typeof parsed === 'object' && parsed !== null) {
          setPermisos(parsed);
          return;
        }
      } catch (e) {
        console.error('Error parseando permisosJson:', e);
      }
    }

    // Si no tiene permisosJson guardados, cargamos el preset según su rol
    if (rolActual.toLowerCase().includes('admin') || rolActual.toLowerCase().includes('gerente')) {
      setPermisos(PRESET_ADMIN);
    } else if (rolActual.toLowerCase().includes('cajer')) {
      setPermisos(PRESET_CAJERO);
    } else {
      setPermisos(PRESET_VENDEDOR);
    }
  };

  const usuariosFiltrados = useMemo(() => {
    if (!busqueda.trim()) return usuarios;
    const q = busqueda.toLowerCase().trim();
    return usuarios.filter(
      (u) =>
        (u.nombres && u.nombres.toLowerCase().includes(q)) ||
        (u.apellidos && u.apellidos.toLowerCase().includes(q)) ||
        (u.correo && u.correo.toLowerCase().includes(q)) ||
        (u.perfil && u.perfil.toLowerCase().includes(q))
    );
  }, [usuarios, busqueda]);

  const toggleVentana = (ventanaId: string) => {
    if (
      esRolGerente(rolSeleccionado) &&
      TODAS_LAS_VENTANAS.find((ventana) => ventana.id === ventanaId)?.modulo !== 'INFORMES E IMPRESIONES'
    ) {
      return;
    }

    setPermisos((prev) => ({
      ...prev,
      [ventanaId]: !prev[ventanaId],
    }));
  };

  const aplicarPreset = (tipo: 'admin' | 'vendedor' | 'gerente' | 'todos_on' | 'todos_off') => {
    if (tipo === 'admin') {
      setRolSeleccionado('Administrador');
      setPermisos(PRESET_ADMIN);
    } else if (tipo === 'vendedor') {
      setRolSeleccionado('Vendedor');
      setPermisos(PRESET_VENDEDOR);
    } else if (tipo === 'gerente') {
      setRolSeleccionado('Gerente');
      setPermisos(PRESET_GERENTE);
    } else if (tipo === 'todos_on') {
      setPermisos(esRolGerente(rolSeleccionado) ? PRESET_GERENTE : PRESET_ADMIN);
    } else {
      setPermisos({});
    }
  };

  const totalActivas = Object.values(permisos).filter(Boolean).length;

  const guardarPermisos = async () => {
    if (!usuarioSeleccionado) {
      VentanaModal.alerta('Atención', 'Seleccione un usuario para guardar.');
      return;
    }

    try {
      setGuardando(true);
      const permisosGuardar = esRolGerente(rolSeleccionado)
        ? Object.fromEntries(
            TODAS_LAS_VENTANAS
              .filter((ventana) => ventana.modulo === 'INFORMES E IMPRESIONES')
              .map((ventana) => [ventana.id, Boolean(permisos[ventana.id])])
          )
        : permisos;
      const payload: Partial<Usuario> = {
        correo: usuarioSeleccionado.correo,
        nombres: usuarioSeleccionado.nombres,
        apellidos: usuarioSeleccionado.apellidos,
        celular: usuarioSeleccionado.celular,
        activo: usuarioSeleccionado.activo,
        perfil: rolSeleccionado,
        permisosJson: JSON.stringify(permisosGuardar),
      };

      const res = await api.actualizarUsuario(usuarioSeleccionado.usuarioId, payload);
      if (res && res.success) {
        emitirTresPitidos();
        VentanaModal.alerta(
          '¡Guardado Exitoso!',
          `Se actualizaron los permisos y el rol a "${rolSeleccionado}" para ${usuarioSeleccionado.nombres} ${usuarioSeleccionado.apellidos}.`
        );
        // Actualizamos localmente el usuario seleccionado
        setUsuarioSeleccionado((prev) =>
          prev
            ? { ...prev, perfil: rolSeleccionado, permisosJson: JSON.stringify(permisosGuardar) }
            : null
        );
        // Si se modificó la cuenta activa actual, sincronizar sesión de inmediato
        try {
          const sesionActual = getUserSession();
          if (
            sesionActual &&
            (String(sesionActual.id) === String(usuarioSeleccionado.usuarioId) ||
              sesionActual.email === usuarioSeleccionado.correo)
          ) {
            const sesionActualizada = {
              ...sesionActual,
              rol: rolSeleccionado,
              role: rolSeleccionado,
              perfil: rolSeleccionado,
              permisosJson: JSON.stringify(permisosGuardar),
            };
            saveUserSession(sesionActualizada);
          }
        } catch {}

        // Refrescamos lista
        cargarUsuarios();
      } else {
        VentanaModal.alerta('Error', res?.message || 'No se pudieron guardar los permisos.');
      }
    } catch (e: any) {
      VentanaModal.alerta('Error', e?.message || 'Error de conexión.');
    } finally {
      setGuardando(false);
    }
  };

  // Agrupación de ventanas por módulo
  const modulosAgrupados = useMemo(() => {
    const mapa = new Map<string, VentanaSistema[]>();
    TODAS_LAS_VENTANAS.forEach((v) => {
      const lista = mapa.get(v.modulo) || [];
      lista.push(v);
      mapa.set(v.modulo, lista);
    });
    return Array.from(mapa.entries());
  }, []);

  const ventanasModulo = useMemo(() => {
    const base =
      moduloActivo === 'TODOS'
        ? TODAS_LAS_VENTANAS
        : modulosAgrupados.find(([m]) => m === moduloActivo)?.[1] || [];
    const q = busquedaVentana.toLowerCase().trim();
    if (!q) return base;
    return base.filter(
      (v) =>
        v.nombre.toLowerCase().includes(q) ||
        v.modulo.toLowerCase().includes(q) ||
        v.descripcion.toLowerCase().includes(q)
    );
  }, [modulosAgrupados, moduloActivo, busquedaVentana]);

  const elegirRol = (rol: string) => {
    setRolSeleccionado(rol);
    if (rol === 'Administrador') aplicarPreset('admin');
    else if (rol === 'Gerente') aplicarPreset('gerente');
    else if (rol === 'Cajero') setPermisos(PRESET_CAJERO);
    else aplicarPreset('vendedor');
  };

  // ───────── Sub-componentes de render ─────────

  const buscador = (
    <View style={[styles.searchBox, { borderColor: tokens.borde, backgroundColor: tokens.fondo }]}>
      <Search size={16} color={tokens.textoSecundario} />
      <TextInput
        style={[styles.searchInput, { color: tokens.texto }]}
        placeholder="Buscar usuario..."
        placeholderTextColor="#94A3B8"
        value={busqueda}
        onChangeText={setBusqueda}
      />
      {busqueda.length > 0 && (
        <TouchableOpacity onPress={() => setBusqueda('')}>
          <X size={14} color="#94A3B8" />
        </TouchableOpacity>
      )}
    </View>
  );

  const listaUsuarios = (alAbrir?: () => void) =>
    cargando ? (
      <View style={styles.loadingBox}>
        <ActivityIndicator size="small" color={ACCENT} />
        <Text style={{ marginLeft: 8, color: tokens.textoSecundario, fontSize: 12 }}>
          Cargando usuarios...
        </Text>
      </View>
    ) : (
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ gap: 4 }} keyboardShouldPersistTaps="handled">
        {usuariosFiltrados.length === 0 && (
          <Text style={{ color: tokens.textoSecundario, fontSize: 12, padding: 8 }}>
            Sin resultados.
          </Text>
        )}
        {usuariosFiltrados.map((u) => {
          const sel = usuarioSeleccionado?.usuarioId === u.usuarioId;
          return (
            <TouchableOpacity
              key={u.usuarioId}
              style={[
                styles.userRow,
                { backgroundColor: sel ? ACCENT + '18' : 'transparent', borderColor: sel ? ACCENT : 'transparent' },
              ]}
              onPress={() => {
                seleccionarUsuario(u);
                alAbrir?.();
              }}
              activeOpacity={0.7}
            >
              <View style={[styles.userAvatar, { backgroundColor: sel ? ACCENT : '#CBD5E1' }]}>
                <Text style={styles.userAvatarText}>{(u.nombres?.[0] || 'U').toUpperCase()}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text
                  numberOfLines={1}
                  style={[styles.userName, { color: tokens.texto, fontWeight: sel ? '700' : '500' }]}
                >
                  {u.nombres} {u.apellidos}
                </Text>
                <Text numberOfLines={1} style={[styles.userRole, { color: tokens.textoSecundario }]}>
                  {u.perfil || 'Usuario'}
                </Text>
              </View>
              {sel && <Check size={15} color={ACCENT} />}
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    );

  const nombreCompleto = usuarioSeleccionado
    ? `${usuarioSeleccionado.nombres} ${usuarioSeleccionado.apellidos}`
    : 'Seleccione un usuario';

  return (
    <View style={[styles.container, { backgroundColor: tokens.fondo }]}>
      {/* ═════ 1. ENCABEZADO ═════ */}
      <View style={[styles.header, { backgroundColor: tokens.superficie, borderColor: tokens.borde }]}>
        <View style={styles.headerIcon}>
          <ShieldCheck size={20} color={ACCENT} />
        </View>
        <View style={{ flex: 1 }}>
          <Text numberOfLines={1} style={[styles.headerTitle, { color: tokens.texto }]}>
            Perfiles y Permisos
          </Text>
          {!esMovil && (
            <Text numberOfLines={1} style={[styles.headerSubtitle, { color: tokens.textoSecundario }]}>
              Asigne un rol y encienda o apague el acceso a cada ventana del sistema.
            </Text>
          )}
        </View>

        <View style={[styles.counterPill, { borderColor: tokens.borde, backgroundColor: tokens.fondo }]}>
          <Text style={[styles.counterText, { color: tokens.texto }]}>
            {totalActivas}
            <Text style={{ color: tokens.textoSecundario }}> / {TODAS_LAS_VENTANAS.length}</Text>
          </Text>
        </View>

        <TouchableOpacity
          style={[styles.btnGuardar, { opacity: guardando || !usuarioSeleccionado ? 0.6 : 1 }]}
          onPress={guardarPermisos}
          disabled={guardando || !usuarioSeleccionado}
          activeOpacity={0.85}
        >
          {guardando ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <>
              <Save size={16} color="#FFFFFF" />
              {!esMovil && <Text style={styles.btnGuardarTexto}>Grabar</Text>}
            </>
          )}
        </TouchableOpacity>
      </View>

      {/* ═════ 2. CUERPO (maestro / detalle) ═════ */}
      <View style={[styles.body, { flexDirection: esMovil ? 'column' : 'row' }]}>
        {/* ── Usuarios ── */}
        {esMovil ? (
          <TouchableOpacity
            style={[styles.userSelector, { backgroundColor: tokens.superficie, borderColor: tokens.borde }]}
            onPress={() => setModalUsuarios(true)}
            activeOpacity={0.8}
          >
            <View style={[styles.userAvatar, { backgroundColor: ACCENT }]}>
              <Text style={styles.userAvatarText}>
                {(usuarioSeleccionado?.nombres?.[0] || 'U').toUpperCase()}
              </Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text numberOfLines={1} style={[styles.userName, { color: tokens.texto, fontWeight: '700' }]}>
                {nombreCompleto}
              </Text>
              <Text style={[styles.userRole, { color: tokens.textoSecundario }]}>
                {usuarioSeleccionado ? rolSeleccionado : 'Toque para elegir'}
              </Text>
            </View>
            <ChevronDown size={18} color={tokens.textoSecundario} />
          </TouchableOpacity>
        ) : (
          <View style={[styles.sidebar, { backgroundColor: tokens.superficie, borderColor: tokens.borde }]}>
            <Text style={[styles.eyebrow, { color: tokens.textoSecundario }]}>USUARIOS</Text>
            {buscador}
            {listaUsuarios()}
          </View>
        )}

        {/* ── Panel de permisos ── */}
        <View style={[styles.main, { backgroundColor: tokens.superficie, borderColor: tokens.borde }]}>
          {/* Rol + plantillas */}
          <View style={styles.mainTop}>
            <View style={[styles.segment, { borderColor: tokens.borde, backgroundColor: tokens.fondo }]}>
              {ROLES.map((rol) => {
                const activo = rolSeleccionado === rol;
                return (
                  <TouchableOpacity
                    key={rol}
                    style={[styles.segmentBtn, activo && { backgroundColor: ACCENT }]}
                    onPress={() => elegirRol(rol)}
                    activeOpacity={0.8}
                  >
                    <Text
                      numberOfLines={1}
                      style={[styles.segmentText, { color: activo ? '#FFFFFF' : tokens.texto }]}
                    >
                      {rol}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <TouchableOpacity
              style={[styles.iconBtn, { borderColor: tokens.borde, backgroundColor: tokens.fondo }]}
              onPress={() => setModalPresets(true)}
              activeOpacity={0.8}
            >
              <Wand2 size={16} color={ACCENT} />
              {!esMovil && <Text style={[styles.iconBtnText, { color: tokens.texto }]}>Plantillas</Text>}
            </TouchableOpacity>
          </View>

          {esRolGerente(rolSeleccionado) && (
            <Text style={[styles.hint, { color: tokens.textoSecundario }]}>
              El perfil Gerente solo accede a ventanas de reportes e impresiones.
            </Text>
          )}

          {/* Pestañas de módulo */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.tabsScroll}
            contentContainerStyle={styles.tabsContent}
          >
            <TouchableOpacity
              style={[
                styles.tab,
                {
                  borderColor: moduloActivo === 'TODOS' ? ACCENT : tokens.borde,
                  backgroundColor: moduloActivo === 'TODOS' ? ACCENT + '18' : 'transparent',
                },
              ]}
              onPress={() => setModuloActivo('TODOS')}
              activeOpacity={0.8}
            >
              <Text style={[styles.tabText, { color: moduloActivo === 'TODOS' ? ACCENT : tokens.texto }]}>
                Todos
              </Text>
              <View style={[styles.tabBadge, { backgroundColor: moduloActivo === 'TODOS' ? ACCENT : '#CBD5E1' }]}>
                <Text style={styles.tabBadgeText}>
                  {totalActivas}/{TODAS_LAS_VENTANAS.length}
                </Text>
              </View>
            </TouchableOpacity>
            {modulosAgrupados.map(([modulo, ventanas]) => {
              const activo = moduloActivo === modulo;
              const encendidas = ventanas.filter((v) => permisos[v.id]).length;
              return (
                <TouchableOpacity
                  key={modulo}
                  style={[
                    styles.tab,
                    {
                      borderColor: activo ? ACCENT : tokens.borde,
                      backgroundColor: activo ? ACCENT + '18' : 'transparent',
                    },
                  ]}
                  onPress={() => setModuloActivo(modulo)}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.tabText, { color: activo ? ACCENT : tokens.texto }]}>
                    {ETIQUETA_MODULO[modulo] || modulo}
                  </Text>
                  <View style={[styles.tabBadge, { backgroundColor: activo ? ACCENT : '#CBD5E1' }]}>
                    <Text style={styles.tabBadgeText}>
                      {encendidas}/{ventanas.length}
                    </Text>
                  </View>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {/* Buscador de ventanas */}
          <View style={[styles.searchBox, { borderColor: tokens.borde, backgroundColor: tokens.fondo }]}>
            <Search size={16} color={tokens.textoSecundario} />
            <TextInput
              style={[styles.searchInput, { color: tokens.texto }]}
              placeholder="Buscar ventana o módulo"
              placeholderTextColor="#94A3B8"
              value={busquedaVentana}
              onChangeText={setBusquedaVentana}
            />
            {busquedaVentana.length > 0 && (
              <TouchableOpacity onPress={() => setBusquedaVentana('')}>
                <X size={14} color="#94A3B8" />
              </TouchableOpacity>
            )}
          </View>

          {/* Tabla de ventanas */}
          <View style={[styles.tabla, { borderColor: tokens.borde }]}>
            <View style={[styles.tablaHead, { backgroundColor: tokens.fondo, borderBottomColor: tokens.borde }]}>
              <Text style={[styles.th, { flex: 1, color: tokens.textoSecundario }]}>VENTANA</Text>
              {!esMovil && (
                <Text style={[styles.th, { width: 190, color: tokens.textoSecundario }]}>MÓDULO</Text>
              )}
              <Text style={[styles.th, { width: 64, textAlign: 'center', color: tokens.textoSecundario }]}>
                ESTADO
              </Text>
            </View>

            <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator>
              {ventanasModulo.length === 0 && (
                <Text style={{ color: tokens.textoSecundario, fontSize: 12.5, padding: 16 }}>
                  Sin resultados.
                </Text>
              )}
              {ventanasModulo.map((v) => {
                const encendido = Boolean(permisos[v.id]);
                const bloqueada = esRolGerente(rolSeleccionado) && v.modulo !== 'INFORMES E IMPRESIONES';
                const Icono = v.icono;
                return (
                  <TouchableOpacity
                    key={v.id}
                    disabled={bloqueada}
                    style={[
                      styles.fila,
                      {
                        borderBottomColor: tokens.borde,
                        backgroundColor: encendido ? (tema.id === 'oscuro' ? '#064E3B22' : '#F0FDF4') : 'transparent',
                        opacity: bloqueada ? 0.5 : 1,
                      },
                    ]}
                    onPress={() => toggleVentana(v.id)}
                    activeOpacity={0.7}
                  >
                    <View style={styles.celdaNombre}>
                      <View style={[styles.filaIcono, { backgroundColor: encendido ? ON + '22' : tokens.fondo }]}>
                        <Icono size={16} color={encendido ? ON : OFF} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text numberOfLines={1} style={[styles.ventanaNombre, { color: tokens.texto }]}>
                          {v.nombre}
                        </Text>
                        <Text numberOfLines={1} style={[styles.ventanaDesc, { color: tokens.textoSecundario }]}>
                          {v.descripcion}
                        </Text>
                      </View>
                    </View>

                    {!esMovil && (
                      <Text numberOfLines={1} style={[styles.celdaModulo, { color: tokens.textoSecundario }]}>
                        {ETIQUETA_MODULO[v.modulo] || v.modulo}
                      </Text>
                    )}

                    <View style={styles.celdaEstado}>
                      <View style={[styles.switchTrack, { backgroundColor: encendido ? ON : '#CBD5E1' }]}>
                        <View style={[styles.switchThumb, encendido ? styles.switchThumbOn : styles.switchThumbOff]} />
                      </View>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </View>

      {/* ═════ MODAL: selector de usuario (móvil) ═════ */}
      <AppModal legacyContent
        visible={modalUsuarios}
        transparent
        animationType="slide"
        onRequestClose={() => setModalUsuarios(false)}
      >
        <Pressable style={styles.backdrop} onPress={() => setModalUsuarios(false)}>
          <Pressable
            style={[styles.sheet, { backgroundColor: tokens.superficie, borderColor: tokens.borde }]}
            onPress={() => {}}
          >
            <View style={styles.sheetHeader}>
              <Text style={[styles.sheetTitle, { color: tokens.texto }]}>Seleccionar usuario</Text>
              <TouchableOpacity onPress={() => setModalUsuarios(false)}>
                <X size={20} color={tokens.textoSecundario} />
              </TouchableOpacity>
            </View>
            {buscador}
            <View style={{ height: 320 }}>{listaUsuarios(() => setModalUsuarios(false))}</View>
          </Pressable>
        </Pressable>
      </AppModal>

      {/* ═════ MODAL: plantillas / acciones rápidas ═════ */}
      <AppModal legacyContent
        visible={modalPresets}
        transparent
        animationType="fade"
        onRequestClose={() => setModalPresets(false)}
      >
        <Pressable style={[styles.backdrop, { justifyContent: 'center', padding: 20 }]} onPress={() => setModalPresets(false)}>
          <Pressable
            style={[styles.dialog, { backgroundColor: tokens.superficie, borderColor: tokens.borde }]}
            onPress={() => {}}
          >
            <View style={styles.sheetHeader}>
              <Text style={[styles.sheetTitle, { color: tokens.texto }]}>Plantillas rápidas</Text>
              <TouchableOpacity onPress={() => setModalPresets(false)}>
                <X size={20} color={tokens.textoSecundario} />
              </TouchableOpacity>
            </View>

            {[
              { k: 'todos_on', t: 'Encender todos', i: <CheckCircle2 size={16} color="#059669" /> },
              { k: 'todos_off', t: 'Apagar todos', i: <X size={16} color="#DC2626" /> },
              { k: 'admin', t: 'Cargar Administrador', i: <Lock size={16} color={ACCENT} /> },
              { k: 'vendedor', t: 'Cargar Vendedor', i: <Unlock size={16} color="#2563EB" /> },
              { k: 'gerente', t: 'Cargar Gerente (solo reportes)', i: <ShieldCheck size={16} color="#DB2777" /> },
            ].map((p) => (
              <TouchableOpacity
                key={p.k}
                style={[styles.presetRow, { borderColor: tokens.borde, backgroundColor: tokens.fondo }]}
                onPress={() => {
                  aplicarPreset(p.k as any);
                  setModalPresets(false);
                }}
                activeOpacity={0.8}
              >
                {p.i}
                <Text style={[styles.presetText, { color: tokens.texto }]}>{p.t}</Text>
              </TouchableOpacity>
            ))}
          </Pressable>
        </Pressable>
      </AppModal>
    </View>
  );
};

const styles = StyleSheet.create({
  // Contenedor fijo: ocupa la pantalla, sin scroll de página
  container: {
    flex: 1,
    padding: 12,
    gap: 12,
  },

  // Encabezado
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
  headerIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#CCFBF1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { fontSize: 16, fontWeight: '800', letterSpacing: 0.2 },
  headerSubtitle: { fontSize: 12, marginTop: 1 },
  counterPill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  counterText: { fontSize: 12.5, fontWeight: '800' },
  btnGuardar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minWidth: 40,
    height: 38,
    paddingHorizontal: 14,
    borderRadius: 8,
    backgroundColor: ACCENT,
  },
  btnGuardarTexto: { fontSize: 13.5, fontWeight: '700', color: '#FFFFFF' },

  // Cuerpo
  body: { flex: 1, gap: 12, minHeight: 0 },

  // Sidebar usuarios
  sidebar: {
    width: '100%',
    maxWidth: 270,
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    gap: 10,
  },
  eyebrow: { fontSize: 10.5, fontWeight: '800', letterSpacing: 0.8 },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    height: 36,
    borderRadius: 8,
    borderWidth: 1,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    height: '100%',
  },
  loadingBox: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12 },
  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 8,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
  },
  userAvatar: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  userAvatarText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  userName: { fontSize: 13 },
  userRole: { fontSize: 11, fontWeight: '600' },
  userSelector: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
  },

  // Panel principal
  main: {
    flex: 1,
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    gap: 10,
    minHeight: 0,
  },
  mainTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  segment: {
    flex: 1,
    flexDirection: 'row',
    padding: 3,
    borderRadius: 8,
    borderWidth: 1,
    gap: 2,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentText: { fontSize: 12.5, fontWeight: '700' },
  iconBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 38,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1,
  },
  iconBtnText: { fontSize: 12.5, fontWeight: '600' },
  hint: { fontSize: 11.5, lineHeight: 16 },

  // Pestañas
  tabsScroll: { flexGrow: 0 },
  tabsContent: { gap: 8, paddingVertical: 2 },
  tab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  tabText: { fontSize: 12.5, fontWeight: '700' },
  tabBadge: { paddingHorizontal: 6, paddingVertical: 1, borderRadius: 999 },
  tabBadgeText: { fontSize: 10, fontWeight: '800', color: '#FFFFFF' },

  // Tabla de ventanas
  tabla: {
    flex: 1,
    minHeight: 0,
    borderWidth: 1,
    borderRadius: 8,
    overflow: 'hidden',
  },
  tablaHead: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderBottomWidth: 1,
  },
  th: { fontSize: 10.5, fontWeight: '800', letterSpacing: 0.8 },
  fila: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  celdaNombre: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  celdaModulo: { width: 190, fontSize: 12.5, fontWeight: '500' },
  celdaEstado: { width: 64, alignItems: 'center' },
  filaIcono: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ventanaNombre: { fontSize: 13.5, fontWeight: '700' },
  ventanaDesc: { fontSize: 11.5, marginTop: 1 },

  // Switch
  switchTrack: {
    width: 44,
    height: 24,
    borderRadius: 12,
    justifyContent: 'center',
  },
  switchThumb: {
    position: 'absolute',
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
    elevation: 3,
  },
  switchThumbOn: { right: 3 },
  switchThumbOff: { left: 3 },

  // Modales
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.5)',
    justifyContent: 'flex-end',
  },
  sheet: {
    padding: 16,
    gap: 12,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    borderWidth: 1,
  },
  dialog: {
    alignSelf: 'center',
    width: '100%',
    maxWidth: 380,
    padding: 16,
    gap: 8,
    borderRadius: 14,
    borderWidth: 1,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  sheetTitle: { fontSize: 15, fontWeight: '800' },
  presetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: 8,
    borderWidth: 1,
  },
  presetText: { fontSize: 13.5, fontWeight: '600' },
});

export default PerfilesScreen;