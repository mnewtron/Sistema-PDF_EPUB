'use strict';
// Read-only hardware enumeration: no acquisition, connection to device, or device IDs returned.
const path=require('node:path'),fs=require('node:fs');
const {execute}=require('./ocr-lab.cjs');
const COMMAND="$ErrorActionPreference='Stop'; $n=0; $m=New-Object -ComObject WIA.DeviceManager; foreach($d in $m.DeviceInfos){if([int]$d.Type -eq 1){$n++}}; [Console]::WriteLine('MR_WIA:'+ $n)";
function windowsPowerShell(){
 if(process.platform!=='win32')throw Error('Diagnóstico WIA disponível no Windows.');
 const root=process.env.SystemRoot;
 if(!root||!path.isAbsolute(root)||root.startsWith('\\\\'))throw Error('SystemRoot indisponível.');
 const exe=path.join(root,'System32','WindowsPowerShell','v1.0','powershell.exe');
 if(!fs.existsSync(exe)||!fs.lstatSync(exe).isFile())throw Error('Windows PowerShell indisponível.');
 const env={SystemRoot:root,WINDIR:root,PATH:path.join(root,'System32')};
 for(const k of ['TEMP','TMP','USERPROFILE','HOMEDRIVE','HOMEPATH','APPDATA','LOCALAPPDATA'])if(process.env[k])env[k]=process.env[k];
 return {exe,cwd:path.dirname(exe),env};
}
function parseCount(s){
 const m=/^MR_WIA:(0|[1-9]\d{0,3})$/.exec(String(s).trim());
 if(!m||Number(m[1])>1024)throw Error('Resposta WIA inválida.');
 return Number(m[1]);
}
async function diagnose(signal,exec=execute,engine=windowsPowerShell){
 try{
  const count=parseCount(await exec(engine(),['-NoLogo','-NoProfile','-NonInteractive','-Command',COMMAND],null,signal,15000,4096));
  if(signal?.aborted)throw Error('Cancelado.');
  return {status:count?'detected':'none',count,acquisitionEnabled:false,message:count?'Scanner(s) WIA enumerado(s). Captura física ainda não habilitada.':'Nenhum scanner WIA enumerado. Verifique a conexão e o driver, se houver dispositivo.'};
 }catch(e){return {status:'unavailable',count:null,acquisitionEnabled:false,message:signal?.aborted?'Diagnóstico cancelado.':'Não foi possível consultar WIA; componente indisponível, erro do driver ou tempo limite.'};}
}
module.exports={COMMAND,parseCount,diagnose,windowsPowerShell};
