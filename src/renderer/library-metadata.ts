import type {PDFDocumentProxy} from 'pdfjs-dist';
import type {LibraryMetadata} from '../shared/contracts';
export const EMPTY_METADATA:LibraryMetadata={title:'',author:'',publisher:'',date:'',language:'',subject:'',cover:''};
export function cleanMetadata(value:unknown,max=300):string{return typeof value==='string'?value.replace(/[\u0000-\u001f\u007f-\u009f]/g,' ').replace(/\s+/g,' ').trim().slice(0,max):'';}
export function localMetadata(fields:Partial<Record<keyof Omit<LibraryMetadata,'cover'>,unknown>>):LibraryMetadata{
 return {...EMPTY_METADATA,title:cleanMetadata(fields.title),author:cleanMetadata(fields.author),publisher:cleanMetadata(fields.publisher),date:cleanMetadata(fields.date,100),language:cleanMetadata(fields.language,100),subject:cleanMetadata(fields.subject,500)};
}
const MAX_WIDTH=160,MAX_HEIGHT=220,MAX_COVER_LENGTH=98304;
function canvasSize(width:number,height:number){
 if(!Number.isFinite(width)||!Number.isFinite(height)||width<=0||height<=0)return null;
 const scale=Math.min(MAX_WIDTH/width,MAX_HEIGHT/height,1);
 return {width:Math.max(1,Math.floor(width*scale)),height:Math.max(1,Math.floor(height*scale)),scale};
}
function thumbnail(canvas:HTMLCanvasElement){
 const url=canvas.toDataURL('image/png');
 return url.startsWith('data:image/png;base64,')&&url.length<=MAX_COVER_LENGTH?url:'';
}
function deadline<T>(promise:Promise<T>,ms=5000):Promise<T>{
 let timer:ReturnType<typeof setTimeout>;
 return Promise.race([promise,new Promise<T>((_,reject)=>{timer=setTimeout(()=>reject(Error('Tempo limite de metadados.')),ms);})]).finally(()=>clearTimeout(timer));
}
export async function pdfLibraryMetadata(doc:PDFDocumentProxy):Promise<LibraryMetadata>{
 let meta={...EMPTY_METADATA};
 try{
  const value=await deadline(doc.getMetadata());
  const info=value.info as Record<string,unknown>;
  meta=localMetadata({title:info?.Title,author:info?.Author,subject:info?.Subject,date:info?.CreationDate});
 }catch{}
 let canvas:HTMLCanvasElement|undefined,task:ReturnType<Awaited<ReturnType<PDFDocumentProxy['getPage']>>['render']>|undefined;
 try{
  const page=await deadline(doc.getPage(1));const original=page.getViewport({scale:1}),size=canvasSize(original.width,original.height);
  if(!size)return meta;
  canvas=document.createElement('canvas');canvas.width=size.width;canvas.height=size.height;
  task=page.render({canvas,viewport:page.getViewport({scale:size.scale}),background:'#ffffff'});
  await deadline(task.promise);meta.cover=thumbnail(canvas);
 }catch{try{task?.cancel();}catch{}}
 finally{if(canvas){canvas.width=0;canvas.height=0;}}
 return meta;
}
// Only PNG/JPEG with bounded encoded input and dimensions are decoded for EPUB covers.
export function rasterDimensions(bytes:Uint8Array):{width:number;height:number;mime:string}|null{
 if(bytes.length>=24&&[137,80,78,71,13,10,26,10].every((x,i)=>bytes[i]===x)&&String.fromCharCode(...bytes.slice(12,16))==='IHDR'){
  const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);return {width:d.getUint32(16),height:d.getUint32(20),mime:'image/png'};
 }
 if(bytes.length<4||bytes[0]!==255||bytes[1]!==216)return null;
 let i=2;
 while(i+4<=bytes.length){
  if(bytes[i++]!==255)return null;
  while(bytes[i]===255)i++;
  const marker=bytes[i++];if(marker===0xd9||marker===0xda)return null;
  if(marker===0x01||(marker>=0xd0&&marker<=0xd7))continue;
  if(i+2>bytes.length)return null;
  const length=(bytes[i]<<8)|bytes[i+1];if(length<2||i+length>bytes.length)return null;
  if([0xc0,0xc1,0xc2].includes(marker)&&length>=8)return {height:(bytes[i+3]<<8)|bytes[i+4],width:(bytes[i+5]<<8)|bytes[i+6],mime:'image/jpeg'};
  i+=length;
 }
 return null;
}
export async function epubCover(blob:Blob):Promise<string>{
 if(blob.size>2*1024*1024||blob.size<24)return '';
 let bitmap:ImageBitmap|undefined,canvas:HTMLCanvasElement|undefined;
 try{
  const bytes=new Uint8Array(await blob.arrayBuffer()),dim=rasterDimensions(bytes);
  if(!dim||dim.width<1||dim.height<1||dim.width>4096||dim.height>4096||dim.width*dim.height>4_194_304)return '';
  const size=canvasSize(dim.width,dim.height);if(!size)return '';
  bitmap=await createImageBitmap(new Blob([bytes],{type:dim.mime}),{resizeWidth:size.width,resizeHeight:size.height,resizeQuality:'medium'});
  canvas=document.createElement('canvas');canvas.width=size.width;canvas.height=size.height;
  const ctx=canvas.getContext('2d');if(!ctx)return '';
  ctx.fillStyle='#fff';ctx.fillRect(0,0,size.width,size.height);ctx.drawImage(bitmap,0,0,size.width,size.height);
  return thumbnail(canvas);
 }catch{return '';}finally{bitmap?.close();if(canvas){canvas.width=0;canvas.height=0;}}
}
