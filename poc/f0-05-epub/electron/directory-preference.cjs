const fs=require('node:fs/promises');
const path=require('node:path');
const {randomUUID}=require('node:crypto');

// Guarda somente a pasta, nunca o nome ou conteúdo do livro. Processo principal.
function createDirectoryPreference(userData){
  const store=path.join(userData,'last-epub-directory.json');
  let last;
  async function available(dir){
    if(typeof dir!=='string'||!path.isAbsolute(dir))return false;
    try{return (await fs.stat(dir)).isDirectory();}catch{return false;}
  }
  return {
    async get(fallback){
      if(last===undefined){
        try{last=JSON.parse(await fs.readFile(store,'utf8')).directory;}catch{last=null;}
      }
      if(await available(last))return last;
      if(await available(fallback))return fallback;
      return undefined;
    },
    async remember(file){
      if(typeof file!=='string'||!path.isAbsolute(file))return;
      const dir=path.dirname(file);
      if(!await available(dir))return;
      last=dir; // Funciona durante a sessão mesmo se persistir falhar.
      const tmp=store+'.'+randomUUID()+'.tmp';
      try{
        await fs.mkdir(userData,{recursive:true});
        await fs.writeFile(tmp,JSON.stringify({directory:dir}),{encoding:'utf8',flag:'wx'});
        await fs.rename(tmp,store);
      }catch{/* Falha de preferência não impede a leitura. */}
      finally{await fs.rm(tmp,{force:true}).catch(()=>{});}
    }
  };
}
module.exports={createDirectoryPreference};
