namespace AppTerrenos.BLL.Security;

/// <summary>
/// Servicio de control de acceso. Bloqueos temporales desactivados para permitir
/// la operación fluida de clientes y asesores en ventas de lotes.
/// </summary>
public class AccountLockoutService
{
    public bool EstaBloqueado(string identificador, out TimeSpan tiempoRestante)
    {
        tiempoRestante = TimeSpan.Zero;
        return false;
    }

    public bool RegistrarIntentoFallido(string identificador, out TimeSpan tiempoBloqueo)
    {
        tiempoBloqueo = TimeSpan.Zero;
        return false;
    }

    public void LimpiarIntentos(string identificador)
    {
    }
}
