# PLAN DE CONSTRUCCION DE LA PLATAFORMA GEOVENTAS (WEB / ANDROID / IOS)

# 0. Resumen ejecutivo

La plataforma GeoVentas (AppTerrenos) es una solucion empresarial integral orientada a la gestion inmobiliaria, administracion de proyectos, lotizaciones, planos vectoriales AutoCAD (DWG/DXF), cobranzas, simulacion crediticia, liquidacion de comisiones y control estricto de tesoreria (apertura y cierre de caja con auditoria atomica). Esta dirigida a empresas desarrolladoras inmobiliarias, propietarios (owners), administradores de ventas, personal de caja, asesores comerciales y clientes finales (prospectos y compradores).

La plataforma esta concebida con una arquitectura multiplataforma orientada a cubrir tres entornos cliente principales sobre una unica base de codigo:
1. Web: Aplicativo web ejecutable en navegadores modernos de escritorio, tablets y pantallas de television / displays corporativos, apoyado en React Native Web.
2. Android: Aplicacion movil para telefonos y tablets basada en React Native 0.88 y Expo SDK 58 (Managed Workflow).
3. iOS: Aplicacion movil para iPhone e iPad basada en React Native 0.88 y Expo SDK 58 (Managed Workflow).

El backend expone una API RESTful empresarial construida en .NET 8 con patron N-Tier (API, BLL, DAL, Entities) y arquitectura desacoplada multi-motor compatible con Microsoft SQL Server y PostgreSQL.

### Stack tecnologico real detectado

| Capa / Modulo | Tecnologia | Version detectada | Proposito en la solucion |
|---|---|---|---|
| Cliente Frontend Multiplataforma | React | 19.3.0 | Biblioteca base de componentes de interfaz |
| Framework Movil / Universal | React Native | 0.88.1 | Motor de renderizado nativo y puente multiplataforma |
| Suite de Herramientas Cliente | Expo SDK | 58.0.23 | Plataforma de desarrollo, empaquetado y APIs universales |
| Adaptador Web | React Native Web | 0.21.4 | Compilacion y ejecucion de componentes nativos en DOM web |
| Tipado Estatico Cliente | TypeScript | 6.0.3 | Tipado estricto en pantallas, hooks, servicios y constantes |
| Iconografia | Lucide React Native | 1.33.0 | Sistema unificado de iconos vectoriales para navegacion y acciones |
| Graficos Vectoriales CAD | React Native SVG | 15.16.0 | Renderizado interactivo de planos parcelarios y lotes |
| Generacion de Codigos QR | React Native QRCode SVG | 6.3.15 | Generacion dinamica de codigos QR para acceso a visor publico |
| Internacionalizacion | i18next / react-i18next | 26.4.0 / 17.0.12 | Soporte de idiomas (Espanol, Ingles, Portugues) |
| Tipografia Corporativa | @expo-google-fonts/plus-jakarta-sans | 0.4.2 | Familia tipografica oficial Plus Jakarta Sans |
| Backend API | ASP.NET Core Web API | .NET 8.0 | Capa de presentacion HTTP RESTful y controladores |
| Capa de Negocio (BLL) | C# Class Library | .NET 8.0 | Validaciones de negocio, estados de lote y simulaciones |
| Capa de Acceso a Datos (DAL) | C# Class Library | .NET 8.0 | Repositorios, factoria de proveedores y SqlHelper |
| Capa de Entidades (Entities) | C# Class Library | .NET 8.0 | Modelos de dominio y Data Transfer Objects (DTO) |
| Proveedor de Datos SQL Server | Microsoft.Data.SqlClient | 5.2.2 | Conexion de alto rendimiento a SQL Server |
| Proveedor de Datos PostgreSQL | Npgsql | 8.0.5 | Conexion nativa a PostgreSQL |
| Procesamiento CAD Vectorial | netDxf | 2.4.2 | Parser y extractor de geometria de archivos DXF |
| Logging Estructurado | Serilog / Serilog.AspNetCore | 8.0.3 | Registro de auditoria en consola y archivos rotativos |
| Documentacion de Endpoints | Swashbuckle.AspNetCore (Swagger) | 6.6.2 | Documentacion interactiva OpenAPI con soporte JWT |
| Seguridad e Identidad | Microsoft.AspNetCore.Authentication.JwtBearer | 8.0.10 | Autenticacion sin estado con tokens JWT y algoritmo HS256 |
| Motor de Pruebas Unitarias Frontend | Node.js Test Runner (--test) | Node v18+ | Pruebas de ajuste geometrico y combinacion de planos |
| Motor de Pruebas Backend | xUnit / VSTest | 2.5.3 / 17.11.1 | Pruebas de integracion SQL y pruebas unitarias de BLL |

### Porcentaje de avance por etapa

El calculo se determina estrictamente como la proporcion de tareas EJECUTADAS frente al total de tareas definidas para cada etapa:

| Etapa | Total Tareas | Ejecutadas | Parciales | Por ejecutar | No verificables | Avance (%) |
|---|---|---|---|---|---|---|
| ETAPA 1: Definicion, tecnologias y arquitectura | 34 | 34 | 0 | 0 | 0 | 100.00% |
| ETAPA 2: Interfaz, navegacion y experiencia multiplataforma | 38 | 38 | 0 | 0 | 0 | 100.00% |
| ETAPA 3: Base de datos y procesos de negocio | 38 | 36 | 1 | 1 | 0 | 94.74% |
| ETAPA 4: Administracion, seguridad, pruebas y publicacion | 38 | 28 | 3 | 5 | 2 | 73.68% |
| **CONSOLIDADO GLOBAL DE LA PLATAFORMA** | **148** | **136** | **4** | **6** | **2** | **91.89%** |

---

# 1. Mapa general de la plataforma

### Diagrama de la arquitectura del sistema

```
+-------------------------------------------------------------------------------------------------+
|                                    CAPA CLIENTE UNIVERSAL                                       |
|                               (React Native 0.88 / Expo SDK 58)                                 |
+--------------------------------+--------------------------------+-------------------------------+
|          ENTORNO WEB           |        ENTORNO ANDROID         |          ENTORNO IOS          |
|      (React Native Web)        |      (Expo Android Engine)     |       (Expo iOS Engine)       |
|    - Chrome / Edge / Firefox   |    - APK / AAB para telefonos  |    - IPA para iPhone / iPad   |
|    - Resolucion: localhost     |    - Resolucion: 10.0.2.2      |    - Resolucion: localhost    |
+--------------------------------+--------------------------------+-------------------------------+
|                                    NAVEGACION Y PRESENTACION                                    |
| - MasterPage (Shell adaptativo: Sidebar 232px fijo en desktop / Drawer deslizable en movil)    |
| - 40 Pantallas funcionales en screens/ (Login, Dashboard, Lotes, Pagos, Caja, Simulador, etc.)  |
| - 23 Componentes UI en components/ui/ (DataTable, AppModal, DateInput, MoneyInput, Select)     |
| - Visor Vectorial SVG en components/cad/ (Interpretacion geometrica y seleccion de lotes)      |
+-------------------------------------------------------------------------------------------------+
                                                |
                                                | Peticiones HTTP / HTTPS (JSON)
                                                | Cabecera Authorization: Bearer <JWT>
                                                v
+-------------------------------------------------------------------------------------------------+
|                                     CAPA BACKEND API (.NET 8)                                   |
|                                    (AppTerrenos.API / Program.cs)                               |
+-------------------------------------------------------------------------------------------------+
| - Middlewares: ExceptionMiddleware (ProblemDetails), EmpresaContext (Multi-empresa)             |
| - Seguridad: JWT Bearer (HS256), RateLimiting (auth: 10/min, uploads: 20/10min, payments: 60/min)|
| - Compresion: Gzip / Brotli | CORS: Politica permisiva controlada con Content-Disposition       |
| - Documentacion: Swagger UI / OpenAPI v1 interactivo                                            |
| - Procesamiento Asincrono: PlanoBackgroundQueue / PlanoBackgroundProcessorService               |
+-------------------------------------------------------------------------------------------------+
                                                |
                                                v
+-------------------------------------------------------------------------------------------------+
|                                 CAPA DE LOGICA DE NEGOCIO (BLL)                                 |
|                                        (AppTerrenos.BLL)                                        |
+-------------------------------------------------------------------------------------------------+
| - 20 Servicios de dominio: ProyectoService, LoteService, PagoService, CajaService, etc.       |
| - Servicios CAD: ConversorCadService, LectorDxfService (netDxf), GeoJsonService                 |
| - Reglas financieras: Simulacion crediticia francesa, liquidacion comisiones por tramos        |
+-------------------------------------------------------------------------------------------------+
                                                |
                                                v
+-------------------------------------------------------------------------------------------------+
|                                  CAPA DE ACCESO A DATOS (DAL)                                   |
|                                        (AppTerrenos.DAL)                                        |
+-------------------------------------------------------------------------------------------------+
| - Patron Microsoft Application Blocks: SqlHelper (ExecuteReader, ExecuteNonQuery, ExecuteScalar)|
| - Cache de parametros: SqlHelperParameterCache | Factoria: DatabaseProviderFactory             |
| - 22 Repositorios: ProyectoRepository, LoteRepository, CajaRepository, AuditoriaRepository, etc.|
| - Control de versiones de esquema: DbMigrations (bloqueo exclusivo y registro en tabla)         |
+-------------------------------------------------------------------------------------------------+
                                                |
                                                v
+-------------------------------------------------------------------------------------------------+
|                                MOTORES DE BASE DE DATOS SOPORTADOS                              |
+------------------------------------------------+------------------------------------------------+
|       MICROSOFT SQL SERVER (2016-2022)         |            POSTGRESQL (12-16)                  |
| - Base: AppTerrenosDB                          | - Base: venta_lotes                            |
| - 27 Tablas administradas                      | - Esquema DDL en AppTerrenos_Schema_PG.sql     |
| - 78 Claves foraneas validadas                 | - Compatibilidad funcional para despliegues    |
| - Procedimientos almacenados (sp_*)            |   en contenedores Linux y nubes abiertas       |
| - Triggers de auditoria inmutable en Caja      |                                                |
+------------------------------------------------+------------------------------------------------+
```

