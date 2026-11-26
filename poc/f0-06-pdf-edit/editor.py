"""MarcialReader POC-04: edição de objeto de texto PDF (experimental)."""
from pathlib import Path
import argparse
import ctypes as C
import io
import sys
import pypdfium2 as pdfium
import pypdfium2.raw as raw

HERE = Path(__file__).resolve().parent
FIXTURE = HERE / 'fixtures' / 'MarcialReader_edicao_teste.pdf'
FONTS = {'Helvetica', 'Helvetica-Bold', 'Helvetica-Oblique', 'Helvetica-BoldOblique',
         'Times-Roman', 'Times-Bold', 'Times-Italic', 'Times-BoldItalic',
         'Courier', 'Courier-Bold', 'Courier-Oblique', 'Courier-BoldOblique'}


def require(ok, message):
    if not ok:
        raise ValueError(message)


def read_source(path):
    path = Path(path)
    require(path.is_file() and path.suffix.lower() == '.pdf', 'Selecione um PDF existente.')
    require(path.stat().st_size <= 10 * 1024 * 1024, 'Limite experimental: 10 MiB.')
    return path.read_bytes()


def validate_doc(doc):
    require(0 < len(doc) <= 20, 'Limite experimental: 1 a 20 páginas.')
    require(raw.FPDF_GetSecurityHandlerRevision(doc) == -1, 'PDF protegido não suportado.')
    require(raw.FPDF_GetSignatureCount(doc) == 0, 'PDF assinado não suportado.')


