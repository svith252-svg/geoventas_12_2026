namespace AppTerrenos.BLL.Interfaces;

public interface IEmailService
{
    Task<bool> EnviarCodigoRecuperacionAsync(string emailDestino, string codigo);
}
