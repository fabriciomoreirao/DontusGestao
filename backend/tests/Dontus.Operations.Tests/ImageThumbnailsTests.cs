using System.Text;
using Dontus.Operations.Infrastructure;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging.Abstractions;
using SkiaSharp;

namespace Dontus.Operations.Tests;

public sealed class ImageThumbnailsTests : IDisposable
{
    private readonly string root = Path.Combine(Path.GetTempPath(), $"dontus-thumbnail-test-{Guid.NewGuid():N}");
    private ImageThumbnails Thumbnails => new(new ConfigurationBuilder()
        .AddInMemoryCollection(new Dictionary<string, string?> { ["ImageThumbnails:Path"] = root }).Build(),
        NullLogger<ImageThumbnails>.Instance);

    [Theory]
    [InlineData(null, null)]
    [InlineData(0, null)]
    [InlineData(40, 96)]
    [InlineData(300, 384)]
    [InlineData(640, 640)]
    [InlineData(5000, 1280)]
    public void Requested_widths_snap_to_a_fixed_set(int? requested, int? expected) =>
        Assert.Equal(expected, ImageThumbnails.Normalize(requested));

    [Fact]
    public async Task A_large_photo_becomes_a_small_webp_kept_on_disk()
    {
        var jpeg = Jpeg(2400, 1200, quality: 95);
        var thumbnails = Thumbnails;

        var path = await thumbnails.FromBytesAsync("user-photo:a:1", jpeg, 384, CancellationToken.None);

        Assert.NotNull(path);
        using var codec = SKCodec.Create(path);
        Assert.Equal(SKEncodedImageFormat.Webp, codec.EncodedFormat);
        Assert.Equal(384, codec.Info.Width);
        Assert.Equal(192, codec.Info.Height);
        Assert.True(new FileInfo(path).Length < jpeg.Length / 10);
        Assert.Equal(path, thumbnails.Cached("user-photo:a:1", 384));
        Assert.Null(thumbnails.Cached("user-photo:a:2", 384));
    }

    private const int MinStripeContrast = 225;

    [Fact]
    public async Task A_large_jpeg_is_never_decoded_smaller_than_the_output_and_keeps_fine_detail()
    {
        // 1254 -> 384 is where the codec's nearest n/8 (2/8 = 314px) used to be upscaled, washing out detail.
        using var surface = SKSurface.Create(new SKImageInfo(1254, 1254));
        surface.Canvas.Clear(SKColors.White);
        using (var black = new SKPaint { Color = SKColors.Black })
            for (var x = 0; x < 1254; x += 14) surface.Canvas.DrawRect(x, 0, 7, 1254, black);
        using var source = surface.Snapshot();
        var jpeg = source.Encode(SKEncodedImageFormat.Jpeg, 95).ToArray();

        var path = await Thumbnails.FromBytesAsync("detail", jpeg, 384, CancellationToken.None);

        Assert.NotNull(path);
        using var bitmap = SKBitmap.Decode(path);
        Assert.Equal(384, bitmap.Width);
        // Average swing between neighbouring stripes along one row: washed-out detail gives a low value.
        var row = Enumerable.Range(100, 180).Select(x => (int)bitmap.GetPixel(x, 192).Red).ToArray();
        var contrast = Enumerable.Range(0, row.Length - 4)
            .Average(i => row.Skip(i).Take(4).Max() - row.Skip(i).Take(4).Min());
        Assert.True(contrast >= MinStripeContrast, $"contraste das listras: {contrast:F0}");
    }

