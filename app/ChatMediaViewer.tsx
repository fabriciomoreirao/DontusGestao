"use client";
import {
  Download,
  ExternalLink,
  Minus,
  Plus,
  RotateCcw,
  X,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { downloadLinkedFile } from "@/lib/linked-files";
import "./chat-media-viewer.css";

const MIN_ZOOM = 1;
const MAX_ZOOM = 6;
const STEPS = [1, 1.5, 2, 3, 4, 6];

type Media = { url: string; name: string; video: boolean };

/** Visualizador de foto/vídeo usado em todo o sistema: zoom (botões, roda, duplo clique), arrastar para mover e download. */
export default function ChatMediaViewer({
  media,
  onClose,
}: {
  media: Media;
  onClose: () => void;
}) {
  const stage = useRef<HTMLDivElement>(null);
  const [natural, setNatural] = useState<{ w: number; h: number } | null>(null);
  const [fit, setFit] = useState(1);
  const [zoom, setZoom] = useState(1);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState("");
  // Ponto (relativo ao conteúdo) que deve continuar sob o cursor depois do zoom.
  const anchor = useRef<{ rx: number; ry: number; cx: number; cy: number }>(
    null,
  );
  const drag = useRef<{ x: number; y: number; left: number; top: number }>(
    null,
  );

  const measure = useCallback(() => {
    const element = stage.current;
    if (!element || !natural) return;
    setFit(
      Math.min(
        1,
        element.clientWidth / natural.w,
        element.clientHeight / natural.h,
      ),
    );
  }, [natural]);

  useLayoutEffect(() => {
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [measure]);

  const zoomTo = useCallback((next: number, at?: { x: number; y: number }) => {
    const element = stage.current;
    const value = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, next));
    if (element) {
      const box = element.getBoundingClientRect();
      const cx = at ? at.x - box.left : element.clientWidth / 2;
      const cy = at ? at.y - box.top : element.clientHeight / 2;
      anchor.current = {
        rx: (element.scrollLeft + cx) / Math.max(1, element.scrollWidth),
        ry: (element.scrollTop + cy) / Math.max(1, element.scrollHeight),
        cx,
        cy,
      };
    }
    setZoom(value);
  }, []);

  useLayoutEffect(() => {
    const element = stage.current;
    const point = anchor.current;
    if (!element || !point) return;
    anchor.current = null;
    element.scrollLeft = point.rx * element.scrollWidth - point.cx;
    element.scrollTop = point.ry * element.scrollHeight - point.cy;
  }, [zoom]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        // Fecha só o visualizador, não a janela que está atrás dele.
        event.preventDefault();
        event.stopPropagation();
        onClose();
        return;
      }
      if (media.video) return;
      if (event.key === "+" || event.key === "=")
        zoomTo(STEPS.find((step) => step > zoom) ?? MAX_ZOOM);
      if (event.key === "-")
        zoomTo([...STEPS].reverse().find((step) => step < zoom) ?? MIN_ZOOM);
      if (event.key === "0") zoomTo(1);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [media.video, onClose, zoom, zoomTo]);

  // A roda do mouse aproxima/afasta no ponto do cursor; passivo=false para não rolar a página.
  useEffect(() => {
    const element = stage.current;
    if (!element || media.video) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      setZoom((current) => {
        const next = Math.min(
          MAX_ZOOM,
          Math.max(MIN_ZOOM, current * (event.deltaY < 0 ? 1.15 : 1 / 1.15)),
        );
        const box = element.getBoundingClientRect();
        const cx = event.clientX - box.left;
        const cy = event.clientY - box.top;
        anchor.current = {
          rx: (element.scrollLeft + cx) / Math.max(1, element.scrollWidth),
          ry: (element.scrollTop + cy) / Math.max(1, element.scrollHeight),
          cx,
          cy,
        };
        return next;
      });
    };
    element.addEventListener("wheel", onWheel, { passive: false });
    return () => element.removeEventListener("wheel", onWheel);
  }, [media.video]);

  const download = async () => {
    setDownloading(true);
    setError("");
    try {
      await downloadLinkedFile(media.url, media.name);
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Não foi possível baixar o arquivo.",
      );
    } finally {
      setDownloading(false);
    }
  };

  const startDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    const element = stage.current;
    if (!element || zoom <= 1 || event.button !== 0) return;
    drag.current = {
      x: event.clientX,
      y: event.clientY,
      left: element.scrollLeft,
      top: element.scrollTop,
    };
    element.setPointerCapture(event.pointerId);
  };
  const moveDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    const element = stage.current;
    const start = drag.current;
    if (!element || !start) return;
    element.scrollLeft = start.left - (event.clientX - start.x);
    element.scrollTop = start.top - (event.clientY - start.y);
  };
  const endDrag = () => {
    drag.current = null;
  };

  const width = natural ? Math.round(natural.w * fit * zoom) : undefined;
  const height = natural ? Math.round(natural.h * fit * zoom) : undefined;
  const percent = Math.round(fit * zoom * 100);

  return (
    <div
      className="chat-media-viewer-backdrop"
      onMouseDown={(event) => event.currentTarget === event.target && onClose()}
    >
      <section
        className="chat-media-viewer"
        role="dialog"
        aria-modal="true"
        aria-label={media.name}
      >
        <div className="chat-media-viewer-bar">
          <strong title={media.name}>{media.name}</strong>
          <div className="chat-media-viewer-tools">
            {!media.video && (
              <div
                className="chat-media-viewer-zoom"
                role="group"
                aria-label="Zoom"
              >
                <button
                  type="button"
                  onClick={() =>
                    zoomTo(
                      [...STEPS].reverse().find((step) => step < zoom) ??
                        MIN_ZOOM,
                    )
                  }
                  disabled={zoom <= MIN_ZOOM}
                  aria-label="Diminuir zoom"
                  title="Diminuir zoom (−)"
                >
                  <Minus size={16} />
                </button>
                <button
                  type="button"
                  className="chat-media-viewer-percent"
                  onClick={() => zoomTo(1)}
                  title="Ajustar à tela (0)"
                >
                  {percent}%
                </button>
                <button
                  type="button"
                  onClick={() =>
                    zoomTo(STEPS.find((step) => step > zoom) ?? MAX_ZOOM)
                  }
                  disabled={zoom >= MAX_ZOOM}
                  aria-label="Aumentar zoom"
                  title="Aumentar zoom (+)"
                >
                  <Plus size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => zoomTo(1)}
                  disabled={zoom === 1}
                  aria-label="Ajustar à tela"
                  title="Ajustar à tela (0)"
                >
                  <RotateCcw size={15} />
                </button>
              </div>
            )}
            <button
              type="button"
              className="chat-media-viewer-download"
              onClick={() => void download()}
              disabled={downloading}
            >
              <Download size={16} /> {downloading ? "Baixando…" : "Baixar"}
            </button>
            <a
              href={media.url}
              target="_blank"
              rel="noreferrer"
              aria-label="Abrir em nova guia"
              title="Abrir em nova guia"
            >
              <ExternalLink size={16} />
            </a>
            <button
              type="button"
              autoFocus
              onClick={onClose}
              aria-label="Fechar"
              title="Fechar (Esc)"
            >
              <X size={18} />
            </button>
          </div>
        </div>
        {error && (
          <p className="chat-media-viewer-error" role="alert">
            {error}
          </p>
        )}
        {media.video ? (
          <div className="chat-media-viewer-stage">
            <video controls autoPlay>
              <source src={media.url} />
            </video>
          </div>
        ) : (
          <div
            ref={stage}
            className={
              "chat-media-viewer-stage" + (zoom > 1 ? " is-zoomed" : "")
            }
            onPointerDown={startDrag}
            onPointerMove={moveDrag}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            onDoubleClick={(event) =>
              zoomTo(zoom > 1 ? 1 : 2.5, { x: event.clientX, y: event.clientY })
            }
          >
            <div className="chat-media-viewer-canvas">
              <img
                src={media.url}
                alt={media.name}
                draggable={false}
                style={natural ? { width, height } : undefined}
                onLoad={(event) =>
                  setNatural({
                    w: event.currentTarget.naturalWidth,
                    h: event.currentTarget.naturalHeight,
                  })
                }
              />
            </div>
          </div>
        )}
        {!media.video && (
          <small className="chat-media-viewer-hint">
            Role o mouse ou dê dois cliques para aproximar · arraste para mover
          </small>
        )}
      </section>
    </div>
  );
}
