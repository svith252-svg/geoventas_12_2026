using System;
using System.IO;
using System.Linq;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using AppTerrenos.Entities.Common;
using AppTerrenos.DAL.ApplicationBlocks;
using System.Data;
using Microsoft.Extensions.Configuration;

namespace AppTerrenos.API.Controllers;

[ApiController]
[AllowAnonymous]
[Route("api/[controller]")]
public class ImagenesController : ControllerBase
{
    private readonly IWebHostEnvironment _env;
    private readonly string _connectionString;

    private static readonly string[] ExtensionesPermitidas = { ".jpg", ".jpeg", ".png", ".webp", ".svg", ".gif" };

    public ImagenesController(IWebHostEnvironment env, IConfiguration configuration)
    {
        _env = env;
        _connectionString = configuration.GetConnectionString("DefaultConnection")
            ?? configuration.GetConnectionString("SqlServerConnection")
            ?? string.Empty;
    }

    private string NormalizarCategoria(string categoria)
    {
        var c = (categoria ?? string.Empty).Trim().ToLowerInvariant();
        return c switch
        {
            "cliente" or "clientes" => "clientes",
            "asesor" or "asesores" => "asesores",
            "proyecto" or "proyectos" => "proyectos",
            "empresa" or "empresas" => "empresa",
            _ => "otros"
        };
    }

    private string ObtenerRutaCarpeta(string categoriaNormalizada)
    {
        var basePath = Path.Combine(_env.ContentRootPath, "uploads", categoriaNormalizada);
        if (!Directory.Exists(basePath))
        {
            Directory.CreateDirectory(basePath);
        }
        return basePath;
    }

    private string ObtenerMimeType(string extension)
    {
        return extension.ToLowerInvariant() switch
        {
            ".jpg" or ".jpeg" => "image/jpeg",
            ".png" => "image/png",
            ".webp" => "image/webp",
            ".svg" => "image/svg+xml",
            ".gif" => "image/gif",
            _ => "application/octet-stream"
        };
    }

    /// <summary>
    /// Recupera la imagen asociada al ID del registro en la categoría compartida correspondiente.
    /// Nombre de archivo: {id}.ext
    /// </summary>
    [HttpGet("{categoria}/{id}")]
    public IActionResult ObtenerImagen(string categoria, string id)
    {
        if (string.IsNullOrWhiteSpace(id)) return BadRequest("ID no válido");
        var cat = NormalizarCategoria(categoria);
        var safeId = Path.GetFileNameWithoutExtension(id);
        var carpeta = ObtenerRutaCarpeta(cat);

        var archivos = Directory.GetFiles(carpeta, $"{safeId}.*");
        if (archivos.Length == 0)
        {
            return NotFound(new { success = false, message = $"No se encontró imagen para {cat} con ID {id}" });
        }

        var archivo = archivos[0];
        var ext = Path.GetExtension(archivo);
        var mime = ObtenerMimeType(ext);

        return PhysicalFile(archivo, mime, enableRangeProcessing: true);
    }

    /// <summary>
    /// Devuelve información y URL pública de la imagen de un registro por su ID.
    /// </summary>
    [HttpGet("{categoria}/{id}/info")]
    public IActionResult ObtenerInfo(string categoria, string id)
    {
        if (string.IsNullOrWhiteSpace(id)) return BadRequest("ID no válido");
        var cat = NormalizarCategoria(categoria);
        var safeId = Path.GetFileNameWithoutExtension(id);
        var carpeta = ObtenerRutaCarpeta(cat);

        var archivos = Directory.GetFiles(carpeta, $"{safeId}.*");
        if (archivos.Length == 0)
        {
            return Ok(new { exists = false, url = (string?)null, fileName = (string?)null });
        }

        var fileName = Path.GetFileName(archivos[0]);
        var url = $"/uploads/{cat}/{fileName}";
        var fi = new FileInfo(archivos[0]);

        return Ok(new
        {
            exists = true,
            url,
            fileName,
            bytes = fi.Length,
            ultimaModificacion = fi.LastWriteTimeUtc
        });
    }

    /// <summary>
    /// Guarda o reemplaza la imagen asociada a un ID de registro.
    /// El archivo se guarda estrictamente como {id}.ext para enlazar con la tabla correspondiente.
    /// </summary>
    [HttpPost("{categoria}/{id}")]
    [Consumes("multipart/form-data")]
    public async Task<IActionResult> SubirImagen(string categoria, string id, IFormFile? archivo)
    {
        if (string.IsNullOrWhiteSpace(id)) return BadRequest("ID requerido");
        if (archivo == null || archivo.Length == 0) return BadRequest("Debe enviar un archivo válido");

        var cat = NormalizarCategoria(categoria);
        var safeId = Path.GetFileNameWithoutExtension(id);
        var ext = Path.GetExtension(archivo.FileName).ToLowerInvariant();

        if (!ExtensionesPermitidas.Contains(ext))
        {
            return BadRequest($"Extensión no permitida. Formatos válidos: {string.Join(", ", ExtensionesPermitidas)}");
        }

        var carpeta = ObtenerRutaCarpeta(cat);

        // Eliminar archivos anteriores con cualquier extensión para el mismo ID
        var anteriores = Directory.GetFiles(carpeta, $"{safeId}.*");
        foreach (var ant in anteriores)
        {
            try { System.IO.File.Delete(ant); } catch { }
        }

        var nuevoNombre = $"{safeId}{ext}";
        var rutaDestino = Path.Combine(carpeta, nuevoNombre);

        using (var stream = new FileStream(rutaDestino, FileMode.Create))
        {
            await archivo.CopyToAsync(stream);
        }

        var publicUrl = $"/uploads/{cat}/{nuevoNombre}";

        // Enlazar automáticamente con la base de datos si aplica
        await ActualizarEnlaceBaseDatosAsync(cat, safeId, publicUrl);

        return Ok(new
        {
            success = true,
            url = publicUrl,
            fileName = nuevoNombre,
            categoria = cat,
            id = safeId
        });
    }

