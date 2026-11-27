// MR-012: modelo puro, sem dependências de React ou PDF.js.
export const MAX_TABS=5;
export const MAX_TOTAL_BYTES=150*1024*1024;
export type PdfTab<T>={id:number;name:string;bytes:number;doc:T;page:number;zoom:number;pageCount:number};
export type TabState<T>={tabs:PdfTab<T>[];activeId:number|null};
export function emptyTabs<T>():TabState<T>{return {tabs:[],activeId:null};}
export function activeTab<T>(state:TabState<T>){return state.tabs.find(t=>t.id===state.activeId);}
export function canOpen<T>(state:TabState<T>,bytes=5){return state.tabs.length<MAX_TABS && Number.isSafeInteger(bytes) && bytes>=0 && state.tabs.reduce((n,t)=>n+t.bytes,0)+bytes<=MAX_TOTAL_BYTES;}
export function addTab<T>(state:TabState<T>,tab:Omit<PdfTab<T>,'page'|'zoom'>):TabState<T>{
 if(!canOpen(state,tab.bytes)||state.tabs.some(t=>t.id===tab.id)||!Number.isSafeInteger(tab.pageCount)||tab.pageCount<1)return state;
 return {tabs:[...state.tabs,{...tab,page:1,zoom:100}],activeId:tab.id};
}
export function selectTab<T>(state:TabState<T>,id:number):TabState<T>{return state.tabs.some(t=>t.id===id)?{...state,activeId:id}:state;}
export function closeTab<T>(state:TabState<T>,id:number):TabState<T>{
 const index=state.tabs.findIndex(t=>t.id===id);if(index<0)return state;
 const tabs=state.tabs.filter(t=>t.id!==id);
 return {tabs,activeId:state.activeId===id?(tabs[Math.min(index,tabs.length-1)]?.id??null):state.activeId};
}
export function adjustTab<T>(state:TabState<T>,id:number,change:{pageDelta?:number;zoomDelta?:number}):TabState<T>{
 return {...state,tabs:state.tabs.map(t=>t.id!==id?t:{...t,page:Math.max(1,Math.min(t.pageCount,t.page+(change.pageDelta??0))),zoom:Math.max(50,Math.min(200,t.zoom+(change.zoomDelta??0)))})};
}

// MR-015: operações em lote conservam a identidade e as preferências da aba restante.
export type TabCloseAction='one'|'others'|'all';
export function closeTabs<T>(state:TabState<T>,id:number,action:TabCloseAction):TabState<T>{
 const target=state.tabs.find(t=>t.id===id);
 if(!target)return state;
 if(action==='one')return closeTab(state,id);
 if(action==='others')return {tabs:[target],activeId:target.id};
 if(action==='all')return emptyTabs<T>();
 return state;
}
