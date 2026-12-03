"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type {
  PDFDocumentLoadingTask,
  PDFDocumentProxy,
  RenderTask,
} from "pdfjs-dist";

export default function PdfDocumentPreview({
  url,
  name,
}: {
  url: string;
  name: string;
}) {
  const [document, setDocument] = useState<PDFDocumentProxy | null>(null);
  const [error, setError] = useState("");
  const [page, setPage] = useState(1);
  const [zoom, setZoom] = useState(100);
  const [password, setPassword] = useState("");
  const [passwordPrompt, setPasswordPrompt] = useState<{
    accept: (value: string) => void;
    incorrect: boolean;
  } | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    let task: PDFDocumentLoadingTask | undefined;
    void (async () => {
      const [pdf, response] = await Promise.all([
        import("pdfjs-dist"),
        fetch(url, { signal: controller.signal }),
      ]);
      if (!response.ok)
        throw new Error("Não foi possível carregar o documento original.");
      const data = new Uint8Array(await response.arrayBuffer());
      if (controller.signal.aborted) return;
      const assets = `/pdfjs/${pdf.version}/`;
      pdf.GlobalWorkerOptions.workerSrc = assets + "pdf.worker.min.mjs";
      task = pdf.getDocument({
        data,
        cMapUrl: assets + "cmaps/",
        standardFontDataUrl: assets + "standard_fonts/",
        wasmUrl: assets + "wasm/",
        iccUrl: assets + "iccs/",
        disableWorkerRendering: true,
      });
      task.onPassword = (accept: (value: string) => void, reason: number) => {
        if (!controller.signal.aborted)
          setPasswordPrompt({
            accept,
            incorrect: reason === pdf.PasswordResponses.INCORRECT_PASSWORD,
          });
      };
      const loaded = await task.promise;
      if (!controller.signal.aborted) setDocument(loaded);
    })().catch(() => {
      if (!controller.signal.aborted)
        setError(
          "Não foi possível renderizar este PDF. Você pode baixar o arquivo original para abri-lo.",
        );
    });
    return () => {
      controller.abort();
      void task?.destroy().catch(() => {});
    };
  }, [url]);
  return (
    <section className="pdf-document-preview" aria-label={`Documento ${name}`}>
      {document && (
        <div className="pdf-preview-toolbar">
          <button
            type="button"
            aria-label="Página anterior"
            disabled={page <= 1}
            onClick={() => setPage((value) => value - 1)}
          >
            <ChevronLeft size={18} />
          </button>
          <span aria-live="polite">
            Página {page} de {document.numPages}
          </span>
          <button
            type="button"
            aria-label="Próxima página"
            disabled={page >= document.numPages}
            onClick={() => setPage((value) => value + 1)}
          >
            <ChevronRight size={18} />
          </button>
          <label>
            Zoom{" "}
            <select
              value={zoom}
              onChange={(event) => setZoom(Number(event.target.value))}
            >
              {[50, 75, 100, 125, 150, 200].map((value) => (
                <option key={value} value={value}>
                  {value}%{value === 100 ? " · Ajustar à largura" : ""}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}
      {passwordPrompt ? (
        <form
          className="pdf-preview-password"
          onSubmit={(event) => {
            event.preventDefault();
            passwordPrompt.accept(password);
            setPasswordPrompt(null);
            setPassword("");
          }}
        >
          <p>
            {passwordPrompt.incorrect
              ? "Senha incorreta. Tente novamente."
              : "Este documento é protegido por senha."}
          </p>
          <label>
            Senha do documento
            <input
              autoFocus
              type="password"
              autoComplete="off"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </label>
          <button type="submit" className="primary-button">
            Abrir documento
          </button>
        </form>
      ) : error ? (
        <p className="file-preview-error" role="alert">
          {error}
        </p>
      ) : document ? (
        <PdfCanvas
          key={page}
          document={document}
          page={page}
          zoom={zoom}
          name={name}
        />
      ) : (
        <p role="status" className="pdf-preview-status">
          Carregando documento…
        </p>
      )}
    </section>
  );
}

function PdfCanvas({
  document,
  page,
  zoom,
  name,
}: {
  document: PDFDocumentProxy;
  page: number;
  zoom: number;
  name: string;
}) {
  const host = useRef<HTMLDivElement>(null),
    canvas = useRef<HTMLCanvasElement>(null);
  const [width, setWidth] = useState(0),
    [text, setText] = useState("");
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  useEffect(() => {
    const element = host.current;
    if (!element) return;
    const observer = new ResizeObserver(() =>
      setWidth(Math.floor(element.clientWidth)),
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!width || !canvas.current) return;
    const element = canvas.current;
    let disposed = false,
      render: RenderTask | undefined;
    void (async () => {
      const source = await document.getPage(page);
      if (disposed) return;
      const original = source.getViewport({ scale: 1 });
      const viewport = source.getViewport({
        scale: ((Math.max(1, width - 32) / original.width) * zoom) / 100,
      });
      const density = Math.min(
        window.devicePixelRatio || 1,
        2,
        4096 / Math.max(viewport.width, viewport.height),
      );
      element.width = Math.ceil(viewport.width * density);
      element.height = Math.ceil(viewport.height * density);
      element.style.width = `${viewport.width}px`;
      element.style.height = `${viewport.height}px`;
      render = source.render({
        canvas: element,
        viewport,
        transform: [density, 0, 0, density, 0, 0],
        background: "#ffffff",
      });
      await render.promise;
      if (disposed) return;
      setState("ready");
      const content = await source.getTextContent();
      if (!disposed)
        setText(
          content.items
            .flatMap((item) => ("str" in item ? [item.str] : []))
            .join(" "),
        );
    })().catch(() => {
      if (!disposed) setState("error");
    });
    return () => {
      disposed = true;
      render?.cancel();
    };
  }, [document, page, zoom, width]);
  return (
    <div ref={host} className="pdf-preview-page-scroll" data-pdf-state={state}>
      {state === "loading" && <p role="status">Renderizando página…</p>}
      {state === "error" && (
        <p role="alert">
          Não foi possível exibir esta página. Baixe o arquivo original para
          conferir.
        </p>
      )}
      <canvas ref={canvas} role="img" aria-label={`${name}, página ${page}`} />
      {text && (
        <p className="sr-only" aria-label={`Texto da página ${page}`}>
          {text}
        </p>
      )}
    </div>
  );
}
