export const MAX_PRINT_PAGES=25,MAX_PRINT_PIXELS=60_000_000,MAX_PRINT_BYTES=32*1024*1024;
export type Paper='A4'|'Letter';
export type Orientation='portrait'|'landscape';
export type PrintScope='all'|'current'|'range';
export const PRINT=4,PRINT_HIGH_QUALITY=2048;
export function printQuality(permissions:ReadonlySet<number>|null):'normal'|'low'|'blocked'{
 if(permissions===null)return 'normal';
 if(!permissions.has(PRINT))return 'blocked';
 return permissions.has(PRINT_HIGH_QUALITY)?'normal':'low';
}
// Strict bounds before enumerating ranges. Preserve document order, remove duplicates.
export function printPages(scope:PrintScope,total:number,current:number,range:string):number[]{
 if(!Number.isSafeInteger(total)||total<1||!Number.isSafeInteger(current)||current<1||current>total)throw Error('Documento indisponível.');
 if(scope==='current')return [current];
 if(scope==='all'){
  if(total>MAX_PRINT_PAGES)throw Error('Selecione até '+MAX_PRINT_PAGES+' páginas por impressão.');
  return Array.from({length:total},(_,i)=>i+1);
 }
 if(scope!=='range'||range.length>250||!range.trim())throw Error('Informe páginas ou intervalos, por exemplo: 1, 3-5.');
 const result=new Set<number>();
 for(const item of range.split(',')){
  const match=/^\s*(\d{1,8})(?:\s*-\s*(\d{1,8}))?\s*$/.exec(item);
  if(!match)throw Error('Intervalo inválido. Use números, vírgulas e hífens.');
  const a=Number(match[1]),b=Number(match[2]??match[1]);
  if(a<1||b<a||b>total)throw Error('Intervalo fora das páginas do documento.');
  if(b-a+1>MAX_PRINT_PAGES)throw Error('Selecione até '+MAX_PRINT_PAGES+' páginas por impressão.');
  for(let n=a;n<=b;n++){result.add(n);if(result.size>MAX_PRINT_PAGES)throw Error('Selecione até '+MAX_PRINT_PAGES+' páginas por impressão.');}
 }
 return [...result].sort((a,b)=>a-b);
}
export function paperSize(paper:Paper,orientation:Orientation):[number,number]{
 const size:[number,number]=paper==='Letter'?[215.9,279.4]:[210,297];return orientation==='landscape'?[size[1],size[0]]:size;
}
export function printScale(width:number,height:number,paper:Paper,orientation:Orientation,quality:'normal'|'low',preview=false){
 if(!Number.isFinite(width)||!Number.isFinite(height)||width<=0||height<=0)throw Error('Dimensão da página inválida.');
 const [w,h]=paperSize(paper,orientation),dpi=preview?72:quality==='low'?96:150;
 // Fit to printable area, using a steady target raster size regardless of source MediaBox.
 return Math.min((w-20)/25.4*dpi/width,(h-21)/25.4*dpi/height,4096/width,4096/height,Math.sqrt(4_000_000/(width*height)));
}
