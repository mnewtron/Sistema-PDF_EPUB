// Canonical top-left, unrotated PDF coordinates. Zoom and viewport rotation
// are presentation properties, never stored in the annotation.
export type Rect=[number,number,number,number];
export type Bounds={left:number;top:number;right:number;bottom:number};
type Viewport={width:number;height:number;convertToPdfPoint:(x:number,y:number)=>number[];convertToViewportPoint:(x:number,y:number)=>number[]};
export type Geometry={viewport:Viewport;view:number[]};
const clamp=(n:number)=>Math.min(1,Math.max(0,n));
const valid=(v:number[])=>v.every(Number.isFinite);
function box(points:number[][]):Rect{
 const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
 return [Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)];
}
function corners(r:Rect):[number,number][]{return [[r[0],r[1]],[r[0],r[3]],[r[2],r[1]],[r[2],r[3]]];}
function pageView(view:number[]){return view.length===4&&valid(view)&&view[2]>view[0]&&view[3]>view[1];}
export function canonicalRects(rects:Bounds[],paper:Bounds,g:Geometry):Rect[]{
 const {view:v,viewport:p}=g, w=paper.right-paper.left,h=paper.bottom-paper.top;
 if(!pageView(v)||!valid([w,h,p.width,p.height])||w<=0||h<=0||p.width<=0||p.height<=0)return [];
 const out:Rect[]=[];
 for(const r of rects){
  const clipped:Rect=[Math.max(r.left,paper.left),Math.max(r.top,paper.top),Math.min(r.right,paper.right),Math.min(r.bottom,paper.bottom)];
  if(!valid(clipped)||clipped[2]-clipped[0]<.5||clipped[3]-clipped[1]<.5)continue;
  const normalized=box(corners(clipped).map(([x,y])=>{
   const [px,py]=p.convertToPdfPoint((x-paper.left)*p.width/w,(y-paper.top)*p.height/h);
   return [clamp((px-v[0])/(v[2]-v[0])),clamp((v[3]-py)/(v[3]-v[1]))];
  }));
  if(!valid(normalized)||normalized[2]<=normalized[0]||normalized[3]<=normalized[1])continue;
  if(!out.some(a=>a.every((n,i)=>Math.abs(n-normalized[i])<.00001)))out.push(normalized);
 }
 return out;
}
export function displayRect(r:Rect,g:Geometry):Rect|null{
 const {view:v,viewport:p}=g;
 if(!pageView(v)||!valid(r)||!Number.isFinite(p.width)||!Number.isFinite(p.height)||p.width<=0||p.height<=0||r.some(n=>n<0||n>1)||r[0]>=r[2]||r[1]>=r[3])return null;
 const result=box(corners(r).map(([x,y])=>{
  const [vx,vy]=p.convertToViewportPoint(v[0]+x*(v[2]-v[0]),v[3]-y*(v[3]-v[1]));
  return [clamp(vx/p.width),clamp(vy/p.height)];
 }));
 return valid(result)&&result[2]>result[0]&&result[3]>result[1]?result:null;
}
export type Point=[number,number];
export function canonicalPoint(x:number,y:number,paper:Bounds,g:Geometry):Point|null{
 const {view:v,viewport:p}=g,w=paper.right-paper.left,h=paper.bottom-paper.top;
 if(!pageView(v)||!valid([x,y,w,h,p.width,p.height])||Math.min(w,h,p.width,p.height)<=0)return null;
 const [px,py]=p.convertToPdfPoint(clamp((x-paper.left)/w)*p.width,clamp((y-paper.top)/h)*p.height);
 return valid([px,py])?[clamp((px-v[0])/(v[2]-v[0])),clamp((v[3]-py)/(v[3]-v[1]))]:null;
}
export function displayPoint(point:Point,g:Geometry):Point{
 const {view:v,viewport:p}=g;
 const [x,y]=p.convertToViewportPoint(v[0]+point[0]*(v[2]-v[0]),v[3]-point[1]*(v[3]-v[1]));
 return [clamp(x/p.width),clamp(y/p.height)];
}
export function drawingBounds(points:Point[],padding=.002):Rect{
 const [l,t,r,b]=box(points);
 return [clamp(l-padding),clamp(t-padding),clamp(r+padding),clamp(b+padding)];
}
