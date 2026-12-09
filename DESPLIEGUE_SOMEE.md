# GUIA DE DESPLIEGUE UNIFICADO EN SOMEE.COM
## PLATAFORMA INMOBILIARIA GEOVENTAS (.NET 8 + EXPO WEB + SQL SERVER)

Este documento describe la arquitectura, los ajustes en el codigo fuente y el procedimiento tecnico paso a paso utilizado para desplegar la aplicacion completa (Frontend Web SPA y Backend API) en un unico sitio dentro del servicio de alojamiento **Somee.com**.

---

## 1. Arquitectura de Despliegue Unificado

Para evitar levantar dos sitios web independientes y prevenir problemas de resolucion de dominios o CORS, se utilizo la arquitectura oficial de **SPA Hosting en ASP.NET Core**:

```
+-------------------------------------------------------------+
|                Servidor IIS (Somee.com)                     |
|                                                             |
|   web.config (AspNetCoreModuleV2 - OutOfProcess)            |
|                           |                                 |
|                           v                                 |
|               Proceso Kestrel (.NET 8.0)                    |
|                           |                                 |
|         +-----------------+-----------------+               |
|         |                                   |               |
|         v                                   v               |
|   Rutas '/api/*' y '/health'      Archivos estaticos y SPA  |
|   (Controladores REST)            (Carpeta 'wwwroot/')      |
|         |                                   |               |
|         v                                   v               |
|   Base de Datos SQL Server         index.html / bundles JS  |
|   (Somee MS SQL)                   (React Native Web)       |
+-------------------------------------------------------------+
```

1. **Punto de entrada unico:** Todo el trafico hacia `http://geoventas365.somee.com/` es gestionado por el modulo `AspNetCoreModuleV2` en modo `OutOfProcess`.
2. **Atencion de API:** Las solicitudes que inician por `/api/...` son procesadas por los controladores de ASP.NET Core.
3. **Atencion de Frontend:** Las solicitudes de activos estaticos (`.js`, `.css`, `.png`, `.ico`) son servidas desde la subcarpeta `wwwroot/`.
4. **Enrutamiento SPA:** Cualquier ruta de navegacion del cliente (por ejemplo `/login` o `/dashboard`) es capturada por `MapFallbackToFile("index.html")`, evitando errores 404 de IIS.

---

## 2. Ajustes Realizados en el Codigo Fuente

### 2.1 Backend: Soporte de archivos estaticos y SPA en `Program.cs`
En `backend/AppTerrenos.API/Program.cs` se incorporaron los middlewares de contenido estatico y el respaldo de rutas:

```csharp
// 1. Deteccion y activacion de archivos estaticos si existe wwwroot
var rutaWwwroot = Path.Combine(builder.Environment.ContentRootPath, "wwwroot");
if (Directory.Exists(rutaWwwroot))
{
    app.UseDefaultFiles();
    app.UseStaticFiles();
}

// ... Middlewares de enrutamiento, CORS, autenticacion y controladores ...
app.MapControllers();

// 2. Redireccion hacia la SPA para rutas virtuales de la aplicacion
if (Directory.Exists(rutaWwwroot) && File.Exists(Path.Combine(rutaWwwroot, "index.html")))
{
    app.MapFallbackToFile("index.html");
}
```

### 2.2 Backend: Declaracion del motor de base de datos en `appsettings.json`
En `backend/AppTerrenos.API/appsettings.json` se fijo explicitamente el motor en `sqlserver` para evitar que el entorno de produccion intente inicializar el controlador de PostgreSQL:

```json
{
  "ConnectionStrings": {
    "DefaultConnection": "Server=AppTerrenosDB.mssql.somee.com;Database=AppTerrenosDB;User Id=TU_USUARIO;Password=TU_PASSWORD;TrustServerCertificate=True;MultipleActiveResultSets=true;",
    "SqlServerConnection": "Server=AppTerrenosDB.mssql.somee.com;Database=AppTerrenosDB;User Id=TU_USUARIO;Password=TU_PASSWORD;TrustServerCertificate=True;MultipleActiveResultSets=true;"
  },
  "DatabaseEngine": "sqlserver",
  "AllowedHosts": "*"
}
```

