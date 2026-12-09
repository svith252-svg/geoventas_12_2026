using System.ComponentModel.DataAnnotations;
using AppTerrenos.BLL.Security;
using AppTerrenos.Entities.DTOs;

namespace AppTerrenos.Tests;

public class RolesUsuarioCrudTests
{
    public static IEnumerable<object[]> PerfilesValidos => new[]
    {
        "Owner", "Propietario", "Administrador", "Gerente", "Cajero", "Vendedor", "Cliente", "Asesor de Ventas", "Usuario"
    }.Select(perfil => new object[] { perfil });

    [Theory]
    [MemberData(nameof(PerfilesValidos))]
    public void CrearUsuarioAceptaPerfilesPublicadosPorLaInterfaz(string perfil)
    {
        var dto = new CrearUsuarioDto
        {
            Correo = "crud.roles@example.test",
            Nombres = "Prueba",
            Apellidos = "Roles",
            Clave = "Temporal-123",
            Perfil = perfil
        };

        AssertValid(dto);
    }

    [Theory]
    [MemberData(nameof(PerfilesValidos))]
    public void ActualizarUsuarioAceptaPerfilesPublicadosPorLaInterfaz(string perfil)
    {
        var dto = new ActualizarUsuarioDto
        {
            Correo = "crud.roles@example.test",
            Nombres = "Prueba",
            Apellidos = "Roles",
            Perfil = perfil
        };

        AssertValid(dto);
    }

    [Theory]
    [InlineData("Asesor")]
    [InlineData("SuperAdmin")]
    [InlineData("Gerente General")]
    public void PerfilNoCatalogadoSeRechaza(string perfil)
    {
        var dto = new CrearUsuarioDto
        {
            Correo = "crud.roles@example.test",
            Nombres = "Prueba",
            Apellidos = "Roles",
            Clave = "Temporal-123",
            Perfil = perfil
        };
        var errores = new List<ValidationResult>();

        Assert.False(Validator.TryValidateObject(dto, new ValidationContext(dto), errores, true));
        Assert.Contains(errores, error => error.MemberNames.Contains(nameof(CrearUsuarioDto.Perfil)));
    }

    [Fact]
    public void ClaveInicialDeCuentasDemoEsCompatibleConAutenticacion()
    {
        var scriptPath = Path.Combine(AppContext.BaseDirectory, "Database", "34_Cuentas_Demo_Perfiles.sql");
        var lineaHash = File.ReadLines(scriptPath)
            .Single(linea => linea.StartsWith("DECLARE @ClaveHash", StringComparison.Ordinal));
        var hash = lineaHash.Split('\'')[1];

        Assert.True(PasswordSecurity.VerifyPassword("123", hash).EsValida);
    }

    [Fact]
    public void CuentasRealesGeoVentasUsanLaClaveYPerfilesRBACConfigurados()
    {
        var scriptPath = Path.Combine(AppContext.BaseDirectory, "Database", "38_Cuentas_Reales_Geoventas_RBAC.sql");
        var script = File.ReadAllText(scriptPath);
        var lineaHash = File.ReadLines(scriptPath)
            .Single(linea => linea.StartsWith("DECLARE @ClaveHash", StringComparison.Ordinal));
        var hash = lineaHash.Split('\'')[1];

        Assert.True(PasswordSecurity.VerifyPassword("123456", hash).EsValida);
        Assert.Equal(9, script.Split("geoventas.somee.com", StringSplitOptions.None).Length - 1);
        Assert.Contains("(N'administrador@geoventas.somee.com', N'Administrador', N'Administrador')", script);
        Assert.Contains("(N'asesor@geoventas.somee.com', N'Asesor', N'Asesor de Ventas')", script);
        Assert.Contains("(N'cajero@geoventas.somee.com', N'Cajero', N'Cajero')", script);
        Assert.Contains("(N'cliente@geoventas.somee.com', N'Cliente', N'Cliente')", script);
        Assert.Contains("(N'dueno@geoventas.somee.com', N'Dueno', N'Owner')", script);
        Assert.Contains("(N'gerente@geoventas.somee.com', N'Gerente', N'Gerente')", script);
        Assert.Contains("(N'propietario@geoventas.somee.com', N'Propietario', N'Propietario')", script);
        Assert.Contains("(N'usuario@geoventas.somee.com', N'Usuario', N'Usuario')", script);
        Assert.Contains("(N'vendedor@geoventas.somee.com', N'Vendedor', N'Vendedor')", script);
        Assert.DoesNotContain("@geoventas.com", script);
        Assert.DoesNotContain("asesor.ventas@", script);
        Assert.Contains("UPDATE u", script);
        Assert.Contains("UPDATE ca", script);
        Assert.Contains("INSERT INTO dbo.CuentasAcceso", script);
    }

    private static void AssertValid(object dto)
    {
        var errores = new List<ValidationResult>();
        Assert.True(
            Validator.TryValidateObject(dto, new ValidationContext(dto), errores, true),
            string.Join("; ", errores.Select(error => error.ErrorMessage)));
    }
}
