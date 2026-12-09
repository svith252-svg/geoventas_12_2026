import AppModal from '../components/ui/AppModal';
import { VentanaModal } from '../components/ui/VentanaModal';
import React, { useState, useEffect, useMemo, useCallback } from 'react';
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
import { Layout, useResponsive } from '../constants/Layout';
import {
  DollarSign,
  CreditCard,
  FileText,
  Plus,
  Search,
  Trash2,
  Printer,
  FileSpreadsheet,
  RotateCcw,
  User,
  Phone,
  Hash,
  CheckCircle2,
  TrendingDown,
  Building,
  Smartphone,
  X,
  Receipt,
  SlidersHorizontal,
  ChevronDown,
  Check,
} from 'lucide-react-native';
import { api } from '../services/api';
import { Egreso, RegistrarEgresoDto } from '../types';
import CustomModal, { ModalDetailItem } from '../components/CustomModal';
import { DateInput } from '../components/ui/DateInput';
import { useTheme } from '../services/themeService';
import { Colors } from '../constants/Colors';
import { printElementById } from '../utils/print';
import { useMarcoPaginaContext } from '../components/ui/MarcoPagina';

// Paleta corporativa adaptada dinámicamente al tema activo (sin cambios)
const COLORES = {
  get fondo() { return Colors.fondo || '#F5F7F8'; },
  get superficie() { return Colors.superficie || '#FFFFFF'; },
  get superficieSecundaria() { return Colors.superficieSuave || '#F8FAF9'; },
  get textoPrincipal() { return Colors.texto || '#17212B'; },
  get textoSecundario() { return Colors.textoSuave || '#64716D'; },
  get verdePrincipal() { return Colors.primario || '#245942'; },
  get verdeHover() { return Colors.primarioHover || '#1D4936'; },
  get fondoSeleccion() { return Colors.primarioSuave || '#EDF5F0'; },
  get borde() { return Colors.borde || '#DEE5E1'; },
  get error() { return Colors.error || '#B93846'; },
  get fondoError() { return Colors.errorSuave || '#FFF1F2'; },
  get foco() { return Colors.anilloFoco || '#3C8062'; },
  get iconoRojoFondo() { return Colors.errorSuave || '#FDE8E8'; },
  get iconoRojoTexto() { return Colors.error || '#DC2626'; },
  get iconoVerdeFondo() { return Colors.exitoSuave || '#DEF7EC'; },
  get iconoVerdeTexto() { return Colors.exito || '#059669'; },
  get iconoMoradoFondo() { return Colors.primarioSuave || '#EDEBFE'; },
  get iconoMoradoTexto() { return Colors.primario || '#7C3AED'; },
  get iconoAzulFondo() { return Colors.infoSuave || '#E1EFFE'; },
  get iconoAzulTexto() { return Colors.info || '#2563EB'; },
};

export interface PagosScreenProps {
  routeParams?: any;
  onNavigate?: (screenName: string, params?: any) => void;
  onBack?: () => void;
}

// Opciones de tipos de pago del sistema
export const TIPOS_PAGO_EGRESO = [
  { id: 'Efectivo', label: 'Efectivo', icon: DollarSign, color: '#059669', bg: '#DEF7EC' },
  { id: 'Transferencia', label: 'Transferencia Bancaria', icon: Building, color: '#2563EB', bg: '#E1EFFE' },
  { id: 'Yape / Plin', label: 'Billetera (Yape / Plin)', icon: Smartphone, color: '#7C3AED', bg: '#EDEBFE' },
  { id: 'Cheque', label: 'Cheque', icon: FileText, color: '#D97706', bg: '#FEF3C7' },
  { id: 'Tarjeta', label: 'Tarjeta Débito/Crédito', icon: CreditCard, color: '#0891B2', bg: '#CFFAFE' },
  { id: 'Otro', label: 'Otro', icon: Plus, color: '#64716D', bg: '#F3F4F6' },
];

// Opciones rápidas de fechas para el modal de búsqueda
export const PRESETS_FECHAS = [
  { id: 'hoy', label: 'Hoy' },
  { id: 'estaSemana', label: 'Esta semana' },
  { id: 'esteMes', label: 'Este mes' },
  { id: 'ultimos30', label: 'Últimos 30 días' },
];

// ========================================================
// UTILIDADES DE FECHA (sin cambios de lógica)
// ========================================================

// Utilidad para obtener la fecha visual de hoy
function hoyFechaVisual(): string {
  const hoy = new Date();
  const dia = String(hoy.getDate()).padStart(2, '0');
  const mes = String(hoy.getMonth() + 1).padStart(2, '0');
  const anio = hoy.getFullYear();
  return `${dia}/${mes}/${anio}`;
}

// Formatear valor de fecha a dd/mm/aaaa
function formatearFechaVisual(valor: string | null | undefined): string {
  if (!valor) return '-';
  const texto = valor.trim();
  if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(texto)) {
    return texto;
  }
  const coincidenciaIso = texto.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (coincidenciaIso) {
    const [, anio, mes, dia] = coincidenciaIso;
    return `${dia.padStart(2, '0')}/${mes.padStart(2, '0')}/${anio}`;
  }
  const fecha = new Date(texto);
  if (!isNaN(fecha.getTime())) {
    const dia = String(fecha.getDate()).padStart(2, '0');
    const mes = String(fecha.getMonth() + 1).padStart(2, '0');
    const anio = fecha.getFullYear();
    return `${dia}/${mes}/${anio}`;
  }
  return texto;
}

// Parsear texto a objeto Date
function parseFechaAObjeto(valor: string | null | undefined): Date | null {
  if (!valor) return null;
  const texto = valor.trim();
  const formatoDiaMesAnio = texto.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
  if (formatoDiaMesAnio) {
    const dia = parseInt(formatoDiaMesAnio[1], 10);
    const mes = parseInt(formatoDiaMesAnio[2], 10) - 1;
    const anio = parseInt(formatoDiaMesAnio[3], 10);
    const fecha = new Date(anio, mes, dia);
    if (!isNaN(fecha.getTime())) return fecha;
  }
  const formatoAnioMesDia = texto.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})/);
  if (formatoAnioMesDia) {
    const anio = parseInt(formatoAnioMesDia[1], 10);
    const mes = parseInt(formatoAnioMesDia[2], 10) - 1;
    const dia = parseInt(formatoAnioMesDia[3], 10);
    const fecha = new Date(anio, mes, dia);
    if (!isNaN(fecha.getTime())) return fecha;
  }
  const fecha = new Date(texto);
  return isNaN(fecha.getTime()) ? null : fecha;
}

// Calcular rango de fechas según el preset seleccionado
function obtenerRangoPreset(preset: string): { desde: string; hasta: string } {
  const hoy = new Date();
  const formatear = (fecha: Date) => {
    const dia = String(fecha.getDate()).padStart(2, '0');
    const mes = String(fecha.getMonth() + 1).padStart(2, '0');
    const anio = fecha.getFullYear();
    return `${dia}/${mes}/${anio}`;
  };

  switch (preset) {
    case 'hoy':
      return { desde: formatear(hoy), hasta: formatear(hoy) };
    case 'estaSemana': {
      const fecha = new Date(hoy);
      const diaSemana = fecha.getDay();
      const diferencia = fecha.getDate() - diaSemana + (diaSemana === 0 ? -6 : 1);
      const lunes = new Date(fecha.setDate(diferencia));
      const domingo = new Date(lunes);
      domingo.setDate(lunes.getDate() + 6);
      return { desde: formatear(lunes), hasta: formatear(domingo) };
    }
    case 'esteMes': {
      const primero = new Date(hoy.getFullYear(), hoy.getMonth(), 1);
      const ultimo = new Date(hoy.getFullYear(), hoy.getMonth() + 1, 0);
      return { desde: formatear(primero), hasta: formatear(ultimo) };
    }
    case 'ultimos30': {
      const hace30 = new Date(hoy);
      hace30.setDate(hoy.getDate() - 30);
      return { desde: formatear(hace30), hasta: formatear(hoy) };
    }
    default:
      return { desde: '', hasta: '' };
  }
}

// Convertir fecha dd/mm/aaaa a formato ISO para el backend
function fechaEgresoIso(fechaTexto: string): string {
  const partes = fechaTexto.trim().split(/[\/\-]/).map(Number);
  if (partes.length < 3) {
    throw new Error('Ingrese una fecha válida en formato dd/mm/aaaa.');
  }
  const [dia, mes, anio] = partes;
  const fechaParseada = new Date(anio, mes - 1, dia);
  if (!anio || fechaParseada.getFullYear() !== anio || fechaParseada.getMonth() !== mes - 1 || fechaParseada.getDate() !== dia) {
    throw new Error('Ingrese una fecha válida en formato dd/mm/aaaa.');
  }
  const hoy = new Date();
  return fechaParseada.toDateString() === hoy.toDateString()
    ? hoy.toISOString()
    : `${anio}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}T00:00:00-05:00`;
}

// ========================================================
// TIPOGRAFÍA Y ESTILOS RESPONSIVOS
// ========================================================

// Escala tipográfica adaptable: nunca baja del mínimo legible según el dispositivo
// (12px en móvil/tablet, 11px en escritorio) y crece levemente en pantallas muy anchas.
const crearFuente = (ancho: number) => {
  const factor = ancho < 360 ? 0.94 : ancho >= 1440 ? 1.08 : 1;
  const minimo = ancho < Layout.breakpoints.tabletMin ? 12 : 11;
  return (base: number): number => Math.round(Math.max(base * factor, minimo) * 10) / 10;
};

