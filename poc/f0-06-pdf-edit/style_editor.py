"""MarcialReader POC-04B: propriedades de um objeto de texto PDF sintético."""
import argparse
import ctypes as C
import io
import math
from pathlib import Path
import re
import sys
from editor import (pdfium, raw, FIXTURE, HERE, FONTS, require, read_source,
                    validate_doc, snapshot, font_info, bounds)

OLD = 'Status: EM REVISAO'


def rgb(value):
    require(isinstance(value, str) and re.fullmatch(r'#[0-9a-fA-F]{6}', value),
            'Cor deve usar #RRGGBB.')
    return tuple(int(value[i:i+2], 16) for i in (1, 3, 5))


def properties(obj):
    size = C.c_float()
    require(raw.FPDFTextObj_GetFontSize(obj, C.byref(size)), 'Falha ao ler fonte.')
    m = raw.FS_MATRIX()
    require(raw.FPDFPageObj_GetMatrix(obj, C.byref(m)), 'Falha ao ler matriz.')
    color = [C.c_uint() for _ in range(4)]
    require(raw.FPDFPageObj_GetFillColor(obj, *[C.byref(x) for x in color]), 'Falha ao ler cor.')
    return dict(size=size.value * m.d, matrix=tuple(getattr(m,k) for k in 'abcdef'),
                color=tuple(x.value for x in color), bounds=bounds(obj), font=font_info(obj))


def overlap(a,b):
    return min(a[2],b[2]) > max(a[0],b[0]) and min(a[3],b[3]) > max(a[1],b[1])


def close(a,b,tol=.03):
    return abs(a-b) <= tol


def style(source, destination, *, color=None, size=None, dx=0, dy=0):
    """Altera apenas o objeto 4 da primeira página da fixture original, sem sobreposição."""
    source, destination = Path(source), Path(destination)
    require(source.resolve()!=destination.resolve(), 'A saída deve ser diferente do original.')
    require(destination.suffix.lower()=='.pdf' and not destination.exists(), 'Saída PDF nova obrigatória.')
    require(all(math.isfinite(v) and abs(v)<=200 for v in (dx,dy)), 'Deslocamento fora do limite de 200 pt.')
    require(size is None or math.isfinite(size) and 6<=size<=48, 'Tamanho deve estar entre 6 e 48 pt.')
    target_color=rgb(color) if color is not None else None
    original=read_source(source)
    require(original==FIXTURE.read_bytes(), 'Nesta PoC utilize somente a fixture original fornecida.')
    with pdfium.PdfDocument(original) as doc:
        validate_doc(doc)
        before=snapshot(doc)
        require(before[0][4]==(raw.FPDF_PAGEOBJ_TEXT,OLD), 'Objeto inesperado.')
        page=doc[0]
        try:
            obj=raw.FPDFPage_GetObject(page,4)
            old=properties(obj)
            a,b,c,d,e,f=old['matrix']
            require(old['font'][0] in FONTS and old['font'][1]==0 and raw.FPDFTextObj_GetTextRenderMode(obj)==0,
                    'Fonte ou modo de renderização fora do escopo.')
            require(abs(b)<1e-5 and abs(c)<1e-5 and a>0 and d>0 and old['size']>0, 'Matriz não suportada.')
            target_size=old['size'] if size is None else size
            target_rgba=old['color'] if target_color is None else (*target_color,old['color'][3])
            require(not (close(target_size,old['size']) and target_rgba==old['color'] and dx==dy==0), 'Nenhuma alteração solicitada.')
            scale=target_size/old['size']
            matrix=raw.FS_MATRIX(a*scale,b,c,d*scale,e+dx,f+dy)
            require(raw.FPDFPageObj_SetMatrix(obj,C.byref(matrix)), 'Falha ao transformar texto.')
            require(raw.FPDFPageObj_SetFillColor(obj,*target_rgba), 'Falha ao mudar cor.')
            changed=properties(obj)
            l,bot,r,t=changed['bounds']; pl,pb,pr,pt=page.get_bbox()
            require(pl<=l<r<=pr and pb<=bot<t<=pt, 'Texto ficaria fora da página.')
            for j in range(raw.FPDFPage_CountObjects(page)):
                if j==4: continue
                other=raw.FPDFPage_GetObject(page,j)
                require(not overlap(changed['bounds'],bounds(other)), 'Texto colidiria com outro objeto.')
            require(raw.FPDFPage_GenerateContent(page),'Falha ao regenerar conteúdo.')
        finally:
            page.close()
        out=io.BytesIO(); doc.save(out,flags=raw.FPDF_NO_INCREMENTAL)
    data=out.getvalue()
    with pdfium.PdfDocument(data) as checked:
        require(snapshot(checked)==before, 'O conteúdo textual mudou inesperadamente.')
        page=checked[0]
        try:
            result=properties(raw.FPDFPage_GetObject(page,4))
            require(close(result['size'],target_size) and result['color']==target_rgba and
                    all(close(x,y) for x,y in zip(result['bounds'],changed['bounds'])) and result['font']==old['font'],
                    'Propriedades não conferem após salvar.')
        finally:
            page.close()
    require(source.read_bytes()==original,'Original mudou externamente.')
    with destination.open('xb') as stream:
        stream.write(data)
    return result


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cor', default=None, help='Cor hexadecimal #RRGGBB')
    parser.add_argument('--tamanho',type=float,default=None,help='Tamanho efetivo em pontos')
    parser.add_argument('--dx',type=float,default=0,help='Deslocamento horizontal em pt (positivo: direita)')
    parser.add_argument('--dy',type=float,default=0,help='Deslocamento vertical em pt (positivo: cima)')
    parser.add_argument('--saida',type=Path,default=HERE/'saida'/'MarcialReader_estilo.pdf')
    args=parser.parse_args()
    try:
        args.saida.parent.mkdir(parents=True,exist_ok=True)
        p=style(FIXTURE,args.saida,color=args.cor,size=args.tamanho,dx=args.dx,dy=args.dy)
        print(f"PROPRIEDADES VALIDAS: {p['size']:.2f} pt; RGB {p['color'][:3]}")
        print('Original preservado. Saída:',args.saida.resolve())
        return 0
    except (ValueError,OSError,pdfium.PdfiumError) as exc:
        print(f'Operação interrompida: {exc}',file=sys.stderr)
        return 1


if __name__=='__main__':
    sys.exit(main())
