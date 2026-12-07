import type {Geometry,Point,Rect} from './anchor-model';

export const MAX_IMAGE_DATA_URL_LEN=3_000_000;
export const MAX_IMAGE_SIDE=1600;
export const MIN_IMAGE_FRACTION=0.025;

export type ResizeHandle='nw'|'n'|'ne'|'e'|'se'|'s'|'sw'|'w';
export const RESIZE_HANDLES:readonly ResizeHandle[]=['nw','n','ne','e','se','s','sw','w'];

const clamp=(n:number,min=0,max=1)=>Math.min(max,Math.max(min,n));
const valid=(v:number[])=>v.every(Number.isFinite);

export function canonicalRectFromDisplay(disp:Rect,g:Geometry):Rect|null{
 const {view:v,viewport:p}=g;
 if(v.length!==4||!valid(v)||v[2]<=v[0]||v[3]<=v[1]||!valid(disp)||!Number.isFinite(p.width)||!Number.isFinite(p.height)||p.width<=0||p.height<=0)return null;
 if(disp.some(n=>n<0||n>1)||disp[0]>=disp[2]||disp[1]>=disp[3])return null;
 const corners:Point[]=[[disp[0],disp[1]],[disp[0],disp[3]],[disp[2],disp[1]],[disp[2],disp[3]]];
 const mapped=corners.map(([x,y])=>{
  const [px,py]=p.convertToPdfPoint(x*p.width,y*p.height);
  return [clamp((px-v[0])/(v[2]-v[0])),clamp((v[3]-py)/(v[3]-v[1]))];
 });
 const xs=mapped.map(pt=>pt[0]),ys=mapped.map(pt=>pt[1]);
 const out:Rect=[Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)];
 return valid(out)&&out[2]>out[0]&&out[3]>out[1]?out:null;
}

export function defaultImageRect(imgW:number,imgH:number,pageW:number,pageH:number,center:Point=[0.5,0.5]):Rect{
 const iw=Math.max(1,Number.isFinite(imgW)?imgW:1),ih=Math.max(1,Number.isFinite(imgH)?imgH:1);
 const pw=Math.max(1,Number.isFinite(pageW)?pageW:595),ph=Math.max(1,Number.isFinite(pageH)?pageH:842);
 const targetW=pw*0.32,targetH=ph*0.32;
 const scale=Math.min(targetW/iw,targetH/ih);
 const w=clamp((iw*scale)/pw,MIN_IMAGE_FRACTION,0.85);
 const h=clamp((ih*scale)/ph,MIN_IMAGE_FRACTION,0.85);
 const cx=clamp(Number.isFinite(center[0])?center[0]:0.5,w/2+0.02,1-w/2-0.02);
 const cy=clamp(Number.isFinite(center[1])?center[1]:0.5,h/2+0.02,1-h/2-0.02);
 const l=clamp(cx-w/2,0,1-w),t=clamp(cy-h/2,0,1-h);
 return [l,t,l+w,t+h];
}

export function moveDisplayRect(start:Rect,dx:number,dy:number):Rect{
 const w=start[2]-start[0],h=start[3]-start[1];
 const l=clamp(start[0]+dx,0,Math.max(0,1-w));
 const t=clamp(start[1]+dy,0,Math.max(0,1-h));
 return [l,t,Math.min(1,l+w),Math.min(1,t+h)];
}

export function resizeDisplayRect(
 start:Rect,
 handle:ResizeHandle,
 dx:number,
 dy:number,
 keepAspect:boolean,
 viewW:number,
 viewH:number
):Rect{
 const [sl,st,sr,sb]=start;
 const minW=MIN_IMAGE_FRACTION,minH=MIN_IMAGE_FRACTION;
 const isCorner=handle.length===2;
 if(!isCorner||!keepAspect){
  let l=sl,t=st,r=sr,b=sb;
  if(handle.includes('w'))l=clamp(sl+dx,0,sr-minW);
  if(handle.includes('e'))r=clamp(sr+dx,sl+minW,1);
  if(handle.includes('n'))t=clamp(st+dy,0,sb-minH);
  if(handle.includes('s'))b=clamp(sb+dy,st+minH,1);
  return [l,t,r,b];
 }
 // Anchor the opposite corner and keep pixel aspect ratio intact while clamping to [0, 1].
 const vw=Math.max(1,viewW),vh=Math.max(1,viewH);
 const startPxW=Math.max(1,(sr-sl)*vw),startPxH=Math.max(1,(sb-st)*vh);
 const aspectPx=startPxW/startPxH;
 const anchorX=handle.includes('w')?sr:sl;
 const anchorY=handle.includes('n')?sb:st;
 const rawW=handle.includes('w')?anchorX-(sl+dx):(sr+dx)-anchorX;
 const rawH=handle.includes('n')?anchorY-(st+dy):(sb+dy)-anchorY;
 const maxW=handle.includes('w')?anchorX:1-anchorX;
 const maxH=handle.includes('n')?anchorY:1-anchorY;
 const maxScale=Math.min(maxW*vw/startPxW,maxH*vh/startPxH);
 const minScale=Math.max(minW*vw/startPxW,minH*vh/startPxH);
 const scaleX=rawW*vw/startPxW,scaleY=rawH*vh/startPxH;
 const chosen=Math.abs(dx*vw)>=Math.abs(dy*vh)?scaleX:scaleY;
 const scale=clamp(Number.isFinite(chosen)?chosen:1,Math.min(minScale,maxScale),Math.max(minScale,maxScale));
 const nextW=Math.min(maxW,(startPxW*scale)/vw);
 const nextH=Math.min(maxH,(startPxW*scale/aspectPx)/vh);
 const l=handle.includes('w')?anchorX-nextW:anchorX;
 const r=handle.includes('w')?anchorX:anchorX+nextW;
 const t=handle.includes('n')?anchorY-nextH:anchorY;
 const b=handle.includes('n')?anchorY:anchorY+nextH;
 return [clamp(l),clamp(t),clamp(r),clamp(b)];
}

