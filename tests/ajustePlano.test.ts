import test, { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  calcularAjustePlano,
  filtrarOutliersIQR,
  extraerPuntosDeResultado,
  MARGEN_PLANO_M,
} from '../utils/ajustePlano.ts';
import type { ResultadoProcesamientoPlano } from '../types/index.ts';

describe('Pruebas unitarias de ajustePlano (Fase 2)', () => {
  it('1. Debe filtrar outliers extremos con IQR conservando inliers', () => {
    // 10 puntos normales entre 100 y 110, y 1 outlier extremo en 50000
    const vals = [100, 101, 102, 103, 104, 105, 106, 107, 108, 109, 50000];
    const res = filtrarOutliersIQR(vals);
    assert.equal(res.minValido, 100);
    assert.equal(res.maxValido, 109);
  });

  it('2. Debe manejar correctamente un plano horizontal (ancho > alto)', () => {
    const mockResultado: ResultadoProcesamientoPlano = {
      archivoId: 'h1',
      unidadDibujo: 'Metros',
      factorConversionMetros: 1,
      sistemaCoordenadas: 'UTM_17S',
      capasDisponibles: [],
      totalManzanas: 1,
      totalLotes: 2,
      totalTextos: 0,
      elementosDescartados: 0,
      areaTotalM2: 2000,
      advertencias: [],
      manzanas: [
        {
          nombre: 'A',
          totalLotes: 2,
          areaM2: 2000,
          perimetroM: 240,
          centroideX: 100,
          centroideY: 25,
          vertices: [
            { x: 0, y: 0 },
            { x: 200, y: 0 },
            { x: 200, y: 50 },
            { x: 0, y: 50 },
          ],
        },
      ],
      lotes: [],
      vias: [],
    };

    // Viewport 1000x500
    const ajuste = calcularAjustePlano(mockResultado, 1000, 500, { paddingSeguridadPx: 0 });
    assert.equal(ajuste.esValido, true);
    // Ancho original 200, con margen 10m por lado = 220m
    assert.equal(ajuste.bboxAjustado.width, 220);
    // Alto original 50, con margen 10m por lado = 70m
    assert.equal(ajuste.bboxAjustado.height, 70);
    // Escala contain debe ser min(1000/220, 500/70) = min(4.545, 7.142) = ~4.545
    assert.ok(ajuste.escala > 4.5 && ajuste.escala < 4.6);
  });

  it('3. Debe manejar correctamente un plano vertical (alto > ancho)', () => {
    const mockResultado: ResultadoProcesamientoPlano = {
      archivoId: 'v1',
      unidadDibujo: 'Metros',
      factorConversionMetros: 1,
      sistemaCoordenadas: 'UTM_17S',
      capasDisponibles: [],
      totalManzanas: 1,
      totalLotes: 1,
      totalTextos: 0,
      elementosDescartados: 0,
      areaTotalM2: 5000,
      advertencias: [],
      manzanas: [],
      lotes: [
        {
          numero: '01',
          manzanaNombre: 'A',
          areaM2: 5000,
          perimetroM: 300,
          centroideX: 25,
          centroideY: 100,
          estado: 'Disponible',
          precioSoles: 50000,
          vertices: [
            { x: 0, y: 0 },
            { x: 50, y: 0 },
            { x: 50, y: 200 },
            { x: 0, y: 200 },
          ],
        },
      ],
      vias: [],
    };

    const ajuste = calcularAjustePlano(mockResultado, 800, 800, { paddingSeguridadPx: 0 });
    assert.equal(ajuste.esValido, true);
    // Alto ajustado = 200 + 20 = 220
    assert.equal(ajuste.bboxAjustado.height, 220);
    // Ancho ajustado = 50 + 20 = 70
    assert.equal(ajuste.bboxAjustado.width, 70);
    // Escala contain: min(800/70, 800/220) = 800/220 = ~3.636
    assert.ok(ajuste.escala > 3.6 && ajuste.escala < 3.7);
  });

  it('4. Debe manejar correctamente un plano cuadrado', () => {
    const mockResultado: ResultadoProcesamientoPlano = {
      archivoId: 'sq1',
      unidadDibujo: 'Metros',
      factorConversionMetros: 1,
      sistemaCoordenadas: 'UTM_17S',
      capasDisponibles: [],
      totalManzanas: 0,
      totalLotes: 1,
      totalTextos: 0,
      elementosDescartados: 0,
      areaTotalM2: 10000,
      advertencias: [],
      manzanas: [],
      lotes: [
        {
          numero: 'L1',
          manzanaNombre: 'Mz1',
          areaM2: 10000,
          perimetroM: 400,
          centroideX: 50,
          centroideY: 50,
          estado: 'Disponible',
          precioSoles: 80000,
          vertices: [
            { x: 0, y: 0 },
            { x: 100, y: 0 },
            { x: 100, y: 100 },
            { x: 0, y: 100 },
          ],
        },
      ],
      vias: [],
    };

    const ajuste = calcularAjustePlano(mockResultado, 600, 600, { paddingSeguridadPx: 0 });
    assert.equal(ajuste.esValido, true);
    assert.equal(ajuste.bboxAjustado.width, 120);
    assert.equal(ajuste.bboxAjustado.height, 120);
    assert.equal(ajuste.escala, 600 / 120); // 5.0 exacto
  });

  it('5. Debe invertir correctamente el eje Y (Cartesiano vs Pantalla SVG)', () => {
    const mockResultado: ResultadoProcesamientoPlano = {
      archivoId: 'inv1',
      unidadDibujo: 'Metros',
      factorConversionMetros: 1,
      sistemaCoordenadas: 'UTM_17S',
      capasDisponibles: [],
      totalManzanas: 0,
      totalLotes: 1,
      totalTextos: 0,
      elementosDescartados: 0,
      areaTotalM2: 100,
      advertencias: [],
      manzanas: [],
      lotes: [
        {
          numero: '1',
          manzanaNombre: 'A',
          areaM2: 100,
          perimetroM: 40,
          centroideX: 5,
          centroideY: 5,
          estado: 'Disponible',
          precioSoles: 10000,
          vertices: [
            { x: 0, y: 0 },
            { x: 10, y: 10 },
          ],
        },
      ],
      vias: [],
    };

    const ajuste = calcularAjustePlano(mockResultado, 500, 500, { paddingSeguridadPx: 0, margenMetros: 0 });
    assert.equal(ajuste.esValido, true);
    // El punto con y=10 (más alto en CAD) debe tener MENOR valor Y en pantalla que el punto y=0 (más bajo en CAD)
    const ptAlto = ajuste.transformarPunto({ x: 5, y: 10 });
    const ptBajo = ajuste.transformarPunto({ x: 5, y: 0 });
    assert.ok(ptAlto.y < ptBajo.y, 'El punto superior en CAD debe mapearse arriba (menor Y) en SVG');
  });

  it('6. Debe soportar coordenadas UTM grandes sin perder precisión ni colapsar', () => {
    // Coordenadas típicas UTM Zona 17S Perú (Este ~280,000, Norte ~8,650,000)
    const utmX = 285430;
    const utmY = 8652190;
    const mockResultado: ResultadoProcesamientoPlano = {
      archivoId: 'utm1',
      unidadDibujo: 'Metros',
      factorConversionMetros: 1,
      sistemaCoordenadas: 'UTM_17S',
      capasDisponibles: [],
      totalManzanas: 0,
      totalLotes: 1,
      totalTextos: 0,
      elementosDescartados: 0,
      areaTotalM2: 400,
      advertencias: [],
      manzanas: [],
      lotes: [
        {
          numero: '01',
          manzanaNombre: 'M1',
          areaM2: 400,
          perimetroM: 80,
          centroideX: utmX + 10,
          centroideY: utmY + 10,
          estado: 'Disponible',
          precioSoles: 45000,
          vertices: [
            { x: utmX, y: utmY },
            { x: utmX + 20, y: utmY },
            { x: utmX + 20, y: utmY + 20 },
            { x: utmX, y: utmY + 20 },
          ],
        },
      ],
      vias: [],
    };

    const ajuste = calcularAjustePlano(mockResultado, 800, 600);
    assert.equal(ajuste.esValido, true);
    assert.ok(Number.isFinite(ajuste.escala));
    assert.ok(ajuste.escala > 0);

    const pantallaPt = ajuste.transformarPunto({ x: utmX + 10, y: utmY + 10 });
    assert.ok(pantallaPt.x >= 0 && pantallaPt.x <= 800);
    assert.ok(pantallaPt.y >= 0 && pantallaPt.y <= 600);
  });

  it('7. Debe aplicar el margen estándar de MARGEN_PLANO_M = 10 metros', () => {
    const mockResultado: ResultadoProcesamientoPlano = {
      archivoId: 'm10',
      unidadDibujo: 'Metros',
      factorConversionMetros: 1,
      sistemaCoordenadas: 'UTM_17S',
      capasDisponibles: [],
      totalManzanas: 0,
      totalLotes: 1,
      totalTextos: 0,
      elementosDescartados: 0,
      areaTotalM2: 100,
      advertencias: [],
      manzanas: [],
      lotes: [
        {
          numero: '1',
          manzanaNombre: 'A',
          areaM2: 100,
          perimetroM: 40,
          centroideX: 25,
          centroideY: 25,
          estado: 'Disponible',
          precioSoles: 20000,
          vertices: [
            { x: 10, y: 10 },
            { x: 40, y: 40 },
          ],
        },
      ],
      vias: [],
    };

    const ajuste = calcularAjustePlano(mockResultado, 500, 500);
    assert.equal(ajuste.bboxOriginal.minX, 10);
    assert.equal(ajuste.bboxOriginal.maxX, 40);
    assert.equal(ajuste.bboxAjustado.minX, 10 - MARGEN_PLANO_M); // 0
    assert.equal(ajuste.bboxAjustado.maxX, 40 + MARGEN_PLANO_M); // 50
    assert.equal(ajuste.bboxAjustado.width, 50);
  });

  it('8. Debe manejar correctamente un caso límite de 1 solo lote o punto', () => {
    const mockResultado: ResultadoProcesamientoPlano = {
      archivoId: 'un-lote',
      unidadDibujo: 'Metros',
      factorConversionMetros: 1,
      sistemaCoordenadas: 'UTM_17S',
      capasDisponibles: [],
      totalManzanas: 0,
      totalLotes: 1,
      totalTextos: 0,
      elementosDescartados: 0,
      areaTotalM2: 1,
      advertencias: [],
      manzanas: [],
      lotes: [
        {
          numero: '1',
          manzanaNombre: 'U',
          areaM2: 1,
          perimetroM: 4,
          centroideX: 50,
          centroideY: 50,
          estado: 'Disponible',
          precioSoles: 1000,
          vertices: [{ x: 50, y: 50 }],
        },
      ],
      vias: [],
    };

    const ajuste = calcularAjustePlano(mockResultado, 400, 400);
    assert.equal(ajuste.esValido, true);
    assert.ok(ajuste.escala > 0);
  });

  it('9. Debe manejar plano nulo, vacío o sin puntos retornando estado inválido en español', () => {
    const vacio = calcularAjustePlano(null, 500, 500);
    assert.equal(vacio.esValido, false);
    assert.ok(vacio.motivoInvalido && vacio.motivoInvalido.length > 0);

    const sinPuntos = calcularAjustePlano(
      {
        archivoId: 'x',
        unidadDibujo: 'Metros',
        factorConversionMetros: 1,
        sistemaCoordenadas: 'UTM_17S',
        capasDisponibles: [],
        totalManzanas: 0,
        totalLotes: 0,
        totalTextos: 0,
        elementosDescartados: 0,
        areaTotalM2: 0,
        advertencias: [],
        manzanas: [],
        lotes: [],
        vias: [],
      },
      500,
      500
    );
    assert.equal(sinPuntos.esValido, false);
    assert.equal(sinPuntos.motivoInvalido, 'El plano no contiene entidades geométricas legibles.');
  });

  it('10. Debe generar polígono SVG válido y líneas de grilla métrica', () => {
    const mockResultado: ResultadoProcesamientoPlano = {
      archivoId: 'p1',
      unidadDibujo: 'Metros',
      factorConversionMetros: 1,
      sistemaCoordenadas: 'UTM_17S',
      capasDisponibles: [],
      totalManzanas: 0,
      totalLotes: 1,
      totalTextos: 0,
      elementosDescartados: 0,
      areaTotalM2: 200,
      advertencias: [],
      manzanas: [],
      lotes: [
        {
          numero: '1',
          manzanaNombre: 'A',
          areaM2: 200,
          perimetroM: 60,
          centroideX: 10,
          centroideY: 10,
          estado: 'Disponible',
          precioSoles: 15000,
          vertices: [
            { x: 0, y: 0 },
            { x: 20, y: 0 },
            { x: 20, y: 10 },
            { x: 0, y: 10 },
          ],
        },
      ],
      vias: [],
    };

    const ajuste = calcularAjustePlano(mockResultado, 600, 400);
    assert.equal(ajuste.esValido, true);
    const svgPoly = ajuste.puntosToSvgPolygon(mockResultado.lotes[0].vertices);
    assert.ok(svgPoly.length > 0);
    assert.ok(svgPoly.includes(','));
    assert.ok(ajuste.lineasGrilla.length > 0);
  });
});
