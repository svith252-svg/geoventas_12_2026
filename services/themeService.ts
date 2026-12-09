/**
 * ============================================================================
 * SERVICIO CENTRALIZADO DE TEMAS - GEOVENTAS v5.0
 * SISTEMA PROFESIONAL DE TEMAS CON ARQUITECTURA DE TOKENS SEMÁNTICOS
 * ============================================================================
 * Administra los 5 temas oficiales de la plataforma (Ecológico, Azul Corporativo,
 * DulceArte / Chocolate & Rose, Mi Tienda Online / Indigo & Neón, y Tema Oscuro).
 * Garantiza persistencia, sincronización con DOM web, accesibilidad WCAG AA y
 * reactividad en toda la jerarquía de componentes mediante el hook useTheme.
 * ============================================================================
 */

import React, { useState, useEffect, useMemo } from 'react';
import { Platform } from 'react-native';
import {
  Colors,
  TokensTema,
  oscurecer,
  aclarar,
  tintarSobre,
} from '../constants/Colors';

export type ThemeType = 'oscuro' | 'ecologico' | 'azul' | 'reposteria' | 'tienda_online';

export interface ThemeColorSwatch {
  name: string;
  hex: string;
}

export interface ThemeConfig {
  id: ThemeType;
  name: string;
  tagline: string;
  description: string;
  swatches: ThemeColorSwatch[];
  primaryColor: string;
  accentColor: string;
  backgroundColor: string;
  headerBg: string;
  sidebarBg: string;
  sidebarBorder: string;
  cardColor: string;
  borderColor: string;
  textColor: string;
  textSecondary: string;
  bannerBg: string;
  swatchBg: string;
  backBtnBg: string;
  backBtnBorder: string;
  backBtnText: string;
  tokens: TokensTema;
}

const STORAGE_KEY = '@geoventas_tema_seleccionado';
const listeners: Array<(theme: ThemeType) => void> = [];

// ----------------------------------------------------------------------------
// Fábrica de Tokens Semánticos para Temas
// ----------------------------------------------------------------------------

interface ParametrosTema {
  id: ThemeType;
  nombre: string;
  lema: string;
  descripcion: string;
  fondo: string;
  superficie: string;
  superficieElevada?: string;
  superficieSuave: string;
  borde: string;
  bordeFuerte: string;
  overlay?: string;
  texto: string;
  textoSuave: string;
  textoDeshabilitado?: string;
  primario: string;
  textoSobrePrimario?: string;
  acento: string;
  anilloFoco?: string;
  barraFondo: string;
  barraTexto: string;
  barraTextoSuave: string;
  barraIndicador: string;
  barraItemHover?: string;
  barraItemActivoFondo?: string;
  barraItemActivoTexto?: string;
  barraBorde?: string;
  barraTarjetaUsuario?: string;
  cabeceraFondo?: string;
  cabeceraBorde?: string;
  controlCabeceraFondo?: string;
  controlCabeceraBorde?: string;
  controlCabeceraIcono?: string;
  controlCabeceraHover?: string;
  pieFondo?: string;
  pieBorde?: string;
  pieTexto?: string;
  campoFondo?: string;
  campoBorde?: string;
  campoBordeFoco?: string;
  campoPlaceholder?: string;
  campoDeshabilitado?: string;
  tablaCabeceraFondo?: string;
  tablaCabeceraTexto?: string;
  tablaFilaAlterna?: string;
  tablaFilaHover?: string;
  tablaBorde?: string;
  seleccionFondo?: string;
  seleccionTexto?: string;
  serie1: string;
  serie2: string;
  serie3: string;
  serie4: string;
  serie5: string;
  serie6: string;
  sombraSuave?: string;
  sombraMedia?: string;
  exito: string;
  exitoSuave?: string;
  advertencia: string;
  advertenciaSuave?: string;
  error: string;
  errorSuave?: string;
  info: string;
  infoSuave?: string;
  fondoDeshabilitado?: string;
  sombraLogo?: string;
  esOscuro?: boolean;
}

