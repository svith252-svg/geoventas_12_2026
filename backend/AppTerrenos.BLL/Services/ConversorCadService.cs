using ACadSharp.IO;

namespace AppTerrenos.BLL.Services;

public class ProcesamientoDwgException : Exception
{
    public ProcesamientoDwgException(string mensaje, Exception innerException)
        : base(mensaje, innerException) { }
}

public class ConversorCadService
{
    public string ConvertirConACadSharp(string rutaDwgOriginal, string directorioDestino)
    {
        Directory.CreateDirectory(directorioDestino);
        var baseSinExt = Path.GetFileNameWithoutExtension(rutaDwgOriginal);
        var rutaDxfFinal = Path.Combine(directorioDestino, $"{baseSinExt}.dxf");

        var doc = DwgReader.Read(rutaDwgOriginal);
        if (doc == null)
        {
            throw new InvalidOperationException("El archivo DWG no contiene información interpretable.");
        }

        DxfWriter.Write(rutaDxfFinal, doc, false);

        if (!File.Exists(rutaDxfFinal) || new FileInfo(rutaDxfFinal).Length == 0)
        {
            throw new InvalidOperationException("No se pudo generar el archivo DXF a partir del plano DWG.");
        }

        return rutaDxfFinal;
    }

    public async Task<string> ConvertirDwgADxfAsync(
        string rutaDwgOriginal,
        string directorioDestino,
        CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();

        try
        {
            return await Task.Run(
                () => ConvertirConACadSharp(rutaDwgOriginal, directorioDestino),
                cancellationToken);
        }
        catch (OperationCanceledException) when (cancellationToken.IsCancellationRequested)
        {
            throw;
        }
        catch (Exception ex)
        {
            throw new ProcesamientoDwgException(
                $"No se pudo procesar automáticamente el archivo DWG con el lector integrado: {ex.Message}",
                ex);
        }
    }
}
