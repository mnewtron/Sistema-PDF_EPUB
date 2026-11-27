import hashlib
import importlib.metadata as md
import json
from pathlib import Path
import tempfile
import unittest
from zipfile import ZipFile
from inventario_sec003 import Evidence, collect_npm, collect_python, dist_notice, notice_name, relative_path, within

class InventoryTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name)
        self.archive = ZipFile(self.root/'output.zip', 'w')
        self.addCleanup(self.archive.close)
        self.evidence = Evidence(self.archive)
    def put(self, rel, content):
        path=self.root/rel
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(content, encoding='utf-8')
        return path
    def test_relative_paths(self):
        for rel in ('../x','/x',r'..\x','C:/x','a/../../x',''):
            with self.subTest(rel=rel),self.assertRaises(ValueError):
                relative_path(rel)
        self.assertEqual(relative_path('node_modules/@scope/package/LICENSE'),'node_modules/@scope/package/LICENSE')
    def test_symlink_escape(self):
        with tempfile.TemporaryDirectory() as outside:
            p=Path(outside)/'LICENSE'; p.write_text('outside')
            try:(self.root/'LICENSE').symlink_to(p)
            except OSError:self.skipTest('Symlink unavailable')
            with self.assertRaises(ValueError):within(self.root,'LICENSE')
            self.assertIsNone(self.evidence.add(self.root,'LICENSE','test'))
    def test_notice_names(self):
        self.assertTrue(notice_name(Path('LICENSE_OPENJPEG')))
        self.assertTrue(notice_name(Path('LICENSES.chromium.html')))
        self.assertFalse(notice_name(Path('license.js')))
        self.assertFalse(notice_name(Path('private.pdf')))
    def test_nested_pdfium_notice(self):
        self.assertTrue(dist_notice('x.dist-info/licenses/data/windows_x64/BUILD_LICENSES/pdfium.txt'))
        self.assertTrue(dist_notice('x.dist-info/licenses/data/windows_x64/BUILD_LICENSES/libjpeg_turbo.ijg'))
        self.assertFalse(dist_notice('private/chapter.xhtml'))
    def test_evidence_hash_and_dedup(self):
        p=self.put('LICENSE','fixture notice')
        name=self.evidence.add(self.root,'LICENSE','test')
        self.assertEqual(name,self.evidence.add(self.root,'LICENSE','test'))
        self.assertEqual(len(self.evidence.records),1)
        self.assertEqual(self.archive.read(name),p.read_bytes())
        self.assertEqual(self.evidence.records[0]['sha256'],hashlib.sha256(p.read_bytes()).hexdigest())
    def test_missing_lock(self):
        result=collect_npm(self.root,'pdf',self.evidence)
        self.assertFalse(result['completo'])
        self.assertTrue(result['alertas'])
    def test_npm_versions_optional_and_build(self):
        self.put('package.json',json.dumps({'dependencies':{'example':'1.0'}}))
        self.put('package-lock.json',json.dumps({'packages':{'':{},'node_modules/example':{'version':'1.0'},'node_modules/optional':{'version':'1.0','optional':True}}}))
        self.put('node_modules/example/package.json',json.dumps({'name':'example','version':'2.0','license':'MIT'}))
        self.put('node_modules/example/LICENSE','fixture')
        self.put('node_modules/example/private.pdf','do not copy')
        self.put('node_modules/electron/dist/electron.exe','binary fixture')
        self.put('node_modules/electron/dist/version','45.5.0')
        self.put('node_modules/electron/dist/LICENSE','fixture')
        self.put('dist/index.html','build fixture')
        result=collect_npm(self.root,'epub',self.evidence)
        self.assertTrue(result['completo'])
        self.assertEqual(result['contagens']['opcionais_ausentes'],1)
        self.assertIn('Versão divergente: node_modules/example',result['alertas'])
        self.assertEqual(result['electron']['version_file'],'45.5.0')
        self.assertTrue(result['build']['arquivos'])
        self.assertFalse(any('private.pdf' in x for x in self.archive.namelist()))
    def test_python_native_notice_and_version(self):
        prefix='pypdfium2-5.8.0.dist-info'
        notice=prefix+'/licenses/data/windows_x64/BUILD_LICENSES/pdfium.txt'
        self.put(prefix+'/METADATA','Metadata-Version: 2.4\nName: pypdfium2\nVersion: 5.8.0\nLicense-Expression: Apache-2.0 OR BSD-3-Clause\n')
        self.put(notice,'fixture notice')
        self.put('pypdfium2_raw/version.json','{"major":149,"build":7825}')
        self.put('pypdfium2_raw/pdfium.dll','binary fixture')
        self.put(prefix+'/RECORD','\n'.join(x+',,' for x in (notice,'pypdfium2_raw/version.json','pypdfium2_raw/pdfium.dll',prefix+'/METADATA')))
        result=collect_python(self.evidence,md.distributions(path=[str(self.root)]))
        self.assertTrue(result['completo'])
        self.assertEqual(result['pdfium']['version_info']['major'],149)
        self.assertTrue(result['pdfium']['binarios'])
        self.assertTrue(any(x.endswith('/pdfium.txt') for x in self.archive.namelist()))

if __name__=='__main__':unittest.main()
