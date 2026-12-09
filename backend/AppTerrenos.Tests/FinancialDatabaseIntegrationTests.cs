using System.Data;
using AppTerrenos.DAL.Database;
using Microsoft.Data.SqlClient;
using Xunit;

namespace AppTerrenos.Tests;

public sealed class SqlIntegrationFactAttribute : FactAttribute
{
    public SqlIntegrationFactAttribute()
    {
        if (string.IsNullOrWhiteSpace(Environment.GetEnvironmentVariable("GEOVENTAS_SQL_TEST_CONNECTION")))
            Skip = "Requiere GEOVENTAS_SQL_TEST_CONNECTION para pruebas reales con rollback.";
    }
}

[CollectionDefinition("SqlIntegration", DisableParallelization = true)]
public sealed class SqlIntegrationCollection { }

[Collection("SqlIntegration")]
public class FinancialDatabaseIntegrationTests
{
    private static readonly Lazy<Task> Migrations = new(() => DbMigrations.ApplyAsync(ConnectionString));
    private static string ConnectionString => Environment.GetEnvironmentVariable("GEOVENTAS_SQL_TEST_CONNECTION")!;

    [SqlIntegrationFact]
    public async Task Migraciones_SonIdempotentes()
    {
        await Migrations.Value;
        await DbMigrations.ApplyAsync(ConnectionString);
        await using var connection = new SqlConnection(ConnectionString);
        await connection.OpenAsync();
        await using var command = new SqlCommand("SELECT COUNT(*) FROM dbo.SchemaMigrations", connection);
        Assert.Equal(DbMigrations.Scripts.Length, Convert.ToInt32(await command.ExecuteScalarAsync()));
    }

    [SqlIntegrationFact]
    public async Task Proveedor_LimpiaLaIdentidadAlReutilizarLaConexion()
    {
        await using var connection = new SqlConnection(ConnectionString);
        await connection.OpenAsync();
        var previous = AppTerrenos.DAL.ApplicationBlocks.DatabaseRequestContext.Current;
        var provider = new AppTerrenos.DAL.Providers.SqlServerProvider(ConnectionString);
        try
        {
            AppTerrenos.DAL.ApplicationBlocks.DatabaseRequestContext.Current = new(123, 456, "Integracion", "Administrador", "127.0.0.1");
            await using var first = connection.CreateCommand();
            provider.PrepareCommand(first, connection, null, CommandType.Text, "SELECT SESSION_CONTEXT(N'EmpresaId')", null);
            Assert.Equal(123, Convert.ToInt32(await first.ExecuteScalarAsync()));
            AppTerrenos.DAL.ApplicationBlocks.DatabaseRequestContext.Current = null;
            await using var second = connection.CreateCommand();
            provider.PrepareCommand(second, connection, null, CommandType.Text, "SELECT SESSION_CONTEXT(N'EmpresaId')", null);
            Assert.Equal(DBNull.Value, await second.ExecuteScalarAsync());
        }
        finally { AppTerrenos.DAL.ApplicationBlocks.DatabaseRequestContext.Current = previous; }
    }

    [SqlIntegrationFact]
    public async Task Ingresos_SeAislanPorEmpresa_EnDetalleListadoTotalesYAnulacion()
    {
        await using var db = await Fixture.Open();
        await db.Context(false);
        var ingresoA = await db.Ingreso(100m);
        await db.Context(true);
        await db.Ingreso(900m);
        Assert.Null(await db.Scalar("EXEC dbo.sp_IngresoDiario_ObtenerPorId @Id=@Id,@EmpresaId=@Empresa", ("@Id", ingresoA), ("@Empresa", db.EmpresaB)));
        Assert.Equal(0, await db.NonQuery("EXEC dbo.sp_IngresoDiario_EliminarLogico @Id=@Id,@EmpresaId=@Empresa,@FechaEliminacion=@Fecha,@UsuarioEliminacion=N'Prueba'", ("@Id", ingresoA), ("@Empresa", db.EmpresaB), ("@Fecha", DateTime.UtcNow)));
        await using var command = db.Command("EXEC dbo.sp_IngresoDiario_ListarFiltrado @EmpresaId=@Empresa", ("@Empresa", db.EmpresaB));
        await using var reader = await command.ExecuteReaderAsync();
        Assert.True(await reader.ReadAsync());
        Assert.Equal(1, Convert.ToInt32(reader[0]));
        Assert.Equal(900m, Convert.ToDecimal(reader[1]));
        Assert.True(await reader.NextResultAsync());
        Assert.True(await reader.ReadAsync());
        Assert.Equal(db.EmpresaB, Convert.ToInt32(reader["EmpresaId"]));
        Assert.False(await reader.ReadAsync());
    }

