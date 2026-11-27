'use strict';
const {DatabaseSync}=require('node:sqlite');
const {randomUUID}=require('node:crypto');
const VERSION=1;
const DEFAULTS=Object.freeze({theme:'light',panel:true,toolbar:true,compact:true});
const COLORS=['yellow','green','blue','pink','purple'];
const TYPES=['highlight','underline'];
function exact(value,keys){
  return !!value&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).length===keys.length&&keys.every(k=>Object.hasOwn(value,k));
}
function prefs(value){
  if(!exact(value,['theme','panel','toolbar','compact'])||!['light','dark'].includes(value.theme)||['panel','toolbar','compact'].some(k=>typeof value[k]!=='boolean'))throw Error('Preferências inválidas.');
  return {...value};
}
function text(value,max,min=0){
  if(typeof value!=='string'||value.length>max||value.trim().length<min||value.includes('\0'))throw Error('Texto inválido.');
  return value;
}
function fingerprint(value){if(typeof value!=='string'||!/^[a-f0-9]{64}$/.test(value))throw Error('Identidade inválida.');return value;}
function id(value){if(typeof value!=='string'||!/^[a-f0-9-]{36}$/.test(value))throw Error('ID inválido.');return value;}
function anchor(value){
  if(!exact(value,['page','rects'])||!Number.isSafeInteger(value.page)||value.page<1||value.page>1000000||
    !Array.isArray(value.rects)||value.rects.length<1||value.rects.length>64)throw Error('Localizador inválido.');
  for(const r of value.rects){
    if(!Array.isArray(r)||r.length!==4||r.some(x=>typeof x!=='number'||!Number.isFinite(x)||x<0||x>1)||r[0]>=r[2]||r[1]>=r[3])throw Error('Geometria inválida.');
  }
  return value;
}
function openStore(filename){
  const db=new DatabaseSync(filename,{enableForeignKeyConstraints:true,enableDoubleQuotedStringLiterals:false,allowExtension:false,timeout:3000});
  function migrate(){
    db.exec('PRAGMA foreign_keys=ON; PRAGMA trusted_schema=OFF;');
    const version=db.prepare('PRAGMA user_version').get().user_version;
    if(version>VERSION)throw Error('Banco de versão futura.');
    if(version===0){
      db.exec('BEGIN IMMEDIATE');
      try{
        db.exec(`
          CREATE TABLE preferences (key TEXT PRIMARY KEY,value TEXT NOT NULL) STRICT;
          CREATE TABLE documents (
            id TEXT PRIMARY KEY, fingerprint TEXT NOT NULL UNIQUE, title TEXT NOT NULL,
            format TEXT NOT NULL CHECK(format IN ('pdf','epub')), created_at TEXT NOT NULL
          ) STRICT;
          CREATE TABLE annotations (
            id TEXT PRIMARY KEY, doc_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
            type TEXT NOT NULL CHECK(type IN ('highlight','underline')),
            color TEXT NOT NULL CHECK(color IN ('yellow','green','blue','pink','purple')),
            page INTEGER NOT NULL CHECK(page>=1), anchor TEXT NOT NULL, quote TEXT NOT NULL,
            note TEXT NOT NULL, tag TEXT NOT NULL, y REAL NOT NULL, x REAL NOT NULL, created_at TEXT NOT NULL
          ) STRICT;
          CREATE INDEX annotations_doc_page ON annotations(doc_id,page,y,x,id);
          PRAGMA user_version=1;`);
        db.exec('COMMIT');
      }catch(e){db.exec('ROLLBACK');throw e;}
    }
    db.prepare('PRAGMA journal_mode=WAL').get();
    db.exec('PRAGMA synchronous=FULL;');
    if(db.prepare('PRAGMA quick_check').get().quick_check!=='ok')throw Error('Integridade do banco não confirmada.');
  }
  try{migrate();}catch(e){db.close();throw e;}
  function getPreferences(){
    const row=db.prepare("SELECT value FROM preferences WHERE key='shell.v1'").get();
    return row?prefs(JSON.parse(row.value)):null;
  }
  function initPreferences(legacy){
    const checked=prefs(legacy);
    db.prepare("INSERT OR IGNORE INTO preferences(key,value) VALUES('shell.v1',?)").run(JSON.stringify(checked));
    return getPreferences();
  }
  function savePreferences(value){
    const checked=prefs(value);
    db.prepare("INSERT INTO preferences(key,value) VALUES('shell.v1',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").run(JSON.stringify(checked));
    return checked;
  }
  // Apenas serviços internos. Não recebem caminhos; leitores futuros fornecem a revisão
  // verificada pelo main. Nenhuma operação desta API escreve no PDF.
  function registerDocument(data){
    if(!exact(data,['fingerprint','title','format'])||!['pdf','epub'].includes(data.format))throw Error('Documento inválido.');
    const fp=fingerprint(data.fingerprint),title=text(data.title,300,1);
    const old=db.prepare('SELECT id,format,title FROM documents WHERE fingerprint=?').get(fp);
    if(old){if(old.format!==data.format)throw Error('Formato divergente.');return {id:old.id,title:old.title,format:old.format};}
    const value={id:randomUUID(),title,format:data.format};
    db.prepare('INSERT INTO documents VALUES(?,?,?,?,?)').run(value.id,fp,title,data.format,new Date().toISOString());
    return value;
  }
  function addAnnotation(data){
    if(!exact(data,['documentId','type','color','anchor','quote','note','tag'])||!TYPES.includes(data.type)||!COLORS.includes(data.color))throw Error('Marcação inválida.');
    const doc=id(data.documentId),a=anchor(data.anchor),quote=text(data.quote,8000,1),note=text(data.note,4000),tag=text(data.tag,100);
    const record=db.prepare("SELECT format FROM documents WHERE id=?").get(doc);
    if(!record||record.format!=='pdf')throw Error('PDF não registrado.');
    const key=randomUUID(),first=[...a.rects].sort((u,v)=>u[1]-v[1]||u[0]-v[0])[0];
    db.prepare('INSERT INTO annotations(id,doc_id,type,color,page,anchor,quote,note,tag,y,x,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)')
      .run(key,doc,data.type,data.color,a.page,JSON.stringify(a),quote,note,tag,first[1],first[0],new Date().toISOString());
    return key;
  }
  function listAnnotations(documentId,filter={}){
    const doc=id(documentId);
    if(!filter||typeof filter!=='object'||Array.isArray(filter)||Object.keys(filter).some(k=>!['color','type','tag'].includes(k)))throw Error('Filtro inválido.');
    let where='doc_id=?'; const args=[doc];
    if(filter.color!==undefined){if(!COLORS.includes(filter.color))throw Error('Cor inválida.');where+=' AND color=?';args.push(filter.color);}
    if(filter.type!==undefined){if(!TYPES.includes(filter.type))throw Error('Tipo inválido.');where+=' AND type=?';args.push(filter.type);}
    if(filter.tag!==undefined){where+=' AND tag=?';args.push(text(filter.tag,100));}
    // Limite de prova de conceito. Paginação e exportação em fluxo na fase de
    // anotações; não truncar silenciosamente a coleção.
    const rows=db.prepare('SELECT id,type,color,page,anchor,quote,note,tag FROM annotations WHERE '+where+' ORDER BY page,y,x,id LIMIT 501').all(...args);
    if(rows.length>500)throw Error('Coleção excede o limite desta prova.');
    return rows.map(row=>({...row,anchor:JSON.parse(row.anchor)}));
  }
  function removeAnnotation(documentId,annotationId){
    return db.prepare('DELETE FROM annotations WHERE doc_id=? AND id=?').run(id(documentId),id(annotationId)).changes===1;
  }
  function exportStudy(documentId,filter={}){
    const doc=db.prepare('SELECT title FROM documents WHERE id=?').get(id(documentId));
    if(!doc)throw Error('Documento não registrado.');
    const rows=listAnnotations(documentId,filter);
    // TXT apenas nesta prova. Dados não interpretados como HTML, SQL ou Markdown.
    const kinds={highlight:'Marca-texto',underline:'Sublinhado'},colors={yellow:'Amarelo',green:'Verde',blue:'Azul',pink:'Rosa',purple:'Roxo'};
    return [doc.title,'Trechos selecionados: '+rows.length,'',...rows.flatMap(r=>[
      'Página '+r.page+' | '+kinds[r.type]+' | '+colors[r.color]+(r.tag?' | '+r.tag:''),
      r.quote,...(r.note?['Nota: '+r.note]:[]),''
    ])].join('\n');
  }
  function getPdfDirectory(){return db.prepare("SELECT value FROM preferences WHERE key='pdf.dir'").get()?.value??"";}
  function setPdfDirectory(value){db.prepare("INSERT INTO preferences(key,value) VALUES('pdf.dir',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").run(text(value,32767,1));}
  function getEpubDirectory(){return db.prepare("SELECT value FROM preferences WHERE key='epub.dir'").get()?.value??"";}
  function setEpubDirectory(value){db.prepare("INSERT INTO preferences(key,value) VALUES('epub.dir',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").run(text(value,32767,1));}
  const epubDefault={chapter:0,fraction:0,font:12,family:'original',paper:'light',margin:24,line:1.6,toc:true};
  function epubState(v){
    if(!exact(v,Object.keys(epubDefault))||!Number.isInteger(v.chapter)||v.chapter<0||v.chapter>=4000||
     !Number.isFinite(v.fraction)||v.fraction<0||v.fraction>1||!Number.isInteger(v.font)||v.font<8||v.font>52||v.font%2!==0||
     !['original','georgia','times','cambria','garamond','palatino','arial','calibri','segoe','verdana','tahoma','trebuchet','courier','consolas'].includes(v.family)||
     !['light','sepia','dark'].includes(v.paper)||![8,24,64].includes(v.margin)||![1.2,1.6,2].includes(v.line)||typeof v.toc!=='boolean')throw Error('Preferências EPUB inválidas.');
    return {...v};
  }
  function getEpubState(hash){fingerprint(hash);const row=db.prepare('SELECT value FROM preferences WHERE key=?').get('epub.state.'+hash);return row?epubState(JSON.parse(row.value)):{...epubDefault};}
  function setEpubState(hash,value){fingerprint(hash);const v=epubState(value);db.prepare('INSERT INTO preferences(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').run('epub.state.'+hash,JSON.stringify(v));return v;}
  return {getEpubDirectory,setEpubDirectory,getEpubState,setEpubState,getPdfDirectory,setPdfDirectory,getPreferences,initPreferences,savePreferences,registerDocument,addAnnotation,listAnnotations,removeAnnotation,exportStudy,
    version:()=>db.prepare('SELECT sqlite_version() AS version').get().version,
    integrity:()=>db.prepare('PRAGMA quick_check').get().quick_check==='ok',
    close:()=>db.close()};
}
module.exports={openStore,prefs,DEFAULTS};
