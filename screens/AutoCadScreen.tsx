import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  ActivityIndicator,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  DollarSign,
  Droplets,
  FileCode,
  Maximize2,
  Menu,
  MessageCircle,
  Minimize2,
  Plus,
  QrCode,
  RefreshCw,
  UploadCloud,
  Waves,
  Wifi,
  X,
  Zap,
} from 'lucide-react-native';
import QRCode from 'react-native-qrcode-svg';

import { Colors } from '../constants/Colors';
import { Layout } from '../constants/Layout';
import { Fonts } from '../constants/Typography';
import { api } from '../services/api';
import { planosService } from '../services/planosService';
import { useTheme } from '../services/themeService';
import {
  ArchivoPlano,
  Lote,
  LoteDetectado,
  Manzana,
  Proyecto,
  ResultadoProcesamientoPlano,
} from '../types';
import VisorPlanoVectorial from '../components/cad/VisorPlanoVectorial';
import ImportarPlanoModal from '../components/modals/ImportarPlanoModal';
import { formatManzanaTitle, formatMoney } from '../utils/format';

export interface AutoCadScreenProps {
  onNavigate?: (screenName: string, params?: any) => void;
  routeParams?: any;
}

type Estado = 'Disponible' | 'Reservado' | 'Vendido';
type ModalId = 'filtros' | 'disp' | 'etapa' | 'qr' | null;
type Rango = { min: number; max: number; label: string };

interface Seleccion {
  registro: Lote | null;
  plano: LoteDetectado | null;
}

interface Asesor {
  id: string;
  nombre: string;
  telefono: string;
  cargo?: string;
}

const VISOR_PUBLICO_BASE_URL = 'https://tu-dominio.com/visor';

const ESTADOS: { id: Estado; plural: string }[] = [
  { id: 'Disponible', plural: 'Disponibles' },
  { id: 'Reservado', plural: 'Reservados' },
  { id: 'Vendido', plural: 'Vendidos' },
];

const PALETA: Record<Estado, { fondo: string; texto: string; punto: string }> = {
  get Disponible() {
    return { fondo: Colors.tagDisponibleBg, texto: Colors.tagDisponibleText, punto: Colors.tagDisponibleText };
  },
  get Reservado() {
    return { fondo: Colors.tagReservadoBg, texto: Colors.tagReservadoText, punto: Colors.tagReservadoText };
  },
  get Vendido() {
    return { fondo: Colors.tagVendidoBg, texto: Colors.tagVendidoText, punto: Colors.tagVendidoText };
  },
};

function texto(valor: unknown): string {
  return valor == null ? '' : String(valor).trim();
}

function numero(valor: unknown): number | null {
  if (valor == null || texto(valor) === '') return null;

  const resultado =
    typeof valor === 'number'
      ? valor
      : Number(texto(valor).replace(',', '.'));

  return Number.isFinite(resultado) ? resultado : null;
}

function primerNumero(...valores: unknown[]): number | null {
  for (const valor of valores) {
    const resultado = numero(valor);
    if (resultado !== null) return resultado;
  }
  return null;
}

function extraerPrecioBase(textoRango?: string | null): number | null {
  if (!textoRango) return null;
  const match = String(textoRango).replace(/[S\$\/]/gi, '').match(/\d+(?:[.,]\d+)?/);
  if (!match) return null;
  const numLimpio = match[0].replace(/,/g, '');
  const val = parseFloat(numLimpio);
  return !isNaN(val) && val > 0 ? val : null;
}

function medida(valor: number | null, unidad: string): string {
  return valor === null
    ? 'Sin dato'
    : `${valor.toLocaleString('es-PE', {
      maximumFractionDigits: 2,
    })} ${unidad}`;
}

function normalizarEstado(valor?: string): Estado {
  const estado = texto(valor).toLowerCase();
  if (estado === 'vendido') return 'Vendido';
  if (estado === 'reservado') return 'Reservado';
  return 'Disponible';
}

function clave(valor: unknown): string {
  return texto(valor)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/\s+/g, ' ');
}

function claveManzana(valor: unknown): string {
  return clave(valor)
    .replace(/^(MANZANA|MZ|MZA)\.?\s*[-:]?\s*/, '')
    .trim();
}

function claveNumero(valor: unknown): string {
  return clave(valor).replace(/^0+(?=\d)/, '');
}

function nombreManzana(lote: Lote, manzanas: Manzana[]): string {
  return (
    texto(lote.nombreManzana) ||
    texto(lote.manzanaNombre) ||
    texto(
      manzanas.find((manzana) => texto(manzana.id) === texto(lote.manzanaId))
        ?.nombre,
    )
  );
}

/**
 * Solo vincula el lote del plano cuando existe una coincidencia única.
 * Nunca utiliza el primer lote con un número repetido en otra manzana.
 */
function resolverLote(
  parcela: LoteDetectado,
  lotes: Lote[],
  manzanas: Manzana[],
): Lote | null {
  let candidatos = lotes.filter(
    (lote) => claveNumero(lote.numero) === claveNumero(parcela.numero),
  );

  const manzana = claveManzana(parcela.manzanaNombre);

  if (manzana) {
    candidatos = candidatos.filter(
      (lote) => claveManzana(nombreManzana(lote, manzanas)) === manzana,
    );
  }

  const archivoId = texto(parcela.archivoId);

  if (archivoId) {
    const delArchivo = candidatos.filter(
      (lote) => texto(lote.archivoPlanoId) === archivoId,
    );

    candidatos = delArchivo.length
      ? delArchivo
      : candidatos.filter((lote) => !texto(lote.archivoPlanoId));
  }

  if (candidatos.length > 0) return candidatos[0];
  const fallbackNum = lotes.find((l) => claveNumero(l.numero) === claveNumero(parcela.numero));
  return fallbackNum || null;
}

function resolverDetectado(
  lote: Lote,
  resultado: ResultadoProcesamientoPlano | null,
  lotes: Lote[],
  manzanas: Manzana[],
): LoteDetectado | null {
  const candidatos = (resultado?.lotes ?? []).filter((parcela) => {
    const registro = resolverLote(parcela, lotes, manzanas);
    return registro && texto(registro.id) === texto(lote.id);
  });

  if (candidatos.length > 0) return candidatos[0];
  const porNum = (resultado?.lotes ?? []).find((p) => claveNumero(p.numero) === claveNumero(lote.numero));
  return porNum || null;
}

function servicio(valor: unknown): boolean | null {
  if (typeof valor === 'boolean') return valor;
  if (valor === 1) return true;
  if (valor === 0) return false;

  const normalizado = clave(valor);

  if (['SI', 'TRUE', '1', 'DISPONIBLE', 'ACTIVO'].includes(normalizado)) {
    return true;
  }
  if (['NO', 'FALSE', '0', 'NO DISPONIBLE', 'INACTIVO'].includes(normalizado)) {
    return false;
  }

  return null;
}

function calcularRangos(
  valores: number[],
  formatear: (valor: number) => string,
): Rango[] {
  const validos = valores.filter(
    (valor) => Number.isFinite(valor) && valor >= 0,
  );

  if (!validos.length) return [];

  const min = Math.floor(validos.reduce((a, b) => Math.min(a, b)));
  const max = Math.ceil(validos.reduce((a, b) => Math.max(a, b)));

  if (min === max) return [{ min, max, label: formatear(min) }];

  return [0, 1, 2].map((indice) => {
    const desde = Math.floor(min + ((max - min) / 3) * indice);
    const hasta =
      indice === 2 ? max : Math.ceil(min + ((max - min) / 3) * (indice + 1));

    return {
      min: desde,
      max: hasta,
      label: `${formatear(desde)} – ${formatear(hasta)}`,
    };
  });
}

function construirRango(
  minimo: string,
  maximo: string,
  formatear: (valor: number) => string,
): Rango | null {
  const desde = numero(minimo);
  const hasta = numero(maximo);

  if (desde === null && hasta === null) return null;

  let min = Math.max(0, desde ?? 0);
  let max = hasta === null ? Infinity : Math.max(0, hasta);

  if (min > max) [min, max] = [max, min];

  return {
    min,
    max,
    label: Number.isFinite(max)
      ? `${formatear(min)} – ${formatear(max)}`
      : `Desde ${formatear(min)}`,
  };
}

function normalizarAsesor(raw: any, indice: number): Asesor | null {
  const nombre = texto(raw?.nombre ?? raw?.nombres ?? raw?.name);
  const telefono = texto(raw?.telefono ?? raw?.celular ?? raw?.whatsapp);

  if (!nombre || !telefono || raw?.activo === false) return null;

  return {
    id: texto(raw?.id ?? indice),
    nombre,
    telefono,
    cargo: texto(raw?.cargo ?? raw?.rol) || undefined,
  };
}

interface ModalShellProps {
  visible: boolean;
  title: string;
  subtitle?: string;
  compact: boolean;
  onClose: () => void;
  footer?: React.ReactNode;
  children: React.ReactNode;
}

function ModalShell({
  visible,
  title,
  subtitle,
  compact,
  onClose,
  footer,
  children,
}: ModalShellProps) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType={compact ? 'slide' : 'fade'}
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={[styles.modalBackdrop, compact && styles.modalBackdropMobile]}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Cerrar ventana"
        />

        <View style={[styles.modalCard, compact && styles.modalCardMobile]}>
          <View style={styles.modalHeader}>
            <View style={styles.flex}>
              <Text style={styles.modalTitle}>{title}</Text>
              {!!subtitle && <Text style={styles.muted}>{subtitle}</Text>}
            </View>

            <TouchableOpacity
              style={styles.closeButton}
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Cerrar ventana"
            >
              <X size={18} color="#64748B" />
            </TouchableOpacity>
          </View>

          <ScrollView
            style={styles.modalScroll}
            contentContainerStyle={styles.modalBody}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator
          >
            {children}
          </ScrollView>

          {!!footer && <View style={styles.modalFooter}>{footer}</View>}
        </View>
      </View>
    </Modal>
  );
}

