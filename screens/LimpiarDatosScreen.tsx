// LimpiarDatosScreen.tsx

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
  } from 'react-native';
import {
  AlertTriangle,
  ChevronRight,
  Database,
  Eye,
  EyeOff,
  Layers,
  Lock,
  Power,
  RotateCcw,
  Search,
  Server,
  ShieldCheck,
  Trash2,
} from 'lucide-react-native';
import { api, invalidarCacheApi } from '../services/api';
import CustomModal from '../components/CustomModal';
import { AppModal } from '../components/ui/AppModal';
import { emitirTresPitidos as reproducirTresPitidos } from '../services/soundService';
import { useTheme } from '../services/themeService';
import { SCREENS } from '../constants/Screens';

// ─── Tipos e interfaces ───────────────────────────────────────

export interface LimpiarDatosScreenProps {
  onBack?: () => void;
  onNavigate?: (screenName: string, params?: any) => void;
}

interface ElementoEstadoTabla {
  id: string;
  name: string;
  label: string;
  count: number;
  category: string;
  isProtegida: boolean;
  icon: string;
}

interface DatosEstadoBaseDatos {
  motor: string;
  servidor: string;
  baseDatos: string;
  conectado: boolean;
  totalRegistrosOperativos: number;
  tablas: ElementoEstadoTabla[];
  fechaConsulta?: string;
}

type PanelModal = 'servidor' | 'acciones' | 'tablas' | null;
type ModoBorrado = 'seleccion' | 'total' | 'modular';

interface ObjetivoBorrado {
  modulo: string;
  nombre: string;
  tablas: string[];
  registros: number;
  incluirProyectos: boolean;
}

interface EstadoAviso {
  visible: boolean;
  title: string;
  message: string;
  type: 'success' | 'error';
}

interface PropiedadesBoton {
  texto: string;
  onPress: () => void;
  icono?: React.ReactNode;
  disabled?: boolean;
  peligro?: boolean;
  primario?: boolean;
  compacto?: boolean;
}

interface PropiedadesInterruptor {
  value: boolean;
  onValueChange: (valor: boolean) => void;
  disabled?: boolean;
  accessibilityLabel: string;
}

const MODULOS_SISTEMA = [
  { id: 'tesoreria', nombre: 'Tesorería y Finanzas' },
  { id: 'lotes', nombre: 'Lotes y Manzanas' },
  { id: 'planos', nombre: 'Planos CAD' },
  { id: 'clientes', nombre: 'Clientes y Prospectos' },
  { id: 'asesores', nombre: 'Asesores de Ventas' },
  { id: 'comisiones', nombre: 'Planillas y Tramos de Comisión' },
  { id: 'usuarios', nombre: 'Usuarios del Sistema y Accesos' },
  { id: 'tokens', nombre: 'Tokens de Sesión' },
  { id: 'ubicacion', nombre: 'Ubicación (Departamentos, Provincias, Distritos, Ciudades)' },
];

const formatoNumero = (valor: number) =>
  Number(valor || 0).toLocaleString('es-PE');

const normalizarTexto = (valor: string) =>
  valor
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

// ─── Controles compartidos reactivos al tema ─────────────────

function Boton({
  texto,
  onPress,
  icono,
  disabled = false,
  peligro = false,
  primario = false,
  compacto = false,
}: PropiedadesBoton) {
  const tema = useTheme();
  const esOscuro = tema.id === 'oscuro';

  const colorPrimario =
    tema.tokens?.primario ||
    tema.primaryColor ||
    (esOscuro ? '#3B82F6' : '#c0103a');
  const colorSuperficie =
    tema.tokens?.superficie ||
    tema.cardColor ||
    (esOscuro ? '#1C2024' : '#FFFFFF');
  const colorBorde =
    tema.tokens?.borde ||
    tema.borderColor ||
    (esOscuro ? '#2C3238' : '#eadcd4');
  const colorPeligro = tema.tokens?.error || '#DC2626';

  const fondoBoton = primario
    ? colorPrimario
    : peligro
      ? colorPeligro
      : colorSuperficie;

  const bordeBoton = primario
    ? colorPrimario
    : peligro
      ? colorPeligro
      : colorBorde;

  const colorTexto = primario || peligro ? '#FFFFFF' : colorPrimario;

  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={texto}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      activeOpacity={0.75}
      style={[
        estilos.boton,
        {
          backgroundColor: fondoBoton,
          borderColor: bordeBoton,
        },
        compacto && estilos.botonCompacto,
        disabled && estilos.deshabilitado,
      ]}
    >
      {icono}
      {!compacto && (
        <Text
          style={[
            estilos.botonTexto,
            { color: colorTexto },
          ]}
        >
          {texto}
        </Text>
      )}
    </TouchableOpacity>
  );
}

function Interruptor({
  value,
  onValueChange,
  disabled = false,
  accessibilityLabel,
}: PropiedadesInterruptor) {
  const tema = useTheme();
  const esOscuro = tema.id === 'oscuro';

  const colorEncendido =
    tema.tokens?.primario ||
    tema.primaryColor ||
    (esOscuro ? '#3B82F6' : '#c0103a');
  const colorApagado = esOscuro ? '#3E464F' : '#dccfc7';

  return (
    <TouchableOpacity
      accessibilityRole="switch"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ checked: value, disabled }}
      disabled={disabled}
      activeOpacity={0.8}
      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
      onPress={() => onValueChange(!value)}
      style={[
        estilos.interruptorToque,
        disabled && estilos.interruptorDeshabilitado,
      ]}
    >
      <View
        pointerEvents="none"
        style={[
          estilos.interruptorPista,
          {
            backgroundColor: value ? colorEncendido : colorApagado,
            borderColor: value ? colorEncendido : colorApagado,
          },
        ]}
      >
        <View
          style={[
            estilos.interruptorBoton,
            value
              ? estilos.interruptorBotonEncendido
              : estilos.interruptorBotonApagado,
          ]}
        />
      </View>
    </TouchableOpacity>
  );
}

// ─── Pantalla principal ───────────────────────────────────────

