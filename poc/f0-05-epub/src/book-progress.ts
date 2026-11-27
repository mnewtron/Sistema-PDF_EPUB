// Paginação de referência estável: não equivale ao número de telas nem à edição impressa.
export const VIRTUAL_PAGE_CHARS = 1024;
export function virtualPage(index:number,total:number,atEnd=false):{page:number,total:number}|null{
  if(!Number.isSafeInteger(total)||total<1||!Number.isSafeInteger(index)||index<0||index>=total)return null;
  return {page:atEnd?total:index+1,total};
}
// Eventos de teclado de um iframe não chegam ao window pai.
function createPanelShortcut(key: 'F7' | 'F8',toggle:()=>void){
  const bound=new WeakSet<EventTarget>();
  const handle=(raw:Event)=>{
    const e=raw as KeyboardEvent;
    if(e.key!==key||e.ctrlKey||e.altKey||e.metaKey||e.shiftKey||e.isComposing)return;
    if(e.cancelable)e.preventDefault();
    e.stopPropagation();
    if(!e.repeat)toggle();
  };
  return {
    bind(target:EventTarget){if(!bound.has(target)){target.addEventListener('keydown',handle,{capture:true});bound.add(target)}},
    unbind(target:EventTarget){if(bound.has(target)){target.removeEventListener('keydown',handle,{capture:true});bound.delete(target)}}
  };
}

export function createToolbarShortcut(toggle:()=>void){return createPanelShortcut('F8',toggle)}
export function createTocShortcut(toggle:()=>void){return createPanelShortcut('F7',toggle)}
