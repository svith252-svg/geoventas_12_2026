import fs from 'node:fs';
// La API ya abierta conserva la identidad Windows con acceso a SQL Server.
// Su inicializador lee este archivo en cada solicitud. Se restaura exactamente
// al terminar; solo se ejecuta la migración DDL, nunca el seed del esquema.
const path = 'backend/Database/AppTerrenos_Schema_SP.sql';
const migration = Buffer.concat([
  fs.readFileSync('backend/Database/12_Fix_Crud_Demo_SQLServer.sql'),
  Buffer.from('\nGO\n'),
  fs.readFileSync('backend/Database/13_Fix_Caja_Movimientos.sql'),
  Buffer.from('\nGO\n'),
  fs.readFileSync('backend/Database/14_Fix_Limpieza_Integridad.sql'),
  Buffer.from('\nGO\n'),
  fs.readFileSync('backend/Database/15_Fix_Actualizar_Estado_Lote_Cascada.sql'),
]);
const original = fs.readFileSync(path);
const backup = 'artifacts/sqlserver/schema-before-migration.sql';
if (!fs.existsSync(backup)) fs.writeFileSync(backup, original, {flag:'wx'});
else if (!fs.readFileSync(backup).equals(original)) throw Error('El esquema cambió desde el respaldo; revisar antes de aplicar.');
try {
  fs.writeFileSync(path,migration);
  const r = await fetch('http://localhost:5293/api/database/init',{method:'POST'});
  const result = await r.json();
  if (!r.ok || !result.success) throw Error(JSON.stringify(result));
  console.log(result.message, result.data);
} finally {
  fs.writeFileSync(path,original);
  if (!fs.readFileSync(path).equals(original)) throw Error('No se restauró el esquema');
}
