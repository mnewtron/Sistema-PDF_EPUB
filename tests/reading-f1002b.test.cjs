'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path');
const {readingSemantics,hasFixedLayout,SAFE_TAGS,DROP_TAGS}=require('../src/modules/epub/epub-model.ts');
const {readPdf,readEpub,MAX_FILE}=require('../src/main/pdf-service.cjs');
const {limits}=require('../src/main/epub-archive.cjs');
const {NAMES}=require('../src/main/quality-reading-f1002b.cjs');
const file=n=>path.resolve(__dirname,'../resources/fixtures',n);
const props=(tag,obj)=>readingSemantics(tag,n=>obj[n]??null);
test('F10-02B direção e idioma semânticos permitidos',()=>{assert.deepEqual(props('p',{dir:'RTL',lang:'ar'}),{dir:'rtl',lang:'ar'});assert.deepEqual(props('div',{dir:'auto','xml:lang':'pt-BR'}),{dir:'auto',lang:'pt-BR'});assert.deepEqual(props('span',{dir:'ltr',lang:'zh-Hant-TW'}),{dir:'ltr',lang:'zh-Hant-TW'});});
test('F10-02B direção, idioma e atributos arbitrários descartados',()=>{assert.deepEqual(props('p',{dir:'wrong',lang:'a b',style:'color:red',onclick:'void 0',src:'external',id:'a'}),{});assert.deepEqual(props('p',{lang:'x'.repeat(100)}),{});});
test('F10-02B tabelas mescladas e cabeçalhos semânticos',()=>assert.deepEqual(props('th',{colspan:'2',rowspan:'3',scope:'rowgroup'}),{colSpan:2,rowSpan:3,scope:'rowgroup'}));
test('F10-02B limites conservadores de tabelas e escopo',()=>{for(const v of ['0','-1','1e2','33','1.5','999999',' 2','02'])assert.deepEqual(props('td',{colspan:v,rowspan:v,scope:'row'}),{});assert.deepEqual(props('p',{rowspan:'2',colspan:'2',scope:'row'}),{});});
test('F10-02B tags semânticas sem expandir conteúdo ativo',()=>{for(const n of ['bdi','bdo','tfoot'])assert.ok(SAFE_TAGS.has(n));for(const n of ['script','iframe','style','object','svg','audio','video']){assert.ok(DROP_TAGS.has(n));assert.ok(!SAFE_TAGS.has(n));}});
test('F10-02B PDF 1.7 e 2.0 admitidos, duas páginas, originais intactos',async()=>{for(const [i,v] of [[0,'1.7'],[1,'2.0']]){const p=file(NAMES[i]),before=await fs.readFile(p);assert.equal(before.subarray(0,8).toString(),'%PDF-'+v);assert.match(before.toString('latin1'),/\/Count 2\b/);assert.match(before.toString('latin1'),/\/Subtype \/Image/);assert.match(before.toString('latin1'),/\/Rotate 90/);assert.deepEqual(Buffer.from(await readPdf(p,MAX_FILE)),before);assert.deepEqual(await fs.readFile(p),before);}});
test('F10-02B corpus EPUB 2/3 e layout fixo entra somente pela validação ZIP',async()=>{for(const n of NAMES.slice(2)){const p=file(n),before=await fs.readFile(p);assert.deepEqual(await readEpub(p,limits.compressed),before);assert.deepEqual(await fs.readFile(p),before);}});

test('F10-02B layout fixo global e por capítulo não interpretados como refluíveis',()=>{assert.equal(hasFixedLayout('pre-paginated',[]),true);assert.equal(hasFixedLayout('reflowable',[['rendition:layout-pre-paginated']]),true);assert.equal(hasFixedLayout('reflowable',[['page-spread-left']]),false);});
