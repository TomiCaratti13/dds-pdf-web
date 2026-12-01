import React, { useCallback, useEffect, useRef, useState } from 'react';
import { DocumentSidebar } from './components/DocumentSidebar.jsx';
import { DocumentWorkbench } from './components/DocumentWorkbench.jsx';
import { FileTextIcon, PlusIcon } from './components/Icons.jsx';
import { StatusBanner } from './components/StatusBanner.jsx';
import { UploadPanel } from './components/UploadPanel.jsx';
import { apiRequest } from './lib/api.js';

export function App() {
  const [docs, setDocs] = useState([]);
  const [drafts, setDrafts] = useState([]);
  const [activeSelection, setActiveSelection] = useState({ type: 'upload', id: null });
  const [preferredTab, setPreferredTab] = useState('text');

  // Keep in-memory PDFs and live /extract responses during the session so uploaded
  // documents can be extracted to Markdown without re-uploading, and stateless
  // extractions can be saved to the CRUD library in one click.
  const [sessionFilesById, setSessionFilesById] = useState({});
  const [extractionsById, setExtractionsById] = useState({});

  const [query, setQuery] = useState('');
  const [isLoadingDocs, setIsLoadingDocs] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [busy, setBusy] = useState(false);
  const [busyLabel, setBusyLabel] = useState('Procesando…');
  const [status, setStatus] = useState(null);

  const isFirstSearch = useRef(true);
  const hasAutoSelected = useRef(false);

  const fetchDocuments = useCallback(async (searchText, signal) => {
    setIsLoadingDocs(true);
    setLoadError('');
    try {
      const qs = searchText.trim() ? `?q=${encodeURIComponent(searchText.trim())}` : '';
      const { data } = await apiRequest(`/documents/${qs}`, { signal });
      const list = Array.isArray(data) ? data : [];
      setDocs(list);

      if (!hasAutoSelected.current) {
        hasAutoSelected.current = true;
        if (list.length > 0) {
          setActiveSelection({ type: 'saved', id: list[0].id });
          setPreferredTab('text');
        }
      }
      return list;
    } catch (error) {
      if (error?.name === 'AbortError') return null;
      setLoadError(error.message);
      return null;
    } finally {
      if (!signal?.aborted) {
        setIsLoadingDocs(false);
      }
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const delay = isFirstSearch.current ? 0 : 240;
    isFirstSearch.current = false;

    const timer = setTimeout(() => {
      fetchDocuments(query, controller.signal);
    }, delay);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, fetchDocuments]);

  async function handleSaveNew(file) {
    if (busy) return false;
    setBusy(true);
    setBusyLabel('Guardando PDF en la biblioteca…');
    setStatus(null);

    const form = new FormData();
    form.append('file', file);

    try {
      const { data } = await apiRequest('/documents/upload', { method: 'POST', body: form });
      setSessionFilesById((prev) => ({ ...prev, [data.id]: file }));
      await fetchDocuments(query);
      setPreferredTab('text');
      setActiveSelection({ type: 'saved', id: data.id });
      setStatus({
        type: 'success',
        text: `«${data.filename}» guardado en la biblioteca. Podés ver su texto o abrir la pestaña Extracción Markdown sin volver a subirlo.`,
      });
      return true;
    } catch (error) {
      setStatus({ type: 'error', text: error.message });
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function handleExtractStateless(file) {
    if (busy) return false;
    setBusy(true);
    setBusyLabel('Extrayendo Markdown del PDF…');
    setStatus(null);

    const form = new FormData();
    form.append('file', file);

    try {
      const { data, headers } = await apiRequest('/extract', { method: 'POST', body: form });
      const draftId = `draft-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const extraction = { ...data, cache: headers.cache || null };
      const newDraft = {
        id: draftId,
        kind: 'draft',
        filename: file.name,
        size: file.size,
        file,
        extraction,
      };

      setDrafts((prev) => [newDraft, ...prev]);
      setSessionFilesById((prev) => ({ ...prev, [draftId]: file }));
      setPreferredTab('markdown');
      setActiveSelection({ type: 'draft', id: draftId });
      setStatus({
        type: 'success',
        text: `Extracción lista (${data.page_count} ${
          data.page_count === 1 ? 'página' : 'páginas'
        }). No se guardó en la biblioteca.`,
      });
      return true;
    } catch (error) {
      setStatus({ type: 'error', text: error.message });
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function handleReplace(docId, file) {
    if (busy) return false;
    setBusy(true);
    setBusyLabel('Reemplazando documento…');
    setStatus(null);

    const form = new FormData();
    form.append('file', file);

    try {
      const { data } = await apiRequest(`/documents/${docId}`, { method: 'PUT', body: form });
      setSessionFilesById((prev) => ({ ...prev, [data.id]: file }));
      setExtractionsById((prev) => {
        const next = { ...prev };
        delete next[data.id];
        return next;
      });
      await fetchDocuments(query);
      setActiveSelection({ type: 'saved', id: data.id });
      setStatus({ type: 'success', text: `Documento actualizado a «${data.filename}».` });
      return true;
    } catch (error) {
      setStatus({ type: 'error', text: error.message });
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(docId) {
    if (busy) return;
    setBusy(true);
    setBusyLabel('Eliminando documento…');
    setStatus(null);

    try {
      await apiRequest(`/documents/${docId}`, { method: 'DELETE' });
      setSessionFilesById((prev) => {
        const next = { ...prev };
        delete next[docId];
        return next;
      });
      setExtractionsById((prev) => {
        const next = { ...prev };
        delete next[docId];
        return next;
      });
      const updated = await fetchDocuments(query);
      if (updated && updated.length > 0) {
        setActiveSelection({ type: 'saved', id: updated[0].id });
      } else {
        setActiveSelection({ type: 'upload', id: null });
      }
      setStatus({ type: 'success', text: 'Documento eliminado de la biblioteca.' });
    } catch (error) {
      setStatus({ type: 'error', text: error.message });
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveDraft(draftId) {
    const draft = drafts.find((d) => d.id === draftId);
    if (!draft?.file || busy) return;
    setBusy(true);
    setBusyLabel('Guardando extracción en la biblioteca…');
    setStatus(null);

    const form = new FormData();
    form.append('file', draft.file);

    try {
      const { data } = await apiRequest('/documents/upload', { method: 'POST', body: form });
      setDrafts((prev) => prev.filter((d) => d.id !== draftId));
      setSessionFilesById((prev) => {
        const next = { ...prev, [data.id]: draft.file };
        delete next[draftId];
        return next;
      });
      setExtractionsById((prev) => ({ ...prev, [data.id]: draft.extraction }));
      await fetchDocuments(query);
      setPreferredTab('markdown');
      setActiveSelection({ type: 'saved', id: data.id });
      setStatus({ type: 'success', text: `«${data.filename}» guardado en la biblioteca.` });
    } catch (error) {
      setStatus({ type: 'error', text: error.message });
    } finally {
      setBusy(false);
    }
  }

  function handleDiscardDraft(draftId) {
    setDrafts((prev) => prev.filter((d) => d.id !== draftId));
    setSessionFilesById((prev) => {
      const next = { ...prev };
      delete next[draftId];
      return next;
    });
    if (docs.length > 0) {
      setActiveSelection({ type: 'saved', id: docs[0].id });
    } else {
      setActiveSelection({ type: 'upload', id: null });
    }
    setStatus({ type: 'info', text: 'Extracción temporal descartada.' });
  }

  const runExtractWithFile = useCallback(async (targetId, file) => {
    const form = new FormData();
    form.append('file', file);
    try {
      const { data, headers } = await apiRequest('/extract', { method: 'POST', body: form });
      const result = { ...data, cache: headers.cache || null };

      if (targetId.startsWith('draft-')) {
        setDrafts((prev) =>
          prev.map((d) => (d.id === targetId ? { ...d, extraction: result } : d))
        );
      } else {
        setExtractionsById((prev) => ({ ...prev, [targetId]: result }));
      }
      setStatus({
        type: 'success',
        text: `Markdown extraído (${data.page_count} ${
          data.page_count === 1 ? 'página' : 'páginas'
        }${headers.cache ? ` · Caché ${headers.cache}` : ''}).`,
      });
      return true;
    } catch (error) {
      setStatus({ type: 'error', text: error.message });
      return false;
    }
  }, []);

  const handleRunExtractForDoc = useCallback(
    async (targetId) => {
      const file = sessionFilesById[targetId];
      if (!file) return false;
      return runExtractWithFile(targetId, file);
    },
    [sessionFilesById, runExtractWithFile]
  );

  const handleAttachPdfForExtract = useCallback(
    async (docId, file) => {
      setSessionFilesById((prev) => ({ ...prev, [docId]: file }));
      return runExtractWithFile(docId, file);
    },
    [runExtractWithFile]
  );

  let activeItem = null;
  if (activeSelection.type === 'saved') {
    const found = docs.find((d) => d.id === activeSelection.id);
    if (found) activeItem = { ...found, kind: 'saved' };
  } else if (activeSelection.type === 'draft') {
    activeItem = drafts.find((d) => d.id === activeSelection.id) || null;
  }

  return (
    <div className="app-shell">
      <a className="skip-link" href="#workspace-content">
        Saltar al contenido principal
      </a>

      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand">
            <span className="brand-mark" aria-hidden="true">
              <FileTextIcon size={18} />
            </span>
            <div className="brand-text">
              <div className="brand-title-row">
                <h1>
                  PDF Lab<span aria-hidden="true">.</span>
                </h1>
                <span className="brand-badge">UTN · 2026</span>
              </div>
              <p className="brand-subtitle">Biblioteca CRUD y extracción a Markdown</p>
            </div>
          </div>

          <div className="topbar-actions">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                setActiveSelection({ type: 'upload', id: null });
              }}
            >
              <PlusIcon size={16} />
              <span>Nuevo PDF</span>
            </button>
          </div>
        </div>
      </header>

      <div className="container">
        <StatusBanner
          status={status}
          busy={busy}
          busyLabel={busyLabel}
          onDismiss={() => setStatus(null)}
        />

        <main className="workspace">
          <DocumentSidebar
            docs={docs}
            drafts={drafts}
            activeSelection={activeSelection}
            extractionsById={extractionsById}
            query={query}
            isLoading={isLoadingDocs}
            loadError={loadError}
            onNewUpload={() => setActiveSelection({ type: 'upload', id: null })}
            onSelectSaved={(id) => {
              setPreferredTab('text');
              setActiveSelection({ type: 'saved', id });
            }}
            onSelectDraft={(id) => {
              setPreferredTab('markdown');
              setActiveSelection({ type: 'draft', id });
            }}
            onQueryChange={setQuery}
            onRetryLoad={() => fetchDocuments(query)}
          />

          <section id="workspace-content" className="workspace-main" aria-label="Área de trabajo">
            {activeItem ? (
              <DocumentWorkbench
                item={activeItem}
                liveExtraction={extractionsById[activeItem.id] || null}
                hasSessionFile={Boolean(sessionFilesById[activeItem.id])}
                defaultTab={preferredTab}
                busy={busy}
                onReplace={handleReplace}
                onDelete={handleDelete}
                onSaveDraft={handleSaveDraft}
                onDiscardDraft={handleDiscardDraft}
                onRunExtractForDoc={handleRunExtractForDoc}
                onAttachPdfForExtract={handleAttachPdfForExtract}
                onNotify={setStatus}
              />
            ) : (
              <UploadPanel
                busy={busy}
                docsCount={docs.length}
                onSave={handleSaveNew}
                onExtract={handleExtractStateless}
              />
            )}
          </section>
        </main>

        <footer className="app-footer">
          <span>Tomás Caratti · Felipe Mora — Desarrollo de Software, UTN San Rafael.</span>
          <span>Sin OCR · Extracción directa de capa de texto PDF.</span>
        </footer>
      </div>
    </div>
  );
}
