"""Offline operations checks. Run with python validation/operations_test.py."""
import sqlite3
import sys
import tempfile
import threading
import unittest
from concurrent.futures import ThreadPoolExecutor
from contextlib import closing
from pathlib import Path
from types import SimpleNamespace

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import operations
from features import app30, app31, app32, app33, app34

SHOP = dict(name="清泉茶舍", where="江滩入口，周六十点到三点", category="tea",
            products=[dict(name="茉莉花茶", cents=1200)], active=True)


class Desk(unittest.TestCase):
    def setUp(self):
        db = self.db = sqlite3.connect(":memory:")
        db.row_factory = sqlite3.Row
        db.execute("PRAGMA foreign_keys=ON")
        self.addCleanup(db.close)
        with db:
            for module in (app30, app31, app32, app33, app34, operations):
                module.init(db)
        self.admin = SimpleNamespace(db=db, uid="manager-id", user="admin", admin=True, ip="local")
        self.owner = SimpleNamespace(db=db, uid="merchant-id", user="merchant", admin=False, ip="local")
        self.visitor = SimpleNamespace(db=db, uid="visitor-id", user="", admin=False, ip="local")

    def call(self, ctx, op, **data):
        with self.db:
            return operations.action(ctx, op, data)

    def feature(self, module, ctx, op, **data):
        with self.db:
            result = module.action(ctx, op, data)
            operations.record(ctx, module.__name__[-2:], op, data, result)
            return result

    def test_access_and_privacy(self):
        for op in ("summary", "stores", "moderate", "tickets", "reply", "audit"):
            for user in (self.visitor, self.owner):
                with self.assertRaises(PermissionError):
                    self.call(user, op, admin=True)
        with self.db as db:
            db.execute("INSERT INTO p31_reports VALUES('report','merchant-id',1,1,'private-report')")
            db.execute("INSERT INTO p31_chats VALUES('chat','merchant-id','draft',1,1,'private-chat')")
            db.execute("INSERT INTO p33_letters VALUES('letter','merchant-id','private-content',1)")
        result = self.call(self.admin, "summary")
        self.assertEqual((result["reports"], result["letters"], result["people"], result["slots"]), (1, 1, 20, 28))
        self.assertTrue(all(type(v) is int for v in result.values()))
        self.assertEqual(self.call(self.admin, "tickets")["total"], 0)
        for invalid in (dict(area="31", message="测试", body="正文"), dict(area="32", message="换房"),
                        dict(area="33", message="M1." + "x"*88), dict(area="33", message="口令：不想公开"),
                        dict(area="31", message="联系 138 0000 0000"), dict(area="31", message="超" * 401)):
            with self.assertRaises(ValueError):
                self.call(self.visitor, "request", **invalid)
        for data in (dict(limit=True), dict(limit=101), dict(offset=-1), dict(state="x"), dict(q=0)):
            with self.assertRaises(ValueError):
                self.call(self.admin, "tickets", **data)

    def test_requests(self):
        question = dict(area="31", message="怎样调整试点周期？")
        first = self.call(self.visitor, "request", **question)["ticket"]
        self.assertEqual(first, self.call(self.visitor, "request", **question)["ticket"])
        second = self.call(self.visitor, "request", area="33", message="如何使用 NFC 写卡？")["ticket"]
        self.assertEqual(self.call(self.visitor, "mine", area="31")["tickets"], [first])
        self.assertEqual(self.call(self.owner, "mine", area="31", owner="visitor-id")["tickets"], [])
        self.assertEqual(self.call(self.admin, "tickets", q="nfc", area="33")["tickets"], [second])
        self.assertEqual(self.call(self.admin, "tickets", limit=1)["total"], 2)
        self.assertEqual(len(self.call(self.admin, "tickets", limit=1, offset=1)["tickets"]), 1)
        self.assertEqual(self.call(self.admin, "summary")["open31"], 1)
        self.assertNotIn("owner", first)
        with self.assertRaises(ValueError):
            self.call(self.owner, "cancel", id=first["id"])
        with self.assertRaises(ValueError):
            self.call(self.visitor, "clear", id=first["id"])
        reply = self.call(self.admin, "reply", id=first["id"], reply="在试点设置中调整。")["ticket"]
        self.assertEqual(reply["state"], "answered")
        self.assertEqual(self.call(self.visitor, "mine", area="31")["tickets"], [reply])
        self.assertEqual(self.call(self.admin, "summary")["open31"], 0)
        self.assertEqual(self.call(self.admin, "tickets", q="设置", area="31", state="answered")["tickets"], [reply])
        self.assertEqual(self.call(self.visitor, "cancel", id=second["id"])["ticket"]["state"], "cancelled")
        for item in (first, second):
            with self.assertRaises(ValueError):
                self.call(self.admin, "reply", id=item["id"], reply="已经处理")
            with self.assertRaises(ValueError):
                self.call(self.owner, "clear", id=item["id"])
        self.assertEqual(self.call(self.visitor, "clear", id=second["id"]), {"deleted": True})
        log = self.call(self.admin, "audit")
        self.assertEqual(log["total"], 1)
        self.assertNotIn(reply["reply"], str(log))
        self.assertNotIn(first["message"], str(log))
        with self.db as db:
            db.execute("UPDATE service_tickets SET changed=1")
        self.assertEqual(self.call(self.admin, "tickets")["total"], 0)
        self.assertEqual(self.call(self.visitor, "mine", area="31")["tickets"], [])

    def test_legacy_review_before_restore(self):
        shop = self.feature(app30, self.owner, "save", **SHOP)["shop"]
        sid = shop["id"]
        self.call(self.admin, "moderate", id=sid, rev=1, blocked=True, reason="核对宣传用语")
        with self.db:
            self.db.execute("UPDATE p30_stores SET name=? WHERE sid=?", ("全城无人能比的咖啡",sid))
        with self.assertRaises(ValueError):
            self.call(self.admin, "moderate", id=sid, rev=2, blocked=False)
        self.assertEqual(self.call(self.admin, "summary")["blocked"],1)
        with self.assertRaises(PermissionError):
            self.feature(app30, self.visitor, "view", id=sid)

    def test_search_legacy_report(self):
        import portal, json
        doc = self.feature(app31, self.owner, "save", answers=app31.SAMPLES[0],issue="门店盘点不准")
        rid = doc["id"]
        body = json.loads(self.db.execute("SELECT body FROM p31_reports WHERE id=?", (rid,)).fetchone()[0])
        body["issue"] = "排班冲突，上线后每月可多挣五千"
        with self.db:
            self.db.execute("UPDATE p31_reports SET body=? WHERE id=?", (json.dumps(body),rid))
        self.assertFalse(portal.lookup(self.owner, "多挣五千")['personal'])
        self.assertTrue(portal.lookup(self.owner, "我的报告")['personal'])
        self.assertFalse(portal.lookup(self.visitor, "我的报告")['personal'])

    def test_swap_summary_and_audit(self):
        first = self.call(self.admin, "summary")
        self.assertEqual((first["scheduled"],first["readySlots"],first["swapPending"]), (28,0,0))
        with self.db as db:
            db.execute("UPDATE p34_people SET uid=? WHERE id=8",(self.owner.uid,))
            db.execute("INSERT INTO p34_training(uid,stage,passed) VALUES(?,3,?)",(self.owner.uid,app34.now()))
        state = self.feature(app34, self.admin, "state")
        before = self.call(self.admin,"summary")
        self.assertEqual(before["readyPeople"],1)
        invite = self.feature(app34,self.admin,"swapInvite",slot=3,target=8,version=state["version"],shiftAt=state["shiftAt"][3])
        self.assertEqual(self.call(self.admin,"summary")["swapPending"],1)
        self.feature(app34,self.admin,"swapWithdraw",id=invite["swapId"],version=invite["version"])
        self.assertEqual(self.call(self.admin,"summary")["swapPending"],0)
        rows=self.db.execute("SELECT target FROM desk_audit ORDER BY id").fetchall()
        self.assertEqual([r[0] for r in rows],["替班邀请 #"+str(invite["swapId"])]*2)
        state=self.feature(app34,self.admin,"state")
        invite=self.feature(app34,self.admin,"swapInvite",slot=3,target=8,version=state["version"],shiftAt=state["shiftAt"][3])
        self.feature(app34,self.owner,"swapAccept",id=invite["swapId"],version=invite["version"])
        after=self.call(self.admin,"summary")
        self.assertEqual(after["swapPending"],0)
        self.assertEqual(after["readySlots"],before["readySlots"]+1)

    def test_market(self):
        store = self.feature(app30, self.owner, "save", **SHOP)["shop"]
        sid = store["id"]
        self.assertEqual(self.call(self.admin, "stores", q="江滩", state="active")["total"], 1)
        self.assertNotIn("photo", str(self.call(self.admin, "stores")))
        with self.assertRaises(ValueError):
            self.call(self.admin, "moderate", id=sid, rev=1, blocked=True, reason="")
        self.call(self.admin, "moderate", id=sid, rev=1, blocked=True, reason="请确认商品规格")
        self.assertEqual(self.call(self.admin, "summary")["blocked"], 1)
        self.assertTrue(self.feature(app30, self.owner, "list")["stores"][0]["blocked"])
        self.assertEqual(self.feature(app30, self.owner, "get", id=sid)["shop"]["reason"], "请确认商品规格")
        for op in ("view", "quote", "ask"):
            with self.assertRaises(PermissionError):
                self.feature(app30, self.visitor, op, id=sid, q="喝什么茶好？")
        for op in ("save", "set-status"):
            with self.assertRaises(PermissionError):
                self.feature(app30, self.owner, op, id=sid, rev=2, **SHOP)
        with self.assertRaises(ValueError):
            self.call(self.admin, "moderate", id=sid, rev=1, blocked=False)
        self.call(self.admin, "moderate", id=sid, rev=2, blocked=False)
        self.assertTrue(self.feature(app30, self.visitor, "view", id=sid)["shop"]["active"])
        self.call(self.admin, "moderate", id=sid, rev=3, blocked=True, reason="请更新出摊地点")
        draft = dict(SHOP, name="未公开草稿", active=False, products=[dict(name="新茶", cents=900)])
        self.feature(app30, self.owner, "save", id=sid, rev=4, **draft)
        held = self.call(self.admin, "stores", state="blocked")["stores"][0]
        self.assertFalse(held["restore"])
        self.assertEqual(held["name"], SHOP["name"])
        self.assertNotIn("新茶", str(held))
        self.assertEqual(self.call(self.admin, "stores", q="未公开草稿")["total"], 0)
        self.call(self.admin, "moderate", id=sid, rev=5, blocked=False)
        self.assertEqual(self.call(self.admin, "summary")["active"], 0)
        self.assertNotIn("未公开草稿", str(self.call(self.admin, "stores")))
        with self.assertRaises(ValueError):
            self.call(self.admin, "moderate", id=sid, rev=6, blocked=True, reason="仅草稿")
        self.feature(app30, self.owner, "set-status", id=sid, rev=6, active=True)
        self.call(self.admin, "moderate", id=sid, rev=7, blocked=True, reason="资料已过期")
        self.feature(app30, self.owner, "delete", id=sid, rev=8)
        self.assertEqual(self.call(self.admin, "summary")["blocked"], 0)
        self.assertEqual(self.call(self.admin, "audit")["total"], 5)

    def test_staff_work(self):
        request = self.feature(app32, self.visitor, "request", topic="breakfast")
        self.assertEqual(self.call(self.admin, "summary")["hotelOpen"], 1)
        self.feature(app32, self.admin, "reply", id=request["id"], reply="请到一楼前台咨询。")
        self.assertEqual(self.call(self.admin, "summary")["hotelOpen"], 0)
        self.feature(app32, self.admin, "reset", id="breakfast", version=1)
        data = self.feature(app34, self.admin, "invite", id=1, version=1)
        self.feature(app34, self.owner, "claim", token=data["invitation"])
        self.assertEqual(self.call(self.admin, "summary")["linked"], 1)
        logs = self.call(self.admin, "audit")
        self.assertEqual(logs["total"], 3)
        self.assertNotIn(data["invitation"], str(logs))
        self.assertNotIn("一楼前台", str(logs))
        self.assertEqual(logs["logs"][0]["target"], "岗位 #1")

    def test_simultaneous_reply_and_cancellation(self):
        ticket = self.call(self.visitor, "request", area="33", message="怎么导出信件？")["ticket"]
        barrier = threading.Barrier(2)
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "desk.db"
            with closing(sqlite3.connect(path)) as db:
                self.db.backup(db)
                db.execute("PRAGMA journal_mode=WAL")

            def submit(source, op, payload):
                with closing(sqlite3.connect(path)) as db:
                    db.row_factory = sqlite3.Row
                    ctx = SimpleNamespace(**{**vars(source), "db": db})
                    barrier.wait(timeout=5)
                    try:
                        with db:
                            return operations.action(ctx, op, payload)["ticket"]["state"]
                    except ValueError:
                        return "stale"

            with ThreadPoolExecutor(max_workers=2) as pool:
                tasks = [pool.submit(submit, self.admin, "reply", dict(id=ticket["id"], reply="请点击下载。")),
                         pool.submit(submit, self.visitor, "cancel", dict(id=ticket["id"]))]
                results = [task.result() for task in tasks]
            self.assertEqual(results.count("stale"), 1)
            with closing(sqlite3.connect(path)) as db:
                state = db.execute("SELECT state FROM service_tickets").fetchone()[0]
                self.assertIn(state, results)
                self.assertEqual(db.execute("SELECT COUNT(*) FROM desk_audit").fetchone()[0], int(state == "answered"))

    def test_staff_identity_and_audit(self):
        created = self.feature(app34, self.admin, "add", alias="海盐", rate=3100, version=1)
        pid = created["newId"]
        invited = self.feature(app34, self.admin, "invite", id=pid, version=created["version"])
        claimed = self.feature(app34, self.owner, "claim", token=invited["invitation"])
        renamed = self.feature(app34, self.admin, "rename", id=pid, version=claimed["version"], alias="远风")
        self.assertEqual(renamed["plan"], claimed["plan"])
        self.assertTrue(renamed["people"][-1]["linked"])
        self.assertEqual(self.call(self.admin, "summary")["people"], 21)
        with self.assertRaises(ValueError):
            self.feature(app34, self.admin, "remove", id=pid, version=renamed["version"])
        self.assertEqual(self.call(self.admin, "summary")["linked"], 1)
        self.feature(app34, self.admin, "remove", id=pid, version=renamed["version"], confirmLinked=True)
        self.assertEqual(self.call(self.admin, "summary")["linked"], 0)
        self.assertEqual(self.call(self.admin, "summary")["people"], 20)
        logs = self.call(self.admin, "audit")
        self.assertEqual(logs["total"], 4)
        self.assertTrue(all(log["target"] == f"岗位 #{pid}" for log in logs["logs"]))
        self.assertEqual([log["action"] for log in logs["logs"]], ["删除员工", "修改员工昵称", "生成邀请", "新增员工"])
        for secret in ("海盐", "远风", invited["invitation"], self.owner.uid):
            self.assertNotIn(secret, str(logs))


if __name__ == "__main__":
    unittest.main(verbosity=2)
