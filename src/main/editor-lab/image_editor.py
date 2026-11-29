"""Edição de imagens F5-03: somente ativos e fixture sintéticos aprovados."""
import hashlib
import io
import math
from pathlib import Path

DIR=Path(__file__).resolve().parents[3]/"resources/fixtures/editor_lab_images"
HASHES={
 "MarcialReader_imagens_teste.pdf":"f4ee5c3cc9557d9fa97dba4659dc17ab6c5eadb7eb72a54274c2f396fc5a0a7d",
 "imagem_azul.jpg":"5794a98988733b558521d1b9108af505b66dbf3c833a3a4997652ae8c4415f50",
 "imagem_verde.jpg":"4779b4e63e2e61a26bdd7414d59bdcf1d5e5b3d47d6b5f4ee2e781ec1505fe16",
}
INITIAL=[{"id":1,"asset":"azul","x":60,"y":500,"width":180,"height":108}]

def read_assets():
    assets={}
    for name,digest in HASHES.items():
        data=(DIR/name).read_bytes()
        if hashlib.sha256(data).hexdigest()!=digest:raise ValueError("Fixture ou ativo de imagem alterado.")
        assets[name]=data
    return assets

def validate_images(images):
    if type(images) is not list or len(images)>3:raise ValueError("Limite: três imagens sintéticas.")
    seen=set()
    for item in images:
        if type(item) is not dict or set(item)!={"id","asset","x","y","width","height"}:raise ValueError("Campos de imagem inválidos.")
        if type(item["id"]) is not int or item["id"] not in (1,2,3) or item["id"] in seen:raise ValueError("Identificador inválido ou duplicado.")
        seen.add(item["id"])
        if type(item["asset"]) is not str or item["asset"] not in ("azul","verde"):raise ValueError("Ativo não autorizado.")
        for k,lo,hi in (("x",0,595),("y",0,842),("width",24,300),("height",24,300)):
            v=item[k]
            if type(v) not in (int,float) or not math.isfinite(v) or not lo<=v<=hi:raise ValueError("Geometria de imagem inválida.")
        if item["x"]+item["width"]>595 or item["y"]+item["height"]>842:raise ValueError("Imagem ficaria fora da página.")
    return sorted(images,key=lambda o:o["id"])

def overlap(a,b):
    return min(a[2],b[2])>max(a[0],b[0]) and min(a[3],b[3])>max(a[1],b[1])

def bbox(o):
    return (o["x"],o["y"],o["x"]+o["width"],o["y"]+o["height"])

def signature(obj):
    bmp=obj.get_bitmap()
    return (bmp.width,bmp.height,hashlib.sha256(bytes(bmp.buffer)).hexdigest())

def image_state(pdfium,editor,doc):
    result=[]
    for i in range(len(doc)):
        p=doc[i]
        try:
            result.append([(tuple(o.get_bounds()),signature(o)) for o in p.get_objects(filter=[editor.raw.FPDF_PAGEOBJ_IMAGE],max_depth=1)])
        finally:p.close()
    return result

def non_images(editor,doc):
    import text_editor
    result=[]
    for i in range(len(doc)):
        p=doc[i]
        try:
            result.append([{k:v for k,v in o.items() if k!="id"} for o in text_editor.page_info(editor,p) if o["kind"]!=editor.raw.FPDF_PAGEOBJ_IMAGE])
        finally:p.close()
    return result

def geometry_matches(a,b):
    return all(abs(x-y)<=.035 for x,y in zip(a,b))

def edit(pdfium,editor,source,assets,plan):
    plan=validate_images(plan)
    require=editor.require
    with pdfium.PdfDocument(source) as doc:
        editor.validate_doc(doc)
        require(len(doc)==2,"Fixture de duas páginas esperada.")
        original=non_images(editor,doc)
        p=doc[0]
        try:
            require(p.get_size()==(595.0,842.0) and p.get_rotation()==0,"Geometria inesperada.")
            existing=list(p.get_objects(filter=[editor.raw.FPDF_PAGEOBJ_IMAGE],max_depth=1))
            require(len(existing)==1,"Imagem original inesperada.")
            for i,o in enumerate(plan):
                for other in original[0]:
                    require(not overlap(bbox(o),other["bounds"]),"Imagem colidiria com outro objeto.")
                for other in plan[:i]:
                    require(not overlap(bbox(o),bbox(other)),"Imagens colidiriam entre si.")
            # Recreate only images from verified JPEG bytes; text order preserved,
            # no overlap makes the image stacking order immaterial.
            p.remove_obj(existing[0]);existing[0].close()
            expected=[]
            for o in plan:
                new=pdfium.PdfImage.new(doc)
                try:
                    new.load_jpeg(io.BytesIO(assets["imagem_"+o["asset"]+".jpg"]),inline=True)
                    new.set_matrix(pdfium.PdfMatrix(o["width"],0,0,o["height"],o["x"],o["y"]))
                    sig=signature(new);expected.append((bbox(o),sig))
                    p.insert_obj(new)
                except Exception:
                    if new.page is None:new.close()
                    raise
            p.gen_content()
        finally:p.close()
        out=io.BytesIO();doc.save(out,flags=editor.raw.FPDF_NO_INCREMENTAL)
    data=out.getvalue()
    with pdfium.PdfDocument(data) as doc:
        require(len(doc)==2 and non_images(editor,doc)==original,"Objetos não-imagem alterados.")
        states=image_state(pdfium,editor,doc)
        require(len(states[0])==len(expected) and not states[1],"Quantidade de imagens divergente.")
        for a,b in zip(states[0],expected):
            require(geometry_matches(a[0],b[0]) and a[1]==b[1],"Imagem divergente após reabrir.")
    return data
