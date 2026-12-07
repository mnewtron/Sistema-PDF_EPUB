import {useEffect,useRef,useState} from 'react';
import {canonicalRects,displayRect,type Geometry} from './anchor-model';
import type {NewMark,StoredMark,StudyEdit} from '../../shared/contracts';
export const MARK_COLORS={yellow:'Amarelo',green:'Verde',blue:'Azul',pink:'Rosa',purple:'Roxo',black:'Preto',red:'Vermelho'} as const;
export type PageSurface={page:number;paper:HTMLDivElement;layer:HTMLDivElement;geometry:Geometry|null};
export type SurfaceRegistry=React.RefObject<Map<number,PageSurface>>;
export function useStudy(key:string,page:number,zoom:number,rendered:number,surfaces:SurfaceRegistry,scroll:React.RefObject<HTMLDivElement|null>,allowed=true,onModified?:()=>void){
 const [marks,setMarks]=useState<StoredMark[]>([]),[color,setColor]=useState<NewMark['color']>('yellow'),[message,setMessage]=useState('Selecione texto e use Marca-texto ou Sublinhar.'),[busy,setBusy]=useState(false),[open,setOpen]=useState(false);
 const alive=useRef(false),working=useRef(false),pending=useRef<StoredMark|null>(null);
 const [focused,setFocused]=useState<string|null>(null);
 async function refresh(){
  if(!allowed)return;
  try{const r=await window.marcialReader.listStudy(key);if(alive.current){if(r.ok)setMarks(r.value);else setMessage(r.error);}}
  catch{if(alive.current)setMessage('Falha ao carregar marcações locais.');}
 }
 useEffect(()=>{alive.current=true;void refresh();return()=>{alive.current=false;};},[key]);
 function pickSelection():Pick<NewMark,'anchor'|'quote'>|null{
  const s=window.getSelection();
  if(!allowed||!s||s.rangeCount!==1||s.isCollapsed)return null;
  const range=s.getRangeAt(0),surface=[...surfaces.current.values()].find(v=>v.layer.contains(range.startContainer)&&v.layer.contains(range.endContainer));
  if(!surface?.geometry||surface.paper.dataset.ready!=='true')return null;
  const {geometry:g,paper:p,page:targetPage}=surface;
  const quote=s.toString().trim();if(!quote||quote.length>8000)return null;
  const rects=canonicalRects(Array.from(range.getClientRects()),p.getBoundingClientRect(),g);
  if(!rects.length||rects.length>64)return null;
  return {quote,anchor:{page:targetPage,rects}};
 }
 async function add(type:NewMark['type']){
  if(!allowed||working.current)return;
  const selected=pickSelection();
  if(!selected){setMessage('Selecione um trecho de texto na página atual (até 8.000 caracteres e 64 retângulos).');return;}
  return save({...selected,type,color});
 }
 async function save(mark:NewMark,options?:{openPanel?:boolean;message?:string}):Promise<string|null>{
  if(!allowed||working.current)return null;
  working.current=true;setBusy(true);
  try{
   const r=await window.marcialReader.addStudy(key,mark);
   if(!alive.current)return null;
   if(r.ok){onModified?.();window.getSelection()?.removeAllRanges();await refresh();if(alive.current){setMessage(options?.message??'Marcação salva localmente. O PDF original não foi alterado.');if(options?.openPanel!==false)setOpen(true);}return r.value;}
   else setMessage(r.error);
  }catch{if(alive.current)setMessage('Não foi possível salvar a marcação.');}
  finally{working.current=false;if(alive.current)setBusy(false);}
  return null;
 }
 async function edit(id:string,data:StudyEdit){
  if(!allowed||working.current)return false;working.current=true;setBusy(true);
  try{const r=await window.marcialReader.updateStudy(key,id,data);if(!alive.current)return false;if(r.ok&&r.value){onModified?.();await refresh();setMessage('Anotação atualizada.');return true;}setMessage(r.ok?'Marcação não encontrada.':r.error);}
  catch{if(alive.current)setMessage('Não foi possível atualizar.');}
  finally{working.current=false;if(alive.current)setBusy(false);}
  return false;
 }
 async function remove(id:string){
  if(!allowed||working.current)return;working.current=true;setBusy(true);
  try{const r=await window.marcialReader.removeStudy(key,id);if(!alive.current)return;if(r.ok&&r.value){onModified?.();await refresh();if(alive.current){setFocused(v=>v===id?null:v);if(pending.current?.id===id)pending.current=null;setMessage('Marcação removida do banco local.');}}else setMessage(r.ok?'Marcação já removida.':r.error);}
  catch{if(alive.current)setMessage('Não foi possível remover a marcação.');}
  finally{working.current=false;if(alive.current)setBusy(false);}
 }
 function scrollToMark(mark:StoredMark){
  const surface=surfaces.current.get(mark.page),p=surface?.paper,g=surface?.geometry,c=scroll.current;
  if(!p||!g||!c||p.dataset.ready!=='true'||p.dataset.renderPage!==String(mark.page))return false;
  const r=displayRect(mark.anchor.rects[0],g);if(!r)return false;
  const bounds=p.getBoundingClientRect(),view=c.getBoundingClientRect();
  c.scrollTo({left:c.scrollLeft+bounds.left-view.left+(r[0]+r[2])*bounds.width/2-c.clientWidth/2,top:c.scrollTop+bounds.top-view.top+(r[1]+r[3])*bounds.height/2-c.clientHeight/2,behavior:'instant'});
  pending.current=null;return true;
 }
 useEffect(()=>{
  if(!pending.current||pending.current.page!==page)return;
  // Aguarda a renderização e o reset de rolagem da página antes de centralizar.
  const frame=requestAnimationFrame(()=>{if(pending.current)scrollToMark(pending.current);});
  return()=>cancelAnimationFrame(frame);
 },[page,zoom,rendered,marks]);
 function go(mark:StoredMark,update:(p:{page:number})=>void){
  pending.current=mark;setFocused(mark.id);setMessage('Marcação localizada na página '+mark.page+'.');
  if(mark.page!==page)update({page:mark.page});else scrollToMark(mark);
 }
 const overlaysFor=(n:number,g:Geometry|null)=>g?marks.filter(m=>m.page===n).flatMap(m=>m.anchor.rects.flatMap((r,i)=>{
  const rect=displayRect(r,g);return rect?[{mark:m,rect,i}]:[];
 })):[];
 return {marks,color,setColor,message,busy,open,setOpen,add,save,edit,remove,go,overlaysFor,pickSelection,setMessage,focused};
}
