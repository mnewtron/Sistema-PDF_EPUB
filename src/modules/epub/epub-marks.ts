import type {EpubMark,EpubTextAnchor} from '../../shared/contracts';
export const EPUB_COLORS={yellow:'Amarelo',green:'Verde',blue:'Azul',pink:'Rosa',purple:'Roxo'} as const;
export const EPUB_TYPES={highlight:'Marca-texto',underline:'Sublinhado',strikeout:'Tachado'} as const;
type Picked={anchor:EpubTextAnchor;quote:string};
export function validQuote(text:string,anchor:EpubTextAnchor,quote:string){
 return Number.isSafeInteger(anchor.start)&&Number.isSafeInteger(anchor.end)&&anchor.start>=0&&anchor.end<=text.length&&anchor.end>anchor.start&&quote.length<=8000&&quote.trim().length>0&&text.slice(anchor.start,anchor.end)===quote;
}
export function selectionAnchor(root:HTMLElement,chapter:number,selection:Selection|null):Picked|null{
 if(!selection||selection.rangeCount!==1||selection.isCollapsed)return null;
 const range=selection.getRangeAt(0);
 if(!root.contains(range.startContainer)||!root.contains(range.endContainer))return null;
 const prefix=root.ownerDocument.createRange();prefix.selectNodeContents(root);prefix.setEnd(range.startContainer,range.startOffset);
 const start=prefix.toString().length,quote=range.toString(),anchor={chapter,start,end:start+quote.length};
 return validQuote(root.textContent??'',anchor,quote)?{anchor,quote}:null;
}
export function textIndex(root:HTMLElement){
 const walker=root.ownerDocument.createTreeWalker(root,NodeFilter.SHOW_TEXT);
 const nodes:{node:Text;start:number;end:number}[]=[];let offset=0,n:Node|null;
 while((n=walker.nextNode())){const node=n as Text;if(node.length){nodes.push({node,start:offset,end:offset+node.length});offset+=node.length;}}
 const text=root.textContent??'';
 function point(at:number,end:boolean){
  let l=0,r=nodes.length-1;
  while(l<=r){const mid=(l+r)>>1,v=nodes[mid];if(at<v.start||(end&&at===v.start))r=mid-1;
   else if(at>v.end||(!end&&at===v.end))l=mid+1;
   else return {node:v.node,offset:at-v.start};}
  return null;
 }
 return {resolve(anchor:EpubTextAnchor,quote:string){
  if(!validQuote(text,anchor,quote))return null;
  const first=point(anchor.start,false),last=point(anchor.end,true);if(!first||!last)return null;
  const range=root.ownerDocument.createRange();range.setStart(first.node,first.offset);range.setEnd(last.node,last.offset);return range;
 }};
}
export function highlightName(type:keyof typeof EPUB_TYPES,color:keyof typeof EPUB_COLORS){return 'mr-epub-'+type+'-'+color;}
const names=Object.keys(EPUB_TYPES).flatMap(type=>Object.keys(EPUB_COLORS).map(color=>'mr-epub-'+type+'-'+color));
export function clearEpubHighlights(){for(const name of names)CSS.highlights.delete(name);}
export function renderEpubHighlights(root:HTMLElement,chapter:number,marks:EpubMark[]){
 clearEpubHighlights();
 const local=marks.filter(m=>m.anchor.chapter===chapter);if(!local.length)return 0;
 const groups=new Map<string,Range[]>(),index=textIndex(root);let unresolved=0;
 for(const mark of local){const range=index.resolve(mark.anchor,mark.quote);if(!range){unresolved++;continue;}
  const name=highlightName(mark.type,mark.color),group=groups.get(name)??[];group.push(range);groups.set(name,group);}
 for(const [name,ranges] of groups){const highlight=new Highlight(...ranges);highlight.priority=name.includes('-highlight-')?0:1;CSS.highlights.set(name,highlight);}
 return unresolved;
}
