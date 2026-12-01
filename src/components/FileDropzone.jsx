import React, { useRef, useState } from 'react';
import { formatBytes, LIMITS } from '../lib/api.js';
import {
  AlertIcon,
  CloseIcon,
  FileTextIcon,
  MarkdownIcon,
  SaveIcon,
  UploadIcon,
} from './Icons.jsx';

export function FileDropzone({
  id = 'pdf-input',
  mode = 'dual',
  maxBytes = LIMITS.extract,
  submitLabel = 'Subir PDF',
  busy = false,
  compact = false,
  onSave,
  onExtract,
  onSubmit,
  onCancel,
}) {
  const inputRef = useRef(null);
  const [file, setFile] = useState(null);
  const [dragging, setDragging] = useState(false);
  const [validationError, setValidationError] = useState('');

  const effectiveMax = mode === 'dual' ? LIMITS.extract : maxBytes;
  const exceedsCrudLimit = mode === 'dual' && file && file.size > LIMITS.documents;

  function validateAndSelect(candidate) {
    if (!candidate) return;
    const isPdf =
      candidate.type === 'application/pdf' ||
      candidate.name.toLowerCase().endsWith('.pdf');

    if (!isPdf) {
      setFile(null);
      setValidationError('Seleccioná un archivo con extensión .pdf.');
      return;
    }

    if (effectiveMax && candidate.size > effectiveMax) {
      setFile(null);
      setValidationError(
        `El archivo pesa ${formatBytes(candidate.size)} y supera el máximo permitido de ${formatBytes(
          effectiveMax
        )}.`
      );
      return;
    }

    if (candidate.size === 0) {
      setFile(null);
      setValidationError('El archivo está vacío.');
      return;
    }

    setValidationError('');
    setFile(candidate);
  }

  function handleChange(event) {
    validateAndSelect(event.target.files?.[0]);
  }

  function handleDrop(event) {
    event.preventDefault();
    setDragging(false);
    if (busy) return;
    validateAndSelect(event.dataTransfer?.files?.[0]);
  }

  function handleDragOver(event) {
    event.preventDefault();
    if (!busy) setDragging(true);
  }

  function handleDragLeave(event) {
    if (!event.currentTarget.contains(event.relatedTarget)) {
      setDragging(false);
    }
  }

  function clearFile() {
    setFile(null);
    setValidationError('');
    if (inputRef.current) inputRef.current.value = '';
  }

  async function runAction(actionFn) {
    if (busy) return;
    if (!file) {
      setValidationError('Elegí un archivo PDF antes de continuar.');
      inputRef.current?.focus();
      return;
    }
    const ok = await actionFn?.(file);
    if (ok) clearFile();
  }

  function handleFormSubmit(event) {
    event.preventDefault();
    if (mode === 'dual') {
      if (exceedsCrudLimit) {
        runAction(onExtract);
      } else {
        runAction(onSave);
      }
    } else {
      runAction(onSubmit);
    }
  }

  const maxLabel =
    mode === 'dual'
      ? `Hasta ${formatBytes(LIMITS.documents)} para guardar · hasta ${formatBytes(
          LIMITS.extract
        )} para extraer`
      : `Formato PDF · hasta ${formatBytes(effectiveMax)}`;

  return (
    <form
      className={`upload-form ${compact ? 'upload-form-compact' : ''}`}
      onSubmit={handleFormSubmit}
      noValidate
    >
      <div
        className={`dropzone ${dragging ? 'is-dragging' : ''} ${file ? 'has-file' : ''} ${
          validationError ? 'has-error' : ''
        }`}
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
      >
        <input
          ref={inputRef}
          id={id}
          name="file"
          type="file"
          accept="application/pdf,.pdf"
          className={file ? 'sr-only' : 'dropzone-input'}
          disabled={busy}
          onChange={handleChange}
          aria-label={`Seleccionar archivo PDF (${maxLabel})`}
        />

        {!file ? (
          <label htmlFor={id} className="dropzone-trigger">
            <span className="dropzone-icon">
              <UploadIcon size={compact ? 18 : 22} />
            </span>
            <span className="dropzone-copy">
              <strong>
                {dragging ? 'Soltá el archivo PDF acá' : 'Arrastrá un PDF o hacé clic para elegirlo'}
              </strong>
              <span className="dropzone-meta">{maxLabel}</span>
            </span>
          </label>
        ) : (
          <div className="selected-file">
            <span className="selected-file-icon">
              <FileTextIcon size={18} />
            </span>
            <div className="selected-file-info">
              <span className="selected-file-name" title={file.name}>
                {file.name}
              </span>
              <span className="selected-file-size">{formatBytes(file.size)}</span>
            </div>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => inputRef.current?.click()}
              disabled={busy}
            >
              Cambiar
            </button>
            <button
              type="button"
              className="btn-icon"
              onClick={clearFile}
              disabled={busy}
              aria-label="Quitar archivo seleccionado"
            >
              <CloseIcon size={15} />
            </button>
          </div>
        )}
      </div>

      {validationError && (
        <p className="field-error" role="alert">
          <AlertIcon size={14} />
          <span>{validationError}</span>
        </p>
      )}

      {exceedsCrudLimit && !validationError && (
        <p className="field-hint" role="status">
          <AlertIcon size={14} />
          <span>
            Este archivo supera los {formatBytes(LIMITS.documents)} permitidos para guardar en la
            biblioteca, pero podés extraerlo a Markdown sin guardarlo.
          </span>
        </p>
      )}

      <div className="upload-actions">
        {mode === 'dual' ? (
          <>
            <button
              type="button"
              className="btn btn-primary"
              disabled={busy || !file || exceedsCrudLimit}
              onClick={() => runAction(onSave)}
            >
              <SaveIcon size={15} />
              <span>{busy ? 'Procesando…' : 'Guardar en biblioteca'}</span>
            </button>

            <button
              type="button"
              className="btn btn-secondary"
              disabled={busy || !file}
              onClick={() => runAction(onExtract)}
            >
              <MarkdownIcon size={15} />
              <span>Sólo extraer a Markdown</span>
            </button>
          </>
        ) : (
          <button type="submit" className="btn btn-primary" disabled={busy || !file}>
            <UploadIcon size={15} />
            <span>{busy ? 'Procesando…' : submitLabel}</span>
          </button>
        )}

        {onCancel && (
          <button type="button" className="btn btn-ghost" onClick={onCancel} disabled={busy}>
            Cancelar
          </button>
        )}
      </div>
    </form>
  );
}
