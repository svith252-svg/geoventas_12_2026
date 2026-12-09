import { test } from 'node:test';
import assert from 'node:assert/strict';
import { combinarPlanos } from '../utils/importacionPlanos.ts';
import { calcularAjustePlano } from '../utils/ajustePlano.ts';
import type { ResultadoProcesamientoPlano } from '../types/index.ts';

function plano(id: string, numero: string, crs = 'Local'): ResultadoProcesamientoPlano {
  return { archivoId:id, unidadDibujo:'Metros', factorConversionMetros:1, sistemaCoordenadas:crs,
    capasDisponibles:['LOTES'], totalManzanas:1, totalLotes:1, totalTextos:0, elementosDescartados:0,
    areaTotalM2:100, advertencias:[], vias:[],
    manzanas:[{nombre:'A',totalLotes:1,areaM2:100,perimetroM:0,centroideX:5,centroideY:5,vertices:[]}],
    lotes:[{numero,manzanaNombre:'A',areaM2:100,perimetroM:40,centroideX:5,centroideY:5,estado:'Disponible',precioSoles:0,
      vertices:[{x:0,y:0},{x:10,y:0},{x:10,y:10},{x:0,y:10}]}] };
}

test('Combinar conserva procedencia, precisión y una sola manzana compartida', () => {
  const a = plano('archivoA','001'); const b = plano('archivoB','002');
  a.lotes[0].vertices[0].x = 0.123456789;
  const result = combinarPlanos([a,b]);
  assert.deepEqual(result.lotes.map(l => l.archivoId), ['archivoA','archivoB']);
  assert.equal(result.lotes[0].numero, '001'); assert.equal(result.lotes[0].vertices[0].x, 0.123456789);
  assert.equal(result.totalManzanas,1); assert.equal(result.manzanas[0].totalLotes,2); assert.equal(result.areaTotalM2,200);
  assert.equal(a.manzanas[0].totalLotes,1);
});

test('No combina duplicados ni CRS incompatibles', () => {
  assert.throws(() => combinarPlanos([plano('a','001'),plano('b','001')]), /duplicado/);
  assert.throws(() => combinarPlanos([plano('a','1','UTM_17S'),plano('b','2','UTM_18S')]), /distintos/);
});

test('No combina CAD sin escala confirmada ni fondos independientes', () => {
  const sinEscala = {...plano('a','1'), requiereConfirmacionEscala:true};
  assert.throws(() => combinarPlanos([sinEscala,plano('b','2')]), /escala/);
  const referencia = {...plano('a','1'), unidadDibujo:'Píxeles / Referencia'};
  assert.throws(() => combinarPlanos([referencia,plano('b','2')]), /referencia/);
});

test('El ajuste incluye una parcela distante sin recortarla por IQR', () => {
  const result = plano('a','1');
  result.lotes[0].vertices = Array.from({length:80}, (_,i) => ({x:i % 10,y:Math.floor(i / 10)}));
  result.lotes[0].vertices.push({x:50000,y:60000});
  const ajuste = calcularAjustePlano(result,800,600);
  assert.equal(ajuste.bboxOriginal.maxX,50000); assert.equal(ajuste.bboxOriginal.maxY,60000);
  const extremo = ajuste.transformarPunto({x:50000,y:60000});
  assert.ok(extremo.x >= 0 && extremo.x <= 800 && extremo.y >= 0 && extremo.y <= 600);
});

test('Desambigua lotes duplicados en Sin manzana o del mismo archivo sin arrojar error', () => {
  const archivoUnico = plano('archivo1', '10');
  archivoUnico.lotes[0].manzanaNombre = 'Sin manzana';
  archivoUnico.lotes.push({
    ...archivoUnico.lotes[0],
    numero: '10',
    manzanaNombre: 'Sin manzana',
  });
  const combinado = combinarPlanos([archivoUnico]);
  assert.equal(combinado.totalLotes, 2);
  assert.equal(combinado.lotes[0].numero, '10');
  assert.equal(combinado.lotes[1].numero, '10-2');
  assert.ok(combinado.advertencias.some(a => a.includes('Lote repetido')));
});

