"""MarcialReader F9-04: local, per-user, Windows x64 laboratory installer.
No downloads, elevation, forced process termination, or removal of user data.
"""
import argparse
import base64
import contextlib
import hashlib
import json
import os
import re
import shutil
import stat
import subprocess
import sys
import tempfile
import uuid
import zipfile
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0,str(Path(__file__).resolve().parent))

PRODUCT = 'MarcialReader-F9-Laboratorio'
MANIFEST = 'manifesto-instalacao.json'
EXE = 'MarcialReader.exe'
MANAGER = 'gerenciar_instalacao.py'
OWNER = 'MarcialReader-F9-04'
REG = r'Software\Microsoft\Windows\CurrentVersion\Uninstall\MarcialReader-F9-Laboratorio'
MAX_BYTES = 2 * 1024**3
MAX_FILES = 20000
class Refused(RuntimeError): pass

def require(ok, message):
    if not ok:
        raise Refused(message)

def digest(path):
    with path.open('rb') as f:
        return hashlib.file_digest(f, 'sha256').hexdigest()

def write_json(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2)+'\n', encoding='utf-8')

def plain(path):
    s=path.lstat()
    require(not stat.S_ISLNK(s.st_mode) and not (getattr(s,'st_file_attributes',0)&0x400), 'Link/reparse point recusado: '+path.name)
    return s

def ancestors(path):
    for p in [*reversed(path.parents),path]:
        if p.exists() or p.is_symlink():
            require(stat.S_ISDIR(plain(p).st_mode), 'Diretorio invalido: '+p.name)

def relative(name):
    require(isinstance(name,str) and 0<len(name)<=240 and not name.startswith('/') and '\\' not in name and ':' not in name, 'Caminho invalido.')
    parts=name.split('/')
    for part in parts:
        require(part not in ('','.','..') and not part.endswith((' ','.')) and not re.search(r'[<>:"|?*\x00-\x1f]',part), 'Componente de caminho invalido.')
        require(part.split('.')[0].upper() not in {'CON','PRN','AUX','NUL',*[f'COM{i}' for i in range(1,10)],*[f'LPT{i}' for i in range(1,10)]}, 'Nome reservado.')
    return name

def inventory(root):
    ancestors(root)
    out={}
    def visit(directory):
        for child in sorted(directory.iterdir()):
            s=plain(child)
            if stat.S_ISDIR(s.st_mode):
                visit(child)
            else:
                require(stat.S_ISREG(s.st_mode),'Arquivo especial recusado.')
                n=relative(child.relative_to(root).as_posix())
                if n!=MANIFEST:
                    require(len(out)<MAX_FILES,'Quantidade excessiva de arquivos.')
                    out[n]={'bytes':s.st_size,'sha256':digest(child)}
    visit(root)
    require(sum(v['bytes'] for v in out.values())<=MAX_BYTES,'Pacote excessivo.')
    return out

def parse_manifest(raw):
    require(len(raw)<=8*1024**2,'Manifesto excessivo.')
    m=json.loads(raw)
    require(set(m)=={'format','product','version','revision','files'} and m['format']==1 and m['product']==PRODUCT and m['version'] in ('0.9.0','1.0.0') and m['revision'] in ('1.18','1.19','1.20'),'Manifesto fora do escopo F9-04.')
    rows=m['files']
    require(m['revision']=='1.18' or 'registro_pdf.py' in rows,'Registro PDF ausente.')
    require(m['revision']!='1.20' or 'resources/app/dist/brand/marcialreader.png' in rows,'Logo ausente.')
    require(isinstance(rows,dict) and 0<len(rows)<=MAX_FILES and EXE in rows and MANAGER in rows and 'resources/app/installation.json' in rows and 'resources/app/package.json' in rows and 'resources/app/dist/index.html' in rows,'Manifesto incompleto.')
    seen=set(); total=0
    for name,row in rows.items():
        relative(name)
        require(name.casefold()!=MANIFEST.casefold() and name.casefold() not in seen,'Caminho duplicado.')
        seen.add(name.casefold())
        require(isinstance(row,dict) and set(row)=={'bytes','sha256'} and type(row['bytes']) is int and 0<=row['bytes']<=MAX_BYTES and isinstance(row['sha256'],str) and re.fullmatch('[a-f0-9]{64}',row['sha256']),'Inventario invalido.')
        total+=row['bytes']
    require(total<=MAX_BYTES,'Pacote excessivo.')
    return m

