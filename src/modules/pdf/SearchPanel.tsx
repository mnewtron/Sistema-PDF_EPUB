import React,{useEffect,useRef,useState} from 'react';
import type {PDFDocumentProxy} from 'pdfjs-dist';
import {readSearchPage,searchCacheSnapshot} from './search-cache';
import {pdfAccess} from './access-policy';
import type {Area} from '../../renderer/shell-model';
import {matches,pageIndex,snippet,occurrenceAt,DEFAULT_SEARCH,queryPattern,MAX_SEARCH_PAGES,MAX_HITS,MAX_PAGE_MATCHES,type SearchOptions,type SearchHighlight,type SearchHit} from './search-model';
export function SearchPanel({areas,active,docs,go,setHighlight,close}:{areas:Area[],active:number,docs:Map<string,PDFDocumentProxy>,go:(id:number,page:number)=>void,setHighlight:(search:SearchHighlight|null)=>void,close:()=>void}){
 const [query,setQuery]=useState(''),[scope,setScope]=useState<'current'|'all'>('all'),[options,setOptions]=useState(DEFAULT_SEARCH);
 const [metrics,setMetrics]=useState({hits:0,reads:0,pages:0,chars:0,ms:0});
 const [hits,setHits]=useState<SearchHit[]>([]),[status,setStatus]=useState(''),[busy,setBusy]=useState(false),[selected,setSelected]=useState(-1);
 const token=useRef(0),field=useRef<HTMLInputElement>(null),keys=useRef<string[]>([]),navigation=useRef(0);
 const partial=useRef<{hits:SearchHit[];checked:number;failed:number;limited:boolean}>({hits:[],checked:0,failed:0,limited:false});
 const identity=areas.filter(a=>a.pdf).map(a=>a.pdf!.key).join(',');
 const total=hits.reduce((n,h)=>n+h.count,0),current=occurrenceAt(hits,selected);
 useEffect(()=>{field.current?.focus();return()=>{token.current++;};},[]);
 function reset(){token.current++;setMetrics({hits:0,reads:0,pages:0,chars:0,ms:0});setBusy(false);setHits([]);setSelected(-1);setStatus('');setHighlight(null);}
 useEffect(reset,[identity]);
 function resultStatus(r:typeof partial.current,interrupted=false){
  const count=r.hits.reduce((n,h)=>n+h.count,0);
  return count+' ocorrência(s) · '+r.hits.length+' página(s) com resultados · '+r.checked+' examinada(s)'+(interrupted?' · pesquisa interrompida; resultados parciais':r.limited?' · limite atingido; resultados parciais':'')+(r.failed?' · '+r.failed+' não puderam ser lidas':'');
 }
 function cancel(){token.current++;const r=partial.current;setHits([...r.hits]);setBusy(false);setStatus(resultStatus(r,true));}
 function jump(position:number){
  const o=occurrenceAt(hits,position);if(!o)return;
  setSelected(position);setHighlight({query:query.trim(),options,keys:keys.current,target:{key:o.hit.key,page:o.hit.page,index:o.index,seq:++navigation.current}});go(o.hit.id,o.hit.page);
 }
 async function search(){
  const q=query.trim();if(!queryPattern(q,options))return;
  const scoped=areas.filter(a=>a.pdf&&(scope==='all'||a.id===active));
  const documents=scoped.filter(a=>{const d=docs.get(a.pdf!.key);return d&&pdfAccess(d).copy;});
  if(!documents.length){reset();setStatus(scoped.length?'Pesquisa bloqueada pelas permissões do PDF.':'Nenhum PDF no escopo selecionado.');return;}
  const seq=++token.current;keys.current=documents.map(a=>a.pdf!.key);setBusy(true);setHits([]);setSelected(-1);setHighlight({query:q,options,keys:keys.current});setStatus('Pesquisando…');
  const r={hits:[] as SearchHit[],checked:0,failed:0,limited:false};partial.current=r;
  const started=Date.now();let cacheHits=0,reads=0;
  setMetrics({hits:0,reads:0,pages:0,chars:0,ms:0});
  outer:for(const a of documents){
   const d=docs.get(a.pdf!.key);if(!d)continue;
   for(let p=1;p<=d.numPages;p++){
    if(token.current!==seq)return;
    if(r.checked>=MAX_SEARCH_PAGES||r.hits.length>=MAX_HITS||Date.now()-started>30000){r.limited=true;break outer;}
    try{
     const access=pdfAccess(d);
     const result=await readSearchPage(d,p,access.verified&&!access.protected,()=>token.current===seq,async()=>{
      const page=await d.getPage(p);
      if(token.current!==seq)throw Error('Pesquisa interrompida.');
      const indexed=pageIndex((await page.getTextContent()).items as {str?:string;hasEOL?:boolean}[]);
      return {text:indexed.text,truncated:indexed.truncated};
     });
     if(!result||token.current!==seq)return;
     if(result.hit)cacheHits++;else reads++;
     const indexed=result.value;
     const found=matches(indexed.text,q,MAX_PAGE_MATCHES+1,options);
     if(indexed.truncated||found.length>MAX_PAGE_MATCHES)r.limited=true;
     if(found.length)r.hits.push({id:a.id,key:a.pdf!.key,title:a.title,page:p,count:Math.min(found.length,MAX_PAGE_MATCHES),snippet:snippet(indexed.text,found[0])});
    }catch{if(token.current!==seq)return;r.failed++;}
    r.checked++;
    if(r.checked%10===0){setStatus('Pesquisando… '+r.checked+' páginas');await new Promise(ok=>setTimeout(ok,0));}
   }
  }
  if(token.current===seq){
   const snapshots=documents.map(a=>docs.get(a.pdf!.key)).filter((d):d is PDFDocumentProxy=>Boolean(d)).map(searchCacheSnapshot);
   setMetrics({hits:cacheHits,reads,pages:snapshots.reduce((n,x)=>n+x.pages,0),chars:snapshots.reduce((n,x)=>n+x.chars,0),ms:Date.now()-started});
   setHits([...r.hits]);setBusy(false);setStatus(resultStatus(r)+(documents.length<scoped.length?' · PDFs protegidos excluídos':''));}
 }
 const changeOption=(key:keyof SearchOptions,value:boolean)=>{setOptions(o=>({...o,[key]:value}));reset();};
 let offset=0;
 return <section className="search-panel" data-testid="search-panel" data-focus-zone="busca PDF" aria-label="Pesquisar documentos PDF"><div className="search-top"><strong>Pesquisar PDFs</strong><button aria-label="Fechar pesquisa (Esc)" title="Fechar pesquisa (Esc)" onClick={close}>×</button></div>
 <form className="search-form" onSubmit={e=>{e.preventDefault();void search();}}><input ref={field} data-testid="search-query" data-focus-default="true" aria-label="Termo de pesquisa" maxLength={120} value={query} onChange={e=>{setQuery(e.target.value);reset();}} placeholder="Palavra ou expressão"/><select data-testid="search-scope" aria-label="Escopo da busca" value={scope} onChange={e=>{setScope(e.target.value as 'current'|'all');reset();}}><option value="current">Documento atual</option><option value="all">Todos os PDFs abertos</option></select><button className="primary" data-testid="search-submit" disabled={busy||!queryPattern(query,options)}>Pesquisar</button>{busy&&<button className="button" type="button" data-testid="search-cancel" onClick={cancel}>Cancelar</button>}</form>
 <div className="search-options" role="group" aria-label="Opções da pesquisa">
 {([['caseSensitive','Diferenciar maiúsculas e minúsculas','search-case'],['wholeWord','Palavras inteiras','search-whole'],['ignoreAccents','Ignorar acentos','search-accents']] as const).map(([key,label,id])=><label key={key}><input type="checkbox" data-testid={id} checked={options[key]} onChange={e=>changeOption(key,e.target.checked)}/>{label}</label>)}
 </div>
 <div className="search-status" role="status" data-testid="search-status" data-cache-hits={metrics.hits} data-text-reads={metrics.reads} data-cache-pages={metrics.pages} data-cache-chars={metrics.chars} data-search-ms={metrics.ms}>{status||'Pesquisa textual local; PDFs digitalizados precisam de OCR.'}</div>
 {total>0&&<div className="search-nav"><button className="button" data-testid="search-prev" aria-label="Ocorrência anterior" disabled={selected<=0} onClick={()=>jump(selected-1)}>‹ Anterior</button><span data-testid="search-position" role="status">{selected+1} / {total}</span><button className="button" data-testid="search-next" aria-label="Próxima ocorrência" disabled={selected>=total-1} onClick={()=>jump(selected+1)}>Próxima ›</button></div>}
 <div className="search-results" role="group" aria-label="Resultados de pesquisa">{hits.map((h,i)=>{const start=offset;offset+=h.count;return <button key={h.id+'-'+h.page} data-testid={'search-hit-'+i} aria-current={current?.row===i?'true':undefined} onClick={()=>jump(start)}><strong>{h.title} · p. {h.page}</strong><span>{h.snippet}</span><small>{h.count} ocorrência(s)</small></button>;})}</div></section>;
}
