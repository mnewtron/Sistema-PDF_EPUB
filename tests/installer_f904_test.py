"""Cross-platform tests for the installer file lifecycle; Windows integration tested manually."""
import json
import sys
import tempfile
import unittest
import zipfile
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts/installer'))
import gerenciar_instalacao as g

class FakeWindows:
    def __init__(self):self.registered=False;self.running=False;self.fail=False
    def check(self):pass
    def closed(self):g.require(not self.running,'running')
    def register(self):
        if self.fail:self.fail=False;raise g.Refused('register failure')
        self.registered=True
    def unregister(self):self.registered=False

class InstallTests(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory();self.addCleanup(self.temp.cleanup)
        self.base=Path(self.temp.name)
        self.root=self.base/'Programs'/g.PRODUCT
        self.profile=self.base/'Roaming'/g.PRODUCT
        self.profile.mkdir(parents=True)
        (self.profile/'marcialreader.sqlite').write_bytes(b'profile-data')
        self.doc=self.base/'original.pdf';self.doc.write_bytes(b'original')
        self.win=FakeWindows()
        self.package=self.make_package('first')
    def make_package(self, label):
        payload=self.base/('payload-'+label);payload.mkdir()
        for name in [g.EXE,g.MANAGER,'resources/app/installation.json','resources/app/package.json','resources/app/dist/index.html']:
            p=payload/name;p.parent.mkdir(parents=True,exist_ok=True);p.write_text(label)
        m={'format':1,'product':g.PRODUCT,'version':'0.9.0','revision':'1.18','files':g.inventory(payload)}
        g.write_json(payload/g.MANIFEST,m)
        z=self.base/(label+'.zip')
        with zipfile.ZipFile(z,'w') as f:
            for n in [*m['files'],g.MANIFEST]:f.write(payload/n,n)
        return z
    def execute(self,action,z=None,confirmed=True,sha=None):
        z=z or self.package
        return g.lifecycle(self.root,self.win,action,z,sha or g.digest(z),confirmed)
    def preserved(self):
        self.assertEqual((self.profile/'marcialreader.sqlite').read_bytes(),b'profile-data');self.assertEqual(self.doc.read_bytes(),b'original')
    def test_install_update_uninstall_reinstall(self):
        self.execute('instalar');self.assertTrue(self.win.registered);g.verify(self.root)
        self.execute('atualizar',self.make_package('second'));self.assertEqual((self.root/g.EXE).read_text(),'second')
        self.execute('desinstalar');self.assertFalse(self.root.exists());self.assertFalse(self.win.registered);self.preserved()
        self.execute('instalar');self.preserved()
    def test_confirmation_required(self):
        with self.assertRaises(g.Refused):self.execute('instalar',confirmed=False)
        self.assertFalse(self.root.exists());self.preserved()
    def test_wrong_zip_hash(self):
        with self.assertRaises(g.Refused):self.execute('instalar',sha='0'*64)
        self.assertFalse(self.root.exists());self.preserved()
    def test_wrong_hash_update_keeps_integration(self):
        self.execute('instalar')
        with self.assertRaises(g.Refused):self.execute('atualizar',sha='0'*64)
        self.assertTrue(self.win.registered);g.verify(self.root)
    def test_unknown_files_block_removal(self):
        self.execute('instalar');(self.root/'unexpected.txt').write_text('keep')
        with self.assertRaises(g.Refused):self.execute('desinstalar')
        self.assertTrue((self.root/'unexpected.txt').exists());self.preserved()
    def test_corrupt_file_blocks_update(self):
        self.execute('instalar');(self.root/g.EXE).write_text('modified')
        with self.assertRaises(g.Refused):self.execute('atualizar')
        self.assertTrue(self.win.registered);self.preserved()
    def test_running_refused(self):
        self.execute('instalar');self.win.running=True
        with self.assertRaises(g.Refused):self.execute('desinstalar')
        self.assertTrue(self.root.exists());self.preserved()
    def test_rollback_reinstates_old_tree(self):
        self.execute('instalar');self.win.fail=True
        with self.assertRaises(g.Refused):self.execute('atualizar',self.make_package('second'))
        self.assertEqual((self.root/g.EXE).read_text(),'first');self.assertTrue(self.win.registered);g.verify(self.root);self.preserved()
    def test_zip_traversal(self):
        with zipfile.ZipFile(self.package,'a') as z:z.writestr('../escape','bad')
        with self.assertRaises(g.Refused):self.execute('instalar')
        self.assertFalse((self.base/'Programs/escape').exists());self.preserved()
    def test_zip_case_duplicate(self):
        with zipfile.ZipFile(self.package,'a') as z:z.writestr(g.EXE.upper(),'bad')
        with self.assertRaises(g.Refused):self.execute('instalar')
        self.assertFalse(self.root.exists())
    def test_reserved_windows_names(self):
        for p in ['CON.txt','a/../b','a/NUL','x:ads','a\\b','a.','/root']:
            with self.assertRaises(g.Refused):g.relative(p)
    def test_conflicting_operation(self):
        self.execute('instalar')
        with self.assertRaises(g.Refused):self.execute('instalar')
        g.verify(self.root);self.assertTrue(self.win.registered)
    def test_concurrent_lock(self):
        with g.maintenance(self.root):
            with self.assertRaises(FileExistsError):self.execute('instalar')
        self.assertFalse(self.root.exists())
    def test_modified_zip_data(self):
        bad=self.base/'bad.zip'
        with zipfile.ZipFile(self.package) as good,zipfile.ZipFile(bad,'w') as z:
            for info in good.infolist():z.writestr(info.filename,b'xxxxx' if info.filename==g.EXE else good.read(info))
        with self.assertRaises(g.Refused):self.execute('instalar',bad)
        self.assertFalse(self.root.exists())
if __name__=='__main__':unittest.main()
