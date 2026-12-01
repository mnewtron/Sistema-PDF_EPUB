import type {CatalogEntry,LibraryItem,ReadingEntry} from '../shared/contracts';
export type DocumentFormat='all'|'pdf'|'epub';
export type LibraryPosition='all'|'recorded'|'unrecorded';
export type LibraryOrder='original'|'name-asc'|'name-desc'|'added'|'recent';
export type LibraryFilter={query:string;format:DocumentFormat;position:LibraryPosition;order:LibraryOrder};
export const DEFAULT_LIBRARY_FILTER:LibraryFilter={query:'',format:'all',position:'all',order:'original'};
export function normalizeText(value:string){return value.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();}
export function matchesText(value:string,query:string){
 const haystack=normalizeText(value);
 return normalizeText(query.trim()).split(/\s+/).filter(Boolean).every(term=>haystack.includes(term));
}
const compareName=(a:LibraryItem,b:LibraryItem)=>a.title.localeCompare(b.title,'pt-BR',{sensitivity:'base',numeric:true})||a.id.localeCompare(b.id);
const time=(v:string|undefined)=>{const n=v?Date.parse(v):NaN;return Number.isFinite(n)?n:0;};
export function selectLibrary(items:readonly LibraryItem[],catalog:Readonly<Record<string,CatalogEntry>>,filter:LibraryFilter){
 const result=items.filter(item=>{
  const entry=Object.hasOwn(catalog,item.id)?catalog[item.id]:undefined;
  return (filter.format==='all'||item.format===filter.format)&&
   (filter.position==='all'||(filter.position==='recorded'?!!entry?.progress:!entry?.progress))&&
   matchesText([item.title,item.format,entry?.terms??''].join(' '),filter.query);
 });
 if(filter.order==='name-asc')result.sort(compareName);
 if(filter.order==='name-desc')result.sort((a,b)=>compareName(b,a));
 if(filter.order==='added')result.sort((a,b)=>time(b.addedAt)-time(a.addedAt)||compareName(a,b));
 if(filter.order==='recent')result.sort((a,b)=>time(catalog[b.id]?.progress?.updatedAt)-time(catalog[a.id]?.progress?.updatedAt)||compareName(a,b));
 return result;
}
export function selectHistory(rows:readonly ReadingEntry[],query:string,format:DocumentFormat){
 return rows.filter(row=>(format==='all'||row.format===format)&&matchesText(row.title+' '+row.format,query));
}
