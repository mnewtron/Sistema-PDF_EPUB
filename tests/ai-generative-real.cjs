'use strict';
// Real inference, only the pinned synthetic questions. Linux path overrides are not exposed by the app.
const assert=require('node:assert/strict'),{TASKS,createGenerativeService}=require('../src/main/ai-generative.cjs');
(async()=>{
 const frame={},wc={mainFrame:frame},e={sender:wc,senderFrame:frame};
 const service=createGenerativeService({getWindow:()=>({webContents:wc,isDestroyed:()=>false})});
 assert.equal(service.status(e).value.available,true,'Runtime não preparado');
 for(const t of TASKS){const r=await service.run(e,{version:1,id:t.id});assert.equal(r.ok,true,r.error);console.log(t.id+': '+r.value.answer+' | '+r.value.source.reference+' | '+r.value.elapsedMs+' ms');}
 console.log('F8-03A_REAL: 3/3');
})().catch(e=>{console.error(e.message);process.exitCode=1;});
