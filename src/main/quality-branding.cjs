'use strict';
const assert=require('node:assert/strict');
async function runBrandingChecks({win,run,check,expect,click}){
 const original=win.getBounds(),zoom=win.webContents.getZoomFactor();
 const select=async name=>{await run("Array.from(document.querySelectorAll('.ribbon-tabs button')).find(e=>e.textContent==="+JSON.stringify(name)+").click()");await expect("document.querySelector('.ribbon')?.getAttribute('aria-label')",'Ferramentas: '+name);};
 const dbg=win.webContents.debugger;
 try{
  await check('f904r2_logo_local',async()=>{
   await click('home-tab');await expect("Array.from(document.querySelectorAll('.brand-logo,.hero-brand img')).length",2);
   await expect("[...document.querySelectorAll('.brand-logo,.hero-brand img')].every(i=>i.complete&&i.naturalWidth===256&&i.src==='marcialreader://app/brand/marcialreader.png')",true);
  });
  await check('f904r2_sobre_e_retorno_foco',async()=>{
   await run("document.querySelector('[data-testid=about-open]').focus()");await click('about-open');
   await expect("!!document.querySelector('[data-testid=about-dialog][open]')",true);
   assert.equal(await run("document.querySelector('#about-title').textContent"),'Sobre o MarcialReader');
   await expect("document.activeElement.dataset.testid",'about-close');
   await click('about-close');await expect("document.activeElement.dataset.testid",'about-open');
   await click('home-about');await expect("!!document.querySelector('[data-testid=about-dialog][open]')",true);await click('about-close');
  });
  await check('f904r2_acentos_e_temas',async()=>{
   win.setContentSize(1366,768);win.webContents.setZoomFactor(1);await select('Ferramentas');
   const colors="new Set([...document.querySelectorAll('.ribbon .command-group h2')].map(e=>getComputedStyle(e).color)).size";
   assert.equal(await run(colors),5);
   const previous=await run("document.documentElement.dataset.theme");await click('theme');await expect("document.documentElement.dataset.theme",previous==='light'?'dark':'light');assert.equal(await run(colors),5);
   await click('theme');await expect("document.documentElement.dataset.theme",previous);
  });
  await check('f904r2_movimento_reduzido',async()=>{
   dbg.attach('1.3');
   try{
    await dbg.sendCommand('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
    assert.equal(await run("matchMedia('(prefers-reduced-motion: reduce)').matches"),true);
    assert.equal(await run("getComputedStyle(document.querySelector('.command-group')).animationName"),'none');
    assert.equal(await run("getComputedStyle(document.querySelector('.ribbon-tabs button')).transitionDuration"),'0s');
   }finally{await dbg.sendCommand('Emulation.setEmulatedMedia',{features:[]});dbg.detach();}
  });
  await check('f904r2_contraste_e_foco',async()=>{
   dbg.attach('1.3');
   try{
    await dbg.sendCommand('Emulation.setEmulatedMedia',{features:[{name:'forced-colors',value:'active'}]});
    assert.equal(await run("matchMedia('(forced-colors: active)').matches"),true);
    await run("document.querySelector('[data-testid=about-open]').focus()");
    assert.equal(await run("getComputedStyle(document.activeElement).outlineWidth"),'3px');
    assert.equal(await run("document.querySelectorAll('.ribbon .command-group').length"),5);
   }finally{await dbg.sendCommand('Emulation.setEmulatedMedia',{features:[]});dbg.detach();}
  });
 }finally{await select('Arquivo');win.webContents.setZoomFactor(zoom);win.setBounds(original);}
}
module.exports={runBrandingChecks};
