CREATE OR ALTER PROCEDURE dbo.sp_Auth_ActualizarClave
    @Email NVARCHAR(150),
    @NuevaClave NVARCHAR(255),
    @NuevoEmail NVARCHAR(150) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @DestinoEmail NVARCHAR(150) = ISNULL(@NuevoEmail, @Email);

    UPDATE dbo.Asesores
    SET Clave = @NuevaClave,
        Email = @DestinoEmail
    WHERE Email = @Email AND Activo = 1;

    IF OBJECT_ID(N'dbo.Usuarios', N'U') IS NOT NULL
    BEGIN
        UPDATE dbo.Usuarios
        SET Clave = @NuevaClave,
            Correo = @DestinoEmail
        WHERE Correo = @Email;
    END;

    SELECT @@ROWCOUNT;
END;
GO