    [SqlIntegrationFact]
    public async Task Caja_CalculaIngresosEgresosPrestamosYAbonos_SinDependerDelCliente()
    {
        await using var db = await Fixture.Open();
        await db.Context(false);
        await db.Ingreso(100m); // Sin proyecto ni cliente: debe contar igualmente.
        await db.Scalar("EXEC dbo.sp_Egreso_Insertar @Fecha=@Fecha,@Monto=10,@Descripcion=N'Prueba',@TipoPago=N'Efectivo',@NombreReceptor=N'Prueba',@UsuarioEmail=@Email,@Rol=N'Administrador',@EmpresaId=@Empresa", ("@Fecha", DateTime.UtcNow), ("@Email", db.EmailA), ("@Empresa", db.EmpresaA));
        var prestamo = Convert.ToInt32(await db.Scalar("EXEC dbo.sp_Prestamo_Insertar @Fecha=@Fecha,@Concepto=N'Prueba',@Monto=50,@EsEfectivo=1,@EsTransferencia=0,@EsCheque=0,@UsuarioEmail=@Email,@Rol=N'Administrador',@EmpresaId=@Empresa", ("@Fecha", DateTime.UtcNow), ("@Email", db.EmailA), ("@Empresa", db.EmpresaA)));
        await db.Scalar("EXEC dbo.sp_PrestamoPago_Insertar @PrestamoId=@Id,@Fecha=@Fecha,@Monto=20,@MetodoPago=N'Efectivo',@EmpresaId=@Empresa", ("@Id", prestamo), ("@Fecha", DateTime.UtcNow), ("@Empresa", db.EmpresaA));
        Assert.Equal(120m, Convert.ToDecimal(await db.Scalar("SELECT EntradasContado FROM dbo.fn_Caja_MovimientosDirectos(@Caja,@Empresa)", ("@Caja", db.CajaA), ("@Empresa", db.EmpresaA))));
        Assert.Equal(60m, Convert.ToDecimal(await db.Scalar("SELECT SalidasContado FROM dbo.fn_Caja_MovimientosDirectos(@Caja,@Empresa)", ("@Caja", db.CajaA), ("@Empresa", db.EmpresaA))));
        Assert.Equal(5, Convert.ToInt32(await db.Scalar("SELECT COUNT(*) FROM dbo.AuditoriaFinanciera WHERE EmpresaId=@Empresa", ("@Empresa", db.EmpresaA))));
    }

