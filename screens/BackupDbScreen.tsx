import AppModal from '../components/ui/AppModal';
import { VentanaModal } from '../components/ui/VentanaModal';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
  } from 'react-native';
import {
  Archive,
  CheckCircle2,
  Database,
  Download,
  FileCode,
  FileJson,
  FolderArchive,
  HardDrive,
  Info,
  RefreshCw,
  Server,
  ShieldCheck,
  Table2,
  Terminal,
  Trash2,
  X,
  XCircle,
} from 'lucide-react-native';
import { api, generarNombreBackup } from '../services/api';
import { getUserSession } from '../services/sessionStorage';
import { emitirTresPitidos } from '../services/soundService';
import { useTheme } from '../services/themeService';

/**
 * PANTALLA DE COPIAS DE SEGURIDAD
 * - Conserva las props y los servicios que ya utiliza el proyecto.
 * - Pantalla SIN ScrollView externo, incluso en moviles.
 * - Todas las operaciones de la pantalla se explican/ejecutan en modales.
 * - Solo la consola y los contenidos extensos de los modales tienen scroll.
 * - Ninguna barra de progreso finge conocer el avance del backend.
 * - Completamente reactiva a los temas oficiales (Ecologico, Azul, Oscuro, Reposteria y Tienda Online).
 */
export interface BackupDbScreenProps {
  user?: any;
  onBack?: () => void;
  onNavigate?: (screenName: string, params?: any) => void;
}

interface TableStatusItem {
  id: string;
  name: string;
  label: string;
  count: number;
  category: string;
}

interface DatabaseStatusData {
  motor: string;
  servidor: string;
  baseDatos: string;
  conectado: boolean;
  totalRegistrosOperativos: number;
  tablas: TableStatusItem[];
  fechaConsulta?: string;
}

type LogType = 'info' | 'success' | 'warn' | 'error';

interface LogEntry {
  id: string;
  timestamp: string;
  message: string;
  type: LogType;
}

type ModalKind = 'backup' | 'status' | 'tables' | 'contents' | 'clear' | null;
type BackupPhase = 'idle' | 'processing' | 'success' | 'error';

interface PaletaTema {
  fondo: string;
  superficie: string;
  superficieSuave: string;
  borde: string;
  bordeFuerte: string;
  overlay: string;
  texto: string;
  textoSuave: string;
  primario: string;
  primarioSuave: string;
  textoSobrePrimario: string;
  exito: string;
  exitoSuave: string;
  error: string;
  errorSuave: string;
  advertencia: string;
  advertenciaSuave: string;
  consolaCabecera: string;
  consolaFondo: string;
  esOscuro: boolean;
}

function obtenerPaleta(tema: ReturnType<typeof useTheme>): PaletaTema {
  const esOscuro = tema.id === 'oscuro';
  const tokens = tema.tokens;

  // En modo oscuro se calibra un acento azul luminoso de alto contraste para botones e iconos
  const primario = esOscuro
    ? '#3B82F6'
    : (tokens?.primario || tema.primaryColor || '#1D4ED8');

  const primarioSuave = esOscuro
    ? 'rgba(59, 130, 246, 0.16)'
    : (tokens?.primarioSuave || '#EDF3FF');

  const fondo = tokens?.fondo || tema.backgroundColor || (esOscuro ? '#0F1115' : '#F1F5F9');
  const superficie = tokens?.superficie || tema.cardColor || (esOscuro ? '#171A21' : '#FFFFFF');
  const superficieSuave = tokens?.superficieSuave || (esOscuro ? '#1B1F27' : '#F8FAFC');
  const borde = tokens?.borde || tema.borderColor || (esOscuro ? '#2A2F3A' : '#DCE5EF');
  const bordeFuerte = tokens?.bordeFuerte || (esOscuro ? '#5E6778' : '#94A3B8');
  const overlay = tokens?.overlay || (esOscuro ? 'rgba(0, 0, 0, 0.75)' : 'rgba(12, 25, 44, 0.55)');
  const texto = tokens?.texto || tema.textColor || (esOscuro ? '#F3F4F6' : '#17283D');
  const textoSuave = tokens?.textoSuave || tema.textSecondary || (esOscuro ? '#A1A7B3' : '#718096');
  const textoSobrePrimario = tokens?.textoSobrePrimario || '#FFFFFF';

  const exito = tokens?.exito || (esOscuro ? '#4ADE80' : '#146C36');
  const exitoSuave = tokens?.exitoSuave || (esOscuro ? 'rgba(74, 222, 128, 0.14)' : '#E9F5EE');
  const error = tokens?.error || (esOscuro ? '#F87171' : '#B44444');
  const errorSuave = tokens?.errorSuave || (esOscuro ? 'rgba(248, 113, 113, 0.14)' : '#FEF1F0');
  const advertencia = tokens?.advertencia || (esOscuro ? '#FBBF24' : '#A46B25');
  const advertenciaSuave = tokens?.advertenciaSuave || (esOscuro ? 'rgba(251, 191, 36, 0.14)' : '#FFFBEB');

  // En la cabecera de la consola usamos la barra de marca institucional del tema activo
  const consolaCabecera = tokens?.barraFondo || (esOscuro ? '#0B0D11' : '#102B46');
  const consolaFondo = esOscuro ? '#111419' : superficie;

  return {
    fondo,
    superficie,
    superficieSuave,
    borde,
    bordeFuerte,
    overlay,
    texto,
    textoSuave,
    primario,
    primarioSuave,
    textoSobrePrimario,
    exito,
    exitoSuave,
    error,
    errorSuave,
    advertencia,
    advertenciaSuave,
    consolaCabecera,
    consolaFondo,
    esOscuro,
  };
}

