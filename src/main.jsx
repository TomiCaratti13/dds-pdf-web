import React, {useEffect, useState} from 'react';
import {createRoot} from 'react-dom/client';
import Markdown from 'react-markdown';
import './style.css';

function App() {
  const [docs,setDocs]=useState([]), [selected,setSelected]=useState(null);
  const [busy,setBusy]=useState(false), [message,setMessage]=useState(''), [mode,setMode]=useState('documents');
  const [extraction,setExtraction]=useState(null);
  async function api(path,options={}) {
    const response=await fetch(path,options);
    if(!response.ok) {let detail;try{detail=(await response.json()).detail}catch{}throw Error(typeof detail==='string'?detail:`Error HTTP ${response.status}`)}
    return response.status===204?null:response.json();
  }
  async function refresh(){setDocs(await api('/documents/'))}
  useEffect(()=>{refresh().catch(e=>setMessage(e.message))},[]);
  async function submit(event){
    event.preventDefault();setBusy(true);setMessage('');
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
  return <main>
    <header><span className="eyebrow">UTN · DESARROLLO DE SOFTWARE 2026</span><h1>PDF Lab<span>.</span></h1><p>Del documento al texto. Un laboratorio de microservicios.</p></header>
    <nav aria-label="Modo de trabajo"><button aria-pressed={mode==='documents'} onClick={()=>setMode('documents')}>Biblioteca</button><button aria-pressed={mode==='extract'} onClick={()=>setMode('extract')}>Extracción a Markdown</button></nav>
    <p role="status" aria-live="polite">{busy?'Procesando…':message}</p>
    <section className="workspace"><aside><h2>{mode==='documents'?'Documentos':'Laboratorio'}</h2>
      {mode==='documents'&&<><button onClick={()=>setSelected(null)}>+ Nuevo documento</button><ul>{docs.map(doc=><li key={doc.id}><button aria-pressed={selected?.id===doc.id} onClick={()=>setSelected(doc)}>{doc.filename}<small>{(doc.size/1024).toFixed(1)} KiB</small></button></li>)}</ul>{!docs.length&&<p>Tu biblioteca está vacía. Subí el primer PDF.</p>}</>}
      <p>La biblioteca conserva texto y metadatos. El laboratorio devuelve Markdown sin guardar el documento.</p></aside>
      <article><h2>{mode==='extract'?'Extraer sin guardar':selected?'Reemplazar documento':'Subir PDF'}</h2>
        <form onSubmit={submit}><label htmlFor="pdf">Archivo PDF · {mode==='extract'?'hasta 12 MiB':'hasta 5 MiB'}</label><input id="pdf" name="file" type="file" accept="application/pdf,.pdf" required disabled={busy}/><button disabled={busy} type="submit">{mode==='extract'?'Extraer':selected?'Reemplazar':'Guardar documento'}</button></form>
        {mode==='documents'&&selected&&<><div className="details"><h3>{selected.filename}</h3><button className="danger" disabled={busy} onClick={remove}>Eliminar</button></div><small>ID: {selected.id}<br/>SHA-256: {selected.checksum}</small><pre>{selected.text||'Este PDF no contiene una capa de texto.'}</pre></>}
        {mode==='extract'&&extraction&&<><p>{extraction.page_count} páginas procesadas</p><div className="markdown"><Markdown>{extraction.content}</Markdown></div></>}
      </article></section><footer>Tomás Caratti · Felipe Mora — Proyecto académico. Sin OCR.</footer>
  </main>
}
createRoot(document.getElementById('root')).render(<App/>);
