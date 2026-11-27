import type { Preferences } from '../renderer/shell-model';
import type {EpubReadingState} from '../modules/epub/epub-model';
export type Result<T> = {ok:true;value:T}|{ok:false;error:string};
export interface PreferencesBridge {
  openDocuments(slots:number,mode:'all'|'pdf'|'epub'):Promise<Result<{files:{id:string;name:string;bytes:Uint8Array;format:'pdf'|'epub'}[];errors:string[]}>>;
  loadEpubState(id:string):Promise<Result<EpubReadingState>>;
  saveEpubState(id:string,state:EpubReadingState):Promise<Result<EpubReadingState>>;
  openPdf(slots:number):Promise<Result<{files:{id:string;name:string;bytes:Uint8Array}[];errors:string[]}>>;
  releasePdf(id:string):Promise<Result<boolean>>;
  loadPreferences(legacy: Preferences):Promise<Result<Preferences>>;
  savePreferences(value: Preferences):Promise<Result<Preferences>>;
}
declare global { interface Window { marcialReader: PreferencesBridge; } }
/** Contrato interno futuro: sem paths arbitrários no renderer. */
export type DocumentRef={id:string;title:string;format:'pdf'|'epub'};
/** PDF: página 1-based, retângulos normalizados na página canônica sem zoom/rotação. */
export type PdfAnchor={page:number;rects:[number,number,number,number][]};
export type StudyAnnotation={documentId:string;type:'highlight'|'underline';color:'yellow'|'green'|'blue'|'pink'|'purple';anchor:PdfAnchor;quote:string;note:string;tag:string};
