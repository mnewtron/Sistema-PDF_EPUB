import type {Geometry,Point,Rect} from './anchor-model';
export const FREE_TEXT_COLORS={black:'#172136',red:'#b91c1c',yellow:'#9a6700',green:'#166534',blue:'#1d4ed8',pink:'#be185d',purple:'#6d28d9'} as const;
export const TEXT_FONT_SIZES=[8,10,12,14,16,18,20,24,28,32,36,40,48] as const;
export const TEXT_MAX_LENGTH=1000, TEXT_MAX_LINES=20;
export type TextColor=keyof typeof FREE_TEXT_COLORS;
export type TextAnchor={page:number;rects:[Rect];fontSize:number;pageSize:[number,number]};
export function normalizeFreeText(raw:string){
 const text=raw.replace(/\r\n?/g,'\n').normalize('NFC').trim();
 // The PDF.js FreeText exporter uses standard Helvetica/WinAnsi.
 if(!text||text.length>TEXT_MAX_LENGTH||text.split('\n').length>TEXT_MAX_LINES||!/^[\x20-\x7e\xa0-\xff\n\u20ac\u201a\u0192\u201e\u2026\u2020\u2021\u02c6\u2030\u0160\u2039\u0152\u017d\u2018\u2019\u201c\u201d\u2022\u2013\u2014\u02dc\u2122\u0161\u203a\u0153\u017e\u0178]+$/u.test(text))throw Error('Use texto latino (incluindo português), até 1.000 caracteres e 20 linhas.');
 return text;
}
export function validFontSize(value:number){return Number.isInteger(value)&&value>=8&&value<=48;}
export function textAnchor(page:number,point:Point,pageSize:[number,number],fontSize:number,text:string,measure:(line:string,size:number)=>number):TextAnchor{
 const normalized=normalizeFreeText(text),[w,h]=pageSize;
 if(!validFontSize(fontSize)||!Number.isInteger(page)||page<1||!Number.isFinite(w)||!Number.isFinite(h)||w<=0||h<=0||point.some(v=>!Number.isFinite(v)||v<0||v>1))throw Error('Posição ou tamanho inválido.');
 const lines=normalized.split('\n');
 const width=Math.max(fontSize*.5,...lines.map(line=>measure(line,fontSize)))*1.035+2;
 const height=lines.length*fontSize*1.35+2;
 if(!Number.isFinite(width)||width<=0||width>w||height>h)throw Error('Texto não cabe na página. Use quebras de linha ou reduza a fonte.');
 const l=Math.min(point[0],1-width/w),t=Math.min(point[1],1-height/h);
 return {page,rects:[[l,t,Math.min(1,l+width/w),Math.min(1,t+height/h)]],fontSize,pageSize};
}
export function measureText(line:string,size:number){
 const ctx=document.createElement('canvas').getContext('2d');if(!ctx)throw Error('Não foi possível medir o texto.');
 ctx.font=size+'px Arial, Helvetica, sans-serif';return ctx.measureText(line).width;
}
export function textMatrix(g:Geometry):[number,number,number,number,number,number]{
 const [x0,, ,y1]=g.view,p=g.viewport,origin=p.convertToViewportPoint(x0,y1),x=p.convertToViewportPoint(x0+1,y1),y=p.convertToViewportPoint(x0,y1-1);
 return [x[0]-origin[0],x[1]-origin[1],y[0]-origin[0],y[1]-origin[1],origin[0],origin[1]];
}
export function textOrigin(anchor:{rects:Rect[]},g:Geometry):Point{
 const [l,t]=anchor.rects[0],[x0,y0,x1,y1]=g.view;return [l*(x1-x0),t*(y1-y0)];
}
export function freeTextRgb(color:TextColor){const hex=FREE_TEXT_COLORS[color];return [1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));}
