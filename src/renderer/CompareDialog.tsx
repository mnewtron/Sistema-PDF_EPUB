import React,{useEffect,useRef,useState} from 'react';
import {range,MAX_COMPARE,labels,report,type Diff} from '../modules/pdf/compare-model';
import type {Source,CompareRun} from '../modules/pdf/compare-engine';
type Preview={a?:string;b?:string;diff?:string};
type Result={rows:Diff[];a:Source;b:Source;from:number;to:number};
export function CompareDialog({close,sources}:{close:()=>void;sources:Source[]}){
 const ref=useRef<HTMLDialogElement>(null),alive=useRef(true),task=useRef<CompareRun|null>(null),lock=useRef(false);
 const [a,setA]=useState(sources[0]?.key??''),[b,setB]=useState(sources[1]?.key??''),[from,setFrom]=useState(1),[to,setTo]=useState(Math.min(MAX_COMPARE,Math.max(sources[0]?.doc.numPages??1,sources[1]?.doc.numPages??1))),[result,setResult]=useState<Result|null>(null),[preview,setPreview]=useState<Preview|null>(null),[page,setPage]=useState(1),[only,setOnly]=useState(true),[busy,setBusy]=useState(false),[msg,setMsg]=useState('');
 const A=sources.find(s=>s.key===a),B=sources.find(s=>s.key===b),max=Math.max(A?.doc.numPages??1,B?.doc.numPages??1);
 useEffect(()=>{const d=ref.current!;alive.current=true;d.showModal();return()=>{alive.current=false;task.current?.cancel();if(d.open)d.close();};},[]);
 const visible=result?.rows.filter(r=>!only||r.state!=='equal')??[],row=result?.rows.find(r=>r.page===page);
 const changed=result?.rows.filter(r=>r.state!=='equal').length??0;
 const dirty=!!result&&(result.a.key!==a||result.b.key!==b||result.from!==from||result.to!==to);
 function select(key:'a'|'b',value:string){
  const x=key==='a'?sources.find(s=>s.key===value):A,y=key==='b'?sources.find(s=>s.key===value):B;
  key==='a'?setA(value):setB(value);setFrom(1);setTo(Math.min(MAX_COMPARE,Math.max(x?.doc.numPages??1,y?.doc.numPages??1)));setMsg('');
 }
 async function run(){
  if(lock.current||!A||!B||A.key===B.key)return;
  let pages:number[];try{pages=range(from,to,max);}catch(e){setMsg((e as Error).message);return;}
  lock.current=true;setBusy(true);setMsg('Iniciando comparação…');setPreview(null);setResult(null);
  try{
   const {CompareRun}=await import('../modules/pdf/compare-engine');if(!alive.current)return;
   const t=new CompareRun();task.current=t;await t.authorize(A.doc,B.doc);const rows:Diff[]=[];
   for(const n of pages){t.check();if(!alive.current)return;setMsg('Comparando página '+n+' de '+to+'…');rows.push(await t.page(A.doc,B.doc,n));}
   const selected=rows.find(r=>r.state!=='equal')?.page??rows[0].page;
   const images=await t.preview(A.doc,B.doc,selected);t.check();if(!alive.current)return;
   setResult({rows,a:A,b:B,from,to});setPage(selected);setPreview(images);setMsg('Comparação concluída.');
  }catch(e){if(alive.current)setMsg(task.current?.canceled?'Comparação cancelada.':(e instanceof Error?e.message:'Não foi possível comparar.'));}
  finally{task.current=null;lock.current=false;if(alive.current)setBusy(false);}
 }
 async function go(n:number){
  if(!result||dirty||lock.current)return;lock.current=true;setBusy(true);setMsg('Carregando prévia…');
  try{const {CompareRun}=await import('../modules/pdf/compare-engine');if(!alive.current)return;const t=new CompareRun();task.current=t;const p=await t.preview(result.a.doc,result.b.doc,n);if(alive.current&&!t.canceled){setPage(n);setPreview(p);setMsg('Comparação concluída.');}}
  catch(e){if(alive.current)setMsg(task.current?.canceled?'Comparação cancelada.':'Não foi possível carregar a prévia.');}
  finally{task.current=null;lock.current=false;if(alive.current)setBusy(false);}
 }
 async function save(){
  if(!result||dirty||lock.current)return;lock.current=true;setBusy(true);
  try{const r=await window.marcialReader.compareExport(report(result.a.title,result.b.title,result.rows,result.from,result.to));if(alive.current)setMsg(r.ok?r.value.canceled?'Exportação cancelada.':'Relatório salvo: '+r.value.name:r.error);}
  catch{if(alive.current)setMsg('Não foi possível exportar.');}finally{lock.current=false;if(alive.current)setBusy(false);}
 }
 return <dialog ref={ref} className="library-dialog compare-dialog" data-testid="compare-dialog" aria-labelledby="compare-heading" onCancel={e=>{e.preventDefault();if(!busy)close();}}>
  <header><div><h2 id="compare-heading">Comparar PDFs</h2><p>F5-05 · Comparação textual e visual local</p></div><button className="button" data-testid="compare-close" disabled={busy} onClick={close}>Fechar</button></header>
  <p className="editor-lab-warning">Compara páginas pela mesma posição (A e B). Não realinha inserções intermediárias. Texto normalizado; análise visual em resolução reduzida. Sem OCR, sem prova de igualdade binária, sem alterações nos PDFs. PDFs protegidos são bloqueados.</p>
  {sources.length<2?<p>Abra dois PDFs distintos antes de iniciar.</p>:<>
   <div className="compare-controls editor-lab-properties">
    <label>Versão anterior (A)<select data-testid="compare-a" disabled={busy} value={a} onChange={e=>select('a',e.target.value)}>{sources.map(s=><option key={s.key} value={s.key}>{s.title} ({s.doc.numPages} pág.)</option>)}</select></label>
    <label>Versão revisada (B)<select data-testid="compare-b" disabled={busy} value={b} onChange={e=>select('b',e.target.value)}>{sources.map(s=><option key={s.key} value={s.key}>{s.title} ({s.doc.numPages} pág.)</option>)}</select></label>
    <div className="structure-range"><label>De<input type="number" min={1} max={max} data-testid="compare-from" disabled={busy} value={Number.isFinite(from)?from:''} onChange={e=>setFrom(e.target.valueAsNumber)}/></label><label>Até<input type="number" min={1} max={max} data-testid="compare-to" disabled={busy} value={Number.isFinite(to)?to:''} onChange={e=>setTo(e.target.valueAsNumber)}/></label></div>
    <button className="button primary" data-testid="compare-run" disabled={busy||a===b} onClick={()=>void run()}>Comparar</button>
   </div>
   <div className="editor-lab-controls">
    <button className="button" data-testid="compare-export" disabled={busy||!result||dirty} onClick={()=>void save()}>Exportar relatório TXT</button>
    {busy&&task.current&&<button className="button" data-testid="compare-cancel" onClick={()=>task.current?.cancel()}>Cancelar comparação</button>}
    <label className="compare-filter"><input type="checkbox" data-testid="compare-only" checked={only} onChange={e=>setOnly(e.target.checked)}/> Somente diferenças</label>
   </div>
   <p role="status" data-testid="compare-status">{msg}</p>
   {result&&<section className="compare-result">
    <strong data-testid="compare-count">{changed} de {result.rows.length} páginas com diferenças detectadas</strong>
    {dirty?<p>Seleção alterada. Execute uma nova comparação.</p>:<>
     <div className="compare-page-list" aria-label="Páginas comparadas">{visible.map(r=><button key={r.page} className="button" aria-current={page===r.page?'page':undefined} data-testid={'compare-page-'+r.page} disabled={busy} onClick={()=>void go(r.page)}>{r.page} · {labels[r.state]}</button>)}{!visible.length&&<p>Nenhuma diferença detectada no intervalo.</p>}</div>
     {row&&<div><h3 data-testid="compare-page-heading">Página {page} · {labels[row.state]}</h3><p>Texto: {row.textChanged?'divergente':'sem diferença detectada'} · Visual: {row.visualChanged?'divergente':'sem diferença detectada'} · Geometria: {row.geometryChanged?'divergente':'sem diferença detectada'}</p>{row.noText&&<p>Ao menos uma versão não tem texto extraível nesta página.</p>}
     {preview&&<div className="compare-visual">{(['a','b','diff'] as const).map((k,i)=><figure key={k}><figcaption>{['A — Anterior','B — Revisada','Mapa de diferenças'][i]}</figcaption>{preview[k]?<img data-testid={'compare-image-'+k} src={preview[k]} alt={['Versão anterior','Versão revisada','Pixels diferentes em vermelho'][i]}/>:<p>Página ausente ou sem par.</p>}</figure>)}</div>}
     {row.textChanged&&<div className="compare-text"><div><strong>Trecho A</strong><p data-testid="compare-before">{row.before||'(vazio)'}</p></div><div><strong>Trecho B</strong><p data-testid="compare-after">{row.after||'(vazio)'}</p></div></div>}
     </div>}
    </>}
   </section>}
  </>}
 </dialog>;
}