def verify(root):
    ancestors(root)
    require(root.is_dir(),'Instalacao ausente.')
    mf=root/MANIFEST
    s=plain(mf);require(stat.S_ISREG(s.st_mode) and s.st_size<=8*1024**2,'Manifesto ausente ou excessivo.')
    m=parse_manifest(mf.read_bytes())
    require(inventory(root)==m['files'],'Instalacao divergente; nada foi removido.')
    return m

def extract(package, target, expected):
    require(re.fullmatch('[a-fA-F0-9]{64}',expected or '') and digest(package)==expected.lower(),'SHA-256 do ZIP divergente.')
    with zipfile.ZipFile(package) as z:
        rows=z.infolist()
        require(len(rows)<=MAX_FILES+1,'ZIP excessivo.')
        names=set()
        for info in rows:
            n=relative(info.filename)
            require(not info.is_dir() and n.casefold() not in names and not stat.S_ISLNK(info.external_attr>>16) and not info.flag_bits&1,'Entrada ZIP invalida.')
            names.add(n.casefold())
        require(MANIFEST in z.namelist() and z.getinfo(MANIFEST).file_size<=8*1024**2,'Manifesto ausente.')
        raw=z.read(MANIFEST); m=parse_manifest(raw)
        require(set(z.namelist())==set(m['files'])|{MANIFEST},'Arquivos ZIP inesperados.')
        for name,row in m['files'].items():
            info=z.getinfo(name)
            require(info.file_size==row['bytes'],'Tamanho divergente.')
            p=target/name; p.parent.mkdir(parents=True,exist_ok=True)
            with z.open(info) as source,p.open('xb') as dest: shutil.copyfileobj(source,dest,1024*1024)
            require(digest(p)==row['sha256'],'Hash de arquivo divergente: '+name)
        (target/MANIFEST).write_bytes(raw)
    verify(target)

def ps(script, *args):
    # Arguments are passed via environment, not interpolated into PowerShell source.
    env=os.environ.copy()
    for i,value in enumerate(args): env['MR_INSTALL_ARG_'+str(i)]=str(value)
    exe=Path(os.environ['SystemRoot'])/'System32/WindowsPowerShell/v1.0/powershell.exe'
    proc=subprocess.run([str(exe),'-NoProfile','-NonInteractive','-EncodedCommand',base64.b64encode(script.encode('utf-16le')).decode('ascii')],env=env,capture_output=True,timeout=60)
    require(proc.returncode==0,'Operacao Windows recusada. Feche o MarcialReader instalado e confira os atalhos.')
    return proc.stdout

