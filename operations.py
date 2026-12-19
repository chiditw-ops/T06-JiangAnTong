"""Operations desk. Public requests and staff-only tools share an endpoint.

The caller controls commit/rollback. A request contains only the text explicitly
submitted by the user, never anything read from a report, chat or letter.
"""
import json
import re
import secrets
import time
import unicodedata

from engine import allow
from features.app32 import WEEK
from features import app30, app34

DAY = 86400000
TICKET_FIELDS = "id,area,message,reply,state,created,changed"
AREAS = ("31", "33")
LOG_ACTIONS = {
    "32": {"save": "保存住客手册", "reset": "恢复内置手册", "delete": "删除手册条目", "reply": "答复住客请求"},
    "34": {"auto": "自动排班", "add": "新增员工", "rename": "修改员工昵称", "remove": "删除员工", "assign": "绑定岗位",
           "invite": "生成邀请", "disconnect": "解绑岗位", "rate": "调整时薪",
           "availability": "调整可用时段", "approve": "核对工时",
           "swapInvite": "发起替班邀请", "swapWithdraw": "撤回替班邀请"},
}


def now():
    return time.time_ns() // 1_000_000


def init(db):
    db.execute("""CREATE TABLE IF NOT EXISTS service_tickets(
        id TEXT PRIMARY KEY, owner TEXT NOT NULL, area TEXT NOT NULL CHECK(area IN ('31','33')),
        message TEXT NOT NULL, reply TEXT NOT NULL DEFAULT '',
        state TEXT NOT NULL CHECK(state IN ('open','answered','cancelled')),
        created INTEGER NOT NULL, changed INTEGER NOT NULL)""")
    db.execute("CREATE INDEX IF NOT EXISTS desk_by_owner ON service_tickets(owner,area,changed DESC)")
    db.execute("CREATE INDEX IF NOT EXISTS desk_by_state ON service_tickets(state,area,changed DESC)")
    db.execute("CREATE INDEX IF NOT EXISTS desk_by_age ON service_tickets(changed) WHERE state!='open'")
    db.execute("""CREATE TABLE IF NOT EXISTS desk_audit(
        id INTEGER PRIMARY KEY AUTOINCREMENT, area TEXT NOT NULL, action TEXT NOT NULL,
        target TEXT NOT NULL, actor TEXT NOT NULL, created INTEGER NOT NULL)""")
    _expire(db)


def _expire(db):
    # Closed requests are visible to the submitter for 30 days or until cleared.
    threshold = now() - 30 * DAY
    where = " FROM service_tickets WHERE state!='open' AND changed<?"
    if db.execute("SELECT 1" + where + " LIMIT 1", (threshold,)).fetchone():
        db.execute("DELETE" + where, (threshold,))


def _audit(ctx, area, label, target):
    ctx.db.execute("INSERT INTO desk_audit(area,action,target,actor,created) VALUES (?,?,?,?,?)",
                   (area, label, str(target), ctx.user, now()))


def record(ctx, area, op, data, obj):
    """Called only after a feature action succeeds, within the same transaction."""
    label = LOG_ACTIONS.get(area, {}).get(op)
    if not label or not ctx.admin:
        return
    if area == "32":
        target = data["id"] if op == "reply" else obj["id"]
    elif op == "auto":
        target = "周班表"
    elif op in {"swapInvite", "swapWithdraw"}:
        target = "替班邀请 #" + str(obj["swapId"])
    elif op == "approve":
        target = "工时单 #" + str(data["id"])
    else:
        target = "岗位 #" + str(obj["newId"] if op == "add" else data["id"])
    _audit(ctx, area, label, target)


