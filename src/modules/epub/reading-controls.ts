// Controles locais de leitura; sem dependências adicionais.
export const FONT_MIN=8, FONT_MAX=52, FONT_DEFAULT=12;
export const FONT_SIZES=Array.from({length:23},(_,i)=>FONT_MIN+i*2);
export const FONTS={
  original:'',
  georgia:'Georgia, serif',
  times:'"Times New Roman", serif',
  cambria:'Cambria, serif',
  garamond:'Garamond, "Times New Roman", serif',
  palatino:'"Palatino Linotype", Palatino, serif',
  arial:'Arial, sans-serif',
  calibri:'Calibri, Arial, sans-serif',
  segoe:'"Segoe UI", sans-serif',
  verdana:'Verdana, sans-serif',
  tahoma:'Tahoma, sans-serif',
  trebuchet:'"Trebuchet MS", sans-serif',
  courier:'"Courier New", monospace',
  consolas:'Consolas, monospace'
} as const;
export type FontKey=keyof typeof FONTS;
export const FONT_LABELS:Record<FontKey,string>={original:'Original do livro',georgia:'Georgia',times:'Times New Roman',cambria:'Cambria',garamond:'Garamond',palatino:'Palatino Linotype',arial:'Arial',calibri:'Calibri',segoe:'Segoe UI',verdana:'Verdana',tahoma:'Tahoma',trebuchet:'Trebuchet MS',courier:'Courier New',consolas:'Consolas'};
export function normalizeFont(value:string|null):FontKey{return value!==null&&Object.prototype.hasOwnProperty.call(FONTS,value)?value as FontKey:'original'}
export function normalizeSize(value:string|null,oldPercent:string|null=null):number{
  const raw=value!==null?Number(value):oldPercent!==null?Number(oldPercent)*FONT_DEFAULT/100:FONT_DEFAULT;
  return Number.isFinite(raw)&&raw>0?Math.max(FONT_MIN,Math.min(FONT_MAX,Math.round(raw/2)*2)):FONT_DEFAULT;
}
// A folha é nossa, não altera o EPUB em disco e pode ser atualizada ou removida.
export function typographyCss(size:number,family:FontKey):string{
  const pt=normalizeSize(String(size));
  const stack=FONTS[normalizeFont(family)];
  const text='body :is(p, li, blockquote, dd, dt, td, th, figcaption)';
  const inline='body :is(p, li, blockquote, dd, dt, td, th, figcaption) :is(span, a, em, strong, b, i, u, s, small)';
  return `body {font-size:${pt}pt !important;}\n${text} {font-size:${pt}pt !important;overflow-wrap:anywhere;}\n${inline} {font-size:inherit !important;}\n${stack?`body, body :is(p, li, blockquote, dd, dt, td, th, figcaption, div, span, a, em, strong, b, i, h1, h2, h3, h4, h5, h6) {font-family:${stack} !important;}`:''}`;
}
export function createTypographyUpdater(){
  const styles=new WeakMap<Document,HTMLStyleElement>();
  return (doc:Document,size:number,family:FontKey)=>{
    if(!doc.head)return;
    let style=styles.get(doc);
    if(!style||!style.isConnected){
      style=doc.createElementNS('http://www.w3.org/1999/xhtml','style') as HTMLStyleElement;
      style.setAttribute('type','text/css');doc.head.appendChild(style);styles.set(doc,style);
    }
    const css=typographyCss(size,family);
    if(style.textContent!==css)style.textContent=css;
  };
}
export type PageDirection='prev'|'next';
// Um gesto grande vira uma página; pequenos movimentos de trackpad são acumulados.
// O intervalo reduz viradas acidentais em rajadas de eventos.
export function createWheelPager(turn:(direction:PageDirection)=>void,canTurn:()=>boolean,now=()=>performance.now()){
  let lastTurn=-Infinity,lastEvent=-Infinity,acc=0;
  const bound=new WeakSet<EventTarget>();
  function reset(){lastTurn=-Infinity;lastEvent=-Infinity;acc=0;}
  function handle(event:WheelEvent){
    if(event.defaultPrevented||event.ctrlKey||event.metaKey||event.altKey||event.shiftKey||!Number.isFinite(event.deltaY)||event.deltaY===0||Math.abs(event.deltaX)>Math.abs(event.deltaY))return;
    if(event.cancelable)event.preventDefault();
    // Não enfileirar viradas durante renderização nem guardar gestos antigos.
    if(!canTurn()){acc=0;return;}
    const t=now();
    if(t-lastEvent>180)acc=0;
    lastEvent=t;
    if(t-lastTurn<300){acc=0;return;}
    const delta=event.deltaY*(event.deltaMode===1?16:event.deltaMode===2?320:1);
    if(acc&&Math.sign(acc)!==Math.sign(delta))acc=0;
    acc+=delta;
    if(Math.abs(acc)<36)return;
    const direction:PageDirection=acc>0?'next':'prev';
    acc=0;lastTurn=t;turn(direction);
  }
  const listener=(event:Event)=>handle(event as WheelEvent);
  function bind(target:EventTarget){if(!bound.has(target)){target.addEventListener('wheel',listener,{passive:false});bound.add(target);}}
  function unbind(target:EventTarget){if(bound.has(target)){target.removeEventListener('wheel',listener);bound.delete(target);}}
  return {bind,unbind,reset};
}

// Ctrl + roda: altera somente a tipografia do livro, nunca o zoom da janela.
export function stepFontSize(size:number,direction:1|-1):number{
  return Math.max(FONT_MIN,Math.min(FONT_MAX,normalizeSize(String(size))+direction*2));
}
export function createWheelFontSizer(change:(direction:1|-1)=>void,canChange:()=>boolean,now=()=>performance.now()){
  const bound=new WeakSet<EventTarget>();
  let acc=0,lastEvent=-Infinity,lastChange=-Infinity;
  function reset(){acc=0;lastEvent=-Infinity;lastChange=-Infinity;}
  function handle(event:WheelEvent){
    if(!event.ctrlKey||event.metaKey||event.altKey||event.shiftKey||!Number.isFinite(event.deltaY)||!Number.isFinite(event.deltaX)||event.deltaY===0||Math.abs(event.deltaX)>Math.abs(event.deltaY))return;
    if(event.defaultPrevented)return;
    if(event.cancelable)event.preventDefault();
    event.stopPropagation();
    if(!canChange()){reset();return;}
    const t=now();
    if(t-lastEvent>180)acc=0;
    lastEvent=t;
    if(t-lastChange<100){acc=0;return;}
    const delta=event.deltaY*(event.deltaMode===1?16:event.deltaMode===2?320:1);
    if(acc&&Math.sign(acc)!==Math.sign(delta))acc=0;
    acc+=delta;
    if(Math.abs(acc)<36)return;
    const direction=acc<0?1:-1;
    acc=0;lastChange=t;change(direction);
  }
  const listener=(event:Event)=>handle(event as WheelEvent);
  function bind(target:EventTarget){if(!bound.has(target)){target.addEventListener('wheel',listener,{capture:true,passive:false});bound.add(target);}}
  function unbind(target:EventTarget){if(bound.has(target)){target.removeEventListener('wheel',listener,{capture:true});bound.delete(target);}}
  return {bind,unbind,reset};
}
