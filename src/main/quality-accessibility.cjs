'use strict';
const assert=require('node:assert/strict');
async function runAccessibilityChecks({win,run,check,expect,click,advOpen,advClose,fixtureA,epub3}){
 const focus=id=>run("document.querySelector('[data-testid="+id+"]')?.focus()");
 const focused="document.activeElement?.dataset.testid";
 const name=(role,nodes,label)=>nodes.some(x=>!x.ignored&&x.role?.value===role&&x.name?.value===label);
 const dbg=win.webContents.debugger;
 const ax=async()=>(await dbg.sendCommand('Accessibility.getFullAXTree')).nodes;
 const key=async keyCode=>{const v=keyCode==='Enter'?13:27;const event={key:keyCode,code:keyCode,windowsVirtualKeyCode:v,nativeVirtualKeyCode:v};await dbg.sendCommand('Input.dispatchKeyEvent',{type:'keyDown',...event,...(v===13?{text:'\r'}:{})});await dbg.sendCommand('Input.dispatchKeyEvent',{type:'keyUp',...event});};
 await advClose();
 dbg.attach('1.3');
 try{
  await dbg.sendCommand('Emulation.setFocusEmulationEnabled',{enabled:true});
  await check('f902_atalho_direto_inicio',async()=>{
   await focus('skip-to-reading');await expect(focused,'skip-to-reading');
   assert.equal(await run("document.querySelector('[data-testid=skip-to-reading]').getBoundingClientRect().width>100"),true);
   await key('Enter');await expect(focused,'workspace');
   assert.equal(await run("document.querySelector('[data-testid=workspace-announcement]').textContent"),'Início');
   const nodes=await ax();assert.ok(name('button',nodes,'Ir para a área de leitura'));assert.ok(name('main',nodes,'Área de leitura e documentos'));
  });
  await check('f902_pdf_pagina_e_limites',async()=>{
   await advOpen([fixtureA]);await expect("!!document.querySelector('[data-testid=pdf-scroll]')",true);
   await focus('skip-to-reading');await key('Enter');await expect(focused,'pdf-scroll');
   const input=async n=>run("(()=>{const e=document.querySelector('[data-testid=pdf-page]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,"+JSON.stringify(String(n))+");e.dispatchEvent(new Event('input',{bubbles:true}));})()");
   await input(0);assert.equal(await run("document.querySelector('[data-testid=pdf-page]').validity.valid"),false);
   await input(2);await click('pdf-go-page');await expect("document.querySelector('[data-testid=pdf-page-announcement]').textContent",'Página 2 de 2');
   const nodes=await ax();assert.ok(name('button',nodes,'Ir para a página informada'));assert.ok(name('spinbutton',nodes,'Página atual'));assert.ok(nodes.some(x=>!x.ignored&&x.role?.value==='status'));
  });
  await advClose();
  await check('f902_epub_grupo_fonte',async()=>{
   await advOpen([epub3]);await expect("!!document.querySelector('[data-testid=epub-viewport]')",true);
   await focus('skip-to-reading');await key('Enter');await expect(focused,'epub-viewport');
   const nodes=await ax();assert.ok(name('group',nodes,'Ajuste de fonte'));assert.ok(name('combobox',nodes,'Tamanho da fonte'));
   assert.equal(await run("document.querySelector('[data-testid=epub-font]').labels.length"),1);
   assert.equal(await run("document.querySelector('[data-testid=epub-section]').getAttribute('aria-atomic')"),'true');
  });
  await advClose();
  await check('f902_dialogo_nome_e_retorno',async()=>{
   await focus('quick-help');await click('quick-help');await expect(focused,'help-close');
   assert.ok(name('dialog',await ax(),'Ajuda de teclado'));
   await key('Escape');await expect(focused,'quick-help');
  });
  await check('f902_retorno_alternativo',async()=>{
   await focus('skip-to-reading');await click('quick-help');await expect(focused,'help-close');
   await run("document.querySelector('[data-testid=skip-to-reading]').disabled=true");
   try{await click('help-close');await expect(focused,'quick-help');}
   finally{await run("document.querySelector('[data-testid=skip-to-reading]').disabled=false");}
  });
  await check('f902_cores_forcadas_e_foco',async()=>{
   await dbg.sendCommand('Emulation.setEmulatedMedia',{features:[{name:'forced-colors',value:'active'}]});
   try{
    await focus('skip-to-reading');assert.equal(await run("matchMedia('(forced-colors: active)').matches"),true);
    assert.equal(await run("getComputedStyle(document.activeElement).outlineWidth"),'3px');
   }finally{await dbg.sendCommand('Emulation.setEmulatedMedia',{features:[]});}
  });
 }finally{await dbg.sendCommand('Emulation.setFocusEmulationEnabled',{enabled:false});dbg.detach();await advClose();}
}
module.exports={runAccessibilityChecks};
