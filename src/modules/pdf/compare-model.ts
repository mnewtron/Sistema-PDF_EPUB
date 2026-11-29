export const MAX_COMPARE=100;
export type Diff={page:number;state:'equal'|'changed'|'added'|'removed';textChanged:boolean;visualChanged:boolean;geometryChanged:boolean;pixels:number;before:string;after:string;noText:boolean};
export const norm=(s:string)=>s.normalize('NFC').replace(/\s+/gu,' ').trim();
export function excerpt(a:string,b:string,limit=220):[string,string]{
 if(a===b)return ['',''];
 let start=0;while(start<Math.min(a.length,b.length)&&a[start]===b[start])start++;
 let end=0;while(end<Math.min(a.length,b.length)-start&&a[a.length-1-end]===b[b.length-1-end])end++;
 const cut=(s:string)=>{const from=Math.max(0,start-35),to=Math.min(s.length,Math.max(start+35,s.length-end+35));const v=s.slice(from,Math.min(to,from+limit));return (from?'…':'')+v+(from+v.length<s.length&&from+v.length<to?'…':'');};
 return [cut(a),cut(b)];
}
export function range(from:number,to:number,pages:number){
 if(!Number.isSafeInteger(from)||!Number.isSafeInteger(to)||from<1||to<from||to>pages||to-from+1>MAX_COMPARE)throw Error('Selecione intervalo válido de até 100 páginas.');
 return Array.from({length:to-from+1},(_,i)=>i+from);
}
export function pixelDiff(a:Uint8ClampedArray,b:Uint8ClampedArray){
 if(a.length!==b.length||a.length%4!==0)throw Error('Imagens incompatíveis.');
 let count=0;for(let i=0;i<a.length;i+=4)if(Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]))>16)count++;
 return count;
}
export function summarize(page:number,a:string|null,b:string|null,pixels:number,geometryChanged:boolean):Diff{
 const l=norm(a??''),r=norm(b??''),textChanged=l!==r,visualChanged=pixels>0||geometryChanged;
 const [before,after]=excerpt(l,r);
 return {page,state:a===null?'added':b===null?'removed':textChanged||visualChanged?'changed':'equal',textChanged,visualChanged,geometryChanged,pixels,before,after,noText:!l||!r};
}
export const labels={equal:'Sem diferença detectada',changed:'Modificada',added:'Adicionada',removed:'Removida'} as const;
export function report(a:string,b:string,rows:Diff[],from:number,to:number){
 return ['MarcialReader — Comparação PDF','A (anterior): '+a,'B (revisado): '+b,'Intervalo: '+from+'–'+to,'Páginas por posição; não alinha inserções intermediárias. Comparação visual raster em resolução reduzida; sem OCR; não é prova de igualdade binária.','',...rows.flatMap(r=>['Página '+r.page+' — '+labels[r.state], 'Texto: '+(r.textChanged?'divergente':'sem diferença detectada')+' | Visual: '+(r.visualChanged?'divergente':'sem diferença detectada')+' | Geometria: '+(r.geometryChanged?'divergente':'sem diferença detectada')+' | Pixels acima do limiar: '+r.pixels,...(r.noText?['Ao menos uma versão não possui texto extraível nesta página.']:[]),...(r.textChanged?['A: '+(r.before||'(vazio)'),'B: '+(r.after||'(vazio)')]:[]),''])].join('\n');
}
