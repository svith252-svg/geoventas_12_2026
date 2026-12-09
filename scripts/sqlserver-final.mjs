import fs from 'node:fs';
import assert from 'node:assert/strict';
const file='artifacts/sqlserver/session.json';
const s=JSON.parse(fs.readFileSync(file,'utf8'));
const save=()=>fs.writeFileSync(file,JSON.stringify(s,null,2));
async function req(method,path,data,ok=true){
 const r=await fetch(s.base+path,{method,headers:{'Content-Type':'application/json',Authorization:`Bearer ${s.token}`},body:data===undefined?undefined:JSON.stringify(data)});
 const v=await r.json();
 if(ok) assert.ok(r.ok&&v.success,`${method} ${path}: ${JSON.stringify(v)}`);
 return v;
}
if(!s.pago){
 s.pago=(await req('POST','/pagos',{id:`pg${s.stamp}`,clienteId:s.cliente.id,clienteIds:[s.cliente.id],asesorId:s.asesor.id,asesorNombre:s.asesor.nombre,proyectoId:s.proyecto.id,proyectoNombre:s.proyecto.titulo,manzanaNombre:'A',numeroLote:'01',monto:1000,metodoPago:'Efectivo',concepto:'Cuota Inicial',nroOperacion:`COBRO-${s.stamp}`,loteIdParaActualizar:s.lote.id,nuevoEstadoLote:'Reservado'})).data;
 save();
}
assert.ok((await req('GET','/pagos')).data.some(p=>p.id===s.pago.id&&p.monto===1000));
assert.equal((await req('GET',`/lotes/${s.lote.id}`)).data.estado,'Reservado');
console.log('OK cobro guardado, recuperado y lote reservado');
if(!s.egresoEliminar){
 s.egresoEliminar=(await req('POST','/egresos',{monto:5,descripcion:`Movilidad de Pedro Castillo ${s.stamp}`,nombreReceptor:'Pedro Luis Castillo',tipoPago:'Efectivo'})).data;
 save();
}
if(!s.egresoEliminado){
 await req('DELETE',`/egresos/${s.egresoEliminar.id}`);
 s.egresoEliminado=true;save();
}
assert.equal((await req('GET',`/egresos/${s.egresoEliminar.id}`,undefined,false)).success,false);
console.log('OK egreso eliminado y comprobado en SQL Server');
const caja=(await req('GET','/caja/activa')).data;
assert.equal(caja.id,s.caja.id);
assert.equal(caja.entradasContado,1000);
assert.equal(caja.salidasContado,0);
assert.equal(caja.saldoCierre,1100);
console.log('OK caja integra el cobro real: saldo S/ 1100');
s.finalPassed=true;save();
