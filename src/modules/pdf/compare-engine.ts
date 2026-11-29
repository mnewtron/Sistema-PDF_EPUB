import type {PDFDocumentProxy,RenderTask} from 'pdfjs-dist';
import {norm,pixelDiff,summarize} from './compare-model';
export type Source={key:string;title:string;doc:PDFDocumentProxy};
type Snap={text:string;w:number;h:number;image:ImageData;preview?:string};
export class CompareRun {
 canceled=false;private task:RenderTask|null=null;private until=performance.now()+120000;
 private wait<T>(promise:Promise<T>):Promise<T>{
  let timer:ReturnType<typeof setInterval>|undefined;
  const limit=new Promise<never>((_,reject)=>{timer=setInterval(()=>{try{this.check();}catch(e){this.task?.cancel();reject(e);}},100);});
  return Promise.race([promise,limit]).finally(()=>clearInterval(timer));
 }
 async authorize(a:PDFDocumentProxy,b:PDFDocumentProxy){
  for(const d of [a,b])if(await this.wait(d.getPermissions())!==null)throw Error('PDF protegido: comparação bloqueada nesta etapa.');
 }
 cancel(){this.canceled=true;this.task?.cancel();}
 check(){if(this.canceled)throw Error('Comparação cancelada.');if(performance.now()>this.until)throw Error('Tempo limite excedido. Compare intervalos menores.');}
 private async snapshot(doc:PDFDocumentProxy,n:number,size:number,preview:boolean):Promise<Snap|null>{
  this.check();if(n>doc.numPages)return null;
  const p=await this.wait(doc.getPage(n));this.check();
  const viewport=p.getViewport({scale:1});if(!Number.isFinite(viewport.width)||!Number.isFinite(viewport.height)||viewport.width<=0||viewport.height<=0)throw Error('Geometria inválida.');
  const scale=Math.min(1,size/Math.max(viewport.width,viewport.height)),v=p.getViewport({scale});
  const canvas=document.createElement('canvas');canvas.width=size;canvas.height=size;
  try{
   const ctx=canvas.getContext('2d',{willReadFrequently:true})!;
   ctx.fillStyle='#fff';ctx.fillRect(0,0,size,size);
   this.task=p.render({canvas,viewport:v,background:'white'});const timer=setTimeout(()=>this.task?.cancel(),Math.max(1,this.until-performance.now()));try{await this.task.promise;}finally{clearTimeout(timer);}this.task=null;this.check();
   const content=await this.wait(p.getTextContent());this.check();
   let text='';for(const i of content.items){if('str' in i){text+=i.str+' ';if(text.length>250000)throw Error('Página com texto muito extenso; comparação não concluída.');}}
   return {text:norm(text),w:viewport.width,h:viewport.height,image:ctx.getImageData(0,0,size,size),preview:preview?canvas.toDataURL('image/png'):undefined};
  }finally{this.task=null;canvas.width=0;canvas.height=0;}
 }
 async page(a:PDFDocumentProxy,b:PDFDocumentProxy,n:number){
  const x=await this.snapshot(a,n,420,false),y=await this.snapshot(b,n,420,false);this.check();
  const geometry=!x||!y||Math.abs(x.w-y.w)>.01||Math.abs(x.h-y.h)>.01;
  return summarize(n,x?.text??null,y?.text??null,x&&y?pixelDiff(x.image.data,y.image.data):0,geometry);
 }
 async preview(a:PDFDocumentProxy,b:PDFDocumentProxy,n:number){
  const x=await this.snapshot(a,n,750,true),y=await this.snapshot(b,n,750,true);this.check();
  let diff:string|undefined;
  if(x&&y){const c=document.createElement('canvas');c.width=750;c.height=750;const ctx=c.getContext('2d')!;const img=ctx.createImageData(750,750);
   try{for(let i=0;i<img.data.length;i+=4){const d=Math.max(Math.abs(x.image.data[i]-y.image.data[i]),Math.abs(x.image.data[i+1]-y.image.data[i+1]),Math.abs(x.image.data[i+2]-y.image.data[i+2]))>16;img.data[i]=d?220:245;img.data[i+1]=d?60:245;img.data[i+2]=d?55:245;img.data[i+3]=255;}ctx.putImageData(img,0,0);diff=c.toDataURL('image/png');}finally{c.width=0;c.height=0;}
  }
  return {a:x?.preview,b:y?.preview,diff};
 }
}
