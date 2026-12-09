import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Platform,
  ScrollView,
  useWindowDimensions,
} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { useTranslation } from 'react-i18next';
import {
  UploadCloud,
  FileCode,
  FileText,
  Image as ImageIcon,
  AlertTriangle,
  Save,
  ArrowLeft,
  Trash2,
} from 'lucide-react-native';

import { Colors } from '../../constants/Colors';
import { AppModal, Button, Input, Badge } from '../ui';
import VisorPlanoVectorial from '../cad/VisorPlanoVectorial';
import { planosService } from '../../services/planosService';
import {
  ArchivoPlano,
  ResultadoProcesamientoPlano,
  LoteDetectado,
  ConfirmarImportacionRequest,
  ResultadoImportacionFinal,
} from '../../types';
import { formatNumber, formatMoney } from '../../utils/format';
import { combinarPlanos } from '../../utils/importacionPlanos';

// ======================================================
// TIPOS Y LÍMITES
// ======================================================

type EstadoArchivo =
  | 'En cola'
  | 'Subiendo'
  | 'Procesando'
  | 'Leyendo'
  | 'Listo'
  | 'Error';

type PoliticaColision = 'actualizar_disponibles' | 'omitir' | 'error';

interface ArchivoSeleccionado {
  name: string;
  size?: number;
  uri?: string;
  file?: File;
}

interface ArchivoEnCola {
  idTemp: string;
  nombre: string;
  tamanioBytes?: number;
  extension: string;
  estado: EstadoArchivo;
  progreso: number;
  mensajeError?: string;
  archivoPlano?: ArchivoPlano;
  nativo?: File;
  uri?: string;
  validado: boolean;
  requiereReprocesar?: boolean;
}

interface PlanoProcesado {
  archivo: ArchivoPlano;
  resultado: ResultadoProcesamientoPlano;
}

interface AjustesCAD {
  capaManzanas: string;
  capaLotes: string;
  sistemaCoordenadas: string;
  factorMetros: string;
}

export interface ImportarPlanoModalProps {
  visible: boolean;
  onClose: () => void;
  proyectoId?: string;
  proyectoTituloExistente?: string;
  onImportacionExitosa?: (
    resultado: ResultadoImportacionFinal,
  ) => void | Promise<void>;
}

const MAX_ARCHIVOS = 5;
const MAX_BYTES = 50 * 1024 * 1024;
const MAX_CONSULTAS = 300;

const FORMATOS = [
  '.dwg', '.dxf', '.geojson', '.json', '.kml', '.kmz', '.zip',
  '.svg', '.png', '.jpg', '.jpeg', '.webp', '.tif', '.tiff',
  '.pdf', '.csv', '.txt',
];

const REFERENCIAS = [
  '.svg', '.png', '.jpg', '.jpeg', '.webp', '.tif', '.tiff', '.pdf',
];

const AJUSTES_VACIOS: AjustesCAD = {
  capaManzanas: '',
  capaLotes: '',
  sistemaCoordenadas: '',
  factorMetros: '',
};

// ======================================================
// UTILIDADES LOCALES: SIN EFECTOS SOBRE OTROS COMPONENTES
// ======================================================

function mensajeError(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback;
}

function extensionArchivo(nombre: string): string {
  const match = nombre.trim().toLowerCase().match(/\.[^.]+$/);
  return match?.[0] || '';
}

function normalizarExtension(extension: string): string {
  const value = String(extension || '').trim().toLowerCase();
  return value && !value.startsWith('.') ? `.${value}` : value;
}

function porcentaje(value: unknown): number {
  const number = Number(value);
  return Number.isFinite(number) ? Math.max(0, Math.min(100, number)) : 0;
}

// No interpreta un campo vacío como cero ni acepta texto parcialmente numérico.
// Se admite coma o punto decimal, sin separadores de miles.
function leerDecimal(value: string): number | null {
  const clean = value.trim();
  if (!/^\d+(?:[.,]\d+)?$/.test(clean)) return null;

  const number = Number(clean.replace(',', '.'));
  return Number.isFinite(number) && number <= Number.MAX_SAFE_INTEGER
    ? number
    : null;
}

function validarResultado(
  resultado: ResultadoProcesamientoPlano,
): ResultadoProcesamientoPlano {
  if (
    !resultado ||
    !Array.isArray(resultado.manzanas) ||
    !Array.isArray(resultado.lotes) ||
    !Array.isArray(resultado.capasDisponibles)
  ) {
    throw new Error('El servidor devolvió un resultado de procesamiento incompleto.');
  }

  return resultado;
}

function ajustesDelResultado(
  resultado: ResultadoProcesamientoPlano,
): AjustesCAD {
  return {
    capaManzanas: resultado.capasDisponibles.includes(
      resultado.capaManzanasSeleccionada,
    )
      ? resultado.capaManzanasSeleccionada
      : '',
    capaLotes: resultado.capasDisponibles.includes(
      resultado.capaLotesSeleccionada,
    )
      ? resultado.capaLotesSeleccionada
      : '',
    sistemaCoordenadas: '',
    factorMetros: '',
  };
}

function firmaAjustes(ajustes: AjustesCAD): string {
  return JSON.stringify([
    ajustes.capaManzanas.trim(),
    ajustes.capaLotes.trim(),
    ajustes.sistemaCoordenadas.trim(),
    ajustes.factorMetros.trim().replace(',', '.'),
  ]);
}

function precioLote(lote: LoteDetectado, precioBase: number): number {
  // Un precio explícito de cero debe conservarse.
  if (lote.precioDefinido || lote.precioSoles > 0) {
    if (
      typeof lote.precioSoles !== 'number' ||
      !Number.isFinite(lote.precioSoles) ||
      lote.precioSoles < 0
    ) {
      throw new Error(
        `El lote ${lote.manzanaNombre}-${lote.numero} tiene un precio inválido.`,
      );
    }

    return lote.precioSoles;
  }

  return precioBase;
}

function esperar(signal: AbortSignal, milliseconds: number): Promise<void> {
  return new Promise(resolve => {
    if (signal.aborted) {
      resolve();
      return;
    }

    const finalizar = () => {
      clearTimeout(timer);
      signal.removeEventListener('abort', finalizar);
      resolve();
    };

    const timer = setTimeout(finalizar, milliseconds);
    signal.addEventListener('abort', finalizar, { once: true });

    if (signal.aborted) finalizar();
  });
}