class WindowsIntegration:
    def __init__(self, root, start, scope='usuario'):
        import winreg
        self.root=root; self.scope=scope; self.hive=winreg.HKEY_LOCAL_MACHINE if scope=='todos' else winreg.HKEY_CURRENT_USER
        self.shortcut=start/(PRODUCT+(' - Todos os usuarios' if scope=='todos' else '')+'.lnk')
        from registro_pdf import registration
        self.rows=registration(root,scope)
    def closed(self):
        ps("if (Get-Process -Name MarcialReader -ErrorAction SilentlyContinue) { exit 2 }; exit 0")
    def check(self, require_present=False):
        import winreg
        from registro_pdf import check
        check(winreg,self.hive,self.rows,require_present and verify(self.root)['revision'] in ('1.19','1.20'))
        ancestors(self.shortcut.parent)
        if self.shortcut.exists() or self.shortcut.is_symlink():
            require(stat.S_ISREG(plain(self.shortcut).st_mode),'Atalho inesperado.')
            ps("$ErrorActionPreference='Stop'; $s=(New-Object -ComObject WScript.Shell).CreateShortcut($env:MR_INSTALL_ARG_0); if ($s.TargetPath -ine $env:MR_INSTALL_ARG_1) { exit 2 }; if ($s.Arguments -ne '') {exit 2}",self.shortcut,self.root/EXE)
        elif require_present:raise Refused('Atalho ausente.')
        try:
            with winreg.OpenKey(self.hive,REG,0,winreg.KEY_READ|winreg.KEY_WOW64_64KEY) as k:
                require(winreg.QueryValueEx(k,'MarcialReaderOwner')[0]==OWNER and winreg.QueryValueEx(k,'InstallLocation')[0]==str(self.root),'Registro de outro produto.')
        except FileNotFoundError:
            # Missing key is OK, incomplete existing key is not.
            try:
                with winreg.OpenKey(self.hive,REG,0,winreg.KEY_READ|winreg.KEY_WOW64_64KEY): pass
            except FileNotFoundError:
                require(not require_present,'Registro de desinstalacao ausente.');return
            raise Refused('Registro incompleto; nenhum arquivo removido.')
    def register(self):
        import winreg
        self.check(); self.shortcut.parent.mkdir(parents=True,exist_ok=True)
        ps("$ErrorActionPreference='Stop'; $s=(New-Object -ComObject WScript.Shell).CreateShortcut($env:MR_INSTALL_ARG_0); $s.TargetPath=$env:MR_INSTALL_ARG_1; $s.WorkingDirectory=$env:MR_INSTALL_ARG_2; $s.Description='MarcialReader - Laboratorio F9'; $s.Save()",self.shortcut,self.root/EXE,self.root)
        with winreg.CreateKeyEx(self.hive,REG,0,winreg.KEY_SET_VALUE|winreg.KEY_WOW64_64KEY) as k:
            values={'MarcialReaderOwner':OWNER,'InstallLocation':str(self.root),'DisplayName':'MarcialReader 0.9.0 (Laboratorio F9)','DisplayVersion':'0.9.0 / '+verify(self.root)['revision'],'Publisher':'MarcialReader - Projeto local','DisplayIcon':str(self.root/EXE),'UninstallString':subprocess.list2cmdline([sys.executable,'-I','-B',str(self.root/MANAGER),'desinstalar','--escopo',self.scope])}
            for n,v in values.items():winreg.SetValueEx(k,n,0,winreg.REG_SZ,v)
            for n in ('NoModify','NoRepair'):winreg.SetValueEx(k,n,0,winreg.REG_DWORD,1)
        from registro_pdf import register,unregister,notify
        if verify(self.root)['revision'] in ('1.19','1.20'):register(winreg,self.hive,self.rows)
        else:unregister(winreg,self.hive,self.rows)
        notify()
        self.check(require_present=True)
    def unregister(self):
        import winreg
        self.check()
        from registro_pdf import unregister,notify
        unregister(winreg,self.hive,self.rows);notify()
        if self.shortcut.exists(): self.shortcut.unlink()
        try:winreg.DeleteKeyEx(self.hive,REG,winreg.KEY_WOW64_64KEY,0)
        except FileNotFoundError:pass

@contextlib.contextmanager
def maintenance(root):
    ancestors(root.parent)
    root.parent.mkdir(parents=True,exist_ok=True)
    lock=root.parent/('.'+PRODUCT+'.lock')
    with lock.open('x',encoding='ascii') as handle:
        handle.write(str(os.getpid()))
    try:yield
    finally:lock.unlink()

