'use strict';
const {DatabaseSync}=require('node:sqlite');
const {randomUUID}=require('node:crypto');
const VERSION=3;
const DEFAULTS=Object.freeze({theme:'light',panel:true,toolbar:true,compact:true});
const COLORS=['yellow','green','blue','pink','purple','black','red'];
const TYPES=['highlight','underline','strikeout','freehand','arrow','rectangle','ellipse','note','freetext'];
const TEXT_TYPES=TYPES.slice(0,3);
function freeText(value){const t=text(value,1000,1);if(t!==t.replace(/\r\n?/g,'\n').normalize('NFC').trim()||t.split('\n').length>20||!/^[\x20-\x7e\xa0-\xff\n\u20ac\u201a\u0192\u201e\u2026\u2020\u2021\u02c6\u2030\u0160\u2039\u0152\u017d\u2018\u2019\u201c\u201d\u2022\u2013\u2014\u02dc\u2122\u0161\u203a\u0153\u017e\u0178]+$/u.test(t))throw Error('Texto livre inválido.');return t;}
function validColor(color,type){return COLORS.includes(color)&&(type==='freetext'||!['black','red'].includes(color));}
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
function anchor(value,type){
  const path=['freehand','arrow'].includes(type);
  if(!exact(value,path?['page','rects','points']:type==='freetext'?['page','rects','fontSize','pageSize']:['page','rects'])||!Number.isSafeInteger(value.page)||value.page<1||value.page>1000000||
    !Array.isArray(value.rects)||value.rects.length<1||value.rects.length>64)throw Error('Localizador inválido.');
  for(const r of value.rects){
    if(!Array.isArray(r)||r.length!==4||r.some(x=>typeof x!=='number'||!Number.isFinite(x)||x<0||x>1)||r[0]>=r[2]||r[1]>=r[3])throw Error('Geometria inválida.');
  }
  if(!TEXT_TYPES.includes(type)&&value.rects.length!==1)throw Error('Geometria gráfica inválida.');
  if(type==='freetext'&&(!Number.isInteger(value.fontSize)||value.fontSize<8||value.fontSize>48||!Array.isArray(value.pageSize)||value.pageSize.length!==2||value.pageSize.some(n=>typeof n!=='number'||!Number.isFinite(n)||n<=0||n>200000)))throw Error('Tamanho de texto inválido.');
  if(path){
    const pts=value.points,r=value.rects[0];
    if(!Array.isArray(pts)||pts.length<2||pts.length>(type==='arrow'?2:256)||pts.some(p=>!Array.isArray(p)||p.length!==2||p.some(n=>typeof n!=='number'||!Number.isFinite(n))||p[0]<r[0]||p[0]>r[2]||p[1]<r[1]||p[1]>r[3])||!pts.some(p=>p[0]!==pts[0][0]||p[1]!==pts[0][1]))throw Error('Traçado inválido.');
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
            type TEXT NOT NULL CHECK(type IN ('highlight','underline','strikeout','freehand','arrow','rectangle','ellipse','note','freetext')),
            color TEXT NOT NULL CHECK(color IN ('yellow','green','blue','pink','purple','black','red') AND (type='freetext' OR color NOT IN ('black','red'))),
            page INTEGER NOT NULL CHECK(page>=1), anchor TEXT NOT NULL, quote TEXT NOT NULL,
            note TEXT NOT NULL, tag TEXT NOT NULL, y REAL NOT NULL, x REAL NOT NULL, created_at TEXT NOT NULL
          ) STRICT;
          CREATE INDEX annotations_doc_page ON annotations(doc_id,page,y,x,id);
          PRAGMA user_version=3;`);
        db.exec('COMMIT');
      }catch(e){db.exec('ROLLBACK');throw e;}
    }
    if(version===1||version===2){
      if(db.prepare('PRAGMA quick_check').get().quick_check!=='ok')throw Error('Banco anterior inválido.');
      if(filename!==':memory:')db.prepare('VACUUM INTO ?').run(filename+(version===1?'.pre-v2-':'.pre-v3-')+randomUUID()+'.sqlite');
      db.exec('BEGIN IMMEDIATE');
      try{
        db.exec(`
          ALTER TABLE annotations RENAME TO annotations_old;
          DROP INDEX annotations_doc_page;
          CREATE TABLE annotations (
            id TEXT PRIMARY KEY, doc_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
            type TEXT NOT NULL CHECK(type IN ('highlight','underline','strikeout','freehand','arrow','rectangle','ellipse','note','freetext')),
            color TEXT NOT NULL CHECK(color IN ('yellow','green','blue','pink','purple','black','red') AND (type='freetext' OR color NOT IN ('black','red'))),
            page INTEGER NOT NULL CHECK(page>=1), anchor TEXT NOT NULL, quote TEXT NOT NULL,
            note TEXT NOT NULL, tag TEXT NOT NULL, y REAL NOT NULL, x REAL NOT NULL, created_at TEXT NOT NULL
          ) STRICT;
          INSERT INTO annotations SELECT * FROM annotations_old;
          DROP TABLE annotations_old;
          CREATE INDEX annotations_doc_page ON annotations(doc_id,page,y,x,id);
          PRAGMA user_version=3;
        `);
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
    if(!exact(data,['documentId','type','color','anchor','quote','note','tag'])||!TYPES.includes(data.type)||!validColor(data.color,data.type))throw Error('Marcação inválida.');
    const doc=id(data.documentId),a=anchor(data.anchor,data.type),quote=data.type==='freetext'?freeText(data.quote):text(data.quote,8000,TEXT_TYPES.includes(data.type)?1:0),note=text(data.note,4000,data.type==='note'?1:0),tag=text(data.tag,100);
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
  function notebookRows(limit){
    if(!Number.isInteger(limit)||limit<1||limit>2000)throw Error('Limite inválido.');
    const rows=db.prepare('SELECT a.id,a.doc_id AS documentId,d.title,a.type,a.color,a.page,a.anchor,a.quote,a.note,a.tag FROM annotations a JOIN documents d ON d.id=a.doc_id WHERE d.format=\'pdf\' ORDER BY d.title COLLATE NOCASE,d.id,a.page,a.y,a.x,a.id LIMIT ?').all(limit+1);
    if(rows.length>limit)throw Error('Limite de consulta excedido.');
    return rows.map(row=>({...row,anchor:JSON.parse(row.anchor)}));
  }
  function updateAnnotation(documentId,annotationId,data){
    const doc=id(documentId),key=id(annotationId),row=db.prepare('SELECT type,page,anchor FROM annotations WHERE doc_id=? AND id=?').get(doc,key);
    if(!row)return false;
    if(!data||!validColor(data.color,row.type))throw Error('Edição inválida.');
    if(row.type==='freetext'){
      if(!exact(data,['color','note','tag','quote','anchor']))throw Error('Edição de texto inválida.');
      const a=anchor(data.anchor,'freetext'),old=JSON.parse(row.anchor);
      if(a.page!==row.page||JSON.stringify(a.pageSize)!==JSON.stringify(old.pageSize))throw Error('Geometria divergente.');
      const r=a.rects[0];
      return db.prepare('UPDATE annotations SET color=?,note=?,tag=?,quote=?,anchor=?,y=?,x=? WHERE doc_id=? AND id=?').run(data.color,text(data.note,4000),text(data.tag,100),freeText(data.quote),JSON.stringify(a),r[1],r[0],doc,key).changes===1;
    }
    if(!exact(data,['color','note','tag']))throw Error('Edição inválida.');
    return db.prepare('UPDATE annotations SET color=?,note=?,tag=? WHERE doc_id=? AND id=?').run(data.color,text(data.note,4000,row.type==='note'?1:0),text(data.tag,100),doc,key).changes===1;
  }
  function removeAnnotation(documentId,annotationId){
    return db.prepare('DELETE FROM annotations WHERE doc_id=? AND id=?').run(id(documentId),id(annotationId)).changes===1;
  }
  function exportStudy(documentId,filter={}){
    const doc=db.prepare('SELECT title FROM documents WHERE id=?').get(id(documentId));
    if(!doc)throw Error('Documento não registrado.');
    const rows=listAnnotations(documentId,filter);
    // TXT apenas nesta prova. Dados não interpretados como HTML, SQL ou Markdown.
    const kinds={highlight:'Marca-texto',underline:'Sublinhado',strikeout:'Tachado',freehand:'Lápis',arrow:'Seta',rectangle:'Retângulo',ellipse:'Elipse',note:'Nota',freetext:'Texto livre'},colors={yellow:'Amarelo',green:'Verde',blue:'Azul',pink:'Rosa',purple:'Roxo',black:'Preto',red:'Vermelho'};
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
  return {getEpubDirectory,setEpubDirectory,getEpubState,setEpubState,getPdfDirectory,setPdfDirectory,getPreferences,initPreferences,savePreferences,registerDocument,addAnnotation,listAnnotations,notebookRows,updateAnnotation,removeAnnotation,exportStudy,
    version:()=>db.prepare('SELECT sqlite_version() AS version').get().version,
    integrity:()=>db.prepare('PRAGMA quick_check').get().quick_check==='ok',
    close:()=>db.close()};
}
module.exports={openStore,prefs,DEFAULTS};