const crearEstilos = (ancho: number, alto: number) => {
  const f = crearFuente(ancho);
  const esMovil = ancho < Layout.breakpoints.tabletMin;
  const esCompacto = ancho < Layout.breakpointCompact;
  const esEscritorio = ancho > Layout.breakpoints.tabletMax;
  const alturaCampo = esMovil ? 44 : 40;
  const tamanoInput = esMovil ? 16 : f(13); // 16px evita el zoom automático en iOS/Safari
  const alturaMaxModal = alto * 0.92;
  // El cuerpo de la tabla crece con el alto de la ventana (entre 6 y 13 filas de 48px)
  const alturaCuerpoTabla = Math.min(Math.max(alto - 480, 288), 624);

  return StyleSheet.create({
    // Contenedor principal de la pantalla
    contenedorPrincipal: {
      flex: 1,
      backgroundColor: COLORES.fondo,
    },
    scrollPrincipal: {
      width: '100%',
      maxWidth: 1440,
      alignSelf: 'center',
      paddingBottom: 24,
    },

    // 1. Acciones del encabezado
    accionesEncabezado: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      flexWrap: 'wrap',
      marginBottom: esMovil ? 14 : 20,
    },
    botonNuevoEgreso: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      backgroundColor: COLORES.verdePrincipal,
      paddingHorizontal: 16,
      height: alturaCampo,
      borderRadius: 6,
      justifyContent: 'center',
      ...(esCompacto ? { flexGrow: 1, flexBasis: '100%' } : null),
    },
    textoBotonNuevoEgreso: {
      fontSize: f(13.5),
      fontWeight: '600',
      color: '#FFFFFF',
    },
    botonSecundarioEncabezado: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      backgroundColor: COLORES.superficie,
      borderWidth: 1,
      borderColor: COLORES.borde,
      paddingHorizontal: 14,
      height: alturaCampo,
      borderRadius: 6,
      justifyContent: 'center',
      ...(esCompacto ? { flexGrow: 1, flexBasis: '100%' } : null),
    },
    textoBotonSecundario: {
      fontSize: f(13),
      fontWeight: '500',
      color: COLORES.textoPrincipal,
    },

    // 2. Resumen financiero (una sola superficie)
    resumenFinancieroContenedor: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      backgroundColor: COLORES.superficie,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: COLORES.borde,
      paddingHorizontal: 4,
      paddingVertical: esMovil ? 2 : 6,
      marginBottom: esMovil ? 14 : 20,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.04,
      shadowRadius: 3,
      elevation: 1,
    },
    segmentoKpi: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: esMovil ? 10 : 14,
      paddingHorizontal: esMovil ? 12 : 16,
      paddingVertical: esMovil ? 12 : 14,
    },
    segmentoBordeDerecho: {
      borderRightWidth: 1,
      borderRightColor: COLORES.borde,
    },
    segmentoBordeInferior: {
      borderBottomWidth: 1,
      borderBottomColor: COLORES.borde,
    },
    cajitaIconoKpi: {
      width: esMovil ? 34 : 38,
      height: esMovil ? 34 : 38,
      borderRadius: 6,
      alignItems: 'center',
      justifyContent: 'center',
    },
    datosKpi: {
      flex: 1,
      minWidth: 0,
    },
    datosKpiLista: {
      flex: 1,
      minWidth: 0,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
    },
    etiquetaKpi: {
      fontSize: f(12.5),
      fontWeight: '500',
      color: COLORES.textoSecundario,
      marginBottom: 2,
    },
    montoPrincipalKpi: {
      fontSize: f(esEscritorio ? 21 : 18),
      fontWeight: '700',
      color: COLORES.textoPrincipal,
      letterSpacing: -0.2,
    },
    // El total es la cifra principal: un escalón por encima del resto
    montoDestacadoKpi: {
      fontSize: f(esEscritorio ? 26 : 20),
    },

    // 3. Panel de movimientos
    panelMovimientos: {
      backgroundColor: COLORES.superficie,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: COLORES.borde,
      padding: esMovil ? 12 : 16,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.04,
      shadowRadius: 3,
      elevation: 1,
    },
    encabezadoPanelMovimientos: {
      flexDirection: esCompacto ? 'column' : 'row',
      alignItems: esCompacto ? 'stretch' : 'center',
      justifyContent: 'space-between',
      gap: 12,
      marginBottom: 16,
    },
    tituloPanelConBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    tituloSeccionMovimientos: {
      fontSize: f(18),
      fontWeight: '600',
      color: COLORES.textoPrincipal,
    },
    badgeConteo: {
      backgroundColor: '#F3F4F6',
      paddingHorizontal: 10,
      height: 24,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
    },
    textoBadgeConteo: {
      fontSize: f(12),
      fontWeight: '500',
      color: COLORES.textoSecundario,
    },
    botonBuscarYFiltrar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      backgroundColor: COLORES.superficie,
      borderWidth: 1,
      borderColor: COLORES.borde,
      paddingHorizontal: 14,
      height: esMovil ? 44 : 38,
      borderRadius: 6,
    },
    botonBuscarYFiltrarActivo: {
      borderColor: COLORES.verdePrincipal,
      backgroundColor: COLORES.fondoSeleccion,
    },
    textoBotonBuscarYFiltrar: {
      fontSize: f(13),
      fontWeight: '500',
      color: COLORES.textoPrincipal,
    },
    textoBotonBuscarYFiltrarActivo: {
      color: COLORES.verdePrincipal,
      fontWeight: '600',
    },
    puntoFiltroActivo: {
      width: 6,
      height: 6,
      borderRadius: 3,
      backgroundColor: COLORES.verdePrincipal,
    },

    // Tabla (tablet y escritorio)
    tablaScrollHorizontal: {
      borderWidth: 1,
      borderColor: COLORES.borde,
      borderRadius: 6,
      width: '100%',
    },
    tablaScrollContent: {
      minWidth: '100%',
    },
    contenedorTabla: {
      width: '100%',
      minWidth: 780,
    },
    colFecha: {
      flex: 1.1,
      minWidth: 100,
    },
    colBeneficiario: {
      flex: 2.2,
      minWidth: 160,
    },
    colConcepto: {
      flex: 3,
      minWidth: 200,
    },
    colMedioPago: {
      flex: 1.4,
      minWidth: 125,
    },
    colMonto: {
      flex: 1.3,
      minWidth: 115,
      justifyContent: 'flex-end',
    },
    colAcciones: {
      flex: 0.9,
      minWidth: 90,
      justifyContent: 'center',
    },
    filaCabeceraTabla: {
      flexDirection: 'row',
      backgroundColor: COLORES.superficieSecundaria,
      borderBottomWidth: 1,
      borderBottomColor: COLORES.borde,
      height: 40,
      alignItems: 'center',
      paddingHorizontal: 8,
      width: '100%',
    },
    celdaCabecera: {
      paddingHorizontal: 8,
      justifyContent: 'center',
    },
    textoCabeceraTabla: {
      fontSize: f(12),
      fontWeight: '600',
      color: COLORES.textoSecundario,
      letterSpacing: 0.3,
    },
    cuerpoTablaScrollVertical: {
      maxHeight: alturaCuerpoTabla,
      width: '100%',
    },
    filaTabla: {
      flexDirection: 'row',
      alignItems: 'center',
      height: 48,
      paddingHorizontal: 8,
      borderBottomWidth: 1,
      borderBottomColor: COLORES.borde,
      width: '100%',
    },
    filaPar: {
      backgroundColor: COLORES.superficie,
    },
    filaImpar: {
      backgroundColor: '#FAFCFB',
    },
    celdaCuerpo: {
      paddingHorizontal: 8,
      justifyContent: 'center',
    },
    textoFecha: {
      fontSize: f(13),
      fontWeight: '500',
      color: COLORES.textoPrincipal,
    },
    textoBeneficiario: {
      fontSize: f(13),
      fontWeight: '600',
      color: COLORES.textoPrincipal,
    },
    textoBeneficiarioSecundario: {
      fontSize: f(11),
      color: COLORES.textoSecundario,
      marginTop: 1,
    },
    textoConcepto: {
      fontSize: f(12.5),
      color: COLORES.textoPrincipal,
      lineHeight: Math.round(f(12.5) * 1.4),
    },
    badgeMedioPago: {
      backgroundColor: '#F3F4F6',
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: 4,
      alignSelf: 'flex-start',
    },
    textoBadgeMedioPago: {
      fontSize: f(11.5),
      fontWeight: '500',
      color: COLORES.textoPrincipal,
    },
    textoNumeroOp: {
      fontSize: f(11),
      color: COLORES.textoSecundario,
      marginTop: 2,
    },
    textoMontoEgreso: {
      fontSize: f(13.5),
      fontWeight: '700',
      color: COLORES.error,
      textAlign: 'right',
    },
    accionesFila: {
      flexDirection: 'row',
      gap: 6,
    },
    botonIconoAccion: {
      width: esMovil ? 44 : 30,
      height: esMovil ? 44 : 30,
      borderRadius: 6,
      backgroundColor: COLORES.superficie,
      borderWidth: 1,
      borderColor: COLORES.borde,
      alignItems: 'center',
      justifyContent: 'center',
    },

    // Fila de totales en la tabla
    filaPieTabla: {
      flexDirection: 'row',
      alignItems: 'center',
      height: 42,
      backgroundColor: COLORES.superficieSecundaria,
      borderTopWidth: 1,
      borderTopColor: COLORES.borde,
      paddingHorizontal: 8,
      width: '100%',
    },
    textoPieTotalLabel: {
      fontSize: f(12),
      fontWeight: '700',
      color: COLORES.textoPrincipal,
    },
    textoPieTotalMonto: {
      fontSize: f(13.5),
      fontWeight: '700',
      color: COLORES.error,
      textAlign: 'right',
    },

    // Lista de tarjetas (móvil)
    listaTarjetas: {
      gap: 10,
    },
    tarjetaMovimiento: {
      backgroundColor: COLORES.superficie,
      borderWidth: 1,
      borderColor: COLORES.borde,
      borderRadius: 8,
      padding: 12,
      gap: 8,
    },
    filaSuperiorTarjeta: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      gap: 12,
    },
    filaInferiorTarjeta: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
      paddingTop: 8,
      borderTopWidth: 1,
      borderTopColor: COLORES.borde,
    },
    metaTarjeta: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      columnGap: 8,
      rowGap: 4,
    },
    tarjetaTotal: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: COLORES.superficieSecundaria,
      borderWidth: 1,
      borderColor: COLORES.borde,
      borderRadius: 8,
      paddingHorizontal: 12,
      paddingVertical: 12,
    },

    // Estados de carga, vacío y error
    estadoCargando: {
      paddingVertical: 48,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 12,
    },
    textoCargando: {
      fontSize: f(13),
      color: COLORES.textoSecundario,
    },
    estadoError: {
      paddingVertical: 36,
      paddingHorizontal: 12,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
    },
    tituloError: {
      fontSize: f(14),
      fontWeight: '600',
      color: COLORES.error,
      textAlign: 'center',
    },
    textoError: {
      fontSize: f(12.5),
      color: COLORES.textoSecundario,
      textAlign: 'center',
      maxWidth: 400,
    },
    botonReintentar: {
      marginTop: 8,
      backgroundColor: COLORES.superficie,
      borderWidth: 1,
      borderColor: COLORES.borde,
      paddingHorizontal: 14,
      paddingVertical: esMovil ? 10 : 6,
      borderRadius: 6,
    },
    textoBotonReintentar: {
      fontSize: f(12.5),
      color: COLORES.textoPrincipal,
      fontWeight: '500',
    },
    estadoVacio: {
      paddingVertical: 48,
      paddingHorizontal: 12,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
    },
    tituloEstadoVacio: {
      fontSize: f(14),
      fontWeight: '600',
      color: COLORES.textoPrincipal,
      marginTop: 6,
      textAlign: 'center',
    },
    descripcionEstadoVacio: {
      fontSize: f(12.5),
      color: COLORES.textoSecundario,
      textAlign: 'center',
      maxWidth: 380,
    },
    botonLimpiarDesdeVacio: {
      marginTop: 10,
      backgroundColor: COLORES.superficie,
      borderWidth: 1,
      borderColor: COLORES.borde,
      paddingHorizontal: 12,
      paddingVertical: esMovil ? 10 : 6,
      borderRadius: 6,
    },
    textoBotonLimpiarDesdeVacio: {
      fontSize: f(12),
      fontWeight: '500',
      color: COLORES.textoPrincipal,
    },

    // ========================================================
    // MODALES
    // ========================================================
    overlayModal: {
      flex: 1,
      backgroundColor: 'rgba(23, 33, 43, 0.40)',
      justifyContent: 'center',
      alignItems: 'center',
      padding: esMovil ? 8 : 16,
    },

    // Modal Buscar Egresos
    tarjetaModalFiltros: {
      width: '100%',
      maxWidth: 580,
      maxHeight: alturaMaxModal,
      backgroundColor: COLORES.superficie,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: COLORES.borde,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.12,
      shadowRadius: 16,
      elevation: 8,
      overflow: 'hidden',
    },
    encabezadoModalFiltros: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: esMovil ? 16 : 24,
      paddingVertical: esMovil ? 14 : 18,
      borderBottomWidth: 1,
      borderBottomColor: COLORES.borde,
    },
    tituloModalFiltros: {
      fontSize: f(20),
      fontWeight: '600',
      color: COLORES.textoPrincipal,
    },
    botonCerrarModal: {
      width: 40,
      height: 40,
      borderRadius: 6,
      alignItems: 'center',
      justifyContent: 'center',
    },
    cuerpoModalFiltros: {
      paddingHorizontal: esMovil ? 16 : 24,
      paddingVertical: esMovil ? 16 : 20,
      gap: 18,
    },
    grupoCampoFiltro: {
      gap: 6,
    },
    etiquetaCampoModal: {
      fontSize: f(13),
      fontWeight: '600',
      color: COLORES.textoPrincipal,
    },
    cajaInputConIcono: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      borderWidth: 1,
      borderColor: COLORES.borde,
      borderRadius: 6,
      backgroundColor: COLORES.superficie,
      paddingHorizontal: 12,
      height: esMovil ? 46 : 42,
    },
    inputTextoFiltro: {
      flex: 1,
      fontSize: esMovil ? 16 : f(13.5),
      color: COLORES.textoPrincipal,
      borderWidth: 0,
      outlineStyle: 'none' as any,
      backgroundColor: 'transparent',
      paddingVertical: 0,
      paddingHorizontal: 0,
    },
    filaAtajosFechas: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
      marginBottom: 4,
    },
    botonAtajoFecha: {
      paddingHorizontal: 12,
      height: esMovil ? 40 : 34,
      borderRadius: 6,
      backgroundColor: COLORES.superficie,
      borderWidth: 1,
      borderColor: COLORES.borde,
      alignItems: 'center',
      justifyContent: 'center',
    },
    botonAtajoFechaActivo: {
      backgroundColor: COLORES.fondoSeleccion,
      borderColor: COLORES.foco,
    },
    textoBotonAtajoFecha: {
      fontSize: f(12.5),
      fontWeight: '500',
      color: COLORES.textoSecundario,
    },
    textoBotonAtajoFechaActivo: {
      color: COLORES.verdePrincipal,
      fontWeight: '600',
    },
    filaDesdeHasta: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 12,
      marginTop: 6,
    },
    columnaFecha: {
      flex: 1,
      minWidth: 150,
      gap: 4,
    },
    subetiquetaFecha: {
      fontSize: f(12),
      fontWeight: '500',
      color: COLORES.textoSecundario,
    },
    cajaErrorFechas: {
      backgroundColor: COLORES.fondoError,
      borderWidth: 1,
      borderColor: '#FECDD3',
      borderRadius: 6,
      paddingHorizontal: 10,
      paddingVertical: 6,
      marginTop: 4,
    },
    textoErrorFechas: {
      fontSize: f(12),
      color: COLORES.error,
      fontWeight: '500',
    },
    selectorDesplegable: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      borderWidth: 1,
      borderColor: COLORES.borde,
      borderRadius: 6,
      backgroundColor: COLORES.superficie,
      paddingHorizontal: 12,
      height: esMovil ? 46 : 42,
    },
    textoSelectorDesplegable: {
      fontSize: f(13.5),
      color: COLORES.textoPrincipal,
    },
    menuOpcionesDesplegable: {
      borderWidth: 1,
      borderColor: COLORES.borde,
      borderRadius: 6,
      backgroundColor: COLORES.superficie,
      marginTop: 4,
      overflow: 'hidden',
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.08,
      shadowRadius: 8,
      elevation: 4,
    },
    opcionDesplegable: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      height: esMovil ? 46 : 40,
      paddingHorizontal: 14,
      borderBottomWidth: 1,
      borderBottomColor: '#F1F5F3',
    },
    opcionDesplegableSeleccionada: {
      backgroundColor: COLORES.fondoSeleccion,
    },
    textoOpcionDesplegable: {
      fontSize: f(13),
      color: COLORES.textoPrincipal,
    },
    textoOpcionSeleccionada: {
      fontWeight: '600',
      color: COLORES.verdePrincipal,
    },

    // Pie de los modales (filtros y creación comparten estructura)
    pieModalFiltros: {
      flexDirection: esCompacto ? 'column-reverse' : 'row',
      alignItems: esCompacto ? 'stretch' : 'center',
      justifyContent: 'space-between',
      gap: esCompacto ? 8 : 0,
      paddingHorizontal: esMovil ? 16 : 24,
      paddingVertical: esMovil ? 12 : 16,
      borderTopWidth: 1,
      borderTopColor: COLORES.borde,
      backgroundColor: COLORES.superficie,
    },
    botonLimpiarModal: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: esCompacto ? 'center' : 'flex-start',
      gap: 6,
      paddingVertical: 8,
      paddingHorizontal: 4,
    },
    textoBotonLimpiarModal: {
      fontSize: f(13),
      color: COLORES.textoSecundario,
      fontWeight: '500',
    },
    accionesDerechaPieModal: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      ...(esCompacto ? { width: '100%' } : null),
    },
    botonCancelarModal: {
      paddingHorizontal: 16,
      height: alturaCampo,
      borderRadius: 6,
      backgroundColor: COLORES.superficie,
      borderWidth: 1,
      borderColor: COLORES.borde,
      alignItems: 'center',
      justifyContent: 'center',
      ...(esCompacto ? { flex: 1 } : null),
    },
    textoBotonCancelarModal: {
      fontSize: f(13),
      fontWeight: '500',
      color: COLORES.textoPrincipal,
    },
    botonBuscarModal: {
      paddingHorizontal: 20,
      height: alturaCampo,
      borderRadius: 6,
      backgroundColor: COLORES.verdePrincipal,
      alignItems: 'center',
      justifyContent: 'center',
      ...(esCompacto ? { flex: 1.5 } : null),
    },
    textoBotonBuscarModal: {
      fontSize: f(13),
      fontWeight: '600',
      color: '#FFFFFF',
    },

    // Modal Nuevo Egreso
    tarjetaModalNuevoEgreso: {
      width: '100%',
      maxWidth: 680,
      alignSelf: 'center',
      maxHeight: alturaMaxModal,
      backgroundColor: COLORES.superficie,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: COLORES.borde,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.12,
      shadowRadius: 16,
      elevation: 8,
      overflow: 'hidden',
    },
    encabezadoModalNuevoEgreso: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 16,
      paddingVertical: 14,
      borderBottomWidth: 1,
      borderBottomColor: COLORES.borde,
    },
    tituloModalNuevoEgreso: {
      fontSize: f(18),
      fontWeight: '700',
      color: COLORES.textoPrincipal,
    },
    subtituloModalNuevoEgreso: {
      fontSize: f(12),
      color: COLORES.textoSecundario,
      marginTop: 2,
    },
    cuerpoModalNuevoEgreso: {
      paddingHorizontal: 16,
      paddingVertical: 14,
      gap: 12,
    },
    rejillaFormulario: {
      flexDirection: esCompacto ? 'column' : 'row',
      flexWrap: 'wrap',
      gap: 12,
    },
    columnaCampoFormulario: {
      gap: 6,
      ...(esCompacto ? { width: '100%' } : { flex: 1, minWidth: 140 }),
    },
    grupoCampoIndividual: {
      gap: 6,
    },
    etiquetaCampoFormulario: {
      fontSize: f(12.5),
      fontWeight: '600',
      color: COLORES.textoPrincipal,
    },
    asteriscoRequerido: {
      color: COLORES.error,
    },
    cajaInputFormulario: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      borderWidth: 1,
      borderColor: COLORES.borde,
      borderRadius: 6,
      backgroundColor: COLORES.superficie,
      paddingHorizontal: 10,
      height: alturaCampo,
    },
    prefijoMoneda: {
      fontSize: f(13.5),
      fontWeight: '700',
      color: COLORES.textoSecundario,
    },
    inputFormulario: {
      flex: 1,
      fontSize: tamanoInput,
      color: COLORES.textoPrincipal,
      borderWidth: 0,
      outlineStyle: 'none' as any,
      backgroundColor: 'transparent',
      paddingVertical: 0,
      paddingHorizontal: 0,
    },
    contenedorPildorasPago: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 6,
    },
    pildoraMedioPagoFormulario: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingVertical: esMovil ? 10 : 6,
      paddingHorizontal: 12,
      borderRadius: 6,
      borderWidth: 1,
      borderColor: COLORES.borde,
      backgroundColor: COLORES.superficie,
      ...(esCompacto ? { flexGrow: 1, flexBasis: '47%' } : null),
    },
    textoPildoraMedioPago: {
      flexShrink: 1,
      fontSize: f(12),
      fontWeight: '500',
      color: COLORES.textoSecundario,
    },
    panelDatosReceptor: {
      backgroundColor: COLORES.superficieSecundaria,
      borderWidth: 1,
      borderColor: COLORES.borde,
      borderRadius: 6,
      padding: 14,
      gap: 10,
    },
    encabezadoDatosReceptor: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    tituloDatosReceptor: {
      flexShrink: 1,
      fontSize: f(12.5),
      fontWeight: '600',
      color: COLORES.textoPrincipal,
    },
    pieModalNuevoEgreso: {
      flexDirection: esCompacto ? 'column-reverse' : 'row',
      alignItems: esCompacto ? 'stretch' : 'center',
      justifyContent: 'space-between',
      flexWrap: 'wrap',
      gap: esCompacto ? 10 : 8,
      paddingHorizontal: 16,
      paddingVertical: 12,
      borderTopWidth: 1,
      borderTopColor: COLORES.borde,
      backgroundColor: COLORES.superficie,
    },
    botonGuardarEgreso: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingHorizontal: 18,
      height: alturaCampo,
      borderRadius: 6,
      backgroundColor: COLORES.verdePrincipal,
      ...(esCompacto ? { flex: 1.5 } : null),
    },
    textoBotonGuardarEgreso: {
      fontSize: f(13),
      fontWeight: '600',
      color: '#FFFFFF',
    },

    // Modal Recibo (con scroll propio para pantallas bajas)
    scrollRecibo: {
      flexGrow: 1,
      justifyContent: 'center',
      alignItems: 'center',
      padding: esMovil ? 8 : 16,
    },
    tarjetaRecibo: {
      width: '100%',
      maxWidth: 580,
      backgroundColor: COLORES.superficie,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: COLORES.borde,
      overflow: 'hidden',
    },
    encabezadoRecibo: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 10,
      padding: esMovil ? 14 : 18,
      borderBottomWidth: 1,
      borderBottomColor: COLORES.borde,
      backgroundColor: COLORES.superficieSecundaria,
    },
    marcaRecibo: {
      fontSize: f(15),
      fontWeight: '700',
      color: COLORES.textoPrincipal,
    },
    submarcaRecibo: {
      fontSize: f(11),
      color: COLORES.textoSecundario,
      marginTop: 2,
    },
    cajitaNumeroRecibo: {
      backgroundColor: COLORES.superficie,
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 4,
      alignItems: esCompacto ? 'flex-start' : 'flex-end',
      borderWidth: 1,
      borderColor: COLORES.borde,
    },
    etiquetaNumeroRecibo: {
      fontSize: f(9),
      fontWeight: '600',
      color: COLORES.textoSecundario,
    },
    valorNumeroRecibo: {
      fontSize: f(12),
      fontWeight: '700',
      color: COLORES.error,
      letterSpacing: 0.5,
    },
    cuerpoRecibo: {
      padding: esMovil ? 14 : 20,
    },
    filaDetalleRecibo: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      paddingVertical: 8,
      borderBottomWidth: 1,
      borderBottomColor: COLORES.borde,
    },
    etiquetaDetalleRecibo: {
      width: esCompacto ? 112 : 150,
      fontSize: f(12),
      fontWeight: '600',
      color: COLORES.textoSecundario,
    },
    valorDetalleRecibo: {
      flex: 1,
      fontSize: f(12.5),
      color: COLORES.textoPrincipal,
    },
    bannerMontoRecibo: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 10,
      backgroundColor: COLORES.superficieSecundaria,
      borderWidth: 1,
      borderColor: COLORES.borde,
      borderRadius: 6,
      padding: 12,
      marginTop: 14,
      marginBottom: 16,
    },
    etiquetaImporteLetras: {
      fontSize: f(10),
      fontWeight: '600',
      color: COLORES.textoSecundario,
      marginBottom: 2,
    },
    textoImporteLetras: {
      fontSize: f(12),
      fontWeight: '600',
      color: COLORES.textoPrincipal,
    },
    cajaMontoDestacado: {
      backgroundColor: COLORES.fondoSeleccion,
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 4,
    },
    textoMontoDestacado: {
      fontSize: f(16),
      fontWeight: '700',
      color: COLORES.verdePrincipal,
    },
    filaFirmasRecibo: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginTop: esMovil ? 20 : 24,
      marginBottom: 8,
      gap: esMovil ? 12 : 20,
    },
    columnaFirma: {
      flex: 1,
      alignItems: 'center',
    },
    lineaFirma: {
      width: '100%',
      height: 1,
      backgroundColor: COLORES.borde,
      marginBottom: 6,
    },
    textoFirma: {
      fontSize: f(10),
      color: COLORES.textoSecundario,
      textAlign: 'center',
    },
    pieRecibo: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      justifyContent: 'flex-start',
      gap: 10,
      padding: 14,
      borderTopWidth: 1,
      borderTopColor: COLORES.borde,
      backgroundColor: COLORES.superficieSecundaria,
    },
    botonImprimirRecibo: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      backgroundColor: COLORES.verdePrincipal,
      paddingHorizontal: 14,
      height: esMovil ? 44 : 38,
      borderRadius: 6,
      ...(esCompacto ? { flex: 1.5 } : null),
    },
    textoBotonImprimirRecibo: {
      fontSize: f(12.5),
      fontWeight: '600',
      color: '#FFFFFF',
    },
    botonCerrarRecibo: {
      backgroundColor: COLORES.superficie,
      borderWidth: 1,
      borderColor: COLORES.borde,
      paddingHorizontal: 14,
      height: esMovil ? 44 : 38,
      borderRadius: 6,
      alignItems: 'center',
      justifyContent: 'center',
      ...(esCompacto ? { flex: 1 } : null),
    },
    textoBotonCerrarRecibo: {
      fontSize: f(12.5),
      fontWeight: '500',
      color: COLORES.textoSecundario,
    },
  });
};

