import type { Preferences } from '../renderer/shell-model';
import type {EpubReadingState} from '../modules/epub/epub-model';
export type Result<T> = {ok:true;value:T}|{ok:false;error:string};
export type PdfViewPreference={fit:'manual'|'width'|'page';zoom:number};
export type LibraryMetadata={title:string;author:string;publisher:string;date:string;language:string;subject:string;cover:string};
export type LibraryCollection={id:string;name:string};
export type LibraryOrganization={collections:LibraryCollection[];favorites:string[];memberships:Record<string,string[]>};
export type LibraryOrganizationChange={type:'create';name:string}|{type:'rename';id:string;name:string}|{type:'delete';id:string}|{type:'favorite';id:string;enabled:boolean}|{type:'membership';id:string;collectionId:string;enabled:boolean};
export type LibraryItem={id:string;title:string;format:'pdf'|'epub';addedAt:string};
export type ReadingEntry={id:string;title:string;format:'pdf'|'epub';updatedAt:string;position:number;total:number};
export type CatalogEntry={id:string;terms:string;progress:ReadingEntry|null};
export type BlankPdfOptions={paper:'A4'|'A5'|'Letter'|'Legal';orientation:'portrait'|'landscape';pages:number};
export type ImageSource={name:string;width:number;height:number;mime:'image/jpeg'|'image/png';bytes:Uint8Array};
export type ImagePdfJob={paper:BlankPdfOptions['paper'];orientation:BlankPdfOptions['orientation'];margin:0|10|20;images:Uint8Array[]};
export interface PreferencesBridge {
  choosePdfImages():Promise<Result<{canceled:boolean;grant:string|null;files:{name:string}[]}>>;
  readPdfImage(grant:string,index:number):Promise<Result<ImageSource>>;
  releasePdfImages(grant:string):Promise<Result<null>>;
  createImagePdf(job:ImagePdfJob):Promise<Result<{canceled:boolean;name?:string;pages?:number;bytes?:number}>>;
  createBlankPdf(options:BlankPdfOptions):Promise<Result<{canceled:boolean;name?:string;pages?:number;bytes?:number}>>;
  recordReading(id:string,position:number,total:number):Promise<Result<ReadingEntry>>;
  listHistory():Promise<Result<ReadingEntry[]>>;
  clearHistory():Promise<Result<boolean>>;
  openHistory(slots:number,id:string):ReturnType<PreferencesBridge['openDocuments']>;
  backupData():Promise<Result<{canceled:boolean;name?:string;bytes?:number}>>;
  catalog():Promise<Result<CatalogEntry[]>>;
  loadPdfView(id:string):Promise<Result<PdfViewPreference>>;
  savePdfView(id:string,value:PdfViewPreference):Promise<Result<PdfViewPreference>>;
  listLibrary():Promise<Result<LibraryItem[]>>;
  addLibrary(id:string,metadata?:LibraryMetadata):Promise<Result<LibraryItem>>;
  libraryOrganization():Promise<Result<LibraryOrganization>>;
  changeLibraryOrganization(change:LibraryOrganizationChange):Promise<Result<LibraryOrganization>>;
  libraryMetadata(ids:string[]):Promise<Result<Record<string,LibraryMetadata>>>;
  removeLibrary(id:string):Promise<Result<boolean>>;
  openLibrary(slots:number,id:string):ReturnType<PreferencesBridge['openDocuments']>;
  openDocuments(slots:number,mode:'all'|'pdf'|'epub'):Promise<Result<{files:{id:string;name:string;bytes:Uint8Array;format:'pdf'|'epub'}[];errors:string[]}>>;
  openDroppedDocuments(slots:number):ReturnType<PreferencesBridge['openDocuments']>;
  listEpubMarks(id:string):Promise<Result<EpubMark[]>>;
  changeEpubMarks(id:string,change:EpubMarkChange):Promise<Result<EpubMark[]>>;
  loadEpubState(id:string):Promise<Result<EpubReadingState>>;
  saveEpubState(id:string,state:EpubReadingState):Promise<Result<EpubReadingState>>;
  openPdf(slots:number):Promise<Result<{files:{id:string;name:string;bytes:Uint8Array}[];errors:string[]}>>;
  listNotebook(filter:NotebookFilter):Promise<Result<NotebookData>>;
  exportNotebook(filter:NotebookFilter,format:NotebookFormat):Promise<Result<{canceled:boolean;count:number;name?:string}>>;
  saveOrganizedCopy(id:string,bytes:Uint8Array):Promise<Result<{canceled:boolean;name?:string}>>;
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
export type NotebookRow=Omit<StoredMark,'anchor'>&{documentId:string;title:string;lease:string|null;format?:'epub'};
export type NotebookData={rows:NotebookRow[];documents:{id:string;title:string;lease:string|null}[];tags:string[];total:number};

export type EpubMarkType='highlight'|'underline'|'strikeout';
export type EpubMarkColor='yellow'|'green'|'blue'|'pink'|'purple';
export type EpubTextAnchor={chapter:number;start:number;end:number};
export type EpubNewMark={type:EpubMarkType;color:EpubMarkColor;anchor:EpubTextAnchor;quote:string;note:string;tag:string};
export type EpubMark=EpubNewMark&{id:string};
export type EpubMarkEdit=Pick<EpubMark,'color'|'note'|'tag'>;
export type EpubMarkChange={type:'add';mark:EpubNewMark}|{type:'edit';id:string;edit:EpubMarkEdit}|{type:'remove';id:string};
