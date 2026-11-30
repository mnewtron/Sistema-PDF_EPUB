'use strict';
const fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto');
const {writeNew}=require('./notebook.cjs');
function verifyPdfaEvidence(evidence){
 if(!evidence||evidence.profile!=='2b'||evidence.name!=='f605c-archive.pdf'||!Number.isSafeInteger(evidence.bytes)||evidence.bytes<1||evidence.bytes>1024*1024||!(/^[0-9a-f]{64}$/).test(evidence.sha256)||typeof evidence.base64!=='string'||evidence.base64.length>1400000)throw Error('Evidência PDF/A inválida.');
 const bytes=Buffer.from(evidence.base64,'base64');
 if(bytes.toString('base64')!==evidence.base64||!bytes.subarray(0,8).toString().startsWith('%PDF-')||bytes.length!==evidence.bytes||createHash('sha256').update(bytes).digest('hex')!==evidence.sha256)throw Error('Hash/bytes da evidência PDF/A divergente.');
 return bytes;
}
async function publishPdfaEvidence(evidence,out,stamp,root,stage='F6-06'){
 const bytes=verifyPdfaEvidence(evidence);
 if(!/^[\dTZ-]+$/.test(stamp))throw Error('Identificador inválido.');
 if(!['F6-06','F7-06','F8-06'].includes(stage))throw Error('Etapa inválida.');
 const name='MarcialReader_'+stage+'_PDFA_'+stamp+'.pdf',file=path.join(out,name);
 require('./ocr-batch.cjs').validateDestination(file,'.pdf',root);
 await writeNew(file,bytes,'pdf');
 const saved=fs.readFileSync(file);if(createHash('sha256').update(saved).digest('hex')!==evidence.sha256)throw Error('Hash da amostra publicada divergente.');
 return {name,bytes:evidence.bytes,sha256:evidence.sha256,profile:'2b',independentValidation:'PENDING',note:'Amostra sintética; validar com veraPDF, anexar o relatório e conferir o SHA-256.'};
}
module.exports={verifyPdfaEvidence,publishPdfaEvidence};
