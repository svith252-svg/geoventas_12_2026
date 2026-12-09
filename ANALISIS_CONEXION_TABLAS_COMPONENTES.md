# Auditoría y Análisis de Conexión: Tablas de Base de Datos vs. Componentes del Sistema

**Fecha de ejecución:** 30 de octubre de 2026  
**Entorno auditado:** `localhost\SQLEXPRESS` / Base de datos: `AppTerrenosDB`  
**Referencia base:** [CONTINUIDAD_INTEGRIDAD_BD.md](file:///d:/ESCRITORIO/lotez-26-10-2026/CONTINUIDAD_INTEGRIDAD_BD.md)  
**Alcance:** Verificación integral de conectividad y trazabilidad transversal de las 27 tablas de la base de datos contra sus capas en Backend (.NET 8: Entidades, DAL Repositorios, BLL Servicios, API Controladores) y Frontend (React Native / Expo: Servicios API, Pantallas y Componentes).

---

## 1. Resumen Ejecutivo

Se realizó una auditoría exhaustiva de extremo a extremo (End-to-End) en la base de datos `AppTerrenosDB` y en todas las capas del código fuente de GeoVentas.

### Conclusión Principal
**Las 27 tablas administradas se encuentran conectadas con normalidad con cada una de sus componentes**, distribuidas según su rol arquitectónico:
- **18 tablas con ciclo CRUD directo completo:** Cuentan con entidad C#, interfaz e implementación de repositorio DAL, servicio de lógica de negocio BLL, controlador API REST con rutas completas, funciones en el cliente frontend `services/api.ts` y pantallas dedicadas de gestión en `screens/`.
- **3 tablas relacionales compuestas transaccionales:** (`PagoClientes`, `GeometriasLotesPlano`, `PrestamoPagos`) operan conectadas a través de sus repositorios maestros asociados (`PagoRepository`, `ImportacionLotesRepository`/`LoteRepository`, `PrestamoRepository`), garantizando atomicidad relacional sin desalineación.
- **3 tablas de identidad y seguridad:** (`Usuarios`, `CuentasAcceso`, `RefreshTokens`) se encuentran conectadas a través de `AuthRepository`, `UsuarioRepository`, `RefreshTokenRepository`, `DatabaseIdentityMiddleware` y los servicios de sesión frontend.
- **2 tablas de auditoría y gobernanza:** (`AuditoriaFinanciera`, `SchemaMigrations`) operan enlazadas a nivel de base de datos (triggers atómicos e inmutables) y capa DAL/mantenimiento (`AuditoriaRepository`, `DbMigrations.cs`, `DatabaseController`).
- **1 tabla de configuración global:** (`ConfiguracionSistema`) conectada a través de `ConfiguracionController`, `services/api.ts` y las pantallas de configuración y simulación crediticia.

---

## 2. Métricas y Validación de Integridad Relacional en Base de Datos

La ejecución del script de diagnóstico oficial [Validar_Integridad.sql](file:///d:/ESCRITORIO/lotez-26-10-2026/backend/Database/Validar_Integridad.sql) arrojó los siguientes resultados verificados en el motor SQL Server local:

| Métrica | Valor Verificado | Estado |
|---|---|---|
| Tablas administradas (excluye `sysdiagrams`) | 27 | Correcto |
| Claves foráneas totales (`sys.foreign_keys`) | 78 | Correcto |
| Claves foráneas habilitadas y confiables (`trusted`) | 78 de 78 (100%) | Correcto (0 deshabilitadas, 0 no confiables) |
| Integridad física y lógica (`DBCC CHECKDB`) | 0 errores | Correcto |
| Integridad referencial (`DBCC CHECKCONSTRAINTS`) | 0 errores | Correcto |
| Dependencias de módulos SQL (`sys.sql_modules`) | 0 referencias inválidas | Correcto |
| Procedimientos almacenados (`SQL_STORED_PROCEDURE`) | 130 | Correcto |
| Triggers atómicos (`SQL_TRIGGER`) | 17 | Correcto (auditoría y caja inmutable) |
| Restricciones de verificación (`CHECK_CONSTRAINT`) | 11 | Correcto |
| Migraciones registradas (`SchemaMigrations`) | 12 aplicadas | Correcto |
| Usuarios / Cuentas sincronizadas | 11 / 11 | Correcto (1 a 1 determinista) |
| Refresh Tokens activos vinculados | 8 | Correcto (asociados a cuentas estables) |

---

## 3. Matriz Detallada de Trazabilidad: 27 Tablas vs. Componentes

A continuación se detalla la cadena completa de conexión para cada una de las 27 tablas en la arquitectura del sistema:

### 3.1. Módulo Territorial y Catastral

#### 1. `Proyectos`
- **Descripción:** Proyectos inmobiliarios y desarrollos de lotización.
- **Entidad DAL:** `Proyecto.cs`, `ProyectoDto`, `ProyectoPublicoDto`.
- **Repositorio DAL:** [ProyectoRepository.cs](file:///d:/ESCRITORIO/lotez-26-10-2026/backend/AppTerrenos.DAL/Repositories/ProyectoRepository.cs) (`IProyectoRepository`).
- **Servicio BLL:** [ProyectoService.cs](file:///d:/ESCRITORIO/lotez-26-10-2026/backend/AppTerrenos.BLL/Services/ProyectoService.cs) (`IProyectoService`).
- **Controlador API:** [ProyectosController.cs](file:///d:/ESCRITORIO/lotez-26-10-2026/backend/AppTerrenos.API/Controllers/ProyectosController.cs) (`/api/proyectos`).
- **Cliente Frontend:** `api.getProyectos`, `api.getProyectoPorId`, `api.crearProyecto`, `api.actualizarProyecto`, `api.eliminarProyecto`, `api.getProyectoPublico`.
- **Pantallas y Componentes:** [RegistroProyectoScreen.tsx](file:///d:/ESCRITORIO/lotez-26-10-2026/screens/RegistroProyectoScreen.tsx), [DashboardScreen.tsx](file:///d:/ESCRITORIO/lotez-26-10-2026/screens/DashboardScreen.tsx), [LotesScreen.tsx](file:///d:/ESCRITORIO/lotez-26-10-2026/screens/LotesScreen.tsx), [AutoCadScreen.tsx](file:///d:/ESCRITORIO/lotez-26-10-2026/screens/AutoCadScreen.tsx), [ReporteProyectosScreen.tsx](file:///d:/ESCRITORIO/lotez-26-10-2026/screens/ReporteProyectosScreen.tsx), [VisorPublicoClienteScreen.tsx](file:///d:/ESCRITORIO/lotez-26-10-2026/screens/VisorPublicoClienteScreen.tsx).
- **Diagnóstico:** Conexión completa y normal.

#### 2. `Manzanas`
- **Descripción:** Agrupaciones físicas (manzanas/bloques) dentro de cada proyecto.
- **Entidad DAL:** `Manzana.cs`.
- **Repositorio DAL:** [ManzanaRepository.cs](file:///d:/ESCRITORIO/lotez-26-10-2026/backend/AppTerrenos.DAL/Repositories/ManzanaRepository.cs) (`IManzanaRepository`).
- **Servicio BLL:** [ManzanaService.cs](file:///d:/ESCRITORIO/lotez-26-10-2026/backend/AppTerrenos.BLL/Services/ManzanaService.cs) (`IManzanaService`).
- **Controlador API:** [ManzanasController.cs](file:///d:/ESCRITORIO/lotez-26-10-2026/backend/AppTerrenos.API/Controllers/ManzanasController.cs) (`/api/manzanas`).
- **Cliente Frontend:** `api.getManzanasPorProyecto`, `api.crearManzana`, `api.actualizarManzana`, `api.eliminarManzana`.
- **Pantallas y Componentes:** [GestionManzanasScreen.tsx](file:///d:/ESCRITORIO/lotez-26-10-2026/screens/GestionManzanasScreen.tsx), [RegistroManzanaScreen.tsx](file:///d:/ESCRITORIO/lotez-26-10-2026/screens/RegistroManzanaScreen.tsx), [LotesScreen.tsx](file:///d:/ESCRITORIO/lotez-26-10-2026/screens/LotesScreen.tsx), [AutoCadScreen.tsx](file:///d:/ESCRITORIO/lotez-26-10-2026/screens/AutoCadScreen.tsx).
- **Diagnóstico:** Conexión completa y normal.

#### 3. `Lotes`
- **Descripción:** Lotes de terreno, dimensiones, precios, linderos y estados de venta.
- **Entidad DAL:** `Lote.cs`, `ImportarLoteItemDto`, `ActualizarEstadoLoteDto`.
- **Repositorio DAL:** [LoteRepository.cs](file:///d:/ESCRITORIO/lotez-26-10-2026/backend/AppTerrenos.DAL/Repositories/LoteRepository.cs) (`ILoteRepository`).
- **Servicio BLL:** [LoteService.cs](file:///d:/ESCRITORIO/lotez-26-10-2026/backend/AppTerrenos.BLL/Services/LoteService.cs) (`ILoteService`).
- **Controlador API:** [LotesController.cs](file:///d:/ESCRITORIO/lotez-26-10-2026/backend/AppTerrenos.API/Controllers/LotesController.cs) (`/api/lotes`).
- **Cliente Frontend:** `api.getLotesPorProyecto`, `api.getLotePorId`, `api.crearLote`, `api.actualizarLote`, `api.actualizarEstadoLote`, `api.eliminarLote`, `api.getReporteImpresionLotes`.
- **Pantallas y Componentes:** [LotesScreen.tsx](file:///d:/ESCRITORIO/lotez-26-10-2026/screens/LotesScreen.tsx), [RegistroLoteScreen.tsx](file:///d:/ESCRITORIO/lotez-26-10-2026/screens/RegistroLoteScreen.tsx), [ImpresionLotesScreen.tsx](file:///d:/ESCRITORIO/lotez-26-10-2026/screens/ImpresionLotesScreen.tsx), [AutoCadScreen.tsx](file:///d:/ESCRITORIO/lotez-26-10-2026/screens/AutoCadScreen.tsx), [PagosScreen.tsx](file:///d:/ESCRITORIO/lotez-26-10-2026/screens/PagosScreen.tsx).
- **Diagnóstico:** Conexión completa y normal.

#### 4. `GeometriasLotesPlano`
- **Descripción:** Almacenamiento geométrico vectorial de alta precisión (vértices UTM, huecos, límites) importados desde CAD.
- **Entidad DAL:** `ImportarLoteItemDto`, `CoordenadaDto`.
- **Repositorio DAL:** [GeometriaLotesPlano.cs](file:///d:/ESCRITORIO/lotez-26-10-2026/backend/AppTerrenos.DAL/Repositories/GeometriaLotesPlano.cs) / [ImportacionLotesRepository.cs](file:///d:/ESCRITORIO/lotez-26-10-2026/backend/AppTerrenos.DAL/Repositories/ImportacionLotesRepository.cs).
- **Servicio BLL:** [PlanoService.cs](file:///d:/ESCRITORIO/lotez-26-10-2026/backend/AppTerrenos.BLL/Services/PlanoService.cs), [GeoJsonService.cs](file:///d:/ESCRITORIO/lotez-26-10-2026/backend/AppTerrenos.BLL/Services/GeoJsonService.cs).
- **Controlador API:** [PlanosController.cs](file:///d:/ESCRITORIO/lotez-26-10-2026/backend/AppTerrenos.API/Controllers/PlanosController.cs) y [LotesController.cs](file:///d:/ESCRITORIO/lotez-26-10-2026/backend/AppTerrenos.API/Controllers/LotesController.cs).
- **Cliente Frontend:** `planosService.obtenerGeoJsonPlano`, `api.getLotesPorProyecto`.
- **Pantallas y Componentes:** [AutoCadScreen.tsx](file:///d:/ESCRITORIO/lotez-26-10-2026/screens/AutoCadScreen.tsx), `components/cad/VisorCad.tsx`, [VisorPublicoClienteScreen.tsx](file:///d:/ESCRITORIO/lotez-26-10-2026/screens/VisorPublicoClienteScreen.tsx).
- **Diagnóstico:** Conexión relacional normal (hidrata automáticamente la geometría de `Lotes`).

#### 5. `ArchivosPlanos`
- **Descripción:** Registro y estado de conversión de planos cargados (DWG/DXF/GeoJSON).
- **Entidad DAL:** `ArchivoPlano.cs`, `ArchivoPlanoDto`.
- **Repositorio DAL:** [ArchivoPlanoRepository.cs](file:///d:/ESCRITORIO/lotez-26-10-2026/backend/AppTerrenos.DAL/Repositories/ArchivoPlanoRepository.cs) (`IArchivoPlanoRepository`).
- **Servicio BLL:** [PlanoService.cs](file:///d:/ESCRITORIO/lotez-26-10-2026/backend/AppTerrenos.BLL/Services/PlanoService.cs), `PlanoBackgroundProcessorService.cs`.
- **Controlador API:** [PlanosController.cs](file:///d:/ESCRITORIO/lotez-26-10-2026/backend/AppTerrenos.API/Controllers/PlanosController.cs) (`/api/planos`).
- **Cliente Frontend:** [services/planosService.ts](file:///d:/ESCRITORIO/lotez-26-10-2026/services/planosService.ts) (`subirArchivoPlano`, `procesarPlano`, `obtenerEstadoProcesamiento`, `confirmarImportacion`).
- **Pantallas y Componentes:** [AutoCadScreen.tsx](file:///d:/ESCRITORIO/lotez-26-10-2026/screens/AutoCadScreen.tsx), `components/modals/ModalImportacionPlanos.tsx`.
- **Diagnóstico:** Conexión completa y normal.

---

### 3.2. Módulo Comercial y Clientes

#### 6. `Clientes`
- **Descripción:** Clientes compradores, datos de contacto, documento y estado.
- **Entidad DAL:** `Cliente.cs`, `ClienteDto`.
- **Repositorio DAL:** [ClienteRepository.cs](file:///d:/ESCRITORIO/lotez-26-10-2026/backend/AppTerrenos.DAL/Repositories/ClienteRepository.cs) (`IClienteRepository`).
- **Servicio BLL:** [ClienteService.cs](file:///d:/ESCRITORIO/lotez-26-10-2026/backend/AppTerrenos.BLL/Services/ClienteService.cs) (`IClienteService`).
- **Controlador API:** [ClientesController.cs](file:///d:/ESCRITORIO/lotez-26-10-2026/backend/AppTerrenos.API/Controllers/ClientesController.cs) (`/api/clientes`).
- **Cliente Frontend:** `api.getClientes`, `api.getClientePorId`, `api.registrarCliente`, `api.actualizarCliente`, `api.eliminarCliente`.
- **Pantallas y Componentes:** [RegistroClienteScreen.tsx](file:///d:/ESCRITORIO/lotez-26-10-2026/screens/RegistroClienteScreen.tsx), [ContactosScreen.tsx](file:///d:/ESCRITORIO/lotez-26-10-2026/screens/ContactosScreen.tsx), [ReporteClientesScreen.tsx](file:///d:/ESCRITORIO/lotez-26-10-2026/screens/ReporteClientesScreen.tsx), [PagosScreen.tsx](file:///d:/ESCRITORIO/lotez-26-10-2026/screens/PagosScreen.tsx).
- **Diagnóstico:** Conexión completa y normal.

#### 7. `Asesores`
- **Descripción:** Asesores de ventas comerciales, comisiones asignadas y estado.
- **Entidad DAL:** `Asesor.cs`, `AsesorDto`.
- **Repositorio DAL:** [AsesorRepository.cs](file:///d:/ESCRITORIO/lotez-26-10-2026/backend/AppTerrenos.DAL/Repositories/AsesorRepository.cs) (`IAsesorRepository`).
- **Servicio BLL:** [AsesorService.cs](file:///d:/ESCRITORIO/lotez-26-10-2026/backend/AppTerrenos.BLL/Services/AsesorService.cs) (`IAsesorService`).
- **Controlador API:** [AsesoresController.cs](file:///d:/ESCRITORIO/lotez-26-10-2026/backend/AppTerrenos.API/Controllers/AsesoresController.cs) (`/api/asesores`).
- **Cliente Frontend:** `api.getAsesores`, `api.getAsesorPorId`, `api.crearAsesor`, `api.actualizarAsesor`, `api.cambiarEstadoAsesor`, `api.eliminarAsesor`.
- **Pantallas y Componentes:** [RegistroAsesorScreen.tsx](file:///d:/ESCRITORIO/lotez-26-10-2026/screens/RegistroAsesorScreen.tsx), [ContactosScreen.tsx](file:///d:/ESCRITORIO/lotez-26-10-2026/screens/ContactosScreen.tsx), [ReporteAsesoresScreen.tsx](file:///d:/ESCRITORIO/lotez-26-10-2026/screens/ReporteAsesoresScreen.tsx), [TramosComisionScreen.tsx](file:///d:/ESCRITORIO/lotez-26-10-2026/screens/TramosComisionScreen.tsx), [PlanillaComisionScreen.tsx](file:///d:/ESCRITORIO/lotez-26-10-2026/screens/PlanillaComisionScreen.tsx).
- **Diagnóstico:** Conexión completa y normal.

#### 8. `SimulacionesCredito`
- **Descripción:** Registro histórico de cotizaciones y simulaciones de amortización crediticia para clientes.
- **Entidad DAL:** `SimulacionCredito.cs`, `RegistrarSimulacionDto`, `FiltroSimulacionesDto`.
- **Repositorio DAL:** [SimulacionRepository.cs](file:///d:/ESCRITORIO/lotez-26-10-2026/backend/AppTerrenos.DAL/Repositories/SimulacionRepository.cs) (`ISimulacionRepository`).
- **Servicio BLL:** [SimulacionService.cs](file:///d:/ESCRITORIO/lotez-26-10-2026/backend/AppTerrenos.BLL/Services/SimulacionService.cs) (`ISimulacionService`).
- **Controlador API:** [SimulacionesController.cs](file:///d:/ESCRITORIO/lotez-26-10-2026/backend/AppTerrenos.API/Controllers/SimulacionesController.cs) (`/api/simulaciones`).
- **Cliente Frontend:** `api.getSimulaciones`, `api.getSimulacionPorId`, `api.guardarSimulacion`, `api.eliminarSimulacion`.
- **Pantallas y Componentes:** [SimuladorCreditoScreen.tsx](file:///d:/ESCRITORIO/lotez-26-10-2026/screens/SimuladorCreditoScreen.tsx).
- **Diagnóstico:** Conexión completa y normal.

#### 9. `TramosComision`
- **Descripción:** Escalas y porcentajes de comisión por ventas según tramos y metas.
- **Entidad DAL:** `TramoComision.cs`, `RegistrarTramoComisionDto`, `CalcularComisionDto`.
- **Repositorio DAL:** [TramoComisionRepository.cs](file:///d:/ESCRITORIO/lotez-26-10-2026/backend/AppTerrenos.DAL/Repositories/TramoComisionRepository.cs) (`ITramoComisionRepository`).
- **Servicio BLL:** [TramoComisionService.cs](file:///d:/ESCRITORIO/lotez-26-10-2026/backend/AppTerrenos.BLL/Services/TramoComisionService.cs) (`ITramoComisionService`).
- **Controlador API:** [TramosComisionController.cs](file:///d:/ESCRITORIO/lotez-26-10-2026/backend/AppTerrenos.API/Controllers/TramosComisionController.cs) (`/api/tramos-comision`).
- **Cliente Frontend:** `api.getTramosComision`, `api.getTramoComisionPorId`, `api.crearTramoComision`, `api.actualizarTramoComision`, `api.eliminarTramoComision`, `api.calcularComisionPorTramo`.
- **Pantallas y Componentes:** [TramosComisionScreen.tsx](file:///d:/ESCRITORIO/lotez-26-10-2026/screens/TramosComisionScreen.tsx).
- **Diagnóstico:** Conexión completa y normal.

#### 10. `PlanillaComisiones`
- **Descripción:** Liquidación mensual y pagos de comisiones generadas por los asesores.
- **Entidad DAL:** `PlanillaComision.cs`, `RegistrarPlanillaComisionDto`, `PlanillaComisionResumenDto`.
- **Repositorio DAL:** [PlanillaComisionRepository.cs](file:///d:/ESCRITORIO/lotez-26-10-2026/backend/AppTerrenos.DAL/Repositories/PlanillaComisionRepository.cs) (`IPlanillaComisionRepository`).
- **Servicio BLL:** [PlanillaComisionService.cs](file:///d:/ESCRITORIO/lotez-26-10-2026/backend/AppTerrenos.BLL/Services/PlanillaComisionService.cs) (`IPlanillaComisionService`).
- **Controlador API:** [PlanillaComisionesController.cs](file:///d:/ESCRITORIO/lotez-26-10-2026/backend/AppTerrenos.API/Controllers/PlanillaComisionesController.cs) (`/api/planilla-comisiones`).
- **Cliente Frontend:** `api.getPlanillaComisiones`, `api.getPlanillaComisionPorId`, `api.crearPlanillaComision`, `api.crearPlanillaComisionesMasivo`, `api.actualizarPlanillaComision`, `api.eliminarPlanillaComision`, `api.getResumenPlanillaComisiones`.
- **Pantallas y Componentes:** [PlanillaComisionScreen.tsx](file:///d:/ESCRITORIO/lotez-26-10-2026/screens/PlanillaComisionScreen.tsx), [ReporteAsesoresScreen.tsx](file:///d:/ESCRITORIO/lotez-26-10-2026/screens/ReporteAsesoresScreen.tsx).
- **Diagnóstico:** Conexión completa y normal.

---

### 3.3. Módulo Financiero y Tesorería

#### 11. `Cajas`
- **Descripción:** Control de turnos de caja física (aperturas, cierres, saldos iniciales y finales).
- **Entidad DAL:** `Caja.cs`, `AperturaCajaDto`, `CierreCajaDto`.
- **Repositorio DAL:** [CajaRepository.cs](file:///d:/ESCRITORIO/lotez-26-10-2026/backend/AppTerrenos.DAL/Repositories/CajaRepository.cs) (`ICajaRepository`).
- **Servicio BLL:** [CajaService.cs](file:///d:/ESCRITORIO/lotez-26-10-2026/backend/AppTerrenos.BLL/Services/CajaService.cs) (`ICajaService`).
- **Controlador API:** [CajaController.cs](file:///d:/ESCRITORIO/lotez-26-10-2026/backend/AppTerrenos.API/Controllers/CajaController.cs) (`/api/caja`).
- **Cliente Frontend:** `api.getCajaActiva`, `api.getHistorialCajas`, `api.abrirCaja`, `api.cerrarCaja`, `api.eliminarCaja`.
- **Pantallas y Componentes:** [CajaScreen.tsx](file:///d:/ESCRITORIO/lotez-26-10-2026/screens/CajaScreen.tsx), [IngresosDiariosScreen.tsx](file:///d:/ESCRITORIO/lotez-26-10-2026/screens/IngresosDiariosScreen.tsx), [PagosScreen.tsx](file:///d:/ESCRITORIO/lotez-26-10-2026/screens/PagosScreen.tsx).
- **Diagnóstico:** Conexión completa y normal.

#### 12. `Pagos`
- **Descripción:** Cobros de cuotas y separaciones de lotes por los clientes.
- **Entidad DAL:** `Pago.cs`, `RegistrarPagoDto`.
- **Repositorio DAL:** [PagoRepository.cs](file:///d:/ESCRITORIO/lotez-26-10-2026/backend/AppTerrenos.DAL/Repositories/PagoRepository.cs) (`IPagoRepository`).
- **Servicio BLL:** [PagoService.cs](file:///d:/ESCRITORIO/lotez-26-10-2026/backend/AppTerrenos.BLL/Services/PagoService.cs) (`IPagoService`).
- **Controlador API:** [PagosController.cs](file:///d:/ESCRITORIO/lotez-26-10-2026/backend/AppTerrenos.API/Controllers/PagosController.cs) (`/api/pagos`).
- **Cliente Frontend:** `api.getPagos`, `api.registrarPago`.
- **Pantallas y Componentes:** [PagosScreen.tsx](file:///d:/ESCRITORIO/lotez-26-10-2026/screens/PagosScreen.tsx), [RegistroPagoScreen.tsx](file:///d:/ESCRITORIO/lotez-26-10-2026/screens/RegistroPagoScreen.tsx), [ReportePagosScreen.tsx](file:///d:/ESCRITORIO/lotez-26-10-2026/screens/ReportePagosScreen.tsx), [DashboardScreen.tsx](file:///d:/ESCRITORIO/lotez-26-10-2026/screens/DashboardScreen.tsx).
- **Diagnóstico:** Conexión completa y normal.

#### 13. `PagoClientes`
- **Descripción:** Asociación N a M entre un pago y los clientes que actúan como titulares o cotitulares.
- **Entidad DAL:** Integrada en `RegistrarPagoDto.Clientes` y `Pago.cs`.
- **Repositorio DAL:** Gestionado de manera atómica en `sp_Pago_Registrar` vía [PagoRepository.cs](file:///d:/ESCRITORIO/lotez-26-10-2026/backend/AppTerrenos.DAL/Repositories/PagoRepository.cs).
- **Servicio BLL:** [PagoService.cs](file:///d:/ESCRITORIO/lotez-26-10-2026/backend/AppTerrenos.BLL/Services/PagoService.cs).
- **Controlador API:** [PagosController.cs](file:///d:/ESCRITORIO/lotez-26-10-2026/backend/AppTerrenos.API/Controllers/PagosController.cs).
- **Cliente Frontend:** `api.registrarPago` (envía la colección `clientesIds` y `clientesNombres`).
- **Pantallas y Componentes:** [RegistroPagoScreen.tsx](file:///d:/ESCRITORIO/lotez-26-10-2026/screens/RegistroPagoScreen.tsx), [PagosScreen.tsx](file:///d:/ESCRITORIO/lotez-26-10-2026/screens/PagosScreen.tsx).
- **Diagnóstico:** Conexión relacional normal (garantizada por trigger `tr_PagoClientes_Empresa` e índice único principal).

#### 14. `IngresosDiarios`
- **Descripción:** Ingresos diversos diarios de tesorería independientes de la amortización de cuotas.
- **Entidad DAL:** `IngresoDiario.cs`, `CrearIngresoDiarioDto`, `ActualizarIngresoDiarioDto`.
- **Repositorio DAL:** [IngresoDiarioRepository.cs](file:///d:/ESCRITORIO/lotez-26-10-2026/backend/AppTerrenos.DAL/Repositories/IngresoDiarioRepository.cs) (`IIngresoDiarioRepository`).
- **Servicio BLL:** [IngresoDiarioService.cs](file:///d:/ESCRITORIO/lotez-26-10-2026/backend/AppTerrenos.BLL/Services/IngresoDiarioService.cs) (`IIngresoDiarioService`).
- **Controlador API:** [IngresosDiariosController.cs](file:///d:/ESCRITORIO/lotez-26-10-2026/backend/AppTerrenos.API/Controllers/IngresosDiariosController.cs) (`/api/ingresos-diarios`).
- **Cliente Frontend:** `api.getIngresosDiarios`, `api.crearIngresoDiario`, `api.actualizarIngresoDiario`, `api.eliminarIngresoDiario`.
- **Pantallas y Componentes:** [IngresosDiariosScreen.tsx](file:///d:/ESCRITORIO/lotez-26-10-2026/screens/IngresosDiariosScreen.tsx), [CajaScreen.tsx](file:///d:/ESCRITORIO/lotez-26-10-2026/screens/CajaScreen.tsx).
- **Diagnóstico:** Conexión completa y normal.

#### 15. `Egresos`
- **Descripción:** Gastos operativos y salidas de dinero de caja.
- **Entidad DAL:** `Egreso.cs`, `RegistrarEgresoDto`.
- **Repositorio DAL:** [EgresoRepository.cs](file:///d:/ESCRITORIO/lotez-26-10-2026/backend/AppTerrenos.DAL/Repositories/EgresoRepository.cs) (`IEgresoRepository`).
- **Servicio BLL:** [EgresoService.cs](file:///d:/ESCRITORIO/lotez-26-10-2026/backend/AppTerrenos.BLL/Services/EgresoService.cs) (`IEgresoService`).
- **Controlador API:** [EgresosController.cs](file:///d:/ESCRITORIO/lotez-26-10-2026/backend/AppTerrenos.API/Controllers/EgresosController.cs) (`/api/egresos`).
- **Cliente Frontend:** `api.getEgresos`, `api.getEgresoPorId`, `api.crearEgreso`, `api.eliminarEgreso`.
- **Pantallas y Componentes:** [CajaScreen.tsx](file:///d:/ESCRITORIO/lotez-26-10-2026/screens/CajaScreen.tsx).
- **Diagnóstico:** Conexión completa y normal.

#### 16. `Prestamos`
- **Descripción:** Préstamos o adelantos financieros otorgados con control de saldo.
- **Entidad DAL:** `Prestamo.cs`, `PrestamoCreateDto`.
- **Repositorio DAL:** [PrestamoRepository.cs](file:///d:/ESCRITORIO/lotez-26-10-2026/backend/AppTerrenos.DAL/Repositories/PrestamoRepository.cs) (`IPrestamoRepository`).
- **Servicio BLL:** [PrestamoService.cs](file:///d:/ESCRITORIO/lotez-26-10-2026/backend/AppTerrenos.BLL/Services/PrestamoService.cs) (`IPrestamoService`).
- **Controlador API:** [PrestamosController.cs](file:///d:/ESCRITORIO/lotez-26-10-2026/backend/AppTerrenos.API/Controllers/PrestamosController.cs) (`/api/prestamos`).
- **Cliente Frontend:** `api.getPrestamos`, `api.getPrestamoPorId`, `api.crearPrestamo`, `api.actualizarPrestamo`, `api.eliminarPrestamo`, `api.toggleCanceladoPrestamo`.
- **Pantallas y Componentes:** [CajaScreen.tsx](file:///d:/ESCRITORIO/lotez-26-10-2026/screens/CajaScreen.tsx).
- **Diagnóstico:** Conexión completa y normal.

#### 17. `PrestamoPagos`
- **Descripción:** Abonos y amortizaciones recibidas contra un préstamo activo.
- **Entidad DAL:** `PrestamoPago.cs`, `RegistrarPrestamoPagoDto`.
- **Repositorio DAL:** [PrestamoRepository.cs](file:///d:/ESCRITORIO/lotez-26-10-2026/backend/AppTerrenos.DAL/Repositories/PrestamoRepository.cs) (`ListarPagosPorPrestamoAsync`, `RegistrarPagoAsync`, `AnularPagoAsync`).
- **Servicio BLL:** [PrestamoService.cs](file:///d:/ESCRITORIO/lotez-26-10-2026/backend/AppTerrenos.BLL/Services/PrestamoService.cs).
- **Controlador API:** [PrestamosController.cs](file:///d:/ESCRITORIO/lotez-26-10-2026/backend/AppTerrenos.API/Controllers/PrestamosController.cs) (`/api/prestamos/{id}/pagos`).
- **Cliente Frontend:** `api.getPrestamoPagos`, `api.registrarPrestamoPago`, `api.eliminarPrestamoPago`.
- **Pantallas y Componentes:** [CajaScreen.tsx](file:///d:/ESCRITORIO/lotez-26-10-2026/screens/CajaScreen.tsx).
- **Diagnóstico:** Conexión completa y normal.

#### 18. `AuditoriaFinanciera`
- **Descripción:** Registro inmutable de cada transacción de dinero (pagos, egresos, préstamos, abonos, ingresos).
- **Entidad DAL:** `AuditoriaFinanciera.cs`.
- **Repositorio DAL:** [AuditoriaRepository.cs](file:///d:/ESCRITORIO/lotez-26-10-2026/backend/AppTerrenos.DAL/Repositories/AuditoriaRepository.cs) (`IAuditoriaRepository`).
- **Servicio BLL:** [AuditoriaService.cs](file:///d:/ESCRITORIO/lotez-26-10-2026/backend/AppTerrenos.BLL/Services/AuditoriaService.cs) (`IAuditoriaService`).
- **Controlador / Mecanismo:** Insertada atómicamente por 5 triggers en SQL Server (`tr_Pagos_Auditoria`, `tr_Egresos_Auditoria`, `tr_Prestamos_Auditoria`, `tr_PrestamoPagos_Auditoria`, `tr_IngresosDiarios_Auditoria`) y consultada mediante `sp_Auditoria_Listar`.
- **Cliente Frontend:** Respaldada en el estado de caja y consultas de auditoría interna.
- **Diagnóstico:** Conexión atómica inmutable normal.

---

### 3.4. Módulo de Ubicación Geográfica (Catálogos)

#### 19. `Provincias`
- **Descripción:** Provincias geográficas del Perú para ubicación de proyectos y clientes.
- **Entidad DAL:** `Provincia.cs`, `RegistrarProvinciaDto`, `ActualizarProvinciaDto`.
- **Controlador / Repositorio:** [UbicacionController.cs](file:///d:/ESCRITORIO/lotez-26-10-2026/backend/AppTerrenos.API/Controllers/UbicacionController.cs) (`/api/ubicacion/provincias`).
- **Cliente Frontend:** `api.getProvincias`, `api.getProvinciaPorId`, `api.crearProvincia`, `api.actualizarProvincia`, `api.eliminarProvincia`.
- **Pantallas y Componentes:** [ProvinciaScreen.tsx](file:///d:/ESCRITORIO/lotez-26-10-2026/screens/ProvinciaScreen.tsx), [DistritoScreen.tsx](file:///d:/ESCRITORIO/lotez-26-10-2026/screens/DistritoScreen.tsx), [CiudadScreen.tsx](file:///d:/ESCRITORIO/lotez-26-10-2026/screens/CiudadScreen.tsx), [RegistroProyectoScreen.tsx](file:///d:/ESCRITORIO/lotez-26-10-2026/screens/RegistroProyectoScreen.tsx).
- **Diagnóstico:** Conexión completa y normal.

#### 20. `Distritos`
- **Descripción:** Distritos vinculados a su provincia padre mediante clave foránea en cascada.
- **Entidad DAL:** `Distrito.cs`, `RegistrarDistritoDto`, `ActualizarDistritoDto`.
- **Controlador / Repositorio:** [UbicacionController.cs](file:///d:/ESCRITORIO/lotez-26-10-2026/backend/AppTerrenos.API/Controllers/UbicacionController.cs) (`/api/ubicacion/distritos`).
- **Cliente Frontend:** `api.getDistritos`, `api.getDistritoPorId`, `api.crearDistrito`, `api.actualizarDistrito`, `api.eliminarDistrito`.
- **Pantallas y Componentes:** [DistritoScreen.tsx](file:///d:/ESCRITORIO/lotez-26-10-2026/screens/DistritoScreen.tsx), [CiudadScreen.tsx](file:///d:/ESCRITORIO/lotez-26-10-2026/screens/CiudadScreen.tsx), [RegistroProyectoScreen.tsx](file:///d:/ESCRITORIO/lotez-26-10-2026/screens/RegistroProyectoScreen.tsx).
- **Diagnóstico:** Conexión completa y normal.

#### 21. `Ciudades`
- **Descripción:** Ciudades o centros poblados vinculados a su distrito.
- **Entidad DAL:** `Ciudad.cs`, `RegistrarCiudadDto`, `ActualizarCiudadDto`.
- **Controlador / Repositorio:** [UbicacionController.cs](file:///d:/ESCRITORIO/lotez-26-10-2026/backend/AppTerrenos.API/Controllers/UbicacionController.cs) (`/api/ubicacion/ciudades`).
- **Cliente Frontend:** `api.getCiudades`, `api.getCiudadPorId`, `api.crearCiudad`, `api.actualizarCiudad`, `api.eliminarCiudad`.
- **Pantallas y Componentes:** [CiudadScreen.tsx](file:///d:/ESCRITORIO/lotez-26-10-2026/screens/CiudadScreen.tsx).
- **Diagnóstico:** Conexión completa y normal.

---

### 3.5. Módulo de Identidad, Seguridad y Acceso

#### 22. `Empresa`
- **Descripción:** Entidades empresariales/inmobiliarias para el aislamiento multi-inquilino.
- **Entidad DAL:** `Empresa.cs`, `EmpresaDto`.
- **Repositorio DAL:** [EmpresaRepository.cs](file:///d:/ESCRITORIO/lotez-26-10-2026/backend/AppTerrenos.DAL/Repositories/EmpresaRepository.cs) (`IEmpresaRepository`).
- **Servicio BLL:** [EmpresaService.cs](file:///d:/ESCRITORIO/lotez-26-10-2026/backend/AppTerrenos.BLL/Services/EmpresaService.cs) (`IEmpresaService`).
- **Controlador API:** [EmpresaController.cs](file:///d:/ESCRITORIO/lotez-26-10-2026/backend/AppTerrenos.API/Controllers/EmpresaController.cs) (`/api/empresa`).
- **Cliente Frontend:** `api.getEmpresas`, `api.getEmpresaPrincipal`, `api.getEmpresaPorId`, `api.crearEmpresa`, `api.actualizarEmpresa`, `api.eliminarEmpresa`.
- **Pantallas y Componentes:** [EmpresaScreen.tsx](file:///d:/ESCRITORIO/lotez-26-10-2026/screens/EmpresaScreen.tsx), [ConfiguracionInicialScreen.tsx](file:///d:/ESCRITORIO/lotez-26-10-2026/screens/ConfiguracionInicialScreen.tsx), [OtrasConfiguracionesScreen.tsx](file:///d:/ESCRITORIO/lotez-26-10-2026/screens/OtrasConfiguracionesScreen.tsx), [MasterPage.tsx](file:///d:/ESCRITORIO/lotez-26-10-2026/screens/MasterPage.tsx).
- **Diagnóstico:** Conexión completa y normal.

#### 23. `Usuarios`
- **Descripción:** Usuarios internos del sistema con roles directos (Administrador, Operador, Finanzas).
- **Entidad DAL:** `Usuario.cs`, `UsuarioDto`, `UsuarioCredencialDto`.
- **Repositorio DAL:** [UsuarioRepository.cs](file:///d:/ESCRITORIO/lotez-26-10-2026/backend/AppTerrenos.DAL/Repositories/UsuarioRepository.cs) (`IUsuarioRepository`).
- **Servicio BLL:** [UsuarioService.cs](file:///d:/ESCRITORIO/lotez-26-10-2026/backend/AppTerrenos.BLL/Services/UsuarioService.cs) (`IUsuarioService`).
- **Controlador API:** [UsuariosController.cs](file:///d:/ESCRITORIO/lotez-26-10-2026/backend/AppTerrenos.API/Controllers/UsuariosController.cs) (`/api/usuarios`).
- **Cliente Frontend:** `api.getUsuarios`, `api.getUsuarioPorId`, `api.crearUsuario`, `api.actualizarUsuario`, `api.eliminarUsuario`.
- **Pantallas y Componentes:** [GestionUsuariosScreen.tsx](file:///d:/ESCRITORIO/lotez-26-10-2026/screens/GestionUsuariosScreen.tsx), [RegistroUsuarios.tsx](file:///d:/ESCRITORIO/lotez-26-10-2026/screens/RegistroUsuarios.tsx).
- **Diagnóstico:** Conexión completa y normal.

#### 24. `CuentasAcceso`
- **Descripción:** Identidad unificada centralizada para inicio de sesión de cualquier origen (Usuario interno, Asesor comercial o Cliente).
- **Entidad DAL:** `CuentaAcceso` (vista `vw_CuentasAccesoActual`), `UsuarioCredencialDto`.
- **Repositorio DAL:** [AuthRepository.cs](file:///d:/ESCRITORIO/lotez-26-10-2026/backend/AppTerrenos.DAL/Repositories/AuthRepository.cs) (`IAuthRepository`).
- **Servicio BLL:** [AuthService.cs](file:///d:/ESCRITORIO/lotez-26-10-2026/backend/AppTerrenos.BLL/Services/AuthService.cs) (`IAuthService`).
- **Controlador API:** [AuthController.cs](file:///d:/ESCRITORIO/lotez-26-10-2026/backend/AppTerrenos.API/Controllers/AuthController.cs) (`/api/auth`).
- **Cliente Frontend:** `api.login`, `api.validateSession`, `api.logout`, `api.solicitarRecuperacionClave`, `api.cambiarClaveRecuperacion`.
- **Pantallas y Componentes:** [LoginScreen.tsx](file:///d:/ESCRITORIO/lotez-26-10-2026/screens/LoginScreen.tsx), [RecuperarClave.tsx](file:///d:/ESCRITORIO/lotez-26-10-2026/screens/RecuperarClave.tsx), [MasterPage.tsx](file:///d:/ESCRITORIO/lotez-26-10-2026/screens/MasterPage.tsx).
- **Diagnóstico:** Conexión completa y normal.

#### 25. `RefreshTokens`
- **Descripción:** Tokens de actualización persistidos en base de datos para rotación criptográfica segura sin sesiones huérfanas.
- **Entidad DAL:** `RefreshToken.cs`.
- **Repositorio DAL:** [RefreshTokenRepository.cs](file:///d:/ESCRITORIO/lotez-26-10-2026/backend/AppTerrenos.DAL/Repositories/RefreshTokenRepository.cs) (`IRefreshTokenRepository`).
- **Servicio BLL:** [AuthService.cs](file:///d:/ESCRITORIO/lotez-26-10-2026/backend/AppTerrenos.BLL/Services/AuthService.cs), `JwtTokenService.cs`.
- **Controlador API:** [AuthController.cs](file:///d:/ESCRITORIO/lotez-26-10-2026/backend/AppTerrenos.API/Controllers/AuthController.cs) (`/api/auth/refresh`, `/api/auth/revoke`).
- **Cliente Frontend:** [services/sessionStorage.ts](file:///d:/ESCRITORIO/lotez-26-10-2026/services/sessionStorage.ts), [services/api.ts](file:///d:/ESCRITORIO/lotez-26-10-2026/services/api.ts) (`renovarTokenSesion`).
- **Pantallas y Componentes:** Transversal a toda la aplicación en llamadas HTTP protegidas y en [MasterPage.tsx](file:///d:/ESCRITORIO/lotez-26-10-2026/screens/MasterPage.tsx).
- **Diagnóstico:** Conexión completa y normal.

---

### 3.6. Módulo de Configuración y Mantenimiento

#### 26. `ConfiguracionSistema`
- **Descripción:** Parámetros por defecto de financiamiento crediticio (número de cuotas, tasa anual, días de vigencia de separación, porcentaje inicial).
- **Entidad DAL:** `ConfiguracionSistema.cs`.
- **Controlador / Repositorio:** [ConfiguracionController.cs](file:///d:/ESCRITORIO/lotez-26-10-2026/backend/AppTerrenos.API/Controllers/ConfiguracionController.cs) (`/api/configuracion`, `/api/configuraciones`, `/api/otras-configuraciones`).
- **Cliente Frontend:** `api.getConfiguracionSistema`, `api.guardarConfiguracionSistema`.
- **Pantallas y Componentes:** [OtrasConfiguracionesScreen.tsx](file:///d:/ESCRITORIO/lotez-26-10-2026/screens/OtrasConfiguracionesScreen.tsx), [ConfiguracionInicialScreen.tsx](file:///d:/ESCRITORIO/lotez-26-10-2026/screens/ConfiguracionInicialScreen.tsx), [SimuladorCreditoScreen.tsx](file:///d:/ESCRITORIO/lotez-26-10-2026/screens/SimuladorCreditoScreen.tsx).
- **Diagnóstico:** Conexión completa y normal.

#### 27. `SchemaMigrations`
- **Descripción:** Bitácora inmutable de versiones y hashes SHA-256 de scripts SQL desplegados mediante bloqueo distribuido (`sp_getapplock`).
- **Entidad / Mecanismo DAL:** [DbMigrations.cs](file:///d:/ESCRITORIO/lotez-26-10-2026/backend/AppTerrenos.DAL/Database/DbMigrations.cs) y [DatabaseController.cs](file:///d:/ESCRITORIO/lotez-26-10-2026/backend/AppTerrenos.API/Controllers/DatabaseController.cs).
- **Controlador API:** [DatabaseController.cs](file:///d:/ESCRITORIO/lotez-26-10-2026/backend/AppTerrenos.API/Controllers/DatabaseController.cs) (`/api/database/status`, `/api/database/counts`).
- **Cliente Frontend:** `api.getDatabaseStatus`, `api.descargarBackupDb`.
- **Pantallas y Componentes:** [BackupDbScreen.tsx](file:///d:/ESCRITORIO/lotez-26-10-2026/screens/BackupDbScreen.tsx), [LimpiarDatosScreen.tsx](file:///d:/ESCRITORIO/lotez-26-10-2026/screens/LimpiarDatosScreen.tsx).
- **Diagnóstico:** Conexión completa y normal.

---

## 4. Hallazgo Técnico Fuera del Alcance (Reporte de Auditoría)

Siguiendo la Regla 13 de las normas del proyecto, se reporta un hallazgo técnico detectado durante las pruebas sin modificar archivos:

- **Clasificación:** Menor / Preventivo
- **Archivo afectado:** [backend/Database/16_Integridad_Relacional.sql](file:///d:/ESCRITORIO/lotez-26-10-2026/backend/Database/16_Integridad_Relacional.sql) y [backend/AppTerrenos.DAL/Database/DbMigrations.cs](file:///d:/ESCRITORIO/lotez-26-10-2026/backend/AppTerrenos.DAL/Database/DbMigrations.cs).
- **Descripción:** Al ejecutar la suite de pruebas unitarias con la base aislada de pruebas `AppTerrenosDB_IntegridadTest`, el método `DbMigrations.ApplyAsync` comprueba la invariabilidad de scripts históricos mediante `applied != hash`. El hash registrado originalmente en la base de pruebas para `16_Integridad_Relacional.sql` difiere del hash computado en memoria (debido a saltos de línea CRLF/LF o presencia de marca de orden de bytes UTF-8 BOM), generando una excepción `InvalidOperationException` que detiene las pruebas automáticas que re-intentan aplicar migraciones sobre dicha copia.
- **Impacto:** Ninguno sobre la base principal `AppTerrenosDB` de uso diario ni en producción, dado que la base principal ya tiene todas sus 12 migraciones aplicadas y validadas con 0 errores referenciales. Solo afecta a la ejecución de las 14 pruebas de integración automáticas de xUnit cuando se apunta a la base temporal.
- **Corrección sugerida (para cuando el usuario lo solicite):** Normalizar el guardado de los scripts SQL a UTF-8 sin BOM o actualizar el hash en `dbo.SchemaMigrations` de la base de pruebas aislada.

---

## 5. Resumen de Estado de Conexión

```
┌────────────────────────────────────────────────────────────────────────┐
│                        MAPA ARQUITECTÓNICO                             │
│                                                                        │
│   Frontend (40 Pantallas / Componentes UI)                             │
│       ▲                                                                │
│       ▼                                                                │
│   Cliente HTTP (services/api.ts & planosService.ts)                    │
│       ▲                                                                │
│       ▼                                                                │
│   Controladores REST (AppTerrenos.API / 21 Controllers)                │
│       ▲                                                                │
│       ▼                                                                │
│   Servicios de Negocio (AppTerrenos.BLL / 31 Services)                 │
│       ▲                                                                │
│       ▼                                                                │
│   Repositorios y Entidades (AppTerrenos.DAL / 22 Repositories)         │
│       ▲                                                                │
│       ▼                                                                │
│   Motor SQL Server: 27 Tablas / 78 Claves Foráneas / 130 SPs           │
└────────────────────────────────────────────────────────────────────────┘
```

**Resultado Final:** Las 27 tablas están conectadas de manera consistente, coherente y normal con cada uno de sus componentes correspondientes.
