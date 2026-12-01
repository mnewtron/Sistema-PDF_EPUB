import {FONT_LABELS,normalizeSize,normalizeFont,type FontKey} from './reading-controls.ts';
export type EpubReadingState={chapter:number;fraction:number;font:number;family:FontKey;paper:'light'|'sepia'|'dark'|'black';margin:8|24|64;line:1.2|1.6|2;toc:boolean};
export const EPUB_DEFAULT:EpubReadingState={chapter:0,fraction:0,font:12,family:'original',paper:'light',margin:24,line:1.6,toc:true};
export function readingState(value:Partial<EpubReadingState>|null|undefined,chapters:number):EpubReadingState{
 const v=value??{};
 return {chapter:Number.isInteger(v.chapter)?Math.max(0,Math.min(chapters-1,v.chapter!)):0,
 fraction:Number.isFinite(v.fraction)?Math.max(0,Math.min(1,v.fraction!)):0,
 font:normalizeSize(typeof v.font==='number'?String(v.font):null),family:normalizeFont(typeof v.family==='string'?v.family:null),
 paper:v.paper==='dark'||v.paper==='sepia'||v.paper==='black'?v.paper:'light',margin:v.margin===8||v.margin===64?v.margin:24,line:v.line===1.2||v.line===2?v.line:1.6,toc:typeof v.toc==='boolean'?v.toc:true};
}
export {FONT_LABELS};
export function archivePath(base:string,ref:string):string|null{
 if(typeof ref!=='string'||ref.length>2048||/^[a-z][a-z0-9+.-]*:/i.test(ref.trim())||ref.trim().startsWith('//')||/[\\\u0000-\u001f]/u.test(ref)||/%(?:2f|5c|00)/i.test(ref))return null;
 try{const url=new URL(ref,'https://epub.invalid'+(base.startsWith('/')?base:'/'+base));if(url.origin!=='https://epub.invalid'||url.search)return null;
 const decoded=decodeURIComponent(url.pathname);if(decoded.split('/').some(x=>x==='..'||x==='.')||/[\\\u0000-\u001f]/u.test(decoded))return null;return url.pathname;}catch{return null;}
}
export function pageCount(scrollWidth:number,width:number,gap:number){return Math.max(1,Math.ceil(Math.max(0,scrollWidth-width-1)/(width+gap))+1);}
export function pageIndex(fraction:number,pages:number){return Math.max(0,Math.min(pages-1,Math.round(fraction*(pages-1))));}
export function virtualPosition(lengths:number[],chapter:number,fraction:number,atEnd=false){
 const totalChars=lengths.reduce((a,b)=>a+Math.max(1,b),0),total=Math.max(1,Math.ceil(totalChars/1024));
 const offset=lengths.slice(0,chapter).reduce((a,b)=>a+Math.max(1,b),0)+Math.max(1,lengths[chapter]??1)*Math.max(0,Math.min(1,fraction));
 return {page:atEnd?total:Math.min(total,Math.floor(offset/1024)+1),total};
}
export const SAFE_TAGS=new Set(['p','div','section','article','aside','header','footer','main','h1','h2','h3','h4','h5','h6','span','bdi','bdo','b','strong','i','em','u','s','small','sub','sup','blockquote','q','ul','ol','li','dl','dt','dd','br','hr','pre','code','figure','figcaption','table','thead','tbody','tfoot','tr','td','th','caption','ruby','rt','rp','a']);
export const DROP_TAGS=new Set(['script','style','link','meta','base','iframe','frame','object','embed','form','input','button','select','textarea','audio','video','source','svg','math','canvas','template','noscript']);
export function imageType(bytes:Uint8Array):string|null{
 if(bytes.length>=8&&[137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v))return 'image/png';
 if(bytes.length>=3&&bytes[0]===255&&bytes[1]===216&&bytes[2]===255)return 'image/jpeg';
 if(bytes.length>=6&&String.fromCharCode(...bytes.slice(0,6)).match(/^GIF8[79]a$/))return 'image/gif';
 if(bytes.length>=12&&String.fromCharCode(...bytes.slice(0,4))==='RIFF'&&String.fromCharCode(...bytes.slice(8,12))==='WEBP')return 'image/webp';
 return null;
}


// Only semantic values from the source. Never copy arbitrary attributes or CSS.
export type ReadingSemantics={dir?:'ltr'|'rtl'|'auto';lang?:string;colSpan?:number;rowSpan?:number;scope?:'row'|'col'|'rowgroup'|'colgroup'};
export function readingSemantics(tag:string,read:(name:string)=>string|null):ReadingSemantics{
 const result:ReadingSemantics={};
 const dir=read('dir')?.toLowerCase();
 if(dir==='ltr'||dir==='rtl'||dir==='auto')result.dir=dir;
 const lang=read('lang')??read('xml:lang');
 if(lang&&lang.length<=63&&/^[A-Za-z]{2,8}(?:-[A-Za-z0-9]{1,8})*$/.test(lang))result.lang=lang;
 if(tag==='td'||tag==='th'){
  for(const [attr,key] of [['colspan','colSpan'],['rowspan','rowSpan']] as const){
   const raw=read(attr);
   if(raw&&/^[1-9][0-9]?$/.test(raw)&&Number(raw)<=32)result[key]=Number(raw);
  }
  const sc=read('scope')?.toLowerCase();
  if(tag==='th'&&(sc==='row'||sc==='col'||sc==='rowgroup'||sc==='colgroup'))result.scope=sc;
 }
 return result;
}

export function hasFixedLayout(layout:unknown,properties:readonly string[][]){
 return (typeof layout==='string'&&layout.trim()==='pre-paginated')||properties.some(list=>list.includes('rendition:layout-pre-paginated'));
}
