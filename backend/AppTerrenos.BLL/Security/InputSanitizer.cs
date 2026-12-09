using System.Net;
using System.Text.RegularExpressions;

namespace AppTerrenos.BLL.Security;

public static class InputSanitizer
{
    private static readonly Regex ScriptPattern = new(@"<script[^>]*>[\s\S]*?</script>", RegexOptions.IgnoreCase | RegexOptions.Compiled);
    private static readonly Regex HtmlTagPattern = new(@"<[^>]+>", RegexOptions.Compiled);
    private static readonly Regex JavascriptProtocol = new(@"javascript\s*:", RegexOptions.IgnoreCase | RegexOptions.Compiled);

    /// <summary>
    /// Sanitiza una cadena de texto para evitar ataques XSS almacenado (Stored XSS).
    /// Elimina etiquetas script, protocolos javascript: y codifica caracteres peligrosos.
    /// </summary>
    public static string? SanitizeText(string? input)
    {
        if (string.IsNullOrWhiteSpace(input)) return input;

        var sanitized = ScriptPattern.Replace(input, string.Empty);
        sanitized = JavascriptProtocol.Replace(sanitized, string.Empty);

        // Codificación HTML para caracteres de control peligrosos sin alterar caracteres normales
        sanitized = WebUtility.HtmlEncode(sanitized);

        return sanitized.Trim();
    }

    /// <summary>
    /// Elimina cualquier etiqueta HTML dejando únicamente texto plano limpio.
    /// Ideal para nombres de personas, códigos de lote, conceptos financieros y DNI/RUC.
    /// </summary>
    public static string? StripHtml(string? input)
    {
        if (string.IsNullOrWhiteSpace(input)) return input;

        var withoutScripts = ScriptPattern.Replace(input, string.Empty);
        var plain = HtmlTagPattern.Replace(withoutScripts, string.Empty);
        return WebUtility.HtmlDecode(plain).Trim();
    }

    /// <summary>
    /// Sanitiza texto plano eliminando HTML y scripts maliciosos.
    /// </summary>
    public static string Sanitize(string? input)
    {
        return StripHtml(input) ?? string.Empty;
    }

    /// <summary>
    /// Enmascara una dirección de correo para prevenir fuga de datos en logs de auditoría y diagnósticos.
    /// Ej: "elvisdelaguila@gmail.com" -> "e***a@gmail.com"
    /// </summary>
    public static string MaskEmail(string? email)
    {
        if (string.IsNullOrWhiteSpace(email)) return "[VACÍO]";
        var parts = email.Trim().Split('@');
        if (parts.Length != 2) return "***";

        var name = parts[0];
        var domain = parts[1];

        if (name.Length <= 2)
        {
            return $"{name[0]}***@{domain}";
        }

        return $"{name[0]}***{name[^1]}@{domain}";
    }

    /// <summary>
    /// Enmascara un número de DNI o documento de identidad en logs.
    /// Ej: "72345678" -> "*****678"
    /// </summary>
    public static string MaskDni(string? dni)
    {
        if (string.IsNullOrWhiteSpace(dni)) return "[VACÍO]";
        var trimmed = dni.Trim();
        if (trimmed.Length <= 3) return "***";
        return new string('*', trimmed.Length - 3) + trimmed[^3..];
    }
}
