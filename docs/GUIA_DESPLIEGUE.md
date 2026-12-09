# GUIA TECNICA DE INSTALACION Y DESPLIEGUE EN PRODUCCION
## PLATAFORMA INMOBILIARIA GEOVENTAS (WEB / ANDROID / IOS / .NET 8)

**Version del documento:** 1.0.0  
**Fecha de actualizacion:** Octubre 2026  
**Stack base:** ASP.NET Core Web API 8.0, Microsoft SQL Server / PostgreSQL, React 19.3, React Native 0.88, Expo SDK 58, Nginx / IIS.

---

## 1. Requisitos Previos de Infraestructura

### Entorno Minimo Recomendado:
- **Servidor Backend / Base de Datos:**
  - CPU: 4 nucleos (vCPU)
  - Memoria RAM: 8 GB minimo (16 GB recomendado con SQL Server)
  - Disco: 100 GB SSD (NVMe recomendado para streaming CAD y archivos DXF)
  - Sistema Operativo: Windows Server 2022 o Linux Ubuntu Server 22.04 LTS
- **Herramientas de Servidor:**
  - .NET 8.0 Hosting Bundle (ASP.NET Core Runtime 8.0)
  - Microsoft SQL Server 2019 / 2022 (Standard o Express) o PostgreSQL 14+
  - Servidor web reverso: Nginx (en Linux) o IIS con URL Rewrite y ARR (en Windows)
  - Node.js 22.13 o superior (el proyecto fija Node.js 22.23.3 para CI y EAS Build)

---

## 2. Despliegue de la Base de Datos

### 2.1 En Microsoft SQL Server:
1. Abra SQL Server Management Studio (SSMS) o conectese mediante `sqlcmd`.
2. Cree la base de datos principal:
   ```sql
   CREATE DATABASE AppTerrenosDB COLLATE Modern_Spanish_CI_AS;
   ```
3. Ejecute el script maestro de estructura y procedimientos almacenados ubicado en:
   `backend/Database/AppTerrenos_Schema_SP.sql`
4. Ejecute los scripts de integridad y auditoria atomica de caja:
   `backend/Database/21_Empresa_Caja_Identidad.sql`
   `backend/Database/22_Operaciones_Empresa.sql`
   `backend/Database/23_Auditoria_Atomica_Caja.sql`
   `backend/Database/24_Validaciones_Finales.sql`
5. El backend cuenta con un motor interno de migraciones idempotentes (`DbMigrations.cs`) que verificara y aplicara automaticamente cualquier migracion faltante al iniciar la API.
6. Verifique la salud y consistencia de claves ejecutando:
   `backend/Database/Validar_Integridad.sql`

### 2.2 En PostgreSQL (Opcion alternativa):
1. Cree la base de datos: `CREATE DATABASE venta_lotes;`
2. Ejecute el esquema DDL compatible: `backend/Database/AppTerrenos_Schema_PG.sql`
3. En la configuracion del backend, asigne `DB_CLIENT=postgres`.

---

## 3. Despliegue del Backend API (.NET 8)

### 3.1 Compilacion del paquete de publicacion:
Desde la raiz del repositorio en el equipo de despliegue:
```bash
dotnet publish backend/AppTerrenos.API/AppTerrenos.API.csproj -c Release -o /var/www/geoventas-api
```
*(En Windows usar ruta de destino como `C:\inetpub\geoventas-api`)*.

### 3.2 Configuracion de Variables de Entorno (`.env` o `appsettings.Production.json`):
Cree o configure el archivo de entorno en el servidor:
```ini
ASPNETCORE_ENVIRONMENT=Production
DB_CLIENT=sqlserver
DB_SERVER=localhost\SQLEXPRESS
DB_DATABASE=AppTerrenosDB
DB_USER=sa
DB_PASSWORD=SuClaveSegura2026!
JWT_SECRET_KEY=ClaveSuperSeguraMinimo32CaracteresGeoVentas2026!
JWT_ISSUER=GeoVentasAPI
JWT_AUDIENCE=GeoVentasApp
EXPO_PUBLIC_API_URL=https://api.geoventas.pe
SMTP_HOST=smtp.office365.com
SMTP_PORT=587
SMTP_USER=notificaciones@geoventas.pe
SMTP_PASSWORD=SuPasswordSmtp!
SMTP_FROM=notificaciones@geoventas.pe
```

