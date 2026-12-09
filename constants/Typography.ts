import { Platform, TextStyle } from 'react-native';

/**
 * ============================================================================
 * SISTEMA TIPOGRÁFICO CENTRALIZADO - GEOVENTAS v1.0
 * ============================================================================
 * Diseño Senior & Código Limpio:
 * - Familia Principal: Inter (con fallbacks nativos del sistema)
 * - Escala armónica modular basada en 4px/8px
 * - Tokens semánticos fuertemente tipados
 * - Jerarquías claras para títulos, subtítulos, tablas, modales y botones
 * ============================================================================
 */

// 1. Familias de Fuente
export const Fonts = {
  regular: Platform.select({
    web: 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    default: 'System',
  }),
  medium: Platform.select({
    web: 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    default: 'System',
  }),
  semiBold: Platform.select({
    web: 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    default: 'System',
  }),
  bold: Platform.select({
    web: 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    default: 'System',
  }),
  mono: Platform.select({
    web: 'ui-monospace, "SFMono-Regular", "Menlo", Monaco, Consolas, monospace',
    default: 'monospace',
  }),
} as const;

// 2. Escalas de Tamaño de Fuente
export const FontSizes = {
  xs: 11,
  sm: 12,
  base: 14,
  md: 16,
  lg: 18,
  xl: 20,
  xxl: 24,
  display: 32,
} as const;

// 3. Escalas de Altura de Línea (Line Heights)
export const LineHeights = {
  xs: 14,
  sm: 16,
  base: 20,
  md: 22,
  lg: 24,
  xl: 26,
  xxl: 32,
  display: 40,
} as const;

// 4. Pesos Tipográficos
export const FontWeights = {
  regular: '400' as const,
  medium: '500' as const,
  semiBold: '600' as const,
  bold: '700' as const,
  heavy: '800' as const,
};

// 5. Jerarquías y Variantes Oficiales
export const Typography = {
  fonts: Fonts,
  sizes: FontSizes,
  lineHeights: LineHeights,
  weights: FontWeights,

  // --- Títulos y Encabezados ---
  h1: {
    fontFamily: Fonts.bold,
    fontSize: FontSizes.display,
    lineHeight: LineHeights.display,
    fontWeight: FontWeights.bold,
  } as TextStyle,

  h2: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.xxl,
    lineHeight: LineHeights.xxl,
    fontWeight: FontWeights.semiBold,
  } as TextStyle,

  h3: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.lg,
    lineHeight: LineHeights.lg,
    fontWeight: FontWeights.semiBold,
  } as TextStyle,

  // --- Contenido y Párrafos ---
  body: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.base,
    lineHeight: LineHeights.base,
    fontWeight: FontWeights.regular,
  } as TextStyle,

  bodyMedium: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.base,
    lineHeight: LineHeights.base,
    fontWeight: FontWeights.medium,
  } as TextStyle,

  bodyBold: {
    fontFamily: Fonts.bold,
    fontSize: FontSizes.base,
    lineHeight: LineHeights.base,
    fontWeight: FontWeights.bold,
  } as TextStyle,

  small: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    lineHeight: LineHeights.sm,
    fontWeight: FontWeights.regular,
  } as TextStyle,

  caption: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    lineHeight: LineHeights.sm,
    fontWeight: FontWeights.regular,
  } as TextStyle,

  subtitle: {
    fontFamily: Fonts.regular,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: FontWeights.regular,
  } as TextStyle,

  // --- Componentes Específicos ---
  cardTitle: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.lg,
    lineHeight: LineHeights.lg,
    fontWeight: FontWeights.semiBold,
  } as TextStyle,

  modalTitle: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.xl,
    lineHeight: LineHeights.xl,
    fontWeight: FontWeights.semiBold,
  } as TextStyle,

  tableHeader: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.xs,
    lineHeight: LineHeights.xs,
    letterSpacing: 0.6,
    textTransform: 'uppercase' as const,
    fontWeight: FontWeights.semiBold,
  } as TextStyle,

  button: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.base,
    lineHeight: LineHeights.base,
    fontWeight: FontWeights.semiBold,
  } as TextStyle,

  buttonSmall: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.sm,
    lineHeight: LineHeights.sm,
    fontWeight: FontWeights.semiBold,
  } as TextStyle,

  badge: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.sm,
    lineHeight: LineHeights.sm,
    fontWeight: FontWeights.semiBold,
  } as TextStyle,

  label: {
    fontFamily: Fonts.medium,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: FontWeights.medium,
  } as TextStyle,

  // --- Adaptaciones Responsivas y HUD ---
  h1Desktop: {
    fontFamily: Fonts.bold,
    fontSize: FontSizes.display,
    lineHeight: LineHeights.display,
    fontWeight: FontWeights.bold,
  } as TextStyle,

  h1Mobile: {
    fontFamily: Fonts.bold,
    fontSize: 26,
    lineHeight: 32,
    fontWeight: FontWeights.bold,
  } as TextStyle,

  cadHud: {
    fontFamily: Fonts.mono,
    fontSize: 10,
    lineHeight: 13,
  } as TextStyle,
};

export type TypographyVariant = keyof typeof Typography;

export default Typography;
