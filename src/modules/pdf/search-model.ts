export type TextItem={str?:string;hasEOL?:boolean};
export type Match={start:number;end:number};
export function queryPattern(query:string):RegExp|null {
 const q=query.trim();if(!q||q.length>120)return null;
 return new RegExp(q.split(/\s+/u).map(s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('\\s+'),'giu');
}
export function pageText(items:TextItem[]):string {
 let value='';
 for(const item of items){if(typeof item.str!=='string')continue;value+=item.str+(item.hasEOL?'\n':' ');if(value.length>=1_000_000)return value.slice(0,1_000_000);}
 return value;
}
export function matches(text:string,query:string,limit=1000):Match[]{
 const pattern=queryPattern(query);if(!pattern)return [];
 const ranges:Match[]=[];for(const m of text.matchAll(pattern)){ranges.push({start:m.index,end:m.index+m[0].length});if(ranges.length>=limit)break;}return ranges;
}
export function snippet(text:string,range:Match){return (range.start>45?'…':'')+text.slice(Math.max(0,range.start-45),Math.min(text.length,range.end+65)).replace(/\s+/g,' ').trim()+(range.end+65<text.length?'…':'');}
export type SearchHit={id:number;title:string;page:number;count:number;snippet:string};
export const MAX_SEARCH_PAGES=2000,MAX_HITS=500;