export default function PagosScreen({ onNavigate: _onNavigate, onBack: _onBack }: PagosScreenProps) {
  const { estiloScrollContenido } = useMarcoPaginaContext();
  const { theme } = useTheme();
  const tokens = theme.tokens;
  const { width, height, isMobile, isTablet, isDesktop } = useResponsive();

  // Puntos de quiebre
  const esMovil = isMobile; // tabla -> tarjetas
  const modoKpi: 'fila' | 'grilla' | 'lista' = isDesktop ? 'fila' : isTablet ? 'grilla' : 'lista';
  const columnasKpi = modoKpi === 'fila' ? 4 : modoKpi === 'grilla' ? 2 : 1;
  const anchoKpi = `${100 / columnasKpi}%` as `${number}%`;

  // Estilos recalculados al cambiar el tamaño de ventana o el tema activo
  const styles = useMemo(() => crearEstilos(width, height), [width, height, theme]);

  // Estados de datos de la API
  const [egresos, setEgresos] = useState<Egreso[]>([]);
  const [cargando, setCargando] = useState<boolean>(true);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [guardando, setGuardando] = useState<boolean>(false);

  // Filtros aplicados a la consulta principal
  const [filtroTexto, setFiltroTexto] = useState<string>('');
  const [filtroTipo, setFiltroTipo] = useState<string>('todos');
  const [filtroDesde, setFiltroDesde] = useState<string>('');
  const [filtroHasta, setFiltroHasta] = useState<string>('');

  // Modales
  const [modalFiltrosVisible, setModalFiltrosVisible] = useState<boolean>(false);
  const [modalCrearVisible, setModalCrearVisible] = useState<boolean>(false);
  const [reciboModalVisible, setReciboModalVisible] = useState<boolean>(false);
  const [egresoSeleccionado, setEgresoSeleccionado] = useState<Egreso | null>(null);

  // Estados temporales del modal "Buscar egresos"
  const [tempTexto, setTempTexto] = useState<string>('');
  const [tempTipo, setTempTipo] = useState<string>('todos');
  const [tempDesde, setTempDesde] = useState<string>('');
  const [tempHasta, setTempHasta] = useState<string>('');
  const [tempPreset, setTempPreset] = useState<string | null>(null);
  const [tempErrorFecha, setTempErrorFecha] = useState<string | null>(null);
  const [selectorTipoAbierto, setSelectorTipoAbierto] = useState<boolean>(false);

  // Estados del Formulario Nuevo Egreso
  const [fecha, setFecha] = useState<string>(hoyFechaVisual);
  const [monto, setMonto] = useState<string>('');
  const [descripcion, setDescripcion] = useState<string>('');
  const [tipoPago, setTipoPago] = useState<string>('Efectivo');
  const [numeroOperacion, setNumeroOperacion] = useState<string>('');
  const [nombreReceptor, setNombreReceptor] = useState<string>('');
  const [dniReceptor, setDniReceptor] = useState<string>('');
  const [celularReceptor, setCelularReceptor] = useState<string>('');

  // Estados de Alertas y Confirmaciones
  const [alertVisible, setAlertVisible] = useState<boolean>(false);
  const [alertTitle, setAlertTitle] = useState<string>('');
  const [alertMessage, setAlertMessage] = useState<string>('');
  const [alertType, setAlertType] = useState<'success' | 'error' | 'info'>('info');
  const [alertDetails, setAlertDetails] = useState<ModalDetailItem[] | undefined>(undefined);
  const [showCancel, setShowCancel] = useState<boolean>(false);
  const [pendingDeleteId, setPendingDeleteId] = useState<number | null>(null);

  // Mostrar alerta informativa o de error
  const mostrarAlerta = (
    titulo: string,
    mensaje: string,
    tipo: 'success' | 'error' | 'info' = 'info',
    detalles?: ModalDetailItem[]
  ) => {
    setAlertTitle(titulo);
    setAlertMessage(mensaje);
    setAlertType(tipo);
    setAlertDetails(detalles);
    setShowCancel(false);
    setAlertVisible(true);
  };

  // Cargar lista desde la API
  const cargarEgresos = useCallback(async () => {
    try {
      setCargando(true);
      setErrorCarga(null);
      const res = await api.getEgresos();
      if (!res.success || !Array.isArray(res.data)) {
        throw new Error(res.message || 'No se pudieron consultar los egresos.');
      }
      setEgresos(res.data);
    } catch (e: any) {
      const mensaje = e.message || 'No se pudo conectar a la base de datos.';
      setErrorCarga(mensaje);
      mostrarAlerta('Error al consultar', mensaje, 'error');
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargarEgresos();
  }, [cargarEgresos]);

  // Formateador de moneda en soles peruanos
  const formatMoney = (val: number | null | undefined): string => {
    if (val === null || val === undefined) return '0.00';
    return Number(val).toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  };

  // Convertir número a letras para el recibo
  const numeroALetras = (num: number): string => {
    const entero = Math.floor(num);
    const decimal = Math.round((num - entero) * 100);
    return `${entero} CON ${decimal.toString().padStart(2, '0')}/100 SOLES`;
  };

  // Filtrado reactivo de egresos según filtros aplicados
  const egresosFiltrados = useMemo(() => {
    let dMin: Date | null = null;
    let dMax: Date | null = null;

    if (filtroDesde.trim() || filtroHasta.trim()) {
      const d1 = parseFechaAObjeto(filtroDesde);
      const d2 = parseFechaAObjeto(filtroHasta);

      if (d1 && d2) {
        if (d1.getTime() <= d2.getTime()) {
          dMin = new Date(d1);
          dMax = new Date(d2);
        } else {
          dMin = new Date(d2);
          dMax = new Date(d1);
        }
      } else if (d1) {
        dMin = new Date(d1);
      } else if (d2) {
        dMax = new Date(d2);
      }

      if (dMin) dMin.setHours(0, 0, 0, 0);
      if (dMax) dMax.setHours(23, 59, 59, 999);
    }

    return egresos.filter((item) => {
      // 1. Filtro texto (Receptor, DNI, Concepto o N° de Operación)
      const busqueda = filtroTexto.trim().toLowerCase();
      if (busqueda) {
        const coincideDescripcion = item.descripcion.toLowerCase().includes(busqueda);
        const coincideReceptor = item.nombreReceptor.toLowerCase().includes(busqueda);
        const coincideDni = Boolean(item.dniReceptor && item.dniReceptor.includes(busqueda));
        const coincideOp = Boolean(item.numeroOperacion && item.numeroOperacion.toLowerCase().includes(busqueda));
        if (!coincideDescripcion && !coincideReceptor && !coincideDni && !coincideOp) {
          return false;
        }
      }

      // 2. Filtro medio de pago
      if (filtroTipo !== 'todos') {
        const tipoNormalizado = item.tipoPago.toLowerCase();
        const filtroNormalizado = filtroTipo.toLowerCase();
        if (!tipoNormalizado.includes(filtroNormalizado)) {
          return false;
        }
      }

      // 3. Filtro rango de fechas
      if (dMin || dMax) {
        const fechaItem = parseFechaAObjeto(item.fecha);
        if (fechaItem) {
          fechaItem.setHours(12, 0, 0, 0);
          if (dMin && fechaItem < dMin) return false;
          if (dMax && fechaItem > dMax) return false;
        }
      }

      return true;
    });
  }, [egresos, filtroTexto, filtroTipo, filtroDesde, filtroHasta]);

  // Métricas financieras calculadas según los egresos filtrados
  const metricas = useMemo(() => {
    let total = 0;
    let efectivo = 0;
    let billeteras = 0;
    let transferencias = 0;

    egresosFiltrados.forEach((e) => {
      const m = Number(e.monto) || 0;
      total += m;
      const tp = (e.tipoPago || '').toLowerCase();
      if (tp.includes('efectivo')) efectivo += m;
      else if (tp.includes('yape') || tp.includes('plin') || tp.includes('billetera')) billeteras += m;
      else if (tp.includes('transferencia') || tp.includes('banc')) transferencias += m;
    });

    return { total, efectivo, billeteras, transferencias, cantidad: egresosFiltrados.length };
  }, [egresosFiltrados]);

  // Verificar si hay filtros aplicados
  const tieneFiltrosActivos = useMemo(() => {
    return Boolean(
      filtroTexto.trim() ||
      filtroTipo !== 'todos' ||
      filtroDesde.trim() ||
      filtroHasta.trim()
    );
  }, [filtroTexto, filtroTipo, filtroDesde, filtroHasta]);

  // Tarjetas del resumen financiero
  const kpis = [
    {
      id: 'total',
      etiqueta: 'Total egresos',
      monto: metricas.total,
      Icono: TrendingDown,
      fondo: COLORES.iconoRojoFondo,
      color: COLORES.iconoRojoTexto,
      colorMonto: undefined as string | undefined,
      destacado: true,
    },
    {
      id: 'efectivo',
      etiqueta: 'En efectivo',
      monto: metricas.efectivo,
      Icono: DollarSign,
      fondo: COLORES.iconoVerdeFondo,
      color: COLORES.iconoVerdeTexto,
      colorMonto: undefined as string | undefined,
      destacado: false,
    },
    {
      id: 'billeteras',
      etiqueta: 'Yape / Plin',
      monto: metricas.billeteras,
      Icono: Smartphone,
      fondo: COLORES.iconoMoradoFondo,
      color: COLORES.iconoMoradoTexto,
      colorMonto: undefined as string | undefined,
      destacado: false,
    },
    {
      id: 'transferencias',
      etiqueta: 'Transferencias',
      monto: metricas.transferencias,
      Icono: Building,
      fondo: COLORES.iconoAzulFondo,
      color: COLORES.iconoAzulTexto,
      colorMonto: COLORES.iconoAzulTexto as string | undefined,
      destacado: false,
    },
  ];

  // ========================================================
  // GESTIÓN DEL MODAL DE BÚSQUEDA Y FILTROS
  // ========================================================
  const handleAbrirModalFiltros = () => {
    setTempTexto(filtroTexto);
    setTempTipo(filtroTipo);
    setTempDesde(filtroDesde);
    setTempHasta(filtroHasta);
    setTempErrorFecha(null);
    setSelectorTipoAbierto(false);

    // Detectar si el rango actual coincide con algún preset
    let presetDetectado: string | null = null;
    for (const p of PRESETS_FECHAS) {
      const rango = obtenerRangoPreset(p.id);
      if (rango.desde === filtroDesde && rango.hasta === filtroHasta && filtroDesde !== '') {
        presetDetectado = p.id;
        break;
      }
    }
    setTempPreset(presetDetectado);
    setModalFiltrosVisible(true);
  };

  const handleCerrarModalFiltros = () => {
    setModalFiltrosVisible(false);
    setSelectorTipoAbierto(false);
    setTempErrorFecha(null);
  };

  const handleSeleccionarPreset = (presetId: string) => {
    if (tempPreset === presetId) {
      // Si ya está seleccionado, permitir desmarcar
      setTempPreset(null);
      setTempDesde('');
      setTempHasta('');
      setTempErrorFecha(null);
      return;
    }
    const { desde, hasta } = obtenerRangoPreset(presetId);
    setTempDesde(desde);
    setTempHasta(hasta);
    setTempPreset(presetId);
    setTempErrorFecha(null);
  };

  const validarFechas = (desdeVal: string, hastaVal: string): boolean => {
    if (desdeVal.trim() && hastaVal.trim()) {
      const d1 = parseFechaAObjeto(desdeVal);
      const d2 = parseFechaAObjeto(hastaVal);
      if (d1 && d2 && d1.getTime() > d2.getTime()) {
        setTempErrorFecha('La fecha "Desde" no puede ser posterior a "Hasta".');
        return false;
      }
    }
    setTempErrorFecha(null);
    return true;
  };

  const handleCambiarDesde = (valor: string) => {
    setTempDesde(valor);
    setTempPreset(null);
    validarFechas(valor, tempHasta);
  };

  const handleCambiarHasta = (valor: string) => {
    setTempHasta(valor);
    setTempPreset(null);
    validarFechas(tempDesde, valor);
  };

  const handleLimpiarFiltrosModal = () => {
    setTempTexto('');
    setTempTipo('todos');
    setTempDesde('');
    setTempHasta('');
    setTempPreset(null);
    setTempErrorFecha(null);
    setSelectorTipoAbierto(false);
  };

  const handleAplicarFiltros = () => {
    if (!validarFechas(tempDesde, tempHasta)) {
      return;
    }
    setFiltroTexto(tempTexto);
    setFiltroTipo(tempTipo);
    setFiltroDesde(tempDesde);
    setFiltroHasta(tempHasta);
    setModalFiltrosVisible(false);
    setSelectorTipoAbierto(false);
  };

  const handleRestablecerFiltrosDirecto = () => {
    setFiltroTexto('');
    setFiltroTipo('todos');
    setFiltroDesde('');
    setFiltroHasta('');
  };

  // ========================================================
  // FORMULARIO NUEVO EGRESO
  // ========================================================
  const handleAbrirModalCrear = () => {
    setFecha(hoyFechaVisual());
    setMonto('');
    setDescripcion('');
    setNumeroOperacion('');
    setNombreReceptor('');
    setDniReceptor('');
    setCelularReceptor('');
    setTipoPago('Efectivo');
    setModalCrearVisible(true);
  };

  const handleLimpiarFormulario = () => {
    setMonto('');
    setDescripcion('');
    setNumeroOperacion('');
    setNombreReceptor('');
    setDniReceptor('');
    setCelularReceptor('');
    setTipoPago('Efectivo');
  };

  const handleGuardarEgreso = async () => {
    const montoNum = parseFloat(monto.replace(/,/g, ''));

    if (isNaN(montoNum) || montoNum <= 0) {
      mostrarAlerta('Monto Inválido', 'Por favor ingrese un monto de salida válido mayor a 0.', 'error');
      return;
    }
    if (!descripcion.trim()) {
      mostrarAlerta('Campo Requerido', 'Por favor ingrese la descripción o concepto del egreso.', 'error');
      return;
    }
    if (!nombreReceptor.trim()) {
      mostrarAlerta('Campo Requerido', 'Por favor ingrese el nombre de la persona que recibe el dinero.', 'error');
      return;
    }

    try {
      setGuardando(true);
      const dto: RegistrarEgresoDto = {
        fecha: fechaEgresoIso(fecha),
        monto: montoNum,
        descripcion: descripcion.trim(),
        tipoPago: tipoPago,
        numeroOperacion: numeroOperacion.trim() || undefined,
        nombreReceptor: nombreReceptor.trim(),
        dniReceptor: dniReceptor.trim() || undefined,
        celularReceptor: celularReceptor.trim() || undefined,
      };

      const res = await api.crearEgreso(dto);
      if (!res.success || !res.data) {
        throw new Error(res.message || 'No se guardó el egreso.');
      }
      setEgresos((prev) => [res.data!, ...prev]);
      setModalCrearVisible(false);

      mostrarAlerta(
        '¡Salida Registrada!',
        `Se registró la salida de S/ ${formatMoney(montoNum)} a nombre de "${nombreReceptor.trim()}".`,
        'success',
        [
          { label: 'Concepto', value: descripcion.trim() },
          { label: 'Tipo de Pago', value: tipoPago },
          { label: 'N° Operación', value: numeroOperacion.trim() || 'No registrada' },
          { label: 'Receptor', value: `${nombreReceptor.trim()} (${dniReceptor.trim() || 'S/DNI'})` },
        ]
      );

      handleLimpiarFormulario();
    } catch (err: any) {
      mostrarAlerta('Error al Guardar', `Ocurrió un error inesperado: ${err.message}`, 'error');
    } finally {
      setGuardando(false);
    }
  };

  // ========================================================
  // ELIMINAR EGRESO
  // ========================================================
  const handleConfirmarEliminar = (id: number) => {
    setPendingDeleteId(id);
    setAlertTitle('Eliminar Salida de Dinero');
    setAlertMessage('¿Está seguro de eliminar este registro de egreso? Esta acción no se puede deshacer.');
    setAlertType('error');
    setAlertDetails(undefined);
    setShowCancel(true);
    setAlertVisible(true);
  };

  const handleEjecutarEliminar = async () => {
    if (!pendingDeleteId) return;
    try {
      const res = await api.eliminarEgreso(pendingDeleteId);
      if (!res.success || res.data === false) {
        throw new Error(res.message || 'No se pudo eliminar el egreso.');
      }
      setEgresos((prev) => prev.filter((e) => e.id !== pendingDeleteId));
      mostrarAlerta('Eliminado', 'Egreso eliminado correctamente.', 'info');
    } catch (e: any) {
      mostrarAlerta('Error al eliminar', e.message || 'No se eliminó el egreso.', 'error');
    } finally {
      setPendingDeleteId(null);
    }
  };

  // ========================================================
  // EXPORTACIÓN A EXCEL (CSV) E IMPRESIÓN DEL RECIBO
  // ========================================================
  const handleExportarExcel = () => {
    if (egresosFiltrados.length === 0) {
      mostrarAlerta('Sin Datos', 'No hay registros de salidas de dinero para exportar.', 'info');
      return;
    }

    let csv = 'ID,Fecha,Monto,Tipo de Pago,Nro Operacion,Descripcion,Receptor Nombre,Receptor DNI,Receptor Celular\n';
    egresosFiltrados.forEach((e) => {
      csv += `${e.id},"${formatearFechaVisual(e.fecha)}",${e.monto},"${e.tipoPago}","${e.numeroOperacion || ''}","${e.descripcion.replace(/"/g, '""')}","${e.nombreReceptor}","${e.dniReceptor || ''}","${e.celularReceptor || ''}"\n`;
    });
    csv += `\nTOTAL EGRESOS,,S/ ${metricas.total.toFixed(2)},,,,,,\n`;

    if (Platform.OS === 'web') {
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.setAttribute('href', url);
      link.setAttribute('download', `Egresos_${new Date().toISOString().slice(0, 10)}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } else {
      VentanaModal.alerta('Éxito', 'Archivo CSV generado correctamente.');
    }
  };

  const handleImprimir = () => {
    if (Platform.OS === 'web') {
      try {
        printElementById('print-recibo-egreso');
      } catch (error) {
        VentanaModal.alerta(
          'Error de impresión',
          error instanceof Error ? error.message : 'No se pudo preparar el comprobante para imprimir.'
        );
      }
    } else {
      VentanaModal.alerta('Impresión', 'Función de impresión directa disponible en entorno Web.');
    }
  };

  // Label del medio de pago temporal
  const labelMedioPagoSeleccionado = useMemo(() => {
    if (tempTipo === 'todos') return 'Todos';
    const encontrado = TIPOS_PAGO_EGRESO.find((tp) => tp.id.toLowerCase() === tempTipo.toLowerCase());
    return encontrado ? encontrado.label : tempTipo;
  }, [tempTipo]);

  // Botones de acción por movimiento (ver recibo / eliminar), compartidos por tabla y tarjetas
  const renderAcciones = (item: Egreso) => (
    <View style={styles.accionesFila}>
      <TouchableOpacity
        style={styles.botonIconoAccion}
        onPress={() => {
          setEgresoSeleccionado(item);
          setReciboModalVisible(true);
        }}
        accessibilityLabel="Ver recibo de egreso"
      >
        <Receipt size={16} color={COLORES.verdePrincipal} />
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.botonIconoAccion}
        onPress={() => handleConfirmarEliminar(item.id)}
        accessibilityLabel="Eliminar egreso"
      >
        <Trash2 size={16} color={COLORES.error} />
      </TouchableOpacity>
    </View>
  );

  // Texto secundario del beneficiario (DNI y celular)
  const renderDatosBeneficiario = (item: Egreso) =>
    item.dniReceptor || item.celularReceptor ? (
      <Text style={styles.textoBeneficiarioSecundario} numberOfLines={1}>
        {item.dniReceptor ? `DNI: ${item.dniReceptor}` : ''}
        {item.dniReceptor && item.celularReceptor ? ' • ' : ''}
        {item.celularReceptor ? `Cel: ${item.celularReceptor}` : ''}
      </Text>
    ) : null;

  // Tarjeta de movimiento para móvil
  const renderTarjetaMovimiento = (item: Egreso) => (
    <View key={item.id} style={styles.tarjetaMovimiento}>
      <View style={styles.filaSuperiorTarjeta}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={styles.textoBeneficiario} numberOfLines={1}>
            {item.nombreReceptor}
          </Text>
          {renderDatosBeneficiario(item)}
        </View>
        <Text style={styles.textoMontoEgreso}>- S/ {formatMoney(item.monto)}</Text>
      </View>

      <Text style={styles.textoConcepto} numberOfLines={2}>
        {item.descripcion}
      </Text>

      <View style={styles.filaInferiorTarjeta}>
        <View style={styles.metaTarjeta}>
          <Text style={styles.textoFecha}>{formatearFechaVisual(item.fecha)}</Text>
          <View style={styles.badgeMedioPago}>
            <Text style={styles.textoBadgeMedioPago}>{item.tipoPago}</Text>
          </View>
          {Boolean(item.numeroOperacion) && (
            <Text style={[styles.textoNumeroOp, { marginTop: 0 }]} numberOfLines={1}>
              Op: {item.numeroOperacion}
            </Text>
          )}
        </View>
        {renderAcciones(item)}
      </View>
    </View>
  );

  return (
    <View style={[styles.contenedorPrincipal, { backgroundColor: tokens.fondo }]}>
      <ScrollView
        contentContainerStyle={[styles.scrollPrincipal, estiloScrollContenido]}
        showsVerticalScrollIndicator={true}
        keyboardShouldPersistTaps="handled"
      >
        {/* ======================================================== */}
        {/* 1. ACCIONES                                              */}
        {/* ======================================================== */}
        <View style={styles.accionesEncabezado}>
          <TouchableOpacity
            style={styles.botonNuevoEgreso}
            onPress={handleAbrirModalCrear}
            activeOpacity={0.85}
            accessibilityLabel="Nuevo egreso"
          >
            <Plus size={17} color="#FFFFFF" strokeWidth={2.4} />
            <Text style={styles.textoBotonNuevoEgreso}>Nuevo egreso</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.botonSecundarioEncabezado}
            onPress={handleExportarExcel}
            activeOpacity={0.75}
            accessibilityLabel="Exportar a Excel en formato CSV"
          >
            <FileSpreadsheet size={16} color={COLORES.verdePrincipal} />
            <Text style={styles.textoBotonSecundario}>Excel (CSV)</Text>
          </TouchableOpacity>
        </View>

        {/* ======================================================== */}
        {/* 2. RESUMEN FINANCIERO (una sola superficie, 4/2/1 col.)  */}
        {/* ======================================================== */}
        <View style={styles.resumenFinancieroContenedor}>
          {kpis.map((kpi, indice) => {
            const Icono = kpi.Icono;
            const conBordeDerecho = columnasKpi > 1 && indice % columnasKpi !== columnasKpi - 1;
            const conBordeInferior =
              Math.floor(indice / columnasKpi) < Math.floor((kpis.length - 1) / columnasKpi);
            return (
              <View
                key={kpi.id}
                style={[
                  styles.segmentoKpi,
                  { width: anchoKpi },
                  conBordeDerecho && styles.segmentoBordeDerecho,
                  conBordeInferior && styles.segmentoBordeInferior,
                ]}
              >
                <View style={[styles.cajitaIconoKpi, { backgroundColor: kpi.fondo }]}>
                  <Icono size={esMovil ? 18 : 20} color={kpi.color} />
                </View>
                <View style={modoKpi === 'lista' ? styles.datosKpiLista : styles.datosKpi}>
                  <Text style={styles.etiquetaKpi} numberOfLines={1}>
                    {kpi.etiqueta}
                  </Text>
                  <Text
                    style={[
                      styles.montoPrincipalKpi,
                      kpi.destacado && styles.montoDestacadoKpi,
                      kpi.colorMonto ? { color: kpi.colorMonto } : null,
                    ]}
                    numberOfLines={1}
                  >
                    S/ {formatMoney(kpi.monto)}
                  </Text>
                </View>
              </View>
            );
          })}
        </View>

        {/* ======================================================== */}
        {/* 3. PANEL DE MOVIMIENTOS                                  */}
        {/* ======================================================== */}
        <View style={styles.panelMovimientos}>
          <View style={styles.encabezadoPanelMovimientos}>
            <View style={styles.tituloPanelConBadge}>
              <Text style={styles.tituloSeccionMovimientos}>Movimientos</Text>
              <View style={styles.badgeConteo}>
                <Text style={styles.textoBadgeConteo}>
                  {egresosFiltrados.length} {egresosFiltrados.length === 1 ? 'registro' : 'registros'}
                </Text>
              </View>
            </View>

            <TouchableOpacity
              style={[
                styles.botonBuscarYFiltrar,
                tieneFiltrosActivos && styles.botonBuscarYFiltrarActivo,
              ]}
              onPress={handleAbrirModalFiltros}
              activeOpacity={0.75}
              accessibilityLabel="Buscar y filtrar egresos"
            >
              <SlidersHorizontal
                size={16}
                color={tieneFiltrosActivos ? COLORES.verdePrincipal : COLORES.textoPrincipal}
              />
              <Text
                style={[
                  styles.textoBotonBuscarYFiltrar,
                  tieneFiltrosActivos && styles.textoBotonBuscarYFiltrarActivo,
                ]}
              >
                Buscar y filtrar
              </Text>
              {tieneFiltrosActivos && <View style={styles.puntoFiltroActivo} />}
            </TouchableOpacity>
          </View>

          {cargando ? (
            <View style={styles.estadoCargando}>
              <ActivityIndicator size="large" color={COLORES.verdePrincipal} />
              <Text style={styles.textoCargando}>Cargando movimientos...</Text>
            </View>
          ) : errorCarga ? (
            <View style={styles.estadoError}>
              <Text style={styles.tituloError}>Error al cargar los egresos</Text>
              <Text style={styles.textoError}>{errorCarga}</Text>
              <TouchableOpacity style={styles.botonReintentar} onPress={cargarEgresos}>
                <Text style={styles.textoBotonReintentar}>Reintentar consulta</Text>
              </TouchableOpacity>
            </View>
          ) : egresosFiltrados.length === 0 ? (
            <View style={styles.estadoVacio}>
              <Receipt size={36} color="#CBD5E1" />
              {tieneFiltrosActivos ? (
                <>
                  <Text style={styles.tituloEstadoVacio}>No se encontraron resultados</Text>
                  <Text style={styles.descripcionEstadoVacio}>
                    No hay movimientos que coincidan con los filtros aplicados.
                  </Text>
                  <TouchableOpacity
                    style={styles.botonLimpiarDesdeVacio}
                    onPress={handleRestablecerFiltrosDirecto}
                  >
                    <Text style={styles.textoBotonLimpiarDesdeVacio}>Restablecer filtros</Text>
                  </TouchableOpacity>
                </>
              ) : (
                <>
                  <Text style={styles.tituloEstadoVacio}>No hay egresos registrados</Text>
                  <Text style={styles.descripcionEstadoVacio}>
                    Los movimientos aparecerán aquí cuando registres un egreso.
                  </Text>
                </>
              )}
            </View>
          ) : esMovil ? (
            /* ---------- MÓVIL: lista de tarjetas ---------- */
            <View style={styles.listaTarjetas}>
              {egresosFiltrados.map(renderTarjetaMovimiento)}
              <View style={styles.tarjetaTotal}>
                <Text style={styles.textoPieTotalLabel}>TOTAL</Text>
                <Text style={styles.textoPieTotalMonto}>- S/ {formatMoney(metricas.total)}</Text>
              </View>
            </View>
          ) : (
            /* ---------- TABLET / ESCRITORIO: tabla ---------- */
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={true}
              style={styles.tablaScrollHorizontal}
              contentContainerStyle={styles.tablaScrollContent}
            >
              <View style={styles.contenedorTabla}>
                <View style={styles.filaCabeceraTabla}>
                  <View style={[styles.celdaCabecera, styles.colFecha]}>
                    <Text style={styles.textoCabeceraTabla}>FECHA</Text>
                  </View>
                  <View style={[styles.celdaCabecera, styles.colBeneficiario]}>
                    <Text style={styles.textoCabeceraTabla}>BENEFICIARIO</Text>
                  </View>
                  <View style={[styles.celdaCabecera, styles.colConcepto]}>
                    <Text style={styles.textoCabeceraTabla}>CONCEPTO</Text>
                  </View>
                  <View style={[styles.celdaCabecera, styles.colMedioPago]}>
                    <Text style={styles.textoCabeceraTabla}>MEDIO DE PAGO</Text>
                  </View>
                  <View style={[styles.celdaCabecera, styles.colMonto]}>
                    <Text style={[styles.textoCabeceraTabla, { textAlign: 'right' }]}>MONTO</Text>
                  </View>
                  <View style={[styles.celdaCabecera, styles.colAcciones]}>
                    <Text style={[styles.textoCabeceraTabla, { textAlign: 'center' }]}>ACCIONES</Text>
                  </View>
                </View>

                <ScrollView
                  style={styles.cuerpoTablaScrollVertical}
                  nestedScrollEnabled={true}
                  showsVerticalScrollIndicator={true}
                >
                  {egresosFiltrados.map((item, indice) => {
                    const esPar = indice % 2 === 0;
                    return (
                      <View
                        key={item.id}
                        style={[styles.filaTabla, esPar ? styles.filaPar : styles.filaImpar]}
                      >
                        <View style={[styles.celdaCuerpo, styles.colFecha]}>
                          <Text style={styles.textoFecha}>{formatearFechaVisual(item.fecha)}</Text>
                        </View>

                        <View style={[styles.celdaCuerpo, styles.colBeneficiario]}>
                          <Text style={styles.textoBeneficiario} numberOfLines={1}>
                            {item.nombreReceptor}
                          </Text>
                          {renderDatosBeneficiario(item)}
                        </View>

                        <View style={[styles.celdaCuerpo, styles.colConcepto]}>
                          <Text style={styles.textoConcepto} numberOfLines={2}>
                            {item.descripcion}
                          </Text>
                        </View>

                        <View style={[styles.celdaCuerpo, styles.colMedioPago]}>
                          <View style={styles.badgeMedioPago}>
                            <Text style={styles.textoBadgeMedioPago}>{item.tipoPago}</Text>
                          </View>
                          {Boolean(item.numeroOperacion) && (
                            <Text style={styles.textoNumeroOp} numberOfLines={1}>
                              Op: {item.numeroOperacion}
                            </Text>
                          )}
                        </View>

                        <View style={[styles.celdaCuerpo, styles.colMonto]}>
                          <Text style={styles.textoMontoEgreso}>- S/ {formatMoney(item.monto)}</Text>
                        </View>

                        <View style={[styles.celdaCuerpo, styles.colAcciones]}>
                          {renderAcciones(item)}
                        </View>
                      </View>
                    );
                  })}
                </ScrollView>

                {/* Pie de tabla con total */}
                <View style={styles.filaPieTabla}>
                  <View style={[styles.celdaCuerpo, styles.colFecha]}>
                    <Text style={styles.textoPieTotalLabel}>TOTAL</Text>
                  </View>
                  <View style={[styles.celdaCuerpo, styles.colBeneficiario]} />
                  <View style={[styles.celdaCuerpo, styles.colConcepto]} />
                  <View style={[styles.celdaCuerpo, styles.colMedioPago]} />
                  <View style={[styles.celdaCuerpo, styles.colMonto]}>
                    <Text style={styles.textoPieTotalMonto}>- S/ {formatMoney(metricas.total)}</Text>
                  </View>
                  <View style={[styles.celdaCuerpo, styles.colAcciones]} />
                </View>
              </View>
            </ScrollView>
          )}
        </View>
      </ScrollView>

      {/* ======================================================== */}
      {/* MODAL: BUSCAR Y FILTRAR EGRESOS                          */}
      {/* ======================================================== */}
      <AppModal legacyContent
        visible={modalFiltrosVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={handleCerrarModalFiltros}
      >
        <View style={styles.overlayModal}>
          <Pressable style={StyleSheet.absoluteFill} onPress={handleCerrarModalFiltros} accessibilityLabel="Cerrar modal" />
          <View style={styles.tarjetaModalFiltros}>
            <View style={styles.encabezadoModalFiltros}>
              <Text style={styles.tituloModalFiltros}>Buscar egresos</Text>
              <TouchableOpacity
                style={styles.botonCerrarModal}
                onPress={handleCerrarModalFiltros}
                accessibilityLabel="Cerrar modal"
              >
                <X size={18} color={COLORES.textoPrincipal} />
              </TouchableOpacity>
            </View>

            <ScrollView
              contentContainerStyle={styles.cuerpoModalFiltros}
              showsVerticalScrollIndicator={true}
              keyboardShouldPersistTaps="handled"
            >
              {/* Campo Buscar */}
              <View style={styles.grupoCampoFiltro}>
                <Text style={styles.etiquetaCampoModal}>Buscar</Text>
                <View style={styles.cajaInputConIcono}>
                  <Search size={16} color={COLORES.textoSecundario} />
                  <TextInput
                    style={styles.inputTextoFiltro}
                    placeholder="Nombre, DNI, concepto o N° de operación"
                    placeholderTextColor="#94A3B8"
                    value={tempTexto}
                    onChangeText={setTempTexto}
                    onSubmitEditing={handleAplicarFiltros}
                  />
                  {Boolean(tempTexto) && (
                    <TouchableOpacity onPress={() => setTempTexto('')} hitSlop={8}>
                      <X size={14} color={COLORES.textoSecundario} />
                    </TouchableOpacity>
                  )}
                </View>
              </View>

              {/* Fechas */}
              <View style={styles.grupoCampoFiltro}>
                <Text style={styles.etiquetaCampoModal}>Fechas</Text>

                <View style={styles.filaAtajosFechas}>
                  {PRESETS_FECHAS.map((preset) => {
                    const estaActivo = tempPreset === preset.id;
                    return (
                      <TouchableOpacity
                        key={preset.id}
                        style={[
                          styles.botonAtajoFecha,
                          estaActivo && styles.botonAtajoFechaActivo,
                        ]}
                        onPress={() => handleSeleccionarPreset(preset.id)}
                        activeOpacity={0.7}
                      >
                        <Text
                          style={[
                            styles.textoBotonAtajoFecha,
                            estaActivo && styles.textoBotonAtajoFechaActivo,
                          ]}
                        >
                          {preset.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <View style={styles.filaDesdeHasta}>
                  <View style={styles.columnaFecha}>
                    <Text style={styles.subetiquetaFecha}>Desde</Text>
                    <DateInput
                      value={tempDesde}
                      onChangeText={handleCambiarDesde}
                      placeholder="dd/mm/aaaa"
                      compact
                      allowClear
                      containerStyle={{ marginVertical: 0 }}
                    />
                  </View>

                  <View style={styles.columnaFecha}>
                    <Text style={styles.subetiquetaFecha}>Hasta</Text>
                    <DateInput
                      value={tempHasta}
                      onChangeText={handleCambiarHasta}
                      placeholder="dd/mm/aaaa"
                      compact
                      allowClear
                      containerStyle={{ marginVertical: 0 }}
                    />
                  </View>
                </View>

                {Boolean(tempErrorFecha) && (
                  <View style={styles.cajaErrorFechas}>
                    <Text style={styles.textoErrorFechas}>{tempErrorFecha}</Text>
                  </View>
                )}
              </View>

              {/* Medio de pago */}
              <View style={styles.grupoCampoFiltro}>
                <Text style={styles.etiquetaCampoModal}>Medio de pago</Text>
                <TouchableOpacity
                  style={styles.selectorDesplegable}
                  onPress={() => setSelectorTipoAbierto(!selectorTipoAbierto)}
                  activeOpacity={0.8}
                >
                  <Text style={styles.textoSelectorDesplegable}>
                    {labelMedioPagoSeleccionado}
                  </Text>
                  <ChevronDown size={16} color={COLORES.textoSecundario} />
                </TouchableOpacity>

                {selectorTipoAbierto && (
                  <View style={styles.menuOpcionesDesplegable}>
                    <TouchableOpacity
                      style={[
                        styles.opcionDesplegable,
                        tempTipo === 'todos' && styles.opcionDesplegableSeleccionada,
                      ]}
                      onPress={() => {
                        setTempTipo('todos');
                        setSelectorTipoAbierto(false);
                      }}
                    >
                      <Text
                        style={[
                          styles.textoOpcionDesplegable,
                          tempTipo === 'todos' && styles.textoOpcionSeleccionada,
                        ]}
                      >
                        Todos
                      </Text>
                      {tempTipo === 'todos' && <Check size={14} color={COLORES.verdePrincipal} />}
                    </TouchableOpacity>

                    {TIPOS_PAGO_EGRESO.map((tp) => {
                      const esSeleccionado = tempTipo.toLowerCase() === tp.id.toLowerCase();
                      return (
                        <TouchableOpacity
                          key={tp.id}
                          style={[
                            styles.opcionDesplegable,
                            esSeleccionado && styles.opcionDesplegableSeleccionada,
                          ]}
                          onPress={() => {
                            setTempTipo(tp.id);
                            setSelectorTipoAbierto(false);
                          }}
                        >
                          <Text
                            style={[
                              styles.textoOpcionDesplegable,
                              esSeleccionado && styles.textoOpcionSeleccionada,
                            ]}
                          >
                            {tp.label}
                          </Text>
                          {esSeleccionado && <Check size={14} color={COLORES.verdePrincipal} />}
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                )}
              </View>
            </ScrollView>

            <View style={styles.pieModalFiltros}>
              <TouchableOpacity
                style={styles.botonLimpiarModal}
                onPress={handleLimpiarFiltrosModal}
                activeOpacity={0.7}
              >
                <Text style={styles.textoBotonLimpiarModal}>Limpiar filtros</Text>
              </TouchableOpacity>

              <View style={styles.accionesDerechaPieModal}>
                <TouchableOpacity
                  style={styles.botonCancelarModal}
                  onPress={handleCerrarModalFiltros}
                  activeOpacity={0.7}
                >
                  <Text style={styles.textoBotonCancelarModal}>Cancelar</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.botonBuscarModal}
                  onPress={handleAplicarFiltros}
                  activeOpacity={0.85}
                >
                  <Text style={styles.textoBotonBuscarModal}>Buscar</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </View>
      </AppModal>

      {/* ======================================================== */}
      {/* MODAL: REGISTRAR NUEVO EGRESO                            */}
      {/* ======================================================== */}
      <AppModal legacyContent
        visible={modalCrearVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => !guardando && setModalCrearVisible(false)}
      >
        <View style={styles.overlayModal}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => !guardando && setModalCrearVisible(false)} accessibilityLabel="Cerrar modal" />
          <View style={styles.tarjetaModalNuevoEgreso}>
            <View style={styles.encabezadoModalNuevoEgreso}>
              <View style={{ flex: 1, marginRight: 10 }}>
                <Text style={styles.tituloModalNuevoEgreso}>Registrar nuevo egreso</Text>
                <Text style={styles.subtituloModalNuevoEgreso}>
                  Complete los datos de la salida de dinero y la persona beneficiaria
                </Text>
              </View>
              <TouchableOpacity
                style={styles.botonCerrarModal}
                onPress={() => !guardando && setModalCrearVisible(false)}
                disabled={guardando}
                accessibilityLabel="Cerrar modal"
              >
                <X size={18} color={COLORES.textoPrincipal} />
              </TouchableOpacity>
            </View>

            <ScrollView
              contentContainerStyle={styles.cuerpoModalNuevoEgreso}
              showsVerticalScrollIndicator={true}
              keyboardShouldPersistTaps="handled"
            >
              {/* Fecha, Monto y N° de Operación */}
              <View style={styles.rejillaFormulario}>
                <View style={styles.columnaCampoFormulario}>
                  <Text style={styles.etiquetaCampoFormulario}>
                    Fecha del egreso <Text style={styles.asteriscoRequerido}>*</Text>
                  </Text>
                  <DateInput
                    value={fecha}
                    onChangeText={setFecha}
                    placeholder="dd/mm/aaaa"
                    compact
                    required
                    containerStyle={{ marginVertical: 0 }}
                  />
                </View>

                <View style={styles.columnaCampoFormulario}>
                  <Text style={styles.etiquetaCampoFormulario}>
                    Monto (S/) <Text style={styles.asteriscoRequerido}>*</Text>
                  </Text>
                  <View style={styles.cajaInputFormulario}>
                    <Text style={styles.prefijoMoneda}>S/</Text>
                    <TextInput
                      style={[styles.inputFormulario, { fontWeight: '700', color: COLORES.textoPrincipal }]}
                      placeholder="0.00"
                      value={monto}
                      onChangeText={setMonto}
                      keyboardType="numeric"
                      placeholderTextColor="#94A3B8"
                    />
                  </View>
                </View>

                <View style={styles.columnaCampoFormulario}>
                  <Text style={styles.etiquetaCampoFormulario}>N° Operación / Referencia</Text>
                  <View style={styles.cajaInputFormulario}>
                    <Hash size={16} color={COLORES.textoSecundario} />
                    <TextInput
                      style={styles.inputFormulario}
                      placeholder="Ej: OP-9847221"
                      value={numeroOperacion}
                      onChangeText={setNumeroOperacion}
                      placeholderTextColor="#94A3B8"
                    />
                  </View>
                </View>
              </View>

              {/* Descripción / Concepto */}
              <View style={styles.grupoCampoIndividual}>
                <Text style={styles.etiquetaCampoFormulario}>
                  Descripción / Concepto del egreso <Text style={styles.asteriscoRequerido}>*</Text>
                </Text>
                <View style={styles.cajaInputFormulario}>
                  <FileText size={16} color={COLORES.textoSecundario} />
                  <TextInput
                    style={styles.inputFormulario}
                    placeholder="Ej: Pago de honorarios topografía, materiales de obra, servicios..."
                    value={descripcion}
                    onChangeText={setDescripcion}
                    placeholderTextColor="#94A3B8"
                  />
                </View>
              </View>

              {/* Medio de pago */}
              <View style={styles.grupoCampoIndividual}>
                <Text style={styles.etiquetaCampoFormulario}>
                  Medio de pago <Text style={styles.asteriscoRequerido}>*</Text>
                </Text>
                <View style={styles.contenedorPildorasPago}>
                  {TIPOS_PAGO_EGRESO.map((tp) => {
                    const IconComp = tp.icon;
                    const esSeleccionado = tipoPago === tp.id;
                    return (
                      <TouchableOpacity
                        key={tp.id}
                        style={[
                          styles.pildoraMedioPagoFormulario,
                          esSeleccionado && {
                            borderColor: COLORES.verdePrincipal,
                            backgroundColor: COLORES.fondoSeleccion,
                          },
                        ]}
                        onPress={() => setTipoPago(tp.id)}
                        activeOpacity={0.7}
                      >
                        <IconComp
                          size={15}
                          color={esSeleccionado ? COLORES.verdePrincipal : COLORES.textoSecundario}
                        />
                        <Text
                          style={[
                            styles.textoPildoraMedioPago,
                            esSeleccionado && {
                              color: COLORES.verdePrincipal,
                              fontWeight: '700',
                            },
                          ]}
                        >
                          {tp.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {/* Datos del receptor */}
              <View style={styles.panelDatosReceptor}>
                <View style={styles.encabezadoDatosReceptor}>
                  <User size={16} color={COLORES.verdePrincipal} />
                  <Text style={styles.tituloDatosReceptor}>
                    Datos de la persona que recibe el dinero
                  </Text>
                </View>

                <View style={styles.rejillaFormulario}>
                  <View style={styles.columnaCampoFormulario}>
                    <Text style={styles.etiquetaCampoFormulario}>
                      Nombre completo <Text style={styles.asteriscoRequerido}>*</Text>
                    </Text>
                    <View style={styles.cajaInputFormulario}>
                      <User size={16} color={COLORES.textoSecundario} />
                      <TextInput
                        style={styles.inputFormulario}
                        placeholder="Ej: Juan Perez Alva"
                        value={nombreReceptor}
                        onChangeText={setNombreReceptor}
                        placeholderTextColor="#94A3B8"
                      />
                    </View>
                  </View>

                  <View style={styles.columnaCampoFormulario}>
                    <Text style={styles.etiquetaCampoFormulario}>DNI / RUC</Text>
                    <View style={styles.cajaInputFormulario}>
                      <CreditCard size={16} color={COLORES.textoSecundario} />
                      <TextInput
                        style={styles.inputFormulario}
                        placeholder="Ej: 45892147"
                        value={dniReceptor}
                        onChangeText={setDniReceptor}
                        keyboardType="numeric"
                        placeholderTextColor="#94A3B8"
                      />
                    </View>
                  </View>

                  <View style={styles.columnaCampoFormulario}>
                    <Text style={styles.etiquetaCampoFormulario}>Número de celular</Text>
                    <View style={styles.cajaInputFormulario}>
                      <Phone size={16} color={COLORES.textoSecundario} />
                      <TextInput
                        style={styles.inputFormulario}
                        placeholder="Ej: 987654321"
                        value={celularReceptor}
                        onChangeText={setCelularReceptor}
                        keyboardType="phone-pad"
                        placeholderTextColor="#94A3B8"
                      />
                    </View>
                  </View>
                </View>
              </View>
            </ScrollView>

            <View style={styles.pieModalNuevoEgreso}>
              <TouchableOpacity
                style={styles.botonLimpiarModal}
                onPress={handleLimpiarFormulario}
                disabled={guardando}
              >
                <RotateCcw size={14} color={COLORES.textoSecundario} />
                <Text style={styles.textoBotonLimpiarModal}>Limpiar</Text>
              </TouchableOpacity>

              <View style={styles.accionesDerechaPieModal}>
                <TouchableOpacity
                  style={styles.botonCancelarModal}
                  onPress={() => setModalCrearVisible(false)}
                  disabled={guardando}
                >
                  <Text style={styles.textoBotonCancelarModal}>Cancelar</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.botonGuardarEgreso}
                  onPress={handleGuardarEgreso}
                  disabled={guardando}
                  activeOpacity={0.85}
                >
                  {guardando ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <>
                      <CheckCircle2 size={16} color="#FFFFFF" strokeWidth={2.2} />
                      <Text style={styles.textoBotonGuardarEgreso}>Guardar egreso</Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </View>
      </AppModal>

      {/* ======================================================== */}
      {/* MODAL DE RECIBO / COMPROBANTE DE EGRESO                  */}
      {/* ======================================================== */}
      {egresoSeleccionado && (
        <AppModal legacyContent
          visible={reciboModalVisible}
          transparent={true}
          animationType="fade"
          onRequestClose={() => setReciboModalVisible(false)}
        >
          <View style={[styles.overlayModal, { padding: 0 }]}>
            {/* El scroll evita que el recibo quede cortado en pantallas bajas */}
            <ScrollView
              style={StyleSheet.absoluteFill}
              contentContainerStyle={styles.scrollRecibo}
              showsVerticalScrollIndicator={false}
            >
              <Pressable style={StyleSheet.absoluteFill} onPress={() => setReciboModalVisible(false)} accessibilityLabel="Cerrar recibo" />
              <View nativeID="print-recibo-egreso" style={styles.tarjetaRecibo}>
                <View style={styles.encabezadoRecibo}>
                  <View>
                    <Text style={styles.marcaRecibo}>GeoVentas Inmobiliaria</Text>
                    <Text style={styles.submarcaRecibo}>RUC: 20608945123 • Terrenos que construyen historias</Text>
                  </View>
                  <View style={styles.cajitaNumeroRecibo}>
                    <Text style={styles.etiquetaNumeroRecibo}>RECIBO DE EGRESO N°</Text>
                    <Text style={styles.valorNumeroRecibo}>EGR-{String(egresoSeleccionado.id).padStart(6, '0')}</Text>
                  </View>
                </View>

                <View style={styles.cuerpoRecibo}>
                  <View style={styles.filaDetalleRecibo}>
                    <Text style={styles.etiquetaDetalleRecibo}>Fecha de emisión:</Text>
                    <Text style={styles.valorDetalleRecibo}>{formatearFechaVisual(egresoSeleccionado.fecha)}</Text>
                  </View>

                  <View style={styles.filaDetalleRecibo}>
                    <Text style={styles.etiquetaDetalleRecibo}>Entregado a:</Text>
                    <Text style={[styles.valorDetalleRecibo, { fontWeight: '700' }]}>
                      {egresoSeleccionado.nombreReceptor}
                    </Text>
                  </View>

                  <View style={styles.filaDetalleRecibo}>
                    <Text style={styles.etiquetaDetalleRecibo}>Documento (DNI/RUC):</Text>
                    <Text style={styles.valorDetalleRecibo}>{egresoSeleccionado.dniReceptor || 'No especificado'}</Text>
                  </View>

                  <View style={styles.filaDetalleRecibo}>
                    <Text style={styles.etiquetaDetalleRecibo}>Teléfono de contacto:</Text>
                    <Text style={styles.valorDetalleRecibo}>{egresoSeleccionado.celularReceptor || 'No especificado'}</Text>
                  </View>

                  <View style={styles.filaDetalleRecibo}>
                    <Text style={styles.etiquetaDetalleRecibo}>Forma de pago:</Text>
                    <Text style={styles.valorDetalleRecibo}>
                      {egresoSeleccionado.tipoPago} {egresoSeleccionado.numeroOperacion ? `(Op: ${egresoSeleccionado.numeroOperacion})` : ''}
                    </Text>
                  </View>

                  <View style={[styles.filaDetalleRecibo, { borderBottomWidth: 0 }]}>
                    <Text style={styles.etiquetaDetalleRecibo}>Por concepto de:</Text>
                    <Text style={[styles.valorDetalleRecibo, { lineHeight: 18 }]}>
                      {egresoSeleccionado.descripcion}
                    </Text>
                  </View>

                  <View style={styles.bannerMontoRecibo}>
                    <View style={{ flex: 1, minWidth: 160 }}>
                      <Text style={styles.etiquetaImporteLetras}>Importe en letras:</Text>
                      <Text style={styles.textoImporteLetras}>{numeroALetras(Number(egresoSeleccionado.monto))}</Text>
                    </View>
                    <View style={styles.cajaMontoDestacado}>
                      <Text style={styles.textoMontoDestacado}>S/ {formatMoney(egresoSeleccionado.monto)}</Text>
                    </View>
                  </View>

                  <View style={styles.filaFirmasRecibo}>
                    <View style={styles.columnaFirma}>
                      <View style={styles.lineaFirma} />
                      <Text style={styles.textoFirma}>Autorizado por (Administración)</Text>
                    </View>
                    <View style={styles.columnaFirma}>
                      <View style={styles.lineaFirma} />
                      <Text style={styles.textoFirma}>Firma / Conformidad del Receptor</Text>
                    </View>
                  </View>
                </View>

                <View nativeID="print-hide-recibo-egreso-actions" style={styles.pieRecibo}>
                  <TouchableOpacity
                    style={styles.botonImprimirRecibo}
                    onPress={handleImprimir}
                    activeOpacity={0.85}
                  >
                    <Printer size={16} color="#FFFFFF" />
                    <Text style={styles.textoBotonImprimirRecibo}>Imprimir comprobante</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.botonCerrarRecibo}
                    onPress={() => setReciboModalVisible(false)}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.textoBotonCerrarRecibo}>Cerrar</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </ScrollView>
          </View>
        </AppModal>
      )}

      {/* Modal Estándar de Alertas y Confirmaciones */}
      <CustomModal
        visible={alertVisible}
        title={alertTitle}
        message={alertMessage}
        type={alertType}
        details={alertDetails}
        showCancel={showCancel}
        confirmText={showCancel ? 'SÍ, ELIMINAR' : 'ENTENDIDO'}
        cancelText="Cancelar"
        onConfirm={() => {
          setAlertVisible(false);
          if (showCancel) {
            handleEjecutarEliminar();
          }
        }}
        onClose={() => {
          setAlertVisible(false);
          setPendingDeleteId(null);
        }}
      />
    </View>
  );
}