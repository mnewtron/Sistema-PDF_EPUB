import base64
import hashlib
import io
import json
import subprocess
import sys
import unittest
from pathlib import Path
from pypdf import PdfReader
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.serialization import pkcs7
from cryptography.x509.oid import NameOID
ROOT=Path(__file__).resolve().parents[1]
WORKER=ROOT/'src/main/security-lab/sign.py'
SOURCE=ROOT/'resources/fixtures/estudo_busca.pdf'
def call(job):
    return subprocess.run([sys.executable,'-I','-B',str(WORKER)],input=json.dumps(job),capture_output=True,text=True,timeout=30)
def output(mode):
    p=call(dict(mode=mode,confirmed=True))
    assert p.returncode==0,p.stdout
    return base64.b64decode(json.loads(p.stdout)['pdf'],validate=True)
def signature(data):
    r=PdfReader(io.BytesIO(data),strict=True)
    return r,r.get_fields()['MarcialReader_LAB']['/V'].get_object()
def cms_bytes(contents):
    raw=bytes(contents)
    if raw[0]!=0x30 or not 0x81<=raw[1]<=0x84:raise ValueError("DER")
    n=raw[1]&0x7f
    end=2+n+int.from_bytes(raw[2:2+n],"big")
    if end>len(raw) or any(raw[end:]):raise ValueError("padding")
    return raw[:end]
class SignatureLab(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.before=hashlib.sha256(SOURCE.read_bytes()).hexdigest()
        cls.visual=output('visual');cls.digital=output('digital')
    def test_visual_has_no_signature(self):
        r=PdfReader(io.BytesIO(self.visual),strict=True)
        self.assertFalse(r.get_fields())
        self.assertNotIn(b'/ByteRange',self.visual)
        self.assertIn('ASSINATURA VISUAL FICTICIA',r.pages[0].extract_text())
    def test_digital_has_correct_field_and_full_coverage(self):
        r,v=signature(self.digital)
        self.assertEqual(v['/Type'],'/Sig')
        self.assertEqual(v['/SubFilter'],'/adbe.pkcs7.detached')
        a,b,c,d=map(int,v['/ByteRange'])
        self.assertEqual(a,0);self.assertEqual(c+d,len(self.digital))
        self.assertEqual(self.digital[b:b+1],b'<');self.assertEqual(self.digital[c-1:c],b'>')
        self.assertEqual(bytes.fromhex(self.digital[b+1:c-1].decode()),bytes(v['/Contents']))
        self.assertIn('ASSINATURA DIGITAL FICTICIA',r.pages[0].extract_text())
    def test_cert_is_ephemeral_self_signed(self):
        _,v=signature(self.digital)
        cert=pkcs7.load_der_pkcs7_certificates(cms_bytes(v['/Contents']))[0]
        self.assertEqual(cert.subject,cert.issuer)
        self.assertIn('FICTICIO',cert.subject.get_attributes_for_oid(NameOID.COMMON_NAME)[0].value)
        cert.verify_directly_issued_by(cert)
        self.assertEqual(cert.public_key().key_size,2048)
        _,other=signature(output('digital'))
        other_cert=pkcs7.load_der_pkcs7_certificates(cms_bytes(other['/Contents']))[0]
        self.assertNotEqual(cert.fingerprint(hashes.SHA256()),other_cert.fingerprint(hashes.SHA256()))
    def test_content_and_source_preserved(self):
        original=PdfReader(SOURCE)
        for data in (self.visual,self.digital):
            r=PdfReader(io.BytesIO(data))
            self.assertEqual(len(r.pages),2)
            self.assertIn(original.pages[0].extract_text().strip(),r.pages[0].extract_text())
            self.assertEqual(r.pages[1].extract_text(),original.pages[1].extract_text())
            self.assertNotIn(b'PRIVATE KEY',data)
        self.assertEqual(hashlib.sha256(SOURCE.read_bytes()).hexdigest(),self.before)
    def test_rejects_external_paths_and_identity(self):
        for j in ({'mode':'digital','confirmed':False},{'mode':'unknown','confirmed':True},{'mode':'visual','confirmed':True,'path':'a.pdf'},{'mode':'digital','confirmed':True,'certificate':'a.pfx'},{'mode':'visual','confirmed':True,'name':'Pessoa'}):
            self.assertNotEqual(call(j).returncode,0)
    def test_digest_bound_to_original_bytes(self):
        _,v=signature(self.digital);_,b,c,_=map(int,v['/ByteRange'])
        covered=self.digital[:b]+self.digital[c:]
        self.assertIn(hashlib.sha256(covered).digest(),bytes(v['/Contents']))
        altered=self.digital.replace(b'ASSINATURA DIGITAL FICTICIA',b'ASSINATURA DIGITAL XICTICIA',1)
        self.assertNotEqual(altered,self.digital)
        self.assertNotIn(hashlib.sha256(altered[:b]+altered[c:]).digest(),bytes(v['/Contents']))
if __name__=='__main__':unittest.main()
