import json,sys,tempfile,unittest,zipfile,hashlib
from pathlib import Path
sys.dont_write_bytecode=True
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'scripts'))
import revisao_f905 as r
class Review(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory();self.p=Path(self.tmp.name)
    def tearDown(self):self.tmp.cleanup()
    def write(self,obj):
        p=self.p/'input.json';p.write_text(json.dumps(obj));return p
    def sample(self,n=0):
        return {'auditReportVersion':2,'metadata':{'vulnerabilities':dict(info=0,low=0,moderate=0,high=n,critical=0,total=n)},'vulnerabilities':{'x':{}} if n else {}}
    def test_matrix(self):self.assertEqual(sum(r.matrix(ROOT/'docs/validacao/F9-05_Matriz_Requisitos.json').values()),72)
    def test_missing_matrix(self): 
        with self.assertRaises(RuntimeError):r.matrix(self.write({'requisitos':[]}))
    def test_audit_absent(self):self.assertEqual(r.audit(None,None)['status'],'NOT_RUN')
    def test_audit_zero(self):self.assertEqual(r.audit(self.write(self.sample()),0)['status'],'COMPLETED')
    def test_audit_high(self):self.assertEqual(r.audit(self.write(self.sample(1)),1)['counts']['high'],1)
    def test_audit_invalid(self):self.assertEqual(r.audit(self.write(self.sample(1)),0)['status'],'INVALID_OR_FAILED')
    def test_audit_error(self):self.assertEqual(r.audit(self.write({'error':{ 'code':'OFFLINE'}}),1)['status'],'INVALID_OR_FAILED')
    def package(self,extra=None,corrupt=False):
        files={n:b'content' for n in ('MarcialReader.exe','gerenciar_instalacao.py','registro_pdf.py','resources/app/installation.json','resources/app/package.json','resources/app/dist/index.html','resources/app/dist/brand/marcialreader.png','LICENSE')}
        m=dict(format=1,product='MarcialReader-F9-Laboratorio',version='0.9.0',revision='1.20',files={n:dict(bytes=len(b),sha256=hashlib.sha256(b).hexdigest()) for n,b in files.items()})
        p=self.p/'test.zip'
        with zipfile.ZipFile(p,'w') as z:
            z.writestr(r.MANIFEST,json.dumps(m))
            for n,b in files.items():z.writestr(n,b'changed' if corrupt and n=='LICENSE' else b)
            if extra:z.writestr(extra,b'x')
        return p,r.digest(p)
    def test_package_valid(self):
        p,h=self.package();self.assertEqual(r.payload(p,h)['notices'],['LICENSE'])
    def test_package_hash(self):
        p,h=self.package()
        with self.assertRaises(RuntimeError):r.payload(p,'0'*64)
    def test_package_corrupt(self):
        p,h=self.package(corrupt=True)
        with self.assertRaises(RuntimeError):r.payload(p,h)
    def test_package_traversal(self):
        p,h=self.package('../escape')
        with self.assertRaises(RuntimeError):r.payload(p,h)
    def test_package_unexpected(self):
        p,h=self.package('unexpected')
        with self.assertRaises(RuntimeError):r.payload(p,h)
if __name__=='__main__':unittest.main()
