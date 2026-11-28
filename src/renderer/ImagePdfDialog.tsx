import React,{useEffect,useRef,useState} from 'react';
import type {ImagePdfJob,ImageSource} from '../shared/contracts';
type Page={id:number;name:string;width:number;height:number;bytes:Uint8Array;preview:string};
const MAX_BATCH=90*1024*1024,MAX_PAGES=200;
async function prepareImage(file:ImageSource,id:number):Promise<Page>{
 // Native decoding only in the sandboxed Chromium renderer; main never decodes.
 const bitmap=await createImageBitmap(new Blob([new Uint8Array(file.bytes)],{type:file.mime}),{imageOrientation:'from-image'});
 const canvas=document.createElement('canvas'),thumb=document.createElement('canvas');
 try{
  if(bitmap.width<1||bitmap.height<1||bitmap.width>16384||bitmap.height>16384||bitmap.width*bitmap.height>64000000)throw Error('Dimensões inválidas.');
  const scale=Math.min(1,2400/Math.max(bitmap.width,bitmap.height));
  canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
  const ctx=canvas.getContext('2d',{alpha:false});if(!ctx)throw Error('Canvas indisponível.');
  ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
  const jpeg=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,'image/jpeg',0.9));
  if(!jpeg||jpeg.type!=='image/jpeg'||jpeg.size>10*1024*1024)throw Error('Conversão inválida.');
  const tscale=Math.min(1,120/Math.max(canvas.width,canvas.height));
  thumb.width=Math.max(1,Math.round(canvas.width*tscale));thumb.height=Math.max(1,Math.round(canvas.height*tscale));
  const tc=thumb.getContext('2d',{alpha:false});if(!tc)throw Error('Miniatura indisponível.');
  tc.drawImage(canvas,0,0,thumb.width,thumb.height);
  return {id,name:file.name,width:canvas.width,height:canvas.height,bytes:new Uint8Array(await jpeg.arrayBuffer()),preview:thumb.toDataURL('image/jpeg',0.75)};
 }finally{bitmap.close();canvas.width=canvas.height=thumb.width=thumb.height=0;}
}
export function ImagePdfDialog({close,notice}:{close:()=>void;notice:(s:string)=>void}){
 const ref=useRef<HTMLDialogElement>(null),busyRef=useRef(false),nextId=useRef(0);
 const [pages,setPages]=useState<Page[]>([]),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const [paper,setPaper]=useState<ImagePdfJob['paper']>('A4'),[orientation,setOrientation]=useState<ImagePdfJob['orientation']>('portrait'),[margin,setMargin]=useState<ImagePdfJob['margin']>(10);
 useEffect(()=>{const d=ref.current!;d.showModal();return()=>{if(d.open)d.close();};},[]);
 function start(){if(busyRef.current)return false;busyRef.current=true;setBusy(true);setMessage('');return true;}
 function finish(){busyRef.current=false;setBusy(false);}
 async function choose(){
  if(!start())return;
  let grant:string|null=null;
  try{
   const r=await window.marcialReader.choosePdfImages();
   if(!r.ok){setMessage(r.error);return;}
   if(r.value.canceled){setMessage('Seleção cancelada. Lista anterior preservada.');return;}
   grant=r.value.grant;
   if(!grant){setMessage('Seleção inválida.');return;}
   if(pages.length+r.value.files.length>MAX_PAGES){setMessage('Limite de 200 imagens por PDF. Remova páginas antes de adicionar.');return;}
   const prepared:Page[]=[];let total=pages.reduce((sum,p)=>sum+p.bytes.byteLength,0);
   for(let i=0;i<r.value.files.length;i++){
    const name=r.value.files[i].name;
    setMessage('Preparando '+(i+1)+'/'+r.value.files.length+': '+name+'…');
    const source=await window.marcialReader.readPdfImage(grant,i);
    if(!source.ok){setMessage(source.error+' Lista anterior preservada.');return;}
    try{
     const page=await prepareImage(source.value,++nextId.current);total+=page.bytes.byteLength;
     if(total>MAX_BATCH){setMessage('PDF estimado acima de 90 MiB de imagens convertidas. Divida o lote para respeitar o limite de abertura atual. Lista anterior preservada.');return;}
     prepared.push(page);
    }catch{setMessage('Não foi possível decodificar ou converter '+name+'. Verifique se a imagem abre em outro leitor. Lista anterior preservada.');return;}
   }
   setPages(old=>[...old,...prepared]);setMessage(prepared.length+' imagem(ns) adicionada(s). Revise a ordem.');
  }catch{setMessage('Não foi possível carregar as imagens.');}
  finally{if(grant)try{await window.marcialReader.releasePdfImages(grant);}catch{}finish();}
 }
 function move(index:number,delta:number){setPages(old=>{const target=index+delta;if(target<0||target>=old.length)return old;const copy=[...old];[copy[index],copy[target]]=[copy[target],copy[index]];return copy;});}
 async function save(){
  if(!pages.length||!start())return;
  try{
   const result=await window.marcialReader.createImagePdf({paper,orientation,margin,images:pages.map(p=>p.bytes)});
   if(!result.ok){setMessage(result.error);return;}
   if(result.value.canceled){setMessage('Salvamento cancelado. A lista permanece disponível.');return;}
   notice('PDF de imagens criado: '+result.value.name+' · '+result.value.pages+' página(s). Use Abrir PDF / EPUB para ler ou anotar.');
   close();
  }catch{setMessage('Não foi possível criar o PDF.');}
  finally{finish();}
 }
 return <dialog ref={ref} className="library-dialog image-pdf-dialog" data-testid="image-pdf-dialog" aria-labelledby="image-pdf-title" onCancel={e=>{e.preventDefault();if(!busyRef.current)close();}}>
  <header><div><h2 id="image-pdf-title">Criar PDF de imagens</h2><p>JPG / JPEG / PNG · uma imagem por página · offline</p></div><button className="button" disabled={busy} onClick={close}>Fechar</button></header>
  <div className="image-pdf-add"><button className="button" data-testid="image-pdf-choose" disabled={busy||pages.length>=MAX_PAGES} onClick={()=>void choose()}>+ Adicionar imagens</button><strong data-testid="image-pdf-count">{pages.length}/{MAX_PAGES} páginas</strong><button className="button" disabled={busy||!pages.length} onClick={()=>setPages([])}>Limpar lista</button></div>
  {pages.length===0?<p>Escolha fotografias ou digitalizações. Você poderá ordenar as páginas antes de salvar.</p>:<ol className="image-pdf-list" aria-label="Ordem das páginas">
   {pages.map((p,i)=><li key={p.id} data-testid="image-pdf-row"><img src={p.preview} alt="" width={80} height={64}/><div className="image-pdf-name"><strong>{p.name}</strong><span>Página {i+1} · {p.width} × {p.height} px</span></div><div className="image-pdf-row-actions"><button className="button" data-testid="image-pdf-up" aria-label={'Subir '+p.name} disabled={busy||i===0} onClick={()=>move(i,-1)}>↑</button><button className="button" data-testid="image-pdf-down" aria-label={'Descer '+p.name} disabled={busy||i===pages.length-1} onClick={()=>move(i,1)}>↓</button><button className="button" data-testid="image-pdf-remove" aria-label={'Remover '+p.name} disabled={busy} onClick={()=>setPages(old=>old.filter(x=>x.id!==p.id))}>×</button></div></li>)}
  </ol>}
  <div className="create-pdf-fields">
   <label>Formato<select data-testid="image-pdf-paper" value={paper} disabled={busy} onChange={e=>setPaper(e.target.value as ImagePdfJob['paper'])}><option value="A4">A4</option><option value="A5">A5</option><option value="Letter">Carta</option><option value="Legal">Legal</option></select></label>
   <label>Orientação<select data-testid="image-pdf-orientation" value={orientation} disabled={busy} onChange={e=>setOrientation(e.target.value as ImagePdfJob['orientation'])}><option value="portrait">Retrato</option><option value="landscape">Paisagem</option></select></label>
   <label>Margem mínima<select data-testid="image-pdf-margin" value={margin} disabled={busy} onChange={e=>setMargin(Number(e.target.value) as ImagePdfJob['margin'])}><option value="0">0 mm</option><option value="10">10 mm</option><option value="20">20 mm</option></select></label>
  </div>
  <p>As imagens serão centralizadas, sem deformação ou recorte, com fundo branco. Conversão JPEG em qualidade 90%, lado máximo de 2.400 pixels. Até 100 MiB por imagem original, até 64 megapixels, máximo de 16.384 px por lado. As imagens são processadas uma por vez; o PDF tem até 90 MiB de imagens convertidas, para respeitar o limite do leitor. Originais preservados. OCR em etapa futura.</p>
  <p role="status" data-testid="image-pdf-message">{message}</p>
  <div className="create-pdf-actions"><button className="button" disabled={busy} onClick={close}>Cancelar</button><button className="primary" data-testid="image-pdf-save" disabled={busy||!pages.length} onClick={()=>void save()}>{busy?'Processando…':'Criar e salvar PDF'}</button></div>
 </dialog>;
}
