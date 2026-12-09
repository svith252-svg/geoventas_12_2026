import fs from 'node:fs';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
const file='artifacts/sqlserver/session.json';
const s=JSON.parse(fs.readFileSync(file,'utf8'));
async function req(method,path,data,ok=true){
 const r=await fetch(s.base+path,{method,headers:{'Content-Type':'application/json',Authorization:`Bearer ${s.token}`},body:data===undefined?undefined:JSON.stringify(data)});
 const v=await r.json();
 if(ok)assert.ok(r.ok&&v.success,`${method} ${path}: ${JSON.stringify(v)}`);
 return v;
}
const results=[];
async function test(name,fn){try{await fn();results.push({name,ok:true});console.log('OK',name);}catch(e){results.push({name,ok:false,error:e.message});console.log('FALLO',name,e.message);}}
const stamp=Date.now().toString(36);
for(const [path,body,key]of [
 ['/clientes',{id:`cd${stamp}`,nombre:'Lucía Patricia Vargas',telefono:'987654326'},'id'],
 ['/asesores',{id:`ad${stamp}`,nombre:'Pedro Luis Castillo',email:`pedro.castillo.${stamp}@example.com`,telefono:'987654327'},'id'],
 ['/empresa',{nombre:`Constructora El Mirador ${stamp}`,direccion:'Av. Circunvalación 420, Tarapoto',telefono:'987654328'},'id'],
 ['/tramoscomision',{nombre:`Tramo Mirador ${stamp}`,montoMinimo:0,montoMaximo:1000,porcentaje:2,proyectoId:s.proyecto.id,asesorId:s.asesor.id},'id'],
 ['/ubicacion/provincias',{nombre:`Moyobamba ${stamp}`,departamento:'San Martín'},'id'],
 ['/usuarios',{correo:`elena.rojas.${stamp}@example.com`,nombres:'Elena',apellidos:'Rojas Paredes',clave:`Clave@${stamp}!2026`,perfil:'Cajero'},'usuarioId'],
 ])await test(`${path} eliminar y verificar`,async()=>{
 const created=(await req('POST',path,body)).data;
 s.deleteFixtures??=[];s.deleteFixtures.push({path,id:created[key]});fs.writeFileSync(file,JSON.stringify(s,null,2));
 const removed=await req('DELETE',`${path}/${created[key]}`);
 assert.notEqual(removed.data,false);
 const after=await req('GET',`${path}/${created[key]}`,undefined,false);
 assert.ok(!after.success || after.data?.activo===false,'El registro continúa activo');
});
await test('ingreso eliminar y verificar',async()=>{
 const created=(await req('POST','/ingresos-diarios',{descripcion:`Visita técnica ${stamp}`,monto:10,metodoPago:'Efectivo',numeroOperacion:`DEL-${stamp}`})).data;
 s.deleteFixtures.push({path:'/ingresos-diarios',id:created.id});fs.writeFileSync(file,JSON.stringify(s,null,2));
 await req('DELETE',`/ingresos-diarios/${created.id}`,{motivo:'Prueba de anulación de registro propio'});
 assert.equal((await req('GET',`/ingresos-diarios/${created.id}`,undefined,false)).success,undefined);
});
await test('distrito y ciudad eliminar y verificar',async()=>{
 const provincia=(await req('POST','/ubicacion/provincias',{nombre:`Rioja ${stamp}`,departamento:'San Martín'})).data;
 const distrito=(await req('POST','/ubicacion/distritos',{nombre:'Nueva Cajamarca',provinciaId:provincia.id})).data;
 const ciudad=(await req('POST','/ubicacion/ciudades',{nombre:'Nueva Cajamarca',distritoId:distrito.id})).data;
 for(const [path,id]of [['ciudades',ciudad.id],['distritos',distrito.id],['provincias',provincia.id]]){
  await req('DELETE',`/ubicacion/${path}/${id}`);
  const after=await req('GET',`/ubicacion/${path}/${id}`,undefined,false);
  assert.ok(!after.success||after.data?.activo===false);
 }
});
await test('caja calcula movimientos reales',async()=>{
 const active=(await req('GET','/caja/activa')).data;
 assert.equal(active.id,s.caja.id);
 assert.equal(active.salidasContado,s.cajaClosed?0:25);
 assert.equal(active.entradasContado,(s.cajaClosed?0:250)+(s.pago?1000:0));
 assert.equal(active.saldoCierre,active.saldoApertura+active.entradasContado-active.salidasContado);
});
await test('datos preexistentes intactos',async()=>{
 for(const [path,baseline]of Object.entries(s.baseline)){
  if(!baseline.success||!Array.isArray(baseline.data))continue;
  const current=(await req('GET',path)).data;
  for(const old of baseline.data){
   const key=old.usuarioId!==undefined?'usuarioId':'id';
   if(path==='/usuarios'&&old.usuarioId===s.user.usuarioId)continue;
   assert.deepEqual(current.find(x=>x[key]===old[key]),old,`${path}/${old[key]} cambió`);
  }
 }
});
fs.writeFileSync('artifacts/sqlserver/deletion-results.json',JSON.stringify(results,null,2));
process.exitCode=results.some(r=>!r.ok)?1:0;
