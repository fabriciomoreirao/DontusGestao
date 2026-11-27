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

    public string CreateDownloadUrl(string key, string fileName, string contentType) =>
        CreateSignedUrl(key, fileName, contentType, "attachment", DateTime.UtcNow.AddMinutes(10));

    public string CreateInlineUrl(string key, string fileName, string contentType, DateTime expiresAtUtc) =>
        CreateSignedUrl(key, fileName, contentType, "inline", expiresAtUtc);

    private string CreateSignedUrl(string key, string fileName, string contentType, string disposition, DateTime expiresAtUtc)
    {
        EnsureConfigured();
        try
        {
            return client.Value.GetPreSignedURL(new GetPreSignedUrlRequest
            {
                BucketName = bucketName,
                Key = key,
                Expires = expiresAtUtc,
                Verb = HttpVerb.GET,
                ResponseHeaderOverrides = new ResponseHeaderOverrides
                {
                    ContentDisposition = $"{disposition}; filename*=UTF-8''{Uri.EscapeDataString(fileName)}",
                    ContentType = contentType,
                },
            });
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
