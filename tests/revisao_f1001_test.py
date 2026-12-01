import copy,json,sys,unittest
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'scripts'))
import revisao_f1001 as r
class ReviewTest(unittest.TestCase):
    def setUp(self):
        self.matrix=(ROOT/r.MATRIX).read_bytes()
        self.backlog=json.loads((ROOT/r.BACKLOG).read_bytes())
    def check(self):
        return r.review(self.matrix,json.dumps(self.backlog).encode())
    def reject(self):
        with self.assertRaises(ValueError):self.check()
    def test_valid(self):
        v=self.check();self.assertEqual(v['requirements'],72); self.assertEqual(v['newRequirementsApproved'],0)
    def test_duplicate(self):
        self.backlog['requisitos'][1]=copy.deepcopy(self.backlog['requisitos'][0]); self.reject()
    def test_missing(self):
        self.backlog['requisitos'].pop();self.reject()
    def test_criteria_changed(self):
        self.backlog['requisitos'][0]['aceitacao']='outro';self.reject()
    def test_promotion(self):
        self.backlog['requisitos'][1]['situacao_f10']='APROVADO';self.reject()
    def test_release_block(self):
        self.backlog['releaseDecision']='OPEN';self.reject()
    def test_action_missing(self):
        self.backlog['requisitos'][1]['acao_f10']='';self.reject()
    def test_stage_wrong(self):
        self.backlog['requisitos'][1]['etapa_f10']='F10-06';self.reject()
    def test_source_wrong(self):
        self.matrix+=b' ';self.reject()
    def test_windows_newlines(self):
        self.matrix=r.normalize(self.matrix).replace(b'\n',b'\r\n');self.assertTrue(self.check()['approved'])
    def test_priority_changed(self):
        self.backlog['requisitos'][1]['prioridade']='C';self.reject()
    def test_class_changed(self):
        self.backlog['requisitos'][1]['classe']='REGRESSAO';self.reject()
if __name__=='__main__':unittest.main()
