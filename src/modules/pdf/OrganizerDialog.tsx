import React,{useEffect,useRef,useState} from 'react';
import type {PDFDocumentProxy,RenderTask} from 'pdfjs-dist';
import {AnnotationMode} from 'pdfjs-dist';
import {initialPlan,movePage,turnPage,orientPage,pageOrientation,changedPlan,ORGANIZER_MAX_PAGES,type PagePlan} from './organizer-model';
import {advancedChanged,duplicatePage,removePage,parsePositions,insertPages,splitPlan,sourceOf,type AdvancedPage} from './advanced-organizer';
import {checkOrganizable,organizePdf} from './pdf-organizer';
import {rotatePositions} from '../../renderer/workflow-f1002def';
const BATCH=20;
export function OrganizerDialog({id,title,doc,others,close,notice}:{id:string;title:string;doc:PDFDocumentProxy;others:{title:string;doc:PDFDocumentProxy}[];close:()=>void;notice:(s:string)=>void}){
 const dialog=useRef<HTMLDialogElement>(null),host=useRef<HTMLDivElement>(null),drag=useRef<number|null>(null),busyRef=useRef(false);
 const [plan,setPlan]=useState<AdvancedPage[]>(()=>doc.numPages<=ORGANIZER_MAX_PAGES?initialPlan(doc.numPages):[]);
 const [checked,setChecked]=useState(false),[blocked,setBlocked]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
 const [start,setStart]=useState(0),[selected,setSelected]=useState(0),[destination,setDestination]=useState('1');
 const sources=[{title,doc},...others];
 const [source,setSource]=useState(others.length?1:0),[insertRange,setInsertRange]=useState(others.length?"1-"+others[0].doc.numPages:""),[extractRange,setExtractRange]=useState("1"),[splitAt,setSplitAt]=useState("1");
 const [rotationRange,setRotationRange]=useState('1');
 function rotateRange(direction:-1|1){if(busy||!checked)return;try{setPlan(rotatePositions(plan,rotationRange,direction));setMessage('Rotação aplicada às posições selecionadas; salve uma nova cópia.');}catch(e){setMessage(e instanceof Error?e.message:'Intervalo inválido.');}}
 const rows=plan.slice(start,start+BATCH),selectedPage=plan[selected],changed=advancedChanged(plan,doc.numPages);
 const [geometry,setGeometry]=useState<{page:number;source:number;width:number;height:number}|null>(null);
 const dimensions=geometry&&selectedPage&&geometry.page===selectedPage.page&&geometry.source===sourceOf(selectedPage)?geometry:null;
 const orientation=dimensions&&selectedPage?pageOrientation(dimensions.width,dimensions.height,selectedPage.rotation):null;
 useEffect(()=>{let live=true;setGeometry(null);
  if(!checked||!selectedPage)return;
  const number=selectedPage.page,source=sourceOf(selectedPage);
  sources[source].doc.getPage(number).then(p=>{if(live){const v=p.getViewport({scale:1});setGeometry({page:number,source,width:v.width,height:v.height});}}).catch(()=>{});
  return()=>{live=false;};
 },[doc,checked,selectedPage?.page,selectedPage?.source]);
 const fingerprint=rows.map(x=>sourceOf(x)+':'+x.page+':'+x.rotation).join(',');
 useEffect(()=>{const d=dialog.current!;d.showModal();let live=true;
  if(doc.numPages>ORGANIZER_MAX_PAGES)setBlocked('Nesta etapa, o organizador aceita até 500 páginas.');
  else checkOrganizable(doc).then(()=>{if(live)setChecked(true);}).catch(e=>{if(live)setBlocked(e instanceof Error?e.message:'PDF não elegível.');});
  return()=>{live=false;if(d.open)d.close();};
 },[doc]);
 useEffect(()=>{if(busy||!checked)return;const canvases=Array.from(host.current?.querySelectorAll<HTMLCanvasElement>('canvas[data-page]')??[]);let live=true,task:RenderTask|undefined;
  for(const c of canvases){c.dataset.ready='false';c.width=c.height=0;}
  (async()=>{for(const c of canvases){if(!live)return;try{const page=await sources[Number(c.dataset.source)].doc.getPage(Number(c.dataset.page));if(!live)return;
   const rotation=(page.rotate+Number(c.dataset.rotation))%360,base=page.getViewport({scale:1,rotation}),viewport=page.getViewport({scale:Math.min(1,144/Math.max(base.width,base.height)),rotation});
   c.width=Math.max(1,Math.ceil(viewport.width));c.height=Math.max(1,Math.ceil(viewport.height));task=page.render({canvas:c,viewport,annotationMode:AnnotationMode.ENABLE});await task.promise;task=undefined;if(live)c.dataset.ready='true';
  }catch{if(live)c.dataset.ready='error';}}})();
  return()=>{live=false;task?.cancel();for(const c of canvases)c.width=c.height=0;};
 },[doc,fingerprint,checked,busy]);
 function select(i:number){setSelected(i);setDestination(String(i+1));}
 function move(from:number,to:number){if(busy||!checked||to<0||to>=plan.length)return;setPlan(old=>movePage(old,from,to));select(to);setStart(Math.floor(to/BATCH)*BATCH);}
 function turn(direction:-1|1){if(!busy&&checked)setPlan(old=>turnPage(old,selected,direction));}
 function orient(target:'portrait'|'landscape'){if(!busy&&checked&&dimensions)setPlan(old=>old[selected]?.page===dimensions.page&&sourceOf(old[selected])===dimensions.source?orientPage(old,selected,dimensions.width,dimensions.height,target):old);}
 function remove(){if(plan.length<2||busy)return;const next=removePage(plan,selected),i=Math.min(selected,next.length-1);setPlan(next);select(i);setStart(Math.floor(i/BATCH)*BATCH);}
 function duplicate(){if(busy)return;const next=duplicatePage(plan,selected);if(next===plan)return;setPlan(next);select(selected+1);setStart(Math.floor((selected+1)/BATCH)*BATCH);}
 async function insert(all:boolean,append:boolean){if(busyRef.current||!source)return;busyRef.current=true;setBusy(true);setMessage('');
  try{const d=sources[source].doc;if(d.numPages>ORGANIZER_MAX_PAGES)throw Error('PDF de origem acima de 500 páginas.');await checkOrganizable(d);
   const after=append?plan.length:selected+1,range=all?(d.numPages===1?'1':'1-'+d.numPages):insertRange;
   const next=insertPages(plan,source,d.numPages,range,after);
   setPlan(next);select(after);setStart(Math.floor(after/BATCH)*BATCH);setMessage('Páginas adicionadas ao plano. Salve uma nova cópia.');
  }catch(e){setMessage(e instanceof Error?e.message:'Origem inválida.');}finally{busyRef.current=false;setBusy(false);}
 }
 async function save(mode:'organize'|'extract'|'split'='organize'){
  if(!checked||(mode==='organize'&&!changed)||busyRef.current)return;busyRef.current=true;setBusy(true);setMessage('');
  const saved:string[]=[];
  try{
   const parts=mode==='extract'?[parsePositions(extractRange,plan.length).map(i=>plan[i])]:mode==='split'?splitPlan(plan,Number(splitAt)):[plan];
   // Generate and validate all parts before any destination dialog. Two independent
   // saves are explicit; cancellation never deletes a previously saved part.
   const outputs:Uint8Array[]=[];let size=0;
   for(const part of parts){const bytes=await organizePdf(doc,part,setMessage,others.map(o=>o.doc));size+=bytes.length;if(size>100*1024*1024)throw Error('Saídas acima de 100 MiB no total.');outputs.push(bytes);}
   for(let i=0;i<outputs.length;i++){
    if(mode==='split')setMessage('Escolha onde salvar a parte '+(i+1)+' de 2 (nomes diferentes).');
    const out=await window.marcialReader.saveOrganizedCopy(id,outputs[i]);
    if(!out.ok)throw Error(out.error);
    if(out.value.canceled){setMessage((saved.length?'Já salvo: '+saved.join(', ')+'. ':'')+'Salvamento cancelado. Organização preservada.');return;}
    saved.push(out.value.name??'PDF');
   }
   notice('PDF organizado salvo: '+saved.join(', ')+' · original preservado. Abra a nova cópia pelo seletor.');close();
  }catch(e){setMessage((saved.length?'Já salvo: '+saved.join(', ')+'. ':'')+(e instanceof Error?e.message:'Não foi possível organizar o PDF.'));}
  finally{busyRef.current=false;setBusy(false);}
 }
 return <dialog ref={dialog} className="library-dialog organizer-dialog" data-testid="organizer-dialog" aria-labelledby="organizer-title" onCancel={e=>{e.preventDefault();if(!busyRef.current)close();}}>
  <header><div><h2 id="organizer-title">Organizar páginas do PDF</h2><p>{title} · {doc.numPages} páginas · nova cópia</p></div><button className="button" data-testid="organizer-close" disabled={busy} onClick={close}>Fechar</button></header>
  {blocked?<p role="alert" data-testid="organizer-blocked">{blocked}</p>:!checked?<p role="status">Verificando o documento…</p>:<>
  <p>Selecione uma página, use as setas ou arraste as miniaturas para mudar a ordem. Retrato/Paisagem ajustam a orientação sem deformar o conteúdo. A rotação é permanente apenas no arquivo novo.</p>
  <div className="organizer-controls">
   <button className="button" data-testid="organizer-prev" disabled={busy||selected===0} onClick={()=>move(selected,selected-1)}>← Mover antes</button>
   <button className="button" data-testid="organizer-next" disabled={busy||selected===plan.length-1} onClick={()=>move(selected,selected+1)}>Mover depois →</button>
   <button className="button" data-testid="organizer-left" disabled={busy} onClick={()=>turn(-1)}>↶ Girar 90°</button>
   <button className="button" data-testid="organizer-right" disabled={busy} onClick={()=>turn(1)}>↷ Girar 90°</button>
   <div role="group" aria-label="Orientação da página selecionada" className="organizer-orientation">
    <button className="button" data-testid="organizer-portrait" aria-pressed={orientation==='portrait'} disabled={busy||!orientation||orientation==='square'} title="Definir a página selecionada em retrato" onClick={()=>orient('portrait')}>▯ Retrato</button>
    <button className="button" data-testid="organizer-landscape" aria-pressed={orientation==='landscape'} disabled={busy||!orientation||orientation==='square'} title="Definir a página selecionada em paisagem" onClick={()=>orient('landscape')}>▭ Paisagem</button>
   </div>
   <label>Posição <input data-testid="organizer-destination" type="number" min={1} max={plan.length} value={destination} disabled={busy} onChange={e=>setDestination(e.target.value)}/></label>
   <button className="button" data-testid="organizer-move" disabled={busy||!Number.isInteger(Number(destination))||Number(destination)<1||Number(destination)>plan.length} onClick={()=>move(selected,Number(destination)-1)}>Mover</button>
   <button className="button" data-testid="organizer-reset" disabled={busy||!changed} onClick={()=>{setPlan(initialPlan(doc.numPages));setStart(0);select(0);}}>Restaurar original</button>
  </div>
  <div className="organizer-controls" role="group" aria-label="Rotação por intervalo">
   <label>Posições para girar <input data-testid="organizer-rotate-range" maxLength={4000} value={rotationRange} disabled={busy} onChange={e=>setRotationRange(e.target.value)}/></label>
   <button className="button" data-testid="organizer-rotate-range-left" disabled={busy} onClick={()=>rotateRange(-1)}>Girar intervalo −90°</button>
   <button className="button" data-testid="organizer-rotate-range-right" disabled={busy} onClick={()=>rotateRange(1)}>Girar intervalo +90°</button>
  </div>
  <div className="organizer-advanced" role="group" aria-label="Manipulação avançada de páginas">
   <div className="organizer-controls">
    <button className="button" data-testid="organizer-delete" disabled={busy||plan.length<=1} onClick={remove}>Excluir página</button>
    <button className="button" data-testid="organizer-duplicate" disabled={busy||plan.length>=ORGANIZER_MAX_PAGES} onClick={duplicate}>Duplicar página</button>
    <label>Extrair posições <input className="organizer-range" data-testid="organizer-extract-range" value={extractRange} placeholder="1,3-5" disabled={busy} onChange={e=>setExtractRange(e.target.value)}/></label>
    <button className="button" data-testid="organizer-extract" disabled={busy} onClick={()=>void save('extract')}>Extrair para PDF</button>
    <label>Dividir após <input type="number" min={1} max={plan.length-1} data-testid="organizer-split-at" value={splitAt} disabled={busy||plan.length<2} onChange={e=>setSplitAt(e.target.value)}/></label>
    <button className="button" data-testid="organizer-split" disabled={busy||plan.length<2} onClick={()=>void save('split')}>Dividir em dois PDFs</button>
   </div>
   {others.length?<div className="organizer-controls">
    <label>Outro PDF aberto <select data-testid="organizer-source" value={source} disabled={busy} onChange={e=>{const n=Number(e.target.value);setSource(n);setInsertRange(sources[n].doc.numPages===1?'1':'1-'+sources[n].doc.numPages);}}>{others.map((o,i)=><option key={i} value={i+1}>{o.title}</option>)}</select></label>
    <label>Páginas <input className="organizer-range" data-testid="organizer-insert-range" disabled={busy} value={insertRange} onChange={e=>setInsertRange(e.target.value)} /></label>
    <button className="button" data-testid="organizer-insert" disabled={busy} onClick={()=>void insert(false,false)}>Inserir após selecionada</button>
    <button className="button" data-testid="organizer-merge" disabled={busy} onClick={()=>void insert(true,true)}>Unir ao final</button>
   </div>:<small>Para inserir ou unir PDFs, abra os documentos em abas antes de acessar Organizar páginas.</small>}
   <small>Os intervalos de extração/divisão usam as posições atuais. Divisão: dois salvamentos independentes; se cancelar o segundo, a primeira cópia permanece.</small>
  </div>
  <div className="organizer-summary"><strong data-testid="organizer-selection">Selecionada: posição {selected+1} · página original {selectedPage?.page} · {selectedPage&&sources[sourceOf(selectedPage)].title} · giro +{selectedPage?.rotation}°</strong><span data-testid="organizer-orientation">{orientation==='portrait'?'Retrato':orientation==='landscape'?'Paisagem':orientation==='square'?'Página quadrada':'Verificando orientação…'}</span><span>{plan.length} páginas</span></div>
  <div className="organizer-grid" ref={host} role="group" aria-label="Miniaturas na nova ordem">
   {rows.map((p,i)=>{const index=start+i;return <button className="organizer-thumb" type="button" key={index+':'+sourceOf(p)+':'+p.page} data-testid={sourceOf(p)===0&&plan.findIndex(q=>sourceOf(q)===0&&q.page===p.page)===index?'organizer-page-'+p.page:'organizer-slot-'+(index+1)} data-position={index+1} aria-pressed={selected===index} disabled={busy} draggable={!busy} onClick={()=>select(index)} onDragStart={e=>{drag.current=index;e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain','marcialreader-organizer');}} onDragEnd={()=>{drag.current=null;}} onDragOver={e=>{if(drag.current!==null){e.preventDefault();e.dataTransfer.dropEffect='move';}}} onDrop={e=>{e.preventDefault();e.stopPropagation();if(drag.current!==null&&!busy){move(drag.current,index);drag.current=null;}}}>
    <span className="organizer-canvas"><canvas data-source={sourceOf(p)} data-page={p.page} data-rotation={p.rotation} data-ready="false" aria-hidden="true"/></span><strong>Posição {index+1}</strong><small title={sources[sourceOf(p)].title}>{sources[sourceOf(p)].title} · original {p.page} · +{p.rotation}°</small>
   </button>;})}
  </div>
  <div className="organizer-summary"><button className="button" disabled={busy||start===0} onClick={()=>{const at=Math.max(0,start-BATCH);setStart(at);select(at);}}>Grupo anterior</button><span>{start+1}–{Math.min(plan.length,start+BATCH)} de {plan.length}</span><button className="button" disabled={busy||start+BATCH>=plan.length} onClick={()=>{const at=start+BATCH;setStart(at);select(at);}}>Próximo grupo</button></div>
  </>}
  <p>O PDF original e as marcações locais permanecem intactos. As marcações locais não são transferidas automaticamente para a nova cópia. PDFs protegidos, assinados, com formulários, scripts ou anexos são bloqueados nesta etapa. A cópia passa por conferência de conteúdo, rotação, sumário e miniaturas antes de salvar.</p>
  <p role="status" data-testid="organizer-message">{message}</p>
  <div className="create-pdf-actions"><button className="button" disabled={busy} onClick={close}>Cancelar</button><button className="primary" data-testid="organizer-save" disabled={!checked||!changed||busy} onClick={()=>void save()}>{busy?'Verificando…':'Salvar PDF organizado como'}</button></div>
 </dialog>;
}
