"""SEC-003A: inventário local de versões, binários e avisos de terceiros.
Apenas leitura de pacotes instalados/builds; sem rede, sem instalar, sem abrir documentos.
"""
from datetime import datetime, timezone
import hashlib
import importlib.metadata as md
import json
from pathlib import Path, PurePosixPath
import platform
import re
import sqlite3
import ssl
import sys
from zipfile import ZipFile, ZIP_DEFLATED

HERE = Path(__file__).resolve().parent
POC = HERE.parent
NOTICE_WORDS = ('license', 'licence', 'copying', 'notice', 'copyright', 'third_party', 'third-party', 'thirdparty')
NATIVE_SUFFIXES = {'.dll', '.exe', '.so', '.dylib', '.pyd', '.node', '.wasm', '.pak', '.dat', '.bin', '.asar'}
ASSET_SUFFIXES = {'.woff','.woff2','.ttf','.otf','.pfb','.icc','.icm','.bcmap','.wasm'}
MAX_NOTICE = 20 * 1024 * 1024
MAX_NOTICE_TOTAL = 80 * 1024 * 1024

def sha256(path):
    h=hashlib.sha256()
    with path.open('rb') as f:
        for chunk in iter(lambda:f.read(1024*1024),b''):h.update(chunk)
    return h.hexdigest()

def relative_path(value):
    value=str(value)
    if not value or '\\' in value or '\x00' in value or ':' in value:
        raise ValueError('Caminho relativo inválido')
    p=PurePosixPath(value)
    if p.is_absolute() or '..' in p.parts or not p.parts:
        raise ValueError('Caminho relativo inválido')
    return p.as_posix()

def within(root, rel):
    rel=relative_path(rel)
    base=root.resolve()
    p=(root/rel).resolve()
    if not p.is_relative_to(base):
        raise ValueError('Caminho fora da pasta autorizada')
    return p

def notice_name(path):
    n=path.name.lower()
    return (any(w in n for w in NOTICE_WORDS) or n=='license.terms') and path.suffix.lower() not in {'.js','.mjs','.cjs','.ts','.map','.py','.pyc','.json','.dll','.exe','.wasm','.so','.node','.asar'}

def dist_notice(rel):
    p=PurePosixPath(rel)
    return notice_name(p) or any(part.lower() in ('licenses','licences','build_licenses','license','licence') for part in p.parts[:-1])

def read_json(path):
    return json.loads(path.read_text(encoding='utf-8-sig'))

def file_record(p, label):
    return {'arquivo':label,'bytes':p.stat().st_size,'sha256':sha256(p)}

class Evidence:
    def __init__(self, archive):
        self.archive=archive;self.records=[];self.warnings=[];self.total=0;self.names=set()
    def add(self,root,rel,category):
        try:
            rel=relative_path(rel);p=within(root,rel);name=relative_path('avisos/'+category+'/'+rel)
            if not p.is_file():return None
            if name in self.names:return name
            size=p.stat().st_size
            if size<=0 or size>MAX_NOTICE or self.total+size>MAX_NOTICE_TOTAL:
                self.warnings.append({'arquivo':name,'motivo':'vazio ou limite de coleta de avisos'});return None
            data=p.read_bytes()
            rec={'arquivo':name,'bytes':len(data),'sha256':hashlib.sha256(data).hexdigest()}
            self.archive.writestr(name,data);self.total+=len(data);self.names.add(name);self.records.append(rec)
            return name
        except (OSError,ValueError) as exc:
            self.warnings.append({'arquivo':str(rel),'motivo':type(exc).__name__});return None

def root_notices(root,evidence,category):
    if not root.is_dir():return []
    names=[]
    for child in sorted(root.iterdir()):
        if child.is_file() and notice_name(child):
            if result:=evidence.add(root,child.name,category):names.append(result)
    return names

def recursive_notices(root,evidence,category):
    if not root.is_dir():return []
    names=[]
    for path in sorted(root.rglob('*')):
        if path.is_file() and dist_notice(path.relative_to(root).as_posix()):
            if result:=evidence.add(root,path.relative_to(root).as_posix(),category):names.append(result)
    return names

def listed_license(meta):
    value=meta.get('license')
    if isinstance(value,str):return value
    if isinstance(value,dict):return value.get('type')
    return None

