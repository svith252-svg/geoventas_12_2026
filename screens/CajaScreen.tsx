import AppModal from '../components/ui/AppModal';
import { VentanaModal } from '../components/ui/VentanaModal';
import React, { useState, useEffect, useMemo, useRef } from 'react';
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
  KeyboardAvoidingView,
} from 'react-native';
import {
  Coins,
  Printer,
  CheckCircle,
  AlertTriangle,
  RefreshCw,
  Calculator,
  X,
  History,
  Lock,
  Unlock,
  DoorOpen,
  ChevronDown,
  Check,
  Eye,
} from 'lucide-react-native';
import { Colors } from '../constants/Colors';
import api, { invalidarCacheApi } from '../services/api';
import { getUserSession } from '../services/sessionStorage';
import { emitirTresPitidos } from '../services/soundService';
import { useTheme } from '../services/themeService';
import { Caja, AperturaCajaDto, CierreCajaDto } from '../types';
import { useTranslation } from 'react-i18next';
import { printElementById } from '../utils/print';
import { useResponsive } from '../constants/Layout';

/**
 * Genera iniciales profesionales para el avatar a partir del nombre completo.
 * Omite partículas habituales en español para mayor precisión (ej. "Elvis del Aguila" -> "EA").
 */
function obtenerInicialesUsuario(nombre: string): string {
  if (!nombre) return 'U';
  const partes = nombre.trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return 'U';
  const partesSignificativas = partes.filter(
    (p) => !['de', 'del', 'la', 'las', 'los', 'el', 'y', 'e'].includes(p.toLowerCase())
  );
  if (partesSignificativas.length >= 2) {
    return (partesSignificativas[0][0] + partesSignificativas[partesSignificativas.length - 1][0]).toUpperCase();
  }
  if (partes.length >= 2) {
    return (partes[0][0] + partes[1][0]).toUpperCase();
  }
  return partes[0].slice(0, 2).toUpperCase();
}

/**
 * Formatea un número o cadena numérica al estándar peruano con miles y 2 decimales (ej. 1250.5 -> "1,250.50").
 */
