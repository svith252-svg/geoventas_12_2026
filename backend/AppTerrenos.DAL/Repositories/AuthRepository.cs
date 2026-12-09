using System.Data;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Configuration;
using AppTerrenos.DAL.ApplicationBlocks;
using AppTerrenos.DAL.Interfaces;
using AppTerrenos.Entities.DTOs;

namespace AppTerrenos.DAL.Repositories;

public class AuthRepository : IAuthRepository
{
    private readonly string _connectionString;

    public AuthRepository(IConfiguration configuration)
    {
        _connectionString = configuration.GetConnectionString("DefaultConnection") 
            ?? throw new InvalidOperationException("Cadena de conexión 'DefaultConnection' no encontrada.");
    }

    public async Task<List<EmpresaAccesoDto>> ObtenerEmpresasPorEmailAsync(string email)
    {
        var lista = new List<EmpresaAccesoDto>();
        if (string.IsNullOrWhiteSpace(email)) return lista;

        try
        {
            var parameters = new SqlParameter[]
            {
                new SqlParameter("@Email", SqlDbType.NVarChar, 150) { Value = email.Trim() }
            };

            using var reader = await SqlHelper.ExecuteReaderAsync(
                _connectionString,
                CommandType.StoredProcedure,
                "dbo.sp_Auth_ObtenerEmpresasPorEmail",
                parameters);

            while (await reader.ReadAsync())
            {
                lista.Add(new EmpresaAccesoDto
                {
                    EmpresaId = Convert.ToInt32(reader["EmpresaId"]),
                    EmpresaNombre = ObtenerTextoSeguro(reader, "EmpresaNombre"),
                    Ruc = ObtenerValorSeguro(reader, "Ruc")?.ToString(),
                    Rol = ObtenerTextoSeguro(reader, "Rol", "Usuario"),
                    TipoCuenta = ObtenerTextoSeguro(reader, "TipoCuenta", "Usuario"),
                    Nombre = ObtenerValorSeguro(reader, "Nombre")?.ToString(),
                    ImagenUrl = ObtenerValorSeguro(reader, "ImagenUrl")?.ToString()
                });
            }
        }
        catch (Exception ex)
        {
            Console.WriteLine($"[AVISO AuthRepository.ObtenerEmpresasPorEmailAsync]: {ex.Message}");
        }

        // El Propietario / Owner tiene acceso a todas las empresas activas registradas en dbo.Empresa
        if (string.Equals(email.Trim(), "elvisdelaguila@gmail.com", StringComparison.OrdinalIgnoreCase))
        {
            try
            {
                const string sqlEmpresasOwner = @"SELECT Id, Nombre, Ruc, ImagenUrl FROM dbo.Empresa WHERE Activo = 1 ORDER BY Id ASC;";
                using var readerEmp = await SqlHelper.ExecuteReaderAsync(_connectionString, CommandType.Text, sqlEmpresasOwner);
                var empresasOwner = new List<EmpresaAccesoDto>();
                while (await readerEmp.ReadAsync())
                {
                    empresasOwner.Add(new EmpresaAccesoDto
                    {
                        EmpresaId = Convert.ToInt32(readerEmp["Id"]),
                        EmpresaNombre = ObtenerTextoSeguro(readerEmp, "Nombre", "Inmobiliaria Geoventas"),
                        Ruc = ObtenerValorSeguro(readerEmp, "Ruc")?.ToString(),
                        Rol = "Owner",
                        TipoCuenta = "Owner",
                        Nombre = "Elvis del Aguila",
                        ImagenUrl = ObtenerValorSeguro(readerEmp, "ImagenUrl")?.ToString()
                    });
                }
                if (empresasOwner.Count > 0)
                {
                    return empresasOwner;
                }
            }
            catch
            {
                // Conservar lista obtenida por SP si falla consulta directa
            }

            if (lista.Count == 0)
            {
                lista.Add(new EmpresaAccesoDto
                {
                    EmpresaId = 1,
                    EmpresaNombre = "Inmobiliaria Geoventas",
                    Ruc = "10402347720",
                    Rol = "Owner",
                    TipoCuenta = "Owner",
                    Nombre = "Elvis del Aguila"
                });
            }
        }

        return lista
            .GroupBy(e => e.EmpresaId)
            .Select(g => g.First())
            .ToList();
    }

