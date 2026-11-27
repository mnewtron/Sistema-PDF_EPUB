import type { Preferences } from '../renderer/shell-model';
import type {EpubReadingState} from '../modules/epub/epub-model';
export type Result<T> = {ok:true;value:T}|{ok:false;error:string};
export interface PreferencesBridge {
  openDocuments(slots:number,mode:'all'|'pdf'|'epub'):Promise<Result<{files:{id:string;name:string;bytes:Uint8Array;format:'pdf'|'epub'}[];errors:string[]}>>;
  openDroppedDocuments(slots:number):ReturnType<PreferencesBridge['openDocuments']>;
  loadEpubState(id:string):Promise<Result<EpubReadingState>>;
  saveEpubState(id:string,state:EpubReadingState):Promise<Result<EpubReadingState>>;
  openPdf(slots:number):Promise<Result<{files:{id:string;name:string;bytes:Uint8Array}[];errors:string[]}>>;
  listNotebook(filter:NotebookFilter):Promise<Result<NotebookData>>;
  exportNotebook(filter:NotebookFilter,format:NotebookFormat):Promise<Result<{canceled:boolean;count:number;name?:string}>>;
  saveAnnotatedCopy(id:string,bytes:Uint8Array):Promise<Result<{canceled:boolean;name?:string}>>;
  printPdf(id:string,job:{paper:'A4'|'Letter';orientation:'portrait'|'landscape';pages:Uint8Array[]}):Promise<Result<{canceled:boolean;pages:number}>>;
  listStudy(id:string):Promise<Result<StoredMark[]>>;
  addStudy(id:string,data:NewMark):Promise<Result<string>>;
  updateStudy(id:string,mark:string,data:StudyEdit):Promise<Result<boolean>>;
  removeStudy(id:string,mark:string):Promise<Result<boolean>>;
  releasePdf(id:string):Promise<Result<boolean>>;
  loadPreferences(legacy: Preferences):Promise<Result<Preferences>>;
  savePreferences(value: Preferences):Promise<Result<Preferences>>;
}
declare global { interface Window { marcialReader: PreferencesBridge; } }
/** Contrato interno futuro: sem paths arbitrários no renderer. */
export type DocumentRef={id:string;title:string;format:'pdf'|'epub'};
/** PDF: página 1-based, retângulos normalizados na página canônica sem zoom/rotação. */
export type PdfAnchor={page:number;rects:[number,number,number,number][];points?:[number,number][];fontSize?:number;pageSize?:[number,number]};
export type StudyAnnotation={documentId:string;type:'highlight'|'underline'|'strikeout'|'freehand'|'arrow'|'rectangle'|'ellipse'|'note'|'freetext';color:'yellow'|'green'|'blue'|'pink'|'purple'|'black'|'red';anchor:PdfAnchor;quote:string;note:string;tag:string};

export type NewMark=Pick<StudyAnnotation,'type'|'color'|'anchor'|'quote'>&Partial<Pick<StudyAnnotation,'note'|'tag'>>;
export type StudyEdit=Pick<StudyAnnotation,'note'|'tag'|'color'>&Partial<Pick<StudyAnnotation,'quote'|'anchor'>>;
export type StoredMark=NewMark&{id:string;page:number;note:string;tag:string};

export type NotebookFilter={documentId:string;color:string;type:string;tag:string;query:string};
export type NotebookFormat='txt'|'md'|'docx'|'pdf';
export type NotebookRow=Omit<StoredMark,'anchor'>&{documentId:string;title:string;lease:string|null};
export type NotebookData={rows:NotebookRow[];documents:{id:string;title:string;lease:string|null}[];tags:string[];total:number};
