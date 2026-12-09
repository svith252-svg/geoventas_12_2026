@echo off
setlocal
echo ============================================================
echo   SUBIDA AUTOMATIZADA A SOMEE.COM
echo   GeoVentas Inmobiliaria (.NET 8 + Expo Web)
echo ============================================================

python scripts\subir_unificado_somee.py %*

if %ERRORLEVEL% NEQ 0 (
    echo.
    echo Ocurrio un inconveniente durante el despliegue.
) else (
    echo.
    echo Despliegue finalizado con exito.
)

pause
endlocal
