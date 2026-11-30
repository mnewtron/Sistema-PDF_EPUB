import React,{useEffect,useRef,useState} from 'react';
import {LocalDocumentIndex,INDEX_LIMITS,type IndexSource,type IndexInfo,type IndexHit} from './ai-index';
export function AiIndexPanel({sources}:{sources:IndexSource[]}){
 const index=useRef(new LocalDocumentIndex()),active=useRef(true);
 const [entries,setEntries]=useState<IndexInfo[]>([]),[selected,setSelected]=useState<string[]>([]),[scope,setScope]=useState<string[]>([]),[query,setQuery]=useState(''),[hits,setHits]=useState<IndexHit[]|null>(null),[busy,setBusy]=useState(false),[status,setStatus]=useState('');
 const signature=sources.map(s=>s.id+':'+s.eligible).join('|');
 useEffect(()=>{active.current=true;return()=>{active.current=false;index.current.clear();};},[]);
 useEffect(()=>{index.current.clear();setEntries([]);setSelected([]);setScope([]);setQuery('');setHits(null);setStatus('');},[signature]);
 function update(){setEntries(index.current.list());setHits(null);setQuery('');}
 async function add(){
  if(busy||!selected.length)return;const chosen=sources.filter(x=>selected.includes(x.id)&&x.eligible&&x.live());
  if(chosen.length!==selected.length)return;
  setBusy(true);setHits(null);setScope([]);setStatus('Indexando somente os documentos autorizados…');
  let completed=0;
  try{for(const source of chosen){await index.current.add(source,true);completed++;if(!active.current)return;}
   if(active.current)setStatus(completed+' documento(s) indexado(s).');
  }catch{if(active.current)setStatus('Indexação interrompida. Somente documentos concluídos permanecem; nenhum índice parcial da operação atual.');}
  finally{if(active.current){setBusy(false);setSelected([]);update();}}
 }
 function remove(id:string){index.current.remove(id);setScope(v=>v.filter(x=>x!==id));update();setStatus('Índice removido; documento original preservado.');}
 function clear(){index.current.clear();setSelected([]);setScope([]);update();setStatus('Índice e consentimentos locais excluídos.');}
 function search(){try{const r=index.current.search(query,scope);setHits(r);setStatus(r.length?'Trechos encontrados no escopo autorizado.':'Nenhum trecho encontrado.');}catch{setHits(null);setStatus('Consulta ou escopo inválido.');}}
 return <fieldset className="ai-index"><legend>Indexação e privacidade · F8-05</legend>
 <p>Pesquisa lexical em PDFs e EPUBs reais já abertos. Só indexa após sua autorização individual. Não envia texto aos modelos generativos ou semânticos, nem à internet.</p>
 <p data-testid="ai-index-external"><strong>Provedor externo: desativado e indisponível.</strong> Nenhum consentimento externo concedido; não existe envio nesta versão.</p>
 <p>Índice temporário em memória. Excluído ao fechar esta janela, alterar os documentos abertos ou encerrar o aplicativo. Isso não apaga documentos, histórico ou biblioteca. Não é promessa de limpeza forense da RAM.</p>
 <p>Limites por arquivo: primeiras {INDEX_LIMITS.sections} páginas/seções, até {INDEX_LIMITS.documentChars.toLocaleString('pt-BR')} caracteres e {INDEX_LIMITS.sectionChars.toLocaleString('pt-BR')} por seção. Cobertura parcial é indicada.</p>
 <fieldset disabled={busy}><legend>Autorizar indexação local por documento</legend>
 {sources.length===0&&<p data-testid="ai-index-empty">Abra PDFs ou EPUBs para indexar.</p>}
 {sources.map((s,i)=>{const indexed=entries.some(e=>e.id===s.id);return <label key={s.id}><input type="checkbox" data-testid={'ai-index-consent-'+i} checked={selected.includes(s.id)} disabled={!s.eligible||indexed} onChange={e=>setSelected(v=>e.target.checked?[...v,s.id]:v.filter(x=>x!==s.id))}/> {s.title} ({s.format.toUpperCase()}) — {indexed?'indexado':s.eligible?'Autorizo leitura local temporária':'Protegido ou não verificado: bloqueado'}</label>;})}
 </fieldset>
 <div className="tool-group"><button type="button" className="primary" data-testid="ai-index-add" disabled={busy||!selected.length} onClick={()=>void add()}>Indexar autorizados</button><button type="button" className="button" data-testid="ai-index-cancel" disabled={!busy} onClick={()=>index.current.cancel()}>Cancelar</button><button type="button" className="button" data-testid="ai-index-clear" disabled={busy||!entries.length&&!selected.length} onClick={clear}>Excluir todo o índice</button></div>
 <p data-testid="ai-index-count">{entries.length} documento(s) indexado(s)</p>
 <fieldset disabled={busy||!entries.length}><legend>Escopo da pesquisa (selecione)</legend>
 {entries.map((e,i)=><div key={e.id}><label><input type="checkbox" data-testid={'ai-index-scope-'+i} checked={scope.includes(e.id)} onChange={ev=>{setScope(v=>ev.target.checked?[...v,e.id]:v.filter(x=>x!==e.id));setHits(null);}}/> {e.title}</label><p>{e.sections} páginas/seções · {e.chunks} trechos · {e.chars} caracteres · {e.partial?'Cobertura parcial':'Cobertura completa no limite'}</p><button type="button" className="button" data-testid={'ai-index-remove-'+i} onClick={()=>remove(e.id)}>Revogar e excluir índice deste documento</button></div>)}
 </fieldset>
 <form onSubmit={e=>{e.preventDefault();if(!busy&&scope.length&&query.trim())search();}}><label htmlFor="ai-index-query">Termos de pesquisa</label><input id="ai-index-query" data-testid="ai-index-query" value={query} maxLength={160} disabled={busy||!scope.length} onChange={e=>{setQuery(e.target.value);setHits(null);}}/><button className="primary" data-testid="ai-index-search" disabled={busy||!scope.length||!query.trim()}>Pesquisar índice local</button></form>
 <p role="status" data-testid="ai-index-status">{status}</p>
 {hits&&<section data-testid="ai-index-results">{hits.map((h,i)=><article key={i}><strong>{h.title} — {h.reference}</strong><p>{h.text}</p><small>{h.matchedTerms} termo(s) encontrado(s) · referência local</small></article>)}</section>}
 </fieldset>;
}
