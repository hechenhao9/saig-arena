#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""L1 本机服务骨架（Python 3.12 标准库 + SQLite，零 pip 依赖）

复制本文件为 <订单>/server.py，只改下面 CONFIG 的 app / version / port 三行。

接口（统一错误体 {"error":{"code","message","field"}}，状态码 400/404/409/413/422/429/500）：
  GET  /api/health                                  {"ok":true,"app","version","time"}
  GET  /api/records?kind=&owner=&q=&page=1&limit=50 分页（默认 50，最大 100）{"items","page","limit","total"}
  POST /api/records      {"kind","owner","data"}   + 可选 Idempotency-Key 头（幂等）→ 201
  GET  /api/records/<id>
  PUT  /api/records/<id> {"data":"owner"?} → 200
  DELETE /api/records/<id> → 200
  GET  /api/export.csv?kind=&type=records|events   带 BOM，可直接回导
  POST /api/import       {"records":[{kind,owner,data,id?}]}（≤10MB，按 id upsert）
  GET  /api/stats/summary  {"ok","calls","errors","success_rate","records","by_kind",...}
  GET  /api/events?limit=100    POST /api/events {"action","sid","count"}
其余路径 = 同目录静态文件（/ → index.html）
"""
from __future__ import annotations

import argparse
import csv
import io
import json
import os
import secrets
import socket
import sqlite3
import sys
import threading
import time
from collections import deque
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, unquote, urlparse

# ───────────────────────── 只改这三行 ─────────────────────────
CONFIG = {"app": "豚豚守门 · 主人授权和隐私边界", "version": "1.0.0", "port": 8041}
# ─────────────────────────────────────────────────────────────

BASE = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(BASE, "data")
DB_PATH = os.path.join(DATA_DIR, "app.db")
MAX_BODY = 1024 * 1024          # 1MB（普通接口）
MAX_IMPORT = 10 * 1024 * 1024   # 10MB（批量导入）
MAX_LIMIT = 100
MAX_FIELD = 4000                # 单个字符串字段上限（防超长）

LOCK = threading.RLock()
CONN: sqlite3.Connection | None = None
RATE = {"posts": deque()}


# ───────────────────────── 错误类型 ─────────────────────────
class ApiError(Exception):
    def __init__(self, status: int, code: str, message: str, field: str | None = None):
        super().__init__(message)
        self.status = status
        self.code = code
        self.message = message
        self.field = field


def now_iso() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


# ───────────────────────── 数据库 ─────────────────────────
MIGRATIONS: dict[int, list[str]] = {
    1: [
        """CREATE TABLE IF NOT EXISTS schema_version(
               version INTEGER PRIMARY KEY, applied_at TEXT NOT NULL)""",
        """CREATE TABLE IF NOT EXISTS records(
               id TEXT PRIMARY KEY,
               kind TEXT NOT NULL DEFAULT '',
               owner TEXT NOT NULL DEFAULT '',
               data TEXT NOT NULL DEFAULT '{}',
               created_at TEXT NOT NULL,
               updated_at TEXT NOT NULL,
               idem TEXT UNIQUE)""",
        "CREATE INDEX IF NOT EXISTS idx_records_kind ON records(kind, created_at)",
        "CREATE INDEX IF NOT EXISTS idx_records_owner ON records(owner)",
        """CREATE TABLE IF NOT EXISTS events(
               id INTEGER PRIMARY KEY AUTOINCREMENT,
               ts TEXT NOT NULL,
               action TEXT NOT NULL,
               sid TEXT NOT NULL DEFAULT '',
               count INTEGER NOT NULL DEFAULT 1)""",
        "CREATE INDEX IF NOT EXISTS idx_events_action ON events(action)",
        """CREATE TABLE IF NOT EXISTS stats(
               name TEXT PRIMARY KEY, value INTEGER NOT NULL DEFAULT 0)""",
    ],
}
SCHEMA_VERSION = max(MIGRATIONS)


def db() -> sqlite3.Connection:
    assert CONN is not None
    return CONN


def init_db(path: str) -> None:
    global CONN
    os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
    conn = sqlite3.connect(path, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL")
    conn.execute("PRAGMA synchronous=NORMAL")
    cur = conn.execute("SELECT name FROM sqlite_master WHERE type='table' AND name='schema_version'")
    have = cur.fetchone() is not None
    ver = conn.execute("SELECT COALESCE(MAX(version),0) FROM schema_version").fetchone()[0] if have else 0
    for v in sorted(MIGRATIONS):
        if v > ver:
            for stmt in MIGRATIONS[v]:
                conn.execute(stmt)
            conn.execute("INSERT INTO schema_version(version, applied_at) VALUES(?,?)", (v, now_iso()))
    conn.commit()
    CONN = conn


def bump(name: str, n: int = 1) -> None:
    with LOCK:
        db().execute(
            "INSERT INTO stats(name, value) VALUES(?, ?) "
            "ON CONFLICT(name) DO UPDATE SET value = value + excluded.value",
            (name, n),
        )
        db().commit()


def counters() -> dict:
    with LOCK:
        return {r["name"]: r["value"] for r in db().execute("SELECT name, value FROM stats")}


def row_to_record(r: sqlite3.Row) -> dict:
    try:
        data = json.loads(r["data"])
    except Exception:
        data = r["data"]
    return {"id": r["id"], "kind": r["kind"], "owner": r["owner"], "data": data,
            "created_at": r["created_at"], "updated_at": r["updated_at"]}


# ───────────────────────── 校验小工具 ─────────────────────────
def clean_str(v, name: str, max_len: int = 200, required: bool = False) -> str:
    if v is None:
        if required:
            raise ApiError(422, "FIELD_REQUIRED", f"{name} 必填", name)
        return ""
    if not isinstance(v, str):
        raise ApiError(422, "BAD_FIELD", f"{name} 必须是字符串", name)
    v = v.strip()
    if required and not v:
        raise ApiError(422, "FIELD_REQUIRED", f"{name} 必填", name)
    if len(v) > max_len:
        raise ApiError(422, "FIELD_TOO_LONG", f"{name} 最长 {max_len} 字", name)
    return v


def check_data(data) -> None:
    """data 必须可 JSON 序列化；字符串字段不超长。"""
    try:
        s = json.dumps(data, ensure_ascii=False)
    except (TypeError, ValueError):
        raise ApiError(422, "BAD_DATA", "data 必须是可 JSON 序列化的对象或数组", "data")
    if len(s) > 200_000:
        raise ApiError(413, "DATA_TOO_LARGE", "单条 data 过大（>200KB）", "data")

    def walk(x, depth=0):
        if depth > 12:
            raise ApiError(422, "DATA_TOO_DEEP", "data 嵌套过深", "data")
        if isinstance(x, str):
            if len(x) > MAX_FIELD:
                raise ApiError(422, "FIELD_TOO_LONG", f"字符串字段最长 {MAX_FIELD} 字", "data")
        elif isinstance(x, dict):
            for k, v in x.items():
                if not isinstance(k, str) or len(k) > 200:
                    raise ApiError(422, "BAD_DATA", "键名必须是 ≤200 字的字符串", "data")
                walk(v, depth + 1)
        elif isinstance(x, list):
            if len(x) > 2000:
                raise ApiError(422, "DATA_TOO_LONG", "数组最多 2000 项", "data")
            for v in x:
                walk(v, depth + 1)
    walk(data)


def parse_int(v, name: str, default: int, lo: int, hi: int) -> int:
    if v is None or v == "":
        return default
    try:
        n = int(str(v))
    except ValueError:
        raise ApiError(400, "BAD_PARAM", f"{name} 必须是整数", name)
    if n < lo:
        n = lo
    if n > hi:
        n = hi
    return n


def rate_ok() -> bool:
    now = time.time()
    with LOCK:
        dq = RATE["posts"]
        while dq and now - dq[0] > 60:
            dq.popleft()
        if len(dq) >= 240:
            return False
        dq.append(now)
        return True


# ───────────────────────── HTTP Handler ─────────────────────────
MIME = {
    ".html": "text/html; charset=utf-8", ".htm": "text/html; charset=utf-8",
    ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8",
    ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".gif": "image/gif",
    ".svg": "image/svg+xml", ".ico": "image/x-icon", ".webp": "image/webp",
    ".ttf": "font/ttf", ".otf": "font/otf", ".woff": "font/woff", ".woff2": "font/woff2",
    ".md": "text/markdown; charset=utf-8", ".txt": "text/plain; charset=utf-8",
    ".csv": "text/csv; charset=utf-8", ".zip": "application/zip", ".mp4": "video/mp4",
    ".webm": "video/webm", ".mp3": "audio/mpeg", ".wav": "audio/wav", ".wasm": "application/wasm",
}


class Handler(BaseHTTPRequestHandler):
    server_version = "L1/1.0"

    # ---- 基础输出 ----
    def _send(self, status: int, body: bytes, ctype: str, headers: dict | None = None):
        self.send_response(status)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        for k, v in (headers or {}).items():
            self.send_header(k, v)
        self.end_headers()
        try:
            self.wfile.write(body)
        except (BrokenPipeError, ConnectionResetError):
            pass

    def _json(self, status: int, obj) -> None:
        self._send(status, json.dumps(obj, ensure_ascii=False).encode("utf-8"),
                   "application/json; charset=utf-8")

    def _err(self, status: int, code: str, message: str, field: str | None = None) -> None:
        e = {"code": code, "message": message}
        if field:
            e["field"] = field
        self._json(status, {"error": e})

    def _read_body(self, max_bytes: int = MAX_BODY) -> bytes:
        try:
            n = int(self.headers.get("Content-Length") or 0)
        except ValueError:
            raise ApiError(400, "BAD_LENGTH", "Content-Length 不合法")
        if n > max_bytes:
            raise ApiError(413, "PAYLOAD_TOO_LARGE", f"请求体超过 {max_bytes // 1024 // 1024 or 1}MB 上限")
        raw = self.rfile.read(n) if n > 0 else b""
        if len(raw) > max_bytes:
            raise ApiError(413, "PAYLOAD_TOO_LARGE", "请求体过大")
        return raw

    def _read_json(self, max_bytes: int = MAX_BODY):
        raw = self._read_body(max_bytes)
        if not raw:
            raise ApiError(400, "EMPTY_BODY", "请求体为空，需要 JSON")
        try:
            return json.loads(raw.decode("utf-8"))
        except Exception:
            raise ApiError(400, "BAD_JSON", "请求体不是合法 JSON")

    def log_message(self, fmt, *args):  # 不记录请求正文
        sys.stderr.write("%s %s\n" % (time.strftime("%H:%M:%S"), fmt % args))

    # ---- 路由 ----
    def do_GET(self):
        u = urlparse(self.path)
        path = unquote(u.path)
        if path.startswith("/api/"):
            bump("calls")
            try:
                self._api_get(path, parse_qs(u.query))
            except ApiError as e:
                bump("errors")
                self._err(e.status, e.code, e.message, e.field)
            except Exception as e:  # noqa: BLE001
                bump("errors")
                self._err(500, "INTERNAL", "服务端内部错误：" + type(e).__name__)
        else:
            self._static(path)

    def do_POST(self):
        u = urlparse(self.path)
        path = unquote(u.path)
        if not path.startswith("/api/"):
            self._err(405, "METHOD_NOT_ALLOWED", "只支持 GET 静态文件")
            return
        bump("calls")
        try:
            if not rate_ok():
                raise ApiError(429, "RATE_LIMITED", "写入太频繁，请稍后再试")
            self._api_post(path, parse_qs(u.query))
        except ApiError as e:
            bump("errors")
            self._err(e.status, e.code, e.message, e.field)
        except Exception as e:  # noqa: BLE001
            bump("errors")
            self._err(500, "INTERNAL", "服务端内部错误：" + type(e).__name__)

    def do_PUT(self):
        u = urlparse(self.path)
        bump("calls")
        try:
            if not rate_ok():
                raise ApiError(429, "RATE_LIMITED", "写入太频繁，请稍后再试")
            self._api_put(unquote(u.path))
        except ApiError as e:
            bump("errors")
            self._err(e.status, e.code, e.message, e.field)
        except Exception as e:  # noqa: BLE001
            bump("errors")
            self._err(500, "INTERNAL", "服务端内部错误：" + type(e).__name__)

    def do_DELETE(self):
        u = urlparse(self.path)
        bump("calls")
        try:
            if not rate_ok():
                raise ApiError(429, "RATE_LIMITED", "写入太频繁，请稍后再试")
            self._api_delete(unquote(u.path))
        except ApiError as e:
            bump("errors")
            self._err(e.status, e.code, e.message, e.field)
        except Exception as e:  # noqa: BLE001
            bump("errors")
            self._err(500, "INTERNAL", "服务端内部错误：" + type(e).__name__)

    # ---- GET ----
    def _api_get(self, path: str, qs: dict):
        if path == "/api/health":
            self._json(200, {"ok": True, "app": CONFIG["app"], "version": CONFIG["version"], "time": now_iso()})
            return
        if path == "/api/records":
            self._list_records(qs)
            return
        if path.startswith("/api/records/"):
            rid = path[len("/api/records/"):].strip("/")
            r = db().execute("SELECT * FROM records WHERE id=?", (rid,)).fetchone()
            if r is None:
                raise ApiError(404, "NOT_FOUND", "记录不存在或已删除", "id")
            self._json(200, row_to_record(r))
            return
        if path == "/api/export.csv":
            self._export_csv(qs)
            return
        if path == "/api/stats/summary":
            self._stats_summary()
            return
        if path == "/api/events":
            limit = parse_int(qs.get("limit", ["100"])[0], "limit", 100, 1, 1000)
            rows = db().execute("SELECT id, ts, action, sid, count FROM events ORDER BY id DESC LIMIT ?", (limit,)).fetchall()
            total = db().execute("SELECT COUNT(*) FROM events").fetchone()[0]
            self._json(200, {"items": [dict(r) for r in rows], "total": total, "limit": limit})
            return
        raise ApiError(404, "NOT_FOUND", "接口不存在")

    def _list_records(self, qs: dict):
        kind = (qs.get("kind", [""])[0] or "").strip()
        owner = (qs.get("owner", [""])[0] or "").strip()
        q = (qs.get("q", [""])[0] or "").strip()
        page = parse_int(qs.get("page", ["1"])[0], "page", 1, 1, 10_000)
        limit = parse_int(qs.get("limit", ["50"])[0], "limit", 50, 1, MAX_LIMIT)
        where, args = [], []
        if kind:
            where.append("kind=?")
            args.append(kind)
        if owner:
            where.append("owner=?")
            args.append(owner)
        if q:
            like = "%" + q.replace("%", "").replace("_", "")[:100] + "%"
            where.append("(data LIKE ? OR kind LIKE ? OR owner LIKE ? OR id LIKE ?)")
            args += [like, like, like, like]
        w = ("WHERE " + " AND ".join(where)) if where else ""
        total = db().execute(f"SELECT COUNT(*) FROM records {w}", args).fetchone()[0]
        rows = db().execute(
            f"SELECT * FROM records {w} ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?",
            args + [limit, (page - 1) * limit]).fetchall()
        self._json(200, {"items": [row_to_record(r) for r in rows], "page": page, "limit": limit, "total": total})

    def _export_csv(self, qs: dict):
        kind = (qs.get("kind", [""])[0] or "").strip()
        typ = (qs.get("type", ["records"])[0] or "records").strip()
        buf = io.StringIO()
        w = csv.writer(buf)
        if typ == "events":
            w.writerow(["id", "ts", "action", "sid", "count"])
            for r in db().execute("SELECT id, ts, action, sid, count FROM events ORDER BY id"):
                w.writerow([r["id"], r["ts"], r["action"], r["sid"], r["count"]])
            fname = "events.csv"
        else:
            w.writerow(["id", "kind", "owner", "created_at", "updated_at", "data"])
            sql, args = "SELECT * FROM records", []
            if kind:
                sql += " WHERE kind=?"
                args.append(kind)
            sql += " ORDER BY created_at, id"
            for r in db().execute(sql, args):
                w.writerow([r["id"], r["kind"], r["owner"], r["created_at"], r["updated_at"], r["data"]])
            fname = "records.csv"
        bump("exported")
        body = ("\ufeff" + buf.getvalue()).encode("utf-8")
        self._send(200, body, "text/csv; charset=utf-8",
                   {"Content-Disposition": f'attachment; filename="{fname}"'})

    def _stats_summary(self):
        c = counters()
        calls = int(c.get("calls", 0))
        errors = int(c.get("errors", 0))
        by_kind = {r[0]: r[1] for r in db().execute("SELECT kind, COUNT(*) FROM records GROUP BY kind")}
        events_total = db().execute("SELECT COUNT(*) FROM events").fetchone()[0]
        by_action = {r[0]: r[1] for r in db().execute(
            "SELECT action, COUNT(*) FROM events GROUP BY action ORDER BY COUNT(*) DESC LIMIT 30")}
        self._json(200, {
            "ok": True, "app": CONFIG["app"], "version": CONFIG["version"], "time": now_iso(),
            "calls": calls, "errors": errors,
            "success_rate": round(1 - errors / calls, 4) if calls else 1.0,
            "records": sum(by_kind.values()), "by_kind": by_kind,
            "records_created": int(c.get("records_created", 0)),
            "records_updated": int(c.get("records_updated", 0)),
            "records_deleted": int(c.get("records_deleted", 0)),
            "imported": int(c.get("imported", 0)), "exported": int(c.get("exported", 0)),
            "events_total": events_total, "events_by_action": by_action,
        })

    # ---- POST ----
    def _api_post(self, path: str, qs: dict):
        if path == "/api/records":
            self._create_record()
            return
        if path == "/api/import":
            self._import_records()
            return
        if path == "/api/events":
            body = self._read_json()
            if not isinstance(body, dict):
                raise ApiError(422, "BAD_DATA", "请求体必须是对象", "data")
            action = clean_str(body.get("action"), "action", 64, required=True)
            sid = clean_str(body.get("sid"), "sid", 64)
            count = body.get("count", 1)
            if isinstance(count, bool) or not isinstance(count, int) or count < 0 or count > 1000:
                raise ApiError(422, "BAD_FIELD", "count 必须是 0–1000 的整数", "count")
            cur = db().execute("INSERT INTO events(ts, action, sid, count) VALUES(?,?,?,?)",
                               (now_iso(), action, sid, count))
            db().commit()
            self._json(201, {"ok": True, "id": cur.lastrowid})
            return
        raise ApiError(404, "NOT_FOUND", "接口不存在")

    def _create_record(self):
        body = self._read_json()
        if not isinstance(body, dict):
            raise ApiError(422, "BAD_DATA", "请求体必须是 JSON 对象", "data")
        kind = clean_str(body.get("kind"), "kind", 64) or "default"
        owner = clean_str(body.get("owner"), "owner", 64)
        if "data" in body:
            data = body["data"]
        else:
            data = {k: v for k, v in body.items() if k not in ("kind", "owner", "idem")}
        check_data(data)
        idem = (self.headers.get("Idempotency-Key") or body.get("idem") or "").strip()
        idem = idem[:120] or None
        with LOCK:
            if idem:
                r = db().execute("SELECT * FROM records WHERE idem=?", (idem,)).fetchone()
                if r is not None:
                    self._json(200, dict(row_to_record(r), duplicate=True))
                    return
            rid = secrets.token_hex(8)
            ts = now_iso()
            db().execute(
                "INSERT INTO records(id, kind, owner, data, created_at, updated_at, idem) VALUES(?,?,?,?,?,?,?)",
                (rid, kind, owner, json.dumps(data, ensure_ascii=False), ts, ts, idem))
            db().commit()
        bump("records_created")
        r = db().execute("SELECT * FROM records WHERE id=?", (rid,)).fetchone()
        self._json(201, row_to_record(r))

    def _import_records(self):
        body = self._read_json(MAX_IMPORT)
        items = body.get("records") if isinstance(body, dict) else body
        if not isinstance(items, list):
            raise ApiError(422, "BAD_DATA", "需要 {\"records\":[...]} 或数组", "records")
        if len(items) > 5000:
            raise ApiError(413, "TOO_MANY", "单次最多导入 5000 条", "records")
        added = updated = skipped = 0
        errors = []
        ts = now_iso()
        with LOCK:
            for i, it in enumerate(items):
                try:
                    if not isinstance(it, dict):
                        raise ApiError(422, "BAD_DATA", "每条记录必须是对象")
                    kind = clean_str(it.get("kind"), "kind", 64) or "default"
                    owner = clean_str(it.get("owner"), "owner", 64)
                    data = it.get("data", it.get("data_json"))
                    if data is None:
                        data = {k: v for k, v in it.items() if k not in ("id", "kind", "owner", "created_at", "updated_at", "idem")}
                    if isinstance(data, str):
                        try:
                            data = json.loads(data) if data else {}
                        except Exception:
                            raise ApiError(422, "BAD_DATA", "data 列不是合法 JSON")
                    check_data(data)
                    ds = json.dumps(data, ensure_ascii=False)
                    rid = clean_str(it.get("id"), "id", 64) or secrets.token_hex(8)
                    ex = db().execute("SELECT id FROM records WHERE id=?", (rid,)).fetchone()
                    if ex is None:
                        db().execute(
                            "INSERT INTO records(id, kind, owner, data, created_at, updated_at) VALUES(?,?,?,?,?,?)",
                            (rid, kind, owner, ds, ts, ts))
                        added += 1
                    else:
                        db().execute("UPDATE records SET kind=?, owner=?, data=?, updated_at=? WHERE id=?",
                                     (kind, owner, ds, ts, rid))
                        updated += 1
                except ApiError as e:
                    skipped += 1
                    if len(errors) < 50:
                        errors.append({"index": i, "message": e.message})
            db().commit()
        bump("imported", added + updated)
        self._json(200, {"ok": True, "imported": added, "updated": updated, "skipped": skipped, "errors": errors})

    # ---- PUT / DELETE ----
    def _api_put(self, path: str):
        if not path.startswith("/api/records/"):
            raise ApiError(404, "NOT_FOUND", "接口不存在")
        rid = path[len("/api/records/"):].strip("/")
        body = self._read_json()
        if not isinstance(body, dict):
            raise ApiError(422, "BAD_DATA", "请求体必须是 JSON 对象", "data")
        with LOCK:
            r = db().execute("SELECT * FROM records WHERE id=?", (rid,)).fetchone()
            if r is None:
                raise ApiError(404, "NOT_FOUND", "记录不存在或已删除", "id")
            data = body["data"] if "data" in body else row_to_record(r)["data"]
            check_data(data)
            kind = clean_str(body.get("kind"), "kind", 64) or r["kind"]
            owner = clean_str(body.get("owner"), "owner", 64) or r["owner"]
            db().execute("UPDATE records SET kind=?, owner=?, data=?, updated_at=? WHERE id=?",
                         (kind, owner, json.dumps(data, ensure_ascii=False), now_iso(), rid))
            db().commit()
        bump("records_updated")
        r = db().execute("SELECT * FROM records WHERE id=?", (rid,)).fetchone()
        self._json(200, row_to_record(r))

    def _api_delete(self, path: str):
        if not path.startswith("/api/records/"):
            raise ApiError(404, "NOT_FOUND", "接口不存在")
        rid = path[len("/api/records/"):].strip("/")
        with LOCK:
            r = db().execute("SELECT id FROM records WHERE id=?", (rid,)).fetchone()
            if r is None:
                raise ApiError(404, "NOT_FOUND", "记录不存在或已删除", "id")
            db().execute("DELETE FROM records WHERE id=?", (rid,))
            db().commit()
        bump("records_deleted")
        self._json(200, {"ok": True, "deleted": rid})

    # ---- 静态文件 ----
    def _static(self, path: str):
        rel = path.lstrip("/") or "index.html"
        full = os.path.normpath(os.path.join(BASE, rel.replace("\\", "/")))
        if not (full == BASE or full.startswith(BASE + os.sep)):
            self._err(403, "FORBIDDEN", "路径不允许")
            return
        if os.path.isdir(full):
            full = os.path.join(full, "index.html")
        if not os.path.isfile(full):
            self._err(404, "NOT_FOUND", "文件不存在：" + rel)
            return
        ext = os.path.splitext(full)[1].lower()
        try:
            with open(full, "rb") as f:
                body = f.read()
        except OSError:
            self._err(500, "READ_FAILED", "读取文件失败")
            return
        self._send(200, body, MIME.get(ext, "application/octet-stream"))


# ───────────────────────── 启动 ─────────────────────────
def lan_ip() -> str | None:
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(("10.255.255.255", 1))
        ip = s.getsockname()[0]
        s.close()
        return ip
    except OSError:
        return None


def main(argv=None) -> int:
    for stream in (sys.stdout, sys.stderr):
        try:
            stream.reconfigure(encoding="utf-8", errors="replace")
        except Exception:  # noqa: BLE001
            pass
    ap = argparse.ArgumentParser(description=f"{CONFIG['app']} 本机服务（L1）")
    ap.add_argument("--port", type=int, default=CONFIG["port"], help="端口（默认 %(default)s）")
    ap.add_argument("--host", default="0.0.0.0", help="绑定地址（默认 0.0.0.0，局域网可访问；只本机用 127.0.0.1）")
    ap.add_argument("--db", default=DB_PATH, help="数据库路径（默认 data/app.db）")
    ap.add_argument("--reset", action="store_true", help="清空数据库后启动（演示用，会删除 data/app.db）")
    args = ap.parse_args(argv)

    if args.reset:
        for suffix in ("", "-wal", "-shm"):
            p = args.db + suffix
            if os.path.exists(p):
                os.remove(p)
        print("已清空数据库：", args.db)

    init_db(args.db)
    try:
        srv = ThreadingHTTPServer((args.host, args.port), Handler)
    except OSError as e:
        print(f"端口 {args.port} 无法使用：{e}")
        print(f"换个端口再试：python server.py --port {args.port + 1}")
        return 1
    srv.daemon_threads = True
    ip = lan_ip()
    print("=" * 58)
    print(f"  {CONFIG['app']}  v{CONFIG['version']}  · L1 本机服务")
    print(f"  本机打开：   http://127.0.0.1:{args.port}/")
    if ip and args.host not in ("127.0.0.1", "localhost"):
        print(f"  手机/局域网： http://{ip}:{args.port}/   （同一 Wi-Fi 可打开）")
    print(f"  健康检查：   http://127.0.0.1:{args.port}/api/health")
    print(f"  数据文件：   {args.db}   （重启不丢；--reset 清空）")
    print("  Ctrl+C 停止")
    print("=" * 58)
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        print("\n已停止。")
    finally:
        srv.server_close()
    return 0


if __name__ == "__main__":
    sys.exit(main())