const count = (n?: number) => (typeof n === 'number' && Number.isFinite(n) ? n : 0).toLocaleString('es-PE');
const formatDate = () => new Date().toLocaleTimeString('es-PE', { hour12: false });

type EstilosPantalla = ReturnType<typeof crearEstilos>;

function InfoValue({ label, value, estilos }: { label: string; value: string; estilos: EstilosPantalla }) {
  return (
    <View style={estilos.infoValue}>
      <Text style={estilos.infoLabel} numberOfLines={1}>{label}</Text>
      <Text style={estilos.infoNumber} numberOfLines={1}>{value}</Text>
    </View>
  );
}

function ActionCard({
  icon: Icon,
  label,
  description,
  onPress,
  compact,
  isPrimary,
  paleta,
  estilos,
}: {
  icon: React.ComponentType<any>;
  label: string;
  description: string;
  onPress: () => void;
  compact: boolean;
  isPrimary?: boolean;
  paleta: PaletaTema;
  estilos: EstilosPantalla;
}) {
  return (
    <TouchableOpacity
      style={[estilos.actionCard, compact && estilos.actionCardCompact]}
      activeOpacity={0.78}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <View style={[estilos.actionIcon, compact && estilos.actionIconCompact, isPrimary && estilos.actionIconPrimary]}>
        <Icon size={compact ? 18 : 20} color={isPrimary ? paleta.textoSobrePrimario : paleta.primario} strokeWidth={2} />
      </View>
      <View style={estilos.actionCopy}>
        <Text style={[estilos.actionTitle, compact && estilos.actionTitleCompact]} numberOfLines={2}>{label}</Text>
        {!compact && <Text style={estilos.actionDesc} numberOfLines={2}>{description}</Text>}
      </View>
    </TouchableOpacity>
  );
}

