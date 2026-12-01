import React, { useEffect, useRef, useState } from 'react';
import Markdown from 'react-markdown';
import {
  buildFallbackMarkdown,
  formatBytes,
  formatDate,
  LIMITS,
  toMarkdownFilename,
} from '../lib/api.js';
import { FileDropzone } from './FileDropzone.jsx';
import {
  AlertIcon,
  CheckIcon,
  ColumnsIcon,
  CopyIcon,
  DownloadIcon,
  FileTextIcon,
  MarkdownIcon,
  RefreshIcon,
  ReplaceIcon,
  SaveIcon,
  TrashIcon,
  UploadIcon,
} from './Icons.jsx';

export function DocumentWorkbench({
  item,
  liveExtraction,
  hasSessionFile,
  defaultTab = 'text',
  busy,
  onReplace,
  onDelete,
  onSaveDraft,
  onDiscardDraft,
  onRunExtractForDoc,
  onAttachPdfForExtract,
  onNotify,
}) {
  const isDraft = item.kind === 'draft';
  const [activeTab, setActiveTab] = useState(defaultTab);
  const [showReplace, setShowReplace] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [copiedField, setCopiedField] = useState('');
  const [extractingLocal, setExtractingLocal] = useState(false);

  const cancelDeleteRef = useRef(null);
  const attachInputRef = useRef(null);
  const autoExtractedKeyRef = useRef('');

  useEffect(() => {
    setActiveTab(defaultTab);
    setShowReplace(false);
    setConfirmDelete(false);
    setCopiedField('');
  }, [item.id, defaultTab]);

  useEffect(() => {
    if (confirmDelete) {
      cancelDeleteRef.current?.focus();
    }
  }, [confirmDelete]);

  // If the user switches to Markdown or Compare on a saved document whose original
  // PDF File is still in memory from this session, run /extract automatically once.
  useEffect(() => {
    const wantsMarkdown = activeTab === 'markdown' || activeTab === 'compare';
    const key = `${item.id}:${item.checksum || ''}`;
    if (
      !isDraft &&
      wantsMarkdown &&
      hasSessionFile &&
      !liveExtraction &&
      !extractingLocal &&
      autoExtractedKeyRef.current !== key
    ) {
      autoExtractedKeyRef.current = key;
      setExtractingLocal(true);
      onRunExtractForDoc(item.id).finally(() => setExtractingLocal(false));
    }
  }, [activeTab, isDraft, item.id, item.checksum, hasSessionFile, liveExtraction, extractingLocal, onRunExtractForDoc]);

  const extraction = isDraft ? item.extraction : liveExtraction;
  const plainText = isDraft ? item.extraction?.text || '' : item.text || '';
  const markdownContent = extraction?.content || buildFallbackMarkdown(item);
  const isLiveMarkdown = Boolean(extraction?.content);
  const draftExceedsCrud = isDraft && item.size > LIMITS.documents;

  async function copyValue(value, field, successMsg) {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      onNotify?.({ type: 'success', text: successMsg });
      setTimeout(() => setCopiedField((current) => (current === field ? '' : current)), 2000);
    } catch {
      onNotify?.({ type: 'error', text: 'No se pudo copiar al portapapeles.' });
    }
  }

  function downloadMarkdown() {
    if (!markdownContent) return;
    const blob = new Blob([markdownContent], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = toMarkdownFilename(item.filename);
    link.click();
    URL.revokeObjectURL(url);
    onNotify?.({ type: 'success', text: `Archivo ${link.download} descargado.` });
  }

  async function handleReplaceSubmit(file) {
    const ok = await onReplace(item.id, file);
    if (ok) {
      setShowReplace(false);
      autoExtractedKeyRef.current = '';
    }
    return ok;
  }

  async function handleReExtract() {
    if (busy || extractingLocal) return;
    setExtractingLocal(true);
    try {
      await onRunExtractForDoc(item.id);
    } finally {
      setExtractingLocal(false);
    }
  }

  async function handleAttachChange(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setExtractingLocal(true);
    try {
      await onAttachPdfForExtract(item.id, file);
    } finally {
      setExtractingLocal(false);
    }
  }

  const shortChecksum = item.checksum
    ? `${item.checksum.slice(0, 12)}…${item.checksum.slice(-8)}`
    : null;

  return (
    <div className="workbench">
      <header className="workbench-header">
        <div className="workbench-title-block">
          <div className="workbench-title-row">
            <h2>{item.filename}</h2>
            <span className={`badge ${isDraft ? 'badge-draft' : 'badge-saved'}`}>
              {isDraft ? 'Sin guardar' : 'Guardado · CRUD'}
            </span>
          </div>

          <div className="meta-pills">
            <span className="pill">{formatBytes(item.size)}</span>
            {item.created_at && <span className="pill">Subido {formatDate(item.created_at)}</span>}
            {item.updated_at && item.updated_at !== item.created_at && (
              <span className="pill">Actualizado {formatDate(item.updated_at)}</span>
            )}
            {extraction && (
              <>
                <span className="pill">
                  <strong>{extraction.page_count}</strong>{' '}
                  {extraction.page_count === 1 ? 'página' : 'páginas'}
                </span>
                <span className="pill">
                  {extraction.has_images
                    ? `${extraction.image_count} ${
                        extraction.image_count === 1 ? 'imagen' : 'imágenes'
                      } (sin OCR)`
                    : 'Sin imágenes'}
                </span>
                {extraction.cache && (
                  <span className={`pill ${extraction.cache === 'HIT' ? 'pill-accent' : ''}`}>
                    Caché: {extraction.cache}
                  </span>
                )}
              </>
            )}
          </div>
        </div>

        <div className="actions">
          {isDraft ? (
            <>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={busy || draftExceedsCrud}
                title={
                  draftExceedsCrud
                    ? `Supera el límite de ${formatBytes(LIMITS.documents)} de la biblioteca`
                    : 'Guardar este PDF en la biblioteca (CRUD)'
                }
                onClick={() => onSaveDraft(item.id)}
              >
                <SaveIcon size={14} />
                <span>Guardar en biblioteca</span>
              </button>
              <button
                type="button"
                className="btn btn-danger-outline btn-sm"
                disabled={busy}
                onClick={() => onDiscardDraft(item.id)}
              >
                <TrashIcon size={14} />
                <span>Descartar</span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                className={`btn btn-secondary btn-sm ${showReplace ? 'is-active' : ''}`}
                aria-expanded={showReplace}
                disabled={busy}
                onClick={() => {
                  setShowReplace((open) => !open);
                  setConfirmDelete(false);
                }}
              >
                <ReplaceIcon size={14} />
                <span>Reemplazar PDF</span>
              </button>
              <button
                type="button"
                className="btn btn-danger-outline btn-sm"
                disabled={busy || confirmDelete}
                onClick={() => {
                  setConfirmDelete(true);
                  setShowReplace(false);
                }}
              >
                <TrashIcon size={14} />
                <span>Eliminar</span>
              </button>
            </>
          )}
        </div>
      </header>

      {!isDraft && confirmDelete && (
        <div
          className="confirm-bar"
          role="alertdialog"
          aria-labelledby="confirm-delete-title"
          onKeyDown={(e) => {
            if (e.key === 'Escape') setConfirmDelete(false);
          }}
        >
          <span id="confirm-delete-title">
            ¿Eliminar <strong>{item.filename}</strong> de la biblioteca? Esta acción no se puede
            deshacer.
          </span>
          <div className="confirm-actions">
            <button
              ref={cancelDeleteRef}
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setConfirmDelete(false)}
              disabled={busy}
            >
              Cancelar
            </button>
            <button
              type="button"
              className="btn btn-danger btn-sm"
              onClick={() => onDelete(item.id)}
              disabled={busy}
            >
              Sí, eliminar
            </button>
          </div>
        </div>
      )}

      {!isDraft && showReplace && (
        <section className="inline-panel" aria-label="Reemplazar archivo PDF">
          <h3 className="inline-panel-title">Reemplazar documento (PUT)</h3>
          <FileDropzone
            id="replace-pdf-input"
            mode="single"
            maxBytes={LIMITS.documents}
            submitLabel="Guardar reemplazo"
            busy={busy}
            compact
            onSubmit={handleReplaceSubmit}
            onCancel={() => setShowReplace(false)}
          />
        </section>
      )}

      {!isDraft && (
        <dl className="tech-meta">
          <div>
            <dt>ID</dt>
            <dd>
              <code>{item.id}</code>
            </dd>
          </div>
          <div>
            <dt>SHA-256</dt>
            <dd className="checksum-cell">
              <code title={item.checksum}>{shortChecksum}</code>
              {item.checksum && (
                <button
                  type="button"
                  className="btn-link"
                  aria-label="Copiar checksum SHA-256"
                  onClick={() => copyValue(item.checksum, 'sha', 'Checksum SHA-256 copiado.')}
                >
                  {copiedField === 'sha' ? 'Copiado' : 'Copiar'}
                </button>
              )}
            </dd>
          </div>
        </dl>
      )}

      <div className="view-bar">
        <div className="segmented-tabs" role="tablist" aria-label="Formato de visualización">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'text'}
            className={`tab-btn ${activeTab === 'text' ? 'is-selected' : ''}`}
            onClick={() => setActiveTab('text')}
          >
            <FileTextIcon size={15} />
            <span>Texto plano</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'markdown'}
            className={`tab-btn ${activeTab === 'markdown' ? 'is-selected' : ''}`}
            onClick={() => setActiveTab('markdown')}
          >
            <MarkdownIcon size={15} />
            <span>Markdown</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'compare'}
            className={`tab-btn ${activeTab === 'compare' ? 'is-selected' : ''}`}
            onClick={() => setActiveTab('compare')}
          >
            <ColumnsIcon size={15} />
            <span>Comparar</span>
          </button>
        </div>

        <div className="actions">
          {activeTab === 'text' ? (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={!plainText}
              onClick={() => copyValue(plainText, 'text', 'Texto plano copiado al portapapeles.')}
            >
              {copiedField === 'text' ? <CheckIcon size={14} /> : <CopyIcon size={14} />}
              <span>{copiedField === 'text' ? 'Copiado' : 'Copiar texto'}</span>
            </button>
          ) : (
            <>
              {hasSessionFile && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={busy || extractingLocal}
                  onClick={handleReExtract}
                >
                  <RefreshIcon size={14} />
                  <span>{extractingLocal ? 'Extrayendo…' : 'Re-extraer (/extract)'}</span>
                </button>
              )}

              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={!markdownContent}
                onClick={() =>
                  copyValue(markdownContent, 'md', 'Markdown copiado al portapapeles.')
                }
              >
                {copiedField === 'md' ? <CheckIcon size={14} /> : <CopyIcon size={14} />}
                <span>{copiedField === 'md' ? 'Copiado' : 'Copiar MD'}</span>
              </button>

              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={!markdownContent}
                onClick={downloadMarkdown}
              >
                <DownloadIcon size={14} />
                <span>Descargar .md</span>
              </button>
            </>
          )}
        </div>
      </div>

      {!isDraft && (activeTab === 'markdown' || activeTab === 'compare') && !isLiveMarkdown && (
        <div className="info-strip">
          <div className="info-strip-copy">
            <strong>Markdown generado desde el texto guardado</strong>
            <span>
              El backend conserva sólo texto y metadatos. Si querés el paginado y la detección de
              imágenes de <code>/extract</code>, adjuntá el PDF original:
            </span>
          </div>
          <input
            ref={attachInputRef}
            type="file"
            accept="application/pdf,.pdf"
            className="sr-only"
            onChange={handleAttachChange}
          />
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={busy || extractingLocal}
            onClick={() => attachInputRef.current?.click()}
          >
            <UploadIcon size={14} />
            <span>{extractingLocal ? 'Extrayendo…' : 'Procesar con /extract'}</span>
          </button>
        </div>
      )}

      {!plainText && (
        <div className="empty-notice" role="status">
          <AlertIcon size={16} />
          <p>
            Este PDF contiene sólo imágenes escaneadas o no posee capa de texto extraíble (sin OCR).
          </p>
        </div>
      )}

      {extractingLocal && !isLiveMarkdown ? (
        <div className="extract-loading" aria-busy="true" role="status">
          <span className="spinner" aria-hidden="true" />
          <span>Ejecutando extracción a Markdown con /extract…</span>
        </div>
      ) : activeTab === 'text' ? (
        <section className="content-section" aria-label="Texto plano">
          <div className="section-label-row">
            <h3>Texto plano</h3>
            {plainText && (
              <span className="char-count">
                {plainText.length.toLocaleString('es-AR')} caracteres
              </span>
            )}
          </div>
          <pre className="text-viewer">
            {plainText || '(Sin capa de texto extraíble)'}
          </pre>
        </section>
      ) : activeTab === 'markdown' ? (
        <section className="content-section" aria-label="Markdown renderizado">
          <div className="section-label-row">
            <h3>Markdown renderizado</h3>
            <span className="char-count">
              {isLiveMarkdown ? 'Fuente: servicio /extract' : 'Fuente: texto guardado'}
            </span>
          </div>
          <div className="markdown-body">
            <Markdown>{markdownContent}</Markdown>
          </div>
        </section>
      ) : (
        <section className="comparison-grid" aria-label="Comparación de texto plano y Markdown">
          <div className="comparison-pane">
            <h3>Texto plano (CRUD)</h3>
            <pre className="text-viewer">{plainText || '(Sin texto plano)'}</pre>
          </div>
          <div className="comparison-pane">
            <h3>Markdown renderizado</h3>
            <div className="markdown-body">
              <Markdown>{markdownContent}</Markdown>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
