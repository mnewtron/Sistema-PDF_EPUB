"""MR-016A: linha de base de memoria; nao altera o leitor nem dependencias."""
import argparse
import hashlib
import json
from pathlib import Path
import statistics
import subprocess
import sys
import time
import os
from datetime import datetime, timezone
import qualidade_05b as q

CYCLES = 5
COOLDOWN = 30
FINAL_COOLDOWN = 60
FIXTURES = (
    'f0-07-quality/fixtures/benchmark_100.pdf',
    'f0-07-quality/fixtures/benchmark_500.pdf',
    'f0-07-quality/fixtures/benchmark_1000.pdf',
    'f0-06-pdf-edit/fixtures/MarcialReader_edicao_teste.pdf',
    'f0-06-pdf-edit/fixtures/MarcialReader_imagens_teste.pdf',
)
KEYS = ('processos', 'soma_working_set_mib', 'soma_private_bytes_mib')


def digest(path):
    h = hashlib.sha256()
    with path.open('rb') as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b''):
            h.update(chunk)
    return h.hexdigest()


def fingerprint(root):
    paths = sorted(p for p in (root / 'dist').rglob('*') if p.is_file() and p.suffix in ('.html', '.js', '.mjs', '.css'))
    if not paths:
        raise RuntimeError('Build ausente.')
    h = hashlib.sha256()
    for p in paths:
        h.update(p.relative_to(root).as_posix().encode('utf-8') + b'\0' + digest(p).encode('ascii') + b'\n')
    return h.hexdigest()


def check_session(rows, pid, created, exe):
    r = next((r for r in rows if r['pid'] == pid), None)
    if not r or not q.same_path(r.get('path'), exe) or r['created'] != created:
        raise RuntimeError('Sessao Electron mudou ou foi fechada. Relatorio parcial preservado.')
    return q.aggregate(q.process_tree(rows, pid))


def summarize(samples):
    if len(samples) != 3:
        raise ValueError('Sao necessarias tres amostras.')
    return {k: statistics.median(s[k] for s in samples) for k in KEYS}


def measure(pid, created, exe, snapshot=q.snapshot, sleep=time.sleep):
    samples = []
    for i in range(3):
        samples.append(check_session(snapshot(), pid, created, exe))
        if i < 2:
            sleep(1)
    return {'utc': q.now(), 'amostras': samples, 'medianas': summarize(samples)}


def plan():
    return ['vazio'] + [f'ciclo_{i:02d}_{s}' for i in range(1, CYCLES + 1) for s in ('abertas', 'fechadas')] + ['repouso_final']


def write_report(path, data):
    tmp = path.with_suffix('.tmp')
    tmp.write_text(json.dumps(data, ensure_ascii=True, indent=2), encoding='utf-8')
    tmp.replace(path)


def prompt(message):
    print('\n' + message, flush=True)
    if input('Digite OK e pressione Enter quando concluir (ou S para sair): ').strip().upper() != 'OK':
        raise RuntimeError('Medicao interrompida pelo usuario. Relatorio parcial preservado.')


def run(label):
    if os.name != 'nt':
        raise RuntimeError('Este coletor requer Windows.')
    root = q.POC / 'f0-05-pdf'
    exe = root / 'node_modules/electron/dist/electron.exe'
    if not exe.is_file() or not (root / 'dist/index.html').is_file():
        raise RuntimeError('Electron ou build ausente. Execute npm.cmd run build no leitor PDF.')
    files = [q.POC / name for name in FIXTURES]
    if not all(p.is_file() for p in files):
        raise RuntimeError('Faltam documentos sinteticos de teste. Confira as entregas anteriores.')
    if any(q.same_path(r.get('path'), exe) for r in q.snapshot()):
        raise RuntimeError('Feche todas as janelas do leitor PDF antes de iniciar.')
    data = {'versao_coletor': 'MR-016A-1', 'rotulo': label, 'utc': q.now(), 'completo': False,
            'build_sha256': fingerprint(root), 'main_tsx_sha256': digest(root / 'src/main.tsx'),
            'documentos': [{'nome': p.name, 'bytes': p.stat().st_size, 'sha256': digest(p)} for p in files],
            'ciclos': CYCLES, 'repouso_por_ciclo_s': COOLDOWN, 'repouso_final_adicional_s': FINAL_COOLDOWN,
            'metodo': '3 amostras por etapa, soma dos processos electron.exe da sessao; working set pode duplicar memoria compartilhada; private bytes e memoria comprometida privada. Nao mede pico absoluto. Estado das abas confirmado manualmente.', 'etapas': {}}
    q.OUT.mkdir(exist_ok=True)
    stamp = datetime.now(timezone.utc).strftime('%Y%m%d_%H%M%S_%f')
    report = q.OUT / f'memoria_mr016_{label}_{stamp}.json'
    write_report(report, data)
    print('Relatorio:', report, flush=True)
    proc = subprocess.Popen([str(exe), '.'], cwd=root, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    found = None
    for _ in range(10):
        time.sleep(1)
        found = next((r for r in q.snapshot() if r['pid'] == proc.pid and q.same_path(r.get('path'), exe)), None)
        if found or proc.poll() is not None:
            break
    if not found:
        raise RuntimeError('Nao foi possivel identificar o leitor iniciado.')
    data['pid'] = proc.pid
    data['created'] = found['created']
    write_report(report, data)

    def record(stage):
        data['etapas'][stage] = measure(proc.pid, found['created'], exe)
        write_report(report, data)
        print(stage, ':', data['etapas'][stage]['medianas'], flush=True)

    prompt('Aguarde a janela abrir. Deixe todas as abas fechadas.')
    record('vazio')
    print('\nUse os MESMOS cinco PDFs em todos os ciclos, na mesma ordem e zoom 100%:')
    for p in files:
        print('  ' + str(p))
    for i in range(1, CYCLES + 1):
        prompt(f'Ciclo {i}/{CYCLES}: abra os cinco PDFs. Visite cada aba, avance uma pagina e volte a primeira; retorne a primeira aba. Aguarde a renderizacao terminar.')
        record(f'ciclo_{i:02d}_abertas')
        prompt(f'Ciclo {i}/{CYCLES}: feche TODAS as abas pelo menu contextual, sem fechar o aplicativo.')
        print(f'Repouso de {COOLDOWN} s para permitir liberacao de recursos...', flush=True)
        time.sleep(COOLDOWN)
        record(f'ciclo_{i:02d}_fechadas')
    print(f'Mantenha o leitor vazio por mais {FINAL_COOLDOWN} s...', flush=True)
    time.sleep(FINAL_COOLDOWN)
    record('repouso_final')
    data['completo'] = list(data['etapas']) == plan()
    write_report(report, data)
    print('Concluido. Envie o JSON indicado acima. Pode fechar o leitor.', flush=True)


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--rotulo', choices=('antes','depois'), default='antes')
    a = p.parse_args()
    try:
        run(a.rotulo)
    except (OSError, ValueError, RuntimeError, subprocess.SubprocessError, EOFError, KeyboardInterrupt) as exc:
        print('INTERROMPIDO:', exc, file=sys.stderr)
        return 1
    return 0


if __name__ == '__main__':
    sys.exit(main())