    [SqlIntegrationFact]
    public async Task Pago_RegistraTodosLosClientesYAuditoria_EnUnaOperacion()
    {
        await using var db = await Fixture.Open();
        await db.Context(false);
        var suffix = Guid.NewGuid().ToString("N")[..12];
        var cliente1 = "c1" + suffix;
        var cliente2 = "c2" + suffix;
        foreach (var cliente in new[] { cliente1, cliente2 })
            await db.NonQuery("EXEC dbo.sp_Cliente_Insertar @Id=@Id,@Nombre=N'Integracion'", ("@Id", cliente));
        var pago = "p" + suffix;
        Assert.Equal(1, Convert.ToInt32(await db.Scalar("EXEC dbo.sp_Pago_Registrar @EmpresaId=@Empresa,@Id=@Id,@ClienteId=@Cliente,@ClientesIds=@Clientes,@NumeroLote=N'1',@Monto=30,@FechaPago=@Fecha,@MetodoPago=N'Efectivo',@Concepto=N'Prueba'", ("@Empresa", db.EmpresaA), ("@Id", pago), ("@Cliente", cliente1), ("@Clientes", cliente1 + "," + cliente2), ("@Fecha", DateTime.UtcNow))));
        Assert.Equal(2, Convert.ToInt32(await db.Scalar("SELECT COUNT(*) FROM dbo.PagoClientes WHERE PagoId=@Id", ("@Id", pago))));
        Assert.Equal(1, Convert.ToInt32(await db.Scalar("SELECT COUNT(*) FROM dbo.AuditoriaFinanciera WHERE Entidad=N'Pago' AND EntidadId=@Id", ("@Id", pago))));
        Assert.Equal(30m, Convert.ToDecimal(await db.Scalar("SELECT EntradasContado FROM dbo.fn_Caja_MovimientosDirectos(@Caja,@Empresa)", ("@Caja", db.CajaA), ("@Empresa", db.EmpresaA))));
    }

    [SqlIntegrationFact]
    public async Task ClaveCompuesta_RechazaCajaDeOtraEmpresa()
    {
        await using var db = await Fixture.Open();
        await db.Context(false);
        var error = await Assert.ThrowsAsync<SqlException>(() => db.NonQuery("INSERT dbo.IngresosDiarios(EmpresaId,CajaId,Fecha,Descripcion,Monto,MetodoPago,UsuarioRegistro) VALUES(@Empresa,@Caja,SYSUTCDATETIME(),N'Prueba',1,N'Efectivo',N'Prueba')", ("@Empresa", db.EmpresaA), ("@Caja", db.CajaB)));
        Assert.Equal(547, error.Number);
    }

    [SqlIntegrationFact]
    public async Task CajaCerrada_RechazaNuevosMovimientos()
    {
        await using var db = await Fixture.Open();
        await db.Context(false);
        await db.Ingreso(100m);
        Assert.Equal(1, Convert.ToInt32(await db.Scalar("EXEC dbo.sp_Caja_Cerrar @Id=@Id,@EmpresaId=@Empresa,@FechaCierre=@Fecha,@UsuarioCierre=@Usuario,@EntradasContado=999,@SalidasContado=999,@EntradasResto=999,@SalidasResto=999,@SaldoCierre=999,@Arqueo=100,@Descuadre=999,@Balance=999,@Rol=N'Administrador'", ("@Id", db.CajaA), ("@Empresa", db.EmpresaA), ("@Fecha", DateTime.UtcNow), ("@Usuario", db.EmailA))));
        Assert.Equal(100m, Convert.ToDecimal(await db.Scalar("SELECT SaldoCierre FROM dbo.Cajas WHERE Id=@Id", ("@Id", db.CajaA))));
        var error = await Assert.ThrowsAsync<SqlException>(() => db.NonQuery("INSERT dbo.IngresosDiarios(EmpresaId,CajaId,Fecha,Descripcion,Monto,MetodoPago,UsuarioRegistro) VALUES(@Empresa,@Caja,SYSUTCDATETIME(),N'Prueba',1,N'Efectivo',N'Prueba')", ("@Empresa", db.EmpresaA), ("@Caja", db.CajaA)));
        Assert.Equal(51112, error.Number);
    }

    [SqlIntegrationFact]
    public async Task Auditoria_NoSePuedeBorrar()
    {
        await using var db = await Fixture.Open();
        await db.Context(false);
        var error = await Assert.ThrowsAsync<SqlException>(() => db.NonQuery("DELETE dbo.AuditoriaFinanciera WHERE EmpresaId=@Empresa", ("@Empresa", db.EmpresaA)));
        Assert.Equal(51116, error.Number);
    }

