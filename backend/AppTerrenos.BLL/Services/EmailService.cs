using System.Net;
using System.Net.Mail;
using Microsoft.Extensions.Configuration;
using AppTerrenos.BLL.Interfaces;

namespace AppTerrenos.BLL.Services;

public class EmailService : IEmailService
{
    private readonly IConfiguration _configuration;

    public EmailService(IConfiguration configuration)
    {
        _configuration = configuration;
    }

    public async Task<bool> EnviarCodigoRecuperacionAsync(string emailDestino, string codigo)
    {
        // 1. Recargar dinámicamente variables desde .env para detectar cambios inmediatos
        RecargarConfiguracionEnv();

        var host = Environment.GetEnvironmentVariable("SMTP_HOST") 
                ?? _configuration["Smtp:Host"] 
                ?? "smtp.gmail.com";

        var portStr = Environment.GetEnvironmentVariable("SMTP_PORT") 
                   ?? _configuration["Smtp:Port"] 
                   ?? "587";
        int.TryParse(portStr, out int port);
        if (port <= 0) port = 587;

        var user = (Environment.GetEnvironmentVariable("SMTP_USER") 
                ?? _configuration["Smtp:User"] 
                ?? "").Trim().Trim('"').Trim('\'');

        var pass = (Environment.GetEnvironmentVariable("SMTP_PASSWORD") 
                ?? _configuration["Smtp:Password"] 
                ?? "").Trim().Trim('"').Trim('\'');

        var fromEmail = (Environment.GetEnvironmentVariable("SMTP_FROM") 
                     ?? _configuration["Smtp:From"] 
                     ?? (string.IsNullOrWhiteSpace(user) ? "seguridad@geoventas.com" : user)).Trim().Trim('"').Trim('\'');

        var fromName = "GeoVentas";

        // Generar las cajas individuales de dígitos estilo GitHub
        var digitBoxesHtml = string.Join("", codigo.Select(c => 
            $@"<td style=""padding: 0 4px;"">
                <div style=""display: inline-block; width: 44px; height: 52px; line-height: 52px; text-align: center; font-size: 26px; font-weight: 700; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #1f2328; background-color: #ffffff; border: 1px solid #d0d7de; border-radius: 8px; box-shadow: 0 1px 3px rgba(31,35,40,0.12);"">
                    {c}
                </div>
            </td>"
        ));

        // Plantilla HTML inspirada en GitHub Sudo Email Verification
        var htmlBody = $@"
        <div style=""font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 540px; margin: 0 auto; background-color: #ffffff; border-radius: 12px; border: 1px solid #d0d7de; overflow: hidden; box-shadow: 0 4px 16px rgba(0,0,0,0.06);"">
            <!-- Encabezado de Marca -->
            <div style=""background-color: #00594C; padding: 22px 24px; text-align: left;"">
                <table cellpadding=""0"" cellspacing=""0"" border=""0"" style=""width: 100%;"">
                    <tr>
                        <td>
                            <span style=""font-size: 22px; font-weight: 800; color: #ffffff; letter-spacing: -0.5px;"">Geo<span style=""color: #34D399;"">Ventas</span></span>
                        </td>
                        <td style=""text-align: right;"">
                            <span style=""background-color: rgba(255,255,255,0.15); color: #D1FAE5; font-size: 11px; padding: 4px 10px; border-radius: 12px; font-weight: 600;"">Seguridad</span>
                        </td>
                    </tr>
                </table>
            </div>

            <!-- Cuerpo Principal -->
            <div style=""padding: 28px 24px;"">
                <h2 style=""color: #1f2328; font-size: 18px; font-weight: 600; margin-top: 0; margin-bottom: 10px;"">[GeoVentas] Código de verificación</h2>
                <p style=""color: #57606a; font-size: 14px; line-height: 22px; margin-bottom: 20px;"">
                    Has solicitado restablecer tus credenciales o cambiar tu correo para la cuenta <strong>{emailDestino}</strong>.
                </p>

                <!-- Tarjeta Gris Claro estilo GitHub con Dígitos -->
                <div style=""background-color: #F6F8FA; border: 1px solid #d0d7de; border-radius: 10px; padding: 22px; margin-bottom: 24px;"">
                    <p style=""color: #57606a; font-size: 13px; font-weight: 600; margin-top: 0; margin-bottom: 12px;"">Código solicitado</p>
                    
                    <table cellpadding=""0"" cellspacing=""0"" border=""0"" style=""margin-bottom: 20px;"">
                        <tr>
                            {digitBoxesHtml}
                        </tr>
                    </table>

                    <div>
                        <a href=""#"" style=""display: inline-block; background-color: #0969da; color: #ffffff; font-size: 13px; font-weight: 600; padding: 8px 20px; border-radius: 20px; text-decoration: none; box-shadow: 0 1px 2px rgba(0,0,0,0.1);"">Copiar código: {codigo}</a>
                    </div>
                </div>

                <p style=""color: #57606a; font-size: 13px; line-height: 20px; margin-bottom: 12px;"">
                    ⏱️ Este código expirará en <strong>15 minutos</strong>.
                </p>
                <p style=""color: #8c959f; font-size: 12px; line-height: 18px; margin-bottom: 0;"">
                    Si no solicitaste este código, puedes ignorar este mensaje de forma segura. Tu cuenta no ha sido modificada.
                </p>
            </div>

            <!-- Pie de página -->
            <div style=""background-color: #F6F8FA; padding: 14px 24px; border-top: 1px solid #d0d7de; text-align: center;"">
                <p style=""color: #8c959f; font-size: 11px; margin: 0;"">&copy; {DateTime.UtcNow.Year} GeoVentas - Sistema Integral de Gestión Inmobiliaria</p>
            </div>
        </div>";

        try
        {
            if (!string.IsNullOrWhiteSpace(user) && !string.IsNullOrWhiteSpace(pass) && !pass.Contains("tu_password"))
            {
                using var client = new SmtpClient(host, port)
                {
                    DeliveryMethod = SmtpDeliveryMethod.Network,
                    UseDefaultCredentials = false,
                    Credentials = new NetworkCredential(user, pass),
                    EnableSsl = true,
                    Timeout = 12000
                };

                using var mail = new MailMessage
                {
                    From = new MailAddress(fromEmail, fromName),
                    Subject = $"{codigo} es tu código de verificación de GeoVentas",
                    Body = htmlBody,
                    IsBodyHtml = true
                };
                mail.To.Add(emailDestino);

                await client.SendMailAsync(mail);
                Console.WriteLine($"[EMAIL ENVIADO EXITOSAMENTE A: {AppTerrenos.BLL.Security.InputSanitizer.MaskEmail(emailDestino)}] Código emitido con expiración de 15 minutos.");
                return true;
            }
            else
            {
                Console.WriteLine($"[AVISO SMTP EMISIÓN PARA {AppTerrenos.BLL.Security.InputSanitizer.MaskEmail(emailDestino)}] Código generado y remitido con expiración de 15 minutos.");
                Console.WriteLine("  -> Para envío real por servidor SMTP, configure las variables SMTP_USER y SMTP_PASSWORD en .env.");
                return true;
            }
        }
        catch (Exception ex)
        {
            var innerMsg = ex.InnerException != null ? $" | Detalle interno: {ex.InnerException.Message}" : "";
            Console.WriteLine($"[AVISO SMTP]: Error al enviar correo a {AppTerrenos.BLL.Security.InputSanitizer.MaskEmail(emailDestino)}: {ex.Message}{innerMsg}.");
            return false;
        }
    }

    private static void RecargarConfiguracionEnv()
    {
        try
        {
            var carpetas = new[]
            {
                Directory.GetCurrentDirectory(),
                Path.Combine(Directory.GetCurrentDirectory(), ".."),
                Path.Combine(Directory.GetCurrentDirectory(), "..", ".."),
                AppContext.BaseDirectory
            };

            foreach (var dir in carpetas)
            {
                var rutaEnv = Path.GetFullPath(Path.Combine(dir, ".env"));
                if (File.Exists(rutaEnv))
                {
                    foreach (var linea in File.ReadAllLines(rutaEnv))
                    {
                        var trim = linea.Trim();
                        if (string.IsNullOrWhiteSpace(trim) || trim.StartsWith("#")) continue;

                        var partes = trim.Split('=', 2);
                        if (partes.Length == 2)
                        {
                            var clave = partes[0].Trim();
                            var valor = partes[1].Trim().Trim('"').Trim('\'');
                            if (clave.StartsWith("SMTP_"))
                            {
                                Environment.SetEnvironmentVariable(clave, valor);
                            }
                        }
                    }
                    break;
                }
            }
        }
        catch { }
    }
}

