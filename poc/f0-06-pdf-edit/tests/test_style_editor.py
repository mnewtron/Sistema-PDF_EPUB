from pathlib import Path
import tempfile
import unittest
import pypdfium2 as pdfium
import pypdfium2.raw as raw
from editor import FIXTURE, snapshot, bounds
from style_editor import style, properties
from test_editor import pixels


class StyleTest(unittest.TestCase):
    def setUp(self):
        temp=tempfile.TemporaryDirectory(); self.addCleanup(temp.cleanup)
        self.source=Path(temp.name)/'original.pdf'; self.source.write_bytes(FIXTURE.read_bytes())
        self.output=Path(temp.name)/'estilo.pdf'

    def apply(self, **kwargs):
        return style(self.source,self.output,**kwargs)

    def props(self,path):
        with pdfium.PdfDocument(path) as doc:
            p=doc[0]
            try: return properties(raw.FPDFPage_GetObject(p,4))
            finally: p.close()

    def test_color(self):
        self.apply(color='#059669')
        self.assertEqual(self.props(self.output)['color'][:3],(5,150,105))
        self.assertAlmostEqual(self.props(self.output)['size'],16,places=2)

    def test_size(self):
        self.apply(size=22)
        self.assertAlmostEqual(self.props(self.output)['size'],22,places=2)
        self.assertEqual(self.props(self.output)['color'],self.props(self.source)['color'])

    def test_move(self):
        self.apply(dx=30,dy=-10)
        a=self.props(self.source)['bounds']; b=self.props(self.output)['bounds']
        for x,y,delta in zip(a,b,(30,-10,30,-10)):
            self.assertAlmostEqual(y-x,delta,places=2)

    def test_combined_preservation(self):
        original=self.source.read_bytes()
        self.apply(color='#059669',size=22,dx=30,dy=-10)
        self.assertEqual(self.source.read_bytes(),original)
        with pdfium.PdfDocument(self.source) as a,pdfium.PdfDocument(self.output) as b:
            self.assertEqual(snapshot(a),snapshot(b))
            self.assertEqual(pixels(a,1),pixels(b,1))
            self.assertNotEqual(pixels(a,0),pixels(b,0))
            pa,pb=a[0],b[0]
            try:
                for i in range(raw.FPDFPage_CountObjects(pa)):
                    if i!=4:
                        self.assertEqual(bounds(raw.FPDFPage_GetObject(pa,i)),bounds(raw.FPDFPage_GetObject(pb,i)))
            finally: pa.close();pb.close()

    def test_invalid_color(self):
        with self.assertRaises(ValueError): self.apply(color='red')
        self.assertFalse(self.output.exists())

    def test_invalid_size(self):
        for n in (0,49,float('nan')):
            with self.assertRaises(ValueError): self.apply(size=n)
        self.assertFalse(self.output.exists())

    def test_invalid_movement(self):
        for dx in (201,float('inf'),-100):
            with self.assertRaises(ValueError): self.apply(dx=dx)
        self.assertFalse(self.output.exists())

    def test_collision(self):
        with self.assertRaisesRegex(ValueError,'colidiria'): self.apply(dy=-50)
        self.assertFalse(self.output.exists())

    def test_no_overwrite(self):
        self.output.write_bytes(b'existing')
        with self.assertRaises(ValueError): self.apply(size=22)
        self.assertEqual(self.output.read_bytes(),b'existing')
        with self.assertRaises(ValueError): style(self.source,self.source,size=22)

    def test_no_change(self):
        with self.assertRaises(ValueError): self.apply()
        self.assertFalse(self.output.exists())
