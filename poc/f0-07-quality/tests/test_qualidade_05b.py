import unittest
import qualidade_05b as q

class Tests(unittest.TestCase):
    def test_tree(self):
        rows=[dict(pid=1,ppid=0),dict(pid=2,ppid=1),dict(pid=3,ppid=2),dict(pid=4,ppid=0)]
        self.assertEqual([r['pid'] for r in q.process_tree(rows,1)],[1,2,3])
    def test_missing(self):
        with self.assertRaises(RuntimeError): q.process_tree([],1)
    def test_aggregate(self):
        self.assertEqual(q.aggregate([dict(ws=1048576,private=2097152)]*2),dict(processos=2,soma_working_set_mib=2.0,soma_private_bytes_mib=4.0))
    def test_incomplete(self):
        with self.assertRaises(RuntimeError): q.aggregate([dict(ws=None,private=0)])
    def test_audit_clean(self):
        self.assertEqual(q.audit_result('{"metadata":{"vulnerabilities":{"total":0}},"vulnerabilities":{}}',0)['status'],'sem_achados_reportados')
    def test_audit_findings(self):
        self.assertEqual(q.audit_result('{"metadata":{"vulnerabilities":{"total":1}},"vulnerabilities":{"x":{}}}',1)['status'],'achados')
    def test_audit_error(self):
        for raw in ('bad','{"error":{}}','{}','[]'):
            self.assertEqual(q.audit_result(raw,1)['status'],'inconclusivo')
    def test_audit_inconsistent(self):
        self.assertEqual(q.audit_result('{"metadata":{"vulnerabilities":{"total":0}},"vulnerabilities":{}}',1)['status'],'inconclusivo')
    def test_licenses(self):
        self.assertEqual(q.license_names(['dist/LICENSE','NOTICE.txt','code.py']),['NOTICE.txt','dist/LICENSE'])