export default function BackupDbScreen({ user: propUser, onBack }: BackupDbScreenProps) {
  const tema = useTheme();
  const paleta = useMemo(() => obtenerPaleta(tema), [tema]);
  const s = useMemo(() => crearEstilos(paleta), [paleta]);

  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const [bounds, setBounds] = useState({ width: 0, height: 0 });
  const viewWidth = bounds.width || windowWidth;
  const viewHeight = bounds.height || windowHeight;
  // Se toma el ancho del CONTENEDOR, no el total del navegador (barra lateral).
  const desktop = viewWidth >= 1100 && viewHeight >= 500;
  const small = viewWidth < 630;
  const verySmall = viewWidth < 385;
  const short = viewHeight < 670;
  const tinyHeight = viewHeight < 530;
  const compactActions = small || short;

  const user = propUser || getUserSession() || {};
  const userName = user?.nombre || user?.name || 'Usuario';

  const [status, setStatus] = useState<DatabaseStatusData | null>(null);
  const [statusLoading, setStatusLoading] = useState(true);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [modal, setModal] = useState<ModalKind>(null);
  const [downloading, setDownloading] = useState(false);
  const [backupPhase, setBackupPhase] = useState<BackupPhase>('idle');
  const [backupError, setBackupError] = useState('');
  const [lastFile, setLastFile] = useState<string | null>(null);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const downloadingRef = useRef(false);
  const consoleRef = useRef<any>(null);

  const addLog = useCallback((message: string, type: LogType = 'info') => {
    setLogs(prev => [...prev.slice(-199), {
      id: `${Date.now()}-${Math.random()}`,
      timestamp: formatDate(),
      message,
      type,
    }]);
  }, []);

  const refreshStatus = useCallback(async () => {
    setStatusLoading(true);
    setStatusError(null);
    try {
      const res = await api.getDatabaseStatus();
      if (!res?.success || !res.data) {
        throw new Error(res?.message || 'No se pudo consultar el estado de la base de datos.');
      }
      setStatus(res.data);
      addLog(res.data.conectado
        ? 'Estado de SQL Server consultado correctamente.'
        : 'SQL Server informo que no hay conexion.', res.data.conectado ? 'success' : 'warn');
    } catch (e: any) {
      const message = e?.message || 'Error al consultar la base de datos.';
      setStatus(null);
      setStatusError(message);
      addLog(`Consulta fallida: ${message}`, 'error');
    } finally {
      setStatusLoading(false);
    }
  }, [addLog]);

  useEffect(() => {
    addLog(`Modulo de copias de seguridad iniciado por ${userName}.`);
    void refreshStatus();
    // La identidad inicial se toma al montar la pantalla, como en el modulo original.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [addLog, refreshStatus]);

  const closeModal = () => {
    if (!downloadingRef.current) setModal(null);
  };

  const openModal = (kind: Exclude<ModalKind, null>) => {
    if (downloadingRef.current) return;
    if (kind === 'backup') {
      setBackupPhase('idle');
      setBackupError('');
    }
    setModal(kind);
  };

  const runBackup = async () => {
    if (downloadingRef.current) return;
    downloadingRef.current = true;
    setDownloading(true);
    setBackupPhase('processing');
    setBackupError('');
    addLog('Solicitando al servidor la generacion y descarga del respaldo ZIP.');
    try {
      // API original: no se sustituye por un endpoint nuevo.
      const result = await api.descargarBackupDb();
      if (!result?.success) throw new Error(result?.message || 'No se pudo generar el respaldo.');
      const fileName = result.fileName || generarNombreBackup();
      setLastFile(fileName);
      setBackupPhase('success');
      addLog(`Copia de seguridad generada: ${fileName}`, 'success');
      try { emitirTresPitidos(); } catch (e) { console.warn('No se pudo emitir el sonido:', e); }
      VentanaModal.alerta('Respaldo generado', `Archivo: ${fileName}`);
    } catch (e: any) {
      const message = e?.message || 'Error desconocido al generar el respaldo.';
      setBackupError(message);
      setBackupPhase('error');
      addLog(`No se pudo generar el respaldo: ${message}`, 'error');
      VentanaModal.alerta('Error', message);
    } finally {
      setDownloading(false);
      downloadingRef.current = false;
    }
  };

  const connected = status?.conectado === true && !statusError;
  const statusLabel = statusLoading ? 'Consultando' : statusError ? 'Error de consulta' : connected ? 'Conectado' : 'Sin conexion';
  const statusTone = statusLoading ? paleta.textoSuave : connected ? paleta.exito : paleta.error;
  const tableTotal = status?.tablas?.length ?? 0;
  const totalRecords = status?.totalRegistrosOperativos;
  const cardsHeight = short ? 58 : small ? 68 : 77;
  const modalMaxHeight = Math.max(250, Math.min(viewHeight * 0.88, 680));
  const modalScrollHeight = Math.max(90, Math.min(viewHeight * 0.55, 335));

  const serverCard = (
    <View style={[s.card, s.serverCard, desktop && s.serverDesktop, small && s.serverCardSmall]}>
      <View style={s.cardHeaderLine}>
        {!small && <View style={s.serverIcon}><Server size={20} color={paleta.primario} /></View>}
        <View style={[s.statusBadge, { backgroundColor: statusLoading ? paleta.superficieSuave : connected ? paleta.exitoSuave : paleta.errorSuave }]}>
          <View style={[s.statusDot, { backgroundColor: statusTone }]} />
          <Text style={[s.statusBadgeText, { color: statusTone }]} numberOfLines={1}>{statusLabel}</Text>
        </View>
      </View>
      <View style={s.serverDetails}>
        <Text style={s.cardHeading} numberOfLines={1}>{small ? 'Estado SQL Server' : 'Servidor SQL Server'}</Text>
        <Text style={s.serverDatabase} numberOfLines={1}>
          {status?.baseDatos || (statusLoading ? 'Consultando base de datos...' : 'Informacion no disponible')}
        </Text>
        {!small && <Text style={s.serverHostname} numberOfLines={1}>
          {status?.servidor || statusError || 'Sin datos del servidor'}
        </Text>}
      </View>
    </View>
  );

  const summaryCard = (
    <View style={[s.card, s.summaryCard, desktop && s.summaryDesktop, small && s.summaryCardSmall]}>
      <View style={s.summaryHeading}>
        {!small && <View style={s.summaryIcon}><HardDrive size={24} color={paleta.primario} /></View>}
        <View style={s.summaryTitleBlock}>
          <Text style={s.cardHeading} numberOfLines={1}>Resumen de respaldo</Text>
          {!small && <Text style={s.summarySubtitle} numberOfLines={1}>Datos obtenidos del servidor</Text>}
        </View>
      </View>
      <View style={s.summaryMetrics}>
        <InfoValue label="Tablas" value={statusLoading ? '—' : status ? count(tableTotal) : '—'} estilos={s} />
        <View style={s.metricDivider} />
        <InfoValue label="Registros" value={statusLoading ? '—' : status ? count(totalRecords) : '—'} estilos={s} />
      </View>
      {!small && <Text style={s.lastFile} numberOfLines={1}>
        {lastFile ? `Ultimo archivo de esta sesion: ${lastFile}` : 'Formato de exportacion: ZIP · SQL · JSON'}
      </Text>}
    </View>
  );

  const actions = (
    <View style={[s.actionsGrid, desktop && s.actionsDesktop, !desktop && { flex: 0, height: cardsHeight * 2 + 10 }]}>
      <View style={s.actionRow}>
        <View style={s.actionCell}>
          <ActionCard compact={compactActions} icon={RefreshCw} label="Actualizar estado"
            description="Consultar SQL Server" paleta={paleta} estilos={s} onPress={() => openModal('status')} />
        </View>
        <View style={s.actionCell}>
          <ActionCard compact={compactActions} icon={Download} label="Crear respaldo ZIP"
            description="Generar y descargar una copia" isPrimary paleta={paleta} estilos={s} onPress={() => openModal('backup')} />
        </View>
      </View>
      <View style={s.actionRow}>
        <View style={s.actionCell}>
          <ActionCard compact={compactActions} icon={Table2} label="Tablas incluidas"
            description="Ver conteo de registros" paleta={paleta} estilos={s} onPress={() => openModal('tables')} />
        </View>
        <View style={s.actionCell}>
          <ActionCard compact={compactActions} icon={FolderArchive} label="Contenido del ZIP"
            description="Consultar formatos del respaldo" paleta={paleta} estilos={s} onPress={() => openModal('contents')} />
        </View>
      </View>
    </View>
  );

  const renderModalContent = () => {
    if (modal === 'backup') return (
      <View style={s.modalBlock}>
        <View style={s.softPanel}>
          <View style={s.modalInfoLine}><Archive size={18} color={paleta.primario} />
            <Text style={s.modalInfoText}>El servicio generara un archivo ZIP con los datos del respaldo.</Text>
          </View>
          <Text style={s.modalHint}>La exportacion comienza unicamente al pulsar «Generar y descargar».</Text>
        </View>
        {backupPhase === 'processing' && (
          <View style={s.resultBox}><ActivityIndicator color={paleta.primario} />
            <View style={s.resultTextWrap}>
              <Text style={s.resultTitle}>Generando respaldo...</Text>
              <Text style={s.modalHint}>Esperando confirmacion del servidor. No se muestran porcentajes simulados.</Text>
            </View>
          </View>
        )}
        {backupPhase === 'success' && (
          <View style={[s.resultBox, s.goodBox]}><CheckCircle2 color={paleta.exito} size={21} />
            <View style={s.resultTextWrap}><Text style={s.resultTitle}>Respaldo generado correctamente</Text>
              <Text style={s.resultDescription} selectable>{lastFile || 'Archivo generado'}</Text></View>
          </View>
        )}
        {backupPhase === 'error' && (
          <View style={[s.resultBox, s.errorBox]}><XCircle color={paleta.error} size={21} />
            <View style={s.resultTextWrap}><Text style={s.resultTitle}>No se pudo generar el respaldo</Text>
              <Text style={s.resultDescription}>{backupError}</Text></View>
          </View>
        )}
        <View style={s.modalActions}>
          <TouchableOpacity onPress={closeModal} disabled={downloading} style={s.outlineButton} accessibilityRole="button">
            <Text style={s.outlineText}>{backupPhase === 'success' ? 'Cerrar' : 'Cancelar'}</Text>
          </TouchableOpacity>
          {backupPhase !== 'success' && <TouchableOpacity onPress={runBackup} disabled={downloading}
            style={[s.solidButton, downloading && s.disabled]} accessibilityRole="button">
            {downloading ? <ActivityIndicator color={paleta.textoSobrePrimario} size="small" /> : <Download color={paleta.textoSobrePrimario} size={16} />}
            <Text style={s.solidButtonText}>{downloading ? 'Generando...' : 'Generar y descargar'}</Text>
          </TouchableOpacity>}
        </View>
      </View>
    );
    if (modal === 'status') return (
      <View style={s.modalBlock}>
        <View style={s.statusModalHeader}>
          <View style={[s.statusBadge, { backgroundColor: statusLoading ? paleta.superficieSuave : connected ? paleta.exitoSuave : paleta.errorSuave }]}>
            <View style={[s.statusDot, { backgroundColor: statusTone }]} />
            <Text style={[s.statusBadgeText, { color: statusTone }]}>{statusLabel}</Text>
          </View>
          {statusLoading && <ActivityIndicator color={paleta.primario} size="small" />}
        </View>
        {statusError && <View style={[s.resultBox, s.errorBox]}><Info color={paleta.error} size={18} />
          <Text style={[s.resultDescription, s.resultTextWrap]}>{statusError}</Text></View>}
        <View style={s.propertyList}>
          <View style={s.propertyRow}><Text style={s.propertyName}>Motor</Text><Text style={s.propertyValue}>{status?.motor || '—'}</Text></View>
          <View style={s.propertyRow}><Text style={s.propertyName}>Servidor</Text><Text style={s.propertyValue} selectable>{status?.servidor || '—'}</Text></View>
          <View style={s.propertyRow}><Text style={s.propertyName}>Base de datos</Text><Text style={s.propertyValue}>{status?.baseDatos || '—'}</Text></View>
          <View style={s.propertyRow}><Text style={s.propertyName}>Registros operativos</Text><Text style={s.propertyValue}>{status ? count(totalRecords) : '—'}</Text></View>
        </View>
        <View style={s.modalActions}>
          <TouchableOpacity onPress={closeModal} style={s.outlineButton} accessibilityRole="button"><Text style={s.outlineText}>Cerrar</Text></TouchableOpacity>
          <TouchableOpacity onPress={() => { void refreshStatus(); }} disabled={statusLoading}
            style={[s.solidButton, statusLoading && s.disabled]} accessibilityRole="button">
            <RefreshCw size={16} color={paleta.textoSobrePrimario} /><Text style={s.solidButtonText}>Consultar nuevamente</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
    if (modal === 'tables') return (
      <View style={s.modalBlock}>
        <Text style={s.modalHint}>{tableTotal} tablas informadas · {status ? count(totalRecords) : '—'} registros operativos</Text>
        <View style={s.tableHeader}><Text style={[s.tableHeaderText, s.tableName]}>TABLA</Text><Text style={[s.tableHeaderText, s.tableCount]}>REGISTROS</Text></View>
        <ScrollView style={[s.tableScroll, { maxHeight: modalScrollHeight }]} nestedScrollEnabled showsVerticalScrollIndicator>
          {statusLoading ? <View style={s.empty}><ActivityIndicator color={paleta.primario} /><Text style={s.emptyText}>Consultando tablas...</Text></View>
            : tableTotal === 0 ? <View style={s.empty}><Database size={20} color={paleta.textoSuave} />
              <Text style={s.emptyText}>No hay tablas disponibles para mostrar.</Text></View>
              : status!.tablas.map((item, i) => (
                <View style={s.tableRow} key={item.id || `${item.name}-${i}`}>
                  <View style={s.tableName}><Text style={s.tableTitle} numberOfLines={1}>{item.label || item.name}</Text>
                    <Text style={s.tableSubTitle} numberOfLines={1}>{item.name}</Text></View>
                  <Text style={[s.tableCount, s.tableValue]}>{count(item.count)}</Text>
                </View>
              ))}
        </ScrollView>
        <View style={s.modalActions}>
          <TouchableOpacity onPress={closeModal} style={s.outlineButton} accessibilityRole="button"><Text style={s.outlineText}>Cerrar</Text></TouchableOpacity>
          <TouchableOpacity onPress={() => { void refreshStatus(); }} disabled={statusLoading}
            style={[s.solidButton, statusLoading && s.disabled]} accessibilityRole="button">
            <RefreshCw size={16} color={paleta.textoSobrePrimario} /><Text style={s.solidButtonText}>Actualizar datos</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
    if (modal === 'contents') return (
      <View style={s.modalBlock}>
        <ScrollView style={{ maxHeight: modalScrollHeight }} showsVerticalScrollIndicator={false} nestedScrollEnabled>
          <View style={s.contentItem}><View style={s.contentIcon}><FileCode size={20} color={paleta.primario} /></View>
            <View style={s.contentText}><Text style={s.contentTitle}>Script SQL (.sql)</Text>
              <Text style={s.contentDescription}>Archivo SQL de respaldo con estructuras e instrucciones para reconstruir los datos, segun la exportacion del servicio.</Text></View>
          </View>
          <View style={s.contentItem}><View style={s.contentIcon}><FileJson size={20} color={paleta.primario} /></View>
            <View style={s.contentText}><Text style={s.contentTitle}>Archivos JSON</Text>
              <Text style={s.contentDescription}>Archivos de datos organizados por tabla para consulta e interoperabilidad.</Text></View>
          </View>
          <View style={[s.contentItem, s.noBorder]}><View style={s.contentIcon}><ShieldCheck size={20} color={paleta.primario} /></View>
            <View style={s.contentText}><Text style={s.contentTitle}>Manifiesto de respaldo</Text>
              <Text style={s.contentDescription}>Metadatos de control de la copia generada y conteos informados por el servicio.</Text></View>
          </View>
        </ScrollView>
        <View style={s.modalActions}><TouchableOpacity onPress={closeModal} style={s.solidButton} accessibilityRole="button"><Text style={s.solidButtonText}>Entendido</Text></TouchableOpacity></View>
      </View>
    );
    if (modal === 'clear') return (
      <View style={s.modalBlock}>
        <Text style={s.modalInfoText}>¿Quieres limpiar los mensajes visibles de la consola?</Text>
        <Text style={s.modalHint}>Esta accion solo borra el registro mostrado en esta pantalla. No elimina datos de SQL Server ni archivos de respaldo.</Text>
        <View style={s.modalActions}>
          <TouchableOpacity onPress={closeModal} style={s.outlineButton} accessibilityRole="button"><Text style={s.outlineText}>Cancelar</Text></TouchableOpacity>
          <TouchableOpacity onPress={() => { setLogs([]); setModal(null); }} style={s.solidButton} accessibilityRole="button">
            <Trash2 size={16} color={paleta.textoSobrePrimario} /><Text style={s.solidButtonText}>Limpiar consola</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
    return null;
  };

  const titles: Record<Exclude<ModalKind, null>, string> = {
    backup: 'Generar copia de seguridad',
    status: 'Estado de SQL Server',
    tables: 'Tablas del respaldo',
    contents: 'Contenido del archivo ZIP',
    clear: 'Limpiar consola',
  };

  return (
    <View style={s.root} onLayout={e => {
      const { width, height } = e.nativeEvent.layout;
      setBounds(prev => Math.abs(prev.width - width) > 1 || Math.abs(prev.height - height) > 1 ? { width, height } : prev);
    }}>
      {/* ENCABEZADO · Fijo y adaptable con el tema activo */}
      <View style={[s.header, small && s.headerSmall]}>
        <View style={s.headerTitleLine}>
          <View style={[s.headerIcon, small && s.headerIconSmall]}><Database size={small ? 19 : 21} color={paleta.primario} /></View>
          <View style={s.headerTitleCopy}>
            <Text style={[s.pageTitle, small && s.pageTitleSmall]} numberOfLines={1}>Copias de seguridad</Text>
            {!small && <Text style={s.pageSubtitle}>Administracion y exportacion de SQL Server</Text>}
          </View>
        </View>
        <View style={s.zipTag}><Archive color={paleta.primario} size={13} /><Text style={s.zipText}>ZIP</Text></View>
      </View>

      {/* LIENZO FIJO · no ScrollView general bajo ninguna resolucion */}
      <View style={[s.canvas, small && s.canvasSmall]}>
        {desktop ? (
          <View style={[s.desktopTop, { height: short ? 184 : 220 }]}>
            <View style={[s.topColumn, { flex: 0.88 }]}>{serverCard}</View>
            <View style={[s.topColumn, { flex: 1.1 }]}>{summaryCard}</View>
            <View style={[s.topColumn, { flex: 2.05 }]}>{actions}</View>
          </View>
        ) : (
          <View style={s.compactTop}>
            {!tinyHeight && (
              <View style={[s.compactStatsRow, { height: small ? (short ? 76 : 91) : 124 }]}>
                <View style={s.topColumn}>{serverCard}</View>
                <View style={s.topColumn}>{summaryCard}</View>
              </View>
            )}
            {actions}
          </View>
        )}

        {/* CONSOLA · unico scroll del panel principal con estilo terminal adaptativo */}
        <View style={[s.console, short && s.consoleShort]}>
          <View style={[s.consoleHeader, verySmall && s.consoleHeaderSmall]}>
            <View style={s.consoleTitleLine}><Terminal size={small ? 17 : 20} color="#FFFFFF" />
              <Text style={s.consoleTitle} numberOfLines={1}>Consola de ejecucion</Text>
              {!small && <Text style={s.eventCounter}>{logs.length}</Text>}
            </View>
            <TouchableOpacity style={[s.clearConsole, small && s.clearConsoleSmall]} onPress={() => openModal('clear')}
              accessibilityRole="button" accessibilityLabel="Abrir confirmacion para limpiar consola">
              <Trash2 color="#FFFFFF" size={14} />
              {!verySmall && <Text style={s.clearConsoleText}>{small ? 'Limpiar' : 'Limpiar consola'}</Text>}
            </TouchableOpacity>
          </View>
          <ScrollView style={s.consoleScroll} contentContainerStyle={s.consoleScrollContent}
            nestedScrollEnabled showsVerticalScrollIndicator ref={consoleRef}
            onContentSizeChange={() => consoleRef.current?.scrollToEnd({ animated: true })}>
            {logs.length === 0 ? (
              <View style={s.consoleEmpty}><Terminal color={paleta.textoSuave} size={22} />
                <Text style={s.consoleEmptyText}>La consola esta vacia.</Text></View>
            ) : logs.map(log => (
              <View key={log.id} style={s.logLine}>
                <Text style={s.logTime}>[{log.timestamp}]</Text>
                <Text style={[s.logText, log.type === 'success' && s.logSuccess, log.type === 'warn' && s.logWarn,
                log.type === 'error' && s.logError]}>{log.message}</Text>
              </View>
            ))}
          </ScrollView>
          {!small && <View style={s.consoleFooter}><View style={[s.statusDot, { backgroundColor: statusTone }]} />
            <Text style={s.consoleFooterText}>SQL Server · {statusLabel}</Text>
            {lastFile && <Text style={s.consoleFooterFile} numberOfLines={1}>Ultimo respaldo: {lastFile}</Text>}
          </View>}
        </View>
      </View>

      {/* MODALES · sin nuevas librerias, con temas semanticos aplicados */}
      <AppModal legacyContent visible={modal !== null} transparent animationType="fade" onRequestClose={closeModal} statusBarTranslucent>
        <View style={s.modalOverlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={closeModal} accessibilityLabel="Cerrar ventana" />
          <View style={[s.modalPanel, { maxHeight: modalMaxHeight }, small && s.modalPanelSmall]}>
            <View style={s.modalHeader}>
              <View style={s.modalTitleWrap}><Text style={s.modalTitle} numberOfLines={2}>{modal ? titles[modal] : ''}</Text>
                <Text style={s.modalSubtitle}>Copias de seguridad · SQL Server</Text></View>
              <TouchableOpacity style={s.modalClose} onPress={closeModal} disabled={downloading}
                accessibilityRole="button" accessibilityLabel="Cerrar modal"><X size={19} color={paleta.textoSuave} /></TouchableOpacity>
            </View>
            <ScrollView style={{ maxHeight: Math.max(130, modalMaxHeight - 70) }}
              contentContainerStyle={{ flexGrow: 1 }} nestedScrollEnabled showsVerticalScrollIndicator>
              {renderModalContent()}
            </ScrollView>
          </View>
        </View>
      </AppModal>
    </View>
  );
}

function crearEstilos(p: PaletaTema) {
  return StyleSheet.create({
    root: { flex: 1, minWidth: 0, minHeight: 0, backgroundColor: p.fondo, overflow: 'hidden' },
    header: {
      height: 70, paddingHorizontal: 20, flexDirection: 'row', justifyContent: 'space-between',
      alignItems: 'center', backgroundColor: p.superficie, borderBottomWidth: 1, borderBottomColor: p.borde,
    },
    headerSmall: { height: 58, paddingHorizontal: 12 },
    headerTitleLine: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1, minWidth: 0 },
    headerIcon: { width: 41, height: 41, backgroundColor: p.primarioSuave, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
    headerIconSmall: { width: 34, height: 34, borderRadius: 8 },
    headerTitleCopy: { flex: 1, minWidth: 0 },
    pageTitle: { color: p.texto, fontSize: 19, fontWeight: '800', letterSpacing: -0.3 },
    pageTitleSmall: { fontSize: 15 },
    pageSubtitle: { fontSize: 11.5, marginTop: 3, color: p.textoSuave },
    zipTag: {
      backgroundColor: p.primarioSuave, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8,
      flexDirection: 'row', alignItems: 'center', gap: 6, marginLeft: 10,
    },
    zipText: { fontSize: 11, fontWeight: '800', color: p.primario },
    backButton: {
      width: 34, height: 34, alignItems: 'center', justifyContent: 'center', borderWidth: 1,
      borderColor: p.borde, borderRadius: 8, backgroundColor: p.superficieSuave,
    },
    canvas: { flex: 1, minHeight: 0, minWidth: 0, padding: 15, gap: 12 },
    canvasSmall: { padding: 9, gap: 9 },
    desktopTop: { flexDirection: 'row', gap: 12, minHeight: 0 },
    compactTop: { gap: 10, flexShrink: 0 },
    compactStatsRow: { flexDirection: 'row', gap: 10, minHeight: 0 },
    topColumn: { flex: 1, minWidth: 0, minHeight: 0 },
    card: { flex: 1, backgroundColor: p.superficie, borderColor: p.borde, borderWidth: 1, borderRadius: 14, overflow: 'hidden' },
    serverCard: { padding: 15, justifyContent: 'space-between', gap: 7 },
    serverDesktop: { padding: 17 },
    serverCardSmall: { paddingHorizontal: 8, paddingVertical: 6, gap: 4 },
    cardHeaderLine: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 5 },
    serverIcon: {
      width: 37, height: 37, borderRadius: 10, backgroundColor: p.primarioSuave,
      alignItems: 'center', justifyContent: 'center',
    },
    statusBadge: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 7, paddingVertical: 5, borderRadius: 7 },
    statusDot: { width: 6, height: 6, borderRadius: 3 },
    statusBadgeText: { fontSize: 10.5, fontWeight: '700' },
    serverDetails: { minWidth: 0, gap: 4 },
    cardHeading: { color: p.texto, fontSize: 14, fontWeight: '800', letterSpacing: -0.2 },
    serverDatabase: { color: p.texto, fontSize: 11.5, fontWeight: '600' },
    serverHostname: { fontSize: 10.5, color: p.textoSuave },
    summaryCard: { padding: 11, justifyContent: 'space-between', gap: 6 },
    summaryDesktop: { padding: 17 },
    summaryCardSmall: { paddingHorizontal: 8, paddingVertical: 6, gap: 4 },
    summaryHeading: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    summaryIcon: { width: 44, height: 44, borderRadius: 11, backgroundColor: p.primarioSuave, alignItems: 'center', justifyContent: 'center' },
    summaryIconSmall: { width: 30, height: 30, borderRadius: 8 },
    summaryTitleBlock: { flex: 1, minWidth: 0 },
    summarySubtitle: { fontSize: 11, color: p.textoSuave, marginTop: 3 },
    summaryMetrics: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 34 },
    infoValue: { flex: 1, minWidth: 0 },
    infoLabel: { fontSize: 10.5, color: p.textoSuave },
    infoNumber: { fontSize: 18, fontWeight: '800', color: p.texto, marginTop: 3, letterSpacing: -0.4 },
    metricDivider: { height: 31, width: 1, backgroundColor: p.borde },
    lastFile: { color: p.textoSuave, fontSize: 10.5 },
    actionsGrid: { flex: 1, gap: 10, minHeight: 0 },
    actionsDesktop: { flex: 1 },
    actionRow: { flex: 1, flexDirection: 'row', gap: 10, minHeight: 0 },
    actionCell: { flex: 1, minWidth: 0 },
    actionCard: {
      flex: 1, minWidth: 0, backgroundColor: p.superficie, borderRadius: 13,
      borderWidth: 1, borderColor: p.borde, padding: 12, flexDirection: 'row', alignItems: 'center', gap: 11,
    },
    actionCardCompact: { padding: 8, gap: 7, borderRadius: 10 },
    actionIcon: {
      width: 43, height: 43, flexShrink: 0, backgroundColor: p.primarioSuave,
      borderRadius: 10, alignItems: 'center', justifyContent: 'center',
    },
    actionIconCompact: { width: 32, height: 32, borderRadius: 8 },
    actionIconPrimary: { backgroundColor: p.primario },
    actionCopy: { flex: 1, minWidth: 0 },
    actionTitle: { color: p.texto, fontWeight: '800', fontSize: 12.5, lineHeight: 17 },
    actionTitleCompact: { fontSize: 11, lineHeight: 14 },
    actionDesc: { color: p.textoSuave, fontSize: 10.5, lineHeight: 14, marginTop: 3 },
    console: {
      flex: 1, minHeight: 0, backgroundColor: p.consolaFondo, borderRadius: 14,
      borderWidth: 1, borderColor: p.borde, overflow: 'hidden',
    },
    consoleShort: { minHeight: 0 },
    consoleHeader: {
      minHeight: 55, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center',
      justifyContent: 'space-between', gap: 8, backgroundColor: p.consolaCabecera,
    },
    consoleHeaderSmall: { paddingHorizontal: 10 },
    consoleTitleLine: { flexDirection: 'row', gap: 9, alignItems: 'center', minWidth: 0, flex: 1 },
    consoleTitle: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '800', flexShrink: 1 },
    eventCounter: {
      color: '#FFFFFF', fontSize: 11.5, backgroundColor: 'rgba(255, 255, 255, 0.16)',
      borderRadius: 6, paddingHorizontal: 7, paddingVertical: 3, fontWeight: '700',
    },
    clearConsole: {
      minHeight: 33, paddingHorizontal: 11, backgroundColor: 'rgba(255, 255, 255, 0.16)', borderRadius: 7,
      flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7,
    },
    clearConsoleSmall: { paddingHorizontal: 8 },
    clearConsoleText: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' },
    consoleScroll: { flex: 1, minHeight: 0 },
    consoleScrollContent: { paddingHorizontal: 16, paddingVertical: 14, gap: 12, flexGrow: 1 },
    logLine: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', gap: 8 },
    logTime: {
      fontFamily: Platform.OS === 'web' ? 'monospace' : undefined,
      fontSize: 11, color: p.textoSuave, flexShrink: 0,
    },
    logText: {
      fontFamily: Platform.OS === 'web' ? 'monospace' : undefined,
      flex: 1, minWidth: 110, fontSize: 11.5, lineHeight: 17, color: p.texto,
    },
    logSuccess: { color: p.exito, fontWeight: '700' },
    logWarn: { color: p.advertencia, fontWeight: '700' },
    logError: { color: p.error, fontWeight: '700' },
    consoleEmpty: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 7 },
    consoleEmptyText: { color: p.textoSuave, fontSize: 12 },
    consoleFooter: {
      height: 32, paddingHorizontal: 16, borderTopWidth: 1, borderTopColor: p.borde,
      flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: p.superficieSuave,
    },
    consoleFooterText: { fontSize: 10, color: p.textoSuave },
    consoleFooterFile: { fontSize: 10, color: p.textoSuave, marginLeft: 'auto', maxWidth: '55%' },
    modalOverlay: {
      flex: 1, padding: 12, backgroundColor: p.overlay,
      alignItems: 'center', justifyContent: 'center',
    },
    modalPanel: {
      backgroundColor: p.superficie, borderColor: p.borde, borderWidth: 1,
      borderRadius: 16, width: '100%', maxWidth: 590, overflow: 'hidden',
    },
    modalPanelSmall: { borderRadius: 12 },
    modalHeader: {
      paddingHorizontal: 20, paddingVertical: 16, borderBottomWidth: 1,
      borderBottomColor: p.borde, flexDirection: 'row', alignItems: 'center', gap: 10,
      backgroundColor: p.superficie,
    },
    modalTitleWrap: { flex: 1, minWidth: 0 },
    modalTitle: { color: p.texto, fontWeight: '800', fontSize: 17 },
    modalSubtitle: { color: p.textoSuave, fontSize: 11, marginTop: 4 },
    modalClose: {
      width: 32, height: 32, backgroundColor: p.superficieSuave, borderRadius: 8,
      alignItems: 'center', justifyContent: 'center',
    },
    modalBlock: { paddingHorizontal: 20, paddingTop: 17, paddingBottom: 18, gap: 13, minHeight: 0 },
    modalHint: { color: p.textoSuave, fontSize: 12, lineHeight: 18 },
    modalInfoText: { flex: 1, minWidth: 0, color: p.texto, fontSize: 13, lineHeight: 19 },
    modalInfoLine: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
    softPanel: {
      backgroundColor: p.superficieSuave, padding: 14, borderRadius: 10, gap: 9,
      borderWidth: 1, borderColor: p.borde,
    },
    modalActions: { marginTop: 9, flexDirection: 'row', justifyContent: 'flex-end', flexWrap: 'wrap', gap: 9 },
    outlineButton: {
      paddingHorizontal: 14, paddingVertical: 11, borderRadius: 8,
      borderWidth: 1, borderColor: p.borde, minHeight: 42, justifyContent: 'center',
      backgroundColor: p.superficieSuave,
    },
    outlineText: { fontSize: 12, color: p.texto, fontWeight: '700' },
    solidButton: {
      minHeight: 42, borderRadius: 8, paddingHorizontal: 15, paddingVertical: 10,
      backgroundColor: p.primario, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    },
    disabled: { opacity: 0.57 },
    solidButtonText: { fontSize: 12, color: p.textoSobrePrimario, fontWeight: '800' },
    resultBox: {
      padding: 13, borderRadius: 9, flexDirection: 'row', alignItems: 'flex-start',
      gap: 10, backgroundColor: p.superficieSuave, borderWidth: 1, borderColor: p.borde,
    },
    goodBox: {
      backgroundColor: p.exitoSuave,
      borderColor: p.esOscuro ? 'rgba(74, 222, 128, 0.35)' : '#C8E7D4',
    },
    errorBox: {
      backgroundColor: p.errorSuave,
      borderColor: p.esOscuro ? 'rgba(248, 113, 113, 0.35)' : '#F3D7D3',
    },
    resultTextWrap: { flex: 1, minWidth: 0 },
    resultTitle: { color: p.texto, fontSize: 12.5, fontWeight: '800' },
    resultDescription: { color: p.textoSuave, fontSize: 11.5, marginTop: 3, lineHeight: 17 },
    statusModalHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    propertyList: { gap: 0, borderWidth: 1, borderColor: p.borde, borderRadius: 9, overflow: 'hidden' },
    propertyRow: {
      flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 12,
      gap: 10, borderBottomWidth: 1, borderBottomColor: p.borde,
    },
    propertyName: { width: '37%', flexShrink: 0, fontSize: 11.5, color: p.textoSuave },
    propertyValue: { flex: 1, minWidth: 0, fontSize: 11.5, color: p.texto, fontWeight: '700', textAlign: 'right' },
    tableHeader: { flexDirection: 'row', backgroundColor: p.superficieSuave, borderRadius: 7, paddingHorizontal: 13, paddingVertical: 10 },
    tableHeaderText: { fontSize: 10.5, fontWeight: '800', color: p.textoSuave },
    tableScroll: { minHeight: 0, borderBottomWidth: 1, borderBottomColor: p.borde },
    tableRow: {
      minHeight: 55, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 13,
      paddingVertical: 7, borderBottomColor: p.borde, borderBottomWidth: 1,
    },
    tableName: { flex: 1, minWidth: 0 },
    tableCount: { width: 90, textAlign: 'right' },
    tableTitle: { fontSize: 12.5, color: p.texto, fontWeight: '700' },
    tableSubTitle: { fontSize: 10.5, marginTop: 3, color: p.textoSuave },
    tableValue: { color: p.texto, fontWeight: '700', fontSize: 12 },
    empty: { minHeight: 115, alignItems: 'center', justifyContent: 'center', gap: 9, padding: 15 },
    emptyText: { fontSize: 12, color: p.textoSuave, textAlign: 'center' },
    contentItem: { flexDirection: 'row', gap: 12, paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: p.borde },
    contentIcon: {
      width: 40, height: 40, borderRadius: 9, backgroundColor: p.primarioSuave,
      justifyContent: 'center', alignItems: 'center',
    },
    contentText: { flex: 1, minWidth: 0 },
    contentTitle: { fontSize: 13, fontWeight: '800', color: p.texto },
    contentDescription: { fontSize: 12, lineHeight: 18, color: p.textoSuave, marginTop: 4 },
    noBorder: { borderBottomWidth: 0 },
  });
}
