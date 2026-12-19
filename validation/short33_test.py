"""Exercise optional NFC shortening with a local fake model, no real letters."""
from pathlib import Path
import json
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from features.app33 import action


class ShortCopy(unittest.TestCase):
    def setUp(self):
        self.calls = []
        self.data = dict(mode="shorten", fragment="想和你一起回到江边去看日落。", consent=True)
        self.result = "想一起去江边看日落。"

    def ai(self, rules, payload):
        self.calls.append((rules, json.loads(payload)))
        return self.result

    def test_only_approved_excerpt(self):
        self.assertEqual(action(self, "coach", self.data), {"text": self.result})
        self.assertEqual(len(self.calls), 1)
        self.assertEqual(self.calls[0][1], {"片段": self.data["fragment"]})
        self.assertIn("压缩", self.calls[0][0])

    def test_no_calls_for_invalid_inputs(self):
        for fields in (dict(consent=False), dict(consent=1), dict(full="other"),
                       dict(fragment=""), dict(fragment="长"*361), dict(fragment="M2.abc.xyz"),
                       dict(fragment="验证码123456"), dict(fragment="密钥"),
                       dict(fragment="https://example.invalid"), dict(mode="invalid")):
            with self.subTest(fields=fields), self.assertRaises(ValueError):
                action(self, "coach", {**self.data, **fields})
        self.assertFalse(self.calls)

    def test_no_unsafe_or_longer_suggestions(self):
        for self.result in ["", self.data["fragment"], "江边"*30, "<img>", "M2.abc", "验证码111"]:
            with self.assertRaises(RuntimeError):
                action(self, "coach", self.data)
        # Fewer code points can require more bytes. The local editor checks the
        # exact final, framed size as well.
        self.result = "江边"
        with self.assertRaises(RuntimeError):
            action(self, "coach", {**self.data, "fragment": "ABCDE"})


if __name__ == "__main__":
    unittest.main(verbosity=2)
