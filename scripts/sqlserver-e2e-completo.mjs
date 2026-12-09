import fs from 'node:fs';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';

const base = 'http://localhost:5293/api';
console.log('Iniciando suite de verificación integral en SQL Server:', base);

// 1. Verificar estado de la base de datos
const statusRes = await fetch(`${base}/database/status`);
const status = await statusRes.json();
assert.equal(status.success, true, 'La base de datos debe responder');
assert.equal(status.data.motor, 'Microsoft SQL Server', 'El motor debe ser SQL Server');
console.log(`[SQL SERVER CONECTADO] Servidor: ${status.data.servidor} | BD: ${status.data.baseDatos}`);

// 2. Autenticación y creación de usuario de prueba
const session = JSON.parse(fs.readFileSync('artifacts/sqlserver/session.json', 'utf8'));
const stamp = Date.now().toString(36);
const claveAdmin = `Clave-${crypto.randomBytes(6).toString('hex')}-2026`;
const emailAdmin = `valeria.benavides.${stamp}@example.com`;

const regUserRes = await fetch(`${base}/usuarios`, {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${session.token}`
  },
  body: JSON.stringify({
    nombres: 'Valeria Alexandra',
    apellidos: 'Benavides Castro',
    correo: emailAdmin,
    clave: claveAdmin,
    celular: '987112233',
    perfil: 'Administrador'
  })
});
const regUserData = await regUserRes.json();
assert.equal(regUserData.success, true, 'Debe registrar usuario de prueba: ' + JSON.stringify(regUserData));
const usuarioId = regUserData.data.usuarioId;
console.log(`[1. USUARIO CREADO] ID: ${usuarioId} | Nombre: Valeria Alexandra Benavides`);

// Login para obtener token JWT oficial de la nueva usuaria
const loginRes = await fetch(`${base}/auth/login`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email: emailAdmin, password: claveAdmin })
});
const loginData = await loginRes.json();
assert.equal(loginData.success, true, 'Login debe ser exitoso');
const token = loginData.data.token;
console.log('[LOGIN OK] Token JWT obtenido exitosamente con nueva usuaria.');

async function api(method, path, data = undefined, expectedOk = true) {
  const res = await fetch(`${base}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`
    },
    body: data !== undefined ? JSON.stringify(data) : undefined
  });
  const json = await res.json().catch(() => ({ status: res.status }));
  if (expectedOk && (!res.ok || !json.success)) {
    throw new Error(`${method} ${path} falló: ${JSON.stringify(json)}`);
  }
  return json;
}

// 2.1 Editar Usuario
await api('PUT', `/usuarios/${usuarioId}`, {
  usuarioId,
  nombres: 'Valeria Alexandra',
  apellidos: 'Benavides de Mendoza',
  correo: emailAdmin,
  celular: '987998877',
  perfil: 'Administrador'
});
const userConsultado = await api('GET', `/usuarios/${usuarioId}`);
assert.equal(userConsultado.data.apellidos, 'Benavides de Mendoza', 'Apellidos deben actualizarse');
console.log('[1. USUARIO EDITADO Y CONSULTADO OK]');

// 3. Registrar Asesor
const asesorId = `as_${stamp}`;
const asesorReg = await api('POST', '/asesores', {
  id: asesorId,
  nombre: 'Fernando Alonso Chávez Rivas',
  telefono: '987654320',
  email: `fernando.chavez.${stamp}@example.com`
});
assert.equal(asesorReg.success, true);
await api('PUT', `/asesores/${asesorId}`, {
  id: asesorId,
  nombre: 'Fernando Alonso Chávez Rivas (Senior)',
  telefono: '987654320',
  email: `fernando.chavez.${stamp}@example.com`
});
const asesorCons = await api('GET', `/asesores/${asesorId}`);
assert.equal(asesorCons.data.nombre, 'Fernando Alonso Chávez Rivas (Senior)');
console.log('[2. ASESOR CREADO, EDITADO Y CONSULTADO OK]');

// 4. Registrar Cliente
const clienteId = `cl_${stamp}`;
const clienteReg = await api('POST', '/clientes', {
  id: clienteId,
  nombre: 'Gabriela Lucía Morales Castro',
  telefono: '976543210',
  email: `gabriela.morales.${stamp}@example.com`,
  direccion: 'Av. Las Palmeras 450, Tarapoto'
});
assert.equal(clienteReg.success, true);
await api('PUT', `/clientes/${clienteId}`, {
  id: clienteId,
  nombre: 'Gabriela Lucía Morales Castro de Torres',
  telefono: '976543210',
  email: `gabriela.morales.${stamp}@example.com`,
  direccion: 'Av. Las Palmeras 455, Tarapoto'
});
const clienteCons = await api('GET', `/clientes/${clienteId}`);
assert.equal(clienteCons.data.nombre, 'Gabriela Lucía Morales Castro de Torres');
console.log('[3. CLIENTE CREADO, EDITADO Y CONSULTADO OK]');

// 5. Ubicaciones: Provincias, Distritos, Ciudades
const provReg = await api('POST', '/ubicacion/provincias', {
  nombre: `San Martín Prov ${stamp}`,
  codigo: '2299',
  departamento: 'San Martín'
});
const provId = provReg.data.id;
const distReg = await api('POST', '/ubicacion/distritos', {
  provinciaId: provId,
  nombre: `Morales Dist ${stamp}`,
  codigo: '229901'
});
const distId = distReg.data.id;
const ciudadReg = await api('POST', '/ubicacion/ciudades', {
  provinciaId: provId,
  distritoId: distId,
  nombre: `Morales Ciudad ${stamp}`,
  codigoPostal: '22202'
});
const ciudadId = ciudadReg.data.id;

await api('PUT', `/ubicacion/ciudades/${ciudadId}`, {
  id: ciudadId,
  distritoId: distId,
  nombre: `Morales Ciudad ${stamp} Modificada`,
  codigoPostal: '22202',
  activo: true
});
const ciudadCons = await api('GET', `/ubicacion/ciudades/${ciudadId}`);
assert.equal(ciudadCons.data.nombre, `Morales Ciudad ${stamp} Modificada`);
console.log('[4. UBICACIONES (PROVINCIA, DISTRITO, CIUDAD) CREADAS Y MODIFICADAS OK]');

// 6. Empresa
const empresaReg = await api('POST', '/empresa', {
  nombre: `Inversiones Los Sauces ${stamp} SAC`,
  direccion: 'Jr. Los Jardines 120, Tarapoto',
  telefono: '942123456',
  email: `contacto.${stamp}@sauces.pe`
});
const empresaId = empresaReg.data.id;
await api('PUT', `/empresa/${empresaId}`, {
  id: empresaId,
  nombre: `Inversiones Los Sauces ${stamp} EIRL`,
  direccion: 'Jr. Los Jardines 125, Tarapoto',
  telefono: '942123456',
  email: `contacto.${stamp}@sauces.pe`,
  activo: true
});
const empresaCons = await api('GET', `/empresa/${empresaId}`);
assert.equal(empresaCons.data.nombre, `Inversiones Los Sauces ${stamp} EIRL`);
console.log('[5. EMPRESA CREADA, EDITADA Y CONSULTADA OK]');

// 7. Proyecto, Manzana y Lote para pruebas financieras
const projId = `pr_${stamp}`;
const projReg = await api('POST', '/proyectos', {
  id: projId,
  titulo: `Residencial Los Sauces ${stamp}`,
  ubicacion: 'Tarapoto, San Martín',
  descripcion: 'Proyecto de prueba para validación financiera',
  totalLotes: 1
});
const mznId = `mz_${stamp}`;
await api('POST', '/manzanas', {
  id: mznId,
  proyectoId: projId,
  nombre: 'B',
  totalLotes: 1
});
const loteId = `lt_${stamp}`;
const loteReg = await api('POST', '/lotes', {
  id: loteId,
  proyectoId: projId,
  manzanaId: mznId,
  numero: '05',
  area: 160,
  precio: 52000,
  agua: true,
  luz: true,
  desague: true,
  internet: true,
  estado: 'Disponible'
});
console.log('[PROYECTO, MANZANA Y LOTE REGISTRADOS OK]');

// 8. Tramo de comisión
const tramoReg = await api('POST', '/tramoscomision', {
  nombre: `Comisión Especial ${stamp}`,
  montoMinimo: 0,
  montoMaximo: 200000,
  porcentaje: 4.5,
  proyectoId: projId,
  asesorId: asesorId,
  orden: 1
});
const tramoId = tramoReg.data.id;
await api('PUT', `/tramoscomision/${tramoId}`, {
  id: tramoId,
  nombre: `Comisión Especial ${stamp}`,
  montoMinimo: 0,
  montoMaximo: 200000,
  porcentaje: 5.0,
  proyectoId: projId,
  asesorId: asesorId,
  orden: 1
});
const calculoCom = await api('POST', '/tramoscomision/calcular', {
  montoLote: 52000,
  proyectoId: projId,
  asesorId: asesorId
});
assert.equal(calculoCom.data.montoComisionCalculado, 2600); // 5% de 52,000 = 2,600
console.log('[6. TRAMO DE COMISIÓN CREADO, MODIFICADO Y CÁLCULO VERIFICADO (S/ 2,600.00) OK]');

// 9. Apertura y Cierre de Caja
let cajaActiva = (await api('GET', '/caja/activa')).data;
if (!cajaActiva) {
  const aperturaRes = await api('POST', '/caja/apertura', {
    saldoApertura: 250,
    observacionesApertura: `Apertura Demo ${stamp}`,
    usuarioApertura: 'Valeria Alexandra Benavides'
  });
  cajaActiva = aperturaRes.data;
}
console.log(`[7. CAJA ACTIVA VERIFICADA] ID: ${cajaActiva.id} | Saldo Apertura: S/ ${cajaActiva.saldoApertura}`);

// 10. Pagos / Cobro de venta de lote
const cobroReg = await api('POST', '/pagos', {
  id: `pg_${stamp}`,
  clienteId: clienteId,
  clienteIds: [clienteId],
  clientesNombres: 'Gabriela Lucía Morales Castro de Torres',
  asesorId: asesorId,
  asesorNombre: 'Fernando Alonso Chávez Rivas',
  proyectoId: projId,
  proyectoNombre: `Residencial Los Sauces ${stamp}`,
  manzanaNombre: 'B',
  numeroLote: '05',
  monto: 2500,
  metodoPago: 'Transferencia Bancaria',
  concepto: 'Cuota Inicial',
  nroOperacion: `TRF-${stamp}`,
  loteIdParaActualizar: loteId,
  nuevoEstadoLote: 'Reservado'
});
assert.equal(cobroReg.success, true);
console.log('[8. COBRO REGISTRADO CON ÉXITO] Monto: S/ 2,500.00');

// Verificar que el lote cambió a 'Reservado' en SQL Server
const loteActualizado = await api('GET', `/lotes/${loteId}`);
assert.equal(loteActualizado.data.estado, 'Reservado', 'El lote debe pasar a Reservado');
console.log('[8.1 ESTADO DE LOTE EN BD: Reservado]');

// 11. Salida de dinero (Egreso)
const egresoReg = await api('POST', '/egresos', {
  monto: 120,
  descripcion: `Pago de movilidad y refrigerio para visita a campo ${stamp}`,
  tipoPago: 'Efectivo',
  nombreReceptor: 'Carlos Daniel Pérez',
  celularReceptor: '987123456',
  numeroOperacion: `SAL-${stamp}`
});
assert.equal(egresoReg.success, true);
const egresoId = egresoReg.data.id;
console.log(`[9. SALIDA / EGRESO REGISTRADO] ID: ${egresoId} | Monto: S/ 120.00`);

// 12. Ingresos Diarios
const ingresoReg = await api('POST', '/ingresos-diarios', {
  descripcion: `Pago de trámite documentario ${stamp}`,
  monto: 180,
  metodoPago: 'Efectivo',
  proyectoId: projId,
  manzanaId: mznId,
  loteId: loteId,
  clienteId: clienteId,
  numeroOperacion: `ING-${stamp}`
});
assert.equal(ingresoReg.success, true);
const ingresoId = ingresoReg.data.id;

await api('PUT', `/ingresos-diarios/${ingresoId}`, {
  ...ingresoReg.data,
  descripcion: `Pago de trámite documentario actualizado ${stamp}`,
  monto: 200,
  fecha: ingresoReg.data.fechaIso
});
const ingresoCons = await api('GET', `/ingresos-diarios/${ingresoId}`);
assert.equal(ingresoCons.data.monto, 200);
console.log(`[10. INGRESO DIARIO REGISTRADO Y EDITADO] ID: ${ingresoId} | Monto: S/ 200.00`);

// 13. Simulación de crédito consultando datos reales
const projSimRes = await api('GET', '/proyectos');
assert.ok(projSimRes.data.length > 0, 'Debe haber proyectos reales');
const asesoresSimRes = await api('GET', '/asesores');
assert.ok(asesoresSimRes.data.length > 0, 'Debe haber asesores reales');
const lotesSimRes = await api('GET', `/lotes/proyecto/${projId}`);
assert.ok(lotesSimRes.data.length > 0, 'Debe haber lotes reales');

const loteSim = lotesSimRes.data[0];
console.log('[11. SIMULADOR: DATOS REALES CONSULTADOS]');
console.log(`   - Proyecto: ${projId}`);
console.log(`   - Asesor: ${asesoresSimRes.data[0].nombre}`);
console.log(`   - Lote N°: ${loteSim.numero} | Precio real: S/ ${loteSim.precio} | Área real: ${loteSim.area} m²`);
console.log(`   - Servicios reales: Agua=${loteSim.agua}, Luz=${loteSim.luz}, Desagüe=${loteSim.desague}, Internet=${loteSim.internet}`);

// 14. Limpieza ordenada de registros de prueba (eliminación)
console.log('Realizando pruebas de eliminación...');
await api('DELETE', `/egresos/${egresoId}`);
const egresoPostDel = await api('GET', `/egresos/${egresoId}`, undefined, false);
assert.equal(egresoPostDel.success, false, 'Egreso no debe existir');
console.log(' - Egreso eliminado correctamente');

await api('DELETE', `/ingresos-diarios/${ingresoId}`, { motivo: 'Prueba concluida' });
console.log(' - Ingreso diario anulado correctamente');

await api('DELETE', `/ubicacion/ciudades/${ciudadId}`);
await api('DELETE', `/ubicacion/distritos/${distId}`);
await api('DELETE', `/ubicacion/provincias/${provId}`);
console.log(' - Ubicaciones de prueba eliminadas correctamente');

await api('DELETE', `/empresa/${empresaId}`);
console.log(' - Empresa de prueba eliminada correctamente');

await api('DELETE', `/tramoscomision/${tramoId}`);
console.log(' - Tramo de comisión de prueba eliminado correctamente');

// Probar eliminación de cliente y asesor creados específicamente para borrado (sin FK de pagos)
const clienteParaBorrar = `cl_borrar_${stamp}`;
await api('POST', '/clientes', {
  id: clienteParaBorrar,
  nombre: 'Cliente Temporal Borrado',
  telefono: '988000111'
});
await api('DELETE', `/clientes/${clienteParaBorrar}`);
console.log(' - Cliente sin referencias eliminado correctamente');

const asesorParaBorrar = `as_borrar_${stamp}`;
await api('POST', '/asesores', {
  id: asesorParaBorrar,
  nombre: 'Asesor Temporal Borrado',
  telefono: '988000222',
  email: `borrar.${stamp}@example.com`
});
await api('DELETE', `/asesores/${asesorParaBorrar}`);
console.log(' - Asesor sin referencias eliminado correctamente');

await api('DELETE', `/usuarios/${usuarioId}`);
console.log(' - Usuario de prueba eliminado correctamente');

console.log('=====================================================');
console.log('TODAS LAS PRUEBAS DE OPERACIÓN EN SQL SERVER COMPLETADAS CON ÉXITO');
console.log('=====================================================');
