import React,{useEffect,useRef,useState} from 'react';
import type {PdfStructurePlan,PdfStructureLink} from '../shared/contracts';
const initial=():PdfStructurePlan=>({title:'Documento de demonstração',author:'MarcialReader',subject:'Laboratório de estrutura',keywords:'',header:'',footer:'',watermark:'',numbering:false,from:1,to:3,links:[],bookmarks:[],attachment:''});
type Preview={plan:PdfStructurePlan;edited:boolean;images:string[];links:PdfStructureLink[]};
const equal=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
const nums=[1,2,3];
function PageSelect({label,value,change,id,disabled}:{label:string;value:number;change:(n:number)=>void;id:string;disabled:boolean}){
 return <label>{label}<select data-testid={id} disabled={disabled} value={value} onChange={e=>change(Number(e.target.value))}>{nums.map(n=><option key={n}>{n}</option>)}</select></label>;
}
async function renderVerified(bytes:Uint8Array,plan:PdfStructurePlan):Promise<string[]>{
 const engine=await import('../modules/pdf/pdf-engine');
 const doc=await engine.loadPdf(new Uint8Array(bytes));
 try{
  if(doc.numPages!==3||await doc.hasJSActions()||await doc.getJSActions())throw Error('Estrutura inesperada.');
  const meta=(await doc.getMetadata()).info as Record<string,unknown>;
  for(const [key,v] of Object.entries({Title:plan.title,Author:plan.author,Subject:plan.subject,Keywords:plan.keywords})){
   if((meta[key]??'')!==v)throw Error('Metadados divergentes.');
  }
  const outline=await engine.outline(doc);
  if(!equal(outline.map(({title,page})=>({title,page})),plan.bookmarks))throw Error('Marcadores divergentes.');
  const attachments=await doc.getAttachments();
  if(plan.attachment.trim()){
   const a=attachments?.get('nota-estudo.txt'),data=a?await doc.getAttachmentContent('nota-estudo.txt'):null;if(!a||!data||attachments!.size!==1||new TextDecoder().decode(data)!==plan.attachment)throw Error('Anexo divergente.');
  }else if(attachments&&attachments.size)throw Error('Anexo inesperado.');
  const images:string[]=[];
  for(let n=1;n<=3;n++){
   const page=await doc.getPage(n),text=await page.getTextContent();
   const words=text.items.map(i=>'str' in i?i.str:'').join(' ');
   if(!words.includes('Conteúdo original de demonstração.'))throw Error('Texto original divergente.');
   const ann=(await page.getAnnotations()).filter(a=>a.subtype==='Link'),link=plan.links.find(l=>l.page===n);
   if(ann.length!==(link?1:0))throw Error('Link divergente.');
   if(link?.kind==='internal'){
    const d=ann[0].dest;if(!Array.isArray(d)||await doc.getPageIndex(d[0])+1!==link.targetPage)throw Error('Destino interno divergente.');
   }else if(link?.kind==='external'&&ann[0].url!==link.url&&ann[0].unsafeUrl!==link.url)throw Error('URL divergente.');
   const v=page.getViewport({scale:1}),c=document.createElement('canvas');c.width=Math.ceil(v.width);c.height=Math.ceil(v.height);
   try{await page.render({canvas:c,viewport:v}).promise;images.push(c.toDataURL('image/png'));}
   finally{c.width=0;c.height=0;page.cleanup();}
  }
  return images;
 }finally{engine.disposePdf(doc);}
}
export function StructureLabDialog({close}:{close:()=>void}){
 const ref=useRef<HTMLDialogElement>(null),alive=useRef(true),lock=useRef(false);
 const [draft,setDraft]=useState(initial),[view,setView]=useState<Preview|null>(null),[page,setPage]=useState(1),[busy,setBusy]=useState(false),[msg,setMsg]=useState(''),[canSave,setCanSave]=useState(false);
 useEffect(()=>{const d=ref.current!;alive.current=true;d.showModal();return()=>{alive.current=false;void window.marcialReader.structureCancel();if(d.open)d.close();};},[]);
 const dirty=!view||!equal(draft,view.plan);
 const patch=<K extends keyof PdfStructurePlan>(k:K,v:PdfStructurePlan[K])=>setDraft(p=>({...p,[k]:v}));
 function changeLink(i:number,patchLink:Partial<PdfStructureLink>){setDraft(p=>({...p,links:p.links.map((l,j)=>i===j?{...l,...patchLink}:l)}));}
 function addLink(){const n=nums.find(n=>!draft.links.some(l=>l.page===n));if(n)patch('links',[...draft.links,{page:n,label:'Ir para página 3',kind:'internal',targetPage:3,url:''}]);}
 async function apply(plan:PdfStructurePlan,restoring=false){
  if(lock.current)return;lock.current=true;setBusy(true);setMsg('');
  try{
   const r=await window.marcialReader.structurePrepare(plan);
   if(!alive.current)return;
   if(!r.ok){setMsg(r.error+' Última prévia válida preservada.');return;}
   setCanSave(false);
   const images=await renderVerified(r.value.bytes,r.value.plan);
   if(!alive.current)return;
   setDraft(r.value.plan);setView({plan:r.value.plan,edited:r.value.edited,images,links:r.value.plan.links});setPage(restoring?1:page);
   setCanSave(r.value.edited);setMsg(r.value.edited?'PDF conferido e preparado. Salve uma nova cópia.':'Demonstração original carregada.');
  }catch(e){if(alive.current){setCanSave(false);setMsg('Não foi possível conferir a prévia: '+(e instanceof Error?e.message:'falha')+'. Cópia não liberada.');void window.marcialReader.structureCancel();}}
  finally{lock.current=false;if(alive.current)setBusy(false);}
 }
 async function save(){
  if(lock.current||dirty||!canSave)return;
  lock.current=true;setBusy(true);
  try{const r=await window.marcialReader.structureSave();if(alive.current)setMsg(r.ok?(r.value.canceled?'Salvamento cancelado; cópia preparada preservada.':'Cópia salva: '+r.value.name):r.error);}
  catch{if(alive.current)setMsg('Não foi possível salvar a cópia.');}finally{lock.current=false;if(alive.current)setBusy(false);}
 }
 const fields=([{k:'title',label:'Título',max:100},{k:'author',label:'Autor',max:100},{k:'subject',label:'Assunto',max:160},{k:'keywords',label:'Palavras-chave',max:160}] as const);
 return <dialog ref={ref} className="library-dialog editor-lab-dialog editor-lab-visual structure-dialog" data-testid="structure-dialog" aria-labelledby="structure-title-heading" onCancel={e=>{e.preventDefault();if(!busy)close();}}>
  <header><div><h2 id="structure-title-heading">Estrutura PDF · laboratório</h2><p>F5-04 · Recursos incorporados ao PDF · Offline</p></div><button className="button" data-testid="structure-close" disabled={busy} onClick={close}>Fechar</button></header>
  <p className="editor-lab-warning">Somente documento sintético de três páginas. Atualização incremental real, sem motor nativo. Links externos não são abertos pelo aplicativo; o único anexo permitido é uma nota TXT criada aqui.</p>
  <div className="editor-lab-controls">
   <button className="button" data-testid="structure-preview" disabled={busy} onClick={()=>void apply(initial(),true)}>Abrir demonstração / restaurar</button>
   <button className="button primary" data-testid="structure-apply" disabled={busy||!dirty} onClick={()=>void apply(draft)}>Aplicar alterações</button>
   <button className="button" data-testid="structure-discard" disabled={busy||!view||!dirty} onClick={()=>view&&setDraft(view.plan)}>Descartar ajustes</button>
   <button className="button" data-testid="structure-save" disabled={busy||dirty||!canSave} onClick={()=>void save()}>Salvar cópia como</button>
  </div>
  <p role="status" data-testid="structure-status">{busy?'Preparando e conferindo PDF…':msg}</p>
  <div className="structure-grid">
   <section className="editor-lab-preview" aria-label="Prévia do PDF">
    {view?<><div className="editor-lab-pages">{nums.map(n=><button className="button" key={n} data-testid={'structure-page-'+n} disabled={busy||page===n} onClick={()=>setPage(n)}>Página {n}</button>)}<strong data-testid="structure-page">{page}/3</strong></div>
     <div className="editor-lab-paper"><img data-testid="structure-render" src={view.images[page-1]} alt={'Prévia da página '+page}/>
     {view.links.filter(l=>l.page===page&&l.kind==='internal').map(l=><button key={l.page} aria-label={l.label} title={l.label} className="structure-link-hotspot" data-testid="structure-link-hotspot" disabled={busy} onClick={()=>setPage(l.targetPage)}/>)}
     </div>
     <div className="structure-verified">
      {view.links.filter(l=>l.page===page).map(l=>l.kind==='internal'?<button key={l.page} className="button" data-testid="structure-follow-link" onClick={()=>setPage(l.targetPage)} disabled={busy}>{l.label} ↗</button>:<p key={l.page} data-testid="structure-external-link">Link externo (não aberto): {l.url}</p>)}
      {!!view.plan.bookmarks.length&&<div><strong>Marcadores do PDF conferidos</strong>{view.plan.bookmarks.map((b,i)=><button key={i} className="button" data-testid={'structure-bookmark-go-'+i} onClick={()=>setPage(b.page)} disabled={busy}>{b.title} · {b.page}</button>)}</div>}
      {!!view.plan.attachment.trim()&&<div data-testid="structure-embedded"><strong>Anexo conferido: nota-estudo.txt</strong><p>{view.plan.attachment}</p></div>}
     </div>
    </>:<p>Abra a demonstração para visualizar as três páginas.</p>}
   </section>
   <section className="editor-lab-properties" aria-label="Propriedades da estrutura">
    <fieldset disabled={busy}><legend>Metadados</legend>{fields.map(f=><label key={f.k}>{f.label}<input data-testid={'structure-'+f.k} value={draft[f.k]} maxLength={f.max} onChange={e=>patch(f.k,e.target.value)}/></label>)}</fieldset>
    <fieldset disabled={busy}><legend>Elementos de página</legend>
     {([{k:'header',label:'Cabeçalho',max:48},{k:'footer',label:'Rodapé',max:48},{k:'watermark',label:"Marca-d'água",max:24}] as const).map(f=><label key={f.k}>{f.label}<input data-testid={'structure-'+f.k} value={draft[f.k]} maxLength={f.max} onChange={e=>patch(f.k,e.target.value)}/></label>)}
     <label className="structure-check"><input type="checkbox" data-testid="structure-numbering" checked={draft.numbering} onChange={e=>patch('numbering',e.target.checked)}/> Numerar páginas (número real/total)</label>
     <div className="structure-range"><PageSelect label="De" id="structure-from" disabled={busy} value={draft.from} change={n=>patch('from',n)}/><PageSelect label="Até" id="structure-to" disabled={busy} value={draft.to} change={n=>patch('to',n)}/></div>
    </fieldset>
    <fieldset disabled={busy}><legend>Links (um por página)</legend>
     {draft.links.map((l,i)=><div key={i} className="structure-item">
      <PageSelect label="Página de origem" id={'structure-link-page-'+i} disabled={busy} value={l.page} change={n=>changeLink(i,{page:n})}/>
      <label>Texto<input data-testid={'structure-link-label-'+i} maxLength={48} value={l.label} onChange={e=>changeLink(i,{label:e.target.value})}/></label>
      <label>Tipo<select data-testid={'structure-link-kind-'+i} value={l.kind} onChange={e=>changeLink(i,e.target.value==='internal'?{kind:'internal',url:'',targetPage:3}:{kind:'external',url:'https://example.com/',targetPage:1})}><option value="internal">Outra página</option><option value="external">URL HTTPS</option></select></label>
      {l.kind==='internal'?<PageSelect label="Destino" id={'structure-link-target-'+i} disabled={busy} value={l.targetPage} change={n=>changeLink(i,{targetPage:n})}/>:<label>URL HTTPS<input data-testid={'structure-link-url-'+i} value={l.url} maxLength={400} onChange={e=>changeLink(i,{url:e.target.value})}/></label>}
      <button className="button" data-testid={'structure-link-remove-'+i} onClick={()=>patch('links',draft.links.filter((_,j)=>j!==i))}>Remover link</button>
     </div>)}
     <button className="button" data-testid="structure-link-add" disabled={draft.links.length>=3} onClick={addLink}>Adicionar link</button>
    </fieldset>
    <fieldset disabled={busy}><legend>Marcadores de navegação</legend>
     {draft.bookmarks.map((b,i)=><div className="structure-item" key={i}>
      <label>Nome<input data-testid={'structure-bookmark-title-'+i} maxLength={100} value={b.title} onChange={e=>patch('bookmarks',draft.bookmarks.map((v,j)=>j===i?{...v,title:e.target.value}:v))}/></label>
      <PageSelect label="Página" id={'structure-bookmark-page-'+i} disabled={busy} value={b.page} change={n=>patch('bookmarks',draft.bookmarks.map((v,j)=>j===i?{...v,page:n}:v))}/>
      <button className="button" data-testid={'structure-bookmark-remove-'+i} onClick={()=>patch('bookmarks',draft.bookmarks.filter((_,j)=>i!==j))}>Remover marcador</button>
     </div>)}
     <button className="button" data-testid="structure-bookmark-add" disabled={draft.bookmarks.length>=6} onClick={()=>patch('bookmarks',[...draft.bookmarks,{title:'Seção '+(draft.bookmarks.length+1),page:1}])}>Adicionar marcador</button>
    </fieldset>
    <fieldset disabled={busy}><legend>Anexo de texto simples</legend><label>Nota (até 2.000 caracteres)<textarea data-testid="structure-attachment" rows={4} maxLength={2000} value={draft.attachment} onChange={e=>patch('attachment',e.target.value)}/></label><button className="button" data-testid="structure-attachment-remove" disabled={!draft.attachment} onClick={()=>patch('attachment','')}>Remover anexo</button></fieldset>
   </section>
  </div>
 </dialog>;
}
