import { useMemo } from 'react';
import { useWindowDimensions } from 'react-native';

/**
 * Breakpoints oficiales corporativos de GeoVentas.
 * Se definen aqui para compartirlos sin ciclos de importacion con constants/Layout.ts.
 */
export const BREAKPOINTS_RESPONSIVE = {
  smallMobileBreakpoint: 480, // Móvil estrecho: < 480px
  compactMax: 399,   // Movil compacto: < 400px
  mobileMax: 719,    // Movil estandar: < 720px
  tabletMin: 720,    // Tablet: 720px - 1024px
  tabletMax: 1024,
  desktopMin: 1025,  // Escritorio: > 1024px
  wideMin: 1440,     // Pantalla amplia: >= 1440px
  ultraMin: 1601,    // Ultra ancha: > 1600px
} as const;

export type BreakpointResponsive =
  | 'compact'
  | 'mobile'
  | 'tablet'
  | 'desktop'
  | 'wide'
  | 'ultra';

export interface EstadoResponsive {
  width: number;
  height: number;
  isSmallMobile: boolean;
  isCompact: boolean;
  isMobile: boolean;
  isTablet: boolean;
  isDesktop: boolean;
  isWide: boolean;
  isUltra: boolean;
  breakpoint: BreakpointResponsive;
}

/**
 * Hook reactivo unico para detectar dimensiones y breakpoint oficial de la ventana.
 */
export function useResponsive(): EstadoResponsive {
  const { width, height } = useWindowDimensions();

  return useMemo(() => {
    const isSmallMobile = width < BREAKPOINTS_RESPONSIVE.smallMobileBreakpoint;
    const isCompact = width < BREAKPOINTS_RESPONSIVE.compactMax + 1;
    const isMobile = width < BREAKPOINTS_RESPONSIVE.tabletMin;
    const isTablet =
      width >= BREAKPOINTS_RESPONSIVE.tabletMin &&
      width <= BREAKPOINTS_RESPONSIVE.tabletMax;
    const isDesktop = width > BREAKPOINTS_RESPONSIVE.tabletMax;
    const isWide = width >= BREAKPOINTS_RESPONSIVE.wideMin;
    const isUltra = width >= BREAKPOINTS_RESPONSIVE.ultraMin;

    let breakpoint: BreakpointResponsive = 'desktop';
    if (isCompact) {
      breakpoint = 'compact';
    } else if (isMobile) {
      breakpoint = 'mobile';
    } else if (isTablet) {
      breakpoint = 'tablet';
    } else if (isUltra) {
      breakpoint = 'ultra';
    } else if (isWide) {
      breakpoint = 'wide';
    }

    return {
      width,
      height,
      isSmallMobile,
      isCompact,
      isMobile,
      isTablet,
      isDesktop,
      isWide,
      isUltra,
      breakpoint,
    };
  }, [width, height]);
}

export default useResponsive;
