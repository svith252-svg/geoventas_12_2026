import AppModal from '../components/ui/AppModal';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {  ActivityIndicator,
  KeyboardAvoidingView,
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
  AlertCircle,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock3,
  CreditCard,
  Landmark,
  Percent,
  Printer,
  RotateCcw,
  Save,
  Settings2,
  ShieldCheck,
  SlidersHorizontal,
  TrendingUp,
  X,
} from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { api } from '../services/api';
import type { ScreenProps, ConfiguracionSistema } from '../types';
import { useTheme } from '../services/themeService';

/**
 * OTRAS CONFIGURACIONES — GEOVENTAS
 * - Sin ScrollView alrededor de la página.
 * - Marco global adaptable al contenedor y reactivo al sistema de temas de la plataforma.
 * - Los ajustes se modifican en modales con desplazamiento interno.
 * - Los servicios, campos, payload y simulador se mantienen en el mismo módulo.
 */

type Editor = 'financiamiento' | 'interes' | 'cobros' | 'reserva' | 'igv' | 'impresion' | null;
type NoticeKind = 'success' | 'error' | 'info';
type Notice = { title: string; message: string; type: NoticeKind } | null;

interface PaletaOtrasConfiguraciones {
  canvas: string;
  paper: string;
  superficieElevada: string;
  line: string;
  title: string;
  text: string;
  muted: string;
  primary: string;
  primarySoft: string;
  navy: string;
  textoSobreNavy: string;
  green: string;
  greenSoft: string;
  danger: string;
  dangerSoft: string;
  isDark: boolean;
}

