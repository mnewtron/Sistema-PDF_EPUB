export type History<T>={past:T[];current:T;future:T[]};
export const startHistory=<T>(current:T):History<T>=>({past:[],current,future:[]});
export function record<T>(h:History<T>,next:T):History<T>{
 if(JSON.stringify(h.current)===JSON.stringify(next))return h;
 return {past:[...h.past,h.current].slice(-30),current:next,future:[]};
}
export function undo<T>(h:History<T>):History<T>{
 if(!h.past.length)return h;
 return {past:h.past.slice(0,-1),current:h.past[h.past.length-1],future:[h.current,...h.future]};
}
export function redo<T>(h:History<T>):History<T>{
 if(!h.future.length)return h;
 return {past:[...h.past,h.current].slice(-30),current:h.future[0],future:h.future.slice(1)};
}