### 3.3 Configuracion como Servicio del Sistema (Systemd en Linux):
Cree `/etc/systemd/system/geoventas-api.service`:
```ini
[Unit]
Description=GeoVentas .NET 8 Web API
After=network.target

[Service]
WorkingDirectory=/var/www/geoventas-api
ExecStart=/usr/bin/dotnet /var/www/geoventas-api/AppTerrenos.API.dll
Restart=always
RestartSec=10
KillSignal=SIGINT
SyslogIdentifier=geoventas-api
User=www-data
Environment=ASPNETCORE_ENVIRONMENT=Production

[Install]
WantedBy=multi-user.target
```
Habilite e inicie el servicio:
```bash
sudo systemctl daemon-reload
sudo systemctl enable geoventas-api
sudo systemctl start geoventas-api
```

---

## 4. Despliegue del Frontend Web (Expo / React Native Web)

### 4.1 Generacion del bundle estatico SPA:
En el entorno de construccion:
```bash
npm install
npm run build:web
```
Este comando ejecuta `expo export --platform web` y genera los artefactos optimizados en la carpeta `dist/`.

### 4.2 Publicacion en Nginx (Linux):
1. Copie el contenido de `dist/` a `/var/www/geoventas/dist`.
2. Copie la configuracion provista en `web/nginx.conf` hacia `/etc/nginx/sites-available/geoventas.conf`.
3. Habilite el sitio:
   ```bash
   sudo ln -s /etc/nginx/sites-available/geoventas.conf /etc/nginx/sites-enabled/
   sudo nginx -t
   sudo systemctl reload nginx
   ```
4. Instale certificado SSL gratuito mediante Certbot:
   ```bash
   sudo certbot --nginx -d geoventas.pe -d www.geoventas.pe
   ```

### 4.3 Publicacion en IIS (Windows Server):
1. Cree un nuevo Sitio Web en IIS apuntando a la carpeta donde se alojen los archivos de `dist/`.
2. Asegurese de que el archivo `web/web.config` este presente en la raiz de la carpeta del sitio.
3. Requiere tener instalado el modulo **URL Rewrite 2.1** de Microsoft en IIS.

---

## 5. Compilacion y Publicacion Movil (Android e iOS)

La plataforma utiliza **Expo Application Services (EAS Build)** mediante la configuracion centralizada en `app.json` y `eas.json`.

### 5.1 Requisitos Previos:
- Instalar EAS CLI de manera global:
  ```bash
  npm install -g eas-cli
  ```
- Iniciar sesion con la cuenta corporativa de Expo:
  ```bash
  eas login
  ```

### 5.2 Compilacion para Android (Google Play Store):
1. **Generar APK para pruebas internas en dispositivos fisicos:**
   ```bash
   eas build --platform android --profile preview
   ```
   Al finalizar, descargue el archivo `.apk` provisto en el enlace de Expo para instalarlo directamente en cualquier telefono o tablet Android.

2. **Generar Android App Bundle (AAB) para produccion:**
   ```bash
   eas build --platform android --profile production
   ```
   EAS generara un archivo `.aab` firmado con el keystore de produccion, listo para subir a Google Play Console en la pista de produccion o pruebas abiertas.

### 5.3 Compilacion para iOS (Apple App Store):
1. Requiere cuenta activa en **Apple Developer Program**.
2. Ejecute la compilacion en la nube:
   ```bash
   eas build --platform ios --profile production
   ```
3. EAS solicitara sus credenciales de Apple para generar los certificados de distribucion y perfil de aprovisionamiento de forma automatica.
4. El archivo binario `.ipa` resultante puede enviarse a **TestFlight** para pruebas o someterse a revision en App Store Connect.

---

## 6. Monitoreo, Bitacoras y Mantenimiento

1. **Endpoint de salud (Health Check):**
   - URL: `https://api.geoventas.pe/health`
   - Devuelve `Healthy` si la base de datos responde y los servicios core estan en linea.
2. **Bitacoras de la API (Serilog):**
   - Las trazas de auditoria y errores no controlados se almacenan diariamente en:
     `backend/AppTerrenos.API/logs/geoventas-YYYYMMDD.log`
   - La politica de retencion automatica purga registros con antiguedad superior a 14 dias.
3. **Copias de Respaldo de Base de Datos:**
   - Configure un plan de mantenimiento en SQL Server Agent para generar backups completos `.bak` diarios a las 02:00 AM con compresion activada y respaldo diferencial cada 4 horas.
