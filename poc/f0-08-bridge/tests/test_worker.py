from pathlib import Path
import sys
import unittest
import tempfile
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import worker

class WorkerTests(unittest.TestCase):
    def test_validate(self):
        self.assertEqual(worker.validate({"v":1,"op":"abrir_texto"}),"abrir_texto")
        self.assertEqual(worker.validate({"v":1,"op":"substituir_texto","text":"Ação"}),"substituir_texto")
    def test_reject(self):
        for r in ([],{"v":True,"op":"abrir_texto"},{"v":1,"op":"abrir_texto","path":"other.pdf"},
                  {"v":1,"op":"unknown"},{"v":1,"op":"substituir_texto","text":"a\nb"},
                  {"v":1,"op":"substituir_texto","text":"a"*81},{"v":1,"op":"substituir_texto","text":"😀"}):
            with self.subTest(r=r),self.assertRaises(ValueError):worker.validate(r)
    def test_fixture_missing(self):
        with tempfile.TemporaryDirectory() as d,self.assertRaises(ValueError):
            worker.fixture_hashes(Path(d))
    def test_png(self):
        p=worker.png(b"P6\n1 1\n255\n\0\0\0",1,1)
        self.assertTrue(p.startswith(b"\x89PNG\r\n\x1a\n"))
        with self.assertRaises(ValueError):worker.png(b"bad",1,1)
