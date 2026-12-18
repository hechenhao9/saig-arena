#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""L1 冒烟脚本：走真实 HTTP（不是 mock），一条命令看服务是否合格。

用法：  python scripts/smoke.py
        python scripts/smoke.py http://127.0.0.1:8099
退出码：0 全绿；1 有失败（逐条打印失败原因）。
"""
import json
import sys
import urllib.error
import urllib.parse
import urllib.request
import uuid

BASE = (sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8099").rstrip("/")
FAILS = []
OK = 0


def req(method, path, body=None, headers=None, raw=None):
    url = BASE + path
    data = None
    h = {"Accept": "application/json"}
    if raw is not None:
        data = raw if isinstance(raw, bytes) else raw.encode("utf-8")
        h["Content-Type"] = "application/json"
    elif body is not None:
        data = json.dumps(body, ensure_ascii=False).encode("utf-8")
        h["Content-Type"] = "application/json"
    if headers:
        h.update(headers)
    r = urllib.request.Request(url, data=data, method=method, headers=h)
    try:
        with urllib.request.urlopen(r, timeout=15) as resp:
            text = resp.read().decode("utf-8", "replace")
            try:
                return resp.status, json.loads(text)
            except Exception:
                return resp.status, text
    except urllib.error.HTTPError as e:
        text = e.read().decode("utf-8", "replace")
        try:
            return e.code, json.loads(text)
        except Exception:
            return e.code, text


def check(name, cond, detail=""):
    global OK
    if cond:
        OK += 1
        print(f"  PASS  {name}")
    else:
        FAILS.append(name)
        print(f"  FAIL  {name}  {detail}")


def main():
    print(f"冒烟目标：{BASE}")
    tag = "smoke-" + uuid.uuid4().hex[:6]

    st, body = req("GET", "/api/health")
    check("1 /api/health 200 且 ok=true", st == 200 and isinstance(body, dict) and body.get("ok") is True, f"{st} {body}")

    st, rec = req("POST", "/api/records", {"kind": tag, "owner": "smoke", "data": {"text": "冒烟测试", "n": 1}})
    rid = rec.get("id") if isinstance(rec, dict) else None
    check("2 POST /api/records 201 返回 id", st == 201 and bool(rid), f"{st} {rec}")

    key = "k-" + uuid.uuid4().hex[:10]
    st1, a = req("POST", "/api/records", {"kind": tag, "data": {"n": 2}}, {"Idempotency-Key": key})
    st2, b = req("POST", "/api/records", {"kind": tag, "data": {"n": 2}}, {"Idempotency-Key": key})
    check("3 幂等键两次提交只建一条", st1 == 201 and st2 == 200 and a.get("id") == b.get("id") and b.get("duplicate") is True,
          f"{st1}/{st2} {a} {b}")

    st, lst = req("GET", "/api/records?kind=" + urllib.parse.quote(tag) + "&page=1&limit=50")
    ids = [x.get("id") for x in (lst.get("items") if isinstance(lst, dict) else [])]
    check("4 GET /api/records 分页列表含刚建的记录", st == 200 and rid in ids and "total" in (lst or {}), f"{st} {lst}")

    st, one = req("GET", f"/api/records/{rid}")
    check("5 GET /api/records/<id> 200", st == 200 and isinstance(one, dict) and one.get("id") == rid, f"{st} {one}")

    st, upd = req("PUT", f"/api/records/{rid}", {"data": {"text": "已改", "n": 9}})
    check("6 PUT /api/records/<id> 更新成功", st == 200 and isinstance(upd, dict) and upd.get("data", {}).get("n") == 9, f"{st} {upd}")

    st, csv_text = req("GET", "/api/export.csv?kind=" + urllib.parse.quote(tag))
    check("7 GET /api/export.csv 含表头与记录", st == 200 and isinstance(csv_text, str) and "id,kind,owner" in csv_text and rid in csv_text, f"{st}")

    if isinstance(csv_text, str) and "id,kind,owner" in csv_text:
        import csv as _csv
        import io as _io
        rows = list(_csv.DictReader(_io.StringIO(csv_text.lstrip("\ufeff"))))
        payload = [{"id": r["id"], "kind": r["kind"], "owner": r["owner"], "data": r["data"]} for r in rows]
        st, imp = req("POST", "/api/import", {"records": payload})
        check("8 导出 CSV 再导回（往返）成功", st == 200 and isinstance(imp, dict) and imp.get("ok") is True and imp.get("skipped") == 0,
              f"{st} {imp}")
    else:
        check("8 导出 CSV 再导回（往返）成功", False, "无 CSV")

    st, sm = req("GET", "/api/stats/summary")
    check("9 /api/stats/summary 有 calls>0、records>=1",
          st == 200 and isinstance(sm, dict) and sm.get("calls", 0) > 0 and sm.get("records", 0) >= 1, f"{st} {sm}")

    st, ev = req("POST", "/api/events", {"action": "smoke.ping", "sid": tag, "count": 1})
    check("10 POST /api/events 201", st == 201 and isinstance(ev, dict) and ev.get("ok") is True, f"{st} {ev}")

    st, err = req("POST", "/api/records", raw="{not json")
    check("11 坏 JSON → 400 且错误体有 code", st == 400 and isinstance(err, dict) and err.get("error", {}).get("code") == "BAD_JSON", f"{st} {err}")

    st, err = req("GET", "/api/records/nope-" + tag)
    check("12 不存在 → 404 且错误体有 code", st == 404 and isinstance(err, dict) and err.get("error", {}).get("code") == "NOT_FOUND", f"{st} {err}")

    st, err = req("POST", "/api/records", {"kind": tag, "data": {"text": "x" * 5000}})
    check("13 超长字段 → 422 且错误体有 field", st == 422 and isinstance(err, dict) and err.get("error", {}).get("field") == "data", f"{st} {err}")

    st, dec = req("DELETE", f"/api/records/{rid}")
    st2, again = req("GET", f"/api/records/{rid}")
    check("14 DELETE 后再 GET → 404", st == 200 and st2 == 404, f"{st}/{st2}")

    print(f"\n结果：{OK} 通过，{len(FAILS)} 失败")
    if FAILS:
        print("失败项：" + "；".join(FAILS))
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
