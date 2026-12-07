'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {counts,ids}=require('../src/main/quality-menu.cjs');
const read=n=>fs.readFileSync(path.join(__dirname,'..',n),'utf8');
const source=read('src/renderer/main.tsx'),css=read('src/renderer/style.css').split('/* F9-01 / MR-041:')[1];
for(const [name,count] of Object.entries(counts))test('F9-01 preserva comandos e IDs em '+name,()=>{
 const line=source.split('\n').find(x=>x.includes("{ribbon==='"+name+"'"));
 assert.ok(line);assert.equal((line.match(/<Tool\b/g)||[]).length,count);
 assert.deepEqual([...line.matchAll(/<Tool\b[^\n]*?\bid="([^"]+)"[^\n]*?\/>/g)].map(x=>x[1]).sort(),ids[name].slice().sort());
});
test('F9-01 layout responsivo sem ocultar comandos',()=>{assert.ok(css.includes('.ribbon{display:flex;flex-wrap:wrap'));assert.ok(css.includes('white-space:normal'));assert.ok(css.includes('.layout-controls{flex-wrap:wrap;overflow:visible'));assert.ok(!/\.tool[^{}]*\{[^{}]*display:none/.test(css));});

test('F9-02 R1 reduz altura sem reduzir fonte dos comandos',()=>{
 const r=css.split('/* F9-02 R1:')[1];
 assert.match(r,/\.upper \.command-group \.tool\{[^}]*min-height:28px[^}]*font-size:12px/);
 assert.match(r,/\.expanded \.upper \.command-group \.tool\{min-height:32px/);
 assert.match(r,/\.upper \.ribbon\{padding:3px 8px;gap:4px/);
});
test('F9-02 R1 conserva quebra de linha e foco, sem recortar rótulos',()=>{
 const r=css.split('/* F9-02 R1:')[1];
 assert.match(r,/repeat\(auto-fit,minmax\(min\(100%,110px\),1fr\)\)/);
 assert.ok(!/overflow\s*:\s*hidden|display\s*:\s*none|line-clamp|text-overflow|outline\s*:\s*none|transform\s*:/.test(r));
});
test('aba Ferramentas de produção não expõe rótulos de laboratório',()=>{
 const line=source.split('\n').find(x=>x.includes("{ribbon==='Ferramentas'"));
 assert.ok(line);
 assert.doesNotMatch(line,/laborat[óo]rio/i);
 assert.doesNotMatch(source,/Laboratório restrito/i);
});
