'use strict';
// F8-04: the model supplies verified content, the application builds a fixed schema.
const {CORPUS}=require('./ai-local.cjs'),study=require('./ai-study.cjs');
const kinds=Object.freeze(['question','flashcard','map']);
const labels=Object.freeze({question:'Questão de revisão',flashcard:'Flashcard',map:'Mapa mental'});
const mapTitles=['Fotossíntese','Mudanças de estado da água','Métodos de estudo','Organização do estudo'];
const tasks=Object.freeze(CORPUS.flatMap((s,row)=>kinds.map(kind=>Object.freeze({
 row,kind,study:study.STUDY.find(t=>t.id===(kind==='question'?'qa-'+row:kind==='flashcard'?'qa-'+row+'-follow':row===3?'summary-3':'extract-'+row))
}))));
function catalog(){return CORPUS.map((s,row)=>({row,...s}));}
function select(job){
 if(!job||typeof job!=='object'||Array.isArray(job)||Object.keys(job).sort().join(',')!=='kind,row,version'||job.version!==1||!kinds.includes(job.kind)||!Number.isInteger(job.row)||job.row<0||job.row>=CORPUS.length)throw Error('Selecione um trecho e um tipo de material válidos.');
 return tasks.find(t=>t.row===job.row&&t.kind===job.kind);
}
function build(t,answer,id){
 if(answer.kind!=='answer'||answer.row!==t.row||answer.mode!==t.study.mode)throw Error('Material sem evidência.');
 let fields;
 if(t.kind==='map'){
  const branches=t.row===3?answer.answer.match(/[^.]+\./g)?.map(s=>s.trim()):answer.answer.replace(/\.$/,'').split(/,\s*|\s+e\s+/);
  if(!branches||branches.length!==(t.row===0?3:2)||branches.some(s=>!s))throw Error('Estrutura de mapa incompatível.');
  fields=[{label:'Tema central',value:mapTitles[t.row]},...branches.map((value,i)=>({label:'Ramo '+(i+1),value}))];
 }else fields=[{label:t.kind==='question'?'Pergunta':'Frente',value:t.study.question},{label:t.kind==='question'?'Resposta':'Verso',value:answer.answer}];
 return {version:1,id,kind:t.kind,row:t.row,source:{...CORPUS[t.row]},fields,model:answer.model,elapsedMs:answer.elapsedMs,generatedText:answer.answer};
}
function exportData(current,job){
 if(!current||!job||typeof job!=='object'||Array.isArray(job)||Object.keys(job).sort().join(',')!=='format,id,reviewed,values,version'||job.version!==1||job.id!==current.id||job.reviewed!==true||!['txt','json'].includes(job.format)||!Array.isArray(job.values)||job.values.length!==current.fields.length)throw Error('Revise o material atual e selecione o formato.');
 const fields=current.fields.map((f,i)=>{const value=job.values[i];if(typeof value!=='string'||value.length>600||!value.trim()||/[\p{C}]/u.test(value))throw Error('Campo vazio, longo ou inválido.');return {label:f.label,original:f.value,value:value.trim(),edited:f.value!==value.trim()};});
 return {version:1,kind:current.kind,label:labels[current.kind],status:fields.some(f=>f.edited)?'editado-pelo-usuario':'conferido-no-laboratorio',reviewed:true,model:current.model,source:{...current.source},generatedText:current.generatedText,fields};
}
function serialize(data,format){
 if(format==='json')return JSON.stringify(data,null,2)+'\n';
 return 'MarcialReader — '+data.label+' (laboratório)\nEstado: '+data.status+'\nModelo: '+data.model+'\n'+data.fields.map(f=>f.label+': '+f.value+(f.edited?' [editado; original: '+f.original+']':'')).join('\n')+'\nFonte: '+data.source.title+' — '+data.source.reference+'\nTrecho: '+data.source.text+'\nTexto gerado: '+data.generatedText+'\n';
}
module.exports={tasks,catalog,select,build,exportData,serialize};
