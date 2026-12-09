import assert from 'node:assert/strict';
import test from 'node:test';
import { generateCreditSchedule } from '../utils/creditSchedule.ts';

test('mantiene el cronograma mensual y termina de amortizar el saldo', () => {
  const result = generateCreditSchedule(
    45_000,
    4_500,
    12,
    18,
    'mensual',
    new Date(2026, 10, 6),
  );

  assert.ok(result);
  assert.equal(result.rows.length, 19);
  assert.equal(result.periodicPayment, 2_458.25);
  assert.equal(result.totalInterest, 3_748.46);
  assert.equal(result.rows.at(-1)?.saldoInicial, 2_435.1);
  assert.equal(result.rows.at(-1)?.cuota, 2_458.21);
  assert.equal(result.totalAmortization, 45_000);
});

test('ajusta el último pago trimestral al mes exacto de vencimiento', () => {
  const result = generateCreditSchedule(
    45_000,
    4_500,
    12,
    5,
    'trimestral',
    new Date(2026, 10, 6),
  );

  assert.ok(result);
  assert.equal(result.rows.length, 3);
  assert.equal(result.rows[1].fechaVencimiento, '06/11/26');
  assert.equal(result.rows[2].fechaVencimiento, '06/02/27');
  assert.equal(result.rows[2].numCuota, 2);
  assert.equal(result.rows[2].saldoInicial, result.rows[2].amortizacion);
  assert.equal(result.rows[2].cuota, result.rows[2].amortizacion + result.rows[2].interes);
  assert.equal(result.totalAmortization, 45_000);
});

test('calcula frecuencias semestrales y ajusta el período final corto', () => {
  const result = generateCreditSchedule(
    12_000,
    0,
    10,
    14,
    'semestral',
    new Date(2026, 0, 31),
  );

  assert.ok(result);
  assert.equal(result.rows.length, 4);
  assert.deepEqual(
    result.rows.slice(1).map(row => row.fechaVencimiento),
    ['31/01/26', '31/07/26', '31/01/27'],
  );
  assert.equal(result.totalAmortization, 12_000);
  assert.equal(result.rows.at(-1)?.saldoInicial, result.rows.at(-1)?.amortizacion);
});

test('con tasa cero conserva cuotas iguales y ajusta fechas de fin de mes', () => {
  const result = generateCreditSchedule(
    45_000,
    4_500,
    0,
    36,
    'mensual',
    new Date(2026, 0, 31),
  );

  assert.ok(result);
  assert.equal(result.periodicPayment, 1_125);
  assert.equal(result.rows[1].fechaVencimiento, '31/01/26');
  assert.equal(result.rows[2].fechaVencimiento, '28/02/26');
  assert.equal(result.totalInterest, 0);
  assert.equal(result.totalAmortization, 45_000);
  assert.equal(result.rows.at(-1)?.saldoInicial, result.rows.at(-1)?.amortizacion);
});

test('rechaza parámetros no válidos', () => {
  assert.equal(
    generateCreditSchedule(1_000, 1_100, 10, 12, 'mensual', new Date(2026, 0, 1)),
    null,
  );
  assert.equal(
    generateCreditSchedule(1_000, 100, 10, 0, 'mensual', new Date(2026, 0, 1)),
    null,
  );
});

test('caso real usuario: S/ 15,000, TEA 0%, cuota inicial S/ 0, 36 meses', () => {
  const result = generateCreditSchedule(
    15_000,
    0,
    0,
    36,
    'mensual',
    new Date(2026, 11, 14, 12, 0, 0),
  );

  assert.ok(result);
  assert.equal(result.rows.length, 37); // 1 cuota inicial + 36 cuotas
  assert.equal(result.periodicPayment, 416.67);
  assert.equal(result.totalInterest, 0);
  assert.equal(result.totalAmortization, 15_000);

  // Cuota 0: inicio de crédito (un mes antes del primer pago)
  assert.equal(result.rows[0].numCuota, 0);
  assert.equal(result.rows[0].fechaVencimiento, '14/11/26');
  assert.equal(result.rows[0].saldoInicial, 15_000);
  assert.equal(result.rows[0].cuota, 0);
  assert.equal(result.rows[0].interes, 0);
  assert.equal(result.rows[0].amortizacion, 0);

  // Cuota 1: primer pago
  assert.equal(result.rows[1].numCuota, 1);
  assert.equal(result.rows[1].fechaVencimiento, '14/12/26');
  assert.equal(result.rows[1].cuota, 416.67);

  // Cuota 2: segundo pago
  assert.equal(result.rows[2].numCuota, 2);
  assert.equal(result.rows[2].fechaVencimiento, '14/01/27');

  // Cuota 3: tercer pago
  assert.equal(result.rows[3].numCuota, 3);
  assert.equal(result.rows[3].fechaVencimiento, '14/02/27');

  // Cuota 36: último pago
  assert.equal(result.rows[36].numCuota, 36);
  assert.equal(result.rows[36].fechaVencimiento, '14/11/29');
});