### 2.3 Frontend: Resolucion automatica de la URL de API en `services/api.ts`
Se configuro la funcion `resolveApiBaseUrl()` para detectar si la aplicacion se ejecuta en un dominio remoto y la variable de entorno apunta a una IP local (como `10.x.x.x` o `192.168.x.x`). En ese caso, el cliente utiliza automaticamente el mismo origen `${window.location.origin}/api`:

```typescript
function resolveApiBaseUrl(): string {
  const configured = (process.env.EXPO_PUBLIC_API_URL || 'http://localhost:5293/api').replace(/\/+$/, '');
  if (Platform.OS === 'web' && typeof window !== 'undefined' && window.location?.hostname) {
    const host = window.location.hostname;
    if (host !== 'localhost' && host !== '127.0.0.1') {
      const esHostLocal = /(localhost|127\.0\.0\.1|^10\.|^192\.168\.|^172\.(1[6-9]|2[0-9]|3[0-1])\.)/.test(
        configured.replace(/^https?:\/\//i, '').split(/[:/]/)[0]
      );
      if (esHostLocal) {
        return `${window.location.origin}/api`;
      }
      return configured.replace(/\/\/(localhost|127\.0\.0\.1)(?=[:/]|$)/i, `//${host}`);
    }
  }
  if (Platform.OS === 'android') {
    return configured.replace(/\/\/(localhost|127\.0\.0\.1)(?=[:/]|$)/i, '//10.0.2.2');
  }
  return configured;
}
```

---

## 3. Configuracion de IIS para Somee (`web.config`)

En la raiz del sitio publicado en Somee se desplego el archivo `web.config` con el parametro fundamental `hostingModel="OutOfProcess"`:

```xml
<?xml version="1.0" encoding="utf-8"?>
<configuration>
  <system.webServer>
    <security>
      <requestFiltering>
        <!-- Limite de carga de 270 MB para planos CAD -->
        <requestLimits maxAllowedContentLength="283115520" />
      </requestFiltering>
    </security>
    <handlers>
      <add name="aspNetCore" path="*" verb="*" modules="AspNetCoreModuleV2" resourceType="Unspecified" />
    </handlers>
    <!-- hostingModel OutOfProcess evita bloqueos de arquitectura en pools compartidos -->
    <aspNetCore processPath="dotnet" arguments=".\AppTerrenos.API.dll" stdoutLogEnabled="true" stdoutLogFile=".\logs\stdout" hostingModel="OutOfProcess" />
  </system.webServer>
