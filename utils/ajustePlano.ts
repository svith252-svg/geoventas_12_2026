/**
 * ====================================================================
 * CÁLCULO DE AJUSTE AUTOMÁTICO DE PLANO CAD VECTORIAL
 * Módulo puro sin efectos secundarios, 100% testeable.
 * Aplica escalado contain, margen de 10m, inversión cartesiana Y
 * y normalización de coordenadas UTM grandes.
 * ====================================================================
 */

import type { ResultadoProcesamientoPlano, Punto2D } from '../types/index.ts';

export const MARGEN_PLANO_M = 10; // Margen de seguridad estándar de 10 metros

export interface BoundingBox {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  width: number;
  height: number;
}

export interface LineaGrilla {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  tipo: 'horizontal' | 'vertical';
  coordenadaMundo: number;
}

export interface OpcionesAjuste {
  margenMetros?: number;
  paddingSeguridadPx?: number;
  pasoGrillaMetros?: number;
}

export interface AjustePlanoResult {
  esValido: boolean;
  motivoInvalido?: string;
  bboxOriginal: BoundingBox;
  bboxAjustado: BoundingBox;
  escala: number; // Píxeles por metro
  desplazamientoX: number; // Offset de centrado X en pantalla
  desplazamientoY: number; // Offset de centrado Y en pantalla
  anchoContenedor: number;
  altoContenedor: number;
  transformarPunto: (p: { x: number; y: number }) => { x: number; y: number };
  puntosToSvgPolygon: (pts: Array<{ x: number; y: number }>) => string;
  lineasGrilla: LineaGrilla[];
}

/**
 * Filtra valores atípicos (outliers) utilizando el rango intercuartílico (IQR).
 * Protege contra puntos aislados o anotaciones remotas en planos CAD.
 */
export function filtrarOutliersIQR(valores: number[]): { minValido: number; maxValido: number } {
  if (valores.length === 0) {
    return { minValido: 0, maxValido: 0 };
  }
  if (valores.length < 8) {
    return {
      minValido: Math.min(...valores),
      maxValido: Math.max(...valores),
    };
  }

  const ordenados = [...valores].sort((a, b) => a - b);
  const q1Index = Math.floor(ordenados.length * 0.25);
  const q3Index = Math.floor(ordenados.length * 0.75);

  const q1 = ordenados[q1Index];
  const q3 = ordenados[q3Index];
  const iqr = q3 - q1;

  // Si el IQR es 0 (ej. todos los puntos coinciden), usamos el rango natural
  if (iqr <= 0.0001) {
    return {
      minValido: ordenados[0],
      maxValido: ordenados[ordenados.length - 1],
    };
  }

  const limiteInferior = q1 - 3.0 * iqr;
  const limiteSuperior = q3 + 3.0 * iqr;

  const inliers = ordenados.filter((v) => v >= limiteInferior && v <= limiteSuperior);
  if (inliers.length < 3) {
    return {
      minValido: ordenados[0],
      maxValido: ordenados[ordenados.length - 1],
    };
  }

  return {
    minValido: inliers[0],
    maxValido: inliers[inliers.length - 1],
  };
}

/**
 * Extrae todos los puntos de un resultado vectorial
 */
export function extraerPuntosDeResultado(resultado?: ResultadoProcesamientoPlano | null): Punto2D[] {
  if (!resultado) return [];
  const puntos: Punto2D[] = [];

  const agregarPunto = (p?: Punto2D | null) => {
    if (p && Number.isFinite(p.x) && Number.isFinite(p.y)) {
      puntos.push({ x: p.x, y: p.y });
    }
  };

  (resultado.manzanas || []).forEach((m) => {
    (m.vertices || []).forEach(agregarPunto);
    if (m.centroideX !== undefined && m.centroideY !== undefined) {
      agregarPunto({ x: m.centroideX, y: m.centroideY });
    }
  });

  (resultado.lotes || []).forEach((l) => {
    (l.vertices || []).forEach(agregarPunto);
    (l.partes || []).forEach(parte => {
      parte.vertices.forEach(agregarPunto);
      parte.huecos.forEach(ring => ring.forEach(agregarPunto));
    });
    if (l.centroideX !== undefined && l.centroideY !== undefined) {
      agregarPunto({ x: l.centroideX, y: l.centroideY });
    }
  });

  (resultado.vias || []).forEach((v) => {
    (v.puntos || []).forEach(agregarPunto);
  });

  return puntos;
}

