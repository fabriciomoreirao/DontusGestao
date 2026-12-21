using System.Security.Cryptography;
using System.Text;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using SkiaSharp;

namespace Dontus.Operations.Infrastructure;

/// <summary>
/// Reduced WebP copies of stored images, generated once per (source, width) and kept on disk.
/// Returns null whenever the original should be served instead (unsupported type, already small, decode failure).
/// </summary>
public sealed class ImageThumbnails(IConfiguration configuration, ILogger<ImageThumbnails> logger)
{
    public const string ContentType = "image/webp";
    public const int ProfileWidth = 384;
    /// <summary>Bump when the output changes: old files on disk are ignored and photo URLs change, so browsers refetch.</summary>
    public const int Revision = 3;
    private static readonly int[] Widths = [96, 192, 384, 640, 768, 1280];
    private const long MaxSourcePixels = 80_000_000;
    private readonly string root = configuration["ImageThumbnails:Path"] is { Length: > 0 } configured
        ? configured
        : Path.Combine(Path.GetTempPath(), "dontus-image-thumbnails");

    /// <summary>Snaps a requested width to a fixed set so callers cannot fill the disk with arbitrary sizes.</summary>
    public static int? Normalize(int? width) =>
        width is not > 0 ? null : Widths.FirstOrDefault(size => size >= width.Value, Widths[^1]);

    /// <summary>Animated GIFs and AVIF are served as-is; only these are re-encoded.</summary>
    public static bool Supports(string contentType) =>
        contentType.ToLowerInvariant() is "image/png" or "image/jpeg" or "image/webp";

    public string? Cached(string sourceKey, int width)
    {
        var path = PathFor(sourceKey, width);
        return File.Exists(path) ? path : null;
    }

    public Task<string?> FromFileAsync(string sourceKey, string sourcePath, int width, CancellationToken ct) =>
        CreateAsync(sourceKey, width, () => File.OpenRead(sourcePath), ct);

    public Task<string?> FromBytesAsync(string sourceKey, byte[] bytes, int width, CancellationToken ct) =>
        CreateAsync(sourceKey, width, () => new MemoryStream(bytes, writable: false), ct);

    private async Task<string?> CreateAsync(string sourceKey, int width, Func<Stream> open, CancellationToken ct)
    {
        var target = PathFor(sourceKey, width);
        if (File.Exists(target)) return target;
        byte[]? encoded;
        try
        {
            await using var source = open();
            encoded = Encode(source, width);
        }
        catch (Exception exception) when (exception is not OperationCanceledException)
        {
            logger.LogWarning(exception, "Falha ao gerar miniatura de {SourceKey}; servindo o original.", sourceKey);
            return null;
        }
        if (encoded is null) return null;
        Directory.CreateDirectory(Path.GetDirectoryName(target)!);
        var temporary = $"{target}.{Guid.NewGuid():N}.tmp";
        await File.WriteAllBytesAsync(temporary, encoded, ct);
        File.Move(temporary, target, overwrite: true);
        return target;
    }

