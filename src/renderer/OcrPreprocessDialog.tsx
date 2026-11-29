import React,{useEffect,useRef,useState} from 'react';
import type {OcrPrepJob,OcrPrepFixture,OcrPrepPreview,OcrPrepResult,OcrLanguage} from '../shared/contracts';

const fixtures:{id:OcrPrepFixture;label:string;language:OcrLanguage;layout:OcrPrepJob['layout']}[]=[
 {id:'cadastro',label:'Cadastro fictício inclinado e com ruído',language:'por',layout:'single'},
 {id:'rotated',label:'Texto em inglês de lado',language:'eng',layout:'single'},
 {id:'columns',label:'Duas colunas em inglês',language:'eng',layout:'columns'},
 {id:'table',label:'Tabela simples em inglês',language:'eng',layout:'table'}
];
function initial(id:OcrPrepFixture,recommended=true):OcrPrepJob{
 const f=fixtures.find(x=>x.id===id)!;
 return {version:1,fixture:id,language:f.language,layout:recommended?f.layout:'single',rotation:recommended&&id==='rotated'?90:0,noise:recommended&&id==='cadastro',contrast:recommended&&id==='cadastro',deskew:recommended&&id==='cadastro',threshold:recommended&&id==='cadastro'};
}
export function OcrPreprocessDialog({close}:{close:()=>void}){
 const ref=useRef<HTMLDialogElement>(null),alive=useRef(true),lock=useRef(false);
 const [job,setJob]=useState<OcrPrepJob>(()=>initial('cadastro')),[preview,setPreview]=useState<OcrPrepPreview|null>(null),[result,setResult]=useState<OcrPrepResult|null>(null),[busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[msg,setMsg]=useState('');
 const bridge=window.marcialReader;
 useEffect(()=>{const d=ref.current!;alive.current=true;d.showModal();return()=>{alive.current=false;void bridge.ocrPrepCancel();if(d.open)d.close();};},[]);
 useEffect(()=>{let current=true;setPreview(null);setResult(null);setLoading(true);setMsg('');
  void bridge.ocrPrepPreview(job).then(r=>{if(!current||!alive.current)return;if(r.ok)setPreview(r.value);else setMsg(r.error);}).catch(()=>{if(current&&alive.current)setMsg('Falha ao gerar prévia.');}).finally(()=>{if(current&&alive.current)setLoading(false);});
  return()=>{current=false;};
 },[job]);
 function change(p:Partial<OcrPrepJob>){setJob(v=>({...v,...p}));}
 async function recognize(){
  if(lock.current||!preview||loading)return;lock.current=true;setBusy(true);setResult(null);setMsg('Reconhecendo a amostra…');
  try{const r=await bridge.ocrPrepRun(job);if(!alive.current)return;if(r.ok){setResult(r.value);setMsg('Reconhecimento concluído. Confira o resultado com a referência.');}else setMsg(r.error);}
  catch{if(alive.current)setMsg('Falha no OCR.');}finally{lock.current=false;if(alive.current)setBusy(false);}
 }
 const meta=fixtures.find(x=>x.id===job.fixture)!;
 return <dialog ref={ref} className="library-dialog ocr-lab-dialog prep-dialog" data-testid="ocr-prep-dialog" aria-labelledby="ocr-prep-title" onCancel={e=>{e.preventDefault();close();}}>
  <header><div><h2 id="ocr-prep-title">Preparar digitalização · laboratório</h2><p>F6-03 · OCR local · amostras fictícias · offline</p></div><button className="button" data-testid="prep-close" onClick={close}>Fechar</button></header>
  <p className="prep-notice">Somente amostras de demonstração. O PDF aberto não será processado nesta etapa. Nenhum dado pessoal é necessário.</p>
  <div className="ocr-controls"><label>Amostra<select data-testid="prep-fixture" disabled={busy} value={job.fixture} onChange={e=>setJob(initial(e.target.value as OcrPrepFixture))}>{fixtures.map(f=><option key={f.id} value={f.id}>{f.label}</option>)}</select></label>
   <label>Idioma<select data-testid="prep-language" disabled={busy} value={job.language} onChange={e=>change({language:e.target.value as OcrLanguage})}><option value="por">Português</option><option value="eng">Inglês</option><option value="por+eng">Português + inglês</option></select></label>
   <label>Layout<select data-testid="prep-layout" disabled={busy} value={job.layout} onChange={e=>change({layout:e.target.value as OcrPrepJob['layout'],rotation:0,deskew:false})}><option value="single">Texto comum</option>{meta.layout==='columns'&&<option value="columns">Duas colunas</option>}{meta.layout==='table'&&<option value="table">Tabela 4 × 2</option>}</select></label>
  </div>
  <fieldset disabled={busy}><legend>Tratamento de imagem</legend><div className="ocr-controls prep-filters">
   <label>Girar<select data-testid="prep-rotation" value={job.rotation} disabled={job.layout!=='single'} onChange={e=>change({rotation:Number(e.target.value) as OcrPrepJob['rotation']})}>{[0,90,180,270].map(v=><option key={v} value={v}>{v}° à direita</option>)}</select></label>
   {([['noise','Reduzir ruído'],['contrast','Aumentar contraste'],['deskew','Corrigir inclinação'],['threshold','Preto e branco']] as const).map(([k,label])=><label key={k} className="prep-check"><input type="checkbox" data-testid={'prep-'+k} checked={job[k]} disabled={k==='deskew'&&job.layout!=='single'} onChange={e=>change({[k]:e.target.checked})}/>{label}</label>)}
   <button className="button" data-testid="prep-reset" onClick={()=>setJob(initial(job.fixture,false))}>Sem tratamento</button><button className="button" data-testid="prep-recommended" onClick={()=>setJob(initial(job.fixture))}>Recomendado</button>
  </div></fieldset>
  {loading&&<p role="status">Preparando prévia…</p>}
  {preview&&<><div className="ocr-columns prep-images" data-testid="prep-preview"><div><strong>Original</strong><div className="ocr-image"><img data-testid="prep-original" src={preview.original} alt="Amostra original"/></div></div><div><strong>Tratamento aplicado</strong><div className="ocr-image"><img data-testid="prep-processed" src={preview.processed} alt="Amostra depois do tratamento"/></div></div></div>
   <p data-testid="prep-angle">Correção estimada: {preview.angle}° · {preview.width} × {preview.height} px</p></>}
  <div className="ocr-controls"><button className="button primary" data-testid="prep-run" disabled={busy||loading||!preview} onClick={()=>void recognize()}>Reconhecer texto</button><button className="button" data-testid="prep-cancel" disabled={!busy} onClick={()=>void bridge.ocrPrepCancel()}>Cancelar</button><span role="status" data-testid="prep-message">{msg}</span></div>
  {result&&<section data-testid="prep-result"><div className="ocr-metrics"><strong data-testid="prep-score">Acurácia: {result.accuracy.toLocaleString('pt-BR')}%</strong><span>{result.elapsedMs} ms</span></div>
    <div className="ocr-columns"><label>Texto reconhecido<textarea data-testid="prep-text" readOnly value={result.text} rows={7}/></label><label>Referência da amostra<textarea readOnly value={preview?.reference||''} rows={7}/></label></div>
    {job.layout==='columns'&&<div className="ocr-columns" data-testid="prep-columns">{result.blocks.map(b=><div key={b.column}><strong>Coluna {b.column}</strong><p className="prep-content">{b.text}</p></div>)}</div>}
    {job.layout==='table'&&<table data-testid="prep-table" className="prep-table"><caption>Tabela reconhecida (grade conhecida)</caption><tbody>{[1,2,3,4].map(row=><tr key={row}>{result.blocks.filter(b=>b.row===row).map(b=><td key={b.column}>{b.text||'—'}</td>)}</tr>)}</tbody></table>}
    <p>Resultado experimental. O tratamento não altera a amostra nem salva um novo PDF. Layout de colunas e grade da tabela são conhecidos, não detectados em documentos arbitrários.</p>
   </section>}
 </dialog>;
}
