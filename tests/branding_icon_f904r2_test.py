import sys,struct,unittest
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'scripts/installer'))
from icone_executavel import parse_ico,group_data,free_ids
RAW=(ROOT/'resources/branding/marcialreader.ico').read_bytes()
class Tests(unittest.TestCase):
    def test_multires(self):
        imgs=parse_ico(RAW)
        self.assertEqual(len(imgs),7)
        self.assertEqual({head[0] or 256 for head,_ in imgs},{16,24,32,48,64,128,256})
    def test_group(self):
        imgs=parse_ico(RAW);ids=free_ids({30000,30001},len(imgs))
        out=group_data(imgs,ids)
        self.assertEqual(struct.unpack_from('<HHH',out),(0,1,7))
        self.assertEqual(len(out),6+14*7)
        self.assertEqual(struct.unpack_from('<H',out,18)[0],30002)
    def test_invalid(self):
        for b in [b'',RAW[:8],b'\x01'+RAW[1:],RAW[:-1]]:
            with self.assertRaises(ValueError):parse_ico(b)
    def test_overlap(self):
        b=bytearray(RAW)
        b[6+16:6+32]=b[6:22]
        with self.assertRaises(ValueError):parse_ico(b)
    def test_bad_ids(self):
        imgs=parse_ico(RAW)
        with self.assertRaises(ValueError):group_data(imgs,[1]*7)
    def test_no_collision(self):
        self.assertEqual(free_ids({30000,30002},3),[30001,30003,30004])
if __name__=='__main__':unittest.main()
