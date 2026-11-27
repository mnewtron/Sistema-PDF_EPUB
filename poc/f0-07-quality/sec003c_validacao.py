"""SEC-003C: Python 3.14.10 e PDFium aprovado, em cópia privada da PoC."""
import argparse
from datetime import datetime, timezone
import hashlib
import json
from pathlib import Path, PurePosixPath
import platform
import re
import subprocess
import sys
from zipfile import ZipFile

import sec003b_validacao as b

RUNTIME_NAME = "python-3.14.10-amd64.zip"
RUNTIME_SHA = "cc28026a650970cc1570bb127312f1f9634eb67abfe157ae6ca1acbbc627d091"
EXPECTED_OLD_DLL = "01be7a757183793f15eb35de9d9da424fc07d24b5560e8c3822f52812b2ad89a"
EXPECTED_SOURCE = {
    "editor.py": "f8bd09e9a5dae1f743a8d940c2b1ce12f468ff48496119c364de94dca250414f",
    "style_editor.py": "7fd779585931063f7589c5f2ce2a93be28b63968f37ed2ac3828e25da9e86ff9",
    "image_editor.py": "6438ca6ed559edff07c5973ba0ae6c07cfd5c2f22f9c54661407037a432d3361",
    "gui_model.py": "dbbe1907d5a58ff596b504d422e8c40c03159538da0177957584dc699019bcf8",
    "editor_gui.py": "4d7929ab564f9e0bbc928b7b380dbfd5c306b493efa1bc71abd59dcc708cec2b",
    "tests/test_editor.py": "573f3202988389ed952a26c49690801332dffcd7bb47b6763d00e1518a6a13fc",
    "tests/test_style_editor.py": "477b46c5dad7714badf56ac886bdd584b9c85215e408ce71ee5ba1459fdaf7e6",
    "tests/test_image_editor.py": "ee8603aeb3c8be7145f82505d2d9f0bbace47bf88de8530d7c1261aa8f463ff7",
    "tests/test_gui_model.py": "f86d6bfb91ae76c920d11b84e5561d86fad6ba26eb565d3fcb0249ab970d184a",
    **b.FIXTURES,
}
EXPECTED_PATCH = "b9886b2c3d3fec6f865e7c19c0ceac593ff65e9a7460fdaf3f4c168f4075ed7c"

def sha(path):
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1024*1024), b""):
            h.update(chunk)
    return h.hexdigest()

def verify_archive(path):
    if not path.is_file() or sha(path) != RUNTIME_SHA:
        raise ValueError("ZIP do Python ausente ou SHA-256 diferente do manifesto oficial. Baixe novamente.")
    return RUNTIME_SHA

def archive_members(z):
    seen = set()
    total = 0
    for info in z.infolist():
        name = info.filename
        p = PurePosixPath(name)
        if not p.parts or p.is_absolute() or "\\" in name or ":" in name or ".." in p.parts:
            raise ValueError("Caminho inválido no ZIP.")
        if (info.external_attr >> 16) & 0o170000 == 0o120000:
            raise ValueError("Link simbólico no ZIP.")
        canonical = p.as_posix().casefold()
        if canonical in seen:
            raise ValueError("Caminho duplicado no ZIP.")
        seen.add(canonical)
        total += info.file_size
        if total > 500 * 1024 * 1024:
            raise ValueError("ZIP excede o limite de extração de 500 MiB.")
    if "python.exe" not in seen:
        raise ValueError("Distribuição completa Python esperada.")

def extract_runtime(path, dest):
    verify_archive(path)
    if dest.exists():
        raise ValueError("Diretório de runtime já existe; nada sobrescrito.")
    with ZipFile(path) as z:
        archive_members(z)
        dest.mkdir()
        z.extractall(dest)
    return dest / "python.exe"

def verify_sources(root):
    actual = b.capture(root)
    if actual != EXPECTED_SOURCE:
        changed = [x for x in EXPECTED_SOURCE if actual.get(x) != EXPECTED_SOURCE[x]]
        raise ValueError("Código/fixtures diferem da base aprovada SEC-003B: " + ", ".join(changed))
    return actual

