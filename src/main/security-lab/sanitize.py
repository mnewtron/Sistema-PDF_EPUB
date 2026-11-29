"""F7-02: reconstruct only verified synthetic text pages; no arbitrary source."""
import base64
import hashlib
import io
import json
import sys
from importlib.metadata import version
from pathlib import Path

DIR = Path(__file__).resolve().parents[3] / "resources/fixtures/security"
FIXTURES = {
    "normal": ("sanitizacao_demo.pdf", "fd85dfe48ae57cd5b361404dc8a1cd6d36a083d5c9a22c77a2ba79b9b6b85491"),
    "signed": ("assinatura_marcador_demo.pdf", "1d8cdb4e73436247576f338eb5457ae17452ec415a717f61b2110fc3057cef6a"),
}
PINS = {"pypdf": "6.21.4", "cryptography": "50.0.0", "cffi": "2.1.1", "pycparser": "3.0"}
TARGETS = ("p1", "p2")

def validate(job):
    if type(job) is not dict or set(job) != {"sample", "mode", "targets", "confirmed"} or job["confirmed"] is not True:
        raise ValueError()
    sample, mode, targets = job["sample"], job["mode"], job["targets"]
    if type(sample) is not str or sample not in FIXTURES or type(mode) is not str or mode not in ("sanitize", "redact"):
        raise ValueError()
    if type(targets) is not list or len(targets) > 2 or any(type(t) is not str or t not in TARGETS for t in targets) or len(set(targets)) != len(targets):
        raise ValueError()
    if (mode == "redact") != bool(targets):
        raise ValueError()
    return sample, mode, targets

def source_bytes(sample):
    name, digest = FIXTURES[sample]
    f = DIR / name
    if f.is_symlink() or not f.is_file() or f.stat().st_size > 65536:
        raise ValueError()
    b = f.read_bytes()
    if hashlib.sha256(b).hexdigest() != digest:
        raise ValueError()
    return b

def objects(reader):
    from pypdf.generic import DictionaryObject, ArrayObject, IndirectObject
    seen = set()
    def walk(node):
        if isinstance(node, IndirectObject):
            key = (node.idnum, node.generation)
            if key in seen:
                return
            seen.add(key)
            yield from walk(node.get_object())
        elif isinstance(node, DictionaryObject):
            yield node
            for value in node.values():
                yield from walk(value)
        elif isinstance(node, ArrayObject):
            for value in node:
                yield from walk(value)
    for generation, entries in reader.xref.items():
        for num in entries:
            if num:
                yield from walk(IndirectObject(num, generation, reader))
    yield from walk(reader.trailer)

def signature_marker(reader):
    return any(d.get("/Type") == "/Sig" or d.get("/FT") == "/Sig" or "/ByteRange" in d or "/SigFlags" in d or "/Perms" in d for d in objects(reader))

def rows(page, index, original):
    """A restricted grammar, exact coordinates and texts. Never copy streams."""
    from pypdf.generic import TextStringObject
    if list(page.mediabox) != [0, 0, 612, 792] or page.rotation != 0:
        raise ValueError()
    operations = page.get_contents().operations
    if len(operations) % 6:
        raise ValueError()
    result = []
    for i in range(0, len(operations), 6):
        a = operations[i:i+6]
        if [op for _,op in a] != [b"BT",b"Tf",b"Td",b"Tr",b"Tj",b"ET"] or a[0][0] or a[5][0] or a[1][0] != ["/F1",14] or len(a[2][0]) != 2 or a[2][0][0] != 72 or a[3][0] not in ([0],[3]) or len(a[4][0]) != 1 or not isinstance(a[4][0][0],TextStringObject):
            raise ValueError()
        result.append((int(a[2][0][1]),int(a[3][0][0]),str(a[4][0][0])))
    if original:
        expected=[(740,0,f"Informação pública - página {index}"),(700,0,f"MR_SIGILO_P{index}_FICTICIO"),(660,0,f"Texto preservado {index}"),(620,3,f"MR_OCULTO_P{index}_FICTICIO")]
        if result != expected:
            raise ValueError()
    return result

