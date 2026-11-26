const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const os=require('node:os');
const path=require('node:path');
const {createDirectoryPreference}=require('../electron/directory-preference.cjs');
async function setup(t){
  const base=await fs.mkdtemp(path.join(os.tmpdir(),'mr-pref-'));
  t.after(()=>fs.rm(base,{recursive:true,force:true}));
  const profile=path.join(base,'profile');const docs=path.join(base,'docs');const books=path.join(base,'books');
  await fs.mkdir(docs);await fs.mkdir(books);
  return {profile,docs,books};
}
test('primeira abertura usa pasta padrão',async t=>{const {profile,docs}=await setup(t);assert.equal(await createDirectoryPreference(profile).get(docs),docs);});
test('memoriza a pasta selecionada durante a sessão e após reiniciar',async t=>{const {profile,docs,books}=await setup(t);const pref=createDirectoryPreference(profile);await pref.remember(path.join(books,'a.epub'));assert.equal(await pref.get(docs),books);assert.equal(await createDirectoryPreference(profile).get(docs),books);assert.deepEqual(JSON.parse(await fs.readFile(path.join(profile,'last-epub-directory.json'),'utf8')),{directory:books});});
test('pasta removida usa alternativa existente',async t=>{const {profile,docs,books}=await setup(t);const pref=createDirectoryPreference(profile);await pref.remember(path.join(books,'a.epub'));await fs.rmdir(books);assert.equal(await pref.get(docs),docs);assert.equal(await createDirectoryPreference(profile).get(docs),docs);});
test('preferência corrompida ou caminho relativo não impede abertura',async t=>{const {profile,docs}=await setup(t);await fs.mkdir(profile);const f=path.join(profile,'last-epub-directory.json');for(const data of ['{','{"directory":"relative"}','null']){await fs.writeFile(f,data);assert.equal(await createDirectoryPreference(profile).get(docs),docs);}});
test('nova seleção substitui anterior e ausência de seleção não altera preferência',async t=>{const {profile,docs,books}=await setup(t);const pref=createDirectoryPreference(profile);await pref.remember(path.join(books,'a.epub'));await pref.remember(path.join(docs,'b.epub'));await pref.remember(null);assert.equal(await createDirectoryPreference(profile).get(books),docs);});
test('sem pasta alternativa válida, deixa o sistema decidir',async t=>{const {profile,docs}=await setup(t);await fs.rmdir(docs);assert.equal(await createDirectoryPreference(profile).get(docs),undefined);});
test('falha de gravação não impede lembrança durante a sessão',async t=>{const {profile,docs,books}=await setup(t);await fs.writeFile(profile,'not a directory');const pref=createDirectoryPreference(profile);await pref.remember(path.join(books,'a.epub'));assert.equal(await pref.get(docs),books);});
