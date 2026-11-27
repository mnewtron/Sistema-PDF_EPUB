"""SEC-002: executa testes controlados em processos Electron separados.
Nada é instalado, nenhuma rede externa é consultada, perfis são temporários.
"""
import argparse
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
from datetime import datetime, timezone
from zipfile import ZipFile, ZIP_STORED, ZIP_DEFLATED

HERE = Path(__file__).resolve().parent
POC = HERE.parent
READERS = ('pdf', 'epub')
COMMON = (
    'isolamento_configuracao', 'renderer_sem_node_e_api_minima', 'csp_presente',
    'controle_loopback_acessivel', 'rede_renderer_bloqueada', 'rede_sessao_bloqueada', 'popup_bloqueado',
    'navegacao_externa_bloqueada', 'permissao_notificacoes_negada', 'ipc_outro_renderer_negado',
    'cancelamento_seletor', 'extensao_invalida', 'arquivo_invalido', 'limite_tamanho',
    'arquivo_valido_e_original_preservado',
)
EXPECTED = {
    'pdf': COMMON + ('orcamento_ipc_invalido', 'limite_agregado', 'limite_abas', 'pdf_exibido_sem_rede'),
    'epub': COMMON + ('epub_traversal_rejeitado', 'epub_fixture_exibida', 'epub_conteudo_ativo_inerte', 'epub_conteudo_ativo_inerte_fixture_completa'),
}
CONTAINER = '''<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>'''
OPF = '''<?xml version="1.0" encoding="UTF-8"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="id"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="id">urn:uuid:da3f77ec-2aef-4d12-9a15-2b2c2903ce01</dc:identifier><dc:title>MarcialReader SEC Teste</dc:title><dc:language>pt-BR</dc:language><meta property="dcterms:modified">2026-11-27T00:00:00Z</meta></metadata><manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/><item id="chapter" href="chapter.xhtml" media-type="application/xhtml+xml" properties="scripted"/></manifest><spine><itemref idref="chapter"/></spine></package>'''
NAV = '''<?xml version="1.0"?><html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops"><head><title>Sumário</title></head><body><nav epub:type="toc"><ol><li><a href="chapter.xhtml">Teste</a></li></ol></nav></body></html>'''
CHAPTER = '''<?xml version="1.0" encoding="UTF-8"?><html xmlns="http://www.w3.org/1999/xhtml"><head><title>Teste seguro</title><script id="mr-script">document.documentElement.setAttribute('data-mr-probe','ran');</script></head><body onload="document.documentElement.setAttribute('data-mr-probe','ran')"><h1>MR SEC TESTE</h1><p>O conteúdo de leitura deve permanecer visível.</p><a href="javascript:document.documentElement.setAttribute('data-mr-probe','ran')">Link de teste inofensivo</a><button onclick="document.documentElement.setAttribute('data-mr-probe','ran')">Teste de evento</button><form id="mr-form" action="about:blank"><input type="text" /></form><iframe id="mr-frame" src="about:blank" title="Teste"></iframe></body></html>'''

def create_fixtures(folder):
    (folder / 'extensao.txt').write_text('Fixture MR de extensão inválida.', encoding='utf-8')
    # Apenas tamanho em disco; nenhum conteúdo malicioso nem arquivo gigante carregado.
    for name, max_mib in [('acima_limite.pdf', 100), ('acima_limite.epub', 50)]:
        with (folder / name).open('wb') as f:
            f.write(b'%PDF-' if name.endswith('.pdf') else b'PK\x03\x04')
            f.truncate(max_mib * 1024 * 1024 + 1)
    with ZipFile(folder/'probe.epub', 'w') as z:
        z.writestr('mimetype', 'application/epub+zip', compress_type=ZIP_STORED)
        for name, value in {'META-INF/container.xml': CONTAINER, 'OEBPS/content.opf': OPF, 'OEBPS/nav.xhtml': NAV, 'OEBPS/chapter.xhtml': CHAPTER}.items():
            z.writestr(name, value, compress_type=ZIP_DEFLATED)
    with ZipFile(folder/'traversal.epub', 'w') as z:
        z.writestr('mimetype', 'application/epub+zip', compress_type=ZIP_STORED)
        z.writestr('META-INF/container.xml', CONTAINER)
        z.writestr('../mr_test.txt', 'Inofensivo: nunca extrair este ZIP.')