/**
 * Tarjeta compacta reutilizada en el lateral o en la franja inferior.
 * No utiliza posición absoluta ni añade una capa sobre el plano.
 */
function TarjetaLote({
  seleccion,
  proyectoTitulo,
  manzanas,
  lateral,
  maxHeight,
  puedeCobrar,
  navegacionDisponible,
  onClose,
  onCobrar,
  precioProyecto,
}: {
  seleccion: Seleccion;
  proyectoTitulo: string;
  manzanas: Manzana[];
  lateral: boolean;
  maxHeight: number;
  puedeCobrar: boolean;
  navegacionDisponible: boolean;
  onClose: () => void;
  onCobrar: () => void;
  precioProyecto?: number | null;
}) {
  const registro = seleccion.registro;
  const plano = seleccion.plano;

  const numeroLote = texto(registro?.numero ?? plano?.numero) || '—';
  const manzana =
    (registro ? nombreManzana(registro, manzanas) : '') ||
    texto(plano?.manzanaNombre);
  const estado = texto(registro?.estado ?? plano?.estado);
  const paleta = PALETA[normalizarEstado(estado)];

  const area = primerNumero(registro?.area, registro?.areaM2, plano?.areaM2);
  const perimetro = primerNumero(registro?.perimetroM, plano?.perimetroM);
  const precio = primerNumero(
    (registro?.precio && Number(registro.precio) > 0) ? registro.precio : null,
    (plano?.precioSoles && Number(plano.precioSoles) > 0) ? plano.precioSoles : null,
    precioProyecto
  );
  const precioMetro =
    precio !== null && area !== null && area > 0 ? precio / area : null;

  const servicios = [
    { nombre: 'Agua', valor: servicio(registro?.agua), Icono: Droplets },
    { nombre: 'Luz', valor: servicio(registro?.luz), Icono: Zap },
    { nombre: 'Desagüe', valor: servicio(registro?.desague), Icono: Waves },
    { nombre: 'Internet', valor: servicio(registro?.internet), Icono: Wifi },
  ];

  return (
    <View
      style={[
        styles.lotCard,
        lateral ? styles.lotCardSide : styles.lotCardBottom,
        { maxHeight },
      ]}
    >
      <View style={styles.cardHeader}>
        <View style={styles.flex}>
          <View style={styles.cardTitleRow}>
            <Text style={styles.cardTitle}>Lote {numeroLote}</Text>

            <View
              style={[
                styles.statusBadge,
                { backgroundColor: estado ? paleta.fondo : '#F1F5F9' },
              ]}
            >
              <View
                style={[
                  styles.statusDot,
                  { backgroundColor: estado ? paleta.punto : '#94A3B8' },
                ]}
              />
              <Text
                style={[
                  styles.statusText,
                  { color: estado ? paleta.texto : '#64748B' },
                ]}
              >
                {estado || 'Sin estado'}
              </Text>
            </View>
          </View>

          <Text style={styles.cardSubtitle}>
            {manzana ? formatManzanaTitle(manzana) : 'Sin manzana'}
            {' · '}
            {proyectoTitulo}
          </Text>
        </View>

        <TouchableOpacity
          style={styles.closeButton}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Cerrar datos del lote"
        >
          <X size={17} color="#64748B" />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.cardScroll}
        contentContainerStyle={styles.cardBody}
        showsVerticalScrollIndicator
        nestedScrollEnabled
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.summaryRow}>
          <View style={styles.priceColumn}>
            <Text style={styles.smallLabel}>Precio</Text>
            <Text selectable style={styles.priceValue}>
              {precio !== null ? formatMoney(precio) : 'Sin precio'}
            </Text>

            {precioMetro !== null && (
              <Text style={styles.priceMeter}>
                {formatMoney(precioMetro)}/m²
              </Text>
            )}
          </View>

          <View style={styles.measureColumn}>
            <Text style={styles.measureText}>
              <Text style={styles.measureLabel}>Área </Text>
              {medida(area, 'm²')}
            </Text>
            <Text style={styles.measureText}>
              <Text style={styles.measureLabel}>Perímetro </Text>
              {medida(perimetro, 'm')}
            </Text>
          </View>
        </View>

        <View style={styles.servicesRow}>
          {servicios.map(({ nombre, valor, Icono }) => {
            const activo = valor === true;
            const color =
              valor === null ? '#64748B' : activo ? '#047857' : '#64748B';

            const descripcion =
              valor === null
                ? 'sin información'
                : activo
                  ? 'disponible'
                  : 'no disponible';

            return (
              <View
                key={nombre}
                style={[
                  styles.serviceChip,
                  activo && styles.serviceChipActive,
                ]}
                accessible
                accessibilityLabel={`${nombre}: ${descripcion}`}
              >
                <Icono size={13} color={color} />
                <Text style={[styles.serviceText, { color }]}>{nombre}</Text>

                {valor === null ? (
                  <Text style={styles.serviceUnknown}>?</Text>
                ) : activo ? (
                  <Check size={11} color={color} />
                ) : (
                  <X size={11} color={color} />
                )}
              </View>
            );
          })}
        </View>

        {servicios.some((item) => item.valor === null) && (
          <Text style={styles.serviceLegend}>? Sin información registrada</Text>
        )}

        {!registro && (
          <Text style={styles.cardNotice}>
            No hay una coincidencia única con un lote registrado. Verifica la
            manzana y el número antes de cobrar.
          </Text>
        )}

        {!!registro && !navegacionDisponible && (
          <Text style={styles.cardNotice}>
            La navegación a cobros no está disponible en esta vista.
          </Text>
        )}
      </ScrollView>

      <View style={styles.cardFooter}>
        <TouchableOpacity
          style={[
            styles.paymentButton,
            !puedeCobrar && styles.buttonDisabled,
          ]}
          onPress={onCobrar}
          disabled={!puedeCobrar}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel={`Registrar cobro del lote ${numeroLote}`}
          accessibilityState={{ disabled: !puedeCobrar }}
        >
          <DollarSign size={16} color="#FFFFFF" />
          <Text style={styles.paymentText}>Registrar cobro</Text>
          <ArrowRight size={15} color="#FFFFFF" />
        </TouchableOpacity>
      </View>
    </View>
  );
}

