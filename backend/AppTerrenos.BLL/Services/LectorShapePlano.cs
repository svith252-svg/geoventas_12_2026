using System.IO.Compression;
using System.Text;
using System.Text.Json;
using AppTerrenos.Entities.DTOs;
using NetTopologySuite.Geometries;
using ProjNet.CoordinateSystems;
using ProjNet.CoordinateSystems.Transformations;

namespace AppTerrenos.BLL.Services;

public static class LectorShapePlano
{
    public static ResultadoProcesamientoPlanoDto Leer(string ruta, string archivoId)
    {
        using var zip = ZipFile.OpenRead(ruta);
        var shapes = zip.Entries.Where(e => e.FullName.EndsWith(".shp", StringComparison.OrdinalIgnoreCase)).ToList();
        if (shapes.Count != 1) throw new InvalidDataException("El ZIP debe contener un único shapefile para evitar omitir capas.");
        var shp = shapes[0];
        var stem = shp.FullName[..^4];
        ZipArchiveEntry Componente(string ext) => zip.Entries.SingleOrDefault(e => e.FullName.Equals(stem + ext, StringComparison.OrdinalIgnoreCase))
            ?? throw new InvalidDataException($"Falta el componente {ext} del shapefile '{stem}'.");
        using var prjReader = new StreamReader(Componente(".prj").Open());
        var wkt = prjReader.ReadToEnd();
        var crs = new CoordinateSystemFactory().CreateFromWkt(wkt);
        var toWgs84 = new CoordinateTransformationFactory().CreateFromCoordinateSystems(crs, GeographicCoordinateSystem.WGS84).MathTransform;
        var data = LeerEntrada(shp);
        var shx = LeerEntrada(Componente(".shx"));
        var dbf = LeerEntrada(Componente(".dbf"));
        if (dbf.Length < 33) throw new InvalidDataException("DBF incompleto.");
        var encoding = Encoding.Latin1;
        var cpg = zip.Entries.SingleOrDefault(e => e.FullName.Equals(stem + ".cpg", StringComparison.OrdinalIgnoreCase));
        if (cpg != null)
        {
            using var reader = new StreamReader(cpg.Open());
            var value = reader.ReadToEnd().Trim();
            Encoding.RegisterProvider(CodePagesEncodingProvider.Instance);
            encoding = value.Equals("UTF-8", StringComparison.OrdinalIgnoreCase) || value == "65001" ? Encoding.UTF8 :
                int.TryParse(value, out var code) ? Encoding.GetEncoding(code) : Encoding.GetEncoding(value);
        }
        else if (dbf.Skip(BitConverter.ToUInt16(dbf, 8)).Any(b => b >= 128)) throw new InvalidDataException("Incluya el archivo .cpg que declara la codificación del DBF para conservar sus textos.");
        var rows = LeerDbf(dbf, encoding);
        if (data.Length < 100 || Big(data, 0) != 9994 || Big(data, 24) * 2L != data.Length || BitConverter.ToInt32(data, 28) != 1000)
            throw new InvalidDataException("La cabecera o longitud SHP no es válida.");
        if (shx.Length < 100 || Big(shx, 0) != 9994 || (shx.Length - 100) % 8 != 0 || (shx.Length - 100) / 8 != rows.Count)
            throw new InvalidDataException("El índice SHX y los registros DBF no coinciden.");
        var result = new ResultadoProcesamientoPlanoDto { ArchivoId = archivoId, CapasDisponibles = new() { stem } };
        int offset = 100, record = 0;
        while (offset < data.Length)
        {
            if (offset + 12 > data.Length || record >= rows.Count) throw new InvalidDataException("Registro SHP truncado.");
            var bytes = checked(Big(data, offset + 4) * 2); var start = offset + 8;
            if (bytes < 4 || start + (long)bytes > data.Length) throw new InvalidDataException("Longitud de registro SHP inválida.");
            if (Big(shx, 100 + record * 8) * 2L != offset || Big(shx, 104 + record * 8) * 2L != bytes)
                throw new InvalidDataException("El índice SHX no corresponde a los registros SHP.");
            var attrs = rows[record++]; var shapeType = BitConverter.ToInt32(data, start);
            offset = start + bytes;
            if (shapeType == 0 || attrs == null) { result.Advertencias.Add($"Registro {record}: geometría nula o registro DBF eliminado, conservado en el original."); continue; }
            if (shapeType is not (5 or 15 or 25)) throw new InvalidDataException("El shapefile debe contener polígonos (Polygon, PolygonZ o PolygonM).");
            if (bytes < 44) throw new InvalidDataException("Registro poligonal SHP incompleto.");
            var parts = BitConverter.ToInt32(data, start + 36); var count = BitConverter.ToInt32(data, start + 40);
            if (parts < 1 || count < 4 || parts > count || 44L + parts * 4L + count * 16L > bytes)
                throw new InvalidDataException("La tabla de partes o puntos SHP está dañada.");
            var pointsStart = start + 44 + parts * 4;
            var zStart = pointsStart + count * 16 + 16;
            if (shapeType == 15 && zStart + count * 8L > offset) throw new InvalidDataException("Las elevaciones SHP están truncadas.");
            var rings = new List<List<Punto2DDto>>();
            for (var part = 0; part < parts; part++)
            {
                var from = BitConverter.ToInt32(data, start + 44 + part * 4);
                var to = part + 1 < parts ? BitConverter.ToInt32(data, start + 48 + part * 4) : count;
                if ((part == 0 && from != 0) || from < 0 || to > count || to - from < 4) throw new InvalidDataException("Anillo SHP inválido.");
                var ring = new List<Punto2DDto>();
                for (var i = from; i < to; i++) ring.Add(new Punto2DDto { X = BitConverter.ToDouble(data, pointsStart + i * 16), Y = BitConverter.ToDouble(data, pointsStart + i * 16 + 8), Z = shapeType == 15 ? BitConverter.ToDouble(data, zStart + i * 8) : 0 });
                GeometriaPlano.ValidarPuntos(ring);
                if (ring[0].X != ring[^1].X || ring[0].Y != ring[^1].Y) throw new InvalidDataException("Anillo SHP abierto.");
                rings.Add(ring);
            }
            var polygons = rings.Select(r => new Polygon(new LinearRing(r.Select(p => new Coordinate(p.X, p.Y)).ToArray()))).ToList();
            if (polygons.Any(p => !p.IsValid)) throw new InvalidDataException("Un anillo SHP se cruza.");
            var depth = polygons.Select((p, i) => polygons.Where((q, j) => i != j && q.Area > p.Area && q.Covers(p)).Count()).ToArray();
            var exteriores = Enumerable.Range(0, rings.Count).Where(i => depth[i] % 2 == 0).ToList();
            string? Campo(params string[] keys) => attrs.FirstOrDefault(p => keys.Any(k => k.Equals(p.Key, StringComparison.OrdinalIgnoreCase))).Value;
            var partesLote = new List<LoteDetectadoDto>();
            for (var part = 0; part < exteriores.Count; part++)
            {
                var i = exteriores[part];
                var indices = new[] { i }.Concat(Enumerable.Range(0, rings.Count).Where(j => depth[j] == depth[i] + 1 && polygons[i].Covers(polygons[j]))).ToList();
                var originals = indices.Select(j => rings[j]).ToList();
                var geographic = originals.Select(r => r.Select(p => CoordenadasPlano.Proyectar(p, toWgs84)).ToList()).ToList();
                var numero = Campo("numero", "lote", "nombre", "name", "id") ?? record.ToString();
                var lote = LectorDatosPlano.AgregarPoligono(result, geographic, true, numero, Campo("manzana", "mz", "block") ?? "Sin manzana");
                partesLote.Add(lote);
                lote.VerticesOriginales = originals[0]; lote.AnillosOriginales = originals;
                lote.PropiedadesOriginales = attrs.ToDictionary(p => p.Key, p => JsonSerializer.SerializeToElement(p.Value));
                lote.PropiedadesOriginales["_crsWkt"] = JsonSerializer.SerializeToElement(wkt);
                if (Campo("precio", "price") is { Length: > 0 } textoPrecio)
                {
                    if (!decimal.TryParse(textoPrecio, System.Globalization.NumberStyles.Float, System.Globalization.CultureInfo.InvariantCulture, out var precio)) throw new InvalidDataException("Precio inválido en DBF.");
                    lote.PrecioSoles = precio; lote.PrecioDefinido = true;
                }
                if (Campo("estado", "status") is { Length: > 0 } estado) lote.Estado = LectorDatosPlano.ValidarEstado(estado);
            }
            LectorDatosPlano.UnirPartes(result, partesLote);
        }
        if (record != rows.Count) throw new InvalidDataException("El número de registros SHP y DBF no coincide.");
        return LectorDatosPlano.Finalizar(result);
    }

