// F2-05B: shared keyboard routing, independent of document rendering.
export const SHORTCUTS=[
 ['F1','Ajuda de teclado'],['F6 / Shift + F6','Próxima / anterior região da interface'],
 ['Ctrl + Tab / Ctrl + Shift + Tab','Próxima / anterior aba (incluindo Início)'],
 ['Tab / Shift + Tab','Próximo / anterior controle'],['Enter / Espaço','Acionar botão em foco'],
 ['Shift + F10','Opções da aba em foco'],['F7 / F8','Alternar Meu Espaço / barras superiores'],
 ['Ctrl + O','Abrir documento'],['Ctrl + F / Esc','Abrir / fechar busca PDF'],
 ['Ctrl + P','Imprimir PDF'],['Ctrl + S / Ctrl + Shift + S','Salvar cópia PDF anotada'],
 ['Page Up / Page Down (PDF)','Página anterior / seguinte no modo página única ou dupla; rolagem no contínuo'],
 ['Home / End (PDF)','Primeira / última página no modo página única ou dupla'],
 ['Setas cima / baixo (EPUB)','Página anterior / seguinte, na área de leitura'],
 ['Ctrl + rolagem','Zoom PDF / tamanho da fonte EPUB'],
 ['Esc','Fechar diálogo/menu/busca ou cancelar ferramenta de anotação']
] as const;

export function cycleIndex(length:number,current:number,direction:1|-1):number{
 if(!Number.isInteger(length)||length<=0)return -1;
 if(!Number.isInteger(current)||current<0||current>=length)return direction===1?0:length-1;
 return (current+direction+length)%length;
}
export function keyboardAction(key:string,ctrl:boolean,shift:boolean,alt:boolean,meta:boolean,repeat:boolean,composing:boolean,blocked:boolean){
 if(alt||meta||repeat||composing||blocked)return null;
 if(key==='F1'&&!ctrl&&!shift)return 'help';
 if(key==='F6'&&!ctrl)return shift?'zone-prev':'zone-next';
 if(key==='Tab'&&ctrl)return shift?'tab-prev':'tab-next';
 return null;
}
export function modalOpen(){return !!document.querySelector('dialog[open]');}
function rendered(el:HTMLElement){return el.isConnected&&el.getClientRects().length>0&&getComputedStyle(el).visibility!=='hidden'&&!el.closest('[hidden],[inert]');}
const CONTROL='button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),a[href],[tabindex="0"]';
export function focusZone(direction:1|-1){
 const zones=Array.from(document.querySelectorAll<HTMLElement>('[data-focus-zone]')).flatMap(zone=>{
  if(!rendered(zone))return [];
  const preferred=zone.querySelector<HTMLElement>('[data-focus-default]:not(:disabled)');
  const selected=zone.querySelector<HTMLElement>('[aria-pressed="true"]:not(:disabled),[aria-current="page"]:not(:disabled)');
  const target=(zone.matches(CONTROL)?zone:undefined)??[preferred,selected,...zone.querySelectorAll<HTMLElement>(CONTROL)].find(t=>t&&rendered(t));
  return target&&rendered(target)?[{zone,target}]:[];
 });
 const index=cycleIndex(zones.length,zones.findIndex(({zone})=>zone.contains(document.activeElement)),direction);
 if(index<0)return;
 const el=zones[index].target;el.focus();el.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
}
export function restoreFocus(selector:string){
 requestAnimationFrame(()=>{const el=document.querySelector<HTMLElement>(selector);if(el&&rendered(el))el.focus();});
}


// F9-02: direct access to reading and robust return from native dialogs.
function focusableTarget(el:HTMLElement|null|undefined):el is HTMLElement{
 return !!el&&el!==document.body&&rendered(el)&&!el.matches(':disabled,[aria-disabled="true"]');
}
export function focusReadingArea(){
 if(modalOpen())return;
 for(const el of document.querySelectorAll<HTMLElement>('[data-testid="pdf-scroll"],[data-testid="epub-viewport"]')){
  if(focusableTarget(el)){el.focus();if(document.activeElement===el)return;}
 }
 const workspace=document.querySelector<HTMLElement>('[data-testid="workspace"]');
 if(focusableTarget(workspace))workspace.focus();
}
export function returnFocus(origin:HTMLElement|null|undefined,fallback='[data-testid="quick-help"]'){
 requestAnimationFrame(()=>{
  if(modalOpen())return;
  for(const el of [origin,document.querySelector<HTMLElement>(fallback)]){
   if(focusableTarget(el)){el.focus();if(document.activeElement===el)return;}
  }
  focusReadingArea();
 });
}
