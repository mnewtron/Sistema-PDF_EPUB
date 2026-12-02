"""F10-05: build a PRIVATE Windows candidate with a local, explicitly selected Inno Setup compiler."""
import argparse, json, shutil, subprocess, sys, tempfile, hashlib, re
from pathlib import Path
from gerenciar_instalacao import ancestors, require, digest, inventory, write_json, MANIFEST, MANAGER
from gerar_pacote import stage_payload, pe_x64, copy_file

NAME='MarcialReader_Setup_1.0.0_x64.exe'
CANDIDATE='MarcialReader'
REV='1.0.0'
def canonical(value):
    return json.dumps(value,ensure_ascii=False,sort_keys=True,separators=(',',':')).encode('utf-8')
def seal(target,project,windows):
    app=target/'resources/app'
    for name in (MANIFEST,MANAGER,'registro_pdf.py'):
        (target/name).unlink()
    write_json(app/'installation.json',{'product':CANDIDATE,'format':1,'revision':REV})
    copy_file(project/'LICENSE',target/'LICENSE-MarcialReader.txt')
    copy_file(project/'THIRD_PARTY_NOTICES.md',target/'THIRD_PARTY_NOTICES.md')
    copy_file(project/'resources/branding/marcialreader.ico',app/'resources/branding/marcialreader.ico')
    if windows:
        fw=Path(r'C:\Windows\Microsoft.NET\Framework64\v4.0.30319')
        csc=fw/'csc.exe'
        src=project/'scripts/shell-thumbnails/MarcialReaderThumbnails.cs'
        if csc.is_file() and src.is_file():
            r=subprocess.run([str(csc),'/nologo','/target:library','/platform:x64','/optimize+','/out:'+str(target/'MarcialReaderThumbnails.dll'),'/reference:'+str(fw/'System.Drawing.dll'),'/reference:'+str(fw/'System.IO.Compression.dll'),'/reference:'+str(fw/'System.Xml.dll'),str(src)],check=False)
            require(r.returncode==0,'Compilacao do provider de miniaturas falhou.')
    lock=json.loads((project/'package-lock.json').read_text(encoding='utf-8'))
    packages=[]
    for name,value in sorted(lock['packages'].items()):
        if name:packages.append({'path':name,'version':value.get('version'),'license':value.get('license'),'development':value.get('dev',False)})
    notes={'kind':'private-candidate-inventory-not-legal-clearance','publicRelease':'BLOCKED','appCoreVersion':'0.9.0','candidate':'1.0.0-rc.1','revision':REV,'npmLockSha256':digest(project/'package-lock.json'),'npmLockEntries':packages,'included':['Electron/Chromium','renderer bundle and local assets','yauzl/pend','synthetic fixtures','private editor runtime (verified against F5-01 inventory)' if windows else 'Linux rehearsal excludes private runtime'],'excluded':['Tesseract','external security runtime','semantic runtime and model','generative runtime and model','user databases and documents'],'noticesStatus':'preliminary; redistribution review pending'}
    (app/'docs/licencas').mkdir(parents=True,exist_ok=True)
    write_json(app/'docs/licencas/F10-05_Componentes_Candidato.json',notes)
    rows=inventory(target)
    build=hashlib.sha256(canonical(rows)).hexdigest()
    (target/'mr-candidate-build.txt').write_text(build+'\n',encoding='ascii')
    rows=inventory(target)
    write_json(target/'manifesto-candidato.json',{'format':1,'product':CANDIDATE,'revision':REV,'build':build,'files':rows})
    verify_candidate(target)
    return build