function crearConfiguracionTema(p: ParametrosTema): ThemeConfig {
  const esOscuro = Boolean(p.esOscuro);
  const textoSobrePrim = p.textoSobrePrimario || '#FFFFFF';

  // Cálculos dinámicos de derivados
  const primarioHov = esOscuro ? aclarar(p.primario, 0.08) : oscurecer(p.primario, 0.10);
  const primarioPres = esOscuro ? aclarar(p.primario, 0.16) : oscurecer(p.primario, 0.18);
  const primarioSuave = tintarSobre(p.primario, p.superficie, esOscuro ? 0.15 : 0.10);

  const ratioSuave = esOscuro ? 0.15 : 0.10;
  const exitoSuave = p.exitoSuave || tintarSobre(p.exito, p.superficie, ratioSuave);
  const advertenciaSuave = p.advertenciaSuave || tintarSobre(p.advertencia, p.superficie, ratioSuave);
  const errorSuave = p.errorSuave || tintarSobre(p.error, p.superficie, ratioSuave);
  const infoSuave = p.infoSuave || tintarSobre(p.info, p.superficie, ratioSuave);

  const tokens: TokensTema = {
    // 1. Base y Superficies
    fondo: p.fondo,
    superficie: p.superficie,
    superficieElevada: p.superficieElevada || p.superficie,
    superficieSuave: p.superficieSuave,
    fondoDeshabilitado: p.fondoDeshabilitado || (esOscuro ? '#2B3340' : tintarSobre(p.superficieSuave, p.superficie, 0.60)),
    sombraLogo: p.sombraLogo || (esOscuro ? 'rgba(0, 0, 0, 0.35)' : undefined),
    borde: p.borde,
    border: p.borde,
    bordeFuerte: p.bordeFuerte,
    overlay: p.overlay || (esOscuro ? 'rgba(0, 0, 0, 0.70)' : 'rgba(15, 27, 45, 0.45)'),

    // 2. Textos
    texto: p.texto,
    textoSuave: p.textoSuave,
    textoDeshabilitado: p.textoDeshabilitado || (esOscuro ? '#6B7280' : '#8E9BB0'),
    textoSobrePrimario: textoSobrePrim,
    textoEnlace: p.primario,

    // 3. Marca
    primario: p.primario,
    primarioHover: primarioHov,
    primarioPresionado: primarioPres,
    primarioSuave,
    acento: p.acento,

    // 4. Estados Semánticos
    exito: p.exito,
    exitoSuave,
    textoSobreExito: '#FFFFFF',
    advertencia: p.advertencia,
    advertenciaSuave,
    textoSobreAdvertencia: '#FFFFFF',
    error: p.error,
    errorSuave,
    textoSobreError: '#FFFFFF',
    info: p.info,
    infoSuave,
    textoSobreInfo: '#FFFFFF',

    // 5. Barra Lateral
    barraFondo: p.barraFondo,
    barraTexto: p.barraTexto,
    barraTextoSuave: p.barraTextoSuave,
    barraItemHover: p.barraItemHover || 'rgba(255, 255, 255, 0.08)',
    barraItemActivoFondo: p.barraItemActivoFondo || 'rgba(255, 255, 255, 0.14)',
    barraItemActivoTexto: p.barraItemActivoTexto || '#FFFFFF',
    barraIndicador: p.barraIndicador,
    barraBorde: p.barraBorde || 'rgba(255, 255, 255, 0.12)',
    barraTarjetaUsuario: p.barraTarjetaUsuario || (esOscuro ? '#07080B' : oscurecer(p.barraFondo, 0.20)),

    // 6. Cabecera y Pie
    cabeceraFondo: p.cabeceraFondo || p.fondo,
    cabeceraBorde: p.cabeceraBorde || p.borde,
    controlCabeceraFondo: p.controlCabeceraFondo || 'transparent',
    controlCabeceraBorde: p.controlCabeceraBorde || p.borde,
    controlCabeceraIcono: p.controlCabeceraIcono || p.texto,
    controlCabeceraHover: p.controlCabeceraHover || p.superficieSuave,
    pieFondo: p.pieFondo || p.fondo,
    pieBorde: p.pieBorde || p.borde,
    pieTexto: p.pieTexto || p.textoSuave,

    // 7. Campos de Entrada
    campoFondo: p.campoFondo || p.superficie,
    campoBorde: p.campoBorde || p.bordeFuerte,
    campoBordeFoco: p.campoBordeFoco || p.primario,
    campoPlaceholder: p.campoPlaceholder || p.textoSuave,
    campoDeshabilitado: p.campoDeshabilitado || p.superficieSuave,

    // 8. Tablas
    tablaCabeceraFondo: p.tablaCabeceraFondo || p.superficieSuave,
    tablaCabeceraTexto: p.tablaCabeceraTexto || p.texto,
    tablaFilaAlterna: p.tablaFilaAlterna || (esOscuro ? '#13161C' : tintarSobre(p.fondo, p.superficie, 0.40)),
    tablaFilaHover: p.tablaFilaHover || (esOscuro ? '#1E222B' : p.fondo),
    tablaBorde: p.tablaBorde || p.borde,

    // 9. Foco y Selección
    anilloFoco: p.anilloFoco || p.primario,
    seleccionTexto: p.seleccionTexto || p.texto,
    seleccionFondo: p.seleccionFondo || (esOscuro ? '#2A3B66' : tintarSobre(p.primario, p.superficie, 0.20)),

    // 10. Gráficos
    serie1: p.serie1,
    serie2: p.serie2,
    serie3: p.serie3,
    serie4: p.serie4,
    serie5: p.serie5,
    serie6: p.serie6,

    // 11. Sombras
    sombraSuave: p.sombraSuave || (esOscuro ? 'none' : '0 1px 3px rgba(0, 0, 0, 0.06)'),
    sombraMedia: p.sombraMedia || (esOscuro ? '0 4px 12px rgba(0, 0, 0, 0.50)' : '0 4px 12px rgba(0, 0, 0, 0.08)'),
  };

  return {
    id: p.id,
    name: p.nombre,
    tagline: p.lema,
    description: p.descripcion,
    // Muestras oficiales obtenidas directamente de los tokens para evitar duplicación
    swatches: [
      { name: 'Barra Lateral', hex: tokens.barraFondo },
      { name: 'Color Primario', hex: tokens.primario },
      { name: 'Fondo Pantalla', hex: tokens.fondo },
      { name: 'Color Acento', hex: tokens.acento },
    ],
    primaryColor: tokens.primario,
    accentColor: tokens.acento,
    backgroundColor: tokens.fondo,
    headerBg: tokens.cabeceraFondo,
    sidebarBg: tokens.barraFondo,
    sidebarBorder: tokens.barraBorde,
    cardColor: tokens.superficie,
    borderColor: tokens.borde,
    textColor: tokens.texto,
    textSecondary: tokens.textoSuave,
    bannerBg: tokens.superficieSuave,
    swatchBg: tokens.superficieSuave,
    backBtnBg: tokens.controlCabeceraFondo,
    backBtnBorder: tokens.controlCabeceraBorde,
    backBtnText: tokens.controlCabeceraIcono,
    tokens,
  };
}

// ----------------------------------------------------------------------------
// DEFINICIÓN DE LOS 5 TEMAS OFICIALES (Calibrados para WCAG AA)
// ----------------------------------------------------------------------------

export const TEMA_ECOLOGICO: ThemeConfig = crearConfiguracionTema({
  id: 'ecologico',
  nombre: 'Ecológico',
  lema: 'Bosque suave y fresco',
  descripcion: 'Inspirado en la naturaleza y terrenos campestres, fusiona verde bosque profundo, cabeceras limpias y superficies claras con alto contraste.',
  fondo: '#EEF6F0',
  superficie: '#FFFFFF',
  superficieElevada: '#FFFFFF',
  superficieSuave: '#E3F0E7',
  borde: '#D3E5DA',
  bordeFuerte: '#6B8F7B',
  texto: '#12261C',
  textoSuave: '#4B6355',
  primario: '#2D6A4F',
  textoSobrePrimario: '#FFFFFF',
  acento: '#52B788',
  anilloFoco: '#2D6A4F',
  barraFondo: '#1B4332',
  barraTexto: '#E6F2EA',
  barraTextoSuave: '#9DB8A8',
  barraIndicador: '#74C69D',
  barraItemHover: 'rgba(255, 255, 255, 0.08)',
  barraItemActivoFondo: 'rgba(255, 255, 255, 0.14)',
  barraItemActivoTexto: '#FFFFFF',
  barraBorde: 'rgba(255, 255, 255, 0.12)',
  barraTarjetaUsuario: '#133125',
  cabeceraFondo: '#EEF6F0',
  cabeceraBorde: '#D3E5DA',
  controlCabeceraIcono: '#12261C',
  controlCabeceraHover: '#E3F0E7',
  campoFondo: '#FFFFFF',
  campoBorde: '#6B8F7B',
  campoBordeFoco: '#2D6A4F',
  campoPlaceholder: '#4B6355',
  campoDeshabilitado: '#E3F0E7',
  tablaCabeceraFondo: '#E3F0E7',
  tablaCabeceraTexto: '#12261C',
  tablaFilaAlterna: '#F7FAF8',
  tablaFilaHover: '#EEF6F0',
  tablaBorde: '#D3E5DA',
  seleccionFondo: '#C7E4D3',
  seleccionTexto: '#12261C',
  serie1: '#2D6A4F',
  serie2: '#52B788',
  serie3: '#B7791F',
  serie4: '#3B82A0',
  serie5: '#8C5E3C',
  serie6: '#7A9E3A',
  exito: '#146C36',
  advertencia: '#9A4505',
  error: '#B01818',
  info: '#1B46BE',
});

