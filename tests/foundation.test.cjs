'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {ORIGIN, assetKey, CSP, webPreferences} = require('../src/main/security.cjs');
const pkg = require('../package.json'), lock = require('../package-lock.json');
test('nome e versão da fundação',()=>{assert.equal(pkg.productName,'MarcialReader');assert.equal(pkg.version,'0.4.0');assert.equal(pkg.private,true);assert.equal(lock.version,pkg.version);assert.equal(lock.packages[''].version,pkg.version);});
test('dependências diretas fixadas no lock',()=>{
  for(const [n,v] of Object.entries({...pkg.dependencies,...pkg.devDependencies})){
    assert.match(v,/^\d+\.\d+\.\d+$/);
    assert.equal(lock.packages['node_modules/'+n].version,v);
  }
  for(const [n,v] of Object.entries(lock.packages))if(n){
    assert.match(v.resolved,/^https:\/\/registry\.npmjs\.org\//);
    assert.match(v.integrity,/^sha(512|1)-/);
  }
});
test('origem local e ativos compilados aceitos',()=>{
  assert.equal(assetKey(ORIGIN),'index.html');
  assert.equal(assetKey('marcialreader://app/assets/index-aBc_12.js'),'assets/index-aBc_12.js');
  assert.equal(assetKey('marcialreader://app/assets/index-aBc_12.css'),'assets/index-aBc_12.css');
});
test('caminhos livres e outros protocolos negados',()=>{
  for(const u of ['file:///C:/Windows/a','https://app/index.html','marcialreader://outro/index.html','marcialreader://app/package.json','marcialreader://app/assets/x.exe','marcialreader://app/assets/%2findex.js','marcialreader://app/assets/nested/x.js','marcialreader://app/index.html?x=1','marcialreader://app/index.html#x','marcialreader://a@app/index.html','marcialreader://app:80/index.html','invalid'])assert.equal(assetKey(u),null,u);
});
test('opções de isolamento explícitas',()=>{
  assert.equal(webPreferences.contextIsolation,true);assert.equal(webPreferences.sandbox,true);
  assert.equal(webPreferences.nodeIntegration,false);assert.equal(webPreferences.webSecurity,true);
  assert.equal(webPreferences.webviewTag,false);
});
test('CSP restritiva',()=>{
  for(const directive of ["default-src 'none'","script-src 'self'","connect-src 'self'","frame-src 'none'","frame-ancestors 'none'","object-src 'none'"])assert.ok(CSP.includes(directive));
  assert.ok(!CSP.includes("'unsafe-eval'")&&!CSP.includes('unsafe-inline'));
});
