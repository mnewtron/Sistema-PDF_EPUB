import tempfile
import unittest
from pathlib import Path
from image_editor import edit, FIXTURE, pdfium, state, snapshot, render_signature

class ImageEditorTest(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.out=Path(self.tmp.name)/'result.pdf'
        self.original=FIXTURE.read_bytes()
        with pdfium.PdfDocument(self.original) as doc:
            self.before=state(doc)
            self.objects=snapshot(doc)
    def run_edit(self, op, **kw):
        edit(self.out,op,**kw)
        with pdfium.PdfDocument(self.out) as doc:
            return state(doc)
    def test_insert(self):
        result=self.run_edit('inserir',asset='verde',x=330,y=500,width=180,height=108)
        self.assertEqual(len(result[0]),2)
        self.assertEqual(result[0][0],self.before[0][0])
        self.assertNotEqual(result[0][1][3],self.before[0][0][3])
        self.assertEqual(result[0][1][0],(330,500,510,608))
    def test_replace(self):
        result=self.run_edit('substituir',asset='verde')
        self.assertEqual(len(result[0]),1)
        self.assertEqual(result[0][0][:3],self.before[0][0][:3])
        self.assertNotEqual(result[0][0][3],self.before[0][0][3])
    def test_move_resize(self):
        result=self.run_edit('mover',x=330,y=500,width=150,height=90)
        self.assertEqual(result[0][0][0],(330,500,480,590))
        self.assertEqual(result[0][0][1:],self.before[0][0][1:])
    def test_delete(self):
        result=self.run_edit('excluir')
        self.assertEqual(result,[[],[]])
    def test_original(self):
        self.run_edit('substituir',asset='verde')
        self.assertEqual(FIXTURE.read_bytes(),self.original)
    def test_second_page(self):
        self.run_edit('excluir')
        with pdfium.PdfDocument(self.original) as a,pdfium.PdfDocument(self.out) as b:
            p,q=a[1],b[1]
            try:self.assertEqual(render_signature(p),render_signature(q))
            finally:p.close();q.close()
    def test_text(self):
        self.run_edit('substituir',asset='verde')
        with pdfium.PdfDocument(self.out) as doc:
            self.assertEqual(snapshot(doc),self.objects)
    def test_outside(self):
        with self.assertRaises(ValueError):edit(self.out,'mover',x=590,y=500,width=100,height=60)
        self.assertFalse(self.out.exists())
    def test_collision(self):
        with self.assertRaises(ValueError):edit(self.out,'inserir',asset='verde',x=80,y=510,width=100,height=60)
        self.assertFalse(self.out.exists())
    def test_invalid_dimensions(self):
        with self.assertRaises(ValueError):edit(self.out,'mover',x=330,y=500,width=0,height=60)
        self.assertFalse(self.out.exists())
    def test_existing_output(self):
        self.out.write_bytes(b'preservar')
        with self.assertRaises(ValueError):edit(self.out,'excluir')
        self.assertEqual(self.out.read_bytes(),b'preservar')
    def test_same_asset(self):
        with self.assertRaises(ValueError):edit(self.out,'substituir',asset='azul')
        self.assertFalse(self.out.exists())
    def test_original_output(self):
        with self.assertRaises(ValueError):edit(FIXTURE,'excluir')
        self.assertEqual(FIXTURE.read_bytes(),self.original)
    def test_nonfinite(self):
        with self.assertRaises(ValueError):edit(self.out,'mover',x=float('nan'),y=500,width=100,height=60)
        self.assertFalse(self.out.exists())
