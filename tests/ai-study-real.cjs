'use strict';
// Windows official pinned installed runtime; no overrides in the application.
const assert=require('node:assert/strict'),{STUDY}=require('../src/main/ai-study.cjs'),{createGenerativeService}=require('../src/main/ai-generative.cjs');
(async()=>{const frame={},wc={mainFrame:frame},e={sender:wc,senderFrame:frame};const service=createGenerativeService({getWindow:()=>({webContents:wc,isDestroyed:()=>false})});
 assert.equal(service.status(e).value.available,true,'Runtime generativo indisponível.');
 let approved=0;
 for(const t of STUDY){const r=await service.studyRun(e,{version:1,row:t.row,mode:t.mode,query:t.mode==='qa'?t.question:''});if(!r.ok||r.value.kind!=='answer'){console.error(t.id+': REPROVADA | '+(r.error||'Sem resposta'));continue;}approved++;console.log(t.id+': '+r.value.answer+' | '+r.value.source.reference+' | '+r.value.elapsedMs+' ms');}
 console.log('F8-03B_REAL: '+approved+'/'+STUDY.length);assert.equal(approved,STUDY.length,'Uma ou mais respostas não confirmadas.');
})().catch(e=>{console.error(e.message);process.exitCode=1;});
