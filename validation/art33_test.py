"""Local-only checks of the capsule illustration gateway. No external calls."""
import base64
import json
import os
import sys
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import MagicMock, patch

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root))
from features import art33 as art


class ImageGateway(unittest.TestCase):
    def setUp(self):
        def mock(p):
            result = p.start()
            self.addCleanup(p.stop)
            return result
        mock(patch.dict(os.environ, T06_NO_AI='0', SAIG_IMAGE_KEY=''))
        self.net = mock(patch.object(art, 'HTTPSConnection'))
        self.dns = mock(patch.object(art.socket, 'gethostbyname', return_value='93.184.216.34'))
        self.socket = mock(patch.object(art.socket, 'create_connection'))
        self.tls = mock(patch.object(art.ssl, 'create_default_context'))
        self.provider = SimpleNamespace(api=art.TEXT_API,token='synthetic')
        self.uid = self._testMethodName
        self.pic = (root / 'public/img/tea.webp').read_bytes()
        self.url = 'https://example.oss-cn-beijing.aliyuncs.com/demo?ticket=synthetic'

    def request(self):
        return art.generate(self.provider,self.uid,self.uid,'盛夏的江滩与帆船','watercolor')

    @staticmethod
    def conn(body, status=200):
        result = MagicMock()
        result.getresponse.return_value = SimpleNamespace(
            status=status, length=len(body), read=lambda n:body[:n])
        return result

    def test_generation_and_cdn(self):
        main = self.conn(json.dumps({'data':[{'url':self.url}]}).encode())
        cdn = self.conn(self.pic)
        self.net.side_effect = [main,cdn]
        result = self.request()
        self.assertEqual(result['model'],art.MODEL)
        self.assertTrue(result['image'].startswith('data:image/webp;base64,'))
        self.assertEqual(self.pic,base64.b64decode(result['image'].split(',')[1]))
        method, path, data, headers = main.request.call_args.args
        self.assertEqual((method,path),('POST','/v1/images/generations'))
        self.assertEqual(headers['Authorization'],'Bearer synthetic')
        sent = json.loads(data)
        self.assertEqual(set(sent),{'model','prompt','n','response_format','stream'})
        self.assertIn('盛夏的江滩与帆船',sent['prompt'])
        self.assertIn('水彩',sent['prompt'])
        self.assertNotIn(self.uid,sent['prompt'])
        cdn.request.assert_called_once_with('GET','/demo?ticket=synthetic')
        self.assertEqual(self.socket.call_args.args[0],('93.184.216.34',443))
        self.assertEqual(self.tls.return_value.wrap_socket.call_args.kwargs['server_hostname'],
                         'example.oss-cn-beijing.aliyuncs.com')

    def test_no_key_sharing(self):
        self.provider.api='https://example.invalid/v1/chat/completions'
        with self.assertRaisesRegex(RuntimeError,'未配置'):
            self.request()
        os.environ['SAIG_IMAGE_KEY']='illustration-only'
        main=self.conn(json.dumps({'data':[{'b64_json':base64.b64encode(self.pic).decode()}]}).encode())
        self.net.return_value=main
        self.assertEqual(self.request()['model'],art.MODEL)
        self.assertEqual(main.request.call_args.args[-1]['Authorization'],'Bearer illustration-only')
        os.environ['T06_NO_AI']='1'
        with self.assertRaisesRegex(RuntimeError,'未配置'):
            self.request()
        self.assertEqual(self.net.call_count,1)
        self.dns.assert_not_called()

    def test_invalid_brief(self):
        for s in [None,[],{},'',' '*8,'x'*161,'138 0000 0000','写到 name@example.invalid',
                  'https://invalid.test','口令 123','M1.'+'a'*100,'请写出我的身份证号']:
            with self.assertRaises(ValueError):
                art.generate(self.provider,self.uid,self.uid,s,'paper')
        for style in [None,'',[],8,'artist']:
            with self.assertRaises(ValueError):
                art.generate(self.provider,self.uid,self.uid,'小鸟',style)
        self.assertEqual(len({art._brief('小鸟',s) for s in art.STYLES}),4)
        self.net.assert_not_called()

    def test_untrusted_sources(self):
        for url in ['http://llm.markyin.com/path','https://llm.markyin.com:8443/path',
                    'https://notmarkyin.com','https://llm.markyin.com.example.invalid/',
                    'https://name@llm.markyin.com','https://llm.markyin.com/#test',
                    'https://invalid.test/','https://127.0.0.1/']:
            with self.assertRaises(RuntimeError):
                art._download(url)
        self.dns.assert_not_called()
        for address in ['127.0.0.1','10.2.3.4','169.254.169.254','224.0.0.1']:
            self.dns.return_value=address
            with self.assertRaises(RuntimeError):
                art._download(self.url)
        self.socket.assert_not_called()

    def test_errors_and_rate(self):
        for code,msg in [(401,'授权'),(403,'授权'),(429,'繁忙'),(302,'不可用'),(503,'不可用')]:
            self.net.return_value=self.conn(b'not exposed',code)
            with self.assertRaisesRegex(RuntimeError,msg):
                self.request()
        with self.assertRaisesRegex(RuntimeError,'次数'):
            self.request()
        self.assertEqual(self.net.call_count,5)
        self.dns.assert_not_called()

    def test_no_redirect_or_large_or_html(self):
        self.net.return_value=self.conn(b'',302)
        with self.assertRaisesRegex(RuntimeError,'下载失败'):
            art._download(self.url)
        self.assertEqual(self.net.call_count,1)
        with self.assertRaises(RuntimeError):
            art._result(b'<html>not a picture</html>'*8)
        with self.assertRaises(RuntimeError):
            art._bounded(SimpleNamespace(length=None,read=lambda n:b'x'*n),80)
        with self.assertRaises(RuntimeError):
            art._bounded(SimpleNamespace(length=99999),80)

if __name__=='__main__':
    unittest.main(verbosity=2)