export const TEMA_AZUL: ThemeConfig = crearConfiguracionTema({
  id: 'azul',
  nombre: 'Azul Corporativo',
  lema: 'Corporativo, limpio y confiable',
  descripcion: 'Equilibrio corporativo y sereno, con azul zafiro institucional, fondos azulados frescos y excelente definición visual para operaciones bancarias y de ventas.',
  fondo: '#F1F5FB',
  superficie: '#FFFFFF',
  superficieElevada: '#FFFFFF',
  superficieSuave: '#E6EDF8',
  borde: '#D9E2F1',
  bordeFuerte: '#6B82A6',
  texto: '#0F1B2D',
  textoSuave: '#526079',
  primario: '#1D4ED8',
  textoSobrePrimario: '#FFFFFF',
  acento: '#DC2626',
  anilloFoco: '#1D4ED8',
  barraFondo: '#0C2340',
  barraTexto: '#E6EEF9',
  barraTextoSuave: '#9FB3CF',
  barraIndicador: '#60A5FA',
  barraItemHover: 'rgba(255, 255, 255, 0.08)',
  barraItemActivoFondo: 'rgba(255, 255, 255, 0.14)',
  barraItemActivoTexto: '#FFFFFF',
  barraBorde: 'rgba(255, 255, 255, 0.12)',
  barraTarjetaUsuario: '#08172B',
  cabeceraFondo: '#F1F5FB',
  cabeceraBorde: '#D9E2F1',
  controlCabeceraIcono: '#0F1B2D',
  controlCabeceraHover: '#E6EDF8',
  campoFondo: '#FFFFFF',
  campoBorde: '#6B82A6',
  campoBordeFoco: '#1D4ED8',
  campoPlaceholder: '#526079',
  campoDeshabilitado: '#E6EDF8',
  tablaCabeceraFondo: '#E6EDF8',
  tablaCabeceraTexto: '#0F1B2D',
  tablaFilaAlterna: '#F7FAFD',
  tablaFilaHover: '#F1F5FB',
  tablaBorde: '#D9E2F1',
  seleccionFondo: '#BFDBFE',
  seleccionTexto: '#0F1B2D',
  serie1: '#1D4ED8',
  serie2: '#60A5FA',
  serie3: '#DC2626',
  serie4: '#0E7490',
  serie5: '#7C3AED',
  serie6: '#B45309',
  exito: '#146C36',
  advertencia: '#9A4505',
  error: '#B01818',
  info: '#1B46BE',
});

export const TEMA_REPOSTERIA: ThemeConfig = crearConfiguracionTema({
  id: 'reposteria',
  nombre: 'DulceArte / Chocolate & Rose',
  lema: 'Cálido, elegante y distinguido',
  descripcion: 'Paleta refinada y cálida basada en tonos chocolate y rosa frambuesa, ideal para experiencias acogedoras y exclusivas con alto confort visual.',
  fondo: '#FBF6F3',
  superficie: '#FFFFFF',
  superficieElevada: '#FFFFFF',
  superficieSuave: '#F4E9E3',
  borde: '#EADCD4',
  bordeFuerte: '#876E62',
  texto: '#2B1810',
  textoSuave: '#6B5148',
  primario: '#BE123C',
  textoSobrePrimario: '#FFFFFF',
  acento: '#F43F5E',
  anilloFoco: '#BE123C',
  barraFondo: '#2B1810',
  barraTexto: '#F6EAE4',
  barraTextoSuave: '#C4A99D',
  barraIndicador: '#FB7185',
  barraItemHover: 'rgba(255, 255, 255, 0.08)',
  barraItemActivoFondo: 'rgba(255, 255, 255, 0.14)',
  barraItemActivoTexto: '#FFFFFF',
  barraBorde: 'rgba(255, 255, 255, 0.12)',
  barraTarjetaUsuario: '#1F100A',
  cabeceraFondo: '#FBF6F3',
  cabeceraBorde: '#EADCD4',
  controlCabeceraIcono: '#2B1810',
  controlCabeceraHover: '#F4E9E3',
  campoFondo: '#FFFFFF',
  campoBorde: '#876E62',
  campoBordeFoco: '#BE123C',
  campoPlaceholder: '#6B5148',
  campoDeshabilitado: '#F4E9E3',
  tablaCabeceraFondo: '#F4E9E3',
  tablaCabeceraTexto: '#2B1810',
  tablaFilaAlterna: '#FCF9F7',
  tablaFilaHover: '#FBF6F3',
  tablaBorde: '#EADCD4',
  seleccionFondo: '#FECDD3',
  seleccionTexto: '#2B1810',
  serie1: '#BE123C',
  serie2: '#F43F5E',
  serie3: '#8C5E3C',
  serie4: '#B45309',
  serie5: '#0F766E',
  serie6: '#6D28D9',
  exito: '#146C36',
  advertencia: '#9A4505',
  error: '#B01818',
  info: '#1B46BE',
});