def collect_npm(root,reader,evidence):
    report={'leitor':reader,'completo':False,'pacotes':[],'alertas':[]}
    lock_file=root/'package-lock.json';manifest_file=root/'package.json'
    if not lock_file.is_file() or not manifest_file.is_file():
        report['alertas'].append('package.json ou package-lock.json ausente');return report
    manifest=read_json(manifest_file);lock=read_json(lock_file);packages=lock.get('packages')
    if not isinstance(packages,dict):report['alertas'].append('Lock sem mapa packages');return report
    report['lock']=file_record(lock_file,'package-lock.json')
    report['manifesto']=file_record(manifest_file,'package.json')
    report['diretas']={'runtime':manifest.get('dependencies',{}),'desenvolvimento':manifest.get('devDependencies',{}),'overrides':manifest.get('overrides',{})}
    for rel,entry in sorted(packages.items()):
        if not rel:continue
        if not isinstance(entry,dict):report['alertas'].append('Entrada não reconhecida');continue
        if not rel.startswith('node_modules/') or '/' not in rel:
            report['alertas'].append('Entrada não é dependência node_modules');continue
        try: folder=within(root,rel)
        except ValueError:report['alertas'].append('Caminho de dependência não autorizado');continue
        item={'caminho':rel,'versao_lock':entry.get('version'),'licenca_lock':listed_license(entry),'dev':bool(entry.get('dev')),'opcional':bool(entry.get('optional')),'installed':False,'avisos':[]}
        mp=folder/'package.json'
        if mp.is_file():
            # Metadados somente; não executa código npm.
            try:
                actual=read_json(within(root,mp.relative_to(root.resolve()).as_posix()))
                item.update(installed=True,nome=actual.get('name'),versao_instalada=actual.get('version'),licenca_instalada=listed_license(actual))
                item['avisos']=root_notices(folder,evidence,'npm/'+reader+'/'+rel)
                if item['versao_instalada']!=item['versao_lock']:report['alertas'].append('Versão divergente: '+rel)
                if not item['licenca_instalada']:report['alertas'].append('Licença instalada sem declaração: '+rel)
                if not item['avisos']:report['alertas'].append('Aviso na raiz não localizado: '+rel)
            except (OSError,ValueError,TypeError) as exc:report['alertas'].append('Metadado ilegível: '+rel);item['erro']=type(exc).__name__
        elif not item['opcional']:report['alertas'].append('Dependência não localizada: '+rel)
        report['pacotes'].append(item)
    electron=root/'node_modules/electron/dist'
    report['electron']={'avisos':root_notices(electron,evidence,'electron/'+reader),'binaries':[]}
    ver=electron/'version'
    if ver.is_file():report['electron']['version_file']=ver.read_text(encoding='utf-8',errors='replace').strip()[:120]
    if electron.is_dir():
        for p in sorted(electron.iterdir()):
            if p.is_file() and (p.suffix.lower() in NATIVE_SUFFIXES or p.name=='electron'):
                report['electron']['binaries'].append(file_record(within(electron,p.name),p.name))
    pdfjs=root/'node_modules/pdfjs-dist'
    if reader=='pdf':
        report['pdfjs_avisos']=root_notices(pdfjs,evidence,'pdfjs/pacote')
        for sub in ('cmaps','standard_fonts','wasm','iccs'):
            report['pdfjs_avisos']+=recursive_notices(pdfjs/sub,evidence,'pdfjs/pacote/'+sub)
    dist=root/'dist'
    report['build']={'avisos':recursive_notices(dist,evidence,'build/'+reader),'arquivos':[]}
    if dist.is_dir():
        for p in sorted(dist.rglob('*')):
            if p.is_file() and (p.suffix.lower() in ASSET_SUFFIXES or p.suffix.lower() in ('.html','.js','.mjs','.css')):
                rel=p.relative_to(dist).as_posix()
                report['build']['arquivos'].append(file_record(within(dist,rel),rel))
    report['contagens']={'lock':len(report['pacotes']),'instalados':sum(x['installed'] for x in report['pacotes']),'opcionais_ausentes':sum(not x['installed'] and x['opcional'] for x in report['pacotes'])}
    report['completo']=bool(report['pacotes'] and report['electron']['binaries'] and (dist/'index.html').is_file())
    if not report['electron']['avisos']:report['alertas'].append('Avisos de distribuição Electron ausentes')
    if not report['build']['arquivos']:report['alertas'].append('Build ausente ou vazio')
    return report

