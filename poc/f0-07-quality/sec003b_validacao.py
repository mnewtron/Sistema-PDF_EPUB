"""SEC-003B: validação de PDFium candidato, sem substituir a PoC existente."""
from datetime import datetime, timezone
import hashlib
import json
from pathlib import Path
import platform
import re
import shutil
import subprocess
import sys
import venv

HERE = Path(__file__).resolve().parent
EDITOR = HERE.parent / "f0-06-pdf-edit"
WHEEL_SHA = "74d1bace34fb01c660d0b64344d5a4b7d276942b7c6623c88ab59ea21c5acfbd"
DLL_SHA = "42d87f68957d745ce9377dfb1d8d63691e19082a7ec29ff421d22779d3142b29"
FILES = (
    "editor.py", "style_editor.py", "image_editor.py", "gui_model.py", "editor_gui.py",
    "tests/test_editor.py", "tests/test_style_editor.py",
    "tests/test_image_editor.py", "tests/test_gui_model.py",
)
FIXTURES = {
    "fixtures/MarcialReader_edicao_teste.pdf": "8e79354dc54c4cf7a1b2a3c25b2bdfa4d397ded8806a831fcb6c7d5c17a30714",
    "fixtures/MarcialReader_imagens_teste.pdf": "f4ee5c3cc9557d9fa97dba4659dc17ab6c5eadb7eb72a54274c2f396fc5a0a7d",
    "fixtures/imagem_azul.jpg": "5794a98988733b558521d1b9108af505b66dbf3c833a3a4997652ae8c4415f50",
    "fixtures/imagem_verde.jpg": "4779b4e63e2e61a26bdd7414d59bdcf1d5e5b3d47d6b5f4ee2e781ec1505fe16",
}
OLD = """    bmp = obj.get_bitmap()
    try:
        digest = hashlib.sha256(bytes(bmp.buffer)).hexdigest()
        return (tuple(round(x, 3) for x in obj.get_bounds()), bmp.width, bmp.height, digest)
    finally:
        bmp.close()
"""
NEW = """    # Copie os bytes; deixe o finalizador do buffer nativo cuidar do bitmap.
    # Nenhum ponteiro nem objeto que referencia o buffer escapa desta função.
    bmp = obj.get_bitmap()
    digest = hashlib.sha256(bytes(bmp.buffer)).hexdigest()
    return (tuple(round(x, 3) for x in obj.get_bounds()), bmp.width, bmp.height, digest)
"""

def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def get_source(root, relative):
    p = (root / relative).resolve()
    if not p.is_relative_to(root.resolve()) or not p.is_file():
        raise ValueError(f"Arquivo esperado ausente ou fora da PoC: {relative}")
    return p

def patch(text):
    if text.count(OLD) != 1:
        raise ValueError("image_editor.py difere da revisão esperada; não foi alterado.")
    return text.replace(OLD, NEW, 1)

def capture(root):
    return {rel: sha(get_source(root, rel)) for rel in (*FILES, *FIXTURES)}

def prepare_candidate(root, dest):
    before = capture(root)
    if any(before[k] != expected for k, expected in FIXTURES.items()):
        raise ValueError("Fixture diferente da versão sintética original. Não use documentos pessoais.")
    if dest.exists():
        raise ValueError("Pasta candidata já existe; nada sobrescrito.")
    patched = patch(get_source(root, "image_editor.py").read_text(encoding="utf-8-sig"))
    dest.mkdir(parents=True)
    for rel in before:
        target = dest / rel
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(get_source(root, rel), target)
    (dest / "image_editor.py").write_text(patched, encoding="utf-8")
    (dest / "requirements-sec003b.txt").write_text(
        f"pypdfium2==5.15.2 --hash=sha256:{WHEEL_SHA}\n", encoding="ascii"
    )
    return before

def check_result(code, output):
    count = re.search(r"(?m)^Ran (\d+) tests? in ", output)
    n = int(count.group(1)) if count else 0
    warning = "Explicitly closing" in output
    passed = code == 0 and n == 45 and output.strip().endswith("\nOK") and not warning
    return {"codigo": code, "testes": n, "aviso_bitmap": warning, "aprovado": passed}