    [Theory]
    [InlineData(SKEncodedImageFormat.Png, "VP8L")]
    [InlineData(SKEncodedImageFormat.Jpeg, "VP8 ")]
    public async Task Screenshots_keep_every_pixel_and_photos_stay_lossy(SKEncodedImageFormat format, string chunk)
    {
        // Screenshots and logos arrive as PNG: lossy WebP smears text, so they must come out lossless (VP8L).
        using var surface = SKSurface.Create(new SKImageInfo(1600, 900));
        surface.Canvas.Clear(SKColors.White);
        var random = new Random(3);
        using (var ink = new SKPaint())
            for (var i = 0; i < 4000; i++)
            {
                ink.Color = new SKColor((byte)random.Next(256), (byte)random.Next(256), (byte)random.Next(256));
                surface.Canvas.DrawRect(random.Next(1600), random.Next(900), 3, 9, ink);
            }
        using var source = surface.Snapshot();
        var bytes = source.Encode(format, 95).ToArray();

        var path = await Thumbnails.FromBytesAsync($"format-{format}", bytes, 768, CancellationToken.None);

        Assert.NotNull(path);
        var header = File.ReadAllBytes(path).AsSpan(12, 4);
        Assert.Equal(chunk, Encoding.ASCII.GetString(header));
    }

    [Fact]
    public async Task A_small_image_is_served_as_the_original()
    {
        Assert.Null(await Thumbnails.FromBytesAsync("small", Jpeg(200, 100, quality: 80), 384, CancellationToken.None));
    }

    [Fact]
    public async Task Bytes_that_are_not_an_image_fall_back_to_the_original()
    {
        Assert.Null(await Thumbnails.FromBytesAsync("broken", [1, 2, 3, 4, 5], 384, CancellationToken.None));
    }

    [Fact]
    public async Task Exif_rotation_from_a_phone_is_applied_before_the_metadata_is_dropped()
    {
        // Stored 800x400 with the left half red; orientation 6 means "rotate 90° clockwise to display".
        var jpeg = WithExifOrientation(Jpeg(800, 400, quality: 95), 6);

        var path = await Thumbnails.FromBytesAsync("rotated", jpeg, 96, CancellationToken.None);

        Assert.NotNull(path);
        using var bitmap = SKBitmap.Decode(path);
        Assert.Equal(96, bitmap.Width);
        Assert.Equal(192, bitmap.Height);
        var top = bitmap.GetPixel(48, 10);
        var bottom = bitmap.GetPixel(48, 182);
        Assert.True(top.Red > 200 && top.Blue < 60, $"topo deveria ser vermelho, veio {top}");
        Assert.True(bottom.Blue > 200 && bottom.Red < 60, $"base deveria ser azul, veio {bottom}");
    }

    private static byte[] Jpeg(int width, int height, int quality, bool noise = true)
    {
        using var surface = SKSurface.Create(new SKImageInfo(width, height));
        surface.Canvas.Clear(SKColors.Blue);
        using (var red = new SKPaint { Color = SKColors.Red })
            surface.Canvas.DrawRect(0, 0, width / 2f, height, red);
        // Noise keeps the JPEG from being trivially small, like a real photo.
        var random = new Random(7);
        using (var dot = new SKPaint())
            for (var i = 0; noise && i < width * height / 200; i++)
            {
                var x = random.Next(width);
                dot.Color = x < width / 2 ? new SKColor(255, (byte)random.Next(40), 0) : new SKColor(0, (byte)random.Next(40), 255);
                surface.Canvas.DrawPoint(x, random.Next(height), dot);
            }
        using var image = surface.Snapshot();
        return image.Encode(SKEncodedImageFormat.Jpeg, quality).ToArray();
    }

    /// <summary>Inserts a minimal EXIF APP1 segment (big-endian TIFF, single Orientation tag) after SOI.</summary>
    private static byte[] WithExifOrientation(byte[] jpeg, ushort orientation)
    {
        byte[] tiff = [0x4D, 0x4D, 0x00, 0x2A, 0x00, 0x00, 0x00, 0x08, 0x00, 0x01,
            0x01, 0x12, 0x00, 0x03, 0x00, 0x00, 0x00, 0x01, (byte)(orientation >> 8), (byte)orientation, 0x00, 0x00,
            0x00, 0x00, 0x00, 0x00];
        byte[] header = [.. "Exif"u8, 0x00, 0x00];
        var length = 2 + header.Length + tiff.Length;
        byte[] segment = [0xFF, 0xE1, (byte)(length >> 8), (byte)length, .. header, .. tiff];
        return [.. jpeg[..2], .. segment, .. jpeg[2..]];
    }

    public void Dispose()
    {
        if (Directory.Exists(root)) Directory.Delete(root, recursive: true);
    }
}
