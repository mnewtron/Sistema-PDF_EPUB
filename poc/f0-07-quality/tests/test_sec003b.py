from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch as mock_patch
import sec003b_validacao as b

class CandidateTests(unittest.TestCase):
    def test_patch(self):
        self.assertEqual(b.patch("def signature(obj):\n"+b.OLD),"def signature(obj):\n"+b.NEW)
        with self.assertRaises(ValueError): b.patch("changed")
    def test_result(self):
        out="Ran 45 tests in 0.2s\n\nOK\n"
        self.assertTrue(b.check_result(0,out)["aprovado"])
        self.assertFalse(b.check_result(1,out)["aprovado"])
        self.assertFalse(b.check_result(0,out+"Explicitly closing")["aprovado"])
        self.assertFalse(b.check_result(0,out.replace("45","44"))["aprovado"])
        self.assertFalse(b.check_result(0,out+" (skipped=1)")["aprovado"])
    def test_copy_and_preserve(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp)/"original";root.mkdir()
            for rel in b.FILES:
                p=root/rel;p.parent.mkdir(exist_ok=True,parents=True)
                p.write_text(b.OLD if rel=="image_editor.py" else "fixture", encoding="utf-8")
            p=root/"fixtures/test.pdf";p.parent.mkdir();p.write_bytes(b"synthetic")
            with mock_patch.object(b,"FIXTURES",{ "fixtures/test.pdf":b.sha(p)}):
                before=b.capture(root)
                dest=Path(tmp)/"candidate"
                b.prepare_candidate(root,dest)
                self.assertEqual(b.capture(root),before)
                self.assertEqual((dest/"image_editor.py").read_text(encoding="utf-8"),b.NEW)
                self.assertIn(b.WHEEL_SHA,(dest/"requirements-sec003b.txt").read_text(encoding="ascii"))
                with self.assertRaises(ValueError):b.prepare_candidate(root,dest)
                p.write_bytes(b"changed")
                with self.assertRaises(ValueError):b.prepare_candidate(root,Path(tmp)/"new")
