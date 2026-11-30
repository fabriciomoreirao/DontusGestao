"use client";

import { useEffect, useRef, useState } from "react";
import {
  DIRECT_LOAD_TIMEOUT_MS,
  taskFileAccess,
  taskFileIdFromUrl,
} from "@/lib/task-file-access";

/**
 * Image/video body of the task attachment viewer. Loads the file straight from storage when the API
 * grants a signed URL and falls back to the proxied route (`url`) when that is unavailable, fails or
 * takes too long to start. A video that was already playing resumes from where it stopped.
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
  const loaded = useRef(false);
  const resumeAt = useRef(0);
  const player = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    let active = true;
    retried.current = false;
    resumeAt.current = 0;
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

  const rememberPosition = () => {
    const time = player.current?.currentTime ?? 0;
    if (time > resumeAt.current) resumeAt.current = time;
  };

  // A direct URL that neither loads nor errors (slow storage, a proxy holding the connection) must not
  // leave the viewer waiting: after a while the proxied route takes over.
  useEffect(() => {
    loaded.current = false;
    if (!src || src === url) return;
    const timer = setTimeout(() => {
      if (loaded.current) return;
      rememberPosition();
      taskFileAccess.forget(url);
      setSource({ for: url, src: url });
    }, DIRECT_LOAD_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [src, url]);

  const handleLoaded = () => {
    loaded.current = true;
    if (video && resumeAt.current > 0 && player.current) {
      player.current.currentTime = resumeAt.current;
      resumeAt.current = 0;
    }
  };

  const handleError = () => {
    if (!src || src === url) return;
    // The direct URL failed (expired, blocked by a proxy, etc.): renew it once, then use the proxied route.
    rememberPosition();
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
        <video
          ref={player}
          controls
          autoPlay
          src={src}
          onLoadedMetadata={handleLoaded}
          onError={handleError}
        />
      ) : (
        <img
          src={src}
          alt={name}
          onLoad={handleLoaded}
          onError={handleError}
        />
      )}
      <a href={src ?? url} target="_blank" rel="noreferrer">
        Abrir arquivo em nova guia
      </a>
    </>
  );
}
