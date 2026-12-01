import React from 'react';
import { AlertIcon, CheckIcon, CloseIcon } from './Icons.jsx';

export function StatusBanner({ status, busy, busyLabel = 'Procesando documento…', onDismiss }) {
  if (busy) {
    return (
      <div className="status-banner status-loading" role="status" aria-live="polite">
        <span className="spinner" aria-hidden="true" />
        <span>{busyLabel}</span>
      </div>
    );
  }

  if (!status?.text) {
    return <div className="status-slot" aria-live="polite" />;
  }

  const isError = status.type === 'error';
  const isSuccess = status.type === 'success';

  return (
    <div
      className={`status-banner status-${status.type || 'info'}`}
      role={isError ? 'alert' : 'status'}
      aria-live={isError ? 'assertive' : 'polite'}
    >
      <span className="status-icon">
        {isError ? <AlertIcon size={16} /> : isSuccess ? <CheckIcon size={16} /> : null}
      </span>
      <span className="status-text">{status.text}</span>
      {onDismiss && (
        <button
          type="button"
          className="btn-icon status-dismiss"
          onClick={onDismiss}
          aria-label="Cerrar aviso"
        >
          <CloseIcon size={14} />
        </button>
      )}
    </div>
  );
}
