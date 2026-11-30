'use strict';
const os=require('node:os');
// Fixed fictional text only. This is a lexical baseline, not a model or semantic search.
const CORPUS=Object.freeze(require('./ai-lab/corpus.json').map(Object.freeze));
const SCOPES=new Set(CORPUS.map(r=>r.document));
const STOP=new Set('a o as os e de do da dos das em no na nos nas um uma para por com que qual quais como se é são'.split(' '));
function terms(s){return [...new Set(s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().match(/[\p{L}\p{N}]+/gu)||[])].filter(t=>!STOP.has(t));}
function diagnostic(){
 return {version:1,provider:'lexical-lab',modelStatus:'not-configured',semantic:false,externalEnabled:false,network:false,persistence:false,logicalCpu:os.availableParallelism(),ramMiB:Math.round(os.totalmem()/1048576),documents:[...SCOPES].map(id=>({id,title:CORPUS.find(r=>r.document===id).title}))};
}
function validateJob(job){
 if(!job||typeof job!=='object'||Array.isArray(job)||Object.keys(job).sort().join(',')!=='query,scope,version'||job.version!==1||typeof job.query!=='string'||job.query.length>240||!Array.isArray(job.scope)||job.scope.length<1||job.scope.length>SCOPES.size||new Set(job.scope).size!==job.scope.length||job.scope.some(s=>typeof s!=='string'||!SCOPES.has(s)))throw Error('Consulta ou escopo inválido. Selecione somente as amostras disponíveis.');
 if(/[\u0000-\u001f\u007f]/.test(job.query))throw Error('Consulta inválida.');
 const query=terms(job.query);
 if(!query.length||query.length>24)throw Error('Informe de 1 a 24 termos de pesquisa.');
 return query;
}
function search(job){
 const query=validateJob(job);
 const matches=CORPUS.filter(r=>job.scope.includes(r.document)).map((r,index)=>{const vocabulary=new Set(terms(r.text));return {r,index,score:query.filter(t=>vocabulary.has(t)).length};}).filter(x=>x.score>0).sort((a,b)=>b.score-a.score||a.index-b.index).slice(0,4).map(x=>({...x.r,matchedTerms:x.score}));
 return {version:1,method:'lexical',scope:[...job.scope],matches};
}
function createAiLocalHandlers(getWindow){
 const allowed=e=>{const w=getWindow();return w&&!w.isDestroyed()&&e.sender===w.webContents&&e.senderFrame===w.webContents.mainFrame;};
 const wrap=(f,count)=>(e,...args)=>{if(!allowed(e)||args.length!==count)return {ok:false,error:'Solicitação não autorizada.'};try{return {ok:true,value:f(...args)};}catch(err){return {ok:false,error:String(err.message).slice(0,180)};}};
 return {status:wrap(diagnostic,0),search:wrap(search,1)};
}
module.exports={diagnostic,search,createAiLocalHandlers,validateJob,CORPUS};
