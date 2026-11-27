'use strict';
function round(n){return Math.round(n*100)/100;}
function median(values){const v=[...values].filter(Number.isFinite).sort((a,b)=>a-b);if(!v.length)return null;const i=Math.floor(v.length/2);return round(v.length%2?v[i]:(v[i-1]+v[i])/2);}
function percentile95(values){const v=[...values].filter(Number.isFinite).sort((a,b)=>a-b);return v.length?round(v[Math.ceil(v.length*.95)-1]):null;}
function memorySummary(samples){
 const keys=['workingSetMiB','privateMiB','cpuPercent','processes'];
 return Object.fromEntries(keys.map(k=>[k,median(samples.map(s=>s[k]).filter(x=>typeof x==='number'))]));
}
function metricRow(rows){
 const valid=rows.filter(r=>r&&r.memory&&Number.isFinite(r.memory.workingSetSize));
 const sum=(key)=>valid.length&&valid.every(r=>Number.isFinite(r.memory[key]))?round(valid.reduce((a,r)=>a+r.memory[key],0)/1024):null;
 const cpu=rows.length&&rows.every(r=>Number.isFinite(r.cpu?.percentCPUUsage))?round(rows.reduce((n,r)=>n+r.cpu.percentCPUUsage,0)):null;
 return {processes:rows.length,workingSetMiB:sum('workingSetSize'),privateMiB:sum('privateBytes'),cpuPercent:cpu};
}
function threshold(value,limit){return {value,limit,status:value===null||!Number.isFinite(value)?'NOT_MEASURED':value<=limit?'WITHIN_TARGET':'ABOVE_TARGET'};}
module.exports={median,percentile95,metricRow,memorySummary,threshold,round};
