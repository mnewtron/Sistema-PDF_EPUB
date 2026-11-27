import tempfile
import unittest
from pathlib import Path
import memoria_mr016 as m

class Tests(unittest.TestCase):
    def setUp(self):
        self.rows = [dict(pid=1,ppid=0,path='electron.exe',created='a',ws=1048576,private=2097152), dict(pid=2,ppid=1,ws=1048576,private=1048576),dict(pid=3,ppid=0,ws=999,private=999)]
    def test_plan(self):
        self.assertEqual(len(m.plan()),12)
        self.assertEqual(len(set(m.plan())),12)
        self.assertEqual(m.plan()[0],'vazio')
        self.assertEqual(m.plan()[-1],'repouso_final')
    def test_tree(self):
        self.assertEqual(m.check_session(self.rows,1,'a','electron.exe'),dict(processos=2,soma_working_set_mib=2.0,soma_private_bytes_mib=3.0))
    def test_wrong_creation(self):
        with self.assertRaises(RuntimeError): m.check_session(self.rows,1,'b','electron.exe')
    def test_wrong_path(self):
        with self.assertRaises(RuntimeError): m.check_session(self.rows,1,'a','outro.exe')
    def test_missing(self):
        with self.assertRaises(RuntimeError): m.check_session(self.rows,9,'a','electron.exe')
    def test_measure(self):
        r=m.measure(1,'a','electron.exe',snapshot=lambda:self.rows,sleep=lambda _:None)
        self.assertEqual(len(r['amostras']),3)
        self.assertEqual(r['medianas']['processos'],2)
    def test_summary(self):
        rows=[dict(zip(m.KEYS,[4,v,v])) for v in (5,1,3)]
        self.assertEqual(m.summarize(rows)['soma_private_bytes_mib'],3)
        with self.assertRaises(ValueError):m.summarize(rows[:2])
    def test_fingerprint(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d);(p/'dist').mkdir(); f=p/'dist/index.html';f.write_text('a')
            before=m.fingerprint(p);self.assertEqual(before,m.fingerprint(p));f.write_text('b');self.assertNotEqual(before,m.fingerprint(p))
    def test_write_report(self):
        import json
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)/'report.json';m.write_report(p,{'completo':False});self.assertFalse(json.loads(p.read_text())['completo']);m.write_report(p,{'completo':True});self.assertTrue(json.loads(p.read_text())['completo'])