def runtime_info(python, cwd, full=False):
    code = """
import json, platform, ssl, sqlite3, struct, sys
d={'python':platform.python_version(),'arch':platform.machine(),'bits':struct.calcsize('P')*8,
   'sqlite':sqlite3.sqlite_version,'openssl':ssl.OPENSSL_VERSION,'base_prefix':sys.base_prefix}
"""
    if full:
        code += """
import tkinter
t=tkinter.Tcl()
d['tcl']=t.call('info','patchlevel')
root=tkinter.Tk()
try:
    root.withdraw()
    from tkinter import ttk
    label=ttk.Label(root,text='MarcialReader')
    label.pack()
    root.update_idletasks()
    d['tk']=root.tk.call('package','provide','Tk')
    d['tk_teste']=label.cget('text')=='MarcialReader'
finally:
    root.destroy()
with sqlite3.connect(':memory:') as con:
    con.execute('CREATE TABLE teste (id INTEGER PRIMARY KEY, nome TEXT)')
    con.execute('INSERT INTO teste VALUES (?,?)',(1,'MarcialReader'))
    d['sqlite_teste']=con.execute('SELECT nome FROM teste WHERE id=?',(1,)).fetchone()[0]=='MarcialReader'
d['ssl_teste']=bool(ssl.create_default_context())
"""
    code += "\nprint(json.dumps(d))"
    status, output=b.child([python,"-I","-c",code],cwd,60)
    if status:
        raise RuntimeError("Diagnóstico Python não concluído.")
    return json.loads(output)

def native_info(python,cwd):
    code,output=b.child([python,"-I","-c",b.METADATA],cwd,60)
    if code:
        raise RuntimeError("Inventário do motor PDFium não concluído.")
    return json.loads(output)

def original_info(python):
    return {"runtime":runtime_info(python,b.EDITOR),"pdfium":native_info(python,b.EDITOR)}

