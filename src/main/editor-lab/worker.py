"""F5-01: uma fixture, uma operação, nenhum caminho fornecido pelo renderer."""
import base64
import hashlib
import io
import json
import pathlib
import struct
import sys
import tempfile
import zlib

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parents[2]
FIXTURE = ROOT / "resources/fixtures/editor_lab_texto.pdf"
SOURCE_SHA = "8e79354dc54c4cf7a1b2a3c25b2bdfa4d397ded8806a831fcb6c7d5c17a30714"
WINDOWS_DLL = "42d87f68957d745ce9377dfb1d8d63691e19082a7ec29ff421d22779d3142b29"
LINUX_DLL = "c76dc0f7839644bfa7c3e3107a6068df714e339c861bb7d4519907b821d427f9"
ORIGINAL = "Status: EM REVISAO"


def sha(data):
    return hashlib.sha256(data).hexdigest()


def validate_job(job):
    if type(job) is not dict:
        raise ValueError("Solicitação inválida.")
    if job == {"version": 1, "operation": "preview"} and type(job["version"]) is int:
        return None
    if set(job) != {"version", "operation", "text"} or type(job["version"]) is not int or job["version"] != 1 or job["operation"] != "replace":
        raise ValueError("Operação não autorizada.")
    text = job["text"]
    if type(text) is not str or not text.strip() or len(text) > 80 or text == ORIGINAL or not all(c.isprintable() for c in text):
        raise ValueError("Informe uma linha de texto nova com até 80 caracteres.")
    try:
        text.encode("cp1252")
    except UnicodeEncodeError:
        raise ValueError("Use caracteres ocidentais, incluindo acentos portugueses.") from None
    return text


def load_engine(linux_test=False):
    # Production never accepts a runtime path in the request.
    if linux_test and sys.platform == "linux":
        import importlib.util
        spec = importlib.util.find_spec("pypdfium2_raw")
        if spec is None or sha((pathlib.Path(spec.origin).parent / "libpdfium.so").read_bytes()) != LINUX_DLL:
            raise ValueError("Motor Linux de testes não aprovado.")
    else:
        if sys.platform != "win32" or sys.version_info[:3] != (3, 14, 10) or struct.calcsize("P") != 8:
            raise ValueError("Runtime privado Windows x64 3.14.10 necessário.")
        packages = pathlib.Path(sys.executable).resolve().parent.parent / "packages"
        dll = packages / "pypdfium2_raw" / "pdfium.dll"
        if sha(dll.read_bytes()) != WINDOWS_DLL:
            raise ValueError("Hash PDFium inválido.")
        sys.path.insert(0, str(packages))
    import pypdfium2 as pdfium
    if str(pdfium.PYPDFIUM_INFO) != "5.15.2" or tuple(getattr(pdfium.PDFIUM_INFO, k) for k in ("major", "minor", "build", "patch")) != (159, 0, 8149, 0):
        raise ValueError("Versão PDFium inesperada.")
    sys.path.insert(0, str(HERE))
    import editor
    return pdfium, editor


def png(page):
    # PNG RGB, sem bibliotecas de imagem adicionais nem carregamento de fontes externas.
    bitmap = page.render(scale=1, rev_byteorder=True, prefer_bgrx=True)
    try:
        w, h = bitmap.width, bitmap.height
        if w > 1200 or h > 1200 or bitmap.n_channels != 4:
            raise ValueError("Prévia fora dos limites.")
        raw = bytes(bitmap.buffer)
        rows = []
        for y in range(h):
            line = raw[y*bitmap.stride:y*bitmap.stride+w*4]
            rgb = bytearray(w*3)
            rgb[0::3], rgb[1::3], rgb[2::3] = line[0::4], line[1::4], line[2::4]
            rows.append(b"\0" + rgb)
        def chunk(kind, data):
            return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind+data))
        return (b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", w,h,8,2,0,0,0))
                + chunk(b"IDAT", zlib.compress(b"".join(rows), 6)) + chunk(b"IEND", b""))
    finally:
        bitmap.close()


def inspect(pdfium, editor, data):
    with pdfium.PdfDocument(data) as doc:
        editor.validate_doc(doc)
        if len(doc) != 2:
            raise ValueError("A fixture deve ter duas páginas.")
        previews = []
        for i in range(2):
            page = doc[i]
            try:
                previews.append(png(page))
            finally:
                page.close()
        return editor.snapshot(doc), previews


