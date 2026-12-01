import React,{useEffect,useRef,useState} from 'react';
import {AiIndexPanel} from './AiIndexPanel';
import type {IndexSource} from './ai-index';
import {AiMaterialsPanel} from './AiMaterialsPanel';
import {AiStudyPanel} from './AiStudyPanel';
import {AiGenerativePanel} from './AiGenerativePanel';
import type {AiDiagnostic,AiScope,AiSearch,AiSemanticStatus,AiSemanticSearch} from '../shared/contracts';
export function AiLocalDialog({close,indexSources}:{close:()=>void;indexSources:IndexSource[]}){
 const ref=useRef<HTMLDialogElement>(null);
 const [diagnostic,setDiagnostic]=useState<AiDiagnostic|null>(null),[scope,setScope]=useState<AiScope[]>([]),[query,setQuery]=useState(''),[result,setResult]=useState<AiSearch|AiSemanticSearch|null>(null),[busy,setBusy]=useState(false),[status,setStatus]=useState('Consultando diagnóstico…');
 const [semantic,setSemantic]=useState<AiSemanticStatus|null>(null),[mode,setMode]=useState<"lexical"|"semantic">("lexical");
 const active=useRef(true);
 useEffect(()=>{active.current=true;const d=ref.current!;d.showModal();void window.marcialReader.aiStatus().then(r=>{if(active.current){if(r.ok){setDiagnostic(r.value);setStatus('Diagnóstico concluído.');}else setStatus(r.error);}}).catch(()=>{if(active.current)setStatus('Diagnóstico indisponível.');});void window.marcialReader.aiSemanticStatus().then(r=>{if(active.current&&r.ok)setSemantic(r.value);}).catch(()=>{});return()=>{active.current=false;void window.marcialReader.aiSemanticCancel().catch(()=>{});if(d.open)d.close();};},[]);
 function clear(){setResult(null);setStatus('');}
 async function search(){setBusy(true);clear();try{const r=await (mode==='semantic'?window.marcialReader.aiSemanticSearch({version:1,scope,query}):window.marcialReader.aiSearch({version:1,scope,query}));if(!active.current)return;if(r.ok){setResult(r.value);setStatus(r.value.matches.length?'Trechos encontrados.':'Nenhum trecho encontrado no escopo selecionado.');}else setStatus(r.error);}catch{if(active.current)setStatus('Consulta não concluída.');}finally{if(active.current)setBusy(false);}}
 return <dialog ref={ref} className="print-dialog" data-testid="ai-dialog" aria-labelledby="ai-title" onCancel={e=>{e.preventDefault();close();}}>
 <div className="print-head"><h2 id="ai-title">IA local · laboratório</h2></div>
 <div className="convert-settings">
 <p>Pesquisa lexical e pesquisa semântica experimental com embeddings locais. Demonstração generativa e estudo fundamentado local, restritos a amostras. Os motores nativos usam apenas amostras sintéticas. A consulta fundamentada abaixo usa o índice lexical temporário de documentos abertos e autorizados, sem enviar seu texto aos motores.</p>
 {diagnostic&&<div data-testid="ai-diagnostic"><strong>{semantic?.available?"Modelo local preparado · multilingual-e5-small":"Modelo local não configurado"}</strong><p>CPU lógica: {diagnostic.logicalCpu} · RAM total: {diagnostic.ramMiB} MiB (informativo, sem teste de capacidade).</p><p>Provedor externo desabilitado · Sem envio de dados · Sem persistência de consultas.</p></div>}
 <div data-testid="ai-semantic-status">{semantic?.available?"Motor semântico preparado (integridade do modelo conferida ao consultar).":"Motor semântico indisponível. A pesquisa lexical continua disponível."}</div>
 <label htmlFor="ai-mode">Método de pesquisa</label><select id="ai-mode" data-testid="ai-mode" value={mode} disabled={busy} onChange={e=>{setMode(e.target.value as "lexical"|"semantic");clear();}}><option value="lexical">Lexical (palavras)</option><option value="semantic" disabled={!semantic?.available}>Semântica (significado)</option></select>
 {mode==="semantic"&&<p>Retorna apenas o melhor trecho acima do limiar experimental. Similaridade não é certeza nem probabilidade. Se a evidência for insuficiente, não retorna trecho.</p>}
 <fieldset disabled={busy||!diagnostic}><legend>Escopo explícito (selecione as amostras)</legend>{diagnostic?.documents.map(d=><label key={d.id}><input type="checkbox" data-testid={'ai-scope-'+d.id} checked={scope.includes(d.id)} onChange={e=>{setScope(v=>e.target.checked?[...v,d.id]:v.filter(s=>s!==d.id));clear();}}/> {d.title}</label>)}</fieldset>
 <form onSubmit={e=>{e.preventDefault();if(diagnostic&&scope.length&&query.trim()&&!busy)void search();}}>
 <label htmlFor="ai-query">Termos de pesquisa</label><input id="ai-query" data-testid="ai-query" value={query} maxLength={240} autoComplete="off" disabled={busy||!diagnostic} onChange={e=>{setQuery(e.target.value);clear();}} placeholder="Ex.: fotossíntese"/>
 <div className="tool-group"><button className="primary" data-testid="ai-search" disabled={busy||!diagnostic||!scope.length||!query.trim()}>Pesquisar trechos</button><button type="button" className="button" data-testid="ai-clear" disabled={busy} onClick={()=>{setQuery('');setScope([]);clear();}}>Limpar</button></div>
 </form>
 <p role="status" data-testid="ai-status">{status}</p>
 {result&&<div data-testid="ai-results">{result.matches.map(m=><article key={m.document+m.reference}><strong>{m.title} — {m.reference}</strong><p>{m.text}</p><p>{"matchedTerms" in m?("Termos encontrados: "+m.matchedTerms):("Similaridade cosseno: "+m.similarity.toFixed(3))}</p></article>)}{result.method==="semantic"&&<p data-testid="ai-metrics">384 dimensões · {result.elapsedMs} ms (motor + verificação)</p>}</div>}
 <button type="button" className="button" data-testid="ai-cancel" disabled={!busy||mode!=="semantic"} onClick={()=>void window.marcialReader.aiSemanticCancel()}>Cancelar consulta</button>
 <AiGenerativePanel semanticBusy={busy}/>
 <AiStudyPanel semanticBusy={busy}/>
 <AiMaterialsPanel semanticBusy={busy}/>
 <AiIndexPanel sources={indexSources}/>
 <button className="button" data-testid="ai-close" onClick={close}>Fechar</button>
 </div></dialog>;
}
