'use strict';
// F8-03B: bounded, synthetic study activities; user text is never forwarded to the native model.
const {CORPUS}=require('./ai-local.cjs');
const norm=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim().replace(/[?.!]+$/,'').replace(/\s+/g,' ');
const entries=[
 ['qa',0,'Qual gás as plantas liberam?','O gás que as plantas liberam é oxigênio.', ['Que gás é liberado?', 'Qual é o gás liberado?']],
 ['qa',1,'Qual é o estado da água após a evaporação: vapor ou gelo?','vapor',['Em que estado fica a água após evaporar?', 'Qual é o estado da água após a evaporação?']],
 ['qa',2,'Qual método distribui as sessões de estudo ao longo do tempo?','A revisão espaçada distribui as sessões de estudo ao longo do tempo.',['Qual método de estudo distribui as sessões?', 'Que método distribui as sessões de estudo?']],
 ['qa',3,'O que organiza conceitos centrais e relações?','Mapa mental',['O que organiza as ideias?', 'Qual instrumento organiza conceitos?']],
 ['summary',1,'Resuma o trecho em uma frase curta em português.','A evaporação transforma água líquida em vapor, enquanto a condensação transforma vapor em gotículas de água.'],
 ['summary',2,'Resuma os dois métodos de estudo em duas frases curtas, mantendo a diferença entre eles.','A revisão espaçada distribui as sessões de estudo ao longo do tempo. A recuperação envolve recordar informações sem consultar imediatamente a fonte.'],
 ['summary',3,'Resuma os dois fatos: mapa mental e pergunta de revisão.','Um mapa mental organiza conceitos centrais e relações. Uma pergunta de revisão deve indicar o trecho de origem.'],
 ['explain',0,'Explique o papel da luz completando esta frase: A luz é utilizada na fotossíntese para produzir... Escreva a frase completa.','A luz é utilizada na fotossíntese para produzir açúcares.'],
 ['explain',1,'Explique em uma frase o que é condensação.','A condensação é a transformação de vapor em gotículas de água.'],
 ['explain',3,'Explique em uma frase para que serve um mapa mental.','Um mapa mental organiza conceitos centrais e relações, permitindo que você veja como as informações se relacionam e como diferentes aspectos se combinam.'],
 ['extract',0,'Liste apenas os três recursos usados na fotossíntese, separados por vírgula.','luz, água e dióxido de carbono.',[], 'Recursos'],
 ['extract',1,'Liste apenas os dois processos apresentados, separados por vírgula.','evaporação, condensação',[], 'Processos'],
 ['extract',2,'Liste somente os nomes dos métodos de estudo: revisão espaçada e prática de recuperação, separados por vírgula.','revisão espaçada, prática de recuperação',[], 'Métodos'],
 ['extract',3,'Qual instrumento organiza conceitos e relações? Responda só com o termo.','Mapa mental',[], 'Instrumento'],
 ['translate',1,'Traduza a primeira frase para inglês.','Evaporation converts liquid water into vapor.',[],null,0],
 ['translate',2,'Traduza a primeira frase para inglês.','The spaced repetition distributes the study sessions over time.',[],null,0],
 ['translate',3,'Traduza a primeira frase para inglês.','A mental map organizes central concepts and relationships.',[],null,0]
];
const followups=[
 ['qa',0,'Quais recursos a fotossíntese utiliza para produzir açúcares?','A luz, água e dióxido de carbono.', ['Quais recursos utiliza?']],
 ['qa',1,'Em que a condensação transforma o vapor: gotículas de água ou gelo?','gotículas de água',['Em que a condensação transforma o vapor?']],
 ['qa',2,'Complete: A prática de recuperação envolve recordar informações sem consultar imediatamente a ____.','fonte.'],
 ['qa',3,'Complete: Uma pergunta de revisão deve indicar o trecho de ____.','uma pergunta de revisão deve indicar o trecho de origem.']
];
const STUDY=Object.freeze([...entries,...followups].map(([mode,row,question,expected,aliases=[],field=null,sentence=null],i)=>Object.freeze({id:mode+'-'+row+(i>=entries.length?'-follow':''),mode,row,question,expected,aliases:Object.freeze(aliases),field,sentence})));
const modes=['qa','summary','explain','translate','extract'];
function catalog(){return CORPUS.map((s,row)=>({row,document:s.document,title:s.title,reference:s.reference,text:s.text,operations:modes.flatMap(mode=>{const ts=STUDY.filter(t=>t.row===row&&t.mode===mode);return ts.length?[{mode,example:ts[0].question,aliases:[...ts[0].aliases,...ts.slice(1).flatMap(t=>[t.question,...t.aliases])]}]:[];})}));}
function select(job){
 if(!job||typeof job!=='object'||Array.isArray(job)||Object.keys(job).sort().join(',')!=='mode,query,row,version'||job.version!==1||!Number.isInteger(job.row)||job.row<0||job.row>=CORPUS.length||!modes.includes(job.mode)||typeof job.query!=='string'||job.query.length>180||/[\p{C}]/u.test(job.query))throw Error('Solicitação de estudo inválida.');
 if(job.mode!=='qa'&&job.query!=='')throw Error('Não envie texto livre para esta operação.');
 return STUDY.find(t=>t.row===job.row&&t.mode===job.mode&&(job.mode!=='qa'||[t.question,...t.aliases].some(s=>norm(s)===norm(job.query))))||null;
}
const sentence=t=>CORPUS[t.row].text.split(/(?<=\.) /)[t.sentence];
function studyPrompt(t){
 if(t.mode==='translate')return '<|im_start|>system\nTranslate the Portuguese sentence to English. Output only the English translation.\n<|im_end|>\n<|im_start|>user\n'+sentence(t)+'\n<|im_end|>\n<|im_start|>assistant\n';
 const task=(t.id==='qa-1'||t.id==='qa-3')?t.question+' Responda só com o termo.':t.question;
 return '<|im_start|>system\nUse somente o trecho fornecido. Responda diretamente, sem comentários adicionais.\n<|im_end|>\n<|im_start|>user\nTrecho: '+CORPUS[t.row].text+'\nTarefa: '+task+'\n<|im_end|>\n<|im_start|>assistant\n';
}
const comparison=s=>s.normalize('NFC').toLowerCase().trim().replace(/[.!]$/,'').replace(/\s+/g,' ');
// Only reviewed, source-grounded variants for this fixed synthetic activity.
const explainLightVariants=Object.freeze(['A luz é usada na fotossíntese para produzir açúcares.','A luz serve para produzir açúcares.']);
function studyResult(t,raw,elapsedMs,model){
 if(!raw.trimEnd().endsWith('[end of text]'))throw Error('Geração incompleta; nenhuma resposta exibida.');
 const answer=raw.trimEnd().slice(0,-'[end of text]'.length).trim();
 if(!answer||answer.length>600||/[\p{C}]/u.test(answer)||![t.expected,...(t.id==='explain-0'?explainLightVariants:[])].some(s=>comparison(answer)===comparison(s)))throw Error('Resposta não confirmada pela evidência; nenhuma resposta exibida.');
 const source={...CORPUS[t.row],text:t.mode==='translate'?sentence(t):CORPUS[t.row].text};
 const fields=t.mode==='extract'?[{name:t.field,value:answer}]:[];
 return {version:1,kind:'answer',row:t.row,mode:t.mode,answer,source,fields,elapsedMs,model};
}
function report(r){return 'MarcialReader — Estudo com IA local (laboratório)\nOperação: '+r.mode+'\nModelo: '+r.model+'\nResposta experimental: '+r.answer+'\n'+r.fields.map(f=>f.name+': '+f.value+'\n').join('')+'Fonte: '+r.source.title+' — '+r.source.reference+'\nTrecho: '+r.source.text+'\n';}
module.exports={STUDY,catalog,select,studyPrompt,studyResult,report};
