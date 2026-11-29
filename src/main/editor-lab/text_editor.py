"""F5-02: edição de objetos de texto pré-autorizados na fixture sintética."""
import ctypes as C
import io
import math
import re

IDS = (3, 4, 5, 8)
FONTS = tuple(f + s for f, suffixes in (
    ("Helvetica", ("", "-Bold", "-Oblique", "-BoldOblique")),
    ("Times", ("-Roman", "-Bold", "-Italic", "-BoldItalic")),
    ("Courier", ("", "-Bold", "-Oblique", "-BoldOblique")),
) for s in suffixes)


def validate_edits(edits):
    if type(edits) is not list or not 1 <= len(edits) <= len(IDS):
        raise ValueError("Selecione de um a quatro objetos autorizados.")
    seen = set()
    for e in edits:
        if type(e) is not dict or set(e) != {"id", "text", "font", "size", "color", "dx", "dy"}:
            raise ValueError("Propriedades de edição inválidas.")
        if type(e["id"]) is not int or e["id"] not in IDS or e["id"] in seen:
            raise ValueError("Objeto não autorizado ou repetido.")
        seen.add(e["id"])
        t = e["text"]
        if type(t) is not str or not 1 <= len(t) <= 80 or not t.strip() or not all(c.isprintable() for c in t):
            raise ValueError("Use uma linha imprimível de até 80 caracteres.")
        try:
            t.encode("cp1252")
        except UnicodeEncodeError:
            raise ValueError("Use caracteres ocidentais (incluindo acentos).") from None
        if e["font"] not in FONTS or type(e["font"]) is not str:
            raise ValueError("Fonte não suportada.")
        if type(e["color"]) is not str or not re.fullmatch(r"#[0-9A-Fa-f]{6}", e["color"]):
            raise ValueError("Cor inválida.")
        for n, limits in (("size",(6,48)),("dx",(-200,200)),("dy",(-200,200))):
            v=e[n]
            if type(v) not in (int,float) or not limits[0] <= v <= limits[1] or not math.isfinite(v):
                raise ValueError("Tamanho ou deslocamento fora do limite.")
    return sorted(edits,key=lambda e:e["id"])


def properties(editor, obj):
    r=editor.raw
    size=C.c_float(); m=r.FS_MATRIX(); color=[C.c_uint() for _ in range(4)]
    editor.require(r.FPDFTextObj_GetFontSize(obj,C.byref(size)), "Falha ao ler fonte.")
    editor.require(r.FPDFPageObj_GetMatrix(obj,C.byref(m)), "Falha ao ler matriz.")
    editor.require(r.FPDFPageObj_GetFillColor(obj,*[C.byref(x) for x in color]), "Falha ao ler cor.")
    return {"font":editor.font_info(obj), "size":size.value, "matrix":tuple(getattr(m,k) for k in "abcdef"),
            "color":tuple(v.value for v in color),"bounds":editor.bounds(obj),
            "mode":r.FPDFTextObj_GetTextRenderMode(obj)}


def page_info(editor, page):
    r=editor.raw
    tp=page.get_textpage()
    try:
        result=[]
        for i in range(r.FPDFPage_CountObjects(page)):
            o=r.FPDFPage_GetObject(page,i)
            kind=r.FPDFPageObj_GetType(o)
            entry={"id":i,"kind":kind,"bounds":editor.bounds(o)}
            if kind==r.FPDF_PAGEOBJ_TEXT:
                entry.update(properties(editor,o));entry["text"]=editor.object_text(o,tp)
            result.append(entry)
        return result
    finally:tp.close()


def color_hex(rgba):
    return "#%02x%02x%02x"%rgba[:3]


def selection(editor, doc, edits):
    page=doc[0]
    try:
        w,h=page.get_size()
        lookup={e["id"]:e for e in edits}
        objects=[]
        for e in page_info(editor,page):
            if e["id"] not in IDS:continue
            l,b,r,t=e["bounds"]
            objects.append({"id":e["id"],"text":e["text"],"font":e["font"][0],"size":round(e["size"],3),
                "color":color_hex(e["color"]),"dx":lookup.get(e["id"],{}).get("dx",0),
                "dy":lookup.get(e["id"],{}).get("dy",0),
                "rect":[round(l/w,6),round((h-t)/h,6),round((r-l)/w,6),round((t-b)/h,6)]})
        editor.require(tuple(o["id"] for o in objects)==IDS,"Objetos da fixture divergentes.")
        return objects
    finally:page.close()


