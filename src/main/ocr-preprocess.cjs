'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),zlib=require('node:zlib');
const {authorized}=require('./preferences-ipc.cjs');
const {accuracy,execute,inspect,windowsEngine}=require('./ocr-lab.cjs');
const FIX=require('./ocr-preprocess-fixtures.cjs');
const ROOT=path.resolve(__dirname,'../../resources/fixtures/ocr/preprocess');
const ok=value=>({ok:true,value}),fail=error=>({ok:false,error});
function header(w,h){return Buffer.from(`P5\n${w} ${h}\n255\n`,'ascii');}
function source(id){
 if(typeof id!=='string'||!Object.hasOwn(FIX,id))throw Error('Amostra não autorizada.');
 const meta=FIX[id],p=path.join(ROOT,meta.file),head=header(meta.width,meta.height);
 if(!fs.lstatSync(p).isFile()||fs.statSync(p).size>512*1024)throw Error('Amostra inválida.');
 const compressed=fs.readFileSync(p);
 if(crypto.createHash('sha256').update(compressed).digest('hex')!==meta.sha256)throw Error('Amostra alterada.');
 const bytes=zlib.gunzipSync(compressed,{maxOutputLength:head.length+meta.width*meta.height});
 if(bytes.length!==head.length+meta.width*meta.height||!bytes.subarray(0,head.length).equals(head))throw Error('Amostra inválida.');
 return {meta,bytes,image:{w:meta.width,h:meta.height,pixels:Buffer.from(bytes.subarray(head.length))}};
}
function request(v){
 const keys='contrast,deskew,fixture,language,layout,noise,rotation,threshold,version';
 if(!v||typeof v!=='object'||Array.isArray(v)||Object.keys(v).sort().join(',')!==keys||v.version!==1||typeof v.fixture!=='string'||!Object.hasOwn(FIX,v.fixture)||!['por','eng','por+eng'].includes(v.language)||!['single','columns','table'].includes(v.layout)||![0,90,180,270].includes(v.rotation)||!['contrast','deskew','noise','threshold'].every(k=>typeof v[k]==='boolean'))throw Error('Configuração de OCR inválida.');
 if(v.layout!=='single'&&(v.layout!==FIX[v.fixture].layout||v.rotation!==0||v.deskew))throw Error('Layout estruturado exige a amostra correspondente, sem rotação ou deskew.');
 return v;
}
function pgm(i){return Buffer.concat([header(i.w,i.h),i.pixels]);}
function rotate90(i,a){
 if(a===0)return i;
 const w=a===180?i.w:i.h,h=a===180?i.h:i.w,pixels=Buffer.alloc(w*h);
 for(let y=0;y<i.h;y++)for(let x=0;x<i.w;x++){
  const [nx,ny]=a===90?[i.h-1-y,x]:a===180?[i.w-1-x,i.h-1-y]:[y,i.w-1-x];
  pixels[ny*w+nx]=i.pixels[y*i.w+x];
 }
 return {w,h,pixels};
}
function rotate(i,a){
 if(!a)return i;
 const w=i.w,h=i.h,pixels=Buffer.alloc(w*h,255),c=Math.cos(a*Math.PI/180),s=Math.sin(a*Math.PI/180),cx=(w-1)/2,cy=(h-1)/2;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const dx=x-cx,dy=y-cy,ix=Math.round(c*dx+s*dy+cx),iy=Math.round(-s*dx+c*dy+cy);
  if(ix>=0&&ix<w&&iy>=0&&iy<h)pixels[y*w+x]=i.pixels[iy*w+ix];
 }
 return {w,h,pixels};
}
function denoise(i){
 const {w,h}=i,p=i.pixels,pixels=Buffer.from(p),v=new Array(9);
 for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
  let k=0;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)v[k++]=p[(y+dy)*w+x+dx];
  for(let a=1;a<9;a++){let b=a,t=v[a];while(b>0&&v[b-1]>t){v[b]=v[b-1];b--;}v[b]=t;}
  pixels[y*w+x]=v[4];
 }
 return {w,h,pixels};
}
function histogram(p){const bins=new Uint32Array(256);for(const v of p)bins[v]++;return bins;}
function percentile(bins,total,ratio){let sum=0;for(let n=0;n<256;n++){sum+=bins[n];if(sum>=total*ratio)return n;}return 255;}
function contrast(i){
 const bins=histogram(i.pixels),lo=percentile(bins,i.pixels.length,.01),hi=percentile(bins,i.pixels.length,.99);
 if(hi<=lo)return i;
 const pixels=Buffer.from(i.pixels);
 for(let n=0;n<pixels.length;n++)pixels[n]=Math.max(0,Math.min(255,Math.round((i.pixels[n]-lo)*255/(hi-lo))));
 return {...i,pixels};
}
function otsu(i){
 const bins=histogram(i.pixels),total=i.pixels.length;let sum=0;for(let n=0;n<256;n++)sum+=n*bins[n];
 let weight=0,part=0,best=-1,t=127;
 for(let n=0;n<256;n++){weight+=bins[n];if(!weight)continue;const other=total-weight;if(!other)break;part+=n*bins[n];const score=weight*other*(part/weight-(sum-part)/other)**2;if(score>best){best=score;t=n;}}
 return t;
}
function binarize(i){const t=otsu(i),pixels=Buffer.from(i.pixels);for(let n=0;n<pixels.length;n++)pixels[n]=pixels[n]<=t?0:255;return {...i,pixels};}
function estimate(i){
 const t=otsu(i),points=[];
 for(let y=2;y<i.h-2;y+=3)for(let x=2;x<i.w-2;x+=3)if(i.pixels[y*i.w+x]<=t&&i.pixels[y*i.w+x+1]<=t)points.push([x-i.w/2,y-i.h/2]);
 if(points.length<100||points.length>i.w*i.h/12)return 0;
 const bins=new Uint32Array(i.w+i.h+4),center=Math.floor(bins.length/2);
 let best=-1,angle=0;
 for(let a=-12;a<=12;a+=.5){bins.fill(0);const s=Math.sin(a*Math.PI/180),c=Math.cos(a*Math.PI/180);
  for(const [x,y] of points)bins[Math.round((s*x+c*y)/3)+center]++;
  let score=0;for(const n of bins)score+=n*n;
  if(score>best){best=score;angle=a;}
 }
 return angle;
}
function transform(input,v){
 let i=rotate90(input,v.rotation);if(v.noise)i=denoise(i);if(v.contrast)i=contrast(i);
 const angle=v.deskew?estimate(i):0;
 if(angle)i=rotate(i,angle);if(v.threshold)i=binarize(i);
 return {image:i,angle};
}
function crop(i,x,y,w,h){const pixels=Buffer.alloc(w*h,255);for(let j=0;j<h;j++)i.pixels.copy(pixels,j*w,(y+j)*i.w+x,(y+j)*i.w+x+w);return {w,h,pixels};}
function regions(i,layout){
 if(layout==='single')return [{row:1,column:1,image:i}];
 if(i.w!==1200||i.h!==760)throw Error('Dimensões incompatíveis com layout.');
 if(layout==='columns')return [0,1].map(c=>({row:1,column:c+1,image:crop(i,c*600+20,15,560,730)}));
 if(layout==='table')return Array.from({length:8},(_,n)=>{const r=Math.floor(n/2),c=n%2;return {row:r+1,column:c+1,image:crop(i,c*600+20,r*190+12,560,166)};});
 throw Error('Layout inválido.');
}
function crc32(b){let c=0xffffffff;for(const x of b){c^=x;for(let n=0;n<8;n++)c=(c>>>1)^((c&1)?0xedb88320:0);}return (c^0xffffffff)>>>0;}
function png(i){
 const chunk=(type,buf)=>{const name=Buffer.from(type),payload=Buffer.concat([name,buf]),head=Buffer.alloc(4),end=Buffer.alloc(4);head.writeUInt32BE(buf.length);end.writeUInt32BE(crc32(payload));return Buffer.concat([head,payload,end]);};
 const h=Buffer.alloc(13);h.writeUInt32BE(i.w);h.writeUInt32BE(i.h,4);h[8]=8;
 const data=Buffer.alloc((i.w+1)*i.h);for(let y=0;y<i.h;y++)i.pixels.copy(data,y*(i.w+1)+1,y*i.w,(y+1)*i.w);
 return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',h),chunk('IDAT',zlib.deflateSync(data)),chunk('IEND',Buffer.alloc(0))]);
}
function preview(i){return 'data:image/png;base64,'+png(i).toString('base64');}
function createPreprocessLab({getWindow,engine=windowsEngine,exec=execute}){
 let active=null;
 const reset=()=>active?.abort();
 const auth=(e,a,n)=>authorized(e,getWindow())&&a.length===n;
 const message=e=>e instanceof Error?e.message.slice(0,220):'Falha no pré-processamento.';
 return {reset,
  preview(e,...args){
   if(!auth(e,args,1))return fail('Origem ou solicitação inválida.');
   if(active)return fail('Aguarde o OCR em andamento.');
   try{const v=request(args[0]),s=source(v.fixture),r=transform(s.image,v);return ok({original:preview(s.image),processed:preview(r.image),angle:r.angle,width:r.image.w,height:r.image.h,label:s.meta.label,reference:s.meta.reference});}catch(e){return fail(message(e));}
  },
  async run(e,...args){
   if(!auth(e,args,1))return fail('Origem ou solicitação inválida.');
   if(active)return fail('Aguarde o OCR em andamento.');
   const ctrl=new AbortController();active=ctrl;
   try{
    const v=request(args[0]),s=source(v.fixture),t=performance.now(),runtime=engine(),info=await inspect(runtime,ctrl.signal,exec);
    if(!v.language.split('+').every(l=>info.languages.includes(l)))throw Error('Idioma OCR não instalado.');
    const r=transform(s.image,v),blocks=[];
    for(const block of regions(r.image,v.layout)){
     if(ctrl.signal.aborted)throw Error('Operação cancelada.');
     const text=(await exec(runtime,['stdin','stdout','--tessdata-dir',runtime.data,'-l',v.language,'--oem','1','--psm',v.layout==='table'?'7':'6','--dpi','300'],pgm(block.image),ctrl.signal)).replace(/\r\n/g,'\n').trim();
     if(Buffer.byteLength(text)>4096||/[\x00-\x08\x0b\x0e-\x1f\x7f\uFFFD]/u.test(text))throw Error('Saída de OCR inválida.');
     blocks.push({row:block.row,column:block.column,text});
    }
    if(ctrl.signal.aborted||!authorized(e,getWindow()))throw Error('Operação cancelada.');
    source(v.fixture);
    const text=blocks.map(b=>b.text).join('\n');return ok({text,blocks,accuracy:accuracy(text,s.meta.reference),angle:r.angle,elapsedMs:Math.round(performance.now()-t),originalPreserved:true});
   }catch(e){return fail(message(e));}finally{if(active===ctrl)active=null;}
  },
  cancel(e,...args){if(!auth(e,args,0))return fail('Origem ou solicitação inválida.');reset();return ok(null);}
 };
}
module.exports={source,request,pgm,rotate90,rotate,denoise,contrast,binarize,estimate,transform,regions,png,createPreprocessLab};
