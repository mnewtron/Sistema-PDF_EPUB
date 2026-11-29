import base64
import hashlib
import io
import itertools
import json
import subprocess
import sys
import unittest
from pathlib import Path
from pypdf import PdfReader, PasswordType

ROOT = Path(__file__).resolve().parents[1]
WORKER = ROOT / 'src/main/security-lab/protect.py'
FIXTURE = ROOT / 'resources/fixtures/estudo_busca.pdf'
def job(flags=(False,)*4):
    return dict(userPassword='MarcialDemo2026',userConfirmation='MarcialDemo2026',ownerPassword='MarcialOwner2026',ownerConfirmation='MarcialOwner2026',permissions=dict(zip(('print','copy','modify','annotate'),flags)))
def invoke(j):
    return subprocess.run([sys.executable,'-I','-B',str(WORKER)],input=json.dumps(j),capture_output=True,text=True,timeout=30)
def output(j):
    r=invoke(j)
    assert r.returncode==0,r.stdout
    return base64.b64decode(json.loads(r.stdout)['pdf'],validate=True)
class SecurityLab(unittest.TestCase):
    def test_all_16_permissions(self):
        for flags in itertools.product((False,True),repeat=4):
            with self.subTest(flags=flags):
                r=PdfReader(io.BytesIO(output(job(flags))))
                e=r.trailer['/Encrypt']
                self.assertEqual(e['/R'],6)
                self.assertEqual(e['/V'],5)
                self.assertEqual(e['/Length'],256)
                self.assertEqual(e['/CF']['/StdCF']['/CFM'],'/AESV3')
                self.assertEqual(e['/P'] & 0xffffffff,0xfffff0c0|512|sum(b for f,b in zip(flags,(2052,16,8,32)) if f))
                self.assertEqual(r.decrypt('incorreta'),PasswordType.NOT_DECRYPTED)
                self.assertEqual(r.decrypt('MarcialDemo2026'),PasswordType.USER_PASSWORD)
                self.assertTrue(r.are_permissions_valid)
                self.assertEqual(len(r.pages),2)
    def test_owner_and_original(self):
        before=hashlib.sha256(FIXTURE.read_bytes()).hexdigest()
        r=PdfReader(io.BytesIO(output(job())))
        self.assertEqual(r.decrypt('MarcialOwner2026'),PasswordType.OWNER_PASSWORD)
        self.assertEqual([p.extract_text() for p in r.pages],[p.extract_text() for p in PdfReader(FIXTURE).pages])
        self.assertEqual(hashlib.sha256(FIXTURE.read_bytes()).hexdigest(),before)
    def test_no_password_and_randomization(self):
        a,b=output(job()),output(job())
        self.assertNotEqual(a,b)
        self.assertEqual(PdfReader(io.BytesIO(a)).decrypt(''),PasswordType.NOT_DECRYPTED)
    def test_bad_job_and_no_secret_in_errors(self):
        for j in ({**job(),'source':'x.pdf'},{**job(),'ownerConfirmation':'incorreta'},{**job(),'permissions':{'print':1}}):
            r=invoke(j)
            self.assertNotEqual(r.returncode,0)
            self.assertNotIn('MarcialDemo2026',r.stdout+r.stderr)
            self.assertNotIn('MarcialOwner2026',r.stdout+r.stderr)
if __name__=='__main__':unittest.main()
