'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
async function runPipelineChecks({run,check,expect,click,present,dialog,tempProfile,advClose}){
 const open=dialog.showOpenDialog,dir=fs.mkdtempSync(path.join(tempProfile,'pipeline-')),dir2=fs.mkdtempSync(path.join(tempProfile,'pipeline-'));
 const status=s=>"document.querySelector('[data-testid=pipeline-status]')?.textContent.includes("+JSON.stringify(s)+")";
 const row=(id,s)=>"document.querySelector('[data-testid=pipeline-row-"+id+"]')?.textContent.includes("+JSON.stringify(s)+")";
 async function preview(){await click('pipeline-preview');await expect(status('Prévia pronta'),true);await click('pipeline-confirm');}
 try{
  await advClose();await run("Array.from(document.querySelectorAll('.ribbon-tabs button')).find(e=>e.textContent==='Ferramentas').click()");await click('pipeline-open');await expect(present('pipeline-dialog'),true);
  await check('f705_previa_e_confirmacao',async()=>{await expect("document.querySelector('[data-testid=pipeline-start]').disabled",true);await click('pipeline-preview');await expect(status('Prévia pronta'),true);await expect(row('xfa','não suportado'),true);await expect(row('active','bloqueado'),true);await expect(row('portfolio','não suportado'),true);await expect("document.querySelector('[data-testid=pipeline-start]').disabled",true);await click('pipeline-confirm');});
  await check('f705_cancela_destino',async()=>{dialog.showOpenDialog=async()=>({canceled:true});await click('pipeline-start');await expect(status('Seleção cancelada'),true);assert.deepEqual(fs.readdirSync(dir),[]);});
  await check('f705_lote_rotacao_e_diagnostico',async()=>{await preview();dialog.showOpenDialog=async()=>({canceled:false,filePaths:[dir]});await click('pipeline-start');await expect(status('Lote concluído'),true);const report=JSON.parse(fs.readFileSync(path.join(dir,'MR_pipeline_relatorio.json')));assert.equal(report.originalsPreserved,true);assert.deepEqual(report.rows.map(r=>r.status),['done','done','blocked','blocked','blocked']);assert.equal(fs.readdirSync(dir).length,3);for(const r of report.rows)for(const o of r.outputs)assert.equal(crypto.createHash('sha256').update(fs.readFileSync(path.join(dir,o.name))).digest('hex'),o.sha256);});
  await check('f705_sobrescrita_bloqueada',async()=>{await preview();await click('pipeline-start');await expect(status('sem conflitos'),true);assert.equal(fs.readdirSync(dir).length,3);});
  await check('f705_compactacao_extracao',async()=>{await run("(()=>{const e=document.querySelector('[data-testid=pipeline-preset]');Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(e,'compress-text');e.dispatchEvent(new Event('change',{bubbles:true}));})()");await preview();dialog.showOpenDialog=async()=>({canceled:false,filePaths:[dir2]});await click('pipeline-start');await expect(status('Lote concluído'),true);assert.match(fs.readFileSync(path.join(dir2,'MR_estudo.txt'),'utf8'),/Estudo fictício - página 2/);assert.equal(fs.readdirSync(dir2).length,5);});
 }finally{dialog.showOpenDialog=open;if(await run(present('pipeline-dialog')))await click('pipeline-close');await advClose();}
}
module.exports={runPipelineChecks};
