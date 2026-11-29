import unittest,sys,io,base64,importlib.util
from pathlib import Path
from pypdf import PdfReader
spec=importlib.util.spec_from_file_location("pipeline",Path(__file__).resolve().parents[1]/"src/main/security-lab/pipeline.py")
m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
class PipelineTests(unittest.TestCase):
    def run_job(self,s,p="rotate-compress"):return m.process({"sample":s,"pipeline":p})
    def test_hashes(self):
        for s in m.CORPUS:self.assertTrue(m.source(s))
    def test_rotation(self):
        for s in ("estudo","consulta"):
            d=self.run_job(s);r=PdfReader(io.BytesIO(base64.b64decode(d["pdf"])))
            self.assertEqual([p.rotation for p in r.pages],[90]*(2 if s=="estudo" else 1))
            self.assertNotIn("text",d)
    def test_extract(self):
        d=self.run_job("estudo","compress-text");self.assertEqual(d["text"],"Página 1\nEstudo fictício - página 1\n\nPágina 2\nEstudo fictício - página 2\n");r=PdfReader(io.BytesIO(base64.b64decode(d["pdf"])));self.assertEqual([p.rotation for p in r.pages],[0,0])
    def test_active(self):self.assertEqual(self.run_job("active"),{"diagnosis":"active"})
    def test_xfa(self):self.assertEqual(self.run_job("xfa"),{"diagnosis":"xfa"})
    def test_portfolio(self):self.assertEqual(self.run_job("portfolio"),{"diagnosis":"portfolio"})
    def test_reject(self):
        for j in ({"sample":"../file","pipeline":"rotate-compress"},{"sample":"estudo","pipeline":"exec"},{"sample":"estudo","pipeline":"compress-text","path":"x"}):
            with self.assertRaises(ValueError):m.process(j)
if __name__=="__main__":unittest.main()