    public class SubirBase64Dto
    {
        public string? Base64 { get; set; }
        public string? Formato { get; set; } = "jpg";
    }

    /// <summary>
    /// Permite guardar imagen enviada en Base64 nombrada con el ID del registro.
    /// </summary>
    [HttpPost("{categoria}/{id}/base64")]
    public async Task<IActionResult> SubirBase64(string categoria, string id, [FromBody] SubirBase64Dto dto)
    {
        if (string.IsNullOrWhiteSpace(id)) return BadRequest("ID requerido");
        if (dto == null || string.IsNullOrWhiteSpace(dto.Base64)) return BadRequest("Base64 requerido");

        var cat = NormalizarCategoria(categoria);
        var safeId = Path.GetFileNameWithoutExtension(id);

        var ext = (dto.Formato ?? "jpg").Trim().ToLowerInvariant();
        if (!ext.StartsWith(".")) ext = "." + ext;
        if (!ExtensionesPermitidas.Contains(ext)) ext = ".jpg";

        var carpeta = ObtenerRutaCarpeta(cat);

        // Limpiar archivo anterior
        var anteriores = Directory.GetFiles(carpeta, $"{safeId}.*");
        foreach (var ant in anteriores)
        {
            try { System.IO.File.Delete(ant); } catch { }
        }

        var base64Clean = dto.Base64;
        if (base64Clean.Contains(","))
        {
            base64Clean = base64Clean.Substring(base64Clean.IndexOf(",") + 1);
        }

        var bytes = Convert.FromBase64String(base64Clean);
        var nuevoNombre = $"{safeId}{ext}";
        var rutaDestino = Path.Combine(carpeta, nuevoNombre);

        await System.IO.File.WriteAllBytesAsync(rutaDestino, bytes);
        var publicUrl = $"/uploads/{cat}/{nuevoNombre}";

        await ActualizarEnlaceBaseDatosAsync(cat, safeId, publicUrl);

        return Ok(new
        {
            success = true,
            url = publicUrl,
            fileName = nuevoNombre,
            categoria = cat,
            id = safeId
        });
    }

    /// <summary>
    /// Elimina la imagen de un registro por su ID.
    /// </summary>
    [HttpDelete("{categoria}/{id}")]
    public async Task<IActionResult> EliminarImagen(string categoria, string id)
    {
        if (string.IsNullOrWhiteSpace(id)) return BadRequest("ID requerido");
        var cat = NormalizarCategoria(categoria);
        var safeId = Path.GetFileNameWithoutExtension(id);
        var carpeta = ObtenerRutaCarpeta(cat);

        var anteriores = Directory.GetFiles(carpeta, $"{safeId}.*");
        foreach (var ant in anteriores)
        {
            try { System.IO.File.Delete(ant); } catch { }
        }

        await ActualizarEnlaceBaseDatosAsync(cat, safeId, null);

        return Ok(new { success = true, message = "Imagen eliminada exitosamente" });
    }

    private async Task ActualizarEnlaceBaseDatosAsync(string categoria, string id, string? url)
    {
        if (string.IsNullOrWhiteSpace(_connectionString)) return;

        try
        {
            if (categoria == "empresa" && int.TryParse(id, out var empresaId))
            {
                var sql = "UPDATE dbo.Empresa SET ImagenUrl = @Url WHERE Id = @Id;";
                var pUrl = SqlHelper.CreateParameter("@Url", (object?)url ?? DBNull.Value, DbType.String);
                var pId = SqlHelper.CreateParameter("@Id", empresaId, DbType.Int32);
                await SqlHelper.ExecuteNonQueryAsync(_connectionString, CommandType.Text, sql, new[] { pUrl, pId });
            }
            else if (categoria == "proyectos")
            {
                var sql = "UPDATE dbo.Proyectos SET ImagenUrl = @Url WHERE Id = @Id;";
                var pUrl = SqlHelper.CreateParameter("@Url", (object?)url ?? DBNull.Value, DbType.String);
                var pId = SqlHelper.CreateParameter("@Id", id, DbType.String);
                await SqlHelper.ExecuteNonQueryAsync(_connectionString, CommandType.Text, sql, new[] { pUrl, pId });
            }
        }
        catch
        {
            // Failsafe para evitar interrumpir la subida de imagen si la consulta opcional no aplica
        }
    }
}

