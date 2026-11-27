import tempfile, unittest
from pathlib import Path
from zipfile import ZipFile
from hashlib import sha256
from xml.etree import ElementTree as ET
import seguranca_05b2 as s

class SecurityRunnerTests(unittest.TestCase):
    def test_expected_checks_unique(self):
        self.assertEqual(len(s.EXPECTED['pdf']),19)
        self.assertEqual(len(s.EXPECTED['epub']),19)
        for checks in s.EXPECTED.values():self.assertEqual(len(checks),len(set(checks)))

    def test_complete_report_and_pass(self):
        for reader in s.READERS:
            data={'reader':reader,'completed':True,'checks':[{'id':i,'status':'PASS'} for i in s.EXPECTED[reader]]}
            self.assertTrue(s.verified(data,reader))
            data['checks'][0]['status']='FAIL'
            self.assertFalse(s.verified(data,reader))

    def test_missing_check_or_partial_never_pass(self):
        for reader in s.READERS:
            data={'reader':reader,'completed':False,'checks':[]}
            self.assertFalse(s.verified(data,reader))
            data['completed']=True
            self.assertFalse(s.verified(data,reader))

    def test_rejects_wrong_reader(self):
        data={'reader':'epub','completed':True,'checks':[{'id':i,'status':'PASS'} for i in s.EXPECTED['pdf']]}
        self.assertFalse(s.verified(data,'pdf'))

    def test_generated_epub_has_document_and_harmless_probes(self):
        with tempfile.TemporaryDirectory() as temp:
            p=Path(temp);s.create_fixtures(p)
            with ZipFile(p/'probe.epub') as z:
                self.assertEqual(z.namelist()[0],'mimetype')
                self.assertEqual(z.read('mimetype'),b'application/epub+zip')
                self.assertIn(b'MR SEC TESTE',z.read('OEBPS/chapter.xhtml'))
                self.assertIn(b'data-mr-probe',z.read('OEBPS/chapter.xhtml'))
                self.assertIn(b'onload',z.read('OEBPS/chapter.xhtml'))
            with ZipFile(p/'traversal.epub') as z:
                self.assertIn('../mr_test.txt',z.namelist())
            self.assertFalse((p.parent/'mr_test.txt').exists())
            self.assertEqual((p/'acima_limite.pdf').stat().st_size,100*1024*1024+1)
            self.assertEqual((p/'acima_limite.epub').stat().st_size,50*1024*1024+1)

    def test_compatible_epub_preserves_original_and_structure(self):
        source=s.POC/'f0-05-epub/fixtures/MarcialReader_teste_epub3.epub'
        before=sha256(source.read_bytes()).hexdigest()
        with tempfile.TemporaryDirectory() as temp:
            target=s.create_compat_probe(Path(temp),source)
            with ZipFile(target) as new, ZipFile(source) as old:
                self.assertEqual(new.namelist(),old.namelist())
                self.assertIsNone(new.testzip())
                chapter=new.read('OEBPS/c1.xhtml')
                opf=new.read('OEBPS/book.opf')
                ET.fromstring(chapter)
                ET.fromstring(opf)
                self.assertIn(b'MR SEC TESTE',chapter)
                self.assertIn(b'data-mr-probe',chapter)
                self.assertIn(b'properties="scripted"',opf)
                for name in new.namelist():
                    if name not in ('OEBPS/c1.xhtml','OEBPS/book.opf'):
                        self.assertEqual(new.read(name),old.read(name))
        self.assertEqual(sha256(source.read_bytes()).hexdigest(),before)

if __name__=='__main__': unittest.main()