    private static byte[]? Encode(Stream source, int width)
    {
        using var data = SKData.Create(source);
        if (data is null) return null;
        using var codec = SKCodec.Create(data);
        if (codec is null) return null;
        var info = codec.Info;
        if ((long)info.Width * info.Height > MaxSourcePixels) return null;
        // PNG is where screenshots, logos and printed text arrive: lossy WebP smears their edges and
        // colours (chroma subsampling), so those keep every pixel. Photos (JPEG/WebP) stay lossy.
        var lossless = codec.EncodedFormat == SKEncodedImageFormat.Png;
        var origin = codec.EncodedOrigin;
        var rotated = origin is SKEncodedOrigin.LeftTop or SKEncodedOrigin.RightTop
            or SKEncodedOrigin.RightBottom or SKEncodedOrigin.LeftBottom;
        var (shownWidth, shownHeight) = rotated ? (info.Height, info.Width) : (info.Width, info.Height);
        // Width drives the size; very tall images are also capped so a strip of screenshots stays light.
        var scale = Math.Min(1f, Math.Min(width / (float)shownWidth, width * 2f / shownHeight));
        if (scale >= 1f && origin == SKEncodedOrigin.TopLeft && data.Size <= 256 * 1024) return null;
        var outWidth = Math.Max(1, (int)Math.Round(shownWidth * scale));
        var outHeight = Math.Max(1, (int)Math.Round(shownHeight * scale));

        var (drawWidth, drawHeight) = rotated ? (outHeight, outWidth) : (outWidth, outHeight);

        // JPEGs can be decoded at n/8 of their size, which is much cheaper. The codec rounds to the
        // nearest n/8, which may be smaller than the output and would then be upscaled (blurry),
        // so take the smallest n/8 that still covers the output.
        var decodeSize = info.Size;
        for (var eighths = 1; eighths < 8; eighths++)
        {
            var candidate = codec.GetScaledDimensions(eighths / 8f);
            if (candidate.Width >= drawWidth && candidate.Height >= drawHeight) { decodeSize = candidate; break; }
        }
        var decodeInfo = new SKImageInfo(decodeSize.Width, decodeSize.Height, SKColorType.Rgba8888, SKAlphaType.Premul);
        using var decoded = new SKBitmap(decodeInfo);
        var result = codec.GetPixels(decodeInfo, decoded.GetPixels());
        if (result is not (SKCodecResult.Success or SKCodecResult.IncompleteInput)) return null;

        // A cubic filter only looks at a 4x4 neighbourhood: shrinking more than 2x in one step
        // skips pixels and leaves jagged edges. Halve with a linear filter first, then finish with Catmull-Rom,
        // which keeps text and edges crisper than Mitchell.
        var image = SKImage.FromBitmap(decoded);
        try
        {
            while (image.Width >= drawWidth * 2 && image.Height >= drawHeight * 2)
            {
                using var half = SKSurface.Create(new SKImageInfo(image.Width / 2, image.Height / 2, SKColorType.Rgba8888, SKAlphaType.Premul));
                half.Canvas.Clear(SKColors.Transparent);
                half.Canvas.DrawImage(image, new SKRect(0, 0, image.Width / 2, image.Height / 2),
                    new SKSamplingOptions(SKFilterMode.Linear, SKMipmapMode.None));
                var next = half.Snapshot();
                image.Dispose();
                image = next;
            }
            using var surface = SKSurface.Create(new SKImageInfo(outWidth, outHeight, SKColorType.Rgba8888, SKAlphaType.Premul));
            var canvas = surface.Canvas;
            canvas.Clear(SKColors.Transparent);
            canvas.SetMatrix(OriginMatrix(origin, outWidth, outHeight));
            canvas.DrawImage(image, new SKRect(0, 0, drawWidth, drawHeight),
                new SKSamplingOptions(SKCubicResampler.CatmullRom));
            canvas.Flush();
            using var snapshot = surface.Snapshot();
            using var pixels = snapshot.PeekPixels();
            if (pixels is null) return null;
            // Lossy photos at 92 have no visible artefacts and are still a fraction of the original.
            using var webp = pixels.Encode(lossless
                ? new SKWebpEncoderOptions(SKWebpEncoderCompression.Lossless, 70)
                : new SKWebpEncoderOptions(SKWebpEncoderCompression.Lossy, 92));
            return webp?.ToArray();
        }
        finally
        {
            image.Dispose();
        }
    }

    /// <summary>Maps EXIF orientation so phone photos are not shown sideways once the metadata is dropped.</summary>
    private static SKMatrix OriginMatrix(SKEncodedOrigin origin, int width, int height) => origin switch
    {
        SKEncodedOrigin.TopRight => new SKMatrix(-1, 0, width, 0, 1, 0, 0, 0, 1),
        SKEncodedOrigin.BottomRight => new SKMatrix(-1, 0, width, 0, -1, height, 0, 0, 1),
        SKEncodedOrigin.BottomLeft => new SKMatrix(1, 0, 0, 0, -1, height, 0, 0, 1),
        SKEncodedOrigin.LeftTop => new SKMatrix(0, 1, 0, 1, 0, 0, 0, 0, 1),
        SKEncodedOrigin.RightTop => new SKMatrix(0, -1, width, 1, 0, 0, 0, 0, 1),
        SKEncodedOrigin.RightBottom => new SKMatrix(0, -1, width, -1, 0, height, 0, 0, 1),
        SKEncodedOrigin.LeftBottom => new SKMatrix(0, 1, 0, -1, 0, height, 0, 0, 1),
        _ => SKMatrix.Identity,
    };

    private string PathFor(string sourceKey, int width)
    {
        var hash = Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes($"{sourceKey}|{width}|r{Revision}")));
        return Path.Combine(root, hash[..2], $"{hash}.webp");
    }
}
