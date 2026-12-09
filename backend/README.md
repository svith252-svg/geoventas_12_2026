# AppTerrenos - Solución Backend en .NET 8 con Microsoft Application Blocks (SqlHelper)

Esta solución provee una arquitectura empresarial en capas (N-Tier Architecture) con **ASP.NET Core Web API**, **Capa de Negocio (BLL)**, **Capa de Acceso a Datos (DAL)** utilizando el patrón oficial de **Microsoft Application Blocks (`SqlHelper`)**, y **Capa de Entidades**.

---

## 🏛 Arquitectura de la Solución

```
backend/
├── AppTerrenos.sln                     # Solución principal (.sln y .slnx)
│
├── AppTerrenos.Entities/               # Capa de Entidades y Modelos de Dominio
│   ├── Proyecto.cs
│   ├── Manzana.cs
│   ├── Lote.cs
│   ├── Cliente.cs
│   ├── Asesor.cs
│   ├── Pago.cs
│   ├── Common/
│   │   └── ApiResponse.cs              # Envoltorio estándar { success, message, data, errors }
│   └── DTOs/
│       └── Dtos.cs                     # DTOs de entrada y actualización
│
├── AppTerrenos.DAL/                    # Capa de Datos (Data Access Layer)
│   ├── ApplicationBlocks/
│   │   ├── SqlHelper.cs                # Implementación de Microsoft Application Blocks Data
│   │   └── SqlHelperParameterCache.cs  # Cache de parámetros de Stored Procedures
│   ├── Interfaces/
│   │   ├── IProyectoRepository.cs
│   │   ├── ILoteRepository.cs
│   │   ├── IClienteRepository.cs
│   │   └── IPagoRepository.cs
│   └── Repositories/
│       ├── ProyectoRepository.cs       # Ejecuta SPs mediante SqlHelper
│       ├── LoteRepository.cs
│       ├── ClienteRepository.cs
│       └── PagoRepository.cs
│
├── AppTerrenos.BLL/                    # Capa de Lógica de Negocio (Business Logic Layer)
│   ├── Interfaces/
│   │   ├── IProyectoService.cs
│   │   ├── ILoteService.cs
│   │   ├── IClienteService.cs
│   │   └── IPagoService.cs
│   └── Services/
│       ├── ProyectoService.cs          # Validaciones comerciales, reglas de lotes
│       ├── LoteService.cs              # Control de estados: Disponible, Reservado, Vendido
│       ├── ClienteService.cs
│       └── PagoService.cs              # Registro de pagos y actualización en cascada
│
├── AppTerrenos.API/                    # Capa de Presentación (ASP.NET Core Web API)
│   ├── Controllers/
│   │   ├── ProyectosController.cs      # Endpoints para proyectos inmobiliarios
│   │   ├── LotesController.cs          # Endpoints para consulta de lotes y cambio de estado
│   │   ├── ClientesController.cs       # Endpoints para prospectos y clientes
│   │   └── PagosController.cs          # Endpoints para registro de pagos
│   ├── Program.cs                      # Inyección de dependencias, CORS, Swagger
│   └── appsettings.json                # Cadena de conexión SQL Server
│
└── Database/
    └── AppTerrenos_Schema_SP.sql       # Script DDL + Stored Procedures + Datos Iniciales
```

---

## ⚡ Patrón Microsoft Application Blocks (`SqlHelper`)

El componente `SqlHelper` implementa la especificación clásica de Microsoft Data Access Application Block modernizada para **.NET 8** y **`Microsoft.Data.SqlClient`**:

- **`ExecuteReader / ExecuteReaderAsync`**:
  Ejecución optimizada con `CommandBehavior.CloseConnection` para streaming eficiente de registros:
  ```csharp
  using var reader = await SqlHelper.ExecuteReaderAsync(
      connectionString, 
      CommandType.StoredProcedure, 
      "dbo.sp_Proyecto_Listar"
  );
  ```
- **`ExecuteNonQuery / ExecuteNonQueryAsync`**:
  Ejecución de inserts, updates y deletes:
  ```csharp
  int filas = await SqlHelper.ExecuteNonQueryAsync(
      connectionString, 
      CommandType.StoredProcedure, 
      "dbo.sp_Lote_ActualizarEstado", 
      parameters
  );
  ```
- **`ExecuteDataset / ExecuteDataTable / ExecuteDataTableAsync`**:
  Llenado desconectado de DataSets y DataTables.
- **`ExecuteScalar / ExecuteScalarAsync`**:
  Obtención de valores atómicos (ej. contadores, identidades generadas).
- **`SqlHelperParameterCache`**:
  Almacenamiento en memoria sincronizado de metadatos de parámetros para evitar llamadas repetitivas a `DeriveParameters`.

---

## 🚀 Puesta en Marcha

### 1. Crear la Base de Datos
Abre SQL Server Management Studio (SSMS), Azure Data Studio o sqlcmd y ejecuta el script:
```sql
Database/AppTerrenos_Schema_SP.sql
```
Este script creará la base de datos `AppTerrenosDB`, todas las tablas con sus restricciones de integridad, índices, los Stored Procedures y los datos iniciales idénticos a los del mockup.

### 2. Configurar la Cadena de Conexión
En `AppTerrenos.API/appsettings.json`, ajusta la cadena según tu servidor:
```json
"ConnectionStrings": {
  "DefaultConnection": "Server=TU_SERVIDOR_SQL;Database=AppTerrenosDB;Trusted_Connection=True;TrustServerCertificate=True;MultipleActiveResultSets=true;"
}
```

### 3. Compilar y Ejecutar la API
Desde la terminal en `d:\AppTerrenos\backend`:
```bash
# Restaurar y compilar
dotnet build AppTerrenos.sln

# Ejecutar el proyecto API
dotnet run --project AppTerrenos.API
```

### 4. Probar en Swagger
Abre tu navegador en la URL mostrada en consola (generalmente `https://localhost:7000` o `http://localhost:5000`). Swagger se desplegará en la raíz con la documentación interactiva de todos los endpoints.
