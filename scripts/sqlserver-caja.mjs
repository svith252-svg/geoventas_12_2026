import fs from 'node:fs';
import assert from 'node:assert/strict';
const file='artifacts/sqlserver/session.json';
const s=JSON.parse(fs.readFileSync(file,'utf8'));
async function req(method,path,data,ok=true){
 const r=await fetch(s.base+path,{method,headers:{'Content-Type':'application/json',Authorization:`Bearer ${s.token}`},body:data===undefined?undefined:JSON.stringify(data)});
 const v=await r.json();
 if(ok)assert.ok(r.ok&&v.success,`${method} ${path}: ${JSON.stringify(v)}`);
 return v;
}
if(!s.cajaClosed){
 const caja=(await req('GET','/caja/activa')).data;
 assert.equal(caja.id,s.caja.id,'Solo se cierra el turno creado por estas pruebas');
 const expected=caja.saldoApertura+caja.entradasContado-caja.salidasContado;
 await req('POST','/caja/cierre',{id:caja.id,entradasContado:999,entradasResto:888,salidasContado:777,salidasResto:666,saldoCierre:123,arqueo:expected,observacionesCierre:'Cierre de prueba; validar valores calculados por SQL Server'});
 const persisted=(await req('GET',`/caja/${caja.id}`)).data;
 assert.equal(persisted.estado,'Cerrada');
 assert.equal(persisted.saldoCierre,expected);
 assert.equal(persisted.entradasContado,caja.entradasContado);
 assert.equal(persisted.salidasContado,caja.salidasContado);
 assert.equal(persisted.descuadre,0);
 console.log('OK cierre persistido y saldo calculado desde movimientos reales:',expected);
 assert.equal((await req('POST','/caja/cierre',{id:caja.id,arqueo:0},false)).success,false);
 assert.equal((await req('DELETE',`/caja/${caja.id}`,undefined,false)).success,false);
 assert.equal((await req('POST','/ingresos-diarios',{descripcion:'No registrar sin caja abierta',monto:10,metodoPago:'Efectivo'},false)).status,422);
 s.cajaClosed=persisted;
 fs.writeFileSync(file,JSON.stringify(s,null,2));
 console.log('OK caja cerrada no permite nuevos ingresos ni alterar el cierre');
}
const active=(await req('GET','/caja/activa')).data;
if(!active){
 s.caja=(await req('POST','/caja/apertura',{saldoApertura:100,observacionesApertura:`Demo Santa Rosa ${s.stamp}`})).data;
 fs.writeFileSync(file,JSON.stringify(s,null,2));
 console.log('OK nuevo turno de demostración abierto:',s.caja.id);
}else assert.equal(active.id,s.caja.id);
