"""Instala exclusivamente o runtime privado já aprovado, sem rede nem alteração do Python global."""
from pathlib import Path, PurePosixPath
import argparse, hashlib, json, os, platform, shutil, subprocess, sys, tempfile, zipfile

RUNTIME = "cc28026a650970cc1570bb127312f1f9634eb67abfe157ae6ca1acbbc627d091"
WHEEL = "74d1bace34fb01c660d0b64344d5a4b7d276942b7c6623c88ab59ea21c5acfbd"
ROOT = Path(__file__).resolve().parents[1]
TARGET = ROOT / "saida/editor-f501"
WORKER = ROOT / "src/main/editor-lab/worker.py"


def extract(source, destination, digest):
    if hashlib.sha256(source.read_bytes()).hexdigest() != digest:
        raise ValueError("Hash da dependência divergente: " + source.name)
    with zipfile.ZipFile(source) as z:
        seen = set()
        total = 0
        for member in z.infolist():
            p = PurePosixPath(member.filename)
            canonical = str(p).casefold()
            if not p.parts or p.is_absolute() or ".." in p.parts or "\\" in member.filename or ":" in member.filename or canonical in seen or (member.external_attr >> 16) & 0o170000 == 0o120000:
                raise ValueError("Arquivo compactado inválido.")
            seen.add(canonical)
            total += member.file_size
            if total > 500*1024*1024:
                raise ValueError("Arquivo compactado excede o limite.")
        destination.mkdir()
        z.extractall(destination)


def verify(base):
    python = base / "python/python.exe"
    if hashlib.sha256(python.read_bytes()).hexdigest() != "d718435b892db4ad5b547d12fec61be7baa7faf7a58d857ea58053be24c7a000":
        raise ValueError("Executável Python divergente.")
    env = {k: os.environ[k] for k in ("SystemRoot", "WINDIR", "TEMP", "TMP") if k in os.environ}
    env["PATH"] = str(python.parent) + os.pathsep + str(Path(env["SystemRoot"]) / "System32")
    result = subprocess.run([str(python), "-I", "-B", str(WORKER)], input=b'{"version":1,"operation":"preview"}', capture_output=True, cwd=python.parent, env=env, timeout=30)
    if result.returncode != 0 or not json.loads(result.stdout).get("ok"):
        raise ValueError("Não foi possível executar a prévia de verificação. Runtime não aprovado.")
    print("Runtime privado e PDFium verificados; prévia aprovada.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--dependencias", type=Path, required=True)
    a = parser.parse_args()
    if sys.platform != "win32" or platform.machine().lower() not in ("amd64", "x86_64"):
        raise ValueError("Execute no Windows x64.")
    if TARGET.exists():
        verify(TARGET)
        print("Runtime já preparado. Nenhum arquivo foi sobrescrito.")
        return
    TARGET.parent.mkdir(exist_ok=True)
    for p in (TARGET.parent, ROOT):
        if p.is_symlink() or p.is_junction():
            raise ValueError("Pasta de runtime redirecionada.")
    tmp = Path(tempfile.mkdtemp(prefix="editor-f501-", dir=TARGET.parent))
    try:
        extract(a.dependencias / "python-3.14.10-amd64.zip", tmp/"python", RUNTIME)
        extract(a.dependencias / "pypdfium2-5.15.2-py3-none-win_amd64.whl", tmp/"packages", WHEEL)
        verify(tmp)
        tmp.rename(TARGET)
    finally:
        if tmp.exists():
            shutil.rmtree(tmp)
    print("EDITOR_F501_RUNTIME_APROVADO")


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        print("INTERROMPIDO:", str(exc))
        sys.exit(1)
