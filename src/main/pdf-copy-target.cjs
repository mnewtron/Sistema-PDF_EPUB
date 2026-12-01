'use strict';
const fs=require('node:fs'),path=require('node:path');
const ROOT=path.resolve(__dirname,'../..');
const invalid='Escolha um PDF novo em disco local.';
function validatePdfCopyTarget(destination,root=ROOT){
 if(typeof destination!=='string'||!path.isAbsolute(destination)||destination.startsWith('\\')||destination.startsWith('//')||path.extname(destination).toLowerCase()!=='.pdf'||/[\x00-\x1f]/.test(destination))throw Error(invalid);
 if(process.platform==='win32'&&(!/^[A-Za-z]:[\\/]/.test(destination)||destination.slice(2).includes(':')||destination.slice(3).split(/[\\/]/).some(s=>!s||s==='.'||s==='..'||/[ .]$/.test(s)||/^(CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])(?:\.|$)/i.test(s))))throw Error(invalid);
 const parent=path.dirname(destination);
 for(let p=parent;;p=path.dirname(p)){
  const s=fs.lstatSync(p);
  if(s.isSymbolicLink()||!s.isDirectory())throw Error('Pasta de destino inválida.');
  if(path.dirname(p)===p)break;
 }
 try{fs.lstatSync(destination);throw Object.assign(Error('O arquivo já existe. Escolha um nome novo; o original não será sobrescrito.'),{code:'EEXIST'});}
 catch(e){if(e.code!=='ENOENT')throw e;}
 const rel=path.relative(fs.realpathSync(root),fs.realpathSync(parent));
 if(!rel||(!rel.startsWith('..'+path.sep)&&rel!=='..'&&!path.isAbsolute(rel)))throw Error('Salve fora da pasta do projeto, por exemplo em Documentos.');
 return destination;
}
function pdfCopyError(err){
 if(err.code==='EEXIST')return 'O arquivo já existe. Escolha um nome novo; o original não será sobrescrito.';
 if(err.code==='ENOSPC')return 'Espaço insuficiente. Nenhum original foi sobrescrito.';
 if(['EACCES','EPERM','EROFS'].includes(err.code))return 'Pasta sem permissão de gravação. Escolha outro destino local.';
 if(err.code==='ENOENT')return 'Pasta de destino não encontrada. Escolha uma pasta existente.';
 if(['EXDEV','ENOTSUP','EOPNOTSUPP','ENOSYS'].includes(err.code))return 'O destino não permite publicação exclusiva. Escolha outro disco local.';
 if([invalid,'Pasta de destino inválida.','Salve fora da pasta do projeto, por exemplo em Documentos.','Gravação cancelada.'].includes(err.message))return err.message;
 return 'Não foi possível salvar a cópia PDF; nenhum original foi sobrescrito.';
}
module.exports={validatePdfCopyTarget,pdfCopyError};
