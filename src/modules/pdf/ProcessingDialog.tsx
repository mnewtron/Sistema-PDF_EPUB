import React,{useEffect,useRef,useState} from 'react';
import {AnnotationMode,type PDFDocumentProxy,type PDFPageProxy,type RenderTask} from 'pdfjs-dist';
import {checkOrganizable} from './pdf-organizer';
import {cropPdf,optimizePdf,compactScan} from './pdf-processing';
import {cropBox,sizeChange,QUALITY,type Margins,type Quality} from './processing-model';
const zero={left:'0',top:'0',right:'0',bottom:'0'};
const sides=[['left','Esquerda'],['top','Superior'],['right','Direita'],['bottom','Inferior']] as const;
const format=(n:number)=>n<1048576?(n/1024).toFixed(1)+' KiB':(n/1048576).toFixed(2)+' MiB';
export function ProcessingDialog({id,title,page,doc,close,notice}:{id:string;title:string;page:number;doc:PDFDocumentProxy;close:()=>void;notice:(s:string)=>void}){
 const dialog=useRef<HTMLDialogElement>(null),canvas=useRef<HTMLCanvasElement>(null),busyRef=useRef(false);
 const [mode,setMode]=useState<'crop'|'optimize'|'scan'>('crop'),[margins,setMargins]=useState(zero),[range,setRange]=useState(String(page)),[previewPage,setPreviewPage]=useState(page),[geometry,setGeometry]=useState<PDFPageProxy|null>(null);
 const [quality,setQuality]=useState<Quality>('balanced'),[confirmed,setConfirmed]=useState(false),[original,setOriginal]=useState(0),[blocked,setBlocked]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false),[result,setResult]=useState<Uint8Array|null>(null);
 const numeric=Object.fromEntries(sides.map(([k])=>[k,margins[k].trim()===''?NaN:Number(margins[k])])) as Margins;
 const base=geometry?.getViewport({scale:1});let valid=false;
 if(geometry)try{cropBox(geometry.view,geometry.rotate,geometry.userUnit,numeric);valid=true;}catch{}
 const shade=valid&&base?{left:(numeric.left*72/25.4/base.width*100)+'%',right:(numeric.right*72/25.4/base.width*100)+'%',top:(numeric.top*72/25.4/base.height*100)+'%',bottom:(numeric.bottom*72/25.4/base.height*100)+'%'}:undefined;
 useEffect(()=>{const d=dialog.current!;d.showModal();let live=true;
  checkOrganizable(doc).then(()=>doc.getDownloadInfo()).then(x=>{if(live)setOriginal(x.length);}).catch(e=>{if(live)setBlocked(e.message);});
  return()=>{live=false;if(d.open)d.close();};
 },[doc]);
 useEffect(()=>{setGeometry(null);if(mode!=='crop'||!original)return;let live=true,task:RenderTask|undefined;
  const c=canvas.current!;
  (async()=>{try{const p=await doc.getPage(previewPage);if(!live)return;
   const v=p.getViewport({scale:1}),viewport=p.getViewport({scale:Math.min(1,390/Math.max(v.width,v.height))});
   c.width=Math.max(1,Math.ceil(viewport.width));c.height=Math.max(1,Math.ceil(viewport.height));
   task=p.render({canvas:c,viewport,annotationMode:AnnotationMode.ENABLE});await task.promise;if(live)setGeometry(p);
  }catch{if(live)setMessage('Não foi possível renderizar a prévia.');}})();
  return()=>{live=false;task?.cancel();};
 },[doc,previewPage,mode,original]);
 function invalidate(){setResult(null);setMessage('');}
 async function generate(){
  if(busyRef.current||!original||blocked||(mode==='scan'&&!confirmed))return;
  busyRef.current=true;setBusy(true);invalidate();
  try{
   const bytes=mode==='crop'?await cropPdf(doc,range,numeric,setMessage):mode==='optimize'?await optimizePdf(doc,setMessage):await compactScan(doc,quality,setMessage);
   const diff=sizeChange(original,bytes.byteLength);
   if(mode!=='crop'&&!diff.smaller){setMessage('Nenhuma redução: '+format(bytes.byteLength)+' versus '+format(original)+'. A cópia não será salva; preserve o original.');return;}
   setResult(bytes);setMessage('Cópia conferida. Confira o tamanho e salve com um novo nome.');
  }catch(e){setMessage(e instanceof Error?e.message:'Não foi possível processar o PDF.');}
  finally{busyRef.current=false;setBusy(false);}
 }
 async function save(){
  if(!result||busyRef.current)return;busyRef.current=true;setBusy(true);
  try{const out=await window.marcialReader.saveOrganizedCopy(id,result);
   if(!out.ok)throw Error(out.error);if(out.value.canceled){setMessage('Salvamento cancelado. Cópia preparada mantida.');return;}
   notice('PDF processado salvo: '+out.value.name+' · original preservado.');close();
  }catch(e){setMessage(e instanceof Error?e.message:'Não foi possível salvar.');}finally{busyRef.current=false;setBusy(false);}
 }
 const diff=result?sizeChange(original,result.byteLength):null;
 return <dialog ref={dialog} className="library-dialog processing-dialog" data-testid="processing-dialog" aria-labelledby="processing-title" onCancel={e=>{e.preventDefault();if(!busyRef.current)close();}}>
  <header><div><h2 id="processing-title">Recorte, otimização e compactação</h2><p>{title} · {doc.numPages} páginas · {original?format(original):'Verificando…'}</p></div><button className="button" data-testid="processing-close" disabled={busy} onClick={close}>Fechar</button></header>
  {blocked?<p role="alert" data-testid="processing-blocked">{blocked}</p>:!original?<p role="status">Verificando documento…</p>:<>
   <div className="processing-modes" role="group" aria-label="Operação">
    {(['crop','optimize','scan'] as const).map((v,i)=><button className="button" data-testid={'processing-mode-'+v} aria-pressed={mode===v} disabled={busy} key={v} onClick={()=>{setMode(v);setConfirmed(false);invalidate();}}>{['Recortar páginas','Otimizar estrutura','Compactar digitalização'][i]}</button>)}
   </div>
   {mode==='crop'?<>
    <p>Remova margens da visualização sem rasterizar o PDF. <strong>Recorte não é rasura:</strong> o conteúdo fora da área visível pode permanecer recuperável.</p>
    <div className="processing-crop">
     <div className="processing-fields">
      <label>Páginas (ex.: 1,3-5)<input data-testid="processing-range" disabled={busy} value={range} onChange={e=>{setRange(e.target.value);invalidate();}}/></label>
      <div className="organizer-controls"><button className="button" disabled={busy} onClick={()=>{setRange(String(previewPage));invalidate();}}>Só página da prévia</button><button className="button" data-testid="processing-all" disabled={busy} onClick={()=>{setRange(doc.numPages===1?'1':'1-'+doc.numPages);invalidate();}}>Todas as páginas</button></div>
      <div className="processing-margin-grid">{sides.map(([k,label])=><label key={k}>{label} (mm)<input type="number" min="0" max="1000" step=".5" data-testid={'processing-margin-'+k} value={margins[k]} disabled={busy} onChange={e=>{setMargins({...margins,[k]:e.target.value});invalidate();}}/></label>)}</div>
      <button className="button" data-testid="processing-reset" disabled={busy} onClick={()=>{setMargins(zero);invalidate();}}>Zerar margens</button>
      <small>{valid?'As margens seguem a orientação da página.':'Aguardando prévia ou margens inválidas/excessivas.'}</small>
     </div>
     <div className="processing-visual">
      <div className="organizer-controls"><button className="button" disabled={busy||previewPage<=1} onClick={()=>setPreviewPage(n=>n-1)}>‹</button><span>Prévia {previewPage}/{doc.numPages}</span><button className="button" data-testid="processing-next" disabled={busy||previewPage>=doc.numPages} onClick={()=>setPreviewPage(n=>n+1)}>›</button></div>
      <div className="processing-paper"><canvas ref={canvas} data-testid="processing-preview"/>{shade&&<span className="processing-shade" style={shade} data-testid="processing-overlay"/>}</div>
     </div>
    </div>
   </>:mode==='optimize'?<p>Reconstrói a estrutura com compressão de fluxos elegíveis, preservando texto e imagens conforme as verificações. Não reduz deliberadamente a qualidade. Se não houver economia de tamanho, não cria uma cópia maior.</p>:<>
    <p><strong>Somente digitalizações sem texto selecionável, comentários ou sumário.</strong> Renderiza páginas como JPEG; recursos vetoriais, metadados e estruturas originais podem ser perdidos. Use Otimizar estrutura para PDFs textuais.</p>
    <label className="processing-quality">Qualidade <select data-testid="processing-quality" value={quality} disabled={busy} onChange={e=>{setQuality(e.target.value as Quality);invalidate();}}>{(['high','balanced','small'] as const).map((q,i)=><option value={q} key={q}>{['Alta','Equilibrada','Arquivo menor'][i]} · até {QUALITY[q].dpi} dpi</option>)}</select></label>
    <label className="processing-confirm"><input type="checkbox" data-testid="processing-confirm" checked={confirmed} disabled={busy} onChange={e=>{setConfirmed(e.target.checked);invalidate();}}/> Entendo que a compactação de digitalizações usa JPEG com perdas.</label>
   </>}
   {diff&&result&&<div className="processing-result" data-testid="processing-result"><strong>Original: {format(original)} · Cópia: {format(result.byteLength)}</strong><span>{diff.smaller?'Economia: '+diff.percent.toFixed(1)+'%':mode==='crop'?'Recorte pronto (tamanho pode aumentar).':'Sem economia.'}</span></div>}
   <p role="status" data-testid="processing-message">{message}</p>
  </>}
  <p>Originais e marcações locais permanecem intactos; marcações locais não são transferidas. Até 500 páginas / 100 MiB para recorte e otimização; até 200 páginas para digitalizações.</p>
  <div className="create-pdf-actions"><button className="button" disabled={busy} onClick={close}>Cancelar</button><button className="button" data-testid="processing-generate" disabled={!original||!!blocked||busy||(mode==='crop'&&!valid)||(mode==='scan'&&!confirmed)} onClick={()=>void generate()}>{busy?'Processando…':'Preparar cópia'}</button><button className="primary" data-testid="processing-save" disabled={!result||busy} onClick={()=>void save()}>Salvar nova cópia</button></div>
 </dialog>;
}