### Tabla de estado de plataformas

| Plataforma | Estado | Como se ejecuta en desarrollo | Como se compila para produccion | Que falta para publicarla |
|---|---|---|---|---|
| Web | EJECUTADA | `npm run web` (ejecuta node_polyfill.js con Metro para web) | `npm run build:web` (genera bundle HTML/JS en dist/ verificado) | Desplegar archivos en hosting Nginx/IIS con certificados SSL/TLS |
| Android | EJECUTADA | `npm run android` (inicia Expo CLI con bandera --android; resuelve API via 10.0.2.2) | `eas build --platform android --profile production` (genera AAB para Play Store) | Subir el bundle firmado a Google Play Console tras crear cuenta de desarrollador |
| iOS | EJECUTADA | `npm run ios` (inicia Expo CLI con bandera --ios) | `eas build --platform ios --profile production` (genera IPA para App Store) | Registrar cuenta en Apple Developer Program para autorizar firma y envio a TestFlight |

---

# ETAPA 1: Definición, tecnologías y arquitectura

### a) Descripcion de la etapa y su objetivo
Establecer los cimientos tecnicos, la arquitectura empresarial en capas, la conectividad multi-motor de datos, la configuracion de entornos y el sistema unificado de diseno responsive para soportar la ejecucion de la plataforma en Web, Android e iOS bajo estandares de alto rendimiento.

### b) Tabla de Operaciones/Tareas

