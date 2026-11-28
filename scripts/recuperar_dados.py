#!/usr/bin/env python3
"""MarcialReader: valida ou restaura um backup SQLite local, com o aplicativo fechado."""
from __future__ import annotations
import argparse,datetime,hashlib,json,os,shutil,sqlite3,subprocess,tempfile,uuid
from pathlib import Path
MAX=256*1024*1024
SCHEMA={
 "preferences": ["key","value"],
 "documents":["id","fingerprint","title","format","created_at"],
 "annotations":["id","doc_id","type","color","page","anchor","quote","note","tag","y","x","created_at"],
 "library":["id","fingerprint","title","format","path","added_at"],
}
def guard_path(path:Path,exists=True):
    raw=path.absolute()
    if str(raw).startswith(("\\\\","//")):raise ValueError("Use um caminho local.")
    for p in (raw,*raw.parents):
        if p.is_symlink() or getattr(p,"is_junction",lambda:False)():raise ValueError("Links e junctions não são aceitos.")
    if exists and not raw.is_file():raise ValueError("Arquivo inexistente.")
    if raw.suffix.lower()!=".sqlite":raise ValueError("Extensão deve ser .sqlite.")
    return raw
def no_sidecars(p):
    for ext in ("-wal","-shm","-journal"):
        if Path(str(p)+ext).exists():raise ValueError("SQLite em uso ou sessão anterior não encerrada; não remova os arquivos auxiliares.")
def check(p:Path):
    p=guard_path(p);no_sidecars(p)
    size=p.stat().st_size
    if not 100<=size<=MAX:raise ValueError("Tamanho fora do limite de 256 MiB.")
    db=sqlite3.connect(p.as_uri()+"?mode=ro&immutable=1",uri=True,timeout=2)
    try:
        db.execute("PRAGMA trusted_schema=OFF")
        if db.execute("PRAGMA user_version").fetchone()[0]!=4:raise ValueError("Versão do banco incompatível.")
        names=db.execute("SELECT name,type FROM sqlite_schema WHERE name NOT LIKE 'sqlite_%' AND type IN ('table','view','trigger')").fetchall()
        if set(names)!={(n,"table") for n in SCHEMA}:raise ValueError("Estrutura incompatível.")
        counts={}
        for n,cols in SCHEMA.items():
            if [r[1] for r in db.execute(f"PRAGMA table_info({n})")]!=cols:raise ValueError("Colunas incompatíveis.")
            counts[n]=db.execute(f"SELECT count(*) FROM {n}").fetchone()[0]
        if db.execute("PRAGMA integrity_check").fetchall()!=[("ok",)] or db.execute("PRAGMA foreign_key_check").fetchone():raise ValueError("Falha de integridade.")
        return {"bytes":size,"schema":4,"contagens":counts,"sha256":digest(p)}
    finally:db.close()
def digest(p):
    h=hashlib.sha256()
    with p.open("rb") as f:
        for block in iter(lambda:f.read(1024*1024),b""):h.update(block)
    return h.hexdigest()
def ensure_closed():
    if os.name!="nt":return
    for exe in ("electron.exe","MarcialReader.exe"):
        r=subprocess.run(["tasklist","/FI",f"IMAGENAME eq {exe}","/FO","CSV","/NH"],capture_output=True,text=True,errors="replace",timeout=15)
        if r.returncode:raise ValueError("Não foi possível confirmar que o aplicativo está fechado.")
        if f'"{exe.lower()}"' in r.stdout.lower():raise ValueError("Feche o MarcialReader e todos os processos Electron de desenvolvimento antes de restaurar.")
def copy_exclusive(src,dest):
    with src.open("rb") as a,dest.open("xb") as b:
        shutil.copyfileobj(a,b,1024*1024);b.flush();os.fsync(b.fileno())
    if digest(src)!=digest(dest):raise ValueError("Cópia divergente; arquivo original preservado.")
def restore(source,target,confirm):
    if not confirm:raise ValueError("Restaurar substitui a base atual. Use --confirmar somente após validar e entender o backup.")
    ensure_closed();source=guard_path(source);target=guard_path(target,False)
    if source.resolve()==target.resolve():raise ValueError("Origem e destino devem ser distintos.")
    no_sidecars(target);info=check(source)
    if target.exists() and not target.is_file():raise ValueError("Destino incompatível.")
    target.parent.mkdir(parents=True,exist_ok=True)
    # Stage beside the database; never replace it before validating the staged copy
    staged=target.parent/(f".mr-restaurar-{uuid.uuid4().hex}.sqlite");prior=None
    try:
        copy_exclusive(source,staged)
        if check(staged)["sha256"]!=info["sha256"]:raise ValueError("Backup mudou durante a leitura.")
        if target.is_file():
            prior=target.parent/f"marcialreader.antes-restaurar-{datetime.datetime.now():%Y%m%d-%H%M%S}-{uuid.uuid4().hex[:8]}.sqlite"
            copy_exclusive(target,prior)
        ensure_closed();no_sidecars(target)
        if prior is not None and (not target.is_file() or digest(target)!=digest(prior)):raise ValueError("Banco atual mudou; restauração cancelada.")
        if prior is None and target.exists():raise ValueError("Banco surgiu durante a restauração; operação cancelada.")
        os.replace(staged,target)
        result={"restaurado":True,"banco":str(target),"backup_anterior":str(prior) if prior else None,**info}
        return result
    finally:
        if staged.exists():staged.unlink()
def default_db():
    appdata=os.environ.get("APPDATA")
    if not appdata:raise ValueError("APPDATA indisponível. Informe --banco para ensaio isolado.")
    return Path(appdata)/"MarcialReader-Development"/"marcialreader.sqlite"
def main():
    p=argparse.ArgumentParser(description=__doc__);s=p.add_subparsers(dest="mode",required=True)
    v=s.add_parser("verificar");v.add_argument("backup",type=Path)
    r=s.add_parser("restaurar");r.add_argument("backup",type=Path);r.add_argument("--banco",type=Path);r.add_argument("--confirmar",action="store_true")
    a=p.parse_args()
    try:
        result=check(a.backup) if a.mode=="verificar" else restore(a.backup,a.banco or default_db(),a.confirmar)
        print(json.dumps(result,ensure_ascii=False,indent=2));return 0
    except (OSError,ValueError,sqlite3.Error,subprocess.SubprocessError) as e:print("OPERACAO INTERROMPIDA:",e);return 1
if __name__=="__main__":raise SystemExit(main())