def create_compat_probe(folder, source=None):
    """Deriva uma cópia da fixture EPUB3 distribuída, sem alterar o original."""
    source = source or POC/'f0-05-epub/fixtures/MarcialReader_teste_epub3.epub'
    target = folder/'probe_compat.epub'
    with ZipFile(source) as old, ZipFile(target, 'w') as new:
        for entry in old.infolist():
            blob = old.read(entry)
            if entry.filename == 'OEBPS/c1.xhtml':
                text = blob.decode('utf-8')
                if '</head>' not in text or '<body>' not in text:
                    raise ValueError('Fixture EPUB3 inesperada.')
                head = CHAPTER.split('<head>', 1)[1].split('</head>', 1)[0].split('</title>', 1)[1]
                body = CHAPTER.split('<body', 1)[1].split('</body>', 1)[0]
                text = text.replace('</head>', head+'</head>', 1).replace('<body>', '<body'+body, 1)
                blob = text.encode('utf-8')
            if entry.filename == 'OEBPS/book.opf':
                text = blob.decode('utf-8')
                marker = 'id="c1" href="c1.xhtml" media-type="application/xhtml+xml"'
                if marker not in text:
                    raise ValueError('Manifesto da fixture EPUB3 inesperado.')
                blob = text.replace(marker, marker+' properties="scripted"', 1).encode('utf-8')
            new.writestr(entry, blob)
    return target

def verified(result, reader):
    return (
        result.get('reader') == reader and result.get('completed') is True
        and [x.get('id') for x in result.get('checks', [])] == list(EXPECTED[reader])
        and all(x.get('status') == 'PASS' for x in result['checks'])
    )

def run_reader(reader, folder, exe=None, headless=False):
    root = POC / ('f0-05-'+reader)
    exe = exe or root/'node_modules/electron/dist/electron.exe'
    for required in (exe, root/'dist/index.html', root/'electron/main.cjs'):
        if not required.is_file():
            raise RuntimeError('Leitor/build ausente: '+str(required.name))
    output = folder/(reader+'.json')
    cmd = [str(exe)]
    if headless: cmd += ['--ozone-platform=headless','--disable-gpu']
    cmd += [str(HERE/'seguranca_05b2.cjs'), '--mr-reader='+reader, '--mr-report='+str(output), '--mr-fixtures='+str(folder)]
    try:
        proc = subprocess.run(cmd, cwd=root, timeout=360, capture_output=True, check=False)
        code = proc.returncode
        # stderr pode conter caminhos locais; não incluímos no relatório.
    except subprocess.TimeoutExpired:
        code = 'timeout'
    if output.exists():
        data = json.loads(output.read_text(encoding='utf-8'))
    else:
        data = {'reader':reader, 'completed':False, 'checks':[], 'fatal':'Electron não produziu relatório.'}
    data['exit_code'] = code
    data['approved'] = code == 0 and verified(data,reader)
    return data

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--leitor', choices=('pdf','epub','ambos'), default='ambos')
    args = parser.parse_args()
    if os.name != 'nt':
        parser.error('O coletor destinado ao responsável requer Windows.')
    selected = READERS if args.leitor=='ambos' else (args.leitor,)
    out = HERE/'saida'; out.mkdir(exist_ok=True)
    report=out/('seguranca_05b2_'+datetime.now(timezone.utc).strftime('%Y%m%d_%H%M%S_%f')+'.json')
    data={'versao':'05B2-2','utc':datetime.now(timezone.utc).isoformat(),'escopo':'Electron real, seletor simulado, rede loopback local, fixtures sintéticas, perfil temporário', 'completo':False, 'leitores':{}}
    def save():
        tmp=report.with_suffix('.tmp');tmp.write_text(json.dumps(data,ensure_ascii=False,indent=2),encoding='utf-8');tmp.replace(report)
    save()
    print('Relatório:', report, flush=True)
    with tempfile.TemporaryDirectory(prefix='marcial-sec-') as tmp:
        folder=Path(tmp);create_fixtures(folder)
        if 'epub' in selected:create_compat_probe(folder)
        for reader in selected:
            print('Testando',reader.upper(),'... aguarde a janela abrir e fechar automaticamente.',flush=True)
            try:result=run_reader(reader,folder)
            except (OSError, RuntimeError, ValueError) as exc:result={'reader':reader,'completed':False,'approved':False,'checks':[],'fatal':str(exc)}
            data['leitores'][reader]=result;save()
            for check in result.get('checks',[]):print(check['status'],check['id'],flush=True)
    data['completo']=all(data['leitores'][r].get('completed') for r in selected)
    data['aprovado']=all(data['leitores'][r].get('approved') for r in selected);save()
    print('Concluído. Envie',report.name,flush=True)
    return 0 if data['aprovado'] else 1

if __name__=='__main__':sys.exit(main())
