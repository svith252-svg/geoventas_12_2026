using System.Security.Claims;
using AppTerrenos.DAL.ApplicationBlocks;

namespace AppTerrenos.API.Middlewares;

public sealed class DatabaseIdentityMiddleware(RequestDelegate next)
{
    public async Task InvokeAsync(HttpContext context)
    {
        var previous = DatabaseRequestContext.Current;
        try
        {
            if (context.User.Identity?.IsAuthenticated == true)
            {
                DatabaseRequestContext.Current = new(
                    int.TryParse(context.User.FindFirstValue("empresaId"), out var empresa) ? empresa : null,
                    long.TryParse(context.User.FindFirstValue("cuentaId"), out var cuenta) ? cuenta : null,
                    context.User.FindFirstValue(ClaimTypes.Email),
                    context.User.FindFirstValue(ClaimTypes.Role),
                    context.Connection.RemoteIpAddress?.ToString());
            }
            await next(context);
        }
        finally { DatabaseRequestContext.Current = previous; }
    }
}
