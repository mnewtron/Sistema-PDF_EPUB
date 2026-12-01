'use strict';
const {DatabaseSync}=require('node:sqlite');
const {randomUUID}=require('node:crypto');
const {isAbsolute,extname}=require('node:path');
const VERSION=4;
const MAX_LIBRARY=1000;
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
    if(version<4){
      if(version===3){
        if(db.prepare('PRAGMA quick_check').get().quick_check!=='ok')throw Error('Banco anterior inválido.');
        if(filename!==':memory:')db.prepare('VACUUM INTO ?').run(filename+'.pre-v4-'+randomUUID()+'.sqlite');
      }
      db.exec('BEGIN IMMEDIATE');
      try{
        db.exec(`CREATE TABLE library (
          id TEXT PRIMARY KEY, fingerprint TEXT NOT NULL UNIQUE,
          title TEXT NOT NULL, format TEXT NOT NULL CHECK(format IN ('pdf','epub')),
          path TEXT NOT NULL, added_at TEXT NOT NULL
        ) STRICT; PRAGMA user_version=4;`);
        db.exec('COMMIT');
      }catch(e){db.exec('ROLLBACK');throw e;}
    }
    db.prepare('PRAGMA journal_mode=WAL').get();
    db.exec('PRAGMA synchronous=FULL;');
    if(db.prepare('PRAGMA quick_check').get().quick_check!=='ok')throw Error('Integridade do banco não confirmada.');
  }
  try{migrate();}catch(e){db.close();throw e;}
  const publicLibrary='id,title,format,added_at AS addedAt';
  function addLibraryReference(data){
    if(!exact(data,['fingerprint','title','format','path'])||!['pdf','epub'].includes(data.format))throw Error('Registro inválido.');
    const fp=fingerprint(data.fingerprint),title=text(data.title,300,1),path=text(data.path,32767,1);
    if(!isAbsolute(path)||path.startsWith('\\')||path.startsWith('//')||extname(path).toLowerCase()!=='.'+data.format)throw Error('Caminho local inválido.');
    const old=db.prepare('SELECT id,format FROM library WHERE fingerprint=?').get(fp);
    if(old){
      if(old.format!==data.format)throw Error('Formato divergente.');
      db.prepare('UPDATE library SET title=?,path=? WHERE id=?').run(title,path,old.id);
      return db.prepare('SELECT '+publicLibrary+' FROM library WHERE id=?').get(old.id);
    }
    if(db.prepare('SELECT count(*) AS n FROM library').get().n>=MAX_LIBRARY)throw Error('Limite da biblioteca.');
    const key=randomUUID();
    db.prepare('INSERT INTO library VALUES(?,?,?,?,?,?)').run(key,fp,title,data.format,path,new Date().toISOString());
    return db.prepare('SELECT '+publicLibrary+' FROM library WHERE id=?').get(key);
  }
  function checkedLibraryMetadata(value){
    if(!exact(value,['title','author','publisher','date','language','subject','cover']))throw Error('Metadados inválidos.');
    const result={title:text(value.title,300),author:text(value.author,300),publisher:text(value.publisher,300),date:text(value.date,100),language:text(value.language,100),subject:text(value.subject,500),cover:text(value.cover,98304)};
    if(result.cover){
      const prefix='data:image/png;base64,';
      if(!result.cover.startsWith(prefix)||!/^[A-Za-z0-9+/]+={0,2}$/.test(result.cover.slice(prefix.length)))throw Error('Capa inválida.');
      const raw=Buffer.from(result.cover.slice(prefix.length),'base64');
      if(raw.toString('base64')!==result.cover.slice(prefix.length)||raw.length<45||!raw.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))||raw.readUInt32BE(8)!==13||raw.toString('ascii',12,16)!=='IHDR'||raw.readUInt32BE(16)<1||raw.readUInt32BE(16)>160||raw.readUInt32BE(20)<1||raw.readUInt32BE(20)>220||raw.toString('ascii',raw.length-8,raw.length-4)!=='IEND')throw Error('Capa inválida.');
    }
    return result;
  }
  function addLibrary(data,metadata){
    const checked=metadata===undefined?undefined:checkedLibraryMetadata(metadata);
    db.exec('BEGIN IMMEDIATE');
    try{
      const row=addLibraryReference(data);
      if(checked){
        const key='library.meta.'+row.id;
        const prior=db.prepare('SELECT value FROM preferences WHERE key=?').get(key);
        const old=prior?checkedLibraryMetadata(JSON.parse(prior.value)):null;
        const next=Object.fromEntries(Object.entries(checked).map(([k,v])=>[k,v||old?.[k]||'']));
        db.prepare('INSERT INTO preferences(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').run(key,JSON.stringify(next));
      }
      db.exec('COMMIT');return row;
    }catch(e){db.exec('ROLLBACK');throw e;}
  }
  function libraryMetadata(ids){
    if(!Array.isArray(ids)||ids.length>12||ids.some(k=>typeof k!=='string')||new Set(ids).size!==ids.length)throw Error('Consulta inválida.');
    const result={};
    for(const key of ids){
      const row=db.prepare("SELECT p.value FROM library l JOIN preferences p ON p.key='library.meta.'||l.id WHERE l.id=?").get(id(key));
      if(row)result[key]=checkedLibraryMetadata(JSON.parse(row.value));
    }
    return result;
  }
  // Organização local; schema 4 inalterado. Uma chave SQLite, mutações síncronas e atômicas.
  const ORG_KEY='library.organization.v1',MAX_COLLECTIONS=100,MAX_MEMBERSHIPS=10;
  function collectionName(value){
    if(typeof value!=='string'||value.length>80||/[\u0000-\u001f\u007f-\u009f]/u.test(value))throw Error('Nome de coleção inválido.');
    const name=value.normalize('NFC').trim().replace(/ +/g,' ');
    if(!name||name.length>80)throw Error('Nome de coleção inválido.');
    return name;
  }
  function normalizedName(value){return value.toLocaleLowerCase('pt-BR');}
  function readOrganization(){
    const saved=db.prepare('SELECT value FROM preferences WHERE key=?').get(ORG_KEY);
    if(!saved)return {collections:[],favorites:[],memberships:{}};
    const value=JSON.parse(saved.value);
    if(!exact(value,['collections','favorites','memberships'])||!Array.isArray(value.collections)||value.collections.length>MAX_COLLECTIONS||!Array.isArray(value.favorites)||value.favorites.length>MAX_LIBRARY||!value.memberships||typeof value.memberships!=='object'||Array.isArray(value.memberships)||Object.keys(value.memberships).length>MAX_LIBRARY)throw Error('Organização inválida.');
    const collectionIds=new Set(),labels=new Set();
    for(const c of value.collections){
      if(!exact(c,['id','name'])||collectionName(c.name)!==c.name||collectionIds.has(id(c.id))||labels.has(normalizedName(c.name)))throw Error('Coleção inválida.');
      collectionIds.add(c.id);labels.add(normalizedName(c.name));
    }
    const documentIds=new Set(db.prepare('SELECT id FROM library').all().map(x=>x.id));
    if(new Set(value.favorites).size!==value.favorites.length||value.favorites.some(k=>!documentIds.has(id(k))))throw Error('Favoritos inválidos.');
    for(const [key,refs] of Object.entries(value.memberships)){
      if(!documentIds.has(id(key))||!Array.isArray(refs)||!refs.length||refs.length>MAX_MEMBERSHIPS||new Set(refs).size!==refs.length||refs.some(k=>!collectionIds.has(id(k))))throw Error('Vínculos inválidos.');
    }
    return value;
  }
  function saveOrganization(value){
    db.prepare('INSERT INTO preferences(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').run(ORG_KEY,JSON.stringify(value));
  }
  function libraryOrganization(){return readOrganization();}
  function changeLibraryOrganization(change){
    if(!change||typeof change!=='object'||Array.isArray(change))throw Error('Operação inválida.');
    const org=readOrganization();
    const getCollection=key=>{const c=org.collections.find(x=>x.id===id(key));if(!c)throw Error('Coleção não encontrada.');return c;};
    const document=key=>{if(!getLibrary(id(key)))throw Error('Documento não cadastrado.');return key;};
    const unique=(name,key)=>{if(org.collections.some(c=>c.id!==key&&normalizedName(c.name)===normalizedName(name)))throw Error('Já existe uma coleção com esse nome.');};
    if(change.type==='create'&&exact(change,['type','name'])){
      const name=collectionName(change.name);unique(name);
      if(org.collections.length>=MAX_COLLECTIONS)throw Error('Limite de 100 coleções.');
      org.collections.push({id:randomUUID(),name});
    }else if(change.type==='rename'&&exact(change,['type','id','name'])){
      const c=getCollection(change.id),name=collectionName(change.name);unique(name,c.id);c.name=name;
    }else if(change.type==='delete'&&exact(change,['type','id'])){
      const c=getCollection(change.id);org.collections=org.collections.filter(x=>x.id!==c.id);
      for(const [key,refs] of Object.entries(org.memberships)){
        const next=refs.filter(x=>x!==c.id);if(next.length)org.memberships[key]=next;else delete org.memberships[key];
      }
    }else if(change.type==='favorite'&&exact(change,['type','id','enabled'])&&typeof change.enabled==='boolean'){
      const key=document(change.id);org.favorites=org.favorites.filter(x=>x!==key);if(change.enabled)org.favorites.push(key);
    }else if(change.type==='membership'&&exact(change,['type','id','collectionId','enabled'])&&typeof change.enabled==='boolean'){
      const key=document(change.id),collection=getCollection(change.collectionId).id;
      const refs=(org.memberships[key]??[]).filter(x=>x!==collection);
      if(change.enabled){if(refs.length>=MAX_MEMBERSHIPS)throw Error('Limite de 10 coleções por documento.');refs.push(collection);}
      if(refs.length)org.memberships[key]=refs;else delete org.memberships[key];
    }else throw Error('Operação inválida.');
    saveOrganization(org);return org;
  }
  function listLibrary(){return db.prepare('SELECT '+publicLibrary+' FROM library ORDER BY title COLLATE NOCASE,id').all();}
  function getLibrary(key){return db.prepare('SELECT id,fingerprint,title,format,path FROM library WHERE id=?').get(id(key));}
  function removeLibrary(key){
    id(key);db.exec('BEGIN IMMEDIATE');
    try{
      const org=readOrganization();org.favorites=org.favorites.filter(x=>x!==key);delete org.memberships[key];
      const removed=db.prepare('DELETE FROM library WHERE id=?').run(key).changes===1;
      if(removed){db.prepare('DELETE FROM preferences WHERE key=?').run('library.meta.'+key);saveOrganization(org);}
      db.exec('COMMIT');return removed;
    }
    catch(e){db.exec('ROLLBACK');throw e;}
  }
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
    const result=rows.map(row=>({...row,anchor:JSON.parse(row.anchor)}));
    // Include legacy marks created before the EPUB was registered in the study index.
    const keys=db.prepare("SELECT key FROM preferences WHERE key GLOB 'epub.marks.v1.*' ORDER BY key LIMIT 2001").all();
    if(keys.length>2000)throw Error('Limite de livros com marcações excedido.');
    for(const {key} of keys){
      const hash=key.slice('epub.marks.v1.'.length);fingerprint(hash);
      const doc=db.prepare("SELECT id,title FROM documents WHERE fingerprint=? AND format='epub'").get(hash);
      const lib=db.prepare("SELECT id,title FROM library WHERE fingerprint=? AND format='epub'").get(hash);
      const fallback=hash.slice(0,8)+'-'+hash.slice(8,12)+'-'+hash.slice(12,16)+'-'+hash.slice(16,20)+'-'+hash.slice(20,32);
      const title=doc?.title??lib?.title??('EPUB — '+hash.slice(0,12)+' (reabra o original para identificar)');
      for(const mark of listEpubMarks(hash)){
        if(result.length>=limit)throw Error('Limite de consulta excedido.');
        result.push({...mark,documentId:doc?.id??lib?.id??fallback,title,format:'epub',page:mark.anchor.chapter+1});
      }
    }
    return result.sort((a,b)=>a.title.localeCompare(b.title,'pt-BR')||a.documentId.localeCompare(b.documentId)||a.page-b.page);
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
  // PDF: somente preferências de ajuste; identidade por conteúdo, não por caminho.
  const pdfViewDefault={fit:'page',zoom:100};
  function pdfView(value){
    if(!exact(value,['fit','zoom'])||!['manual','width','page'].includes(value.fit)||!Number.isInteger(value.zoom)||value.zoom<50||value.zoom>200)throw Error('Ajuste PDF inválido.');
    return {...value};
  }
  function getPdfView(hash){
    fingerprint(hash);const row=db.prepare('SELECT value FROM preferences WHERE key=?').get('pdf.view.'+hash);
    return row?pdfView(JSON.parse(row.value)):{...pdfViewDefault};
  }
  function setPdfView(hash,value){
    fingerprint(hash);const v=pdfView(value);
    db.prepare('INSERT INTO preferences(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').run('pdf.view.'+hash,JSON.stringify(v));return v;
  }
  const epubDefault={chapter:0,fraction:0,font:12,family:'original',paper:'light',margin:24,line:1.6,toc:true};
  function epubState(v){
    if(!exact(v,Object.keys(epubDefault))||!Number.isInteger(v.chapter)||v.chapter<0||v.chapter>=4000||
     !Number.isFinite(v.fraction)||v.fraction<0||v.fraction>1||!Number.isInteger(v.font)||v.font<8||v.font>52||v.font%2!==0||
     !['original','georgia','times','cambria','garamond','palatino','arial','calibri','segoe','verdana','tahoma','trebuchet','courier','consolas'].includes(v.family)||
     !['light','sepia','dark','black'].includes(v.paper)||![8,24,64].includes(v.margin)||![1.2,1.6,2].includes(v.line)||typeof v.toc!=='boolean')throw Error('Preferências EPUB inválidas.');
    return {...v};
  }
  function getEpubState(hash){fingerprint(hash);const row=db.prepare('SELECT value FROM preferences WHERE key=?').get('epub.state.'+hash);return row?epubState(JSON.parse(row.value)):{...epubDefault};}
  function setEpubState(hash,value){fingerprint(hash);const v=epubState(value);db.prepare('INSERT INTO preferences(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').run('epub.state.'+hash,JSON.stringify(v));return v;}
  // EPUB annotations are bound to the exact file SHA-256, not virtual pages.
  function epubMark(value){
    if(!exact(value,['type','color','anchor','quote','note','tag'])||!TEXT_TYPES.includes(value.type)||!validColor(value.color,value.type))throw Error('Marcação EPUB inválida.');
    const a=value.anchor,quote=text(value.quote,8000,1);
    if(!exact(a,['chapter','start','end'])||!Number.isSafeInteger(a.chapter)||a.chapter<0||a.chapter>=1000||
      !Number.isSafeInteger(a.start)||!Number.isSafeInteger(a.end)||a.start<0||a.end>13_000_000||a.end-a.start!==quote.length)throw Error('Localizador EPUB inválido.');
    return {...value,anchor:{...a},quote,note:text(value.note,4000),tag:text(value.tag,120)};
  }
  function listEpubMarks(hash){
    fingerprint(hash);const row=db.prepare('SELECT value FROM preferences WHERE key=?').get('epub.marks.v1.'+hash);
    const marks=row?JSON.parse(row.value):[];
    if(!Array.isArray(marks)||marks.length>500)throw Error('Lista de marcações EPUB inválida.');
    const ids=new Set();
    return marks.map(m=>{const {id:key,...data}=m;if(ids.has(id(key)))throw Error('Marcação duplicada.');ids.add(key);return {id:key,...epubMark(data)};});
  }
  function changeEpubMarks(hash,change){
    const marks=listEpubMarks(hash);
    if(!change||typeof change!=='object'||Array.isArray(change))throw Error('Operação inválida.');
    if(change.type==='add'&&exact(change,['type','mark'])){
      const mark=epubMark(change.mark);
      if(marks.length>=500)throw Error('Limite de 500 marcações por EPUB.');
      marks.push({id:randomUUID(),...mark});
    }else if(change.type==='edit'&&exact(change,['type','id','edit'])&&exact(change.edit,['color','note','tag'])){
      const i=marks.findIndex(m=>m.id===id(change.id));if(i<0)throw Error('Marcação não encontrada.');
      const {id:key,...data}=marks[i];marks[i]={id:key,...epubMark({...data,...change.edit})};
    }else if(change.type==='remove'&&exact(change,['type','id'])){
      const i=marks.findIndex(m=>m.id===id(change.id));if(i<0)throw Error('Marcação não encontrada.');marks.splice(i,1);
    }else throw Error('Operação inválida.');
    marks.sort((a,b)=>a.anchor.chapter-b.anchor.chapter||a.anchor.start-b.anchor.start||a.anchor.end-b.anchor.end||a.id.localeCompare(b.id));
    db.prepare('INSERT INTO preferences(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').run('epub.marks.v1.'+hash,JSON.stringify(marks));
    return marks;
  }
  // F3-05: local history, bound to validated content identity; no original is copied.
  const HISTORY='reading.history.v1',MAX_HISTORY=100;
  function readHistory(){
    const row=db.prepare('SELECT value FROM preferences WHERE key=?').get(HISTORY);
    if(!row)return [];
    const rows=JSON.parse(row.value);
    if(!Array.isArray(rows)||rows.length>MAX_HISTORY)throw Error('Histórico inválido.');
    const seen=new Set();
    return rows.map(r=>{
      if(!exact(r,['id','fingerprint','title','format','path','updatedAt','position','total'])||seen.has(id(r.id))||!['pdf','epub'].includes(r.format)||!isAbsolute(r.path)||r.path.startsWith('\\')||r.path.startsWith('//')||extname(r.path).toLowerCase()!=='.'+r.format||!Number.isFinite(Date.parse(r.updatedAt)))throw Error('Histórico inválido.');
      fingerprint(r.fingerprint);text(r.title,300,1);text(r.path,32767,1);checkedPosition(r.format,r.position,r.total);seen.add(r.id);return r;
    });
  }
  function checkedPosition(format,position,total){
    if(!Number.isFinite(position)||!Number.isSafeInteger(total)||total<1||total>1_000_000||position<1||position>total||!Number.isInteger(position))throw Error('Posição inválida.');
  }
  function saveReading(lease,position,total){
    const {fingerprint:fp,title,format,path}=lease;
    if(!['pdf','epub'].includes(format)||!isAbsolute(path)||path.startsWith('\\')||path.startsWith('//')||extname(path).toLowerCase()!=='.'+format)throw Error('Referência inválida.');
    fingerprint(fp);text(title,300,1);text(path,32767,1);checkedPosition(format,position,total);
    const rows=readHistory(),old=rows.find(x=>x.fingerprint===fp),r={id:old?.id??randomUUID(),fingerprint:fp,title,format,path,updatedAt:new Date().toISOString(),position,total};
    const next=[r,...rows.filter(x=>x.fingerprint!==fp)].slice(0,MAX_HISTORY);
    db.prepare('INSERT INTO preferences(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').run(HISTORY,JSON.stringify(next));return publicHistory(r);
  }
  function publicHistory({id,title,format,updatedAt,position,total}){return {id,title,format,updatedAt,position,total};}
  function listHistory(){return readHistory().map(publicHistory);}
  function getHistory(key){return readHistory().find(x=>x.id===id(key))??null;}
  function readingFor(hash){fingerprint(hash);const r=readHistory().find(x=>x.fingerprint===hash);return r?publicHistory(r):null;}
  function clearHistory(){db.prepare('DELETE FROM preferences WHERE key=?').run(HISTORY);return true;}
  function catalog(){
    const histories=new Map(readHistory().map(r=>[r.fingerprint,publicHistory(r)]));
    return db.prepare('SELECT id,fingerprint FROM library').all().map(r=>{
      const meta=libraryMetadata([r.id])[r.id];
      return {id:r.id,terms:meta?[meta.title,meta.author,meta.publisher,meta.subject,meta.language].join(' '):'',progress:histories.get(r.fingerprint)??null};
    });
  }
  return {saveReading,listHistory,getHistory,readingFor,clearHistory,catalog,listEpubMarks,changeEpubMarks,getPdfView,setPdfView,addLibrary,libraryMetadata,libraryOrganization,changeLibraryOrganization,listLibrary,getLibrary,removeLibrary,getEpubDirectory,setEpubDirectory,getEpubState,setEpubState,getPdfDirectory,setPdfDirectory,getPreferences,initPreferences,savePreferences,registerDocument,addAnnotation,listAnnotations,notebookRows,updateAnnotation,removeAnnotation,exportStudy,
    backupTo:filename=>{
      const pageCount=db.prepare('PRAGMA page_count').get().page_count,pageSize=db.prepare('PRAGMA page_size').get().page_size;
      if(pageCount*pageSize>256*1024*1024)throw Error('Banco acima de 256 MiB.');
      db.prepare('VACUUM INTO ?').run(filename);
    },
    version:()=>db.prepare('SELECT sqlite_version() AS version').get().version,
    integrity:()=>db.prepare('PRAGMA quick_check').get().quick_check==='ok',
    close:()=>db.close()};
}
module.exports={openStore,prefs,DEFAULTS};