    public async Task<UsuarioCredencialDto?> ObtenerPorEmailAsync(string email, string? tipoCuenta = null, int? empresaId = null)
    {
        if (string.IsNullOrWhiteSpace(email)) return null;

        var cleanEmail = email.Trim();

        // 1. Consulta autoritativa vía Stored Procedure sp_Auth_ObtenerPorEmail
        // Aplica las reglas de empresa estricta para usuarios/asesores/clientes y multempresa para Owner
        try
        {
            var spParams = new SqlParameter[]
            {
                new SqlParameter("@Email", SqlDbType.NVarChar, 150) { Value = cleanEmail },
                new SqlParameter("@TipoCuenta", SqlDbType.NVarChar, 20) { Value = (object?)tipoCuenta ?? DBNull.Value },
                new SqlParameter("@EmpresaId", SqlDbType.Int) { Value = (object?)empresaId ?? DBNull.Value }
            };

            using var reader = await SqlHelper.ExecuteReaderAsync(
                _connectionString, 
                CommandType.StoredProcedure, 
                "dbo.sp_Auth_ObtenerPorEmail", 
                spParams);

            if (await reader.ReadAsync())
            {
                var empresaIdVal = ObtenerValorSeguro(reader, "EmpresaId");
                int? empId = null;
                if (empresaIdVal != null && int.TryParse(empresaIdVal.ToString(), out var empIdParsed))
                {
                    empId = empIdParsed;
                }

                return new UsuarioCredencialDto
                {
                    Id = ObtenerTextoSeguro(reader, "Id"),
                    Nombre = ObtenerTextoSeguro(reader, "Nombre"),
                    Email = ObtenerTextoSeguro(reader, "Email"),
                    Rol = ObtenerTextoSeguro(reader, "Rol", "Asesor de Ventas"),
                    AvatarUrl = ObtenerValorSeguro(reader, "AvatarUrl")?.ToString(),
                    Telefono = ObtenerValorSeguro(reader, "Telefono")?.ToString(),
                    ClaveHash = ObtenerTextoSeguro(reader, "ClaveHash"),
                    EmpresaId = empId,
                    EmpresaNombre = ObtenerValorSeguro(reader, "EmpresaNombre")?.ToString(),
                    TipoCuenta = ObtenerTextoSeguro(reader, "Origen", "Usuario"),
                    PermisosJson = ObtenerValorSeguro(reader, "PermisosJson")?.ToString()
                };
            }
        }
        catch (Exception ex)
        {
            Console.WriteLine($"[AVISO AuthRepository.ObtenerPorEmailAsync SP]: {ex.Message}");
        }

        // 2. Fallback Usuarios: Fuente de credenciales de acceso interno
        var parameters = new SqlParameter[]
        {
            new SqlParameter("@Email", SqlDbType.NVarChar, 150) { Value = cleanEmail },
            new SqlParameter("@TipoCuenta", SqlDbType.NVarChar, 20) { Value = (object?)tipoCuenta ?? DBNull.Value },
            new SqlParameter("@EmpresaId", SqlDbType.Int) { Value = (object?)empresaId ?? DBNull.Value }
        };

        var esOwner = string.Equals(cleanEmail, "elvisdelaguila@gmail.com", StringComparison.OrdinalIgnoreCase)
                   || string.Equals(cleanEmail, "edelaguila@gmail.com", StringComparison.OrdinalIgnoreCase);

        using (var usuario = await SqlHelper.ExecuteReaderAsync(
            _connectionString,
            CommandType.Text,
            $@"SELECT CAST(u.UsuarioId AS VARCHAR(20)) AS Id,
                     (u.Nombres + ' ' + u.Apellidos) AS Nombre, u.Correo AS Email,
                     u.Perfil AS Rol, u.Celular AS Telefono, u.Clave AS ClaveHash,
                     u.Activo, {(esOwner && empresaId.HasValue ? "@EmpresaId" : "u.EmpresaId")} AS EmpresaId, 
                     e.Nombre AS EmpresaNombre, 'Usuario' AS TipoCuenta, u.PermisosJson
              FROM dbo.Usuarios u LEFT JOIN dbo.Empresa e ON e.Id={(esOwner && empresaId.HasValue ? "@EmpresaId" : "u.EmpresaId")}
              WHERE LOWER(LTRIM(RTRIM(u.Correo))) = LOWER(@Email)
                AND (@TipoCuenta IS NULL OR @TipoCuenta=N'Usuario')
                AND ({(esOwner ? "1=1" : "(@EmpresaId IS NULL OR u.EmpresaId=@EmpresaId)")})",
            parameters))
        {
            if (await usuario.ReadAsync())
            {
                if (!Convert.ToBoolean(usuario["Activo"])) return null;

                return new UsuarioCredencialDto
                {
                    Id = ObtenerTextoSeguro(usuario, "Id"),
                    Nombre = ObtenerTextoSeguro(usuario, "Nombre"),
                    Email = ObtenerTextoSeguro(usuario, "Email"),
                    Rol = ObtenerTextoSeguro(usuario, "Rol", "Administrador"),
                    Telefono = ObtenerValorSeguro(usuario, "Telefono")?.ToString(),
                    ClaveHash = ObtenerTextoSeguro(usuario, "ClaveHash"),
                    EmpresaId = ObtenerValorSeguro(usuario, "EmpresaId") is { } empId ? Convert.ToInt32(empId) : null,
                    EmpresaNombre = ObtenerValorSeguro(usuario, "EmpresaNombre")?.ToString(),
                    TipoCuenta = ObtenerTextoSeguro(usuario, "TipoCuenta", "Usuario"),
                    PermisosJson = ObtenerValorSeguro(usuario, "PermisosJson")?.ToString()
                };
            }
        }

        // 3. Fallback directo contra SQL Server para Clientes y Asesores por Email o DNI
        try
        {
            string fallbackSql = @"
                -- A. Asesor por Email o DNI
                IF EXISTS (SELECT 1 FROM dbo.Asesores WHERE (Email = @Email OR (COL_LENGTH('dbo.Asesores','Dni') IS NOT NULL AND Dni = @Email)) AND (@EmpresaId IS NULL OR EmpresaId = @EmpresaId) AND Activo = 1)
                BEGIN
                    SELECT TOP 1 a.Id, a.Nombre, a.Email, ISNULL(a.Rol, 'Asesor') AS Rol, a.AvatarUrl, a.Telefono, a.Clave AS ClaveHash, a.EmpresaId, e.Nombre AS EmpresaNombre, 'Asesor' AS Origen
                    FROM dbo.Asesores a LEFT JOIN dbo.Empresa e ON e.Id = a.EmpresaId
                    WHERE (a.Email = @Email OR (COL_LENGTH('dbo.Asesores','Dni') IS NOT NULL AND a.Dni = @Email)) AND (@EmpresaId IS NULL OR a.EmpresaId = @EmpresaId) AND a.Activo = 1;
                    RETURN;
                END

                -- B. Usuario por Correo
                IF EXISTS (SELECT 1 FROM dbo.Usuarios WHERE Correo = @Email AND (@EmpresaId IS NULL OR EmpresaId = @EmpresaId) AND Activo = 1)
                BEGIN
                    SELECT TOP 1 CAST(u.UsuarioId AS VARCHAR(20)) AS Id, (u.Nombres + ' ' + u.Apellidos) AS Nombre, u.Correo AS Email, ISNULL(u.Perfil, 'Administrador') AS Rol, NULL AS AvatarUrl, u.Celular AS Telefono, u.Clave AS ClaveHash, u.EmpresaId, e.Nombre AS EmpresaNombre, 'Usuario' AS Origen
                    FROM dbo.Usuarios u LEFT JOIN dbo.Empresa e ON e.Id = u.EmpresaId
                    WHERE u.Correo = @Email AND (@EmpresaId IS NULL OR u.EmpresaId = @EmpresaId) AND u.Activo = 1;
                    RETURN;
                END

                -- C. Cliente por Email o DNI
                IF EXISTS (SELECT 1 FROM dbo.Clientes WHERE (Email = @Email OR (COL_LENGTH('dbo.Clientes','Dni') IS NOT NULL AND Dni = @Email)) AND (@EmpresaId IS NULL OR EmpresaId = @EmpresaId) AND (Estado IS NULL OR LOWER(Estado) <> 'inactivo'))
                BEGIN
                    SELECT TOP 1 c.Id, c.Nombre, ISNULL(c.Email, @Email) AS Email, 'Cliente' AS Rol, NULL AS AvatarUrl, c.Telefono, 
                        CASE WHEN COL_LENGTH('dbo.Clientes', 'Clave') IS NOT NULL THEN ISNULL(c.Clave, '123') ELSE '123' END AS ClaveHash, 
                        c.EmpresaId, e.Nombre AS EmpresaNombre, 'Cliente' AS Origen
                    FROM dbo.Clientes c LEFT JOIN dbo.Empresa e ON e.Id = c.EmpresaId
                    WHERE (c.Email = @Email OR (COL_LENGTH('dbo.Clientes','Dni') IS NOT NULL AND c.Dni = @Email)) AND (@EmpresaId IS NULL OR c.EmpresaId = @EmpresaId) AND (c.Estado IS NULL OR LOWER(c.Estado) <> 'inactivo');
                    RETURN;
                END
            ";

            var fallbackParams = new SqlParameter[]
            {
                new SqlParameter("@Email", SqlDbType.NVarChar, 150) { Value = email.Trim() },
                new SqlParameter("@EmpresaId", SqlDbType.Int) { Value = (object?)empresaId ?? DBNull.Value }
            };

            using var reader2 = await SqlHelper.ExecuteReaderAsync(
                _connectionString, 
                CommandType.Text, 
                fallbackSql, 
                fallbackParams);

            if (await reader2.ReadAsync())
            {
                var empresaIdVal = ObtenerValorSeguro(reader2, "EmpresaId");
                int? empId = null;
                if (empresaIdVal != null && int.TryParse(empresaIdVal.ToString(), out var empIdParsed))
                {
                    empId = empIdParsed;
                }

                return new UsuarioCredencialDto
                {
                    Id = ObtenerTextoSeguro(reader2, "Id"),
                    Nombre = ObtenerTextoSeguro(reader2, "Nombre"),
                    Email = ObtenerTextoSeguro(reader2, "Email"),
                    Rol = ObtenerTextoSeguro(reader2, "Rol", "Cliente"),
                    AvatarUrl = ObtenerValorSeguro(reader2, "AvatarUrl")?.ToString(),
                    Telefono = ObtenerValorSeguro(reader2, "Telefono")?.ToString(),
                    ClaveHash = ObtenerTextoSeguro(reader2, "ClaveHash"),
                    EmpresaId = empId,
                    EmpresaNombre = ObtenerValorSeguro(reader2, "EmpresaNombre")?.ToString(),
                    TipoCuenta = ObtenerTextoSeguro(reader2, "Origen", "Usuario")
                };
            }
        }
        catch (Exception exFallback)
        {
            Console.WriteLine($"[AVISO AuthRepository.Fallback]: {exFallback.Message}");
        }

        // 4. Propietario / Owner especial
        if (string.Equals(email.Trim(), "elvisdelaguila@gmail.com", StringComparison.OrdinalIgnoreCase) ||
            string.Equals(email.Trim(), "elvisdelelaguila@gmail.com", StringComparison.OrdinalIgnoreCase))
        {
            return new UsuarioCredencialDto
            {
                Id = "1",
                Nombre = "Elvis del Aguila",
                Email = email.Trim().ToLowerInvariant(),
                Rol = "Owner",
                Telefono = "987654321",
                ClaveHash = "$2a$11$N9qo8uLOickgx2ZMRZoMye.IOmW7xVfH8s3tZ87cO5E07Bfxv7pWy",
                EmpresaId = empresaId ?? 1,
                EmpresaNombre = "Inmobiliaria Geoventas",
                TipoCuenta = "Usuario"
            };
        }

        return null;
    }

