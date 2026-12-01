import json,sys,tempfile,unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts/installer'))
from gerar_setup_f1005 import seal,verify_candidate,CANDIDATE
from gerenciar_instalacao import MANIFEST,MANAGER
class Candidate(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory();self.addCleanup(self.tmp.cleanup)
        self.root=Path(self.tmp.name)/'payload';self.root.mkdir()
        self.project=Path(__file__).resolve().parents[1]
        (self.root/'resources/app').mkdir(parents=True)
        for name in [MANIFEST,MANAGER,'registro_pdf.py','MarcialReader.exe']:
            (self.root/name).write_text('fixture')
        self.build=seal(self.root,self.project,False)
    def test_manifest(self):
        self.assertEqual(verify_candidate(self.root)['build'],self.build)
        self.assertEqual(json.loads((self.root/'resources/app/installation.json').read_text())['product'],CANDIDATE)
    def test_tamper(self):
        (self.root/'MarcialReader.exe').write_text('changed')
        with self.assertRaises(RuntimeError):verify_candidate(self.root)
    def test_installed(self):
        ref=Path(self.tmp.name)/'reference.json';ref.write_bytes((self.root/'manifesto-candidato.json').read_bytes())
        (self.root/'unins000.exe').write_text('fixture')
        self.assertEqual(verify_candidate(self.root,ref)['build'],self.build)
        (self.root/'unexpected.txt').write_text('fixture')
        with self.assertRaises(RuntimeError):verify_candidate(self.root,ref)
    def test_reference(self):
        ref=Path(self.tmp.name)/'reference.json';ref.write_text('{}')
        with self.assertRaises(RuntimeError):verify_candidate(self.root,ref)
    def test_scope(self):
        script=(self.project/'scripts/installer/MarcialReader_F10.iss').read_text(encoding='utf-8-sig')
        for token in ['PrivilegesRequired=lowest','PrivilegesRequiredOverridesAllowed=dialog','ArchitecturesAllowed=x64os','Root: HKA','OpenWithProgids','SafePath(Root)','if NonEmpty then','--mr-open-pdf']:
            self.assertIn(token,script)
        for token in ['UserChoice','[UninstallDelete]','[Run]','uninsdeletekey']:
            self.assertNotIn(token,script)
    def test_legacy_excluded(self):
        for name in [MANIFEST,MANAGER,'registro_pdf.py']:self.assertFalse((self.root/name).exists())
if __name__=='__main__':unittest.main()
