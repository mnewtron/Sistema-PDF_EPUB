import sys,tempfile,unittest,sqlite3,os
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"scripts"))
import recuperar_dados as r
def make(p,value):
    db=sqlite3.connect(p)
    for t,cols in r.SCHEMA.items():
        db.execute("CREATE TABLE "+t+" ("+",".join(c+" TEXT" for c in cols)+")")
    db.execute("PRAGMA user_version=4")
    db.execute("INSERT INTO preferences VALUES (?,?)",("sample",value))
    db.commit();db.close()
class RecoveryTest(unittest.TestCase):
    def test_roundtrip(self):
        with tempfile.TemporaryDirectory() as d:
            a,b=Path(d)/"live.sqlite",Path(d)/"saved.sqlite";make(a,"old");make(b,"new");prior=r.digest(a)
            with self.assertRaises(ValueError):r.restore(b,a,False)
            self.assertEqual(r.digest(a),prior)
            out=r.restore(b,a,True);self.assertEqual(r.digest(a),r.digest(b));self.assertEqual(r.digest(Path(out["backup_anterior"])),prior)
    def test_corrupt_and_sidecars(self):
        with tempfile.TemporaryDirectory() as d:
            a,b=Path(d)/"live.sqlite",Path(d)/"saved.sqlite";make(a,"old");b.write_bytes(bytes(256));prior=r.digest(a)
            with self.assertRaises(sqlite3.Error):r.restore(b,a,True)
            self.assertEqual(r.digest(a),prior);b.unlink();make(b,"new");Path(str(a)+"-wal").touch()
            with self.assertRaises(ValueError):r.restore(b,a,True)
            self.assertEqual(r.digest(a),prior)
    def test_new_target(self):
        with tempfile.TemporaryDirectory() as d:
            a,b=Path(d)/"live.sqlite",Path(d)/"saved.sqlite";make(b,"new");out=r.restore(b,a,True);self.assertIsNone(out["backup_anterior"]);self.assertEqual(r.digest(a),r.digest(b))
if __name__=="__main__":unittest.main()
