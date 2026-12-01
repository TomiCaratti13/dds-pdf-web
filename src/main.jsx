import React, {useEffect, useState} from 'react';
import {createRoot} from 'react-dom/client';
import Markdown from 'react-markdown';
import './style.css';

const STATUS_MESSAGES = {
  400: 'El archivo enviado no es un PDF válido o está cifrado.',
  404: 'El documento solicitado ya no existe.',
  409: 'Este PDF ya se encuentra guardado en la biblioteca (checksum SHA-256 duplicado).',
  413: 'El archivo supera el tamaño máximo permitido.',
  429: 'Demasiadas solicitudes seguidas (Rate Limit). Aguardá un segundo y reintentá.',
  502: 'Un servicio interno no respondió correctamente.',
  503: 'El servicio está ocupado o con circuito abierto temporalmente. Reintentá en breve.',
  504: 'Se agotó el tiempo de espera procesando el documento.',
};

function App() {
  const [docs,setDocs]=useState([]), [selected,setSelected]=useState(null);
  const [busy,setBusy]=useState(false), [message,setMessage]=useState(''), [mode,setMode]=useState('documents');
  const [extraction,setExtraction]=useState(null), [query,setQuery]=useState(''), [compareView,setCompareView]=useState(false);

  async function api(path,options={}) {
    const response=await fetch(path,options);
    if(!response.ok) {
      let detail;
      try{detail=(await response.json()).detail}catch{}
      const friendly=STATUS_MESSAGES[response.status];
      throw Error(typeof detail==='string'&&detail?`${detail} (HTTP ${response.status})`:(friendly||`Error HTTP ${response.status}`));
    }
    return response.status===204?null:response.json();
  }
  async function refresh(searchQuery=query){
    const qs=searchQuery.trim()?`?q=${encodeURIComponent(searchQuery.trim())}`:'';
    setDocs(await api(`/documents/${qs}`));
  }
  useEffect(()=>{refresh('').catch(e=>setMessage(e.message))},[]);
  async function handleSearch(event){
    const value=event.target.value;
    setQuery(value);
    try{await refresh(value)}catch(e){setMessage(e.message)}
  }
  async function submit(event){
    event.preventDefault();
    if(busy)return;
    setBusy(true);setMessage('');
    const form=new FormData(event.currentTarget);
    try {
      if(mode==='extract') {setExtraction(await api('/extract',{method:'POST',body:form}));setMessage('Extracción completada')}
      else {const result=await api(selected?`/documents/${selected.id}`:'/documents/upload',{method:selected?'PUT':'POST',body:form});await refresh();setSelected(result);setMessage('Documento guardado')}
    }catch(e){setMessage(e.message)}finally{setBusy(false)}
  }
  async function remove(){
    if(!selected || !window.confirm('¿Eliminar este documento?'))return;
    setBusy(true);try{await api(`/documents/${selected.id}`,{method:'DELETE'});setSelected(null);await refresh();setMessage('Documento eliminado')}catch(e){setMessage(e.message)}finally{setBusy(false)}
  }
  async function copyMarkdown(){
    if(!extraction?.content)return;
    try{await navigator.clipboard.writeText(extraction.content);setMessage('Markdown copiado al portapapeles')}catch{setMessage('No se pudo copiar automáticamente')}
  }
  function downloadMarkdown(){
    if(!extraction?.content)return;
    const blob=new Blob([extraction.content],{type:'text/markdown;charset=utf-8'});
    const url=URL.createObjectURL(blob);
    const link=document.createElement('a');
    link.href=url;link.download='extraccion-pdflab.md';link.click();
    URL.revokeObjectURL(url);
    setMessage('Archivo .md descargado');
  }
  return <main>
    <header><span className="eyebrow">UTN · DESARROLLO DE SOFTWARE 2026</span><h1>PDF Lab<span>.</span></h1><p>Del documento al texto. Un laboratorio de microservicios.</p></header>
    <nav aria-label="Modo de trabajo"><button aria-pressed={mode==='documents'} onClick={()=>setMode('documents')}>Biblioteca</button><button aria-pressed={mode==='extract'} onClick={()=>setMode('extract')}>Extracción a Markdown</button></nav>
    <p role="status" aria-live="polite">{busy?'Procesando…':message}</p>
    <section className="workspace"><aside><h2>{mode==='documents'?'Documentos':'Laboratorio'}</h2>
      {mode==='documents'&&<>
        <button onClick={()=>setSelected(null)}>+ Nuevo documento</button>
        <input type="search" aria-label="Buscar documentos por nombre o contenido" placeholder="Buscar por nombre o texto…" value={query} onChange={handleSearch} className="search-input"/>
        <ul>{docs.map(doc=><li key={doc.id}><button aria-pressed={selected?.id===doc.id} onClick={()=>setSelected(doc)}>{doc.filename}<small>{(doc.size/1024).toFixed(1)} KiB</small></button></li>)}</ul>
        {!docs.length&&<p>{query?'Sin coincidencias para la búsqueda.':'Tu biblioteca está vacía. Subí el primer PDF.'}</p>}
      </>}
      <p>La biblioteca conserva texto y metadatos. El laboratorio devuelve Markdown sin guardar el documento.</p></aside>
      <article><h2>{mode==='extract'?'Extraer sin guardar':selected?'Reemplazar documento':'Subir PDF'}</h2>
        <form onSubmit={submit}><label htmlFor="pdf">Archivo PDF · {mode==='extract'?'hasta 12 MiB':'hasta 5 MiB'}</label><input id="pdf" name="file" type="file" accept="application/pdf,.pdf" required disabled={busy}/><button disabled={busy} type="submit">{mode==='extract'?'Extraer':selected?'Reemplazar':'Guardar documento'}</button></form>
        {mode==='documents'&&selected&&<><div className="details"><h3>{selected.filename}</h3><button className="danger" disabled={busy} onClick={remove}>Eliminar</button></div><small>ID: {selected.id}<br/>SHA-256: {selected.checksum}</small><pre>{selected.text||'Este PDF contiene sólo imágenes escaneadas o no posee capa de texto extraíble (sin OCR).'}</pre></>}
        {mode==='extract'&&extraction&&<>
          <div className="details">
            <p><strong>{extraction.page_count}</strong> página(s) · {extraction.has_images?`${extraction.image_count} imagen(es) embebida(s) (sin OCR)`:'Sin imágenes embebidas'}</p>
            <div className="actions">
              <button type="button" onClick={()=>setCompareView(!compareView)} aria-pressed={compareView}>{compareView?'Ver sólo Markdown':'Comparar Texto vs. Markdown'}</button>
              <button type="button" onClick={copyMarkdown} disabled={!extraction.content}>Copiar Markdown</button>
              <button type="button" onClick={downloadMarkdown} disabled={!extraction.content}>Descargar .md</button>
            </div>
          </div>
          {!extraction.text&&<p className="empty-notice">Este PDF no contiene una capa de texto extraíble (posible documento escaneado sin OCR).</p>}
          {compareView?(
            <div className="comparison-grid">
              <div><h3>Texto plano (Etapa 1)</h3><pre>{extraction.text||'(Sin texto plano)'}</pre></div>
              <div><h3>Markdown renderizado</h3><div className="markdown"><Markdown>{extraction.content}</Markdown></div></div>
            </div>
          ):(
            <div className="markdown"><Markdown>{extraction.content}</Markdown></div>
          )}
        </>}
      </article></section><footer>Tomás Caratti · Felipe Mora — Proyecto académico. Sin OCR.</footer>
  </main>
}
createRoot(document.getElementById('root')).render(<App/>);
