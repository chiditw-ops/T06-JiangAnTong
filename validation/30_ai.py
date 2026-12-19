"""Offline contract tests. Responses here deliberately simulate untrusted model outputs."""
import json
import sqlite3
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'features'))
import app30


class Session:
    db = sqlite3.connect(':memory:')
    db.row_factory = sqlite3.Row
    uid = user = 'owner'
    called = []

    @classmethod
    def ai(cls, system, prompt):
        cls.called.append(json.loads(prompt))
        return json.dumps(cls.response)


def invoke(op, **kw):
    return app30.action(Session, op, kw)


app30.init(Session.db)
shop = invoke('save', name='小榆茶铺', where='江滩北门，周六下午三点到八点', category='tea',
              products=[dict(name=name, cents=price) for name, price in [
                  ('茉莉绿茶', 1200), ('珍珠奶茶', 2300), ('蜜桃乌龙', 1600), ('桂花米酿', 1950)]], active=True)['shop']
sid = shop['id']
Session.uid = 'guest'
Session.response = dict(intent='recommend', ids=[3, 1], proof=['蜜桃', '茉莉'])
reply = invoke('ask', id=sid, q='预算20元想买茶饮，哪款适合？')
assert reply['via'] == 'ai' and '蜜桃乌龙 16 元' in reply['answer'] and '还剩 4 元' in reply['answer'], reply
assert [row[0] for row in Session.called[-1]['products']] == [1, 3, 4]
assert invoke('ask', id=sid, q='低于十二块的茶饮有哪些？')['via'] == 'policy'
assert invoke('ask', id=sid, q='蜜桃乌龙库存还剩几杯？')['via'] == 'policy'
assert len(Session.called) == 1
Session.response = dict(intent='recommend', ids=[2], proof=['假价格'])
assert '珍珠奶茶' not in invoke('ask', id=sid, q='二十块以内想喝点茶')['answer']
Session.response = dict(intent='recommend', ids=[1], proof=['无糖、不含咖啡因'], answer='库存只剩五杯')
reply = invoke('ask', id=sid, q='第一次来，推荐喝点啥？')
assert all(word not in reply['answer'] for word in ['无糖', '咖啡因', '只剩五杯'])
quote = invoke('quote', id=sid, rev=1, lines=[[2, 2], [3, 1]], budget=6000, prices=[0, 0, 0, 0])
assert quote['total'] == 5150 and '还剩 8.5 元' in quote['answer'], quote
for rev, lines in [(99, [[1, 1]]), (1, [[-1, 1]]), (1, [[0, False]]), (1, [[0, -3]])]:
    try:
        invoke('quote', id=sid, rev=rev, lines=lines)
    except ValueError:
        continue
    raise AssertionError((rev, lines))
assert len(Session.called) == 3
Session.db.close()
print('PASS: offline recommendation contract, budget filtering, unsupported claims, quote safety')
