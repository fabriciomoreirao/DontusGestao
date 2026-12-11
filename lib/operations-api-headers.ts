export function operationsApiHeaders(request: Request) {
  const headers = new Headers(request.headers);
  headers.set("accept", "application/json");
  headers.set(
    "x-user-email",
    encodeURIComponent(
      headers.get("oai-authenticated-user-email") ??
        process.env.LOCAL_USER_EMAIL ??
        "gestor@dontus.local",
    ),
  );
  headers.set(
    "x-user-name",
    encodeURIComponent(process.env.LOCAL_USER_NAME ?? "Gestor Dontus"),
  );
  headers.set(
    "x-user-role",
    encodeURIComponent(process.env.LOCAL_USER_ROLE ?? "Administrador técnico"),
  );
  const localSession = headers
    .get("cookie")
    ?.match(/(?:^|;\s*)dontus_session=([^;]+)/)?.[1];
  if (localSession)
    headers.set("x-local-session", decodeURIComponent(localSession));
  headers.delete("host");
  headers.delete("content-length");
  return headers;
}
