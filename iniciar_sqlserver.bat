@echo off
title Iniciar SQL Server (SQLEXPRESS)
echo ========================================================
echo Iniciando servicios de Microsoft SQL Server SQLEXPRESS...
echo ========================================================
powershell -NoProfile -Command "Start-Process cmd -ArgumentList '/c net start \"MSSQL$SQLEXPRESS\" & net start SQLBrowser' -Verb RunAs"
echo Si aparecio la ventana de confirmacion de Windows (UAC), haz clic en 'Si'.
pause
