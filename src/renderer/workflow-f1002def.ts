import type {EpubEditorPlan,FormLabJob,OcrBatchCatalog,OcrBatchItem,OcrPdfLanguage} from '../shared/contracts';
import {parsePositions} from '../modules/pdf/advanced-organizer.ts';
import type {AdvancedPage} from '../modules/pdf/advanced-organizer';
export function moveChapter(plan:EpubEditorPlan,index:number,direction:-1|1):EpubEditorPlan{
 const to=index+direction;
 if(!Number.isInteger(index)||![-1,1].includes(direction)||index<0||index>=plan.chapters.length||to<0||to>=plan.chapters.length)return plan;
 const chapters=plan.chapters.slice();[chapters[index],chapters[to]]=[chapters[to],chapters[index]];return {...plan,chapters};
}
export function rotatePositions(plan:AdvancedPage[],positions:string,direction:-1|1):AdvancedPage[]{
 if(![-1,1].includes(direction))throw Error('Rotação inválida.');
 const selected=new Set(parsePositions(positions,plan.length));
 return plan.map((p,i)=>selected.has(i)?{...p,rotation:((p.rotation+direction*90+360)%360) as AdvancedPage['rotation']}:p);
}
export function queueLanguage(queue:OcrBatchItem[],catalog:OcrBatchCatalog[],mode:'default'|'por'|'eng'|'por+eng'):OcrBatchItem[]{
 if(!['default','por','eng','por+eng'].includes(mode))throw Error('Idioma inválido.');
 return queue.map(item=>{const source=catalog.find(c=>c.id===item.id);if(!source)throw Error('Amostra desconhecida.');return {...item,language:mode==='default'?source.language:mode as OcrPdfLanguage};});
}
export function formTotal(q:string,p:string){
 if(!/^[1-9][0-9]{0,2}$/.test(q)||!/^(?:0|[1-9][0-9]{0,3})(?:[.,][0-9]{1,2})?$/.test(p))return '';
 const [a,b='']=p.replace(',','.').split('.'),c=(Number(a)*100+Number(b.padEnd(2,'0')))*Number(q);
 return Math.floor(c/100)+'.'+String(c%100).padStart(2,'0');
}
const fields=['version','name','quantity','price','checked','radio','choice','extra','extraText'] as const;
export function parseFormData(raw:string):FormLabJob{
 if(typeof raw!=='string'||raw.length>2048)throw Error('JSON acima do limite.');
 let x:unknown;try{x=JSON.parse(raw);}catch{throw Error('JSON inválido.');}
 if(!x||typeof x!=='object'||Array.isArray(x)||Object.keys(x).length!==fields.length||!fields.every(k=>Object.hasOwn(x,k)))throw Error('Campos JSON inválidos.');
 const o=x as Record<string,unknown>;
 if(o.version!==1||typeof o.name!=='string'||!o.name.trim()||o.name.length>60||typeof o.extraText!=='string'||o.extraText.length>60||[o.name,o.extraText].some(v=>/[^\x20-\x7e\xa0-\xff]/.test(v))||typeof o.quantity!=='string'||typeof o.price!=='string'||!formTotal(o.quantity,o.price)||typeof o.checked!=='boolean'||typeof o.extra!=='boolean'||!o.extra&&o.extraText!==''||!['A','B'].includes(o.radio as string)||!['Estudo','Consulta','Arquivo'].includes(o.choice as string))throw Error('Valores do formulário inválidos.');
 return {sample:'normal',mode:'inspect',name:o.name,quantity:o.quantity,price:o.price,checked:o.checked,radio:o.radio as FormLabJob['radio'],choice:o.choice as FormLabJob['choice'],extra:o.extra,extraText:o.extraText};
}
export function exportFormData(job:FormLabJob):string{
 if(job.sample!=='normal')throw Error('Amostra não permitida.');
 const {name,quantity,price,checked,radio,choice,extra,extraText}=job;
 const text=JSON.stringify({version:1,name,quantity,price,checked,radio,choice,extra,extraText},null,2);
 parseFormData(text);return text;
}
