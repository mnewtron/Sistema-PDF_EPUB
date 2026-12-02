export type FitMode='manual'|'width'|'page';
export function fitMode(value:unknown):value is FitMode{return value==='manual'||value==='width'||value==='page';}
export function readingScale(mode:FitMode,zoom:number,pageWidth:number,pageHeight:number,width:number,height:number):number{
 const manual=zoom/100;
 if(mode==='manual'||![pageWidth,pageHeight,width].every(n=>Number.isFinite(n)&&n>0)||(mode==='page'&&!(Number.isFinite(height)&&height>0)))return manual;
 return Math.min(5,width/pageWidth,mode==='page'?height/pageHeight:Infinity);
}
export function boundedScale(scale:number,width:number,height:number):number{
 return Math.min(scale,10000/Math.max(width,height),Math.sqrt(20_000_000/(width*height)));
}
export const THUMB_BATCH=20;
export function batchStart(page:number,pages:number):number{
 return Math.floor((Math.max(1,Math.min(pages,Math.floor(page)||1))-1)/THUMB_BATCH)*THUMB_BATCH+1;
}
export function batchPages(start:number,total:number):number[]{
 return Array.from({length:Math.max(0,Math.min(THUMB_BATCH,total-start+1))},(_,i)=>start+i);
}

export type LayoutMode='single'|'continuous'|'spread';
export const MAX_CONTINUOUS_PAGES=10000;
export function layoutMode(v:unknown):v is LayoutMode{return v==='single'||v==='continuous'||v==='spread';}
export function spreadPages(page:number,total:number):number[]{
 const first=2*Math.floor((page-1)/2)+1;return first<total?[first,first+1]:[first];
}
export function nextViewPage(page:number,total:number,layout:LayoutMode,direction:-1|1):number{
 const p=layout==='spread'?spreadPages(page,total)[0]+2*direction:page+direction;
 return Math.max(1,Math.min(total,p));
}
export function rowOffsets(total:number,estimate:number,measured:ReadonlyMap<number,number>):number[]{
 const offsets=[0];for(let i=1;i<=total;i++)offsets.push(offsets[i-1]+(measured.get(i)??estimate));return offsets;
}
export function pageAt(offsets:number[],y:number):number{
 let lo=0,hi=offsets.length-1;while(lo+1<hi){const m=(lo+hi)>>1;if(offsets[m]<=y)lo=m;else hi=m;}return lo+1;
}
export function visiblePages(offsets:number[],top:number,height:number):number[]{
 const total=offsets.length-1,first=Math.max(1,pageAt(offsets,Math.max(0,top))-1),last=Math.min(total,pageAt(offsets,top+height)+1,first+7);
 return Array.from({length:last-first+1},(_,i)=>first+i);
}
