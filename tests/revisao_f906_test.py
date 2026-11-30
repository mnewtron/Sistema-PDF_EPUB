import unittest,tempfile,sys,json,hashlib
from pathlib import Path
sys.dont_write_bytecode=True
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
import revisao_f906 as r
class Review(unittest.TestCase):
    def make_smoke(self):
        m=dict(stage='F9-03',platform='win32',complete=True,originalsUnchanged=True,checks=[dict(id=str(i),pass_=True) for i in range(6)],openings=[dict(pages=1000,readyMs=1)],cycles=[dict(cycle=i,opened=dict(openLeases=5),closed=dict(openLeases=0,leasedBytes=0),openMs=1) for i in range(1,4)],memory=[dict(openLeases=0,leasedBytes=0)])
        for c in m['checks']:c['pass']=c.pop('pass_')
        s=dict(version='F9-04 R2',approved=True,checks=[dict(status='PASS') for i in range(245)])
        return m,s
    def log(self,m,s):return 'F9_03_METRICS '+json.dumps(m)+'\n'+json.dumps(s,indent=2)+'\n'
    def test_smoke(self):
        m,s=self.make_smoke();self.assertEqual(r.smoke(self.log(m,s))['count'],245)
    def test_smoke_false(self):
        m,s=self.make_smoke();s['approved']=False
        with self.assertRaises(RuntimeError):r.smoke(self.log(m,s))
    def test_smoke_short(self):
        m,s=self.make_smoke();s['checks'].pop()
        with self.assertRaises(RuntimeError):r.smoke(self.log(m,s))
    def test_cycle_leak(self):
        m,s=self.make_smoke();m['cycles'][0]['closed']['leasedBytes']=1
        with self.assertRaises(RuntimeError):r.smoke(self.log(m,s))
    def test_missing_metrics(self):
        with self.assertRaises(RuntimeError):r.smoke('')
    def test_duplicate_metrics(self):
        m,s=self.make_smoke()
        with self.assertRaises(RuntimeError):r.smoke(self.log(m,s)*2)
    def banks(self):return {n:{'marcialreader.sqlite':'a'*64} for n in ('development','installed')}
    def test_banks_match(self):
        b=self.banks();self.assertEqual(r.preservation(b,b),'MATCH')
    def test_banks_changed(self):
        a=self.banks();b=self.banks();b['installed']['marcialreader.sqlite']='b'*64
        with self.assertRaises(RuntimeError):r.preservation(a,b)
    def test_banks_missing(self):
        a=self.banks();a.pop('installed')
        with self.assertRaises(RuntimeError):r.preservation(a,a)
    def test_build(self):
        with tempfile.TemporaryDirectory() as t:
            p=Path(t);(p/'dist').mkdir();(p/'dist/x').write_bytes(b'x')
            self.assertEqual(r.build_hash(p),hashlib.sha256(('x\0'+hashlib.sha256(b'x').hexdigest()+'\n').encode()).hexdigest())
    def test_pdfa(self):
        with tempfile.TemporaryDirectory() as t:
            p=Path(t);pdf=p/'a.pdf';pdf.write_bytes(b'x');h=r.digest(pdf);xml=p/'a.xml'
            d=dict(pdfaSample=dict(name='a.pdf',bytes=1,sha256=h,profile='2b'),benchmark=dict(phase6=dict(pdfa=dict(sha256=h,bytes=1))))
            xml.write_text('<report><jobs><job><item size="1"><name>a.pdf</name></item><validationReport isCompliant="true" profileName="PDF/A-2b validation profile" jobEndStatus="normal"><details failedRules="0" failedChecks="0"/></validationReport></job></jobs><batchSummary totalJobs="1" failedToParse="0" encrypted="0" outOfMemory="0" veraExceptions="0"/></report>')
            self.assertEqual(r.pdfa(d,pdf,xml)['status'],'COMPLIANT')
            xml.write_text(xml.read_text().replace('isCompliant="true"','isCompliant="false"'))
            with self.assertRaises(RuntimeError):r.pdfa(d,pdf,xml)
if __name__=='__main__':unittest.main()