def overlap(a,b):
    return min(a[2],b[2])>max(a[0],b[0]) and min(a[3],b[3])>max(a[1],b[1])


def close(a,b):
    return abs(a-b)<=.035


def same_shape(a,b):
    return all(close(x,y) for x,y in zip(a,b))


def edit(pdfium, editor, source, edits):
    edits=validate_edits(edits)
    r=editor.raw; require=editor.require
    expected={}
    with pdfium.PdfDocument(source) as doc:
        editor.validate_doc(doc)
        page=doc[0]
        try:
            before=page_info(editor,page)
            for e in edits:
                i=e["id"]; prev=before[i]; old=r.FPDFPage_GetObject(page,i)
                require(prev["kind"]==r.FPDF_PAGEOBJ_TEXT and prev["font"][0] in FONTS and prev["font"][1]==0 and prev["mode"]==0 and prev["color"][3]==255,
                        "Objeto ou fonte fora do escopo.")
                a,b,c,d,x,y=prev["matrix"]
                require(same_shape((a,b,c,d),(1,0,0,1)),"Transformação fora do escopo.")
                new=r.FPDFPageObj_NewTextObj(doc,e["font"].encode("ascii"),e["size"])
                require(bool(new),"Fonte indisponível.")
                owned=True
                try:
                    data=e["text"].encode("utf-16le")+b"\0\0"
                    buf=(r.FPDF_WCHAR*(len(data)//2)).from_buffer_copy(data)
                    require(r.FPDFText_SetText(new,buf),"Falha ao escrever objeto.")
                    matrix=r.FS_MATRIX(1,0,0,1,x+e["dx"],y+e["dy"])
                    require(r.FPDFPageObj_SetMatrix(new,C.byref(matrix)),"Falha ao posicionar.")
                    rgb=tuple(int(e["color"][n:n+2],16) for n in (1,3,5))
                    require(r.FPDFPageObj_SetFillColor(new,*rgb,255),"Falha ao definir cor.")
                    changed=properties(editor,new)
                    l,bot,rr,t=changed["bounds"];pl,pb,pr,pt=page.get_bbox()
                    require(pl<=l<rr<=pr and pb<=bot<t<=pt,"Texto ficaria fora da página.")
                    # Preserve every other object and refuse overlap with any object after all edits.
                    require(r.FPDFPage_RemoveObject(page,old),"Falha ao retirar objeto original.")
                    r.FPDFPageObj_Destroy(old)
                    require(r.FPDFPage_InsertObjectAtIndex(page,new,i),"Falha ao inserir objeto.")
                    owned=False
                    expected[i]=changed
                finally:
                    if owned:r.FPDFPageObj_Destroy(new)
            for i in expected:
                for j in range(len(before)):
                    if j==i:continue
                    other=r.FPDFPage_GetObject(page,j)
                    require(not overlap(expected[i]["bounds"],editor.bounds(other)),"Texto colidiria com outro objeto.")
            require(r.FPDFPage_GenerateContent(page),"Falha ao regenerar conteúdo.")
        finally:page.close()
        out=io.BytesIO();doc.save(out,flags=r.FPDF_NO_INCREMENTAL)
    data=out.getvalue()
    with pdfium.PdfDocument(data) as doc:
        require(len(doc)==2,"Número de páginas alterado.")
        page=doc[0]
        try:
            after=page_info(editor,page)
            require(len(after)==len(before),"Número de objetos alterado.")
            for a,b in zip(before,after):
                i=a["id"];require(a["kind"]==b["kind"],"Tipo de objeto alterado.")
                if i not in expected:
                    require(a.keys()==b.keys() and all(
                        same_shape(a[k],b[k]) if k in ("bounds","matrix") else close(a[k],b[k]) if k=="size" else a[k]==b[k]
                        for k in a),"Objeto não selecionado alterado.")
                else:
                    e=next(x for x in edits if x["id"]==i)
                    p=expected[i]
                    require(b["text"]==e["text"] and b["font"][0]==e["font"] and close(b["size"],e["size"]) and color_hex(b["color"])==e["color"].lower() and same_shape(b["matrix"],p["matrix"]) and same_shape(b["bounds"],p["bounds"]),
                            "Edição não conferiu após reabrir.")
        finally:page.close()
    return data