def verify_runtime(info, base):
    if info.get("python") != "3.14.10" or info.get("bits") != 64 or info.get("arch","").lower() not in ("amd64","x86_64"):
        raise ValueError("Python candidato não corresponde ao Windows x64 3.14.10.")
    if Path(info["base_prefix"]).resolve() != base.resolve():
        raise ValueError("Runtime candidato não usa a pasta privada.")
    if not info.get("sqlite_teste") or not info.get("ssl_teste") or not info.get("tcl") or not info.get("tk_teste"):
        raise ValueError("Falha no diagnóstico SQLite/SSL/Tcl.")

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--runtime-zip",type=Path,required=True)
    args=parser.parse_args()
    if sys.platform != "win32" or platform.machine().lower() not in ("amd64","x86_64"):
        print("Execute somente no Windows x64.")
        return 1
    out=b.HERE/"saida"
    out.mkdir(exist_ok=True)
    stamp=datetime.now(timezone.utc).strftime("%Y%m%d_%H%M%S_%f")
    dest=out/("sec003c_"+stamp)
    report_path=out/("sec003c_"+stamp+".json")
    report={"versao":"SEC-003C-1","aprovado":False,"candidato":dest.name}
    before=None
    original_python=Path(sys.executable)
    try:
        print("Conferindo o ZIP oficial...")
        report["runtime_zip_sha256"]=verify_archive(args.runtime_zip)
        before=verify_sources(b.EDITOR)
        report["originais_sha256"]=before
        report["original_antes"]=original_info(original_python)
        old=report["original_antes"]
        if old["runtime"]["python"]!="3.14.2" or old["pdfium"]["pypdfium2"]!="5.8.0" or old["pdfium"]["dll_sha256"]!=EXPECTED_OLD_DLL:
            raise ValueError("O ambiente original não coincide com a linha de base SEC-003A; informe o resultado.")
        dest.mkdir()
        report["base_candidata"]=b.prepare_candidate(b.EDITOR,dest/"editor")
        candidate=dest/"editor"
        after=b.capture(candidate)
        expected={**EXPECTED_SOURCE,"image_editor.py":EXPECTED_PATCH}
        if after != expected:
            raise ValueError("Cópia não coincide com o motor aprovado.")
        report["candidato_sha256"]=after
        runtime=dest/"python"
        python=extract_runtime(args.runtime_zip,runtime)
        print("Verificando Python, SQLite, OpenSSL e Tcl/Tk...")
        info=runtime_info(python,candidate,True)
        verify_runtime(info,runtime)
        report["runtime_python"]=info
        # O venv de teste é baseado no runtime privado, nunca no Python global.
        code, _=b.child([python,"-I","-m","venv",str(dest/".venv")],candidate,180)
        if code: raise RuntimeError("Não foi possível criar o venv privado.")
        vpython=dest/".venv/Scripts/python.exe"
        vinfo=runtime_info(vpython,candidate,True)
        verify_runtime(vinfo,runtime)
        report["runtime_venv"]=vinfo
        print("Instalando o mesmo PDFium aprovado, com hash fixado...")
        code,_=b.child([vpython,"-I","-m","pip","--isolated","--disable-pip-version-check",
                        "install","--index-url","https://pypi.org/simple","--no-deps",
                        "--only-binary=:all:","--require-hashes",
                        "-r","requirements-sec003b.txt"],candidate,300)
        report["instalacao_codigo"]=code
        if code: raise RuntimeError("Instalação não concluída.")
        native=native_info(vpython,candidate)
        report["runtime_pdfium"]=native
        version=tuple(native["pdfium"].get(k) for k in ("major","minor","build","patch"))
        if native["pypdfium2"]!="5.15.2" or version!=(159,0,8149,0) or native["dll_sha256"]!=b.DLL_SHA:
            raise ValueError("Motor PDFium não coincide com o aprovado.")
        code,output=b.child([vpython,"-m","unittest","discover","-s","tests","-v"],candidate,120)
        report["testes"]=b.check_result(code,output)
        report["log_testes"]=output[-24000:]
        report["candidato_preservado"]=b.capture(candidate)==after
        if not report["testes"]["aprovado"] or not report["candidato_preservado"]:
            raise RuntimeError("Regressão do editor.")
        # Coletor anterior executado com runtime novo; não instala dependências extras.
        code,output=b.child([vpython,"-m","unittest","discover","-s",str(b.HERE/"tests"),"-v"],b.HERE,120)
        count=re.search(r"(?m)^Ran (\d+) tests? in ",output)
        quality_count=int(count.group(1)) if count else 0
        report["testes_qualidade"]={"codigo":code,"testes":quality_count,"log":output[-24000:]}
        if code or quality_count!=41: raise RuntimeError("Regressão ou contagem inesperada dos coletores de qualidade.")
        report["aprovado"]=True
    except (OSError, ValueError, RuntimeError, subprocess.SubprocessError) as exc:
        report["erro"]=str(exc)
        print("PENDÊNCIA:",exc)
    finally:
        if before is not None:
            try:
                report["originais_preservados"]=b.capture(b.EDITOR)==before
                report["original_depois"]=original_info(original_python)
                report["runtime_original_preservado"]=report.get("original_antes")==report["original_depois"]
            except (OSError, ValueError, RuntimeError, subprocess.SubprocessError):
                report["originais_preservados"]=False
                report["runtime_original_preservado"]=False
            report["aprovado"]=report["aprovado"] and report["originais_preservados"] and report["runtime_original_preservado"]
        report_path.write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding="utf-8")
        print("RELATÓRIO:",report_path)
    if report["aprovado"]:
        print("TESTES APROVADOS; falta validação gráfica.")
        print(f'& "{dest / ".venv/Scripts/python.exe"}" "{dest / "editor/editor_gui.py"}"')
    return 0 if report["aprovado"] else 1

if __name__=="__main__":
    sys.exit(main())