</configuration>
```

> **Nota tecnica:** El modo `inprocess` suele provocar el error **HTTP 500.30** en Somee debido a que el proceso `w3wp.exe` de IIS restringe librerias nativas de 64 bits. Con `OutOfProcess`, Kestrel corre como proceso independiente y IIS funciona como proxy transparente.

---

## 4. Pasos de Compilacion y Empaquetado

### Paso 1: Compilar el Frontend Web (Expo SPA)
```cmd
npx expo export --platform web
```
Este comando procesa la aplicacion React Native Web y genera los archivos optimizados en la carpeta `dist/`.

### Paso 2: Compilar el Backend en modo Release (.NET 8.0)
```cmd
dotnet publish backend/AppTerrenos.API/AppTerrenos.API.csproj -c Release -o publicacion_somee/unificado
```

### Paso 3: Incrustar el Frontend dentro de `wwwroot/`
```cmd
powershell -Command "New-Item -ItemType Directory -Force -Path 'publicacion_somee/unificado/wwwroot'; Copy-Item -Path 'dist/*' -Destination 'publicacion_somee/unificado/wwwroot' -Recurse -Force"
```

### Paso 4: Optimizar ensamblados para Windows Server
Se eliminaron las carpetas de runtimes no compatibles con Windows (`runtimes/linux-*` y `runtimes/osx-*`), reduciendo el paquete de 77 MB a 49 MB para optimizar la cuota de disco en Somee.

---

## 5. Proceso de Subida por FTP a Somee

La subida se ejecuta mediante el script automatizado `scripts/subir_unificado_somee.py`.

### Parametros de conexion:
- **Servidor:** `155.254.246.21` (o `geoventas365.somee.com`)
- **Puerto:** `21` (FTP pasivo)
- **Directorio remoto:** `/www.geoventas365.somee.com`
- Configura `SOMEE_FTP_USER` y `SOMEE_FTP_PASSWORD` en el entorno local antes de ejecutar el script. No guardes las credenciales en el repositorio ni las compartas por chat.

> **Seguridad:** FTP transmite las credenciales sin cifrado. Usa una contraseña exclusiva y rotala si alguna vez estuvo guardada en el codigo. El despliegue no debe ejecutarse hasta que Somee confirme si FTPS esta disponible para esta cuenta.

### Operaciones ejecutadas por el script:
1. Conectar y autenticar mediante sesion FTP pasiva.
2. Posicionarse en el directorio publico `/www.geoventas365.somee.com`.
3. Crear recursivamente los directorios faltantes (`wwwroot`, `assets`, `runtimes`, `Database`, etc.).
4. Subir cada archivo en modo binario (`storbinary`) con bloques de 128 KB.
5. Crear el directorio `logs/` para el diagnostico de ASP.NET Core.
6. Subir una copia comprimida de respaldo `unificado_somee.zip`.

---

## 6. Verificacion y Resolucion de Errores Comunes

| Error Detectado | Causa Principal | Correccion Aplicada |
|---|---|---|
| **Error de Conexion (10.171.112.104)** | El frontend compilado contenia la IP privada local del equipo de desarrollo. | Se adapto `services/api.ts` para resolver la API como `${window.location.origin}/api` en entornos de produccion web. |
| **HTTP 500.30 In-Process Startup Failure** | IIS no pudo cargar el CLR de .NET 8 en el proceso compartido `w3wp.exe`. | Se cambio `hostingModel` de `inprocess` a `OutOfProcess` en `web.config`. |
| **Database Connection Failure (PostgreSQL driver)** | El backend asumia `postgres` por defecto en ausencia de la variable `DatabaseEngine`. | Se declaro `"DatabaseEngine": "sqlserver"` en `appsettings.json`. |

---

## 7. Comprobacion de Salud en Produccion

Una vez finalizado el despliegue, se validaron los siguientes endpoints mediante solicitudes HTTP reales:

1. **Frontend (Pagina Principal):**
   ```cmd
   curl -I http://geoventas365.somee.com/
   ```
   *Resultado:* `HTTP/1.1 200 OK` (Servidor: Kestrel, Content-Type: `text/html`).

2. **Backend API (Health Check):**
   ```cmd
   curl http://geoventas365.somee.com/health
   ```
   *Resultado:*
   ```json
   {
     "status": "Healthy",
     "engine": "SqlServer",
     "checks": [
       {
         "name": "DatabaseHealth",
         "status": "Healthy",
         "description": "Base de datos (SqlServer) conectada y operativa.",
         "data": {
           "Engine": "SqlServer",
           "LatencyMs": 452,
           "Database": "AppTerrenosDB"
         }
       }
     ]
   }
   ```

---

## 8. Como Realizar Futuras Actualizaciones

Para volver a compilar y publicar cambios en Somee en un solo paso, ejecute desde la terminal:

```cmd
# 1. Exportar el frontend
npx expo export --platform web

# 2. Publicar el backend
dotnet publish backend/AppTerrenos.API/AppTerrenos.API.csproj -c Release -o publicacion_somee/unificado

# 3. Copiar el frontend actualizado a wwwroot
powershell -Command "Copy-Item -Path 'dist/*' -Destination 'publicacion_somee/unificado/wwwroot' -Recurse -Force"

# 4. Sincronizar hacia Somee por FTP
python scripts/subir_unificado_somee.py
```
