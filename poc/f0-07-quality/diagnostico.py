"""POC-05A: offline, read-only inventory and synthetic benchmarks."""
import argparse
import hashlib
import importlib.metadata as md
import json
import os
from pathlib import Path
import platform
import re
import sqlite3
import statistics
import subprocess
import sys
import tempfile
import time

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]

def digest(path):
    with path.open('rb') as f:
        return hashlib.file_digest(f, 'sha256').hexdigest()

def peak_mib():
    if os.name == 'nt':
        import ctypes as c
        from ctypes import wintypes as w
        class Counters(c.Structure):
            _fields_ = [('cb', w.DWORD), ('PageFaultCount', w.DWORD)] + [(name, c.c_size_t) for name in ('PeakWorkingSetSize','WorkingSetSize','QuotaPeakPagedPoolUsage','QuotaPagedPoolUsage','QuotaPeakNonPagedPoolUsage','QuotaNonPagedPoolUsage','PagefileUsage','PeakPagefileUsage')]
        get = c.WinDLL('psapi', use_last_error=True).GetProcessMemoryInfo
        get.argtypes = [w.HANDLE, c.POINTER(Counters), w.DWORD]; get.restype = w.BOOL
        process = c.WinDLL('kernel32').GetCurrentProcess
        process.restype = w.HANDLE
        x = Counters(); x.cb = c.sizeof(x)
        if not get(process(), c.byref(x), x.cb):
            raise c.WinError(c.get_last_error())
        return round(x.PeakWorkingSetSize / 1048576, 2)
    import resource
    divisor = 1048576 if sys.platform == 'darwin' else 1024
    return round(resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / divisor, 2)