export function dataUrlToBytes(dataUrl:string):{mime:'image/png'|'image/jpeg';bytes:Uint8Array}{
 const png='data:image/png;base64,',jpeg='data:image/jpeg;base64,';
 let mime:'image/png'|'image/jpeg';
 let b64:string;
 if(dataUrl.startsWith(png)){mime='image/png';b64=dataUrl.slice(png.length);}
 else if(dataUrl.startsWith(jpeg)){mime='image/jpeg';b64=dataUrl.slice(jpeg.length);}
 else throw Error('Formato de imagem não suportado.');
 const bin=typeof atob==='function'?atob(b64):Buffer.from(b64,'base64').toString('binary');
 const bytes=new Uint8Array(bin.length);
 for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);
 return {mime,bytes};
}

function hasTransparency(ctx:CanvasRenderingContext2D,w:number,h:number):boolean{
 const data=ctx.getImageData(0,0,w,h).data;
 for(let i=3;i<data.length;i+=4)if(data[i]<255)return true;
 return false;
}

async function loadImageSource(blob:Blob):Promise<{source:CanvasImageSource;width:number;height:number;cleanup:()=>void}>{
 if(typeof createImageBitmap==='function'){
  const bmp=await createImageBitmap(blob);
  return {source:bmp,width:bmp.width,height:bmp.height,cleanup:()=>bmp.close()};
 }
 const url=URL.createObjectURL(blob);
 try{
  const img=await new Promise<HTMLImageElement>((resolve,reject)=>{
   const el=new Image();
   el.onload=()=>resolve(el);
   el.onerror=()=>reject(Error('Não foi possível ler a imagem selecionada.'));
   el.src=url;
  });
  return {source:img,width:img.naturalWidth,height:img.naturalHeight,cleanup:()=>URL.revokeObjectURL(url)};
 }catch(err){
  URL.revokeObjectURL(url);
  throw err;
 }
}

export async function encodeImageBlobToDataUrl(blob:Blob):Promise<{dataUrl:string;width:number;height:number}>{
 if(!blob||blob.size<8)throw Error('Imagem vazia ou inválida.');
 if(blob.size>40*1024*1024)throw Error('Imagem acima do limite de 40 MiB.');
 const loaded=await loadImageSource(blob);
 try{
  if(!loaded.width||!loaded.height)throw Error('Dimensões de imagem inválidas.');
  let scale=Math.min(1,MAX_IMAGE_SIDE/Math.max(loaded.width,loaded.height));
  for(let attempt=0;attempt<5;attempt++){
   const w=Math.max(1,Math.round(loaded.width*scale));
   const h=Math.max(1,Math.round(loaded.height*scale));
   const canvas=document.createElement('canvas');
   canvas.width=w;canvas.height=h;
   const ctx=canvas.getContext('2d',{willReadFrequently:true});
   if(!ctx)throw Error('Contexto gráfico indisponível.');
   ctx.drawImage(loaded.source,0,0,w,h);
   const alpha=hasTransparency(ctx,w,h);
   if(alpha){
    const png=canvas.toDataURL('image/png');
    if(png.length<=MAX_IMAGE_DATA_URL_LEN)return {dataUrl:png,width:w,height:h};
   }else{
    for(const q of [0.9,0.82,0.72]){
     const jpg=canvas.toDataURL('image/jpeg',q);
     if(jpg.length<=MAX_IMAGE_DATA_URL_LEN)return {dataUrl:jpg,width:w,height:h};
    }
   }
   scale*=0.72;
  }
  throw Error('A imagem excede o limite de tamanho permitido mesmo após compressão.');
 }finally{
  loaded.cleanup();
 }
}