def run_images(job, linux_test):
    sys.path.insert(0,str(HERE))
    import image_editor as im
    if type(job.get("version")) is not int or job["version"]!=1:
        raise ValueError("Protocolo inválido.")
    if job["operation"]=="image-inspect" and set(job)=={"version","operation"}:
        plan=im.INITIAL;edited=False
    elif job["operation"]=="image-edit" and set(job)=={"version","operation","images"}:
        plan=im.validate_images(job["images"]);edited=plan!=im.INITIAL
        if not edited:raise ValueError("Use restaurar para voltar ao original.")
    else:raise ValueError("Operação não autorizada.")
    assets=im.read_assets()
    source=assets["MarcialReader_imagens_teste.pdf"]
    pdfium,editor=load_engine(linux_test)
    before,previews=inspect(pdfium,editor,source)
    data=im.edit(pdfium,editor,source,assets,plan) if edited else source
    if not 0<len(data)<=1024*1024:raise ValueError("Saída fora do limite.")
    if edited:
        after,rendered=inspect(pdfium,editor,data)
        noimg=lambda rows:[[o for o in row if o[0]!=editor.raw.FPDF_PAGEOBJ_IMAGE] for row in rows]
        if noimg(before)!=noimg(after) or rendered[1]!=previews[1] or rendered[0]==previews[0]:
            raise ValueError("Falha na conferência da imagem.")
        previews=rendered
    if im.read_assets()!=assets:raise ValueError("Ativos alterados durante edição.")
    result={"version":1,"edited":edited,"text":"","pages":2,"originalPreserved":True,"page2Preserved":True,
            "previews":[base64.b64encode(p).decode("ascii") for p in previews],"images":plan}
    if edited:result["pdf"]=base64.b64encode(data).decode("ascii")
    return result


def run(job, linux_test=False):
    if type(job) is dict and job.get("operation") in ("image-inspect","image-edit"):
        return run_images(job,linux_test)
    extended = type(job) is dict and job.get("operation") in ("inspect", "format")
    if extended:
        if type(job.get("version")) is not int or job["version"] != 1:
            raise ValueError("Protocolo inválido.")
        if job["operation"] == "inspect" and set(job) == {"version", "operation"}:
            edits = []
        elif job["operation"] == "format" and set(job) == {"version", "operation", "edits"}:
            sys.path.insert(0, str(HERE))
            import text_editor
            edits = text_editor.validate_edits(job["edits"])
        else:
            raise ValueError("Operação não autorizada.")
        text = None
    else:
        text = validate_job(job)
    source = FIXTURE.read_bytes()
    if sha(source) != SOURCE_SHA:
        raise ValueError("Documento sintético alterado; edição bloqueada.")
    pdfium, editor = load_engine(linux_test)
    before, previews = inspect(pdfium, editor, source)
    result = {"version": 1, "edited": text is not None, "text": text or ORIGINAL, "pages": 2,
              "originalPreserved": True, "page2Preserved": True}
    if extended:
        import text_editor
        data = text_editor.edit(pdfium, editor, source, edits) if edits else source
        if not 0 < len(data) <= 1024*1024:
            raise ValueError("Saída fora do limite.")
        objects, rendered = inspect(pdfium, editor, data)
        for change in edits:
            before[0][change["id"]] = (editor.raw.FPDF_PAGEOBJ_TEXT, change["text"])
        if objects != before or rendered[1] != previews[1]:
            raise ValueError("Falha na conferência da edição.")
        if edits and rendered[0] == previews[0]:
            raise ValueError("Nenhuma alteração visual aplicada.")
        with pdfium.PdfDocument(data) as doc:
            result["objects"] = text_editor.selection(editor, doc, edits)
        result["edited"] = bool(edits)
        result["text"] = next(o["text"] for o in result["objects"] if o["id"] == 4)
        if edits:
            result["pdf"] = base64.b64encode(data).decode("ascii")
        previews = rendered
    elif text is not None:
        with tempfile.TemporaryDirectory(prefix="mr-f501-") as tmp:
            src = pathlib.Path(tmp) / "fixture.pdf"
            dest = pathlib.Path(tmp) / "result.pdf"
            src.write_bytes(source)
            editor.replace(src, dest, 1, 4, ORIGINAL, text)
            after = dest.read_bytes()
            if not 0 < len(after) <= 1024*1024:
                raise ValueError("Saída fora do limite.")
            objects, rendered = inspect(pdfium, editor, after)
            before[0][4] = (editor.raw.FPDF_PAGEOBJ_TEXT, text)
            if objects != before or previews[1] != rendered[1] or previews[0] == rendered[0]:
                raise ValueError("Falha na conferência da edição.")
            previews = rendered
            result["pdf"] = base64.b64encode(after).decode("ascii")
    if sha(FIXTURE.read_bytes()) != SOURCE_SHA:
        raise ValueError("O original foi alterado durante a operação.")
    result["previews"] = [base64.b64encode(p).decode("ascii") for p in previews]
    return result


if __name__ == "__main__":
    try:
        if len(sys.argv) != 1:
            raise ValueError("Argumentos não autorizados.")
        data = sys.stdin.buffer.read(8193)
        if len(data) > 8192:
            raise ValueError("Solicitação muito grande.")
        value = run(json.loads(data.decode("utf-8")))
        print(json.dumps({"ok": True, "value": value}, ensure_ascii=True, separators=(",", ":")))
    except (ValueError, OSError, RuntimeError) as exc:
        print(json.dumps({"ok": False, "error": str(exc)[:240]}, ensure_ascii=True))
        sys.exit(1)