function formatearMontoPeruano(valor: number | string): string {
  const numero = typeof valor === 'number' ? valor : parseFloat(String(valor).replace(/,/g, ''));
  if (isNaN(numero) || numero < 0) return '0.00';
  return numero.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

const FILAS_VISIBLES_HISTORIAL = 5;
const ALTO_FILA_HISTORIAL = 52;

/** Montos del historial: "S/ 12,480.00" y "−S/ 20.00" para negativos. */
function formatearSoles(valor: number | null | undefined): string {
  const n = Number(valor) || 0;
  const texto = Math.abs(n).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${n < 0 ? '−' : ''}S/ ${texto}`;
}

function formatearFechaHora(valor?: string | null): string {
  if (!valor) return '-';
  try {
    const limpio = valor.replace('T', ' ').trim();
    const partes = limpio.split(' ');
    const fechaPartes = partes[0].split('-');
    if (fechaPartes.length === 3) {
      const hora = partes[1] ? ` ${partes[1].slice(0, 5)}` : '';
      return `${fechaPartes[2]}/${fechaPartes[1]}/${fechaPartes[0]}${hora}`;
    }
    const d = new Date(valor);
    if (!isNaN(d.getTime())) {
      const dd = String(d.getDate()).padStart(2, '0');
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      const yyyy = d.getFullYear();
      const hh = String(d.getHours()).padStart(2, '0');
      const min = String(d.getMinutes()).padStart(2, '0');
      return `${dd}/${mm}/${yyyy} ${hh}:${min}`;
    }
  } catch {}
  return valor;
}

interface BilleteMoneda {
  denominacion: number;
  tipo: 'billete' | 'moneda';
  cantidad: number;
}

export const CajaScreen: React.FC = () => {
  const { t } = useTranslation();

  const { width: windowWidth, height: windowHeight, isMobile } = useResponsive();
  const [panelWidth, setPanelWidth] = useState(0);
  const compact = isMobile;
  const compactModal = isMobile;
  const compactModalApertura = isMobile;
  const tableWidth = Math.max(1040, Math.min(panelWidth || windowWidth, 1240) - (compact ? 24 : 48));
  const [cajaActiva, setCajaActiva] = useState<Caja | null>(null);
  const [historialCajas, setHistorialCajas] = useState<Caja[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);

  // Tema activo y tokens para diseño corporativo y minimalista
  const tema = useTheme();
  const colorFondoTarjeta = tema.tokens?.tarjeta || tema.cardColor || '#FFFFFF';
  const colorBorde = tema.tokens?.borde || tema.borderColor || '#E2E8F0';
  const colorBordeFuerte =
    tema.tokens?.borderStrong ||
    (tema.id === 'oscuro' ? '#3E464F' : tema.id === 'azul' ? '#76A9E8' : '#67B882');
  const colorFondoSuperficieSecundaria =
    tema.tokens?.surfaceSecondary ||
    tema.tokens?.cabeceraFondo ||
    (tema.id === 'oscuro' ? '#20252A' : tema.id === 'azul' ? '#B9D6F6' : '#BFE3CB');
  const colorTextoPrimario = tema.tokens?.textoPrimario || tema.textColor || '#0F172A';
  const colorTextoSecundario = tema.tokens?.textoSecundario || tema.textSecondary || '#64748B';
  const colorBotonPrimarioFondo = tema.tokens?.botonPrimarioFondo || tema.primaryColor || '#1D4ED8';
  const colorBotonPrimarioTexto = tema.tokens?.botonPrimarioTexto || '#FFFFFF';
  const colorError = tema.tokens?.error || '#EF4444';

  const esOscuro = tema.id === 'oscuro';
  const colorFondoPagina =
    (tema as any).tokens?.fondo ||
    (tema as any).backgroundColor ||
    (esOscuro ? '#14161D' : '#F8FAF9');
  const colorEncabezadoTabla = esOscuro ? '#222632' : colorFondoPagina;
  const colorAbierto = esOscuro ? '#6FCF97' : '#2F7D5B';
  const colorCerrado = esOscuro ? '#E8918F' : '#B4453F';

  // Último cierre registrado (para el subtítulo de la tarjeta de estado)
  const ultimoCierre = useMemo(() => {
    return historialCajas.reduce<Caja | null>((acc, c) => {
      if (!c.fechaCierre) return acc;
      if (!acc || c.fechaCierre > (acc.fechaCierre || '')) return c;
      return acc;
    }, null);
  }, [historialCajas]);

  // Estados del modal de Apertura de Turno de Caja
  const [modalAperturaVisible, setModalAperturaVisible] = useState<boolean>(false);
  const [usuarioApertura, setUsuarioApertura] = useState<string>(() => getUserSession()?.nombre || 'Elvis del Aguila');
  const [desplegableUsuarioAbierto, setDesplegableUsuarioAbierto] = useState<boolean>(false);
  const [hoverUsuario, setHoverUsuario] = useState<boolean>(false);
  const [focoUsuario, setFocoUsuario] = useState<boolean>(false);
  const [indiceTecladoUsuario, setIndiceTecladoUsuario] = useState<number>(0);
  const [hoverItemUsuarioId, setHoverItemUsuarioId] = useState<string | number | null>(null);
  const [errorUsuario, setErrorUsuario] = useState<string | null>(null);
  const selectorUsuarioRef = useRef<any>(null);

  const [saldoAperturaInput, setSaldoAperturaInput] = useState<string>('100.00');
  const [textoSaldoMostrar, setTextoSaldoMostrar] = useState<string>('100.00');
  const [hoverSaldo, setHoverSaldo] = useState<boolean>(false);
  const [focoSaldo, setFocoSaldo] = useState<boolean>(false);
  const [errorSaldo, setErrorSaldo] = useState<string | null>(null);

  const [obsApertura, setObsApertura] = useState<string>('');
  const [hoverObs, setHoverObs] = useState<boolean>(false);
  const [focoObs, setFocoObs] = useState<boolean>(false);

  const [hoverCerrar, setHoverCerrar] = useState<boolean>(false);
  const [hoverCancelar, setHoverCancelar] = useState<boolean>(false);
  const [hoverAbrir, setHoverAbrir] = useState<boolean>(false);

  const [listaUsuarios, setListaUsuarios] = useState<Array<{ id: string | number; nombre: string; rol: string }>>([]);
  const [cargandoUsuarios, setCargandoUsuarios] = useState<boolean>(false);

  const [modalCierreVisible, setModalCierreVisible] = useState<boolean>(false);
  const [entradasContado, setEntradasContado] = useState<string>('0.00');
  const [salidasContado, setSalidasContado] = useState<string>('0.00');
  const [entradasResto, setEntradasResto] = useState<string>('0.00');
  const [salidasResto, setSalidasResto] = useState<string>('0.00');
  const [arqueoInput, setArqueoInput] = useState<string>('0.00');
  const [obsCierre, setObsCierre] = useState<string>('');
  const [cierreError, setCierreError] = useState<string | null>(null);

  const [modalMonederoVisible, setModalMonederoVisible] = useState<boolean>(false);
  const [modoDesglose, setModoDesglose] = useState<'apertura' | 'cierre' | 'ver'>('cierre');
  const [tituloVerDesglose, setTituloVerDesglose] = useState<string>('');
  
  const DENOMINACIONES_MONEDAS = useMemo(() => [0.10, 0.20, 0.50, 1.00, 2.00, 5.00], []);
  const DENOMINACIONES_BILLETES = useMemo(() => [10.00, 20.00, 50.00, 100.00, 200.00], []);

  const crearDesgloseDefecto = (): BilleteMoneda[] => [
    { denominacion: 0.10, tipo: 'moneda', cantidad: 0 },
    { denominacion: 0.20, tipo: 'moneda', cantidad: 0 },
    { denominacion: 0.50, tipo: 'moneda', cantidad: 0 },
    { denominacion: 1.00, tipo: 'moneda', cantidad: 0 },
    { denominacion: 2.00, tipo: 'moneda', cantidad: 0 },
    { denominacion: 5.00, tipo: 'moneda', cantidad: 0 },
    { denominacion: 10.00, tipo: 'billete', cantidad: 0 },
    { denominacion: 20.00, tipo: 'billete', cantidad: 0 },
    { denominacion: 50.00, tipo: 'billete', cantidad: 0 },
    { denominacion: 100.00, tipo: 'billete', cantidad: 0 },
    { denominacion: 200.00, tipo: 'billete', cantidad: 0 },
  ];

  const [desgloseAperturaItems, setDesgloseAperturaItems] = useState<BilleteMoneda[]>(crearDesgloseDefecto());
  const [monederoItems, setMonederoItems] = useState<BilleteMoneda[]>(crearDesgloseDefecto());
  const [desgloseVerItems, setDesgloseVerItems] = useState<BilleteMoneda[]>(crearDesgloseDefecto());

  // Estado para consultar cualquier caja (abierta o cerrada)
  const [modalConsultaVisible, setModalConsultaVisible] = useState<boolean>(false);
  const [cajaConsultada, setCajaConsultada] = useState<Caja | null>(null);
  const [faseDesgloseConsulta, setFaseDesgloseConsulta] = useState<'apertura' | 'cierre'>('apertura');

  const abrirConsultaCaja = (caja: Caja) => {
    setCajaConsultada(caja);
    if (caja.estado === 'Cerrada' && caja.desgloseMonedas) {
      setFaseDesgloseConsulta('cierre');
    } else {
      setFaseDesgloseConsulta('apertura');
    }
    setModalConsultaVisible(true);
  };

  const itemsDesgloseConsulta = useMemo(() => {
    if (!cajaConsultada) return crearDesgloseDefecto();
    const jsonStr =
      faseDesgloseConsulta === 'apertura'
        ? cajaConsultada.desgloseApertura
        : cajaConsultada.desgloseMonedas;
    if (!jsonStr) return crearDesgloseDefecto();
    try {
      const parsed = JSON.parse(jsonStr);
      if (Array.isArray(parsed)) {
        return crearDesgloseDefecto().map((def) => {
          const found = parsed.find(
            (p: any) => Math.abs(Number(p.denominacion) - def.denominacion) < 0.001
          );
          return found ? { ...def, cantidad: Number(found.cantidad) || 0 } : def;
        });
      }
    } catch {
      // fallback
    }
    return crearDesgloseDefecto();
  }, [cajaConsultada, faseDesgloseConsulta]);

  const monedasConsulta = useMemo(
    () => itemsDesgloseConsulta.filter((i) => i.tipo === 'moneda'),
    [itemsDesgloseConsulta]
  );
  const billetesConsulta = useMemo(
    () => itemsDesgloseConsulta.filter((i) => i.tipo === 'billete'),
    [itemsDesgloseConsulta]
  );
  const totalMonedasConsulta = useMemo(
    () => monedasConsulta.reduce((acc, i) => acc + i.denominacion * i.cantidad, 0),
    [monedasConsulta]
  );
  const totalBilletesConsulta = useMemo(
    () => billetesConsulta.reduce((acc, i) => acc + i.denominacion * i.cantidad, 0),
    [billetesConsulta]
  );
  const totalGeneralConsulta = totalMonedasConsulta + totalBilletesConsulta;

  // Lista combinada de usuarios activos, garantizando la presencia del usuario autenticado
  const usuariosDisponibles = useMemo(() => {
    const sesion = getUserSession();
    const nombreSesion = sesion?.nombre || 'Elvis del Aguila';
    const rolSesion = sesion?.rol || 'Administrador';

    const existeEnLista = listaUsuarios.some(
      (u) => u.nombre.toLowerCase().trim() === nombreSesion.toLowerCase().trim()
    );

    if (!existeEnLista && nombreSesion) {
      return [{ id: 'sesion-actual', nombre: nombreSesion, rol: rolSesion }, ...listaUsuarios];
    }

    return listaUsuarios.length > 0
      ? listaUsuarios
      : [{ id: 'sesion-actual', nombre: nombreSesion, rol: rolSesion }];
  }, [listaUsuarios]);

  const cargarUsuarios = async () => {
    try {
      setCargandoUsuarios(true);
      const res = await api.getUsuarios();
      if (res && res.success && Array.isArray(res.data)) {
        const activos = res.data
          .filter((u) => u.activo !== false)
          .map((u) => ({
            id: u.usuarioId,
            nombre: `${u.nombres || ''} ${u.apellidos || ''}`.trim() || u.correo,
            rol: u.perfil || 'Usuario',
          }));
        setListaUsuarios(activos);
      }
    } catch (err) {
      console.warn('Error al cargar lista de usuarios para apertura de caja:', err);
    } finally {
      setCargandoUsuarios(false);
    }
  };

  useEffect(() => {
    cargarDatos();
    cargarUsuarios();
  }, []);

  // Control de teclado y clic externo para accesibilidad del selector y cierre en Web
  useEffect(() => {
    if (Platform.OS !== 'web' || !modalAperturaVisible) return;

    const manejarTecladoModal = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (desplegableUsuarioAbierto) {
          setDesplegableUsuarioAbierto(false);
        } else {
          setModalAperturaVisible(false);
        }
      } else if (desplegableUsuarioAbierto) {
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          setIndiceTecladoUsuario((prev) =>
            prev < usuariosDisponibles.length - 1 ? prev + 1 : 0
          );
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          setIndiceTecladoUsuario((prev) =>
            prev > 0 ? prev - 1 : usuariosDisponibles.length - 1
          );
        } else if (e.key === 'Enter') {
          e.preventDefault();
          if (
            indiceTecladoUsuario >= 0 &&
            indiceTecladoUsuario < usuariosDisponibles.length
          ) {
            setUsuarioApertura(usuariosDisponibles[indiceTecladoUsuario].nombre);
            setDesplegableUsuarioAbierto(false);
            setErrorUsuario(null);
          }
        }
      }
    };

    const manejarClicFuera = (e: MouseEvent) => {
      if (
        desplegableUsuarioAbierto &&
        selectorUsuarioRef.current &&
        !(selectorUsuarioRef.current as any).contains?.(e.target as Node)
      ) {
        setDesplegableUsuarioAbierto(false);
      }
    };

    window.addEventListener('keydown', manejarTecladoModal);
    window.addEventListener('mousedown', manejarClicFuera);
    return () => {
      window.removeEventListener('keydown', manejarTecladoModal);
      window.removeEventListener('mousedown', manejarClicFuera);
    };
  }, [modalAperturaVisible, desplegableUsuarioAbierto, indiceTecladoUsuario, usuariosDisponibles]);

  const cargarDatos = async () => {
    try {
      setLoading(true);
      invalidarCacheApi();
      const [resActiva, resHistorial] = await Promise.all([
        api.getCajaActiva(),
        api.getHistorialCajas(),
      ]);

      if (resActiva && resActiva.success && resActiva.data) {
        setCajaActiva(resActiva.data);
        setEntradasContado(resActiva.data.entradasContado?.toFixed(2) || '0.00');
        setSalidasContado(resActiva.data.salidasContado?.toFixed(2) || '0.00');
        setEntradasResto(resActiva.data.entradasResto?.toFixed(2) || '0.00');
        setSalidasResto(resActiva.data.salidasResto?.toFixed(2) || '0.00');
        setArqueoInput(resActiva.data.arqueo > 0 ? resActiva.data.arqueo.toFixed(2) : (resActiva.data.saldoApertura || 0).toFixed(2));
      } else {
        setCajaActiva(null);
      }

      if (resHistorial && resHistorial.success && Array.isArray(resHistorial.data)) {
        setHistorialCajas(resHistorial.data);
      }
    } catch (err) {
      console.error('Error cargando caja:', err);
    } finally {
      setLoading(false);
    }
  };

  const [modalConfirmacionVisible, setModalConfirmacionVisible] = useState<boolean>(false);
  const [tipoOperacionConfirmar, setTipoOperacionConfirmar] = useState<'apertura' | 'cierre'>('apertura');

  const [modalProgresoVisible, setModalProgresoVisible] = useState<boolean>(false);
  const [progresoVal, setProgresoVal] = useState<number>(0);
  const [progresoMensaje, setProgresoMensaje] = useState<string>('');
  const [progresoCompletado, setProgresoCompletado] = useState<boolean>(false);
  const [progresoError, setProgresoError] = useState<string | null>(null);

  const abrirModalApertura = () => {
    if (cajaActiva) {
      VentanaModal.alerta(
        'Caja en Operación',
        `Ya existe un turno abierto (Turno #${cajaActiva.id}) a cargo de ${cajaActiva.usuarioApertura || 'Elvis del Aguila'}.\n\nPara abrir una nueva caja debe primero cerrar el turno actual.`
      );
      return;
    }
    const sesion = getUserSession();
    const nombreSesion = sesion?.nombre || 'Elvis del Aguila';
    setUsuarioApertura(nombreSesion);
    setSaldoAperturaInput('100.00');
    setTextoSaldoMostrar('100.00');
    setObsApertura('');
    setErrorUsuario(null);
    setErrorSaldo(null);
    setDesplegableUsuarioAbierto(false);
    setModalAperturaVisible(true);
    if (listaUsuarios.length === 0) {
      cargarUsuarios();
    }
  };

  const manejarCambioSaldo = (valor: string) => {
    // Al escribir solo se aceptan dígitos y un separador decimal; sin letras, sin signos, sin negativos.
    let limpio = valor.replace(/[^0-9.]/g, '');
    const partes = limpio.split('.');
    if (partes.length > 2) {
      limpio = partes[0] + '.' + partes.slice(1).join('');
    }
    if (partes.length === 2 && partes[1].length > 2) {
      limpio = partes[0] + '.' + partes[1].slice(0, 2);
    }
    setTextoSaldoMostrar(limpio);
    setSaldoAperturaInput(limpio);
    if (errorSaldo) setErrorSaldo(null);
  };

  const manejarBlurSaldo = () => {
    setFocoSaldo(false);
    if (!textoSaldoMostrar || textoSaldoMostrar.trim() === '') {
      setTextoSaldoMostrar('0.00');
      setSaldoAperturaInput('0');
      return;
    }
    const num = parseFloat(textoSaldoMostrar.replace(/,/g, ''));
    if (isNaN(num) || num < 0) {
      setTextoSaldoMostrar('0.00');
      setSaldoAperturaInput('0');
      setErrorSaldo('Ingrese un saldo de apertura válido');
    } else {
      const formateado = formatearMontoPeruano(num);
      setTextoSaldoMostrar(formateado);
      setSaldoAperturaInput(num.toString());
      setErrorSaldo(null);
    }
  };

  const manejarFocoSaldo = () => {
    setFocoSaldo(true);
    if (errorSaldo) setErrorSaldo(null);
    if (textoSaldoMostrar) {
      setTextoSaldoMostrar(textoSaldoMostrar.replace(/,/g, ''));
    }
  };

  const abrirModalCierre = () => {
    if (!cajaActiva) {
      VentanaModal.alerta(
        'Sin Caja Abierta',
        'No hay ningún turno de caja abierto actualmente para cerrar.\n\nPuede abrir un nuevo turno presionando el botón "Apertura de Caja".'
      );
      return;
    }
    setCierreError(null);
    setEntradasContado(cajaActiva.entradasContado?.toFixed(2) || '0.00');
    setSalidasContado(cajaActiva.salidasContado?.toFixed(2) || '0.00');
    setEntradasResto(cajaActiva.entradasResto?.toFixed(2) || '0.00');
    setSalidasResto(cajaActiva.salidasResto?.toFixed(2) || '0.00');
    setArqueoInput(
      cajaActiva.arqueo > 0
        ? cajaActiva.arqueo.toFixed(2)
        : (cajaActiva.saldoApertura || 0).toFixed(2)
    );
    setObsCierre('');
    setModalCierreVisible(true);
  };

  const pedirConfirmacionApertura = () => {
    let tieneError = false;

    if (!usuarioApertura || !usuarioApertura.trim()) {
      setErrorUsuario('Seleccione el usuario responsable');
      tieneError = true;
    } else {
      setErrorUsuario(null);
    }

    const saldo = parseFloat(String(saldoAperturaInput).replace(/,/g, ''));
    if (isNaN(saldo) || saldo < 0) {
      setErrorSaldo('Ingrese un saldo de apertura válido');
      tieneError = true;
    } else {
      setErrorSaldo(null);
    }

    if (tieneError) {
      return;
    }

    setTipoOperacionConfirmar('apertura');
    setModalConfirmacionVisible(true);
  };

  const pedirConfirmacionCierre = () => {
    if (!cajaActiva) return;
    setTipoOperacionConfirmar('cierre');
    setModalConfirmacionVisible(true);
  };

  const ejecutarAccionConfirmada = async () => {
    setModalConfirmacionVisible(false);
    setProgresoVal(10);
    setProgresoCompletado(false);
    setProgresoError(null);
    setModalProgresoVisible(true);

    if (tipoOperacionConfirmar === 'apertura') {
      await ejecutarAperturaConProgreso();
    } else {
      await ejecutarCierreConProgreso();
    }
  };

  const ejecutarAperturaConProgreso = async () => {
    const saldo = parseFloat(String(saldoAperturaInput).replace(/,/g, '')) || 0;
    const payload: AperturaCajaDto = {
      usuarioApertura: usuarioApertura.trim() || getUserSession()?.nombre || 'Elvis del Aguila',
      saldoApertura: saldo,
      observacionesApertura: obsApertura.trim() || null,
      desgloseApertura: JSON.stringify(desgloseAperturaItems),
      desgloseMonedas: JSON.stringify(desgloseAperturaItems),
    };

    try {
      setSaving(true);
      setProgresoMensaje('Verificando estado y credenciales del cajero...');
      setProgresoVal(25);
      await new Promise((r) => setTimeout(r, 300));

      setProgresoMensaje('Iniciando nuevo turno de caja...');
      setProgresoVal(55);
      await new Promise((r) => setTimeout(r, 250));

      setProgresoMensaje('Guardando apertura en base de datos...');
      setProgresoVal(85);
      const res = await api.abrirCaja(payload);

      if (res && res.success) {
        setProgresoVal(100);
        setProgresoMensaje('¡Apertura de turno registrada exitosamente!');
        setProgresoCompletado(true);
        emitirTresPitidos();
        await new Promise((r) => setTimeout(r, 900));
        setModalProgresoVisible(false);
        setModalAperturaVisible(false);
        setObsApertura('');
        setDesgloseAperturaItems(crearDesgloseDefecto());
        await cargarDatos();
      } else {
        setProgresoError(res?.message || 'No se pudo abrir la caja.');
      }
    } catch (err: any) {
      setProgresoError(err?.message || 'Error de conexión durante la apertura.');
    } finally {
      setSaving(false);
    }
  };

  const ejecutarCierreConProgreso = async () => {
    if (!cajaActiva) {
      setProgresoError('No hay turno abierto activo.');
      return;
    }

    const eCont = parseFloat(entradasContado) || 0;
    const sCont = parseFloat(salidasContado) || 0;
    const eRest = parseFloat(entradasResto) || 0;
    const sRest = parseFloat(salidasResto) || 0;
    const arq = parseFloat(arqueoInput) || 0;

    const payload: CierreCajaDto = {
      id: cajaActiva.id,
      usuarioCierre: getUserSession()?.nombre || 'Elvis del Aguila',
      entradasContado: eCont,
      salidasContado: sCont,
      entradasResto: eRest,
      salidasResto: sRest,
      arqueo: arq,
      observacionesCierre: obsCierre.trim() || null,
      desgloseMonedas: JSON.stringify(monederoItems),
    };

    try {
      setSaving(true);
      setProgresoMensaje('Calculando balance y libro de operaciones...');
      setProgresoVal(20);
      await new Promise((r) => setTimeout(r, 300));

      setProgresoMensaje('Validando arqueo físico vs saldo teórico...');
      setProgresoVal(55);
      await new Promise((r) => setTimeout(r, 250));

      setProgresoMensaje('Registrando cierre definitivo en la base de datos...');
      setProgresoVal(85);
      const res = await api.cerrarCaja(payload);

      if (res && res.success) {
        setProgresoVal(100);
        setProgresoMensaje('¡Cierre de caja registrado exitosamente!');
        setProgresoCompletado(true);
        emitirTresPitidos();
        await new Promise((r) => setTimeout(r, 900));
        setModalProgresoVisible(false);
        setModalCierreVisible(false);
        setCajaActiva(null);
        await cargarDatos();
      } else {
        setProgresoError(res?.message || 'No se pudo registrar el cierre de caja.');
      }
    } catch (err: any) {
      setProgresoError(err?.message || 'Error de conexión durante el cierre.');
    } finally {
      setSaving(false);
    }
  };

  const numSaldoApertura = cajaActiva?.saldoApertura || 0;
  const numEntradasContado = parseFloat(entradasContado) || 0;
  const numSalidasContado = parseFloat(salidasContado) || 0;
  const numEntradasResto = parseFloat(entradasResto) || 0;
  const numSalidasResto = parseFloat(salidasResto) || 0;

  const numSaldoCierre = numSaldoApertura + numEntradasContado - numSalidasContado;
  const numArqueo = parseFloat(arqueoInput) || 0;
  const numDescuadre = numArqueo - numSaldoCierre;

  const totalEntradas = numEntradasContado + numEntradasResto;
  const totalSalidas = numSalidasContado + numSalidasResto;
  const balanceNeto = totalEntradas - totalSalidas;

  const abrirDesglose = (modo: 'apertura' | 'cierre') => {
    setModoDesglose(modo);
    setModalMonederoVisible(true);
  };

  const verDesgloseCaja = (jsonStr: string | null | undefined, titulo: string) => {
    let items: BilleteMoneda[] = crearDesgloseDefecto();
    if (jsonStr) {
      try {
        const parsed = JSON.parse(jsonStr);
        if (Array.isArray(parsed)) {
          items = crearDesgloseDefecto().map((def) => {
            const found = parsed.find((p: any) => Math.abs(Number(p.denominacion) - def.denominacion) < 0.001);
            return found ? { ...def, cantidad: Number(found.cantidad) || 0 } : def;
          });
        }
      } catch (e) {
        console.error('Error parsing desglose JSON:', e);
      }
    }
    setDesgloseVerItems(items);
    setTituloVerDesglose(titulo);
    setModoDesglose('ver');
    setModalMonederoVisible(true);
  };

  const itemsActivosDesglose = useMemo(() => {
    if (modoDesglose === 'apertura') return desgloseAperturaItems;
    if (modoDesglose === 'ver') return desgloseVerItems;
    return monederoItems;
  }, [modoDesglose, desgloseAperturaItems, monederoItems, desgloseVerItems]);

  const updateDesgloseCantidad = (denominacion: number, cant: number) => {
    if (modoDesglose === 'ver') return;
    const cantVal = Math.max(0, isNaN(cant) ? 0 : cant);
    if (modoDesglose === 'apertura') {
      setDesgloseAperturaItems((prev) =>
        prev.map((item) =>
          Math.abs(item.denominacion - denominacion) < 0.001 ? { ...item, cantidad: cantVal } : item
        )
      );
    } else {
      setMonederoItems((prev) =>
        prev.map((item) =>
          Math.abs(item.denominacion - denominacion) < 0.001 ? { ...item, cantidad: cantVal } : item
        )
      );
    }
  };

  const limpiarDesglose = () => {
    if (modoDesglose === 'ver') return;
    if (modoDesglose === 'apertura') {
      setDesgloseAperturaItems(crearDesgloseDefecto());
    } else {
      setMonederoItems(crearDesgloseDefecto());
    }
  };

  const monedasItems = useMemo(
    () => itemsActivosDesglose.filter((i) => i.tipo === 'moneda'),
    [itemsActivosDesglose]
  );
  const billetesItems = useMemo(
    () => itemsActivosDesglose.filter((i) => i.tipo === 'billete'),
    [itemsActivosDesglose]
  );

  const totalMonedas = useMemo(
    () => monedasItems.reduce((acc, i) => acc + i.denominacion * i.cantidad, 0),
    [monedasItems]
  );
  const totalBilletes = useMemo(
    () => billetesItems.reduce((acc, i) => acc + i.denominacion * i.cantidad, 0),
    [billetesItems]
  );
  const totalGeneralDesglose = totalMonedas + totalBilletes;

  const aplicarDesglose = () => {
    if (modoDesglose === 'apertura') {
      setSaldoAperturaInput(totalGeneralDesglose.toFixed(2));
      setTextoSaldoMostrar(formatearMontoPeruano(totalGeneralDesglose));
      setErrorSaldo(null);
    } else if (modoDesglose === 'cierre') {
      setArqueoInput(totalGeneralDesglose.toFixed(2));
    }
    setModalMonederoVisible(false);
  };

  const handleImprimir = (area: 'cierre' | 'consulta') => {
    if (Platform.OS === 'web') {
      try {
        printElementById(`print-caja-${area}`);
      } catch (error) {
        VentanaModal.alerta(
          'Error de impresión',
          error instanceof Error ? error.message : 'No se pudo preparar el documento para imprimir.'
        );
      }
    } else {
      VentanaModal.alerta('Impresión', 'Listo para imprimir ticket de cierre.');
    }
  };

  return (
    <View
      style={[styles.container, { backgroundColor: colorFondoPagina }]}
      onLayout={({ nativeEvent }) => setPanelWidth(nativeEvent.layout.width)}
    >
      <ScrollView
        contentContainerStyle={[styles.pageContent, compact && styles.pageContentCompact]}
        keyboardShouldPersistTaps="handled"
      >
        {/* NIVEL 1 · Estado de la caja + una sola acción principal */}
        <View
          style={[
            styles.cjEstadoCard,
            compact && styles.cjEstadoCardCompact,
            { backgroundColor: colorFondoTarjeta, borderColor: colorBorde },
          ]}
        >
          <View style={styles.cjEstadoFila}>
            <View style={[styles.cjEstadoIcono, { backgroundColor: colorEncabezadoTabla }]}>
              {cajaActiva ? (
                <Unlock size={22} color={colorAbierto} />
              ) : (
                <Lock size={22} color={colorTextoSecundario} />
              )}
            </View>

            <View style={styles.cjEstadoTextos}>
              <View style={styles.cjEstadoTituloFila}>
                <Text style={[styles.cjEstadoTitulo, { color: colorTextoPrimario }]}>
                  {cajaActiva ? `Caja abierta · Turno #${cajaActiva.id}` : 'Caja cerrada'}
                </Text>
                <View
                  style={[
                    styles.cjBadge,
                    { borderColor: colorBorde, backgroundColor: colorEncabezadoTabla },
                  ]}
                >
                  <Text
                    style={[
                      styles.cjBadgeTexto,
                      { color: cajaActiva ? colorAbierto : colorCerrado },
                    ]}
                  >
                    {cajaActiva ? 'EN OPERACIÓN' : 'SIN TURNO ABIERTO'}
                  </Text>
                </View>
              </View>

              {!cajaActiva && (
                <Text style={[styles.cjEstadoSub, { color: colorTextoSecundario }]}>
                  {ultimoCierre
                    ? `Último cierre: ${formatearFechaHora(ultimoCierre.fechaCierre)} · ${
                        ultimoCierre.usuarioCierre || ultimoCierre.usuarioApertura
                      }`
                    : 'Abre un turno para registrar pagos y cuadres.'}
                </Text>
              )}
            </View>

            <View style={[styles.cjAcciones, compact && styles.cjAccionesCompact]}>
              <TouchableOpacity
                style={[
                  styles.cjBtnIcono,
                  { borderColor: colorBorde, backgroundColor: colorFondoTarjeta },
                ]}
                onPress={cargarDatos}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityLabel={t('common.refresh', 'Actualizar')}
              >
                {loading ? (
                  <ActivityIndicator size="small" color={colorTextoSecundario} />
                ) : (
                  <RefreshCw size={18} color={colorTextoSecundario} />
                )}
              </TouchableOpacity>

              {cajaActiva ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <TouchableOpacity
                    style={[
                      styles.cjBtnConsultarActiva,
                      { borderColor: '#0D9488', backgroundColor: '#F0FDFA' },
                    ]}
                    onPress={() => abrirConsultaCaja(cajaActiva)}
                    activeOpacity={0.85}
                    accessibilityRole="button"
                    accessibilityLabel="Consultar detalles de la caja activa"
                  >
                    <Eye size={16} color="#0D9488" />
                    <Text style={[styles.cjBtnConsultarActivaTexto, { color: '#0D9488' }]}>
                      Consultar caja
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.cjBtnPrimario,
                      compact && styles.cjBtnPrimarioCompact,
                      { backgroundColor: colorBotonPrimarioFondo },
                    ]}
                    onPress={abrirModalCierre}
                    activeOpacity={0.85}
                    accessibilityRole="button"
                    accessibilityLabel="Cerrar caja"
                  >
                    <Lock size={16} color={colorBotonPrimarioTexto} />
                    <Text style={[styles.cjBtnPrimarioTexto, { color: colorBotonPrimarioTexto }]}>
                      Cerrar caja
                    </Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <TouchableOpacity
                  style={[
                    styles.cjBtnPrimario,
                    compact && styles.cjBtnPrimarioCompact,
                    { backgroundColor: colorBotonPrimarioFondo },
                  ]}
                  onPress={abrirModalApertura}
                  activeOpacity={0.85}
                  accessibilityRole="button"
                  accessibilityLabel="Abrir caja"
                >
                  <Unlock size={16} color={colorBotonPrimarioTexto} />
                  <Text style={[styles.cjBtnPrimarioTexto, { color: colorBotonPrimarioTexto }]}>
                    Abrir caja
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          </View>

          {cajaActiva && (
            <View style={[styles.cjMetricas, { borderTopColor: colorBorde }]}>
              <View style={styles.cjMetrica}>
                <Text style={[styles.cjMetricaEtiqueta, { color: colorTextoSecundario }]}>Responsable</Text>
                <Text style={[styles.cjMetricaValor, { color: colorTextoPrimario }]}>
                  {cajaActiva.usuarioApertura}
                </Text>
              </View>
              <View style={styles.cjMetrica}>
                <Text style={[styles.cjMetricaEtiqueta, { color: colorTextoSecundario }]}>Hora de apertura</Text>
                <Text style={[styles.cjMetricaValor, { color: colorTextoPrimario }]}>
                  {formatearFechaHora(cajaActiva.fechaApertura)}
                </Text>
              </View>
              <View style={styles.cjMetrica}>
                <Text style={[styles.cjMetricaEtiqueta, { color: colorTextoSecundario }]}>Saldo inicial</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Text style={[styles.cjMetricaValor, { color: colorTextoPrimario }]}>
                    {formatearSoles(cajaActiva.saldoApertura)}
                  </Text>
                  {Boolean(cajaActiva.desgloseApertura) && (
                    <TouchableOpacity
                      onPress={() => verDesgloseCaja(cajaActiva.desgloseApertura, `Desglose Apertura · Turno #${cajaActiva.id}`)}
                      style={styles.badgeVerDesglose}
                      accessibilityLabel="Ver desglose de monedas y billetes"
                    >
                      <Coins size={12} color="#0D9488" />
                    </TouchableOpacity>
                  )}
                </View>
              </View>
              <View style={styles.cjMetrica}>
                <Text style={[styles.cjMetricaEtiqueta, { color: colorTextoSecundario }]}>Entradas contado</Text>
                <Text style={[styles.cjMetricaValor, { color: colorAbierto }]}>
                  {formatearSoles(cajaActiva.entradasContado)}
                </Text>
              </View>
              <View style={styles.cjMetrica}>
                <Text style={[styles.cjMetricaEtiqueta, { color: colorTextoSecundario }]}>Salidas contado</Text>
                <Text style={[styles.cjMetricaValor, { color: colorCerrado }]}>
                  {formatearSoles(cajaActiva.salidasContado)}
                </Text>
              </View>
            </View>
          )}
        </View>

        {/* NIVEL 2 · Historial: caja con scroll interno de 5 filas */}
        <View>
          <View style={styles.cjHistorialEncabezado}>
            <View style={styles.cjHistorialTituloFila}>
              <History size={18} color={colorTextoSecundario} />
              <Text style={[styles.cjHistorialTitulo, { color: colorTextoPrimario }]}>
                Historial de cajas cerradas
              </Text>
            </View>
            {historialCajas.length > 0 && (
              <Text style={[styles.cjHistorialConteo, { color: colorTextoSecundario }]}>
                {Math.min(FILAS_VISIBLES_HISTORIAL, historialCajas.length)} de {historialCajas.length}
              </Text>
            )}
          </View>

          {loading ? (
            <View style={styles.loadingBox}>
              <ActivityIndicator size="small" color={colorTextoSecundario} />
              <Text style={[styles.loadingText, { color: colorTextoSecundario }]}>Cargando registros...</Text>
            </View>
          ) : historialCajas.length === 0 ? (
            <View
              style={[
                styles.cjTablaVacia,
                { borderColor: colorBorde, backgroundColor: colorEncabezadoTabla },
              ]}
            >
              <Text style={{ fontSize: 13, color: colorTextoSecundario }}>
                Aún no hay cierres registrados.
              </Text>
            </View>
          ) : (
            <View style={[styles.cjTablaCaja, { backgroundColor: colorFondoTarjeta, borderColor: colorBorde }]}>
              <ScrollView
                horizontal
                nestedScrollEnabled
                showsHorizontalScrollIndicator={true}
                style={{ overflowX: 'auto', width: '100%' } as any}
              >
                <View style={{ width: Math.max(tableWidth, 1140) }}>
                  {/* Encabezado fijo */}
                  <View
                    style={[
                      styles.cjTablaEncabezado,
                      { backgroundColor: colorEncabezadoTabla, borderBottomColor: colorBorde },
                    ]}
                  >
                    <Text style={[styles.cjTablaTh, { flex: 0.8, color: colorTextoSecundario }]}>N°</Text>
                    <Text style={[styles.cjTablaTh, { flex: 1.8, color: colorTextoSecundario }]}>FECHA APERTURA</Text>
                    <Text style={[styles.cjTablaTh, { flex: 1.8, color: colorTextoSecundario }]}>FECHA CIERRE</Text>
                    <Text style={[styles.cjTablaTh, { flex: 1.6, color: colorTextoSecundario }]}>RESPONSABLE</Text>
                    <Text style={[styles.cjTablaTh, { flex: 1.3, textAlign: 'right', color: colorTextoSecundario }]}>APERTURA</Text>
                    <Text style={[styles.cjTablaTh, { flex: 1.3, textAlign: 'right', color: colorTextoSecundario }]}>CIERRE</Text>
                    <Text style={[styles.cjTablaTh, { flex: 1.3, textAlign: 'right', color: colorTextoSecundario }]}>ARQUEO</Text>
                    <Text style={[styles.cjTablaTh, { flex: 1.3, textAlign: 'right', color: colorTextoSecundario }]}>DESCUADRE</Text>
                    <Text style={[styles.cjTablaTh, { flex: 1.3, textAlign: 'right', color: colorTextoSecundario }]}>BALANCE</Text>
                    <Text style={[styles.cjTablaTh, { flex: 1.2, textAlign: 'center', color: colorTextoSecundario }]}>ACCIÓN</Text>
                  </View>

                  {/* Filas: alto máximo = 5 filas, el resto se desplaza dentro de la caja */}
                  <ScrollView
                    style={{ maxHeight: FILAS_VISIBLES_HISTORIAL * ALTO_FILA_HISTORIAL }}
                    nestedScrollEnabled
                    showsVerticalScrollIndicator
                  >
                    {historialCajas.map((c, i) => {
                      const esUltima = i === historialCajas.length - 1;
                      const colorDescuadre =
                        c.descuadre < 0
                          ? colorCerrado
                          : c.descuadre > 0
                            ? colorTextoPrimario
                            : colorTextoSecundario;
                      return (
                        <TouchableOpacity
                          key={c.id}
                          style={[
                            styles.cjTablaFila,
                            { borderBottomWidth: esUltima ? 0 : 1, borderBottomColor: colorBorde },
                          ]}
                          onPress={() => abrirConsultaCaja(c)}
                          activeOpacity={0.7}
                        >
                          <Text style={[styles.cjTablaTd, { flex: 0.8, fontWeight: '600', color: colorTextoPrimario }]}>
                            #{c.id}
                          </Text>
                          <Text style={[styles.cjTablaTd, { flex: 1.8, color: colorTextoSecundario }]}>
                            {formatearFechaHora(c.fechaApertura)}
                          </Text>
                          <Text style={[styles.cjTablaTd, { flex: 1.8, color: colorTextoSecundario }]}>
                            {formatearFechaHora(c.fechaCierre)}
                          </Text>
                          <Text style={[styles.cjTablaTd, { flex: 1.6, color: colorTextoPrimario }]} numberOfLines={1}>
                            {c.usuarioCierre || c.usuarioApertura}
                          </Text>
                          <Text style={[styles.cjTablaTd, { flex: 1.3, textAlign: 'right', color: colorTextoPrimario }]}>
                            {formatearSoles(c.saldoApertura)}
                          </Text>
                          <Text style={[styles.cjTablaTd, { flex: 1.3, textAlign: 'right', color: colorTextoPrimario }]}>
                            {formatearSoles(c.saldoCierre)}
                          </Text>
                          <Text style={[styles.cjTablaTd, { flex: 1.3, textAlign: 'right', fontWeight: '600', color: colorTextoPrimario }]}>
                            {formatearSoles(c.arqueo)}
                          </Text>
                          <Text style={[styles.cjTablaTd, { flex: 1.3, textAlign: 'right', fontWeight: '600', color: colorDescuadre }]}>
                            {formatearSoles(c.descuadre)}
                          </Text>
                          <Text style={[styles.cjTablaTd, { flex: 1.3, textAlign: 'right', fontWeight: '600', color: colorTextoPrimario }]}>
                            {formatearSoles(c.balance)}
                          </Text>
                          <View style={{ flex: 1.2, alignItems: 'center', justifyContent: 'center' }}>
                            <TouchableOpacity
                              style={styles.cjBtnVerFila}
                              onPress={() => abrirConsultaCaja(c)}
                              activeOpacity={0.8}
                            >
                              <Eye size={13} color="#0D9488" />
                              <Text style={styles.cjBtnVerFilaTexto}>Consultar</Text>
                            </TouchableOpacity>
                          </View>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                </View>
              </ScrollView>
            </View>
          )}
        </View>

      </ScrollView>


      {/* Modal Apertura de Turno de Caja Rediseñado */}
      <AppModal legacyContent
        visible={modalAperturaVisible}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (desplegableUsuarioAbierto) {
            setDesplegableUsuarioAbierto(false);
          } else {
            setModalAperturaVisible(false);
          }
        }}
        accessibilityViewIsModal
        accessibilityLabel="Modal de Apertura de Turno de Caja"
      >
        <KeyboardAvoidingView
          style={styles.modalOverlayApertura}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          {/* Fondo oscuro al 50% con cierre al hacer clic fuera */}
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            activeOpacity={1}
            onPress={() => {
              if (desplegableUsuarioAbierto) {
                setDesplegableUsuarioAbierto(false);
              } else {
                setModalAperturaVisible(false);
              }
            }}
          />

          <View
            style={[
              styles.tarjetaModalApertura,
              compactModalApertura
                ? styles.tarjetaModalAperturaMovil
                : styles.tarjetaModalAperturaEscritorio,
              {
                backgroundColor: colorFondoTarjeta,
                borderColor: colorBorde,
              },
            ]}
          >
            {/* 1. ENCABEZADO FIJO */}
            <View
              style={[
                styles.encabezadoModalApertura,
                {
                  borderBottomColor: colorBorde,
                  backgroundColor: colorFondoTarjeta,
                },
              ]}
            >
              <View style={styles.filaEncabezadoIzquierda}>
                <Unlock size={18} color={colorTextoSecundario} />
                <Text style={[styles.tituloModalApertura, { color: colorTextoPrimario }]}>
                  Apertura de Turno de Caja
                </Text>
              </View>
              <TouchableOpacity
                style={[
                  styles.botonCerrarModal,
                  {
                    backgroundColor: hoverCerrar ? colorFondoSuperficieSecundaria : 'transparent',
                  },
                  Platform.OS === 'web' && ({
                    transition: 'background-color 140ms ease',
                  } as any),
                ]}
                onPress={() => setModalAperturaVisible(false)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                {...(Platform.OS === 'web' ? {
                  onMouseEnter: () => setHoverCerrar(true),
                  onMouseLeave: () => setHoverCerrar(false),
                } : {})}
                accessibilityRole="button"
                accessibilityLabel="Cerrar modal"
              >
                <X size={18} color={colorTextoSecundario} />
              </TouchableOpacity>
            </View>

            {/* 2. CUERPO DEL MODAL (Sin scroll en escritorio) */}
            <View
              style={[
                styles.cuerpoModalApertura,
                compactModalApertura && styles.cuerpoModalAperturaMovil,
              ]}
            >
              {/* CAMPO 1 · USUARIO RESPONSABLE (selector) */}
              <View style={[styles.grupoCampoApertura, { zIndex: 100 }]}>
                <Text style={[styles.etiquetaCampoApertura, { color: colorTextoPrimario }]}>
                  Usuario Responsable <Text style={[styles.marcaRequerido, { color: colorError }]}>*</Text>
                </Text>

                <View style={styles.contenedorSelectorRelativo}>
                  <TouchableOpacity
                    ref={selectorUsuarioRef as any}
                    style={[
                      styles.selectorUsuarioTrigger,
                      {
                        height: compactModalApertura ? 44 : 40,
                        borderColor: errorUsuario
                          ? colorError
                          : desplegableUsuarioAbierto || focoUsuario
                          ? colorBotonPrimarioFondo
                          : hoverUsuario
                          ? colorBordeFuerte
                          : colorBorde,
                        backgroundColor: colorFondoTarjeta,
                      },
                      Platform.OS === 'web' && (desplegableUsuarioAbierto || focoUsuario) && ({
                        boxShadow: `0 0 0 3px ${colorBotonPrimarioFondo}33`,
                      } as any),
                      Platform.OS === 'web' && ({
                        transition: 'border-color 140ms ease, box-shadow 140ms ease, background-color 140ms ease',
                      } as any),
                    ]}
                    onPress={() => setDesplegableUsuarioAbierto((prev) => !prev)}
                    onFocus={() => setFocoUsuario(true)}
                    onBlur={() => setFocoUsuario(false)}
                    {...(Platform.OS === 'web' ? {
                      onMouseEnter: () => setHoverUsuario(true),
                      onMouseLeave: () => setHoverUsuario(false),
                    } : {})}
                    activeOpacity={0.8}
                    accessibilityRole="combobox"
                    accessibilityLabel="Usuario Responsable"
                  >
                    <View style={styles.filaUsuarioSeleccionado}>
                      <View style={[styles.avatarUsuarioCirculo, { backgroundColor: colorBotonPrimarioFondo }]}>
                        <Text style={styles.avatarUsuarioTexto}>
                          {obtenerInicialesUsuario(usuarioApertura)}
                        </Text>
                      </View>
                      <Text
                        style={[styles.nombreUsuarioSeleccionado, { color: colorTextoPrimario }]}
                        numberOfLines={1}
                      >
                        {usuarioApertura || 'Seleccione un usuario'}
                      </Text>
                    </View>
                    <ChevronDown
                      size={16}
                      color={colorTextoSecundario}
                      style={{
                        transform: [{ rotate: desplegableUsuarioAbierto ? '180deg' : '0deg' }],
                      }}
                    />
                  </TouchableOpacity>

                  {/* LISTA DESPLEGABLE FLOTANTE COMPLETA SOBRE EL MODAL */}
                  {desplegableUsuarioAbierto && (
                    <View
                      style={[
                        styles.desplegableUsuariosContenedor,
                        {
                          top: (compactModalApertura ? 44 : 40) + 4,
                          backgroundColor: colorFondoTarjeta,
                          borderColor: colorBorde,
                        },
                      ]}
                    >
                      <ScrollView
                        style={styles.desplegableUsuariosScroll}
                        nestedScrollEnabled
                        showsVerticalScrollIndicator
                        keyboardShouldPersistTaps="handled"
                      >
                        {usuariosDisponibles.map((usr, index) => {
                          const estaSeleccionado = usr.nombre === usuarioApertura;
                          const esItemHover =
                            hoverItemUsuarioId === usr.id || indiceTecladoUsuario === index;
                          return (
                            <TouchableOpacity
                              key={usr.id}
                              style={[
                                styles.itemUsuarioOpcion,
                                {
                                  backgroundColor: estaSeleccionado
                                    ? colorFondoSuperficieSecundaria
                                    : esItemHover
                                    ? colorFondoSuperficieSecundaria
                                    : 'transparent',
                                },
                              ]}
                              onPress={() => {
                                setUsuarioApertura(usr.nombre);
                                setDesplegableUsuarioAbierto(false);
                                setErrorUsuario(null);
                              }}
                              {...(Platform.OS === 'web' ? {
                                onMouseEnter: () => {
                                  setHoverItemUsuarioId(usr.id);
                                  setIndiceTecladoUsuario(index);
                                },
                                onMouseLeave: () => setHoverItemUsuarioId(null),
                              } : {})}
                              activeOpacity={0.7}
                            >
                              <View
                                style={[
                                  styles.avatarUsuarioCirculo,
                                  { backgroundColor: colorBotonPrimarioFondo },
                                ]}
                              >
                                <Text style={styles.avatarUsuarioTexto}>
                                  {obtenerInicialesUsuario(usr.nombre)}
                                </Text>
                              </View>
                              <View style={styles.infoUsuarioOpcion}>
                                <Text
                                  style={[
                                    styles.nombreUsuarioOpcion,
                                    { color: colorTextoPrimario },
                                    estaSeleccionado && { fontWeight: '600' },
                                  ]}
                                  numberOfLines={1}
                                >
                                  {usr.nombre}
                                </Text>
                                <Text
                                  style={[styles.rolUsuarioOpcion, { color: colorTextoSecundario }]}
                                  numberOfLines={1}
                                >
                                  {usr.rol}
                                </Text>
                              </View>
                              {estaSeleccionado && (
                                <Check size={16} color={colorBotonPrimarioFondo} strokeWidth={2.2} />
                              )}
                            </TouchableOpacity>
                          );
                        })}
                      </ScrollView>
                    </View>
                  )}
                </View>

                {errorUsuario && (
                  <Text style={[styles.textoErrorCampo, { color: colorError }]}>
                    {errorUsuario}
                  </Text>
                )}
              </View>

              {/* CAMPO 2 · SALDO DE APERTURA (S/) (monto profesional) */}
              <View style={styles.grupoCampoApertura}>
                <View style={styles.filaEtiquetaConBoton}>
                  <Text style={[styles.etiquetaCampoApertura, { color: colorTextoPrimario }]}>
                    Saldo de Apertura (S/) <Text style={[styles.marcaRequerido, { color: colorError }]}>*</Text>
                  </Text>
                  <TouchableOpacity
                    style={styles.botonDesgloseApertura}
                    onPress={() => abrirDesglose('apertura')}
                    activeOpacity={0.7}
                  >
                    <Coins size={13} color="#0D9488" />
                    <Text style={styles.textoBotonDesgloseApertura}>Desglose Monedas / Billetes</Text>
                  </TouchableOpacity>
                </View>

                <View
                  style={[
                    styles.cajaSaldoContenedor,
                    {
                      borderColor: errorSaldo
                        ? colorError
                        : focoSaldo
                        ? colorBotonPrimarioFondo
                        : hoverSaldo
                        ? colorBordeFuerte
                        : colorBorde,
                      backgroundColor: colorFondoTarjeta,
                    },
                    Platform.OS === 'web' && focoSaldo && ({
                      boxShadow: `0 0 0 3px ${colorBotonPrimarioFondo}33`,
                    } as any),
                    Platform.OS === 'web' && ({
                      transition: 'border-color 140ms ease, box-shadow 140ms ease',
                    } as any),
                  ]}
                  {...(Platform.OS === 'web' ? {
                    onMouseEnter: () => setHoverSaldo(true),
                    onMouseLeave: () => setHoverSaldo(false),
                  } : {})}
                >
                  <View
                    style={[
                      styles.prefijoMonedaBloque,
                      {
                        backgroundColor: colorFondoSuperficieSecundaria,
                        borderRightColor: colorBorde,
                      },
                    ]}
                  >
                    <Text style={[styles.prefijoMonedaTexto, { color: colorTextoSecundario }]}>
                      S/
                    </Text>
                  </View>

                  <TextInput
                    style={[
                      styles.inputSaldoValor,
                      {
                        color: colorTextoPrimario,
                      },
                      Platform.OS === 'web' && ({
                        fontVariantNumeric: 'tabular-nums',
                      } as any),
                    ]}
                    value={textoSaldoMostrar}
                    onChangeText={manejarCambioSaldo}
                    onFocus={manejarFocoSaldo}
                    onBlur={manejarBlurSaldo}
                    placeholder="0.00"
                    placeholderTextColor={colorTextoSecundario}
                    keyboardType="decimal-pad"
                    inputMode="decimal"
                    accessibilityLabel="Saldo de Apertura en Soles"
                  />
                </View>

                {errorSaldo ? (
                  <Text style={[styles.textoErrorCampo, { color: colorError }]}>
                    {errorSaldo}
                  </Text>
                ) : (
                  <Text style={[styles.textoAyudaCampo, { color: colorTextoSecundario }]}>
                    Efectivo con el que inicia el turno
                  </Text>
                )}
              </View>

              {/* CAMPO 3 · OBSERVACIONES */}
              <View style={styles.grupoCampoApertura}>
                <Text style={[styles.etiquetaCampoApertura, { color: colorTextoPrimario }]}>
                  Observaciones
                </Text>
                <TextInput
                  style={[
                    styles.areaTextoObservaciones,
                    {
                      borderColor: focoObs
                        ? colorBotonPrimarioFondo
                        : hoverObs
                        ? colorBordeFuerte
                        : colorBorde,
                      backgroundColor: colorFondoTarjeta,
                      color: colorTextoPrimario,
                    },
                    Platform.OS === 'web' && focoObs && ({
                      boxShadow: `0 0 0 3px ${colorBotonPrimarioFondo}33`,
                    } as any),
                    Platform.OS === 'web' && ({
                      resize: 'none',
                      transition: 'border-color 140ms ease, box-shadow 140ms ease',
                    } as any),
                  ]}
                  value={obsApertura}
                  onChangeText={setObsApertura}
                  onFocus={() => setFocoObs(true)}
                  onBlur={() => setFocoObs(false)}
                  {...(Platform.OS === 'web' ? {
                    onMouseEnter: () => setHoverObs(true),
                    onMouseLeave: () => setHoverObs(false),
                  } : {})}
                  placeholder="Detalles sobre el turno o caja inicial..."
                  placeholderTextColor={colorTextoSecundario}
                  multiline
                  numberOfLines={3}
                  textAlignVertical="top"
                  accessibilityLabel="Observaciones de apertura de caja"
                />
              </View>
            </View>

            {/* 3. PIE FIJO */}
            <View
              style={[
                styles.pieModalApertura,
                {
                  borderTopColor: colorBorde,
                  backgroundColor: colorFondoTarjeta,
                },
                compactModalApertura
                  ? styles.pieModalAperturaMovil
                  : styles.pieModalAperturaEscritorio,
              ]}
            >
              <TouchableOpacity
                style={[
                  styles.botonModalSecundario,
                  {
                    height: compactModalApertura ? 44 : 36,
                    borderColor: colorBorde,
                    backgroundColor: hoverCancelar ? colorFondoSuperficieSecundaria : 'transparent',
                  },
                  compactModalApertura && styles.botonModalMovil,
                  Platform.OS === 'web' && ({
                    transition: 'background-color 140ms ease, border-color 140ms ease',
                  } as any),
                ]}
                onPress={() => setModalAperturaVisible(false)}
                disabled={saving}
                {...(Platform.OS === 'web' ? {
                  onMouseEnter: () => setHoverCancelar(true),
                  onMouseLeave: () => setHoverCancelar(false),
                } : {})}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityLabel="Cancelar apertura"
              >
                <DoorOpen size={16} color={colorTextoPrimario} />
                <Text style={[styles.textoBotonModalSecundario, { color: colorTextoPrimario }]}>
                  Cancelar
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.botonModalPrimario,
                  {
                    height: compactModalApertura ? 44 : 36,
                    backgroundColor: colorBotonPrimarioFondo,
                    opacity: saving ? 0.7 : hoverAbrir ? 0.92 : 1,
                  },
                  compactModalApertura && styles.botonModalMovil,
                  Platform.OS === 'web' && ({
                    transition: 'opacity 140ms ease, background-color 140ms ease',
                  } as any),
                ]}
                onPress={pedirConfirmacionApertura}
                disabled={saving}
                {...(Platform.OS === 'web' ? {
                  onMouseEnter: () => setHoverAbrir(true),
                  onMouseLeave: () => setHoverAbrir(false),
                } : {})}
                activeOpacity={0.85}
                accessibilityRole="button"
                accessibilityLabel="Abrir Caja"
              >
                {saving ? (
                  <ActivityIndicator size="small" color={colorBotonPrimarioTexto} />
                ) : (
                  <Text style={[styles.textoBotonModalPrimario, { color: colorBotonPrimarioTexto }]}>
                    Abrir Caja
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </AppModal>

      <AppModal legacyContent
        visible={modalCierreVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setModalCierreVisible(false)}
      >
        <KeyboardAvoidingView style={styles.modalOverlay} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <View
            nativeID="print-caja-cierre"
            style={[styles.modalCard, { maxHeight: Math.max(160, windowHeight - 24) }, styles.cierreModalWidth]}
          >

            <View style={styles.cierreHeader}>
              <Text style={styles.cierreHeaderTitle}>CIERRE DE CAJA INTERNA</Text>
              <TouchableOpacity
                testID="print-hide-caja-cierre-close"
                onPress={() => setModalCierreVisible(false)}
              >
                <X size={20} color="#52615B" />
              </TouchableOpacity>
            </View>

            {cierreError && (
              <View style={styles.errorBanner}>
                <AlertTriangle size={16} color="#9B504B" />
                <Text style={styles.errorBannerText}>{cierreError}</Text>
              </View>
            )}

            <ScrollView style={styles.modalScroll} contentContainerStyle={styles.cierreBody} keyboardShouldPersistTaps="handled">

              <View style={styles.cierreMetricsRow}>
                <View style={[styles.cierreMetricBox, compactModal && styles.cierreMetricBoxCompact]}>
                  <Text style={styles.cierreMetricBoxLabel}>Saldo apertura</Text>
                  <Text style={styles.cierreMetricBoxValue}>{numSaldoApertura.toFixed(2)}</Text>
                </View>

                <View style={[styles.cierreMetricBox, compactModal && styles.cierreMetricBoxCompact]}>
                  <Text style={styles.cierreMetricBoxLabel}>Entradas contado</Text>
                  <TextInput
                    style={styles.cierreMetricInput}
                    value={entradasContado}
                    onChangeText={setEntradasContado}
                    keyboardType="numeric"
                  />
                </View>

                <View style={[styles.cierreMetricBox, compactModal && styles.cierreMetricBoxCompact]}>
                  <Text style={styles.cierreMetricBoxLabel}>Salidas contado</Text>
                  <TextInput
                    style={styles.cierreMetricInput}
                    value={salidasContado}
                    onChangeText={setSalidasContado}
                    keyboardType="numeric"
                  />
                </View>

                <View style={[styles.cierreMetricBox, compactModal && styles.cierreMetricBoxCompact]}>
                  <Text style={styles.cierreMetricBoxLabel}>Saldo cierre</Text>
                  <Text style={[styles.cierreMetricBoxValue, { color: '#334155' }]}>
                    {numSaldoCierre.toFixed(2)}
                  </Text>
                </View>

                <View style={[styles.cierreMetricBox, compactModal && styles.cierreMetricBoxCompact]}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text style={styles.cierreMetricBoxLabel}>Arqueo</Text>
                    <TouchableOpacity onPress={() => abrirDesglose('cierre')} hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}>
                      <Coins size={13} color="#0D9488" />
                    </TouchableOpacity>
                  </View>
                  <TextInput
                    style={[styles.cierreMetricInput, { borderColor: '#334155', borderWidth: 1.5 }]}
                    value={arqueoInput}
                    onChangeText={setArqueoInput}
                    keyboardType="numeric"
                  />
                </View>

                <View style={[styles.cierreMetricBox, compactModal && styles.cierreMetricBoxCompact]}>
                  <Text style={styles.cierreMetricBoxLabel}>Descuadre</Text>
                  <Text
                    style={[
                      styles.cierreMetricBoxValue,
                      {
                        color:
                          numDescuadre === 0
                            ? '#527564'
                            : numDescuadre < 0
                              ? '#9B504B'
                              : '#475569',
                      },
                    ]}
                  >
                    {numDescuadre.toFixed(2)}
                  </Text>
                </View>
              </View>

              <ScrollView horizontal nestedScrollEnabled style={styles.cierreTableScroll}>
                <View style={[styles.cierreTableContainer, { width: Math.max(440, Math.min(windowWidth - 56, 626)) }]}>
                  <View style={styles.cierreTableHeader}>
                    <Text style={[styles.cierreTh, { flex: 1.5 }]}></Text>
                    <Text style={[styles.cierreTh, { flex: 1.2, textAlign: 'right' }]}>Contado</Text>
                    <Text style={[styles.cierreTh, { flex: 1.2, textAlign: 'right' }]}>Resto</Text>
                    <Text style={[styles.cierreTh, { flex: 1.2, textAlign: 'right' }]}>Total</Text>
                  </View>

                  <View style={styles.cierreTableRow}>
                    <Text style={[styles.cierreTdBold, { flex: 1.5 }]}>Entradas</Text>
                    <Text style={[styles.cierreTd, { flex: 1.2, textAlign: 'right' }]}>
                      {numEntradasContado.toFixed(2)}
                    </Text>
                    <TextInput
                      style={[styles.cierreInlineInput, { flex: 1.2 }]}
                      value={entradasResto}
                      onChangeText={setEntradasResto}
                      keyboardType="numeric"
                    />
                    <Text style={[styles.cierreTdBold, { flex: 1.2, textAlign: 'right' }]}>
                      {totalEntradas.toFixed(2)}
                    </Text>
                  </View>

                  <View style={styles.cierreTableRow}>
                    <Text style={[styles.cierreTdBold, { flex: 1.5 }]}>Salidas</Text>
                    <Text style={[styles.cierreTd, { flex: 1.2, textAlign: 'right' }]}>
                      {numSalidasContado.toFixed(2)}
                    </Text>
                    <TextInput
                      style={[styles.cierreInlineInput, { flex: 1.2 }]}
                      value={salidasResto}
                      onChangeText={setSalidasResto}
                      keyboardType="numeric"
                    />
                    <Text style={[styles.cierreTdBold, { flex: 1.2, textAlign: 'right' }]}>
                      {totalSalidas.toFixed(2)}
                    </Text>
                  </View>
                </View>

              </ScrollView>

              <View style={styles.balanceContainer}>
                <Text style={styles.balanceLabel}>Balance</Text>
                <Text style={styles.balanceValue}>S/ {balanceNeto.toFixed(2)}</Text>
              </View>

              <View style={{ marginTop: 14 }}>
                <Text style={styles.inputLabel}>Observaciones de Cierre</Text>
                <TextInput
                  style={[styles.textInput, { height: 50, textAlignVertical: 'top' }]}
                  value={obsCierre}
                  onChangeText={setObsCierre}
                  placeholder="Detalles del arqueo físico o incidencias del turno..."
                  multiline
                />
              </View>
            </ScrollView>

            <View
              nativeID="print-hide-caja-cierre-footer"
              style={[styles.cierreFooter, compactModal && styles.cierreFooterCompact]}
            >
              <TouchableOpacity
                style={[styles.btnMonedero, compactModal && styles.footerButtonCompact]}
                onPress={() => abrirDesglose('cierre')}
              >
                <Coins size={16} color="#52615B" />
                <Text style={[styles.btnCierreActionText, styles.secondaryActionText]}>Desglose Monedas/Billetes</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.btnImprimir, compactModal && styles.footerButtonCompact]}
                onPress={() => handleImprimir('cierre')}
              >
                <Printer size={16} color="#52615B" />
                <Text style={[styles.btnCierreActionText, styles.secondaryActionText]}>Imprimir</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.btnConfirmar, compactModal && styles.footerButtonCompact]}
                onPress={pedirConfirmacionCierre}
                disabled={saving}
              >
                {saving ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <CheckCircle size={16} color="#FFFFFF" />
                    <Text style={styles.btnCierreActionText}>Confirmar</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </AppModal>

      {/* Modal Desglose de Efectivo (TOTAL MONEDAS y TOTAL BILLETES) */}
      <AppModal legacyContent
        visible={modalMonederoVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setModalMonederoVisible(false)}
      >
        <KeyboardAvoidingView style={styles.modalOverlay} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <View style={[styles.modalCardDesglose, { maxHeight: Math.max(200, windowHeight - 32) }]}>
            <View style={styles.modalHeader}>
              <View style={styles.modalHeading}>
                <Coins size={20} color="#0D9488" />
                <View style={{ marginLeft: 8 }}>
                  <Text style={styles.modalTitle}>
                    {modoDesglose === 'apertura'
                      ? 'Desglose de Efectivo · Apertura de Caja'
                      : modoDesglose === 'ver'
                      ? tituloVerDesglose || 'Conteo Físico Registrado'
                      : 'Desglose de Efectivo · Cierre y Arqueo'}
                  </Text>
                  <Text style={styles.desgloseSubtitulo}>
                    {modoDesglose === 'ver'
                      ? 'Denominaciones registradas en base de datos'
                      : 'Ingrese la cantidad física contada por cada denominación'}
                  </Text>
                </View>
              </View>
              <TouchableOpacity
                onPress={() => setModalMonederoVisible(false)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <X size={20} color="#64748B" />
              </TouchableOpacity>
            </View>

            <ScrollView
              style={styles.modalScroll}
              contentContainerStyle={styles.desgloseScrollBody}
              keyboardShouldPersistTaps="handled"
            >
              <View
                style={[
                  styles.desgloseTablasWrapper,
                  !isMobile ? styles.desgloseTablasFila : styles.desgloseTablasColumna,
                ]}
              >
                {/* TABLA 1: TOTAL MONEDAS */}
                <View style={styles.desgloseTablaBloque}>
                  <Text style={styles.desgloseTablaTitulo}>TOTAL MONEDAS</Text>
                  <View style={styles.tablaExcelContenedor}>
                    <View style={styles.tablaExcelHeader}>
                      <Text style={[styles.tablaExcelTh, styles.colDenominacion]}>Denominación</Text>
                      <Text style={[styles.tablaExcelTh, styles.colCantidad]}>Cantidad</Text>
                      <Text style={[styles.tablaExcelTh, styles.colTotal]}>Total</Text>
                    </View>

                    {monedasItems.map((item, index) => {
                      const totalFila = item.denominacion * item.cantidad;
                      const esUltima = index === monedasItems.length - 1;
                      return (
                        <View
                          key={item.denominacion}
                          style={[
                            styles.tablaExcelFila,
                            esUltima && styles.tablaExcelFilaSinBordeInferior,
                            index % 2 === 1 && styles.tablaExcelFilaCebra,
                          ]}
                        >
                          <View style={[styles.tablaExcelTd, styles.colDenominacion]}>
                            <Text style={styles.textoDenominacion}>{item.denominacion.toFixed(2)}</Text>
                          </View>

                          <View style={[styles.tablaExcelTd, styles.colCantidad]}>
                            {modoDesglose === 'ver' ? (
                              <Text style={styles.textoCantidadVer}>
                                {item.cantidad > 0 ? item.cantidad : '-'}
                              </Text>
                            ) : (
                              <View style={styles.counterInline}>
                                <TouchableOpacity
                                  style={styles.counterMiniBtn}
                                  onPress={() => updateDesgloseCantidad(item.denominacion, item.cantidad - 1)}
                                >
                                  <Text style={styles.counterMiniBtnText}>-</Text>
                                </TouchableOpacity>
                                <TextInput
                                  style={styles.counterInlineInput}
                                  value={item.cantidad > 0 ? item.cantidad.toString() : ''}
                                  placeholder="0"
                                  placeholderTextColor="#94A3B8"
                                  keyboardType="numeric"
                                  onChangeText={(val) => {
                                    const num = parseInt(val.replace(/\D/g, ''), 10);
                                    updateDesgloseCantidad(item.denominacion, isNaN(num) ? 0 : num);
                                  }}
                                />
                                <TouchableOpacity
                                  style={styles.counterMiniBtn}
                                  onPress={() => updateDesgloseCantidad(item.denominacion, item.cantidad + 1)}
                                >
                                  <Text style={styles.counterMiniBtnText}>+</Text>
                                </TouchableOpacity>
                              </View>
                            )}
                          </View>

                          <View style={[styles.tablaExcelTd, styles.colTotal]}>
                            <Text style={totalFila > 0 ? styles.textoTotalFila : styles.textoDash}>
                              {totalFila > 0 ? totalFila.toFixed(2) : '-'}
                            </Text>
                          </View>
                        </View>
                      );
                    })}

                    <View style={styles.tablaExcelFooter}>
                      <Text style={[styles.tablaExcelFooterLabel, styles.colDenominacion, { flex: 2 }]}>
                        Total Monedas
                      </Text>
                      <Text style={[styles.tablaExcelFooterVal, styles.colTotal]}>
                        {totalMonedas > 0 ? `S/ ${totalMonedas.toFixed(2)}` : '-'}
                      </Text>
                    </View>
                  </View>
                </View>

                {/* TABLA 2: TOTAL BILLETES */}
                <View style={styles.desgloseTablaBloque}>
                  <Text style={styles.desgloseTablaTitulo}>TOTAL BILLETES</Text>
                  <View style={styles.tablaExcelContenedor}>
                    <View style={styles.tablaExcelHeader}>
                      <Text style={[styles.tablaExcelTh, styles.colDenominacion]}>Denominación</Text>
                      <Text style={[styles.tablaExcelTh, styles.colCantidad]}>Cantidad</Text>
                      <Text style={[styles.tablaExcelTh, styles.colTotal]}>Total</Text>
                    </View>

                    {billetesItems.map((item, index) => {
                      const totalFila = item.denominacion * item.cantidad;
                      const esUltima = index === billetesItems.length - 1;
                      return (
                        <View
                          key={item.denominacion}
                          style={[
                            styles.tablaExcelFila,
                            esUltima && styles.tablaExcelFilaSinBordeInferior,
                            index % 2 === 1 && styles.tablaExcelFilaCebra,
                          ]}
                        >
                          <View style={[styles.tablaExcelTd, styles.colDenominacion]}>
                            <Text style={styles.textoDenominacion}>{item.denominacion.toFixed(2)}</Text>
                          </View>

                          <View style={[styles.tablaExcelTd, styles.colCantidad]}>
                            {modoDesglose === 'ver' ? (
                              <Text style={styles.textoCantidadVer}>
                                {item.cantidad > 0 ? item.cantidad : '-'}
                              </Text>
                            ) : (
                              <View style={styles.counterInline}>
                                <TouchableOpacity
                                  style={styles.counterMiniBtn}
                                  onPress={() => updateDesgloseCantidad(item.denominacion, item.cantidad - 1)}
                                >
                                  <Text style={styles.counterMiniBtnText}>-</Text>
                                </TouchableOpacity>
                                <TextInput
                                  style={styles.counterInlineInput}
                                  value={item.cantidad > 0 ? item.cantidad.toString() : ''}
                                  placeholder="0"
                                  placeholderTextColor="#94A3B8"
                                  keyboardType="numeric"
                                  onChangeText={(val) => {
                                    const num = parseInt(val.replace(/\D/g, ''), 10);
                                    updateDesgloseCantidad(item.denominacion, isNaN(num) ? 0 : num);
                                  }}
                                />
                                <TouchableOpacity
                                  style={styles.counterMiniBtn}
                                  onPress={() => updateDesgloseCantidad(item.denominacion, item.cantidad + 1)}
                                >
                                  <Text style={styles.counterMiniBtnText}>+</Text>
                                </TouchableOpacity>
                              </View>
                            )}
                          </View>

                          <View style={[styles.tablaExcelTd, styles.colTotal]}>
                            <Text style={totalFila > 0 ? styles.textoTotalFila : styles.textoDash}>
                              {totalFila > 0 ? totalFila.toFixed(2) : '-'}
                            </Text>
                          </View>
                        </View>
                      );
                    })}

                    <View style={styles.tablaExcelFooter}>
                      <Text style={[styles.tablaExcelFooterLabel, styles.colDenominacion, { flex: 2 }]}>
                        Total Billetes
                      </Text>
                      <Text style={[styles.tablaExcelFooterVal, styles.colTotal]}>
                        {totalBilletes > 0 ? `S/ ${totalBilletes.toFixed(2)}` : '-'}
                      </Text>
                    </View>
                  </View>
                </View>
              </View>

              {/* Tarjeta de TOTAL GENERAL (CONTADO) */}
              <View style={styles.resumenGeneralCard}>
                <View style={styles.resumenGeneralPrincipal}>
                  <Text style={styles.resumenGeneralLabel}>TOTAL GENERAL (CONTADO):</Text>
                  <Text style={styles.resumenGeneralMonto}>S/ {totalGeneralDesglose.toFixed(2)}</Text>
                </View>
                <View style={styles.resumenPillsFila}>
                  <View style={styles.resumenPill}>
                    <Text style={styles.resumenPillText}>
                      Monedas: <Text style={{ fontWeight: '700' }}>S/ {totalMonedas.toFixed(2)}</Text>
                    </Text>
                  </View>
                  <View style={styles.resumenPill}>
                    <Text style={styles.resumenPillText}>
                      Billetes: <Text style={{ fontWeight: '700' }}>S/ {totalBilletes.toFixed(2)}</Text>
                    </Text>
                  </View>
                </View>
              </View>
            </ScrollView>

            <View style={styles.modalFooterDesglose}>
              {modoDesglose !== 'ver' && (
                <TouchableOpacity
                  style={styles.btnDesgloseLimpiar}
                  onPress={limpiarDesglose}
                  activeOpacity={0.7}
                >
                  <RefreshCw size={14} color="#64748B" />
                  <Text style={styles.btnDesgloseLimpiarText}>Limpiar</Text>
                </TouchableOpacity>
              )}

              <View style={{ flex: 1 }} />

              <TouchableOpacity
                style={styles.btnModalCancel}
                onPress={() => setModalMonederoVisible(false)}
                activeOpacity={0.7}
              >
                <Text style={styles.btnModalCancelText}>
                  {modoDesglose === 'ver' ? 'Cerrar' : 'Cancelar'}
                </Text>
              </TouchableOpacity>

              {modoDesglose !== 'ver' && (
                <TouchableOpacity
                  style={styles.btnModalSubmit}
                  onPress={aplicarDesglose}
                  activeOpacity={0.85}
                >
                  <Check size={16} color="#FFFFFF" />
                  <Text style={styles.btnModalSubmitText}>
                    {modoDesglose === 'apertura'
                      ? 'Aplicar a Saldo de Apertura'
                      : 'Aplicar al Arqueo Físico'}
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        </KeyboardAvoidingView>
      </AppModal>

      {/* Modal Consulta Integral de Caja */}
      <AppModal legacyContent
        visible={modalConsultaVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setModalConsultaVisible(false)}
      >
        <KeyboardAvoidingView style={styles.modalOverlay} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <View
            nativeID="print-caja-consulta"
            style={[styles.modalCardConsulta, { maxHeight: Math.max(240, windowHeight - 32) }]}
          >
            <View style={styles.modalHeader}>
              <View style={styles.modalHeading}>
                <History size={20} color="#0D9488" />
                <View style={{ marginLeft: 8 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Text style={styles.modalTitle}>
                      Consulta de Caja · Turno #{cajaConsultada?.id}
                    </Text>
                    <View
                      style={[
                        styles.cjBadge,
                        {
                          backgroundColor:
                            cajaConsultada?.estado === 'Abierta' ? '#DCFCE7' : '#F1F5F9',
                          borderColor:
                            cajaConsultada?.estado === 'Abierta' ? '#86EFAC' : '#CBD5E1',
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.cjBadgeTexto,
                          {
                            color:
                              cajaConsultada?.estado === 'Abierta' ? '#166534' : '#475569',
                          },
                        ]}
                      >
                        {cajaConsultada?.estado === 'Abierta' ? 'EN OPERACIÓN' : 'CERRADA'}
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.desgloseSubtitulo}>
                    Detalle general, balance financiero y desglose de efectivo por denominaciones
                  </Text>
                </View>
              </View>
              <TouchableOpacity
                testID="print-hide-caja-consulta-close"
                onPress={() => setModalConsultaVisible(false)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <X size={20} color="#64748B" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalScroll} contentContainerStyle={styles.consultaScrollBody}>
              {/* Bloque 1: Resumen de Responsables y Horarios */}
              <View style={styles.consultaBloqueDatos}>
                <View style={styles.consultaColumnaDato}>
                  <Text style={styles.consultaDatoLabel}>APERTURA</Text>
                  <Text style={styles.consultaDatoValor}>
                    {formatearFechaHora(cajaConsultada?.fechaApertura)}
                  </Text>
                  <Text style={styles.consultaDatoSub}>
                    Responsable: {cajaConsultada?.usuarioApertura || 'N/D'}
                  </Text>
                  {Boolean(cajaConsultada?.observacionesApertura) && (
                    <Text style={styles.consultaDatoObs} numberOfLines={2}>
                      Obs: {cajaConsultada?.observacionesApertura}
                    </Text>
                  )}
                </View>

                <View style={styles.consultaSeparadorVertical} />

                <View style={styles.consultaColumnaDato}>
                  <Text style={styles.consultaDatoLabel}>CIERRE</Text>
                  <Text style={styles.consultaDatoValor}>
                    {cajaConsultada?.fechaCierre
                      ? formatearFechaHora(cajaConsultada.fechaCierre)
                      : 'Turno aún abierto en operación'}
                  </Text>
                  <Text style={styles.consultaDatoSub}>
                    Responsable: {cajaConsultada?.usuarioCierre || (cajaConsultada?.estado === 'Abierta' ? 'Caja activa' : 'N/D')}
                  </Text>
                  {Boolean(cajaConsultada?.observacionesCierre) && (
                    <Text style={styles.consultaDatoObs} numberOfLines={2}>
                      Obs: {cajaConsultada?.observacionesCierre}
                    </Text>
                  )}
                </View>
              </View>

              {/* Bloque 2: Tarjetas de Métricas Financieras */}
              <View style={styles.consultaGridMetricas}>
                <View style={styles.consultaMetricaCard}>
                  <Text style={styles.consultaMetricaLabel}>Saldo Inicial</Text>
                  <Text style={styles.consultaMetricaVal}>
                    {formatearSoles(cajaConsultada?.saldoApertura)}
                  </Text>
                </View>

                <View style={styles.consultaMetricaCard}>
                  <Text style={styles.consultaMetricaLabel}>Entradas Contado</Text>
                  <Text style={[styles.consultaMetricaVal, { color: '#059669' }]}>
                    {formatearSoles(cajaConsultada?.entradasContado)}
                  </Text>
                </View>

                <View style={styles.consultaMetricaCard}>
                  <Text style={styles.consultaMetricaLabel}>Salidas Contado</Text>
                  <Text style={[styles.consultaMetricaVal, { color: '#DC2626' }]}>
                    {formatearSoles(cajaConsultada?.salidasContado)}
                  </Text>
                </View>

                <View style={styles.consultaMetricaCard}>
                  <Text style={styles.consultaMetricaLabel}>Saldo Cierre Teórico</Text>
                  <Text style={styles.consultaMetricaVal}>
                    {formatearSoles(cajaConsultada?.saldoCierre)}
                  </Text>
                </View>

                <View style={styles.consultaMetricaCard}>
                  <Text style={styles.consultaMetricaLabel}>Arqueo Físico</Text>
                  <Text style={[styles.consultaMetricaVal, { fontWeight: '700' }]}>
                    {formatearSoles(cajaConsultada?.arqueo)}
                  </Text>
                </View>

                <View style={styles.consultaMetricaCard}>
                  <Text style={styles.consultaMetricaLabel}>Descuadre</Text>
                  <Text
                    style={[
                      styles.consultaMetricaVal,
                      {
                        fontWeight: '700',
                        color:
                          (cajaConsultada?.descuadre || 0) === 0
                            ? '#059669'
                            : (cajaConsultada?.descuadre || 0) < 0
                            ? '#DC2626'
                            : '#2563EB',
                      },
                    ]}
                  >
                    {formatearSoles(cajaConsultada?.descuadre)}
                  </Text>
                </View>
              </View>

              {/* Bloque 3: Selector de Fase de Desglose (Apertura vs Cierre) */}
              <View style={styles.consultaDesgloseHeader}>
                <Text style={styles.consultaSeccionTitulo}>
                  Desglose de Efectivo (Billetes y Monedas)
                </Text>
                <View style={styles.consultaTabsFase}>
                  <TouchableOpacity
                    style={[
                      styles.consultaTabFaseBtn,
                      faseDesgloseConsulta === 'apertura' && styles.consultaTabFaseBtnActivo,
                    ]}
                    onPress={() => setFaseDesgloseConsulta('apertura')}
                  >
                    <Coins size={14} color={faseDesgloseConsulta === 'apertura' ? '#0F766E' : '#64748B'} />
                    <Text
                      style={[
                        styles.consultaTabFaseTexto,
                        faseDesgloseConsulta === 'apertura' && styles.consultaTabFaseTextoActivo,
                      ]}
                    >
                      Desglose Apertura
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.consultaTabFaseBtn,
                      faseDesgloseConsulta === 'cierre' && styles.consultaTabFaseBtnActivo,
                    ]}
                    onPress={() => setFaseDesgloseConsulta('cierre')}
                  >
                    <Coins size={14} color={faseDesgloseConsulta === 'cierre' ? '#0F766E' : '#64748B'} />
                    <Text
                      style={[
                        styles.consultaTabFaseTexto,
                        faseDesgloseConsulta === 'cierre' && styles.consultaTabFaseTextoActivo,
                      ]}
                    >
                      Desglose Cierre / Arqueo
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              {/* Contenedor de las dos tablas (side-by-side en pantallas anchas, vertical en móviles) */}
              <View
                style={[
                  styles.desgloseTablasWrapper,
                  !isMobile ? styles.desgloseTablasFila : styles.desgloseTablasColumna,
                ]}
              >
                {/* TABLA 1: TOTAL MONEDAS */}
                <View style={styles.desgloseTablaBloque}>
                  <Text style={styles.desgloseTablaTitulo}>TOTAL MONEDAS</Text>
                  <View style={styles.tablaExcelContenedor}>
                    <View style={styles.tablaExcelHeader}>
                      <Text style={[styles.tablaExcelTh, styles.colDenominacion]}>Denominación</Text>
                      <Text style={[styles.tablaExcelTh, styles.colCantidad]}>Cantidad</Text>
                      <Text style={[styles.tablaExcelTh, styles.colTotal]}>Total</Text>
                    </View>

                    {monedasConsulta.map((item, index) => {
                      const totalFila = item.denominacion * item.cantidad;
                      const esUltima = index === monedasConsulta.length - 1;
                      return (
                        <View
                          key={item.denominacion}
                          style={[
                            styles.tablaExcelFila,
                            esUltima && styles.tablaExcelFilaSinBordeInferior,
                            index % 2 === 1 && styles.tablaExcelFilaCebra,
                          ]}
                        >
                          <View style={[styles.tablaExcelTd, styles.colDenominacion]}>
                            <Text style={styles.textoDenominacion}>{item.denominacion.toFixed(2)}</Text>
                          </View>
                          <View style={[styles.tablaExcelTd, styles.colCantidad]}>
                            <Text style={styles.textoCantidadVer}>
                              {item.cantidad > 0 ? item.cantidad : '-'}
                            </Text>
                          </View>
                          <View style={[styles.tablaExcelTd, styles.colTotal]}>
                            <Text style={totalFila > 0 ? styles.textoTotalFila : styles.textoDash}>
                              {totalFila > 0 ? totalFila.toFixed(2) : '-'}
                            </Text>
                          </View>
                        </View>
                      );
                    })}

                    <View style={styles.tablaExcelFooter}>
                      <Text style={[styles.tablaExcelFooterLabel, styles.colDenominacion, { flex: 2 }]}>
                        Total Monedas
                      </Text>
                      <Text style={[styles.tablaExcelFooterVal, styles.colTotal]}>
                        {totalMonedasConsulta > 0 ? `S/ ${totalMonedasConsulta.toFixed(2)}` : '-'}
                      </Text>
                    </View>
                  </View>
                </View>

                {/* TABLA 2: TOTAL BILLETES */}
                <View style={styles.desgloseTablaBloque}>
                  <Text style={styles.desgloseTablaTitulo}>TOTAL BILLETES</Text>
                  <View style={styles.tablaExcelContenedor}>
                    <View style={styles.tablaExcelHeader}>
                      <Text style={[styles.tablaExcelTh, styles.colDenominacion]}>Denominación</Text>
                      <Text style={[styles.tablaExcelTh, styles.colCantidad]}>Cantidad</Text>
                      <Text style={[styles.tablaExcelTh, styles.colTotal]}>Total</Text>
                    </View>

                    {billetesConsulta.map((item, index) => {
                      const totalFila = item.denominacion * item.cantidad;
                      const esUltima = index === billetesConsulta.length - 1;
                      return (
                        <View
                          key={item.denominacion}
                          style={[
                            styles.tablaExcelFila,
                            esUltima && styles.tablaExcelFilaSinBordeInferior,
                            index % 2 === 1 && styles.tablaExcelFilaCebra,
                          ]}
                        >
                          <View style={[styles.tablaExcelTd, styles.colDenominacion]}>
                            <Text style={styles.textoDenominacion}>{item.denominacion.toFixed(2)}</Text>
                          </View>
                          <View style={[styles.tablaExcelTd, styles.colCantidad]}>
                            <Text style={styles.textoCantidadVer}>
                              {item.cantidad > 0 ? item.cantidad : '-'}
                            </Text>
                          </View>
                          <View style={[styles.tablaExcelTd, styles.colTotal]}>
                            <Text style={totalFila > 0 ? styles.textoTotalFila : styles.textoDash}>
                              {totalFila > 0 ? totalFila.toFixed(2) : '-'}
                            </Text>
                          </View>
                        </View>
                      );
                    })}

                    <View style={styles.tablaExcelFooter}>
                      <Text style={[styles.tablaExcelFooterLabel, styles.colDenominacion, { flex: 2 }]}>
                        Total Billetes
                      </Text>
                      <Text style={[styles.tablaExcelFooterVal, styles.colTotal]}>
                        {totalBilletesConsulta > 0 ? `S/ ${totalBilletesConsulta.toFixed(2)}` : '-'}
                      </Text>
                    </View>
                  </View>
                </View>
              </View>

              {/* Resumen General Contado de la Consulta */}
              <View style={styles.resumenGeneralCard}>
                <View style={styles.resumenGeneralPrincipal}>
                  <Text style={styles.resumenGeneralLabel}>
                    TOTAL CONTADO ({faseDesgloseConsulta.toUpperCase()}):
                  </Text>
                  <Text style={styles.resumenGeneralMonto}>
                    S/ {totalGeneralConsulta.toFixed(2)}
                  </Text>
                </View>
                <View style={styles.resumenPillsFila}>
                  <View style={styles.resumenPill}>
                    <Text style={styles.resumenPillText}>
                      Monedas: <Text style={{ fontWeight: '700' }}>S/ {totalMonedasConsulta.toFixed(2)}</Text>
                    </Text>
                  </View>
                  <View style={styles.resumenPill}>
                    <Text style={styles.resumenPillText}>
                      Billetes: <Text style={{ fontWeight: '700' }}>S/ {totalBilletesConsulta.toFixed(2)}</Text>
                    </Text>
                  </View>
                </View>
              </View>
            </ScrollView>

            <View nativeID="print-hide-caja-consulta-footer" style={styles.modalFooterDesglose}>
              <TouchableOpacity
                style={styles.btnImprimir}
                onPress={() => handleImprimir('consulta')}
                activeOpacity={0.7}
              >
                <Printer size={16} color="#52615B" />
                <Text style={[styles.btnCierreActionText, styles.secondaryActionText]}>
                  Imprimir Comprobante
                </Text>
              </TouchableOpacity>

              <View style={{ flex: 1 }} />

              <TouchableOpacity
                style={styles.btnModalCancel}
                onPress={() => setModalConsultaVisible(false)}
                activeOpacity={0.7}
              >
                <Text style={styles.btnModalCancelText}>Cerrar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </AppModal>

      <AppModal legacyContent
        visible={modalConfirmacionVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setModalConfirmacionVisible(false)}
      >
        <KeyboardAvoidingView style={styles.modalOverlay} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <View style={[styles.modalCard, { maxHeight: Math.max(160, windowHeight - 24) }, { maxWidth: 460 }]}>
            <View style={styles.modalHeader}>
              <View style={styles.modalHeading}>
                {tipoOperacionConfirmar === 'apertura' ? (
                  <Unlock size={20} color="#334155" />
                ) : (
                  <Lock size={20} color="#874B47" />
                )}
                <Text style={styles.modalTitle}>
                  {tipoOperacionConfirmar === 'apertura'
                    ? 'Confirmar Apertura de Caja'
                    : 'Confirmar Cierre de Caja'}
                </Text>
              </View>
              <TouchableOpacity onPress={() => setModalConfirmacionVisible(false)}>
                <X size={18} color="#64748B" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalScroll} contentContainerStyle={styles.modalBody} keyboardShouldPersistTaps="handled">
              <Text style={{ fontSize: 15, fontWeight: '600', color: '#17201D', marginBottom: 6 }}>
                {tipoOperacionConfirmar === 'apertura'
                  ? '¿Desea continuar con la apertura de un nuevo turno de caja?'
                  : '¿Desea continuar con el cierre definitivo del turno de caja?'}
              </Text>

              <Text style={{ fontSize: 13, color: '#52615B', marginBottom: 16 }}>
                {tipoOperacionConfirmar === 'apertura'
                  ? 'Al confirmar, el sistema iniciará las operaciones del turno permitiendo cobranzas y egresos.'
                  : 'Al confirmar, los libros de ingresos, egresos y arqueo quedarán cerrados y guardados en la base de datos.'}
              </Text>

              <View
                style={{
                  backgroundColor: '#F8FAF9',
                  borderRadius: 8,
                  borderWidth: 1,
                  borderColor: '#E5EAE7',
                  padding: 12,
                  gap: 8,
                  marginBottom: 10,
                }}
              >
                {tipoOperacionConfirmar === 'apertura' ? (
                  <>
                    <View style={styles.summaryRow}>
                      <Text style={{ fontSize: 13, color: '#52615B' }}>Responsable:</Text>
                      <Text style={{ fontSize: 13, fontWeight: '600', color: '#17201D' }}>
                        {usuarioApertura.trim() || 'Elvis del Aguila'}
                      </Text>
                    </View>
                    <View style={styles.summaryRow}>
                      <Text style={{ fontSize: 13, color: '#52615B' }}>Saldo Inicial:</Text>
                      <Text style={{ fontSize: 14, fontWeight: '600', color: '#334155' }}>
                        S/ {parseFloat(saldoAperturaInput || '0').toFixed(2)}
                      </Text>
                    </View>
                  </>
                ) : (
                  <>
                    <View style={styles.summaryRow}>
                      <Text style={{ fontSize: 13, color: '#52615B' }}>Turno a Cerrar:</Text>
                      <Text style={{ fontSize: 13, fontWeight: '600', color: '#17201D' }}>
                        Turno #{cajaActiva?.id}
                      </Text>
                    </View>
                    <View style={styles.summaryRow}>
                      <Text style={{ fontSize: 13, color: '#52615B' }}>Saldo Cierre Teórico:</Text>
                      <Text style={{ fontSize: 13, fontWeight: '600', color: '#334155' }}>
                        S/ {numSaldoCierre.toFixed(2)}
                      </Text>
                    </View>
                    <View style={styles.summaryRow}>
                      <Text style={{ fontSize: 13, color: '#52615B' }}>Arqueo Contado (Físico):</Text>
                      <Text style={{ fontSize: 13, fontWeight: '600', color: '#0F172A' }}>
                        S/ {numArqueo.toFixed(2)}
                      </Text>
                    </View>
                    <View style={styles.summaryRow}>
                      <Text style={{ fontSize: 13, color: '#52615B' }}>Descuadre:</Text>
                      <Text
                        style={{
                          fontSize: 13,
                          fontWeight: '600',
                          color: numDescuadre === 0 ? '#527564' : numDescuadre < 0 ? '#9B504B' : '#475569',
                        }}
                      >
                        S/ {numDescuadre.toFixed(2)}
                      </Text>
                    </View>
                  </>
                )}
              </View>
            </ScrollView>

            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={[
                  styles.btnModalSubmit,
                  { backgroundColor: tipoOperacionConfirmar === 'apertura' ? '#334155' : '#874B47' },
                ]}
                onPress={ejecutarAccionConfirmada}
              >
                <CheckCircle size={16} color="#FFFFFF" />
                <Text style={styles.btnModalSubmitText}>Sí, Continuar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.btnModalCancel}
                onPress={() => setModalConfirmacionVisible(false)}
              >
                <X size={16} color="#52615B" />
                <Text style={styles.btnModalCancelText}>Cancelar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </AppModal>

      <AppModal legacyContent
        visible={modalProgresoVisible}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (progresoError) setModalProgresoVisible(false);
        }}
      >
        <KeyboardAvoidingView style={styles.modalOverlay} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <View style={[styles.modalCard, { maxHeight: Math.max(160, windowHeight - 24) }, { maxWidth: 440 }]}>
            <ScrollView style={styles.modalScroll} contentContainerStyle={styles.modalBody}>
              <View style={{ alignItems: 'center', marginBottom: 16 }}>
                {progresoCompletado ? (
                  <View
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: 8,
                      backgroundColor: '#F1F5F2',
                      justifyContent: 'center',
                      alignItems: 'center',
                      marginBottom: 10,
                    }}
                  >
                    <CheckCircle size={22} color="#527564" />
                  </View>
                ) : progresoError ? (
                  <View
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: 8,
                      backgroundColor: '#F8F1F0',
                      justifyContent: 'center',
                      alignItems: 'center',
                      marginBottom: 10,
                    }}
                  >
                    <AlertTriangle size={22} color="#9B504B" />
                  </View>
                ) : (
                  <View
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: 8,
                      backgroundColor: '#F1F3F5',
                      justifyContent: 'center',
                      alignItems: 'center',
                      marginBottom: 10,
                    }}
                  >
                    <ActivityIndicator size="small" color="#334155" />
                  </View>
                )}

                <Text style={{ fontSize: 16, fontWeight: '600', color: '#17201D', textAlign: 'center' }}>
                  {progresoCompletado
                    ? '¡Operación Exitosa!'
                    : progresoError
                      ? 'Error en el Proceso'
                      : tipoOperacionConfirmar === 'apertura'
                        ? 'Procesando Apertura de Caja...'
                        : 'Procesando Cierre de Caja...'}
                </Text>
                <Text
                  style={{
                    fontSize: 13,
                    color: progresoError ? '#9B504B' : '#52615B',
                    textAlign: 'center',
                    marginTop: 4,
                  }}
                >
                  {progresoError || progresoMensaje}
                </Text>
              </View>

              <View style={{ marginBottom: 16 }}>
                <View
                  style={{
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    marginBottom: 6,
                  }}
                >
                  <Text style={{ fontSize: 12, fontWeight: '600', color: '#64748B' }}>
                    {progresoCompletado ? 'Completado' : 'Progreso de la operación'}
                  </Text>
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: '600',
                      color: progresoError ? '#9B504B' : '#334155',
                    }}
                  >
                    {progresoVal}%
                  </Text>
                </View>

                <View
                  style={{
                    height: 4,
                    backgroundColor: '#E2E8F0',
                    borderRadius: 5,
                    overflow: 'hidden',
                  }}
                >
                  <View
                    style={{
                      height: '100%',
                      width: `${progresoVal}%`,
                      backgroundColor: progresoError
                        ? '#9B504B'
                        : progresoCompletado
                          ? '#527564'
                          : '#334155',
                      borderRadius: 5,
                    }}
                  />
                </View>
              </View>

              {progresoError && (
                <TouchableOpacity
                  style={[styles.btnModalCancel, { alignSelf: 'center', minWidth: 120 }]}
                  onPress={() => setModalProgresoVisible(false)}
                >
                  <Text style={styles.btnModalCancelText}>Cerrar</Text>
                </TouchableOpacity>
              )}
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </AppModal>
    </View>
  );
};