def verify_candidate(root,reference=None):
    ancestors(root)
    m=json.loads((root/'manifesto-candidato.json').read_text(encoding='utf-8'))
    require(set(m)=={'format','product','revision','build','files'} and m['format']==1 and m['product']==CANDIDATE and m['revision']==REV,'Manifesto candidato invalido.')
    if reference is not None:
        require((root/'manifesto-candidato.json').read_bytes()==reference.read_bytes(),'Manifesto instalado difere da referencia.')
    require(not (root/MANIFEST).exists(),'Manifesto legado inesperado.')
    rows=inventory(root); rows.pop('manifesto-candidato.json',None)
    if reference is not None:
        rows={n:v for n,v in rows.items() if not re.fullmatch(r'unins[0-9]{3}\.(exe|dat|msg)',n,re.I)}
    require(rows==m['files'],'Inventario candidato divergente.')
    require((root/'mr-candidate-build.txt').read_text().strip()==m['build'],'Identificador build divergente.')
    original={n:v for n,v in rows.items() if n!='mr-candidate-build.txt'}
    require(hashlib.sha256(canonical(original)).hexdigest()==m['build'],'Hash dos componentes divergente.')
    return m
def stage(project,target,windows=True):
    stage_payload(project,target,windows=windows)
    return seal(target,project,windows)
def build(project,out,compiler):
    require(sys.platform=='win32' and sys.maxsize>2**32,'Execute em Python Windows x64.')
    require(compiler.name.casefold()=='iscc.exe' and compiler.is_file(),'Informe ISCC.exe oficial instalado.')
    require(not out.is_relative_to(project) and not out.exists(),'Destino novo fora do projeto obrigatorio.')
    ancestors(out.parent);out.mkdir(parents=True,exist_ok=False)
    with tempfile.TemporaryDirectory(prefix='mr-f1005-',dir=out.parent) as d:
        work=Path(d);payload=work/'payload';payload.mkdir()
        buildid=stage(project,payload)
        compilerHash=digest(compiler)
        script=project/'scripts/installer/MarcialReader_F10.iss'
        result=subprocess.run([str(compiler),'/DPayload='+str(payload),'/DOutDir='+str(work),'/DBuildId='+buildid,str(script)],check=False)
        require(result.returncode==0,'Compilacao Inno Setup falhou.')
        exe=work/NAME
        require(exe.is_file() and exe.stat().st_size>1024*1024,'Setup ausente ou incompleto.')
        with exe.open('rb') as f:require(f.read(2)==b'MZ','Setup nao e PE.')
        verify_candidate(payload)
        copy_file(exe,out/NAME)
        copy_file(payload/'manifesto-candidato.json',out/'manifesto-candidato.json')
        copy_file(payload/'resources/app/docs/licencas/F10-05_Componentes_Candidato.json',out/'componentes.json')
        report={'approved':True,'version':'1.0.0','license':'Apache-2.0','coreVersion':'1.0.0','revision':REV,'build':buildid,'sha256':digest(out/NAME),'bytes':(out/NAME).stat().st_size,'compilerSha256':compilerHash,'publicRelease':'NON_COMMERCIAL_READY','windowsInstallation':'PENDING','signature':'UNSIGNED'}
        write_json(out/'relatorio-build.json',report)
        (out/(NAME+'.sha256')).write_text(report['sha256']+'\n',encoding='ascii')
        print(json.dumps(report));print('F10-05_SETUP: true')
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--projeto',type=Path);p.add_argument('--saida',type=Path);p.add_argument('--iscc',type=Path);p.add_argument('--verificar-instalacao',type=Path);p.add_argument('--manifesto',type=Path)
    a=p.parse_args()
    try:
        if a.verificar_instalacao:
            require(a.manifesto is not None,'Manifesto de referencia obrigatorio.')
            m=verify_candidate(a.verificar_instalacao.absolute(),a.manifesto.absolute())
            print('F10-05_INVENTARIO_INSTALADO: MATCH | '+m['build'])
        else:
            require(all([a.projeto,a.saida,a.iscc]),'Projeto, saida e ISCC obrigatorios.')
            build(a.projeto.absolute(),a.saida.absolute(),a.iscc.absolute())
    except Exception as e:print('INTERROMPIDO:',e,file=sys.stderr);sys.exit(1)
