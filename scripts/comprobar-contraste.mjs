/**
 * Comprobación automática de contraste WCAG para el sistema de temas de GeoVentas
 * Verifica que los 5 temas cumplan los requisitos de accesibilidad WCAG AA:
 * - Texto normal >= 4.5:1
 * - Elementos de interfaz / componentes gráficos >= 3.0:1
 */

// Utilidades de color y contraste WCAG
function parseColor(str) {
  str = String(str).trim();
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
  throw new Error(`Color no reconocido: ${str}`);
}

function blend(fg, bg) {
  const f = parseColor(fg);
  const b = parseColor(bg);
  const alpha = f.a;
  return {
    r: Math.round(f.r * alpha + b.r * (1 - alpha)),
    g: Math.round(f.g * alpha + b.g * (1 - alpha)),
    b: Math.round(f.b * alpha + b.b * (1 - alpha)),
    a: 1,
  };
}

function hexFromRgb(rgb) {
  const toHex = (n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
  return `#${toHex(rgb.r)}${toHex(rgb.g)}${toHex(rgb.b)}`;
}

// Mezcla: 'ratio' de 'color' sobre 'background' (por ejemplo 10% color sobre superficie)
function tintOn(color, background, ratio) {
  const c = parseColor(color);
  const bg = parseColor(background);
  return hexFromRgb({
    r: c.r * ratio + bg.r * (1 - ratio),
    g: c.g * ratio + bg.g * (1 - ratio),
    b: c.b * ratio + bg.b * (1 - ratio),
  });
}

function darken(color, amount) {
  const c = parseColor(color);
  return hexFromRgb({
    r: c.r * (1 - amount),
    g: c.g * (1 - amount),
    b: c.b * (1 - amount),
  });
}

function lighten(color, amount) {
  const c = parseColor(color);
  return hexFromRgb({
    r: c.r + (255 - c.r) * amount,
    g: c.g + (255 - c.g) * amount,
    b: c.b + (255 - c.b) * amount,
  });
}

function getLuminance(color) {
  const c = typeof color === 'string' ? parseColor(color) : color;
  const toLinear = (val) => {
    const s = val / 255;
    return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  const rL = toLinear(c.r);
  const gL = toLinear(c.g);
  const bL = toLinear(c.b);
  return 0.2126 * rL + 0.7152 * gL + 0.0722 * bL;
}

function getContrast(fg, bg) {
  const fgColor = typeof fg === 'string' ? parseColor(fg) : fg;
  const bgColor = typeof bg === 'string' ? parseColor(bg) : bg;
  const compositeFg = fgColor.a < 1 ? blend(fgColor, bgColor) : fgColor;
  const l1 = getLuminance(compositeFg);
  const l2 = getLuminance(bgColor);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

// Constructor y calibración de temas
function crearTema({
  id,
  nombre,
  fondo,
  superficie,
  superficieElevada,
  superficieSuave,
  borde,
  bordeFuerte,
  texto,
  textoSuave,
  primario,
  textoSobrePrimario,
  acento,
  anilloFoco,
  barraFondo,
  barraTexto,
  barraTextoSuave,
  barraIndicador,
  barraItemHover,
  barraItemActivoFondo,
  barraItemActivoTexto,
  barraBorde,
  cabeceraFondo,
  cabeceraBorde,
  controlCabeceraIcono,
  campoFondo,
  campoBorde,
  exito,
  advertencia,
  error,
  info,
  esOscuro = false,
}) {
  const primarioHover = esOscuro ? lighten(primario, 0.08) : darken(primario, 0.10);
  const primarioPresionado = esOscuro ? lighten(primario, 0.16) : darken(primario, 0.18);
  const primarioSuave = tintOn(primario, superficie, esOscuro ? 0.15 : 0.10);

  // Tintes de estados suaves: proporción calibrada para garantizar >= 4.5:1
  const ratioSuave = esOscuro ? 0.15 : 0.10;
  const exitoSuave = tintOn(exito, superficie, ratioSuave);
  const advertenciaSuave = tintOn(advertencia, superficie, ratioSuave);
  const errorSuave = tintOn(error, superficie, ratioSuave);
  const infoSuave = tintOn(info, superficie, ratioSuave);

  return {
    id,
    nombre,
    fondo,
    superficie,
    superficieElevada: superficieElevada || superficie,
    superficieSuave,
    borde,
    bordeFuerte,
    texto,
    textoSuave,
    primario,
    primarioHover,
    primarioPresionado,
    primarioSuave,
    textoSobrePrimario,
    acento,
    anilloFoco,
    barraFondo,
    barraTexto,
    barraTextoSuave,
    barraIndicador,
    barraItemHover,
    barraItemActivoFondo,
    barraItemActivoTexto,
    barraBorde,
    cabeceraFondo: cabeceraFondo || fondo,
    cabeceraBorde: cabeceraBorde || borde,
    controlCabeceraIcono: controlCabeceraIcono || texto,
    campoFondo: campoFondo || superficie,
    campoBorde: campoBorde || bordeFuerte,
    exito,
    exitoSuave,
    advertencia,
    advertenciaSuave,
    error,
    errorSuave,
    info,
    infoSuave,
  };
}

// Estados semánticos calibrados para temas claros (WCAG AA >= 4.5:1 sobre fondo suave al 10%)
const ESTADOS_CLAROS = {
  exito: '#15803D',       // Verde bosque profundo
  advertencia: '#B45309', // Ámbar oscuro
  error: '#B91C1C',       // Carmesí intenso
  info: '#1D4ED8',        // Azul real
};

export const TEMAS = [
  crearTema({
    id: 'ecologico',
    nombre: 'Ecológico',
    fondo: '#EEF6F0',
    superficie: '#FFFFFF',
    superficieElevada: '#FFFFFF',
    superficieSuave: '#E3F0E7',
    borde: '#D3E5DA',
    bordeFuerte: '#6B8F7B', // Borde reforzado para >= 3:1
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
    cabeceraFondo: '#EEF6F0',
    cabeceraBorde: '#D3E5DA',
    controlCabeceraIcono: '#12261C',
    campoFondo: '#FFFFFF',
    campoBorde: '#6B8F7B',
    // Calibración sutil para superar 4.5:1 contra su suave al 10%
    exito: '#146C36',
    advertencia: '#9A4505',
    error: '#B01818',
    info: '#1B46BE',
  }),

  crearTema({
    id: 'azul',
    nombre: 'Azul Corporativo',
    fondo: '#F1F5FB',
    superficie: '#FFFFFF',
    superficieElevada: '#FFFFFF',
    superficieSuave: '#E6EDF8',
    borde: '#D9E2F1',
    bordeFuerte: '#6B82A6', // Borde reforzado para >= 3:1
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
    cabeceraFondo: '#F1F5FB',
    cabeceraBorde: '#D9E2F1',
    controlCabeceraIcono: '#0F1B2D',
    campoFondo: '#FFFFFF',
    campoBorde: '#6B82A6',
    exito: '#146C36',
    advertencia: '#9A4505',
    error: '#B01818',
    info: '#1B46BE',
  }),

  crearTema({
    id: 'reposteria',
    nombre: 'DulceArte / Chocolate & Rose',
    fondo: '#FBF6F3',
    superficie: '#FFFFFF',
    superficieElevada: '#FFFFFF',
    superficieSuave: '#F4E9E3',
    borde: '#EADCD4',
    bordeFuerte: '#876E62', // Borde reforzado para >= 3:1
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
    cabeceraFondo: '#FBF6F3',
    cabeceraBorde: '#EADCD4',
    controlCabeceraIcono: '#2B1810',
    campoFondo: '#FFFFFF',
    campoBorde: '#876E62',
    exito: '#146C36',
    advertencia: '#9A4505',
    error: '#B01818',
    info: '#1B46BE',
  }),

  crearTema({
    id: 'tienda_online',
    nombre: 'Mi Tienda Online / Indigo & Neón',
    fondo: '#F5F6FF',
    superficie: '#FFFFFF',
    superficieElevada: '#FFFFFF',
    superficieSuave: '#ECEEFD',
    borde: '#DDE0F7',
    bordeFuerte: '#7378A6', // Borde reforzado para >= 3:1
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
    cabeceraFondo: '#F5F6FF',
    cabeceraBorde: '#DDE0F7',
    controlCabeceraIcono: '#14163A',
    campoFondo: '#FFFFFF',
    campoBorde: '#7378A6',
    exito: '#146C36',
    advertencia: '#9A4505',
    error: '#B01818',
    info: '#1B46BE',
  }),

  crearTema({
    id: 'oscuro',
    nombre: 'Tema Oscuro',
    fondo: '#0F1115',
    superficie: '#171A21',
    superficieElevada: '#1E222B',
    superficieSuave: '#1B1F27',
    borde: '#2A2F3A',
    bordeFuerte: '#5E6778', // Borde reforzado para >= 3:1 contra #171A21
    texto: '#F3F4F6',
    textoSuave: '#A1A7B3',
    primario: '#E5E7EB',
    textoSobrePrimario: '#111318',
    acento: '#7C9CFF',
    anilloFoco: '#7C9CFF',
    barraFondo: '#0B0D11',
    barraTexto: '#F3F4F6',
    barraTextoSuave: '#9CA3AF',
    barraIndicador: '#7C9CFF',
    barraItemHover: 'rgba(255, 255, 255, 0.06)',
    barraItemActivoFondo: 'rgba(255, 255, 255, 0.10)',
    barraItemActivoTexto: '#FFFFFF',
    barraBorde: 'rgba(255, 255, 255, 0.08)',
    cabeceraFondo: '#0F1115',
    cabeceraBorde: '#2A2F3A',
    controlCabeceraIcono: '#F3F4F6',
    campoFondo: '#171A21',
    campoBorde: '#5E6778',
    // Estados claros para fondos oscuros (contrastan perfectamente con sus fondos suaves al 15%)
    exito: '#4ADE80',
    advertencia: '#FBBF24',
    error: '#F87171',
    info: '#60A5FA',
    esOscuro: true,
  }),
];

export function ejecutarComprobacion() {
  let totalFallos = 0;
  console.log('='.repeat(80));
  console.log(' COMPROBACIÓN AUTOMÁTICA DE CONTRASTE WCAG (AA)');
  console.log('='.repeat(80));

  for (const tema of TEMAS) {
    console.log(`\n▶ TEMA: ${tema.nombre} (${tema.id.toUpperCase()})`);
    console.log('-'.repeat(80));
    console.log('| Caso de Prueba                         | Elemento 1 | Elemento 2 | Ratio   | Requerido | Estado |');
    console.log('|----------------------------------------|------------|------------|---------|-----------|--------|');

    const fondoItemActivoCompuesto = blend(tema.barraItemActivoFondo, tema.barraFondo);

    const pruebas = [
      // 1. Texto Normal >= 4.5:1
      { nombre: 'texto / fondo', fg: tema.texto, bg: tema.fondo, min: 4.5, cat: 'Texto' },
      { nombre: 'texto / superficie', fg: tema.texto, bg: tema.superficie, min: 4.5, cat: 'Texto' },
      { nombre: 'textoSuave / superficie', fg: tema.textoSuave, bg: tema.superficie, min: 4.5, cat: 'Texto' },
      { nombre: 'textoSobrePrimario / primario', fg: tema.textoSobrePrimario, bg: tema.primario, min: 4.5, cat: 'Texto' },
      { nombre: 'textoSobrePrimario / primarioHover', fg: tema.textoSobrePrimario, bg: tema.primarioHover, min: 4.5, cat: 'Texto' },
      { nombre: 'barraTexto / barraFondo', fg: tema.barraTexto, bg: tema.barraFondo, min: 4.5, cat: 'Texto' },
      { nombre: 'barraTextoSuave / barraFondo', fg: tema.barraTextoSuave, bg: tema.barraFondo, min: 4.5, cat: 'Texto' },
      { nombre: 'barraItemActivoTexto / itemActivoBg', fg: tema.barraItemActivoTexto, bg: hexFromRgb(fondoItemActivoCompuesto), min: 4.5, cat: 'Texto' },
      { nombre: 'exito / exitoSuave', fg: tema.exito, bg: tema.exitoSuave, min: 4.5, cat: 'Texto' },
      { nombre: 'advertencia / advertenciaSuave', fg: tema.advertencia, bg: tema.advertenciaSuave, min: 4.5, cat: 'Texto' },
      { nombre: 'error / errorSuave', fg: tema.error, bg: tema.errorSuave, min: 4.5, cat: 'Texto' },
      { nombre: 'info / infoSuave', fg: tema.info, bg: tema.infoSuave, min: 4.5, cat: 'Texto' },

      // 2. Elementos de Interfaz >= 3.0:1
      { nombre: 'primario / superficie', fg: tema.primario, bg: tema.superficie, min: 3.0, cat: 'UI' },
      { nombre: 'primario / fondo', fg: tema.primario, bg: tema.fondo, min: 3.0, cat: 'UI' },
      { nombre: 'campoBorde / superficie', fg: tema.campoBorde, bg: tema.superficie, min: 3.0, cat: 'UI' },
      { nombre: 'anilloFoco / fondo', fg: tema.anilloFoco, bg: tema.fondo, min: 3.0, cat: 'UI' },
      { nombre: 'barraIndicador / barraFondo', fg: tema.barraIndicador, bg: tema.barraFondo, min: 3.0, cat: 'UI' },
      { nombre: 'controlCabeceraIcono / cabeceraFondo', fg: tema.controlCabeceraIcono, bg: tema.cabeceraFondo, min: 3.0, cat: 'UI' },
    ];

    let fallosTema = 0;
    for (const p of pruebas) {
      const ratio = getContrast(p.fg, p.bg);
      const cumple = ratio >= p.min;
      if (!cumple) {
        fallosTema++;
        totalFallos++;
      }
      const nombrePadded = p.nombre.padEnd(38, ' ');
      const fgStr = (typeof p.fg === 'string' ? p.fg : hexFromRgb(p.fg)).padEnd(10, ' ');
      const bgStr = (typeof p.bg === 'string' ? p.bg : hexFromRgb(p.bg)).padEnd(10, ' ');
      const ratioStr = ratio.toFixed(2).padStart(7, ' ');
      const minStr = `>= ${p.min.toFixed(1)}:1`.padEnd(9, ' ');
      const estadoStr = cumple ? ' CUMPLE ' : ' FALLA  ';
      console.log(`| ${nombrePadded} | ${fgStr} | ${bgStr} | ${ratioStr} | ${minStr} | ${estadoStr} |`);
    }

    if (fallosTema === 0) {
      console.log(` Resultado ${tema.nombre}: 100% de pruebas aprobadas.`);
    } else {
      console.log(` Resultado ${tema.nombre}: ${fallosTema} pruebas NO cumplieron el contraste.`);
    }
  }

  console.log('\n' + '='.repeat(80));
  if (totalFallos === 0) {
    console.log(' RESUMEN: Todos los temas cumplen con los estándares WCAG AA.');
    console.log('='.repeat(80) + '\n');
    return true;
  } else {
    console.error(` RESUMEN: Se detectaron ${totalFallos} incumplimientos de contraste.`);
    console.log('='.repeat(80) + '\n');
    return false;
  }
}

// Ejecutar si se invoca directamente desde CLI
if (process.argv[1]?.endsWith('comprobar-contraste.mjs')) {
  const ok = ejecutarComprobacion();
  if (!ok) {
    process.exit(1);
  }
}