    [SqlIntegrationFact]
    public async Task FalloDeAuditoria_RevierteElMovimiento()
    {
        await using var db = await Fixture.Open();
        await db.Context(false);
        await db.NonQuery("CREATE OR ALTER TRIGGER dbo.tr_Integration_AuditFailure ON dbo.AuditoriaFinanciera AFTER INSERT AS BEGIN THROW 51150, 'Fallo de auditoria simulado', 1; END;");
        var error = await Assert.ThrowsAsync<SqlException>(() => db.Ingreso(100m));
        Assert.Equal(51150, error.Number);
        await db.Rollback();
        await using var check = new SqlConnection(ConnectionString);
        await check.OpenAsync();
        await using var command = new SqlCommand("SELECT COUNT(*) FROM dbo.IngresosDiarios WHERE EmpresaId=@Empresa", check);
        command.Parameters.AddWithValue("@Empresa", db.EmpresaA);
        Assert.Equal(0, Convert.ToInt32(await command.ExecuteScalarAsync()));
    }

    [SqlIntegrationFact]
    public async Task IngresoDuplicado_SeRechazaEnSql()
    {
        await using var db = await Fixture.Open();
        await db.Context(false);
        const string sql = "EXEC dbo.sp_IngresoDiario_Insertar @EmpresaId=@Empresa,@Fecha=@Fecha,@Descripcion=N'Duplicado',@Monto=100,@MetodoPago=N'Efectivo',@UsuarioRegistro=N'Integracion',@FechaCreacion=@Fecha,@NumeroOperacion=N'OP-UNICA'";
        await db.Scalar(sql, ("@Empresa", db.EmpresaA), ("@Fecha", DateTime.UtcNow));
        var error = await Assert.ThrowsAsync<SqlException>(() => db.Scalar(sql, ("@Empresa", db.EmpresaA), ("@Fecha", DateTime.UtcNow)));
        Assert.Contains(error.Number, new[] { 2601, 2627 });
    }

    [SqlIntegrationFact]
    public async Task Abono_NoPuedeSuperarElSaldoDelPrestamo()
    {
        await using var db = await Fixture.Open();
        await db.Context(false);
        var prestamo = Convert.ToInt32(await db.Scalar("EXEC dbo.sp_Prestamo_Insertar @Fecha=@Fecha,@Concepto=N'Prueba',@Monto=50,@EsEfectivo=1,@EsTransferencia=0,@EsCheque=0,@UsuarioEmail=@Email,@Rol=N'Administrador',@EmpresaId=@Empresa", ("@Fecha", DateTime.UtcNow), ("@Email", db.EmailA), ("@Empresa", db.EmpresaA)));
        var error = await Assert.ThrowsAsync<SqlException>(() => db.Scalar("EXEC dbo.sp_PrestamoPago_Insertar @PrestamoId=@Id,@Fecha=@Fecha,@Monto=60,@MetodoPago=N'Efectivo',@EmpresaId=@Empresa", ("@Id", prestamo), ("@Fecha", DateTime.UtcNow), ("@Empresa", db.EmpresaA)));
        Assert.Equal(51122, error.Number);
    }

    [SqlIntegrationFact]
    public async Task Proyecto_CRUD_AceptaLosCamposQueEnviaElBackend()
    {
        await using var db = await Fixture.Open();
        await db.Context(false);
        var id = "pr" + Guid.NewGuid().ToString("N")[..12];
        await db.NonQuery("EXEC dbo.sp_Proyecto_Insertar @Id=@Id,@Titulo=N'Integracion',@Ubicacion=N'Lima',@Descripcion=NULL,@TotalLotes=0,@RangoPrecio=NULL,@ImagenUrl=NULL,@AreaTotal=NULL,@ProvinciaId=NULL,@DistritoId=NULL,@CiudadId=NULL,@Provincia=NULL,@Distrito=NULL,@Ciudad=NULL,@PartidaRegistral=N'PR-1',@Perimetro=N'100'", ("@Id", id));
        Assert.Equal("PR-1", await db.Scalar("SELECT PartidaRegistral FROM dbo.Proyectos WHERE Id=@Id", ("@Id", id)));
        await db.Context(true);
        Assert.Null(await db.Scalar("EXEC dbo.sp_Proyecto_ObtenerPorId @Id=@Id", ("@Id", id)));
    }

