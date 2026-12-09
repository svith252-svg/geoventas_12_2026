namespace AppTerrenos.DAL.ApplicationBlocks;

/// <summary>Identidad del request; nunca se obtiene desde un DTO enviado por el cliente.</summary>
public sealed record DatabaseRequestIdentity(int? EmpresaId, long? CuentaId, string? Usuario, string? Rol, string? IpAddress);

public static class DatabaseRequestContext
{
    private static readonly AsyncLocal<DatabaseRequestIdentity?> Identity = new();
    public static DatabaseRequestIdentity? Current { get => Identity.Value; set => Identity.Value = value; }
}