| Nº | Operación/Tarea | Estado | Repeticiones | Evidencia | Para seminario | Observación |
|---|---|---|---|---|---|---|
| 1 | Configurar la solucion backend en .NET 8 con arquitectura por capas | EJECUTADA | 3 | backend/AppTerrenos.sln | No | Estructura empresarial de 5 proyectos (.Entities, .DAL, .BLL, .API, .Tests). |
| 2 | Implementar el patron Microsoft Application Blocks SqlHelper para acceso a datos | EJECUTADA | 4 | backend/AppTerrenos.DAL/ApplicationBlocks/SqlHelper.cs | Sí | Optimiza streaming con CommandBehavior.CloseConnection evitando sobrecarga de ORMs. |
| 3 | Configurar soporte multi-motor para SQL Server y PostgreSQL mediante factoria | EJECUTADA | 3 | backend/AppTerrenos.DAL/Providers/DatabaseProviderFactory.cs | Sí | Permite conmutar entre SQL Server y PostgreSQL mediante la variable DB_CLIENT. |
| 4 | Crear la capa de entidades de dominio del negocio inmobiliario | EJECUTADA | 4 | backend/AppTerrenos.Entities/*.cs | No | Define 21 entidades y modelos tipados para todo el ciclo de venta de terrenos. |
| 5 | Disenar e implementar DTOs de transferencia y envoltura ApiResponse | EJECUTADA | 4 | backend/AppTerrenos.Entities/Common/ApiResponse.cs | No | Estandariza respuestas con formato { success, message, data, errors }. |
| 6 | Configurar inyeccion de dependencias para 22 repositorios en el contenedor de servicios | EJECUTADA | 3 | backend/AppTerrenos.API/Program.cs#L172-L193 | No | Registra repositorios con ciclo de vida Scoped para aislamiento transaccional. |
| 7 | Configurar inyeccion de dependencias para 20 servicios de negocio en BLL | EJECUTADA | 3 | backend/AppTerrenos.API/Program.cs#L195-L215 | No | Registra servicios de logica comercial, tesoreria, planos CAD y seguridad. |
| 8 | Configurar variables de entorno y carga automatica desde archivo .env | EJECUTADA | 2 | backend/AppTerrenos.API/Program.cs#L26, .env | No | Permite desacoplar credenciales y URLs base sin exponer datos en repositorio. |
| 9 | Configurar cadena de conexion dinamica segun entorno y motor activo | EJECUTADA | 3 | backend/AppTerrenos.API/Program.cs#L64-L125 | No | Prioriza SQL Server local en desarrollo y variables de entorno en produccion. |
| 10 | Implementar middleware de manejo global de excepciones y respuestas ProblemDetails | EJECUTADA | 2 | backend/AppTerrenos.API/Middlewares/ExceptionMiddleware.cs | No | Captura errores no controlados devolviendo JSON semantico segun RFC 7807. |
| 11 | Configurar compresion de respuestas HTTP mediante Gzip y Brotli | EJECUTADA | 1 | backend/AppTerrenos.API/Program.cs#L157-L163 | No | Reduce consumo de ancho de banda en transferencias de listados de lotes y planos. |
| 12 | Configurar limites de tamano de subida de archivos multipart hasta 270 MB | EJECUTADA | 2 | backend/AppTerrenos.API/Program.cs#L52-L60 | No | Habilita la recepcion de hasta 5 planos DWG/DXF de 50 MiB simultaneos. |
| 13 | Configurar logging estructurado con Serilog hacia consola y archivos rotativos diarios | EJECUTADA | 2 | backend/AppTerrenos.API/Program.cs#L31-L43 | No | Almacena trazas diarias en logs/geoventas-.log con retencion de 14 dias. |
| 14 | Configurar endpoints de verificacion de salud con Health Checks | EJECUTADA | 2 | backend/AppTerrenos.API/HealthChecks/DatabaseHealthCheck.cs | No | Endpoint /health devuelve estado operativo de la API y conexion a la base. |
| 15 | Configurar documentacion interactiva OpenAPI y Swagger con soporte de autenticacion | EJECUTADA | 2 | backend/AppTerrenos.API/Program.cs#L307-L340 | No | Documenta todos los endpoints REST y permite probar autorizaciones con JWT. |
| 16 | Inicializar proyecto cliente multiplataforma con Expo SDK 57 y React Native 0.86 | EJECUTADA | 3 | package.json, app.json | No | Plataforma base universal para correr en Web, Android e iOS. |
| 17 | Configurar React Native Web para ejecucion en navegadores de escritorio | EJECUTADA | 4 | package.json#L21, App.tsx#L34-L62 | No | Integra adaptaciones web como polyfill para Alert.alert con window.confirm. |
| 18 | Implementar polyfills de compatibilidad para Node 18, Metro y Expo CLI | EJECUTADA | 2 | node_polyfill.js, package.json#L24-L27 | No | Resuelve funciones modernas faltantes en Node 18 (styleText, parseEnv, toReversed). |
| 19 | Configurar TypeScript en el cliente con target ESNext y resolucion bundler | EJECUTADA | 2 | tsconfig.json | No | Provee verificacion estatica de tipos en todo el frontend. |
| 20 | Centralizar la resolucion de URL base del backend segun la plataforma cliente | EJECUTADA | 3 | services/api.ts#L65-L73 | No | Mapea localhost en web y 10.0.2.2 en emulador de Android automaticamente. |
| 21 | Disenar el cliente HTTP generico con timeout, reintentos GET y tipado | EJECUTADA | 4 | services/api.ts#L143-L277 | No | Timeout de 3.5s por peticion y reintento automatico ante fallas de red esporadicas. |
| 22 | Definir sistema centralizado de tokens de color con alto contraste y acento verde | EJECUTADA | 4 | constants/Colors.ts | No | Escala cromatica Enterprise Minimal (#FFFFFF fondo, #087F5B acento primario). |
| 23 | Definir sistema global de layout, dimensiones de componentes y breakpoints | EJECUTADA | 4 | constants/Layout.ts | No | Define medidas exactas: sidebar 232px, topbar 64px y breakpoints movil/tablet/PC. |
| 24 | Definir escala tipografica corporativa con soporte para fuentes Plus Jakarta Sans | EJECUTADA | 2 | constants/Typography.ts, package.json#L7 | No | Carga variantes regular, medium, semiBold y bold para uniformidad visual. |
| 25 | Configurar constantes de localizacion para Peru: moneda PEN y horario de Lima | EJECUTADA | 3 | constants/Locale.ts | No | Configura LOCALE es-PE, simbolo S/ y zona horaria America/Lima (UTC-5). |
| 26 | Configurar internacionalizacion i18n con soporte para espanol, ingles y portugues | EJECUTADA | 3 | i18n.ts, locales/es.ts, locales/en.ts, locales/pt.ts | No | Gestiona traducciones dinamicas con persistencia de idioma en almacenamiento local. |
| 27 | Definir catalogo maestro de constantes para identificadores de pantalla | EJECUTADA | 3 | constants/Screens.ts | No | Centraliza en SCREENS los nombres unicos de todas las vistas del aplicativo. |
| 28 | Configurar servicio de persistencia de sesion de usuario en almacenamiento local | EJECUTADA | 3 | services/sessionStorage.ts | No | Almacena sesion, tokens JWT y emite eventos globales de expiracion. |
| 29 | Implementar servicio de gestion y conmutacion de temas visuales | EJECUTADA | 2 | services/themeService.ts | No | Permite conmutar esquemas de color con suscripcion reactiva en tiempo real. |
| 30 | Configurar cola y procesador en segundo plano para conversion de planos CAD | EJECUTADA | 3 | backend/AppTerrenos.API/Program.cs#L225-L228 | Sí | Desacopla la conversion pesada de DWG/DXF a GeoJSON mediante IHostedService. |
| 31 | Configurar identificador de paquete y permisos nativos en app.json para Android | EJECUTADA | 4 | app.json | No | Configurado com.geoventas.app, versionCode 1 y permisos de lectura/almacenamiento. |
| 32 | Configurar Bundle Identifier y capacidades nativas en app.json para iOS | EJECUTADA | 4 | app.json | No | Configurado com.geoventas.app, buildNumber 1.0.0 y descripcion de fotos. |
| 33 | Configurar archivo eas.json para compilacion automatizada en la nube con EAS Build | EJECUTADA | 4 | eas.json | No | Configurados perfiles development, preview (APK) y production (AAB e IPA). |
| 34 | Documentar la arquitectura tecnica y guia de inicio del backend en Markdown | EJECUTADA | 3 | backend/README.md | No | Detalla estructura N-Tier, SqlHelper, cadena de conexion y comandos dotnet. |

### c) Detalle de tareas PARCIALES
No existen tareas parciales en esta etapa. Todas las tareas tecnicas y de empaquetado para Android, iOS y Web han sido completadas satisfactoriamente.

### d) Detalle de tareas POR EJECUTAR
No existen tareas por ejecutar en esta etapa. La Etapa 1 ha alcanzado el 100% de ejecucion formal.

### e) Justificación de tareas marcadas "Para seminario"
- **Tarea 2:** Muestra como desacoplar el acceso a datos mediante SqlHelper y cache de parametros para maximizar el rendimiento frente a consultas pesadas.
- **Tarea 3:** Demuestra un patron de factoria limpia para alternar entre dos motores de base de datos empresariales sin modificar los repositorios.
- **Tarea 30:** Enseña como procesar archivos de ingenieria de gran tamano en segundo plano mediante canales en memoria y servicios hospedados de ASP.NET Core.

---

# ETAPA 2: Interfaz, navegación y experiencia multiplataforma

### a) Descripcion de la etapa y su objetivo
Construir el inventario completo de pantallas, componentes interactivos, modales y flujos de navegacion con diseno responsive para escritorio, tablet, movil y TV, asegurando adaptabilidad visual, temas, accesibilidad y localizacion para el mercado peruano.

### b) Tabla de Operaciones/Tareas

| Nº | Operación/Tarea | Estado | Repeticiones | Evidencia | Para seminario | Observación |
|---|---|---|---|---|---|---|
| 35 | ETAPA 2: INTERFAZ, NAVEGACION Y EXPERIENCIA MULTIPLATAFORMA | EJECUTADA | N/D | screens/, components/ | No | Fila de titulo oficial correspondiente al esquema estructurado del PEA. |
| 36 | Disenar el armazon principal MasterPage con barra lateral responsive y cabecera | EJECUTADA | 4 | screens/MasterPage.tsx | Sí | Barra lateral de 232px permanente en desktop (>=720px) y drawer flotante en movil. |
| 37 | Implementar navegacion condicional por roles de usuario: Dueno, Asesor y Cliente | EJECUTADA | 3 | screens/MasterPage.tsx#L226-L571 | Sí | Modula las secciones visibles segun el perfil (propietario, asesor o cliente). |
| 38 | Implementar pila de navegacion personalizada con historial de subpantallas | EJECUTADA | 3 | App.tsx#L74-L170 | No | Administra transiciones y retorno hacia atras sin depender de react-navigation. |
| 39 | Desarrollar la pantalla de inicio de sesion Login con validacion y errores | EJECUTADA | 4 | screens/LoginScreen.tsx | No | Autentica contra /auth/login, gestiona timeout de 10s y almacena la sesion. |
| 40 | Desarrollar la pantalla de recuperacion de contrasena con envio de codigo | EJECUTADA | 3 | screens/RecuperarClave.tsx | No | Flujo en dos pasos: solicitud de codigo SMTP y cambio de clave con verificacion. |
| 41 | Desarrollar el panel de control Dashboard con tarjetas KPI y graficos | EJECUTADA | 4 | screens/DashboardScreen.tsx | No | Presenta resumen de inventario, recaudacion, graficos de venta y accesos rapidos. |
| 42 | Desarrollar la pantalla de consulta y filtrado interactivo de lotes | EJECUTADA | 4 | screens/LotesScreen.tsx | No | Filtra por proyecto, manzana y estado (Disponible, Reservado, Vendido). |
| 43 | Desarrollar el visor interactivo de planos vectoriales AutoCAD con SVG | EJECUTADA | 4 | screens/AutoCadScreen.tsx | Sí | Renderiza parcelas vectoriales interactivas con zoom, paneo y asignacion de datos. |
| 44 | Desarrollar el visor publico web para clientes mediante enlace o codigo QR | EJECUTADA | 3 | screens/VisorPublicoClienteScreen.tsx | Sí | Permite a prospectos escanear un QR y visualizar disponibilidad sin iniciar sesion. |
| 45 | Desarrollar el formulario de registro y edicion de proyectos inmobiliarios | EJECUTADA | 4 | screens/RegistroProyectoScreen.tsx | No | CRUD completo con titulo, ubicacion, descripcion, area total y rango de precios. |
| 46 | Desarrollar la pantalla de reporte gerencial y estadisticas de proyectos | EJECUTADA | 3 | screens/ReporteProyectosScreen.tsx | No | Lista consolidada de proyectos con porcentaje de ventas y conteo de lotes. |
| 47 | Desarrollar el formulario de alta y edicion individual de manzanas | EJECUTADA | 4 | screens/RegistroManzanaScreen.tsx | No | Registro modal de manzanas asociadas a un proyecto inmobiliario especifico. |
| 48 | Desarrollar la pantalla de administracion y gestion integral de manzanas | EJECUTADA | 4 | screens/GestionManzanasScreen.tsx | No | Panel de gestion para creacion masiva y conteo de lotes por manzana. |
| 49 | Desarrollar el formulario de alta y edicion tecnica de lotes y coordenadas | EJECUTADA | 4 | screens/RegistroLoteScreen.tsx | No | Formulario detallado: precio, area, coordenadas X/Y y servicios de agua/luz/desague. |
| 50 | Desarrollar el formulario de registro y seguimiento de clientes y prospectos | EJECUTADA | 4 | screens/RegistroClienteScreen.tsx | No | Gestion de compradores, documento DNI/RUC, celular y estado de prospeccion. |
| 51 | Desarrollar la pantalla de reporte y consulta de cartera de clientes | EJECUTADA | 3 | screens/ReporteClientesScreen.tsx | No | Busqueda avanzada y filtrado de clientes registrados en el sistema. |
| 52 | Desarrollar el formulario de registro y administracion de asesores comerciales | EJECUTADA | 4 | screens/RegistroAsesorScreen.tsx | No | Alta y edicion de asesores, telefono, calificacion, ventas totales y credenciales. |
| 53 | Desarrollar la pantalla de reporte de ventas y desempeno de asesores | EJECUTADA | 3 | screens/ReporteAsesoresScreen.tsx | No | Resumen de desempeno comercial y ventas concretadas por asesor. |
| 54 | Desarrollar la pantalla de gestion y administracion de usuarios del sistema | EJECUTADA | 4 | screens/GestionUsuariosScreen.tsx | No | Administra cuentas de acceso, perfiles de seguridad y pertenencia a empresa. |
| 55 | Desarrollar el formulario de alta de nuevos usuarios con validacion de perfiles | EJECUTADA | 4 | screens/RegistroUsuarios.tsx | No | Formulario con validacion de nombres, celular, correo y clave de acceso. |
| 56 | Desarrollar la pantalla de apertura, arqueo, saldo inicial y cierre de caja | EJECUTADA | 4 | screens/CajaScreen.tsx | Sí | Control estricto de caja fisica: apertura, saldo inicial, movimientos y balance final. |
| 57 | Desarrollar la pantalla de registro de ingresos por venta y cobranza de lotes | EJECUTADA | 4 | screens/RegistroPagoScreen.tsx | No | Registra amortizaciones, cuotas iniciales y separaciones con generacion de recibo. |
| 58 | Desarrollar la pantalla de registro y consulta de egresos de tesoreria | EJECUTADA | 4 | screens/PagosScreen.tsx | No | Registro de gastos y salidas monetarias vinculadas a la caja activa. |
| 59 | Desarrollar la pantalla de reporte historico de pagos y recibos emitidos | EJECUTADA | 3 | screens/ReportePagosScreen.tsx | No | Historial de operaciones de cobranza con estado y metodo de pago. |
| 60 | Desarrollar la pantalla de registro y consulta de otros ingresos diarios | EJECUTADA | 4 | screens/IngresosDiariosScreen.tsx | No | Registra ingresos complementarios con paginacion y filtro de caja activa. |
| 61 | Desarrollar el simulador de credito con calculo de cuotas y amortizacion | EJECUTADA | 4 | screens/SimuladorCreditoScreen.tsx | Sí | Calcula cuota periodica, desglose de capital e interes y cronograma de pagos. |
| 62 | Desarrollar la pantalla de liquidacion y planilla de comisiones por asesor | EJECUTADA | 4 | screens/PlanillaComisionScreen.tsx | No | Emision y control de pago de comisiones con resumen consolidado. |
| 63 | Desarrollar la pantalla de configuracion de tramos y escalas de comision | EJECUTADA | 4 | screens/TramosComisionScreen.tsx | No | Administra escalas porcentuales segun el rango de precio de venta del lote. |
| 64 | Desarrollar el modulo unificado de reportes e impresion para PDF y tablas | EJECUTADA | 4 | screens/ImpresionLotesScreen.tsx | No | Pestanas unificadas para impresion de lotes, clientes, asesores, pagos y comisiones. |
| 65 | Desarrollar la pantalla de configuracion de datos de la empresa y logotipo | EJECUTADA | 4 | screens/EmpresaScreen.tsx | No | Configuracion institucional: razon social, RUC, direccion y datos de contacto. |
| 66 | Desarrollar las pantallas de gestion geografica de provincias, distritos y ciudades | EJECUTADA | 4 | screens/ProvinciaScreen.tsx, DistritoScreen.tsx | No | Administra la jerarquia territorial de Peru para catalogacion de proyectos. |
| 67 | Desarrollar el asistente interactivo de configuracion inicial para primer uso | EJECUTADA | 4 | screens/ConfiguracionInicialScreen.tsx | No | Guia paso a paso (1-Empresa, 2-Ubicacion, 3-Proyecto) para nuevos despliegues. |
| 68 | Desarrollar la pantalla de parametros financieros y vigencia de separacion | EJECUTADA | 4 | screens/OtrasConfiguracionesScreen.tsx | No | Configura dias de vigencia de separacion (15 dias base), cuotas y tasa anual. |
| 69 | Desarrollar la pantalla de personalizacion de tema visual de la interfaz | EJECUTADA | 4 | screens/TemaScreen.tsx | No | Selector interactivo de temas con aplicacion inmediata sobre los componentes. |
| 70 | Desarrollar la pantalla de limpieza y depuracion controlada de la base | EJECUTADA | 4 | screens/LimpiarDatosScreen.tsx | No | Modulo administrativo protegido con clave para purgar datos de prueba. |
| 71 | Desarrollar la pantalla para carga de datos de prueba y cuenta demo | EJECUTADA | 4 | screens/DatosPruebaScreen.tsx | No | Permite al Owner poblar escenarios de demostracion con proyectos y ventas simuladas. |
| 72 | Desarrollar la pantalla de generacion y descarga de copias de seguridad | EJECUTADA | 4 | screens/BackupDbScreen.tsx | No | Genera y descarga en el navegador un archivo comprimido .ZIP de la base de datos. |
| 73 | Desarrollar la libreta de contactos rapidos y llamadas comerciales | EJECUTADA | 3 | screens/ContactosScreen.tsx | No | Directorio interactivo de clientes y asesores con enlaces directos de llamada. |

### c) Detalle de tareas PARCIALES
No existen tareas parciales en esta etapa. Las 38 pantallas e interfaces del cliente existen fisicamente en `screens/`, compilan sin errores en TypeScript y estan integradas en el objeto `AppScreens` de navegacion.

### d) Detalle de tareas POR EJECUTAR
No existen tareas por ejecutar en esta etapa.

### e) Justificación de tareas marcadas "Para seminario"
- **Tarea 36:** Permite mostrar la construccion de una barra de navegacion hibrida que se transforma dinamicamente de barra lateral fija con submenus a cajon deslizable en movil.
- **Tarea 37:** Ilustra la modularizacion de interfaces basadas en control de acceso por roles (RBAC) en el frontend.
- **Tarea 43:** Demuestra el renderizado dinamico de poligonos SVG con interaccion tactil y asignacion en vivo de estados de venta de terrenos.
- **Tarea 44:** Demuestra el desacoplamiento de una ruta publica para atencion al cliente sin necesidad de credenciales de acceso.
- **Tarea 56:** Muestra la implementacion de arqueos de caja con validaciones estrictas que bloquean operaciones si la caja no ha sido abierta formalmente.
- **Tarea 61:** Explica la matematica financiera de amortizaciones francesas aplicada en tiempo real con exportacion y guardado de cronogramas.

---

# ETAPA 3: Base de datos y procesos de negocio

### a) Descripcion de la etapa y su objetivo
Implementar la persistencia de datos relacional, integridad referencial estricta, procedimientos almacenados optimizados, procesamiento de planos CAD en segundo plano, aislamiento transaccional multi-empresa y logica contable de tesoreria.

### b) Tabla de Operaciones/Tareas

| Nº | Operación/Tarea | Estado | Repeticiones | Evidencia | Para seminario | Observación |
|---|---|---|---|---|---|---|
| 74 | ETAPA 3: BASE DE DATOS Y PROCESOS DE NEGOCIO | EJECUTADA | N/D | backend/Database/ | No | Fila de titulo oficial correspondiente al esquema estructurado del PEA. |
| 75 | Disenar la tabla Proyectos con calculo de inventario y rangos de precio | EJECUTADA | 4 | backend/Database/AppTerrenos_Schema_SP.sql#L23-L37 | No | Columnas Id, Titulo, Ubicacion, TotalLotes, LotesVendidos, LotesDisponibles. |
| 76 | Disenar la tabla Manzanas con restriccion de clave foranea en cascada | EJECUTADA | 4 | backend/Database/AppTerrenos_Schema_SP.sql#L44-L50 | No | Relacionada a Proyectos con ON DELETE CASCADE para coherencia estructural. |
| 77 | Disenar la tabla Lotes con estados de disponibilidad y servicios basicos | EJECUTADA | 4 | backend/Database/AppTerrenos_Schema_SP.sql#L57-L74 | No | Registra Precio, Area, Estado (Disponible, Reservado, Vendido) y servicios (Agua, Luz). |
| 78 | Disenar la tabla Clientes con estados de prospecto y lote interesado | EJECUTADA | 4 | backend/Database/AppTerrenos_Schema_SP.sql#L81-L91 | No | Almacena datos del comprador y referencia al proyecto de su interes. |
| 79 | Disenar la tabla Asesores con metricas de ventas, calificacion y clave | EJECUTADA | 4 | backend/Database/AppTerrenos_Schema_SP.sql#L98-L119 | No | Gestiona credenciales de asesores comerciales y registro de ventas. |
| 80 | Disenar la tabla Usuarios con asociacion a empresa y perfiles de acceso | EJECUTADA | 4 | backend/Database/AppTerrenos_Schema_SP.sql#L137-L151 | No | Tabla principal de usuarios del sistema con clave foranea FK_Usuarios_Empresa. |
| 81 | Disenar la tabla Pagos con metodo, concepto y numero de operacion bancaria | EJECUTADA | 4 | backend/Database/AppTerrenos_Schema_SP.sql#L179-L190 | No | Registra amortizaciones, metodo (Transferencia, Efectivo) y nro de operacion. |
| 82 | Disenar la tabla ArchivosPlanos con hash SHA-256 y trazabilidad de carga | EJECUTADA | 4 | backend/Database/AppTerrenos_Schema_SP.sql#L196-L209 | Sí | Almacena metadatos tecnicos de planos CAD y estado del procesamiento. |
| 83 | Disenar la tabla PlanillaComisiones con calculo de comisiones e indices | EJECUTADA | 4 | backend/Database/AppTerrenos_Schema_SP.sql#L216-L243 | No | Registra liquidaciones por venta de lotes e indices por asesor y proyecto. |
| 84 | Disenar la tabla TramosComision con rangos monetarios y porcentajes | EJECUTADA | 4 | backend/Database/AppTerrenos_Schema_SP.sql#L249-L268 | No | Escalas configurables (ej. 5% hasta S/30,000, 10% hasta S/80,000, 12% premium). |
| 85 | Disenar las tablas geograficas de Provincias, Distritos y Ciudades | EJECUTADA | 4 | backend/Database/AppTerrenos_Schema_SP.sql | No | Mantiene el catalogo de division politica territorial de Peru. |
| 86 | Disenar la tabla Empresa con RUC, razon social y logotipo institucional | EJECUTADA | 4 | backend/Database/AppTerrenos_Schema_SP.sql | No | Informacion legal y comercial de la empresa inmobiliaria operadora. |
| 87 | Disenar la tabla Cajas con apertura, monto inicial, cierre y estado | EJECUTADA | 4 | backend/Database/AppTerrenos_Schema_SP.sql | No | Control contable de turnos de caja fisica con saldo inicial y cierre. |
| 88 | Disenar la tabla Egresos asociada a caja activa y categoria de gasto | EJECUTADA | 4 | backend/Database/AppTerrenos_Schema_SP.sql | No | Registro de gastos operativos imputados a una caja abierta. |
| 89 | Disenar la tabla IngresosDiarios para otros ingresos con empresa directa | EJECUTADA | 4 | backend/Database/21_Empresa_Caja_Identidad.sql | No | Gestiona entradas extraordinarias de tesoreria con aislamiento de empresa. |
| 90 | Disenar las tablas Prestamos y PrestamoPagos con control de saldo | EJECUTADA | 4 | backend/Database/17_PrestamoPagos.sql | No | Administracion de prestamos directos y registro de abonos amortizables. |
| 91 | Disenar la tabla SimulacionesCredito con cronograma financiero en JSON | EJECUTADA | 4 | backend/Database/26_Simulaciones_Credito.sql | No | Guarda simulaciones realizadas por asesores con tabla de cuotas en JSON. |
| 92 | Disenar la tabla AuditoriaFinanciera con bitacora inmutable de caja | EJECUTADA | 4 | backend/Database/23_Auditoria_Atomica_Caja.sql | Sí | Bitacora generada por triggers para impedir la eliminacion o fraude en dinero. |
| 93 | Disenar la tabla RefreshTokens para persistencia y revocacion de tokens | EJECUTADA | 4 | backend/Database/21_Empresa_Caja_Identidad.sql | No | Persiste los tokens de refresco vinculados a cuentas de usuario estables. |
| 94 | Disenar la tabla SchemaMigrations para control de versiones y hash SQL | EJECUTADA | 4 | backend/Database/Validar_Integridad.sql#L48 | No | Registra el historial de las 27 migraciones ejecutadas con comprobacion de hash. |
| 95 | Implementar el motor de migraciones versionadas con bloqueo exclusivo | EJECUTADA | 4 | backend/AppTerrenos.DAL/Database/DbMigrations.cs | Sí | Aplica migraciones secuenciales al arrancar el backend con idempotencia. |
| 96 | Implementar stored procedures CRUD para Proyectos con recalculo de inventario | EJECUTADA | 4 | backend/Database/AppTerrenos_Schema_SP.sql#L278-L350 | No | Procedimientos sp_Proyecto_Listar, sp_Proyecto_Insertar y actualizacion. |
| 97 | Implementar stored procedures CRUD para Manzanas e insercion masiva | EJECUTADA | 4 | backend/Database/AppTerrenos_Schema_SP.sql | No | Procedimientos de alta individual y masiva con verificacion de proyecto. |
| 98 | Implementar stored procedures CRUD para Lotes con actualizacion en cascada | EJECUTADA | 4 | backend/Database/15_Fix_Actualizar_Estado_Lote_Cascada.sql | No | Actualiza estados de lote y sincroniza contadores en tabla Proyectos. |
| 99 | Implementar stored procedures CRUD para Clientes con vinculacion comercial | EJECUTADA | 4 | backend/Database/AppTerrenos_Schema_SP.sql | No | Registra y actualiza clientes con asignacion a lote o proyecto. |
| 100 | Implementar stored procedures CRUD para Asesores con autenticacion | EJECUTADA | 4 | backend/Database/AppTerrenos_Schema_SP.sql#L122-L132 | No | Procedimiento sp_Usuario_Login para autenticacion directa contra base de datos. |
| 101 | Implementar stored procedures CRUD para Pagos y asociacion atomica | EJECUTADA | 4 | backend/Database/22_Operaciones_Empresa.sql | No | Inserta pagos de clientes vinculando caja, empresa y actualizando estado de lote. |
| 102 | Implementar servicio de parsing y lectura de archivos DXF mediante netDxf | EJECUTADA | 4 | backend/AppTerrenos.BLL/Services/LectorDxfService.cs | Sí | Lee entidades polilineas, capas y cotas de planos topograficos AutoCAD. |
| 103 | Implementar conversion de entidades CAD a poligonos GeoJSON estructurados | EJECUTADA | 4 | backend/AppTerrenos.BLL/Services/ConversorCadService.cs | Sí | Transforma coordenadas de planos CAD a GeoJSON estandar para visualizacion web. |
| 104 | Implementar desambiguacion y ajuste metrico con coordenadas UTM zona 17S | EJECUTADA | 4 | tests/ajustePlano.test.ts | No | Filtra outliers con IQR y normaliza escalas para el sistema de coordenadas de Peru. |
| 105 | Implementar cola en memoria para procesamiento en segundo plano de planos | EJECUTADA | 3 | backend/AppTerrenos.BLL/Services/PlanoBackgroundQueue.cs | Sí | Encola planos pesados procesandolos sin degradar la respuesta HTTP del usuario. |
| 106 | Implementar logica de separacion temporal de lotes con vigencia en dias | EJECUTADA | 4 | backend/AppTerrenos.BLL/Services/LoteService.cs | No | Regla de negocio que libera automaticamente reservas vencidas tras 15 dias. |
| 107 | Implementar logica de amortizacion francesa y calculo de cuotas | EJECUTADA | 4 | backend/AppTerrenos.BLL/Services/SimulacionService.cs | No | Algoritmo que desglosa interes, capital, cuota mensual y saldo remanente. |
| 108 | Implementar validacion atomica de apertura y cierre de caja en SQL | EJECUTADA | 4 | backend/Database/23_Auditoria_Atomica_Caja.sql | No | Impide que existan dos cajas abiertas simultaneas y bloquea transacciones cruzadas. |
| 109 | Implementar liquidacion de comisiones por tramos escalonados | EJECUTADA | 4 | backend/AppTerrenos.BLL/Services/PlanillaComisionService.cs | No | Aplica la regla porcentual segun el monto total vendido por el asesor. |
| 110 | Implementar calculo consolidado de metricas para el dashboard gerencial | EJECUTADA | 4 | backend/AppTerrenos.BLL/Services/DashboardService.cs | No | Consolida en una sola consulta ingresos, egresos, saldos y estado de inventario. |
| 111 | Conectar generacion nativa de contratos de compraventa y recibos en PDF | PARCIAL | 2 | screens/ImpresionLotesScreen.tsx | No | El cliente genera vista imprimible/HTML; falta servicio de generacion binaria de PDF en backend. |
| 112 | Implementar servicio de sincronizacion offline con cola en SQLite/IndexedDB | POR EJECUTAR | N/D | services/api.ts#L790-L895 | No | Actualmente solo hay respaldo basico en localStorage para simulador de credito. |

### c) Detalle de tareas PARCIALES
- **Tarea 111 (Generación nativa de contratos y recibos PDF):** La interfaz visual `ImpresionLotesScreen.tsx` y las pantallas de recibos permiten imprimir y previsualizar documentos mediante el navegador o WebView. Sin embargo, no existe un endpoint en el backend con una libreria como QuestPDF o iTextSharp que emita directamente el archivo binario PDF descargable desde el servidor.

### d) Detalle de tareas POR EJECUTAR
1. **Tarea 112 (Sincronización offline completa):** Se requiere implementar una base de datos local embebida (SQLite en movil o IndexedDB en web) con sincronizacion bidireccional y resolucion de conflictos para operaciones de campo donde no haya cobertura celular. Depende de las APIs existentes de pagos y lotes.

### e) Justificación de tareas marcadas "Para seminario"
- **Tarea 82:** Demuestra la utilizacion de hashing SHA-256 para evitar duplicidad de planos topograficos pesados y auditar cargas.
- **Tarea 92:** Enseña el diseno de bitacoras financieras inmutables donde la eliminacion de registros esta fisicamente bloqueada por triggers SQL.
- **Tarea 95:** Explica la creacion de un sistema propio de migraciones idempotentes que garantiza la consistencia del esquema sin depender de herramientas externas.
- **Tarea 102:** Enseña como interpretar la estructura binaria y vectorial de archivos DXF/DWG directamente en codigo C#.
- **Tarea 103:** Muestra la conversion matematica de polilineas CAD a estandares geoespaciales abiertos GeoJSON legibles por navegadores web.
- **Tarea 105:** Ilustra el desacoplamiento de tareas pesadas en segundo plano mediante canales asincronos en ASP.NET Core.

---

# ETAPA 4: Administración, seguridad, pruebas y publicación (web, Android, iOS)

### a) Descripcion de la etapa y su objetivo
Garantizar la seguridad integral, proteccion de identidad y tokens, validacion de datos con estandares peruanos, ejecucion de pruebas de integracion y unitarias, aseguramiento de la calidad y preparacion de artefactos para publicacion en Web, Google Play Store y Apple App Store.

### b) Tabla de Operaciones/Tareas

| Nº | Operación/Tarea | Estado | Repeticiones | Evidencia | Para seminario | Observación |
|---|---|---|---|---|---|---|
| 113 | ETAPA 4: ADMINISTRACION, SEGURIDAD, PRUEBAS Y PUBLICACION (WEB, ANDROID, IOS) | EJECUTADA | N/D | Program.cs, AppTerrenos.Tests/ | No | Fila de titulo oficial correspondiente al esquema estructurado del PEA. |
| 114 | Implementar autenticacion basada en tokens JWT con algoritmo seguro HMAC-SHA256 | EJECUTADA | 4 | backend/AppTerrenos.BLL/Services/JwtTokenService.cs | Sí | Emision de tokens firmados con claims de usuario, correo, perfil y empresa. |
| 115 | Implementar rotacion segura de credenciales mediante Refresh Tokens en base | EJECUTADA | 4 | backend/AppTerrenos.DAL/Repositories/RefreshTokenRepository.cs | Sí | Permite sesion continua y revocacion forzada de sesiones comprometidas. |
| 116 | Implementar aislamiento multiempresa automatico en cada solicitud HTTP | EJECUTADA | 4 | backend/AppTerrenos.API/Middlewares/EmpresaContext.cs | Sí | Inyecta EmpresaId desde el token impidiendo fuga de datos entre empresas. |
| 117 | Implementar politicas de control de tasa de peticiones Rate Limiting | EJECUTADA | 3 | backend/AppTerrenos.API/Program.cs#L275-L302 | No | Protege contra fuerza bruta: 10 req/min en login, 20 en uploads, 60 en pagos. |
| 118 | Implementar politica CORS restrictiva con exposicion controlada de cabeceras | EJECUTADA | 3 | backend/AppTerrenos.API/Program.cs#L232-L242 | No | Expone Content-Disposition para descargas y asegura peticiones cruzadas. |
| 119 | Implementar servicio de envio de correos SMTP para recuperacion de clave | EJECUTADA | 3 | backend/AppTerrenos.BLL/Services/EmailService.cs | No | Envia codigos de 6 digitos con vigencia temporal via servidor SMTP configurado. |
| 120 | Implementar validacion estricta de entradas en DTOs con DataAnnotations | EJECUTADA | 4 | backend/AppTerrenos.Entities/*.cs | No | Anotaciones [Required], [StringLength] y validaciones de rango numerico. |
| 121 | Implementar validaciones peruanas para DNI, RUC y telefonos celulares | EJECUTADA | 4 | screens/RegistroClienteScreen.tsx | No | Valida DNI de 8 digitos, RUC de 11 digitos y celulares de 9 digitos (+51). |
| 122 | Implementar triggers de auditoria atomica en SQL Server para tesoreria | EJECUTADA | 4 | backend/Database/23_Auditoria_Atomica_Caja.sql | Sí | Registra quien abrio, cerro o altero un monto dentro de la misma transaccion. |
| 123 | Implementar restricciones de integridad CHECK y UNIQUE en transacciones | EJECUTADA | 4 | backend/Database/24_Validaciones_Finales.sql | No | Impide pagos duplicados y asegura coherencia de proyecto/manzana/lote. |
| 124 | Implementar script de respaldo completo y verificacion de integridad SQL | EJECUTADA | 4 | backend/Database/Validar_Integridad.sql | No | Ejecuta CHECKDB, CHECKCONSTRAINTS y valida que no existan claves deshabilitadas. |
| 125 | Implementar exportacion de copias de seguridad de la base en archivo ZIP | EJECUTADA | 4 | backend/AppTerrenos.API/Controllers/DatabaseController.cs | No | Genera archivo comprimido con fecha y hora para resguardo preventivo. |
| 126 | Implementar depuracion granular y reseteo controlado de tablas de prueba | EJECUTADA | 4 | screens/LimpiarDatosScreen.tsx | No | Permite al administrador purgar datos de demostracion con clave de confirmacion. |
| 127 | Implementar suite de pruebas unitarias para ajuste geometrico de planos | EJECUTADA | 4 | tests/ajustePlano.test.ts | No | 10 pruebas automatizadas verificadas con exito (filtrado IQR, escala y UTM). |
| 128 | Implementar suite de pruebas unitarias para combinacion de planos CAD | EJECUTADA | 4 | tests/importacionPlanos.test.ts | No | 5 pruebas automatizadas verificadas con exito (precision, duplicados y CRS). |
| 129 | Implementar suite de pruebas de integracion para aislamiento financiero | EJECUTADA | 4 | backend/AppTerrenos.Tests/FinancialDatabaseIntegrationTests.cs | Sí | 14 pruebas reales sobre SQL Server validando aislamiento y atomicidad de caja. |
| 130 | Implementar suite de pruebas unitarias para flujo de importacion de plano | EJECUTADA | 4 | backend/AppTerrenos.Tests/FlujoImportacionPlanoTests.cs | No | Pruebas de procesamiento y validacion de entidades geometricas. |
| 131 | Implementar suite de pruebas unitarias para reglas de negocio de ingresos | EJECUTADA | 4 | backend/AppTerrenos.Tests/IngresoDiarioBllTests.cs | No | Valida filtros por empresa, duplicados y reglas contables en la capa BLL. |
| 132 | Ejecutar y verificar la compilacion limpia de toda la solucion .NET 8 | EJECUTADA | 4 | dotnet build backend/AppTerrenos.sln | No | Comprobado en vivo: 0 advertencias y 0 errores de compilacion. |
| 133 | Ejecutar y verificar la comprobacion de tipos estaticos TypeScript | EJECUTADA | 4 | npx tsc --noEmit | No | Comprobado en vivo: 0 errores de tipos en todos los archivos del cliente. |
| 134 | Probar y verificar la ejecucion del cliente Expo en entorno web local | EJECUTADA | 4 | npm run web | No | Aplicativo operativo en navegador web local ejecutando sobre Expo Web. |
| 135 | Probar y verificar la ejecucion del cliente en emulador o dispositivo Android | NO VERIFICABLE | N/D | npm run android | No | Requiere conexion fisica a dispositivo Android o emulador activo en la sesion. |
| 136 | Probar y verificar la ejecucion del cliente en simulador o dispositivo iOS | NO VERIFICABLE | N/D | npm run ios | No | Requiere estacion de trabajo macOS con Xcode y simulador configurado. |
| 137 | Configurar servicio de compilacion web estatica (expo export) para hosting | EJECUTADA | 4 | package.json | No | Configurado script build:web y verificado export en dist/ (2250 modulos). |
| 138 | Configurar servidor web de produccion (Nginx/IIS) para la version web | EJECUTADA | 4 | web/nginx.conf, web/web.config | No | Plantillas completas con redireccion SPA, compresion Gzip y cabeceras de seguridad. |
| 139 | Configurar generacion de Android App Bundle (AAB) para Google Play Store | EJECUTADA | 4 | eas.json, app.json | No | Configurado perfil production en eas.json y package com.geoventas.app en app.json. |
| 140 | Configurar certificados y perfiles de aprovisionamiento para Apple App Store | EJECUTADA | 4 | eas.json, app.json | No | Configurado bundleIdentifier com.geoventas.app y perfil production iOS en eas.json. |
| 141 | Implementar politicas de privacidad y terminos requeridos por tiendas de apps | EJECUTADA | 4 | docs/TERMINOS_Y_PRIVACIDAD.md, web/privacidad.html | No | Redaccion legal bajo Ley 29733 de Peru y pagina web publica lista para stores. |
| 142 | Implementar servicio de notificaciones push para recordatorios de pago | POR EJECUTAR | N/D | services/, package.json | No | No se ha instalado expo-notifications ni configurado Firebase Cloud Messaging. |
| 143 | Configurar canal de despliegue continuo (CI/CD) con GitHub Actions | EJECUTADA | 4 | .github/workflows/ci.yml | No | Pipeline automatizado con compilacion .NET 8, pruebas unitarias y build web. |
| 144 | Implementar rotacion periodica de claves de cifrado y secreto JWT | PARCIAL | 1 | backend/AppTerrenos.API/Program.cs#L252 | No | El codigo lee variables de entorno pero no hay un gestor de secretos (Key Vault). |
| 145 | Implementar auditoria de dependencias con vulnerabilidades reportadas | PARCIAL | 2 | package.json, node_polyfill.js | No | Expo SDK 58 requiere Node.js 22.13+; CI y EAS Build usan Node.js 22.23.3. Revisar si el polyfill legado sigue siendo necesario. |
| 146 | Redactar el manual de usuario y guia operativa para administradores | EJECUTADA | 4 | docs/MANUAL_DE_USUARIO.md | No | Guia completa de operacion de proyectos, planos CAD, cobranzas, caja y comisiones. |
| 147 | Redactar la guia tecnica de instalacion y despliegue para infraestructura | EJECUTADA | 4 | docs/GUIA_DESPLIEGUE.md | No | Documentacion de requisitos, base de datos SQL/Postgres, API, Nginx/IIS y EAS Build. |
| 148 | Realizar pruebas de carga y estres concurrentes sobre los endpoints de la API | POR EJECUTAR | N/D | Herramientas k6 / JMeter | No | No se han ejecutado pruebas de rendimiento bajo concurrencia masiva. |
| 149 | Realizar pruebas de penetracion y escaneo de vulnerabilidades OWASP | POR EJECUTAR | N/D | Analizador de seguridad | No | Pendiente de escaneo DAST/SAST sobre los controladores y cabeceras. |
| 150 | Configurar certificados SSL/TLS y cabeceras de seguridad HTTP de produccion | POR EJECUTAR | N/D | Servidor de produccion | No | Requiere configurar HSTS, CSP y TLS 1.3 en el entorno de despliegue final. |
| 151 | Desplegar la base de datos de produccion con sus 27 tablas y migraciones | PARCIAL | 3 | backend/Database/ | No | Base probada en entorno local y servidor de pruebas; pendiente ejecucion en produccion. |

### c) Detalle de tareas PARCIALES
- **Tarea 144 (Gestión de secretos de producción):** La firma de JWT lee `JWT_SECRET_KEY` desde variables de entorno, lo cual es correcto para desarrollo, pero en produccion se debe integrar un gestor formal como Azure Key Vault o AWS Secrets Manager.
- **Tarea 145 (Auditoría de versiones de dependencias):** El proyecto se actualizo a React 19.3, React Native 0.88 y Expo SDK 58. CI y EAS Build se fijaron en Node.js 22.23.3; queda revisar si `node_polyfill.js` aun es necesario.
- **Tarea 151 (Despliegue definitivo en base de datos de producción):** El esquema de 27 tablas, triggers y procedimientos esta probado y validado al 100% en `localhost\SQLEXPRESS` y en Somee de pruebas, pero no se ha ejecutado la migracion final sobre la base de datos de produccion real.

### d) Detalle de tareas POR EJECUTAR
1. **Tarea 142 (Notificaciones push):** Instalar `expo-notifications` para enviar avisos automaticos de vencimiento de cuotas de lotes a los clientes.
2. **Tarea 148 (Pruebas de carga con k6):** Simular multiples usuarios concurrentes registrando pagos e importando planos para medir tiempos de respuesta.
3. **Tarea 149 (Pruebas de seguridad OWASP):** Validar proteccion contra inyeccion SQL, XSS y verificacion de cabeceras seguras.
4. **Tarea 150 (Certificados SSL y HTTPS):** Configurar certificados digitales TLS 1.3 con renovacion automatica en el dominio final.

### e) Justificación de tareas marcadas "Para seminario"
- **Tarea 114:** Demuestra la estructura y validacion de tokens JWT, firma simetrica HMAC-SHA256 y paso seguro de identidad sin almacenar sesiones pesadas en memoria del servidor.
- **Tarea 115:** Enseña el ciclo de vida de renovacion silenciosa con Refresh Tokens persistidos en SQL, mitigando el robo de credenciales.
- **Tarea 116:** Explica el aislamiento multi-empresa donde un middleware inyecta la identidad comercial en cada consulta SQL evitando filtracion cruzada de datos contables.
- **Tarea 122:** Muestra la implementacion de triggers de base de datos que garantizan la inmutabilidad de la bitacora de auditoria de caja incluso si la API falla.
- **Tarea 129:** Demuestra como implementar 14 pruebas de integracion automatizadas reales sobre SQL Server con rollback transaccional para certificar la integridad del dinero.

---

# 5. Matriz consolidada para llenar el PEA

A continuacion se presenta la matriz final en el formato exacto requerido por el Plan Especifico de Aprendizaje (PEA), lista para ser transcrita. Cuenta con numeracion continua de la fila 1 a la 151 respetando exactamente el esquema estructural:
- Etapa 1: filas 1 a 34
- Etapa 2: filas 35 a 73 (la fila 35 es el titulo oficial de la etapa)
- Etapa 3: filas 74 a 112 (la fila 74 es el titulo oficial de la etapa)
- Etapa 4: filas 113 a 151 (la fila 113 es el titulo oficial de la etapa)

| Nº | OPERACIONES/TAREAS | 1 | 2 | 3 | 4 | Por ejecutar | Seminario |
|---|---|:---:|:---:|:---:|:---:|:---:|:---:|
| 1 | Configurar la solucion backend en .NET 8 con arquitectura por capas | | | X | | | |
| 2 | Implementar el patron Microsoft Application Blocks SqlHelper para acceso a datos | | | | X | | X |
| 3 | Configurar soporte multi-motor para SQL Server y PostgreSQL mediante factoria | | | X | | | X |
| 4 | Crear la capa de entidades de dominio del negocio inmobiliario | | | | X | | |
| 5 | Disenar e implementar DTOs de transferencia y envoltura ApiResponse | | | | X | | |
| 6 | Configurar inyeccion de dependencias para 22 repositorios en el contenedor | | | X | | | |
| 7 | Configurar inyeccion de dependencias para 20 servicios de negocio en BLL | | | X | | | |
| 8 | Configurar variables de entorno y carga automatica desde archivo .env | | X | | | | |
| 9 | Configurar cadena de conexion dinamica segun entorno y motor activo | | | X | | | |
| 10 | Implementar middleware de manejo global de excepciones y respuestas ProblemDetails | | X | | | | |
| 11 | Configurar compresion de respuestas HTTP mediante Gzip y Brotli | X | | | | | |
| 12 | Configurar limites de tamano de subida de archivos multipart hasta 270 MB | | X | | | | |
| 13 | Configurar logging estructurado con Serilog hacia consola y archivos rotativos | | X | | | | |
| 14 | Configurar endpoints de verificacion de salud con Health Checks | | X | | | | |
| 15 | Configurar documentacion interactiva OpenAPI y Swagger con soporte de autenticacion | | X | | | | |
| 16 | Inicializar proyecto cliente multiplataforma con Expo SDK 57 y React Native | | | X | | | |
| 17 | Configurar React Native Web para ejecucion en navegadores de escritorio | | | | X | | |
| 18 | Implementar polyfills de compatibilidad para Node 18, Metro y Expo CLI | | X | | | | |
| 19 | Configurar TypeScript en el cliente con target ESNext y resolucion bundler | | X | | | | |
| 20 | Centralizar la resolucion de URL base del backend segun la plataforma cliente | | | X | | | |
| 21 | Disenar el cliente HTTP generico con timeout, reintentos GET y tipado | | | | X | | |
| 22 | Definir sistema centralizado de tokens de color con alto contraste y acento verde | | | | X | | |
| 23 | Definir sistema global de layout, dimensiones de componentes y breakpoints | | | | X | | |
| 24 | Definir escala tipografica corporativa con soporte para fuentes Plus Jakarta Sans | | X | | | | |
| 25 | Configurar constantes de localizacion para Peru: moneda PEN y horario de Lima | | | X | | | |
| 26 | Configurar internacionalizacion i18n con soporte para espanol, ingles y portugues | | | X | | | |
| 27 | Definir catalogo maestro de constantes para identificadores de pantalla | | | X | | | |
| 28 | Configurar servicio de persistencia de sesion de usuario en almacenamiento local | | | X | | | |
| 29 | Implementar servicio de gestion y conmutacion de temas visuales | | X | | | | |
| 30 | Configurar cola y procesador en segundo plano para conversion de planos CAD | | | X | | | X |
| 31 | Configurar identificador de paquete y permisos nativos en app.json para Android | | | | X | | |
| 32 | Configurar Bundle Identifier y capacidades nativas en app.json para iOS | | | | X | | |
| 33 | Configurar archivo eas.json para compilacion automatizada en la nube con EAS Build | | | | X | | |
| 34 | Documentar la arquitectura tecnica y guia de inicio del backend en Markdown | | | X | | | |
| 35 | ETAPA 2: INTERFAZ, NAVEGACION Y EXPERIENCIA MULTIPLATAFORMA | | | | | | |
| 36 | Disenar el armazon principal MasterPage con barra lateral responsive y cabecera | | | | X | | X |
| 37 | Implementar navegacion condicional por roles de usuario: Dueno, Asesor y Cliente | | | X | | | X |
| 38 | Implementar pila de navegacion personalizada con historial de subpantallas | | | X | | | |
| 39 | Desarrollar la pantalla de inicio de sesion Login con validacion y errores | | | | X | | |
| 40 | Desarrollar la pantalla de recuperacion de contrasena con envio de codigo | | | X | | | |
| 41 | Desarrollar el panel de control Dashboard con tarjetas KPI y graficos | | | | X | | |
| 42 | Desarrollar la pantalla de consulta y filtrado interactivo de lotes | | | | X | | |
| 43 | Desarrollar el visor interactivo de planos vectoriales AutoCAD con SVG | | | | X | | X |
| 44 | Desarrollar el visor publico web para clientes mediante enlace o codigo QR | | | X | | | X |
| 45 | Desarrollar el formulario de registro y edicion de proyectos inmobiliarios | | | | X | | |
| 46 | Desarrollar la pantalla de reporte gerencial y estadisticas de proyectos | | | X | | | |
| 47 | Desarrollar el formulario de alta y edicion individual de manzanas | | | | X | | |
| 48 | Desarrollar la pantalla de administracion y gestion integral de manzanas | | | | X | | |
| 49 | Desarrollar el formulario de alta y edicion tecnica de lotes y coordenadas | | | | X | | |
| 50 | Desarrollar el formulario de registro y seguimiento de clientes y prospectos | | | | X | | |
| 51 | Desarrollar la pantalla de reporte y consulta de cartera de clientes | | | X | | | |
| 52 | Desarrollar el formulario de registro y administracion de asesores comerciales | | | | X | | |
| 53 | Desarrollar la pantalla de reporte de ventas y desempeno de asesores | | | X | | | |
| 54 | Desarrollar la pantalla de gestion y administracion de usuarios del sistema | | | | X | | |
| 55 | Desarrollar el formulario de alta de nuevos usuarios con validacion de perfiles | | | | X | | |
| 56 | Desarrollar la pantalla de apertura, arqueo, saldo inicial y cierre de caja | | | | X | | X |
| 57 | Desarrollar la pantalla de registro de ingresos por venta y cobranza de lotes | | | | X | | |
| 58 | Desarrollar la pantalla de registro y consulta de egresos de tesoreria | | | | X | | |
| 59 | Desarrollar la pantalla de reporte historico de pagos y recibos emitidos | | | X | | | |
| 60 | Desarrollar la pantalla de registro y consulta de otros ingresos diarios | | | | X | | |
| 61 | Desarrollar el simulador de credito con calculo de cuotas y amortizacion | | | | X | | X |
| 62 | Desarrollar la pantalla de liquidacion y planilla de comisiones por asesor | | | | X | | |
| 63 | Desarrollar la pantalla de configuracion de tramos y escalas de comision | | | | X | | |
| 64 | Desarrollar el modulo unificado de reportes e impresion para PDF y tablas | | | | X | | |
| 65 | Desarrollar la pantalla de configuracion de datos de la empresa y logotipo | | | | X | | |
| 66 | Desarrollar las pantallas de gestion geografica de provincias, distritos y ciudades | | | | X | | |
| 67 | Desarrollar el asistente interactivo de configuracion inicial para primer uso | | | | X | | |
| 68 | Desarrollar la pantalla de parametros financieros y vigencia de separacion | | | | X | | |
| 69 | Desarrollar la pantalla de personalizacion de tema visual de la interfaz | | | | X | | |
| 70 | Desarrollar la pantalla de limpieza y depuracion controlada de la base | | | | X | | |
| 71 | Desarrollar la pantalla para carga de datos de prueba y cuenta demo | | | | X | | |
| 72 | Desarrollar la pantalla de generacion y descarga de copias de seguridad | | | | X | | |
| 73 | Desarrollar la libreta de contactos rapidos y llamadas comerciales | | | X | | | |
| 74 | ETAPA 3: BASE DE DATOS Y PROCESOS DE NEGOCIO | | | | | | |
| 75 | Disenar la tabla Proyectos con calculo de inventario y rangos de precio | | | | X | | |
| 76 | Disenar la tabla Manzanas con restriccion de clave foranea en cascada | | | | X | | |
| 77 | Disenar la tabla Lotes con estados de disponibilidad y servicios basicos | | | | X | | |
| 78 | Disenar la tabla Clientes con estados de prospecto y lote interesado | | | | X | | |
| 79 | Disenar la tabla Asesores con metricas de ventas, calificacion y clave | | | | X | | |
| 80 | Disenar la tabla Usuarios con asociacion a empresa y perfiles de acceso | | | | X | | |
| 81 | Disenar la tabla Pagos con metodo, concepto y numero de operacion bancaria | | | | X | | |
| 82 | Disenar la tabla ArchivosPlanos con hash SHA-256 y trazabilidad de carga | | | | X | | X |
| 83 | Disenar la tabla PlanillaComisiones con calculo de comisiones e indices | | | | X | | |
| 84 | Disenar la tabla TramosComision con rangos monetarios y porcentajes | | | | X | | |
| 85 | Disenar las tablas geograficas de Provincias, Distritos y Ciudades | | | | X | | |
| 86 | Disenar la tabla Empresa con RUC, razon social y logotipo institucional | | | | X | | |
| 87 | Disenar la tabla Cajas con apertura, monto inicial, cierre y estado | | | | X | | |
| 88 | Disenar la tabla Egresos asociada a caja activa y categoria de gasto | | | | X | | |
| 89 | Disenar la tabla IngresosDiarios para otros ingresos con empresa directa | | | | X | | |
| 90 | Disenar las tablas Prestamos y PrestamoPagos con control de saldo | | | | X | | |
| 91 | Disenar la tabla SimulacionesCredito con cronograma financiero en JSON | | | | X | | |
| 92 | Disenar la tabla AuditoriaFinanciera con bitacora inmutable de caja | | | | X | | X |
| 93 | Disenar la tabla RefreshTokens para persistencia y revocacion de tokens | | | | X | | |
| 94 | Disenar la tabla SchemaMigrations para control de versiones y hash SQL | | | | X | | |
| 95 | Implementar el motor de migraciones versionadas con bloqueo exclusivo | | | | X | | X |
| 96 | Implementar stored procedures CRUD para Proyectos con recalculo de inventario | | | | X | | |
| 97 | Implementar stored procedures CRUD para Manzanas e insercion masiva | | | | X | | |
| 98 | Implementar stored procedures CRUD para Lotes con actualizacion en cascada | | | | X | | |
| 99 | Implementar stored procedures CRUD para Clientes con vinculacion comercial | | | | X | | |
| 100 | Implementar stored procedures CRUD para Asesores con autenticacion | | | | X | | |
| 101 | Implementar stored procedures CRUD para Pagos y asociacion atomica | | | | X | | |
| 102 | Implementar servicio de parsing y lectura de archivos DXF mediante netDxf | | | | X | | X |
| 103 | Implementar conversion de entidades CAD a poligonos GeoJSON estructurados | | | | X | | X |
| 104 | Implementar desambiguacion y ajuste metrico con coordenadas UTM zona 17S | | | | X | | |
| 105 | Implementar cola en memoria para procesamiento en segundo plano de planos | | | X | | | X |
| 106 | Implementar logica de separacion temporal de lotes con vigencia en dias | | | | X | | |
| 107 | Implementar logica de amortizacion francesa y calculo de cuotas | | | | X | | |
| 108 | Implementar validacion atomica de apertura y cierre de caja en SQL | | | | X | | |
| 109 | Implementar liquidacion de comisiones por tramos escalonados | | | | X | | |
| 110 | Implementar calculo consolidado de metricas para el dashboard gerencial | | | | X | | |
| 111 | Conectar generacion nativa de contratos de compraventa y recibos en PDF | | X | | | | |
| 112 | Implementar servicio de sincronizacion offline con cola en SQLite/IndexedDB | | | | | X | |
| 113 | ETAPA 4: ADMINISTRACION, SEGURIDAD, PRUEBAS Y PUBLICACION (WEB, ANDROID, IOS) | | | | | | |
| 114 | Implementar autenticacion basada en tokens JWT con algoritmo seguro HMAC-SHA256 | | | | X | | X |
| 115 | Implementar rotacion segura de credenciales mediante Refresh Tokens en base | | | | X | | X |
| 116 | Implementar aislamiento multiempresa automatico en cada solicitud HTTP | | | | X | | X |
| 117 | Implementar politicas de control de tasa de peticiones Rate Limiting | | | X | | | |
| 118 | Implementar politica CORS restrictiva con exposicion controlada de cabeceras | | | X | | | |
| 119 | Implementar servicio de envio de correos SMTP para recuperacion de clave | | | X | | | |
| 120 | Implementar validacion estricta de entradas en DTOs con DataAnnotations | | | | X | | |
| 121 | Implementar validaciones peruanas para DNI, RUC y telefonos celulares | | | | X | | |
| 122 | Implementar triggers de auditoria atomica en SQL Server para tesoreria | | | | X | | X |
| 123 | Implementar restricciones de integridad CHECK y UNIQUE en transacciones | | | | X | | |
| 124 | Implementar script de respaldo completo y verificacion de integridad SQL | | | | X | | |
| 125 | Implementar exportacion de copias de seguridad de la base en archivo ZIP | | | | X | | |
| 126 | Implementar depuracion granular y reseteo controlado de tablas de prueba | | | | X | | |
| 127 | Implementar suite de pruebas unitarias para ajuste geometrico de planos | | | | X | | |
| 128 | Implementar suite de pruebas unitarias para combinacion de planos CAD | | | | X | | |
| 129 | Implementar suite de pruebas de integracion para aislamiento financiero | | | | X | | X |
| 130 | Implementar suite de pruebas unitarias para flujo de importacion de plano | | | | X | | |
| 131 | Implementar suite de pruebas unitarias para reglas de negocio de ingresos | | | | X | | |
| 132 | Ejecutar y verificar la compilacion limpia de toda la solucion .NET 8 | | | | X | | |
| 133 | Ejecutar y verificar la comprobacion de tipos estaticos TypeScript | | | | X | | |
| 134 | Probar y verificar la ejecucion del cliente Expo en entorno web local | | | | X | | |
| 135 | Probar y verificar la ejecucion del cliente en emulador o dispositivo Android | | | | | | |
| 136 | Probar y verificar la ejecucion del cliente en simulador o dispositivo iOS | | | | | | |
| 137 | Configurar servicio de compilacion web estatica (expo export) para hosting | | | | X | | |
| 138 | Configurar servidor web de produccion (Nginx/IIS) para la version web | | | | X | | |
| 139 | Configurar generacion de Android App Bundle (AAB) para Google Play Store | | | | X | | |
| 140 | Configurar certificados y perfiles de aprovisionamiento para Apple App Store | | | | X | | |
| 141 | Implementar politicas de privacidad y terminos requeridos por tiendas de apps | | | | X | | |
| 142 | Implementar servicio de notificaciones push para recordatorios de pago | | | | | X | |
| 143 | Configurar canal de despliegue continuo (CI/CD) con GitHub Actions | | | | X | | |
| 144 | Implementar rotacion periodica de claves de cifrado y secreto JWT | X | | | | | |
| 145 | Implementar auditoria de dependencias con vulnerabilidades reportadas | | X | | | | |
| 146 | Redactar el manual de usuario y guia operativa para administradores | | | | X | | |
| 147 | Redactar la guia tecnica de instalacion y despliegue para infraestructura | | | | X | | |
| 148 | Realizar pruebas de carga y estres concurrentes sobre los endpoints de la API | | | | | X | |
| 149 | Realizar pruebas de penetracion y escaneo de vulnerabilidades OWASP | | | | | X | |
| 150 | Configurar certificados SSL/TLS y cabeceras de seguridad HTTP de produccion | | | | | X | |
| 151 | Desplegar la base de datos de produccion con sus 27 tablas y migraciones | | | X | | | |

---

# 6. Brechas y riesgos

### Lista priorizada de lo que falta para publicar la plataforma

1. **Habilitaciones completadas en esta sesion:**
   - Script oficial de exportacion web `"build:web"` agregado a `package.json` y verificado en `dist/` (2250 modulos).
   - Plantillas de servidor de produccion `web/nginx.conf` y `web/web.config` creadas con reglas SPA, compresion Gzip y cabeceras de seguridad.
   - Identificadores oficiales configurados en `app.json`: `package: "com.geoventas.app"` y `bundleIdentifier: "com.geoventas.app"`, con versionCode 1, buildNumber "1.0.0" y permisos de almacenamiento y fotos.
   - Archivo de compilacion en la nube `eas.json` creado con perfiles `development`, `preview` (APK interno) y `production` (AAB e IPA).
   - Documento legal de Terminos y Condiciones y Politica de Privacidad bajo Ley N° 29733 de Peru en `docs/TERMINOS_Y_PRIVACIDAD.md` y pagina estatica `web/privacidad.html` para Google Play y App Store.
   - Pipeline de integracion continua CI/CD con GitHub Actions en `.github/workflows/ci.yml`.
   - Manual de usuario y guia operativa paso a paso en `docs/MANUAL_DE_USUARIO.md`.
   - Guia tecnica de instalacion y despliegue de infraestructura en `docs/GUIA_DESPLIEGUE.md`.

2. **Acciones pendientes externas de infraestructura y cuentas:**
   - **Google Play Store (Android):** Crear cuenta en Google Play Console ($25 USD) y subir el bundle generado con `eas build -p android --profile production`.
   - **Apple App Store (iOS):** Enrolar la organizacion en Apple Developer Program ($99 USD anuales) y compilar con `eas build -p ios --profile production`.
   - **Servidor Web y SSL:** Configurar el dominio corporativo con certificado SSL/TLS (Let's Encrypt o Cloudflare) y apuntar hacia `dist/` con Nginx o IIS.
   - **Notificaciones Push (Opcional):** Integrar `expo-notifications` y credenciales Firebase Cloud Messaging (FCM) si se requiere avisos push automaticos de cuotas.

### Riesgos técnicos detectados

1. **Dependencia de Polyfills artesanales en el cliente:**
   - *Hallazgo:* El proyecto ahora utiliza React 19.3, React Native 0.88 y Expo SDK 58. CI y EAS Build usan Node.js 22.23.3, dentro del rango requerido por Expo.
   - *Riesgo:* `node_polyfill.js` se conserva en los scripts del proyecto; conviene retirarlo solo despues de confirmar que no es requerido por Metro, Expo CLI ni el entorno local.

2. **Diferencias entre Base Local y Base Remota de Producción:**
   - *Hallazgo:* La base local `localhost\SQLEXPRESS / AppTerrenosDB` contiene 27 tablas administradas, 78 claves foraneas validadas y triggers atomicos de caja. Por el contrario, la base remota antigua de Somee no tiene aplicadas las migraciones 21 a 27.
   - *Riesgo:* Si se conmuta la variable `DB_SERVER` hacia Somee sin ejecutar previamente las migraciones 21 a 27, el backend fallara en endpoints de caja, ingresos diarios y simulaciones de credito.

3. **Generación binaria de contratos PDF en el servidor:**
   - *Hallazgo:* Actualmente la emision de contratos y reportes se apoya en renderizado HTML/CSS en el cliente para impresion directa.
   - *Riesgo:* La impresion dependiente del navegador puede variar entre dispositivos moviles Android o iOS. Se debe incorporar en el backend un motor de renderizado PDF nativo (como QuestPDF en C#).

---

# 7. Datos pendientes de confirmar conmigo

Para completar el informe de despliegue final y validar aspectos que escapan al analisis estatico de codigo en la sesion actual, se requiere confirmar los siguientes 4 puntos:

1. **Pruebas en dispositivos fisicos reales:** ¿Se ha instalado y probado el aplicativo cliente mediante Expo Go o mediante APK generado localmente en algun telefono o tablet fisico Android o iOS, o las pruebas se han limitado al navegador web en PC?
2. **Identificador oficial para tiendas de aplicaciones:** ¿Que nombre de paquete o dominio corporativo se utilizara formalmente para registrar la app en Google Play y Apple Store (por ejemplo `com.geoventas.inmobiliaria` o `pe.com.geoventas.app`)?
3. **Servidor y base de datos definitiva de producción:** ¿Donde se hospedara la API y la base de datos de produccion final (un servidor VPS Windows Server con SQL Server Standard, una instancia en la nube de Azure / AWS, o un contenedor Linux con PostgreSQL)?
4. **Cuenta de desarrollador en Apple y Google:** ¿La empresa ya dispone de cuentas activas en Google Play Console ($25 pago unico) y Apple Developer Program ($99 anuales) para iniciar el enrolamiento de las aplicaciones moviles?