/**
 * Calcula el ajuste del plano al contorno exacto de la pantalla (contain).
 * Garantiza inversión cartesiana Y y compatibilidad con coordenadas UTM grandes.
 */
export function calcularAjustePlano(
  resultado: ResultadoProcesamientoPlano | null | undefined,
  anchoContenedor: number,
  altoContenedor: number,
  opciones: OpcionesAjuste = {}
): AjustePlanoResult {
  const margenM = opciones.margenMetros !== undefined ? Math.max(0, opciones.margenMetros) : MARGEN_PLANO_M;
  const paddingPx = opciones.paddingSeguridadPx !== undefined ? Math.max(0, opciones.paddingSeguridadPx) : 16;

  const bboxVacia: BoundingBox = { minX: 0, maxX: 0, minY: 0, maxY: 0, width: 0, height: 0 };
  const fallbackInvalido = (motivo: string): AjustePlanoResult => ({
    esValido: false,
    motivoInvalido: motivo,
    bboxOriginal: bboxVacia,
    bboxAjustado: bboxVacia,
    escala: 1,
    desplazamientoX: 0,
    desplazamientoY: 0,
    anchoContenedor: Math.max(0, anchoContenedor),
    altoContenedor: Math.max(0, altoContenedor),
    transformarPunto: (p) => ({ x: p.x || 0, y: p.y || 0 }),
    puntosToSvgPolygon: () => '',
    lineasGrilla: [],
  });

  if (!resultado) {
    return fallbackInvalido('No se proporcionó información cartográfica del plano.');
  }

  if (!Number.isFinite(anchoContenedor) || anchoContenedor <= 0 || !Number.isFinite(altoContenedor) || altoContenedor <= 0) {
    return fallbackInvalido('Dimensiones de pantalla insuficientes o inválidas.');
  }

  const puntos = extraerPuntosDeResultado(resultado);
  if (puntos.length === 0) {
    return fallbackInvalido('El plano no contiene entidades geométricas legibles.');
  }

  const xs = puntos.map((p) => p.x);
  const ys = puntos.map((p) => p.y);

  // Every imported vertex contributes to the viewport, including distant parcels.
  const filtroX = { minValido: xs.reduce((a, b) => Math.min(a, b), Infinity), maxValido: xs.reduce((a, b) => Math.max(a, b), -Infinity) };
  const filtroY = { minValido: ys.reduce((a, b) => Math.min(a, b), Infinity), maxValido: ys.reduce((a, b) => Math.max(a, b), -Infinity) };

  const origMinX = filtroX.minValido;
  const origMaxX = filtroX.maxValido;
  const origMinY = filtroY.minValido;
  const origMaxY = filtroY.maxValido;

  let origW = origMaxX - origMinX;
  let origH = origMaxY - origMinY;

  // Si el plano es un único punto o línea plana, dar dimensión mínima de 10m
  if (origW <= 0.001) origW = 10;
  if (origH <= 0.001) origH = 10;

  const bboxOriginal: BoundingBox = {
    minX: origMinX,
    maxX: origMaxX,
    minY: origMinY,
    maxY: origMaxY,
    width: origW,
    height: origH,
  };

  // Expandir con margen de seguridad en metros
  const adjMinX = origMinX - margenM;
  const adjMaxX = origMaxX + margenM;
  const adjMinY = origMinY - margenM;
  const adjMaxY = origMaxY + margenM;
  const adjW = adjMaxX - adjMinX;
  const adjH = adjMaxY - adjMinY;

  const bboxAjustado: BoundingBox = {
    minX: adjMinX,
    maxX: adjMaxX,
    minY: adjMinY,
    maxY: adjMaxY,
    width: adjW,
    height: adjH,
  };

  // Espacio útil de dibujo descontando padding de seguridad
  const disponibleW = Math.max(10, anchoContenedor - paddingPx * 2);
  const disponibleH = Math.max(10, altoContenedor - paddingPx * 2);

  // Escala "contain"
  const escala = Math.min(disponibleW / adjW, disponibleH / adjH);

  // Centrado en el lienzo
  const contenidoPixelW = adjW * escala;
  const contenidoPixelH = adjH * escala;
  const desplazamientoX = paddingPx + (disponibleW - contenidoPixelW) / 2;
  const desplazamientoY = paddingPx + (disponibleH - contenidoPixelH) / 2;

  /**
   * Transforma una coordenada del mundo CAD (Cartesiano, Y hacia arriba)
   * a coordenadas de pantalla SVG (Y hacia abajo, normalizando origen UTM).
   */
  const transformarPunto = (p: { x: number; y: number }): { x: number; y: number } => {
    if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) {
      return { x: 0, y: 0 };
    }
    const xRel = p.x - adjMinX;
    const yRel = adjMaxY - p.y; // Inversión cartesiana: el máximo Y del mundo es el mínimo Y de la pantalla

    return {
      x: desplazamientoX + xRel * escala,
      y: desplazamientoY + yRel * escala,
    };
  };

  /**
   * Convierte un arreglo de vértices a cadena de puntos SVG: "x1,y1 x2,y2 ..."
   */
  const puntosToSvgPolygon = (pts: Array<{ x: number; y: number }>): string => {
    if (!pts || pts.length === 0) return '';
    return pts
      .map((p) => {
        const pt = transformarPunto(p);
        return `${pt.x.toFixed(2)},${pt.y.toFixed(2)}`;
      })
      .join(' ');
  };

  // Generar líneas de grilla sutiles acotadas al bounding box del plano
  const lineasGrilla: LineaGrilla[] = [];
  const pasoM = opciones.pasoGrillaMetros && opciones.pasoGrillaMetros > 0
    ? opciones.pasoGrillaMetros
    : calcularPasoGrillaOptimo(adjW, adjH);

  const inicioX = Math.ceil(adjMinX / pasoM) * pasoM;
  for (let x = inicioX; x <= adjMaxX; x += pasoM) {
    const p1 = transformarPunto({ x, y: adjMinY });
    const p2 = transformarPunto({ x, y: adjMaxY });
    lineasGrilla.push({
      x1: p1.x,
      y1: p1.y,
      x2: p2.x,
      y2: p2.y,
      tipo: 'vertical',
      coordenadaMundo: x,
    });
  }

  const inicioY = Math.ceil(adjMinY / pasoM) * pasoM;
  for (let y = inicioY; y <= adjMaxY; y += pasoM) {
    const p1 = transformarPunto({ x: adjMinX, y });
    const p2 = transformarPunto({ x: adjMaxX, y });
    lineasGrilla.push({
      x1: p1.x,
      y1: p1.y,
      x2: p2.x,
      y2: p2.y,
      tipo: 'horizontal',
      coordenadaMundo: y,
    });
  }

  return {
    esValido: true,
    bboxOriginal,
    bboxAjustado,
    escala,
    desplazamientoX,
    desplazamientoY,
    anchoContenedor,
    altoContenedor,
    transformarPunto,
    puntosToSvgPolygon,
    lineasGrilla,
  };
}

/**
 * Determina el paso de grilla métrico más legible según la extensión del proyecto
 */
function calcularPasoGrillaOptimo(anchoM: number, altoM: number): number {
  const mayorM = Math.max(anchoM, altoM);
  if (mayorM <= 50) return 10;
  if (mayorM <= 150) return 25;
  if (mayorM <= 400) return 50;
  if (mayorM <= 1000) return 100;
  return 250;
}
