import type {EpubBlock,EpubExportImage,EpubExportSection,EpubTextRun} from '../../shared/contracts';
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
const LIGATURES:Record<string,string>={'\ufb00':'ff','\ufb01':'fi','\ufb02':'fl','\ufb03':'ffi','\ufb04':'ffl','\ufb05':'ft','\ufb06':'st'};
const normalizeText=(s:string)=>s.replace(CONTROL_CHARS,'').replace(/[\ufb00-\ufb06]/g,m=>LIGATURES[m]??m);
const ITALIC_RE=/italic|oblique|slant|cursiv|script|handwrit|calligraph|segoe\s*print|bradley|lucida\s*hand|comic|caveat|dancing|pacifico|satisfy|kalam|amatic|indie\s*flower|patrick\s*hand|allura|alex\s*brush|sacramento|great\s*vibes|kaushan|shadows|apple\s*chancery|monotype\s*corsiva|gabriola|mistral|freestyle|kristen|papyrus|(?:^|[-_,\s])it(?:alic|al|(?=$|[-_,\s0-9]))|(?:^|[-_,])i(?:$|[-_,0-9])/i;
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
  const clean=normalizeText(item.str);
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
 // Compare against the larger font height so superscripts (e.g. "º") stay on the same line.
 const lines:VisualLine[]=[];
 for(const p of pieces){
  let target=lines.find(l=>Math.abs(l.y-p.y)<=Math.max(2.5,Math.max(l.height,p.h)*0.6));
  if(!target){target={y:p.y,xStart:p.x,xEnd:p.x+p.w,height:p.h,pieces:[],text:''};lines.push(target);}
  target.pieces.push(p);
  if(p.x<target.xStart)target.xStart=p.x;
  if(p.x+p.w>target.xEnd)target.xEnd=p.x+p.w;
  if(p.h>target.height){target.height=p.h;target.y=p.y;}
 }
 lines.sort((a,b)=>b.y-a.y);

 const needsSpace=(prev:LinePiece,cur:LinePiece,prevTxt:string)=>{
  if(/\s$/.test(prevTxt)||/^\s/.test(cur.text))return false;
  if(/^[.,;:!?)\]}ºª°%]$/.test(cur.text))return false;
  const gap=cur.x-(prev.x+prev.w);
  const singleChar=prev.text.trim().length===1&&cur.text.trim().length===1;
  const refH=Math.max(prev.h,cur.h);
  return gap>refH*(singleChar?0.48:0.24);
 };

 const sizes:number[]=[];
 const lefts:number[]=[];
 for(const line of lines){
  line.pieces.sort((a,b)=>a.x-b.x);
  let txt='';
  for(let i=0;i<line.pieces.length;i++){
   const cur=line.pieces[i],prev=line.pieces[i-1];
   if(prev&&needsSpace(prev,cur,txt))txt+=' ';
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
    const prevTxt=runs[runs.length-1]?.text??'';
    if(needsSpace(prev,cur,prevTxt))runs.push({text:' ',italic:cur.italic,bold:cur.bold});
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

const CHAPTER_HEAD_RE=/^(?:cap[ií]tulo|chapter|pr[oó]logo|ep[ií]logo|pref[aá]cio|introdu[çc][aã]o|parte\s+[ivxlcdm\d]+|livro\s+[ivxlcdm\d]+|posf[aá]cio|agradecimentos|sobre\s+o\s+autor|sum[aá]rio|ap[êe]ndice|nota\s+d[ao]\s+autor)/i;
const PAGE_NUM_RE=/^(?:[-–—]\s*)?(?:p[aá]g(?:ina)?\.?\s*)?\d{1,5}(?:\s*[-–—])?$/i;

export type ExtractedPdfPage={page:number;blocks:EpubBlock[];images:EpubExportImage[]};

function blockText(b:EpubBlock):string{return b.runs.map(r=>r.text).join('').trim();}

function stripPageNumbers(blocks:EpubBlock[]):EpubBlock[]{
 const out=[...blocks];
 while(out.length>1&&out[0].kind==='p'&&PAGE_NUM_RE.test(blockText(out[0])))out.shift();
 while(out.length>1&&out[out.length-1].kind==='p'&&PAGE_NUM_RE.test(blockText(out[out.length-1])))out.pop();
 return out;
}

function appendPageBlocks(target:EpubBlock[],incoming:EpubBlock[]){
 const cleaned=stripPageNumbers(incoming);
 if(!cleaned.length)return;
 const prev=target[target.length-1],first=cleaned[0];
 if(prev&&prev.kind==='p'&&first.kind==='p'){
  const prevTxt=blockText(prev),firstTxt=blockText(first);
  const continues=prevTxt.length>0&&!/[.!?:…»"”)]$/.test(prevTxt)&&/^[a-zà-öø-ÿ,(;]/u.test(firstTxt);
  if(continues){
   const lastRun=prev.runs[prev.runs.length-1];
   if(lastRun&&/-\s*$/.test(lastRun.text)&&/^[a-zà-öø-ÿ]/u.test(firstTxt)){
    lastRun.text=lastRun.text.replace(/-\s*$/,'');
   }else if(lastRun&&!/\s$/.test(lastRun.text)){
    prev.runs.push({text:' '});
   }
   prev.runs=mergeRuns([...prev.runs,...first.runs]);
   target.push(...cleaned.slice(1));
   return;
  }
 }
 target.push(...cleaned);
}

export function groupPagesIntoChapters(
 pages:ExtractedPdfPage[],
 outlineByPage:ReadonlyMap<number,string>,
 fallbackTitle='Documento'
):EpubExportSection[]{
 if(!pages.length)return [];
 const chapters:{title:string;blocks:EpubBlock[];images:EpubExportImage[];pageCount:number}[]=[];
 const hasOutline=outlineByPage.size>0;

 for(const p of pages){
  const cleaned=stripPageNumbers(p.blocks);
  const first=cleaned[0];
  const firstTxt=first?blockText(first):'';
  const outlineTitle=outlineByPage.get(p.page);
  const heuristicTitle=!hasOutline&&first&&(
   (first.kind==='h1'&&firstTxt.length>=2&&firstTxt.length<=90)||
   (firstTxt.length>=3&&firstTxt.length<=80&&CHAPTER_HEAD_RE.test(firstTxt))
  )?firstTxt:undefined;
  const chapterTitle=(outlineTitle||heuristicTitle)?.slice(0,180);
  const cur=chapters[chapters.length-1];
  const needsSplit=Boolean(chapterTitle)||!cur||(!hasOutline&&cur.pageCount>=80);

  if(needsSplit){
   const title=chapterTitle||(chapters.length===0?fallbackTitle.replace(/\.pdf$/i,'').slice(0,180)||'Início':'Parte '+(chapters.length+1));
   chapters.push({title,blocks:[...cleaned],images:[...p.images],pageCount:1});
  }else{
   appendPageBlocks(cur.blocks,cleaned);
   cur.images.push(...p.images);
   cur.pageCount++;
  }
 }

 return chapters.filter(c=>c.blocks.length||c.images.length).map(c=>({
  title:c.title,
  blocks:c.blocks.length?c.blocks:[{kind:'p',runs:[{text:'[Sem texto extraível neste trecho.]',italic:true}]}],
  ...(c.images.length?{images:c.images}:{})
 }));
}

const VALID_SINGLE_LETTER=/^[aeoàéóAEOÀÉÓ\d]$/;
const HAS_VOWEL=/[aeiouáàâãéêíóôõúüAEIOUÁÀÂÃÉÊÍÓÔÕÚÜ\d]/;
const UNMAPPED_GLYPH_RE=/[\u0000\uFFFD\uE000-\uF8FF]/;

// Checks raw PDF.js text items BEFORE stripping control chars.
// Catches PDFs whose embedded cursive/subset font has unmapped glyphs (NULL, FFFD, PUA,
// or zero-text glyphs with positive visual width).
export function hasUnmappedGlyphs(items:readonly unknown[]):boolean{
 let emptyWidthCount=0,unmappedCount=0;
 for(const raw of items){
  if(!raw||typeof raw!=='object')continue;
  const item=raw as RawPdfItem;
  if(typeof item.str!=='string')continue;
  if(UNMAPPED_GLYPH_RE.test(item.str)){
   unmappedCount++;
   if(unmappedCount>=1)return true;
  }
  const w=typeof item.width==='number'?item.width:0;
  const h=typeof item.height==='number'?item.height:0;
  if(item.str===''&&w>2&&h>4){
   emptyWidthCount++;
   if(emptyWidthCount>=2)return true;
  }
 }
 return false;
}

// Detects PDF pages whose embedded cursive/subset font has a broken ToUnicode CMap
// (producing fragmented 1-2 char consonant stubs like "E ão, C lt q r ma c a a rv re"
// or dropped word-final glyphs like "Prezad Cao ,").
export function isCorruptedText(blocks:readonly EpubBlock[]):boolean{
 const raw=blocks.map(b=>b.runs.map(r=>r.text).join('')).join(' ').trim();
 if(!raw)return false;
 // Space directly before comma/period/question/exclamation (e.g. "Cao ," or "f se .") is a strong CMap-drop signal.
 const orphanPunct=(raw.match(/\s[.,;?!](?:\s|$)/g)??[]).length;
 const tokens=raw.split(/\s+/).map(t=>t.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu,'')).filter(Boolean);
 if(tokens.length<6)return orphanPunct>=2;
 let suspicious=0,totalLen=0;
 for(const t of tokens){
  totalLen+=t.length;
  if(t.length===1&&!VALID_SINGLE_LETTER.test(t))suspicious++;
  else if(t.length===2&&!HAS_VOWEL.test(t))suspicious++;
 }
 const ratio=suspicious/tokens.length;
 const avgLen=totalLen/tokens.length;
 return ratio>=0.14||(avgLen<2.9&&tokens.length>=10)||orphanPunct>=2;
}

export function blocksFromOcrText(text:string,italicBody=false):EpubBlock[]{
 const cleaned=normalizeText(text).replace(/\r\n?/g,'\n').trim();
 if(!cleaned)return [];
 const rawParagraphs=cleaned.split(/\n{2,}/).map(p=>p.trim()).filter(Boolean);
 const blocks:EpubBlock[]=[];
 for(const para of rawParagraphs){
  const lines=para.split('\n').map(l=>l.trim()).filter(Boolean);
  if(!lines.length)continue;
  let joined='';
  for(const line of lines){
   if(!joined){joined=line;continue;}
   if(/-\s*$/.test(joined)&&/^[a-zà-öø-ÿ]/u.test(line))joined=joined.replace(/-\s*$/,'')+line;
   else joined+=' '+line;
  }
  const isChapterHead=lines.length===1&&joined.length<=80&&(CHAPTER_HEAD_RE.test(joined)||/^[A-ZÁÀÂÃÉÊÍÓÔÕÚÇ\s\d]{3,40}$/.test(joined));
  blocks.push({
   kind:isChapterHead?'h2':'p',
   runs:[{text:joined,...(italicBody&&!isChapterHead?{italic:true}:{})}]
  });
 }
 return blocks;
}
