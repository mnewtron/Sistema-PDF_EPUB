const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');const {validateArchive,limits}=require('../electron/archive.cjs');
const read=name=>fs.readFileSync(path.join(__dirname,'../fixtures',name));
for(const version of [2,3])test(`Aceita estrutura EPUB ${version} de teste`,async()=>{const r=await validateArchive(read(`MarcialReader_teste_epub${version}.epub`));assert.ok(r.count>5);assert.ok(r.total<limits.expanded);});
test('Rejeita arquivo inválido',async()=>{await assert.rejects(validateArchive(read('invalido.epub')));});
test('Rejeita travessia de diretórios',async()=>{await assert.rejects(validateArchive(read('caminho_invalido.epub')));});
test('Rejeita entrada vazia',async()=>{await assert.rejects(validateArchive(Buffer.alloc(0)));});
