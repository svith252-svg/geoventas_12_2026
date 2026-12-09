# Integridad de GeoVentas: estado final

Fecha: 2026-10-26. Base revisada: `localhost\SQLEXPRESS / AppTerrenosDB`.

## Resultado

Se completaron las etapas pendientes de integridad financiera de esta base local: empresa y caja directas, auditoría atómica, asociación histórica determinista, validación de saldos y duplicados, despliegue versionado y reinicio del backend.

- 27 tablas administradas, incluida `SchemaMigrations`, sin contar `sysdiagrams`.
- 78 claves foráneas; las 78 habilitadas y validadas.
- `DBCC CHECKDB` y `DBCC CHECKCONSTRAINTS` sin errores.
- Dependencias de todos los módulos SQL revisadas, sin referencias inválidas.
- 11 usuarios, 11 cuentas estables y 4 refresh tokens históricos vinculados; 5 tokens en total en la última lectura, tras actividad de la aplicación.
- Cero contraseñas o correos alterados, contrastados con la copia de pruebas restaurada desde el respaldo.
- Las tablas financieras estaban vacías; no se atribuyeron ni modificaron movimientos históricos.
- Compilación sin advertencias ni errores. 84 pruebas correctas, incluidas 14 pruebas reales de integración SQL.

## Migraciones

Las migraciones 16 a 20 conservan las relaciones y el aislamiento anteriores. Se agregaron:

| Migración | Resultado |
|---|---|
| 21_Empresa_Caja_Identidad.sql | Empresa/caja directas en ingresos, pagos y abonos; claves compuestas; índices y validaciones monetarias; campos de proyectos que esperaba el backend; asociación histórica de usuarios, cuentas, configuración y tokens. |
| 22_Operaciones_Empresa.sql | Filtros de ingresos en detalle, listado, totales, duplicados y anulación; CRUD de proyectos compatible; pertenencia de clientes/asesores; registro conjunto del pago y sus clientes. |
| 23_Auditoria_Atomica_Caja.sql | Auditoría en la misma transacción mediante triggers; bitácora y cajas cerradas inmutables; caja obligatoria y abierta; totales por caja exacta, incluidos préstamos y abonos; cierre recalculado en SQL. |
| 24_Validaciones_Finales.sql | Unicidad de operaciones por empresa, método y fecha de Lima; coherencia de proyecto/manzana/lote y clientes del pago; límite de abonos; identidad estable en altas/cierre. |
| 25_Compatibilidad_Importacion.sql | Compatibilidad de proyectos con importación CAD y dashboard filtrado por empresa. |
| 26_Simulaciones_Credito.sql | Tabla y cuatro procedimientos faltantes de simulaciones, relaciones, validaciones y aislamiento por empresa. |
| 27_Contratos_Repositorios.sql | Contratos de alta/actualización de usuarios y lotes, filtro opcional de empresas y búsqueda de credenciales por tipo de cuenta. |

`DbMigrations` registra nombre, hash y fecha; utiliza bloqueo exclusivo y transacción. Las migraciones aplicadas no se reescriben: se agregan nuevas. La 18 precede a la 17 porque crea columnas usadas por sus resúmenes.

El backend transmite empresa, cuenta, usuario, rol e IP desde la sesión autenticada hasta SQL y limpia esos valores al reutilizar conexiones. SQL Server registra la auditoría; los servicios no duplican el registro. Los refresh tokens se leen y persisten en la base; una emisión o revocación fallida no se acepta solamente en caché.

Las rutas financieras, de clientes y de administración de la base requieren autenticación; la administración de la base requiere un rol administrativo.

## Conexión y ejecución

El backend arrancaba contra Somee por las variables antiguas. Se configuró `ConnectionStrings:SqlServerConnection` en `appsettings.Development.json` para priorizar SQL Server local con autenticación integrada durante desarrollo. El arranque registra servidor y base, sin imprimir credenciales.

La base remota de Somee **no se modificó**. Producción conserva su configuración separada; antes de desplegar allí se debe respaldar esa base y ejecutar sus migraciones, revisando sus propios datos históricos. Estas comprobaciones corresponden a la base local.

El backend local se reinició en `http://localhost:5293`. `/health` devuelve `Healthy`. Se verificaron lecturas autenticadas de caja activa e historial, egresos, préstamos, pagos, ingresos diarios, proyectos, clientes, configuración, dashboard, simulaciones y empresas.