def object_text(obj, tp):
    n = raw.FPDFTextObj_GetText(obj, tp, None, 0)
    require(n >= 2 and n % 2 == 0, 'Falha na leitura do objeto de texto.')
    buf = (raw.FPDF_WCHAR * (n // 2))()
    require(raw.FPDFTextObj_GetText(obj, tp, buf, n) == n, 'Falha na extração.')
    return bytes(buf).decode('utf-16le').removesuffix('\0')


def font_info(obj):
    f = raw.FPDFTextObj_GetFont(obj)
    require(bool(f), 'Objeto sem fonte.')
    n = raw.FPDFFont_GetBaseFontName(f, None, 0)
    require(n > 0, 'Fonte não identificada.')
    name = C.create_string_buffer(n)
    raw.FPDFFont_GetBaseFontName(f, name, n)
    return name.value.decode('ascii', errors='replace'), raw.FPDFFont_GetIsEmbedded(f)


def bounds(obj):
    a = [C.c_float() for _ in range(4)]
    require(raw.FPDFPageObj_GetBounds(obj, *[C.byref(x) for x in a]), 'Falha na geometria.')
    return tuple(x.value for x in a)


def snapshot(doc):
    result = []
    for i in range(len(doc)):
        page = doc[i]
        try:
            tp = page.get_textpage()
            try:
                objects = []
                for j in range(raw.FPDFPage_CountObjects(page)):
                    o = raw.FPDFPage_GetObject(page, j)
                    typ = raw.FPDFPageObj_GetType(o)
                    objects.append((typ, object_text(o, tp) if typ == raw.FPDF_PAGEOBJ_TEXT else None))
                result.append(objects)
            finally:
                tp.close()
        finally:
            page.close()
    return result


def list_objects(source, page_number):
    with pdfium.PdfDocument(read_source(source)) as doc:
        validate_doc(doc)
        require(1 <= page_number <= len(doc), 'Página inexistente.')
        return [(i, text) for i, (_, text) in enumerate(snapshot(doc)[page_number-1]) if text is not None]


def replace(source, destination, page_number, index, expected, replacement):
    source, destination = Path(source), Path(destination)
    require(source.resolve() != destination.resolve(), 'A saída deve ser diferente do original.')
    require(destination.suffix.lower() == '.pdf', 'A saída precisa ter extensão PDF.')
    require(not destination.exists(), 'A saída já existe. Escolha outro nome.')
    require(bool(replacement.strip()) and len(replacement) <= 200 and replacement != expected,
            'Informe texto novo, não vazio, de até 200 caracteres.')
    require(all(c.isprintable() for c in replacement), 'Use uma única linha de texto imprimível.')
    try:
        replacement.encode('cp1252')
    except UnicodeEncodeError as e:
        raise ValueError('Nesta PoC, use caracteres ocidentais (Windows-1252).') from e
    original = read_source(source)
    with pdfium.PdfDocument(original) as doc:
        validate_doc(doc)
        require(1 <= page_number <= len(doc), 'Página inexistente.')
        before = snapshot(doc)
        row = before[page_number-1]
        require(0 <= index < len(row) and row[index] == (raw.FPDF_PAGEOBJ_TEXT, expected),
                'Objeto/texto original não corresponde ao solicitado.')
        page = doc[page_number-1]
        try:
            obj = raw.FPDFPage_GetObject(page, index)
            name, embedded = font_info(obj)
            require(name in FONTS and embedded == 0, 'Fonte fora do escopo experimental.')
            old = bounds(obj)
            matrix = raw.FS_MATRIX()
            require(raw.FPDFPageObj_GetMatrix(obj, C.byref(matrix)), 'Falha ao obter transformação.')
            require(abs(matrix.b) < 1e-5 and abs(matrix.c) < 1e-5 and matrix.a > 0 and matrix.d > 0,
                    'Texto rotacionado ou transformado não suportado.')
            data = replacement.encode('utf-16le') + b'\0\0'
            buf = (raw.FPDF_WCHAR * (len(data)//2)).from_buffer_copy(data)
            require(raw.FPDFText_SetText(obj, buf), 'PDFium não conseguiu substituir o texto.')
            new = bounds(obj)
            # Não reflow: conservador, recusa largura maior que a caixa antiga (tolerância 1 pt).
            require(new[0] >= old[0]-1 and new[2] <= old[2]+1 and
                    new[1] >= old[1]-3 and new[3] <= old[3]+3,
                    'Novo texto excede a caixa original. Escolha texto menor.')
            require(raw.FPDFPage_GenerateContent(page), 'Falha ao regenerar conteúdo.')
        finally:
            page.close()
        out = io.BytesIO()
        doc.save(out, flags=raw.FPDF_NO_INCREMENTAL)
    data = out.getvalue()
    before[page_number-1][index] = (raw.FPDF_PAGEOBJ_TEXT, replacement)
    with pdfium.PdfDocument(data) as checked:
        require(snapshot(checked) == before, 'Verificação pós-salvamento falhou; nada foi gravado.')
    require(source.read_bytes() == original, 'Original mudou externamente durante a operação.')
    # O modo exclusivo também evita sobrescrever arquivo criado durante a operação.
    with destination.open('xb') as stream:
        stream.write(data)
    return destination


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest='command', required=True)
    demo = commands.add_parser('demo', help='Executar teste com PDF sintético')
    demo.add_argument('--texto', default='Status: APROVADO')
    demo.add_argument('--saida', type=Path, default=HERE/'saida'/'MarcialReader_editado.pdf')
    ls = commands.add_parser('listar')
    ls.add_argument('pdf', type=Path); ls.add_argument('--pagina', type=int, default=1)
    edit = commands.add_parser('alterar')
    edit.add_argument('pdf', type=Path); edit.add_argument('saida', type=Path)
    edit.add_argument('--pagina', type=int, required=True); edit.add_argument('--objeto', type=int, required=True)
    edit.add_argument('--original', required=True); edit.add_argument('--texto', required=True)
    args = parser.parse_args()
    try:
        if args.command == 'listar':
            for i, text in list_objects(args.pdf, args.pagina):
                print(f'Objeto {i}: {text}')
        else:
            if args.command == 'demo':
                args.saida.parent.mkdir(parents=True, exist_ok=True)
                output = replace(FIXTURE, args.saida, 1, 4, 'Status: EM REVISAO', args.texto)
            else:
                output = replace(args.pdf, args.saida, args.pagina, args.objeto, args.original, args.texto)
            print('EDIÇÃO REAL VALIDADA: objeto substituído e PDF reaberto para conferência.')
            print('Original preservado. Saída:', output.resolve())
        return 0
    except (ValueError, OSError, pdfium.PdfiumError) as exc:
        print(f'Operação interrompida: {exc}', file=sys.stderr)
        return 1


if __name__ == '__main__':
    sys.exit(main())
