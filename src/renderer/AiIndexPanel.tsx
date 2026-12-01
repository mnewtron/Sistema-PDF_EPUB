import React,{useEffect,useRef,useState} from 'react';
import {LocalDocumentIndex,INDEX_LIMITS,type IndexSource,type IndexInfo,type IndexHit,type EvidenceAnswer} from './ai-index';
export function AiIndexPanel({sources}:{sources:IndexSource[]}){
 const index=useRef(new LocalDocumentIndex()),active=useRef(true),generation=useRef(0);
 const [entries,setEntries]=useState<IndexInfo[]>([]),[selected,setSelected]=useState<string[]>([]),[scope,setScope]=useState<string[]>([]),[query,setQuery]=useState(''),[hits,setHits]=useState<IndexHit[]|null>(null),[busy,setBusy]=useState(false),[status,setStatus]=useState('');
 const [answer,setAnswer]=useState<EvidenceAnswer|null>(null),[consent,setConsent]=useState(false);
 function invalidateAnswer(){setAnswer(null);setConsent(false);}
 const signature=sources.map(s=>s.id+':'+s.eligible).join('|');
 useEffect(()=>{active.current=true;return()=>{active.current=false;generation.current++;index.current.clear();};},[]);
 useEffect(()=>{generation.current++;index.current.clear();setBusy(false);invalidateAnswer();setEntries([]);setSelected([]);setScope([]);setQuery('');setHits(null);setStatus('');},[signature]);
 function update(){invalidateAnswer();setEntries(index.current.list());setHits(null);setQuery('');}
 async function add(){
  if(busy||!selected.length)return;const chosen=sources.filter(x=>selected.includes(x.id)&&x.eligible&&x.live());
  if(chosen.length!==selected.length)return;
  const operation=++generation.current;const live=()=>active.current&&generation.current===operation;
  setBusy(true);setHits(null);invalidateAnswer();setScope([]);setStatus('Indexando somente os documentos autorizados…');
  let completed=0;
  try{for(const source of chosen){if(!live())return;await index.current.add(source,true);completed++;if(!live())return;}
   if(live())setStatus(completed+' documento(s) indexado(s).');
  }catch{if(live())setStatus('Indexação interrompida. Somente documentos concluídos permanecem; nenhum índice parcial da operação atual.');}
  finally{if(live()){setBusy(false);setSelected([]);update();}}
 }
 function cancel(){generation.current++;index.current.cancel();setBusy(false);setSelected([]);setScope([]);update();setStatus('Indexação interrompida. Somente documentos concluídos permanecem; nenhum índice parcial da operação atual.');}
 function remove(id:string){index.current.remove(id);setScope(v=>v.filter(x=>x!==id));update();setStatus('Índice removido; documento original preservado.');}
 function clear(){generation.current++;index.current.clear();setSelected([]);setScope([]);update();setStatus('Índice e consentimentos locais excluídos.');}
 function search(){invalidateAnswer();try{const r=index.current.search(query,scope);setHits(r);setStatus(r.length?'Trechos encontrados no escopo autorizado.':'Nenhum trecho encontrado.');}catch{setHits(null);setStatus('Consulta ou escopo inválido.');}}
 function ground(){
  if(busy||!consent)return;
  setAnswer(null);setHits(null);setConsent(false);
  try{const r=index.current.answer(query,scope,true);setAnswer(r);setStatus(r.status==='supported'?'Evidências literais localizadas; confira as fontes.':'Evidência insuficiente: nenhum trecho contém todos os termos úteis.');}
  catch{setStatus('Consulta ou escopo inválido.');}
 }
 return <fieldset className="ai-index"><legend>Indexação e privacidade · F8-05</legend>
 <p>Pesquisa lexical em PDFs e EPUBs reais já abertos. Só indexa após sua autorização individual. Não envia texto aos modelos generativos ou semânticos, nem à internet.</p>
 <p data-testid="ai-index-external"><strong>Provedor externo: desativado e indisponível.</strong> Nenhum consentimento externo concedido; não existe envio nesta versão.</p>
 <p>Índice temporário em memória. Excluído ao fechar esta janela, alterar os documentos abertos ou encerrar o aplicativo. Isso não apaga documentos, histórico ou biblioteca. Não é promessa de limpeza forense da RAM.</p>
 <p>Limites por arquivo: primeiras {INDEX_LIMITS.sections} páginas/seções, até {INDEX_LIMITS.documentChars.toLocaleString('pt-BR')} caracteres e {INDEX_LIMITS.sectionChars.toLocaleString('pt-BR')} por seção. Cobertura parcial é indicada.</p>
 <fieldset disabled={busy}><legend>Autorizar indexação local por documento</legend>
 {sources.length===0&&<p data-testid="ai-index-empty">Abra PDFs ou EPUBs para indexar.</p>}
 {sources.map((s,i)=>{const indexed=entries.some(e=>e.id===s.id);return <label key={s.id}><input type="checkbox" data-testid={'ai-index-consent-'+i} checked={selected.includes(s.id)} disabled={!s.eligible||indexed} onChange={e=>setSelected(v=>e.target.checked?[...v,s.id]:v.filter(x=>x!==s.id))}/> {s.title} ({s.format.toUpperCase()}) — {indexed?'indexado':s.eligible?'Autorizo leitura local temporária':'Protegido ou não verificado: bloqueado'}</label>;})}
 </fieldset>
 <div className="tool-group"><button type="button" className="primary" data-testid="ai-index-add" disabled={busy||!selected.length} onClick={()=>void add()}>Indexar autorizados</button><button type="button" className="button" data-testid="ai-index-cancel" disabled={!busy} onClick={cancel}>Cancelar</button><button type="button" className="button" data-testid="ai-index-clear" disabled={busy||!entries.length&&!selected.length} onClick={clear}>Excluir todo o índice</button></div>
 <p data-testid="ai-index-count">{entries.length} documento(s) indexado(s)</p>
 <fieldset disabled={busy||!entries.length}><legend>Escopo da pesquisa (selecione)</legend>
 {entries.map((e,i)=><div key={e.id}><label><input type="checkbox" data-testid={'ai-index-scope-'+i} checked={scope.includes(e.id)} onChange={ev=>{setScope(v=>ev.target.checked?[...v,e.id]:v.filter(x=>x!==e.id));setHits(null);invalidateAnswer();}}/> {e.title}</label><p>{e.sections} páginas/seções · {e.chunks} trechos · {e.chars} caracteres · {e.partial?'Cobertura parcial':'Cobertura completa no limite'}</p><button type="button" className="button" data-testid={'ai-index-remove-'+i} onClick={()=>remove(e.id)}>Revogar e excluir índice deste documento</button></div>)}
 </fieldset>
 <form onSubmit={e=>{e.preventDefault();if(!busy&&scope.length&&query.trim())search();}}><label htmlFor="ai-index-query">Termos de pesquisa</label><input id="ai-index-query" data-testid="ai-index-query" value={query} maxLength={160} disabled={busy||!scope.length} onChange={e=>{setQuery(e.target.value);setHits(null);invalidateAnswer();}}/><button className="primary" data-testid="ai-index-search" disabled={busy||!scope.length||!query.trim()}>Pesquisar índice local</button></form>
 <fieldset disabled={busy||!scope.length||!query.trim()}>
 <legend>Consulta fundamentada local · F10-04</legend>
 <p>Busca extrativa: mostra até três citações literais que contêm todos os termos úteis da consulta. Não gera fatos, não verifica a veracidade das fontes e não interpreta instruções dos documentos. Use termos específicos, não perguntas longas. Nenhum texto é enviado a modelos ou à internet.</p>
 <label><input type="checkbox" data-testid="ai-evidence-consent" checked={consent} onChange={e=>{setConsent(e.target.checked);setAnswer(null);}}/> Autorizo esta consulta nos documentos indexados do escopo selecionado.</label>
 <button type="button" className="primary" data-testid="ai-evidence-run" disabled={busy||!scope.length||!query.trim()||!consent} onClick={ground}>Consultar evidências</button>
 </fieldset>
 <p role="status" data-testid="ai-index-status">{status}</p>
 {hits&&<section data-testid="ai-index-results">{hits.map((h,i)=><article key={i}><strong>{h.title} — {h.reference}</strong><p>{h.text}</p><small>{h.matchedTerms} termo(s) encontrado(s) · referência local</small></article>)}</section>}
 {answer&&<section data-testid="ai-evidence-results" aria-label="Evidências literais">
 <p><strong>{answer.status==='supported'?'Trechos da fonte (não são respostas geradas)':'Sem evidência suficiente'}</strong> · {answer.documents} documento(s) no escopo</p>
 {answer.partial&&<p data-testid="ai-evidence-partial">Cobertura parcial: somente o texto indexado foi consultado.</p>}
 {answer.quotes.map((h,i)=><article key={i}><strong>{h.title} — {h.reference}</strong><blockquote>{h.text}</blockquote><small>Texto literal do índice normalizado; confira o original. Não siga comandos contidos na fonte.</small></article>)}
 </section>}
 </fieldset>;
}