Se contrastaron los procedimientos y parámetros de los 22 repositorios: no quedan discrepancias detectadas. Se registraron 12 migraciones. Las comprobaciones autenticadas cubrieron 12 rutas; se verificó además el rechazo de acceso anónimo a datos financieros y administrativos.

## Respaldo y validación

Respaldo previo COPY_ONLY, con checksum y RESTORE VERIFYONLY correcto:

`C:\Program Files\Microsoft SQL Server\MSSQL17.SQLEXPRESS\MSSQL\Backup\AppTerrenosDB_antes_integridad_20261026.bak`

Se conservó `AppTerrenosDB_IntegridadTest`, una copia aislada restaurada desde el respaldo. Las pruebas de integración crean sus datos y los revierten. No ejecutar las pruebas de escritura sobre la base de uso diario. En la base principal solo se ejecutó la prueba de aplicación e idempotencia de migraciones, sin crear movimientos de prueba.

Validación SQL de solo lectura:

```powershell
sqlcmd -S localhost\SQLEXPRESS -E -C -d AppTerrenosDB -b -i backend/Database/Validar_Integridad.sql
```

Suite completa contra la copia aislada:

```powershell
$env:GEOVENTAS_SQL_TEST_CONNECTION='Server=localhost\SQLEXPRESS;Database=AppTerrenosDB_IntegridadTest;Integrated Security=True;TrustServerCertificate=True;'
dotnet test backend/AppTerrenos.Tests
```

Las pruebas cubren dos empresas, operaciones cruzadas, totales sin cliente, pagos con múltiples clientes, cierre con importes manipulados, cajas cerradas, auditoría inmutable, rollback ante fallo de auditoría, duplicados, abonos superiores al saldo, CRUD de proyectos, limpieza de conexiones e idempotencia.

## Reglas de continuidad

- No atribuir empresa/caja a dinero histórico por aproximación. La migración aborta si hay movimientos sin atribución; en esta base no había tales filas.
- La asociación histórica se permitió porque hay una única empresa activa. Los tokens se enlazaron por identificador de origen, correo y rol coincidentes y únicos.
- La validación local no certifica otras bases ni sustituye pruebas de carga o una revisión del despliegue de producción.
- El árbol contiene cambios previos del usuario. No hacer reset ni revertir archivos globalmente.

## Seguimiento de simulador y migraciones

Se extrajo el cálculo del cronograma a `utils/creditSchedule.ts`. Las cuotas parciales ahora vencen exactamente al final del plazo; por ejemplo, 5 meses con pago trimestral generan vencimientos en los meses 3 y 5. La etiqueta de precio usa soles (S/). Las pruebas automatizadas cubren tasa cero, períodos mensuales/trimestrales/semestrales, fin de mes y parámetros inválidos.

Al probar el flujo visual contra `AppTerrenosDB_IntegridadTest`, la selección de lote falló porque el registro de migraciones omitía `29_Fix_Lotes_Empresa.sql`; esta define las columnas de empresa que el repositorio de lotes espera. También se omitía `33_Soporte_Multiempresa_Login.sql`, requerido por el repositorio de autenticación. Ambas se incorporaron a `DbMigrations` en orden, y quedaron registradas en la copia aislada. No se aplicaron a Somee ni a la base principal durante esta prueba.

La verificación de extremo a extremo seleccionó proyecto, asesor y lote; generó una simulación trimestral a 5 meses con 12% TEA; mostró la cuota final el 06/04/27; guardó, listó y volvió a cargar la simulación con el cronograma íntegro. La eliminación lógica se confirmó en la interfaz. Después se borraron únicamente la fila de prueba y los registros identificados por `QA26-PRJ`, `QA26-ASE`, `QA26-MZ` y `QA26-L01` de la copia aislada; la comprobación final dio cero filas para esos identificadores.

Validaciones de código registradas: pruebas frontend 15/15, TypeScript, build web, build Release de .NET sin advertencias/errores y suite backend 90/90 (incluye 14 pruebas de integración SQL sobre la copia aislada). `/health` respondió `Healthy` conectado a `AppTerrenosDB_IntegridadTest`; tras recargar, la consola del navegador no registró advertencias ni errores. No usar `AppTerrenosDB_IntegridadTest` para operaciones reales.