export default function LimpiarDatosScreen({
  onBack,
  onNavigate,
}: LimpiarDatosScreenProps) {
  const { width, height } = useWindowDimensions();

  // Tema activo y tokens dinámicos con valores de referencia
  const tema = useTheme();
  const esOscuro = tema.id === 'oscuro';

  const colorVino =
    tema.tokens?.primario ||
    tema.primaryColor ||
    (esOscuro ? '#3B82F6' : '#c0103a');
  const colorBeige =
    tema.tokens?.tablaCabeceraFondo ||
    (esOscuro ? '#20252A' : '#f1e8e3');
  const colorBorde =
    tema.tokens?.borde ||
    tema.borderColor ||
    (esOscuro ? '#2C3238' : '#eadcd4');
  const colorBordeFuerte =
    tema.tokens?.bordeFuerte ||
    (esOscuro ? '#3E464F' : '#c0103a');
  const colorTexto =
    tema.tokens?.texto ||
    tema.textColor ||
    (esOscuro ? '#E8EAED' : '#2a1810');
  const colorTextoSecundario =
    tema.tokens?.textoSuave ||
    tema.textSecondary ||
    (esOscuro ? '#9AA3AD' : '#5a4038');
  const colorMonoMuted = esOscuro ? '#9AA3AD' : '#8a7066';
  const colorRosaSuave =
    tema.tokens?.primarioSuave ||
    (esOscuro ? 'rgba(59, 130, 246, 0.16)' : '#fbe3e8');
  const colorBuscadorFondo =
    tema.tokens?.superficieSuave ||
    (esOscuro ? '#20252A' : '#faf5f2');

  const colorFondo =
    tema.tokens?.fondo ||
    tema.backgroundColor ||
    (esOscuro ? '#14171A' : '#F4F7FC');
  const colorSuperficie =
    tema.tokens?.superficie ||
    tema.cardColor ||
    (esOscuro ? '#1C2024' : '#FFFFFF');
  const colorSuperficieSuave =
    tema.tokens?.superficieSuave ||
    (esOscuro ? '#20252A' : '#faf5f2');

  const colorPrimario = colorVino;
  const colorPrimarioSuave = colorRosaSuave;

  const colorExito =
    tema.tokens?.exito || (esOscuro ? '#10B981' : '#1F5A3F');
  const colorPeligro = tema.tokens?.error || '#DC2626';
  const colorPeligroSuave =
    tema.tokens?.errorSuave ||
    (esOscuro ? 'rgba(239, 68, 68, 0.15)' : '#FFF2F4');
  const colorPeligroBorde = esOscuro ? '#7F1D1D' : '#F0D1D7';
  const colorCabeceraTabla = colorBeige;
  const colorFilaSeleccionada =
    tema.tokens?.seleccionFondo ||
    (esOscuro ? '#1E293B' : '#fbe3e8');

  const [anchoContenedor, setAnchoContenedor] = useState(width);
  const [datosBd, setDatosBd] = useState<DatosEstadoBaseDatos | null>(null);
  const [cargando, setCargando] = useState(true);
  const [limpiando, setLimpiando] = useState(false);
  const [progreso, setProgreso] = useState(0);
  const [etapaProgreso, setEtapaProgreso] = useState('');
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [limpiezaHabilitada, setLimpiezaHabilitada] = useState(false);
  const [incluirProyectos, setIncluirProyectos] = useState(true);
  const [incluirUsuarios, setIncluirUsuarios] = useState(true);
  const [modo, setModo] = useState<ModoBorrado>('seleccion');
  const [panel, setPanel] = useState<PanelModal>(null);
  const [seleccion, setSeleccion] = useState<Record<string, boolean>>({});
  const [filtro, setFiltro] = useState('');

  const [objetivo, setObjetivo] = useState<ObjetivoBorrado | null>(null);
  const [autorizacionVisible, setAutorizacionVisible] = useState(false);
  const [clave, setClave] = useState('');
  const [mostrarClave, setMostrarClave] = useState(false);
  const [errorAutorizacion, setErrorAutorizacion] = useState<string | null>(null);

  const [aviso, setAviso] = useState<EstadoAviso>({
    visible: false,
    title: '',
    message: '',
    type: 'success',
  });

  const montado = useRef(true);
  const consultando = useRef(false);
  const borrando = useRef(false);
  const scrollListaRef = useRef<any>(null);

  const movil = anchoContenedor < 640;
  const estrecho = anchoContenedor < 400;
  const compactoVertical = height < 560;

  // ─── Consulta de datos del servidor ─────────────────────────

  const cargarEstado = useCallback(async () => {
    if (consultando.current) return;

    consultando.current = true;
    setCargando(true);
    setErrorCarga(null);

    try {
      const respuesta = await api.getDatabaseStatus();

      if (
        !respuesta?.success ||
        !respuesta.data ||
        !Array.isArray(respuesta.data.tablas)
      ) {
        throw new Error(
          'No se pudo consultar el estado de la base de datos.',
        );
      }

      if (!montado.current) return;

      const datos = respuesta.data as DatosEstadoBaseDatos;
      setDatosBd(datos);

      if (!datos.conectado) {
        setLimpiezaHabilitada(false);
      }

      setSeleccion((anterior) => {
        const siguiente: Record<string, boolean> = {};

        datos.tablas.forEach((tabla) => {
          siguiente[tabla.name] = !!anterior[tabla.name];
        });

        return siguiente;
      });
    } catch (error: unknown) {
      if (!montado.current) return;

      setErrorCarga(
        error instanceof Error
          ? error.message
          : 'No se pudo conectar con el servidor.',
      );
      setLimpiezaHabilitada(false);
    } finally {
      consultando.current = false;

      if (montado.current) {
        setCargando(false);
      }
    }
  }, []);

  useEffect(() => {
    montado.current = true;
    void cargarEstado();

    return () => {
      montado.current = false;
    };
  }, [cargarEstado]);

  useEffect(() => {
    scrollListaRef.current?.scrollTo({ y: 0, animated: false });
  }, [filtro]);

  // ─── Cálculos de selección y filtros ────────────────────────

  const tablas = datosBd?.tablas ?? [];
  const seleccionadas = tablas.filter((tabla) => seleccion[tabla.name]);
  const nombresSeleccionados = seleccionadas.map((tabla) => tabla.name);

  const registrosSeleccionados = seleccionadas.reduce(
    (total, tabla) => total + (tabla.count || 0),
    0,
  );

  const todasSeleccionadas =
    tablas.length > 0 &&
    tablas.every((tabla) => !!seleccion[tabla.name]);

  const terminoFiltro = normalizarTexto(filtro);

  const tablasFiltradas = tablas.filter((tabla) =>
    normalizarTexto(
      `${tabla.label} ${tabla.name} ${tabla.category}`,
    ).includes(terminoFiltro),
  );

  const conectado = !!datosBd?.conectado && !errorCarga;
  const ocupado = cargando || limpiando;
  const puedeBorrar = conectado && limpiezaHabilitada && !ocupado;

  const estadoConexion = cargando
    ? 'Consultando'
    : conectado
      ? 'Conectado'
      : 'Sin conexión';

  const cambiarSeleccion = (nombre: string, valor: boolean) => {
    if (ocupado || autorizacionVisible) return;

    setSeleccion((anterior) => ({
      ...anterior,
      [nombre]: valor,
    }));
  };

  const seleccionarGrupo = (tipo: 'todas' | 'operativas' | 'ninguna') => {
    if (ocupado || autorizacionVisible) return;

    const siguiente: Record<string, boolean> = {};

    tablas.forEach((tabla) => {
      siguiente[tabla.name] =
        tipo === 'todas' ||
        (tipo === 'operativas' && !tabla.isProtegida);
    });

    setSeleccion(siguiente);
  };

  // ─── Confirmación y ejecución de borrado ────────────────────

  const solicitarConfirmacion = (modulo: string, nombre: string) => {
    if (!puedeBorrar || borrando.current) return;

    if (
      modulo === 'seleccionadas' &&
      nombresSeleccionados.length === 0
    ) {
      return;
    }

    setObjetivo({
      modulo,
      nombre,
      tablas: [...nombresSeleccionados],
      registros: registrosSeleccionados,
      incluirProyectos,
    });

    setClave('');
    setMostrarClave(false);
    setErrorAutorizacion(null);
    setPanel(null);
    setAutorizacionVisible(true);
  };

  const cerrarAutorizacion = () => {
    if (borrando.current) return;

    setAutorizacionVisible(false);
    setClave('');
    setMostrarClave(false);
    setErrorAutorizacion(null);
    setObjetivo(null);
  };

  const timerProgresoRef = useRef<any>(null);

  const ejecutarLimpieza = async () => {
    if (
      borrando.current ||
      !objetivo ||
      !autorizacionVisible ||
      cargando
    ) {
      return;
    }

    if (!limpiezaHabilitada || !conectado) {
      setErrorAutorizacion(
        'La limpieza no está habilitada o no hay conexión.',
      );
      return;
    }

    const claveConfirmacion = clave.trim();

    if (!claveConfirmacion) {
      setErrorAutorizacion('Ingrese la clave especial de seguridad.');
      return;
    }

    borrando.current = true;
    setLimpiando(true);
    setErrorAutorizacion(null);
    setProgreso(15);
    setEtapaProgreso('Iniciando borrado y preparando base de datos...');

    if (timerProgresoRef.current) clearInterval(timerProgresoRef.current);
    timerProgresoRef.current = setInterval(() => {
      setProgreso((prev) => {
        if (prev < 35) {
          setEtapaProgreso('Deshabilitando restricciones de integridad y triggers...');
          return prev + 10;
        }
        if (prev < 65) {
          setEtapaProgreso('Borrando tablas operativas, pagos, lotes y comisiones...');
          return prev + 8;
        }
        if (prev < 90) {
          setEtapaProgreso('Restableciendo correlativos y recalculando balances...');
          return prev + 4;
        }
        return prev;
      });
    }, 350);

    try {
      let respuesta;

      if (objetivo.modulo === 'all') {
        respuesta = await api.limpiarTablasPrincipales(
          objetivo.incluirProyectos ?? true,
          claveConfirmacion,
          (objetivo as any).incluirUsuarios ?? false,
        );
      } else if (objetivo.modulo === 'seleccionadas') {
        respuesta = await api.limpiarTablasSeleccionadas(
          objetivo.tablas,
          claveConfirmacion,
        );
      } else {
        respuesta = await api.limpiarModulo(
          objetivo.modulo,
          claveConfirmacion,
        );
      }

      if (timerProgresoRef.current) clearInterval(timerProgresoRef.current);

      if (!montado.current) return;

      if (!respuesta?.success) {
        setProgreso(0);
        setErrorAutorizacion(
          respuesta?.message ||
          'La operación no fue autorizada por el servidor.',
        );
        return;
      }

      // Animación al 100%
      setProgreso(100);
      setEtapaProgreso('¡Datos borrados exitosamente!');
      await new Promise((r) => setTimeout(r, 600));

      reproducirTresPitidos();

      setAutorizacionVisible(false);
      setClave('');
      setMostrarClave(false);
      setObjetivo(null);
      setLimpiezaHabilitada(false);
      setProgreso(0);
      setEtapaProgreso('');

      setAviso({
        visible: true,
        title: 'Datos borrados',
        message: 'datos borrados',
        type: 'success',
      });

      invalidarCacheApi();
      await cargarEstado();
    } catch (error: unknown) {
      if (timerProgresoRef.current) clearInterval(timerProgresoRef.current);
      setProgreso(0);
      setEtapaProgreso('');
      if (montado.current) {
        setErrorAutorizacion(
          error instanceof Error
            ? error.message
            : 'No se pudo completar la operación.',
        );
      }
    } finally {
      if (timerProgresoRef.current) clearInterval(timerProgresoRef.current);
      borrando.current = false;

      if (montado.current) {
        setLimpiando(false);
      }
    }
  };

  const cerrarAviso = () => {
    setAviso((anterior) => ({
      ...anterior,
      visible: false,
    }));
    // Recargar estado limpio de la base de datos
    void cargarEstado();
  };

  const tituloPanel =
    panel === 'acciones'
      ? 'Limpiar tablas'
      : panel === 'servidor'
        ? 'Servidor de base de datos'
        : 'Selección de tablas';

  const textoAdvertencia =
    objetivo?.modulo === 'all'
      ? `Se eliminarán los registros operativos${objetivo.incluirProyectos ? ', incluyendo los proyectos' : ''
      }. Esta acción no se puede revertir.`
      : objetivo?.modulo === 'seleccionadas'
        ? `Se vaciarán ${objetivo.tablas.length} tablas seleccionadas, con ${formatoNumero(
          objetivo.registros,
        )} registros según la última consulta. Esta acción no se puede revertir.`
        : `Se eliminarán los registros del módulo «${objetivo?.nombre ?? ''
        }». Esta acción no se puede revertir.`;

  const tarjetasControl = [
    {
      id: 'acciones' as const,
      titulo: movil ? 'Limpiar tablas' : 'Limpiar tablas',
      detalle: limpiezaHabilitada
        ? 'Acciones habilitadas'
        : 'Modo seguro activo',
      icono: <Trash2 size={20} color={colorPrimario} />,
    },
    {
      id: 'servidor' as const,
      titulo: movil ? 'Servidor BD' : 'Servidor de base de datos',
      detalle: estadoConexion,
      icono: <Server size={20} color={colorPrimario} />,
    },
    {
      id: 'tablas' as const,
      titulo: movil ? 'ON/OFF' : 'Tablas de encendido/apagado',
      detalle: `${seleccionadas.length} de ${tablas.length} seleccionadas`,
      icono: <Power size={20} color={colorPrimario} />,
    },
  ];

  return (
    <View
      style={[
        estilos.pantalla,
        {
          backgroundColor: colorFondo,
          maxHeight: height,
        },
      ]}
      onLayout={(evento) => {
        const nuevoAncho = evento.nativeEvent.layout.width;
        if (nuevoAncho > 0) {
          setAnchoContenedor(nuevoAncho);
        }
      }}
    >
      <View
        style={[
          estilos.contenido,
          movil && estilos.contenidoMovil,
          compactoVertical && estilos.contenidoCompacto,
        ]}
      >
        {/* Barra superior limpia con botón de actualización a la derecha */}
        <View style={estilos.barraAcciones}>
          <Boton
            texto="Actualizar"
            compacto={movil}
            disabled={ocupado}
            icono={
              cargando ? (
                <ActivityIndicator size="small" color={colorPrimario} />
              ) : (
                <RotateCcw size={16} color={colorPrimario} />
              )
            }
            onPress={() => void cargarEstado()}
          />
        </View>

        {/* Tarjetas superiores de control */}
        <View
          style={[
            estilos.controles,
            movil && estilos.controlesMovil,
          ]}
        >
          {tarjetasControl.map((control) => (
            <TouchableOpacity
              key={control.id}
              accessibilityRole="button"
              accessibilityLabel={`${control.titulo}. ${control.detalle}`}
              accessibilityHint="Abre las opciones en un panel modal"
              accessibilityState={{ disabled: limpiando }}
              disabled={limpiando}
              activeOpacity={0.75}
              onPress={() => {
                if (control.id === 'acciones' && seleccionadas.length === 0) {
                  setModo('total');
                }
                setPanel(control.id);
              }}
              style={[
                estilos.control,
                {
                  backgroundColor: colorSuperficie,
                  borderColor: colorBorde,
                },
                movil && estilos.controlMovil,
                compactoVertical && estilos.controlCompactoVertical,
                limpiando && estilos.deshabilitado,
              ]}
            >
              <View
                style={[
                  estilos.controlIcono,
                  { backgroundColor: colorPrimarioSuave },
                  movil && estilos.controlIconoMovil,
                ]}
              >
                {control.icono}
              </View>

              <View
                style={[
                  estilos.flex,
                  movil && estilos.controlTextoMovil,
                ]}
              >
                <Text
                  numberOfLines={2}
                  style={[
                    estilos.controlTitulo,
                    { color: colorTexto },
                    movil && estilos.controlTituloMovil,
                  ]}
                >
                  {control.titulo}
                </Text>

                {!movil && !compactoVertical && (
                  <Text
                    style={[
                      estilos.controlDetalle,
                      { color: colorTextoSecundario },
                    ]}
                    numberOfLines={1}
                  >
                    {control.detalle}
                  </Text>
                )}
              </View>

              {!movil && (
                <ChevronRight size={16} color={colorTextoSecundario} />
              )}
            </TouchableOpacity>
          ))}
        </View>

        {/* Catálogo de tablas con diseño compacto, responsivo y multiplataforma */}
        <View
          style={[
            estilos.catalogo,
            {
              backgroundColor: colorSuperficie,
              borderColor: colorBorde,
            },
          ]}
        >
          {/* 1. Encabezado de la tarjeta: padding vertical reducido (12px) */}
          <View
            style={[
              estilos.catalogoCabecera,
              {
                backgroundColor: colorSuperficie,
                borderBottomColor: colorBorde,
              },
            ]}
          >
            <View style={estilos.catalogoGrupoTitulo}>
              <Database size={16} color={colorVino} />

              <Text
                style={[estilos.seccionTitulo, { color: colorTexto }]}
                numberOfLines={1}
              >
                Catálogo de tablas
              </Text>

              <Text
                style={[
                  estilos.contador,
                  {
                    backgroundColor: colorBeige,
                    color: colorTextoSecundario,
                  },
                ]}
              >
                {tablas.length}
              </Text>
            </View>

            <Text
              style={[
                estilos.contadorSeleccion,
                {
                  backgroundColor: colorRosaSuave,
                  color: colorVino,
                },
              ]}
            >
              {movil
                ? `${seleccionadas.length} ON`
                : `${seleccionadas.length} seleccionados`}
            </Text>
          </View>

          {/* 2. Buscador: 32px de alto, radio 9px, fondo #faf5f2, texto a 13px, márgenes laterales 16px */}
          <View
            style={[
              estilos.busqueda,
              {
                backgroundColor: colorBuscadorFondo,
                borderColor: colorBorde,
              },
            ]}
          >
            <Search size={15} color={colorTextoSecundario} />

            <TextInput
              accessibilityLabel="Buscar tablas por nombre o categoría"
              placeholder="Buscar tabla o categoría"
              placeholderTextColor={colorTextoSecundario}
              value={filtro}
              onChangeText={setFiltro}
              autoCapitalize="none"
              autoCorrect={false}
              style={[estilos.input, { color: colorTexto }]}
            />

            {!!filtro && (
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Limpiar búsqueda"
                onPress={() => setFiltro('')}
                style={estilos.limpiarBusqueda}
              >
                <Text
                  style={[
                    estilos.textoEnlace,
                    { color: colorVino },
                  ]}
                >
                  Limpiar
                </Text>
              </TouchableOpacity>
            )}
          </View>

          {!!errorCarga && (
            <View
              style={[
                estilos.errorCarga,
                {
                  backgroundColor: colorPeligroSuave,
                  borderColor: colorPeligroBorde,
                },
              ]}
            >
              <AlertTriangle size={15} color={colorPeligro} />
              <Text
                style={[estilos.errorCargaTexto, { color: colorPeligro }]}
                numberOfLines={2}
              >
                {datosBd
                  ? 'No se pudo actualizar. Se muestra la última consulta.'
                  : errorCarga}
              </Text>
            </View>
          )}

          {/* 3. Encabezado de la tabla: 30px de alto, fondo beige, texto en mayúsculas a 11px */}
          {!movil && (
            <View
              style={[
                estilos.columnas,
                {
                  backgroundColor: colorBeige,
                  borderColor: colorBorde,
                },
              ]}
            >
              <Text
                style={[
                  estilos.textoColumna,
                  estilos.columnaTabla,
                  { color: colorTextoSecundario },
                ]}
              >
                TABLA
              </Text>

              <Text
                style={[
                  estilos.textoColumna,
                  estilos.columnaCategoria,
                  { color: colorTextoSecundario },
                ]}
              >
                CATEGORÍA
              </Text>

              <Text
                style={[
                  estilos.textoColumna,
                  estilos.columnaRegistros,
                  { color: colorTextoSecundario },
                ]}
              >
                REGISTROS
              </Text>

              <Text
                style={[
                  estilos.textoColumna,
                  estilos.columnaInterruptor,
                  { color: colorTextoSecundario },
                ]}
              >
                ON / OFF
              </Text>
            </View>
          )}

          {/* 4. Filas: 44px de alto, línea divisoria fina y hover suave */}
          <ScrollView
            ref={scrollListaRef}
            style={estilos.tablaScroll}
            contentContainerStyle={estilos.tablaContenido}
            showsVerticalScrollIndicator
            nestedScrollEnabled
            keyboardShouldPersistTaps="handled"
          >
            {cargando && !datosBd ? (
              <View
                style={[
                  estilos.vacio,
                  { height: 44 * 4 },
                ]}
              >
                <ActivityIndicator color={colorVino} />
                <Text style={[estilos.textoMuted, { color: colorTextoSecundario }]}>
                  Consultando tablas…
                </Text>
              </View>
            ) : tablasFiltradas.length === 0 ? (
              <View
                style={[
                  estilos.vacio,
                  { height: 44 * 4 },
                ]}
              >
                <Database size={22} color={colorTextoSecundario} />
                <Text style={[estilos.textoVacio, { color: colorTextoSecundario }]}>
                  {errorCarga
                    ? 'No hay datos disponibles.'
                    : filtro
                      ? 'No se encontraron coincidencias.'
                      : 'No hay tablas disponibles.'}
                </Text>
              </View>
            ) : (
              tablasFiltradas.map((tabla) => {
                const activa = !!seleccion[tabla.name];

                return (
                  <View
                    key={tabla.name}
                    style={[
                      estilos.filaTabla,
                      {
                        borderBottomColor: colorBorde,
                        backgroundColor: activa
                          ? colorFilaSeleccionada
                          : 'transparent',
                      },
                      movil && estilos.filaTablaMovil,
                    ]}
                  >
                    {/* Celda TABLA: ícono en cuadro de 26px con fondo beige + nombre y dbo.Nombre en la MISMA LÍNEA */}
                    <View style={estilos.columnaTablaContenido}>
                      <View
                        style={[
                          estilos.iconoFila,
                          { backgroundColor: colorBeige },
                        ]}
                      >
                        <Database size={13} color={colorTextoSecundario} />
                      </View>

                      <View style={estilos.nombreLinea}>
                        <Text
                          style={[
                            estilos.nombreTabla,
                            { color: colorTexto },
                          ]}
                          numberOfLines={1}
                        >
                          {tabla.label || tabla.name}
                        </Text>

                        <Text
                          style={[
                            estilos.tecnicoTabla,
                            { color: colorMonoMuted },
                          ]}
                          numberOfLines={1}
                        >
                          dbo.{tabla.name}
                        </Text>

                        {tabla.isProtegida && (
                          <Lock size={11} color={colorMonoMuted} />
                        )}
                      </View>
                    </View>

                    {/* Categoría a 12px */}
                    {!movil && (
                      <Text
                        style={[
                          estilos.textoCategoria,
                          estilos.columnaCategoria,
                          { color: colorTextoSecundario },
                        ]}
                        numberOfLines={1}
                      >
                        {tabla.category}
                      </Text>
                    )}

                    {/* Registros alineados a la derecha con números tabulares */}
                    <View
                      style={[
                        estilos.columnaRegistros,
                        movil && estilos.columnaRegistrosMovil,
                      ]}
                    >
                      <Text
                        style={[
                          estilos.contadorRegistros,
                          { color: colorTexto },
                        ]}
                        numberOfLines={1}
                      >
                        {formatoNumero(tabla.count)}
                      </Text>

                      {movil && (
                        <Text
                          style={[
                            estilos.etiquetaPequena,
                            { color: colorTextoSecundario },
                          ]}
                        >
                          reg.
                        </Text>
                      )}
                    </View>

                    {/* Interruptor alineado a la derecha, 34x20px, sin texto */}
                    <View style={estilos.columnaInterruptor}>
                      <Interruptor
                        accessibilityLabel={`Seleccionar ${tabla.label || tabla.name} para borrado`}
                        value={activa}
                        disabled={ocupado || autorizacionVisible}
                        onValueChange={(valor) =>
                          cambiarSeleccion(tabla.name, valor)
                        }
                      />
                    </View>
                  </View>
                );
              })
            )}
          </ScrollView>
        </View>
      </View>

      {/* Modal de servidor, acciones y selección */}
      <AppModal
        visible={panel !== null}
        onClose={() => setPanel(null)}
        size="sm"
        closeOnOverlayPress
      >
        <AppModal.Header
          title={tituloPanel}
          onClose={() => setPanel(null)}
          showCloseButton
        />

        <AppModal.Body scrollable>
          <View style={estilos.contenidoModal}>
            {panel === 'servidor' && (
              <>
                <View style={estilos.conexion}>
                  <View
                    style={[
                      estilos.puntoConexion,
                      {
                        backgroundColor: conectado
                          ? colorExito
                          : colorPeligro,
                      },
                    ]}
                  />
                  <Text
                    style={[
                      estilos.textoFuerte,
                      { color: colorTexto },
                    ]}
                  >
                    {estadoConexion}
                  </Text>
                </View>

                {[
                  ['Motor', datosBd?.motor || '—'],
                  ['Servidor', datosBd?.servidor || '—'],
                  ['Base de datos', datosBd?.baseDatos || '—'],
                  [
                    'Registros operativos',
                    formatoNumero(
                      datosBd?.totalRegistrosOperativos ?? 0,
                    ),
                  ],
                  ['Tablas', formatoNumero(tablas.length)],
                  [
                    'Última consulta',
                    datosBd?.fechaConsulta || '—',
                  ],
                ].map(([etiqueta, valor]) => (
                  <View
                    key={etiqueta}
                    style={[
                      estilos.filaMetadato,
                      { borderBottomColor: colorBorde },
                    ]}
                  >
                    <Text
                      style={[
                        estilos.textoMuted,
                        { color: colorTextoSecundario },
                      ]}
                    >
                      {etiqueta}
                    </Text>

                    <Text
                      selectable
                      style={[
                        estilos.valorMetadato,
                        { color: colorTexto },
                      ]}
                    >
                      {valor}
                    </Text>
                  </View>
                ))}

                {!!errorCarga && (
                  <Text
                    style={[
                      estilos.textoError,
                      { color: colorPeligro },
                    ]}
                  >
                    {errorCarga}
                  </Text>
                )}

                <Boton
                  texto={
                    cargando
                      ? 'Consultando…'
                      : 'Actualizar estadísticas'
                  }
                  primario
                  disabled={ocupado}
                  icono={
                    cargando ? (
                      <ActivityIndicator
                        size="small"
                        color="#FFFFFF"
                      />
                    ) : (
                      <RotateCcw size={16} color="#FFFFFF" />
                    )
                  }
                  onPress={() => void cargarEstado()}
                />
              </>
            )}

            {panel === 'tablas' && (
              <>
                <Text
                  style={[
                    estilos.textoCuerpo,
                    { color: colorTexto },
                  ]}
                >
                  ON incluye la tabla en el borrado selectivo. OFF la excluye.
                </Text>

                <View
                  style={[
                    estilos.filaOpcion,
                    {
                      backgroundColor: colorSuperficieSuave,
                      borderColor: colorBorde,
                    },
                  ]}
                >
                  <View style={estilos.flex}>
                    <Text
                      style={[
                        estilos.textoFuerte,
                        { color: colorTexto },
                      ]}
                    >
                      Seleccionar todas
                    </Text>
                    <Text
                      style={[
                        estilos.textoMuted,
                        { color: colorTextoSecundario },
                      ]}
                    >
                      {seleccionadas.length} de {tablas.length} tablas
                    </Text>
                  </View>

                  <Interruptor
                    accessibilityLabel="Seleccionar todas las tablas"
                    value={todasSeleccionadas}
                    disabled={ocupado || !tablas.length}
                    onValueChange={(valor) =>
                      seleccionarGrupo(
                        valor ? 'todas' : 'ninguna',
                      )
                    }
                  />
                </View>

                <Boton
                  texto="Solo tablas operativas"
                  primario
                  icono={
                    <Layers size={16} color="#FFFFFF" />
                  }
                  disabled={ocupado || !tablas.length}
                  onPress={() =>
                    seleccionarGrupo('operativas')
                  }
                />

                <Boton
                  texto="Encender todas"
                  icono={
                    <Power size={16} color={colorPrimario} />
                  }
                  disabled={ocupado || !tablas.length}
                  onPress={() => seleccionarGrupo('todas')}
                />

                <Boton
                  texto="Apagar todas"
                  disabled={ocupado || !tablas.length}
                  onPress={() => seleccionarGrupo('ninguna')}
                />

                <Text
                  style={[
                    estilos.textoNota,
                    { color: colorTextoSecundario },
                  ]}
                >
                  Estos controles seleccionan tablas para borrar sus
                  registros; no activan ni desactivan tablas en el servidor.
                </Text>

                <View
                  style={[
                    estilos.notaProtegida,
                    {
                      backgroundColor: colorRosaSuave,
                      borderColor: colorBorde,
                    },
                  ]}
                >
                  <ShieldCheck
                    size={16}
                    color={colorPrimario}
                  />
                  <Text
                    style={[
                      estilos.textoNota,
                      estilos.flex,
                      { color: colorTextoSecundario },
                    ]}
                  >
                    El candado identifica tablas marcadas como protegidas por el
                    servidor. La API determina la autorización de borrado.
                  </Text>
                </View>
              </>
            )}

            {panel === 'acciones' && (
              <>
                <View
                  style={[
                    estilos.filaOpcion,
                    {
                      backgroundColor: limpiezaHabilitada
                        ? colorRosaSuave
                        : colorSuperficieSuave,
                      borderColor: limpiezaHabilitada
                        ? colorBordeFuerte
                        : colorBorde,
                    },
                  ]}
                >
                  <ShieldCheck
                    size={20}
                    color={colorPrimario}
                  />

                  <View style={estilos.flex}>
                    <Text
                      style={[
                        estilos.textoFuerte,
                        { color: colorTexto },
                      ]}
                    >
                      Habilitar limpieza
                    </Text>
                    <Text
                      style={[
                        estilos.textoMuted,
                        { color: colorTextoSecundario },
                      ]}
                    >
                      {limpiezaHabilitada
                        ? 'Acciones desbloqueadas'
                        : 'Modo seguro activo'}
                    </Text>
                  </View>

                  <Interruptor
                    accessibilityLabel="Habilitar acciones de limpieza"
                    value={limpiezaHabilitada}
                    disabled={ocupado || !conectado}
                    onValueChange={setLimpiezaHabilitada}
                  />
                </View>

                {!conectado && (
                  <Text
                    style={[
                      estilos.textoError,
                      { color: colorPeligro },
                    ]}
                  >
                    Se necesita conexión con la base de datos para habilitar la
                    limpieza.
                  </Text>
                )}

                <View
                  style={[
                    estilos.pestanas,
                    {
                      backgroundColor: colorSuperficieSuave,
                      borderColor: colorBorde,
                    },
                  ]}
                >
                  {(
                    [
                      ['seleccion', 'Selección'],
                      ['total', 'Total'],
                      ['modular', 'Módulos'],
                    ] as const
                  ).map(([valor, etiqueta]) => (
                    <TouchableOpacity
                      key={valor}
                      accessibilityRole="tab"
                      accessibilityState={{
                        selected: modo === valor,
                      }}
                      onPress={() => setModo(valor)}
                      activeOpacity={0.75}
                      style={[
                        estilos.pestana,
                        modo === valor && [
                          estilos.pestanaActiva,
                          {
                            backgroundColor: colorSuperficie,
                            borderColor: colorBordeFuerte,
                          },
                        ],
                      ]}
                    >
                      <Text
                        style={[
                          estilos.pestanaTexto,
                          {
                            color:
                              modo === valor
                                ? colorPrimario
                                : colorTextoSecundario,
                            fontWeight:
                              modo === valor ? '700' : '500',
                          },
                        ]}
                      >
                        {etiqueta}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                {modo === 'seleccion' && (
                  <>
                    <Text
                      style={[
                        estilos.textoFuerte,
                        { color: colorTexto },
                      ]}
                    >
                      Borrar tablas seleccionadas
                    </Text>

                    <View style={estilos.filaAccionesRapidas}>
                      <TouchableOpacity
                        style={[estilos.btnAccionRapida, { backgroundColor: colorSuperficieSuave, borderColor: colorBorde }]}
                        onPress={() => seleccionarGrupo('operativas')}
                      >
                        <Text style={[estilos.textoBtnRapido, { color: colorPrimario, fontWeight: '700' }]}>
                          ✓ Solo operativas
                        </Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={[estilos.btnAccionRapida, { backgroundColor: colorSuperficieSuave, borderColor: colorBorde }]}
                        onPress={() => seleccionarGrupo('todas')}
                      >
                        <Text style={[estilos.textoBtnRapido, { color: colorTexto, fontWeight: '700' }]}>
                          ✓ Todas ({tablas.length})
                        </Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={[estilos.btnAccionRapida, { backgroundColor: colorSuperficieSuave, borderColor: colorBorde }]}
                        onPress={() => seleccionarGrupo('ninguna')}
                      >
                        <Text style={[estilos.textoBtnRapido, { color: colorTextoSecundario }]}>
                          ✕ Ninguna
                        </Text>
                      </TouchableOpacity>
                    </View>

                    {!limpiezaHabilitada && (
                      <View
                        style={[
                          estilos.cajaAdvertencia,
                          {
                            backgroundColor: colorRosaSuave,
                            borderColor: colorBordeFuerte,
                            marginVertical: 4,
                          },
                        ]}
                      >
                        <AlertTriangle size={15} color={colorVino} />
                        <Text style={[estilos.textoAdvertencia, { color: colorVino, flex: 1 }]}>
                          Active el interruptor «Habilitar limpieza» arriba para desbloquear las acciones.
                        </Text>
                      </View>
                    )}

                    <View
                      style={[
                        estilos.filaResumen,
                        {
                          backgroundColor: colorSuperficieSuave,
                          borderColor: colorBorde,
                        },
                      ]}
                    >
                      <View style={estilos.itemResumen}>
                        <Text
                          style={[
                            estilos.valorResumen,
                            { color: colorPrimario },
                          ]}
                        >
                          {seleccionadas.length}
                        </Text>
                        <Text
                          style={[
                            estilos.textoMuted,
                            { color: colorTextoSecundario },
                          ]}
                        >
                          Tablas
                        </Text>
                      </View>

                      <View
                        style={[
                          estilos.divisorResumen,
                          { backgroundColor: colorBorde },
                        ]}
                      />

                      <View style={estilos.itemResumen}>
                        <Text
                          style={[
                            estilos.valorResumen,
                            { color: colorPrimario },
                          ]}
                        >
                          {formatoNumero(registrosSeleccionados)}
                        </Text>
                        <Text
                          style={[
                            estilos.textoMuted,
                            { color: colorTextoSecundario },
                          ]}
                        >
                          Registros
                        </Text>
                      </View>
                    </View>

                    {seleccionadas.some((tabla) => tabla.isProtegida) && (
                      <Text
                        style={[
                          estilos.textoError,
                          { color: colorPeligro },
                        ]}
                      >
                        La selección incluye tablas marcadas como protegidas.
                      </Text>
                    )}

                    <Boton
                      texto="Continuar con el borrado"
                      peligro
                      icono={<Trash2 size={16} color="#FFFFFF" />}
                      disabled={!puedeBorrar || !seleccionadas.length}
                      onPress={() =>
                        solicitarConfirmacion(
                          'seleccionadas',
                          'Tablas seleccionadas',
                        )
                      }
                    />
                  </>
                )}

                {modo === 'total' && (
                  <>
                    <Text
                      style={[
                        estilos.textoFuerte,
                        { color: colorTexto },
                      ]}
                    >
                      Blanqueo operativo completo
                    </Text>

                    {!limpiezaHabilitada && (
                      <View
                        style={[
                          estilos.cajaAdvertencia,
                          {
                            backgroundColor: colorRosaSuave,
                            borderColor: colorBordeFuerte,
                            marginVertical: 4,
                          },
                        ]}
                      >
                        <AlertTriangle size={15} color={colorVino} />
                        <Text style={[estilos.textoAdvertencia, { color: colorVino, flex: 1 }]}>
                          Active el interruptor «Habilitar limpieza» arriba para desbloquear las acciones.
                        </Text>
                      </View>
                    )}

                    <Text
                      style={[
                        estilos.textoCuerpo,
                        { color: colorTexto },
                      ]}
                    >
                      Registros operativos informados:{' '}
                      {formatoNumero(
                        datosBd?.totalRegistrosOperativos ?? 0,
                      )}
                      .
                    </Text>

                    <View
                      style={[
                        estilos.filaOpcion,
                        {
                          backgroundColor: colorSuperficieSuave,
                          borderColor: colorBorde,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          estilos.textoCuerpo,
                          estilos.flex,
                          { color: colorTexto },
                        ]}
                      >
                        Incluir proyectos
                      </Text>

                      <Interruptor
                        accessibilityLabel="Incluir proyectos en el borrado total"
                        value={incluirProyectos}
                        disabled={ocupado}
                        onValueChange={setIncluirProyectos}
                      />
                    </View>

                    <View
                      style={[
                        estilos.filaOpcion,
                        {
                          backgroundColor: colorSuperficieSuave,
                          borderColor: colorBorde,
                          marginTop: 8,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          estilos.textoCuerpo,
                          estilos.flex,
                          { color: colorTexto },
                        ]}
                      >
                        Incluir usuarios del sistema
                      </Text>

                      <Interruptor
                        accessibilityLabel="Incluir usuarios en el borrado total"
                        value={incluirUsuarios}
                        disabled={ocupado}
                        onValueChange={setIncluirUsuarios}
                      />
                    </View>

                    <Boton
                      texto="Blanquear tablas operativas"
                      peligro
                      icono={<Trash2 size={16} color="#FFFFFF" />}
                      disabled={!puedeBorrar}
                      onPress={() =>
                        solicitarConfirmacion(
                          'all',
                          'Todas las Tablas Operativas',
                        )
                      }
                    />
                  </>
                )}

                {modo === 'modular' && (
                  <View style={estilos.listaModulos}>
                    {MODULOS_SISTEMA.map((modulo) => (
                      <View
                        key={modulo.id}
                        style={[
                          estilos.filaModulo,
                          { borderBottomColor: colorBorde },
                        ]}
                      >
                        <Text
                          style={[
                            estilos.textoCuerpo,
                            estilos.flex,
                            { color: colorTexto },
                          ]}
                        >
                          {modulo.nombre}
                        </Text>

                        <Boton
                          texto={`Limpiar ${modulo.nombre}`}
                          compacto
                          disabled={!puedeBorrar}
                          icono={
                            <Trash2 size={16} color={colorPeligro} />
                          }
                          onPress={() =>
                            solicitarConfirmacion(
                              modulo.id,
                              modulo.nombre,
                            )
                          }
                        />
                      </View>
                    ))}
                  </View>
                )}

                <Text
                  style={[
                    estilos.textoNota,
                    { color: colorTextoSecundario },
                  ]}
                >
                  El borrado requiere la clave especial y confirmación explícita.
                </Text>
              </>
            )}
          </View>
        </AppModal.Body>
      </AppModal>

      {/* Modal de confirmación de borrado */}
      <AppModal
        visible={autorizacionVisible}
        onClose={cerrarAutorizacion}
        size="sm"
        closeOnOverlayPress={!limpiando}
      >
        <AppModal.Header
          title="Confirmar borrado"
          subtitle="Autorización requerida"
          icon={<Lock size={19} color={colorPeligro} />}
          onClose={cerrarAutorizacion}
          showCloseButton={!limpiando}
        />

        <AppModal.Body scrollable>
          <View style={estilos.contenidoModal}>
            {limpiando ? (
              <View style={estilos.cajaProgresoBorrado}>
                <View style={estilos.filaProgresoCabecera}>
                  <View
                    style={[
                      estilos.iconoProgresoContenedor,
                      { backgroundColor: colorPeligroSuave },
                    ]}
                  >
                    <ActivityIndicator size="small" color={colorPeligro} />
                  </View>
                  <View style={estilos.flex}>
                    <Text
                      style={[
                        estilos.tituloProgreso,
                        { color: colorTexto },
                      ]}
                    >
                      Borrando datos...
                    </Text>
                    <Text
                      style={[
                        estilos.subtituloProgreso,
                        { color: colorTextoSecundario },
                      ]}
                    >
                      {etapaProgreso || 'Procesando eliminación en la base de datos'}
                    </Text>
                  </View>
                  <Text
                    style={[
                      estilos.porcentajeProgreso,
                      { color: colorPeligro },
                    ]}
                  >
                    {progreso}%
                  </Text>
                </View>

                {/* Barra de progreso */}
                <View
                  style={[
                    estilos.barraProgresoFondo,
                    {
                      backgroundColor: esOscuro ? '#1F242C' : '#F1E8E3',
                      borderColor: colorBorde,
                    },
                  ]}
                >
                  <View
                    style={[
                      estilos.barraProgresoRelleno,
                      {
                        width: `${Math.min(Math.max(progreso, 5), 100)}%`,
                        backgroundColor: colorPeligro,
                      },
                    ]}
                  />
                </View>

                <Text
                  style={[
                    estilos.avisoProgresoPie,
                    { color: colorTextoSecundario },
                  ]}
                >
                  Por favor espere, no cierre la ventana mientras se completa la operación.
                </Text>
              </View>
            ) : (
              <>
                <View
                  style={[
                    estilos.cajaAdvertencia,
                    {
                      backgroundColor: colorPeligroSuave,
                      borderColor: colorPeligroBorde,
                    },
                  ]}
                >
                  <AlertTriangle size={18} color={colorPeligro} />
                  <Text
                    style={[
                      estilos.textoAdvertencia,
                      estilos.flex,
                      { color: colorPeligro },
                    ]}
                  >
                    {textoAdvertencia}
                  </Text>
                </View>

                {objetivo?.modulo === 'seleccionadas' && (
                  <View
                    style={[
                      estilos.listaObjetivos,
                      {
                        backgroundColor: colorSuperficieSuave,
                        borderColor: colorBorde,
                      },
                    ]}
                  >
                    {objetivo.tablas.map((nombre) => (
                      <Text
                        key={nombre}
                        style={[
                          estilos.nombreObjetivo,
                          { color: colorTextoSecundario },
                        ]}
                      >
                        dbo.{nombre}
                      </Text>
                    ))}
                  </View>
                )}

                <Text
                  style={[
                    estilos.textoFuerte,
                    { color: colorTexto },
                  ]}
                >
                  Clave especial de seguridad
                </Text>
                <Text style={{ fontSize: 12, color: colorTextoSecundario, marginTop: -2, marginBottom: 6 }}>
                  Claves autorizadas: <Text style={{ fontWeight: '700', color: colorTexto }}>ADMIN2026</Text> o contraseña del Owner (<Text style={{ fontWeight: '700', color: colorTexto }}>123</Text>)
                </Text>

                <View
                  style={[
                    estilos.campoClave,
                    {
                      backgroundColor: colorSuperficie,
                      borderColor: errorAutorizacion
                        ? colorPeligro
                        : colorBorde,
                    },
                  ]}
                >
                  <Lock size={16} color={colorTextoSecundario} />

                  <TextInput
                    accessibilityLabel="Clave especial de seguridad"
                    value={clave}
                    onChangeText={(valor) => {
                      setClave(valor);
                      setErrorAutorizacion(null);
                    }}
                    style={[estilos.input, { color: colorTexto }]}
                    placeholder="Ej: ADMIN2026 o 123"
                    placeholderTextColor={colorTextoSecundario}
                    secureTextEntry={!mostrarClave}
                    autoCapitalize="none"
                    autoCorrect={false}
                    editable={!limpiando}
                    onSubmitEditing={() => void ejecutarLimpieza()}
                  />

                  <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel={
                      mostrarClave ? 'Ocultar clave' : 'Mostrar clave'
                    }
                    disabled={limpiando}
                    onPress={() => setMostrarClave((anterior) => !anterior)}
                    style={estilos.botonOjo}
                  >
                    {mostrarClave ? (
                      <EyeOff size={18} color={colorTextoSecundario} />
                    ) : (
                      <Eye size={18} color={colorTextoSecundario} />
                    )}
                  </TouchableOpacity>
                </View>

                {!!errorAutorizacion && (
                  <Text
                    accessibilityLiveRegion="polite"
                    style={[
                      estilos.textoError,
                      { color: colorPeligro },
                    ]}
                  >
                    {errorAutorizacion}
                  </Text>
                )}
              </>
            )}
          </View>
        </AppModal.Body>

        <AppModal.Footer>
          <View style={estilos.pieModal}>
            <Boton
              texto="Cancelar"
              disabled={limpiando}
              onPress={cerrarAutorizacion}
            />

            <Boton
              texto={limpiando ? `Borrando (${progreso}%)` : 'Confirmar borrado'}
              peligro
              disabled={limpiando || !clave.trim()}
              icono={
                limpiando ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Trash2 size={15} color="#FFFFFF" />
                )
              }
              onPress={() => void ejecutarLimpieza()}
            />
          </View>
        </AppModal.Footer>
      </AppModal>

      <CustomModal
        visible={aviso.visible}
        title={aviso.title}
        message={aviso.message}
        type={aviso.type}
        showCancel={false}
        confirmText="Aceptar"
        onClose={cerrarAviso}
        onConfirm={cerrarAviso}
      />
    </View>
  );
}

// ─── Estilos estructurales ───────────────────────────────────

const estilos = StyleSheet.create({
  pantalla: {
    flex: 1,
    minHeight: 0,
    minWidth: 0,
    overflow: 'hidden',
  },
  contenido: {
    flex: 1,
    minHeight: 0,
    minWidth: 0,
    width: '100%',
    alignSelf: 'center',
    padding: 20,
    gap: 16,
    overflow: 'hidden',
  },
  contenidoMovil: {
    padding: 10,
    gap: 10,
  },
  contenidoCompacto: {
    paddingVertical: 6,
    gap: 8,
  },
  flex: {
    flex: 1,
    minWidth: 0,
  },

  // Barra superior de utilidades
  barraAcciones: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 10,
    flexShrink: 0,
  },

  // Botones
  boton: {
    minHeight: 38,
    paddingHorizontal: 14,
    paddingVertical: 7,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 8,
  },
  botonTexto: {
    fontSize: 12.5,
    fontWeight: '600',
    flexShrink: 1,
    textAlign: 'center',
  },
  botonCompacto: {
    width: 38,
    height: 38,
    paddingHorizontal: 0,
    paddingVertical: 0,
    flexShrink: 0,
  },
  deshabilitado: {
    opacity: 0.45,
  },

  // Interruptor compacto 34x20px sin texto dentro
  interruptorToque: {
    width: 34,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  interruptorDeshabilitado: {
    opacity: 0.4,
  },
  interruptorPista: {
    position: 'relative',
    width: 34,
    height: 20,
    borderRadius: 10,
    borderWidth: 1,
    justifyContent: 'center',
    flexShrink: 0,
  },
  interruptorBoton: {
    position: 'absolute',
    top: 1,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.15,
    shadowRadius: 1,
    elevation: 1,
  },
  interruptorBotonEncendido: {
    right: 1,
  },
  interruptorBotonApagado: {
    left: 1,
  },

  // Tarjetas superiores
  controles: {
    flexDirection: 'row',
    gap: 12,
    flexShrink: 0,
  },
  controlesMovil: {
    gap: 8,
  },
  control: {
    flex: 1,
    minWidth: 0,
    minHeight: 74,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderWidth: 1,
    borderRadius: 10,
  },
  controlMovil: {
    minHeight: 82,
    flexDirection: 'column',
    justifyContent: 'center',
    paddingHorizontal: 6,
    paddingVertical: 8,
    gap: 6,
  },
  controlCompactoVertical: {
    minHeight: 54,
    paddingVertical: 6,
    gap: 5,
  },
  controlIcono: {
    width: 38,
    height: 38,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  controlIconoMovil: {
    width: 24,
    height: 24,
    backgroundColor: 'transparent',
  },
  controlTextoMovil: {
    flex: 0,
    alignItems: 'center',
  },
  controlTitulo: {
    fontSize: 13,
    fontWeight: '700',
  },
  controlTituloMovil: {
    fontSize: 11,
    lineHeight: 14,
    textAlign: 'center',
  },
  controlDetalle: {
    marginTop: 3,
    fontSize: 11,
  },

  // ─── Catálogo de tablas (Diseño compacto y optimizado) ───
  catalogo: {
    flex: 1,
    minHeight: 280,
    minWidth: 0,
    borderWidth: 1,
    borderRadius: 10,
    overflow: 'hidden',
  },
  catalogoCabecera: {
    minHeight: 44,
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    flexShrink: 0,
    borderBottomWidth: 1,
  },
  catalogoGrupoTitulo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  seccionTitulo: {
    fontSize: 15,
    fontWeight: '500',
  },
  contador: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    fontSize: 11,
    fontWeight: '600',
  },
  contadorSeleccion: {
    fontSize: 11,
    fontWeight: '700',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 6,
  },
  busqueda: {
    height: 32,
    marginHorizontal: 16,
    marginVertical: 8,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 9,
    flexShrink: 0,
  },
  input: {
    flex: 1,
    minWidth: 0,
    height: '100%',
    paddingVertical: 0,
    fontSize: 13,
  },
  limpiarBusqueda: {
    minHeight: 28,
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  textoEnlace: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  errorCarga: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    marginHorizontal: 16,
    marginBottom: 8,
    borderRadius: 6,
  },
  errorCargaTexto: {
    flex: 1,
    fontSize: 11.5,
    fontWeight: '500',
  },
  columnas: {
    height: 30,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    flexShrink: 0,
  },
  textoColumna: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  columnaTabla: {
    flex: 1,
    minWidth: 0,
  },
  columnaCategoria: {
    width: 110,
  },
  columnaRegistros: {
    width: 70,
    alignItems: 'flex-end',
    flexShrink: 0,
  },
  columnaRegistrosMovil: {
    width: 50,
  },
  columnaInterruptor: {
    width: 64,
    flexShrink: 0,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  tablaScroll: {
    flex: 1,
    minHeight: 200,
  },
  tablaContenido: {
    flexGrow: 1,
  },
  filaTabla: {
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    flexShrink: 0,
  },
  filaTablaMovil: {
    paddingHorizontal: 10,
    gap: 8,
  },
  columnaTablaContenido: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconoFila: {
    width: 26,
    height: 26,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  nombreLinea: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  nombreTabla: {
    fontSize: 13.5,
    fontWeight: '500',
    flexShrink: 0,
  },
  tecnicoTabla: {
    fontSize: 11,
    fontFamily: Platform.OS === 'web' ? 'monospace' : undefined,
    flexShrink: 1,
  },
  textoCategoria: {
    fontSize: 12,
  },
  contadorRegistros: {
    fontSize: 12.5,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
    textAlign: 'right',
  },
  etiquetaPequena: {
    fontSize: 9,
  },
  vacio: {
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    gap: 12,
  },
  textoVacio: {
    fontSize: 12.5,
    lineHeight: 18,
    textAlign: 'center',
  },

  // Modales
  contenidoModal: {
    padding: 18,
    gap: 14,
  },
  textoCuerpo: {
    fontSize: 13,
    lineHeight: 20,
  },
  textoFuerte: {
    fontSize: 13,
    fontWeight: '600',
  },
  textoMuted: {
    fontSize: 12,
    lineHeight: 18,
  },
  textoNota: {
    fontSize: 11,
    lineHeight: 17,
  },
  conexion: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingBottom: 4,
  },
  puntoConexion: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  filaMetadato: {
    gap: 4,
    paddingBottom: 10,
    borderBottomWidth: 1,
  },
  valorMetadato: {
    fontSize: 13,
    fontWeight: '600',
    flexShrink: 1,
  },
  filaOpcion: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderWidth: 1,
    borderRadius: 8,
  },
  notaProtegida: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 9,
    padding: 11,
    borderWidth: 1,
    borderRadius: 8,
  },
  pestanas: {
    flexDirection: 'row',
    padding: 3,
    gap: 3,
    borderRadius: 8,
    borderWidth: 1,
  },
  pestana: {
    flex: 1,
    minHeight: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  pestanaActiva: {
    shadowOpacity: 0.05,
    elevation: 1,
  },
  pestanaTexto: {
    fontSize: 12,
  },
  filaAccionesRapidas: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 6,
    marginBottom: 8,
    flexWrap: 'wrap',
  },
  btnAccionRapida: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 7,
    borderWidth: 1,
  },
  textoBtnRapido: {
    fontSize: 12,
  },
  filaResumen: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderRadius: 8,
    gap: 16,
  },
  itemResumen: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  valorResumen: {
    fontSize: 20,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  divisorResumen: {
    width: 1,
    height: 32,
  },
  listaModulos: {
    gap: 0,
  },
  filaModulo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 8,
    borderBottomWidth: 1,
  },

  // Confirmación de clave
  cajaAdvertencia: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 12,
    borderWidth: 1,
    borderRadius: 8,
  },
  textoAdvertencia: {
    fontSize: 12,
    lineHeight: 18,
  },
  listaObjetivos: {
    gap: 5,
    padding: 10,
    borderRadius: 8,
    borderWidth: 1,
  },
  nombreObjetivo: {
    fontSize: 11,
    lineHeight: 16,
  },
  campoClave: {
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 12,
    gap: 8,
    borderRadius: 8,
    borderWidth: 1,
  },
  botonOjo: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  textoError: {
    fontSize: 12,
    lineHeight: 18,
  },
  pieModal: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'flex-end',
    flexWrap: 'wrap',
    gap: 8,
  },
  cajaProgresoBorrado: {
    paddingVertical: 10,
    paddingHorizontal: 4,
    gap: 14,
  },
  filaProgresoCabecera: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconoProgresoContenedor: {
    width: 38,
    height: 38,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tituloProgreso: {
    fontSize: 14,
    fontWeight: '700',
  },
  subtituloProgreso: {
    fontSize: 12,
    marginTop: 2,
  },
  porcentajeProgreso: {
    fontSize: 18,
    fontWeight: '800',
  },
  barraProgresoFondo: {
    height: 12,
    borderRadius: 6,
    borderWidth: 1,
    overflow: 'hidden',
    width: '100%',
  },
  barraProgresoRelleno: {
    height: '100%',
    borderRadius: 5,
  },
  avisoProgresoPie: {
    fontSize: 11,
    fontStyle: 'italic',
    textAlign: 'center',
  },
});