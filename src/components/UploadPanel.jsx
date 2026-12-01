import React from 'react';
import { FileDropzone } from './FileDropzone.jsx';
import { MarkdownIcon, SaveIcon } from './Icons.jsx';

export function UploadPanel({ busy, docsCount, onSave, onExtract }) {
  return (
    <div className="upload-panel">
      <div className="panel-heading">
        <h2>Nuevo documento PDF</h2>
        <p className="panel-subtitle">
          Elegí un PDF para guardarlo en la biblioteca o extraer su Markdown al instante.
          {docsCount > 0 && ' También podés seleccionar cualquiera de tus documentos subidos a la izquierda.'}
        </p>
      </div>

      <FileDropzone
        id="unified-pdf-input"
        mode="dual"
        busy={busy}
        onSave={onSave}
        onExtract={onExtract}
      />

      <div className="mode-notes" aria-label="Opciones disponibles">
        <div className="mode-note">
          <span className="mode-note-icon mode-note-icon-save">
            <SaveIcon size={16} />
          </span>
          <div>
            <strong>Guardar en biblioteca (CRUD)</strong>
            <p>
              Hasta 5 MiB. Persiste texto plano, tamaño y SHA-256 para consultar, reemplazar,
              eliminar y ver en Markdown.
            </p>
          </div>
        </div>

        <div className="mode-note">
          <span className="mode-note-icon mode-note-icon-extract">
            <MarkdownIcon size={16} />
          </span>
          <div>
            <strong>Sólo extraer a Markdown</strong>
            <p>
              Hasta 12 MiB. Convierte por página y detecta imágenes embebidas (sin OCR), con opción
              de guardarlo después en un clic.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
