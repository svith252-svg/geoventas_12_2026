/**
 * ============================================================================
 * SISTEMA DE COLOR Y TOKENS CENTRALIZADO - GEOVENTAS v5.0
 * SISTEMA PROFESIONAL DE TEMAS CON ARQUITECTURA DE TOKENS SEMÁNTICOS
 * ============================================================================
 * Fuente única de verdad para la arquitectura cromática de la plataforma.
 * Cumple con el estándar de accesibilidad WCAG AA (ratio >= 4.5:1 para texto
 * y ratio >= 3.0:1 para elementos de interfaz y bordes interactivos).
 * ============================================================================
 */

export interface TokensTema {
  // 1. Superficies y Base
  fondo: string;
  superficie: string;
  superficieElevada: string;
  superficieSuave: string;
  borde: string;
  bordeFuerte: string;
  overlay: string;
  fondoDeshabilitado?: string;
  sombraLogo?: string;

  // 2. Tipografía y Textos
  texto: string;
  textoSuave: string;
  textoDeshabilitado: string;
  textoSobrePrimario: string;
  textoEnlace: string;

  // 3. Marca y Acción Principal
  primario: string;
  primarioHover: string;
  primarioPresionado: string;
  primarioSuave: string;
  acento: string;

  // 4. Estados Semánticos
  exito: string;
  exitoSuave: string;
  textoSobreExito: string;
  advertencia: string;
  advertenciaSuave: string;
  textoSobreAdvertencia: string;
  error: string;
  errorSuave: string;
  textoSobreError: string;
  info: string;
  infoSuave: string;
  textoSobreInfo: string;

  // 5. Barra Lateral (Sidebar)
  barraFondo: string;
  barraTexto: string;
  barraTextoSuave: string;
  barraItemHover: string;
  barraItemActivoFondo: string;
  barraItemActivoTexto: string;
  barraIndicador: string;
  barraBorde: string;
  barraTarjetaUsuario: string;

  // 6. Cabecera y Pie Global
  cabeceraFondo: string;
  cabeceraBorde: string;
  controlCabeceraFondo: string;
  controlCabeceraBorde: string;
  controlCabeceraIcono: string;
  controlCabeceraHover: string;
  pieFondo: string;
  pieBorde: string;
  pieTexto: string;

  // 7. Campos de Entrada e Interacción
  campoFondo: string;
  campoBorde: string;
  campoBordeFoco: string;
  campoPlaceholder: string;
  campoDeshabilitado: string;

  // 8. Tablas y Rejillas de Datos
  tablaCabeceraFondo: string;
  tablaCabeceraTexto: string;
  tablaFilaAlterna: string;
  tablaFilaHover: string;
  tablaBorde: string;

  // 9. Foco y Selección
  anilloFoco: string;
  seleccionTexto: string;
  seleccionFondo: string;

  // 10. Gráficos y Series Estadísticas
  serie1: string;
  serie2: string;
  serie3: string;
  serie4: string;
  serie5: string;
  serie6: string;

  // 11. Elevación y Sombras
  sombraSuave: string;
  sombraMedia: string;

  // Claves retrocompatibles y dinámicas
  [clave: string]: any;
}

// ----------------------------------------------------------------------------
// Funciones Utilitarias de Cálculo de Color en Español
// ----------------------------------------------------------------------------

export function parsearColor(color: string): { r: number; g: number; b: number; a: number } {
  const str = String(color).trim();
  if (str.startsWith('#')) {
    let hex = str.slice(1);
    if (hex.length === 3) {
      hex = hex.split('').map((c) => c + c).join('');
    }
    const num = parseInt(hex.slice(0, 6), 16);
    const r = (num >> 16) & 255;
    const g = (num >> 8) & 255;
    const b = num & 255;
    const a = hex.length >= 8 ? parseInt(hex.slice(6, 8), 16) / 255 : 1;
    return { r, g, b, a };
  }
  const match = str.match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)/i);
  if (match) {
    return {
      r: parseFloat(match[1]),
      g: parseFloat(match[2]),
      b: parseFloat(match[3]),
      a: match[4] !== undefined ? parseFloat(match[4]) : 1,
    };
  }
  if (str === 'transparent') {
    return { r: 0, g: 0, b: 0, a: 0 };
  }
  return { r: 0, g: 0, b: 0, a: 1 };
}

