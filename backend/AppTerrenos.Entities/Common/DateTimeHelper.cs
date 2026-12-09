namespace AppTerrenos.Entities.Common;

public static class DateTimeHelper
{
    private static readonly TimeZoneInfo PeruTimeZone;

    static DateTimeHelper()
    {
        try
        {
            PeruTimeZone = TimeZoneInfo.FindSystemTimeZoneById("SA Pacific Standard Time");
        }
        catch
        {
            try
            {
                PeruTimeZone = TimeZoneInfo.FindSystemTimeZoneById("America/Lima");
            }
            catch
            {
                PeruTimeZone = TimeZoneInfo.Local;
            }
        }
    }

    /// <summary>
    /// Retorna la fecha y hora oficial del servidor en hora local de Perú (UTC-5).
    /// </summary>
    public static DateTime AhoraPeru()
    {
        return TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow, PeruTimeZone);
    }
}
