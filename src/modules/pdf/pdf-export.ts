import type {PDFDocumentProxy} from 'pdfjs-dist';
import {AnnotationEditorType} from 'pdfjs-dist';
import type {StoredMark} from '../../shared/contracts';
import {freeTextRgb} from './free-text-model';
import {dataUrlToBytes} from './image-annotation';
import {loadPdf,disposePdf} from './pdf-engine';
type Pt=[number,number];
type Box=[number,number,number,number];
const COLORS={black:[23,33,54],red:[185,28,28],yellow:[250,204,21],green:[34,197,94],blue:[56,189,248],pink:[236,72,153],purple:[167,139,250]};
const LABELS={highlight:'Marca-texto',underline:'Sublinhado',strikeout:'Tachado',freehand:'Lápis',arrow:'Seta',rectangle:'Retângulo',ellipse:'Círculo / elipse',note:'Anotação',freetext:'Texto livre',image:'Imagem'};
const PREFIX='pdfjs_internal_editor_mr_';
const MIB=1024*1024;
function bounds(points:Pt[],pad=0):Box{
 const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);return [Math.min(...xs)-pad,Math.min(...ys)-pad,Math.max(...xs)+pad,Math.max(...ys)+pad];
}
function commentFor(mark:StoredMark){
 return [LABELS[mark.type],mark.tag?'Etiqueta: '+mark.tag:'',mark.note?'Comentário: '+mark.note:''].filter(Boolean).join('\n');
}
function popupFor(rect:Box,contents:string){
 return {contents,deleted:false,rect:[rect[2]+4,rect[3]-100,rect[2]+184,rect[3]]};
}
export function serializeImageMark(mark:StoredMark,view:number[],bitmap:ImageBitmap){
 const [x0,y0,x1,y1]=view;
 const xy=([x,y]:Pt):Pt=>[x0+x*(x1-x0),y1-y*(y1-y0)];
 const [l,t,r,b]=mark.anchor.rects[0];
 const rect=bounds([xy([l,t]),xy([r,t]),xy([l,b]),xy([r,b])]);
 const hasComment=!!(mark.tag||mark.note);
 return {
  pageIndex:mark.page-1,
  annotationType:AnnotationEditorType.STAMP,
  rect,
  rotation:0,
  user:'MarcialReader',
  bitmapId:'mr_img_'+mark.id,
  bitmap,
  ...(hasComment?{popup:popupFor(rect,commentFor(mark))}:{})
 };
}
export function serializeMark(mark:StoredMark,view:number[]){
 const [x0,y0,x1,y1]=view;
 const xy=([x,y]:Pt):Pt=>[x0+x*(x1-x0),y1-y*(y1-y0)];
 const rects=mark.anchor.rects.map(([l,t,r,b])=>[xy([l,t]),xy([r,t]),xy([l,b]),xy([r,b])] as Pt[]);
 const common={pageIndex:mark.page-1,color:COLORS[mark.color],opacity:1,rotation:0,user:'MarcialReader'};
 const comment=commentFor(mark);
 const popup=(rect:Box)=>popupFor(rect,comment);
 if(mark.type==='freetext'){
  const rect=bounds(rects.flat());return {...common,annotationType:AnnotationEditorType.FREETEXT,color:freeTextRgb(mark.color),rect,fontSize:mark.anchor.fontSize!,value:mark.quote};
 }
 if(mark.type==='highlight'){
  const rect=bounds(rects.flat());
  return {...common,annotationType:AnnotationEditorType.HIGHLIGHT,opacity:.37,rect,quadPoints:rects.flat(2),outlines:rects.map(([tl,tr,bl,br])=>[...tl,...tr,...br,...bl]),popup:popup(rect)};
 }
 const paths:Pt[][]=[];
 for(const [tl,tr,bl,br] of rects){
  if(mark.type==='underline')paths.push([[bl[0],bl[1]+1],[br[0],br[1]+1]]);
  if(mark.type==='strikeout')paths.push([[tl[0],(tl[1]+bl[1])/2],[tr[0],(tr[1]+br[1])/2]]);
  if(mark.type==='rectangle'||mark.type==='note')paths.push([tl,tr,br,bl,tl]);
  if(mark.type==='ellipse'){
   const cx=(tl[0]+tr[0])/2,cy=(tl[1]+bl[1])/2,rx=(tr[0]-tl[0])/2,ry=(tl[1]-bl[1])/2;
   paths.push(Array.from({length:49},(_,i)=>[cx+rx*Math.cos(i*Math.PI/24),cy+ry*Math.sin(i*Math.PI/24)]));
  }
  if(mark.type==='note')paths.push([[tl[0],tl[1]],[br[0],br[1]]]);
 }
 if(mark.type==='freehand'||mark.type==='arrow'){
  const points=mark.anchor.points!.map(xy);paths.push(points);
  if(mark.type==='arrow'){const [a,b]=points,angle=Math.atan2(b[1]-a[1],b[0]-a[0]),len=Math.min(10,Math.hypot(b[0]-a[0],b[1]-a[1])*.4);paths.push([[b[0]-len*Math.cos(angle-.5),b[1]-len*Math.sin(angle-.5)],b,[b[0]-len*Math.cos(angle+.5),b[1]-len*Math.sin(angle+.5)]]);}
 }
 if(!paths.length)throw Error('Marcação não suportada.');
 const rect=bounds(paths.flat(),2);
 // PDF.js 6.5 serializes a move or line as a group of six; NaN indicates a straight segment.
 const lines=paths.map(path=>path.flatMap(([x,y])=>[NaN,NaN,NaN,NaN,x,y]));
 return {...common,annotationType:AnnotationEditorType.INK,rect,thickness:1.8,paths:{points:paths.map(p=>p.flat()),lines},popup:popup(rect)};
}
export async function createAnnotatedCopy(doc:PDFDocumentProxy,marks:StoredMark[]){
 if(!marks.length)throw Error('Nenhuma marcação neste PDF.');
 if(doc.numPages>500)throw Error('Limite experimental: 500 páginas.');
 if((await doc.getPermissions())!==null)throw Error('PDF protegido: não é permitido gerar esta cópia.');
 const metadata=await doc.getMetadata(),info=metadata.info as Record<string,unknown>;
 if(info.IsAcroFormPresent||info.IsXFAPresent||info.IsSignaturesPresent||info.EncryptFilterName||doc.isPureXfa||await doc.getFieldObjects())throw Error('PDF com formulário, proteção ou assinatura: exportação bloqueada nesta etapa.');
 if((await doc.getDownloadInfo()).length>30*MIB)throw Error('Limite experimental: 30 MiB.');
 const original=await doc.getData();if(original.byteLength>30*MIB)throw Error('Limite experimental: 30 MiB.');
 const keys:string[]=[],bitmaps:ImageBitmap[]=[],expected=new Map<number,string[]>(),before=new Map<number,Set<string>>();
 let copy:PDFDocumentProxy|undefined;
 try{
  for(const mark of marks){
   if(mark.page<1||mark.page>doc.numPages)throw Error('Página inválida.');
   const page=await doc.getPage(mark.page);
   if(!before.has(mark.page))before.set(mark.page,new Set((await page.getAnnotations({intent:'display'})).map(a=>a.id)));
   const key=PREFIX+mark.id;
   if(mark.type==='image'){
    if(!mark.anchor.image)throw Error('Imagem da marcação ausente.');
    const {mime,bytes}=dataUrlToBytes(mark.anchor.image);
    const bitmap=await createImageBitmap(new Blob([bytes as BlobPart],{type:mime}));
    bitmaps.push(bitmap);
    const serialized=serializeImageMark(mark,page.view,bitmap);
    keys.push(key);doc.annotationStorage.setValue(key,serialized);
    if(!expected.has(mark.page))expected.set(mark.page,[]);
    expected.get(mark.page)!.push(JSON.stringify(['Stamp','popup' in serialized&&serialized.popup?serialized.popup.contents:'']));
   }else{
    const serialized=serializeMark(mark,page.view);keys.push(key);doc.annotationStorage.setValue(key,serialized);
    if(!expected.has(mark.page))expected.set(mark.page,[]);
    expected.get(mark.page)!.push(JSON.stringify([mark.type==='freetext'?'FreeText':mark.type==='highlight'?'Highlight':'Ink','popup' in serialized?serialized.popup!.contents:mark.quote]));
   }
  }
  const bytes=await doc.saveDocument();
  if(bytes.length<=original.length||bytes.length>64*MIB||!original.every((b,i)=>bytes[i]===b))throw Error('A cópia não passou na verificação de preservação do original.');
  copy=await loadPdf(bytes.slice());
  if(copy.numPages!==doc.numPages)throw Error('Quantidade de páginas divergente.');
  for(const [num,comments] of expected){
   const pg=await copy.getPage(num),annotations=await pg.getAnnotations({intent:'display'});
   const newMarks=annotations.filter(a=>!before.get(num)!.has(a.id)&&['Highlight','Ink','FreeText','Stamp'].includes(a.subtype));
   if(newMarks.length!==comments.length||newMarks.some(a=>!a.hasAppearance)||JSON.stringify(newMarks.map(a=>JSON.stringify([a.subtype,a.contentsObj?.str??''])).sort())!==JSON.stringify([...comments].sort())||[...before.get(num)!].some(id=>!annotations.some(a=>a.id===id)))throw Error('A cópia não preservou todas as novas anotações.');
   const originalPage=await doc.getPage(num),text=(await originalPage.getTextContent()).items.map(i=>'str' in i?i.str:'').join(''),copyText=(await pg.getTextContent()).items.map(i=>'str' in i?i.str:'').join('');
   if(text!==copyText)throw Error('O texto original diverge na página '+num+'.');
  }
  return bytes;
 }finally{
  for(const key of keys)doc.annotationStorage.remove(key);
  for(const bmp of bitmaps){try{bmp.close();}catch{}}
  if(copy)disposePdf(copy);
 }
}