def build(clean):
    from pypdf import PdfWriter
    from pypdf.generic import NameObject as N, DictionaryObject as D, DecodedStreamObject
    w=PdfWriter()
    w.metadata=None
    for lines in clean:
        p=w.add_blank_page(612,792)
        p[N("/Resources")]=D({N("/Font"):D({N("/F1"):D({N("/Type"):N("/Font"),N("/Subtype"):N("/Type1"),N("/BaseFont"):N("/Helvetica"),N("/Encoding"):N("/WinAnsiEncoding")})})})
        stream=DecodedStreamObject()
        stream.set_data(b"".join(f"BT /F1 14 Tf 72 {y} Td 0 Tr <{text.encode('cp1252').hex()}> Tj ET\n".encode("ascii") for y,_,text in lines))
        p[N("/Contents")]=w._add_object(stream)
    out=io.BytesIO();w.write(out)
    return out.getvalue()

def verify(data, clean, targets):
    from pypdf import PdfReader
    r=PdfReader(io.BytesIO(data),strict=True)
    if r.is_encrypted or len(r.pages)!=2 or "/Prev" in r.trailer or r.metadata is not None or r.xmp_metadata is not None or set(r.trailer["/Root"])!={"/Type","/Pages"}:
        raise ValueError()
    allowed={"/Type","/Pages","/Kids","/Count","/Resources","/MediaBox","/Parent","/Font","/F1","/Subtype","/BaseFont","/Encoding","/Contents","/Length","/Size","/Root"}
    if any(set(d)-allowed for d in objects(r)):
        raise ValueError()
    for i,p in enumerate(r.pages,1):
        expected=clean[i-1]
        if rows(p,i,False)!=expected or p.extract_text().splitlines()!=[t for _,_,t in expected] or p.annotations:
            raise ValueError()
    forbidden=["MR_OCULTO","MR_META","MR_AUTOR","MR_XMP","MR_ANEXO","MR_NOTA","MR_SCRIPT","MR_ACAO"]+[f"MR_SIGILO_{t.upper()}_FICTICIO" for t in targets]
    # Scan serialized bytes as well as every decoded stream and dictionary string.
    for marker in forbidden:
        raw=marker.encode("ascii")
        if raw in data or raw.hex().encode() in data.lower() or any(raw in str(d).encode("utf-8") or (hasattr(d,"get_data") and raw in d.get_data()) for d in objects(r)):
            raise ValueError()
    if len(data)>65536:
        raise ValueError()

def process(job):
    from pypdf import PdfReader
    sample,mode,targets=validate(job)
    if any(version(k)!=v for k,v in PINS.items()):
        raise ValueError()
    source=source_bytes(sample)
    r=PdfReader(io.BytesIO(source),strict=True)
    if r.is_encrypted:
        raise ValueError()
    if signature_marker(r):
        return {"blocked": True}
    if sample!="normal" or len(r.pages)!=2:
        raise ValueError()
    clean=[]
    for i,p in enumerate(r.pages,1):
        current=[]
        for y,render,text in rows(p,i,True):
            if render==3:
                continue
            if f"p{i}" in targets and y==700:
                text="[TRECHO REMOVIDO]"
            current.append((y,0,text))
        clean.append(current)
    data=build(clean)
    verify(data,clean,targets)
    if source_bytes(sample)!=source:
        raise ValueError()
    return {"pdf":base64.b64encode(data).decode("ascii")}

if __name__=="__main__":
    try:
        raw=sys.stdin.buffer.read(4097)
        if len(raw)>4096:
            raise ValueError()
        print(json.dumps(process(json.loads(raw))))
    except Exception:
        print('{"error":"Falha na sanitização ou verificação da amostra."}')
        sys.exit(1)
