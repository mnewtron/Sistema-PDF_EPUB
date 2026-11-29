import base64,hashlib,io,json,subprocess,sys,unittest
from pathlib import Path
from pypdf import PdfReader
ROOT=Path(__file__).resolve().parents[1]
WORKER=ROOT/'src/main/security-lab/forms.py'
DIR=ROOT/'resources/fixtures/forms'
def job(**kw):return dict(sample='normal',mode='fill',name='Ação fictícia',quantity='3',price='12,35',checked=True,radio='B',choice='Consulta',extra=True,extraText='Revisão')|kw
def call(j):return subprocess.run([sys.executable,'-I','-B',str(WORKER)],input=json.dumps(j),capture_output=True,text=True,timeout=30)
def result(j):
 r=call(j);assert r.returncode==0,r.stdout
 return json.loads(r.stdout)
def pdf(j):return PdfReader(io.BytesIO(base64.b64decode(result(j)['pdf'])),strict=True)
class Forms(unittest.TestCase):
 def test_identify_and_block(self):
  for s in ('normal','active','xfa'):
   self.assertEqual(result(job(sample=s,mode='inspect')),{'diagnosis':s})
   if s!='normal':self.assertNotEqual(call(job(sample=s)).returncode,0)
 def test_values_and_types(self):
  r=pdf(job());f=r.get_fields()
  self.assertEqual({k:str(v['/V']) for k,v in f.items()},{'nome':'Ação fictícia','quantidade':'3','preco':'12.35','total':'37.05','confirmado':'/Yes','modalidade':'/B','categoria':'Consulta','adicional':'Revisão'})
  self.assertTrue(f['nome']['/Ff']&2);self.assertTrue(f['total']['/Ff']&1);self.assertEqual(f['categoria']['/FT'],'/Ch')
 def test_creation_optional(self):
  self.assertNotIn('adicional',pdf(job(extra=False,extraText='')).get_fields())
  self.assertEqual(pdf(job()).get_fields()['adicional']['/FT'],'/Tx')
 def test_checkbox_radio_appearances(self):
  for checked,radio in [(True,'B'),(False,'A')]:
   r=pdf(job(checked=checked,radio=radio))
   widgets=[a.get_object() for a in r.pages[0].annotations]
   self.assertEqual([str(a['/AS']) for a in widgets if '/AS' in a],['/Yes' if checked else '/Off','/A' if radio=='A' else '/Off','/B' if radio=='B' else '/Off'])
   self.assertTrue(all('/AP' in a for a in widgets))
 def test_integer_cents(self):
  for q,p,t in [('3','0.10','0.30'),('999','9999.99','9989990.01'),('2','1,5','3.00'),('1','0','0.00')]:
   self.assertEqual(result(job(quantity=q,price=p))['total'],t)
 def test_print_snapshot(self):
  r=pdf(job(mode='print'));self.assertFalse(r.get_fields());self.assertFalse(r.pages[0].annotations)
  self.assertNotIn('/AcroForm',r.trailer['/Root'])
  x=r.pages[0]['/Resources']['/XObject'];self.assertEqual(len([k for k in x if k.startswith('/MRWidget')]),9)
  self.assertIn('37.05',r.pages[0].extract_text())
 def test_bad_requests(self):
  for j in (job(name=''),job(quantity='0'),job(quantity='1000'),job(price='1e2'),job(price='1.001'),job(price='-1'),job(radio='C'),job(choice='x'),job(extra=False),job(path='x.pdf'),job(name='\nA')):
   self.assertNotEqual(call(j).returncode,0)
 def test_originals_preserved(self):
  before={p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in DIR.glob('*.pdf')}
  pdf(job());pdf(job(mode='print'));result(job(sample='xfa',mode='inspect'))
  self.assertEqual(before,{p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in DIR.glob('*.pdf')})
if __name__=='__main__':unittest.main()
