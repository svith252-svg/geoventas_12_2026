import { useMemo } from 'react';
import { useWindowDimensions, Platform } from 'react-native';

/**
 * ============================================================================
 * SISTEMA GLOBAL DE DISTRIBUCIÓN Y MEDIDAS - GEOVENTAS
 * ============================================================================
 * Fuente única de verdad para tokens de layout, medidas, breakpoints y elevación.
 * Define la estructura del marco corporativo global:
 * - Padding horizontal: clamp(16px, 3vw, 56px)
 * - Padding superior escritorio: 28px | móvil: 16px
 * - Padding inferior: 24px
 * - Ancho máximo interior: 1600px
 * ============================================================================
 */

export const Layout = {
  // --------------------------------------------------------------------------
  // 1. ANCHOS MÁXIMOS DE CONTENEDOR (MAX WIDTHS)
  // --------------------------------------------------------------------------
  maxFormWidth: 880,        // Formularios de alta/edición (Lote, Manzana, Cliente)
  maxContentWidth: 1600,    // Estándar oficial corporativo: contenido máximo 1600px
  maxWideWidth: 1600,       // Dashboard principal y visualizadores
  maxScreenUltra: 1600,     // Pantallas ultra-anchas y displays corporativos

  // Padding de página estándar
  pagePadding: 28,          // Padding superior en escritorio
  pagePaddingMobile: 16,    // Padding superior en móvil
  pagePaddingBottom: 24,    // Padding inferior estándar

  // --------------------------------------------------------------------------
  // 2. MEDIDAS DE NAVEGACIÓN Y ESTRUCTURA (SHELL)
  // --------------------------------------------------------------------------
  sidebarWidth: 232,            // Sidebar expandido (oficial: 232px)
  sidebarCollapsedWidth: 72,    // Sidebar colapsado en modo icono (72px)
  topbarHeight: 56,             // Altura de la cabecera superior corporativa (56px)
  desktopFooterHeight: 32,      // Altura del pie de página corporativo (32px)
  bottomTabHeightMobile: 56,    // Altura de la barra de tabs en móvil

  // --------------------------------------------------------------------------
  // 3. BREAKPOINTS ESTÁNDAR DEL SISTEMA
  // --------------------------------------------------------------------------
  breakpoints: {
    mobileMax: 719,     // Móvil: < 720px (1 columna, drawer lateral, tabs inferiores)
    tabletMin: 720,     // Tablet / Laptop compacta: 720px - 1024px
    tabletMax: 1024,
    desktopMin: 1025,   // Escritorio: > 1024px (Sidebar fijo, marco 1600px centrado)
    ultraMin: 1601,     // Pantallas amplias: > 1600px (Centrado perfecto a 1600px)
  },

  breakpointMobile: 720,
  breakpointTablet: 1024,
  breakpointDesktop: 1024,
  breakpointWide: 1440,
  breakpointUltra: 1600,

  // Login modal específico
  breakpointLoginSplit: 900,
  loginFormMaxWidth: 400,
  loginCardMaxWidth: 420,
  loginPanelRadius: 16,

  // --------------------------------------------------------------------------
  // 4. ESCALA DE ESPACIADO BASE 4PX (SPACING SCALE)
  // --------------------------------------------------------------------------
  spacing: {
    xxs: 2,   // 2px
    xs: 4,    // 4px
    sm: 8,    // 8px
    md: 12,   // 12px
    lg: 16,   // 16px
    xl: 20,   // 20px
    xxl: 24,  // 24px
    xxxl: 28, // 28px (Padding superior oficial escritorio)
    section: 32,
    giant: 48,
    hero: 64,
  },

  // --------------------------------------------------------------------------
  // 5. RADIOS DE BORDE ESTANDARIZADOS (BORDER RADIUS)
  // --------------------------------------------------------------------------
  radius: {
    xs: 4,          // Micro badges
    sm: 4,          // Acciones de tabla
    md: 6,          // Inputs y botones estándar
    lg: 8,          // Tarjetas compactas
    xl: 10,         // Paneles
    kpiIconSquare: 8,
    card: 10,       // Tarjetas empresariales
    kpiCard: 10,
    modal: 12,      // Ventanas modales
    container: 10,
    panel: 10,
    button: 6,
    buttonCompact: 6,
    input: 6,
    chip: 999,
    pill: 9999,
    avatar: 999,
  },

  // --------------------------------------------------------------------------
  // 6. SOMBRAS Y ELEVACIÓN
  // --------------------------------------------------------------------------
  shadows: {
    card: {
      shadowColor: 'transparent',
      shadowOffset: { width: 0, height: 0 },
      shadowOpacity: 0,
      shadowRadius: 0,
      elevation: 0,
    },
    sm: {
      shadowColor: 'transparent',
      shadowOffset: { width: 0, height: 0 },
      shadowOpacity: 0,
      shadowRadius: 0,
      elevation: 0,
    },
    modal: {
      shadowColor: '#0F172A',
      shadowOffset: { width: 0, height: 10 },
      shadowOpacity: 0.12,
      shadowRadius: 24,
      elevation: 8,
    },
    lg: {
      shadowColor: '#0F172A',
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.08,
      shadowRadius: 20,
      elevation: 6,
    },
    md: {
      shadowColor: '#0F172A',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.04,
      shadowRadius: 6,
      elevation: 2,
    },
    subtle: {
      shadowColor: 'transparent',
      shadowOffset: { width: 0, height: 0 },
      shadowOpacity: 0,
      shadowRadius: 0,
      elevation: 0,
    },
    webCss: {
      card: 'none',
      sm: 'none',
      md: '0 2px 6px rgba(15, 23, 42, 0.04)',
      lg: '0 8px 24px rgba(15, 23, 42, 0.08)',
      modal: '0 10px 28px rgba(15, 23, 42, 0.14)',
    },
  },

  // --------------------------------------------------------------------------
  // 7. ANCHOS ESTÁNDAR DE MODALES
  // --------------------------------------------------------------------------
  modalSizes: {
    sm: 420,
    md: 560,
    lg: 760,
    xl: 960,
  },

  // --------------------------------------------------------------------------
  // 8. ALTURAS Y DIMENSIONES INTERACTIVAS DE COMPONENTES
  // --------------------------------------------------------------------------
  heights: {
    input: 40,
    inputCompact: 36,
    button: 40,
    buttonCompact: 36,
    buttonSmall: 32,
    chip: 24,
    avatar: 36,
    kpiIconSquare: 40,
    touchTargetMinMobile: 44,
    rowTable: 56,
    rowTableMin: 52,
    rowTableMax: 64,
    rowTableCompact: 48,
    topbar: 56,
  },

  // --------------------------------------------------------------------------
  // 9. ANCHOS DE COLUMNAS DE TABLA OFICIALES
  // --------------------------------------------------------------------------
  tableColumns: {
    colIndex: 48,
    colCliente: 240,
    colDniDoc: 110,
    colTelefono: 150,
    colCorreo: 220,
    colDireccion: 'flex',
    colEstado: 110,
    colAcciones: 96,
  },

  // --------------------------------------------------------------------------
  // 10. OFFSETS Y NAVEGACIÓN RESPONSIVA
  // --------------------------------------------------------------------------
  mobilePanelButtonOffset: 68,
  mobileBottomOffset: 84,
  touchTargetMobile: 44,
} as const;