export default function AutoCadScreen({
  onNavigate,
  routeParams,
}: AutoCadScreenProps) {
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const { tokens } = useTheme();

  const cadLayoutRef = useRef<any>(null);
  const mountedRef = useRef(true);
  const projectRequestRef = useRef(0);
  const projectsRequestRef = useRef(0);
  const selectedProjectRef = useRef('');
  const incomingProjectRef = useRef('');

  const [projects, setProjects] = useState<Proyecto[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState(
    texto(routeParams?.proyectoId),
  );
  const [manzanas, setManzanas] = useState<Manzana[]>([]);
  const [lotes, setLotes] = useState<Lote[]>([]);
  const [archivosPlanos, setArchivosPlanos] = useState<ArchivoPlano[]>([]);
  const [resultadoVectorial, setResultadoVectorial] =
    useState<ResultadoProcesamientoPlano | null>(null);
  const [asesores, setAsesores] = useState<Asesor[]>([]);

  const [loading, setLoading] = useState(true);
  const [loadingProjects, setLoadingProjects] = useState(true);
  const [error, setError] = useState('');
  const [seleccion, setSeleccion] = useState<Seleccion | null>(null);
  const [showImportModal, setShowImportModal] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [menuAbierto, setMenuAbierto] = useState(false);
  const [modal, setModal] = useState<ModalId>(null);
  const [leyendaVisible, setLeyendaVisible] = useState(true);
  const [leyendaExpandida, setLeyendaExpandida] = useState(true);

  const [layoutSize, setLayoutSize] = useState({ width: 0, height: 0 });
  const [canvasSize, setCanvasSize] = useState({ width: 0, height: 0 });

  const [filtroEstados, setFiltroEstados] = useState<Estado[]>([]);
  const [filtroPrecio, setFiltroPrecio] = useState<Rango | null>(null);
  const [filtroArea, setFiltroArea] = useState<Rango | null>(null);
  const [filtroEtapa, setFiltroEtapa] = useState<string | null>(null);

  const [precioMinTxt, setPrecioMinTxt] = useState('');
  const [precioMaxTxt, setPrecioMaxTxt] = useState('');
  const [areaMinTxt, setAreaMinTxt] = useState('');
  const [areaMaxTxt, setAreaMaxTxt] = useState('');
  const [errorFiltro, setErrorFiltro] = useState('');

  selectedProjectRef.current = selectedProjectId;
  incomingProjectRef.current = texto(routeParams?.proyectoId);

  const anchoLayout = layoutSize.width || windowWidth;
  const altoLayout = layoutSize.height || windowHeight;

  /*
   * El punto de cambio depende del espacio real del visor.
   * No se agranda la tarjeta proporcionalmente a una TV o monitor gigante.
   * En orientación horizontal y con poca altura se usa también el lateral.
   */
  const usarLateral =
    anchoLayout >= 1000 || (anchoLayout >= 700 && altoLayout < 500);

  const anchoCanvas = canvasSize.width || anchoLayout;
  const compacto = anchoCanvas < 720;
  const inset = anchoCanvas < 400 ? 8 : 10;
  const circleSize = 38;
  const pillsTop = compacto ? inset + circleSize + 6 : inset;
  const panelTop = compacto ? pillsTop + 42 : inset + circleSize + 12;

  // La franja inferior nunca consume más del 44 % de la altura del visor.
  const maxCardHeight = usarLateral
    ? Math.max(140, altoLayout - 20)
    : Math.max(110, Math.min(232, Math.floor(altoLayout * 0.44)));

  const cargando = loading || loadingProjects;
  const tarjetaVisible = !!seleccion && !cargando;

  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;
      projectRequestRef.current += 1;
      projectsRequestRef.current += 1;
    };
  }, []);

  const cargarProyectos = useCallback(async () => {
    const solicitud = ++projectsRequestRef.current;
    setLoadingProjects(true);

    try {
      const respuesta = await api.getProyectos();

      if (!mountedRef.current || solicitud !== projectsRequestRef.current) {
        return;
      }

      if (!respuesta.success || !Array.isArray(respuesta.data)) {
        throw new Error('No se pudo consultar la lista de proyectos.');
      }

      const lista: Proyecto[] = respuesta.data;
      setProjects(lista);

      setSelectedProjectId((actual) => {
        const solicitado = incomingProjectRef.current;

        if (solicitado && lista.some((p) => texto(p.id) === solicitado)) {
          return solicitado;
        }
        if (actual && lista.some((p) => texto(p.id) === actual)) {
          return actual;
        }

        return texto(lista[0]?.id);
      });
    } catch (err) {
      if (mountedRef.current && solicitud === projectsRequestRef.current) {
        setError(
          err instanceof Error ? err.message : 'No se pudieron cargar los proyectos.',
        );
      }
    } finally {
      if (mountedRef.current && solicitud === projectsRequestRef.current) {
        setLoadingProjects(false);
      }
    }
  }, []);

  useEffect(() => {
    void cargarProyectos();
  }, [cargarProyectos, routeParams?.proyectoId]);

  const cargarAsesores = useCallback(async () => {
    try {
      const respuesta: any = await api.getAsesores();
      const datos = Array.isArray(respuesta?.data)
        ? respuesta.data
        : Array.isArray(respuesta)
          ? respuesta
          : [];

      if (mountedRef.current) {
        setAsesores(
          datos
            .map(normalizarAsesor)
            .filter((asesor: Asesor | null): asesor is Asesor => asesor !== null),
        );
      }
    } catch {
      if (mountedRef.current) setAsesores([]);
    }
  }, []);

  useEffect(() => {
    void cargarAsesores();
  }, [cargarAsesores]);

  const cargarDatosProyecto = useCallback(async (proyectoId: string) => {
    if (!proyectoId) return;

    const solicitud = ++projectRequestRef.current;
    const vigente = () =>
      mountedRef.current &&
      solicitud === projectRequestRef.current &&
      selectedProjectRef.current === proyectoId;

    setLoading(true);
    setError('');

    try {
      const [manzanasRes, lotesRes, planosRes] = await Promise.all([
        api.getManzanasPorProyecto(proyectoId),
        api.getLotesPorProyecto(proyectoId),
        planosService
          .listarPorProyecto(proyectoId)
          .catch(() => ({ success: false, data: [] })),
      ]);

      if (!vigente()) return;

      if (
        !manzanasRes.success ||
        !Array.isArray(manzanasRes.data) ||
        !lotesRes.success ||
        !Array.isArray(lotesRes.data)
      ) {
        throw new Error('No se pudieron cargar las manzanas y los lotes.');
      }

      const nuevasManzanas: Manzana[] = manzanasRes.data;
      const nuevosLotes: Lote[] = lotesRes.data;
      const nuevosPlanos: ArchivoPlano[] =
        planosRes.success && Array.isArray(planosRes.data) ? planosRes.data : [];

      let nuevoResultado: ResultadoProcesamientoPlano | null = null;
      let advertencia = '';

      const guardados = nuevosLotes.filter(
        (lote) =>
          lote.archivoPlanoId &&
          Array.isArray(lote.vertices) &&
          lote.vertices.length >= 3,
      );

      const sistemas = new Set(
        guardados.map((lote) => lote.sistemaCoordenadas || 'Local'),
      );

      if (guardados.length && sistemas.size === 1) {
        const ids = [...new Set(guardados.map((lote) => lote.archivoPlanoId!))];

        const fuentes = await Promise.all(
          ids.map(async (id) => {
            try {
              const respuesta = await planosService.obtenerEstado(id);
              return respuesta.data?.resultado;
            } catch {
              return undefined;
            }
          }),
        );

        if (!vigente()) return;

        const fuentesValidas = fuentes.filter(
          (fuente): fuente is ResultadoProcesamientoPlano =>
            !!fuente && sistemas.has(fuente.sistemaCoordenadas),
        );

        const parcelas: LoteDetectado[] = guardados.map((lote) => ({
          archivoId: lote.archivoPlanoId,
          numero: lote.numero,
          manzanaNombre: nombreManzana(lote, nuevasManzanas) || 'Sin manzana',
          areaM2: primerNumero(lote.area, lote.areaM2) ?? 0,
          perimetroM: numero(lote.perimetroM) ?? 0,
          centroideX: numero(lote.coordX) ?? 0,
          centroideY: numero(lote.coordY) ?? 0,
          precioSoles: (numero(lote.precio) && numero(lote.precio)! > 0) ? numero(lote.precio)! : (precioBaseProyecto ?? undefined),
          estado: lote.estado,
          vertices: lote.vertices!,
          verticesOriginales: lote.verticesOriginales,
          huecos: lote.huecos,
          partes: lote.partes,
        }));

        const nombres = [...new Set(parcelas.map((lote) => lote.manzanaNombre))];

        nuevoResultado = {
          archivoId: guardados[0].archivoPlanoId!,
          unidadDibujo: 'Metros',
          factorConversionMetros: 1,
          sistemaCoordenadas: guardados[0].sistemaCoordenadas || 'Local',
          capasDisponibles: [],
          totalTextos: 0,
          elementosDescartados: 0,
          totalLotes: parcelas.length,
          totalManzanas: nombres.length,
          areaTotalM2: parcelas.reduce((suma, lote) => suma + lote.areaM2, 0),
          advertencias: fuentesValidas.flatMap((fuente) => fuente.advertencias ?? []),
          vias: fuentesValidas.flatMap((fuente) => fuente.vias ?? []),
          lotes: parcelas,
          manzanas: nombres.flatMap((nombre) => {
            const grupo = parcelas.filter((lote) => lote.manzanaNombre === nombre);
            const originales = fuentesValidas
              .flatMap((fuente) => fuente.manzanas ?? [])
              .filter(
                (manzana) =>
                  manzana.nombre === nombre &&
                  Array.isArray(manzana.vertices) &&
                  manzana.vertices.length >= 3,
              );

            if (originales.length) {
              return originales.map((manzana) => ({
                ...manzana,
                totalLotes: grupo.length,
              }));
            }

            return [{
              nombre,
              totalLotes: grupo.length,
              areaM2: grupo.reduce((suma, lote) => suma + lote.areaM2, 0),
              perimetroM: 0,
              centroideX:
                grupo.reduce((suma, lote) => suma + lote.centroideX, 0) /
                grupo.length,
              centroideY:
                grupo.reduce((suma, lote) => suma + lote.centroideY, 0) /
                grupo.length,
              vertices: [],
            }];
          }),
        };
      } else if (guardados.length) {
        advertencia =
          'Los lotes utilizan distintos sistemas de coordenadas. Se muestran por manzana.';
      } else {
        const planoListo = nuevosPlanos.find(
          (plano) => plano.estado === 'Listo' || plano.estado === 'Procesado',
        );

        if (planoListo) {
          try {
            const estadoRes = await planosService.obtenerEstado(planoListo.id);
            if (!vigente()) return;

            if (estadoRes.success && estadoRes.data?.resultado) {
              nuevoResultado = estadoRes.data.resultado;
            } else {
              const procesado = await planosService.procesarPlano(planoListo.id);
              if (!vigente()) return;

              if (procesado.success && procesado.data) {
                nuevoResultado = procesado.data;
              } else {
                advertencia = 'No se pudo recuperar la geometría del plano.';
              }
            }
          } catch {
            advertencia = 'No se pudo cargar el plano. Se muestran los lotes por manzana.';
          }
        }
      }

      if (!vigente()) return;

      setManzanas(nuevasManzanas);
      setLotes(nuevosLotes);
      setArchivosPlanos(nuevosPlanos);
      setResultadoVectorial(nuevoResultado);
      setError(advertencia);

      setSeleccion((anterior) => {
        if (!anterior?.registro) return null;

        const actualizado = nuevosLotes.find(
          (lote) => texto(lote.id) === texto(anterior.registro?.id),
        );

        return actualizado
          ? {
            registro: actualizado,
            plano: resolverDetectado(
              actualizado,
              nuevoResultado,
              nuevosLotes,
              nuevasManzanas,
            ),
          }
          : null;
      });
    } catch (err) {
      if (vigente()) {
        setManzanas([]);
        setLotes([]);
        setArchivosPlanos([]);
        setResultadoVectorial(null);
        setSeleccion(null);
        setError(
          err instanceof Error ? err.message : 'No se pudo cargar el proyecto.',
        );
      }
    } finally {
      if (vigente()) setLoading(false);
    }
  }, []);

  useEffect(() => {
    setSeleccion(null);
    setResultadoVectorial(null);
    setManzanas([]);
    setLotes([]);
    setArchivosPlanos([]);
    setFiltroEstados([]);
    setFiltroPrecio(null);
    setFiltroArea(null);
    setFiltroEtapa(null);
    setModal(null);
    setMenuAbierto(false);

    if (selectedProjectId) {
      void cargarDatosProyecto(selectedProjectId);
    } else {
      projectRequestRef.current += 1;
      setLoading(false);
    }

    return () => {
      projectRequestRef.current += 1;
    };
  }, [selectedProjectId, cargarDatosProyecto]);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;

    const actualizar = () => {
      setIsFullscreen(document.fullscreenElement === cadLayoutRef.current);
    };

    const manejarTecla = (evento: KeyboardEvent) => {
      if (evento.key === 'Escape') {
        setSeleccion(null);
        setMenuAbierto(false);
        setModal(null);
      }
    };

    document.addEventListener('fullscreenchange', actualizar);
    document.addEventListener('keydown', manejarTecla);

    return () => {
      document.removeEventListener('fullscreenchange', actualizar);
      document.removeEventListener('keydown', manejarTecla);
    };
  }, []);

  const salirPantallaCompleta = async () => {
    if (
      Platform.OS === 'web' &&
      typeof document !== 'undefined' &&
      document.fullscreenElement === cadLayoutRef.current
    ) {
      try {
        await document.exitFullscreen();
      } catch {
        // No impide continuar con la navegación.
      }
    }
  };

  const toggleFullscreen = async () => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') {
      setIsFullscreen((actual) => !actual);
      return;
    }

    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await cadLayoutRef.current?.requestFullscreen?.();
      }
    } catch {
      setError('El navegador no permitió activar la pantalla completa.');
    }
  };

  const proyectoActual = projects.find(
    (proyecto) => texto(proyecto.id) === selectedProjectId,
  );
  const proyectoTitulo =
    proyectoActual?.titulo || proyectoActual?.title || 'Proyecto inmobiliario';

  const precioBaseProyecto = useMemo(() => {
    return extraerPrecioBase(proyectoActual?.rangoPrecio || (proyectoActual as any)?.priceRange || '');
  }, [proyectoActual]);

  const fmtPrecio = useCallback((valor: number) => formatMoney(valor), []);
  const fmtArea = useCallback((valor: number) => medida(valor, 'm²'), []);

  const areasPorLote = useMemo(() => {
    const mapa = new Map<string, number>();

    for (const parcela of resultadoVectorial?.lotes ?? []) {
      const lote = resolverLote(parcela, lotes, manzanas);
      const area = numero(parcela.areaM2);

      if (lote && area !== null && !mapa.has(texto(lote.id))) {
        mapa.set(texto(lote.id), area);
      }
    }

    return mapa;
  }, [resultadoVectorial, lotes, manzanas]);

  const obtenerArea = useCallback(
    (lote: Lote) =>
      primerNumero(lote.area, lote.areaM2, areasPorLote.get(texto(lote.id))),
    [areasPorLote],
  );

  const valoresPrecio = useMemo(
    () =>
      lotes
        .map((lote) => numero(lote.precio))
        .filter((valor): valor is number => valor !== null && valor >= 0),
    [lotes],
  );

  const valoresArea = useMemo(() => {
    const areas = lotes
      .map(obtenerArea)
      .filter((valor): valor is number => valor !== null && valor > 0);

    if (areas.length) return areas;

    return (resultadoVectorial?.lotes ?? [])
      .map((lote) => numero(lote.areaM2))
      .filter((valor): valor is number => valor !== null && valor > 0);
  }, [lotes, obtenerArea, resultadoVectorial]);

  const rangosPrecio = useMemo(
    () => calcularRangos(valoresPrecio, fmtPrecio),
    [valoresPrecio, fmtPrecio],
  );
  const rangosArea = useMemo(
    () => calcularRangos(valoresArea, fmtArea),
    [valoresArea, fmtArea],
  );

  const conteoEstados = useMemo(() => {
    const conteo: Record<Estado, number> = {
      Disponible: 0,
      Reservado: 0,
      Vendido: 0,
    };

    lotes.forEach((lote) => {
      conteo[normalizarEstado(lote.estado)] += 1;
    });

    return conteo;
  }, [lotes]);

  const etapas = useMemo(() => {
    const mapa = new Map<string, { id: string; label: string; total: number }>();

    manzanas.forEach((manzana) => {
      mapa.set(texto(manzana.id), {
        id: texto(manzana.id),
        label: formatManzanaTitle(manzana.nombre),
        total: 0,
      });
    });

    lotes.forEach((lote) => {
      const id = texto(lote.manzanaId);
      if (!id) return;

      const actual = mapa.get(id);

      if (actual) {
        actual.total += 1;
      } else {
        mapa.set(id, {
          id,
          label: nombreManzana(lote, manzanas) || `Manzana ${id}`,
          total: 1,
        });
      }
    });

    return [...mapa.values()];
  }, [manzanas, lotes]);

  const cumpleFiltros = useCallback(
    (lote: Lote) => {
      if (
        filtroEstados.length &&
        !filtroEstados.includes(normalizarEstado(lote.estado))
      ) {
        return false;
      }

      if (filtroPrecio) {
        const precio = numero(lote.precio);
        if (
          precio === null ||
          precio < filtroPrecio.min ||
          precio > filtroPrecio.max
        ) {
          return false;
        }
      }

      if (filtroArea) {
        const area = obtenerArea(lote);
        if (
          area === null ||
          area < filtroArea.min ||
          area > filtroArea.max
        ) {
          return false;
        }
      }

      return !filtroEtapa || texto(lote.manzanaId) === filtroEtapa;
    },
    [filtroEstados, filtroPrecio, filtroArea, filtroEtapa, obtenerArea],
  );

  const lotesFiltrados = useMemo(
    () => lotes.filter(cumpleFiltros),
    [lotes, cumpleFiltros],
  );

  const lotesPorManzana = useMemo(() => {
    const mapa = new Map<string, Lote[]>();

    lotes.forEach((lote) => {
      const id = texto(lote.manzanaId) || 'sin-manzana';
      const grupo = mapa.get(id);
      if (grupo) grupo.push(lote);
      else mapa.set(id, [lote]);
    });

    return [...mapa.entries()];
  }, [lotes]);

  const seleccionarLote = (lote: Lote) => {
    setMenuAbierto(false);
    setSeleccion({
      registro: lote,
      plano: resolverDetectado(lote, resultadoVectorial, lotes, manzanas),
    });
  };

  const seleccionarDetectado = (parcela: LoteDetectado) => {
    if (!parcela) {
      setSeleccion(null);
      return;
    }

    setMenuAbierto(false);
    setSeleccion({
      registro: resolverLote(parcela, lotes, manzanas),
      plano: parcela,
    });
  };

  const registrarCobro = async () => {
    if (!seleccion?.registro || !onNavigate || cargando) return;

    const actual = lotes.find(
      (lote) => texto(lote.id) === texto(seleccion.registro?.id),
    );
    if (!actual) return;

    await salirPantallaCompleta();

    const nombreMz = (actual ? nombreManzana(actual, manzanas) : '') || actual.manzanaNombre || actual.nombreManzana || '';
    const proyId = actual.proyectoId || selectedProjectId;
    const precioVal = primerNumero(
      (actual.precio && Number(actual.precio) > 0) ? actual.precio : null,
      (seleccion.plano?.precioSoles && Number(seleccion.plano.precioSoles) > 0) ? seleccion.plano.precioSoles : null,
      precioBaseProyecto
    );

    onNavigate('RegistroPago', {
      proyectoId: proyId,
      proyectoTitulo: proyectoActual?.titulo || (proyectoActual as any)?.title || '',
      manzanaId: actual.manzanaId,
      manzanaNombre: nombreMz,
      precio: precioVal ?? undefined,
      areaM2: actual.area ?? actual.areaM2,
      loteId: actual.id,
      loteNumero: actual.numero,
      montoSugerido: precioVal ?? undefined,
      autoOpen: true,
    });
  };

  const abrirModal = async (id: Exclude<ModalId, null>) => {
    setMenuAbierto(false);

    if (id === 'disp') {
      setLeyendaVisible(true);
      setLeyendaExpandida((actual) => !actual);
      return;
    }

    if (id === 'filtros') {
      setPrecioMinTxt(filtroPrecio ? String(filtroPrecio.min) : '');
      setPrecioMaxTxt(
        filtroPrecio && Number.isFinite(filtroPrecio.max)
          ? String(filtroPrecio.max)
          : '',
      );
      setAreaMinTxt(filtroArea ? String(filtroArea.min) : '');
      setAreaMaxTxt(
        filtroArea && Number.isFinite(filtroArea.max)
          ? String(filtroArea.max)
          : '',
      );
      setErrorFiltro('');
    }

    await salirPantallaCompleta();
    setModal(id);
  };

  const abrirImportacion = async () => {
    setMenuAbierto(false);
    await salirPantallaCompleta();
    setShowImportModal(true);
  };

  const aplicarFiltros = () => {
    const campos = [precioMinTxt, precioMaxTxt, areaMinTxt, areaMaxTxt];

    if (
      campos.some(
        (campo) =>
          texto(campo) !== '' &&
          (numero(campo) === null || (numero(campo) ?? 0) < 0),
      )
    ) {
      setErrorFiltro('Introduce números iguales o mayores que cero.');
      return;
    }

    setFiltroPrecio(construirRango(precioMinTxt, precioMaxTxt, fmtPrecio));
    setFiltroArea(construirRango(areaMinTxt, areaMaxTxt, fmtArea));
    setModal(null);
  };

  const recargar = () => {
    void cargarProyectos();
    void cargarAsesores();
    if (selectedProjectId) void cargarDatosProyecto(selectedProjectId);
  };

  const urlVisorPublico = useMemo(() => {
    const id = encodeURIComponent(selectedProjectId);

    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      return `${window.location.origin}/?proyectoId=${id}`;
    }
    return `${VISOR_PUBLICO_BASE_URL}/${id}`;
  }, [selectedProjectId]);

  const abrirWhatsApp = (asesor: Asesor) => {
    const numeroLote =
      seleccion?.registro?.numero ?? seleccion?.plano?.numero;
    const detalle = seleccion ? ` el lote ${numeroLote}` : ' un lote';
    const mensaje =
      `Hola ${asesor.nombre}, me interesa${detalle} del proyecto ${proyectoTitulo}.`;

    let telefono = asesor.telefono.replace(/\D/g, '');
    if (telefono.length === 9) telefono = `51${telefono}`;

    void Linking.openURL(
      `https://wa.me/${telefono}?text=${encodeURIComponent(mensaje)}`,
    ).catch(() => {
      setError('No se pudo abrir WhatsApp.');
    });
  };

  const pills: {
    id: 'filtros' | 'disp' | 'etapa';
    label: string;
    cantidad: number;
  }[] = [
      {
        id: 'filtros',
        label: 'Filtros',
        cantidad: Number(!!filtroPrecio) + Number(!!filtroArea),
      },
      {
        id: 'disp',
        label: 'Disponibilidad',
        cantidad: filtroEstados.length,
      },
      {
        id: 'etapa',
        label: 'Etapa',
        cantidad: Number(!!filtroEtapa),
      },
    ];

  const renderRango = (
    minimo: string,
    maximo: string,
    setMinimo: (valor: string) => void,
    setMaximo: (valor: string) => void,
    unidad: string,
  ) => (
    <View style={styles.rangeRow}>
      <View style={styles.flex}>
        <Text style={styles.smallLabel}>Mínimo ({unidad})</Text>
        <TextInput
          style={styles.input}
          value={minimo}
          onChangeText={setMinimo}
          keyboardType="decimal-pad"
          placeholder="Sin mínimo"
          placeholderTextColor="#94A3B8"
          accessibilityLabel={`Mínimo en ${unidad}`}
        />
      </View>
      <View style={styles.flex}>
        <Text style={styles.smallLabel}>Máximo ({unidad})</Text>
        <TextInput
          style={styles.input}
          value={maximo}
          onChangeText={setMaximo}
          keyboardType="decimal-pad"
          placeholder="Sin máximo"
          placeholderTextColor="#94A3B8"
          accessibilityLabel={`Máximo en ${unidad}`}
        />
      </View>
    </View>
  );

  const renderSugerencias = (
    rangos: Rango[],
    minimo: string,
    maximo: string,
    setMinimo: (valor: string) => void,
    setMaximo: (valor: string) => void,
  ) => (
    <View style={styles.chips}>
      {rangos.map((rango, indice) => {
        const activo =
          numero(minimo) === rango.min && numero(maximo) === rango.max;

        return (
          <TouchableOpacity
            key={`${rango.label}-${indice}`}
            style={[styles.chip, activo && styles.chipActive]}
            onPress={() => {
              setMinimo(String(rango.min));
              setMaximo(String(rango.max));
            }}
          >
            <Text style={[styles.chipText, activo && styles.chipTextActive]}>
              {rango.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );

  return (
    <View style={[styles.container, isFullscreen && styles.containerFull, { backgroundColor: tokens.fondo }]}>
      <View
        ref={cadLayoutRef}
        style={[styles.cadLayout, isFullscreen && styles.cadLayoutFull, { borderColor: tokens.borde }]}
        onLayout={({ nativeEvent }) => {
          const { width, height } = nativeEvent.layout;
          setLayoutSize((actual) =>
            actual.width === width && actual.height === height
              ? actual
              : { width, height },
          );
        }}
      >
        <View
          style={[
            styles.workspace,
            tarjetaVisible && usarLateral && styles.workspaceSide,
          ]}
        >
          {/* El plano ocupa únicamente su área real y nunca queda bajo la card. */}
          <View
            style={styles.mapRegion}
            onLayout={({ nativeEvent }) => {
              const { width, height } = nativeEvent.layout;
              setCanvasSize((actual) =>
                actual.width === width && actual.height === height
                  ? actual
                  : { width, height },
              );
            }}
          >
            {cargando ? (
              <View style={styles.center}>
                <ActivityIndicator size="large" color={Colors.primary} />
                <Text style={styles.canvasHint}>Cargando proyecto y lotes…</Text>
              </View>
            ) : resultadoVectorial ? (
              <VisorPlanoVectorial
                resultado={resultadoVectorial}
                lotesDb={lotes}
                cumpleFiltros={cumpleFiltros}
                mostrarInspector={false}
                loteSeleccionado={seleccion?.plano ?? null}
                onSeleccionarLote={seleccionarDetectado}
                alto={canvasSize.height || 400}
              />
            ) : (
              <ScrollView
                style={styles.flex}
                contentContainerStyle={[
                  styles.fallbackContent,
                  { paddingTop: panelTop + 8 },
                ]}
              >
                {!lotesPorManzana.length ? (
                  <View style={styles.emptyState}>
                    <FileCode size={30} color="#94A3B8" />
                    <Text style={styles.emptyTitle}>
                      {selectedProjectId ? 'Sin lotes registrados' : 'Sin proyectos disponibles'}
                    </Text>
                    <TouchableOpacity
                      style={styles.primaryButton}
                      onPress={() => void abrirImportacion()}
                    >
                      <UploadCloud size={16} color="#FFFFFF" />
                      <Text style={styles.primaryText}>Importar plano</Text>
                    </TouchableOpacity>
                  </View>
                ) : (
                  <View style={styles.manzanasFlow}>
                    {lotesPorManzana.map(([id, grupo]) => {
                      const nombre = nombreManzana(grupo[0], manzanas);

                      return (
                        <View key={id} style={styles.manzanaCard}>
                          <View style={styles.manzanaHeader}>
                            <Text style={styles.manzanaTitle}>
                              {nombre ? formatManzanaTitle(nombre) : 'Sin manzana'}
                            </Text>
                            <Text style={styles.canvasSmall}>{grupo.length} lotes</Text>
                          </View>

                          <View style={styles.lotGrid}>
                            {grupo.map((lote) => {
                              const activo =
                                texto(seleccion?.registro?.id) === texto(lote.id);

                              return (
                                <TouchableOpacity
                                  key={texto(lote.id)}
                                  style={[
                                    styles.lotBox,
                                    {
                                      backgroundColor: PALETA[normalizarEstado(lote.estado)].punto,
                                      opacity: cumpleFiltros(lote) ? 1 : 0.25,
                                      borderColor: activo ? '#FFFFFF' : 'transparent',
                                    },
                                  ]}
                                  onPress={() => seleccionarLote(lote)}
                                  accessibilityRole="button"
                                  accessibilityLabel={`Ver lote ${lote.numero}, ${lote.estado}`}
                                  accessibilityState={{ selected: activo }}
                                >
                                  <Text style={styles.lotText}>{lote.numero}</Text>
                                </TouchableOpacity>
                              );
                            })}
                          </View>
                        </View>
                      );
                    })}
                  </View>
                )}
              </ScrollView>
            )}

            <TouchableOpacity
              style={[
                styles.roundButton,
                styles.topControl,
                { top: inset, left: inset },
                menuAbierto && styles.roundActive,
              ]}
              onPress={() => setMenuAbierto((actual) => !actual)}
              accessibilityRole="button"
              accessibilityLabel={menuAbierto ? 'Cerrar proyectos' : 'Abrir proyectos'}
              accessibilityState={{ expanded: menuAbierto }}
            >
              {menuAbierto ? (
                <X size={18} color="#FFFFFF" />
              ) : (
                <Menu size={18} color="#FFFFFF" />
              )}
            </TouchableOpacity>

            <View
              pointerEvents="box-none"
              style={[
                styles.pillsWrap,
                {
                  top: pillsTop,
                  left: compacto ? inset : inset + circleSize + 10,
                  right: compacto ? inset : inset + circleSize * 2 + 22,
                },
              ]}
            >
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.pillsContent}
              >
                {pills.map((pill) => {
                  const activo =
                    pill.id === 'disp'
                      ? filtroEstados.length > 0 || (leyendaVisible && leyendaExpandida)
                      : pill.cantidad > 0 || modal === pill.id;

                  return (
                    <TouchableOpacity
                      key={pill.id}
                      style={[styles.pill, activo && styles.pillActive]}
                      onPress={() => void abrirModal(pill.id)}
                    >
                      <Text style={[styles.pillText, activo && styles.whiteText]}>
                        {pill.label}
                      </Text>
                      {pill.cantidad > 0 && (
                        <View style={styles.pillCounter}>
                          <Text style={styles.pillCounterText}>{pill.cantidad}</Text>
                        </View>
                      )}
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>

            <TouchableOpacity
              style={[
                styles.roundButton,
                styles.topControl,
                { top: inset, right: inset + circleSize + 8 },
              ]}
              onPress={() => void abrirModal('qr')}
              disabled={!selectedProjectId}
              accessibilityRole="button"
              accessibilityLabel="Ver QR del proyecto"
            >
              <QrCode size={18} color="#FFFFFF" />
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.roundButton,
                styles.topControl,
                { top: inset, right: inset },
              ]}
              onPress={() => void toggleFullscreen()}
              accessibilityRole="button"
              accessibilityLabel={
                isFullscreen ? 'Salir de pantalla completa' : 'Pantalla completa'
              }
            >
              {isFullscreen ? (
                <Minimize2 size={18} color="#FFFFFF" />
              ) : (
                <Maximize2 size={18} color="#FFFFFF" />
              )}
            </TouchableOpacity>

            {menuAbierto && (
              <View
                style={[
                  styles.sidePanel,
                  {
                    top: panelTop,
                    left: inset,
                    width: Math.min(290, anchoCanvas - inset * 2),
                    maxHeight: Math.max(
                      110,
                      (canvasSize.height || altoLayout) - panelTop - inset,
                    ),
                  },
                ]}
              >
                <Text style={styles.panelTitle}>Proyectos</Text>

                <ScrollView
                  style={styles.projectList}
                  showsVerticalScrollIndicator
                  nestedScrollEnabled
                >
                  {projects.map((proyecto) => {
                    const activo = texto(proyecto.id) === selectedProjectId;

                    return (
                      <TouchableOpacity
                        key={texto(proyecto.id)}
                        style={[styles.projectRow, activo && styles.projectRowActive]}
                        onPress={() => {
                          setSeleccion(null);
                          setMenuAbierto(false);
                          setSelectedProjectId(texto(proyecto.id));
                        }}
                      >
                        <Text style={styles.projectName}>
                          {proyecto.titulo || proyecto.title || 'Proyecto'}
                        </Text>
                        {activo && <Check size={15} color="#FFFFFF" />}
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>

                <ScrollView
                  style={styles.panelActionsScroll}
                  showsVerticalScrollIndicator
                  nestedScrollEnabled
                >
                  <View style={styles.panelDivider} />
                  <Text style={styles.canvasSmall}>
                    {archivosPlanos.length} planos · {lotes.length} lotes
                  </Text>

                  <TouchableOpacity
                    style={styles.panelAction}
                    onPress={() => void abrirImportacion()}
                  >
                    <UploadCloud size={15} color="#FFFFFF" />
                    <Text style={styles.panelActionText}>Importar plano</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.panelAction, styles.panelSecondary]}
                    onPress={recargar}
                    disabled={cargando}
                  >
                    <RefreshCw size={15} color="#FFFFFF" />
                    <Text style={styles.panelActionText}>
                      {cargando ? 'Cargando…' : 'Recargar datos'}
                    </Text>
                  </TouchableOpacity>

                  {!!onNavigate && !!selectedProjectId && (
                    <TouchableOpacity
                      style={[styles.panelAction, styles.panelSecondary]}
                      onPress={async () => {
                        setMenuAbierto(false);
                        await salirPantallaCompleta();
                        onNavigate('RegistroLote', {
                          proyectoId: selectedProjectId,
                          autoOpen: true,
                        });
                      }}
                    >
                      <Plus size={15} color="#FFFFFF" />
                      <Text style={styles.panelActionText}>Nuevo lote</Text>
                    </TouchableOpacity>
                  )}
                </ScrollView>
              </View>
            )}

            {!!error && !menuAbierto && (
              <View
                style={[
                  styles.errorBanner,
                  { top: panelTop, left: inset, right: inset },
                ]}
              >
                <Text style={styles.errorText}>{error}</Text>
                <TouchableOpacity
                  onPress={recargar}
                  style={styles.closeButton}
                  accessibilityLabel="Volver a cargar"
                >
                  <RefreshCw size={15} color="#9A3412" />
                </TouchableOpacity>
              </View>
            )}

            <View
              pointerEvents="none"
              style={[styles.hud, { left: inset, bottom: inset }]}
            >
              <Text style={styles.hudText} numberOfLines={1}>
                {resultadoVectorial?.sistemaCoordenadas || 'Vista de lotes'}
                {' · '}
                {resultadoVectorial?.totalManzanas ?? manzanas.length} manzanas
                {' · '}
                {resultadoVectorial?.totalLotes ?? lotes.length} lotes
              </Text>
            </View>

            {/* Leyenda interactiva de Disponibilidad (en plano) */}
            {leyendaVisible && (
              <View
                style={[
                  styles.leyendaCard,
                  {
                    right: inset,
                    bottom: compacto && leyendaExpandida ? inset + 26 : inset,
                  },
                ]}
              >
                {/* Cabecera / Barra de título */}
                <TouchableOpacity
                  style={styles.leyendaHeader}
                  onPress={() => setLeyendaExpandida((v) => !v)}
                  activeOpacity={0.7}
                  accessibilityRole="button"
                  accessibilityLabel={leyendaExpandida ? 'Colapsar leyenda' : 'Expandir leyenda'}
                >
                  <View style={styles.leyendaHeaderLeft}>
                    <View style={styles.leyendaIconDots}>
                      <View style={[styles.miniDot, { backgroundColor: PALETA.Disponible.punto }]} />
                      <View style={[styles.miniDot, { backgroundColor: PALETA.Reservado.punto }]} />
                      <View style={[styles.miniDot, { backgroundColor: PALETA.Vendido.punto }]} />
                    </View>
                    <Text style={styles.leyendaTitle}>Disponibilidad</Text>
                  </View>
                  <View style={styles.leyendaHeaderActions}>
                    <View style={styles.leyendaToggleBtn}>
                      {leyendaExpandida ? (
                        <ChevronDown size={14} color="#64748B" />
                      ) : (
                        <ChevronUp size={14} color="#64748B" />
                      )}
                    </View>
                    <TouchableOpacity
                      style={styles.leyendaCloseBtn}
                      onPress={(e) => {
                        e.stopPropagation?.();
                        setLeyendaVisible(false);
                      }}
                      accessibilityLabel="Ocultar leyenda"
                    >
                      <X size={13} color="#94A3B8" />
                    </TouchableOpacity>
                  </View>
                </TouchableOpacity>

                {/* Contenido expandido */}
                {leyendaExpandida ? (
                  <View style={styles.leyendaBody}>
                    {ESTADOS.map((estado) => {
                      const activo = filtroEstados.includes(estado.id);
                      const paleta = PALETA[estado.id];
                      const conteo = conteoEstados[estado.id] ?? 0;

                      return (
                        <TouchableOpacity
                          key={estado.id}
                          style={[
                            styles.leyendaRow,
                            activo && styles.leyendaRowActivo,
                          ]}
                          onPress={() =>
                            setFiltroEstados((actual) =>
                              actual.includes(estado.id)
                                ? actual.filter((valor) => valor !== estado.id)
                                : [...actual, estado.id],
                            )
                          }
                          activeOpacity={0.7}
                          accessibilityRole="checkbox"
                          accessibilityState={{ checked: activo }}
                        >
                          <View
                            style={[
                              styles.leyendaStatusDot,
                              { backgroundColor: paleta.punto },
                            ]}
                          />
                          <Text style={styles.leyendaLabel}>{estado.plural}</Text>
                          <Text style={styles.leyendaCount}>{conteo}</Text>
                          <View
                            style={[
                              styles.leyendaCheckbox,
                              activo && styles.leyendaCheckboxActivo,
                            ]}
                          >
                            {activo && <Check size={11} color="#FFFFFF" />}
                          </View>
                        </TouchableOpacity>
                      );
                    })}

                    {/* Acciones de la leyenda */}
                    <View style={styles.leyendaFooter}>
                      <TouchableOpacity
                        style={[
                          styles.leyendaGhostBtn,
                          filtroEstados.length === 0 && styles.leyendaGhostBtnDisabled,
                        ]}
                        onPress={() => setFiltroEstados([])}
                        disabled={filtroEstados.length === 0}
                      >
                        <Text
                          style={[
                            styles.leyendaGhostText,
                            filtroEstados.length === 0 && styles.leyendaGhostTextDisabled,
                          ]}
                        >
                          Todos
                        </Text>
                      </TouchableOpacity>
                      <View style={styles.leyendaSummary}>
                        <Text style={styles.leyendaSummaryText}>
                          {filtroEstados.length > 0
                            ? `${lotesFiltrados.length} visibles`
                            : `${lotes.length} lotes`}
                        </Text>
                      </View>
                    </View>
                  </View>
                ) : (
                  /* Contenido colapsado compacto */
                  <TouchableOpacity
                    style={styles.leyendaCompactRow}
                    onPress={() => setLeyendaExpandida(true)}
                    activeOpacity={0.7}
                  >
                    <View style={styles.compactItem}>
                      <View style={[styles.miniDot, { backgroundColor: PALETA.Disponible.punto }]} />
                      <Text style={styles.compactText}>{conteoEstados.Disponible}</Text>
                    </View>
                    <View style={styles.compactItem}>
                      <View style={[styles.miniDot, { backgroundColor: PALETA.Reservado.punto }]} />
                      <Text style={styles.compactText}>{conteoEstados.Reservado}</Text>
                    </View>
                    <View style={styles.compactItem}>
                      <View style={[styles.miniDot, { backgroundColor: PALETA.Vendido.punto }]} />
                      <Text style={styles.compactText}>{conteoEstados.Vendido}</Text>
                    </View>
                  </TouchableOpacity>
                )}
              </View>
            )}
          </View>

          {tarjetaVisible && seleccion && (
            <View
              style={[
                styles.detailsRegion,
                usarLateral ? styles.detailsSide : styles.detailsBottom,
                { backgroundColor: tokens.superficie, borderColor: tokens.borde },
              ]}
            >
              <TarjetaLote
                seleccion={seleccion}
                proyectoTitulo={proyectoTitulo}
                manzanas={manzanas}
                lateral={usarLateral}
                maxHeight={maxCardHeight}
                puedeCobrar={!!seleccion.registro && !!onNavigate && !cargando}
                navegacionDisponible={!!onNavigate}
                onClose={() => setSeleccion(null)}
                onCobrar={() => void registrarCobro()}
                precioProyecto={precioBaseProyecto}
              />
            </View>
          )}
        </View>
      </View>

      <ModalShell
        visible={modal === 'filtros'}
        title="Filtros"
        subtitle={`${lotesFiltrados.length} de ${lotes.length} lotes registrados`}
        compact={windowWidth < 600}
        onClose={() => setModal(null)}
        footer={
          <>
            <TouchableOpacity
              style={styles.ghostButton}
              onPress={() => {
                setPrecioMinTxt('');
                setPrecioMaxTxt('');
                setAreaMinTxt('');
                setAreaMaxTxt('');
                setErrorFiltro('');
              }}
            >
              <Text style={styles.ghostText}>Limpiar</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.primaryButton, styles.flex]}
              onPress={aplicarFiltros}
            >
              <Text style={styles.primaryText}>Aplicar filtros</Text>
            </TouchableOpacity>
          </>
        }
      >
        <Text style={styles.sectionTitle}>Precio</Text>
        {renderSugerencias(
          rangosPrecio,
          precioMinTxt,
          precioMaxTxt,
          setPrecioMinTxt,
          setPrecioMaxTxt,
        )}
        {renderRango(
          precioMinTxt,
          precioMaxTxt,
          setPrecioMinTxt,
          setPrecioMaxTxt,
          'S/',
        )}

        <View style={styles.divider} />
        <Text style={styles.sectionTitle}>Área</Text>
        {renderSugerencias(
          rangosArea,
          areaMinTxt,
          areaMaxTxt,
          setAreaMinTxt,
          setAreaMaxTxt,
        )}
        {renderRango(
          areaMinTxt,
          areaMaxTxt,
          setAreaMinTxt,
          setAreaMaxTxt,
          'm²',
        )}

        {!!errorFiltro && (
          <Text style={styles.validationError}>{errorFiltro}</Text>
        )}
      </ModalShell>


      <ModalShell
        visible={modal === 'etapa'}
        title="Etapa"
        subtitle="Filtrar por manzana"
        compact={windowWidth < 600}
        onClose={() => setModal(null)}
        footer={
          <>
            <TouchableOpacity
              style={styles.ghostButton}
              onPress={() => setFiltroEtapa(null)}
            >
              <Text style={styles.ghostText}>Todas</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.primaryButton, styles.flex]}
              onPress={() => setModal(null)}
            >
              <Text style={styles.primaryText}>Ver {lotesFiltrados.length} lotes</Text>
            </TouchableOpacity>
          </>
        }
      >
        {!etapas.length && <Text style={styles.muted}>No hay manzanas registradas.</Text>}
        {etapas.map((etapa) => {
          const activo = filtroEtapa === etapa.id;

          return (
            <TouchableOpacity
              key={etapa.id}
              style={[styles.optionRow, activo && styles.optionActive]}
              onPress={() => setFiltroEtapa(activo ? null : etapa.id)}
              accessibilityRole="radio"
              accessibilityState={{ checked: activo }}
            >
              <Text style={styles.optionLabel}>{etapa.label}</Text>
              <Text style={styles.muted}>{etapa.total} lotes</Text>
              <View style={[styles.checkbox, activo && styles.checkboxActive]}>
                {activo && <Check size={13} color="#FFFFFF" />}
              </View>
            </TouchableOpacity>
          );
        })}
      </ModalShell>

      <ModalShell
        visible={modal === 'qr'}
        title="Consultar desde el celular"
        subtitle="Escanea el código para abrir el proyecto."
        compact={windowWidth < 600}
        onClose={() => setModal(null)}
      >
        <View style={styles.qrWrap}>
          <View style={styles.qrBox}>
            <QRCode
              value={urlVisorPublico}
              size={170}
              backgroundColor="#FFFFFF"
              color="#0F172A"
            />
          </View>
          <Text selectable style={styles.qrUrl}>{urlVisorPublico}</Text>
        </View>

        <View style={styles.divider} />
        <Text style={styles.sectionTitle}>{proyectoTitulo}</Text>

        {!!seleccion && (
          <Text style={styles.muted}>
            Lote {seleccion.registro?.numero ?? seleccion.plano?.numero}
            {' · '}
            {medida(
              primerNumero(
                seleccion.registro?.area,
                seleccion.registro?.areaM2,
                seleccion.plano?.areaM2,
              ),
              'm²',
            )}
          </Text>
        )}

        <View style={styles.divider} />
        <Text style={styles.sectionTitle}>Contactar a un asesor</Text>

        {!asesores.length && (
          <Text style={styles.muted}>No hay asesores disponibles.</Text>
        )}

        {asesores.map((asesor) => (
          <View key={asesor.id} style={styles.advisorRow}>
            <View style={styles.flex}>
              <Text style={styles.optionLabel}>{asesor.nombre}</Text>
              {!!asesor.cargo && <Text style={styles.muted}>{asesor.cargo}</Text>}
            </View>

            <TouchableOpacity
              style={styles.whatsappButton}
              onPress={() => abrirWhatsApp(asesor)}
              accessibilityLabel={`Escribir a ${asesor.nombre} por WhatsApp`}
            >
              <MessageCircle size={16} color="#FFFFFF" />
              <Text style={styles.primaryText}>Contactar</Text>
            </TouchableOpacity>
          </View>
        ))}
      </ModalShell>

      <ImportarPlanoModal
        visible={showImportModal}
        onClose={() => setShowImportModal(false)}
        proyectoId={selectedProjectId}
        proyectoTituloExistente={proyectoTitulo}
        onImportacionExitosa={async (resultado) => {
          setShowImportModal(false);
          const targetId =
            texto(resultado?.proyectoId) || selectedProjectRef.current;

          await cargarProyectos();
          if (!mountedRef.current || !targetId) return;

          if (targetId === selectedProjectRef.current) {
            await cargarDatosProyecto(targetId);
          } else {
            setSelectedProjectId(targetId);
          }
        }}
      />
    </View>
  );
}

const SHADOW: any = Platform.select({
  web: { boxShadow: 'none' },
  default: {
    shadowColor: 'transparent',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0,
    shadowRadius: 0,
    elevation: 0,
  },
});

const styles = StyleSheet.create({
  flex: {
    flex: 1,
    minWidth: 0,
    minHeight: 0,
  },
  container: {
    flex: 1,
    minHeight: 0,
    backgroundColor: Colors.background,
    paddingHorizontal: Layout.pagePadding,
    paddingTop: 8,
    paddingBottom: 10,
  },
  containerFull: {
    paddingHorizontal: 0,
    paddingTop: 0,
    paddingBottom: 0,
  },
  cadLayout: {
    flex: 1,
    minHeight: 260,
    width: '100%',
    maxWidth: Layout.maxWideWidth,
    alignSelf: 'center',
    overflow: 'hidden',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: '#0F172A',
  },
  cadLayoutFull: {
    maxWidth: '100%',
    borderWidth: 0,
    borderRadius: 0,
  },

  // Distribución real del espacio: el plano y la tarjeta son hermanos.
  workspace: {
    flex: 1,
    minWidth: 0,
    minHeight: 0,
    flexDirection: 'column',
  },
  workspaceSide: {
    flexDirection: 'row',
  },
  mapRegion: {
    flex: 1,
    minWidth: 0,
    minHeight: 0,
    position: 'relative',
    overflow: 'hidden',
    backgroundColor: '#0F172A',
  },
  detailsRegion: {
    flexGrow: 0,
    flexShrink: 0,
    backgroundColor: Colors.surface,
  },
  detailsSide: {
    width: 296,
    padding: 8,
    borderLeftWidth: 1,
    borderLeftColor: Colors.border,
    alignItems: 'stretch',
  },
  detailsBottom: {
    width: '100%',
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    alignItems: 'center',
  },

  // Card compacta sin overlay ni position:absolute.
  lotCard: {
    backgroundColor: Colors.background,
    overflow: 'hidden',
    flexShrink: 1,
  },
  lotCardSide: {
    width: '100%',
    borderRadius: 6,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  lotCardBottom: {
    width: '100%',
    maxWidth: 760,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    paddingHorizontal: 11,
    paddingTop: 8,
    paddingBottom: 6,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 7,
  },
  cardTitle: {
    fontFamily: Fonts.bold,
    fontSize: 14,
    lineHeight: 20,
    color: Colors.text,
  },
  cardSubtitle: {
    fontFamily: Fonts.regular,
    fontSize: 11,
    lineHeight: 15,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 4,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusText: {
    fontFamily: Fonts.medium,
    fontSize: 10,
    lineHeight: 14,
  },
  closeButton: {
    width: 32,
    height: 32,
    flexShrink: 0,
    borderRadius: 6,
    backgroundColor: Colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardScroll: {
    flexGrow: 0,
    flexShrink: 1,
    minHeight: 0,
  },
  cardBody: {
    paddingHorizontal: 11,
    paddingTop: 7,
    paddingBottom: 7,
  },
  summaryRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  priceColumn: {
    flexGrow: 1,
    flexShrink: 1,
    minWidth: 120,
  },
  smallLabel: {
    fontFamily: Fonts.regular,
    fontSize: 11,
    lineHeight: 15,
    color: '#64748B',
    marginBottom: 2,
  },
  priceValue: {
    fontFamily: Fonts.bold,
    fontSize: 18,
    lineHeight: 24,
    color: '#FFFFFF',
    fontWeight: 'bold',
  },
  priceMeter: {
    fontFamily: Fonts.regular,
    fontSize: 10,
    lineHeight: 14,
    color: '#64748B',
  },
  measureColumn: {
    flexGrow: 1,
    gap: 4,
  },
  measureText: {
    fontFamily: Fonts.semiBold,
    fontSize: 11,
    lineHeight: 16,
    color: '#334155',
  },
  measureLabel: {
    fontFamily: Fonts.regular,
    color: '#64748B',
  },
  servicesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 5,
    marginTop: 8,
  },
  serviceChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 6,
    paddingVertical: 4,
    backgroundColor: '#F8FAFC',
    borderRadius: 7,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  serviceChipActive: {
    backgroundColor: '#F0FDF4',
    borderColor: '#D1FAE5',
  },
  serviceText: {
    fontFamily: Fonts.medium,
    fontSize: 11,
    lineHeight: 15,
  },
  serviceUnknown: {
    fontFamily: Fonts.semiBold,
    fontSize: 11,
    color: '#64748B',
  },
  serviceLegend: {
    fontFamily: Fonts.regular,
    fontSize: 10,
    lineHeight: 14,
    color: '#64748B',
    marginTop: 4,
  },
  cardNotice: {
    fontFamily: Fonts.regular,
    fontSize: 11,
    lineHeight: 16,
    color: '#92400E',
    backgroundColor: '#FFFBEB',
    borderRadius: 7,
    padding: 7,
    marginTop: 7,
  },
  cardFooter: {
    paddingHorizontal: 10,
    paddingTop: 6,
    paddingBottom: 8,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    backgroundColor: Colors.background,
  },
  paymentButton: {
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 6,
    backgroundColor: Colors.primary,
  },
  paymentText: {
    flex: 1,
    fontFamily: Fonts.semiBold,
    fontSize: 12,
    color: '#FFFFFF',
    textAlign: 'center',
  },
  buttonDisabled: {
    backgroundColor: '#94A3B8',
  },

  // Plano y controles.
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  canvasHint: {
    fontFamily: Fonts.regular,
    fontSize: 12,
    lineHeight: 18,
    color: '#94A3B8',
    marginVertical: 10,
    textAlign: 'center',
  },
  canvasSmall: {
    fontFamily: Fonts.regular,
    fontSize: 11,
    color: '#B2BED0',
  },
  fallbackContent: {
    flexGrow: 1,
    paddingHorizontal: 12,
    paddingBottom: 44,
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    paddingVertical: 24,
  },
  emptyTitle: {
    fontFamily: Fonts.semiBold,
    fontSize: 14,
    color: '#FFFFFF',
    textAlign: 'center',
  },
  manzanasFlow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'flex-start',
    gap: 12,
  },
  manzanaCard: {
    width: 246,
    maxWidth: '100%',
    padding: 10,
    borderWidth: 1,
    borderColor: '#22778B',
    borderRadius: 12,
    backgroundColor: 'rgba(34,211,238,0.05)',
  },
  manzanaHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 7,
    marginBottom: 10,
  },
  manzanaTitle: {
    flex: 1,
    fontFamily: Fonts.semiBold,
    fontSize: 12,
    color: '#67E8F9',
  },
  lotGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },
  lotBox: {
    minWidth: 38,
    minHeight: 38,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 6,
    borderWidth: 2,
  },
  lotText: {
    fontFamily: Fonts.bold,
    fontSize: 11,
    color: '#FFFFFF',
  },
  roundButton: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 20,
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
  },
  topControl: {
    position: 'absolute',
    zIndex: 30,
  },
  roundActive: {
    backgroundColor: Colors.primary,
  },
  pillsWrap: {
    position: 'absolute',
    zIndex: 25,
  },
  pillsContent: {
    flexGrow: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 2,
  },
  pill: {
    minHeight: 34,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
  },
  pillActive: {
    backgroundColor: Colors.primary,
  },
  pillText: {
    fontFamily: Fonts.medium,
    fontSize: 12,
    color: '#1E293B',
  },
  whiteText: {
    color: '#FFFFFF',
  },
  pillCounter: {
    minWidth: 17,
    height: 17,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 4,
  },
  pillCounterText: {
    fontFamily: Fonts.bold,
    fontSize: 10,
    color: Colors.primary,
  },
  sidePanel: {
    position: 'absolute',
    zIndex: 40,
    padding: 12,
    backgroundColor: 'rgba(30,41,59,0.98)',
    borderRadius: 15,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    ...SHADOW,
  },
  panelTitle: {
    fontFamily: Fonts.semiBold,
    fontSize: 14,
    color: '#FFFFFF',
    marginBottom: 8,
  },
  projectList: {
    maxHeight: 200,
    flexShrink: 1,
  },
  panelActionsScroll: {
    maxHeight: 180,
    flexShrink: 1,
  },
  projectRow: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 9,
    marginBottom: 3,
  },
  projectRowActive: {
    backgroundColor: Colors.primary,
  },
  projectName: {
    flex: 1,
    fontFamily: Fonts.medium,
    fontSize: 12,
    lineHeight: 17,
    color: '#F8FAFC',
  },
  panelDivider: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.12)',
    marginVertical: 10,
  },
  panelAction: {
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    padding: 9,
    borderRadius: 9,
    marginTop: 7,
    backgroundColor: Colors.primary,
  },
  panelSecondary: {
    backgroundColor: 'rgba(255,255,255,0.10)',
  },
  panelActionText: {
    fontFamily: Fonts.medium,
    fontSize: 12,
    color: '#FFFFFF',
  },
  hud: {
    position: 'absolute',
    zIndex: 10,
    maxWidth: '92%',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 7,
    backgroundColor: 'rgba(15,23,42,0.8)',
  },
  hudText: {
    fontFamily: Fonts.medium,
    fontSize: 10,
    color: '#CBD5E1',
  },
  errorBanner: {
    position: 'absolute',
    zIndex: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    padding: 8,
    borderRadius: 10,
    backgroundColor: '#FFF7ED',
    borderWidth: 1,
    borderColor: '#FED7AA',
  },
  errorText: {
    flex: 1,
    fontFamily: Fonts.regular,
    fontSize: 12,
    lineHeight: 17,
    color: '#9A3412',
  },

  // Modales.
  modalBackdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
    backgroundColor: 'rgba(15,23,42,0.55)',
  },
  modalBackdropMobile: {
    justifyContent: 'flex-end',
    padding: 0,
  },
  modalCard: {
    width: '100%',
    maxWidth: 480,
    maxHeight: '90%',
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    overflow: 'hidden',
    ...SHADOW,
  },
  modalCardMobile: {
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  modalTitle: {
    fontFamily: Fonts.bold,
    fontSize: 17,
    color: '#0F172A',
    marginBottom: 3,
  },
  modalScroll: {
    flexGrow: 0,
    flexShrink: 1,
  },
  modalBody: {
    padding: 16,
  },
  modalFooter: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    padding: 14,
    backgroundColor: '#F8FAFC',
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  muted: {
    fontFamily: Fonts.regular,
    fontSize: 12,
    lineHeight: 18,
    color: '#64748B',
  },
  sectionTitle: {
    fontFamily: Fonts.semiBold,
    fontSize: 13,
    color: '#0F172A',
    marginBottom: 8,
  },
  primaryButton: {
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: Colors.primary,
  },
  primaryText: {
    fontFamily: Fonts.semiBold,
    fontSize: 12,
    color: '#FFFFFF',
    textAlign: 'center',
  },
  ghostButton: {
    minHeight: 42,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 13,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
  },
  ghostText: {
    fontFamily: Fonts.medium,
    fontSize: 12,
    color: '#334155',
  },
  rangeRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 10,
  },
  input: {
    minHeight: 44,
    paddingHorizontal: 10,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    fontFamily: Fonts.medium,
    fontSize: 13,
    color: '#0F172A',
    backgroundColor: '#FFFFFF',
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 18,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: 'transparent',
  },
  chipActive: {
    backgroundColor: '#EFF6FF',
    borderColor: Colors.primary,
  },
  chipText: {
    fontFamily: Fonts.medium,
    fontSize: 11,
    color: '#475569',
  },
  chipTextActive: {
    color: Colors.primary,
  },
  divider: {
    height: 1,
    backgroundColor: '#E2E8F0',
    marginVertical: 18,
  },
  validationError: {
    fontFamily: Fonts.regular,
    fontSize: 12,
    lineHeight: 18,
    color: '#B91C1C',
    marginTop: 12,
  },
  optionRow: {
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 11,
    marginBottom: 8,
  },
  optionActive: {
    backgroundColor: '#EFF6FF',
    borderColor: Colors.primary,
  },
  optionLabel: {
    flex: 1,
    fontFamily: Fonts.medium,
    fontSize: 13,
    color: '#334155',
  },
  checkbox: {
    width: 21,
    height: 21,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 11,
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  checkboxActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  qrWrap: {
    alignItems: 'center',
  },
  qrBox: {
    padding: 15,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
  },
  qrUrl: {
    marginTop: 10,
    fontFamily: Fonts.regular,
    fontSize: 11,
    lineHeight: 16,
    color: '#64748B',
    textAlign: 'center',
  },
  advisorRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  whatsappButton: {
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 9,
    backgroundColor: '#16A34A',
  },

  // Estilos de la Leyenda Flotante en Pantalla
  leyendaCard: {
    position: 'absolute',
    zIndex: 20,
    width: 215,
    maxWidth: '85%',
    backgroundColor: 'rgba(255, 255, 255, 0.97)',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18,
    shadowRadius: 10,
    elevation: 8,
    overflow: 'hidden',
  },
  leyendaHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 11,
    paddingVertical: 8,
    backgroundColor: '#F8FAFC',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  leyendaHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  leyendaIconDots: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  miniDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  leyendaTitle: {
    fontFamily: Fonts.bold,
    fontSize: 12,
    color: '#0F172A',
  },
  leyendaHeaderActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  leyendaToggleBtn: {
    width: 22,
    height: 22,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 4,
  },
  leyendaCloseBtn: {
    width: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 4,
  },
  leyendaBody: {
    padding: 8,
  },
  leyendaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    backgroundColor: '#FFFFFF',
    marginBottom: 5,
  },
  leyendaRowActivo: {
    backgroundColor: '#EFF6FF',
    borderColor: '#93C5FD',
  },
  leyendaStatusDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
  },
  leyendaLabel: {
    flex: 1,
    fontFamily: Fonts.medium,
    fontSize: 11.5,
    color: '#334155',
  },
  leyendaCount: {
    fontFamily: Fonts.bold,
    fontSize: 11,
    color: '#64748B',
    marginRight: 2,
  },
  leyendaCheckbox: {
    width: 17,
    height: 17,
    borderRadius: 9,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  leyendaCheckboxActivo: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  leyendaFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 5,
    marginTop: 2,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  leyendaGhostBtn: {
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
  },
  leyendaGhostBtnDisabled: {
    borderColor: '#F1F5F9',
    backgroundColor: '#F8FAFC',
  },
  leyendaGhostText: {
    fontFamily: Fonts.medium,
    fontSize: 10.5,
    color: '#334155',
  },
  leyendaGhostTextDisabled: {
    color: '#94A3B8',
  },
  leyendaSummary: {
    paddingHorizontal: 4,
  },
  leyendaSummaryText: {
    fontFamily: Fonts.regular,
    fontSize: 10,
    color: '#64748B',
  },
  leyendaCompactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingVertical: 6,
    paddingHorizontal: 8,
    backgroundColor: '#FFFFFF',
  },
  compactItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  compactText: {
    fontFamily: Fonts.bold,
    fontSize: 11,
    color: '#334155',
  },
});