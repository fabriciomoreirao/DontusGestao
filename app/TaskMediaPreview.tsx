"use client";

import { useEffect, useRef, useState } from "react";
import { taskFileAccess, taskFileIdFromUrl } from "@/lib/task-file-access";

/**
 * Image/video body of the task attachment viewer. Loads the file straight from storage when the API
 * grants a signed URL and falls back to the proxied route (`url`) when that is unavailable or fails.
 */
export default function TaskMediaPreview({
  url,
  name,
  video,
}: {
  url: string;
  name: string;
  video: boolean;
}) {
  const [source, setSource] = useState<{ for: string; src: string } | null>(
    null,
  );
  const retried = useRef(false);

  useEffect(() => {
    let active = true;
    retried.current = false;
    void taskFileAccess.resolve(url).then((src) => {
      if (active) setSource({ for: url, src });
    });
    return () => {
      active = false;
    };
  }, [url]);

  // Local previews (blob: URLs of files not sent yet) need no lookup and render immediately.
  const src =
    source?.for === url ? source.src : taskFileIdFromUrl(url) ? null : url;

  const handleError = () => {
    if (!src || src === url) return;
    // The direct URL failed (expired, blocked by a proxy, etc.): renew it once, then use the proxied route.
    taskFileAccess.forget(url);
    if (retried.current) {
      setSource({ for: url, src: url });
      return;
    }
    retried.current = true;
    void taskFileAccess.resolve(url).then((next) => {
      setSource((current) =>
        current?.for === url ? { for: url, src: next } : current,
      );
    });
  };

  return (
    <>
      {!src ? (
        <p role="status">Carregando arquivo…</p>
      ) : video ? (
        <video controls autoPlay src={src} onError={handleError} />
      ) : (
        <img src={src} alt={name} onError={handleError} />
      )}
      <a href={src ?? url} target="_blank" rel="noreferrer">
        Abrir arquivo em nova guia
      </a>
    </>
  );
}