def child(args, cwd, timeout):
    result = subprocess.run([str(x) for x in args], cwd=cwd,
                            stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                            encoding="utf-8", errors="replace", timeout=timeout)
    print(result.stdout, end="", flush=True)
    return result.returncode, result.stdout

METADATA = """
import importlib.metadata as m, json, pathlib, hashlib, platform, sqlite3, ssl
d=m.distribution('pypdfium2')
p=pathlib.Path(d.locate_file('pypdfium2_raw/pdfium.dll'))
v=pathlib.Path(d.locate_file('pypdfium2_raw/version.json'))
print(json.dumps({'pypdfium2':d.version,'pdfium':json.loads(v.read_text(encoding='utf-8-sig')),
 'dll_sha256':hashlib.sha256(p.read_bytes()).hexdigest(), 'python':platform.python_version(),
 'sqlite':sqlite3.sqlite_version,'openssl':ssl.OPENSSL_VERSION,
 'avisos_licenca':d.metadata.get_all('License-File') or []}))
"""

def main():
    if sys.platform != "win32" or platform.machine().lower() not in ("amd64", "x86_64"):
        print("Esta validação instalável é destinada ao Windows x64.")
        return 1
    out = HERE / "saida"
    out.mkdir(exist_ok=True)
    stamp = datetime.now(timezone.utc).strftime("%Y%m%d_%H%M%S_%f")
    dest = out / ("sec003b_candidato_" + stamp)
    reportpath = out / ("sec003b_" + stamp + ".json")
    report = {"versao":"SEC-003B-1", "candidato":dest.name, "aprovado":False}
    before = None
    try:
        print("Preparando cópia independente da PoC...")
        before = prepare_candidate(EDITOR, dest)
        report["originais_sha256"] = before
        report["candidato_antes_sha256"] = capture(dest)
        print("Criando ambiente virtual candidato...")
        venv.EnvBuilder(with_pip=True, clear=False).create(dest / ".venv")
        python = dest / ".venv/Scripts/python.exe"
        print("Instalando pypdfium2 fixado, com verificação SHA-256...")
        code, output = child([python, "-m", "pip", "--isolated", "--disable-pip-version-check",
                              "install", "--index-url", "https://pypi.org/simple",
                              "--no-deps", "--only-binary=:all:", "--require-hashes",
                              "-r", "requirements-sec003b.txt"], dest, 300)
        report["instalacao_codigo"] = code
        if code: raise RuntimeError("Instalação não concluída.")
        code, output = child([python, "-c", METADATA], dest, 30)
        if code: raise RuntimeError("Versão nativa não pôde ser confirmada.")
        info = json.loads(output)
        report["runtime"] = info
        versions = tuple(info["pdfium"].get(part) for part in ("major","minor","build","patch"))
        if info["pypdfium2"] != "5.15.2" or versions != (159,0,8149,0) or info["dll_sha256"] != DLL_SHA:
            raise ValueError("Versão ou hash da DLL divergente; testes interrompidos.")
        print("Executando os 45 testes da PoC de edição...")
        code, output = child([python,"-m","unittest","discover","-s","tests","-v"], dest, 120)
        report["testes"] = check_result(code, output)
        report["log_testes"] = output[-24000:]
        report["candidato_preservado"] = capture(dest) == report["candidato_antes_sha256"]
        if not report["testes"]["aprovado"] or not report["candidato_preservado"]:
            raise RuntimeError("Regressão ou avisos encontrados.")
        report["aprovado"] = True
    except (OSError, ValueError, RuntimeError, subprocess.SubprocessError) as exc:
        report["erro"] = str(exc)
        print("PENDÊNCIA:", exc)
    finally:
        if before is not None:
            try: report["originais_preservados"] = capture(EDITOR) == before
            except (OSError, ValueError): report["originais_preservados"] = False
            report["aprovado"] = report["aprovado"] and report["originais_preservados"]
        reportpath.write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding="utf-8")
        print("RELATÓRIO:", reportpath)
    if report["aprovado"]:
        print("TESTES APROVADOS; falta validação gráfica Windows.")
        print("Para abrir a interface candidata (PowerShell):")
        print(f'& "{dest / ".venv/Scripts/python.exe"}" "{dest / "editor_gui.py"}"')
    return 0 if report["aprovado"] else 1

if __name__=="__main__":
    sys.exit(main())
