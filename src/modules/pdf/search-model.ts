export type TextItem={str?:string;hasEOL?:boolean};
export type Match={start:number;end:number};
export type SearchOptions={caseSensitive:boolean;wholeWord:boolean;ignoreAccents:boolean};
export const DEFAULT_SEARCH:SearchOptions={caseSensitive:false,wholeWord:false,ignoreAccents:false};
export type SearchTarget={key:string;page:number;index:number;seq:number};
export type SearchHighlight={query:string;options:SearchOptions;keys:string[];target?:SearchTarget};
const WORD='[\\p{L}\\p{N}\\p{M}_]';
const strip=(s:string)=>s.normalize('NFD').replace(/\p{M}/gu,'');
export function queryPattern(query:string,options=DEFAULT_SEARCH):RegExp|null {
 let q=query.trim();if(!q||q.length>120)return null;
 if(options.ignoreAccents)q=strip(q);
 if(!q)return null;
 const literal=q.split(/\s+/u).map(s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('\\s+');
 return new RegExp(options.wholeWord?'(?<!'+WORD+')'+literal+'(?!'+WORD+')':literal,options.caseSensitive?'gu':'giu');
}
export type Segment={index:number;start:number;end:number};
export function pageIndex(items:TextItem[]):{text:string;segments:Segment[];truncated:boolean}{
 let text='',index=0,truncated=false;const segments:Segment[]=[];
 for(const item of items){
  if(typeof item.str!=='string')continue;
  if(text.length>=MAX_PAGE_TEXT){truncated=true;break;}
  const start=text.length,value=item.str.slice(0,MAX_PAGE_TEXT-start);
  if(value.length)segments.push({index,start,end:start+value.length});
  text+=value;index++;
  if(value.length<item.str.length){truncated=true;break;}
  if(text.length<MAX_PAGE_TEXT)text+=item.hasEOL?'\n':' ';
 }
 return {text,segments,truncated};
}
export function pageText(items:TextItem[]):string{return pageIndex(items).text;}
export function matches(text:string,query:string,limit=MAX_PAGE_MATCHES,options=DEFAULT_SEARCH):Match[]{
 const pattern=queryPattern(query,options);if(!pattern||limit<=0)return [];
 // Map normalized UTF-16 indices back to the original PDF text (including combining marks).
 let normalized=text;const starts:number[]=[],ends:number[]=[];
 if(options.ignoreAccents){
  const parts:string[]=[];let pos=0;
  for(const cp of text){
   const next=pos+cp.length,value=strip(cp);
   if(!value&&ends.length)ends[ends.length-1]=next;
   parts.push(value);for(let j=0;j<value.length;j++){starts.push(pos);ends.push(next);}pos=next;
  }
  normalized=parts.join('');
 }
 const ranges:Match[]=[];
 for(const m of normalized.matchAll(pattern)){
  const start=m.index,end=start+m[0].length;
  ranges.push(options.ignoreAccents?{start:starts[start],end:ends[end-1]}:{start,end});if(ranges.length>=limit)break;
 }
 return ranges;
}
export function snippet(text:string,range:Match){return (range.start>45?'…':'')+text.slice(Math.max(0,range.start-45),Math.min(text.length,range.end+65)).replace(/\s+/g,' ').trim()+(range.end+65<text.length?'…':'');}
export type SearchHit={id:number;key:string;title:string;page:number;count:number;snippet:string};
export function occurrenceAt(hits:SearchHit[],position:number){
 if(position<0)return null;
 for(let row=0;row<hits.length;row++){const hit=hits[row];if(position<hit.count)return {hit,row,index:position};position-=hit.count;}
 return null;
}
export const MAX_SEARCH_PAGES=2000,MAX_HITS=500,MAX_PAGE_MATCHES=1000,MAX_PAGE_TEXT=1_000_000;