def collect_python(evidence, distributions=None):
    report={'python':platform.python_version(),'arch':platform.machine(),'sqlite':sqlite3.sqlite_version,'openssl':ssl.OPENSSL_VERSION,'distribuicoes':[],'runtime_avisos':[],'runtime_binarios':[],'pdfium':{},'alertas':[]}
    base=Path(sys.base_prefix)
    for name in ('LICENSE','LICENSE.txt','LICENSE.html'):
        if result:=evidence.add(base,name,'python/runtime'):report['runtime_avisos'].append(result)
    for sub in ('tcl','DLLs'):
        path=base/sub
        if sub=='tcl' and path.is_dir():
            report['runtime_avisos']+=recursive_notices(path,evidence,'python/tcl')
    for folder in (base,base/'DLLs'):
        if folder.is_dir():
            for p in sorted(folder.iterdir()):
                if p.is_file() and (p.name.startswith(('python','sqlite3','_sqlite3','libssl','libcrypto','tcl','tk')) and p.suffix.lower() in ('.dll','.pyd','.exe')):
                    report['runtime_binarios'].append(file_record(within(folder,p.name),p.relative_to(base).as_posix()))
    for d in sorted(distributions if distributions is not None else md.distributions(),key=lambda x:(x.metadata.get('Name') or '').lower()):
        name=d.metadata.get('Name') or 'desconhecida'
        safe_name=re.sub(r'[^a-zA-Z0-9_.-]','_',name)
        root=Path(d.locate_file('')).resolve()
        lic=d.metadata.get('License-Expression') or d.metadata.get('License')
        item={'nome':name,'versao':d.version,'licenca':str(lic)[:2000] if lic else None,'license_files_metadata':d.metadata.get_all('License-File') or [],'avisos':[]}
        for f in d.files or []:
            rel=f.as_posix()
            try:relative_path(rel)
            except ValueError:continue
            if dist_notice(rel):
                if value:=evidence.add(root,rel,'python/pacotes/'+safe_name):item['avisos'].append(value)
            if name.lower().replace('-','_')=='pypdfium2':
                if rel=='pypdfium2_raw/version.json':
                    report['pdfium']['version_info']=read_json(within(root,rel))
                if rel.startswith('pypdfium2_raw/') and PurePosixPath(rel).suffix.lower() in NATIVE_SUFFIXES:
                    report['pdfium'].setdefault('binarios',[]).append(file_record(within(root,rel),rel))
        if not item['avisos']:report['alertas'].append('Avisos não localizados: '+name)
        report['distribuicoes'].append(item)
    report['completo']=bool(report['pdfium'].get('version_info') and report['pdfium'].get('binarios'))
    return report

def run(poc,out):
    data={'versao':'SEC-003A-1','utc':datetime.now(timezone.utc).isoformat(),'escopo':'inventário instalado e candidatos à distribuição; não é licença aprovada, SBOM final ou auditoria de vulnerabilidades','leitores':{},'python':{}}
    with ZipFile(out,'w',compression=ZIP_DEFLATED,compresslevel=6) as z:
        evidence=Evidence(z)
        for reader in ('pdf','epub'):
            print('Inventariando',reader.upper(),flush=True)
            try:data['leitores'][reader]=collect_npm(poc/('f0-05-'+reader),reader,evidence)
            except (OSError,ValueError,TypeError) as exc:data['leitores'][reader]={'completo':False,'erro':type(exc).__name__}
        print('Inventariando Python/PDFium...',flush=True)
        try:data['python']=collect_python(evidence)
        except (OSError,ValueError,TypeError) as exc:data['python']={'completo':False,'erro':type(exc).__name__}
        data['avisos']=evidence.records;data['alertas_coleta']=evidence.warnings
        data['coleta_completa']=all(data['leitores'][r].get('completo') for r in ('pdf','epub')) and data['python'].get('completo',False)
        z.writestr('inventario.json',json.dumps(data,indent=2,ensure_ascii=False))
    return data

def main():
    out=HERE/'saida';out.mkdir(exist_ok=True)
    path=out/('sec003_'+datetime.now(timezone.utc).strftime('%Y%m%d_%H%M%S_%f')+'.zip')
    data=run(POC,path)
    for reader,value in data['leitores'].items():print(reader,':',value.get('contagens',{}),'coleta',value.get('completo'))
    print('Avisos coletados:',len(data['avisos']))
    print('Coleta completa:',data['coleta_completa'])
    print('Envie:',path.name)
    return 0 if data['coleta_completa'] else 1

if __name__=='__main__':sys.exit(main())
