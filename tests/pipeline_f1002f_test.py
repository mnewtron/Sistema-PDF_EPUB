import unittest,io,base64,importlib.util,hashlib
from pathlib import Path
from pypdf import PdfReader
spec=importlib.util.spec_from_file_location("pipeline",Path(__file__).resolve().parents[1]/"src/main/security-lab/pipeline.py")
m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
class CombinedPipeline(unittest.TestCase):
    def test_rotation_text_and_compression(self):
        for s in ("estudo","consulta"):
            src=m.source(s); original=PdfReader(io.BytesIO(src))
            out=m.process({"sample":s,"pipeline":"rotate-compress-text"})
            pdf=PdfReader(io.BytesIO(base64.b64decode(out["pdf"])))
            self.assertEqual(len(pdf.pages),len(original.pages))
            for i,(p,q) in enumerate(zip(pdf.pages,original.pages)):
                self.assertEqual(p.rotation,90); self.assertEqual(p.extract_text(),q.extract_text())
                self.assertEqual(p.get_contents().get_data(),q.get_contents().get_data())
                self.assertIn(f"Página {i+1}\n{q.extract_text()}",out["text"])
            self.assertEqual(m.source(s),src)
    def test_blocked(self):
        for s in ("active","xfa","portfolio"):self.assertEqual(m.process({"sample":s,"pipeline":"rotate-compress-text"}),{"diagnosis":s})
    def test_no_arbitrary_documents(self):
        for j in ({"sample":"../x","pipeline":"rotate-compress-text"},{"sample":"estudo","pipeline":"rotate-compress-text","path":"x"},{"sample":"estudo","pipeline":"shell"}):
            with self.assertRaises(ValueError):m.process(j)
if __name__=="__main__":unittest.main()
