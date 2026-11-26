"""MarcialReader POC-04C: operações reais sobre imagens JPEG de uma fixture PDF."""
import argparse
import hashlib
import io
import math
import sys
from pathlib import Path
from editor import pdfium, raw, HERE, require, read_source, validate_doc, snapshot

FIXTURE = HERE / 'fixtures' / 'MarcialReader_imagens_teste.pdf'
ASSETS = {name: HERE / 'fixtures' / f'imagem_{name}.jpg' for name in ('azul', 'verde')}


def images(page):
    return list(page.get_objects(filter=[raw.FPDF_PAGEOBJ_IMAGE], max_depth=1))


def signature(obj):
    bmp = obj.get_bitmap()
    try:
        digest = hashlib.sha256(bytes(bmp.buffer)).hexdigest()
        return (tuple(round(x, 3) for x in obj.get_bounds()), bmp.width, bmp.height, digest)
    finally:
        bmp.close()


def state(doc):
    result = []
    for i in range(len(doc)):
        with_page = doc[i]
        try:
            result.append([signature(o) for o in images(with_page)])
        finally:
            with_page.close()
    return result


def render_signature(page):
    bmp = page.render(scale=1)
    try:
        return (bmp.width,bmp.height,bmp.stride,hashlib.sha256(bytes(bmp.buffer)).hexdigest())
    finally:
        bmp.close()


def geometry(page, obj, x, y, w, h):
    require(all(math.isfinite(v) for v in (x,y,w,h)), 'Geometria deve ser finita.')
    require(w >= 24 and h >= 24 and w <= 300 and h <= 300, 'Dimensões permitidas: 24–300 pt.')
    l,b,r,t = page.get_bbox()
    require(l<=x<x+w<=r and b<=y<y+h<=t, 'Imagem ficaria fora da página.')
    for other in page.get_objects(max_depth=1):
        # Esta PoC aceita somente a fixture; a área do objeto editado pode ser reutilizada.
        if obj is not None and other.raw == obj.raw:
            continue
        # ctypes pointers need address comparison, not object identity.
        if obj is not None:
            import ctypes
            if ctypes.cast(other.raw,ctypes.c_void_p).value == ctypes.cast(obj.raw,ctypes.c_void_p).value:
                continue
        a,c,d,e=other.get_bounds()
        require(not (min(x+w,d)>max(x,a) and min(y+h,e)>max(y,c)), 'Imagem colidiria com outro objeto.')
    return pdfium.PdfMatrix(w,0,0,h,x,y)


def edit(destination, operation, *, asset=None, x=None, y=None, width=None, height=None):
    destination = Path(destination)
    require(destination.suffix.lower()=='.pdf' and not destination.exists(), 'Saída deve ser PDF novo.')
    require(destination.resolve()!=FIXTURE.resolve(), 'Original não pode ser sobrescrito.')
    require(operation in ('inserir','substituir','mover','excluir'), 'Operação inválida.')
    original=read_source(FIXTURE)
    with pdfium.PdfDocument(original) as doc:
        validate_doc(doc)
        before=snapshot(doc)
        require(len(doc)==2,'Fixture de duas páginas esperada.')
        p2=doc[1]
        try: unchanged=render_signature(p2)
        finally: p2.close()
        page=doc[0]
        try:
            existing=images(page)
            require(len(existing)==1,'Fixture deve ter uma imagem inicial.')
            obj=existing[0]
            old=signature(obj)
            if operation=='inserir':
                require(asset in ASSETS,'Imagem de teste inválida.')
                require(all(v is not None for v in (x,y,width,height)),'Informe x, y, largura e altura.')
                m=geometry(page,None,x,y,width,height)
                new=pdfium.PdfImage.new(doc)
                try:
                    new.load_jpeg(ASSETS[asset],inline=True)
                    new.set_matrix(m)
                    page.insert_obj(new)
                except Exception:
                    if new.page is None: new.close()
                    raise
            elif operation=='substituir':
                require(asset in ASSETS,'Imagem de teste inválida.')
                obj.load_jpeg(ASSETS[asset],pages=[page],inline=True)
                require(signature(obj)[3]!=old[3],'Imagem substituta deve ser diferente.')
            elif operation=='mover':
                require(all(v is not None for v in (x,y,width,height)),'Informe x, y, largura e altura.')
                obj.set_matrix(geometry(page,obj,x,y,width,height))
            else:
                page.remove_obj(obj); obj.close()
            page.gen_content()
            expected=[signature(o) for o in images(page)]
        finally:
            page.close()
        out=io.BytesIO(); doc.save(out,flags=raw.FPDF_NO_INCREMENTAL)
    data=out.getvalue()
    with pdfium.PdfDocument(data) as checked:
        after=snapshot(checked)
        # Todos os objetos não-imagem, sua ordem e seus textos devem permanecer iguais.
        noimg=lambda rows: [[o for o in row if o[0]!=raw.FPDF_PAGEOBJ_IMAGE] for row in rows]
        require(noimg(before)==noimg(after),'Objetos não-imagem foram alterados.')
        require(state(checked)==[expected,[]],'Imagens não conferem após reabertura.')
        p2=checked[1]
        try: require(render_signature(p2)==unchanged,'Página 2 foi alterada.')
        finally: p2.close()
    require(FIXTURE.read_bytes()==original,'Original foi alterado externamente.')
    with destination.open('xb') as stream: stream.write(data)
    return expected


def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('operacao',choices=['inserir','substituir','mover','excluir'])
    p.add_argument('--imagem',choices=ASSETS,default='verde')
    p.add_argument('--x',type=float,default=330); p.add_argument('--y',type=float,default=500)
    p.add_argument('--largura',type=float,default=180); p.add_argument('--altura',type=float,default=108)
    p.add_argument('--saida',type=Path,required=True)
    a=p.parse_args()
    try:
        a.saida.parent.mkdir(parents=True,exist_ok=True)
        result=edit(a.saida,a.operacao,asset=a.imagem,x=a.x,y=a.y,width=a.largura,height=a.altura)
        print(f'OPERACAO VALIDADA: {a.operacao}; imagens na pagina 1: {len(result)}')
        print('Original preservado. Saida:',a.saida.resolve())
        return 0
    except (ValueError,OSError,pdfium.PdfiumError) as exc:
        print(f'Operacao interrompida: {exc}',file=sys.stderr); return 1

if __name__=='__main__': sys.exit(main())
