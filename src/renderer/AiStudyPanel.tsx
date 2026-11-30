import React,{useEffect,useRef,useState} from 'react';
import type {AiStudyMode,AiStudySource,AiStudyAnswer} from '../shared/contracts';
const labels:Record<AiStudyMode,string>={qa:'Conversa fundamentada',summary:'Resumo',explain:'Explicação',translate:'Tradução (EN)',extract:'Extração estruturada'};
type Turn={question:string;response:AiStudyAnswer|null;notice?:string};
export function AiStudyPanel({semanticBusy}:{semanticBusy:boolean}){
 const [sources,setSources]=useState<AiStudySource[]>([]),[available,setAvailable]=useState(false),[row,setRow]=useState(-1),[mode,setMode]=useState<AiStudyMode>('qa'),[query,setQuery]=useState(''),[turns,setTurns]=useState<Turn[]>([]),[status,setStatus]=useState(''),[busy,setBusy]=useState(false),[reviewed,setReviewed]=useState(false),[latest,setLatest]=useState<AiStudyAnswer|null>(null);
 const active=useRef(true),api=window.marcialReader;
 useEffect(()=>{active.current=true;void api.aiStudyCatalog().then(r=>{if(active.current&&r.ok)setSources(r.value);}).catch(()=>{});void api.aiGenStatus().then(r=>{if(active.current&&r.ok)setAvailable(r.value.available);}).catch(()=>{});return()=>{active.current=false;void api.aiGenCancel().catch(()=>{});};},[]);
 const source=sources.find(s=>s.row===row),op=source?.operations.find(o=>o.mode===mode);
 async function clear(nextRow=row){setLatest(null);setReviewed(false);setTurns([]);setQuery('');setStatus('');setRow(nextRow);setMode('qa');try{await api.aiStudyClear();}catch{}}
 async function generate(){
  if(!source||!op||busy||!available||semanticBusy||mode==='qa'&&!query.trim())return;
  const question=mode==='qa'?query:op.example;setBusy(true);setReviewed(false);setLatest(null);setStatus('Verificando evidência e gerando localmente…');
  try{const r=await api.aiStudyRun({version:1,row,mode,query:mode==='qa'?query:''});if(!active.current)return;
   const answer=r.ok&&r.value.kind==='answer'?r.value:null;
   const notice=r.ok?(answer?'Resposta conferida.':'Não há evidência confirmada para esta pergunta ou operação.'):r.error;
   setLatest(answer);setTurns(v=>[...v,{question,response:answer,notice}].slice(-6));setStatus(notice);setQuery('');
  }catch{if(active.current)setStatus('Operação não concluída.');}finally{if(active.current)setBusy(false);}
 }
 async function output(kind:'copy'|'export'){
  if(!reviewed||!latest||busy)return;setBusy(true);
  try{const r=await (kind==='copy'?api.aiStudyCopy(true):api.aiStudyExport(true));if(active.current)setStatus(r.ok?(kind==='copy'?'Resposta e fonte copiadas.':typeof r.value==='object'&&r.value.canceled?'Exportação cancelada.':'Relatório exportado.'):r.error);}catch{if(active.current)setStatus('Operação não concluída.');}finally{if(active.current)setBusy(false);}
 }
 return <fieldset><legend>Estudo com IA local · F8-03B</legend>
 <p data-testid="ai-study-availability">{available?'Motor generativo disponível.':'Motor generativo indisponível.'}</p>
 <p>Laboratório com quatro trechos sintéticos. Não usa seus documentos, não é um chatbot aberto. Perguntas de exemplo, seguimentos e variantes reconhecidas; outras perguntas não geram resposta. Histórico temporário de até seis interações no mesmo trecho. Não digite dados pessoais.</p>
 <label htmlFor="ai-study-source">Trecho de referência</label><select id="ai-study-source" data-testid="ai-study-source" value={row} disabled={busy} onChange={e=>void clear(Number(e.target.value))}><option value={-1}>Selecione um trecho</option>{sources.map(s=><option key={s.row} value={s.row}>{s.title} — {s.reference}</option>)}</select>
 {source&&<article data-testid="ai-study-source-text"><strong>{source.reference}</strong><p>{source.text}</p></article>}
 <label htmlFor="ai-study-mode">Atividade</label><select id="ai-study-mode" data-testid="ai-study-mode" value={mode} disabled={!source||busy} onChange={e=>{setMode(e.target.value as AiStudyMode);setQuery('');setLatest(null);setReviewed(false);setStatus('');void api.aiStudyClear().catch(()=>{});}}>{Object.entries(labels).map(([id,label])=><option key={id} value={id} disabled={!source?.operations.some(o=>o.mode===id)}>{label}</option>)}</select>
 {mode==='qa'&&op&&<><label htmlFor="ai-study-query">Pergunta sobre o trecho</label><input id="ai-study-query" data-testid="ai-study-query" value={query} maxLength={180} disabled={busy} onChange={e=>{setQuery(e.target.value);setLatest(null);setReviewed(false);void api.aiStudyClear().catch(()=>{});}} placeholder={op.example}/><div className="tool-group">{[op.example,...op.aliases].map((q,i)=><button type="button" className="button" data-testid={'ai-study-example-'+i} key={q} disabled={busy} onClick={()=>{setQuery(q);setLatest(null);setReviewed(false);void api.aiStudyClear().catch(()=>{});}}>{q}</button>)}</div></>}
 {mode!=='qa'&&op&&<p>{op.example}</p>}
 <div className="tool-group"><button type="button" className="primary" data-testid="ai-study-run" disabled={!available||!source||!op||busy||semanticBusy||mode==='qa'&&!query.trim()} onClick={()=>void generate()}>Executar atividade</button><button type="button" className="button" data-testid="ai-study-cancel" disabled={!busy} onClick={()=>void api.aiGenCancel()}>Cancelar</button><button type="button" className="button" data-testid="ai-study-clear" disabled={busy} onClick={()=>void clear(-1)}>Limpar sessão</button></div>
 <p role="status" data-testid="ai-study-status">{status}</p>
 <section data-testid="ai-study-history" aria-label="Interações temporárias">{turns.map((t,i)=><article key={i}><strong>{t.question}</strong>{t.response?<><p>{t.response.answer}</p>{t.response.fields.map(f=><p key={f.name}><b>{f.name}:</b> {f.value}</p>)}<p>{t.response.source.title} — {t.response.source.reference}</p><p>{t.response.source.text}</p><small>{t.response.elapsedMs} ms · resposta experimental</small></>:<p>{t.notice}</p>}</article>)}</section>
 {latest&&<div data-testid="ai-study-review"><p>Confira a última resposta com o trecho de origem antes de copiar ou exportar.</p><label><input type="checkbox" data-testid="ai-study-reviewed" checked={reviewed} disabled={busy} onChange={e=>setReviewed(e.target.checked)}/> Revisei a resposta e a referência</label><div className="tool-group"><button type="button" data-testid="ai-study-copy" className="button" disabled={!reviewed||busy} onClick={()=>void output('copy')}>Copiar resposta e fonte</button><button type="button" data-testid="ai-study-export" className="button" disabled={!reviewed||busy} onClick={()=>void output('export')}>Exportar TXT</button></div></div>}
 </fieldset>;
}
