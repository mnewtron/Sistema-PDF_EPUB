// Visual offset relative to each page's own /Rotate; never stored in PDF or study anchors.
export type Rotation=0|90|180|270;
export function normalizeRotation(value:number):Rotation{
 if(!Number.isFinite(value)||value%90!==0)return 0;
 return ((value%360+360)%360) as Rotation;
}
export function rotateView(rotation:Rotation,direction:-1|1):Rotation{
 return normalizeRotation(rotation+direction*90);
}
export function pageRotation(intrinsic:number,offset:Rotation):Rotation{
 return normalizeRotation(normalizeRotation(intrinsic)+offset);
}
