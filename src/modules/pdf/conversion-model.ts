import type {EpubBlock,EpubTextRun} from '../../shared/contracts';
export type ConvertFormat='txt'|'png'|'jpeg'|'docx'|'xlsx'|'pptx'|'epub'|'pdfa';
export const isImageFormat=(f:ConvertFormat)=>f==='png'||f==='jpeg';
export type ConvertScope='all'|'current'|'range';
export const MAX_IMAGE_PAGES=25,MAX_TEXT_PAGES=200,MAX_EPUB_PAGES=4000,MAX_PAGE_PIXELS=16_000_000,MAX_TOTAL_PIXELS=64_000_000,MAX_IMAGE_BYTES=64*1024*1024,MAX_TEXT_BYTES=8*1024*1024;
export const maxPages=(format:ConvertFormat)=>format==='epub'?MAX_EPUB_PAGES:(isImageFormat(format)||format==='pdfa')?MAX_IMAGE_PAGES:MAX_TEXT_PAGES;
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

const CONTROL_CHARS=/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ud800-\udfff\ufffe\uffff]/gu;
const ITALIC_RE=/italic|oblique|slant|cursiv|script|handwrit|calligraph|(?:^|[-_,\s])it(?:alic|al|(?=$|[-_,\s0-9]))|(?:^|[-_,])i(?:$|[-_,0-9])/i;
const BOLD_RE=/bold|black|heavy|semibold|demibold|extrabold|(?:^|[-_,])bd(?:$|[-_,0-9])|(?:^|[-_,])b(?:$|[-_,0-9])/i;

export function isItalicFont(fontName:string,fontFamily='',transform?:readonly number[]):boolean{
 if(ITALIC_RE.test(fontName)||ITALIC_RE.test(fontFamily))return true;
 if(transform&&transform.length>=6){
  const c=Number(transform[2]),d=Number(transform[3]);
  if(Number.isFinite(c)&&Number.isFinite(d)&&Math.abs(d)>0.01&&Math.abs(c)/Math.abs(d)>0.08)return true;
 }
 return false;
}
export function isBoldFont(fontName:string,fontFamily=''):boolean{
 return BOLD_RE.test(fontName)||BOLD_RE.test(fontFamily);
}

type RawPdfItem={str?:unknown;hasEOL?:unknown;transform?:unknown;height?:unknown;width?:unknown;fontName?:unknown};
type LinePiece={x:number;y:number;w:number;h:number;text:string;italic:boolean;bold:boolean};
type VisualLine={y:number;xStart:number;xEnd:number;height:number;pieces:LinePiece[];text:string};

function mergeRuns(runs:EpubTextRun[]):EpubTextRun[]{
 const out:EpubTextRun[]=[];
 for(const r of runs){
  if(!r.text)continue;
  const prev=out[out.length-1];
  if(prev&&Boolean(prev.italic)===Boolean(r.italic)&&Boolean(prev.bold)===Boolean(r.bold))prev.text+=r.text;
  else out.push({text:r.text,...(r.italic?{italic:true}:{}),...(r.bold?{bold:true}:{})});
 }
 return out;
}

