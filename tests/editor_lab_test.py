"""Testes do motor nativo; Windows privado em produção, Linux apenas em desenvolvimento."""
import base64
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src/main/editor-lab"))
import worker

LINUX_TEST = sys.platform == "linux"
def request(text=None):
    return {"version": 1, "operation": "preview"} if text is None else {"version": 1, "operation": "replace", "text": text}

class EditorLabTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.before = worker.run(request(), LINUX_TEST)

    def test_preview(self):
        self.assertEqual(self.before["pages"], 2)
        self.assertFalse(self.before["edited"])
        self.assertNotIn("pdf", self.before)
        for p in self.before["previews"]:
            self.assertTrue(base64.b64decode(p).startswith(b"\x89PNG\r\n\x1a\n"))

    def test_real_edit(self):
        r = worker.run(request("Status: APROVADO"), LINUX_TEST)
        self.assertTrue(r["edited"])
        self.assertNotEqual(r["previews"][0], self.before["previews"][0])
        self.assertEqual(r["previews"][1], self.before["previews"][1])
        self.assertEqual(worker.sha(worker.FIXTURE.read_bytes()), worker.SOURCE_SHA)
        p, editor = worker.load_engine(LINUX_TEST)
        with p.PdfDocument(base64.b64decode(r["pdf"])) as doc:
            self.assertEqual(editor.snapshot(doc)[0][4][1], "Status: APROVADO")
            self.assertEqual(len(doc), 2)

    def test_accent(self):
        self.assertTrue(worker.run(request("Status: revisão"), LINUX_TEST)["edited"])

    def test_bounds(self):
        with self.assertRaises(ValueError):
            worker.run(request("W"*80), LINUX_TEST)

    def test_reject_requests(self):
        for j in ({"version": 1, "operation": "preview", "path": "a.pdf"}, request(""), request("a\nb"), request("😀"), request(worker.ORIGINAL)):
            with self.assertRaises(ValueError):
                worker.validate_job(j)

    def test_fixture_integrity(self):
        original = worker.FIXTURE
        import tempfile
        with tempfile.TemporaryDirectory() as tmp:
            bad = Path(tmp) / "bad.pdf"
            bad.write_bytes(b"%PDF-no")
            try:
                worker.FIXTURE = bad
                with self.assertRaisesRegex(ValueError, "sintético alterado"):
                    worker.run(request(), LINUX_TEST)
            finally:
                worker.FIXTURE = original

class EditorVisualTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.before=worker.run({"version":1,"operation":"inspect"},LINUX_TEST)
        cls.edits=[{k:o[k] for k in ("id","text","font","size","color","dx","dy")} for o in cls.before["objects"]]

    def run_edits(self, edits):
        return worker.run({"version":1,"operation":"format","edits":edits},LINUX_TEST)

    def test_selection(self):
        self.assertEqual([o["id"] for o in self.before["objects"]],[3,4,5,8])
        for o in self.before["objects"]:
            x,y,w,h=o["rect"]
            self.assertTrue(0<=x<=1 and 0<=y<=1 and w>0 and h>0 and x+w<=1 and y+h<=1)

    def test_format_all(self):
        e=dict(self.edits[1],text="Status: revisão",font="Times-Roman",size=20,color="#008800",dx=12,dy=10)
        result=self.run_edits([e]);o=result["objects"][1]
        for k,v in e.items():self.assertEqual(o[k],v)
        self.assertNotEqual(result["previews"][0],self.before["previews"][0])
        self.assertEqual(result["previews"][1],self.before["previews"][1])

    def test_multiple_objects(self):
        a=dict(self.edits[0],text="Relatório revisto")
        b=dict(self.edits[1],text="Status: APROVADO")
        c=dict(self.edits[2],text="Documento de teste")
        d=dict(self.edits[3],font="Courier",text="Página de teste")
        r=self.run_edits([a,b,c,d])
        self.assertEqual([o["text"] for o in r["objects"]],[x["text"] for x in [a,b,c,d]])
        self.assertEqual(r["previews"][1],self.before["previews"][1])

    def test_color_only(self):
        r=self.run_edits([dict(self.edits[1],color="#ff0000")])
        self.assertEqual(r["objects"][1]["text"],self.edits[1]["text"])
        self.assertEqual(r["objects"][1]["color"],"#ff0000")

    def test_invalid_font_and_id(self):
        for e in (dict(self.edits[1],font="C:/arbitrary.ttf"),dict(self.edits[1],id=7),dict(self.edits[1],size=49)):
            with self.assertRaises(ValueError):self.run_edits([e])

    def test_collision_and_outside(self):
        for e in (dict(self.edits[1],dy=-50),dict(self.edits[1],dx=-200),dict(self.edits[1],text="W"*80)):
            with self.assertRaises(ValueError):self.run_edits([e])
        self.assertEqual(worker.sha(worker.FIXTURE.read_bytes()),worker.SOURCE_SHA)

    def test_noop_and_restore(self):
        with self.assertRaises(ValueError):self.run_edits([self.edits[1]])
        self.assertEqual(worker.run({"version":1,"operation":"inspect"},LINUX_TEST),self.before)

    def test_font_families(self):
        for f in ("Helvetica-Bold","Times-Italic","Courier-Bold"):
            r=self.run_edits([dict(self.edits[1],font=f,text="Revisão",size=14)])
            self.assertEqual(r["objects"][1]["font"],f)


class EditorImageTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        import image_editor as im
        cls.im=im
        cls.assets=im.read_assets()
        cls.before=worker.run({"version":1,"operation":"image-inspect"},LINUX_TEST)
        cls.original=im.INITIAL[0]

    def run_images(self,plan):
        result=worker.run({"version":1,"operation":"image-edit","images":plan},LINUX_TEST)
        self.assertTrue(result["edited"])
        self.assertEqual(result["images"],sorted(plan,key=lambda o:o["id"]))
        self.assertEqual(result["previews"][1],self.before["previews"][1])
        self.assertNotEqual(result["previews"][0],self.before["previews"][0])
        self.assertEqual(self.im.read_assets(),self.assets)
        pdfium,editor=worker.load_engine(LINUX_TEST)
        with pdfium.PdfDocument(base64.b64decode(result["pdf"])) as doc:
            states=self.im.image_state(pdfium,editor,doc)
            self.assertEqual(len(states[0]),len(plan))
            for obj,e in zip(states[0],result["images"]):
                self.assertTrue(self.im.geometry_matches(obj[0],self.im.bbox(e)))
            self.assertFalse(states[1])
            with pdfium.PdfDocument(self.assets["MarcialReader_imagens_teste.pdf"]) as src:
                self.assertEqual(self.im.non_images(editor,src),self.im.non_images(editor,doc))
        return result

    def test_inspect(self):
        self.assertEqual(self.before["images"],[self.original])
        self.assertFalse(self.before["edited"])
        self.assertNotIn("pdf",self.before)

    def test_insert(self):
        self.run_images([self.original,dict(self.original,id=2,asset="verde",x=330)])

    def test_replace(self):
        self.run_images([dict(self.original,asset="verde")])

    def test_move_resize(self):
        self.run_images([dict(self.original,x=80,y=490,width=150,height=90)])

    def test_delete_all(self):
        self.run_images([])

    def test_combined(self):
        self.run_images([dict(self.original,asset="verde",width=150,height=90),dict(self.original,id=2,x=330)])

    def test_rejections(self):
        for items in ([dict(self.original,x=500)], [self.original,dict(self.original,id=2,x=61)], [dict(self.original,y=690)], [dict(self.original,asset="file.jpg")], [dict(self.original,id=4)], [self.original]):
            with self.assertRaises(ValueError):
                worker.run({"version":1,"operation":"image-edit","images":items},LINUX_TEST)
        with self.assertRaises(ValueError):
            worker.run({"version":1,"operation":"image-inspect","path":"a.pdf"},LINUX_TEST)
        self.assertEqual(self.im.read_assets(),self.assets)

    def test_asset_tamper(self):
        import tempfile
        old=self.im.DIR
        with tempfile.TemporaryDirectory() as tmp:
            self.im.DIR=Path(tmp)
            try:
                for name,data in self.assets.items():
                    (self.im.DIR/name).write_bytes(data)
                (self.im.DIR/"imagem_verde.jpg").write_bytes(b"bad")
                with self.assertRaisesRegex(ValueError,"alterado"):
                    worker.run({"version":1,"operation":"image-inspect"},LINUX_TEST)
            finally:
                self.im.DIR=old

if __name__ == "__main__":
    unittest.main(verbosity=2)
