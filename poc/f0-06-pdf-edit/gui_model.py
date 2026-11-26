"""Adaptador gráfico da POC-04D; somente as fixtures conhecidas, operações independentes."""
from dataclasses import dataclass
from pathlib import Path
import editor
import style_editor
import image_editor

SOURCES = {'texto': editor.FIXTURE, 'imagem': image_editor.FIXTURE}

@dataclass(frozen=True)
class Preview:
    ppm: bytes
    width: int
    height: int
    box: tuple | None
    description: str
    pages: int


def preview(path, page_number, mode, editable=True, max_width=740, max_height=860):
    if mode not in SOURCES:
        raise ValueError('Modo desconhecido.')
    with editor.pdfium.PdfDocument(editor.read_source(path)) as doc:
        editor.validate_doc(doc)
        if not 1 <= page_number <= len(doc):
            raise ValueError('Página inexistente.')
        page = doc[page_number-1]
        try:
            w,h = page.get_size()
            scale = min(max_width/w,max_height/h,1.6)
            bitmap = page.render(scale=scale, rev_byteorder=True, force_bitmap_format=editor.raw.FPDFBitmap_BGR)
            try:
                width,height=bitmap.width,bitmap.height
                data=bytes(bitmap.buffer)
                rgb=b''.join(data[y*bitmap.stride:y*bitmap.stride+width*3] for y in range(height))
                ppm=f'P6\n{width} {height}\n255\n'.encode('ascii')+rgb
            finally:
                bitmap.close()
            box=None; desc='Prévia somente para leitura.'
            # O adaptador não permite editar saídas nem arquivos arbitrários.
            if editable and Path(path).resolve()==SOURCES[mode].resolve() and page_number==1:
                index=4 if mode=='texto' else 2
                obj=editor.raw.FPDFPage_GetObject(page,index)
                expected=editor.raw.FPDF_PAGEOBJ_TEXT if mode=='texto' else editor.raw.FPDF_PAGEOBJ_IMAGE
                editor.require(editor.raw.FPDFPageObj_GetType(obj)==expected, 'Objeto de teste inesperado.')
                l,b,r,t=editor.bounds(obj)
                box=(l*width/w,(h-t)*height/h,r*width/w,(h-b)*height/h)
                desc='Status: EM REVISAO' if mode=='texto' else 'Imagem azul original'
            return Preview(ppm,width,height,box,desc,len(doc))
        finally:
            page.close()


def hit(box,x,y,pad=5):
    return bool(box and box[0]-pad<=x<=box[2]+pad and box[1]-pad<=y<=box[3]+pad)


def apply(mode, operation, destination, *, selected=False, text='', color='#059669', size=22, dx=30, dy=-10, x=330, y=500, width=150, height=90):
    destination=Path(destination)
    if mode not in SOURCES or operation not in ({'substituir_texto','formatar'} if mode=='texto' else {'inserir','substituir','mover','excluir'}):
        raise ValueError('Operação incompatível com o modo.')
    if operation!='inserir' and not selected:
        raise ValueError('Selecione o objeto destacado na página 1.')
    if mode=='texto':
        if operation=='substituir_texto':
            editor.replace(editor.FIXTURE,destination,1,4,'Status: EM REVISAO',text)
        else:
            style_editor.style(editor.FIXTURE,destination,color=color,size=float(size),dx=float(dx),dy=float(dy))
    else:
        args={}
        if operation in ('inserir','substituir'): args['asset']='verde'
        if operation in ('inserir','mover'): args.update(x=float(x),y=float(y),width=float(width),height=float(height))
        image_editor.edit(destination,operation,**args)
    return destination
