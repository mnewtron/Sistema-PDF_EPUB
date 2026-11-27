const fs = require('node:fs');
const path = require('node:path');
function install(app, out = path.resolve(__dirname, '../../f0-07-quality/saida')) {
  let file;
  try {
    fs.mkdirSync(out, {recursive:true});
    file = path.join(out, `mr018_${new Date().toISOString().replace(/[:.]/g,'-')}_${process.pid}.jsonl`);
    fs.writeFileSync(file, '', {flag:'wx'});
  } catch { console.warn('MR-018: nao foi possivel criar o log.'); return ()=>{}; }
  function trace(event, data = {}) {
    try { fs.appendFileSync(file, JSON.stringify({utc:new Date().toISOString(),event,...data})+'\n'); }
    catch { /* O diagnóstico não deve interromper o leitor. */ }
  }
  const detailed = process.env.MR018_DETALHES === '1';
  const gone = (d={})=>({reason:d.reason,exitCode:d.exitCode});
  trace('inicio',{electron:process.versions.electron,chrome:process.versions.chrome});
  app.on('render-process-gone',(_e,wc,d)=>trace('renderer_gone',{id:wc.id,...gone(d)}));
  app.on('child-process-gone',(_e,d)=>trace('child_gone',{type:d?.type,...gone(d)}));
  app.on('web-contents-created',(_e,wc)=>{
    wc.on('unresponsive',()=>trace('unresponsive',{id:wc.id}));
    wc.on('responsive',()=>trace('responsive',{id:wc.id}));
    wc.on('did-finish-load',()=>trace('interface_carregada',{id:wc.id}));
    wc.on('did-fail-load',(_e,code,_description,_url,isMainFrame)=>trace('falha_carregamento',{code,isMainFrame}));
    wc.on('console-message',(event,details,message,line)=>{
      // Electron moderno fornece os detalhes no primeiro argumento.
      const candidates=[event,details];
      const data=candidates.find(v=>v && typeof v==='object' && typeof v.message==='string');
      const level=data?.level??(typeof details==='number'||typeof details==='string'?details:undefined);
      if(level!=='error'&&level!=='warning'&&level!==2&&level!==3)return;
      const msg=data?.message??message;
      const text=typeof msg==='string'?msg:'';
      const react=text.match(/Minified React error #(\d+)/);
      const kind=text.match(/\b(TypeError|RangeError|ReferenceError|SyntaxError|InvalidPDFException|PasswordException|RenderingCancelledException|AbortException|NotFoundError|InvalidStateError|DataCloneError|UnknownErrorException)\b/);
      const n=data?.lineNumber??line;
      trace('console_aviso',{level,react:react?Number(react[1]):undefined,kind:kind?.[1],linha:Number.isSafeInteger(n)?n:undefined,mensagemDisponivel:!!text,
        ...(detailed?{mensagem:text.slice(0,2000)}:{})});
    });
  });
  app.on('will-quit',()=>trace('encerramento'));
  console.log('MR-018: log local criado.');
  return trace;
}
module.exports={install};
