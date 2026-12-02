"""Build offline Windows x64 laboratory payload from the already validated local build."""
import argparse
import json
import os
import shutil
import stat
import struct
import sys
import tempfile
import zipfile
from pathlib import Path
from gerenciar_instalacao import (PRODUCT, MANIFEST, EXE, MANAGER, require, plain, ancestors, relative, inventory, digest, write_json, verify, MAX_BYTES)

def copy_file(source, target):
    require(stat.S_ISREG(plain(source).st_mode),'Arquivo invalido: '+source.name)
    target.parent.mkdir(parents=True,exist_ok=True)
    require(not target.exists(),'Arquivo de destino duplicado.')
    shutil.copyfile(source,target)
    if sys.platform!='win32':shutil.copymode(source,target)

def tree(source, target, omit=lambda rel:False):
    ancestors(source)
    for f in sorted(source.iterdir()):
        if omit(f.name): continue
        mode=plain(f).st_mode
        if stat.S_ISDIR(mode):
            tree(f,target/f.name,lambda n:omit(f.name+'/'+n))
        else:copy_file(f,target/f.name)

def pe_x64(binary):
    with binary.open('rb') as f:
        require(f.read(2)==b'MZ','Electron nao e executavel Windows.')
        f.seek(60); pos=struct.unpack('<I',f.read(4))[0]; f.seek(pos)
        require(f.read(6)==b'PE\x00\x00\x64\x86','Electron nao e Windows x64.')

def stage_payload(project, target, windows=True):
    # windows=False is internal to the Linux development rehearsal only.
    electron=project/'node_modules/electron/dist'
    exe=electron/('electron.exe' if windows else 'electron')
    if windows: pe_x64(exe)
    require((electron/'version').read_text().strip().lstrip('v')=='45.5.0','Electron divergente.')
    for name in ['LICENSE','LICENSES.chromium.html']:require((electron/name).is_file(),'Avisos Electron ausentes.')
    tree(electron,target,lambda n:n in ('electron.exe','electron','resources/default_app.asar'))
    source_hash=digest(exe)
    copy_file(exe,target/EXE)
    if windows:
        from icone_executavel import apply_icon
        result=apply_icon(target/EXE,project/'resources/branding/marcialreader.ico')
        pe_x64(target/EXE)
        require(digest(exe)==source_hash,'Electron original alterado.')
        print('F9-04_R2_ICONE_PE: '+json.dumps(result),flush=True)
    if not windows:(target/EXE).chmod(0o755)
    app=target/'resources/app'
    app.mkdir(parents=True,exist_ok=False)
    source_pkg=json.loads((project/'package.json').read_text(encoding='utf-8'))
    require(source_pkg['version'] in ('0.9.0','1.0.0') and source_pkg['devDependencies']['electron']=='45.5.0','Versao divergente.')
    write_json(app/'package.json',{'name':'marcialreader','productName':'MarcialReader','version':source_pkg['version'],'license':'Apache-2.0','main':'src/main/main.cjs','private':True})
    write_json(app/'installation.json',{'product':PRODUCT,'format':1,'revision':'1.20'})
    tree(project/'dist',app/'dist')
    tree(project/'src/main',app/'src/main',lambda n: any(part.startswith(('focus-','measure-','__pycache__','quality-run-focus')) for part in n.split('/')) or n.endswith('.pyc'))
    tree(project/'src/preload',app/'src/preload')
    tree(project/'resources/fixtures',app/'resources/fixtures')
    tree(project/'resources/quality',app/'resources/quality')
    tree(project/'docs/licencas',app/'docs/licencas')
    for module,version,files in [('yauzl','3.4.0',['package.json','LICENSE','index.js','crc32.js','fd-slicer.js']),('pend','1.2.0',['package.json','LICENSE','index.js'])]:
        src=project/'node_modules'/module
        require(json.loads((src/'package.json').read_text(encoding='utf-8'))['version']==version,'Dependencia divergente.')
        for name in files:copy_file(src/name,app/'node_modules'/module/name)
    for module in ['react','react-dom','pdfjs-dist','epubjs']:
        source=project/'node_modules'/module
        notices=[p for p in source.iterdir() if p.is_file() and p.name.lower().startswith(('license','notice','copying'))]
        require(notices,'Aviso ausente: '+module)
        for notice in notices:copy_file(notice,app/'docs/licencas/npm'/module/notice.name)
    if windows:
        # Private runtime is copied, not relocated or edited. External security/AI/OCR remain untouched.
        base=project/'saida/editor-f501'
        rows=json.loads((project/'resources/quality/runtime-f501-manifest.json').read_text(encoding='utf-8'))['files']
        expected={relative(r['name']):{'bytes':r['bytes'],'sha256':r['sha256']} for r in rows}
        require(inventory(base)==expected,'Runtime privado nao corresponde ao inventario aprovado.')
        for name in expected:copy_file(base/name,app/'saida/editor-f501'/name)
    copy_file(project/'scripts/installer'/MANAGER,target/MANAGER)
    copy_file(project/'scripts/installer/registro_pdf.py',target/'registro_pdf.py')
    m={'format':1,'product':PRODUCT,'version':'0.9.0','revision':'1.20','files':inventory(target)}
    write_json(target/MANIFEST,m)
    verify(target)
    return m

def build(project, output):
    ancestors(project); require(project.is_dir(),'Projeto ausente.')
    require(sys.platform=='win32' and 'Revisão 1.20' in (project/'PROJECT_STATE.md').read_text(encoding='utf-8'),'Windows com revisao F9-04 obrigatorio.')
    require(not output.exists() and not output.is_relative_to(project),'ZIP novo deve estar fora do projeto.')
    ancestors(output.parent); output.parent.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory(prefix='mr-f904-',dir=output.parent) as d:
        target=Path(d)/'payload'; target.mkdir()
        m=stage_payload(project,target)
        zip_path=Path(d)/'payload.zip'
        with zipfile.ZipFile(zip_path,'x',compression=zipfile.ZIP_DEFLATED,compresslevel=3) as z:
            for name in sorted([*m['files'],MANIFEST]):z.write(target/name,name)
        # Exclusive destination; no replacement of user files.
        with zip_path.open('rb') as source,output.open('xb') as dest:shutil.copyfileobj(source,dest,1024*1024)
    print(json.dumps({'approved':True,'revision':'1.20','files':len(m['files']),'bytes':output.stat().st_size,'sha256':digest(output)}))
    print('F9-04_PACOTE: true')

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--projeto',required=True,type=Path);p.add_argument('--saida',required=True,type=Path)
    a=p.parse_args()
    try:build(a.projeto.absolute(),a.saida.absolute())
    except Exception as e:print('INTERROMPIDO:',e,file=sys.stderr);sys.exit(1)