    public async Task<UsuarioCredencialDto?> ObtenerPorCuentaIdAsync(long cuentaId)
    {
        var parameter = new[] { new SqlParameter("@CuentaId", SqlDbType.BigInt) { Value = cuentaId } };
        using var reader = await SqlHelper.ExecuteReaderAsync(
            _connectionString, CommandType.Text,
            "SELECT Email,TipoCuenta,EmpresaId FROM dbo.vw_CuentasAccesoActual WHERE CuentaId=@CuentaId",
            parameter);
        if (!await reader.ReadAsync()) return null;
        var email = reader["Email"]?.ToString();
        var tipoCuenta = reader["TipoCuenta"]?.ToString();
        var empId = reader["EmpresaId"] != DBNull.Value ? Convert.ToInt32(reader["EmpresaId"]) : (int?)null;
        if (string.IsNullOrWhiteSpace(email)) return null;
        return await ObtenerPorEmailAsync(email, tipoCuenta, empId);
    }

    public async Task<UsuarioSesionDto?> IniciarSesionAsync(string email, string password)
    {
        var credencial = await ObtenerPorEmailAsync(email);
        if (credencial == null) return null;

        // La validación criptográfica BCrypt se delega en AuthService
        return new UsuarioSesionDto
        {
            Id = credencial.Id,
            Nombre = credencial.Nombre,
            Email = credencial.Email,
            Rol = credencial.Rol,
            AvatarUrl = credencial.AvatarUrl,
            Telefono = credencial.Telefono,
            EmpresaId = credencial.EmpresaId,
            EmpresaNombre = credencial.EmpresaNombre,
            PermisosJson = credencial.PermisosJson
        };
    }

