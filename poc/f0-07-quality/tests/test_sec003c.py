from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
from zipfile import ZipFile
import sec003c_validacao as c

class RuntimeCandidateTests(unittest.TestCase):
    def archive(self, root, members):
        p=root/"runtime.zip"
        with ZipFile(p,"w") as z:
            for name,value in members:
                z.writestr(name,value)
        return p
    def test_hash_verification_and_extraction(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp)
            p=self.archive(root,[("python.exe","fixture"),("Lib/example.py","fixture")])
            with patch.object(c,"RUNTIME_SHA",c.sha(p)):
                self.assertEqual(c.verify_archive(p),c.sha(p))
                dest=root/"extracted"
                self.assertEqual(c.extract_runtime(p,dest),dest/"python.exe")
                self.assertEqual((dest/"Lib/example.py").read_text(),"fixture")
                with self.assertRaises(ValueError):c.extract_runtime(p,dest)
            with self.assertRaises(ValueError):c.verify_archive(p)
    def test_bad_paths(self):
        for name in ("../outside","/outside","C:/outside","a\\..\\outside"):
            with tempfile.TemporaryDirectory() as tmp:
                p=self.archive(Path(tmp),[("python.exe","fixture"),(name,"fixture")])
                with ZipFile(p) as z,self.assertRaises(ValueError):
                    c.archive_members(z)
    def test_duplicates(self):
        with tempfile.TemporaryDirectory() as tmp:
            p=self.archive(Path(tmp),[("python.exe","fixture"),("Lib/A","x"),("lib/a","y")])
            with ZipFile(p) as z,self.assertRaises(ValueError):c.archive_members(z)
    def test_no_python(self):
        with tempfile.TemporaryDirectory() as tmp:
            p=self.archive(Path(tmp),[("readme","fixture")])
            with ZipFile(p) as z,self.assertRaises(ValueError):c.archive_members(z)
    def test_runtime_identity(self):
        with tempfile.TemporaryDirectory() as tmp:
            base=Path(tmp)
            info={"python":"3.14.10","bits":64,"arch":"AMD64","base_prefix":str(base),
                  "sqlite_teste":True,"ssl_teste":True,"tcl":"8.6","tk_teste":True}
            c.verify_runtime(info,base)
            for key,val in (("python","3.14.2"),("bits",32),("base_prefix",str(base/"other")),("sqlite_teste",False)):
                with self.assertRaises(ValueError):c.verify_runtime({**info,key:val},base)
    def test_approved_source_only(self):
        with patch.object(c.b,"capture",return_value=c.EXPECTED_SOURCE):
            self.assertEqual(c.verify_sources(Path(".")),c.EXPECTED_SOURCE)
        with patch.object(c.b,"capture",return_value={**c.EXPECTED_SOURCE,"editor.py":"changed"}):
            with self.assertRaises(ValueError):c.verify_sources(Path("."))
