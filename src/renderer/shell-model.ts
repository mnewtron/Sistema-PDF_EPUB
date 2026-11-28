export type Theme = 'light' | 'dark';
export type Preferences = { theme: Theme; panel: boolean; toolbar: boolean; compact: boolean };
export const PREF_KEY = 'marcialreader-shell-v1';
export const defaults: Preferences = {theme:'light',panel:true,toolbar:true,compact:true};
export function readPreferences(raw: string | null): Preferences {
  try {
    const o = JSON.parse(raw ?? '{}');
    return { theme:o?.theme==='dark'?'dark':'light',
      panel:typeof o?.panel==='boolean'?o.panel:true,
      toolbar:typeof o?.toolbar==='boolean'?o.toolbar:true,
      compact:typeof o?.compact==='boolean'?o.compact:true };
  } catch {return {...defaults};}
}
export type Toggle = 'theme' | 'panel' | 'toolbar' | 'compact';
export function toggle(p:Preferences, key:Toggle):Preferences {
  return key==='theme'?{...p,theme:p.theme==='light'?'dark':'light'}:{...p,[key]:!p[key]};
}
import type {EpubReadingState} from '../modules/epub/epub-model';
export type Area = {id:number; title:string;pdf?:PdfState;epub?:{key:string;state:EpubReadingState}};
export type Workspace = { areas:Area[]; active:number; next:number };
export const newWorkspace = (): Workspace => ({areas:[],active:0,next:1});
export const MAX_AREAS = 5;
export function addArea(s:Workspace):Workspace {
  if(s.areas.length>=MAX_AREAS)return s;
  return {...s,areas:[...s.areas,{id:s.next,title:'Área '+s.next}],active:s.next,next:s.next+1};
}
export function selectArea(s:Workspace,id:number):Workspace {
  return id===0||s.areas.some(a=>a.id===id)?{...s,active:id}:s;
}
export function closeArea(s:Workspace,id:number):Workspace {
  if(!s.areas.some(a=>a.id===id))return s;
  const areas=s.areas.filter(a=>a.id!==id);
  return {...s,areas,active:s.active===id?(areas.at(-1)?.id??0):s.active};
}
export function closeOthers(s:Workspace,id:number):Workspace {
  if(!s.areas.some(a=>a.id===id))return s;
  return {...s,areas:s.areas.filter(a=>a.id===id),active:id};
}
export function closeAll(s:Workspace):Workspace { return {...s,areas:[],active:0}; }
export function shortcut(key:string,repeat:boolean,modified:boolean,editable:boolean):Toggle|null {
  if(repeat||modified||editable)return null;
  return key==='F7'?'panel':key==='F8'?'toolbar':null;
}
import {normalizeRotation,type Rotation} from '../modules/pdf/rotation-model.ts';
import {fitMode,layoutMode,type FitMode,type LayoutMode,MAX_CONTINUOUS_PAGES} from '../modules/pdf/view-model.ts';
export type PdfState={key:string;pages:number;page:number;zoom:number;dark:boolean;rotation:Rotation;fit:FitMode;layout:LayoutMode};
export type PdfViewPreference=Pick<PdfState,'fit'|'zoom'>;
export function pdfViewPreference(value:unknown):PdfViewPreference{
 const v=value as Partial<PdfViewPreference>|null;
 return {fit:fitMode(v?.fit)?v.fit:'page',zoom:typeof v?.zoom==='number'&&Number.isFinite(v.zoom)?Math.max(50,Math.min(200,Math.round(v.zoom))):100};
}
export function addPdfArea(s:Workspace,title:string,key:string,pages:number,view?:PdfViewPreference,resumePage=1):Workspace{
 if(s.areas.length>=MAX_AREAS||!Number.isInteger(pages)||pages<1)return s;
 return {...s,areas:[...s.areas,{id:s.next,title,pdf:{key,pages,page:Math.max(1,Math.min(pages,Number.isInteger(resumePage)?resumePage:1)),...pdfViewPreference(view),dark:false,rotation:0,layout:pages<=MAX_CONTINUOUS_PAGES?'continuous':'single'}}],active:s.next,next:s.next+1};
}
export function updatePdfArea(s:Workspace,id:number,patch:Partial<Pick<PdfState,'page'|'zoom'|'dark'|'rotation'|'fit'|'layout'>>):Workspace{
 return {...s,areas:s.areas.map(a=>a.id===id&&a.pdf?{...a,pdf:{...a.pdf,
  page:Number.isFinite(patch.page)?Math.max(1,Math.min(a.pdf.pages,Math.round(patch.page!))):a.pdf.page,
  zoom:Number.isFinite(patch.zoom)?Math.max(50,Math.min(200,Math.round(patch.zoom!))):a.pdf.zoom,
  dark:typeof patch.dark==='boolean'?patch.dark:a.pdf.dark,
  layout:layoutMode(patch.layout)&&(patch.layout!=='continuous'||a.pdf.pages<=MAX_CONTINUOUS_PAGES)?patch.layout:a.pdf.layout,
  fit:fitMode(patch.fit)?patch.fit:Number.isFinite(patch.zoom)?'manual':a.pdf.fit,
  rotation:typeof patch.rotation==='number'&&Number.isFinite(patch.rotation)&&patch.rotation%90===0?normalizeRotation(patch.rotation):a.pdf.rotation}}:a)};
}

export function addEpubArea(s:Workspace,title:string,key:string,state:EpubReadingState):Workspace{
 if(s.areas.length>=MAX_AREAS)return s;
 return {...s,areas:[...s.areas,{id:s.next,title,epub:{key,state}}],active:s.next,next:s.next+1};
}
export function updateEpubArea(s:Workspace,id:number,patch:Partial<EpubReadingState>):Workspace{
 return {...s,areas:s.areas.map(a=>a.id===id&&a.epub?{...a,epub:{key:a.epub.key,state:{...a.epub.state,...patch}}}:a)};
}

// One Escape dismisses only the topmost transient shell surface.
export function escapeAction(key:string,repeat:boolean,modified:boolean,composing:boolean,menu:boolean,search:boolean):'menu'|'search'|null {
 if(key!=='Escape'||repeat||modified||composing)return null;
 return menu?'menu':search?'search':null;
}
