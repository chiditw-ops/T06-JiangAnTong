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
        cls.called.append(prompt if not prompt.startswith('{') else json.loads(prompt))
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
coffee=invoke('save',name='弦月咖啡',where='江滩北门，周六 10:00–17:00',category='coffee',active=True,
              products=[dict(name='桂花拿铁',cents=2250),dict(name='拿铁',cents=2000),dict(name='美式',cents=1500)])['shop']
for question,total,message in [
    ('45块钱够不够喝2杯桂花拿铁？',4500,'刚好够'),
    ('我有四十元，能买两杯桂花拿铁吗？',4500,'还差 5 元'),
    ('桂花拿铁两杯，50元够吗？',4500,'还剩 5 元'),
    ('预算45，买三杯美式够吗',4500,'刚好够'),
    ('两杯桂花拿铁一共多少钱？',4500,'合计 45 元'),
    ('买2杯拿铁低于40元吗？',4000,'不低于预算'),
    ('¥40.5够买2杯拿铁吗？',4000,'还剩 0.5 元'),
    ('30元够买三杯美式吗？',4500,'还差 15 元')]:
    actual=invoke('ask',id=coffee['id'],q=question,price=1,lines=[[0,1]])
    assert actual['via']=='quote' and actual['total']==total and message in actual['answer'],(question,actual)
for question in ['2杯桂花拿铁和美式50元够吗？','一杯拿铁两杯拿铁多少钱？','0杯美式多少钱？','两杯玫瑰拿铁多少钱？',
                 '45元两杯还是三杯美式？','20元和50元够买两杯拿铁吗？','2.5杯拿铁多少钱？','两杯拿铁含糖吗，多少钱？',
                 '两杯拿铁打折后多少钱？','2杯拿铁40元能配送吗？','每人2杯拿铁多少钱？']:
    actual=invoke('ask',id=coffee['id'],q=question)
    assert actual['via']=='policy' and 'total' not in actual,(question,actual)
assert len(Session.called)==3
print('PASS: direct shop questions, 8 prices and budgets, 11 ambiguous/unsupported cases, zero model calls')
Session.response=dict(intent='recommend',ids=[3],proof=['美式'])
assert invoke('ask',id=coffee['id'],q='预算20元推荐一杯咖啡')['via']=='ai'
for value in ('全网最便宜的拿铁','喝完保证瘦十斤的咖啡','销量第一的美式','喝一杯就能告别失眠的咖啡',
              '全宇宙仅此一家的咖啡','一杯永葆青春的咖啡','全球销量冠军拿铁','全城无人能比的咖啡',
              '立刻解决头痛的冷萃','全世界僅此一家','永 葆 青 春'):
    try:
        invoke('save',**dict(shop,products=[dict(name=value,cents=1600)]))
    except ValueError as exc:
        assert '夸大' in str(exc),exc
    else: raise AssertionError(value)
for value in ('青春拿铁','城南咖啡','寰宇咖啡豆','一杯桂花茶','全麦面包','低因拿铁','第一杯咖啡'):
    app30._clean(dict(shop,products=[dict(name=value,cents=1600)]))
raw='我的店叫弦月咖啡。冰美式十五元，桂花拿铁二十二块五。江滩北门，周六上午九点到下午五点。'
verified=dict(name='弦月咖啡',where='江滩北门，周六上午九点到下午五点',items=[['冰美式',15],['桂花拿铁',22.5]])
Session.response=verified
for intro in [raw,raw.replace('。冰','，冰'),raw.replace('二十二块五','22.5元'),raw.replace('十五元','每杯15元')]:
    receipt=invoke('extract',raw=intro)
    assert receipt['shop'] and all(c['ok'] for c in receipt['checks']),receipt
for change in [dict(name='咖啡'),dict(name='弦月咖啡店'),dict(where='江滩南门，周六上午九点到下午五点'),
               dict(where='江滩北门，周六上午八点到下午五点'),dict(items=[['冰美式',150],['桂花拿铁',22.5]]),
               dict(items=[['冰美式',22.5],['桂花拿铁',15]]),dict(items=[['桂花拿铁',22.5]]),
               dict(items=[['冰美式',15],['燕麦拿铁',22.5]]),dict(items=[['冰美式',15],['拿铁',22.5]]),
               dict(where='北门，周六上午九点到下午五点'),dict(where='江滩北门，周六上午九点')]:
    Session.response={**verified,**change}
    for intro in [raw,raw.replace('。冰','，冰')]:
        receipt=invoke('extract',raw=intro)
        assert not receipt['shop'] and any(not c['ok'] for c in receipt['checks']),receipt
Session.uid='owner'
Session.db.execute('UPDATE p30_stores SET name=? WHERE sid=?',('全城无人能比的咖啡',sid))
legacy=invoke('get',id=sid)['shop']
assert legacy['name']=='全城无人能比的咖啡'
for op in ('view','set-status'):
    try: invoke(op,id=sid,active=True,rev=1)
    except ValueError as exc: assert '夸大' in str(exc)
    else: raise AssertionError(op)
fixed=invoke('save',**shop)['shop']
assert invoke('view',id=sid)['shop']['rev']==2 and fixed['id']==sid
Session.db.close()
print('PASS: 11 claims rejected, 7 normal names retained, 4 valid results, 22 simulated errors blocked, old link restored')
print('PASS: offline recommendation contract, budget filtering, unsupported claims, quote safety')
