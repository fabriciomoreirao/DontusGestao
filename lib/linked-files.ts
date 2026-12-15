/** Keep the linked bytes and filename intact; never download an API error as a document. */
export async function requireFileResponse(response: Response, name: string) {
  if (!response.ok) {
    const error = await response
      .clone()
      .json()
      .catch(() => null);
    throw new Error(
      error?.detail ||
        "Não foi possível abrir o anexo original. Tente novamente ou solicite o reenvio.",
    );
  }
  if (
    response.headers.get("content-type")?.includes("application/json") &&
    !/\.json$/i.test(name)
  )
    throw new Error(
      "O servidor não retornou o arquivo vinculado. Solicite o reenvio do anexo original.",
    );
  return response;
}

export async function linkedFileBlob(
  url: string,
  name: string,
  signal?: AbortSignal,
) {
  const response = await requireFileResponse(
    // Default cache mode: the server's Cache-Control decides (images may be reused, documents are no-store).
    await fetch(url, { signal }),
    name,
  );
  return response.blob();
}

export async function downloadLinkedFile(url: string, name: string) {
  const target = new URL(url, window.location.href);
  let href = url,
    objectUrl = "";
  if (
    target.origin === window.location.origin &&
    /^\/api\/workspace-files\/[a-f\d-]{36}$/i.test(target.pathname)
  ) {
    target.searchParams.set("download", "true");
    await requireFileResponse(
      await fetch(target, { method: "HEAD", cache: "no-store" }),
      name,
    );
    href = target.href;
  } else if (!["data:", "blob:"].includes(target.protocol)) {
    objectUrl = URL.createObjectURL(await linkedFileBlob(url, name));
    href = objectUrl;
  }
  const anchor = document.createElement("a");
  anchor.href = href;
  anchor.download = name;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  if (objectUrl)
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
}