export const TEMA_TIENDA_ONLINE: ThemeConfig = crearConfiguracionTema({
  id: 'tienda_online',
  nombre: 'Mi Tienda Online / Indigo & Neón',
  lema: 'Moderno, dinámico y vibrante',
  descripcion: 'Estética tecnológica de alto nivel que combina índigo profundo con sutiles toques cian neón, transmitiendo innovación y agilidad.',
  fondo: '#F5F6FF',
  superficie: '#FFFFFF',
  superficieElevada: '#FFFFFF',
  superficieSuave: '#ECEEFD',
  borde: '#DDE0F7',
  bordeFuerte: '#7378A6',
  texto: '#14163A',
  textoSuave: '#565B85',
  primario: '#4F46E5',
  textoSobrePrimario: '#FFFFFF',
  acento: '#22D3EE',
  anilloFoco: '#4F46E5',
  barraFondo: '#12163A',
  barraTexto: '#E8EAFF',
  barraTextoSuave: '#A5ABD9',
  barraIndicador: '#22D3EE',
  barraItemHover: 'rgba(255, 255, 255, 0.08)',
  barraItemActivoFondo: 'rgba(255, 255, 255, 0.14)',
  barraItemActivoTexto: '#FFFFFF',
  barraBorde: 'rgba(255, 255, 255, 0.12)',
  barraTarjetaUsuario: '#0C0E28',
  cabeceraFondo: '#F5F6FF',
  cabeceraBorde: '#DDE0F7',
  controlCabeceraIcono: '#14163A',
  controlCabeceraHover: '#ECEEFD',
  campoFondo: '#FFFFFF',
  campoBorde: '#7378A6',
  campoBordeFoco: '#4F46E5',
  campoPlaceholder: '#565B85',
  campoDeshabilitado: '#ECEEFD',
  tablaCabeceraFondo: '#ECEEFD',
  tablaCabeceraTexto: '#14163A',
  tablaFilaAlterna: '#FAF9FF',
  tablaFilaHover: '#F5F6FF',
  tablaBorde: '#DDE0F7',
  seleccionFondo: '#C7D2FE',
  seleccionTexto: '#14163A',
  serie1: '#4F46E5',
  serie2: '#22D3EE',
  serie3: '#A855F7',
  serie4: '#F59E0B',
  serie5: '#10B981',
  serie6: '#EF4444',
  exito: '#146C36',
  advertencia: '#9A4505',
  error: '#B01818',
  info: '#1B46BE',
});

export const TEMA_OSCURO: ThemeConfig = crearConfiguracionTema({
  id: 'oscuro',
  nombre: 'Tema Oscuro',
  lema: 'Sobrio, profundo y corporativo',
  descripcion: 'Diseño nocturno profesional de alta legibilidad con fondo grafito (#0F1115), barra lateral (#111318), superficies en capas limpias y acción principal azul corporativo (#2563EB).',
  fondo: '#0F1115',
  superficie: '#181C23',
  superficieElevada: '#222833',
  superficieSuave: '#1F242D',
  borde: '#364152',
  bordeFuerte: '#4B5565',
  overlay: 'rgba(0, 0, 0, 0.70)',
  texto: '#F3F4F6',
  textoSuave: '#B6BECA',
  textoDeshabilitado: '#A8B2C1',
  fondoDeshabilitado: '#2B3340',
  primario: '#2563EB',
  textoSobrePrimario: '#FFFFFF',
  acento: '#3B82F6',
  anilloFoco: '#2563EB',
  barraFondo: '#111318',
  barraTexto: '#F3F4F6',
  barraTextoSuave: '#B6BECA',
  barraIndicador: '#3B82F6',
  barraItemHover: 'rgba(255, 255, 255, 0.06)',
  barraItemActivoFondo: 'rgba(37, 99, 235, 0.16)',
  barraItemActivoTexto: '#FFFFFF',
  barraBorde: '#364152',
  barraTarjetaUsuario: '#0D0F13',
  cabeceraFondo: '#0F1115',
  cabeceraBorde: '#364152',
  controlCabeceraIcono: '#F3F4F6',
  controlCabeceraHover: '#1F242D',
  campoFondo: '#181C23',
  campoBorde: '#4B5565',
  campoBordeFoco: '#2563EB',
  campoPlaceholder: '#B6BECA',
  campoDeshabilitado: '#2B3340',
  tablaCabeceraFondo: '#1F242D',
  tablaCabeceraTexto: '#F3F4F6',
  tablaFilaAlterna: '#14181F',
  tablaFilaHover: '#222833',
  tablaBorde: '#364152',
  seleccionFondo: '#1E3A8A',
  seleccionTexto: '#F3F4F6',
  serie1: '#3B82F6',
  serie2: '#10B981',
  serie3: '#F59E0B',
  serie4: '#EF4444',
  serie5: '#8B5CF6',
  serie6: '#06B6D4',
  exito: '#86EFAC',
  exitoSuave: '#163A2B',
  advertencia: '#FBBF24',
  error: '#F87171',
  info: '#60A5FA',
  sombraLogo: 'rgba(0, 0, 0, 0.35)',
  esOscuro: true,
});

export const TEMAS_DISPONIBLES: Record<ThemeType, ThemeConfig> = {
  ecologico: TEMA_ECOLOGICO,
  azul: TEMA_AZUL,
  reposteria: TEMA_REPOSTERIA,
  tienda_online: TEMA_TIENDA_ONLINE,
  oscuro: TEMA_OSCURO,
};

// ----------------------------------------------------------------------------
// Inyección Dinámica de Variables CSS y Reglas Globales
// ----------------------------------------------------------------------------

