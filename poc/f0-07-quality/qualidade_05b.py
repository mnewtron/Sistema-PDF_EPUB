"""POC-05B.1: coleta de evidencias, sem alterar dependencias ou leitores."""
import argparse
import importlib.metadata as md
import json
import os
from pathlib import Path
import subprocess
import time
from datetime import datetime, timezone
import statistics
import sys

BASE = Path(__file__).resolve().parent
POC = BASE.parent
OUT = BASE / 'saida'
STAGES = ('vazio', 'uma_aba', 'cinco_abas', 'fechadas')


def now():
    return datetime.now(timezone.utc).isoformat()


def save(name, value):
    OUT.mkdir(exist_ok=True)
    p = OUT / name
    tmp = p.with_suffix('.tmp')
    tmp.write_text(json.dumps(value, ensure_ascii=True, indent=2), encoding='utf-8')
    tmp.replace(p)
    return p


def audit_result(raw, code):
    try:
        obj = json.loads(raw)
    except (ValueError, TypeError):
        return {'status': 'inconclusivo', 'codigo_saida': code, 'motivo': 'resposta nao JSON'}
    if not isinstance(obj, dict) or 'error' in obj:
        return {'status': 'inconclusivo', 'codigo_saida': code, 'motivo': 'erro do registro ou npm'}
    meta = obj.get('metadata')
    counts = meta.get('vulnerabilities', {}) if isinstance(meta, dict) else {}
    vulns = obj.get('vulnerabilities')
    if not isinstance(vulns, dict) or not isinstance(counts, dict) or type(counts.get('total')) is not int:
        return {'status': 'inconclusivo', 'codigo_saida': code, 'motivo': 'formato inesperado'}
    if counts['total'] < 0 or code not in (0, 1) or counts['total'] != len(vulns) or (counts['total'] == 0 and code != 0):
        return {'status': 'inconclusivo', 'codigo_saida': code, 'motivo': 'codigo ou contagem inconsistente'}
    return {'status': 'achados' if counts['total'] else 'sem_achados_reportados', 'codigo_saida': code,
            'contagens': counts, 'vulnerabilidades': vulns}


def license_names(paths):
    return sorted(str(p).replace('\\', '/') for p in paths if any(w in Path(p).name.lower() for w in ('license', 'licence', 'notice', 'copying', 'copyright')))


def audit():
    if os.name != 'nt':
        raise RuntimeError('Coleta npm desta entrega destinada ao Windows.')
    result = {'utc': now(), 'leitores': {}, 'python': {}}
    for name in ('pdf', 'epub'):
        root = POC / f'f0-05-{name}'
        if not (root / 'package-lock.json').is_file():
            result['leitores'][name] = {'status': 'inconclusivo', 'motivo': 'package-lock.json ausente'}
            continue
        try:
            run = subprocess.run(['cmd.exe', '/d', '/c', 'npm.cmd', 'audit', '--json', '--fetch-retries=0', '--fetch-timeout=30000'], cwd=root, capture_output=True, timeout=120)
            data = audit_result(run.stdout.decode('utf-8-sig', errors='replace'), run.returncode)
        except (OSError, subprocess.TimeoutExpired) as ex:
            data = {'status': 'inconclusivo', 'motivo': type(ex).__name__}
        lock = json.loads((root / 'package-lock.json').read_text(encoding='utf-8-sig'))
        packages = lock.get('packages', {})
        data['lock_licencas'] = {k: {'versao': v.get('version'), 'licenca': v.get('license'), 'dev': v.get('dev', False)} for k,v in packages.items() if k}
        ep = root / 'node_modules' / 'electron' / 'dist'
        data['electron_avisos_encontrados'] = license_names([p.relative_to(ep) for p in ep.iterdir() if p.is_file()]) if ep.is_dir() else []
        result['leitores'][name] = data
        print(name, ':', data['status'], data.get('contagens', ''))
    for name in ('pypdfium2', 'pip'):
        try:
            d = md.distribution(name)
            result['python'][name] = {'versao': d.version, 'licenca': d.metadata.get('License-Expression') or d.metadata.get('License'), 'arquivos_licenca_registrados': license_names(d.files or [])}
        except md.PackageNotFoundError:
            result['python'][name] = {'status': 'nao_encontrado'}
    result['limite'] = 'npm audit nao cobre todas as falhas de Chromium/PDFium ou Python; inventario nao e auditoria juridica.'
    print('Relatorio:', save('auditoria_05b.json', result))


def process_tree(rows, root):
    by_id = {int(r['pid']): r for r in rows}
    if root not in by_id:
        raise RuntimeError('Processo principal nao encontrado. Nao feche a janela entre medicoes.')
    found = {root}
    while True:
        new = {pid for pid, r in by_id.items() if int(r['ppid']) in found} - found
        if not new:
            break
        found.update(new)
    return [by_id[i] for i in sorted(found)]


