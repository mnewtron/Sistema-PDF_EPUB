import React,{useEffect,useState} from 'react';
import type {ReadingEntry} from '../shared/contracts';
import {selectHistory} from './catalog-filters';
import type {DocumentFormat} from './catalog-filters';
export function ReadingHistory({canOpen,open}:{canOpen:boolean;open:(r:ReadingEntry)=>void}){
 const [rows,setRows]=useState<ReadingEntry[]>([]),[error,setError]=useState(''),[busy,setBusy]=useState(true),[confirm,setConfirm]=useState(false),[all,setAll]=useState(false);
 const [query,setQuery]=useState(''),[format,setFormat]=useState<DocumentFormat>('all');
 const filtered=selectHistory(rows,query,format);
 useEffect(()=>{let live=true;window.marcialReader.listHistory().then(r=>{if(live){if(r.ok)setRows(r.value);else setError(r.error);}}).catch(()=>{if(live)setError('Falha na consulta.');}).finally(()=>{if(live)setBusy(false);});return()=>{live=false;};},[]);
 async function clear(){setBusy(true);try{const r=await window.marcialReader.clearHistory();if(r.ok){setRows([]);setConfirm(false);}else setError(r.error);}catch{setError('Falha ao limpar histórico.');}finally{setBusy(false);}}
 return <section className="reading-history" aria-label="Histórico de leitura" data-testid="reading-history"><h2>Continuar leitura</h2>
 <p>Últimas posições de arquivos locais. O progresso EPUB é indicado por seção; a posição exata continua registrada pelo leitor.</p>
 {error&&<p role="alert">{error}</p>}{busy&&<p role="status">Consultando…</p>}{!busy&&!rows.length&&<p>Nenhum documento recente.</p>}
 {!!rows.length&&<div className="f1002c-filters" role="group" aria-label="Filtrar histórico">
 <label>Buscar recentes<input data-testid="history-query" value={query} maxLength={300} placeholder="Nome do arquivo…" onChange={e=>{setQuery(e.target.value);setAll(false);}}/></label>
 <label>Formato<select data-testid="history-format" value={format} onChange={e=>{setFormat(e.target.value as DocumentFormat);setAll(false);}}><option value="all">Todos</option><option value="pdf">PDF</option><option value="epub">EPUB</option></select></label>
 <button className="button" data-testid="history-clear-filters" onClick={()=>{setQuery('');setFormat('all');setAll(false);}}>Limpar filtros</button>
 <span role="status" data-testid="history-count">{filtered.length} de {rows.length} recentes</span></div>}
 {!!rows.length&&!filtered.length&&<p>Nenhum recente corresponde aos filtros.</p>}
 <ul>{(all?filtered:filtered.slice(0,5)).map(r=><li key={r.id}><div><strong>{r.title}</strong><small>{r.format.toUpperCase()} · {r.format==='pdf'?'Página':'Seção'} {r.position}/{r.total} · {new Date(r.updatedAt).toLocaleString('pt-BR')}</small><progress aria-label="Posição de leitura" value={r.position} max={r.total}/></div><button className="button" data-testid="history-open" disabled={!canOpen||busy} onClick={()=>open(r)}>Continuar</button></li>)}</ul>
 {filtered.length>5&&<button className="button" onClick={()=>setAll(!all)}>{all?'Mostrar cinco':'Mostrar todos'}</button>}
 {!!rows.length&&!confirm&&<button className="button" disabled={busy} onClick={()=>setConfirm(true)}>Limpar histórico</button>}
 {confirm&&<div role="group" aria-label="Confirmar limpeza do histórico"><p>Remover todo o histórico, inclusive os itens ocultos pelos filtros, e posições PDF? Biblioteca, marcações e posição EPUB serão preservadas.</p><button className="button" disabled={busy} onClick={()=>void clear()}>Confirmar limpeza</button> <button className="button" onClick={()=>setConfirm(false)}>Cancelar</button></div>}
 </section>;
}
