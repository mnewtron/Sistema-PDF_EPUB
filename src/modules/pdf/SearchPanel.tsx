import React,{useEffect,useRef,useState} from 'react';
import type {PDFDocumentProxy} from 'pdfjs-dist';
import type {Area} from '../../renderer/shell-model';
import {matches,pageText,snippet,MAX_SEARCH_PAGES,MAX_HITS,type SearchHit} from './search-model';
export function SearchPanel({areas,active,docs,go,setHighlight,close}:{areas:Area[],active:number,docs:Map<string,PDFDocumentProxy>,go:(id:number,page:number)=>void,setHighlight:(query:string)=>void,close:()=>void}){
 const [query,setQuery]=useState(''),[scope,setScope]=useState<'current'|'all'>('all'),[hits,setHits]=useState<SearchHit[]>([]),[status,setStatus]=useState(''),[busy,setBusy]=useState(false);
 const token=useRef(0),field=useRef<HTMLInputElement>(null);
 const identity=areas.filter(a=>a.pdf).map(a=>a.pdf!.key).join(',');
 useEffect(()=>{field.current?.focus();return()=>{token.current++;};},[]);
 useEffect(()=>{token.current++;setBusy(false);setHits([]);setStatus('');setHighlight('');},[identity]);
 const cancel=()=>{token.current++;setBusy(false);setStatus('Pesquisa interrompida.');};
 async function search(){
  const q=query.trim();if(!q)return;
  const selected=areas.filter(a=>a.pdf&&(scope==='all'||a.id===active));
  if(!selected.length){setStatus('Nenhum PDF no escopo selecionado.');return;}
  const seq=++token.current;setBusy(true);setHits([]);setHighlight(q);setStatus('Pesquisando…');
  const result:SearchHit[]=[];let checked=0,failed=0,limited=false;const started=Date.now();
  outer:for(const a of selected){
   const d=docs.get(a.pdf!.key);if(!d)continue;
   for(let p=1;p<=d.numPages;p++){
    if(token.current!==seq)return;
    if(checked>=MAX_SEARCH_PAGES||result.length>=MAX_HITS||Date.now()-started>30000){limited=true;break outer;}
    checked++;
    try{
     const page=await d.getPage(p);const text=pageText((await page.getTextContent()).items as {str?:string}[]);
     if(token.current!==seq)return;
     const indices=matches(text,q);
     if(indices.length)result.push({id:a.id,title:a.title,page:p,count:indices.length,snippet:snippet(text,indices[0])});
    }catch{failed++;}
    if(checked%10===0){setStatus('Pesquisando… '+checked+' páginas');await new Promise(ok=>setTimeout(ok,0));}
   }
  }
  if(token.current===seq){setHits(result);setBusy(false);setStatus(result.length+' página(s) com resultados · '+checked+' examinada(s)'+(limited?' · limite atingido; resultados parciais':'')+(failed?' · '+failed+' não puderam ser lidas':''));}
 }
 return <section className="search-panel" data-testid="search-panel"><div className="search-top"><strong>Pesquisar PDFs</strong><button aria-label="Fechar pesquisa" onClick={close}>×</button></div>
 <form className="search-form" onSubmit={e=>{e.preventDefault();void search();}}><input ref={field} data-testid="search-query" aria-label="Termo de pesquisa" maxLength={120} value={query} onChange={e=>{setQuery(e.target.value);if(busy)cancel();setHits([]);setHighlight('');setStatus('');}} placeholder="Palavra ou expressão"/><select data-testid="search-scope" aria-label="Escopo da busca" value={scope} onChange={e=>{setScope(e.target.value as 'current'|'all');if(busy)cancel();setHits([]);setHighlight('');setStatus('');}}><option value="current">Documento atual</option><option value="all">Todos os PDFs abertos</option></select><button className="primary" data-testid="search-submit" disabled={busy||!query.trim()}>Pesquisar</button>{busy&&<button className="button" type="button" onClick={cancel}>Cancelar</button>}</form>
 <div className="search-status" role="status" data-testid="search-status">{status||'Pesquisa textual local; PDFs digitalizados precisam de OCR.'}</div>
 <div className="search-results">{hits.map((h,i)=><button key={h.id+'-'+h.page} data-testid={'search-hit-'+i} onClick={()=>go(h.id,h.page)}><strong>{h.title} · p. {h.page}</strong><span>{h.snippet}</span><small>{h.count} ocorrência(s)</small></button>)}</div></section>;
}