export function inyectarEstilosGlobalesTema(themeId: ThemeType, tokens: TokensTema): void {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return;

  const styleId = 'geoventas-estilos-globales-tema';
  let etiquetaEstilo = document.getElementById(styleId) as HTMLStyleElement | null;
  if (!etiquetaEstilo) {
    etiquetaEstilo = document.createElement('style');
    etiquetaEstilo.id = styleId;
    document.head.appendChild(etiquetaEstilo);
  }

  const esOscuro = themeId === 'oscuro';
  const esquemaColor = esOscuro ? 'dark' : 'light';

  const css = `
    /* ========================================================================
       VARIABLES CSS Y SISTEMA DE COLOR DINÁMICO GEOVENTAS - TEMA: ${themeId}
       ======================================================================== */
    :root {
      color-scheme: ${esquemaColor};
      --color-fondo: ${tokens.fondo};
      --color-superficie: ${tokens.superficie};
      --color-superficie-elevada: ${tokens.superficieElevada};
      --color-superficie-suave: ${tokens.superficieSuave};
      --color-borde: ${tokens.borde};
      --color-borde-fuerte: ${tokens.bordeFuerte};
      --color-overlay: ${tokens.overlay};

      --color-scheme: ${esquemaColor};
      --color-brand-primary: ${tokens.primario};
      --color-brand-secondary: ${tokens.primarioPresionado};
      --color-brand-accent: ${tokens.acento};
      --color-brand-bg: ${tokens.fondo};
      --color-brand-text-primary: ${tokens.texto};
      --color-brand-text-secondary: ${tokens.textoSuave};
      --color-fondo-general: ${tokens.fondo};
      --color-borde-fino: ${tokens.borde};
      --color-info: ${tokens.info};
      --color-exito-fondo: ${tokens.exitoSuave};
      --color-alerta: ${tokens.advertencia};
      --color-alerta-fondo: ${tokens.advertenciaSuave};
      --color-peligro: ${tokens.error};
      --color-peligro-fondo: ${tokens.errorSuave};
      --color-info-fondo: ${tokens.infoSuave};
      --color-sidebar-bg: ${tokens.barraFondo};
      --color-sidebar-card: ${tokens.barraTarjetaUsuario};
      --color-sidebar-border: ${tokens.barraBorde};
      --geoventas-sidebar-acento: ${tokens.barraIndicador};
      --geoventas-sidebar-scroll-thumb: ${tokens.barraTextoSuave};
      --geoventas-sidebar-scroll-hover: ${tokens.barraIndicador};

      --color-texto: ${tokens.texto};
      --color-texto-suave: ${tokens.textoSuave};
      --color-texto-deshabilitado: ${tokens.textoDeshabilitado};
      --color-texto-sobre-primario: ${tokens.textoSobrePrimario};
      --color-texto-enlace: ${tokens.textoEnlace};
      --color-fondo-deshabilitado: ${tokens.fondoDeshabilitado || (esOscuro ? '#2B3340' : tokens.superficieSuave)};

      --color-primario: ${tokens.primario};
      --color-primario-hover: ${tokens.primarioHover};
      --color-primario-presionado: ${tokens.primarioPresionado};
      --color-primario-suave: ${tokens.primarioSuave};
      --color-acento: ${tokens.acento};

      --color-exito: ${tokens.exito};
      --color-exito-suave: ${tokens.exitoSuave};
      --color-advertencia: ${tokens.advertencia};
      --color-advertencia-suave: ${tokens.advertenciaSuave};
      --color-error: ${tokens.error};
      --color-error-suave: ${tokens.errorSuave};
      --color-info: ${tokens.info};
      --color-info-suave: ${tokens.infoSuave};

      --color-barra-fondo: ${tokens.barraFondo};
      --color-barra-texto: ${tokens.barraTexto};
      --color-barra-texto-suave: ${tokens.barraTextoSuave};
      --color-barra-item-hover: ${tokens.barraItemHover};
      --color-barra-item-activo-fondo: ${tokens.barraItemActivoFondo};
      --color-barra-item-activo-texto: ${tokens.barraItemActivoTexto};
      --color-barra-indicador: ${tokens.barraIndicador};
      --color-barra-borde: ${tokens.barraBorde};
      --color-barra-tarjeta-usuario: ${tokens.barraTarjetaUsuario};

      --color-cabecera-fondo: ${tokens.cabeceraFondo};
      --color-cabecera-borde: ${tokens.cabeceraBorde};
      --color-control-cabecera-fondo: ${tokens.controlCabeceraFondo};
      --color-control-cabecera-borde: ${tokens.controlCabeceraBorde};
      --color-control-cabecera-icono: ${tokens.controlCabeceraIcono};
      --color-control-cabecera-hover: ${tokens.controlCabeceraHover};
      --color-pie-fondo: ${tokens.pieFondo};
      --color-pie-borde: ${tokens.pieBorde};
      --color-pie-texto: ${tokens.pieTexto};

      --color-campo-fondo: ${tokens.campoFondo};
      --color-campo-borde: ${tokens.campoBorde};
      --color-campo-borde-foco: ${tokens.campoBordeFoco};
      --color-campo-placeholder: ${tokens.campoPlaceholder};
      --color-campo-deshabilitado: ${tokens.campoDeshabilitado};

      --color-tabla-cabecera-fondo: ${tokens.tablaCabeceraFondo};
      --color-tabla-cabecera-texto: ${tokens.tablaCabeceraTexto};
      --color-tabla-fila-alterna: ${tokens.tablaFilaAlterna};
      --color-tabla-fila-hover: ${tokens.tablaFilaHover};
      --color-tabla-borde: ${tokens.tablaBorde};

      --color-anillo-foco: ${tokens.anilloFoco};
      --color-seleccion-texto: ${tokens.seleccionTexto};
      --color-seleccion-fondo: ${tokens.seleccionFondo};

      --sombra-suave: ${tokens.sombraSuave};
      --sombra-media: ${tokens.sombraMedia};
    }

    /* Fondo base de HTML y Body para evitar franjas blancas en overscroll */
    html, body, #root {
      background-color: ${tokens.fondo} !important;
      color: ${tokens.texto};
      color-scheme: ${esquemaColor};
    }

    dialog, [role="dialog"] {
      background-color: ${tokens.superficieElevada};
      color: ${tokens.texto};
      border-color: ${tokens.borde};
    }

    button:focus-visible, [role="button"]:focus-visible, a:focus-visible {
      outline: 2px solid ${tokens.anilloFoco} !important;
      outline-offset: 2px !important;
    }

    /* Selección de texto semántica */
    ::selection {
      background-color: ${tokens.seleccionFondo};
      color: ${tokens.seleccionTexto};
    }

    /* Barras de desplazamiento sutiles acordes con el tema */
    ::-webkit-scrollbar {
      width: 8px;
      height: 8px;
    }
    ::-webkit-scrollbar-track {
      background: transparent;
    }
    ::-webkit-scrollbar-thumb {
      background-color: ${tokens.bordeFuerte};
      border-radius: 4px;
    }
    ::-webkit-scrollbar-thumb:hover {
      background-color: ${tokens.textoSuave};
    }

    /* Mostrar el indicador de navegación solo durante el desplazamiento */
    .lista-navegacion-geoventas {
      scrollbar-width: none !important;
      scrollbar-color: transparent transparent;
    }
    .lista-navegacion-geoventas.desplazando {
      scrollbar-width: thin !important;
      scrollbar-color: rgba(216, 226, 220, 0.45) transparent !important;
    }
    .lista-navegacion-geoventas::-webkit-scrollbar {
      width: 8px;
      height: 8px;
      display: none !important;
    }
    .lista-navegacion-geoventas.desplazando::-webkit-scrollbar {
      display: block !important;
    }
    .lista-navegacion-geoventas::-webkit-scrollbar-track {
      background: transparent;
    }
    .lista-navegacion-geoventas::-webkit-scrollbar-thumb {
      background-color: transparent;
      background-clip: padding-box;
      border: 2px solid transparent;
      border-radius: 9999px;
      transition: background-color 300ms ease;
    }
    .lista-navegacion-geoventas.desplazando::-webkit-scrollbar-thumb {
      background-color: rgba(216, 226, 220, 0.45);
    }
    .lista-navegacion-geoventas.desplazando::-webkit-scrollbar-thumb:hover {
      background-color: rgba(216, 226, 220, 0.70);
    }
    .lista-navegacion-geoventas.desplazando::-webkit-scrollbar-thumb:active {
      background-color: ${tokens.barraIndicador};
    }

    /* Adaptación universal de campos de formulario y controles web */
    input, textarea, select, [role="textbox"], input.css-textinput-11aywtz,
    [role="combobox"], [role="listbox"], [role="option"],
    div[role="combobox"], div[role="listbox"], div[role="option"],
    div:has(> [role="combobox"]), .dropdownModal, .optionsList {
      background-color: ${tokens.campoFondo} !important;
      color: ${tokens.texto} !important;
      border-color: ${tokens.campoBorde} !important;
      color-scheme: ${esquemaColor} !important;
      transition: border-color 0.15s ease, box-shadow 0.15s ease !important;
    }

    input::placeholder, textarea::placeholder {
      color: ${tokens.campoPlaceholder} !important;
      opacity: 1;
    }

    input:disabled, textarea:disabled, select:disabled,
    input[aria-disabled="true"], textarea[aria-disabled="true"], select[aria-disabled="true"] {
      background-color: ${tokens.campoDeshabilitado} !important;
      color: ${tokens.textoDeshabilitado} !important;
      border-color: ${tokens.borde} !important;
    }

    div:has(> input) div,
    div:has(> textarea) div,
    .iconLeft,
    .iconRight,
    .inputIconLeft,
    .eyeIconButton {
      background-color: transparent !important;
    }

    /* Quitar bordes internos dobles en React Native Web */
    input,
    input:focus,
    input:focus-visible,
    textarea,
    textarea:focus,
    textarea:focus-visible,
    input.css-textinput-11aywtz,
    input.css-textinput-11aywtz:focus,
    textarea.css-textinput-11aywtz,
    textarea.css-textinput-11aywtz:focus {
      border: none !important;
      border-width: 0 !important;
      outline: none !important;
      box-shadow: none !important;
      -webkit-box-shadow: none !important;
    }

    /* Combobox abierto o enfocado con color del tema */
    div[role="combobox"]:focus,
    div[role="combobox"][aria-expanded="true"] {
      border-color: ${tokens.primario} !important;
      box-shadow: 0 0 0 3px ${tokens.anilloFoco}40 !important;
      outline: none !important;
    }

    /* Efecto visual al pasar el mouse por las opciones del selector */
    [role="option"],
    div[role="option"],
    select option,
    .optionItem {
      transition: background-color 0.15s ease, border-left-color 0.15s ease, padding-left 0.15s ease !important;
      cursor: pointer !important;
    }

    [role="option"]:hover,
    div[role="option"]:hover,
    select option:hover,
    .optionItem:hover {
      background-color: ${tokens.primarioSuave} !important;
      border-left: 4px solid ${tokens.primario} !important;
      padding-left: 18px !important;
      color: ${tokens.primario} !important;
    }

    [role="option"]:hover *,
    div[role="option"]:hover * {
      color: ${tokens.primario} !important;
    }

    /* Overlays de modal adaptados al tema */
    dialog::backdrop {
      background-color: ${tokens.overlay} !important;
      backdrop-filter: blur(4px) !important;
      -webkit-backdrop-filter: blur(4px) !important;
    }
    .modalOverlay,
    div[style*="background-color: rgba(0, 0, 0, 0.5"] {
      background-color: ${tokens.overlay} !important;
      backdrop-filter: blur(4px) !important;
      -webkit-backdrop-filter: blur(4px) !important;
    }

    /* Autofill del navegador calibrado con el tema */
    input:-webkit-autofill,
    input:-webkit-autofill:hover, 
    input:-webkit-autofill:active,
    input:-webkit-autofill:focus,
    textarea:-webkit-autofill,
    select:-webkit-autofill {
      -webkit-box-shadow: 0 0 0 1000px ${tokens.campoFondo} inset !important;
      box-shadow: 0 0 0 1000px ${tokens.campoFondo} inset !important;
      -webkit-text-fill-color: ${tokens.texto} !important;
      caret-color: ${tokens.texto} !important;
      background-color: ${tokens.campoFondo} !important;
      color: ${tokens.texto} !important;
    }

    /* Transición suave al alternar de tema (150ms a 200ms) */
    @media (prefers-reduced-motion: no-preference) {
      body, #root, [data-theme-area] {
        transition: background-color 180ms ease, color 180ms ease, border-color 180ms ease;
      }
    }
  `;

  etiquetaEstilo.textContent = css;
}

