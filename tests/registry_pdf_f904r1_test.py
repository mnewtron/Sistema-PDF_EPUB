"""Simulated registry: verify association ownership and isolated scopes."""
import sys, unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts/installer'))
import registro_pdf as r
import gerenciar_instalacao as g
class Handle:
    def __init__(self,k):self.k=k
    def __enter__(self):return self.k
    def __exit__(self,*a):pass
class Registry:
    REG_SZ=1;KEY_READ=1;KEY_SET_VALUE=2;KEY_WOW64_64KEY=256
    def __init__(self):self.data={}
    def OpenKey(self,h,k,*a):
        if (h,k) not in self.data:raise FileNotFoundError(k)
        return Handle((h,k))
    def CreateKeyEx(self,h,k,*a):
        parts=k.split('\\')
        for i in range(1,len(parts)+1):self.data.setdefault((h,'\\'.join(parts[:i])),{})
        return Handle((h,k))
    def SetValueEx(self,k,n,_reserved,t,v):self.data[k][n]=(v,t)
    def QueryValueEx(self,k,n):
        if n not in self.data[k]:raise FileNotFoundError(n)
        return self.data[k][n]
    def DeleteValue(self,k,n):
        if n not in self.data[k]:raise FileNotFoundError(n)
        del self.data[k][n]
    def QueryInfoKey(self,k):return (sum(h==k[0] and p.startswith(k[1]+'\\') for h,p in self.data),len(self.data[k]),0)
    def DeleteKeyEx(self,h,k,*a):del self.data[h,k]
class Tests(unittest.TestCase):
    def setUp(self):self.reg=Registry();self.root=Path('Program Files/MarcialReader');self.rows=r.registration(self.root,'todos')
    def test_command(self):
        cmd=[v for k,n,v in self.rows if k.endswith('shell\\open\\command')][0]
        self.assertEqual(cmd,f'"{self.root/"MarcialReader.exe"}" --mr-open-pdf "%1"')
    def test_no_userchoice(self):
        self.assertFalse(any('UserChoice' in k or k.endswith('Classes\\.pdf') for k,n,v in self.rows))
    def test_register_verify(self):
        r.register(self.reg,'HKLM',self.rows);r.check(self.reg,'HKLM',self.rows,True)
    def test_idempotent(self):
        r.register(self.reg,'HKLM',self.rows);r.register(self.reg,'HKLM',self.rows)
    def test_scope(self):
        user=r.registration(self.root,'usuario');self.assertNotEqual(user,self.rows)
        r.register(self.reg,'HKCU',user);r.register(self.reg,'HKLM',self.rows);r.unregister(self.reg,'HKLM',self.rows);r.check(self.reg,'HKCU',user,True)
    def test_foreign_value(self):
        k,n,v=self.rows[0]
        with self.reg.CreateKeyEx('HKLM',k) as h:self.reg.SetValueEx(h,n,0,1,'Outro')
        with self.assertRaises(RuntimeError):r.register(self.reg,'HKLM',self.rows)
        self.assertEqual(r.read_value(self.reg,'HKLM',k,n),('Outro',1))
    def test_shared_keys_preserved(self):
        k=r'Software\Classes\.pdf\OpenWithProgids'
        with self.reg.CreateKeyEx('HKLM',k) as h:self.reg.SetValueEx(h,'Outro.PDF',0,1,'')
        r.register(self.reg,'HKLM',self.rows);r.unregister(self.reg,'HKLM',self.rows)
        self.assertEqual(r.read_value(self.reg,'HKLM',k,'Outro.PDF'),('',1))
        self.assertTrue(all(r.read_value(self.reg,'HKLM',k,n) is None for k,n,v in self.rows))
    def test_missing_required(self):
        with self.assertRaises(RuntimeError):r.check(self.reg,'HKLM',self.rows,True)
if __name__=='__main__':unittest.main()
