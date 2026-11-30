'use strict';
const assert=require('node:assert/strict');
const ids={Arquivo:['open-pdf','new-area','create-pdf','create-image-pdf','convert-pdf','office-open','organize-pdf','process-pdf','print-pdf','save-pdf-copy','export-marks'],Leitura:['open-epub'],Exibir:[],Ferramentas:['ai-open','editor-lab-open','structure-open','compare-open','epub-editor-open','form-lab-open','ocr-open','ocr-pdf-open','ocr-prep-open','ocr-batch-open','protect-open','sanitize-open','verify-sign-open','sign-open','pipeline-open','backup-data']};
const counts={Arquivo:12,Leitura:3,Exibir:4,Ferramentas:16};
async function runMenuChecks({win,run,check,expect,click}){
 const saved=win.getBounds(),zoom=win.webContents.getZoomFactor();
 const pause=()=>new Promise(r=>setTimeout(r,170));
 const select=async name=>{await run("Array.from(document.querySelectorAll('.ribbon-tabs button')).find(e=>e.textContent==="+JSON.stringify(name)+").click()");await expect("document.querySelector('.ribbon')?.getAttribute('aria-label')",'Ferramentas: '+name);};
 const layout="(()=>{const selectors=['.upper','.ribbon-tabs','.ribbon','.layout-controls','.command-group','.tool-group'];return selectors.every(s=>Array.from(document.querySelectorAll(s)).every(e=>e.scrollWidth<=e.clientWidth+1))&&Array.from(document.querySelectorAll('.ribbon .tool')).every(e=>{const b=e.getBoundingClientRect();return b.left>=-1&&b.right<=innerWidth+1&&b.width>0&&b.height>0})&&document.querySelector('.workspace').clientHeight>0;})()";
 try{
  await check('f901_catalogo_grupos_completo',async()=>{
   for(const [name,n] of Object.entries(counts)){
    await select(name);assert.equal(await run("document.querySelectorAll('.ribbon .tool').length"),n);
    assert.equal(await run("Array.from(document.querySelectorAll('.ribbon .tool[data-testid]')).map(e=>e.dataset.testid).sort().join(',')"),ids[name].slice().sort().join(','));
   }
   assert.equal(await run("document.querySelectorAll('.ribbon .command-group').length"),5);
  });
  for(const [w,h] of [[1920,1080],[1366,768],[900,600]]){
   await check('f901_layout_'+w,async()=>{
    win.setContentSize(w,h);
    for(const z of [1,1.5,2]){
     win.webContents.setZoomFactor(z);await pause();
     for(const n of Object.keys(counts)){await select(n);assert.equal(await run(layout),true,n+' @'+w+' zoom '+z);}
    }
   });
  }
  await check('f901_tema_compacto_e_foco',async()=>{
   win.setContentSize(1366,768);win.webContents.setZoomFactor(1);await pause();await select('Ferramentas');
   const initial=await run("document.documentElement.dataset.theme");await click('theme');await expect("document.documentElement.dataset.theme",initial==='light'?'dark':'light');assert.equal(await run(layout),true);await click('toggle-compact');await pause();assert.equal(await run(layout),true);await click('toggle-compact');await click('theme');await expect("document.documentElement.dataset.theme",initial);
   await run("document.querySelector('[data-testid=ai-open]').focus()");
   assert.equal(await run("document.activeElement.dataset.testid"),'ai-open');
   await win.webContents.sendInputEvent({type:'keyDown',keyCode:'Tab'});await win.webContents.sendInputEvent({type:'keyUp',keyCode:'Tab'});await expect("document.activeElement.dataset.testid",'editor-lab-open');
   await win.webContents.sendInputEvent({type:'keyDown',keyCode:'Shift',modifiers:['shift']});await win.webContents.sendInputEvent({type:'keyDown',keyCode:'Tab',modifiers:['shift']});await win.webContents.sendInputEvent({type:'keyUp',keyCode:'Tab',modifiers:['shift']});await win.webContents.sendInputEvent({type:'keyUp',keyCode:'Shift'});await expect("document.activeElement.dataset.testid",'ai-open');
  });
  // F9-02 R1: real layout bounds at normal scale, preserving every command.
  for(const [w,h] of [[1920,1080],[1366,768]]){
   await check('f902r1_faixa_compacta_'+w,async()=>{
    win.setContentSize(w,h);win.webContents.setZoomFactor(1);await pause();
    const original=await run("document.querySelector('.app').classList.contains('compact')");
    try{
     for(const compact of [true,false]){
      if(await run("document.querySelector('.app').classList.contains('compact')")!==compact){
       await click('toggle-compact');await expect("document.querySelector('.app').classList.contains('compact')",compact);
      }
      for(const n of Object.keys(counts)){
       await select(n);assert.equal(await run(layout),true,n);
       const m=await run("(()=>{const q=s=>document.querySelector(s);const r=q('.ribbon').getBoundingClientRect();return {ribbon:r.height,upper:q('.upper').getBoundingClientRect().height,workspace:q('.workspace').clientHeight,tools:[...q('.ribbon').querySelectorAll('.tool')].every(e=>{const b=e.getBoundingClientRect(),s=getComputedStyle(e),label=e.querySelector('span');return b.height>=28&&parseFloat(s.fontSize)>=12&&label.scrollWidth<=label.clientWidth+1&&label.scrollHeight<=label.clientHeight+1;})}})()");
       assert.ok(m.ribbon<=135,n+' altura '+m.ribbon);
       assert.ok(m.upper<=210,n+' barras '+m.upper);
       assert.ok(m.workspace>=h*0.62,n+' espaço '+m.workspace);
       assert.ok(m.tools,n+' alvos/rótulos');
      }
     }
    }finally{
     if(await run("document.querySelector('.app').classList.contains('compact')")!==original){
      await click('toggle-compact');await expect("document.querySelector('.app').classList.contains('compact')",original);
     }
    }
   });
  }
 }finally{win.webContents.setZoomFactor(zoom);win.setBounds(saved);await pause();await select('Arquivo');}
}
module.exports={ids,counts,runMenuChecks};
