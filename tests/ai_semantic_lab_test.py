"""Real ONNX integration tests; use private F8-02 Python, no network."""
import importlib.util, pathlib, sys, tempfile, unittest
ROOT=pathlib.Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location('semantic_worker',ROOT/'src/main/ai-lab/semantic_worker.py')
worker=importlib.util.module_from_spec(spec);spec.loader.exec_module(worker)
MODEL=pathlib.Path(sys.executable).parent.parent.parent/'model'
if '--model' in sys.argv:
    i=sys.argv.index('--model');MODEL=pathlib.Path(sys.argv[i+1]);del sys.argv[i:i+2]
def query(q,scope=('pdf-demo','epub-demo')):
    return worker.infer(MODEL,{'version':1,'query':q,'scope':list(scope)})
def selected(r):
    a=sorted(enumerate(r['scores']),key=lambda x:-x[1])
    return a[0][0] if a[0][1]>=.835 and (len(a)==1 or a[0][1]-a[1][1]>=.01) else None
class TestSemantic(unittest.TestCase):
    def test_model_hashes(self):worker.verify_model(MODEL)
    def test_photosynthesis_paraphrase(self):
        r=query('Como organismos vegetais convertem energia solar em nutrientes?')
        self.assertEqual(r['dimension'],384);self.assertEqual(selected(r),0)
    def test_evaporation_paraphrase(self):self.assertEqual(selected(query('passagem do líquido para estado gasoso')),1)
    def test_spaced_review_paraphrase(self):self.assertEqual(selected(query('memorizar em dias diferentes')),2)
    def test_mind_map_paraphrase(self):self.assertEqual(selected(query('diagrama de ideias conectadas')),3)
    def test_insufficient_evidence(self):
        self.assertIsNone(selected(query('receita de bolo de chocolate')))
        self.assertIsNone(selected(query('unicórnio')))
    def test_scope_and_english(self):
        self.assertEqual(selected(query('What turns liquid into gas?',('pdf-demo',))),1)
        r=query('Como organismos vegetais convertem energia solar em nutrientes?',('epub-demo',));self.assertEqual(len(r['scores']),2);self.assertIsNone(selected(r))
    def test_invalid_request_and_model(self):
        for job in [None,{'version':1,'query':'a','scope':['unknown']},{'version':1,'query':'x'*241,'scope':['pdf-demo']},{'version':1,'query':'a','scope':['pdf-demo'],'path':'x'}]:
            with self.assertRaises(ValueError):worker.validate(job)
        with tempfile.TemporaryDirectory() as d:
            with self.assertRaises(ValueError):worker.verify_model(pathlib.Path(d))
if __name__=='__main__':unittest.main()