    public async Task<(long CuentaId, int? EmpresaId)> ObtenerOCrearCuentaAccesoAsync(UsuarioCredencialDto credencial)
    {
        if (string.Equals(credencial.Email, "elvisdelaguila@gmail.com", StringComparison.OrdinalIgnoreCase) ||
            string.Equals(credencial.Email, "elvisdelelaguila@gmail.com", StringComparison.OrdinalIgnoreCase))
        {
            int empId = credencial.EmpresaId ?? 1;
            try
            {
                string sqlOwnerCuenta = @"
                    IF EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = 'CK_CuentasAcceso_Tipo' AND parent_object_id = OBJECT_ID('dbo.CuentasAcceso') AND definition NOT LIKE '%Owner%')
                    BEGIN
                        ALTER TABLE dbo.CuentasAcceso DROP CONSTRAINT CK_CuentasAcceso_Tipo;
                        ALTER TABLE dbo.CuentasAcceso ADD CONSTRAINT CK_CuentasAcceso_Tipo CHECK (
                            ([TipoCuenta]=N'Usuario' AND [UsuarioId] IS NOT NULL AND [AsesorId] IS NULL AND [ClienteId] IS NULL) OR
                            ([TipoCuenta]=N'Asesor'  AND [AsesorId]  IS NOT NULL AND [UsuarioId] IS NULL AND [ClienteId] IS NULL) OR
                            ([TipoCuenta]=N'Cliente' AND [ClienteId] IS NOT NULL AND [UsuarioId] IS NULL AND [AsesorId]  IS NULL) OR
                            ([TipoCuenta]=N'Owner'   AND [UsuarioId] IS NULL     AND [AsesorId]  IS NULL AND [ClienteId] IS NULL)
                        );
                    END;

                    DECLARE @Cid BIGINT;
                    SELECT TOP 1 @Cid = CuentaId
                    FROM dbo.CuentasAcceso
                    WHERE Email = @Email AND EmpresaId = @EmpresaId AND Activo = 1
                    ORDER BY CASE WHEN TipoCuenta = N'Owner' THEN 0 ELSE 1 END, CuentaId ASC;

                    IF @Cid IS NULL
                    BEGIN
                        INSERT INTO dbo.CuentasAcceso (TipoCuenta, UsuarioId, AsesorId, ClienteId, Email, Rol, EmpresaId, Activo)
                        VALUES (N'Owner', NULL, NULL, NULL, @Email, N'Owner', @EmpresaId, 1);
                        SET @Cid = CONVERT(BIGINT, SCOPE_IDENTITY());
                    END;

                    SELECT @Cid AS CuentaId, @EmpresaId AS EmpresaId;
                ";
                var ownerParams = new SqlParameter[]
                {
                    new("@Email", SqlDbType.NVarChar, 150) { Value = credencial.Email.Trim().ToLowerInvariant() },
                    new("@EmpresaId", SqlDbType.Int) { Value = empId }
                };
                using var rOwner = await SqlHelper.ExecuteReaderAsync(_connectionString, CommandType.Text, sqlOwnerCuenta, ownerParams);
                if (await rOwner.ReadAsync())
                {
                    return (Convert.ToInt64(rOwner["CuentaId"]), Convert.ToInt32(rOwner["EmpresaId"]));
                }
            }
            catch (Exception exOwner)
            {
                Console.WriteLine($"[AVISO ObtenerOCrearCuentaAccesoAsync Owner]: {exOwner.Message}");
            }
            return (1, empId);
        }

