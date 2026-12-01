import React from 'react';
import { formatBytes, formatShortDate } from '../lib/api.js';
import {
  AlertIcon,
  CloseIcon,
  FileTextIcon,
  MarkdownIcon,
  PlusIcon,
  SearchIcon,
} from './Icons.jsx';

export function DocumentSidebar({
  docs,
  drafts,
  activeSelection,
  extractionsById,
  query,
  isLoading,
  loadError,
  onNewUpload,
  onSelectSaved,
  onSelectDraft,
  onQueryChange,
  onRetryLoad,
}) {
  const isUploadView = activeSelection.type === 'upload';

  return (
    <aside className="sidebar" aria-label="Documentos subidos y extracciones">
      <div className="sidebar-top">
        <div className="sidebar-header">
          <h2>Documentos subidos</h2>
          {!isLoading && !loadError && (
            <span className="count-pill" aria-label={`${docs.length} documentos guardados`}>
              {docs.length}
            </span>
          )}
        </div>

        <button
          type="button"
          className={`btn btn-new ${isUploadView ? 'is-active' : ''}`}
          onClick={onNewUpload}
        >
          <PlusIcon size={15} />
          <span>Subir o extraer PDF</span>
        </button>

        <div className="search-field">
          <span className="search-icon">
            <SearchIcon size={15} />
          </span>
          <input
            type="search"
            aria-label="Buscar documentos subidos por nombre o contenido"
            placeholder="Buscar en subidos…"
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
            className="search-input"
          />
          {query && (
            <button
              type="button"
              className="btn-icon search-clear"
              onClick={() => onQueryChange('')}
              aria-label="Limpiar búsqueda"
            >
              <CloseIcon size={14} />
            </button>
          )}
        </div>
      </div>

      <div className="doc-list-wrap">
        {drafts.length > 0 && (
          <div className="sidebar-group">
            <div className="sidebar-group-label">Extracciones sin guardar</div>
            <ul className="doc-list" role="list">
              {drafts.map((draft) => {
                const isSelected =
                  activeSelection.type === 'draft' && activeSelection.id === draft.id;
                return (
                  <li key={draft.id}>
                    <button
                      type="button"
                      className={`doc-item ${isSelected ? 'is-selected' : ''}`}
                      aria-current={isSelected ? 'true' : undefined}
                      onClick={() => onSelectDraft(draft.id)}
                    >
                      <span className="doc-item-icon doc-item-icon-draft">
                        <MarkdownIcon size={15} />
                      </span>
                      <span className="doc-item-body">
                        <span className="doc-item-title">{draft.filename}</span>
                        <span className="doc-item-meta">
                          <span>{formatBytes(draft.size)}</span>
                          <span className="dot" aria-hidden="true">·</span>
                          <span className="tag-inline tag-draft">Sin guardar</span>
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        <div className="sidebar-group">
          {drafts.length > 0 && <div className="sidebar-group-label">Biblioteca (CRUD)</div>}

          {isLoading ? (
            <div className="skeleton-list" aria-busy="true" aria-label="Cargando documentos">
              <div className="skeleton-item" />
              <div className="skeleton-item" />
              <div className="skeleton-item" />
            </div>
          ) : loadError ? (
            <div className="sidebar-state sidebar-state-error" role="alert">
              <AlertIcon size={18} />
              <p>{loadError}</p>
              <button type="button" className="btn btn-secondary btn-sm" onClick={onRetryLoad}>
                Reintentar
              </button>
            </div>
          ) : docs.length === 0 ? (
            <div className="sidebar-state" role="status">
              <FileTextIcon size={20} className="muted-icon" />
              <p>
                {query.trim()
                  ? `Sin coincidencias para «${query.trim()}».`
                  : 'Todavía no hay PDFs guardados. Subí el primero para empezar.'}
              </p>
              {query.trim() && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => onQueryChange('')}
                >
                  Limpiar búsqueda
                </button>
              )}
            </div>
          ) : (
            <ul className="doc-list" role="list">
              {docs.map((doc) => {
                const isSelected =
                  activeSelection.type === 'saved' && activeSelection.id === doc.id;
                const hasLiveMd = Boolean(extractionsById[doc.id]);
                const shortDate = formatShortDate(doc.updated_at || doc.created_at);

                return (
                  <li key={doc.id}>
                    <button
                      type="button"
                      className={`doc-item ${isSelected ? 'is-selected' : ''}`}
                      aria-current={isSelected ? 'true' : undefined}
                      onClick={() => onSelectSaved(doc.id)}
                    >
                      <span className="doc-item-icon">
                        <FileTextIcon size={15} />
                      </span>
                      <span className="doc-item-body">
                        <span className="doc-item-title">{doc.filename}</span>
                        <span className="doc-item-meta">
                          <span>{formatBytes(doc.size)}</span>
                          {shortDate && (
                            <>
                              <span className="dot" aria-hidden="true">·</span>
                              <span>{shortDate}</span>
                            </>
                          )}
                          {hasLiveMd && (
                            <>
                              <span className="dot" aria-hidden="true">·</span>
                              <span className="tag-inline tag-md">MD</span>
                            </>
                          )}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </aside>
  );
}
