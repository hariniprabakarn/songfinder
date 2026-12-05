import unittest
from backend.main import normalize

class NormalizationTests(unittest.TestCase):
    def test_unknown(self):
        self.assertEqual(normalize({}), {'status':'unknown'})
    def test_match(self):
        result = normalize({'track':{'title':'Example','subtitle':'Artist','images':{'coverart':'https://example.com/art'},'sections':[{'metadata':[{'title':'Album','text':'Album A'}]}]}})
        self.assertEqual(result['status'],'matched')
        self.assertEqual(result['album'],'Album A')
        self.assertEqual(result['title'],'Example')
        self.assertTrue(result['spotify_url'].endswith('Example%20Artist'))
