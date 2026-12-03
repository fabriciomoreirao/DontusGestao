namespace Dontus.Operations.Domain;

public sealed class StoredWorkspaceFile
{
    public Guid Id { get; set; }
    public required string Name { get; set; }
    public required string ContentType { get; set; }
    public long Size { get; set; }
    public required string Module { get; set; }
    public Guid? SourceId { get; set; }
    public required string Owner { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
    public bool Complete { get; set; }
}

public sealed class WorkspaceFileChunk
{
    public Guid FileId { get; set; }
    public long Offset { get; set; }
    public required byte[] Content { get; set; }
}