export function rgbAHex(rgb: { r: number; g: number; b: number }): string {
  const canal = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
  return `#${canal(rgb.r)}${canal(rgb.g)}${canal(rgb.b)}`;
}

export function mezclarColores(colorOrigen: string, colorDestino: string, peso: number): string {
  const c1 = parsearColor(colorOrigen);
  const c2 = parsearColor(colorDestino);
  return rgbAHex({
    r: c1.r * (1 - peso) + c2.r * peso,
    g: c1.g * (1 - peso) + c2.g * peso,
    b: c1.b * (1 - peso) + c2.b * peso,
  });
}

export function oscurecer(color: string, cantidad: number): string {
  const c = parsearColor(color);
  return rgbAHex({
    r: c.r * (1 - cantidad),
    g: c.g * (1 - cantidad),
    b: c.b * (1 - cantidad),
  });
}

export function aclarar(color: string, cantidad: number): string {
  const c = parsearColor(color);
  return rgbAHex({
    r: c.r + (255 - c.r) * cantidad,
    g: c.g + (255 - c.g) * cantidad,
    b: c.b + (255 - c.b) * cantidad,
  });
}

export function tintarSobre(color: string, fondo: string, proporcion: number): string {
  const c = parsearColor(color);
  const bg = parsearColor(fondo);
  return rgbAHex({
    r: c.r * proporcion + bg.r * (1 - proporcion),
    g: c.g * proporcion + bg.g * (1 - proporcion),
    b: c.b * proporcion + bg.b * (1 - proporcion),
  });
}

