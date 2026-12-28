"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Download, Eye, FileText, X } from "lucide-react";
import { downloadLinkedFile, linkedFileBlob } from "@/lib/linked-files";
import PdfDocumentPreview from "@/app/PdfDocumentPreview";
import ChatMediaViewer from "@/app/ChatMediaViewer";

type Props = {
  url: string;
  name: string;
  size?: number;
  onRemove?: () => void;
  disabled?: boolean;
};

export default function FilePreview({
  url,
  name,
  size,
  onRemove,
  disabled = false,
}: Props) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [downloading, setDownloading] = useState(false);
  const [preview, setPreview] = useState<{
    input: string;
    name: string;
    url: string;
  } | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const extension = name.split(".").pop()?.toLowerCase() || "";
  const dataType = url.startsWith("data:")
    ? url.slice(5, url.indexOf(";"))
    : null;
  const image =
    dataType !== null
      ? /^image\/(png|jpeg|gif|webp|avif)$/.test(dataType)
      : /^(png|jpe?g|gif|webp|avif)$/.test(extension);
  const video =
    dataType !== null
      ? /^video\/(mp4|webm|ogg|quicktime)$/.test(dataType)
      : /^(mp4|webm|ogg|mov|m4v)$/.test(extension);
  const audio =
    dataType !== null
      ? /^audio\//.test(dataType)
      : /^(mp3|wav|m4a|oga|ogg|opus|webm)$/.test(extension);
  const pdf =
    dataType !== null ? dataType === "application/pdf" : extension === "pdf";
  useEffect(() => {
    if (!open || !(pdf || image) || /^(data:|blob:)/.test(url)) return;
    const controller = new AbortController();
    let objectUrl = "";
    void linkedFileBlob(url, name, controller.signal)
      .then(async (blob) => {
        if (pdf) {
          if (
            blob.type !== "application/pdf" &&
            (await blob.slice(0, 5).text()) !== "%PDF-"
          )
            throw new Error(
              "Este anexo não contém um PDF válido para visualização. Baixe o arquivo original para conferir.",
            );
          blob = new Blob([blob], { type: "application/pdf" });
        } else if (
          image &&
          !/^image\/(png|jpeg|gif|webp|avif)$/.test(blob.type)
        ) {
          throw new Error(
            "O formato deste anexo não permite visualizar a imagem. Baixe o arquivo original para conferir.",
          );
        }
        if (controller.signal.aborted) return;
        objectUrl = URL.createObjectURL(blob);
        setPreview({ input: url, name, url: objectUrl });
      })
      .catch((cause) => {
        if (!controller.signal.aborted)
          setError(
            cause instanceof Error
              ? cause.message
              : "Não foi possível visualizar o anexo.",
          );
      });
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [open, url, name, pdf, image]);
  const download = async () => {
    setDownloading(true);
    // Com a janela aberta o erro fica na tela até o resultado, para ela não trocar de formato.
    if (!open) setError("");
    try {
      await downloadLinkedFile(url, name);
      return true;
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Não foi possível baixar o anexo.",
      );
      return false;
    } finally {
      setDownloading(false);
    }
  };
  const source = /^(data:|blob:)/.test(url)
    ? url
    : preview?.input === url && preview.name === name
      ? preview.url
      : "";
  const close = () => {
    setOpen(false);
    setPreview(null);
    requestAnimationFrame(() => trigger.current?.focus());
  };
  // Sem prévia possível (ou com erro), a janela vira um cartão pequeno só para baixar.
  const compact = Boolean(error) || !(image || video || audio || pdf);
  const details = [
    extension && extension !== name.toLowerCase()
      ? `Arquivo ${extension.toUpperCase()}`
      : "Arquivo",
    size
      ? size < 1024 * 1024
        ? `${Math.max(1, Math.round(size / 1024))} KB`
        : `${(size / 1024 / 1024).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} MB`
      : "",
  ]
    .filter(Boolean)
    .join(" · ");
  if (!url) return <span>{name} · Arquivo indisponível</span>;
  return (
    <span className="file-preview-field">
      <button
        ref={trigger}
        type="button"
        className="file-preview-open"
        onClick={() => {
          setError("");
          setPreview(null);
          setOpen(true);
        }}
        aria-label={`Visualizar ${name}`}
      >
        <FileText size={18} />
        <span>
          {name}
          {size !== undefined && (
            <small>{Math.max(1, Math.round(size / 1024))} KB</small>
          )}
        </span>
        <Eye size={17} />
      </button>
      <button
        type="button"
        className="file-preview-download-button"
        disabled={downloading || disabled}
        aria-label={`Baixar ${name}`}
        onClick={() => void download()}
      >
        <Download size={17} />
      </button>
      {!open && error && (
        <span className="file-preview-error" role="alert">
          {error}
        </span>
      )}
      {onRemove && (
        <button
          type="button"
          className="file-preview-remove"
          disabled={disabled}
          onClick={onRemove}
          aria-label={`Remover ${name}`}
        >
          <X size={16} />
        </button>
      )}
      {/* Imagem abre direto no visualizador com zoom, sem janela intermediária. */}
      {open &&
        image &&
        !error &&
        createPortal(
          source ? (
            <ChatMediaViewer
              media={{ url: source, name, video: false }}
              onClose={close}
            />
          ) : (
            <div
              className="chat-media-viewer-backdrop"
              role="status"
              onMouseDown={close}
            >
              <span className="chat-media-viewer-loading">
                Carregando imagem…
              </span>
            </div>
          ),
          document.body,
        )}
      {open &&
        (!image || error) &&
        createPortal(
          <div
            className="file-preview-backdrop"
            role="presentation"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) close();
            }}
          >
            <section
              className={compact ? "file-download-card" : "file-preview-dialog"}
              data-preview-kind={pdf ? "pdf" : undefined}
              role="dialog"
              aria-modal="true"
              aria-label={`Visualizar ${name}`}
              onKeyDown={(event) => {
                if (event.key === "Escape") {
                  event.preventDefault();
                  event.stopPropagation();
                  close();
                }
                if (event.key === "Tab") {
                  const controls = [
                    ...event.currentTarget.querySelectorAll<HTMLElement>(
                      "button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),a[href],video[controls],audio[controls],iframe",
                    ),
                  ];
                  const first = controls[0],
                    last = controls.at(-1);
                  if (event.shiftKey && document.activeElement === first) {
                    event.preventDefault();
                    last?.focus();
                  } else if (
                    !event.shiftKey &&
                    document.activeElement === last
                  ) {
                    event.preventDefault();
                    first?.focus();
                  }
                }
              }}
            >
              {compact ? (
                <>
                  <button
                    type="button"
                    className="file-download-close"
                    aria-label="Fechar visualização"
                    onClick={close}
                  >
                    <X size={18} />
                  </button>
                  <span className="file-download-icon" aria-hidden="true">
                    <FileText size={26} />
                  </span>
                  <strong>{name}</strong>
                  <small>{details}</small>
                  {error ? (
                    <p className="file-download-error" role="alert">
                      {error}
                    </p>
                  ) : (
                    <p>
                      Este tipo de arquivo não tem prévia. Baixe para abrir no
                      seu computador.
                    </p>
                  )}
                  <button
                    type="button"
                    autoFocus
                    className="primary-button"
                    disabled={downloading}
                    onClick={() =>
                      void download().then((done) => {
                        if (done) close();
                      })
                    }
                  >
                    <Download size={17} />{" "}
                    {downloading ? "Baixando…" : "Baixar arquivo"}
                  </button>
                </>
              ) : (
                <>
                  <header>
                    <strong>{name}</strong>
                    <button
                      type="button"
                      className="file-preview-download-button"
                      disabled={downloading}
                      onClick={() => void download()}
                    >
                      <Download size={18} /> Baixar
                    </button>
                    <button
                      type="button"
                      autoFocus
                      aria-label="Fechar visualização"
                      onClick={close}
                    >
                      <X size={20} />
                    </button>
                  </header>
                  <div className="file-preview-body">
                    {pdf && !source ? (
                      <p role="status">Carregando documento…</p>
                    ) : video ? (
                      <video src={url} controls />
                    ) : audio ? (
                      <audio src={url} controls />
                    ) : (
                      <PdfDocumentPreview
                        key={source}
                        url={source}
                        name={name}
                      />
                    )}
                  </div>
                </>
              )}
            </section>
          </div>,
          document.querySelector(".app-shell") || document.body,
        )}
    </span>
  );
}

export function LocalFilePreview({
  file,
  onRemove,
  disabled,
}: {
  file: File;
  onRemove?: () => void;
  disabled?: boolean;
}) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    const preview =
      /^(image\/(png|jpeg|gif|webp|avif)|video\/(mp4|webm|ogg|quicktime)|audio\/(mpeg|wav|ogg|webm|mp4)|application\/pdf)$/.test(
        file.type,
      );
    const next = URL.createObjectURL(
      preview ? file : new Blob([file], { type: "application/octet-stream" }),
    );
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [file]);
  return (
    <FilePreview
      url={url}
      name={file.name}
      size={file.size}
      onRemove={onRemove}
      disabled={disabled}
    />
  );
}