def _summary(db):
    # Keep all figures from one snapshot. Personal tables are only counted.
    row = db.execute("""SELECT
        (SELECT count(*) FROM p30_stores) AS stores,
        (SELECT count(*) FROM p30_stores WHERE active=1) AS active,
        (SELECT count(*) FROM p30_holds) AS blocked,
        (SELECT count(*) FROM p31_reports) AS reports,
        (SELECT count(*) FROM p33_letters) AS letters,
        (SELECT count(*) FROM service_tickets WHERE area='31' AND state='open') AS open31,
        (SELECT count(*) FROM service_tickets WHERE area='33' AND state='open') AS open33,
        (SELECT count(*) FROM p32_ticket WHERE state='open' AND changed>=?) AS hotelOpen,
        (SELECT count(*) FROM p34_people WHERE enabled=1) AS people,
        (SELECT count(uid) FROM p34_people WHERE enabled=1) AS linked,
        (SELECT count(start) FROM p34_active) AS working,
        (SELECT count(*) FROM p34_times WHERE approved IS NULL) AS pending""", (now() - WEEK,)).fetchone()
    result = dict(row)
    plan = app34.effective_plan(db)
    ready = app34.qualified(db)
    waiting = app34.pending_count(db)
    result.update(scheduled=sum(person > 0 for person in plan), slots=len(plan), updated=now(),
                  readySlots=sum(p in ready for p in plan), readyPeople=len(ready), swapPending=waiting)
    return result


def _window(data):
    limit, offset = data.get("limit", 30), data.get("offset", 0)
    if (type(limit) is not int or not 1 <= limit <= 100 or
            type(offset) is not int or not 0 <= offset <= 2147483647):
        raise ValueError("请核对分页参数。")
    return limit, offset


def _query(data):
    q = data.get("q", "")
    if not isinstance(q, str) or len(q) > 120:
        raise ValueError("查询字数上限为 120。")
    return q.strip()


def _text(value, label, minimum, maximum):
    if not isinstance(value, str) or not minimum <= len(value.strip()) <= maximum:
        raise ValueError(f"{label}请填写 {minimum} 至 {maximum} 字。")
    value = value.strip()
    if any(unicodedata.category(c).startswith("C") and c not in "\r\n\t" for c in value) or re.search(r"[<>]", value):
        raise ValueError(f"{label}含特殊字符，请修改。")
    normalized = unicodedata.normalize("NFKC", value)
    if re.search(r"(?i)M1\.[\w-]{12,}|sk-[\w-]{12,}|@|https?://|www\.|"
                 r"(?:密码|口令|验证码|密钥|password|token)\s*(?:是|为|[:=])\s*\S+|"
                 r"(?:\d[ \-()]*){8,}", normalized):
        raise ValueError("请移除密信、口令、联系方式、证件号码或链接，仅说明需要协助的问题。")
    return value


def _catalog(raw):
    return [{"name": p["name"], "cents": p["cents"]} for p in json.loads(raw)]


def _stores(db, data):
    limit, offset = _window(data)
    states = {"all": "1", "active": "s.active=1", "blocked": "h.sid IS NOT NULL",
              "inactive": "s.active=0 AND h.sid IS NULL"}
    state = data.get("state", "all")
    if not isinstance(state, str) or state not in states:
        raise ValueError("请选择店铺状态。")
    # Never fetch private draft details into the result or include them in search.
    fields = """s.sid id,s.rev,s.changed,s.active,h.reason,h.restore,
        CASE WHEN s.active=1 THEN s.name ELSE h.name END AS public_name,
        CASE WHEN s.active=1 THEN s.location ELSE h.location END AS public_location,
        CASE WHEN s.active=1 THEN s.category ELSE h.category END AS category,
        CASE WHEN s.active=1 THEN s.products ELSE h.products END AS products"""
    clause = " FROM p30_stores s LEFT JOIN p30_holds h USING(sid) WHERE " + states[state]
    args = []
    q = _query(data)
    if q:
        clause += """ AND (instr(lower(s.sid),lower(?))>0
              OR instr(lower(CASE WHEN s.active=1 THEN s.name ELSE h.name END),lower(?))>0
              OR instr(lower(CASE WHEN s.active=1 THEN s.location ELSE h.location END),lower(?))>0)"""
        args.extend([q] * 3)
    total = db.execute("SELECT COUNT(*)" + clause, args).fetchone()[0]
    order = " ORDER BY (s.active=1 OR h.sid IS NOT NULL) DESC,s.changed DESC,s.sid LIMIT ? OFFSET ?"
    rows = db.execute("SELECT " + fields + clause + order, [*args, limit, offset])
    stores = [dict(id=r["id"], rev=r["rev"], changed=r["changed"], active=bool(r["active"]),
                   blocked=r["reason"] is not None, reason=r["reason"] or "", restore=bool(r["restore"]),
                   name=r["public_name"] or "未公开店铺", where=r["public_location"] or "",
                   category=r["category"] or "", products=_catalog(r["products"] or "[]")) for r in rows]
    return {"stores": stores, "total": total}


