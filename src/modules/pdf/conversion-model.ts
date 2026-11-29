export type ConvertFormat='txt'|'png'|'jpeg'|'docx'|'xlsx'|'pptx'|'epub'|'pdfa';
export const isImageFormat=(f:ConvertFormat)=>f==='png'||f==='jpeg';
export type ConvertScope='all'|'current'|'range';
export const MAX_IMAGE_PAGES=25,MAX_TEXT_PAGES=200,MAX_PAGE_PIXELS=16_000_000,MAX_TOTAL_PIXELS=64_000_000,MAX_IMAGE_BYTES=64*1024*1024,MAX_TEXT_BYTES=8*1024*1024;
export const maxPages=(format:ConvertFormat)=>(isImageFormat(format)||format==='pdfa')?MAX_IMAGE_PAGES:MAX_TEXT_PAGES;
export function conversionPages(scope:ConvertScope,total:number,current:number,range:string,format:ConvertFormat):number[]{
 const max=maxPages(format);
 if(!Number.isSafeInteger(total)||total<1||!Number.isSafeInteger(current)||current<1||current>total)throw Error('Documento indisponível.');
 if(scope==='current')return [current];
 const limit=()=>{throw Error('Selecione até '+max+' páginas por exportação.');};
 if(scope==='all'){if(total>max)limit();return Array.from({length:total},(_,i)=>i+1);}
 if(scope!=='range'||range.length>500||!range.trim())throw Error('Informe páginas ou intervalos, por exemplo: 1, 3-5.');
 const pages=new Set<number>();
 for(const part of range.split(',')){
  const m=/^\s*(\d{1,8})(?:\s*-\s*(\d{1,8}))?\s*$/.exec(part);
  if(!m)throw Error('Intervalo inválido.');
  const a=Number(m[1]),b=Number(m[2]??m[1]);
  if(a<1||b<a||b>total)throw Error('Intervalo fora das páginas do documento.');
  if(b-a+1>max)limit();
  for(let n=a;n<=b;n++){pages.add(n);if(pages.size>max)limit();}
 }
 return [...pages].sort((a,b)=>a-b);
}
export function textFromItems(items:readonly unknown[]):string{
 let result='';
 for(const item of items){
  if(!item||typeof item!=='object'||!('str' in item)||typeof item.str!=='string')continue;
  if(result&&!/\s$/.test(result)&&item.str&&!/^\s/.test(item.str))result+=' ';
  result+=item.str;
  if('hasEOL' in item&&item.hasEOL)result+='\n';
 }
 return result.trim();
}
export function imageDimensions(width:number,height:number,dpi:number){
 if(![96,150,300].includes(dpi)||!Number.isFinite(width)||!Number.isFinite(height)||width<=0||height<=0)throw Error('Dimensões ou resolução inválidas.');
 const scale=dpi/72,w=Math.ceil(width*scale),h=Math.ceil(height*scale);
 if(w>8192||h>8192||w*h>MAX_PAGE_PIXELS)throw Error('Página muito grande nesta resolução. Escolha menos DPI.');
 return {scale,w,h,pixels:w*h};
}
export function canConvert(permissions:ReadonlySet<number>|null){return permissions===null;}