export function buildEpubBlocks(
 items:readonly unknown[],
 styles:Record<string,{fontFamily?:string}>|undefined={},
 resolvedFonts:Record<string,string>={}
):EpubBlock[]{
 const pieces:LinePiece[]=[];
 for(const raw of items){
  if(!raw||typeof raw!=='object')continue;
  const item=raw as RawPdfItem;
  if(typeof item.str!=='string')continue;
  const clean=item.str.replace(CONTROL_CHARS,'');
  if(!clean)continue;
  const tr=Array.isArray(item.transform)&&item.transform.length>=6?item.transform.map(Number):undefined;
  const h=typeof item.height==='number'&&item.height>0?item.height:tr?Math.hypot(tr[2],tr[3])||Math.hypot(tr[0],tr[1])||12:12;
  const x=tr&&Number.isFinite(tr[4])?tr[4]:0;
  const y=tr&&Number.isFinite(tr[5])?tr[5]:-pieces.length*h*1.2;
  const w=typeof item.width==='number'&&Number.isFinite(item.width)?Math.max(0,item.width):clean.length*h*0.45;
  const fn=typeof item.fontName==='string'?item.fontName:'';
  const resolved=resolvedFonts[fn]||fn;
  const fam=styles?.[fn]?.fontFamily??'';
  pieces.push({x,y,w,h,text:clean,italic:isItalicFont(resolved,fam,tr),bold:isBoldFont(resolved,fam)});
 }
 if(!pieces.length)return [];

 // Group text pieces into visual lines by baseline Y tolerance.
 const lines:VisualLine[]=[];
 for(const p of pieces){
  const tol=Math.max(2,p.h*0.35);
  let target=lines.find(l=>Math.abs(l.y-p.y)<=tol);
  if(!target){target={y:p.y,xStart:p.x,xEnd:p.x+p.w,height:p.h,pieces:[],text:''};lines.push(target);}
  target.pieces.push(p);
  if(p.x<target.xStart)target.xStart=p.x;
  if(p.x+p.w>target.xEnd)target.xEnd=p.x+p.w;
  if(p.h>target.height)target.height=p.h;
 }
 lines.sort((a,b)=>b.y-a.y);

 const sizes:number[]=[];
 const lefts:number[]=[];
 for(const line of lines){
  line.pieces.sort((a,b)=>a.x-b.x);
  let txt='';
  for(let i=0;i<line.pieces.length;i++){
   const cur=line.pieces[i],prev=line.pieces[i-1];
   if(prev){
    const gap=cur.x-(prev.x+prev.w);
    if(gap>cur.h*0.18&&!/\s$/.test(txt)&&!/^\s/.test(cur.text))txt+=' ';
   }
   txt+=cur.text;
  }
  line.text=txt.trim();
  if(line.text){sizes.push(line.height);lefts.push(line.xStart);}
 }
 const nonEmpty=lines.filter(l=>l.text.length>0);
 if(!nonEmpty.length)return [];

 const sortedSizes=[...sizes].sort((a,b)=>a-b);
 const bodySize=sortedSizes[Math.floor(sortedSizes.length/2)]||12;
 const sortedLefts=[...lefts].sort((a,b)=>a-b);
 const leftMargin=sortedLefts[Math.floor(sortedLefts.length*0.15)]??0;
 const maxLineWidth=Math.max(...nonEmpty.map(l=>l.xEnd-l.xStart),1);

 const lineRuns=(line:VisualLine):EpubTextRun[]=>{
  const runs:EpubTextRun[]=[];
  for(let i=0;i<line.pieces.length;i++){
   const cur=line.pieces[i],prev=line.pieces[i-1];
   if(prev){
    const gap=cur.x-(prev.x+prev.w);
    const prevTxt=runs[runs.length-1]?.text??'';
    if(gap>cur.h*0.18&&!/\s$/.test(prevTxt)&&!/^\s/.test(cur.text))runs.push({text:' ',italic:cur.italic,bold:cur.bold});
   }
   runs.push({text:cur.text,italic:cur.italic,bold:cur.bold});
  }
  return mergeRuns(runs);
 };

 const blocks:EpubBlock[]=[];
 let currentRuns:EpubTextRun[]=[];
 let prevLine:VisualLine|null=null;
 const flush=()=>{
  const merged=mergeRuns(currentRuns);
  if(merged.length){
   merged[0].text=merged[0].text.replace(/^\s+/,'');
   merged[merged.length-1].text=merged[merged.length-1].text.replace(/\s+$/,'');
   const clean=merged.filter(r=>r.text.length>0);
   if(clean.length)blocks.push({kind:'p',runs:clean});
  }
  currentRuns=[];
 };

 for(const line of nonEmpty){
  const isHeading=line.height>=bodySize*1.24&&line.text.length<=160;
  if(isHeading){
   flush();
   const runs=lineRuns(line);
   if(runs.length)blocks.push({kind:line.height>=bodySize*1.55?'h1':'h2',runs});
   prevLine=null;
   continue;
  }
  if(prevLine){
   const dy=prevLine.y-line.y;
   const gapBreak=dy>Math.max(prevLine.height,line.height)*1.55||dy<0;
   const indentBreak=line.xStart-leftMargin>bodySize*0.8&&prevLine.xStart-leftMargin<=bodySize*0.8;
   const prevWidth=prevLine.xEnd-prevLine.xStart;
   const shortPrevBreak=prevWidth<maxLineWidth*0.72&&/[.!?:…»"”]$/.test(prevLine.text);
   if(gapBreak||indentBreak||shortPrevBreak){
    flush();
   }else{
    const last=currentRuns[currentRuns.length-1];
    if(last&&/-\s*$/.test(last.text)&&/^[a-zà-öø-ÿ]/u.test(line.text)){
     last.text=last.text.replace(/-\s*$/,'');
    }else if(last&&!/\s$/.test(last.text)){
     currentRuns.push({text:' '});
    }
   }
  }
  currentRuns.push(...lineRuns(line));
  prevLine=line;
 }
 flush();
 return blocks;
}
