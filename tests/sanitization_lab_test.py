import base64
import hashlib
import io
import json
import subprocess
import sys
import unittest
from pathlib import Path
from pypdf import PdfReader

ROOT=Path(__file__).resolve().parents[1]
WORKER=ROOT/'src/main/security-lab/sanitize.py'
FIXTURES=ROOT/'resources/fixtures/security'
SOURCE=FIXTURES/'sanitizacao_demo.pdf'
SIGNED=FIXTURES/'assinatura_marcador_demo.pdf'
def job(**changes):
    return dict(sample='normal',mode='sanitize',targets=[],confirmed=True)|changes
def invoke(j):
    return subprocess.run([sys.executable,'-I','-B',str(WORKER)],input=json.dumps(j),capture_output=True,text=True,timeout=30)
def output(j):
    r=invoke(j)
    assert r.returncode==0,r.stdout
    return base64.b64decode(json.loads(r.stdout)['pdf'],validate=True)
class SanitizationLab(unittest.TestCase):
    def test_source_has_actual_sensitive_objects(self):
        r=PdfReader(SOURCE,strict=True)
        self.assertIn('MR_META',r.metadata.title)
        self.assertIn(b'MR_ANEXO',r.attachments['demonstracao.txt'][0])
        self.assertIn('/OpenAction',r.trailer['/Root'])
        self.assertIn('/Metadata',r.trailer['/Root'])
        self.assertIn('/JavaScript',r.trailer['/Root']['/Names'])
        for i,p in enumerate(r.pages,1):
            self.assertTrue(p.annotations)
            self.assertIn(f'MR_OCULTO_P{i}',p.extract_text())
    def test_sanitizes_without_removing_visible_text(self):
        data=output(job());r=PdfReader(io.BytesIO(data),strict=True)
        self.assertIsNone(r.metadata)
        self.assertIsNone(r.xmp_metadata)
        self.assertEqual(dict(r.attachments),{})
        self.assertEqual(set(r.trailer['/Root']),{'/Type','/Pages'})
        for i,p in enumerate(r.pages,1):
            self.assertFalse(p.annotations)
            self.assertEqual(p.extract_text().splitlines(),[f'Informação pública - página {i}',f'MR_SIGILO_P{i}_FICTICIO',f'Texto preservado {i}'])
            self.assertEqual(list(p.mediabox),[0,0,612,792])
    def test_redact_each_independently_and_both(self):
        for targets in (['p1'],['p2'],['p1','p2']):
            data=output(job(mode='redact',targets=targets));r=PdfReader(io.BytesIO(data),strict=True)
            for i,p in enumerate(r.pages,1):
                token=f'MR_SIGILO_P{i}_FICTICIO'
                if f'p{i}' in targets:
                    self.assertNotIn(token,p.extract_text())
                    self.assertNotIn(token.encode(),data)
                    self.assertNotIn(token.encode().hex().encode(),data.lower())
                    self.assertNotIn(token.encode().hex().encode(),p.get_contents().get_data().lower())
                    self.assertIn('[TRECHO REMOVIDO]',p.extract_text())
                else:self.assertIn(token,p.extract_text())
                self.assertIn(f'Informação pública - página {i}',p.extract_text())
    def test_no_sensitive_objects_or_incremental_history(self):
        data=output(job(mode='redact',targets=['p1','p2']))
        for marker in (b'MR_OCULTO',b'MR_SIGILO',b'MR_META',b'MR_AUTOR',b'MR_ANEXO',b'MR_NOTA',b'MR_SCRIPT',b'MR_XMP',b'MR_ACAO',b'/Prev',b'/Annots',b'/EmbeddedFiles',b'/OpenAction',b'/JavaScript',b'/Metadata',b'/AcroForm'):
            self.assertNotIn(marker,data)
            self.assertNotIn(marker.hex().encode(),data.lower())
        self.assertEqual(data.count(b'startxref'),1)
    def test_signature_marker_rejected_before_output(self):
        for mode,targets in [('sanitize',[]),('redact',['p1'])]:
            result=invoke(job(sample='signed',mode=mode,targets=targets))
            self.assertEqual(result.returncode,0)
            self.assertEqual(json.loads(result.stdout),{'blocked':True})
    def test_rejects_unknown_source_and_bad_targets(self):
        for j in (job(path='x.pdf'),job(confirmed=False),job(sample='file'),job(mode='redact'),job(mode='redact',targets=['p1','p1']),job(mode='redact',targets=['p3'])):
            self.assertNotEqual(invoke(j).returncode,0)
    def test_originals_preserved(self):
        before=[hashlib.sha256(p.read_bytes()).hexdigest() for p in (SOURCE,SIGNED)]
        output(job());output(job(mode='redact',targets=['p1','p2']));invoke(job(sample='signed'))
        self.assertEqual([hashlib.sha256(p.read_bytes()).hexdigest() for p in (SOURCE,SIGNED)],before)
if __name__=='__main__':unittest.main()