def aggregate(rows):
    if any(r.get('ws') is None or r.get('private') is None for r in rows):
        raise RuntimeError('Medicao incompleta: processo saiu ou acesso negado. Repita a etapa.')
    return {'processos': len(rows), 'soma_working_set_mib': round(sum(r['ws'] for r in rows)/1048576,2), 'soma_private_bytes_mib': round(sum(r['private'] for r in rows)/1048576,2)}


def snapshot():
    # A consulta retorna apenas processos electron.exe; nao registra linha de comando.
    ps = r'''
$ErrorActionPreference = 'Stop'
$rows = @(Get-CimInstance Win32_Process -Filter "Name='electron.exe'" | ForEach-Object {
  $p = Get-Process -Id $_.ProcessId -ErrorAction SilentlyContinue
  [pscustomobject]@{pid=[int]$_.ProcessId;ppid=[int]$_.ParentProcessId;path=$_.ExecutablePath;created=([string]$_.CreationDate);ws=$(if($p){$p.WorkingSet64});private=$(if($p){$p.PrivateMemorySize64})}
})
ConvertTo-Json -InputObject $rows -Compress
'''
    p = subprocess.run(['powershell.exe', '-NoProfile', '-NonInteractive', '-Command', ps], capture_output=True, timeout=40)
    if p.returncode:
        raise RuntimeError('Falha na consulta de processos do Windows.')
    return json.loads(p.stdout.decode('utf-8-sig', errors='replace'))


def same_path(a, b):
    return bool(a) and os.path.normcase(os.path.normpath(a)) == os.path.normcase(os.path.normpath(str(b)))


def memory(stage):
    if os.name != 'nt':
        raise RuntimeError('Medicao Electron desta entrega destinada ao Windows.')
    root = POC / 'f0-05-pdf'
    exe = root / 'node_modules' / 'electron' / 'dist' / 'electron.exe'
    if not exe.is_file() or not (root / 'dist' / 'index.html').is_file():
        raise RuntimeError('Electron ou build PDF ausente. Confira a instalacao anterior.')
    report = OUT / 'memoria_05b.json'
    if stage == 'iniciar':
        if any(same_path(r.get('path'), exe) for r in snapshot()):
            raise RuntimeError('Feche todas as janelas do leitor PDF antes de iniciar.')
        if report.exists():
            raise RuntimeError('Relatorio anterior existe. Renomeie memoria_05b.json antes de nova sessao.')
        proc = subprocess.Popen([str(exe), '.'], cwd=root, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        for _ in range(10):
            time.sleep(1)
            found = next((r for r in snapshot() if r['pid']==proc.pid and same_path(r.get('path'),exe)), None)
            if found:
                save('memoria_05b.json', {'utc':now(), 'pid':proc.pid, 'created':found['created'], 'etapas':{}, 'metodo':'3 amostras, soma electron.exe descendentes; working set pode contar memoria compartilhada mais de uma vez; private bytes e memoria comprometida privada, nao RAM residente; nao inclui processos nao electron.'})
                print('Leitor iniciado. Aguarde a janela ficar pronta e execute a etapa vazio.')
                return
            if proc.poll() is not None:
                break
        raise RuntimeError('Nao foi possivel identificar a janela lancada.')
    data = json.loads(report.read_text(encoding='utf-8'))
    samples = []
    for _ in range(3):
        rows = snapshot()
        found = next((r for r in rows if r['pid']==data['pid']), None)
        if not found or not same_path(found.get('path'),exe) or found['created']!=data['created']:
            raise RuntimeError('Sessao de medicao mudou; nao misture processos de sessoes distintas.')
        samples.append(aggregate(process_tree(rows, data['pid'])))
        time.sleep(1)
    med = {k:statistics.median(s[k] for s in samples) for k in samples[0]}
    data['etapas'][stage] = {'utc':now(), 'amostras':samples, 'medianas':med}
    save('memoria_05b.json', data)
    print(stage, ':', med)


def main():
    p = argparse.ArgumentParser()
    p.add_argument('acao', choices=('auditoria','memoria'))
    p.add_argument('etapa', nargs='?', choices=('iniciar',)+STAGES)
    a = p.parse_args()
    if a.acao=='auditoria' and not a.etapa:
        audit()
    elif a.acao=='memoria' and a.etapa:
        memory(a.etapa)
    else:
        p.error('Informe uma etapa apenas para memoria.')

if __name__ == '__main__':
    try:
        main()
    except (RuntimeError, OSError, ValueError, subprocess.SubprocessError) as exc:
        print('ERRO:', exc, file=sys.stderr)
        sys.exit(1)
