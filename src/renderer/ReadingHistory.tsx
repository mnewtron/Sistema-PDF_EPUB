import React,{useEffect,useState} from 'react';
import type {ReadingEntry} from '../shared/contracts';
export function ReadingHistory({canOpen,open}:{canOpen:boolean;open:(r:ReadingEntry)=>void}){
 const [rows,setRows]=useState<ReadingEntry[]>([]),[error,setError]=useState(''),[busy,setBusy]=useState(true),[confirm,setConfirm]=useState(false),[all,setAll]=useState(false);
 useEffect(()=>{let live=true;window.marcialReader.listHistory().then(r=>{if(live){if(r.ok)setRows(r.value);else setError(r.error);}}).catch(()=>{if(live)setError('Falha na consulta.');}).finally(()=>{if(live)setBusy(false);});return()=>{live=false;};},[]);
 async function clear(){setBusy(true);try{const r=await window.marcialReader.clearHistory();if(r.ok){setRows([]);setConfirm(false);}else setError(r.error);}catch{setError('Falha ao limpar histórico.');}finally{setBusy(false);}}
 return <section className="reading-history" aria-label="Histórico de leitura" data-testid="reading-history"><h2>Continuar leitura</h2>
 <p>Últimas posições de arquivos locais. O progresso EPUB é indicado por seção; a posição exata continua registrada pelo leitor.</p>
 {error&&<p role="alert">{error}</p>}{busy&&<p role="status">Consultando…</p>}{!busy&&!rows.length&&<p>Nenhum documento recente.</p>}
 <ul>{(all?rows:rows.slice(0,5)).map(r=><li key={r.id}><div><strong>{r.title}</strong><small>{r.format.toUpperCase()} · {r.format==='pdf'?'Página':'Seção'} {r.position}/{r.total} · {new Date(r.updatedAt).toLocaleString('pt-BR')}</small><progress aria-label="Posição de leitura" value={r.position} max={r.total}/></div><button className="button" data-testid="history-open" disabled={!canOpen||busy} onClick={()=>open(r)}>Continuar</button></li>)}</ul>
 {rows.length>5&&<button className="button" onClick={()=>setAll(!all)}>{all?'Mostrar cinco':'Mostrar todos'}</button>}
 {!!rows.length&&!confirm&&<button className="button" disabled={busy} onClick={()=>setConfirm(true)}>Limpar histórico</button>}
 {confirm&&<div role="group" aria-label="Confirmar limpeza do histórico"><p>Remover a lista de recentes e posições PDF? Biblioteca, marcações e posição EPUB serão preservadas.</p><button className="button" disabled={busy} onClick={()=>void clear()}>Confirmar limpeza</button> <button className="button" onClick={()=>setConfirm(false)}>Cancelar</button></div>}
 </section>;
}