def lifecycle(root, integration, action, package=None, expected=None, confirmed=False):
    require(action in ('instalar','atualizar','desinstalar'),'Acao invalida.')
    require(confirmed,'Confirmacao explicita obrigatoria.')
    if package is not None:
        require(not package.absolute().is_relative_to(root.absolute()),'Pacote deve ficar fora da instalacao.')
    with maintenance(root):
        integration.closed(); integration.check()
        exists=root.exists() or root.is_symlink()
        require(exists==(action!='instalar'),'Use a acao apropriada ao estado da instalacao.')
        if exists:verify(root)
        backup=root.parent/('.'+PRODUCT+'-rollback-'+uuid.uuid4().hex)
        stage=None; old_moved=False; new_moved=False; integration_started=False
        try:
            if action!='desinstalar':
                stage=Path(tempfile.mkdtemp(prefix='.'+PRODUCT+'-stage-',dir=root.parent))
                extract(package,stage,expected)
            integration.closed()
            if exists:
                root.rename(backup);old_moved=True
            if stage:
                stage.rename(root);new_moved=True
                integration_started=True; integration.register()
                verify(root)
            else:
                integration_started=True; integration.unregister()
        except Exception:
            # Recover files before attempting integration recovery. No user data is in these paths.
            if new_moved:
                root.rename(stage);new_moved=False
            if old_moved:
                backup.rename(root);old_moved=False
                if integration_started:integration.register()
            elif integration_started:
                integration.unregister()
            raise
        finally:
            if stage and stage.exists():shutil.rmtree(stage)
        if old_moved:
            try:shutil.rmtree(backup)
            except OSError:print('AVISO: copia anterior preservada em',backup)
    return {'action':action,'approved':True,'dataPreservedByDesign':True,'profile':PRODUCT}

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('acao',choices=['instalar','atualizar','desinstalar','verificar'])
    p.add_argument('--escopo',choices=['usuario','todos'],default='usuario');p.add_argument('--pacote',type=Path);p.add_argument('--sha256');p.add_argument('--confirmar',action='store_true')
    args=p.parse_args()
    require(sys.platform=='win32' and os.environ.get('LOCALAPPDATA') and os.environ.get('APPDATA'),'Somente Windows.')
    if args.escopo=='todos':
        import ctypes,winreg
        with winreg.OpenKey(winreg.HKEY_LOCAL_MACHINE,r'SOFTWARE\Microsoft\Windows\CurrentVersion',0,winreg.KEY_READ|winreg.KEY_WOW64_64KEY) as k:programs=Path(winreg.QueryValueEx(k,'ProgramFilesDir')[0])
        root=programs/PRODUCT
        with winreg.OpenKey(winreg.HKEY_LOCAL_MACHINE,r'SOFTWARE\Microsoft\Windows\CurrentVersion\Explorer\Shell Folders',0,winreg.KEY_READ|winreg.KEY_WOW64_64KEY) as k:start=Path(winreg.QueryValueEx(k,'Common Programs')[0])
        if args.acao!='verificar':
            require(ctypes.windll.shell32.IsUserAnAdmin(),'Instalacao global exige autorizacao administrativa.')
            require(sys.maxsize>2**32 and Path(sys.executable).resolve().is_relative_to(programs.resolve()),'Use Python x64 instalado para todos em Program Files (nao Python do perfil pessoal).')
    else:
        root=Path(os.environ['LOCALAPPDATA'])/'Programs'/PRODUCT
        start=Path(os.environ['APPDATA'])/'Microsoft/Windows/Start Menu/Programs'
    if args.pacote:args.pacote=args.pacote.absolute()
    os.chdir(root.parent if args.escopo=='todos' else os.environ['LOCALAPPDATA'])
    win=WindowsIntegration(root,start,args.escopo)
    if args.acao=='verificar':
        m=verify(root);win.check(require_present=True)
        print(json.dumps({'approved':True,'files':len(m['files']),'revision':m['revision']}));return
    if args.acao=='desinstalar' and not args.confirmar:
        # Windows Installed Apps invokes this path; default is no.
        args.confirmar=input('Remover SOMENTE os binarios do laboratorio? Dados serao mantidos. Digite SIM: ')=='SIM'
    if args.acao!='desinstalar':require(args.pacote and args.pacote.is_file(),'Informe o ZIP local.')
    if args.acao!='desinstalar':
        with zipfile.ZipFile(args.pacote) as z:
            require(z.getinfo(MANIFEST).file_size<=8*1024**2 and parse_manifest(z.read(MANIFEST))['revision']=='1.20','Use pacote R2 de revisao 1.20.')
    result=lifecycle(root,win,args.acao,args.pacote,args.sha256,args.confirmar)
    print(json.dumps(result)); print('F9-04_'+args.acao.upper()+': true')

if __name__=='__main__':
    try:main()
    except Exception as e:print('INTERROMPIDO:',e,file=sys.stderr);sys.exit(1)
