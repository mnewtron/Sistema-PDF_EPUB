"""Fixed synthetic corpus only; neither PDF actions nor embedded files are executed."""
import base64, hashlib, io, json, sys
from pathlib import Path
from importlib.metadata import version
from pypdf import PdfReader, PdfWriter

ROOT=Path(__file__).resolve().parents[3]/"resources/fixtures"
CORPUS={
 "estudo":("pipeline/estudo.pdf","cf0077f61590d04c266579909434be79a17deb6f280d68cc280ecb1775d50c9d"),
 "consulta":("pipeline/consulta.pdf","c6241e698b7f661d62c44596b56003b2c030fcde7f8c46071010c4cf887b7fce"),
 "active":("forms/ativo_demo.pdf","c4c67c3ed9bb728edf33ac09dd65724640d24970202c8bc12da1ac838fd48aa0"),
 "xfa":("forms/xfa_demo.pdf","68d1395a3a96f8d3cb1761d1f7ad9a4af6efad8ccfdefbe8ee6b2d5875239cd5"),
 "portfolio":("pipeline/portfolio.pdf","f2787c15cbd3c8d026c8384a932f568efb91647b764f9e3f15b8522d68dcd1e4")}
PINS={"pypdf":"6.21.4","cryptography":"50.0.0","cffi":"2.1.1","pycparser":"3.0"}
def require(ok):
    if not ok: raise ValueError("Amostra ou operação inválida.")
def source(sample):
    name,sha=CORPUS[sample];p=ROOT/name
    require(p.is_file() and not p.is_symlink() and p.stat().st_size<131072)
    b=p.read_bytes();require(hashlib.sha256(b).hexdigest()==sha);return b
def diagnose(r):
    root=r.trailer["/Root"]
    if r.is_encrypted:return "protected"
    if "/Collection" in root:return "portfolio"
    form=root.get("/AcroForm")
    if form is not None and "/XFA" in form.get_object():return "xfa"
    if any(k in root for k in ("/OpenAction","/AA","/Names")) or (form is not None and "/AA" in form.get_object()) or any("/AA" in p or any("/A" in a.get_object() or "/AA" in a.get_object() for a in p.annotations or []) for p in r.pages):return "active"
    require(form is None and set(root)=={"/Type","/Pages"} and 1<=len(r.pages)<=2 and all(not p.annotations for p in r.pages))
    return "normal"
def process(j):
    require(type(j) is dict and set(j)=={"sample","pipeline"} and type(j["sample"]) is str and j["sample"] in CORPUS and j["pipeline"] in ("rotate-compress","compress-text","rotate-compress-text"))
    require(all(version(k)==v for k,v in PINS.items()))
    sample=j["sample"];b=source(sample);r=PdfReader(io.BytesIO(b),strict=True);d=diagnose(r)
    require(d==("normal" if sample in ("estudo","consulta") else sample))
    if d!="normal":return {"diagnosis":d}
    w=PdfWriter();w.metadata=None
    text=[p.extract_text() for p in r.pages]
    for p in r.pages:
        page=w.add_page(p)
        if j["pipeline"] in ("rotate-compress","rotate-compress-text"):page.rotate(90)
        page.compress_content_streams()
    out=io.BytesIO();w.write(out);pdf=out.getvalue()
    rr=PdfReader(io.BytesIO(pdf),strict=True)
    require(diagnose(rr)=="normal" and len(rr.pages)==len(r.pages) and 0<len(pdf)<131072)
    for i,p in enumerate(rr.pages):
        require(p.extract_text()==text[i] and list(p.mediabox)==list(r.pages[i].mediabox) and p.rotation==(90 if j["pipeline"] in ("rotate-compress","rotate-compress-text") else 0) and p.get_contents().get_data()==r.pages[i].get_contents().get_data())
    require(source(sample)==b)
    result={"diagnosis":d,"pdf":base64.b64encode(pdf).decode("ascii")}
    if j["pipeline"] in ("compress-text","rotate-compress-text"):result["text"]="\n\n".join(f"Página {i+1}\n{t}" for i,t in enumerate(text))+"\n"
    return result
if __name__=="__main__":
    try:
        raw=sys.stdin.buffer.read(4097);require(len(raw)<=4096)
        print(json.dumps(process(json.loads(raw))))
    except Exception:
        print('{"error":"Operação inválida ou não autorizada."}');sys.exit(1)