export function obtenerLuminancia(color: string): number {
  const c = parsearColor(color);
  const aLineal = (val: number) => {
    const s = val / 255;
    return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * aLineal(c.r) + 0.7152 * aLineal(c.g) + 0.0722 * aLineal(c.b);
}

export function calcularContraste(color1: string, color2: string): number {
  const l1 = obtenerLuminancia(color1);
  const l2 = obtenerLuminancia(color2);
  const claro = Math.max(l1, l2);
  const oscuro = Math.min(l1, l2);
  return (claro + 0.05) / (oscuro + 0.05);
}

// ----------------------------------------------------------------------------
// Tokens Predeterminados (Tema Ecológico Oficial)
// ----------------------------------------------------------------------------

const tokensPredeterminados: TokensTema = {
  // Base
  fondo: '#EEF6F0',
  superficie: '#FFFFFF',
  superficieElevada: '#FFFFFF',
  superficieSuave: '#E3F0E7',
  borde: '#D3E5DA',
  border: '#D3E5DA',
  bordeFuerte: '#6B8F7B',
  overlay: 'rgba(18, 38, 28, 0.45)',

  // Texto
  texto: '#12261C',
  textoSuave: '#4B6355',
  textoDeshabilitado: '#8E9E95',
  textoSobrePrimario: '#FFFFFF',
  textoEnlace: '#2D6A4F',

  // Marca
  primario: '#2D6A4F',
  primarioHover: '#24553F',
  primarioPresionado: '#1E4734',
  primarioSuave: '#EAF3EE',
  acento: '#52B788',

  // Estados semánticos
  exito: '#146C36',
  exitoSuave: '#E8F3EC',
  textoSobreExito: '#FFFFFF',
  advertencia: '#9A4505',
  advertenciaSuave: '#F9ECE3',
  textoSobreAdvertencia: '#FFFFFF',
  error: '#B01818',
  errorSuave: '#F8E8E8',
  textoSobreError: '#FFFFFF',
  info: '#1B46BE',
  infoSuave: '#E8EDF9',
  textoSobreInfo: '#FFFFFF',

  // Barra lateral
  barraFondo: '#1B4332',
  barraTexto: '#E6F2EA',
  barraTextoSuave: '#9DB8A8',
  barraItemHover: 'rgba(255, 255, 255, 0.08)',
  barraItemActivoFondo: 'rgba(255, 255, 255, 0.14)',
  barraItemActivoTexto: '#FFFFFF',
  barraIndicador: '#74C69D',
  barraBorde: 'rgba(255, 255, 255, 0.12)',
  barraTarjetaUsuario: '#133125',

  // Cabecera y pie
  cabeceraFondo: '#EEF6F0',
  cabeceraBorde: '#D3E5DA',
  controlCabeceraFondo: 'transparent',
  controlCabeceraBorde: '#D3E5DA',
  controlCabeceraIcono: '#12261C',
  controlCabeceraHover: '#E3F0E7',
  pieFondo: '#EEF6F0',
  pieBorde: '#D3E5DA',
  pieTexto: '#4B6355',

  // Campos
  campoFondo: '#FFFFFF',
  campoBorde: '#6B8F7B',
  campoBordeFoco: '#2D6A4F',
  campoPlaceholder: '#6B8F7B',
  campoDeshabilitado: '#E3F0E7',
  fondoDeshabilitado: '#E3F0E7',
  sombraLogo: 'rgba(0, 0, 0, 0.15)',

  // Tablas
  tablaCabeceraFondo: '#E3F0E7',
  tablaCabeceraTexto: '#12261C',
  tablaFilaAlterna: '#F7FCF9',
  tablaFilaHover: '#EAF4EE',
  tablaBorde: '#D3E5DA',

  // Foco y selección
  anilloFoco: '#2D6A4F',
  seleccionTexto: '#FFFFFF',
  seleccionFondo: '#2D6A4F',

  // Gráficos (series distingibles y aptas para daltonismo)
  serie1: '#2D6A4F',
  serie2: '#52B788',
  serie3: '#B7791F',
  serie4: '#3B82A0',
  serie5: '#8C5E3C',
  serie6: '#7A9E3A',

  // Elevación
  sombraSuave: '0 2px 8px rgba(18, 38, 28, 0.06)',
  sombraMedia: '0 4px 16px rgba(18, 38, 28, 0.10)',
};

// ----------------------------------------------------------------------------
// Objeto Central Mutable Colors con Soporte Retrocompatible Completo
// ----------------------------------------------------------------------------

export const Colors = {
  ...tokensPredeterminados,

  // 1. Escala primaria clásica
  primary50: tokensPredeterminados.primarioSuave,
  primary100: '#D3ECE0',
  primary200: '#A7D9C1',
  primary300: '#7BC6A2',
  primary400: '#4EB383',
  primary500: tokensPredeterminados.primario,
  primary600: tokensPredeterminados.primario,
  primary700: tokensPredeterminados.primarioHover,
  primary800: tokensPredeterminados.primarioPresionado,
  primary900: '#033223',

  // 2. Aliases canónicos de marca
  brandPrimary: tokensPredeterminados.primario,
  brandSecondary: tokensPredeterminados.primarioHover,
  brandAccent: tokensPredeterminados.acento,
  brandHighlight: tokensPredeterminados.advertencia,
  brandBg: tokensPredeterminados.superficie,
  brandTextPrimary: tokensPredeterminados.texto,
  brandTextSecondary: tokensPredeterminados.textoSuave,

  // 3. Superficies y fondos
  pageBg: tokensPredeterminados.fondo,
  bgPage: tokensPredeterminados.fondo,
  bgLight: tokensPredeterminados.fondo,
  bgApp: tokensPredeterminados.fondo,
  cardBg: tokensPredeterminados.superficie,
  surface: tokensPredeterminados.superficie,
  surfaceSecondary: tokensPredeterminados.superficieSuave,
  white: tokensPredeterminados.superficie,

  // 4. Bordes
  border: tokensPredeterminados.borde,
  borderStrong: tokensPredeterminados.bordeFuerte,
  borderLight: tokensPredeterminados.borde,
  borderDark: tokensPredeterminados.bordeFuerte,
  borderFocus: tokensPredeterminados.campoBordeFoco,

  // 5. Textos
  textDark: tokensPredeterminados.texto,
  textPrimary: tokensPredeterminados.texto,
  textSecondary: tokensPredeterminados.textoSuave,
  textMuted: tokensPredeterminados.textoSuave,
  textLabel: tokensPredeterminados.textoSuave,
  textTertiary: tokensPredeterminados.textoDeshabilitado,
  textPlaceholder: tokensPredeterminados.campoPlaceholder,
  textAuxiliary: tokensPredeterminados.textoDeshabilitado,
  textMuted2: tokensPredeterminados.textoDeshabilitado,
  textOnPrimary: tokensPredeterminados.textoSobrePrimario,
  disabledBg: tokensPredeterminados.fondoDeshabilitado || tokensPredeterminados.campoDeshabilitado,
  disabledText: tokensPredeterminados.textoDeshabilitado,
  btnDisabledBg: tokensPredeterminados.fondoDeshabilitado || tokensPredeterminados.campoDeshabilitado,
  btnDisabledText: tokensPredeterminados.textoDeshabilitado,

  // 6. Barra lateral (aliases)
  sidebarBg: tokensPredeterminados.barraFondo,
  sidebarBorder: tokensPredeterminados.barraBorde,
  sidebarItemHover: tokensPredeterminados.barraItemHover,
  sidebarItemHoverBorder: 'transparent',
  sidebarItemHoverText: tokensPredeterminados.barraTexto,
  sidebarItemHoverIcon: tokensPredeterminados.barraTexto,
  sidebarItemActive: tokensPredeterminados.barraItemActivoFondo,
  sidebarItemActiveText: tokensPredeterminados.barraItemActivoTexto,
  sidebarItemActiveIcon: tokensPredeterminados.barraIndicador,
  sidebarItemActiveBorder: tokensPredeterminados.barraIndicador,
  sidebarItemText: tokensPredeterminados.barraTexto,
  sidebarIcon: tokensPredeterminados.barraTextoSuave,
  sidebarSectionTitle: tokensPredeterminados.barraTextoSuave,
  sidebarBadgeBg: tokensPredeterminados.acento,
  sidebarBadgeText: tokensPredeterminados.barraFondo,
  sidebarUserBg: tokensPredeterminados.barraTarjetaUsuario,
  sidebarUserBorder: tokensPredeterminados.barraBorde,
  sidebarHeaderTitle: tokensPredeterminados.barraTexto,
  sidebarHeaderTitleAccent: tokensPredeterminados.barraIndicador,
  sidebarHeaderSubtitle: tokensPredeterminados.barraTextoSuave,
  sidebarUserName: tokensPredeterminados.barraTexto,
  sidebarUserRole: tokensPredeterminados.barraTextoSuave,

  sidebarDarkBg: tokensPredeterminados.barraFondo,
  sidebarDarkSurface: tokensPredeterminados.barraTarjetaUsuario,
  sidebarDarkBorder: tokensPredeterminados.barraBorde,
  sidebarTextMuted: tokensPredeterminados.barraTextoSuave,
  sidebarTextItem: tokensPredeterminados.barraTexto,
  sidebarTextActive: tokensPredeterminados.barraItemActivoTexto,
  sidebarIconMuted: tokensPredeterminados.barraTextoSuave,
  sidebarIconActive: tokensPredeterminados.barraIndicador,
  sidebarIconHover: tokensPredeterminados.barraTexto,

  // 7. Estados semánticos
  stateSuccess: tokensPredeterminados.exito,
  stateSuccessBg: tokensPredeterminados.exitoSuave,
  stateSuccessText: tokensPredeterminados.exito,
  stateSuccessBorder: tokensPredeterminados.exitoSuave,

  stateWarning: tokensPredeterminados.advertencia,
  stateWarningBg: tokensPredeterminados.advertenciaSuave,
  stateWarningText: tokensPredeterminados.advertencia,
  stateWarningBorder: tokensPredeterminados.advertenciaSuave,
  stateWarningIcon: tokensPredeterminados.advertencia,
  warningBorder: tokensPredeterminados.advertenciaSuave,
  warningIcon: tokensPredeterminados.advertencia,

  stateError: tokensPredeterminados.error,
  stateErrorBg: tokensPredeterminados.errorSuave,
  stateErrorText: tokensPredeterminados.error,
  stateErrorBorder: tokensPredeterminados.errorSuave,
  danger: tokensPredeterminados.error,

  stateInfo: tokensPredeterminados.info,
  stateInfoBg: tokensPredeterminados.infoSuave,
  stateInfoText: tokensPredeterminados.info,
  stateInfoBorder: tokensPredeterminados.infoSuave,

  // 8. Tintes de iconos KPI
  kpiTintBlue: tokensPredeterminados.infoSuave,
  kpiIconBlue: tokensPredeterminados.info,
  kpiTintOrange: tokensPredeterminados.advertenciaSuave,
  kpiIconOrange: tokensPredeterminados.advertencia,
  kpiTintGreen: tokensPredeterminados.exitoSuave,
  kpiIconGreen: tokensPredeterminados.exito,
  kpiTintPurple: tokensPredeterminados.primarioSuave,
  kpiIconPurple: tokensPredeterminados.primario,
  kpiTintGray: tokensPredeterminados.superficieSuave,
  kpiIconGray: tokensPredeterminados.textoSuave,

  // 9. Etiquetas semánticas inmobiliarias
  tagDisponibleBg: tokensPredeterminados.exitoSuave,
  tagDisponibleText: tokensPredeterminados.exito,
  tagDisponibleBorder: tokensPredeterminados.borde,
  tagDisponibleDot: tokensPredeterminados.exito,

  tagReservadoBg: tokensPredeterminados.advertenciaSuave,
  tagReservadoText: tokensPredeterminados.advertencia,
  tagReservadoBorder: tokensPredeterminados.borde,
  tagReservadoDot: tokensPredeterminados.advertencia,

  tagVendidoBg: tokensPredeterminados.errorSuave,
  tagVendidoText: tokensPredeterminados.error,
  tagVendidoBorder: tokensPredeterminados.borde,
  tagVendidoDot: tokensPredeterminados.error,

  tagBloqueadoBg: tokensPredeterminados.superficieSuave,
  tagBloqueadoText: tokensPredeterminados.textoSuave,
  tagBloqueadoBorder: tokensPredeterminados.borde,
  tagBloqueadoDot: tokensPredeterminados.textoDeshabilitado,

  tagConstruccionBg: tokensPredeterminados.advertenciaSuave,
  tagConstruccionText: tokensPredeterminados.advertencia,
  tagEntregadoBg: tokensPredeterminados.exitoSuave,
  tagEntregadoText: tokensPredeterminados.exito,

  // 10. Clientes y CRM
  clientActivoBg: tokensPredeterminados.exitoSuave,
  clientActivoText: tokensPredeterminados.exito,
  clientActivoDot: tokensPredeterminados.exito,

  clientProspectoBg: tokensPredeterminados.advertenciaSuave,
  clientProspectoText: tokensPredeterminados.advertencia,
  clientProspectoDot: tokensPredeterminados.advertencia,

  clientInactivoBg: tokensPredeterminados.superficieSuave,
  clientInactivoText: tokensPredeterminados.textoSuave,
  clientInactivoDot: tokensPredeterminados.textoDeshabilitado,

  // 11. Avatares
  avatarBlueBg: tokensPredeterminados.infoSuave,
  avatarBlueText: tokensPredeterminados.info,
  avatarPurpleBg: tokensPredeterminados.primarioSuave,
  avatarPurpleText: tokensPredeterminados.primario,
  avatarGreenBg: tokensPredeterminados.exitoSuave,
  avatarGreenText: tokensPredeterminados.exito,
  avatarAmberBg: tokensPredeterminados.advertenciaSuave,
  avatarAmberText: tokensPredeterminados.advertencia,
  avatarGrayBg: tokensPredeterminados.superficieSuave,
  avatarGrayText: tokensPredeterminados.textoSuave,

  // 12. Botones
  primary: tokensPredeterminados.primario,
  primaryDark: tokensPredeterminados.primarioPresionado,
  primaryMedium: tokensPredeterminados.primarioHover,
  primaryLight: tokensPredeterminados.primarioSuave,
  tint: tokensPredeterminados.primario,
  highlight: tokensPredeterminados.advertencia,
  secondary: tokensPredeterminados.textoSuave,
  tertiary: tokensPredeterminados.primario,
  tabIconDefault: tokensPredeterminados.textoSuave,
  tabIconSelected: tokensPredeterminados.primario,
  success: tokensPredeterminados.exito,
  warning: tokensPredeterminados.advertencia,

  btnPrimaryBg: tokensPredeterminados.primario,
  btnPrimaryHover: tokensPredeterminados.primarioHover,
  btnPrimaryText: tokensPredeterminados.textoSobrePrimario,
  btnSecondaryBg: 'transparent',
  btnSecondaryHover: tokensPredeterminados.primarioSuave,
  btnSecondaryText: tokensPredeterminados.primario,
  btnSecondaryBorder: tokensPredeterminados.primario,
  btnGhostBg: 'transparent',
  btnGhostText: tokensPredeterminados.primario,
  btnGhostHoverBg: tokensPredeterminados.superficieSuave,
  btnDeleteBg: tokensPredeterminados.errorSuave,
  btnDeleteText: tokensPredeterminados.error,
  btnDeleteHoverBg: tokensPredeterminados.error,
  btnDeleteHoverText: tokensPredeterminados.textoSobreError,

  // 13. Foco y halo
  focusRing: 'rgba(45, 106, 79, 0.20)',
  focusHalo: '0 0 0 3px rgba(45, 106, 79, 0.20)',

  // 14. Inputs
  inputBg: tokensPredeterminados.campoFondo,
  inputBgWhite: tokensPredeterminados.campoFondo,
  inputBorder: tokensPredeterminados.campoBorde,
  inputBorderFocus: tokensPredeterminados.campoBordeFoco,
  inputRingFocus: 'rgba(45, 106, 79, 0.20)',
  inputPlaceholderColor: tokensPredeterminados.campoPlaceholder,
  inputDisabledBg: tokensPredeterminados.campoDeshabilitado,
  inputDisabledText: tokensPredeterminados.textoDeshabilitado,
  inputErrorBorder: tokensPredeterminados.error,
  inputErrorText: tokensPredeterminados.error,

  // 15. Tablas
  tableHeaderBg: tokensPredeterminados.tablaCabeceraFondo,
  tableHeaderTextDark: tokensPredeterminados.tablaCabeceraTexto,
  tableRowHover: tokensPredeterminados.tablaFilaHover,
  tableRowSelected: tokensPredeterminados.primarioSuave,
  tableRowZebra: tokensPredeterminados.tablaFilaAlterna,
  tableFooterBg: tokensPredeterminados.tablaCabeceraFondo,
  tableFooterText: tokensPredeterminados.texto,

  // 16. Modales
  modalOverlay: tokensPredeterminados.overlay,
  modalBg: tokensPredeterminados.superficieElevada,
  modalHeaderBorder: tokensPredeterminados.borde,
  modalFooterBorder: tokensPredeterminados.borde,

  // 17. Chips de métodos de pago
  chipEfectivoBg: tokensPredeterminados.exitoSuave,
  chipEfectivoText: tokensPredeterminados.exito,
  chipEfectivoBorder: tokensPredeterminados.borde,

  chipTransferenciaBg: tokensPredeterminados.superficieSuave,
  chipTransferenciaText: tokensPredeterminados.texto,
  chipTransferenciaBorder: tokensPredeterminados.borde,

  chipYapeBg: tokensPredeterminados.primarioSuave,
  chipYapeText: tokensPredeterminados.primario,
  chipYapeBorder: tokensPredeterminados.borde,

  chipTarjetaBg: tokensPredeterminados.advertenciaSuave,
  chipTarjetaText: tokensPredeterminados.advertencia,
  chipTarjetaBorder: tokensPredeterminados.borde,

  // 18. Badges antiguos
  badgeMint: tokensPredeterminados.exitoSuave,
  badgeMintText: tokensPredeterminados.exito,
  badgeCream: tokensPredeterminados.advertenciaSuave,
  statusOrange: tokensPredeterminados.advertencia,
  badgePink: tokensPredeterminados.errorSuave,
  statusPending: tokensPredeterminados.error,

  accent: tokensPredeterminados.acento,
  colorVerdeBosque: tokensPredeterminados.primario,
  colorVerdeBosqueOscuro: tokensPredeterminados.primario,
  colorVerdeMedio: tokensPredeterminados.primarioHover,
  colorVerdeMentaClaro: tokensPredeterminados.primarioSuave,
  colorRojoCoral: tokensPredeterminados.error,
  colorFondoGeneral: tokensPredeterminados.fondo,
  colorPanelLateral: tokensPredeterminados.barraFondo,
  colorSuperficie: tokensPredeterminados.superficie,
  colorTextoPrincipal: tokensPredeterminados.texto,
  colorTextoSecundario: tokensPredeterminados.textoSuave,
  colorBordeFino: tokensPredeterminados.borde,
  colorBotonDestructivo: tokensPredeterminados.error,

  colorBadgeLibresFondo: tokensPredeterminados.exitoSuave,
  colorBadgeLibresTexto: tokensPredeterminados.exito,
  colorBadgeVendidosFondo: tokensPredeterminados.errorSuave,
  colorBadgeVendidosTexto: tokensPredeterminados.error,
  colorBadgeAlertaFondo: tokensPredeterminados.errorSuave,
  colorBadgeAlertaTexto: tokensPredeterminados.error,

  background: tokensPredeterminados.fondo,
  text: tokensPredeterminados.texto,
  accentMuted: tokensPredeterminados.primarioSuave,
  accentDark: tokensPredeterminados.primarioPresionado,
  accentLight: tokensPredeterminados.primarioSuave,
  bgSidebar: tokensPredeterminados.barraFondo,
  panelBg: tokensPredeterminados.superficie,
  cardGreenBg: tokensPredeterminados.primario,
  pendingStripe: tokensPredeterminados.textoDeshabilitado,

  gradientHero: [tokensPredeterminados.primario, tokensPredeterminados.primarioPresionado] as [string, string],
  gradientDark: [tokensPredeterminados.primarioPresionado, tokensPredeterminados.barraFondo] as [string, string],

  loginBg: tokensPredeterminados.fondo,
  loginCardBg: tokensPredeterminados.superficie,
  loginCardBorder: tokensPredeterminados.borde,
  loginInputBg: tokensPredeterminados.campoFondo,
  loginInputBorderRing: 'rgba(45, 106, 79, 0.20)',
  loginDivider: tokensPredeterminados.borde,
  loginIllustrationStroke: tokensPredeterminados.primario,
  loginIllustrationYellow: tokensPredeterminados.advertenciaSuave,
  loginIllustrationSalmon: tokensPredeterminados.errorSuave,
  loginIllustrationBlue: tokensPredeterminados.infoSuave,
  loginIllustrationGreen: tokensPredeterminados.exitoSuave,

  // Visor CAD
  cadTheme: {
    background: '#0F172A',
    panel: '#1E293B',
    border: '#334155',
    textMuted: '#94A3B8',
    canvasBg: '#020617',
    accentCyan: '#38BDF8',
    accentGreen: '#4ADE80',
    gridLine: '#1E293B',
    hudText: '#64748B',
  },
};

export type ColorTheme = typeof Colors;
export type ColorKey = keyof typeof Colors;
export default Colors;