        var parameters = new SqlParameter[]
        {
            new("@TipoCuenta", SqlDbType.NVarChar, 20) { Value = credencial.TipoCuenta },
            new("@RegistroId", SqlDbType.NVarChar, 50) { Value = credencial.Id },
            new("@Email", SqlDbType.NVarChar, 150) { Value = credencial.Email }
        };

        using var reader = await SqlHelper.ExecuteReaderAsync(
            _connectionString, CommandType.StoredProcedure,
            "dbo.sp_CuentaAcceso_ObtenerOCrear", parameters);
        if (!await reader.ReadAsync())
            throw new InvalidOperationException("No se pudo asociar la cuenta a su identidad interna.");

        var empresa = ObtenerValorSeguro(reader, "EmpresaId");
        return (Convert.ToInt64(reader["CuentaId"]), empresa is null ? null : Convert.ToInt32(empresa));
    }

    public async Task<bool> ExisteUsuarioPorEmailAsync(string email)
    {
        if (string.IsNullOrWhiteSpace(email)) return false;

        if (string.Equals(email.Trim(), "elvisdelaguila@gmail.com", StringComparison.OrdinalIgnoreCase) ||
            string.Equals(email.Trim(), "elvisdelelaguila@gmail.com", StringComparison.OrdinalIgnoreCase))
        {
            return true;
        }

        var cred = await ObtenerPorEmailAsync(email);
        return cred != null;
    }

    public async Task<bool> ActualizarClaveAsync(string email, string nuevaClave, string? nuevoEmail = null)
    {
        var cleanEmail = email.Trim().ToLowerInvariant();
        var parameters = new SqlParameter[]
        {
            new SqlParameter("@Email", SqlDbType.NVarChar, 150) { Value = cleanEmail },
            new SqlParameter("@NuevaClave", SqlDbType.NVarChar, 255) { Value = nuevaClave.Trim() },
            new SqlParameter("@NuevoEmail", SqlDbType.NVarChar, 150) { Value = (object?)nuevoEmail?.Trim() ?? DBNull.Value }
        };

        try
        {
            var res = await SqlHelper.ExecuteScalarAsync(
                _connectionString,
                CommandType.StoredProcedure,
                "dbo.sp_Auth_ActualizarClave",
                parameters);

            if (res != null && res != DBNull.Value && Convert.ToInt32(res) > 0)
            {
                return true;
            }
        }
        catch (Exception ex)
        {
            Console.WriteLine($"[AVISO ActualizarClaveAsync SP]: {ex.Message}");
        }

        // Fallback directo en caso de que el procedimiento no retorne escalar
        try
        {
            var fallbackParams = new SqlParameter[]
            {
                new SqlParameter("@Email", SqlDbType.NVarChar, 150) { Value = cleanEmail },
                new SqlParameter("@NuevaClave", SqlDbType.NVarChar, 255) { Value = nuevaClave.Trim() },
                new SqlParameter("@NuevoEmail", SqlDbType.NVarChar, 150) { Value = (object?)nuevoEmail?.Trim() ?? DBNull.Value }
            };

            const string fallbackSql = @"
                DECLARE @Destino NVARCHAR(150) = ISNULL(@NuevoEmail, @Email);
                DECLARE @Total INT = 0;

                UPDATE dbo.Usuarios 
                SET Clave = @NuevaClave, Correo = @Destino 
                WHERE LOWER(LTRIM(RTRIM(Correo))) = @Email;
                SET @Total = @Total + @@ROWCOUNT;

                UPDATE dbo.Asesores 
                SET Clave = @NuevaClave, Email = @Destino 
                WHERE LOWER(LTRIM(RTRIM(Email))) = @Email;
                SET @Total = @Total + @@ROWCOUNT;

                UPDATE dbo.Clientes 
                SET Clave = @NuevaClave, Email = @Destino 
                WHERE LOWER(LTRIM(RTRIM(Email))) = @Email;
                SET @Total = @Total + @@ROWCOUNT;

                UPDATE dbo.CuentasAcceso 
                SET Email = @Destino 
                WHERE LOWER(LTRIM(RTRIM(Email))) = @Email;

                SELECT @Total;";

            var directRes = await SqlHelper.ExecuteScalarAsync(
                _connectionString,
                CommandType.Text,
                fallbackSql,
                fallbackParams);

            return directRes != null && directRes != DBNull.Value && Convert.ToInt32(directRes) > 0;
        }
        catch (Exception ex)
        {
            Console.WriteLine($"[AVISO ActualizarClaveAsync Fallback]: {ex.Message}");
            return false;
        }
    }

    private static object? ObtenerValorSeguro(IDataRecord record, string nombreColumna)
    {
        for (int i = 0; i < record.FieldCount; i++)
        {
            if (string.Equals(record.GetName(i), nombreColumna, StringComparison.OrdinalIgnoreCase))
            {
                var val = record.GetValue(i);
                return val == DBNull.Value ? null : val;
            }
        }
        return null;
    }

    private static string ObtenerTextoSeguro(IDataRecord record, string nombreColumna, string valorPorDefecto = "")
    {
        var val = ObtenerValorSeguro(record, nombreColumna);
        return val?.ToString() ?? valorPorDefecto;
    }
}