    [SqlIntegrationFact]
    public async Task Simulacion_SeGuardaConsultaYAnula_SoloEnSuEmpresa()
    {
        await using var db = await Fixture.Open();
        await db.Context(false);
        var suffix = Guid.NewGuid().ToString("N")[..12];
        var proyecto = "pr" + suffix;
        var asesor = "as" + suffix;
        var manzana = "mz" + suffix;
        var lote = "lo" + suffix;
        await db.NonQuery("INSERT dbo.Proyectos(Id,Titulo,Ubicacion,EmpresaId) VALUES(@Id,N'QA simulador',N'Lima',@Empresa)", ("@Id", proyecto), ("@Empresa", db.EmpresaA));
        await db.NonQuery("INSERT dbo.Asesores(Id,Nombre,EmpresaId) VALUES(@Id,N'QA simulador',@Empresa)", ("@Id", asesor), ("@Empresa", db.EmpresaA));
        await db.NonQuery("INSERT dbo.Manzanas(Id,ProyectoId,Nombre) VALUES(@Id,@Proyecto,N'QA')", ("@Id", manzana), ("@Proyecto", proyecto));
        await db.NonQuery("INSERT dbo.Lotes(Id,ProyectoId,ManzanaId,Numero,Area,Precio) VALUES(@Id,@Proyecto,@Manzana,N'1',100,1000)", ("@Id", lote), ("@Proyecto", proyecto), ("@Manzana", manzana));

        var id = Convert.ToInt32(await db.Scalar(
            "EXEC dbo.sp_Simulacion_Guardar @ProyectoId=@Proyecto,@ProyectoTitulo=N'QA simulador',@AsesorId=@Asesor,@AsesorNombre=N'QA simulador',@LoteId=@Lote,@PrecioLote=1000,@CuotaInicial=100,@SaldoFinanciar=900,@TasaInteresAnual=0,@NumeroMeses=12,@FrecuenciaPago=N'mensual',@CuotaPeriodica=75,@TotalCuotas=12,@TotalIntereses=0,@TotalAmortizacion=900,@TotalPagar=900,@CronogramaJson=N'[]'",
            ("@Proyecto", proyecto), ("@Asesor", asesor), ("@Lote", lote)));
        Assert.True(id > 0);
        Assert.Equal(id, Convert.ToInt32(await db.Scalar("EXEC dbo.sp_Simulacion_ObtenerPorId @Id=@Id", ("@Id", id))));
        Assert.Equal(1, Convert.ToInt32(await db.Scalar(
            "SELECT COUNT(*) FROM dbo.SimulacionesCredito WHERE Id=@Id AND ProyectoId=@Proyecto AND AsesorId=@Asesor AND LoteId=@Lote",
            ("@Id", id), ("@Proyecto", proyecto), ("@Asesor", asesor), ("@Lote", lote))));
        await db.Context(true);
        Assert.Null(await db.Scalar("EXEC dbo.sp_Simulacion_ObtenerPorId @Id=@Id", ("@Id", id)));
        Assert.Equal(0, await db.NonQuery("EXEC dbo.sp_Simulacion_Eliminar @Id=@Id", ("@Id", id)));
        await db.Context(false);
        Assert.Equal(1, await db.NonQuery("EXEC dbo.sp_Simulacion_Eliminar @Id=@Id", ("@Id", id)));
        Assert.Null(await db.Scalar("EXEC dbo.sp_Simulacion_ObtenerPorId @Id=@Id", ("@Id", id)));
    }

