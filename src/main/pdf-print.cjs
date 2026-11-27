'use strict';
const {authorized}=require('./preferences-ipc.cjs');
const MAX_PAGES=25,MAX_PIXELS=60_000_000,MAX_BYTES=32*1024*1024;
const BASE='marcialreader-print://job/';
const CSP="default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; object-src 'none'";
function validateJob(job){
 if(!job||typeof job!=='object'||Array.isArray(job)||Object.keys(job).length!==3||!['A4','Letter'].includes(job.paper)||!['portrait','landscape'].includes(job.orientation)||!Array.isArray(job.pages)||job.pages.length<1||job.pages.length>MAX_PAGES)throw Error('Configuração de impressão inválida.');
 let total=0,pixels=0;
 const pages=job.pages.map(b=>{
  if(!(b instanceof Uint8Array)||b.byteLength<33)throw Error('Página de impressão inválida.');
  const data=Buffer.from(b.buffer,b.byteOffset,b.byteLength);
  if(!data.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))||data.readUInt32BE(8)!==13||data.toString('ascii',12,16)!=='IHDR')throw Error('Imagem de impressão inválida.');
  const w=data.readUInt32BE(16),h=data.readUInt32BE(20);
  if(!w||!h||w>4096||h>4096||w*h>4_000_000)throw Error('Dimensão de impressão inválida.');
  total+=data.length;pixels+=w*h;if(total>MAX_BYTES||pixels>MAX_PIXELS)throw Error('Limite de impressão excedido. Selecione menos páginas.');
  return data;
 });
 return {paper:job.paper,orientation:job.orientation,pages};
}
function paperSize(paper,orientation){
 const size=paper==='Letter'?[215.9,279.4]:[210,297];return orientation==='landscape'?size.reverse():size;
}
function printHtml(job){
 const [w,h]=paperSize(job.paper,job.orientation);
 // 1 mm headroom avoids a blank trailing sheet from fractional Chromium layout.
 const sheets=job.pages.map((_,i)=>'<section class="sheet"><img alt="" src="'+BASE+'page-'+i+'.png"></section>').join('');
 return '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="'+CSP+'"><title>MarcialReader — impressão</title><style>@page{size:'+w+'mm '+h+'mm;margin:0}*{box-sizing:border-box}html,body{padding:0;margin:0;background:#fff}.sheet{width:'+w+'mm;height:'+(h-1)+'mm;padding:10mm;display:flex;align-items:center;justify-content:center;break-after:page;overflow:hidden}.sheet:last-child{break-after:auto}.sheet img{width:100%;height:100%;object-fit:contain;display:block}</style></head><body>'+sheets+'</body></html>';
}
function createPrintService({getWindow,hasPdf,submit}){
 let busy=false;const fail=error=>({ok:false,error});
 return async(e,...args)=>{
  if(!authorized(e,getWindow())||args.length!==2||typeof args[0]!=='string'||!hasPdf(args[0]))return fail('PDF não autorizado ou fechado.');
  if(busy)return fail('Já existe uma impressão em andamento.');
  let job;try{job=validateJob(args[1]);}catch(err){return fail(err.message);}
  busy=true;
  try{
   const result=await submit(job,()=>authorized(e,getWindow())&&hasPdf(args[0]));
   return {ok:true,value:{canceled:result.canceled,pages:job.pages.length}};
  }catch(err){return fail(String(err?.message||'Não foi possível imprimir.').slice(0,200));}finally{busy=false;}
 };
}
async function printJob({BrowserWindow,session,webPreferences},job,stillOpen,proof){
 const isolated=session.fromPartition('marcialreader-pdf-print');
 // The partition is separate from the application and notebook export. Nothing persisted.
 isolated.setPermissionCheckHandler(()=>false);isolated.setPermissionRequestHandler((_wc,_p,cb)=>cb(false));
 const allowed=new Map([[BASE+'index.html',{body:printHtml(job),mime:'text/html; charset=utf-8'}],...job.pages.map((p,i)=>[BASE+'page-'+i+'.png',{body:p,mime:'image/png'}])]);
 isolated.webRequest.onBeforeRequest((d,cb)=>cb({cancel:!allowed.has(d.url)}));
 isolated.protocol.handle('marcialreader-print',request=>{
  const entry=allowed.get(request.url);
  return entry&&request.method==='GET'?new Response(entry.body,{headers:{'Content-Type':entry.mime,'Content-Security-Policy':CSP,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}}):new Response('',{status:404});
 });
 let printer;
 try{
  printer=new BrowserWindow({show:false,webPreferences:{...webPreferences,session:isolated,backgroundThrottling:false,javascript:false}});
  printer.webContents.setWindowOpenHandler(()=>({action:'deny'}));printer.webContents.on('will-navigate',e=>e.preventDefault());
  printer.webContents.on('will-redirect',e=>e.preventDefault());printer.webContents.on('will-attach-webview',e=>e.preventDefault());
  await printer.loadURL(BASE+'index.html');
  if(!stillOpen())throw Error('Documento fechado; impressão cancelada.');
  if(proof){
   const pdf=await printer.webContents.printToPDF({printBackground:true,pageSize:job.paper,landscape:job.orientation==='landscape',preferCSSPageSize:true,margins:{top:0,bottom:0,left:0,right:0}});
   proof(pdf,job);return {canceled:false};
  }
  // Native system dialog; NEVER silent, never automatically submit to a named device.
  return await new Promise((resolve,reject)=>printer.webContents.print({silent:false,printBackground:true,pageSize:job.paper,landscape:job.orientation==='landscape',margins:{marginType:'none'}},(success,reason)=>{
   if(success)resolve({canceled:false});else if(/cancel/i.test(reason||''))resolve({canceled:true});else reject(Error('Impressão não concluída: '+(reason||'verifique a impressora.')));
  }));
 }finally{if(printer&&!printer.isDestroyed())printer.destroy();isolated.protocol.unhandle('marcialreader-print');allowed.clear();}
}
module.exports={MAX_PAGES,MAX_PIXELS,MAX_BYTES,validateJob,paperSize,printHtml,createPrintService,printJob};
