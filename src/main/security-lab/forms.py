"""F7-04: restricted form processing, no arbitrary PDF or script execution."""
import base64,hashlib,io,json,re,sys
from importlib.metadata import version
from pathlib import Path
from pypdf import PdfReader,PdfWriter
from pypdf.generic import NameObject as N,DictionaryObject as D,ArrayObject as A,NumberObject as I,TextStringObject as T,DecodedStreamObject
DIR=Path(__file__).resolve().parents[3]/"resources/fixtures/forms"
HASHES={"normal":("acroform_demo.pdf","1453462bea989e4ae695b6356de5af7c208decf12a5ad759cb3606b8cc404595"),"active":("ativo_demo.pdf","c4c67c3ed9bb728edf33ac09dd65724640d24970202c8bc12da1ac838fd48aa0"),"xfa":("xfa_demo.pdf","68d1395a3a96f8d3cb1761d1f7ad9a4af6efad8ccfdefbe8ee6b2d5875239cd5")}
PINS={"pypdf":"6.21.4","cryptography":"50.0.0","cffi":"2.1.1","pycparser":"3.0"}
TYPES={"nome":"/Tx","quantidade":"/Tx","preco":"/Tx","total":"/Tx","confirmado":"/Btn","modalidade":"/Btn","categoria":"/Ch"}
def require(x):
    if not x:raise ValueError()
def source(sample):
    name,digest=HASHES[sample];p=DIR/name
    require(not p.is_symlink() and p.is_file() and p.stat().st_size<=128*1024)
    data=p.read_bytes();require(hashlib.sha256(data).hexdigest()==digest);return data
def validate(j):
    require(type(j) is dict and set(j)=={"sample","mode","name","quantity","price","checked","radio","choice","extra","extraText"} and type(j["sample"]) is str and j["sample"] in HASHES and j["mode"] in ("inspect","fill","print"))
    require(type(j["checked"]) is bool and type(j["extra"]) is bool and j["radio"] in ("A","B") and j["choice"] in ("Estudo","Consulta","Arquivo"))
    for k in ("name","quantity","price","extraText"):
        require(type(j[k]) is str and len(j[k])<=60)
    if j["mode"]=="inspect":return None
    require(j["sample"]=="normal")
    for k in ("name","extraText"):
        require(all(32<=ord(c)<=126 or 160<=ord(c)<=255 for c in j[k]))
        j[k].encode("cp1252")
    require(j["name"].strip() and re.fullmatch(r"[1-9][0-9]{0,2}",j["quantity"]) and re.fullmatch(r"(?:0|[1-9][0-9]{0,3})(?:[.,][0-9]{1,2})?",j["price"]) and (j["extra"] or not j["extraText"]))
    parts=j["price"].replace(",",".").split(".")
    cents=int(parts[0])*100+int((parts[1] if len(parts)==2 else "").ljust(2,"0"))
    def money(c):return f"{c//100}.{c%100:02}"
    values={"nome":j["name"],"quantidade":j["quantity"],"preco":money(cents),"total":money(cents*int(j["quantity"])),"confirmado":"/Yes" if j["checked"] else "/Off","modalidade":"/"+j["radio"],"categoria":j["choice"]}
    if j["extra"]:values["adicional"]=j["extraText"]
    return values
def inspect(r):
    root=r.trailer["/Root"];form=root.get("/AcroForm")
    require(form is not None and not r.is_encrypted and len(r.pages)==1)
    if "/XFA" in form:return "xfa"
    if "/OpenAction" in root or "/AA" in root or "/Names" in root or "/AA" in form or any("/AA" in a.get_object() or "/A" in a.get_object() for a in r.pages[0].annotations):return "active"
    fields=r.get_fields()
    require({k:v["/FT"] for k,v in fields.items()}==TYPES)
    return "normal"
def add_extra(w):
    page=w.pages[0];form=w.root_object["/AcroForm"]
    field=D({N("/Type"):N("/Annot"),N("/Subtype"):N("/Widget"),N("/FT"):N("/Tx"),N("/T"):T("adicional"),N("/Rect"):A([I(220),I(327),I(470),I(349)]),N("/F"):I(4),N("/Ff"):I(0),N("/MaxLen"):I(60),N("/DA"):T("/Helv 12 Tf 0 g"),N("/V"):T(""),N("/P"):page.indirect_reference})
    ref=w._add_object(field);page["/Annots"].append(ref);form["/Fields"].append(ref)
def flatten(w):
    # Each widget gets a unique XObject; radio ON/OFF resources must not collide.
    page=w.pages[0];resources=page["/Resources"];xobjects=resources.get("/XObject")
    if xobjects is None:xobjects=D();resources[N("/XObject")]=xobjects
    else:xobjects=xobjects.get_object()
    commands=[]
    for i,ref in enumerate(page["/Annots"]):
        widget=ref.get_object();normal=widget["/AP"]["/N"]
        ap=normal[widget["/AS"]] if "/AS" in widget else normal
        x,y,x2,y2=map(int,widget["/Rect"])
        require(list(ap["/BBox"])==[0,0,x2-x,y2-y] and list(ap.get("/Matrix",[1,0,0,1,0,0]))==[1,0,0,1,0,0])
        name=N(f"/MRWidget{i}");require(name not in xobjects)
        xobjects[name]=w._add_object(ap) if ap.indirect_reference is None else ap.indirect_reference
        commands.append(f"q 1 0 0 1 {x} {y} cm {name} Do Q\n".encode("ascii"))
    stream=DecodedStreamObject();stream.set_data(page.get_contents().get_data()+b"\n"+b"".join(commands))
    page[N("/Contents")]=w._add_object(stream)
    w.remove_annotations(subtypes="/Widget")
    del w.root_object["/AcroForm"]
def process(j):
    values=validate(j)
    require(all(version(k)==v for k,v in PINS.items()))
    data=source(j["sample"]);r=PdfReader(io.BytesIO(data),strict=True);status=inspect(r)
    if j["mode"]=="inspect":return {"diagnosis":status}
    require(status=="normal")
    w=PdfWriter(clone_from=r)
    if j["extra"]:add_extra(w)
    w.update_page_form_field_values(w.pages[0],values,auto_regenerate=False)
    if j["mode"]=="print":
        flatten(w)
    out=io.BytesIO();w.write(out);b=out.getvalue()
    rr=PdfReader(io.BytesIO(b),strict=True)
    require(len(rr.pages)==1 and list(rr.pages[0].mediabox)==list(r.pages[0].mediabox) and not rr.is_encrypted and "/OpenAction" not in rr.trailer["/Root"])
    if j["mode"]=="fill":
        fields=rr.get_fields();require(set(fields)==set(values) and all(str(fields[k]["/V"])==v for k,v in values.items()) and fields["total"]["/Ff"]&1)
        require(not bool(rr.trailer["/Root"]["/AcroForm"]["/NeedAppearances"].value))
        for a in rr.pages[0].annotations:require("/AP" in a.get_object())
    else:require(not rr.get_fields() and not rr.pages[0].annotations)
    require(b"/JavaScript" not in b and b"/XFA" not in b and b"/AA " not in b and source(j["sample"])==data and len(b)<=256*1024)
    return {"pdf":base64.b64encode(b).decode("ascii"),"total":values["total"]}
if __name__=="__main__":
    try:
        raw=sys.stdin.buffer.read(4097);require(len(raw)<=4096)
        print(json.dumps(process(json.loads(raw))))
    except Exception:
        print('{"error":"Formulário inválido ou não autorizado."}');sys.exit(1)
