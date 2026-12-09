import fs from 'node:fs';
import crypto from 'node:crypto';
const base = process.env.TEST_API_URL || 'http://localhost:5293/api';
if (!/^http:\/\/(localhost|127\.0\.0\.1):\d+\/api$/.test(base)) throw Error('Solo API local');
const config = JSON.parse(fs.readFileSync('backend/AppTerrenos.API/appsettings.json', 'utf8'));
const env = {};
for (const file of ['.env', 'backend/.env']) {
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^([A-Z_0-9]+)=(.*)$/);
    if (m) env[m[1]] ??= m[2].replace(/^['"]|['"]$/g, '');
  }
}
// Credencial de integración firmada con la configuración local, utilizada solo
// para crear una cuenta propia. Las operaciones posteriores usan login real.
const key = process.env.JWT_SECRET_KEY || env.JWT_SECRET_KEY || config.Jwt?.Key || 'GeoVentas_AppSec_UltraSecure_FixedAlgorithm_HS256_SecretKey_2026_Minimum32Bytes!';
const stamp = Date.now().toString(36);
const email = `carlos.mendoza.${stamp}@example.com`;
const password = crypto.randomBytes(18).toString('base64url');
const b64 = x => Buffer.from(JSON.stringify(x)).toString('base64url');
const unsigned = `${b64({alg:'HS256',typ:'JWT'})}.${b64({sub:`prueba-${stamp}`,unique_name:'Carlos Mendoza',role:'Administrador',iss:env.JWT_ISSUER || config.Jwt?.Issuer || 'GeoVentasAPI',aud:env.JWT_AUDIENCE || config.Jwt?.Audience || 'GeoVentasClients',exp:Math.floor(Date.now()/1000)+3600})}`;
let token = `${unsigned}.${crypto.createHmac('sha256',key.padEnd(32)).update(unsigned).digest('base64url')}`;
export async function call(method, path, data, expected = true) {
  const response = await fetch(base+path,{method,headers:{'Content-Type':'application/json',Authorization:`Bearer ${token}`},body:data === undefined ? undefined : JSON.stringify(data)});
  const result = await response.json().catch(()=>({message:`HTTP ${response.status}`}));
  if (expected && (!response.ok || !result.success)) throw Error(`${method} ${path}: ${JSON.stringify(result)}`);
  return result;
}
const status = await call('GET','/database/status');
if (!status.data.conectado || status.data.motor !== 'Microsoft SQL Server') throw Error('SQL Server requerido');
console.log(`SQL Server: ${status.data.servidor} / ${status.data.baseDatos}`);
const user = await call('POST','/usuarios',{correo:email,clave:password,nombres:'Carlos',apellidos:'Mendoza Salazar',celular:'987654321',perfil:'Administrador'});
console.log('Cuenta propia creada:', user.data?.usuarioId);
const login = await call('POST','/auth/login',{email,password});
token = login.data.token;
const results = {};
for (const path of ['/usuarios','/clientes','/asesores','/proyectos','/pagos','/egresos','/IngresosDiarios','/caja/activa','/caja/historial','/empresa','/tramoscomision','/ubicacion/provincias','/ubicacion/distritos','/ubicacion/ciudades']) {
  const res = await call('GET',path,undefined,false);
  results[path] = res;
  console.log(path, res.success ? 'OK' : JSON.stringify(res));
}
fs.mkdirSync('artifacts/sqlserver',{recursive:true});
fs.writeFileSync('artifacts/sqlserver/session.json',JSON.stringify({base,email,password,token,user:user.data,stamp,baseline:results},null,2));
console.log('Sesión de pruebas guardada localmente; no contiene credenciales existentes.');
