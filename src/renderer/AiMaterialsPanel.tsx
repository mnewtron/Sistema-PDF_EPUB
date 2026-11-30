import React,{useEffect,useRef,useState} from 'react';
import type {AiMaterial,AiMaterialKind,AiMaterialSource} from '../shared/contracts';
const labels:Record<AiMaterialKind,string>={question:'Questão de revisão',flashcard:'Flashcard',map:'Mapa mental'};
export function AiMaterialsPanel({semanticBusy}:{semanticBusy:boolean}){
 const api=window.marcialReader,active=useRef(true);
 const [sources,setSources]=useState<AiMaterialSource[]>([]),[available,setAvailable]=useState(false),[row,setRow]=useState(-1),[kind,setKind]=useState<AiMaterialKind>('question'),[material,setMaterial]=useState<AiMaterial|null>(null),[values,setValues]=useState<string[]>([]),[reviewed,setReviewed]=useState(false),[revealed,setRevealed]=useState(false),[busy,setBusy]=useState(false),[status,setStatus]=useState('');
 useEffect(()=>{active.current=true;void api.aiMaterialCatalog().then(r=>{if(active.current&&r.ok)setSources(r.value);}).catch(()=>{});void api.aiGenStatus().then(r=>{if(active.current&&r.ok)setAvailable(r.value.available);}).catch(()=>{});return()=>{active.current=false;void api.aiGenCancel().catch(()=>{});};},[]);
 const source=sources.find(s=>s.row===row);
 const edited=!!material&&values.some((v,i)=>v.trim()!==material.fields[i].value);
 const valid=!!material&&values.length===material.fields.length&&values.every(v=>v.trim()&&v.length<=600&&!/[\p{C}]/u.test(v));
 function empty(){setMaterial(null);setValues([]);setReviewed(false);setRevealed(false);setStatus('');}
 async function clear(nextRow=row,nextKind=kind){empty();setRow(nextRow);setKind(nextKind);try{const r=await api.aiMaterialClear();if(active.current&&!r.ok)setStatus(r.error);}catch{}}
 async function generate(){
  if(!source||busy||semanticBusy||!available)return;
  empty();setBusy(true);setStatus('Gerando conteúdo local e conferindo referência…');
  try{const r=await api.aiMaterialRun({version:1,row,kind});if(!active.current)return;if(!r.ok){setStatus(r.error);return;}setMaterial(r.value);setValues(r.value.fields.map(f=>f.value));setStatus('Material gerado e conferido no laboratório.');}catch{if(active.current)setStatus('Geração não concluída.');}finally{if(active.current)setBusy(false);}
 }
 async function output(format:'txt'|'json'){
  if(!material||!valid||!reviewed||busy||semanticBusy)return;
  setBusy(true);setStatus('Exportando material…');try{const r=await api.aiMaterialExport({version:1,id:material.id,reviewed:true,format,values});if(active.current)setStatus(r.ok?(r.value.canceled?'Exportação cancelada.':'Material exportado.'):r.error);}catch{if(active.current)setStatus('Exportação não concluída.');}finally{if(active.current)setBusy(false);}
 }
 return <fieldset className="ai-materials"><legend>Materiais de estudo · F8-04</legend>
 <p data-testid="ai-material-availability">{available?'Motor generativo disponível.':'Motor generativo indisponível.'}</p>
 <p>Laboratório offline: escolha um dos quatro trechos sintéticos. O modelo gera conteúdo conferido e o aplicativo organiza perguntas predefinidas, flashcards e mapas. Edições são locais, não enviadas ao modelo e não verificadas automaticamente. Nenhum documento pessoal é processado.</p>
 <label htmlFor="ai-material-source">Trecho de referência</label><select id="ai-material-source" data-testid="ai-material-source" value={row} disabled={busy} onChange={e=>void clear(Number(e.target.value))}><option value={-1}>Selecione um trecho</option>{sources.map(s=><option key={s.row} value={s.row}>{s.title} — {s.reference}</option>)}</select>
 {source&&<article><strong>{source.reference}</strong><p>{source.text}</p></article>}
 <label htmlFor="ai-material-kind">Material</label><select id="ai-material-kind" data-testid="ai-material-kind" value={kind} disabled={busy||!source} onChange={e=>void clear(row,e.target.value as AiMaterialKind)}>{Object.entries(labels).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select>
 <div className="tool-group"><button type="button" className="primary" data-testid="ai-material-run" disabled={!source||!available||busy||semanticBusy} onClick={()=>void generate()}>Gerar material</button><button type="button" className="button" disabled={!busy} onClick={()=>void api.aiGenCancel()}>Cancelar</button><button type="button" className="button" data-testid="ai-material-clear" disabled={busy} onClick={()=>void clear(-1)}>Limpar material</button></div>
 <p role="status" data-testid="ai-material-status">{status}</p>
 {material&&<section data-testid="ai-material-result">
 <strong>{labels[material.kind]}</strong><p>{material.source.title} — {material.source.reference} · {material.elapsedMs} ms</p><p>{edited?'Editado por você · conteúdo não reconferido automaticamente.':'Conteúdo experimental conferido no laboratório.'}</p>
 {material.kind==='map'?<div className="ai-map-preview" aria-label="Mapa mental" data-testid="ai-material-map"><div className="ai-map-center">{values[0]}</div><ul>{values.slice(1).map((v,i)=><li key={i}>{v}</li>)}</ul></div>:<div className="ai-card-preview"><strong>{values[0]}</strong>{revealed&&<p data-testid="ai-material-answer">{values[1]}</p>}<button type="button" className="button" data-testid="ai-material-reveal" onClick={()=>setRevealed(v=>!v)}>{revealed?'Ocultar resposta':'Revelar resposta'}</button></div>}
 <details><summary>Editar campos do material</summary>{material.fields.map((f,i)=><label key={f.label}>{f.label}<input data-testid={'ai-material-field-'+i} value={values[i]} disabled={busy} maxLength={600} onChange={e=>{setValues(v=>v.map((x,j)=>i===j?e.target.value:x));setReviewed(false);}}/></label>)}
 <button type="button" className="button" disabled={busy||!edited} onClick={()=>{setValues(material.fields.map(f=>f.value));setReviewed(false);}}>Restaurar conteúdo original</button></details>
 <p><b>Fonte:</b> {material.source.text}</p>
 <label><input type="checkbox" data-testid="ai-material-reviewed" checked={reviewed} disabled={!valid||busy} onChange={e=>setReviewed(e.target.checked)}/> Revisei os campos e a referência, inclusive minhas edições</label>
 <div className="tool-group"><button type="button" className="button" data-testid="ai-material-txt" disabled={!reviewed||!valid||busy||semanticBusy} onClick={()=>void output('txt')}>Exportar TXT</button><button type="button" className="button" data-testid="ai-material-json" disabled={!reviewed||!valid||busy||semanticBusy} onClick={()=>void output('json')}>Exportar JSON estruturado</button></div>
 </section>}
 </fieldset>;
}