def _moderate(ctx, data):
    db = ctx.db
    sid, rev, block = data.get("id"), data.get("rev"), data.get("blocked")
    if (not isinstance(sid, str) or not re.fullmatch(r"[\w-]{16}", sid, re.ASCII)
            or type(rev) is not int or not 1 <= rev <= 2147483647 or type(block) is not bool):
        raise ValueError("请重新选择待处理店铺。")
    row = db.execute("SELECT * FROM p30_stores WHERE sid=? AND rev=?", (sid, rev)).fetchone()
    if not row:
        raise ValueError("店铺资料已更新或删除，请刷新后核对。")
    if block:
        if not row["active"]:
            raise ValueError("该店铺已下架，不能重复操作。")
        reason = _text(data.get("reason"), "暂停原因", 2, 160)
        db.execute("""INSERT INTO p30_holds(sid,reason,restore,name,location,category,products)
                   VALUES (?,?,1,?,?,?,?)""", (sid, reason, row["name"], row["location"], row["category"],
                                               json.dumps(_catalog(row["products"]), ensure_ascii=False)))
        active = 0
        label = "暂停店铺发布"
    else:
        hold = db.execute("SELECT restore FROM p30_holds WHERE sid=?", (sid,)).fetchone()
        if not hold:
            raise ValueError("该店铺没有发布限制。")
        active = hold["restore"]
        if active:
            try:
                app30.validate_existing(row)
            except ValueError as exc:
                raise ValueError("恢复前需由摊主先修改并保存草稿。" + str(exc)) from None
        db.execute("DELETE FROM p30_holds WHERE sid=?", (sid,))
        label = "恢复店铺上架" if active else "解除发布限制，保留草稿"
    db.execute("UPDATE p30_stores SET active=?,rev=rev+1,changed=? WHERE sid=? AND rev=?", (active, now(), sid, rev))
    _audit(ctx, "30", label, sid)
    return {"ok": True}


def _ticket(db, ticket_id):
    row = db.execute("SELECT " + TICKET_FIELDS + " FROM service_tickets WHERE id=?", (ticket_id,)).fetchone()
    return {"ticket": dict(row)}


def _request(ctx, data):
    if set(data) != {"area", "message"} or data["area"] not in AREAS:
        raise ValueError("请仅提交服务类型和问题描述。")
    area, db = data["area"], ctx.db
    message = _text(data["message"], "问题描述", 2, 400)
    prior = db.execute("""SELECT id FROM service_tickets WHERE owner=? AND area=?
                        AND message=? AND state='open'""", (ctx.uid, area, message)).fetchone()
    if prior:
        return _ticket(db, prior["id"])
    if db.execute("SELECT COUNT(*) FROM service_tickets WHERE owner=? AND state='open'", (ctx.uid,)).fetchone()[0] >= 6:
        raise ValueError("待处理请求已达 6 条，请稍后再试或先撤回无需处理的请求。")
    if db.execute("SELECT COUNT(*) FROM service_tickets WHERE owner=? AND area=?", (ctx.uid, area)).fetchone()[0] >= 100:
        raise ValueError("服务记录已满，请先清除已结束的请求。")
    if not allow(("desk", ctx.ip), 60, 600):
        raise ValueError("提交过于频繁，请稍后重试。")
    ticket_id, created = secrets.token_hex(8).upper(), now()
    db.execute("""INSERT INTO service_tickets(id,owner,area,message,state,created,changed)
                  VALUES(?,?,?,?,'open',?,?)""", (ticket_id, ctx.uid, area, message, created, created))
    return _ticket(db, ticket_id)


