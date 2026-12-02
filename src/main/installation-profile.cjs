'use strict';
const fs=require('node:fs'),path=require('node:path');
const PRODUCT='MarcialReader-F9-Laboratorio',CANDIDATE='MarcialReader-F10-Candidato',RELEASE='MarcialReader';
function installationProfile(root,appData,packaged=false,io=fs){
 const marker=path.join(root,'installation.json');
 if(!io.existsSync(marker)){if(packaged)throw Error('Marcador da instalação ausente.');return path.join(appData,'MarcialReader-Development');}
 if(!packaged)throw Error('Marcador de instalação fora do pacote.');
 const m=JSON.parse(io.readFileSync(marker,'utf8'));
 if(m.format!==1||Object.keys(m).length!==3||!((m.product===PRODUCT&&['1.18','1.19','1.20'].includes(m.revision))||(m.product===CANDIDATE&&m.revision==='1.32')||(m.product===RELEASE&&m.revision==='1.0.0')))throw Error('Marcador de instalação inválido.');
 const installRoot=path.resolve(root,'../..');
 if(io.existsSync(path.join(path.dirname(installRoot),'.'+m.product+'.lock')))throw Error('Instalação em manutenção. Aguarde concluir.');
 return path.join(appData,m.product);
}
module.exports={installationProfile,PRODUCT,CANDIDATE,RELEASE};