// Comprobación preliminar de firma.
// El servidor debe seguir realizando su propia validación del archivo completo.
async function validarContenido(
  archivo: ArchivoSeleccionado,
  extension: string,
  signal: AbortSignal,
): Promise<number | undefined> {
  if (Platform.OS !== 'web' && !archivo.file) {
    if (!archivo.uri) throw new Error('El archivo no tiene una ubicación válida.');
    return archivo.size;
  }

  let blob: Blob;

  if (archivo.file) {
    blob = archivo.file;
  } else if (archivo.uri) {
    const response = await fetch(archivo.uri, { signal });
    if (!response.ok) throw new Error('No se pudo leer el archivo seleccionado.');
    blob = await response.blob();
  } else {
    throw new Error('No se pudo leer el archivo seleccionado.');
  }

  if (blob.size === 0) throw new Error('El archivo está vacío.');
  if (blob.size > MAX_BYTES) throw new Error('El archivo supera el límite de 50 MB.');
  if (signal.aborted) throw new Error('Validación cancelada.');

  const bytes = new Uint8Array(await blob.slice(0, 8192).arrayBuffer());
  const text = new TextDecoder().decode(bytes).replace(/^\uFEFF/, '').trimStart();
  const lower = text.toLowerCase();

  const starts = (...values: number[]) =>
    values.every((value, index) => bytes[index] === value);

  const asciiAt = (offset: number, value: string) =>
    [...value].every((character, index) =>
      bytes[offset + index] === character.charCodeAt(0),
    );

  if (extension === '.dwg' && !/^AC10\d{2}/.test(text)) {
    throw new Error('El contenido no corresponde a un archivo DWG válido.');
  }

  if (
    extension === '.dxf' &&
    !lower.includes('section') &&
    !/^(?:0|999)\s*[\r\n]/.test(lower) &&
    !lower.startsWith('autocad binary dxf')
  ) {
    throw new Error('El contenido no corresponde a un archivo DXF válido.');
  }

  if (
    ['.geojson', '.json'].includes(extension) &&
    !['{', '['].includes(text[0])
  ) {
    throw new Error('El contenido no corresponde a JSON o GeoJSON.');
  }

  if (extension === '.kml' && !text.startsWith('<')) {
    throw new Error('El contenido no corresponde a XML/KML.');
  }

  if (
    ['.kmz', '.zip'].includes(extension) &&
    !(
      starts(0x50, 0x4b, 0x03, 0x04) ||
      starts(0x50, 0x4b, 0x05, 0x06) ||
      starts(0x50, 0x4b, 0x07, 0x08)
    )
  ) {
    throw new Error('El archivo no tiene una firma ZIP válida.');
  }

  if (extension === '.pdf' && !lower.startsWith('%pdf-')) {
    throw new Error('El contenido no corresponde a un PDF válido.');
  }

  if (
    extension === '.png' &&
    !starts(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)
  ) {
    throw new Error('El contenido no corresponde a una imagen PNG válida.');
  }

  if (
    ['.jpg', '.jpeg'].includes(extension) &&
    !starts(0xff, 0xd8, 0xff)
  ) {
    throw new Error('El contenido no corresponde a una imagen JPEG válida.');
  }

  if (
    extension === '.webp' &&
    !(asciiAt(0, 'RIFF') && asciiAt(8, 'WEBP'))
  ) {
    throw new Error('El contenido no corresponde a una imagen WebP válida.');
  }

  if (
    ['.tif', '.tiff'].includes(extension) &&
    !(
      starts(0x49, 0x49, 0x2a, 0x00) ||
      starts(0x4d, 0x4d, 0x00, 0x2a) ||
      starts(0x49, 0x49, 0x2b, 0x00) ||
      starts(0x4d, 0x4d, 0x00, 0x2b)
    )
  ) {
    throw new Error('El contenido no corresponde a una imagen TIFF válida.');
  }

  if (extension === '.svg' && !/<svg(?:\s|>)/i.test(text)) {
    throw new Error('No se encontró una cabecera SVG válida.');
  }

  if (
    ['.csv', '.txt'].includes(extension) &&
    (!/[;,\t]/.test(text) || bytes.includes(0))
  ) {
    throw new Error('El archivo no contiene datos de texto delimitados válidos.');
  }

  return blob.size;
}

// ======================================================
// COMPONENTE
// ======================================================

