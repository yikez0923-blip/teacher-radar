import hashlib
import json
import unittest
from unittest.mock import patch
from scripts.pages_health import matches, verify


class PagesHealth(unittest.TestCase):
    def setUp(self):
        self.version = hashlib.sha256(b'JS' + b'CSS').hexdigest()[:14]
        self.status = {'lastSuccess':'2026-12-29T12:20+08:00','runId':'123'}
        base = 'app-' + self.version
        self.data = {
            'version.json':json.dumps(dict(self.status, version=self.version)).encode(),
            '':f'<link href="./{base}.css"><script src="./{base}.js"></script>'.encode(),
            base+'.js':b'JS', base+'.css':b'CSS',
        }

    def test_check_metadata_and_assets(self):
        with patch('scripts.pages_health.read_public',side_effect=self.data.__getitem__):
            self.assertTrue(matches(status=self.status,expected_version=self.version))
            self.assertFalse(matches(status=dict(self.status,runId='124')))
            self.assertFalse(matches(expected_version='0'*14))
            self.data['app-'+self.version+'.js']=b'old'
            self.assertFalse(matches(status=self.status))
            self.data['']=b'<html>cached</html>'
            self.assertFalse(matches(status=self.status))
            self.data['version.json']=b'invalid'
            self.assertFalse(matches(status=self.status))

    @patch('scripts.pages_health.read_public',side_effect=TimeoutError)
    def test_unreachable_is_not_success(self, read):
        with self.assertRaises(RuntimeError):
            verify(self.version,attempts=1)

    @patch('scripts.pages_health.time.sleep')
    @patch('scripts.pages_health.matches',side_effect=[False,True])
    def test_retry_propagation(self, lookup, sleep):
        verify(self.version,attempts=2)
        self.assertEqual(lookup.call_count,2)
        sleep.assert_called_once()