def bench_one(n):
    import pypdfium2 as pdfium
    path = HERE / 'fixtures' / f'benchmark_{n}.pdf'
    before = digest(path)
    cpu0 = time.process_time(); t = time.perf_counter()
    data = path.read_bytes(); read_ms = (time.perf_counter()-t)*1000
    t = time.perf_counter(); doc = pdfium.PdfDocument(data); open_ms = (time.perf_counter()-t)*1000
    samples = []
    try:
        if len(doc) != n: raise ValueError('Contagem incorreta')
        for idx in (0, n//2, n-1):
            t = time.perf_counter(); page = doc[idx]
            try:
                bitmap = page.render(scale=1.5)
                try:
                    width, height = bitmap.width, bitmap.height
                    if width <= 0 or height <= 0: raise ValueError('Bitmap vazio')
                    elapsed = (time.perf_counter()-t)*1000
                finally: bitmap.close()
                tp = page.get_textpage()
                try:
                    text = tp.get_text_range()
                    if f'Pagina {idx+1:04d} de {n:04d}' not in text: raise ValueError('Texto inesperado')
                finally: tp.close()
                samples.append({'pagina':idx+1,'ms':round(elapsed,2),'pixels':[width,height]})
            finally: page.close()
    finally: doc.close()
    return {'paginas':n,'bytes':len(data),'leitura_ms':round(read_ms,2),'abertura_motor_ms':round(open_ms,2),'primeira_pagina_total_ms':round(read_ms+open_ms+samples[0]['ms'],2),'render':samples,'cpu_ms':round((time.process_time()-cpu0)*1000,2),'pico_ram_mib_processo':peak_mib(),'original_preservado':before==digest(path),'pypdfium2':str(pdfium.PYPDFIUM_INFO),'pdfium':str(pdfium.PDFIUM_INFO)}

def sqlite_checks():
    checks = {}
    with tempfile.TemporaryDirectory(prefix='mr_sqlite_') as tmp:
        path = Path(tmp)/'test.db'
        con = sqlite3.connect(path)
        try:
            con.execute('PRAGMA foreign_keys=ON')
            checks['chaves_estrangeiras_ativas'] = con.execute('PRAGMA foreign_keys').fetchone()[0]==1
            checks['wal'] = con.execute('PRAGMA journal_mode=WAL').fetchone()[0]=='wal'
            con.executescript('CREATE TABLE livro(id INTEGER PRIMARY KEY, titulo TEXT NOT NULL); CREATE TABLE progresso(livro INTEGER PRIMARY KEY REFERENCES livro(id), posicao TEXT NOT NULL); CREATE TABLE preferencia(chave TEXT PRIMARY KEY, valor TEXT NOT NULL);')
            title = "Livro de teste: ' aspas e acentuação"
            with con:
                con.execute('INSERT INTO livro VALUES (?,?)',(1,title)); con.execute('INSERT INTO progresso VALUES (?,?)',(1,'epubcfi(/6/2)')); con.execute('INSERT INTO preferencia VALUES (?,?)',('tema','noturno'))
            checks['parametros_e_unicode'] = con.execute('SELECT titulo FROM livro WHERE id=?',(1,)).fetchone()[0]==title
            try:
                with con: con.execute('INSERT INTO progresso VALUES (?,?)',(2,'x'))
                checks['referencia_invalida_rejeitada']=False
            except sqlite3.IntegrityError: checks['referencia_invalida_rejeitada']=True
            try:
                with con:
                    con.execute('UPDATE preferencia SET valor=? WHERE chave=?',('claro','tema'))
                    raise ValueError('rollback de teste')
            except ValueError: pass
            checks['rollback']=con.execute('SELECT valor FROM preferencia').fetchone()[0]=='noturno'
            checks['integridade']=con.execute('PRAGMA integrity_check').fetchone()[0]=='ok'
        finally: con.close()
        con=sqlite3.connect(path)
        try:
            checks['persistencia_tema']=con.execute('SELECT valor FROM preferencia').fetchone()[0]=='noturno'
            checks['persistencia_progresso']=con.execute('SELECT posicao FROM progresso').fetchone()[0]=='epubcfi(/6/2)'
        finally: con.close()
    return checks

def static_checks(root):
    result={}
    for name in ('pdf','epub'):
        base=root/'poc'/f'f0-05-{name}'
        try:
            main=(base/'electron/main.cjs').read_text(encoding='utf-8-sig')
            html=(base/'index.html').read_text(encoding='utf-8-sig')
            pre=(base/'electron/preload.cjs').read_text(encoding='utf-8-sig')
        except OSError: result[name]={'arquivos_presentes':False}; continue
        patterns={'contextIsolation':r'contextIsolation\s*:\s*true','sandbox':r'sandbox\s*:\s*true','nodeIntegration_desativado':r'nodeIntegration\s*:\s*false','webSecurity':r'webSecurity\s*:\s*true','webview_desativado':r'webviewTag\s*:\s*false','bloqueio_janelas':r'setWindowOpenHandler','bloqueio_permissoes':r'setPermissionRequestHandler','bloqueio_navegacao':r'will-navigate','filtro_rede':r'onBeforeRequest','checagem_frame_IPC':r'event\.senderFrame\s*!==\s*win\.webContents\.mainFrame'}
        result[name]={k:bool(re.search(v,main)) for k,v in patterns.items()}
        result[name].update({'CSP_default_none':"default-src 'none'" in html,'contextBridge': 'contextBridge.exposeInMainWorld' in pre,'arquivos_presentes':True})
    return result

def inventory(root):
    results={}
    for name in ('pdf','epub'):
        base=root/'poc'/f'f0-05-{name}'
        try: pkg=json.loads((base/'package.json').read_text(encoding='utf-8-sig'))
        except (OSError,ValueError): results[name]={'erro':'package.json indisponivel'}; continue
        declared={**pkg.get('dependencies',{}),**pkg.get('devDependencies',{})}
        direct={}
        for k, v in declared.items():
            entry={'declarado':v}
            try:
                p=json.loads((base/'node_modules'/k/'package.json').read_text(encoding='utf-8-sig'))
                entry.update({'instalado':p.get('version'),'licenca_declarada':p.get('license')})
            except (OSError,ValueError): entry['instalado']=None
            direct[k]=entry
        try:
            lock=json.loads((base/'package-lock.json').read_text(encoding='utf-8-sig'))
            entries=[]
            for key,p in lock.get('packages',{}).items():
                if not key or not isinstance(p,dict): continue
                # No full paths, URLs, secrets or filesystem reads from lock entries.
                entries.append({'nome':p.get('name') or key.rsplit('node_modules/',1)[-1], 'versao':p.get('version'), 'licenca_declarada':p.get('license'), 'dev':bool(p.get('dev')), 'optional':bool(p.get('optional'))})
            results[name]={'diretas':direct,'lock_entradas':len(entries),'sem_licenca_no_lock':sum(not p['licenca_declarada'] for p in entries),'lock_pacotes':entries}
        except (OSError,ValueError): results[name]={'diretas':direct,'lock_entradas':None}
    d=md.distribution('pypdfium2'); results['python']={'pypdfium2':d.version,'licenca_declarada':d.metadata.get('License-Expression') or d.metadata.get('License'),'arquivos_licenca':[str(p.name) for p in d.files or [] if 'license' in p.name.lower() or 'notice' in p.name.lower()]}
    return results

def main():
    parser=argparse.ArgumentParser(); parser.add_argument('--worker',type=int,choices=[100,500,1000]); args=parser.parse_args()
    if args.worker:
        print(json.dumps(bench_one(args.worker))); return
    print('MarcialReader POC-05A - diagnostico local offline',flush=True)
    result={'ambiente':{'sistema':platform.system(),'versao':platform.version(),'arquitetura':platform.machine(),'python':platform.python_version(),'sqlite':sqlite3.sqlite_version},'sqlite':sqlite_checks(),'seguranca_estatica':static_checks(ROOT),'inventario':inventory(ROOT),'benchmarks':[]}
    for n in (100,500,1000):
        runs=[]
        for _ in range(3):
            cp=subprocess.run([sys.executable,str(Path(__file__).resolve()),'--worker',str(n)],capture_output=True,text=True,timeout=60,check=True)
            runs.append(json.loads(cp.stdout))
        summary={'paginas':n,'execucoes':runs,'mediana_primeira_pagina_ms':round(statistics.median(r['primeira_pagina_total_ms'] for r in runs),2),'pico_ram_mib':max(r['pico_ram_mib_processo'] for r in runs),'originais_preservados':all(r['original_preservado'] for r in runs)}
        result['benchmarks'].append(summary)
        print(f"PDF {n:4d} paginas: primeira pagina {summary['mediana_primeira_pagina_ms']:.2f} ms (mediana); pico RAM {summary['pico_ram_mib']:.2f} MiB; original preservado: {summary['originais_preservados']}",flush=True)
    print(f"SQLite: {sum(result['sqlite'].values())}/{len(result['sqlite'])}")
    for name, checks in result['seguranca_estatica'].items():
        markers={k:v for k,v in checks.items() if k!='arquivos_presentes'}
        print(f"Verificacao estatica {name.upper()}: {sum(markers.values())}/{len(markers)} marcadores presentes (nao auditoria)" if checks.get('arquivos_presentes') else f"Verificacao estatica {name.upper()}: arquivos indisponiveis")
    for name in ('pdf','epub'):
        data=result['inventario'][name]; count=data.get('lock_entradas'); missing=data.get('sem_licenca_no_lock')
        print(f"Inventario {name.upper()}: {count} entradas no lock; {missing} sem declaracao de licenca no lock" if count is not None else f"Inventario {name.upper()}: lockfile indisponivel")
    folder=HERE/'saida'; folder.mkdir(exist_ok=True)
    report=folder/'diagnostico.json'; report.write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf-8')
    print('Relatorio salvo: saida/diagnostico.json')
    if not all(result['sqlite'].values()) or not all(r['originais_preservados'] for r in result['benchmarks']): raise SystemExit(1)
    print('DIAGNOSTICO CONCLUIDO (nao certifica seguranca nem desempenho do Electron).')

if __name__=='__main__': main()