export default function ImportarPlanoModal({
  visible,
  onClose,
  proyectoId,
  proyectoTituloExistente,
  onImportacionExitosa,
}: ImportarPlanoModalProps) {
  const { t } = useTranslation();
  const { height, fontScale } = useWindowDimensions();

  const [bodyWidth, setBodyWidth] = useState(0);
  const compact = bodyWidth / Math.max(fontScale, 1) < 620;
  const altoVisor = Math.max(180, Math.min(380, height * 0.4));

  const [fase, setFase] = useState<'subida' | 'revision'>('subida');
  const [archivosEnCola, setArchivosEnCola] = useState<ArchivoEnCola[]>([]);
  const [estaValidando, setEstaValidando] = useState(false);
  const [estaSubiendo, setEstaSubiendo] = useState(false);
  const [estaProcesando, setEstaProcesando] = useState(false);
  const [estaGuardando, setEstaGuardando] = useState(false);

  const [archivoActivo, setArchivoActivo] = useState<ArchivoPlano | null>(null);
  const [resultadoProcesamiento, setResultadoProcesamiento] =
    useState<ResultadoProcesamientoPlano | null>(null);
  const [loteSeleccionado, setLoteSeleccionado] =
    useState<LoteDetectado | null>(null);

  const [tituloProyecto, setTituloProyecto] = useState('');
  const [ubicacionProyecto, setUbicacionProyecto] = useState('Lima, Perú');
  const [descripcionProyecto, setDescripcionProyecto] = useState('');
  const [rangoPrecioProyecto, setRangoPrecioProyecto] =
    useState('S/ 35,000 - S/ 65,000');
  const [precioBasePorDefecto, setPrecioBasePorDefecto] = useState('45000');
  const [politicaColision, setPoliticaColision] =
    useState<PoliticaColision>('actualizar_disponibles');

  const [ajustes, setAjustes] = useState<AjustesCAD>({ ...AJUSTES_VACIOS });
  const [ajustesAplicados, setAjustesAplicados] = useState(
    firmaAjustes(AJUSTES_VACIOS),
  );
  const [revisionValida, setRevisionValida] = useState(false);

  const [mensajeErrorGlobal, setMensajeErrorGlobal] = useState<string | null>(null);
  const [confirmarCierre, setConfirmarCierre] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);

  const [urlReferencia, setUrlReferencia] = useState<string | null>(null);
  const [cargandoReferencia, setCargandoReferencia] = useState(false);
  const [errorReferencia, setErrorReferencia] = useState<string | null>(null);

  const [resultadoGuardado, setResultadoGuardado] =
    useState<ResultadoImportacionFinal | null>(null);
  const [guardadoIncierto, setGuardadoIncierto] = useState(false);

  // Referencias: los bloqueos se aplican inmediatamente, sin esperar un render.
  const mountedRef = useRef(true);
  const visibleRef = useRef(visible);
  const versionRef = useRef(0);
  const colaRef = useRef<ArchivoEnCola[]>([]);
  const operacionRef = useRef<AbortController | null>(null);
  const validacionRef = useRef<AbortController | null>(null);
  const selectorRef = useRef(false);
  const guardandoRef = useRef(false);
  const guardadoRef = useRef<ResultadoImportacionFinal | null>(null);
  const guardadoInciertoRef = useRef(false);
  const procesadosRef = useRef(new Map<string, PlanoProcesado>());
  const hiddenInputRef = useRef<HTMLInputElement | null>(null);
  const tituloExistenteRef = useRef(proyectoTituloExistente);

  visibleRef.current = visible;
  tituloExistenteRef.current = proyectoTituloExistente;

  const actualizarCola = useCallback(
    (update: (previous: ArchivoEnCola[]) => ArchivoEnCola[]) => {
      const next = update(colaRef.current);
      colaRef.current = next;
      if (mountedRef.current) setArchivosEnCola(next);
    },
    [],
  );

  const actualizarArchivo = (
    idTemp: string,
    changes: Partial<ArchivoEnCola>,
  ) => {
    actualizarCola(previous =>
      previous.map(item => item.idTemp === idTemp ? { ...item, ...changes } : item),
    );
  };

  const esSesionActual = (version: number) =>
    mountedRef.current && visibleRef.current && versionRef.current === version;

  const esOperacionActual = (version: number, controller: AbortController) =>
    esSesionActual(version) &&
    operacionRef.current === controller &&
    !controller.signal.aborted;

  // ======================================================
  // CICLO DE VIDA Y REINICIO
  // ======================================================

  const reiniciarEstado = useCallback(() => {
    versionRef.current += 1;

    operacionRef.current?.abort();
    validacionRef.current?.abort();
    operacionRef.current = null;
    validacionRef.current = null;
    selectorRef.current = false;

    colaRef.current = [];
    procesadosRef.current.clear();
    guardadoRef.current = null;
    guardadoInciertoRef.current = false;

    setArchivosEnCola([]);
    setEstaValidando(false);
    setEstaSubiendo(false);
    setEstaProcesando(false);
    setEstaGuardando(guardandoRef.current);
    setFase('subida');
    setArchivoActivo(null);
    setResultadoProcesamiento(null);
    setLoteSeleccionado(null);
    setRevisionValida(false);
    setAjustes({ ...AJUSTES_VACIOS });
    setAjustesAplicados(firmaAjustes(AJUSTES_VACIOS));
    setTituloProyecto(tituloExistenteRef.current || '');
    setUbicacionProyecto('Lima, Perú');
    setDescripcionProyecto('');
    setRangoPrecioProyecto('S/ 35,000 - S/ 65,000');
    setPrecioBasePorDefecto('45000');
    setPoliticaColision('actualizar_disponibles');
    setConfirmarCierre(false);
    setIsDragOver(false);
    setUrlReferencia(null);
    setErrorReferencia(null);
    setCargandoReferencia(false);
    setResultadoGuardado(null);
    setGuardadoIncierto(false);
    setMensajeErrorGlobal(
      guardandoRef.current
        ? 'Hay un guardado anterior pendiente. Espere su respuesta antes de continuar.'
        : null,
    );

    if (hiddenInputRef.current) hiddenInputRef.current.value = '';
  }, []);

  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;
      versionRef.current += 1;
      operacionRef.current?.abort();
      validacionRef.current?.abort();
    };
  }, []);

  const proyectoIdRef = useRef(proyectoId);

  // El cierre del modal conserva la cola; solo se limpia al cambiar de proyecto.
  useEffect(() => {
    if (proyectoIdRef.current === proyectoId) return;
    proyectoIdRef.current = proyectoId;
    reiniciarEstado();
  }, [proyectoId, reiniciarEstado]);

  useEffect(() => {
    if (visible && proyectoTituloExistente) {
      setTituloProyecto(proyectoTituloExistente);
    }
  }, [visible, proyectoTituloExistente]);

  const cerrarAhora = () => {
    if (guardandoRef.current) return;
    const controller = operacionRef.current;
    if (controller) {
      operacionRef.current = null;
      controller.abort();
      setEstaSubiendo(false);
      setEstaProcesando(false);
      setRevisionValida(false);
      actualizarCola(previous =>
        previous.map(item =>
          ['Subiendo', 'Procesando', 'Leyendo'].includes(item.estado)
            ? { ...item, estado: 'Error', mensajeError: 'Operación pausada al cerrar. Reabra el importador para continuar.' }
            : item,
        ),
      );
    }
    validacionRef.current?.abort();
    validacionRef.current = null;
    setEstaValidando(false);
    setConfirmarCierre(false);
    onClose();
  };

  const solicitarCerrar = () => {
    // confirmarImportacion no recibe AbortSignal en el contrato existente.
    // Por tanto, no se presenta su cierre como una cancelación del guardado.
    if (guardandoRef.current) {
      setMensajeErrorGlobal(
        'El guardado está en curso. Espere la respuesta antes de cerrar.',
      );
      return;
    }

    if (operacionRef.current || validacionRef.current) {
      setConfirmarCierre(true);
      return;
    }

    cerrarAhora();
  };

  // ======================================================
  // VISTA PREVIA: URL LOCAL CON LIBERACIÓN AL CAMBIAR/CERRAR
  // ======================================================

  const extensionActiva = normalizarExtension(archivoActivo?.extension || '');
  const esReferencia = REFERENCIAS.includes(extensionActiva);

  useEffect(() => {
    setUrlReferencia(null);
    setErrorReferencia(null);
    setCargandoReferencia(false);

    if (
      !visible ||
      Platform.OS !== 'web' ||
      fase !== 'revision' ||
      !archivoActivo ||
      !REFERENCIAS.includes(normalizarExtension(archivoActivo.extension))
    ) {
      return;
    }

    const controller = new AbortController();
    let objectUrl: string | undefined;
    setCargandoReferencia(true);

    planosService.obtenerContenido(archivoActivo.id, controller.signal)
      .then(blob => {
        if (controller.signal.aborted) return;

        const extension = normalizarExtension(archivoActivo.extension);
        const mimeTypes: Record<string, string> = {
          '.svg': 'image/svg+xml',
          '.pdf': 'application/pdf',
          '.png': 'image/png',
          '.jpg': 'image/jpeg',
          '.jpeg': 'image/jpeg',
          '.webp': 'image/webp',
          '.tif': 'image/tiff',
          '.tiff': 'image/tiff',
        };

        objectUrl = URL.createObjectURL(
          new Blob([blob], { type: mimeTypes[extension] || blob.type }),
        );
        setUrlReferencia(objectUrl);
      })
      .catch(error => {
        if (!controller.signal.aborted) {
          setErrorReferencia(
            mensajeError(error, 'No se pudo cargar la vista previa.'),
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setCargandoReferencia(false);
      });

    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [visible, fase, archivoActivo?.id, archivoActivo?.extension]);

  // ======================================================
  // SELECCIÓN Y VALIDACIÓN DE ARCHIVOS
  // ======================================================

  const ocupado =
    estaValidando || estaSubiendo || estaProcesando || estaGuardando;

  const bloquearCambios = ocupado || Boolean(resultadoGuardado) || guardadoIncierto;

  const agregarArchivosALaCola = async (seleccionados: ArchivoSeleccionado[]) => {
    if (
      !visibleRef.current ||
      operacionRef.current ||
      validacionRef.current ||
      guardandoRef.current ||
      guardadoRef.current ||
      guardadoInciertoRef.current ||
      !seleccionados.length
    ) {
      return;
    }

    const version = versionRef.current;
    const controller = new AbortController();
    validacionRef.current = controller;
    setEstaValidando(true);
    setMensajeErrorGlobal(null);

    const agregados: ArchivoEnCola[] = [];
    const mensajes: string[] = [];

    try {
      for (const archivo of seleccionados) {
        if (
          !esSesionActual(version) ||
          controller.signal.aborted ||
          validacionRef.current !== controller
        ) {
          return;
        }

        if (colaRef.current.length + agregados.length >= MAX_ARCHIVOS) {
          mensajes.push(`Solo se permiten ${MAX_ARCHIVOS} archivos por importación.`);
          break;
        }

        const extension = extensionArchivo(archivo.name);
        const size = archivo.file?.size ?? archivo.size;

        const duplicado = [...colaRef.current, ...agregados].some(item =>
          item.nombre.toLowerCase() === archivo.name.toLowerCase() &&
          item.tamanioBytes === size,
        );

        if (duplicado) {
          mensajes.push(`"${archivo.name}" ya está en la lista.`);
          continue;
        }

        let error: string | undefined;
        let tamanioBytes = size;

        if (!FORMATOS.includes(extension)) {
          error = 'Formato no soportado.';
        } else if (size === 0) {
          error = 'El archivo está vacío.';
        } else if (size !== undefined && (!Number.isFinite(size) || size < 0)) {
          error = 'El tamaño del archivo no es válido.';
        } else if (size !== undefined && size > MAX_BYTES) {
          error = 'El archivo supera el límite de 50 MB.';
        } else {
          try {
            tamanioBytes = await validarContenido(
              archivo,
              extension,
              controller.signal,
            );
          } catch (validationError) {
            error = mensajeError(validationError, 'No se pudo validar el archivo.');
          }
        }

        if (!esSesionActual(version) || controller.signal.aborted) return;

        if (error) mensajes.push(`${archivo.name}: ${error}`);

        agregados.push({
          idTemp: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
          nombre: archivo.name,
          tamanioBytes,
          extension,
          estado: error ? 'Error' : 'En cola',
          progreso: 0,
          mensajeError: error,
          validado: !error,
          nativo: archivo.file,
          uri: archivo.uri,
        });
      }

      if (!esSesionActual(version) || controller.signal.aborted) return;

      actualizarCola(previous => [...previous, ...agregados]);
      setMensajeErrorGlobal(mensajes.length ? mensajes.join('\n') : null);
      setRevisionValida(false);
    } finally {
      if (validacionRef.current === controller) {
        validacionRef.current = null;
        if (mountedRef.current) setEstaValidando(false);
      }
    }
  };

  const abrirSelectorArchivos = async () => {
    if (
      bloquearCambios ||
      operacionRef.current ||
      validacionRef.current ||
      guardandoRef.current ||
      selectorRef.current
    ) {
      return;
    }

    if (Platform.OS === 'web') {
      hiddenInputRef.current?.click();
      return;
    }

    const version = versionRef.current;
    selectorRef.current = true;

    try {
      const response = await DocumentPicker.getDocumentAsync({
        type: '*/*',
        multiple: true,
        copyToCacheDirectory: true,
      });

      if (!esSesionActual(version)) return;

      if (!response.canceled && response.assets) {
        await agregarArchivosALaCola(
          response.assets.map(asset => ({
            name: asset.name,
            size: asset.size,
            uri: asset.uri,
          })),
        );
      }
    } catch {
      if (esSesionActual(version)) {
        setMensajeErrorGlobal('No se pudo abrir el selector de archivos.');
      }
    } finally {
      if (versionRef.current === version) selectorRef.current = false;
    }
  };

  const eliminarArchivoDeCola = (idTemp: string) => {
    if (bloquearCambios || operacionRef.current || validacionRef.current) return;

    procesadosRef.current.delete(idTemp);
    actualizarCola(previous => previous.filter(item => item.idTemp !== idTemp));
    setResultadoProcesamiento(null);
    setArchivoActivo(null);
    setLoteSeleccionado(null);
    setRevisionValida(false);
    setMensajeErrorGlobal(null);
  };

  // ======================================================
  // SUBIDA Y CONSULTA DEL PROCESAMIENTO
  // ======================================================

  const ejecutarSubida = async () => {
    if (
      operacionRef.current ||
      validacionRef.current ||
      guardandoRef.current ||
      guardadoRef.current ||
      guardadoInciertoRef.current
    ) {
      return;
    }

    const seleccion = [...colaRef.current];

    if (!seleccion.length) {
      setMensajeErrorGlobal('Seleccione al menos un archivo.');
      return;
    }

    if (seleccion.some(item => !item.validado)) {
      setMensajeErrorGlobal('Retire los archivos rechazados antes de continuar.');
      return;
    }

    if (
      seleccion.length > 1 &&
      seleccion.some(item => REFERENCIAS.includes(item.extension))
    ) {
      setMensajeErrorGlobal(
        'Importe los archivos de referencia por separado para conservar sus dimensiones y escala.',
      );
      return;
    }

    const controller = new AbortController();
    const version = versionRef.current;
    operacionRef.current = controller;
    setEstaSubiendo(true);
    setMensajeErrorGlobal(null);
    setRevisionValida(false);

    let fallos = 0;

    try {
      for (const item of seleccion) {
        if (!esOperacionActual(version, controller)) return;
        if (procesadosRef.current.has(item.idTemp)) continue;

        let archivo = item.archivoPlano;

        try {
          // Un archivo ya subido se reutiliza: el reintento no vuelve a subirlo.
          if (!archivo) {
            actualizarArchivo(item.idTemp, {
              estado: 'Subiendo',
              progreso: 0,
              mensajeError: undefined,
            });

            const subida = await planosService.subirArchivos(
              [{
                name: item.nombre,
                size: item.tamanioBytes ?? 0,
                uri: item.uri,
                file: item.nativo,
              }],
              proyectoId,
              progress => {
                if (esOperacionActual(version, controller)) {
                  actualizarArchivo(item.idTemp, { progreso: porcentaje(progress) });
                }
              },
              controller.signal,
            );

            if (!esOperacionActual(version, controller)) return;

            archivo = subida.data?.[0];

            if (!subida.success || !archivo?.id) {
              throw new Error(subida.message || 'No se pudo subir el archivo.');
            }

            actualizarArchivo(item.idTemp, {
              archivoPlano: archivo,
              estado: 'Procesando',
              progreso: 0,
            });
          }

          let resultado: ResultadoProcesamientoPlano | undefined;

          // Solo reinicia el procesamiento si el servidor informó un error final.
          if (item.requiereReprocesar) {
            actualizarArchivo(item.idTemp, {
              estado: 'Procesando',
              mensajeError: undefined,
              progreso: 0,
            });

            const respuesta = await planosService.procesarPlano(
              archivo.id,
              { toleranciaMetros: 0.05 },
              controller.signal,
            );

            if (!esOperacionActual(version, controller)) return;

            if (!respuesta.success || !respuesta.data) {
              throw new Error(
                respuesta.message || 'No se pudo reprocesar el archivo.',
              );
            }

            resultado = validarResultado(respuesta.data);
          } else {
            actualizarArchivo(item.idTemp, {
              estado: 'Procesando',
              mensajeError: undefined,
            });

            for (let intento = 0; intento < MAX_CONSULTAS; intento += 1) {
              if (!esOperacionActual(version, controller)) return;

              const consulta = await planosService.obtenerEstado(
                archivo.id,
                controller.signal,
              );

              if (!esOperacionActual(version, controller)) return;

              if (!consulta.success || !consulta.data) {
                throw new Error(
                  consulta.message || 'No se pudo consultar el procesamiento.',
                );
              }

              const estado = consulta.data;

              if (estado.estado === 'Error') {
                actualizarArchivo(item.idTemp, { requiereReprocesar: true });
                throw new Error(
                  estado.mensajeError || 'El archivo no pudo procesarse.',
                );
              }

              if (estado.estado === 'Completado') {
                if (!estado.resultado) {
                  throw new Error('El procesamiento finalizó sin devolver resultados.');
                }

                resultado = validarResultado(estado.resultado);
                break;
              }

              actualizarArchivo(item.idTemp, {
                estado: 'Procesando',
                progreso: porcentaje(estado.progresoPorcentaje),
              });

              await esperar(controller.signal, 1000);
            }
          }

          if (!esOperacionActual(version, controller)) return;

          if (!resultado) {
            throw new Error(
              'Se agotó el tiempo de espera. Al reintentar se consultará el mismo archivo.',
            );
          }

          procesadosRef.current.set(item.idTemp, { archivo, resultado });

          actualizarArchivo(item.idTemp, {
            estado: 'Listo',
            progreso: 100,
            mensajeError: undefined,
            requiereReprocesar: false,
          });
        } catch (error) {
          if (!esOperacionActual(version, controller)) return;

          fallos += 1;
          actualizarArchivo(item.idTemp, {
            estado: 'Error',
            mensajeError: mensajeError(error, 'No se pudo procesar el archivo.'),
          });
        }
      }

      if (!esOperacionActual(version, controller)) return;

      if (fallos) {
        setMensajeErrorGlobal(
          'Hay archivos con errores. Reintente el procesamiento o retírelos de la lista.',
        );
        return;
      }

      const procesados = seleccion.map(item =>
        procesadosRef.current.get(item.idTemp),
      );

      if (!procesados.length || procesados.some(item => !item)) {
        throw new Error('No se completó el procesamiento de todos los archivos.');
      }

      const completos = procesados as PlanoProcesado[];
      const combinado = completos.length === 1
        ? completos[0].resultado
        : validarResultado(combinarPlanos(completos.map(item => item.resultado)));

      // No se pierden requisitos pendientes al combinar varios resultados.
      const resultado = {
        ...combinado,
        requiereConfirmacionEscala:
          combinado.requiereConfirmacionEscala ||
          completos.some(item => item.resultado.requiereConfirmacionEscala),
        requiereSeleccionCapas:
          combinado.requiereSeleccionCapas ||
          completos.some(item => item.resultado.requiereSeleccionCapas),
      };

      const primero = completos[0].archivo;
      const nuevosAjustes = ajustesDelResultado(resultado);

      setArchivoActivo(primero);
      setResultadoProcesamiento(resultado);
      setLoteSeleccionado(null);
      setAjustes(nuevosAjustes);
      setAjustesAplicados(firmaAjustes(nuevosAjustes));
      setRevisionValida(true);
      setFase('revision');

      setTituloProyecto(previous =>
        previous.trim()
          ? previous
          : primero.nombreOriginal
            .replace(/\.[^/.]+$/, '')
            .replace(/[_-]/g, ' ')
            .trim(),
      );
    } catch (error) {
      if (esOperacionActual(version, controller)) {
        setMensajeErrorGlobal(
          mensajeError(error, 'No se pudo preparar la revisión del plano.'),
        );
      }
    } finally {
      if (operacionRef.current === controller) {
        operacionRef.current = null;
        if (mountedRef.current) setEstaSubiendo(false);
      }
    }
  };

  const cancelarOperacion = () => {
    const controller = operacionRef.current;
    if (!controller || guardandoRef.current) return;

    // Invalidación inmediata: las respuestas pendientes ya no pueden modificar datos.
    operacionRef.current = null;
    controller.abort();
    setEstaSubiendo(false);
    setEstaProcesando(false);
    setRevisionValida(false);

    actualizarCola(previous =>
      previous.map(item =>
        ['Subiendo', 'Procesando', 'Leyendo'].includes(item.estado)
          ? { ...item, estado: 'Error', mensajeError: 'Operación cancelada.' }
          : item,
      ),
    );

    setMensajeErrorGlobal(
      'Se canceló la espera o transferencia local. Un procesamiento ya iniciado en el servidor puede continuar.',
    );
  };

  // ======================================================
  // REPROCESAMIENTO CAD
  // ======================================================

  const esCAD = ['.dwg', '.dxf'].includes(extensionActiva);
  const ajustesPendientes =
    firmaAjustes(ajustes) !== ajustesAplicados;

  const procesarArchivoPlano = async () => {
    if (
      !archivoActivo ||
      !resultadoProcesamiento ||
      operacionRef.current ||
      validacionRef.current ||
      guardandoRef.current ||
      guardadoRef.current ||
      guardadoInciertoRef.current
    ) {
      return;
    }

    if (procesadosRef.current.size !== 1) {
      setMensajeErrorGlobal(
        'Ajuste las capas y la escala de cada CAD en importaciones separadas.',
      );
      return;
    }

    const factor = ajustes.factorMetros.trim()
      ? leerDecimal(ajustes.factorMetros)
      : undefined;

    if (factor === null || (factor !== undefined && factor <= 0)) {
      setMensajeErrorGlobal('La escala debe ser un número positivo.');
      return;
    }

    const capas = resultadoProcesamiento.capasDisponibles;
    const manzanas = ajustes.capaManzanas.trim();
    const lotes = ajustes.capaLotes.trim();

    if (
      (manzanas && !capas.includes(manzanas)) ||
      (lotes && !capas.includes(lotes))
    ) {
      setMensajeErrorGlobal('Seleccione nombres de capas presentes en el archivo.');
      return;
    }

    const archivo = archivoActivo;
    const ajustesEnviados = { ...ajustes };
    const controller = new AbortController();
    const version = versionRef.current;
    operacionRef.current = controller;

    setEstaProcesando(true);
    setRevisionValida(false);
    setMensajeErrorGlobal(null);
    setLoteSeleccionado(null);

    actualizarCola(previous =>
      previous.map(item =>
        item.archivoPlano?.id === archivo.id
          ? { ...item, estado: 'Leyendo', mensajeError: undefined }
          : item,
      ),
    );

    try {
      const response = await planosService.procesarPlano(
        archivo.id,
        {
          toleranciaMetros: 0.05,
          capaManzanas: manzanas || undefined,
          capaLotes: lotes || undefined,
          sistemaCoordenadas: ajustes.sistemaCoordenadas.trim() || undefined,
          factorConversionMetros: factor,
        },
        controller.signal,
      );

      if (!esOperacionActual(version, controller)) return;

      if (!response.success || !response.data) {
        throw new Error(response.message || 'No se pudo volver a leer el CAD.');
      }

      const resultado = validarResultado(response.data);

      procesadosRef.current.forEach((value, key) => {
        if (value.archivo.id === archivo.id) {
          procesadosRef.current.set(key, { ...value, resultado });
        }
      });

      setResultadoProcesamiento(resultado);
      setAjustesAplicados(firmaAjustes(ajustesEnviados));
      setRevisionValida(true);

      actualizarCola(previous =>
        previous.map(item =>
          item.archivoPlano?.id === archivo.id
            ? {
              ...item,
              estado: 'Listo',
              progreso: 100,
              mensajeError: undefined,
              requiereReprocesar: false,
            }
            : item,
        ),
      );
    } catch (error) {
      if (!esOperacionActual(version, controller)) return;

      // El resultado anterior queda visible, pero no puede guardarse.
      procesadosRef.current.forEach((value, key) => {
        if (value.archivo.id === archivo.id) procesadosRef.current.delete(key);
      });

      setMensajeErrorGlobal(
        mensajeError(error, 'No se pudo reprocesar el plano.'),
      );

      actualizarCola(previous =>
        previous.map(item =>
          item.archivoPlano?.id === archivo.id
            ? {
              ...item,
              estado: 'Error',
              requiereReprocesar: true,
              mensajeError: 'No se confirmó la nueva lectura del CAD.',
            }
            : item,
        ),
      );
    } finally {
      if (operacionRef.current === controller) {
        operacionRef.current = null;
        if (mountedRef.current) setEstaProcesando(false);
      }
    }
  };

  // ======================================================
  // GUARDADO: UN SOLO ENVÍO Y CALLBACK SEPARADO
  // ======================================================

  const finalizarGuardado = async (
    resultado: ResultadoImportacionFinal,
    version: number,
  ) => {
    try {
      await onImportacionExitosa?.(resultado);
    } catch (error) {
      if (esSesionActual(version)) {
        setMensajeErrorGlobal(
          `La importación ya se guardó, pero no se pudo actualizar la pantalla: ${mensajeError(error, 'error al notificar el resultado')
          }. Reintentar la actualización no volverá a guardar los datos.`,
        );
      }
      return;
    }

    if (esSesionActual(version)) {
      reiniciarEstado();
      onClose();
    }
  };

  const handleGuardarEnProyecto = async () => {
    if (
      guardandoRef.current ||
      operacionRef.current ||
      validacionRef.current
    ) {
      return;
    }

    // Si falló el callback, solo se vuelve a notificar el resultado ya guardado.
    if (guardadoRef.current) {
      const version = versionRef.current;
      guardandoRef.current = true;
      setEstaGuardando(true);

      try {
        await finalizarGuardado(guardadoRef.current, version);
      } finally {
        guardandoRef.current = false;
        if (mountedRef.current) setEstaGuardando(false);
      }
      return;
    }

    if (guardadoInciertoRef.current) {
      setMensajeErrorGlobal(
        'El resultado del envío anterior es incierto. Verifique el proyecto antes de iniciar otra importación.',
      );
      return;
    }

    if (!archivoActivo || !resultadoProcesamiento || !revisionValida) {
      setMensajeErrorGlobal('Debe completar correctamente la revisión del plano.');
      return;
    }

    if (ajustesPendientes) {
      setMensajeErrorGlobal('Aplique los cambios de capas y escala antes de guardar.');
      return;
    }

    if (
      resultadoProcesamiento.requiereConfirmacionEscala ||
      resultadoProcesamiento.requiereSeleccionCapas
    ) {
      setMensajeErrorGlobal(
        'Resuelva la selección de capas y la confirmación de escala antes de guardar.',
      );
      return;
    }

    if (!resultadoProcesamiento.lotes.length && !esReferencia) {
      setMensajeErrorGlobal('El archivo no contiene lotes válidos para importar.');
      return;
    }

    if (!tituloProyecto.trim() || !ubicacionProyecto.trim()) {
      setMensajeErrorGlobal('Complete el nombre y la ubicación del proyecto.');
      return;
    }

    const precioBase = leerDecimal(precioBasePorDefecto);

    if (precioBase === null) {
      setMensajeErrorGlobal(
        'Ingrese un precio base válido, sin separadores de miles.',
      );
      return;
    }

    const seleccion = colaRef.current;
    const procesados = seleccion.map(item =>
      procesadosRef.current.get(item.idTemp),
    );

    if (
      !seleccion.length ||
      seleccion.some(item => item.estado !== 'Listo') ||
      procesados.some(item => !item)
    ) {
      setMensajeErrorGlobal('Todos los archivos deben estar procesados correctamente.');
      return;
    }

    const archivoIds = (procesados as PlanoProcesado[]).map(item => item.archivo.id);

    if (new Set(archivoIds).size !== archivoIds.length) {
      setMensajeErrorGlobal('Hay archivos repetidos en el resultado. Revise la selección.');
      return;
    }

    let request: ConfirmarImportacionRequest;

    try {
      const nombresLotes = new Set<string>();

      const lotes = resultadoProcesamiento.lotes.map(lote => {
        const key = JSON.stringify([
          String(lote.manzanaNombre).trim().toLowerCase(),
          String(lote.numero).trim().toLowerCase(),
        ]);

        if (nombresLotes.has(key)) {
          throw new Error(
            `El lote ${lote.manzanaNombre}-${lote.numero} aparece repetido en los archivos seleccionados.`,
          );
        }
        nombresLotes.add(key);

        if (
          !Number.isFinite(lote.centroideX) ||
          !Number.isFinite(lote.centroideY) ||
          !Number.isFinite(lote.areaM2) ||
          lote.areaM2 <= 0 ||
          !Number.isFinite(lote.perimetroM) ||
          lote.perimetroM <= 0
        ) {
          throw new Error(
            `El lote ${lote.manzanaNombre}-${lote.numero} tiene medidas o coordenadas inválidas.`,
          );
        }

        return {
          ...lote,
          coordX: lote.centroideX,
          coordY: lote.centroideY,
          precioSoles: precioLote(lote, precioBase),
        };
      });

      request = {
        archivoIds,
        proyectoId,
        tituloProyecto: tituloProyecto.trim(),
        ubicacionProyecto: ubicacionProyecto.trim(),
        descripcionProyecto:
          descripcionProyecto.trim() ||
          `Plano importado desde ${archivoActivo.nombreOriginal}`,
        rangoPrecioProyecto: rangoPrecioProyecto.trim(),
        politicaColision,
        manzanas: resultadoProcesamiento.manzanas,
        lotes,
      };
    } catch (error) {
      setMensajeErrorGlobal(mensajeError(error, 'Revise los datos de los lotes.'));
      return;
    }

    const version = versionRef.current;
    const archivoId = archivoActivo.id;
    guardandoRef.current = true;
    setEstaGuardando(true);
    setMensajeErrorGlobal(null);

    try {
      const response = await planosService.confirmarImportacion(archivoId, request);

      if (!esSesionActual(version)) {
        if (mountedRef.current && visibleRef.current) {
          setMensajeErrorGlobal(
            response.success
              ? 'El guardado anterior fue confirmado. Verifique ese proyecto antes de continuar.'
              : 'El guardado anterior no fue confirmado. Verifique su estado en el proyecto.',
          );
        }
        return;
      }

      if (!response.success) {
        setMensajeErrorGlobal(
          response.message || 'El servidor rechazó la importación.',
        );
        return;
      }

      if (!response.data) {
        guardadoInciertoRef.current = true;
        setGuardadoIncierto(true);
        setMensajeErrorGlobal(
          'El servidor indicó éxito, pero no devolvió el resultado. Verifique el proyecto antes de repetir la importación.',
        );
        return;
      }

      // Conserva el resultado real del servidor; no sustituye su área calculada.
      guardadoRef.current = response.data;
      setResultadoGuardado(response.data);

      await finalizarGuardado(response.data, version);
    } catch (error) {
      if (esSesionActual(version)) {
        guardadoInciertoRef.current = true;
        setGuardadoIncierto(true);
        setMensajeErrorGlobal(
          `No se pudo confirmar el resultado del guardado: ${mensajeError(error, 'error de conexión')
          }. El servidor podría haberlo completado. Verifique el proyecto antes de repetirlo.`,
        );
      }
    } finally {
      guardandoRef.current = false;
      if (mountedRef.current) setEstaGuardando(false);
    }
  };

  // ======================================================
  // DATOS DERIVADOS PARA LA INTERFAZ
  // ======================================================

  const puedeGuardar =
    Boolean(resultadoGuardado) ||
    (
      revisionValida &&
      Boolean(resultadoProcesamiento) &&
      !ajustesPendientes &&
      !guardadoIncierto &&
      !resultadoProcesamiento?.requiereConfirmacionEscala &&
      !resultadoProcesamiento?.requiereSeleccionCapas &&
      Boolean(resultadoProcesamiento?.lotes.length || esReferencia)
    );

  const precioBaseVista = leerDecimal(precioBasePorDefecto);

  const politicas: Array<{
    value: PoliticaColision;
    title: string;
    description: string;
  }> = [
      {
        value: 'actualizar_disponibles',
        title: 'Actualizar disponibles',
        description:
          'Solicita actualizar los lotes disponibles y conservar los vendidos y reservados.',
      },
      {
        value: 'omitir',
        title: 'Omitir existentes',
        description: 'Conserva los lotes existentes e incorpora únicamente los nuevos.',
      },
      {
        value: 'error',
        title: 'Cancelar si hay duplicados',
        description: 'Solicita cancelar la importación si existen coincidencias.',
      },
    ];

  const getIcono = (extension: string) => {
    if (['.dwg', '.dxf'].includes(extension)) {
      return <FileCode size={22} color={Colors.primary} />;
    }
    if (REFERENCIAS.includes(extension) && extension !== '.pdf') {
      return <ImageIcon size={22} color={Colors.primary} />;
    }
    return <FileText size={22} color={Colors.primary} />;
  };

  const dropEvents = Platform.OS === 'web'
    ? {
      onDragOver: (event: React.DragEvent<HTMLDivElement>) => {
        event.preventDefault();
        if (!bloquearCambios) setIsDragOver(true);
      },
      onDragLeave: (event: React.DragEvent<HTMLDivElement>) => {
        event.preventDefault();
        setIsDragOver(false);
      },
      onDrop: (event: React.DragEvent<HTMLDivElement>) => {
        event.preventDefault();
        event.stopPropagation();
        setIsDragOver(false);
        if (bloquearCambios) return;

        void agregarArchivosALaCola(
          Array.from(event.dataTransfer.files).map(file => ({
            name: file.name,
            size: file.size,
            file,
          })),
        );
      },
    }
    : {};

  return (
    <AppModal
      visible={visible}
      onClose={solicitarCerrar}
      size="xl"
      accessibilityLabel="Importación de planos"
    >
      <AppModal.Header
        title={
          proyectoTituloExistente
            ? `Importar plano: ${proyectoTituloExistente}`
            : 'Importación de planos'
        }
        subtitle={
          fase === 'subida'
            ? 'Seleccione archivos y revise el procesamiento antes de guardar.'
            : `Revisión: ${archivoActivo?.nombreOriginal || 'Plano'}`
        }
        icon={<FileCode size={20} color={Colors.primary} />}
        onClose={solicitarCerrar}
      />

      <AppModal.Body scrollable>
        <View
          style={styles.body}
          onLayout={event => setBodyWidth(event.nativeEvent.layout.width)}
        >
          {mensajeErrorGlobal ? (
            <View style={styles.notice} accessibilityLiveRegion="polite">
              <AlertTriangle size={18} color={Colors.danger} />
              <Text style={styles.noticeText}>{mensajeErrorGlobal}</Text>
            </View>
          ) : null}

          {confirmarCierre && (
            <View style={styles.section}>
              <Text style={styles.title}>¿Cancelar la operación y cerrar?</Text>
              <Text style={styles.helper}>
                Se cancelará la operación local. Un procesamiento ya iniciado en
                el servidor puede continuar.
              </Text>
              <View style={styles.actions}>
                <Button
                  title="Continuar"
                  variant="outline"
                  onPress={() => setConfirmarCierre(false)}
                />
                <Button
                  title="Cancelar y cerrar"
                  variant="outline"
                  onPress={cerrarAhora}
                />
              </View>
            </View>
          )}

          {Platform.OS === 'web' && (
            <input
              ref={hiddenInputRef}
              type="file"
              multiple
              accept={FORMATOS.join(',')}
              disabled={bloquearCambios}
              style={{ display: 'none' }}
              onChange={event => {
                const files = Array.from(event.currentTarget.files || []);
                event.currentTarget.value = '';

                void agregarArchivosALaCola(
                  files.map(file => ({
                    name: file.name,
                    size: file.size,
                    file,
                  })),
                );
              }}
            />
          )}

          {fase === 'subida' && (
            <>
              <View
                {...dropEvents}
                style={[styles.dropzone, isDragOver && styles.dropzoneActive]}
              >
                <UploadCloud size={30} color={Colors.primary} />
                <Text style={styles.title}>Seleccione los planos</Text>
                <Text style={styles.helper}>
                  CAD, GeoJSON, KML/KMZ, ZIP, SVG, imágenes, PDF y CSV/TXT.
                  Máximo 5 archivos y 50 MB por archivo.
                </Text>
                {Platform.OS === 'web' && (
                  <Text style={styles.helper}>
                    También puede arrastrar los archivos a esta zona.
                  </Text>
                )}
                <Button
                  title={t('planos.select', 'Seleccionar archivos')}
                  variant="outline"
                  onPress={abrirSelectorArchivos}
                  disabled={bloquearCambios}
                />
              </View>

              <View style={styles.sectionHeader}>
                <Text style={styles.title}>
                  Archivos seleccionados ({archivosEnCola.length})
                </Text>
                {estaSubiendo && (
                  <Button
                    title="Cancelar operación"
                    variant="outline"
                    size="sm"
                    onPress={cancelarOperacion}
                  />
                )}
              </View>

              {estaValidando && (
                <View style={styles.actions}>
                  <ActivityIndicator color={Colors.primary} />
                  <Text style={styles.helper}>Validando archivos…</Text>
                </View>
              )}

              <ScrollView
                style={styles.fileList}
                nestedScrollEnabled
                keyboardShouldPersistTaps="handled"
              >
                {!archivosEnCola.length ? (
                  <Text style={styles.emptyText}>
                    No hay archivos seleccionados.
                  </Text>
                ) : archivosEnCola.map(item => (
                  <View key={item.idTemp} style={styles.fileRow}>
                    {getIcono(item.extension)}
                    <View style={styles.flex}>
                      <Text style={styles.fileName}>{item.nombre}</Text>
                      <Text style={styles.helper}>
                        {item.tamanioBytes === undefined
                          ? 'Tamaño no informado'
                          : `${(item.tamanioBytes / 1024 / 1024).toFixed(2)} MB`}
                        {' · '}{item.estado}
                      </Text>

                      {['Subiendo', 'Procesando', 'Leyendo'].includes(item.estado) && (
                        <View style={styles.progressTrack}>
                          <View
                            style={[
                              styles.progressFill,
                              { width: `${porcentaje(item.progreso)}%` },
                            ]}
                          />
                        </View>
                      )}

                      {item.mensajeError ? (
                        <Text style={styles.errorText}>{item.mensajeError}</Text>
                      ) : null}
                    </View>

                    <TouchableOpacity
                      accessibilityRole="button"
                      accessibilityLabel={`Quitar ${item.nombre}`}
                      disabled={bloquearCambios}
                      onPress={() => eliminarArchivoDeCola(item.idTemp)}
                      style={[styles.iconButton, bloquearCambios && styles.disabled]}
                    >
                      <Trash2 size={18} color={Colors.textSecondary} />
                    </TouchableOpacity>
                  </View>
                ))}
              </ScrollView>
            </>
          )}

          {fase === 'revision' && resultadoProcesamiento && (
            <>
              <View style={styles.sectionHeader}>
                <TouchableOpacity
                  accessibilityRole="button"
                  disabled={bloquearCambios}
                  onPress={() => {
                    setFase('subida');
                    setLoteSeleccionado(null);
                  }}
                  style={[styles.backButton, bloquearCambios && styles.disabled]}
                >
                  <ArrowLeft size={17} color={Colors.primary} />
                  <Text style={styles.linkText}>Volver a archivos</Text>
                </TouchableOpacity>

                <Text style={styles.helper}>
                  Sistema: {resultadoProcesamiento.sistemaCoordenadas || 'No informado'}
                  {' · '}
                  Unidad: {resultadoProcesamiento.unidadDibujo || 'No informada'}
                </Text>
              </View>

              {(resultadoProcesamiento.advertencias || []).map((warning, index) => (
                <Text key={`${index}-${warning}`} style={styles.warningText}>
                  • {warning}
                </Text>
              ))}

              {procesadosRef.current.size > 1 &&
                (
                  resultadoProcesamiento.requiereSeleccionCapas ||
                  resultadoProcesamiento.requiereConfirmacionEscala
                ) && (
                  <Text style={styles.errorText}>
                    Uno o más planos requieren ajustes. Impórtelos por separado
                    para resolver las capas y la escala.
                  </Text>
                )}

              {esCAD && archivoActivo && archivosEnCola.length === 1 && (
                <View style={styles.section}>
                  <Text style={styles.title}>Capas, escala y coordenadas</Text>
                  <Text style={styles.helper}>
                    Capas disponibles: {resultadoProcesamiento.capasDisponibles.join(', ')}
                  </Text>

                  <View
                    pointerEvents={bloquearCambios ? 'none' : 'auto'}
                    accessibilityElementsHidden={bloquearCambios}
                    importantForAccessibility={
                      bloquearCambios ? 'no-hide-descendants' : 'auto'
                    }
                    style={styles.fields}
                  >
                    <Input
                      label="Capa de manzanas"
                      value={ajustes.capaManzanas}
                      onChangeText={value =>
                        setAjustes(previous => ({ ...previous, capaManzanas: value }))
                      }
                    />
                    <Input
                      label="Capa de lotes"
                      value={ajustes.capaLotes}
                      onChangeText={value =>
                        setAjustes(previous => ({ ...previous, capaLotes: value }))
                      }
                    />
                    <Input
                      label="Metros por unidad"
                      value={ajustes.factorMetros}
                      onChangeText={value =>
                        setAjustes(previous => ({ ...previous, factorMetros: value }))
                      }
                      placeholder="Ej.: 1 para metros; 0.001 para milímetros"
                    />
                    <Input
                      label="Sistema de coordenadas"
                      value={ajustes.sistemaCoordenadas}
                      onChangeText={value =>
                        setAjustes(previous => ({
                          ...previous,
                          sistemaCoordenadas: value,
                        }))
                      }
                      placeholder="Ej.: Local o UTM_18S"
                    />
                  </View>

                  {ajustesPendientes && (
                    <Text style={styles.warningText}>
                      Hay cambios pendientes de aplicar.
                    </Text>
                  )}

                  <Button
                    title="Aplicar y volver a leer el CAD"
                    onPress={procesarArchivoPlano}
                    loading={estaProcesando}
                    disabled={bloquearCambios}
                  />
                </View>
              )}

              {/* SVG se muestra como imagen; no se inserta su código en el DOM. */}
              <View style={styles.preview}>
                {esReferencia ? (
                  Platform.OS === 'web' ? (
                    <>
                      {cargandoReferencia && (
                        <ActivityIndicator color={Colors.primary} />
                      )}

                      {errorReferencia ? (
                        <Text style={styles.errorText}>{errorReferencia}</Text>
                      ) : null}

                      {urlReferencia && (
                        <>
                          {extensionActiva === '.pdf' ? (
                            <iframe
                              title="Vista previa del plano PDF"
                              src={urlReferencia}
                              sandbox=""
                              style={{
                                width: '100%',
                                height: altoVisor,
                                border: 0,
                              }}
                            />
                          ) : ['.tif', '.tiff'].includes(extensionActiva) ? (
                            <Text style={styles.helper}>
                              Descargue el archivo TIFF para verlo en un programa compatible.
                            </Text>
                          ) : (
                            <img
                              alt="Plano original de referencia"
                              src={urlReferencia}
                              style={{
                                width: '100%',
                                height: altoVisor,
                                objectFit: 'contain',
                              }}
                              onError={() =>
                                setErrorReferencia(
                                  'El navegador no pudo mostrar esta imagen. Puede descargar el original.',
                                )
                              }
                            />
                          )}

                          <a
                            href={urlReferencia}
                            download={archivoActivo?.nombreOriginal}
                          >
                            Descargar plano original
                          </a>
                        </>
                      )}
                    </>
                  ) : resultadoProcesamiento.lotes.length > 0 ? (
                    <VisorPlanoVectorial
                      resultado={resultadoProcesamiento}
                      loteSeleccionado={loteSeleccionado}
                      onSeleccionarLote={setLoteSeleccionado}
                      alto={altoVisor}
                    />
                  ) : (
                    <Text style={styles.helper}>
                      La vista previa del archivo de referencia está disponible en la versión web.
                    </Text>
                  )
                ) : (
                  <VisorPlanoVectorial
                    resultado={resultadoProcesamiento}
                    loteSeleccionado={loteSeleccionado}
                    onSeleccionarLote={setLoteSeleccionado}
                    alto={altoVisor}
                  />
                )}
              </View>

              <View style={styles.summary}>
                <Text style={styles.helper}>
                  Manzanas: {resultadoProcesamiento.totalManzanas}
                </Text>
                <Text style={styles.helper}>
                  Lotes: {resultadoProcesamiento.totalLotes}
                </Text>
                <Text style={styles.helper}>
                  Área: {formatNumber(resultadoProcesamiento.areaTotalM2)} m²
                </Text>
                <Text style={styles.helper}>
                  Descartados: {resultadoProcesamiento.elementosDescartados}
                </Text>
              </View>

              <View
                style={styles.fields}
                pointerEvents={bloquearCambios ? 'none' : 'auto'}
                accessibilityElementsHidden={bloquearCambios}
                importantForAccessibility={
                  bloquearCambios ? 'no-hide-descendants' : 'auto'
                }
              >
                <Text style={styles.title}>Datos del proyecto</Text>

                <Input
                  label="Nombre del proyecto"
                  value={tituloProyecto}
                  onChangeText={setTituloProyecto}
                  required
                />
                <Input
                  label="Ubicación"
                  value={ubicacionProyecto}
                  onChangeText={setUbicacionProyecto}
                  required
                />
                <Input
                  label="Descripción"
                  value={descripcionProyecto}
                  onChangeText={setDescripcionProyecto}
                  multiline
                  numberOfLines={2}
                />

                <View style={[styles.row, compact && styles.column]}>
                  <View style={styles.flex}>
                    <Input
                      label="Rango de precios"
                      value={rangoPrecioProyecto}
                      onChangeText={setRangoPrecioProyecto}
                    />
                  </View>
                  <View style={styles.flex}>
                    <Input
                      label="Precio base por lote (S/)"
                      value={precioBasePorDefecto}
                      onChangeText={setPrecioBasePorDefecto}
                      keyboardType="decimal-pad"
                    />
                  </View>
                </View>

                <Text style={styles.title}>Lotes existentes</Text>

                {politicas.map(politica => (
                  <TouchableOpacity
                    key={politica.value}
                    accessibilityRole="radio"
                    accessibilityState={{
                      checked: politicaColision === politica.value,
                    }}
                    onPress={() => setPoliticaColision(politica.value)}
                    style={[
                      styles.policy,
                      politicaColision === politica.value && styles.policyActive,
                    ]}
                  >
                    <Text style={styles.fileName}>{politica.title}</Text>
                    <Text style={styles.helper}>{politica.description}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.title}>
                Lotes identificados ({resultadoProcesamiento.lotes.length})
              </Text>

              <ScrollView
                style={styles.lotList}
                nestedScrollEnabled
                keyboardShouldPersistTaps="handled"
              >
                {resultadoProcesamiento.lotes.map((lote, index) => {
                  let precio = '—';

                  if (precioBaseVista !== null) {
                    try {
                      precio = formatMoney(precioLote(lote, precioBaseVista));
                    } catch {
                      precio = 'Precio inválido';
                    }
                  }

                  return (
                    <TouchableOpacity
                      key={`${lote.manzanaNombre}-${lote.numero}-${index}`}
                      accessibilityRole="button"
                      onPress={() => setLoteSeleccionado(lote)}
                      style={[
                        styles.lotRow,
                        loteSeleccionado === lote && styles.policyActive,
                      ]}
                    >
                      <View style={styles.flex}>
                        <Text style={styles.fileName}>
                          {lote.manzanaNombre} · Lote {lote.numero}
                        </Text>
                        <Text style={styles.helper}>
                          {formatNumber(lote.areaM2)} m²
                          {' · '}
                          Perímetro: {formatNumber(lote.perimetroM)} m
                        </Text>
                      </View>
                      <View style={styles.lotStatus}>
                        <Badge
                          label={lote.estado}
                          variant={lote.estado === 'Disponible' ? 'libre' : 'warning'}
                          size="sm"
                        />
                        <Text style={styles.helper}>{precio}</Text>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </>
          )}
        </View>
      </AppModal.Body>

      <AppModal.Footer>
        <View style={[styles.footer, compact && styles.column]}>
          <Button
            title={t('planos.close', 'Cerrar')}
            variant="outline"
            onPress={solicitarCerrar}
            disabled={estaGuardando}
          />

          {fase === 'subida' ? (
            <Button
              title={
                archivosEnCola.some(item => item.estado === 'Error' && item.validado)
                  ? 'Reintentar procesamiento'
                  : 'Subir y revisar'
              }
              variant="primary"
              loading={estaSubiendo}
              disabled={
                ocupado ||
                archivosEnCola.length === 0 ||
                archivosEnCola.some(item => !item.validado)
              }
              icon={<UploadCloud size={16} color="#FFFFFF" />}
              onPress={ejecutarSubida}
            />
          ) : (
            <Button
              title={
                resultadoGuardado
                  ? 'Reintentar actualización'
                  : 'Guardar en el proyecto'
              }
              variant="primary"
              loading={estaGuardando}
              disabled={ocupado || !puedeGuardar}
              icon={<Save size={16} color="#FFFFFF" />}
              onPress={handleGuardarEnProyecto}
            />
          )}
        </View>
      </AppModal.Footer>
    </AppModal>
  );
}

// ======================================================
// ESTILOS LOCALES
// ======================================================

const styles = StyleSheet.create({
  body: {
    width: '100%',
    minWidth: 0,
    gap: 14,
    paddingVertical: 8,
  },
  flex: {
    flex: 1,
    minWidth: 0,
  },
  row: {
    flexDirection: 'row',
    gap: 12,
  },
  column: {
    flexDirection: 'column',
    alignItems: 'stretch',
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 10,
  },
  title: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.textPrimary,
    flexShrink: 1,
  },
  helper: {
    fontSize: 12,
    lineHeight: 19,
    color: Colors.textSecondary,
    flexShrink: 1,
  },
  notice: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 6,
    backgroundColor: Colors.surface,
  },
  noticeText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 20,
    color: Colors.text,
  },
  errorText: {
    color: Colors.error,
    fontSize: 12,
    lineHeight: 19,
  },
  warningText: {
    color: Colors.warning,
    fontSize: 12,
    lineHeight: 19,
  },
  section: {
    gap: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 6,
  },
  sectionHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  dropzone: {
    alignItems: 'center',
    gap: 10,
    padding: 18,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: Colors.border,
    borderRadius: 6,
    backgroundColor: Colors.surface,
  },
  dropzoneActive: {
    borderColor: Colors.primary,
    backgroundColor: Colors.accentMuted,
  },
  fileList: {
    maxHeight: 320,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 6,
  },
  fileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    gap: 10,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  fileName: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.text,
  },
  iconButton: {
    width: 38,
    minHeight: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: {
    opacity: 0.45,
  },
  progressTrack: {
    height: 4,
    marginTop: 8,
    overflow: 'hidden',
    borderRadius: 2,
    backgroundColor: Colors.border,
  },
  progressFill: {
    height: '100%',
    backgroundColor: Colors.primary,
  },
  emptyText: {
    padding: 20,
    color: Colors.textSecondary,
    fontSize: 13,
    textAlign: 'center',
  },
  backButton: {
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  linkText: {
    color: Colors.primary,
    fontSize: 13,
    fontWeight: '600',
  },
  preview: {
    minWidth: 0,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 6,
    overflow: 'hidden',
    gap: 10,
    padding: 8,
  },
  summary: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
  },
  fields: {
    gap: 12,
    minWidth: 0,
  },
  policy: {
    padding: 12,
    gap: 5,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 6,
  },
  policyActive: {
    borderColor: Colors.primary,
    backgroundColor: Colors.accentMuted,
  },
  lotList: {
    maxHeight: 300,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 6,
  },
  lotRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  lotStatus: {
    gap: 4,
    alignItems: 'flex-end',
  },
  footer: {
    width: '100%',
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    gap: 10,
  },
});