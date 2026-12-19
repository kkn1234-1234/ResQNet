import unittest, tempfile, server
from concurrent.futures import ThreadPoolExecutor

class Tests(unittest.TestCase):
    def setUp(self):
        d=tempfile.TemporaryDirectory()
        self.addCleanup(d.cleanup)
        server.DB=d.name+'/test.db'
        self.id=server.transact()[1]['cases'][0]['id']
        self.assign=dict(version=0,action='assign',id=self.id,team=0)
    def test_race(self):
        with ThreadPoolExecutor(2) as pool:
            codes=[r[0] for r in pool.map(server.transact,[self.assign]*2)]
        self.assertEqual(sorted(codes),[200,409])
    def test_wrong_service(self):
        with self.assertRaises(ValueError):server.transact(dict(self.assign,team=2))
    def test_busy_release(self):
        server.transact(self.assign)
        _,s=server.transact(dict(version=1,action='report',note='Demo',area=0,kind=0,level=0))
        other=dict(self.assign,version=2,id=s['cases'][0]['id'])
        with self.assertRaises(ValueError):server.transact(other)
        server.transact(dict(version=2,action='close',id=self.id))
        self.assertEqual(server.transact(dict(other,version=3))[0],200)
    def test_invalid_report(self):
        with self.assertRaises(ValueError):server.transact(dict(version=0,action='report',note=' ',area=0,kind=0,level=0))
    def test_reset(self):
        server.transact(self.assign)
        server.transact(dict(action='reset',version=1))
        s=server.transact()[1]
        self.assertEqual((s['version'],s['log'],len(s['cases'])),(2,[],4))
