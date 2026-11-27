"""POC-05C: protocolo JSON de uma operação por subprocesso; somente fixtures."""
import base64
import hashlib
import json
from pathlib import Path
import struct
import sys
import tempfile
import zlib

MAX_INPUT=4096
MAX_PDF=1024*1024
OPS={"abrir_texto","abrir_imagem","substituir_texto","formatar","inserir","substituir","mover","excluir"}
FIXTURES={
 "MarcialReader_edicao_teste.pdf":"8e79354dc54c4cf7a1b2a3c25b2bdfa4d397ded8806a831fcb6c7d5c17a30714",
 "MarcialReader_imagens_teste.pdf":"f4ee5c3cc9557d9fa97dba4659dc17ab6c5eadb7eb72a54274c2f396fc5a0a7d",
 "imagem_azul.jpg":"5794a98988733b558521d1b9108af505b66dbf3c833a3a4997652ae8c4415f50",
 "imagem_verde.jpg":"4779b4e63e2e61a26bdd7414d59bdcf1d5e5b3d47d6b5f4ee2e781ec1505fe16",
}
def validate(req):
    if not isinstance(req,dict) or type(req.get("v")) is not int or req["v"]!=1:
        raise ValueError("PROTOCOLO")
    op=req.get("op")
    if not isinstance(op,str) or op not in OPS:
        raise ValueError("OPERACAO")
    keys={"v","op","text"} if op=="substituir_texto" else {"v","op"}
    if set(req)!=keys: raise ValueError("CAMPOS")
    if op=="substituir_texto":
        t=req["text"]
        if not isinstance(t,str) or not t.strip() or len(t)>80 or not all(c.isprintable() for c in t):
            raise ValueError("TEXTO")
        try:t.encode("cp1252")
        except UnicodeEncodeError:raise ValueError("TEXTO") from None
    return op

def fixture_hashes(engine):
    results={}
    for name,digest in FIXTURES.items():
        p=engine/"fixtures"/name
        if p.resolve().parent!=(engine/"fixtures").resolve() or not p.is_file() or p.stat().st_size>MAX_PDF:
            raise ValueError("FIXTURE")
        results[name]=hashlib.sha256(p.read_bytes()).hexdigest()
        if results[name]!=digest:raise ValueError("FIXTURE")
    return results

def png(ppm,w,h):
    # PPM proveniente apenas do adaptador local, dimensões limitadas.
    header=f"P6\n{w} {h}\n255\n".encode("ascii")
    if not (0<w<=800 and 0<h<=900 and ppm.startswith(header) and len(ppm)==len(header)+w*h*3):
        raise ValueError("PREVIA")
    pixels=ppm[len(header):];stride=3*w
    raw=b"".join(b"\0"+pixels[i:i+stride] for i in range(0,len(pixels),stride))
    def chunk(kind,data):
        return struct.pack(">I",len(data))+kind+data+struct.pack(">I",zlib.crc32(kind+data))
    return b"\x89PNG\r\n\x1a\n"+chunk(b"IHDR",struct.pack(">IIBBBBB",w,h,8,2,0,0,0))+chunk(b"IDAT",zlib.compress(raw,6))+chunk(b"IEND",b"")

def b64(data):return base64.b64encode(data).decode("ascii")

def execute(engine,request):
    op=validate(request)
    before=fixture_hashes(engine)
    # O caminho vem unicamente do launcher confiável, não do renderer.
    sys.path.insert(0,str(engine))
    import editor, gui_model, image_editor
    kind="texto" if op in {"abrir_texto","substituir_texto","formatar"} else "imagem"
    source=gui_model.SOURCES[kind]
    with tempfile.TemporaryDirectory(prefix="marcial05c-") as tmp:
        dest=Path(tmp)/"resultado.pdf"
        edited=not op.startswith("abrir_")
        if edited:
            kwargs={"selected":True}
            if op=="substituir_texto":kwargs["text"]=request["text"]
            gui_model.apply(kind,op,dest,**kwargs)
        else:dest=source
        if dest.stat().st_size>MAX_PDF:raise ValueError("LIMITE")
        data=dest.read_bytes()
        if not data.startswith(b"%PDF-"):raise ValueError("PDF")
        # Reabra cada PDF, verifique a segunda página por renderização.
        with editor.pdfium.PdfDocument(data) as doc, editor.pdfium.PdfDocument(source.read_bytes()) as original:
            editor.validate_doc(doc)
            if len(doc)!=2 or len(original)!=2:raise ValueError("PAGINAS")
            p1,p2=doc[1],original[1]
            try:
                if image_editor.render_signature(p1)!=image_editor.render_signature(p2):raise ValueError("PAGINA_2")
            finally:p1.close();p2.close()
        previews=[]
        for page in (1,2):
            p=gui_model.preview(dest,page,kind,editable=False,max_width=640,max_height=800)
            previews.append(b64(png(p.ppm,p.width,p.height)))
        if fixture_hashes(engine)!=before:raise ValueError("ORIGINAL")
        return {"v":1,"ok":True,"op":op,"edited":edited,"pages":previews,
                "pdf":b64(data) if edited else None,
                "sha256":hashlib.sha256(data).hexdigest(),"page2Preserved":True}

def main():
    try:
        data=sys.stdin.buffer.read(MAX_INPUT+1)
        if len(data)>MAX_INPUT:raise ValueError("LIMITE")
        req=json.loads(data.decode("utf-8"))
        if len(sys.argv)!=2:raise ValueError("CONFIG")
        result=execute(Path(sys.argv[1]).resolve(),req)
    except Exception:
        # Não devolver caminhos nem traceback ao renderer.
        result={"v":1,"ok":False,"error":"Operação rejeitada ou não suportada pela prova de conceito."}
    sys.stdout.buffer.write(json.dumps(result,ensure_ascii=True,separators=(",",":")).encode("ascii"))
    return 0

if __name__=="__main__":sys.exit(main())
