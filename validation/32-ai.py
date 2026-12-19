"""Test the guest answer contract with synthetic inputs, in-memory SQLite and no network."""
import sys, json, sqlite3
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from features import app32 as hotel

class Guest:
    admin=False
    def __init__(self):
        self.db=sqlite3.connect(':memory:')
        self.db.row_factory=sqlite3.Row
        hotel.init(self.db)
        self.before_reply=None
        self.calls=0
    def ai(self,system,user):
        assert len(user)<6000
        self.calls+=1
        self.payload=json.loads(user)
        if self.before_reply:self.before_reply()
        return self.raw
    def ask(self,q,lang='zh',key='breakfast',answer='请在 10:00 前到一楼餐厅。',evidence=None,**kw):
        if evidence is None:evidence=hotel._source(hotel._book(self.db)[key],lang)
        self.raw=json.dumps(dict(topics=[key],answer=answer,evidence=[evidence],desk=False,next='desk'),ensure_ascii=False)
        return hotel._ask(self,dict(q=q,**kw),lang)

g=Guest()
g.db.execute("UPDATE p32_guide SET en='Old sample.' WHERE id='bags'")
g.db.execute("UPDATE p32_guide SET en='Published by reception.',updated=6 WHERE id='wifi'")
hotel.init(g.db)
assert 'same day only' in hotel._book(g.db)['bags']['en']
assert hotel._book(g.db)['wifi']['en']=='Published by reception.'
assert g.db.execute("SELECT version FROM p32_guide WHERE id='bags'").fetchone()[0]==2
hotel.init(g.db)
assert g.db.execute("SELECT version FROM p32_guide WHERE id='bags'").fetchone()[0]==2
a=g.ask('几点之前有早餐？')
assert a['sample'] and a['verified'] and a['answer']!=a['articles']['breakfast']['zh']
a=g.ask('Can I wash a shirt?',lang='en',key='laundry',answer='Take your shirt to reception and check the cost and collection time.',evidence='drop off shirts and other clothes at reception')
assert a['verified'] and 'collection time' in a['answer']
a=g.ask('那收费多少？',key='laundry',answer='送洗前请先向大堂前台确认费用。',previous='laundry',context=['laundry','incorrect','private','bags'])
assert a['verified'] and g.payload['recent_topics']==['laundry','bags']
a=g.ask('什么年代建的？',key='history',answer='建于 1901 年至 1910 年。')
assert not a['sample'] and a['verified'] and a['articles']['history']['refs']
for bad in ['免费早餐','早餐延长到 11:00。','早餐后请去健身房。','请点击 https://example.com','请出示证件 <button>','早餐可打 1234567。']:
    b=g.ask('早饭',answer=bad)
    assert not b['answer'] and not b['verified'] and b['desk'],b
assert g.ask('早饭',evidence='我伪造的一段话')['reason']=='evidence'
g.raw='{"topics":["unknown_source"]}'
assert hotel._ask(g,dict(q='未收录'),'zh')['reason']=='invalid'
g.raw='{"topics": [],"answer":"请去餐厅"}'
assert hotel._ask(g,dict(q='有泳池吗？'),'zh')['reason']=='unknown'
g.raw='server malfunction'
assert not hotel._ask(g,dict(q='手册'),'zh')['verified']
before=g.calls
for q in ['13800000000','护照号 A01020304','name@example.invalid']:
    try:g.ask(q)
    except ValueError:pass
    else:assert False
assert g.calls==before
assert g.ask('早餐几点可以吃？',answer='早上七点到十点供应早餐。')['verified']
assert g.ask('早餐几点可以吃？',answer='07:00 至 10:00 供应早餐。')['verified']
assert not g.ask('早餐几点可以吃？',answer='早餐到十一点。')['verified']
assert not g.ask('早餐几点可以吃？',answer='早餐到 10:30。')['verified']
assert not g.ask('早餐几点可以吃？',answer='早餐到晚上十点。')['verified']
assert not g.ask('我的房费包含早餐吗？',answer='当然，房费已包含早餐。')['verified']
assert g.ask('我的房费包含早餐吗？',answer='请查看预订确认单，确定房费是否包含早餐。')['verified']
assert not g.ask('Is it included?',lang='en',answer='Breakfast is included.')['verified']
assert not g.ask('可以寄存到明天吗？',key='bags',answer='可以在大堂前台隔夜寄存。')['verified']
refused=g.ask('Can I check my suitcase?',lang='en',key='bags',answer='We can store it for the day after checkout.')
assert refused['via']=='guide' and not refused['verified'] and not refused['answer'] and 'same day only' in refused['guide_answer']
assert not g.ask('是否有停车位？',key='parking',answer='有现成的车位。')['verified']
assert not g.ask('请替我问问停车费',key='parking',answer='我会联系前台。')['verified']
retry=g.calls
def repair():
    if g.calls==retry+2:
        g.raw=json.dumps(dict(topics=['breakfast'],answer='您可以到一楼餐厅用餐，早餐供应至 10:00。',evidence=['一楼餐厅每天 7:00 至 10:00 供应早餐。']))
g.before_reply=repair
b=g.ask('我早上八点半下楼，还能在哪里吃早饭？',answer='早餐供应到 8:30。')
assert b['verified'] and '10:00' in b['answer'] and g.calls==retry+2
g.before_reply=None
g.before_reply=lambda:g.db.execute("UPDATE p32_guide SET zh='早餐供应时间 07:00–09:00。',en='Breakfast at 07:00–09:00.',updated=123,version=2 WHERE id='breakfast'")
b=g.ask('早饭什么时候？')
assert b['reason']=='changed' and not b['answer'] and '09:00' in b['articles']['breakfast']['zh']
g.before_reply=None
b=g.ask('早饭什么时候？',answer='早餐到 09:00。')
assert b['verified'] and not b['sample'] and '09:00' in g.payload['articles']['breakfast'][1]
assert not g.ask('早饭什么时候？',answer='早餐到 10:00。')['verified']
for n in range(30):
    g.db.execute('INSERT INTO p32_guide VALUES(?,?,?,?,?,?,1)',(f'x_{n}','资料'+str(n),'Local guide '+str(n),'本地'+str(n)+'资讯'*160,'Visit our desk. '*39,1000+n))
b=g.ask('Where is the local guide 1?',lang='en',key='x_1',answer='Please visit our desk.',evidence='Visit our desk.')
assert b['verified'] and 'x_1' in g.payload['articles']
print('Passed bilingual generation contract, source excerpts, context, privacy, unsupported outputs, concurrent edits and payload bounds.')