const parseDecimal = (value: string): number => Number.parseFloat(value.trim().replace(',', '.'));
const money = (amount: number): string =>
  `S/ ${amount.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

interface QuickOptionProps {
  text: string;
  selected: boolean;
  onPress: () => void;
  disabled?: boolean;
  ui: PaletaOtrasConfiguraciones;
  estilos: any;
}

function QuickOption({
  text,
  selected,
  onPress,
  disabled = false,
  ui,
  estilos,
}: QuickOptionProps) {
  return (
    <TouchableOpacity
      activeOpacity={0.8}
      accessibilityRole="button"
      accessibilityState={{ selected, disabled }}
      onPress={onPress}
      disabled={disabled}
      style={[
        estilos.quickOption,
        selected && { backgroundColor: ui.primarySoft, borderColor: ui.primary },
      ]}
    >
      <Text
        style={[
          estilos.quickOptionText,
          selected && { color: ui.primary, fontWeight: '800' },
        ]}
      >
        {text}
      </Text>
    </TouchableOpacity>
  );
}

interface FieldProps {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  hint?: string;
  suffix?: string;
  ui: PaletaOtrasConfiguraciones;
  estilos: any;
}

function Field({
  label,
  value,
  onChangeText,
  hint,
  suffix,
  ui,
  estilos,
}: FieldProps) {
  return (
    <View style={estilos.field}>
      <Text style={estilos.fieldLabel}>{label}</Text>
      <View style={[estilos.fieldInputWrap, { backgroundColor: ui.paper, borderColor: ui.line }]}>
        <TextInput
          style={[estilos.fieldInput, { color: ui.title }]}
          keyboardType="decimal-pad"
          value={value}
          onChangeText={onChangeText}
          placeholderTextColor={ui.muted}
          selectTextOnFocus
        />
        {!!suffix && <Text style={estilos.inputSuffix}>{suffix}</Text>}
      </View>
      {!!hint && <Text style={estilos.fieldHint}>{hint}</Text>}
    </View>
  );
}

interface ActionCardProps {
  icon: any;
  title: string;
  detail: string;
  onPress: () => void;
  compact: boolean;
  short: boolean;
  ui: PaletaOtrasConfiguraciones;
  estilos: any;
}

function ActionCard({
  icon: Icon,
  title,
  detail,
  onPress,
  compact,
  short,
  ui,
  estilos,
}: ActionCardProps) {
  return (
    <TouchableOpacity
      style={[
        estilos.actionCard,
        compact && estilos.actionCardCompact,
        short && estilos.actionCardVeryShort,
        { backgroundColor: ui.paper, borderColor: ui.line },
      ]}
      onPress={onPress}
      activeOpacity={0.75}
      accessibilityRole="button"
      accessibilityLabel={`Configurar ${title}`}
    >
      <View style={[estilos.actionIcon, compact && estilos.actionIconCompact, { backgroundColor: ui.primarySoft }]}>
        <Icon size={compact ? 18 : 21} color={ui.primary} strokeWidth={1.9} />
      </View>
      <View style={estilos.actionTextBox}>
        <Text style={[estilos.actionTitle, compact && estilos.actionTitleCompact, { color: ui.title }]} numberOfLines={2}>
          {title}
        </Text>
        <Text style={[estilos.actionDetail, { color: ui.muted }]} numberOfLines={1}>{detail}</Text>
      </View>
      {!compact && <ChevronRight size={17} color={ui.muted} />}
    </TouchableOpacity>
  );
}

export default function OtrasConfiguracionesScreen({ onBack }: ScreenProps & { onBack?: () => void }) {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const tokens = theme.tokens;
  const isDark = theme.id === 'oscuro';

  const ui = useMemo<PaletaOtrasConfiguraciones>(() => ({
    canvas: tokens.fondo,
    paper: tokens.superficie,
    superficieElevada: tokens.superficieElevada || tokens.superficie,
    line: tokens.borde,
    title: tokens.texto,
    text: tokens.texto,
    muted: tokens.textoSuave,
    primary: tokens.primario,
    primarySoft: tokens.primarioSuave,
    navy: isDark ? (tokens.superficieElevada || '#1F2937') : tokens.primario,
    textoSobreNavy: '#FFFFFF',
    green: tokens.exito,
    greenSoft: tokens.exitoSuave,
    danger: tokens.error,
    dangerSoft: tokens.errorSuave,
    isDark,
  }), [tokens, isDark]);

  const s = useMemo(() => crearEstilos(ui), [ui]);

  const { width: viewportWidth, height: viewportHeight } = useWindowDimensions();
  const [containerWidth, setContainerWidth] = useState(0);
  const [containerHeight, setContainerHeight] = useState(0);

  // Un contenedor embebido puede medir 390px aunque la ventana tenga 1200px.
  const availableWidth = containerWidth || viewportWidth;
  const availableHeight = containerHeight || viewportHeight;
  const mobile = availableWidth < 650;
  const narrow = availableWidth < 390;
  const compactHeight = availableHeight < 710;
  const veryShort = availableHeight < 600;

  // Valores persistidos por la API actual.
  const [numeroCuotas, setNumeroCuotas] = useState('12');
  const [porcentajeInicial, setPorcentajeInicial] = useState('10.00');
  const [porcentajeFinanciamiento, setPorcentajeFinanciamiento] = useState('90.00');
  const [tasaInteresAnual, setTasaInteresAnual] = useState('0.00');
  const [diaPagoMensual, setDiaPagoMensual] = useState(15);
  const [diasVigenciaSeparacion, setDiasVigenciaSeparacion] = useState(15);
  const [ventaAfectaIgv, setVentaAfectaIgv] = useState(true);
  const [porcentajeIgv, setPorcentajeIgv] = useState('18.00');
  const [tipoImpresion, setTipoImpresion] = useState<'A4' | 'Ticketera de 58 mm' | 'Ticketera de 80 mm'>('A4');
  const [fechaActualizacion, setFechaActualizacion] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveStage, setSaveStage] = useState('');
  const [activeEditor, setActiveEditor] = useState<Editor>(null);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  const [hasChanges, setHasChanges] = useState(false);

  const cargarConfiguracion = useCallback(async () => {
    setIsLoading(true);
    setLoadError(false);
    try {
      const res = await api.getConfiguracionSistema();
      if (res?.success && res.data) {
        const d = res.data;
        const ini = d.porcentajeInicial !== undefined && d.porcentajeInicial !== null
          ? Number(d.porcentajeInicial)
          : 10;
        const fin = d.porcentajeFinanciamiento !== undefined && d.porcentajeFinanciamiento !== null
          ? Number(d.porcentajeFinanciamiento)
          : (100 - ini);
        setNumeroCuotas(String(d.numeroCuotas ?? 12));
        setPorcentajeInicial(ini.toFixed(2));
        setPorcentajeFinanciamiento(fin.toFixed(2));
        setTasaInteresAnual(String(d.tasaInteresAnual ?? '0.00'));
        setDiaPagoMensual(d.diaPagoMensual ?? 15);
        setDiasVigenciaSeparacion(d.diasVigenciaSeparacion ?? 15);
        setVentaAfectaIgv(d.ventaAfectaIgv !== false);
        setPorcentajeIgv(d.porcentajeIgv !== undefined && d.porcentajeIgv !== null ? Number(d.porcentajeIgv).toFixed(2) : '18.00');
        const rawImp = d.tipoImpresion || 'A4';
        if (rawImp.includes('58')) {
          setTipoImpresion('Ticketera de 58 mm');
        } else if (rawImp.includes('80')) {
          setTipoImpresion('Ticketera de 80 mm');
        } else {
          setTipoImpresion('A4');
        }
        if (d.fechaActualizacion) {
          const date = new Date(d.fechaActualizacion);
          setFechaActualizacion(Number.isNaN(date.getTime())
            ? String(d.fechaActualizacion)
            : date.toLocaleString('es-PE'));
        } else {
          setFechaActualizacion('');
        }
        setHasChanges(false);
      } else {
        setLoadError(true);
      }
    } catch (err) {
      console.warn('Error al cargar configuraciones:', err);
      setLoadError(true);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void cargarConfiguracion();
  }, [cargarConfiguracion]);

  const actualizarInicial = (val: string) => {
    setPorcentajeInicial(val);
    setHasChanges(true);
    const number = parseDecimal(val);
    if (Number.isFinite(number) && number >= 0 && number <= 100) {
      setPorcentajeFinanciamiento((100 - number).toFixed(2));
    }
  };

  const actualizarFinanciamiento = (val: string) => {
    setPorcentajeFinanciamiento(val);
    setHasChanges(true);
    const number = parseDecimal(val);
    if (Number.isFinite(number) && number >= 0 && number <= 100) {
      setPorcentajeInicial((100 - number).toFixed(2));
    }
  };

  // Mismos datos de simulación que la pantalla original.
  const precioRef = 50000;
  const cuotasParsed = Number.parseInt(numeroCuotas, 10);
  const numCuotasNum = Number.isFinite(cuotasParsed) && cuotasParsed > 0 ? cuotasParsed : 12;
  const inicialParsed = parseDecimal(porcentajeInicial);
  const pctInicialNum = Number.isFinite(inicialParsed) ? Math.min(100, Math.max(0, inicialParsed)) : 10;
  const finParsed = parseDecimal(porcentajeFinanciamiento);
  const pctFinanciamientoNum = Number.isFinite(finParsed) ? Math.min(100, Math.max(0, finParsed)) : 100 - pctInicialNum;
  const montoInicialRef = Math.round(precioRef * pctInicialNum) / 100;
  const saldoFinanciarRef = Math.max(0, precioRef - montoInicialRef);
  const cuotaEstimadaRef = useMemo(() => {
    const tea = parseDecimal(tasaInteresAnual);
    const rate = Number.isFinite(tea) ? tea : 0;
    if (rate <= 0 || saldoFinanciarRef <= 0) {
      return Math.round((saldoFinanciarRef / numCuotasNum) * 100) / 100;
    }
    const r = (rate / 100) / 12;
    const compound = Math.pow(1 + r, numCuotasNum);
    return Math.round((saldoFinanciarRef * (r * compound) / (compound - 1)) * 100) / 100;
  }, [saldoFinanciarRef, numCuotasNum, tasaInteresAnual]);

  const igvParsed = parseDecimal(porcentajeIgv);
  const pctIgvNum = Number.isFinite(igvParsed) && igvParsed >= 0 ? igvParsed : 18;
  const igvMontoRef = useMemo(() => {
    if (!ventaAfectaIgv || pctIgvNum <= 0) return 0;
    const base = precioRef / (1 + (pctIgvNum / 100));
    return Math.round((precioRef - base) * 100) / 100;
  }, [ventaAfectaIgv, pctIgvNum, precioRef]);
  const baseImponibleRef = precioRef - igvMontoRef;

  const restablecer = () => {
    setNumeroCuotas('12');
    setPorcentajeInicial('10.00');
    setPorcentajeFinanciamiento('90.00');
    setTasaInteresAnual('0.00');
    setDiaPagoMensual(15);
    setDiasVigenciaSeparacion(15);
    setVentaAfectaIgv(true);
    setPorcentajeIgv('18.00');
    setTipoImpresion('A4');
    setHasChanges(true);
    setShowResetConfirm(false);
    setNotice({
      title: 'Valores restablecidos',
      message: 'Se aplicaron los valores predeterminados al formulario. Pulsa «Guardar cambios» para enviarlos al servidor.',
      type: 'info',
    });
  };

  const handleGuardar = async () => {
    if (isSaving || isLoading || loadError) return;
    const cuotas = Number.parseInt(numeroCuotas.trim(), 10);
    const inicial = parseDecimal(porcentajeInicial);
    const financiamiento = parseDecimal(porcentajeFinanciamiento);
    const interes = parseDecimal(tasaInteresAnual);
    const igv = parseDecimal(porcentajeIgv);

    if (!Number.isInteger(cuotas) || cuotas <= 0 || !/^\d+$/.test(numeroCuotas.trim())) {
      setNotice({ title: 'Número de cuotas inválido', message: 'Ingresa un número entero de cuotas mayor que cero.', type: 'error' });
      return;
    }
    if (!Number.isFinite(inicial) || inicial < 0 || inicial > 100) {
      setNotice({ title: 'Cuota inicial inválida', message: 'El porcentaje de inicial debe estar entre 0 y 100%.', type: 'error' });
      return;
    }
    if (!Number.isFinite(financiamiento) || financiamiento < 0 || financiamiento > 100) {
      setNotice({ title: 'Financiamiento inválido', message: 'El porcentaje de financiamiento debe estar entre 0 y 100%.', type: 'error' });
      return;
    }
    if (!Number.isFinite(interes) || interes < 0) {
      setNotice({ title: 'Interés anual inválido', message: 'La tasa de interés debe ser un número mayor o igual a cero.', type: 'error' });
      return;
    }
    if (!Number.isFinite(igv) || igv < 0 || igv > 100) {
      setNotice({ title: 'Tasa de IGV inválida', message: 'El porcentaje de IGV debe estar entre 0 y 100%.', type: 'error' });
      return;
    }
    const payload: ConfiguracionSistema = {
      id: 1,
      numeroCuotas: cuotas,
      porcentajeInicial: inicial,
      porcentajeFinanciamiento: financiamiento,
      tasaInteresAnual: interes,
      diaPagoMensual,
      diasVigenciaSeparacion,
      ventaAfectaIgv,
      porcentajeIgv: igv,
      tipoImpresion,
    };

    setIsSaving(true);
    setSaveStage('Conectando con el servidor...');
    try {
      const res = await api.guardarConfiguracionSistema(payload);
      if (res?.success) {
        setHasChanges(false);
        setActiveEditor(null);
        setNotice({
          title: 'Configuración guardada',
          message: 'Los parámetros del sistema fueron actualizados con éxito en la base de datos.',
          type: 'success',
        });
        void cargarConfiguracion();
      } else {
        setNotice({
          title: 'No se pudo guardar',
          message: res?.message || 'El servidor devolvió un error al persistir los cambios.',
          type: 'error',
        });
      }
    } catch (err: any) {
      setNotice({
        title: 'Error de conexión',
        message: err?.message || 'Ocurrió un problema de red al guardar la configuración.',
        type: 'error',
      });
    } finally {
      setIsSaving(false);
      setSaveStage('');
    }
  };

  const editorTitle = activeEditor === 'financiamiento' ? 'Financiamiento del lote'
    : activeEditor === 'interes' ? 'Interés anual'
      : activeEditor === 'cobros' ? 'Vencimiento mensual'
        : activeEditor === 'reserva' ? 'Vigencia de separación'
          : activeEditor === 'igv' ? 'Impuesto General a las Ventas (IGV)'
            : 'Formato de impresión';
  const editorIcon = activeEditor === 'financiamiento' ? CreditCard
    : activeEditor === 'interes' ? TrendingUp
      : activeEditor === 'cobros' ? CalendarDays
        : activeEditor === 'reserva' ? Clock3
          : activeEditor === 'igv' ? Percent
            : Printer;
  const EditorIcon = editorIcon;

  return (
    <View
      style={s.screen}
      onLayout={({ nativeEvent }) => {
        const { width, height } = nativeEvent.layout;
        if (Math.abs(width - containerWidth) >= 1) setContainerWidth(width);
        if (Math.abs(height - containerHeight) >= 1) setContainerHeight(height);
      }}
    >
      <View style={[s.header, mobile && s.headerMobile]}>
        <View style={s.headerLeft}>
          <View style={[s.headerIcon, mobile && s.headerIconMobile]}>
            <Settings2 size={mobile ? 20 : 23} color={ui.primary} strokeWidth={1.9} />
          </View>
          <View style={s.titleBox}>
            <Text style={[s.pageTitle, mobile && s.pageTitleMobile]} numberOfLines={1}>
              {t('menu.otherSettings', 'Otras configuraciones')}
            </Text>
            {!mobile && <Text style={s.pageSubtitle}>Políticas de venta, financiamiento y reserva</Text>}
          </View>
        </View>
        <View style={s.headerRight}>
          {hasChanges && <View style={s.pendingDot} />}
          {!mobile && <Text style={s.headerState} numberOfLines={1}>{hasChanges ? 'Sin guardar' : 'Configurado'}</Text>}
          {loadError && (
            <TouchableOpacity onPress={() => void cargarConfiguracion()} style={s.retryButton}>
              <RotateCcw color={ui.primary} size={16} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {isLoading ? (
        <View style={s.loadingCenter}>
          <ActivityIndicator size="large" color={ui.primary} />
          <Text style={s.loadingLabel}>Consultando configuración...</Text>
        </View>
      ) : (
        <ScrollView
          style={s.pageScroll}
          contentContainerStyle={[s.pageScrollContent, mobile && s.pageScrollContentMobile]}
          showsVerticalScrollIndicator={true}
        >
          {/* INDICADORES RESUMIDOS */}
          <View style={[s.metricsRow, mobile && s.metricsRowMobile]}>
            <View style={[s.metricCard, mobile && s.metricCardMobile, veryShort && mobile && s.metricCardVeryShort]}>
              <Text style={s.metricCaption} numberOfLines={1}>Cuotas</Text>
              <Text style={[s.metricNumber, mobile && s.metricNumberMobile]}>{numCuotasNum}</Text>
              {!compactHeight && !mobile && <Text style={s.metricFoot}>Mensuales</Text>}
            </View>
            <View style={[s.metricCard, mobile && s.metricCardMobile, veryShort && mobile && s.metricCardVeryShort]}>
              <Text style={s.metricCaption} numberOfLines={1}>Cuota inicial</Text>
              <Text style={[s.metricNumber, mobile && s.metricNumberMobile]}>{pctInicialNum.toFixed(0)}%</Text>
              {!compactHeight && !mobile && <Text style={s.metricFoot}>Del valor del lote</Text>}
            </View>
            <View style={[s.metricCard, mobile && s.metricCardMobile, veryShort && mobile && s.metricCardVeryShort]}>
              <Text style={s.metricCaption} numberOfLines={1}>Financiamiento</Text>
              <Text style={[s.metricNumber, mobile && s.metricNumberMobile]}>{pctFinanciamientoNum.toFixed(0)}%</Text>
              {!compactHeight && !mobile && <Text style={s.metricFoot}>Saldo financiado</Text>}
            </View>
          </View>

          {/* CUERPO PRINCIPAL — columnas en escritorio, apilado y con alturas acotadas en móvil. */}
          <View style={[s.workspace, mobile && s.workspaceMobile]}>
            <View style={[s.settingsPanel, mobile && s.settingsPanelMobile]}>
              <View style={[s.sectionHeader, compactHeight && s.sectionHeaderSmall]}>
                <View style={s.sectionHeaderLeft}>
                  <SlidersHorizontal size={17} color={ui.primary} />
                  <Text style={s.sectionTitle}>Parámetros</Text>
                </View>
                <Text style={s.sectionCounter}>6 ajustes</Text>
              </View>
              <View style={s.actionsGrid}>
                <View style={s.actionColumn}>
                  <ActionCard
                    compact={mobile}
                    short={veryShort}
                    icon={CreditCard}
                    title="Financiamiento"
                    detail={`${numCuotasNum} cuotas · ${pctInicialNum.toFixed(0)}% inicial`}
                    onPress={() => setActiveEditor('financiamiento')}
                    ui={ui}
                    estilos={s}
                  />
                  <ActionCard
                    compact={mobile}
                    short={veryShort}
                    icon={CalendarDays}
                    title="Día de pago"
                    detail={`Día ${diaPagoMensual} de cada mes`}
                    onPress={() => setActiveEditor('cobros')}
                    ui={ui}
                    estilos={s}
                  />
                  <ActionCard
                    compact={mobile}
                    short={veryShort}
                    icon={Percent}
                    title="Régimen de IGV"
                    detail={ventaAfectaIgv ? `Afecta al IGV · Tasa ${pctIgvNum.toFixed(2)}%` : 'Inafecta al IGV (Exonerada / 0%)'}
                    onPress={() => setActiveEditor('igv')}
                    ui={ui}
                    estilos={s}
                  />
                </View>
                <View style={s.actionColumn}>
                  <ActionCard
                    compact={mobile}
                    short={veryShort}
                    icon={TrendingUp}
                    title="Interés anual"
                    detail={`${tasaInteresAnual}% TEA`}
                    onPress={() => setActiveEditor('interes')}
                    ui={ui}
                    estilos={s}
                  />
                  <ActionCard
                    compact={mobile}
                    short={veryShort}
                    icon={Clock3}
                    title="Separación"
                    detail={`${diasVigenciaSeparacion} días de vigencia`}
                    onPress={() => setActiveEditor('reserva')}
                    ui={ui}
                    estilos={s}
                  />
                  <ActionCard
                    compact={mobile}
                    short={veryShort}
                    icon={Printer}
                    title="Tipo de impresión"
                    detail={tipoImpresion}
                    onPress={() => setActiveEditor('impresion')}
                    ui={ui}
                    estilos={s}
                  />
                </View>
              </View>

              {/* TRES BOTONES DE SELECCIÓN DIRECTA DE IMPRESIÓN */}
              <View style={[
                s.impresionSection,
                { backgroundColor: ui.paper, borderColor: ui.line }
              ]}>
                <View style={s.impresionHeader}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <View style={[s.actionIcon, { backgroundColor: ui.primarySoft, width: 34, height: 34, borderRadius: 8, alignItems: 'center', justifyContent: 'center' }]}>
                      <Printer size={18} color={ui.primary} />
                    </View>
                    <View>
                      <Text style={[s.impresionHeaderTitle, { color: ui.title }]}>
                        Tipo de impresión predeterminado
                      </Text>
                      <Text style={[s.impresionHeaderSubtitle, { color: ui.muted }]}>
                        Seleccionar A4, Ticketera de 58 mm o Ticketera de 80 mm
                      </Text>
                    </View>
                  </View>
                  <View style={[s.impresionBadge, { backgroundColor: ui.primarySoft }]}>
                    <Text style={[s.impresionBadgeText, { color: ui.primary }]}>{tipoImpresion}</Text>
                  </View>
                </View>

                <View style={s.impresionButtonsContainer}>
                  {[
                    { id: 'A4', label: 'A4 normal', desc: 'Hoja Estándar' },
                    { id: 'Ticketera de 80 mm', label: 'Etiquetera 80', desc: '80 mm térmico' },
                    { id: 'Ticketera de 58 mm', label: 'Etiquetera 58', desc: '58 mm térmico' },
                  ].map((btn) => {
                    const activo = tipoImpresion === btn.id;
                    return (
                      <TouchableOpacity
                        key={btn.id}
                        onPress={() => {
                          setTipoImpresion(btn.id as any);
                          setHasChanges(true);
                        }}
                        style={[
                          s.impresionBtn,
                          {
                            backgroundColor: activo ? ui.primary : (ui.isDark ? ui.canvas : '#F8FAFC'),
                            borderColor: activo ? ui.primary : ui.line,
                          }
                        ]}
                        activeOpacity={0.75}
                        accessibilityRole="button"
                      >
                        <Text style={[
                          s.impresionBtnText,
                          { color: activo ? ui.textoSobreNavy : ui.title }
                        ]}>
                          {btn.label}
                        </Text>
                        <Text style={[
                          s.impresionBtnDesc,
                          { color: activo ? 'rgba(255,255,255,0.85)' : ui.muted }
                        ]}>
                          {btn.desc}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {!mobile && (
                <View style={s.panelInfo}>
                  <ShieldCheck size={17} color={ui.green} />
                  <Text style={s.panelInfoText}>Los cambios se aplicarán cuando los guardes en el servidor.</Text>
                </View>
              )}
            </View>

            {/* SIMULADOR */}
            <View style={[s.previewPanel, mobile && s.previewPanelMobile]}>
              <View style={[s.sectionHeader, compactHeight && s.sectionHeaderSmall]}>
                <View style={s.sectionHeaderLeft}>
                  <Landmark size={17} color={ui.primary} />
                  <Text style={s.sectionTitle}>Vista previa</Text>
                </View>
                <Text style={s.referenceTag}>Ejemplo S/ 50 000</Text>
              </View>
              <View style={[s.previewHighlight, mobile && s.previewHighlightMobile, veryShort && mobile && s.previewHighlightVeryShort]}>
                <View style={s.highlightLeft}>
                  <Text style={s.highlightCaption}>Cuota mensual estimada</Text>
                  <Text style={[s.highlightAmount, narrow && s.highlightAmountNarrow]} numberOfLines={1} adjustsFontSizeToFit>
                    {money(cuotaEstimadaRef)}
                  </Text>
                </View>
                <View style={s.paymentCount}>
                  <Text style={s.paymentCountBig}>{numCuotasNum}</Text>
                  <Text style={s.paymentCountSmall}>cuotas</Text>
                </View>
              </View>
              <View style={s.previewScrollContent}>
                <View style={s.previewRow}>
                  <Text style={s.previewKey}>Precio referencial</Text>
                  <Text style={s.previewValue}>{money(precioRef)}</Text>
                </View>
                <View style={s.previewRow}>
                  <Text style={s.previewKey}>Cuota inicial ({pctInicialNum.toFixed(2)}%)</Text>
                  <Text style={s.previewValue}>{money(montoInicialRef)}</Text>
                </View>
                <View style={s.previewRow}>
                  <Text style={s.previewKey}>Saldo a financiar</Text>
                  <Text style={s.previewValue}>{money(saldoFinanciarRef)}</Text>
                </View>
                <View style={s.previewRow}>
                  <Text style={s.previewKey}>Interés anual</Text>
                  <Text style={s.previewValue}>{tasaInteresAnual}%</Text>
                </View>
                <View style={s.previewRow}>
                  <Text style={s.previewKey}>Día de vencimiento</Text>
                  <Text style={s.previewValue}>Día {diaPagoMensual}</Text>
                </View>
                <View style={s.previewRow}>
                  <Text style={s.previewKey}>Vigencia de reserva</Text>
                  <Text style={s.previewValue}>{diasVigenciaSeparacion} días</Text>
                </View>
                <View style={s.previewRow}>
                  <Text style={s.previewKey}>Tipo de impresión</Text>
                  <Text style={[s.previewValue, { color: ui.primary, fontWeight: '700' }]}>{tipoImpresion}</Text>
                </View>
              </View>
              {!!fechaActualizacion && !compactHeight && !mobile && (
                <Text style={s.updateDate} numberOfLines={1}>Último guardado: {fechaActualizacion}</Text>
              )}
            </View>
          </View>

          {/* PIE DE ACCIONES */}
          <View style={[s.footer, mobile && s.footerMobile, veryShort && s.footerVeryShort]}>
            <View style={s.footerStatus}>
              <View style={[s.statusDot, loadError && s.statusDotError]} />
              <Text style={s.footerStatusText} numberOfLines={1}>
                {loadError ? 'No se pudo consultar el servidor' : hasChanges ? 'Cambios pendientes' : 'Configuración cargada'}
              </Text>
            </View>
            <View style={[s.footerButtons, mobile && s.footerButtonsMobile]}>
              <TouchableOpacity
                style={[s.secondaryButton, mobile && s.mobileButton]}
                onPress={() => setShowResetConfirm(true)}
                disabled={isSaving}
                accessibilityRole="button"
              >
                <RotateCcw size={16} color={ui.text} />
                <Text style={s.secondaryText}>Restablecer</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[s.primaryButton, mobile && s.mobileButton, isSaving && s.disabledButton]}
                onPress={() => void handleGuardar()}
                disabled={isSaving || loadError}
                accessibilityRole="button"
              >
                {isSaving ? <ActivityIndicator color="#FFFFFF" size="small" /> : <Save size={16} color="#FFFFFF" />}
                <Text style={s.primaryText}>{narrow ? 'Guardar' : 'Guardar cambios'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      )}

      {/* EDICIÓN EN MODALES. El scroll ocurre en el modal, nunca en la página. */}
      <AppModal legacyContent visible={!!activeEditor} transparent animationType="fade" onRequestClose={() => setActiveEditor(null)}>
        <KeyboardAvoidingView
          style={s.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={[s.editorModal, { maxHeight: Math.max(240, viewportHeight - 56) }]}>
            <View style={s.modalTop}>
              <View style={s.modalTopLeft}>
                <View style={s.modalIcon}><EditorIcon size={21} color={ui.primary} /></View>
                <View style={s.modalTitleWrap}>
                  <Text style={s.modalTitle} numberOfLines={2}>{editorTitle}</Text>
                  <Text style={s.modalSubtitle}>Editar parámetros del sistema</Text>
                </View>
              </View>
              <TouchableOpacity accessibilityRole="button" accessibilityLabel="Cerrar" style={s.closeButton} onPress={() => setActiveEditor(null)}>
                <X size={19} color={ui.muted} />
              </TouchableOpacity>
            </View>
            <ScrollView
              style={s.editorScroll}
              contentContainerStyle={s.editorScrollContent}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              nestedScrollEnabled
            >
              {activeEditor === 'financiamiento' && (
                <>
                  <Field
                    label="Número de cuotas mensuales"
                    value={numeroCuotas}
                    suffix="cuotas"
                    onChangeText={(v) => { setNumeroCuotas(v.replace(/[^0-9]/g, '')); setHasChanges(true); }}
                    ui={ui}
                    estilos={s}
                  />
                  <View style={s.optionsRow}>
                    {['12', '18', '24', '36'].map(v => (
                      <QuickOption
                        key={v}
                        text={`${v} cuotas`}
                        selected={numeroCuotas === v}
                        onPress={() => { setNumeroCuotas(v); setHasChanges(true); }}
                        ui={ui}
                        estilos={s}
                      />
                    ))}
                  </View>
                  <View style={s.modalDivider} />
                  <Field
                    label="Cuota inicial"
                    value={porcentajeInicial}
                    suffix="%"
                    onChangeText={actualizarInicial}
                    hint="El porcentaje financiado se actualiza automáticamente."
                    ui={ui}
                    estilos={s}
                  />
                  <View style={s.optionsRow}>
                    {[5, 10, 15, 20, 30].map(v => (
                      <QuickOption
                        key={v}
                        text={`${v}%`}
                        selected={pctInicialNum === v}
                        onPress={() => actualizarInicial(v.toFixed(2))}
                        ui={ui}
                        estilos={s}
                      />
                    ))}
                  </View>
                  <View style={s.modalDivider} />
                  <Field
                    label="Porcentaje financiado"
                    value={porcentajeFinanciamiento}
                    suffix="%"
                    onChangeText={actualizarFinanciamiento}
                    hint="La cuota inicial se ajusta para completar el 100%."
                    ui={ui}
                    estilos={s}
                  />
                  <View style={s.optionsRow}>
                    {[70, 80, 85, 90, 95].map(v => (
                      <QuickOption
                        key={v}
                        text={`${v}%`}
                        selected={pctFinanciamientoNum === v}
                        onPress={() => actualizarFinanciamiento(v.toFixed(2))}
                        ui={ui}
                        estilos={s}
                      />
                    ))}
                  </View>
                </>
              )}
              {activeEditor === 'interes' && (
                <>
                  <Field
                    label="Tasa de interés anual (TEA)"
                    value={tasaInteresAnual}
                    suffix="%"
                    onChangeText={(v) => { setTasaInteresAnual(v); setHasChanges(true); }}
                    hint="0% indica que no se cobrará interés en la simulación."
                    ui={ui}
                    estilos={s}
                  />
                  <View style={s.optionsRow}>
                    {['0.00', '6.00', '12.00', '18.00'].map(v => (
                      <QuickOption
                        key={v}
                        text={`${v}%`}
                        selected={parseDecimal(tasaInteresAnual) === Number(v)}
                        onPress={() => { setTasaInteresAnual(v); setHasChanges(true); }}
                        ui={ui}
                        estilos={s}
                      />
                    ))}
                  </View>
                </>
              )}
              {activeEditor === 'cobros' && (
                <>
                  <Text style={s.editorDescription}>Selecciona el día del mes que se usará por defecto para el vencimiento de las cuotas.</Text>
                  <View style={s.optionsRow}>
                    {[5, 10, 15, 20, 25, 30].map(v => (
                      <QuickOption
                        key={v}
                        text={`Día ${v}`}
                        selected={diaPagoMensual === v}
                        onPress={() => { setDiaPagoMensual(v); setHasChanges(true); }}
                        ui={ui}
                        estilos={s}
                      />
                    ))}
                  </View>
                </>
              )}
              {activeEditor === 'reserva' && (
                <>
                  <Text style={s.editorDescription}>Selecciona la vigencia máxima predeterminada para una separación o reserva de lote.</Text>
                  <View style={s.optionsRow}>
                    {[7, 15, 30].map(v => (
                      <QuickOption
                        key={v}
                        text={`${v} días calendario`}
                        selected={diasVigenciaSeparacion === v}
                        onPress={() => { setDiasVigenciaSeparacion(v); setHasChanges(true); }}
                        ui={ui}
                        estilos={s}
                      />
                    ))}
                  </View>
                </>
              )}
              {activeEditor === 'igv' && (
                <>
                  <View style={{ marginBottom: 16 }}>
                    <Text style={s.fieldLabel}>Condición frente al IGV</Text>
                    <View style={{ flexDirection: 'row', gap: 10 }}>
                      <TouchableOpacity
                        activeOpacity={0.8}
                        onPress={() => { setVentaAfectaIgv(true); setHasChanges(true); }}
                        style={[
                          s.regimenBtn,
                          ventaAfectaIgv && s.regimenBtnActive,
                        ]}
                      >
                        <CheckCircle2 size={18} color={ventaAfectaIgv ? ui.primary : ui.muted} />
                        <View style={{ flex: 1 }}>
                          <Text style={[s.regimenBtnTitle, ventaAfectaIgv && { color: ui.primary, fontWeight: '800' }]}>
                            Afecta al IGV
                          </Text>
                          <Text style={s.regimenBtnSubtitle}>Aplica impuesto a la operación</Text>
                        </View>
                      </TouchableOpacity>

                      <TouchableOpacity
                        activeOpacity={0.8}
                        onPress={() => { setVentaAfectaIgv(false); setHasChanges(true); }}
                        style={[
                          s.regimenBtn,
                          !ventaAfectaIgv && s.regimenBtnActive,
                        ]}
                      >
                        <CheckCircle2 size={18} color={!ventaAfectaIgv ? ui.primary : ui.muted} />
                        <View style={{ flex: 1 }}>
                          <Text style={[s.regimenBtnTitle, !ventaAfectaIgv && { color: ui.primary, fontWeight: '800' }]}>
                            Inafecta al IGV
                          </Text>
                          <Text style={s.regimenBtnSubtitle}>Operación no gravada (0%)</Text>
                        </View>
                      </TouchableOpacity>
                    </View>
                  </View>

                  <View style={s.modalDivider} />

                  <Field
                    label="Monto / Tasa de IGV"
                    value={porcentajeIgv}
                    suffix="%"
                    onChangeText={(v) => { setPorcentajeIgv(v); setHasChanges(true); }}
                    ui={ui}
                    estilos={s}
                  />
                </>
              )}
              {activeEditor === 'impresion' && (
                <>
                  <Text style={s.editorDescription}>
                    Selecciona el formato predeterminado para la emisión e impresión de comprobantes de pago y recibos de cobranza.
                  </Text>
                  <View style={{ gap: 10, marginTop: 12 }}>
                    {[
                      {
                        id: 'A4',
                        title: 'A4 normal (Hoja Estándar)',
                        subtitle: 'Formato completo 210 x 297 mm',
                        desc: 'Diseño corporativo en hoja A4 con detalles de operación, adquirente, datos de lote, liquidación tributaria e IGV y firmas.'
                      },
                      {
                        id: 'Ticketera de 80 mm',
                        title: 'Etiquetera 80 (Ticketera de 80 mm)',
                        subtitle: 'Formato térmico POS estándar (80 mm / 3 pulgadas)',
                        desc: 'Ideal para impresoras de punto de venta y etiqueteras térmicas (Epson TM-T20, Bixolon, Xprinter) con altura continua y sin márgenes extras.'
                      },
                      {
                        id: 'Ticketera de 58 mm',
                        title: 'Etiquetera 58 (Ticketera de 58 mm)',
                        subtitle: 'Formato térmico ultra compacto (58 mm / 2 pulgadas)',
                        desc: 'Formato sintetizado especial para etiqueteras y ticketeras térmicas portátiles y móviles Bluetooth / USB.'
                      },
                    ].map((item) => {
                      const selected = tipoImpresion === item.id;
                      return (
                        <TouchableOpacity
                          key={item.id}
                          activeOpacity={0.8}
                          onPress={() => { setTipoImpresion(item.id as any); setHasChanges(true); }}
                          style={[
                            s.regimenBtn,
                            { flexDirection: 'row', alignItems: 'center', padding: 14, gap: 12 },
                            selected && s.regimenBtnActive,
                          ]}
                        >
                          <CheckCircle2 size={20} color={selected ? ui.primary : ui.muted} />
                          <View style={{ flex: 1 }}>
                            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                              <Text style={[s.regimenBtnTitle, selected && { color: ui.primary, fontWeight: '800' }]}>
                                {item.title}
                              </Text>
                              {selected && (
                                <View style={{ paddingHorizontal: 8, paddingVertical: 2, borderRadius: 4, backgroundColor: ui.primarySoft }}>
                                  <Text style={{ fontSize: 10, fontWeight: '800', color: ui.primary }}>ACTIVO</Text>
                                </View>
                              )}
                            </View>
                            <Text style={[s.regimenBtnSubtitle, { fontSize: 12, fontWeight: '600', color: selected ? ui.title : ui.muted, marginTop: 2 }]}>
                              {item.subtitle}
                            </Text>
                            <Text style={{ fontSize: 11, color: ui.muted, marginTop: 4, lineHeight: 15 }}>
                              {item.desc}
                            </Text>
                          </View>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </>
              )}
              {activeEditor !== 'igv' && (
                <View style={s.editorInfoBox}>
                  <ShieldCheck size={17} color={ui.primary} />
                  <Text style={s.editorInfoText}>Los cambios se reflejan en la vista previa. Para guardarlos definitivamente usa «Guardar cambios».</Text>
                </View>
              )}
            </ScrollView>
            <View style={s.modalFooter}>
              <TouchableOpacity style={s.secondaryButton} onPress={() => setActiveEditor(null)} accessibilityRole="button">
                <Text style={s.secondaryText}>Cerrar</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[s.primaryButton, loadError && s.disabledButton]} disabled={isSaving || loadError} onPress={() => void handleGuardar()} accessibilityRole="button">
                <Save size={16} color="#FFFFFF" /><Text style={s.primaryText}>Guardar cambios</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </AppModal>

      {/* CONFIRMACIÓN PARA RESTABLECER: no escribe en el servidor hasta guardar. */}
      <AppModal legacyContent visible={showResetConfirm} transparent animationType="fade" onRequestClose={() => setShowResetConfirm(false)}>
        <View style={s.modalOverlay}>
          <View style={s.noticeBox}>
            <View style={s.noticeIcon}><RotateCcw size={23} color={ui.primary} /></View>
            <Text style={s.noticeTitle}>Restablecer valores</Text>
            <Text style={s.noticeMessage}>¿Deseas colocar los valores predeterminados? No se guardarán en la base de datos hasta que pulses «Guardar cambios».</Text>
            <View style={s.noticeActions}>
              <TouchableOpacity style={[s.secondaryButton, s.noticeAction]} onPress={() => setShowResetConfirm(false)}><Text style={s.secondaryText}>Cancelar</Text></TouchableOpacity>
              <TouchableOpacity style={[s.primaryButton, s.noticeAction]} onPress={restablecer}><Check size={16} color="#FFFFFF" /><Text style={s.primaryText}>Restablecer</Text></TouchableOpacity>
            </View>
          </View>
        </View>
      </AppModal>

      {/* PROCESO DE GUARDADO */}
      <AppModal legacyContent visible={isSaving} transparent animationType="fade" onRequestClose={() => { }}>
        <View style={s.modalOverlay}>
          <View style={s.noticeBox}>
            <ActivityIndicator color={ui.primary} size="large" />
            <Text style={[s.noticeTitle, { marginTop: 16 }]}>Guardando configuración</Text>
            <Text style={s.noticeMessage}>{saveStage || 'Procesando solicitud...'}</Text>
          </View>
        </View>
      </AppModal>

      {/* NOTIFICACIÓN: contenido desplazable dentro del modal si el texto es largo. */}
      <AppModal legacyContent visible={!!notice && !isSaving} transparent animationType="fade" onRequestClose={() => setNotice(null)}>
        <View style={s.modalOverlay}>
          <View style={s.noticeBox}>
            <View style={[s.noticeIcon, notice?.type === 'success' && s.noticeSuccess, notice?.type === 'error' && s.noticeError]}>
              {notice?.type === 'success' ? <CheckCircle2 size={23} color={ui.green} /> : notice?.type === 'error' ? <AlertCircle size={23} color={ui.danger} /> : <ShieldCheck size={23} color={ui.primary} />}
            </View>
            <Text style={s.noticeTitle}>{notice?.title}</Text>
            <ScrollView style={{ flexGrow: 0, maxHeight: Math.max(120, viewportHeight * 0.45) }} showsVerticalScrollIndicator={false}>
              <Text style={s.noticeMessage}>{notice?.message}</Text>
            </ScrollView>
            <TouchableOpacity style={[s.primaryButton, { alignSelf: 'stretch', marginTop: 18 }]} onPress={() => setNotice(null)}>
              <Text style={s.primaryText}>Entendido</Text>
            </TouchableOpacity>
          </View>
        </View>
      </AppModal>
    </View>
  );
}

const crearEstilos = (ui: PaletaOtrasConfiguraciones) => StyleSheet.create({
  screen: { flex: 1, minHeight: 0, minWidth: 0, backgroundColor: ui.canvas },
  pageScroll: {
    flex: 1,
    width: '100%',
  },
  pageScrollContent: {
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 24,
    gap: 14,
    flexGrow: 1,
  },
  pageScrollContentMobile: {
    paddingHorizontal: 10,
    paddingTop: 10,
    paddingBottom: 16,
    gap: 9,
  },
  header: { minHeight: 76, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12, paddingHorizontal: 22, paddingVertical: 12, backgroundColor: ui.paper, borderBottomWidth: 1, borderBottomColor: ui.line },
  headerMobile: { minHeight: 62, paddingHorizontal: 13, paddingVertical: 8 },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 11, flex: 1, minWidth: 0 },
  headerIcon: { width: 43, height: 43, borderRadius: 11, backgroundColor: ui.primarySoft, alignItems: 'center', justifyContent: 'center' },
  headerIconMobile: { width: 37, height: 37, borderRadius: 10 },
  titleBox: { flex: 1, minWidth: 0 },
  pageTitle: { color: ui.title, fontSize: 20, fontWeight: '800', letterSpacing: -0.4 },
  pageTitleMobile: { fontSize: 16 },
  pageSubtitle: { color: ui.muted, fontSize: 12, marginTop: 2 },
  headerRight: { flexDirection: 'row', alignItems: 'center', flexShrink: 0, gap: 6 },
  pendingDot: { width: 6, height: 6, borderRadius: 4, backgroundColor: '#C5892B' },
  headerState: { color: ui.muted, fontSize: 11, fontWeight: '600' },
  retryButton: { width: 30, height: 30, backgroundColor: ui.primarySoft, borderRadius: 7, alignItems: 'center', justifyContent: 'center' },
  main: { flex: 1, minHeight: 0, minWidth: 0, paddingHorizontal: 18, paddingTop: 16, paddingBottom: 12, gap: 14 },
  mainMobile: { paddingHorizontal: 10, paddingTop: 10, paddingBottom: 8, gap: 9 },
  mainVeryShort: { paddingTop: 6, paddingBottom: 6, gap: 6 },
  metricsRow: { flexDirection: 'row', gap: 12, flexShrink: 0 },
  metricsRowMobile: { gap: 7 },
  metricCard: { flex: 1, minWidth: 0, backgroundColor: ui.paper, borderColor: ui.line, borderWidth: 1, borderRadius: 12, minHeight: 102, paddingHorizontal: 16, paddingVertical: 12, justifyContent: 'center' },
  metricCardMobile: { minHeight: 75, paddingHorizontal: 9, paddingVertical: 8, borderRadius: 10 },
  metricCardVeryShort: { minHeight: 58, paddingVertical: 5 },
  metricCaption: { color: ui.muted, fontSize: 11, fontWeight: '600' },
  metricNumber: { color: ui.navy, fontSize: 26, fontWeight: '800', marginTop: 3, letterSpacing: -0.7 },
  metricNumberMobile: { fontSize: 22, marginTop: 2 },
  metricFoot: { color: ui.muted, fontSize: 11, marginTop: 2 },
  workspace: { minHeight: 0, minWidth: 0, flexDirection: 'row', gap: 14 },
  workspaceMobile: { flexDirection: 'column', gap: 9 },
  settingsPanel: { flex: 1.04, minWidth: 0, padding: 15, backgroundColor: ui.paper, borderWidth: 1, borderColor: ui.line, borderRadius: 13 },
  settingsPanelMobile: { flex: 0, padding: 9, borderRadius: 11 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 32, marginBottom: 11, gap: 8 },
  sectionHeaderSmall: { minHeight: 26, marginBottom: 7 },
  sectionHeaderLeft: { flexDirection: 'row', alignItems: 'center', gap: 7, flexShrink: 1, minWidth: 0 },
  sectionTitle: { color: ui.title, fontWeight: '800', fontSize: 14 },
  sectionCounter: { color: ui.muted, fontSize: 11, fontWeight: '600' },
  actionsGrid: { flexDirection: 'row', gap: 9, minWidth: 0 },
  actionColumn: { flex: 1, minWidth: 0, gap: 9 },
  actionCard: { minHeight: 100, backgroundColor: ui.superficieElevada, borderWidth: 1, borderColor: ui.line, borderRadius: 11, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 11, paddingVertical: 13, gap: 10 },
  actionCardCompact: { minHeight: 70, paddingHorizontal: 8, paddingVertical: 9, gap: 7, borderRadius: 9 },
  actionCardVeryShort: { minHeight: 55, paddingVertical: 5 },
  actionIcon: { width: 40, height: 40, borderRadius: 10, justifyContent: 'center', alignItems: 'center', backgroundColor: ui.primarySoft, flexShrink: 0 },
  actionIconCompact: { width: 31, height: 31, borderRadius: 8 },
  actionTextBox: { flex: 1, minWidth: 0 },
  actionTitle: { color: ui.title, fontWeight: '800', fontSize: 13, lineHeight: 18 },
  actionTitleCompact: { fontSize: 11.5, lineHeight: 15 },
  actionDetail: { color: ui.muted, fontSize: 10.5, marginTop: 3 },
  panelInfo: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, padding: 11, borderRadius: 9, backgroundColor: ui.greenSoft, marginTop: 12 },
  panelInfoText: { color: ui.green, fontSize: 11.5, flex: 1, lineHeight: 17 },
  previewPanel: { flex: 1, minHeight: 0, minWidth: 0, borderWidth: 1, borderColor: ui.line, backgroundColor: ui.paper, borderRadius: 13, padding: 15 },
  previewPanelMobile: { padding: 10, borderRadius: 11 },
  referenceTag: { fontSize: 10.5, color: ui.muted, flexShrink: 0 },
  previewHighlight: { backgroundColor: ui.navy, paddingHorizontal: 17, paddingVertical: 16, borderRadius: 11, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 118, gap: 8, flexShrink: 0 },
  previewHighlightMobile: { minHeight: 76, paddingHorizontal: 12, paddingVertical: 9 },
  previewHighlightVeryShort: { minHeight: 60, paddingVertical: 6 },
  highlightLeft: { flex: 1, minWidth: 0 },
  highlightCaption: { fontSize: 11, color: ui.isDark ? ui.muted : '#CBDAEC', fontWeight: '600' },
  highlightAmount: { color: ui.textoSobreNavy, fontWeight: '800', fontSize: 27, letterSpacing: -0.8, marginTop: 4 },
  highlightAmountNarrow: { fontSize: 22 },
  paymentCount: { borderLeftWidth: 1, borderLeftColor: ui.isDark ? ui.line : '#46607B', paddingLeft: 13, alignItems: 'center', flexShrink: 0 },
  paymentCountBig: { fontSize: 20, color: ui.textoSobreNavy, fontWeight: '800' },
  paymentCountSmall: { fontSize: 10, color: ui.isDark ? ui.muted : '#CBDAEC' },
  previewScroll: { flex: 1, minHeight: 0, marginTop: 5 },
  previewScrollContent: { paddingVertical: 3, paddingBottom: 6 },
  previewRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: ui.line },
  previewKey: { fontSize: 11.5, color: ui.muted, flex: 1 },
  previewValue: { fontSize: 12, color: ui.title, fontWeight: '700', textAlign: 'right', flexShrink: 0 },
  updateDate: { marginTop: 8, fontSize: 10, color: ui.muted },
  footer: { minHeight: 59, backgroundColor: ui.paper, borderRadius: 11, borderWidth: 1, borderColor: ui.line, paddingHorizontal: 15, paddingVertical: 9, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexShrink: 0, marginTop: 6 },
  footerMobile: { minHeight: 72, paddingHorizontal: 9, paddingVertical: 7, gap: 5, flexDirection: 'column', alignItems: 'stretch' },
  footerVeryShort: { minHeight: 64, paddingVertical: 5, gap: 3 },
  footerStatus: { flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1, minWidth: 0 },
  statusDot: { width: 6, height: 6, backgroundColor: ui.green, borderRadius: 4, flexShrink: 0 },
  statusDotError: { backgroundColor: ui.danger },
  footerStatusText: { color: ui.muted, fontSize: 10.5, flex: 1 },
  footerButtons: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 0 },
  footerButtonsMobile: { gap: 6, width: '100%' },
  secondaryButton: { minHeight: 38, paddingHorizontal: 13, paddingVertical: 8, borderColor: ui.line, borderWidth: 1, backgroundColor: ui.paper, borderRadius: 8, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 7 },
  secondaryText: { fontSize: 12, fontWeight: '700', color: ui.text },
  primaryButton: { minHeight: 38, paddingHorizontal: 14, paddingVertical: 8, backgroundColor: ui.primary, borderRadius: 8, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 7 },
  mobileButton: { paddingHorizontal: 9, flex: 1 },
  primaryText: { fontSize: 12, fontWeight: '800', color: '#FFFFFF' },
  disabledButton: { opacity: 0.6 },
  loadingCenter: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 },
  loadingLabel: { color: ui.muted, fontSize: 13 },
  modalOverlay: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 22, backgroundColor: 'rgba(14, 32, 55, 0.55)' },
  editorModal: { width: '100%', maxWidth: 550, minHeight: 0, backgroundColor: ui.paper, borderRadius: 16, overflow: 'hidden', borderWidth: 1, borderColor: ui.line },
  modalTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, padding: 17, borderBottomWidth: 1, borderBottomColor: ui.line },
  modalTopLeft: { flexDirection: 'row', alignItems: 'center', gap: 9, flex: 1, minWidth: 0 },
  modalIcon: { width: 40, height: 40, borderRadius: 9, justifyContent: 'center', alignItems: 'center', backgroundColor: ui.primarySoft, flexShrink: 0 },
  modalTitleWrap: { flex: 1, minWidth: 0 },
  modalTitle: { fontSize: 16, fontWeight: '800', color: ui.title },
  modalSubtitle: { fontSize: 11.5, marginTop: 2, color: ui.muted },
  closeButton: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center', borderRadius: 8, backgroundColor: ui.canvas },
  editorScroll: { flexGrow: 0, flexShrink: 1, minHeight: 0 },
  editorScrollContent: { paddingHorizontal: 17, paddingVertical: 14 },
  field: { marginBottom: 12 },
  fieldLabel: { fontWeight: '700', fontSize: 12, color: ui.title, marginBottom: 6 },
  fieldInputWrap: { flexDirection: 'row', alignItems: 'center', borderColor: ui.line, borderWidth: 1, backgroundColor: ui.superficieElevada, borderRadius: 9, minHeight: 43 },
  fieldInput: { flex: 1, minWidth: 0, fontSize: 14, color: ui.title, paddingHorizontal: 11, paddingVertical: 8, fontWeight: '600' },
  inputSuffix: { fontSize: 11, color: ui.muted, paddingHorizontal: 11, borderLeftWidth: 1, borderLeftColor: ui.line },
  fieldHint: { fontSize: 11, color: ui.muted, marginTop: 5, lineHeight: 16 },
  optionsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginBottom: 12 },
  quickOption: { borderWidth: 1, borderColor: ui.line, borderRadius: 7, backgroundColor: ui.superficieElevada, paddingHorizontal: 11, paddingVertical: 8, minHeight: 34, alignItems: 'center', justifyContent: 'center' },
  quickOptionSelected: { backgroundColor: ui.primarySoft, borderColor: ui.primary },
  quickOptionText: { color: ui.text, fontSize: 11.5, fontWeight: '600' },
  quickOptionTextSelected: { color: ui.primary, fontWeight: '800' },
  modalDivider: { borderBottomWidth: 1, borderBottomColor: ui.line, marginVertical: 10 },
  editorDescription: { color: ui.text, fontSize: 12.5, lineHeight: 19, marginBottom: 16 },
  editorInfoBox: { flexDirection: 'row', alignItems: 'flex-start', backgroundColor: ui.primarySoft, padding: 11, gap: 9, borderRadius: 9, marginTop: 11 },
  editorInfoText: { flex: 1, color: ui.text, fontSize: 11, lineHeight: 16 },
  regimenBtn: {
    flex: 1,
    minHeight: 52,
    borderWidth: 1,
    borderColor: ui.line,
    borderRadius: 10,
    backgroundColor: ui.superficieElevada,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  regimenBtnActive: {
    backgroundColor: ui.primarySoft,
    borderColor: ui.primary,
  },
  regimenBtnTitle: {
    fontSize: 12.5,
    fontWeight: '700',
    color: ui.title,
  },
  regimenBtnSubtitle: {
    fontSize: 10,
    color: ui.muted,
    marginTop: 2,
  },
  modalFooter: { borderTopWidth: 1, borderTopColor: ui.line, padding: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 8 },
  noticeBox: { width: '100%', maxWidth: 410, maxHeight: '90%', backgroundColor: ui.paper, borderRadius: 15, borderWidth: 1, borderColor: ui.line, padding: 21, alignItems: 'center' },
  noticeIcon: { width: 46, height: 46, borderRadius: 12, backgroundColor: ui.primarySoft, alignItems: 'center', justifyContent: 'center', marginBottom: 13 },
  noticeSuccess: { backgroundColor: ui.greenSoft },
  noticeError: { backgroundColor: ui.dangerSoft },
  noticeTitle: { color: ui.title, fontSize: 17, fontWeight: '800', textAlign: 'center', marginBottom: 9 },
  noticeMessage: { color: ui.text, fontSize: 12.5, lineHeight: 19, textAlign: 'center' },
  noticeActions: { flexDirection: 'row', width: '100%', gap: 8, marginTop: 19 },
  noticeAction: { flex: 1 },
  impresionSection: {
    marginTop: 12,
    padding: 14,
    borderRadius: 10,
    borderWidth: 1,
  },
  impresionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
    flexWrap: 'wrap',
    gap: 8,
  },
  impresionHeaderTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  impresionHeaderSubtitle: {
    fontSize: 11,
    marginTop: 1,
  },
  impresionBadge: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 12,
  },
  impresionBadgeText: {
    fontSize: 11,
    fontWeight: '800',
  },
  impresionButtonsContainer: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
  },
  impresionBtn: {
    flex: 1,
    minWidth: 130,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  impresionBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    textAlign: 'center',
  },
  impresionBtnDesc: {
    fontSize: 10.5,
    marginTop: 2,
    textAlign: 'center',
  },
});
