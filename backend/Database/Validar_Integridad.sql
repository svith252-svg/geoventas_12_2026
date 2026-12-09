-- Solo lectura. Ejecutar con sqlcmd -b -i Validar_Integridad.sql.
SET NOCOUNT ON;
DBCC CHECKDB WITH NO_INFOMSGS, ALL_ERRORMSGS;
DBCC CHECKCONSTRAINTS WITH ALL_CONSTRAINTS;

IF EXISTS(SELECT 1 FROM sys.foreign_keys WHERE is_disabled=1 OR is_not_trusted=1)
    THROW 51200, 'Hay claves foraneas deshabilitadas o no validadas.', 1;
IF EXISTS(SELECT 1 FROM dbo.Usuarios WHERE EmpresaId IS NULL)
 OR EXISTS(SELECT 1 FROM dbo.Proyectos WHERE EmpresaId IS NULL)
 OR EXISTS(SELECT 1 FROM dbo.RefreshTokens WHERE CuentaId IS NULL AND RevokedAtUtc IS NULL)
    THROW 51201, 'Hay identidades o empresas pendientes de asociacion.', 1;
IF EXISTS(SELECT 1 FROM dbo.Pagos p JOIN dbo.Cajas c ON c.Id=p.CajaId WHERE p.EmpresaId<>c.EmpresaId)
 OR EXISTS(SELECT 1 FROM dbo.IngresosDiarios p JOIN dbo.Cajas c ON c.Id=p.CajaId WHERE p.EmpresaId<>c.EmpresaId)
 OR EXISTS(SELECT 1 FROM dbo.Egresos p JOIN dbo.Cajas c ON c.Id=p.CajaId WHERE p.EmpresaId<>c.EmpresaId)
 OR EXISTS(SELECT 1 FROM dbo.Prestamos p JOIN dbo.Cajas c ON c.Id=p.CajaId WHERE p.EmpresaId<>c.EmpresaId)
 OR EXISTS(SELECT 1 FROM dbo.PrestamoPagos p JOIN dbo.Cajas c ON c.Id=p.CajaId WHERE p.EmpresaId<>c.EmpresaId)
    THROW 51202, 'Hay movimientos asociados a cajas de otra empresa.', 1;

DECLARE @Name NVARCHAR(517);
DECLARE @Errors TABLE(Objeto NVARCHAR(517),Error NVARCHAR(4000));
DECLARE Modules CURSOR LOCAL FAST_FORWARD FOR
    SELECT QUOTENAME(OBJECT_SCHEMA_NAME(object_id))+N'.'+QUOTENAME(OBJECT_NAME(object_id)) FROM sys.sql_modules;
OPEN Modules;
FETCH NEXT FROM Modules INTO @Name;
WHILE @@FETCH_STATUS=0
BEGIN
    BEGIN TRY
        DECLARE @Count INT;
        SELECT @Count=COUNT(*) FROM sys.dm_sql_referenced_entities(@Name,'OBJECT');
    END TRY
    BEGIN CATCH
        INSERT @Errors VALUES(@Name,ERROR_MESSAGE());
    END CATCH;
    FETCH NEXT FROM Modules INTO @Name;
END;
CLOSE Modules;
DEALLOCATE Modules;
IF EXISTS(SELECT 1 FROM @Errors)
BEGIN
    SELECT * FROM @Errors;
    THROW 51203, 'Hay modulos SQL con dependencias invalidas.', 1;
END;

SELECT DB_NAME() BaseDatos,
       (SELECT COUNT(*) FROM sys.tables WHERE is_ms_shipped=0 AND name<>N'sysdiagrams') Tablas,
       (SELECT COUNT(*) FROM sys.foreign_keys) ClavesForaneas,
       (SELECT COUNT(*) FROM sys.foreign_keys WHERE is_disabled=0 AND is_not_trusted=0) ClavesValidadas,
       (SELECT COUNT(*) FROM dbo.SchemaMigrations) Migraciones,
       (SELECT COUNT(*) FROM dbo.Usuarios) Usuarios,
       (SELECT COUNT(*) FROM dbo.CuentasAcceso) Cuentas,
       (SELECT COUNT(*) FROM dbo.RefreshTokens WHERE CuentaId IS NOT NULL) TokensVinculados,
       N'CORRECTO' Resultado;
