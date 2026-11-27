'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const m=require('../src/renderer/shell-model.ts');
test('tema claro e painel padrão',()=>assert.deepEqual(m.readPreferences(null),m.defaults));
test('preferências inválidas são normalizadas',()=>{assert.deepEqual(m.readPreferences('bad'),m.defaults);assert.deepEqual(m.readPreferences('{"theme":"x","panel":1,"toolbar":false,"compact":null}'),{...m.defaults,toolbar:false});});
test('preferências válidas preservadas',()=>{const p={theme:'dark',panel:false,toolbar:false,compact:false};assert.deepEqual(m.readPreferences(JSON.stringify(p)),p);});
test('alternâncias independentes',()=>{const p=m.toggle(m.toggle(m.defaults,'panel'),'toolbar');assert.equal(p.panel,false);assert.equal(p.toolbar,false);assert.equal(p.theme,'light');assert.equal(m.toggle(p,'panel').toolbar,false);});
test('alternar tema e compactação não mexe em painel',()=>{const p=m.toggle(m.toggle(m.defaults,'theme'),'compact');assert.deepEqual(p,{theme:'dark',compact:false,toolbar:true,panel:true});});
test('F7/F8 e ignora modificadores/repetições/campos editáveis',()=>{assert.equal(m.shortcut('F7',false,false,false),'panel');assert.equal(m.shortcut('F8',false,false,false),'toolbar');for(const opts of [[true,false,false],[false,true,false],[false,false,true]])assert.equal(m.shortcut('F8',...opts),null);assert.equal(m.shortcut('F6',false,false,false),null);});
test('cinco áreas e limite',()=>{let s=m.newWorkspace();for(let i=0;i<5;i++)s=m.addArea(s);assert.equal(s.areas.length,5);assert.equal(s.active,5);assert.equal(m.addArea(s),s);});
test('seleção válida e inválida',()=>{const s=m.addArea(m.newWorkspace());assert.equal(m.selectArea(s,0).active,0);assert.equal(m.selectArea(s,999),s);});
test('fechar aba inativa mantém ativa',()=>{const s=m.addArea(m.addArea(m.newWorkspace()));const t=m.closeArea(s,1);assert.equal(t.active,2);assert.equal(t.areas.length,1);});
test('fechar aba ativa e retornar ao início',()=>{const s=m.addArea(m.addArea(m.newWorkspace()));const t=m.closeArea(s,2);assert.equal(t.active,1);assert.equal(m.closeArea(t,1).active,0);});
test('fechar outras preserva aba escolhida',()=>{const s=m.addArea(m.addArea(m.newWorkspace()));const t=m.closeOthers(s,1);assert.deepEqual(t.areas,[{id:1,title:'Área 1'}]);assert.equal(t.active,1);});
test('fechar tudo mantém Início e identidade não reciclada',()=>{const s=m.addArea(m.newWorkspace());const t=m.closeAll(s);assert.deepEqual(t.areas,[]);assert.equal(t.active,0);assert.equal(m.addArea(t).active,2);});

test('Escape fecha primeiro o menu contextual e depois a busca; sem painel livre para anotações',()=>{
 assert.equal(m.escapeAction('Escape',false,false,false,true,true),'menu');
 assert.equal(m.escapeAction('Escape',false,false,false,false,true),'search');
 assert.equal(m.escapeAction('Escape',false,false,false,false,false),null);
});
test('Escape repetido, modificado, composição e outras teclas não fecham superfícies',()=>{
 assert.equal(m.escapeAction('Escape',true,false,false,false,true),null);
 assert.equal(m.escapeAction('Escape',false,true,false,true,true),null);
 assert.equal(m.escapeAction('Escape',false,false,true,true,true),null);
 assert.equal(m.escapeAction('F8',false,false,false,true,true),null);
});

const {keyboardAction,cycleIndex,SHORTCUTS}=require('../src/renderer/accessibility.ts');
test('F1, F6 e Ctrl+Tab: atalhos explícitos, avanço e retorno',()=>{
 assert.equal(keyboardAction('F1',false,false,false,false,false,false,false),'help');
 assert.equal(keyboardAction('F6',false,false,false,false,false,false,false),'zone-next');
 assert.equal(keyboardAction('F6',false,true,false,false,false,false,false),'zone-prev');
 assert.equal(keyboardAction('Tab',true,false,false,false,false,false,false),'tab-next');
 assert.equal(keyboardAction('Tab',true,true,false,false,false,false,false),'tab-prev');
 assert.ok(SHORTCUTS.some(([k])=>k.includes('F6')));
});
test('atalhos de acessibilidade não interceptam composição, repetição, diálogos ou combinações indevidas',()=>{
 for(const flags of [[false,false,false,false,true,false,false],[false,false,false,false,false,true,false],[false,false,false,false,false,false,true],[false,false,true,false,false,false,false],[false,false,false,true,false,false,false],[true,false,false,false,false,false,false]])assert.equal(keyboardAction('F6',...flags),null);
 assert.equal(keyboardAction('Tab',false,false,false,false,false,false,false),null);
 assert.equal(keyboardAction('F1',false,true,false,false,false,false,false),null);
});
test('ciclo de foco/abas: contorno, direção inversa, vazio e foco ausente',()=>{
 assert.equal(cycleIndex(4,3,1),0);assert.equal(cycleIndex(4,0,-1),3);
 assert.equal(cycleIndex(4,-1,1),0);assert.equal(cycleIndex(4,-1,-1),3);
 assert.equal(cycleIndex(0,0,1),-1);assert.equal(cycleIndex(1,0,1),0);
});
test('contraste de tokens essenciais em ambos os temas (texto 4,5:1, foco/limites de controle 3:1)',()=>{
 const css=require('node:fs').readFileSync(require('node:path').join(__dirname,'../src/renderer/tokens.css'),'utf8');
 const luminance=hex=>{const [r,g,b]=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);return .2126*r+.7152*g+.0722*b;};
 const contrast=(x,y)=>{const a=luminance(x),b=luminance(y);return (Math.max(a,b)+.05)/(Math.min(a,b)+.05);};
 for(const block of css.match(/:root[^{}]*\{[^}]*\}/g)){
  const v=Object.fromEntries([...block.matchAll(/--([\w-]+):\s*(#[\da-f]{6})(?![\da-f])/gi)].map(m=>[m[1],m[2]]));
  for(const [a,b,min] of [['text','card',4.5],['muted','card',4.5],['text','surface',4.5],['primary','card',4.5],['on-primary','primary',4.5],['nav-text','nav',4.5],['nav-muted','nav',4.5],['focus','card',3],['focus','surface',3],['control-border','card',3],['control-border','surface',3]])assert.ok(contrast(v[a],v[b])>=min,a+' '+b+' '+contrast(v[a],v[b]));
 }
});
