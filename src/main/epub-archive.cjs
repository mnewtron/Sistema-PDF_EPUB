'use strict';
const MiB = 1024*1024;
const limits = Object.freeze({compressed: 50*MiB, expanded: 100*MiB, entry: 20*MiB, count: 4000});
function validateArchive(bytes) {
  const yauzl = require('yauzl'); // Loaded only for EPUB validation.
  return new Promise((resolve,reject)=>{
    if (!Buffer.isBuffer(bytes) || bytes.length<4 || bytes.length>limits.compressed) return reject(new Error('EPUB inválido ou acima de 50 MiB.'));
    yauzl.fromBuffer(bytes,{lazyEntries:true,validateEntrySizes:true,strictFileNames:true},(err,zip)=>{
      if(err) return reject(new Error('Arquivo ZIP/EPUB inválido.'));
      let ended=false, count=0, total=0, mime=false, container=false;
      const names=new Set();
      const fail=message=>{if(ended)return;ended=true;zip.close();reject(new Error(message));};
      zip.on('error',()=>fail('Estrutura ZIP inválida.'));
      zip.on('end',()=>{
        if(ended)return;
        if(!mime || !container) return fail('EPUB sem mimetype ou container.xml válido.');
        ended=true;resolve({count,total});
      });
      zip.on('entry',entry=>{
        if(ended)return;
        const n=entry.fileName;
        if(++count>limits.count || entry.uncompressedSize>limits.entry || (total+=entry.uncompressedSize)>limits.expanded) return fail('EPUB excede os limites experimentais de tamanho ou entradas.');
        if(n.includes('\\') || n.includes('\0') || n.startsWith('/') || /^[a-z]:/i.test(n) || n.split('/').includes('..') || names.has(n))return fail('Caminho ZIP inválido ou duplicado.');
        names.add(n);
        if((entry.generalPurposeBitFlag & 1) || n.toLowerCase()==='meta-inf/encryption.xml')return fail('EPUB criptografado ou com recursos ofuscados não suportado nesta PoC.');
        if(n.endsWith('/')){if(entry.uncompressedSize!==0)return fail('Diretório ZIP inválido.');zip.readEntry();return;}
        zip.openReadStream(entry,(error,stream)=>{
          if(error)return fail('Não foi possível descompactar uma entrada.');
          let read=0;const chunks=[];
          stream.on('error',()=>fail('Entrada ZIP inválida.'));
          stream.on('data',chunk=>{
            read+=chunk.length;
            if(read>limits.entry || read>entry.uncompressedSize){stream.destroy();return fail('Entrada ZIP excede o tamanho declarado.');}
            if(n==='mimetype')chunks.push(chunk);
          });
          stream.on('end',()=>{
            if(ended)return;
            if(read!==entry.uncompressedSize)return fail('Tamanho ZIP inconsistente.');
            if(n==='mimetype')mime=Buffer.concat(chunks).toString('utf8')==='application/epub+zip';
            if(n==='META-INF/container.xml')container=read>0;
            zip.readEntry();
          });
        });
      });
      if(zip.entryCount>limits.count)return fail('EPUB com entradas demais.');
      zip.readEntry();
    });
  });
}
module.exports={validateArchive,limits};
