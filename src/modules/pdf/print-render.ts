import {AnnotationMode} from 'pdfjs-dist';
import type {PDFDocumentProxy} from 'pdfjs-dist';
import type {StoredMark} from '../../shared/contracts';
import {displayPoint,displayRect,type Geometry,type Point} from './anchor-model';
import {FREE_TEXT_COLORS,textMatrix,textOrigin} from './free-text-model';
import {printScale,printQuality,type Paper,type Orientation} from './print-model';
const COLORS={black:FREE_TEXT_COLORS.black,red:FREE_TEXT_COLORS.red,yellow:'#eab308',green:'#16a34a',blue:'#0284c7',pink:'#db2777',purple:'#9333ea'};
function drawMarks(ctx:CanvasRenderingContext2D,marks:StoredMark[],g:Geometry){
 const w=g.viewport.width,h=g.viewport.height;
 const xy=(p:Point)=>{const [x,y]=displayPoint(p,g);return [x*w,y*h] as Point;};
 function path(pts:Point[]){if(pts.length<2)return;ctx.beginPath();ctx.moveTo(...pts[0]);for(const p of pts.slice(1))ctx.lineTo(...p);ctx.stroke();}
 for(const mark of marks){
  ctx.save();ctx.fillStyle=ctx.strokeStyle=COLORS[mark.color];ctx.lineWidth=Math.max(1.5,Math.min(w,h)*.0028);ctx.lineCap='round';ctx.lineJoin='round';
  if(mark.type==='freetext'){
   const size=mark.anchor.fontSize!,[x,y]=textOrigin(mark.anchor,g);ctx.transform(...textMatrix(g));ctx.fillStyle=FREE_TEXT_COLORS[mark.color];ctx.font=size+'px Arial, Helvetica, sans-serif';ctx.textBaseline='alphabetic';
   mark.quote.split('\n').forEach((line,i)=>ctx.fillText(line,x,y+size+i*size*1.35));
  }else if(mark.type==='freehand'||mark.type==='arrow'){
   const pts=(mark.anchor.points??[]).map(xy);path(pts);
   if(mark.type==='arrow'&&pts.length>=2){const a=pts[0],b=pts.at(-1)!,angle=Math.atan2(b[1]-a[1],b[0]-a[0]),len=Math.min(14,Math.hypot(b[0]-a[0],b[1]-a[1])*.4);path([[b[0]-len*Math.cos(angle-.5),b[1]-len*Math.sin(angle-.5)],b,[b[0]-len*Math.cos(angle+.5),b[1]-len*Math.sin(angle+.5)]]);}
  }else for(const rect of mark.anchor.rects){
   const [l,t,r,b]=rect,R=displayRect(rect,g);if(!R)continue;
   const [x,y,X,Y]=[R[0]*w,R[1]*h,R[2]*w,R[3]*h];
   if(mark.type==='highlight'){ctx.globalAlpha=.34;ctx.fillRect(x,y,X-x,Y-y);}
   if(mark.type==='underline')path([xy([l,b]),xy([r,b])]);
   if(mark.type==='strikeout')path([xy([l,(t+b)/2]),xy([r,(t+b)/2])]);
   if(mark.type==='rectangle')ctx.strokeRect(x,y,X-x,Y-y);
   if(mark.type==='ellipse'){ctx.beginPath();ctx.ellipse((x+X)/2,(y+Y)/2,(X-x)/2,(Y-y)/2,0,0,2*Math.PI);ctx.stroke();}
   if(mark.type==='note'){ctx.fillRect(x,y,Math.max(8,X-x),Math.max(8,Y-y));ctx.strokeStyle='#ffffff';path([[x+2,y+2],[Math.max(x+5,X-2),Math.max(y+5,Y-2)]]);}
  }
  ctx.restore();
 }
}
export async function capturePrintPage(doc:PDFDocumentProxy,num:number,paper:Paper,orientation:Orientation,quality:'normal'|'low',marks:StoredMark[],signal:AbortSignal,preview=false){
 signal.throwIfAborted();const page=await doc.getPage(num);signal.throwIfAborted();
 const base=page.getViewport({scale:1}),scale=printScale(base.width,base.height,paper,orientation,quality,preview);
 const viewport=page.getViewport({scale});const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.floor(viewport.width));canvas.height=Math.max(1,Math.floor(viewport.height));
 try{
  const task=page.render({canvas,viewport,intent:'print',annotationMode:AnnotationMode.ENABLE,background:'#ffffff'});
  const cancel=()=>task.cancel();signal.addEventListener('abort',cancel,{once:true});
  try{await task.promise;}finally{signal.removeEventListener('abort',cancel);}
  signal.throwIfAborted();
  const ctx=canvas.getContext('2d');if(!ctx)throw Error('Não foi possível preparar a página.');
  drawMarks(ctx,marks.filter(m=>m.page===num),{viewport,view:page.view});
  const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('Falha ao gerar a página.')),'image/png'));
  signal.throwIfAborted();return {blob,pixels:canvas.width*canvas.height};
 }finally{canvas.width=0;canvas.height=0;}
}
export async function checkPrintQuality(doc:PDFDocumentProxy){
 return printQuality(await doc.getPermissions());
}