export default CajaScreen;

// Estilos
const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  pageContent: { width: '100%', alignSelf: 'center' },
  pageContentCompact: { width: '100%' },

  cjEstadoCard: { borderWidth: 1, borderRadius: 14, padding: 20, marginBottom: 28 },
  cjEstadoCardCompact: { padding: 16, marginBottom: 20 },
  cjEstadoFila: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 16 },
  cjEstadoIcono: { width: 48, height: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  cjEstadoTextos: { flexGrow: 1, flexShrink: 1, flexBasis: 220, minWidth: 0 },
  cjEstadoTituloFila: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10 },
  cjEstadoTitulo: { fontSize: 20, lineHeight: 28, fontWeight: '600' },
  cjEstadoSub: { fontSize: 13, lineHeight: 18, marginTop: 4 },
  cjBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, borderWidth: 1 },
  cjBadgeTexto: { fontSize: 11, fontWeight: '600', letterSpacing: 0.6 },
  cjAcciones: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  cjAccionesCompact: { width: '100%' },
  cjBtnIcono: { width: 44, height: 44, borderRadius: 10, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  cjBtnPrimario: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 22,
    borderRadius: 10,
  },
  cjBtnPrimarioCompact: { flex: 1 },
  cjBtnPrimarioTexto: { fontSize: 14, fontWeight: '600' },

  cjMetricas: { flexDirection: 'row', flexWrap: 'wrap', gap: 18, marginTop: 18, paddingTop: 18, borderTopWidth: 1 },
  cjMetrica: { flexGrow: 1, flexBasis: 150, minWidth: 0 },
  cjMetricaEtiqueta: { fontSize: 11.5, fontWeight: '600' },
  cjMetricaValor: { fontSize: 15, fontWeight: '600', marginTop: 3, fontVariant: ['tabular-nums'] },

  cjHistorialEncabezado: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 12,
  },
  cjHistorialTituloFila: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cjHistorialTitulo: { fontSize: 15, fontWeight: '600' },
  cjHistorialConteo: { fontSize: 12.5, fontVariant: ['tabular-nums'] },

  cjTablaCaja: { borderWidth: 1, borderRadius: 14, overflow: 'hidden' },
  cjTablaEncabezado: { flexDirection: 'row', alignItems: 'center', height: 44, paddingHorizontal: 16, borderBottomWidth: 1 },
  cjTablaTh: { fontSize: 11.5, fontWeight: '600', letterSpacing: 0.5 },
  cjTablaFila: { flexDirection: 'row', alignItems: 'center', height: 52, paddingHorizontal: 16 },
  cjTablaTd: { fontSize: 13, paddingRight: 8, fontVariant: ['tabular-nums'] },
  cjTablaVacia: { padding: 32, alignItems: 'center', borderRadius: 12, borderWidth: 1, borderStyle: 'dashed' },

  loadingBox: {
    padding: 20,
    alignItems: 'center',
    gap: 8,
  },
  loadingText: {
    fontSize: 13,
    color: '#52615B',
  },

  modalScroll: { flexGrow: 0, flexShrink: 1 },
  modalHeading: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1, paddingRight: 8 },
  summaryRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8 },
  cierreMetricBoxCompact: { width: '48%' },
  cierreTableScroll: { flexGrow: 0, marginBottom: 4 },
  cierreFooterCompact: { flexDirection: 'column', alignItems: 'stretch' },
  footerButtonCompact: { flex: 0, width: '100%' },
  secondaryActionText: { color: '#52615B' },

  monederoDenomCell: { flexGrow: 1, flexBasis: 100 },
  monederoSubtotalCell: { flexGrow: 1, flexBasis: 72, alignItems: 'flex-end' },


  modalOverlay: {
    flex: 1, backgroundColor: Colors.overlay, justifyContent: 'center', alignItems: 'center', padding: 12,
  },
  modalCard: {
    flexShrink: 1,
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#E5EAE7',
  },
  cierreModalWidth: {
    maxWidth: 680,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E5EAE7',
  },
  modalTitle: {
    fontSize: 15, lineHeight: 21, fontWeight: '600', color: '#17201D', flexShrink: 1,
  },
  modalBody: {
    padding: 16,
  },
  formGroup: {
    marginBottom: 14,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#52615B',
    marginBottom: 6,
  },
  textInput: {
    minHeight: 44,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5EAE7',
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 13,
    color: '#17201D',
  },
  modalFooter: {
    flexWrap: 'wrap',
    flexDirection: 'row',
    justifyContent: 'flex-start',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: '#E5EAE7',
    backgroundColor: '#FFFFFF',
  },
  btnModalCancel: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 6,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5EAE7',
  },
  btnModalCancelText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#52615B',
  },
  btnModalSubmit: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 44,
    paddingVertical: 8,
    paddingHorizontal: 18,
    borderRadius: 6,
    backgroundColor: '#334155',
  },
  btnModalSubmitText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#FFFFFF',
  },

  cierreHeader: {
    backgroundColor: '#F8FAF9',
    paddingVertical: 12,
    paddingHorizontal: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#E5EAE7',
  },
  cierreHeaderTitle: {
    color: '#17201D', fontSize: 15, lineHeight: 21, fontWeight: '600', flexShrink: 1,
  },
  cierreBody: {
    padding: 16,
  },
  cierreMetricsRow: {
    flexDirection: 'row', justifyContent: 'space-between', rowGap: 14, marginBottom: 16, flexWrap: 'wrap',
  },
  cierreMetricBox: {
    width: '31.5%', minWidth: 0, paddingVertical: 4, justifyContent: 'space-between',
  },
  cierreMetricBoxLabel: {
    fontSize: 12, lineHeight: 18, color: '#52615B', marginBottom: 6,
  },
  cierreMetricBoxValue: {
    fontSize: 16, lineHeight: 24, fontWeight: '600', color: '#17201D', fontVariant: ['tabular-nums'], paddingVertical: 8,
  },
  cierreMetricInput: {
    minHeight: 44,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5EAE7',
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 3,
    fontSize: 14,
    fontWeight: '600',
    color: '#17201D',
    textAlign: 'center',
    width: '100%',
  },
  cierreTableContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#E5EAE7',
    overflow: 'hidden',
    marginBottom: 16,
  },
  cierreTableHeader: {
    flexDirection: 'row',
    backgroundColor: '#F8FAF9',
    paddingVertical: 10,
    paddingHorizontal: 16,
  },
  cierreTh: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#52615B',
  },
  cierreTableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderTopWidth: 1,
    borderTopColor: '#E5EAE7',
  },
  cierreTd: {
    fontSize: 13,
    color: '#17201D',
  },
  cierreTdBold: {
    fontSize: 13,
    fontWeight: '600',
    color: '#17201D',
    fontVariant: ['tabular-nums'],
  },
  cierreInlineInput: {
    minHeight: 44,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5EAE7',
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
    fontSize: 13,
    color: '#17201D',
    textAlign: 'right',
    marginHorizontal: 4,
  },
  balanceContainer: {
    flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8, paddingVertical: 12, borderTopWidth: 1, borderTopColor: '#E5EAE7', borderBottomWidth: 1, borderBottomColor: '#E5EAE7',
  },
  balanceLabel: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#3F6150',
  },
  balanceValue: {
    fontSize: 20, fontWeight: '600', color: '#334155', fontVariant: ['tabular-nums'],
  },
  cierreFooter: {
    flexDirection: 'row', flexWrap: 'wrap', padding: 16, gap: 8, borderTopWidth: 1, borderTopColor: '#E5EAE7', backgroundColor: '#FFFFFF',
  },
  btnMonedero: {
    minHeight: 44,
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#F8FAF9',
    borderWidth: 1,
    borderColor: '#E5EAE7',
    paddingVertical: 10,
    borderRadius: 6,
  },
  btnImprimir: {
    minHeight: 44,
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#F8FAF9',
    borderWidth: 1,
    borderColor: '#E5EAE7',
    paddingVertical: 10,
    borderRadius: 6,
  },
  btnConfirmar: {
    minHeight: 44,
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#334155',
    paddingVertical: 10,
    borderRadius: 6,
  },
  btnCierreActionText: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 12.5,
    letterSpacing: 0.3,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 20,
    marginTop: 14,
    padding: 10,
    backgroundColor: '#F8F1F0',
    borderWidth: 1,
    borderColor: '#E6CECB',
    borderRadius: 6,
  },
  errorBannerText: {
    fontSize: 12.5,
    color: '#874B47',
    fontWeight: '600',
    flex: 1,
  },

  modalCardDesglose: {
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    width: '95%',
    maxWidth: 760,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 8,
    overflow: 'hidden',
  },
  desgloseSubtitulo: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  desgloseScrollBody: {
    padding: 16,
    gap: 16,
  },
  desgloseTablasWrapper: {
    gap: 16,
  },
  desgloseTablasFila: {
    flexDirection: 'row',
  },
  desgloseTablasColumna: {
    flexDirection: 'column',
  },
  desgloseTablaBloque: {
    flex: 1,
  },
  desgloseTablaTitulo: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 6,
    letterSpacing: 0.3,
  },
  tablaExcelContenedor: {
    borderWidth: 1.5,
    borderColor: '#1E293B',
    backgroundColor: '#FFFFFF',
  },
  tablaExcelHeader: {
    flexDirection: 'row',
    backgroundColor: '#F8FAFC',
    borderBottomWidth: 1.5,
    borderBottomColor: '#1E293B',
    paddingVertical: 6,
    paddingHorizontal: 8,
  },
  tablaExcelTh: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F172A',
    textAlign: 'center',
  },
  colDenominacion: {
    flex: 1.1,
  },
  colCantidad: {
    flex: 1.4,
  },
  colTotal: {
    flex: 1.2,
  },
  tablaExcelFila: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#1E293B',
    minHeight: 34,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  tablaExcelFilaCebra: {
    backgroundColor: '#FAFCFD',
  },
  tablaExcelFilaSinBordeInferior: {
    borderBottomWidth: 0,
  },
  tablaExcelTd: {
    justifyContent: 'center',
  },
  textoDenominacion: {
    fontSize: 13,
    fontWeight: '600',
    color: '#0F172A',
    textAlign: 'right',
    paddingRight: 10,
    fontVariant: ['tabular-nums'],
  },
  textoCantidadVer: {
    fontSize: 13,
    fontWeight: '600',
    color: '#0F172A',
    textAlign: 'center',
  },
  counterInline: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  counterMiniBtn: {
    width: 24,
    height: 24,
    borderRadius: 3,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  counterMiniBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#334155',
    lineHeight: 16,
  },
  counterInlineInput: {
    width: 44,
    height: 26,
    borderWidth: 1,
    borderColor: '#94A3B8',
    borderRadius: 3,
    backgroundColor: '#FFFFFF',
    textAlign: 'center',
    fontSize: 13,
    fontWeight: '600',
    color: '#0F172A',
    padding: 0,
  },
  textoTotalFila: {
    fontSize: 13,
    fontWeight: '600',
    color: '#0F172A',
    textAlign: 'right',
    paddingRight: 10,
    fontVariant: ['tabular-nums'],
  },
  textoDash: {
    fontSize: 14,
    fontWeight: '500',
    color: '#64748B',
    textAlign: 'right',
    paddingRight: 14,
  },
  tablaExcelFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F1F5F9',
    borderTopWidth: 1.5,
    borderTopColor: '#1E293B',
    paddingVertical: 6,
    paddingHorizontal: 8,
  },
  tablaExcelFooterLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F172A',
  },
  tablaExcelFooterVal: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
    textAlign: 'right',
    paddingRight: 10,
    fontVariant: ['tabular-nums'],
  },
  resumenGeneralCard: {
    backgroundColor: '#F0FDFA',
    borderWidth: 1.5,
    borderColor: '#0D9488',
    borderRadius: 6,
    padding: 12,
    marginTop: 4,
  },
  resumenGeneralPrincipal: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  resumenGeneralLabel: {
    fontSize: 14,
    fontWeight: '800',
    color: '#134E4A',
    letterSpacing: 0.3,
  },
  resumenGeneralMonto: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F766E',
    fontVariant: ['tabular-nums'],
  },
  resumenPillsFila: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 6,
  },
  resumenPill: {
    backgroundColor: '#CCFBF1',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 4,
  },
  resumenPillText: {
    fontSize: 12,
    color: '#115E59',
  },
  modalFooterDesglose: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 14,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
  },
  btnDesgloseLimpiar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
  },
  btnDesgloseLimpiarText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#64748B',
  },
  filaEtiquetaConBoton: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  botonDesgloseApertura: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    backgroundColor: '#F0FDFA',
    borderRadius: 4,
    borderWidth: 1,
    borderColor: '#99F6E4',
  },
  textoBotonDesgloseApertura: {
    fontSize: 12,
    fontWeight: '600',
    color: '#0D9488',
  },
  badgeVerDesglose: {
    padding: 2,
    backgroundColor: '#F0FDFA',
    borderRadius: 3,
    borderWidth: 1,
    borderColor: '#99F6E4',
  },
  cjBtnConsultarActiva: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 6,
    borderWidth: 1.5,
  },
  cjBtnConsultarActivaTexto: {
    fontSize: 13,
    fontWeight: '700',
  },
  cjBtnVerFila: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    backgroundColor: '#F0FDFA',
    borderRadius: 4,
    borderWidth: 1,
    borderColor: '#99F6E4',
  },
  cjBtnVerFilaTexto: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#0D9488',
  },
  modalCardConsulta: {
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    width: '95%',
    maxWidth: 820,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 8,
    overflow: 'hidden',
  },
  consultaScrollBody: {
    padding: 16,
    gap: 14,
  },
  consultaBloqueDatos: {
    flexDirection: 'row',
    backgroundColor: '#F8FAFC',
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 12,
    gap: 12,
  },
  consultaColumnaDato: {
    flex: 1,
  },
  consultaSeparadorVertical: {
    width: 1,
    backgroundColor: '#E2E8F0',
  },
  consultaDatoLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#64748B',
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  consultaDatoValor: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 2,
  },
  consultaDatoSub: {
    fontSize: 12,
    color: '#334155',
  },
  consultaDatoObs: {
    fontSize: 11.5,
    color: '#64748B',
    fontStyle: 'italic',
    marginTop: 2,
  },
  consultaGridMetricas: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  consultaMetricaCard: {
    flexGrow: 1,
    flexBasis: '30%',
    minWidth: 110,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 6,
    padding: 8,
  },
  consultaMetricaLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
    marginBottom: 2,
  },
  consultaMetricaVal: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
    fontVariant: ['tabular-nums'],
  },
  consultaDesgloseHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 4,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    paddingTop: 12,
  },
  consultaSeccionTitulo: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
  },
  consultaTabsFase: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderRadius: 6,
    padding: 2,
    gap: 2,
  },
  consultaTabFaseBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 4,
  },
  consultaTabFaseBtnActivo: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 2,
    elevation: 2,
  },
  consultaTabFaseTexto: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  consultaTabFaseTextoActivo: {
    color: '#0F766E',
    fontWeight: '700',
  },

  // Estilos del modal rediseñado de Apertura de Turno de Caja (Estilo Corporativo / Minimalista)
  modalOverlayApertura: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.50)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 0,
  },
  tarjetaModalApertura: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    position: 'relative',
    zIndex: 10,
  },
  tarjetaModalAperturaEscritorio: {
    maxWidth: 480,
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'visible',
    ...Platform.select({
      web: {
        boxShadow: '0 20px 40px rgba(0, 0, 0, 0.14)',
      } as any,
      default: {
        shadowColor: '#000000',
        shadowOffset: { width: 0, height: 16 },
        shadowOpacity: 0.14,
        shadowRadius: 28,
        elevation: 8,
      },
    }),
  },
  tarjetaModalAperturaMovil: {
    height: '100%',
    borderRadius: 0,
    borderWidth: 0,
    flexDirection: 'column',
    justifyContent: 'space-between',
  },
  encabezadoModalApertura: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingVertical: 20,
    borderBottomWidth: 1,
  },
  filaEncabezadoIzquierda: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  tituloModalApertura: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '600',
  },
  botonCerrarModal: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cuerpoModalApertura: {
    padding: 24,
    gap: 20,
    overflow: 'visible',
  },
  cuerpoModalAperturaMovil: {
    flex: 1,
    overflow: 'scroll' as any,
  },
  grupoCampoApertura: {
    width: '100%',
    position: 'relative',
  },
  etiquetaCampoApertura: {
    fontSize: 12,
    fontWeight: '500',
    marginBottom: 6,
  },
  marcaRequerido: {
    fontSize: 12,
    fontWeight: '500',
  },
  contenedorSelectorRelativo: {
    position: 'relative',
    width: '100%',
  },
  selectorUsuarioTrigger: {
    width: '100%',
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  filaUsuarioSeleccionado: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    marginRight: 8,
  },
  avatarUsuarioCirculo: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarUsuarioTexto: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FFFFFF',
    lineHeight: 14,
  },
  nombreUsuarioSeleccionado: {
    fontSize: 13,
    fontWeight: '500',
  },
  desplegableUsuariosContenedor: {
    position: 'absolute',
    left: 0,
    right: 0,
    borderRadius: 8,
    borderWidth: 1,
    zIndex: 9999,
    overflow: 'hidden',
    ...Platform.select({
      web: {
        boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.16), 0 8px 10px -6px rgba(0, 0, 0, 0.12)',
      } as any,
      default: {
        shadowColor: '#000000',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.16,
        shadowRadius: 16,
        elevation: 10,
      },
    }),
  },
  desplegableUsuariosScroll: {
    maxHeight: 176,
  },
  itemUsuarioOpcion: {
    height: 44,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  infoUsuarioOpcion: {
    flex: 1,
    marginLeft: 8,
    justifyContent: 'center',
  },
  nombreUsuarioOpcion: {
    fontSize: 13,
    fontWeight: '500',
    lineHeight: 17,
  },
  rolUsuarioOpcion: {
    fontSize: 12,
    lineHeight: 16,
  },
  textoErrorCampo: {
    fontSize: 12,
    marginTop: 6,
    lineHeight: 16,
  },
  cajaSaldoContenedor: {
    height: 48,
    width: '100%',
    borderRadius: 8,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    overflow: 'hidden',
  },
  prefijoMonedaBloque: {
    height: 48,
    paddingHorizontal: 14,
    justifyContent: 'center',
    alignItems: 'center',
    borderRightWidth: 1,
  },
  prefijoMonedaTexto: {
    fontSize: 14,
    fontWeight: '600',
  },
  inputSaldoValor: {
    flex: 1,
    height: 48,
    textAlign: 'right',
    fontSize: 20,
    fontWeight: '600',
    paddingRight: 14,
    paddingLeft: 10,
  },
  textoAyudaCampo: {
    fontSize: 12,
    marginTop: 6,
    lineHeight: 16,
  },
  areaTextoObservaciones: {
    width: '100%',
    height: 72,
    minHeight: 72,
    maxHeight: 72,
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    lineHeight: 18,
  },
  pieModalApertura: {
    paddingHorizontal: 24,
    paddingVertical: 16,
    borderTopWidth: 1,
  },
  pieModalAperturaEscritorio: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 8,
  },
  pieModalAperturaMovil: {
    flexDirection: 'column-reverse',
    gap: 8,
    width: '100%',
  },
  botonModalSecundario: {
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  textoBotonModalSecundario: {
    fontSize: 13,
    fontWeight: '500',
  },
  botonModalPrimario: {
    borderRadius: 8,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textoBotonModalPrimario: {
    fontSize: 13,
    fontWeight: '500',
  },
  botonModalMovil: {
    width: '100%',
    height: 44,
  },
});
