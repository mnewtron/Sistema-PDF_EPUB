// F8-05: memory-only, bounded lexical index. No IPC, disk, storage, or network.
export const INDEX_LIMITS=Object.freeze({documents:5,sections:40,sectionChars:6000,documentChars:60000,chunkChars:1000,results:20,timeMs:20000});
export type IndexSource={id:string;title:string;format:'pdf'|'epub';sections:number;eligible:boolean;live:()=>boolean;read:(section:number,signal:AbortSignal)=>Promise<{text:string;truncated:boolean}>};
export type EvidenceAnswer={method:'extractive';status:'supported'|'insufficient';quotes:IndexHit[];partial:boolean;documents:number};
export const EVIDENCE_LIMIT=3;
export type IndexHit={id:string;title:string;reference:string;text:string;matchedTerms:number};
type Chunk={reference:string;text:string;terms:Set<string>};
type Entry={source:IndexSource;chunks:Chunk[];sections:number;chars:number;partial:boolean};
export type IndexInfo={id:string;title:string;sections:number;chars:number;partial:boolean;chunks:number};
const stop=new Set('a o as os e de do da dos das em no na nos nas um uma para por com que qual quais como se é são'.split(' '));
function terms(text:string){return [...new Set((text.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().match(/[\p{L}\p{N}]+/gu)||[]).filter(x=>!stop.has(x)&&x.length<=80))];}
function info(e:Entry):IndexInfo{return {id:e.source.id,title:e.source.title,sections:e.sections,chars:e.chars,partial:e.partial,chunks:e.chunks.length};}
export class LocalDocumentIndex{
 private entries=new Map<string,Entry>();
 private pending:AbortController|null=null;
 list(){for(const [id,e] of this.entries)if(!e.source.live())this.entries.delete(id);return [...this.entries.values()].map(info);}
 clear(){this.pending?.abort();this.entries.clear();}
 cancel(){this.pending?.abort();}
 remove(id:string){this.pending?.abort();return this.entries.delete(id);}
 async add(source:IndexSource,consent:boolean){
  if(consent!==true||!source.eligible||!source.live()||!Number.isInteger(source.sections)||source.sections<1)throw Error('Documento não autorizado, protegido ou fechado.');
  if(this.pending)throw Error('Indexação em andamento.');
  this.list();
  if(this.entries.has(source.id))throw Error('Remova o índice anterior antes de indexar novamente.');
  if(this.list().length>=INDEX_LIMITS.documents)throw Error('Limite de documentos.');
  const controller=new AbortController();this.pending=controller;
  const signal=controller.signal,timer=setTimeout(()=>controller.abort(),INDEX_LIMITS.timeMs);
  const chunks:Chunk[]=[];let chars=0,sections=0,partial=source.sections>INDEX_LIMITS.sections;
  const check=()=>{if(signal.aborted||!source.live())throw Error('Indexação cancelada; nenhum índice publicado.');};
  try{
   for(let n=1;n<=Math.min(source.sections,INDEX_LIMITS.sections);n++){
    check();
    if(chars>=INDEX_LIMITS.documentChars){partial=true;break;}
    // Abort the wait even if a PDF worker has not yet finished a request.
    const part=await new Promise<{text:string;truncated:boolean}>((resolve,reject)=>{
     const abort=()=>reject(Error('Indexação cancelada; nenhum índice publicado.'));
     signal.addEventListener('abort',abort,{once:true});
     Promise.resolve().then(()=>source.read(n,signal)).then(resolve,reject).finally(()=>signal.removeEventListener('abort',abort));
    });
    check();sections++;
    const available=Math.min(INDEX_LIMITS.sectionChars,INDEX_LIMITS.documentChars-chars);
    const text=part.text.slice(0,available).replace(/\s+/g,' ').trim();
    partial ||= part.truncated||part.text.length>available;
    chars+=text.length;
    for(let pos=0;pos<text.length;){
     let end=Math.min(text.length,pos+INDEX_LIMITS.chunkChars);
     if(end<text.length){const space=text.lastIndexOf(' ',end);if(space>pos+500)end=space;}
     const chunk=text.slice(pos,end).trim();
     if(chunk)chunks.push({reference:(source.format==='pdf'?'Página ':'Seção EPUB ')+n,text:chunk,terms:new Set(terms(chunk))});
     pos=end;
    }
   }
   check();if(!chunks.length)throw Error('Nenhum texto extraível no limite selecionado.');
   const entry={source,chunks,chars,sections,partial};this.entries.set(source.id,entry);return info(entry);
  }finally{clearTimeout(timer);if(this.pending===controller)this.pending=null;}
 }
 // Only verbatim citations from the authorized in-memory index. No model,
 // instructions, generated statements, commands or execution of document text.
 answer(query:string,scope:string[],consent:boolean):EvidenceAnswer{
  if(consent!==true)throw Error('Autorize a consulta fundamentada.');
  const hits=this.search(query,scope),q=terms(query);
  const quotes:IndexHit[]=[],seen=new Set<string>();
  for(const h of hits){
   if(h.matchedTerms!==q.length)continue;
   const key=JSON.stringify([h.id,h.reference,h.text]);if(seen.has(key))continue;
   seen.add(key);quotes.push(h);if(quotes.length===EVIDENCE_LIMIT)break;
  }
  return {method:'extractive',status:quotes.length?'supported':'insufficient',quotes,partial:scope.some(id=>this.entries.get(id)!.partial),documents:scope.length};
 }
 search(query:string,scope:string[]):IndexHit[]{
  this.list();
  if(typeof query!=='string'||query.length>160||/[\p{C}]/u.test(query)||!Array.isArray(scope)||!scope.length||new Set(scope).size!==scope.length||scope.some(id=>!this.entries.has(id)))throw Error('Selecione documentos indexados e uma consulta válida.');
  const q=terms(query);if(!q.length||q.length>16)throw Error('Informe de 1 a 16 termos úteis.');
  const hits:IndexHit[]=[];
  for(const id of scope){const entry=this.entries.get(id)!;for(const chunk of entry.chunks){const matchedTerms=q.filter(t=>chunk.terms.has(t)).length;if(matchedTerms)hits.push({id,title:entry.source.title,reference:chunk.reference,text:chunk.text,matchedTerms});}}
  return hits.sort((a,b)=>b.matchedTerms-a.matchedTerms).slice(0,INDEX_LIMITS.results);
 }
}
