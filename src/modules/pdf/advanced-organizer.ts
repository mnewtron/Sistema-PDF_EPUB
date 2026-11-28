import {ORGANIZER_MAX_PAGES,type PagePlan} from './organizer-model.ts';
export type AdvancedPage=PagePlan&{source?:number};
export type PageGroup={source:number;includePages:number[];pageIndices:number[]};
export const sourceOf=(p:AdvancedPage)=>p.source??0;
export function validateAdvanced(plan:AdvancedPage[],counts:number[]){
 if(!Array.isArray(counts)||counts.length<1||counts.length>5||counts.some(n=>!Number.isSafeInteger(n)||n<1))throw Error('Origem inválida ou acima de 500 páginas.');
 if(!Array.isArray(plan)||plan.length<1||plan.length>ORGANIZER_MAX_PAGES||plan.some(p=>!p||!Number.isInteger(sourceOf(p))||sourceOf(p)<0||sourceOf(p)>=counts.length||!Number.isInteger(p.page)||p.page<1||p.page>counts[sourceOf(p)]||counts[sourceOf(p)]>ORGANIZER_MAX_PAGES||![0,90,180,270].includes(p.rotation)))throw Error('Plano inválido: exige 1 a 500 páginas válidas.');
}
export function duplicatePage(plan:AdvancedPage[],index:number){
 if(!plan[index]||plan.length>=ORGANIZER_MAX_PAGES)return plan;
 return [...plan.slice(0,index+1),{...plan[index]},...plan.slice(index+1)];
}
export function removePage(plan:AdvancedPage[],index:number){
 if(!plan[index]||plan.length===1)return plan;
 return plan.filter((_,i)=>i!==index);
}
// 1-based positions, ordered, unique, no permissive numeric coercion.
export function parsePositions(input:string,total:number):number[]{
 if(typeof input!=='string'||input.length>4000||!Number.isSafeInteger(total)||total<1||total>500||!input.trim())throw Error('Informe posições, ex.: 1,3-5.');
 const out:number[]=[],seen=new Set<number>();
 for(const token of input.split(',')){
  const m=/^\s*([1-9]\d{0,2})(?:\s*-\s*([1-9]\d{0,2}))?\s*$/.exec(token);
  if(!m)throw Error('Intervalo inválido. Ex.: 1,3-5.');
  const a=Number(m[1]),b=Number(m[2]??m[1]);if(a>b||b>total)throw Error('Posição fora do documento.');
  for(let i=a;i<=b;i++){if(seen.has(i))throw Error('Posições repetidas.');seen.add(i);out.push(i-1);}
 }
 return out;
}
export function insertPages(plan:AdvancedPage[],source:number,count:number,positions:string,after:number){
 if(!Number.isInteger(after)||after<0||after>plan.length||!Number.isInteger(source)||source<1||source>4)throw Error('Posição ou origem inválida.');
 const inserted=parsePositions(positions,count).map(page=>({source,page:page+1,rotation:0 as const}));
 if(plan.length+inserted.length>ORGANIZER_MAX_PAGES)throw Error('Limite de 500 páginas de saída.');
 return [...plan.slice(0,after),...inserted,...plan.slice(after)];
}
export function splitPlan(plan:AdvancedPage[],after:number){
 if(!Number.isSafeInteger(after)||after<1||after>=plan.length)throw Error('Divida após uma posição entre 1 e '+(plan.length-1)+'.');
 return [plan.slice(0,after),plan.slice(after)] as const;
}
// PDF.js filters by ascending source index. Partition repetitions into independent
// groups, then assign dense destination slots (including arbitrary reordering).
export function pageGroups(plan:AdvancedPage[],counts:number[]):PageGroup[]{
 validateAdvanced(plan,counts);
 const groups=new Map<string,{source:number;entries:{page:number;dest:number}[]}>(),copies=new Map<string,number>();
 plan.forEach((p,dest)=>{const source=sourceOf(p),key=source+':'+p.page,level=copies.get(key)??0;copies.set(key,level+1);const gkey=source+':'+level;
  if(!groups.has(gkey))groups.set(gkey,{source,entries:[]});
  groups.get(gkey)!.entries.push({page:p.page-1,dest});
 });
 return [...groups.values()].map(g=>{g.entries.sort((a,b)=>a.page-b.page);return {source:g.source,includePages:g.entries.map(x=>x.page),pageIndices:g.entries.map(x=>x.dest)};});
}
export function advancedChanged(plan:AdvancedPage[],count:number){return plan.length!==count||plan.some((p,i)=>sourceOf(p)!==0||p.page!==i+1||p.rotation!==0);}
