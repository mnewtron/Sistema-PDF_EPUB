'use strict';
const assert=require('node:assert/strict'),{tasks}=require('../src/main/ai-materials.cjs'),{createGenerativeService}=require('../src/main/ai-generative.cjs');
(async()=>{const frame={},wc={mainFrame:frame},e={sender:wc,senderFrame:frame};const service=createGenerativeService({getWindow:()=>({webContents:wc,isDestroyed:()=>false})});
 assert.equal(service.status(e).value.available,true,'Runtime indisponível.');
 let pass=0;
 for(const t of tasks){const r=await service.materialRun(e,{version:1,row:t.row,kind:t.kind});if(!r.ok){console.error(t.kind+'-'+t.row+': REPROVADA | '+r.error);continue;}assert.equal(r.value.source.reference,require('../src/main/ai-local.cjs').CORPUS[t.row].reference);console.log(t.kind+'-'+t.row+': '+r.value.fields.map(f=>f.value).join(' | ')+' | '+r.value.source.reference);pass++;}
 console.log('F8-04_REAL: '+pass+'/'+tasks.length);assert.equal(pass,tasks.length);
})().catch(e=>{console.error(e.message);process.exitCode=1;});
