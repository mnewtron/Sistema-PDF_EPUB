'use strict';
const fs=require('node:fs'),path=require('node:path');
const PRODUCT='MarcialReader-F9-Laboratorio';
function installationProfile(root,appData,packaged=false,io=fs){
 const marker=path.join(root,'installation.json');
 if(!io.existsSync(marker)){if(packaged)throw Error('Marcador da instalação ausente.');return path.join(appData,'MarcialReader-Development');}
 if(!packaged)throw Error('Marcador de instalação fora do pacote.');
 const m=JSON.parse(io.readFileSync(marker,'utf8'));
 if(m.product!==PRODUCT||m.format!==1||!['1.18','1.19','1.20'].includes(m.revision)||Object.keys(m).length!==3)throw Error('Marcador de instalação inválido.');
 const installRoot=path.resolve(root,'../..');
 if(io.existsSync(path.join(path.dirname(installRoot),'.'+PRODUCT+'.lock')))throw Error('Instalação em manutenção. Aguarde concluir.');
 return path.join(appData,PRODUCT);
}
module.exports={installationProfile,PRODUCT};
