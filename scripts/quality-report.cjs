'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto'),{spawn}=require('node:child_process');
const {median,percentile95,threshold,round}=require('../src/main/quality-model.cjs');
const ROOT=path.resolve(__dirname,'..');
const {collectOcrInventory,sameInventory}=require('../src/main/quality-ocr-inventory.cjs');
const {collectSecurityInventory,sameSecurityInventory}=require('../src/main/quality-security-inventory.cjs');
const {collectAiInventory,sameAiInventory}=require('../src/main/quality-ai-inventory.cjs');
const {publishPdfaEvidence}=require('../src/main/quality-evidence.cjs');
const args=process.argv.slice(2),quick=args.includes('--quick'),audit=args.includes('--audit'),headless=args.includes('--headless');
function option(name){const i=args.indexOf(name);return i<0?undefined:args[i+1];}
const out=path.resolve(option('--output')??os.tmpdir());
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const packageFile=path.join(ROOT,'package-lock.json'),lock=JSON.parse(fs.readFileSync(packageFile));
const lockHash=hash(fs.readFileSync(packageFile));
const build=path.join(ROOT,'dist');
const versions=Object.entries(lock.packages).filter(([n])=>n).map(([location,p])=>({location,version:p.version??null,license:p.license??null,dev:!!p.dev,optional:!!p.optional,integrity:p.integrity??null}));
function buildFingerprint(){
 const files=[];
 function collect(dir,rel=''){for(const e of fs.readdirSync(dir,{withFileTypes:true})){const n=rel?rel+'/'+e.name:e.name;if(e.isDirectory())collect(path.join(dir,e.name),n);else if(e.isFile())files.push(n);else throw Error('Artefato de build não regular.');}}
 collect(build);const f=files.sort();
 const h=crypto.createHash('sha256');for(const n of f)h.update(n+'\0'+hash(fs.readFileSync(path.join(build,n)))+'\n');return h.digest('hex');
}
const missingLicenses=versions.filter(p=>!p.license).length;
function installedLicenses(){
 const rows=[];
 for(const v of versions){
  const dir=path.resolve(ROOT,v.location);
  if(!dir.startsWith(path.join(ROOT,'node_modules')+path.sep)&&dir!==path.join(ROOT,'node_modules'))continue;
  try{
   const pkg=JSON.parse(fs.readFileSync(path.join(dir,'package.json')));
   const notices=fs.readdirSync(dir,{withFileTypes:true}).filter(e=>e.isFile()&&/^(licen[cs]e|copying|notice|third.party)/i.test(e.name)).map(e=>({name:e.name,sha256:hash(fs.readFileSync(path.join(dir,e.name)))}));
   rows.push({location:v.location,version:pkg.version??null,license:pkg.license??null,notices,versionMatches:pkg.version===v.version});
  }catch{}
 }
 return rows;
}
function run(exe,argv,options={}){
 return new Promise(resolve=>{
  let text='',stderr='',pending='',timedOut=false,overflow=false;const started=Date.now();
  const child=spawn(exe,argv,{cwd:ROOT,windowsHide:true,stdio:['ignore','pipe','pipe'],...options});
  const max=8*1024*1024;
  child.stdout.on('data',c=>{text+=c.toString();if(text.length>max){overflow=true;child.kill();}if(argv.includes('--mr-quality')){pending+=c.toString();const lines=pending.split(/\r?\n/);pending=lines.pop();for(const line of lines)if(line.startsWith('QUALIDADE '))console.log(line);}});
  child.stderr.on('data',c=>{if(stderr.length<20000)stderr+=c.toString();});
  const timer=setTimeout(()=>{timedOut=true;child.kill();},argv.includes('--mr-quality')?1200000:90000);
  child.on('error',()=>{clearTimeout(timer);resolve({code:null,text,stderr:'Não foi possível iniciar o processo.',timedOut,overflow,elapsedMs:Date.now()-started});});
  child.on('close',code=>{clearTimeout(timer);resolve({code,text,stderr,timedOut,overflow,elapsedMs:Date.now()-started});});
 });
}
function parseQuality(text){const line=text.split(/\r?\n/).reverse().find(l=>l.startsWith('MR_QUALITY_JSON '));return line?JSON.parse(line.slice('MR_QUALITY_JSON '.length)):null;}
async function auditDependencies(){
 if(!audit)return {status:'NOT_RUN',note:'Execute com --audit para consulta de vulnerabilidades ao registry npm.'};
 const npm=process.env.npm_execpath;if(!npm||!fs.existsSync(npm))return {status:'ERROR',note:'npm execpath indisponível; execute npm.cmd audit --json separadamente.'};
 const result=await run(process.execPath,[npm,'audit','--json','--registry=https://registry.npmjs.org/','--fetch-retries=0','--fetch-timeout=30000']);
 try{
  const raw=JSON.parse(result.text);
  if(raw.error||!raw.metadata?.vulnerabilities)return {status:'ERROR',code:raw.error?.code??result.code,note:'Consulta não concluída; não equivale a zero vulnerabilidades.'};
  const findings=Object.entries(raw.vulnerabilities??{}).map(([name,v])=>({name,severity:v.severity,isDirect:v.isDirect,range:v.range,via:(v.via??[]).map(a=>typeof a==='string'?a:{source:a.source,title:a.title,url:a.url,severity:a.severity,range:a.range}),fixAvailable:v.fixAvailable}));
  return {status:'COMPLETED',exitCode:result.code,counts:raw.metadata.vulnerabilities,findings};
 }catch{return {status:'ERROR',code:result.code,timeout:result.timedOut,note:'Resposta npm audit não pôde ser interpretada; não equivale a zero vulnerabilidades.'};}
}
(async()=>{
 if(!fs.existsSync(path.join(build,'index.html')))throw Error('Execute npm.cmd run build primeiro.');
 const rel=path.relative(ROOT,out);if(rel===''||(!rel.startsWith('..'+path.sep)&&rel!=='..'&&!path.isAbsolute(rel)))throw Error('Use uma pasta de relatório fora do projeto.');
 fs.mkdirSync(out,{recursive:true});
 const stamp=new Date().toISOString().replace(/[:.]/g,'-');
 const file=path.join(out,'MarcialReader_F8-06_'+stamp+'.json');
 require('../src/main/ocr-batch.cjs').validateDestination(file,'.json',ROOT);
 const report={version:'F8-06',date:new Date().toISOString(),completed:false,quick,buildSha256:buildFingerprint(),buildFingerprintScope:'Todos os arquivos regulares em dist, ordenados por caminho relativo; escopo ampliado na F5-06.',lockSha256:lockHash,declaredVersions:versions,installedLicenses:installedLicenses(),runtimeInventory:require('../src/main/runtime-inventory.cjs').runtimeInventory(ROOT),licenseSummary:{lockEntries:versions.length,missingDeclaredLicense:missingLicenses,note:'Inventário preliminar; não é SBOM completo nem parecer de licenciamento.'},startupTrials:[],benchmark:null,ocrInventory:{initial:collectOcrInventory(),final:null,unchanged:false},pdfaSample:null,runtimeInventoryFinal:null,securityInventory:{initial:collectSecurityInventory(),final:null,unchanged:false},aiInventory:{initial:collectAiInventory(),final:null,unchanged:false},audit:{status:'PENDING'},errors:[]};
 report.runtimeInventoryApproved=report.runtimeInventory.privateRuntime.status==='MATCH'&&report.runtimeInventory.electronNotices.every(n=>n.present);
 let exists=false;
 function save(){if(!exists){fs.writeFileSync(file,JSON.stringify(report,null,2)+'\n',{flag:'wx'});exists=true;return;}const tmp=file+'.'+crypto.randomUUID()+'.tmp';try{fs.writeFileSync(tmp,JSON.stringify(report,null,2)+'\n',{flag:'wx'});fs.renameSync(tmp,file);}finally{if(fs.existsSync(tmp))fs.unlinkSync(tmp);}}
 save();console.log('Relatório:',file);
 const electron=process.env.MR_QUALITY_ELECTRON||require('electron');
 const opts=['.',...(headless?['--ozone-platform=headless','--headless','--disable-gpu']:[]),'--mr-quality',...(quick?['--mr-quick']:[])];
 try{
  if(!sameAiInventory(report.aiInventory.initial,report.aiInventory.initial))throw Error('Inventários IA F8-02/F8-03A divergentes ou ausentes.');
  if(report.ocrInventory.initial.status!=='RECORDED')throw Error('Inventário OCR não registrado. Confira Tesseract externo e modelos por/eng.');
  if(report.securityInventory.initial.status!=='MATCH')throw Error('Inventário de segurança F7-01B divergente ou indisponível.');
  if(!report.runtimeInventoryApproved)throw Error('Inventário divergente ou avisos ausentes. Não execute o motor até revisão do relatório.');
  for(let i=0;i<(quick?1:5);i++){
   const r=await run(electron,[...opts,'--mr-startup-only']);const q=parseQuality(r.text);
   report.startupTrials.push({trial:i+1,complete:r.code===0&&q?.complete===true,ms:q?.startupMs??null,processElapsedMs:r.elapsedMs});
   save();if(r.code!==0||!q?.complete)throw Error('Falha na medição de inicialização.');
  }
  const times=report.startupTrials.map(r=>r.ms);
  report.startupSummary={count:times.length,medianMs:median(times),maxMs:Math.max(...times),p95Ms:percentile95(times),target:threshold(!quick&&times.length===5&&times.every(Number.isFinite)?Math.max(...times):null,5000),note:'Tempo desde entrada no main; cinco processos novos, cache do SO não controlado.'};
  console.log('Iniciando medições de abertura, abas e memória...');
  const r=await run(electron,opts);report.benchmark=parseQuality(r.text);
  const evidence=report.benchmark?.phase6?.pdfa?{...report.benchmark.phase6.pdfa}:null;
  if(evidence){delete report.benchmark.phase6.pdfa.base64; /* report stores hashes, not payload */}
  if(report.benchmark?.complete&&r.code===0){
   if(!evidence)throw Error('Amostra PDF/A ausente.');
   report.pdfaSample=await publishPdfaEvidence(evidence,out,stamp,ROOT,'F8-06');
  }
  save();
  if(!report.benchmark?.complete||r.code!==0)report.errors.push('Benchmark funcional incompleto; veja benchmark.error.');
 }catch(e){report.errors.push(String(e.message).slice(0,250));}
 report.ocrInventory.final=collectOcrInventory();
 report.ocrInventory.unchanged=sameInventory(report.ocrInventory.initial,report.ocrInventory.final);
 if(!report.ocrInventory.unchanged)report.errors.push('Inventário OCR ausente ou divergente entre início e fim.');
 report.runtimeInventoryFinal=require('../src/main/runtime-inventory.cjs').runtimeInventory(ROOT);
 const finalPrivate=report.runtimeInventoryFinal.privateRuntime;
 if(finalPrivate.status!=='MATCH'||!report.runtimeInventoryFinal.electronNotices.every(n=>n.present)||JSON.stringify(report.runtimeInventory.electronNotices)!==JSON.stringify(report.runtimeInventoryFinal.electronNotices))report.errors.push('Runtime privado ou avisos Electron divergentes ao final.');
 report.securityInventory.final=collectSecurityInventory();
 report.securityInventory.unchanged=sameSecurityInventory(report.securityInventory.initial,report.securityInventory.final);
 if(!report.securityInventory.unchanged)report.errors.push('Runtime de segurança divergente entre início e fim.');
 report.aiInventory.final=collectAiInventory();
 report.aiInventory.unchanged=sameAiInventory(report.aiInventory.initial,report.aiInventory.final);
 if(!report.aiInventory.unchanged)report.errors.push('Inventários IA divergentes entre início e fim.');
 report.audit=await auditDependencies();
 if(!quick&&report.audit.status!=='COMPLETED')report.errors.push('Auditoria npm não concluída. Execute a coleta integral com --audit.');
 report.riskReview={status:'PENDING_OWNER_REVIEW',note:'Coleta técnica não é homologação de produto, certificação, parecer de licenciamento ou aceite de riscos.',limitations:['Corpus sintético fixo; motores nativos não processam PDFs arbitrários.','PDF protegido: modo somente leitura conservador; permissões não são DRM absoluto.','Sanitização e redação somente no corpus controlado; não certificam remoção em documentos arbitrários.','CMS fictício; sem prova de PAdES, ICP-Brasil, identidade confiável ou carimbo de tempo; revogação offline inconclusiva fora da LCR fictícia.','AcroForm limitado, cálculo sem scripts; XFA, JavaScript e portfólios bloqueados.','Pipelines predefinidos; cancelamento preserva saídas já publicadas.','Inventários são integridade local, não autenticidade de cadeia de suprimentos nem auditoria Python/CVE.','Auditoria npm depende do registry; achados e metas indicativas exigem avaliação e aceite explícito.','IA generativa e semântica restritas a corpus sintético; respostas verificadas não demonstram uso geral.','Índice de documentos reais somente lexical, temporário, limitado, sem provedor externo; exclusão lógica não é limpeza forense.','Medições IA incluem inicialização e conferência do motor; memória Electron não mede picos de processos nativos.','Mapas e perguntas usam estrutura predefinida; edições humanas não são reconferidas pelo modelo.']};
 if(report.benchmark?.summary?.targets)report.benchmark.summary.targets.startup=report.startupSummary?.target??threshold(null,5000);
 report.indicativeTargets=report.benchmark?.summary?.targets??null;
 try{report.buildSha256Final=buildFingerprint();report.lockSha256Final=hash(fs.readFileSync(packageFile));report.buildUnchanged=report.buildSha256Final===report.buildSha256;report.lockUnchanged=report.lockSha256Final===report.lockSha256;}catch{report.buildUnchanged=false;report.lockUnchanged=false;}
 if(!report.buildUnchanged||!report.lockUnchanged)report.errors.push('Build ou lock npm divergente no final.');
 report.completed=require('../src/main/quality-phase8-report.cjs').collectionComplete(report);
 if(!report.completed&&!report.errors.length)report.errors.push('Contagens, controles ou evidências da coleta não satisfazem o gate F8-06.');
 save();
 console.log('Coleta funcional completa:',report.completed);console.log('Auditoria:',report.audit.status);console.log('Inventário segurança estável:',report.securityInventory.unchanged);console.log('Inventários IA estáveis:',report.aiInventory.unchanged);console.log('Inventário OCR estável:',report.ocrInventory.unchanged);console.log('Amostra PDF/A:',report.pdfaSample?.name??'ausente');console.log('Inventário do runtime:',report.runtimeInventory.privateRuntime.status);console.log('Avisos do Electron presentes:',report.runtimeInventory.electronNotices.every(n=>n.present));console.log('Arquivo:',file);
 process.exitCode=report.completed?0:1;
})().catch(e=>{console.error('Falha na coleta:',e.message);process.exitCode=1;});
