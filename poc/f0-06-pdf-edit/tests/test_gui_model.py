import tempfile
import unittest
from pathlib import Path
import gui_model as m
import editor
import image_editor

class GuiModelTest(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory(); self.out=Path(self.tmp.name)/'novo.pdf'
    def tearDown(self): self.tmp.cleanup()
    def test_preview_rgb(self):
        p=m.preview(m.SOURCES['texto'],1,'texto'); header=f'P6\n{p.width} {p.height}\n255\n'.encode(); self.assertTrue(p.ppm.startswith(header)); self.assertEqual(len(p.ppm)-len(header),p.width*p.height*3)
    def test_hit_text(self):
        p=m.preview(m.SOURCES['texto'],1,'texto'); l,t,r,b=p.box; self.assertTrue(m.hit(p.box,(l+r)/2,(t+b)/2)); self.assertFalse(m.hit(p.box,0,0))
    def test_hit_image(self):
        p=m.preview(m.SOURCES['imagem'],1,'imagem'); l,t,r,b=p.box; self.assertTrue(m.hit(p.box,(l+r)/2,(t+b)/2)); self.assertFalse(m.hit(p.box,0,0))
    def test_second_page_readonly(self): self.assertIsNone(m.preview(m.SOURCES['texto'],2,'texto').box)
    def test_selection_required(self):
        with self.assertRaises(ValueError): m.apply('texto','substituir_texto',self.out,text='Status: APROVADO')
        self.assertFalse(self.out.exists())
    def test_text_edit(self):
        original=m.SOURCES['texto'].read_bytes(); m.apply('texto','substituir_texto',self.out,selected=True,text='Status: APROVADO'); self.assertIn((4,'Status: APROVADO'),editor.list_objects(self.out,1)); self.assertEqual(original,m.SOURCES['texto'].read_bytes()); self.assertIsNone(m.preview(self.out,1,'texto',editable=False).box)
    def test_format(self):
        m.apply('texto','formatar',self.out,selected=True); self.assertTrue(self.out.is_file())
    def test_all_images(self):
        original=m.SOURCES['imagem'].read_bytes()
        for op,n in [('inserir',2),('substituir',1),('mover',1),('excluir',0)]:
            p=self.out.with_name(op+'.pdf'); m.apply('imagem',op,p,selected=op!='inserir');
            with editor.pdfium.PdfDocument(p) as d: self.assertEqual(len(image_editor.images(d[0])),n)
        self.assertEqual(original,m.SOURCES['imagem'].read_bytes())
    def test_existing_output(self):
        self.out.write_bytes(b'keep');
        with self.assertRaises(ValueError): m.apply('imagem','inserir',self.out)
        self.assertEqual(self.out.read_bytes(),b'keep')
    def test_bad_numeric(self):
        with self.assertRaises(ValueError): m.apply('texto','formatar',self.out,selected=True,size='abc')
        self.assertFalse(self.out.exists())
