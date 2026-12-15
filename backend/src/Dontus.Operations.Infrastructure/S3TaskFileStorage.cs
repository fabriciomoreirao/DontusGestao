using Amazon;
using Amazon.Runtime;
using Amazon.S3;
using Amazon.S3.Model;
using Amazon.S3.Transfer;
using Dontus.Operations.Application;
using Dontus.Operations.Domain;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;

namespace Dontus.Operations.Infrastructure;

public sealed class S3TaskFileStorage : ITaskFileStorage, IDisposable
{
    private readonly string bucketName;
    private readonly Lazy<IAmazonS3> client;
    private readonly ILogger<S3TaskFileStorage>? logger;
    private static readonly TimeSpan DownloadUrlReuse = TimeSpan.FromMinutes(5);
    private readonly System.Collections.Concurrent.ConcurrentDictionary<string, (string Url, DateTime CreatedAt)> downloadUrls = new();

    public S3TaskFileStorage(IConfiguration configuration, ILogger<S3TaskFileStorage>? logger = null)
    {
        this.logger = logger;
        bucketName = configuration["TaskFiles:BucketName"]?.Trim() ?? "";
        var regionName = configuration["TaskFiles:Region"]?.Trim() ?? "us-east-1";
        client = new Lazy<IAmazonS3>(() =>
            new AmazonS3Client(RegionEndpoint.GetBySystemName(regionName)));
    }

    public async Task StoreAsync(
        string key,
        Stream content,
        string contentType,
        long sizeBytes,
        CancellationToken cancellationToken = default)
    {
        EnsureConfigured();
        try
        {
            using var transfer = new TransferUtility(client.Value);
            await transfer.UploadAsync(new TransferUtilityUploadRequest
            {
                BucketName = bucketName,
                Key = key,
                InputStream = content,
                ContentType = contentType,
                AutoCloseStream = false,
                PartSize = 16L * 1024 * 1024,
                ServerSideEncryptionMethod = ServerSideEncryptionMethod.AES256,
                Metadata =
                {
                    ["dontus-size-bytes"] = sizeBytes.ToString(),
                },
            }, cancellationToken);
        }
        catch (AmazonS3Exception exception)
        {
            logger?.LogWarning(exception, "S3 rejected attachment storage.");
            throw new DomainException("O armazenamento S3 está temporariamente indisponível.", 503);
        }
        catch (AmazonClientException exception)
        {
            logger?.LogWarning(exception, "S3 attachment credentials are unavailable.");
            throw new DomainException("O armazenamento S3 está temporariamente indisponível.", 503);
        }
    }

    public async Task DeleteAsync(string key, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(bucketName) || !client.IsValueCreated) return;
        await client.Value.DeleteObjectAsync(bucketName, key, cancellationToken);
    }

    public string CreateDownloadUrl(string key, string fileName, string contentType)
    {
        EnsureConfigured();
        // A fresh signature on every render gave each image a new URL, so the browser never reused it.
        // The same URL is handed out for half of its lifetime, leaving at least 5 minutes of validity.
        var now = DateTime.UtcNow;
        var cacheKey = $"{key}\n{fileName}\n{contentType}";
        if (downloadUrls.TryGetValue(cacheKey, out var reused) && reused.CreatedAt > now - DownloadUrlReuse)
            return reused.Url;
        try
        {
            var url = client.Value.GetPreSignedURL(new GetPreSignedUrlRequest
            {
                BucketName = bucketName,
                Key = key,
                Expires = now.AddMinutes(10),
                Verb = HttpVerb.GET,
                ResponseHeaderOverrides = new ResponseHeaderOverrides
                {
                    ContentDisposition = $"attachment; filename*=UTF-8''{Uri.EscapeDataString(fileName)}",
                    ContentType = contentType,
                    CacheControl = "private, max-age=86400",
                },
            });
            if (downloadUrls.Count > 5000)
                foreach (var stale in downloadUrls.Where(entry => entry.Value.CreatedAt <= now - DownloadUrlReuse).ToList())
                    downloadUrls.TryRemove(stale.Key, out _);
            downloadUrls[cacheKey] = (url, now);
            return url;
        }
        catch (AmazonClientException exception)
        {
            throw new DomainException(
                $"Não foi possível gerar o acesso temporário ao arquivo: {exception.Message}", 503);
        }
    }

    public void Dispose()
    {
        if (client.IsValueCreated) client.Value.Dispose();
    }

    private void EnsureConfigured()
    {
        if (string.IsNullOrWhiteSpace(bucketName))
            throw new DomainException(
                "O bucket AWS S3 para anexos ainda não foi configurado.", 503);
    }
}
