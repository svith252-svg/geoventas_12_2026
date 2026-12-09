/**
 * ============================================================================
 * UTILIDADES DE COLOR PARA EL NAVEGADOR LATERAL - GEOVENTAS
 * ============================================================================
 * Provee funciones puras para calcular colores derivados con canal alfa
 * (rgba) compatibles universalmente en Web, iOS y Android, y para validar
 * el ratio de contraste WCAG 2.1 sobre fondos arbitrarios.
 * ============================================================================
 */

export interface ColoresDerivadosNavegador {
  barraFondo: string;
  barraTexto: string;
  acento: string;
  primario: string;
  textoSuave: string;
  textoTitulo: string;
  iconoNormal: string;
  fondoHover: string;
  fondoPresionado: string;
  linea: string;
  fondoActivo: string;
  sombraLogo: string;
}

/**
 * Convierte cualquier color hexadecimal (#RGB, #RRGGBB) o rgb en rgba con opacidad
 */
export function conAlfa(color: string, alfa: number): string {
  if (!color) {
    return `rgba(255, 255, 255, ${alfa})`;
  }

  const colorLimpio = color.trim();

  // Si ya es un color rgba, reemplazar el canal alfa
  if (colorLimpio.startsWith('rgba')) {
    const partes = colorLimpio.match(/[\d.]+/g);
    if (partes && partes.length >= 3) {
      return `rgba(${partes[0]}, ${partes[1]}, ${partes[2]}, ${alfa})`;
    }
  }

  // Si es rgb, convertir a rgba
  if (colorLimpio.startsWith('rgb')) {
    const partes = colorLimpio.match(/[\d.]+/g);
    if (partes && partes.length >= 3) {
      return `rgba(${partes[0]}, ${partes[1]}, ${partes[2]}, ${alfa})`;
    }
  }

  // Si es hexadecimal
  if (colorLimpio.startsWith('#')) {
    let hex = colorLimpio.slice(1);
    if (hex.length === 3) {
      hex = hex
        .split('')
        .map((caracter) => caracter + caracter)
        .join('');
    }
    const entero = parseInt(hex.slice(0, 6), 16);
    if (isNaN(entero)) {
      return `rgba(255, 255, 255, ${alfa})`;
    }
    const r = (entero >> 16) & 255;
    const g = (entero >> 8) & 255;
    const b = entero & 255;
    return `rgba(${r}, ${g}, ${b}, ${alfa})`;
  }

  return colorLimpio;
}

/**
 * Calcula los 8 colores derivados a partir de los 4 tokens base del tema
 */
export function obtenerColoresDerivadosNavegador(
  barraFondo: string,
  barraTexto: string,
  acento: string,
  primario: string
): ColoresDerivadosNavegador {
  return {
    barraFondo,
    barraTexto,
    acento,
    primario,
    // textoSuave: barraTexto al 66 % de opacidad
    textoSuave: conAlfa(barraTexto, 0.66),
    // textoTitulo: barraTexto al 62 % con opacidad adicional 0.8 (0.62 * 0.8 = 0.496)
    textoTitulo: conAlfa(barraTexto, 0.496),
    // iconoNormal: barraTexto al 82 %
    iconoNormal: conAlfa(barraTexto, 0.82),
    // fondoHover: barraTexto al 8 %
    fondoHover: conAlfa(barraTexto, 0.08),
    // fondoPresionado: barraTexto al 15 %
    fondoPresionado: conAlfa(barraTexto, 0.15),
    // linea: barraTexto al 12 %
    linea: conAlfa(barraTexto, 0.12),
    // fondoActivo: acento al 16 %
    fondoActivo: conAlfa(acento, 0.16),
    // sombraLogo: primario al 45 % en fondo claro, sombra sutil en fondo oscuro para evitar resplandor excesivo
    sombraLogo:
      barraFondo && calcularLuminanciaRelativa(extraerRgb(barraFondo)) < 0.08
        ? 'rgba(0, 0, 0, 0.35)'
        : conAlfa(primario, 0.40),
  };
}

/**
 * Convierte color hex o rgb a componentes numéricos [r, g, b]
 */
export function extraerRgb(color: string): [number, number, number] {
  const limpio = (color || '#000000').trim();
  if (limpio.startsWith('#')) {
    let hex = limpio.slice(1);
    if (hex.length === 3) {
      hex = hex
        .split('')
        .map((c) => c + c)
        .join('');
    }
    const entero = parseInt(hex.slice(0, 6), 16) || 0;
    return [(entero >> 16) & 255, (entero >> 8) & 255, entero & 255];
  }
  const coincidencias = limpio.match(/[\d.]+/g);
  if (coincidencias && coincidencias.length >= 3) {
    return [
      parseInt(coincidencias[0], 10),
      parseInt(coincidencias[1], 10),
      parseInt(coincidencias[2], 10),
    ];
  }
  return [0, 0, 0];
}

/**
 * Calcula la luminancia relativa conforme a WCAG 2.1
 */
export function calcularLuminanciaRelativa(rgb: [number, number, number]): number {
  const canales = rgb.map((valor) => {
    const v = valor / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  return canales[0] * 0.2126 + canales[1] * 0.7152 + canales[2] * 0.0722;
}

/**
 * Mezcla un color frontal sobre un fondo con un factor alfa dado
 */
export function mezclarColores(
  fondo: [number, number, number],
  frente: [number, number, number],
  alfa: number
): [number, number, number] {
  return [
    Math.round(fondo[0] * (1 - alfa) + frente[0] * alfa),
    Math.round(fondo[1] * (1 - alfa) + frente[1] * alfa),
    Math.round(fondo[2] * (1 - alfa) + frente[2] * alfa),
  ];
}

/**
 * Calcula el ratio de contraste entre dos colores (e.g. 4.5 para 4.5:1)
 */
export function calcularRatioContraste(
  colorFondo: string,
  colorTexto: string,
  alfaTexto: number = 1
): number {
  const rgbFondo = extraerRgb(colorFondo);
  const rgbTextoBruto = extraerRgb(colorTexto);
  const rgbTextoFinal =
    alfaTexto < 1 ? mezclarColores(rgbFondo, rgbTextoBruto, alfaTexto) : rgbTextoBruto;

  const lumFondo = calcularLuminanciaRelativa(rgbFondo);
  const lumTexto = calcularLuminanciaRelativa(rgbTextoFinal);

  const masClaro = Math.max(lumFondo, lumTexto);
  const masOscuro = Math.min(lumFondo, lumTexto);

  return (masClaro + 0.05) / (masOscuro + 0.05);
}
