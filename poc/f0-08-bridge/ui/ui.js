'use strict';
const byId=id=>document.getElementById(id);
const api=window.marcialBridge, ops=[...document.querySelectorAll('[data-op]')];
let busy=false,pages=[],index=0,edited=false;
function buttons(){
 ops.forEach(b=>b.disabled=busy);byId('cancel').disabled=!busy;byId('save').disabled=busy||!edited;
 byId('prev').disabled=busy||index===0;byId('next').disabled=busy||!pages.length||index===pages.length-1;
}
function render(){
 const img=byId('image');img.hidden=!pages.length;byId('placeholder').hidden=!!pages.length;
 if(pages.length)img.src='data:image/png;base64,'+pages[index];else img.removeAttribute('src');
 byId('position').textContent=pages.length?`${index+1}/${pages.length}`:'—';buttons();
}
async function operate(op){
 if(busy)return;
 busy=true;edited=false;pages=[];index=0;byId('doc').textContent='Processando…';byId('status').textContent='Aguardando o motor Python…';render();
 try{
  const r=await api.run({v:1,op,...(op==='substituir_texto'?{text:byId('text').value}:{})});
  if(!r.ok){byId('doc').textContent='Operação interrompida';byId('status').textContent=r.error;return;}
  edited=r.edited;pages=r.pages;byId('doc').textContent=edited?'Cópia editada — '+op:'Documento original';
  byId('status').textContent='PDF reaberto e verificado. Segunda página e originais preservados.';
 }catch{byId('status').textContent='Comunicação interrompida.';}finally{busy=false;render();}
}
ops.forEach(b=>b.addEventListener('click',()=>operate(b.dataset.op)));
byId('cancel').addEventListener('click',()=>api.cancel());
byId('save').addEventListener('click',async()=>{
 if(busy||!edited)return;busy=true;buttons();
 try{const r=await api.save();byId('status').textContent=r.ok?'Cópia PDF salva. Original preservado.':r.error;}
 catch{byId('status').textContent='Falha de comunicação.';}finally{busy=false;buttons();}
});
byId('prev').addEventListener('click',()=>{if(index>0){index--;render();}});
byId('next').addEventListener('click',()=>{if(index<pages.length-1){index++;render();}});
byId('theme').addEventListener('click',()=>{const dark=document.documentElement.dataset.theme!=='dark';document.documentElement.dataset.theme=dark?'dark':'light';byId('theme').textContent=dark?'Modo claro':'Modo noturno';});
render();
