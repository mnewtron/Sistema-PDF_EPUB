import type {OfficeSource,OfficeSection} from '../shared/contracts';
const all=(d:Document|Element,n:string)=>Array.from(d.getElementsByTagNameNS('*',n));
const SAFE_DOCTYPE=/<!DOCTYPE\s+(?:html(?:\s+PUBLIC\s+["']-\/\/W3C\/\/DTD\s+(?:XHTML|HTML)[^"']*["'](?:\s+["']https?:\/\/www\.w3\.org\/[^"']*["'])?)?|ncx\s+PUBLIC\s+["']-\/\/NISO\/\/DTD\s+ncx[^"']*["'](?:\s+["']https?:\/\/www\.daisy\.org\/[^"']*["'])?)\s*>/gi;
function parse(s:string|undefined,allowHtmlFallback=false){
 if(!s)throw Error('XML EPUB ausente ou inválido.');
 const cleaned=s.replace(SAFE_DOCTYPE,'');
 if(/<!DOCTYPE|<!ENTITY/i.test(cleaned))throw Error('XML EPUB ausente ou inválido.');
 const d=new DOMParser().parseFromString(cleaned,'application/xml');
 if(!all(d,'parsererror').length)return d;
 if(allowHtmlFallback){
  const h=new DOMParser().parseFromString(cleaned,'text/html');
  if(h?.documentElement)return h;
 }
 throw Error('XML EPUB inválido.');
}
function local(p:string,base=''){
 if(!p||p.includes('\\')||p.includes('?')||p.includes('#')||p.startsWith('/')||/^[a-z][a-z\d+.-]*:/i.test(p))throw Error('Referência EPUB não local.');
 const decoded=decodeURIComponent(p);
 if(decoded.includes('\\')||decoded.includes('\0')||decoded.includes('?')||decoded.includes('#')||decoded.startsWith('/')||/^[a-z][a-z\d+.-]*:/i.test(decoded))throw Error('Referência EPUB inválida.');
 const segments=base.split('/').slice(0,-1);
 for(const part of decoded.split('/')){
  if(part==='..'){if(!segments.length)throw Error('Referência EPUB fora do livro.');segments.pop();}
  else if(part&&part!=='.')segments.push(part);
 }
 return segments.join('/');
}
export function extractEpub(s:OfficeSource):OfficeSection[]{
 const container=parse(s.parts['META-INF/container.xml']);
 const opf=local(all(container,'rootfile')[0]?.getAttribute('full-path')??'');
 const d=parse(s.parts[opf]);
 if(d.documentElement.localName!=='package')throw Error('Pacote EPUB inválido.');
 const manifest=all(d,'manifest')[0],spine=all(d,'spine')[0];
 if(!manifest||!spine)throw Error('Manifesto ou ordem EPUB ausente.');
 const map=new Map<string,Element>();
 for(const item of all(manifest,'item')){
  const id=item.getAttribute('id');if(!id||map.has(id))throw Error('Manifesto EPUB inválido.');
  if((item.getAttribute('properties')??'').split(/\s+/).includes('scripted')||item.getAttribute('media-type')==='application/javascript')throw Error('EPUB com conteúdo ativo bloqueado.');
  map.set(id,item);
 }
 const refs=all(spine,'itemref');if(!refs.length||refs.length>1000)throw Error('EPUB sem capítulos ou acima de 1.000 capítulos.');
 const chapters=refs.map((ref,i)=>{
  const item=map.get(ref.getAttribute('idref')??'');
  if(!item||!['application/xhtml+xml','text/html'].includes(item.getAttribute('media-type')??''))throw Error('Capítulo EPUB não suportado.');
  const name=local(item.getAttribute('href')??'',opf),chapter=parse(s.parts[name],true),body=all(chapter,'body')[0];
  if(!body)throw Error('Capítulo EPUB inválido.');
  const blocked=new Set(['script','iframe','frame','object','embed','form','svg','math','video','audio','source','style','link','meta','canvas','template']);
  const active=new Set(['script','iframe','frame','object','embed','form']);
  // Inspect even nodes we will omit (e.g. SVG or the head). No content is attached to the live DOM.
  for(const el of all(chapter,'*')){
   if(active.has(el.localName.toLowerCase())||Array.from(el.attributes).some(a=>/^on/i.test(a.localName)||/^\s*javascript:/i.test(a.value)))throw Error('EPUB com conteúdo ativo bloqueado.');
  }
  const blocks=new Set(['p','div','section','article','main','h1','h2','h3','h4','h5','h6','li','tr','blockquote','pre','br','hr','table','ul','ol']);
  let steps=0,text='';
  function walk(node:Node){
   if(++steps>200000)throw Error('Capítulo contém elementos demais.');
   if(node.nodeType===Node.TEXT_NODE){text+=(node.textContent??'').replace(/\s+/g,' ');if(text.length>4*1024*1024)throw Error('Capítulo excede limite.');return;}
   if(node.nodeType!==Node.ELEMENT_NODE)return;
   const el=node as Element,tag=el.localName.toLowerCase();
   if(active.has(tag)||Array.from(el.attributes).some(a=>/^on/i.test(a.localName)))throw Error('EPUB com conteúdo ativo bloqueado.');
   if(blocked.has(tag))return;
   if(blocks.has(tag))text+='\n';
   for(const c of Array.from(el.childNodes))walk(c);
   if(blocks.has(tag))text+='\n';
  }
  walk(body);
  const title=(all(chapter,'title')[0]?.textContent??'').trim().slice(0,180)||'Capítulo '+(i+1);
  return {title,lines:text.split('\n').map(x=>x.trim()).filter(Boolean)};
 });
 return chapters;
}
