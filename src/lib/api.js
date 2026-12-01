export const STATUS_MESSAGES = {
  400: 'El archivo enviado no es un PDF válido o está cifrado.',
  404: 'El documento solicitado ya no existe.',
  409: 'Este PDF ya se encuentra guardado en la biblioteca (checksum SHA-256 duplicado).',
  413: 'El archivo supera el tamaño máximo permitido.',
  415: 'Formato de archivo no admitido. Enviá un documento PDF.',
  429: 'Demasiadas solicitudes seguidas (Rate Limit). Aguardá un segundo y reintentá.',
  500: 'Error interno del servidor o servicio backend no disponible.',
  502: 'Un servicio interno no respondió correctamente.',
  503: 'El servicio está ocupado o con circuito abierto temporalmente. Reintentá en breve.',
  504: 'Se agotó el tiempo de espera procesando el documento.',
};

export const LIMITS = {
  documents: 5 * 1024 * 1024,
  extract: 12 * 1024 * 1024,
};

export async function apiRequest(path, options = {}) {
  let response;
  try {
    response = await fetch(path, options);
  } catch (err) {
    if (err?.name === 'AbortError') throw err;
    throw new Error('No se pudo conectar con el servidor. Verificá que los servicios estén activos.');
  }

  if (!response.ok) {
    let detail;
    try {
      detail = (await response.json()).detail;
    } catch {
      detail = null;
    }
    const friendly = STATUS_MESSAGES[response.status];
    const message =
      typeof detail === 'string' && detail
        ? `${detail} (HTTP ${response.status})`
        : friendly || `Error HTTP ${response.status}`;
    const error = new Error(message);
    error.status = response.status;
    throw error;
  }

  const data = response.status === 204 ? null : await response.json();
  return {
    data,
    headers: {
      cache: response.headers.get('X-Cache') || response.headers.get('X-Extract-Cache'),
      saga: response.headers.get('X-Saga-Status'),
    },
  };
}

export function formatBytes(bytes) {
  if (typeof bytes !== 'number' || Number.isNaN(bytes) || bytes < 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  const kib = bytes / 1024;
  if (kib < 1024) {
    return `${Number(kib.toFixed(1))} KiB`;
  }
  const mib = kib / 1024;
  return `${Number(mib.toFixed(2))} MiB`;
}

export function formatDate(isoString) {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return new Intl.DateTimeFormat('es-AR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatShortDate(isoString) {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('es-AR', {
    day: '2-digit',
    month: 'short',
  }).format(date);
}

export function toMarkdownFilename(originalName) {
  if (!originalName) return 'extraccion-pdflab.md';
  const base = originalName
    .replace(/\.pdf$/i, '')
    .replace(/[^\w.-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `${base || 'extraccion-pdflab'}.md`;
}

export function buildFallbackMarkdown(doc) {
  const title = (doc.filename || 'Documento').replace(/\.pdf$/i, '');
  const body = doc.text?.trim()
    ? doc.text.trim()
    : '> *[Este PDF no contiene capa de texto extraíble (sin OCR).]*';
  return `# ${title}\n\n${body}`;
}
