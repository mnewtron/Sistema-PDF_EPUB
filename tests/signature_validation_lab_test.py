import hashlib,json,subprocess,sys,unittest,runpy
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
WORKER=ROOT/'src/main/security-lab/verify_signature.py'
DIR=ROOT/'resources/fixtures/security/validation'
def call(sample):
 return subprocess.run([sys.executable,'-I','-B',str(WORKER)],input=json.dumps(sample),capture_output=True,text=True,timeout=30)
def report(sample):
 p=call({'sample':sample});assert p.returncode==0,p.stdout
 return json.loads(p.stdout)
class SignatureValidation(unittest.TestCase):
 def test_visual(self):
  r=report('visual');self.assertEqual((r['integrity'],r['overall']),('absent','no-signature'))
 def test_self(self):
  r=report('self');self.assertEqual((r['integrity'],r['trust'],r['revocation'],r['overall']),('valid','unknown-issuer','unknown-offline','inconclusive'))
  self.assertEqual(r['coverage'],'full');self.assertEqual(len(r['fingerprint']),64)
 def test_tampered(self):
  r=report('tampered');self.assertEqual((r['integrity'],r['overall']),('invalid','invalid-integrity'))
 def test_expired(self):
  r=report('expired');self.assertEqual((r['integrity'],r['validity'],r['overall']),('valid','expired','expired-reference'))
 def test_issued(self):
  r=report('issued');self.assertEqual((r['integrity'],r['trust'],r['revocation'],r['overall']),('valid','lab-root-only','not-listed-lab','inconclusive'))
 def test_revoked(self):
  r=report('revoked');self.assertEqual((r['integrity'],r['trust'],r['revocation'],r['overall']),('valid','lab-root-only','revoked-lab','revoked-reference'))
 def test_no_trusted_timestamp_or_pades_or_icp(self):
  for s in ['self','tampered','expired','issued','revoked']:
   r=report(s);self.assertEqual((r['timestamp'],r['pades'],r['icp']),('absent','not-demonstrated','not-icp-brasil'))
 def test_invalid_requests(self):
  for j in [{'sample':'../x'},{'sample':'self','path':'x.pdf'},{'sample':'self','cert':'x'},{'sample':1},{}]:
   self.assertNotEqual(call(j).returncode,0)
 def test_inventory_preserved(self):
  hashes=json.loads((WORKER.parent/'validation-inventory.json').read_text())
  for n,h in hashes.items():self.assertEqual(hashlib.sha256((DIR/n).read_bytes()).hexdigest(),h)
  for s in ['visual','self','tampered','expired','issued','revoked']:self.assertEqual(report(s)['sourceSha256'],hashes[s+'.pdf'])
  for n,h in hashes.items():self.assertEqual(hashlib.sha256((DIR/n).read_bytes()).hexdigest(),h)
 def test_der_fail_closed(self):
  m=runpy.run_path(str(WORKER))
  for b in [b'',b'\x30\x80',b'\x30\x82\x00\x80',b'\x30\x05x',b'\x1f\x00']:
   with self.assertRaises(ValueError):m['tlv'](b)
if __name__=='__main__':unittest.main()
