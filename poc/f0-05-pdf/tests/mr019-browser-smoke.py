"""Teste opcional MR-019: requer Python Playwright e Chromium instalados separadamente.
Executar após o build; não é requisito para o leitor Windows.
O Electron/diálogo nativo é simulado; React/PDF.js/worker/canvas e CSS são reais.
"""
import argparse, base64, functools, http.server, json, pathlib, threading
from playwright.sync_api import sync_playwright
root=pathlib.Path(__file__).resolve().parents[1]
parser=argparse.ArgumentParser(description='MR-019: teste opcional no Chromium, com PDF.js real e IPC simulado.')
parser.add_argument('--chromium',default=None,help='Caminho do executável Chromium (opcional)')
args=parser.parse_args()
class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=str(root/'dist')))
threading.Thread(target=server.serve_forever,daemon=True).start()
try:
    with sync_playwright() as p:
        b=p.chromium.launch(executable_path=args.chromium,headless=True,args=['--no-zygote'])
        context=b.new_context(viewport={'width':1200,'height':780})
        page=context.new_page()
        page.set_default_timeout(15000)
        errors=[]; warnings=[]
        page.on('pageerror',lambda exc:errors.append(str(exc)))
        page.on('console',lambda msg:errors.append(msg.text) if msg.type=='error' else warnings.append(msg.text) if msg.type=='warning' else None)
        fixture=base64.b64encode((root/'fixtures/MarcialReader_teste.pdf').read_bytes()).decode()
        page.add_init_script('''(() => {let lote=0; const encoded=%s;window.marcial={openPdf:async(slots,remainingBytes)=>{const n=lote++===0?3:5;return {files:Array.from({length:n},(_,i)=>({name:'Lote-'+lote+'-PDF-'+(i+1)+'.pdf',bytes:Uint8Array.from(atob(encoded),ch=>ch.charCodeAt(0))})),errors:[]};}};})();''' % json.dumps(fixture))
        page.goto(f'http://127.0.0.1:{server.server_port}/index.html')
        page.locator('.ribbon .primary').click()
        def rendered(n):
            page.wait_for_function('(n)=>document.querySelectorAll(".pdf-tab").length===n&&document.querySelector("footer [role=status]")?.textContent.includes("Página renderizada")',arg=n)
            assert page.locator('.reader canvas').count()==1
        rendered(3)
        def rect(sel): return page.locator(sel).bounding_box()
        compact=rect('.reader')
        page.get_by_role('button',name='Expandir').click()
        normal=rect('.reader')
        assert compact['height']>normal['height'],(compact,normal)
        page.get_by_role('button',name='Compactar').click()
        page.keyboard.press('F7'); assert page.locator('#pdf-sidebar').is_hidden()
        wide=rect('.reader')
        assert wide['width']>compact['width'],(wide,compact)
        page.keyboard.press('F8'); assert page.locator('#pdf-header').is_hidden() and page.locator('#pdf-ribbon').is_hidden()
        full=rect('.reader')
        assert full['height']>wide['height'],(full,wide)
        print(f'Áreas medidas (px): normal {normal}, compacta {compact}, lateral recolhida {wide}, leitura ampliada {full}',flush=True)
        assert page.locator('.pdf-tab').count()==3
        page.get_by_role('button',name='Próxima página').click()
        rendered(3); assert 'Página 2' in page.locator('.footer-page').inner_text()
        page.get_by_role('button',name='Página anterior').click()
        rendered(3)
        page.locator('.pdf-tab').first.click(button='right')
        page.get_by_role('menuitem',name='Fechar todas as abas').click()
        assert page.locator('.welcome-card > *').count()==5
        for cycle in range(5):
            page.locator('.tab-add').click()
            rendered(5)
            page.locator('.tab-select').first.click()
            rendered(5)
            page.locator('.tab-select').last.click()
            rendered(5)
            page.locator('.pdf-tab').first.click(button='right')
            page.get_by_role('menuitem',name='Fechar todas as abas').click()
            assert page.locator('.welcome-card > *').count()==5
            print(f'Ciclo {cycle+1}/5 em modo ampliado: OK',flush=True)
        page.reload()
        assert page.locator('#pdf-sidebar').is_hidden() and page.locator('#pdf-header').is_hidden()
        page.get_by_role('button',name='Mostrar barras superiores (F8)').click()
        assert page.locator('#pdf-header').is_visible() and page.locator('.app').evaluate('(el)=>el.classList.contains("pdf-tools-compact")')
        page.get_by_role('button',name='Mostrar Meu Espaço (F7)').click()
        assert page.locator('#pdf-sidebar').is_visible()
        assert not errors,errors
        print('Chromium: PDF.js real, persistência/reabertura, 5 ciclos e zero erros de console. Avisos:',warnings,flush=True)
        b.close()
finally:
    server.shutdown()
    server.server_close()
