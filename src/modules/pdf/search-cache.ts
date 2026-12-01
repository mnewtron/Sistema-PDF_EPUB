// F10-03: volatile, bounded text-only cache; no storage, IPC or PDF.js page objects.
export type SearchText={text:string;truncated:boolean};
export const SEARCH_CACHE_PAGES=1024,SEARCH_CACHE_CHARS=1_000_000,SEARCH_CACHE_PAGE_CHARS=128_000;
export class SearchTextCache {
 private entries=new Map<number,SearchText>();
 private chars=0;
 private maxPages:number; private maxChars:number; private maxPageChars:number;
 constructor(maxPages=SEARCH_CACHE_PAGES,maxChars=SEARCH_CACHE_CHARS,maxPageChars=SEARCH_CACHE_PAGE_CHARS){this.maxPages=maxPages;this.maxChars=maxChars;this.maxPageChars=maxPageChars;}
 get(page:number):SearchText|undefined{
  const value=this.entries.get(page);
  if(value){this.entries.delete(page);this.entries.set(page,value);}
  return value;
 }
 put(page:number,value:SearchText){
  if(value.text.length>this.maxPageChars||value.text.length>this.maxChars||this.maxPages<1)return;
  const prior=this.entries.get(page);if(prior){this.chars-=prior.text.length;this.entries.delete(page);}
  this.entries.set(page,{text:value.text,truncated:value.truncated});this.chars+=value.text.length;
  while(this.entries.size>this.maxPages||this.chars>this.maxChars){
   const first=this.entries.keys().next().value;if(first===undefined)break;
   this.chars-=this.entries.get(first)!.text.length;this.entries.delete(first);
  }
 }
 snapshot(){return {pages:this.entries.size,chars:this.chars};}
 clear(){this.entries.clear();this.chars=0;}
}
const caches=new WeakMap<object,SearchTextCache>(),disposed=new WeakSet<object>();
export function releaseSearchCache(doc:object){disposed.add(doc);caches.get(doc)?.clear();caches.delete(doc);}
export function searchCacheSnapshot(doc:object){return caches.get(doc)?.snapshot()??{pages:0,chars:0};}
export async function readSearchPage(doc:object,page:number,allowCache:boolean,active:()=>boolean,load:()=>Promise<SearchText>):Promise<{value:SearchText;hit:boolean}|null>{
 if(!active()||disposed.has(doc))return null;
 let cache=allowCache?caches.get(doc):undefined;
 if(allowCache&&!cache){cache=new SearchTextCache();caches.set(doc,cache);}
 const existing=cache?.get(page);if(existing)return {value:existing,hit:true};
 const value=await load();
 if(!active()||disposed.has(doc))return null;
 cache?.put(page,value);return {value,hit:false};
}
