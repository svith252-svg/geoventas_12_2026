@echo off
setlocal
echo ============================================================
echo   GENERADOR DE PAQUETES DE PUBLICACION PARA SOMEE
echo   GeoVentas Inmobiliaria (.NET 8 + Expo Web)
echo ============================================================

echo [1/6] Exportando Frontend Web con Expo...
call npx expo export --platform web
if %ERRORLEVEL% NEQ 0 (
    echo Error al exportar Expo Web.
    exit /b %ERRORLEVEL%
)

echo [2/6] Copiando web.config de IIS a la carpeta dist...
copy /Y web\web.config dist\web.config

echo [3/6] Publicando Backend .NET 8 en modo Release...
dotnet publish backend\AppTerrenos.API\AppTerrenos.API.csproj -c Release -o publicacion_somee\backend
if %ERRORLEVEL% NEQ 0 (
    echo Error al compilar el backend.
    exit /b %ERRORLEVEL%
)

echo [4/6] Sincronizando carpeta frontend en publicacion_somee...
powershell -NoProfile -Command "New-Item -ItemType Directory -Force -Path 'publicacion_somee/frontend'; Copy-Item -Path 'dist/*' -Destination 'publicacion_somee/frontend' -Recurse -Force"

echo [5/6] Sincronizando scripts SQL de base de datos...
powershell -NoProfile -Command "New-Item -ItemType Directory -Force -Path 'publicacion_somee/database'; Copy-Item -Path 'backend/Database/*.sql' -Destination 'publicacion_somee/database' -Force"

echo [6/6] Comprimiendo archivos ZIP para el File Manager de Somee...
powershell -NoProfile -Command "Compress-Archive -Path 'publicacion_somee/frontend/*' -DestinationPath 'publicacion_somee/frontend_somee.zip' -Force; Compress-Archive -Path 'publicacion_somee/backend/*' -DestinationPath 'publicacion_somee/backend_somee.zip' -Force"

echo ============================================================
echo   PAQUETES LISTOS PARA SUBIR A SOMEE EN: publicacion_somee\
echo   - frontend_somee.zip (Para el sitio web en Somee)
echo   - backend_somee.zip  (Para el sitio de la API en Somee)
echo   - database\          (Scripts SQL para SQL Server)
echo ============================================================
endlocal