// ----------------------------------------------------------------------------
// Sincronización Completa del Objeto Central Colors
// ----------------------------------------------------------------------------

export function sincronizarObjetoColors(tokens: TokensTema): void {
  // 1. Asignar los tokens semánticos directamente
  Object.assign(Colors, tokens);

  // 2. Sincronizar todos los aliases canónicos y retrocompatibles
  Colors.pageBg = tokens.fondo;
  Colors.bgPage = tokens.fondo;
  Colors.bgLight = tokens.fondo;
  Colors.bgApp = tokens.fondo;
  Colors.background = tokens.fondo;
  Colors.colorFondoGeneral = tokens.fondo;

  Colors.cardBg = tokens.superficie;
  Colors.surface = tokens.superficie;
  Colors.white = tokens.superficie;
  Colors.panelBg = tokens.superficie;
  Colors.colorSuperficie = tokens.superficie;
  const coloresDinamicos = Colors as Record<string, any>;
  coloresDinamicos.bannerBg = tokens.superficieSuave;
  coloresDinamicos.swatchBg = tokens.superficieSuave;

  Colors.border = tokens.borde;
  Colors.borderLight = tokens.borde;
  coloresDinamicos.borderColor = tokens.borde;
  Colors.colorBordeFino = tokens.borde;
  Colors.borderStrong = tokens.bordeFuerte;
  Colors.borderDark = tokens.bordeFuerte;
  Colors.borderFocus = tokens.campoBordeFoco;

  Colors.textDark = tokens.texto;
  Colors.textPrimary = tokens.texto;
  Colors.text = tokens.texto;
  coloresDinamicos.textColor = tokens.texto;
  Colors.colorTextoPrincipal = tokens.texto;
  Colors.textSecondary = tokens.textoSuave;
  Colors.textMuted = tokens.textoSuave;
  Colors.textLabel = tokens.textoSuave;
  Colors.colorTextoSecundario = tokens.textoSuave;
  Colors.textTertiary = tokens.textoDeshabilitado;
  Colors.textPlaceholder = tokens.campoPlaceholder;
  Colors.textAuxiliary = tokens.textoDeshabilitado;
  Colors.textMuted2 = tokens.textoDeshabilitado;
  Colors.textOnPrimary = tokens.textoSobrePrimario;

  Colors.primary = tokens.primario;
  Colors.primary500 = tokens.primario;
  Colors.primary600 = tokens.primario;
  Colors.brandPrimary = tokens.primario;
  Colors.tint = tokens.primario;
  Colors.tertiary = tokens.primario;
  Colors.primary700 = tokens.primarioHover;
  Colors.primaryMedium = tokens.primarioHover;
  Colors.brandSecondary = tokens.primarioHover;
  Colors.primary800 = tokens.primarioPresionado;
  Colors.primaryDark = tokens.primarioPresionado;
  Colors.accentDark = tokens.primarioPresionado;
  Colors.primary50 = tokens.primarioSuave;
  Colors.primaryLight = tokens.primarioSuave;
  Colors.accentLight = tokens.primarioSuave;
  Colors.accentMuted = tokens.primarioSuave;
  Colors.colorVerdeBosque = tokens.primario;
  Colors.colorVerdeBosqueOscuro = tokens.primarioPresionado;
  Colors.colorVerdeMedio = tokens.primarioHover;
  Colors.colorVerdeMentaClaro = tokens.primarioSuave;

  Colors.accent = tokens.acento;
  Colors.brandAccent = tokens.acento;

  Colors.btnPrimaryBg = tokens.primario;
  Colors.btnPrimaryHover = tokens.primarioHover;
  Colors.btnPrimaryText = tokens.textoSobrePrimario;
  Colors.btnSecondaryHover = tokens.primarioSuave;
  Colors.btnSecondaryText = tokens.primario;
  Colors.btnSecondaryBorder = tokens.primario;
  Colors.btnGhostText = tokens.primario;
  Colors.btnGhostHoverBg = tokens.superficieSuave;
  Colors.btnDisabledBg = tokens.fondoDeshabilitado || tokens.campoDeshabilitado || tokens.superficieSuave;
  Colors.btnDisabledText = tokens.textoDeshabilitado;
  Colors.disabledBg = tokens.fondoDeshabilitado || tokens.campoDeshabilitado || tokens.superficieSuave;
  Colors.disabledText = tokens.textoDeshabilitado;
  Colors.btnDeleteBg = tokens.errorSuave;
  Colors.btnDeleteText = tokens.error;
  Colors.btnDeleteHoverBg = tokens.error;
  Colors.btnDeleteHoverText = tokens.textoSobreError || '#FFFFFF';

  Colors.inputBg = tokens.campoFondo;
  Colors.inputBgWhite = tokens.campoFondo;
  Colors.inputBorder = tokens.campoBorde;
  Colors.inputBorderFocus = tokens.campoBordeFoco;
  Colors.inputPlaceholderColor = tokens.campoPlaceholder;
  Colors.inputDisabledBg = tokens.campoDeshabilitado;
  Colors.inputDisabledText = tokens.textoDeshabilitado;
  Colors.inputErrorBorder = tokens.error;
  Colors.inputErrorText = tokens.error;

  Colors.tableHeaderBg = tokens.tablaCabeceraFondo;
  Colors.tableHeaderTextDark = tokens.tablaCabeceraTexto;
  Colors.tableRowHover = tokens.tablaFilaHover;
  Colors.tableRowSelected = tokens.seleccionFondo;
  Colors.tableRowZebra = tokens.tablaFilaAlterna;
  Colors.tableFooterBg = tokens.tablaCabeceraFondo;
  Colors.tableFooterText = tokens.texto;

  Colors.modalOverlay = tokens.overlay;
  Colors.modalBg = tokens.superficieElevada;
  Colors.modalHeaderBorder = tokens.borde;
  Colors.modalFooterBorder = tokens.borde;

  Colors.sidebarBg = tokens.barraFondo;
  Colors.bgSidebar = tokens.barraFondo;
  Colors.sidebarDarkBg = tokens.barraFondo;
  Colors.colorPanelLateral = tokens.barraFondo;
  Colors.sidebarBorder = tokens.barraBorde;
  Colors.sidebarDarkBorder = tokens.barraBorde;
  Colors.sidebarItemHover = tokens.barraItemHover;
  Colors.sidebarItemHoverText = tokens.barraTexto;
  Colors.sidebarItemHoverIcon = tokens.barraTexto;
  Colors.sidebarItemActive = tokens.barraItemActivoFondo;
  Colors.sidebarItemActiveText = tokens.barraItemActivoTexto;
  Colors.sidebarTextActive = tokens.barraItemActivoTexto;
  Colors.sidebarItemActiveIcon = tokens.barraIndicador;
  Colors.sidebarIconActive = tokens.barraIndicador;
  Colors.sidebarItemActiveBorder = tokens.barraIndicador;
  Colors.sidebarItemText = tokens.barraTexto;
  Colors.sidebarTextItem = tokens.barraTexto;
  Colors.sidebarHeaderTitle = tokens.barraTexto;
  Colors.sidebarUserName = tokens.barraTexto;
  Colors.sidebarIcon = tokens.barraTextoSuave;
  Colors.sidebarIconMuted = tokens.barraTextoSuave;
  Colors.sidebarTextMuted = tokens.barraTextoSuave;
  Colors.sidebarSectionTitle = tokens.barraTextoSuave;
  Colors.sidebarHeaderSubtitle = tokens.barraTextoSuave;
  Colors.sidebarUserRole = tokens.barraTextoSuave;
  Colors.sidebarUserBg = tokens.barraTarjetaUsuario;
  Colors.sidebarDarkSurface = tokens.barraTarjetaUsuario;
  Colors.sidebarUserBorder = tokens.barraBorde;
  Colors.sidebarHeaderTitleAccent = tokens.barraIndicador;
  Colors.sidebarBadgeBg = tokens.acento;
  Colors.sidebarBadgeText = tokens.barraFondo;

  Colors.stateSuccess = tokens.exito;
  Colors.success = tokens.exito;
  Colors.stateSuccessBg = tokens.exitoSuave;
  Colors.stateSuccessText = tokens.exito;
  Colors.stateSuccessBorder = tokens.exitoSuave;

  Colors.stateWarning = tokens.advertencia;
  Colors.warning = tokens.advertencia;
  Colors.highlight = tokens.advertencia;
  Colors.stateWarningBg = tokens.advertenciaSuave;
  Colors.stateWarningText = tokens.advertencia;
  Colors.stateWarningBorder = tokens.advertenciaSuave;

  Colors.stateError = tokens.error;
  Colors.danger = tokens.error;
  Colors.colorBotonDestructivo = tokens.error;
  Colors.stateErrorBg = tokens.errorSuave;
  Colors.stateErrorText = tokens.error;
  Colors.stateErrorBorder = tokens.errorSuave;

  Colors.stateInfo = tokens.info;
  Colors.stateInfoBg = tokens.infoSuave;
  Colors.stateInfoText = tokens.info;
  Colors.stateInfoBorder = tokens.infoSuave;

  Colors.kpiTintBlue = tokens.infoSuave;
  Colors.kpiIconBlue = tokens.info;
  Colors.kpiTintOrange = tokens.advertenciaSuave;
  Colors.kpiIconOrange = tokens.advertencia;
  Colors.kpiTintGreen = tokens.exitoSuave;
  Colors.kpiIconGreen = tokens.exito;
  Colors.kpiTintPurple = tokens.primarioSuave;
  Colors.kpiIconPurple = tokens.primario;
  Colors.kpiTintGray = tokens.superficieSuave;
  Colors.kpiIconGray = tokens.textoSuave;

  Colors.tagDisponibleBg = tokens.exitoSuave;
  Colors.tagDisponibleText = tokens.exito;
  Colors.tagDisponibleBorder = tokens.borde;
  Colors.tagDisponibleDot = tokens.exito;

  Colors.tagReservadoBg = tokens.advertenciaSuave;
  Colors.tagReservadoText = tokens.advertencia;
  Colors.tagReservadoBorder = tokens.borde;
  Colors.tagReservadoDot = tokens.advertencia;

  Colors.tagVendidoBg = tokens.errorSuave;
  Colors.tagVendidoText = tokens.error;
  Colors.tagVendidoBorder = tokens.borde;
  Colors.tagVendidoDot = tokens.error;

  Colors.tagBloqueadoBg = tokens.superficieSuave;
  Colors.tagBloqueadoText = tokens.textoSuave;
  Colors.tagBloqueadoBorder = tokens.borde;
  Colors.tagBloqueadoDot = tokens.textoDeshabilitado;

  Colors.focusRing = `${tokens.anilloFoco}33`;
  Colors.focusHalo = `0 0 0 3px ${tokens.anilloFoco}33`;

  Colors.gradientHero = [tokens.primario, tokens.primarioPresionado];
  Colors.gradientDark = [tokens.primarioPresionado, tokens.barraFondo];
}