export type LayoutTheme = typeof Layout;

export interface InsetsSeguros {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

export interface MargenContenidoCalculado {
  lateral: number;
  arriba: number;
  abajo: number;
  anchoMax: number;
  esAltoBajo: boolean;
  anchoDisponible: number;
  altoDisponible: number;
  insets: InsetsSeguros;
}

/**
 * ============================================================================
 * CÁLCULO OFICIAL DEL MARCO CORPORATIVO
 * ============================================================================
 * Parámetros obligatorios:
 * - Padding horizontal: clamp(16px, 3vw, 56px) -> Math.min(56, Math.max(16, anchoDisponible * 0.03))
 * - Padding superior escritorio: 28px
 * - Padding superior móvil: 16px
 * - Padding inferior: 24px
 * - Ancho máximo interior: 1600px
 * ============================================================================
 */
export function calcularMargenMarco(
  anchoDisponible: number,
  altoDisponible: number,
  insets: InsetsSeguros = { top: 0, bottom: 0, left: 0, right: 0 },
  esMovilExplicit?: boolean
): MargenContenidoCalculado {
  const esMovil = esMovilExplicit !== undefined ? esMovilExplicit : (anchoDisponible < 720);
  const esAltoBajo = altoDisponible > 0 && altoDisponible < 500;

  // clamp(16px, 3vw, 56px) sobre el ancho disponible real
  let lateral = Math.min(56, Math.max(16, Math.round(anchoDisponible * 0.03)));

  // 28px en escritorio, 16px en móvil; 8px en pantallas apaisadas ultra reducidas
  let arriba = esAltoBajo ? 8 : (esMovil ? 16 : 28);

  // 24px inferior estándar
  let abajo = esAltoBajo ? 8 : 24;

  if (Platform.OS !== 'web') {
    abajo += insets.bottom || 0;
    lateral += Math.max(insets.left || 0, insets.right || 0);
  }

  return {
    lateral,
    arriba,
    abajo,
    anchoMax: 1600,
    esAltoBajo,
    anchoDisponible,
    altoDisponible,
    insets,
  };
}

/**
 * Hook reactivo para obtener los márgenes y anchoMax según las dimensiones de ventana
 */
export function useMarcoContenido(anchoPersonalizado?: number): MargenContenidoCalculado {
  const { width, height } = useWindowDimensions();

  let insets: InsetsSeguros = { top: 0, bottom: 0, left: 0, right: 0 };
  if (Platform.OS !== 'web') {
    try {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const safeArea = require('react-native-safe-area-context');
      if (safeArea && typeof safeArea.useSafeAreaInsets === 'function') {
        insets = safeArea.useSafeAreaInsets();
      }
    } catch {
      insets = { top: 0, bottom: 0, left: 0, right: 0 };
    }
  }

  return useMemo(() => {
    // Si no se proporciona ancho personalizado, estimar el ancho disponible en web descontando el sidebar
    const esEscritorioWeb = Platform.OS === 'web' && width >= 720;
    const anchoReal = anchoPersonalizado || (esEscritorioWeb ? Math.max(360, width - Layout.sidebarWidth) : width);
    return calcularMargenMarco(anchoReal, height, insets, width < 720);
  }, [width, height, anchoPersonalizado, insets.top, insets.bottom, insets.left, insets.right]);
}

export default Layout;
