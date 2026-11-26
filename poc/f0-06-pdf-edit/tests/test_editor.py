import hashlib
from pathlib import Path
import tempfile
import unittest
import pypdfium2 as pdfium
from editor import FIXTURE, replace, list_objects, snapshot

OLD = 'Status: EM REVISAO'
NEW = 'Status: APROVADO'


def pixels(doc, page_index):
    page = doc[page_index]
    try:
        bitmap = page.render(scale=1)
        try:
            return bytes(bitmap.buffer)
        finally:
            bitmap.close()
    finally:
        page.close()


class EditorTest(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.source = Path(self.temp.name)/'original.pdf'
        self.source.write_bytes(FIXTURE.read_bytes())
        self.output = Path(self.temp.name)/'editado.pdf'

    def edit(self, **kwargs):
        args = dict(source=self.source, destination=self.output, page_number=1,
                    index=4, expected=OLD, replacement=NEW)
        args.update(kwargs)
        return replace(**args)

    def test_list(self):
        self.assertIn((4, OLD), list_objects(self.source, 1))

    def test_real_replacement(self):
        self.edit()
        with pdfium.PdfDocument(self.output) as doc:
            self.assertEqual(len(doc), 2)
            page = doc[0]
            tp = page.get_textpage()
            text = tp.get_text_range()
            self.assertIn(NEW, text)
            self.assertNotIn(OLD, text)
            tp.close(); page.close()
            self.assertEqual(snapshot(doc)[0][4][1], NEW)

    def test_original_unchanged(self):
        digest = hashlib.sha256(self.source.read_bytes()).digest()
        self.edit()
        self.assertEqual(hashlib.sha256(self.source.read_bytes()).digest(), digest)

    def test_render_second_page_identical(self):
        self.edit()
        with pdfium.PdfDocument(self.source) as a, pdfium.PdfDocument(self.output) as b:
            self.assertEqual(pixels(a, 1), pixels(b, 1))
            self.assertNotEqual(pixels(a, 0), pixels(b, 0))

    def test_other_objects_unchanged(self):
        self.edit()
        with pdfium.PdfDocument(self.source) as a, pdfium.PdfDocument(self.output) as b:
            expected = snapshot(a)
            expected[0][4] = (expected[0][4][0], NEW)
            self.assertEqual(snapshot(b), expected)

    def test_same_path_rejected(self):
        original = self.source.read_bytes()
        with self.assertRaises(ValueError): self.edit(destination=self.source)
        self.assertEqual(self.source.read_bytes(), original)

    def test_existing_output_rejected(self):
        self.output.write_bytes(b'existing')
        with self.assertRaises(ValueError): self.edit()
        self.assertEqual(self.output.read_bytes(), b'existing')

    def test_wrong_object_rejected(self):
        with self.assertRaises(ValueError): self.edit(index=3)
        self.assertFalse(self.output.exists())

    def test_overflow_rejected(self):
        with self.assertRaises(ValueError): self.edit(replacement='W'*100)
        self.assertFalse(self.output.exists())

    def test_unsupported_text_rejected(self):
        for text in ('', 'Texto\nnovo', '漢字'):
            with self.subTest(text=text), self.assertRaises(ValueError): self.edit(replacement=text)
        self.assertFalse(self.output.exists())

    def test_accented_text(self):
        self.edit(replacement='Status: Revisão')
        self.assertIn((4, 'Status: Revisão'), list_objects(self.output, 1))


if __name__ == '__main__': unittest.main()
