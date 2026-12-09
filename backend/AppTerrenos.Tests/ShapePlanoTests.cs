using System.IO.Compression;
using System.Text;
using AppTerrenos.BLL.Services;
using ProjNet.CoordinateSystems;
using Xunit;

namespace AppTerrenos.Tests;

public class ShapePlanoTests
{
    [Theory]
    [InlineData(false)] [InlineData(true)]
    public void LeeTodasLasPartesYHuecosSinCambiarNumero(bool dosExteriores)
    {
        var path = CrearZip(dosExteriores);
        try
        {
            var result = LectorShapePlano.Leer(path, "test");
            var lote = Assert.Single(result.Lotes);
            Assert.Equal("001", lote.Numero); Assert.Equal("Z", lote.ManzanaNombre);
            Assert.Equal(500000, lote.VerticesOriginales![0].X);
            Assert.Equal("UTM_18S", result.SistemaCoordenadas);
            Assert.InRange(lote.AreaM2, dosExteriores ? 195.999 : 95.999, dosExteriores ? 196.001 : 96.001);
            if (dosExteriores) { Assert.Equal(2, lote.Partes.Count); Assert.Single(lote.Partes[0].Huecos); }
            else Assert.Single(lote.Huecos);
        }
        finally { File.Delete(path); }
    }

    private static string CrearZip(bool dosExteriores)
    {
        var rings = new List<(double X, double Y)[]> {
            new[] {(500000d,8660000d),(500010d,8660000d),(500010d,8660010d),(500000d,8660010d),(500000d,8660000d)},
            new[] {(500002d,8660002d),(500004d,8660002d),(500004d,8660004d),(500002d,8660004d),(500002d,8660002d)}
        };
        if (dosExteriores) rings.Add(new[] {(500020d,8660000d),(500030d,8660000d),(500030d,8660010d),(500020d,8660010d),(500020d,8660000d)});
        var count = rings.Sum(r => r.Length); var content = 44 + rings.Count * 4 + count * 16;
        using var shp = new MemoryStream(); using var shx = new MemoryStream();
        void Big(BinaryWriter w, int n) { Span<byte> bytes = stackalloc byte[4]; System.Buffers.Binary.BinaryPrimitives.WriteInt32BigEndian(bytes,n); w.Write(bytes); }
        void Header(BinaryWriter w, int length)
        {
            Big(w,9994); for (var i=0;i<5;i++) Big(w,0); Big(w,length/2); w.Write(1000); w.Write(5);
            w.Write(500000d); w.Write(8660000d); w.Write(500030d); w.Write(8660010d);
            for (var i=0;i<4;i++) w.Write(0d);
        }
        using (var w = new BinaryWriter(shp, Encoding.UTF8, true))
        {
            Header(w,108+content); Big(w,1); Big(w,content/2); w.Write(5);
            w.Write(500000d); w.Write(8660000d); w.Write(500030d); w.Write(8660010d);
            w.Write(rings.Count); w.Write(count); var start=0;
            foreach (var r in rings) { w.Write(start); start+=r.Length; }
            foreach (var p in rings.SelectMany(r => r)) { w.Write(p.X); w.Write(p.Y); }
        }
        using (var w = new BinaryWriter(shx, Encoding.UTF8, true)) { Header(w,108); Big(w,50); Big(w,content/2); }
        var dbf = new byte[119]; dbf[0]=3; BitConverter.GetBytes(1).CopyTo(dbf,4);
        BitConverter.GetBytes((ushort)97).CopyTo(dbf,8); BitConverter.GetBytes((ushort)21).CopyTo(dbf,10);
        Encoding.ASCII.GetBytes("LOTE").CopyTo(dbf,32); dbf[43]=(byte)'C'; dbf[48]=10;
        Encoding.ASCII.GetBytes("MANZANA").CopyTo(dbf,64); dbf[75]=(byte)'C'; dbf[80]=10;
        dbf[96]=0x0d; Encoding.ASCII.GetBytes(" 001       Z         ").CopyTo(dbf,97); dbf[^1]=0x1a;
        var path = Path.Combine(Path.GetTempPath(), $"shape_prueba_{Guid.NewGuid():N}.zip");
        using (var zip = ZipFile.Open(path, ZipArchiveMode.Create))
        {
            void Entry(string name, byte[] data) { using var s = zip.CreateEntry(name).Open(); s.Write(data); }
            Entry("parcelas.shp",shp.ToArray()); Entry("parcelas.shx",shx.ToArray()); Entry("parcelas.dbf",dbf);
            Entry("parcelas.prj",Encoding.UTF8.GetBytes(ProjectedCoordinateSystem.WGS84_UTM(18,false).WKT));
        }
        return path;
    }
}