// Alias para compatibilidad con código existente
export const injectGlobalThemeStyles = (themeId: ThemeType) => {
  const cfg = TEMAS_DISPONIBLES[themeId] || TEMA_ECOLOGICO;
  inyectarEstilosGlobalesTema(themeId, cfg.tokens);
};

// ----------------------------------------------------------------------------
// Obtención y Aplicación del Tema
// ----------------------------------------------------------------------------

export function getTemaActual(): ThemeType {
  if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
    try {
      const guardado = window.localStorage.getItem(STORAGE_KEY) as ThemeType;
      if (guardado && TEMAS_DISPONIBLES[guardado]) {
        return guardado;
      }
    } catch {
      // Ignorar fallos de acceso a localStorage en modo incógnito
    }
  }
  return 'ecologico'; // Predeterminado oficial
}

export function aplicarTema(themeId: ThemeType): boolean {
  const config = TEMAS_DISPONIBLES[themeId];
  if (!config) return false;

  // 1. Sincronizar exhaustivamente el objeto Colors con los tokens del tema
  sincronizarObjetoColors(config.tokens);

  // 2. Sincronizar inmediatamente con el DOM web para evitar parpadeos
  if (Platform.OS === 'web' && typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-theme', themeId);
    document.documentElement.style.backgroundColor = config.tokens.fondo;
    if (document.body) {
      document.body.setAttribute('data-theme', themeId);
      document.body.style.backgroundColor = config.tokens.fondo;
    }
    const raizApp = document.getElementById('root');
    if (raizApp) {
      raizApp.style.backgroundColor = config.tokens.fondo;
    }
  }

  // 3. Inyectar variables CSS globales y esquemas
  inyectarEstilosGlobalesTema(themeId, config.tokens);

  // 4. Persistir tema en localStorage
  if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(STORAGE_KEY, themeId);
    } catch {
      // Sin bloqueo ante restricciones de almacenamiento
    }
  }

  // 5. Notificar a los componentes suscritos
  listeners.forEach((notificar) => {
    try {
      notificar(themeId);
    } catch (error) {
      console.warn('Error en listener de cambio de tema:', error);
    }
  });

  return true;
}

export function onCambioTema(callback: (theme: ThemeType) => void): () => void {
  listeners.push(callback);
  return () => {
    const indice = listeners.indexOf(callback);
    if (indice >= 0) listeners.splice(indice, 1);
  };
}

/**
 * Hook de React para consumir reactivamente el tema activo y redibujar componentes
 */
export function useTheme(): ThemeConfig & { theme: ThemeConfig } {
  const [temaActual, setTemaActual] = useState<ThemeType>(() => getTemaActual());

  useEffect(() => {
    return onCambioTema((id) => setTemaActual(id));
  }, []);

  return useMemo(() => {
    const cfg = TEMAS_DISPONIBLES[temaActual] || TEMA_ECOLOGICO;
    return Object.assign({}, cfg, { theme: cfg });
  }, [temaActual]);
}

// Inicialización automática del tema al cargar el módulo
if (Platform.OS === 'web' && typeof window !== 'undefined') {
  try {
    const temaInicial = getTemaActual();
    aplicarTema(temaInicial);
  } catch (error) {
    console.warn('Error inicializando tema en cliente:', error);
  }
}