    [SqlIntegrationFact]
    public async Task Contratos_UsuariosYLotes_AceptanLosParametrosDelBackend()
    {
        await using var db = await Fixture.Open();
        await db.Context(false);
        var suffix = Guid.NewGuid().ToString("N")[..12];
        var email = suffix + "@integration.invalid";
        var usuario = Convert.ToInt32(await db.Scalar("EXEC dbo.sp_Usuario_Insertar @Correo=@Email,@Nombres=N'Prueba',@Apellidos=N'Contrato',@Clave=N'INTEGRATION_ONLY',@Perfil=N'Administrador',@EmpresaId=@Empresa", ("@Email", email), ("@Empresa", db.EmpresaA)));
        Assert.True(usuario > 0);
        Assert.Equal(1, Convert.ToInt32(await db.Scalar("SELECT COUNT(*) FROM dbo.CuentasAcceso WHERE UsuarioId=@Id AND EmpresaId=@Empresa", ("@Id", usuario), ("@Empresa", db.EmpresaA))));
        await db.NonQuery("EXEC dbo.sp_Usuario_Actualizar @UsuarioId=@Id,@Correo=@Email,@Nombres=N'Actualizado',@Apellidos=N'Contrato',@EmpresaId=@Empresa", ("@Id", usuario), ("@Email", email), ("@Empresa", db.EmpresaA));
        Assert.Equal("INTEGRATION_ONLY", await db.Scalar("SELECT Clave FROM dbo.Usuarios WHERE UsuarioId=@Id", ("@Id", usuario)));
        Assert.NotNull(await db.Scalar("EXEC dbo.sp_Auth_ObtenerPorEmail @Email=@Email,@TipoCuenta=N'Usuario'", ("@Email", email)));
        var proyecto = "pr" + suffix;
        var manzana = "mz" + suffix;
        var lote = "lo" + suffix;
        await db.NonQuery("INSERT dbo.Proyectos(Id,Titulo,Ubicacion) VALUES(@Id,N'Contrato',N'Lima')", ("@Id", proyecto));
        await db.NonQuery("INSERT dbo.Manzanas(Id,ProyectoId,Nombre) VALUES(@Id,@Proyecto,N'A')", ("@Id", manzana), ("@Proyecto", proyecto));
        await db.NonQuery("INSERT dbo.Lotes(Id,ProyectoId,ManzanaId,Numero,Area,Precio) VALUES(@Id,@Proyecto,@Manzana,N'1',100,1000)", ("@Id", lote), ("@Proyecto", proyecto), ("@Manzana", manzana));
        Assert.Equal(1, await db.NonQuery("EXEC dbo.sp_Lote_Actualizar @Id=@Id,@Numero=N'2',@Area=120,@Precio=1100,@ManzanaId=@Manzana,@CoordX=10,@CoordY=20", ("@Id", lote), ("@Manzana", manzana)));
        Assert.Equal(10, Convert.ToInt32(await db.Scalar("SELECT CoordX FROM dbo.Lotes WHERE Id=@Id", ("@Id", lote))));
    }

    private sealed class Fixture : IAsyncDisposable
    {
        private readonly SqlConnection connection;
        private readonly SqlTransaction transaction;
        public int EmpresaA, EmpresaB, CajaA, CajaB;
        private long cuentaA, cuentaB;
        public string EmailA = "", EmailB = "";
        private bool currentB;
        private Fixture(SqlConnection connection, SqlTransaction transaction) { this.connection = connection; this.transaction = transaction; }

        public static async Task<Fixture> Open()
        {
            await Migrations.Value;
            var connection = new SqlConnection(ConnectionString);
            await connection.OpenAsync();
            var fixture = new Fixture(connection, (SqlTransaction)await connection.BeginTransactionAsync());
            try
            {
                (fixture.EmpresaA, fixture.cuentaA, fixture.EmailA) = await fixture.CreateCompany();
                (fixture.EmpresaB, fixture.cuentaB, fixture.EmailB) = await fixture.CreateCompany();
                await fixture.Context(false);
                fixture.CajaA = await fixture.OpenCaja();
                await fixture.Context(true);
                fixture.CajaB = await fixture.OpenCaja();
                return fixture;
            }
            catch { await fixture.DisposeAsync(); throw; }
        }