def _change_ticket(ctx, op, data):
    ticket_id = data.get("id")
    if not isinstance(ticket_id, str) or not re.fullmatch("[A-F0-9]{16}", ticket_id):
        raise ValueError("无效的服务单号。")
    db = ctx.db
    if op == "reply":
        text = _text(data.get("reply"), "答复", 1, 500)
        result = db.execute("""UPDATE service_tickets SET state='answered',reply=?,changed=?
                            WHERE id=? AND state='open'""", (text, now(), ticket_id))
    elif op == "cancel":
        result = db.execute("""UPDATE service_tickets SET state='cancelled',changed=?
                            WHERE id=? AND owner=? AND state='open'""", (now(), ticket_id, ctx.uid))
    else:
        result = db.execute("DELETE FROM service_tickets WHERE id=? AND owner=? AND state!='open'", (ticket_id, ctx.uid))
    if result.rowcount != 1:
        raise ValueError("请求不存在或状态已变化，请刷新后核对。")
    if op == "clear":
        return {"deleted": True}
    result = _ticket(db, ticket_id)
    if op == "reply":
        _audit(ctx, result["ticket"]["area"], "答复服务请求", ticket_id)
    return result


def _tickets(db, data):
    limit, offset = _window(data)
    area, state = data.get("area", "all"), data.get("state", "all")
    if area not in (*AREAS, "all") or state not in ("all", "answered", "cancelled", "open"):
        raise ValueError("请核对服务类型和处理状态。")
    clause, args = " FROM service_tickets WHERE 1", []
    if area != "all":
        clause += " AND area=?"
        args.append(area)
    if state != "all":
        clause += " AND state=?"
        args.append(state)
    q = _query(data)
    if q:
        clause += " AND (instr(lower(id),lower(?)) OR instr(lower(message),lower(?)) OR instr(lower(reply),lower(?)))"
        args.extend([q] * 3)
    total = db.execute("SELECT COUNT(*)" + clause, args).fetchone()[0]
    order = " ORDER BY state='open' DESC,changed DESC,id LIMIT ? OFFSET ?"
    rows = db.execute("SELECT " + TICKET_FIELDS + clause + order, [*args, limit, offset])
    return {"tickets": [dict(row) for row in rows], "total": total}


def action(ctx, op, data):
    if op not in ("request", "mine", "cancel", "clear") and not ctx.admin:
        raise PermissionError("请使用管理员账号进入运营后台。")
    db = ctx.db
    # Run opportunistic maintenance before opening a read snapshot. Readers
    # polling at the same time need not race to upgrade a shared transaction.
    if op in ("request", "mine", "tickets", "clear"):
        _expire(db)
    if not db.in_transaction:
        write = op in ("request", "cancel", "clear", "reply", "moderate")
        db.execute("BEGIN IMMEDIATE" if write else "BEGIN")
    if op == "request":
        return _request(ctx, data)
    if op == "mine":
        if data.get("area") not in AREAS:
            raise ValueError("请选择服务类型。")
        rows = db.execute("SELECT " + TICKET_FIELDS + """ FROM service_tickets WHERE owner=? AND area=?
                          ORDER BY state='open' DESC, changed DESC,id LIMIT 100""", (ctx.uid, data["area"]))
        return {"tickets": [dict(row) for row in rows]}
    if op in ("cancel", "clear", "reply"):
        return _change_ticket(ctx, op, data)
    if op == "summary":
        return _summary(db)
    if op == "stores":
        return _stores(db, data)
    if op == "moderate":
        return _moderate(ctx, data)
    if op == "tickets":
        return _tickets(db, data)
    if op == "audit":
        total = db.execute("SELECT COUNT(*) FROM desk_audit").fetchone()[0]
        rows = db.execute("SELECT * FROM desk_audit ORDER BY id DESC LIMIT ? OFFSET ?", _window(data))
        return {"logs": [dict(row) for row in rows], "total": total}
    raise ValueError("无此操作。")
