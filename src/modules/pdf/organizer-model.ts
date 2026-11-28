export type Rotation=0|90|180|270;
export type PagePlan={page:number;rotation:Rotation};
export const ORGANIZER_MAX_PAGES=500;
export const ORGANIZER_MAX_BYTES=100*1024*1024;
export function initialPlan(count:number):PagePlan[]{
 if(!Number.isSafeInteger(count)||count<1||count>ORGANIZER_MAX_PAGES)throw Error('Organizador: 1 a 500 páginas.');
 return Array.from({length:count},(_,i)=>({page:i+1,rotation:0}));
}
export function validatePlan(plan:PagePlan[],count:number){
 initialPlan(count);
 if(!Array.isArray(plan)||plan.length!==count||new Set(plan.map(x=>x.page)).size!==count||plan.some(x=>!Number.isSafeInteger(x.page)||x.page<1||x.page>count||![0,90,180,270].includes(x.rotation)))throw Error('A ordem de páginas é inválida.');
}
export function movePage<T extends PagePlan>(plan:T[],from:number,to:number):T[]{
 if(!Number.isInteger(from)||!Number.isInteger(to)||from<0||to<0||from>=plan.length||to>=plan.length||from===to)return plan;
 const next=plan.slice();const [item]=next.splice(from,1);next.splice(to,0,item);return next;
}
export function turnPage<T extends PagePlan>(plan:T[],index:number,direction:-1|1):T[]{
 if(!plan[index]||![-1,1].includes(direction))return plan;
 return plan.map((p,i)=>i===index?{...p,rotation:((p.rotation+direction*90+360)%360) as Rotation}:p);
}
export type Orientation='portrait'|'landscape'|'square';
// Width and height include the PDF's intrinsic rotation, not the additional plan rotation.
export function pageOrientation(width:number,height:number,rotation:Rotation):Orientation|null{
 if(!Number.isFinite(width)||!Number.isFinite(height)||width<=0||height<=0||![0,90,180,270].includes(rotation))return null;
 if(Math.abs(width-height)<=1e-6*Math.max(width,height))return 'square';
 return ((width>height)!==(rotation%180===90))?'landscape':'portrait';
}
export function orientPage<T extends PagePlan>(plan:T[],index:number,width:number,height:number,target:'portrait'|'landscape'):T[]{
 const p=plan[index];if(!p||!['portrait','landscape'].includes(target))return plan;
 const current=pageOrientation(width,height,p.rotation);
 // Idempotent, no distortion and no arbitrary rotation for square pages.
 return current&&current!=='square'&&current!==target?turnPage(plan,index,p.rotation%180===90?-1:1):plan;
}
export function extractionPlan(plan:PagePlan[],count:number){
 validatePlan(plan,count);
 const pageIndices=Array(count).fill(-1) as number[];
 plan.forEach((p,i)=>pageIndices[p.page-1]=i);
 return {document:null,pageIndices,mrRotationOffsets:plan.map(p=>p.rotation)};
}
export function changedPlan(plan:PagePlan[]){return plan.some((p,i)=>p.page!==i+1||p.rotation!==0);}