    public static byte[] LeerEntrada(ZipArchiveEntry entry)
    {
        if (entry.Length > PlanoService.TamanoMaximoBytes) throw new InvalidDataException("Un componente descomprimido supera los 50 MB.");
        using var input = entry.Open(); using var output = new MemoryStream();
        var buffer = new byte[81920]; int read;
        while ((read = input.Read(buffer, 0, buffer.Length)) > 0)
        {
            if (output.Length + read > PlanoService.TamanoMaximoBytes) throw new InvalidDataException("El componente descomprimido supera los 50 MB.");
            output.Write(buffer, 0, read);
        }
        return output.ToArray();
    }

    private static List<Dictionary<string, string>?> LeerDbf(byte[] data, Encoding encoding)
    {
        if (data.Length < 33) throw new InvalidDataException("DBF incompleto.");
        var count = BitConverter.ToInt32(data, 4); var header = BitConverter.ToUInt16(data, 8); var length = BitConverter.ToUInt16(data, 10);
        if (count < 0 || header < 33 || length < 1 || header + (long)length * count > data.Length) throw new InvalidDataException("DBF truncado.");
        var fields = new List<(string Name, int Length)>();
        for (var o = 32; o + 32 <= header && data[o] != 0x0d; o += 32)
        {
            if (!"CNFDL".Contains((char)data[o + 11])) throw new InvalidDataException("El DBF contiene campos binarios o memo. Exporte sus atributos como campos de texto o numéricos.");
            fields.Add((encoding.GetString(data, o, 11).TrimEnd('\0', ' '), data[o + 16]));
        }
        if (fields.Sum(f => f.Length) + 1 != length) throw new InvalidDataException("La estructura DBF no coincide con la longitud de fila.");
        var rows = new List<Dictionary<string, string>?>();
        for (var i = 0; i < count; i++)
        {
            var pos = header + i * length;
            if (data[pos++] == (byte)'*') { rows.Add(null); continue; }
            var row = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
            foreach (var f in fields) { row.Add(f.Name, encoding.GetString(data, pos, f.Length).Trim()); pos += f.Length; }
            rows.Add(row);
        }
        return rows;
    }

    private static int Big(byte[] data, int offset) => System.Buffers.Binary.BinaryPrimitives.ReadInt32BigEndian(data.AsSpan(offset, 4));
}
