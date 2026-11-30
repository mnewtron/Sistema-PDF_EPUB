import React,{useEffect,useRef,useState} from 'react';
import type {AiGenStatus,AiGenResult} from '../shared/contracts';
export function AiGenerativePanel({semanticBusy}:{semanticBusy:boolean}){
 const [info,setInfo]=useState<AiGenStatus|null>(null),[id,setId]=useState(''),[busy,setBusy]=useState(false),[result,setResult]=useState<AiGenResult|null>(null),[status,setStatus]=useState('');
 const active=useRef(true);
 useEffect(()=>{active.current=true;void window.marcialReader.aiGenStatus().then(r=>{if(active.current&&r.ok)setInfo(r.value);}).catch(()=>{});return()=>{active.current=false;void window.marcialReader.aiGenCancel().catch(()=>{});};},[]);
 async function generate(){setBusy(true);setResult(null);setStatus('Verificando arquivos e gerando localmente…');try{const r=await window.marcialReader.aiGenRun({version:1,id});if(!active.current)return;if(r.ok){setResult(r.value);setStatus('Resposta gerada e conferida no laboratório.');}else setStatus(r.error);}catch{if(active.current)setStatus('Geração não concluída.');}finally{if(active.current)setBusy(false);}}
 return <fieldset><legend>Modelo generativo local · F8-03A</legend>
 <p data-testid="ai-gen-available">{info?.available?'Modelo generativo preparado · '+info.model:'Modelo generativo indisponível.'}</p>
 <p>CPU · offline · sem histórico. Modelo pequeno e experimental: pode errar; somente respostas fixas conferidas são exibidas. Não usa documentos pessoais, nem aceita perguntas livres.</p>
 <label htmlFor="ai-gen-select">Pergunta e escopo sintéticos</label><select id="ai-gen-select" data-testid="ai-gen-select" value={id} disabled={busy||!info?.available} onChange={e=>{setId(e.target.value);setResult(null);setStatus('');}}><option value="">Selecione uma pergunta</option>{info?.tasks.map(t=><option key={t.id} value={t.id}>{t.question} — {t.source}</option>)}</select>
 <div className="tool-group"><button type="button" className="primary" data-testid="ai-gen-run" disabled={!id||busy||semanticBusy||!info?.available} onClick={()=>void generate()}>Gerar resposta</button><button type="button" className="button" data-testid="ai-gen-cancel" disabled={!busy} onClick={()=>void window.marcialReader.aiGenCancel()}>Cancelar geração</button><button type="button" className="button" data-testid="ai-gen-clear" disabled={busy} onClick={()=>{setId('');setStatus('');setResult(null);}}>Limpar geração</button></div>
 <p role="status" data-testid="ai-gen-status">{status}</p>
 {result&&<article data-testid="ai-gen-result"><strong>{result.answer}</strong><p>{result.source.title} — {result.source.reference}</p><p>{result.source.text}</p><p>{result.elapsedMs} ms · verificação + inferência</p></article>}
 </fieldset>;
}