        private async Task<(int, long, string)> CreateCompany()
        {
            var email = "test-" + Guid.NewGuid().ToString("N") + "@integration.invalid";
            var empresa = Convert.ToInt32(await Scalar("INSERT dbo.Empresa(Nombre,Direccion,Telefono) OUTPUT INSERTED.Id VALUES(N'Integracion',N'Prueba',N'0')"));
            var usuario = Convert.ToInt32(await Scalar("INSERT dbo.Usuarios(Correo,Nombres,Apellidos,Clave,Perfil,EmpresaId) OUTPUT INSERTED.UsuarioId VALUES(@Email,N'Integracion',N'Prueba',N'INTEGRATION_ONLY',N'Administrador',@Empresa)", ("@Email", email), ("@Empresa", empresa)));
            var cuenta = Convert.ToInt64(await Scalar("INSERT dbo.CuentasAcceso(TipoCuenta,UsuarioId,Email,Rol,EmpresaId) OUTPUT INSERTED.CuentaId VALUES(N'Usuario',@Usuario,@Email,N'Administrador',@Empresa)", ("@Usuario", usuario), ("@Email", email), ("@Empresa", empresa)));
            return (empresa, cuenta, email);
        }

        public async Task Context(bool second)
        {
            currentB = second;
            await NonQuery("EXEC sys.sp_set_session_context N'EmpresaId',@Empresa; EXEC sys.sp_set_session_context N'CuentaId',@Cuenta; EXEC sys.sp_set_session_context N'Usuario',@Usuario; EXEC sys.sp_set_session_context N'Rol',N'Administrador';", ("@Empresa", second ? EmpresaB : EmpresaA), ("@Cuenta", second ? cuentaB : cuentaA), ("@Usuario", second ? EmailB : EmailA));
        }

        private async Task<int> OpenCaja() => Convert.ToInt32(await Scalar("EXEC dbo.sp_Caja_Abrir @EmpresaId=@Empresa,@UsuarioApertura=@Usuario,@SaldoApertura=0,@Rol=N'Administrador'", ("@Empresa", currentB ? EmpresaB : EmpresaA), ("@Usuario", currentB ? EmailB : EmailA)));
        public async Task<int> Ingreso(decimal amount) => Convert.ToInt32(await Scalar("EXEC dbo.sp_IngresoDiario_Insertar @EmpresaId=@Empresa,@Fecha=@Fecha,@Descripcion=N'Integracion',@Monto=@Monto,@MetodoPago=N'Efectivo',@UsuarioRegistro=@Usuario,@FechaCreacion=@Fecha", ("@Empresa", currentB ? EmpresaB : EmpresaA), ("@Fecha", DateTime.UtcNow), ("@Monto", amount), ("@Usuario", currentB ? EmailB : EmailA)));
        public SqlCommand Command(string sql, params (string Name, object Value)[] parameters)
        {
            var command = new SqlCommand(sql, connection, transaction);
            foreach (var (name, value) in parameters) command.Parameters.AddWithValue(name, value);
            return command;
        }
        public async Task<object?> Scalar(string sql, params (string Name, object Value)[] parameters)
        {
            await using var command = Command(sql, parameters);
            return await command.ExecuteScalarAsync();
        }
        public async Task<int> NonQuery(string sql, params (string Name, object Value)[] parameters)
        {
            await using var command = Command(sql, parameters);
            return await command.ExecuteNonQueryAsync();
        }
        public async Task Rollback()
        {
            try { await transaction.RollbackAsync(); } catch (InvalidOperationException) { }
        }
        public async ValueTask DisposeAsync()
        {
            try { await transaction.RollbackAsync(); } catch (InvalidOperationException) { }
            await transaction.DisposeAsync();
            await connection.DisposeAsync();
        }
    }
}
