using AppTerrenos.DAL.Interfaces;

namespace AppTerrenos.API.Middlewares;

public sealed class EmpresaContext(IHttpContextAccessor accessor) : IEmpresaContext
{
    public int EmpresaId => int.TryParse(accessor.HttpContext?.User.FindFirst("empresaId")?.Value, out var id) && id > 0
        ? id
        : throw new UnauthorizedAccessException("La sesión no tiene empresa asociada. Inicie sesión nuevamente.");
}
