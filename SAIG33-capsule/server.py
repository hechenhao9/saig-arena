#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Mark印 · 时间胶囊 — 本机胶囊服务（只用 Python 标准库）
- 只保存密文：{v, iv, ct, createdAt}；密钥不经过服务器（在链接 #k= 后面）
- POST /api/capsules   接收密文，返回 8 位 id
- GET  /api/capsules/<id>  返回密文
- GET  /c/<id>         返回单文件 index.html（由浏览器用 #k= 解密）
- GET  /api/health     {ok, lan, port, base}
- POST /api/events / GET /api/events  只记录动作名与时间，不记录信件内容
"""
import json
import os
import re
import secrets
import socket
import sys
import threading
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

BASE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(BASE, "data")
CAPS = os.path.join(DATA, "capsules")
EVENTS = os.path.join(DATA, "events.jsonl")
INDEX = os.path.join(BASE, "index.html")
LOCK = threading.RLock()
ID_RE = re.compile(r"^[a-z0-9]{8}$")
B64U_RE = re.compile(r"^[A-Za-z0-9_-]+$")
MAX_BODY = 64 * 1024


def lan_ip():
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.settimeout(0.3)
        s.connect(("192.168.1.1", 80))
        ip = s.getsockname()[0]
        s.close()
        if ip and not ip.startswith("127."):
            return ip
    except Exception:
        pass
    try:
        ip = socket.gethostbyname(socket.gethostname())
        return "" if ip.startswith("127.") else ip
    except Exception:
        return ""


def gen_id():
    alphabet = "abcdefghijklmnopqrstuvwxyz0123456789"
    for _ in range(30):
        cid = "".join(secrets.choice(alphabet) for _ in range(8))
        if not os.path.exists(os.path.join(CAPS, cid + ".json")):
            return cid
    return None


def append_event(obj):
    with LOCK:
        try:
            os.makedirs(DATA, exist_ok=True)
            with open(EVENTS, "a", encoding="utf-8") as f:
                f.write(json.dumps(obj, ensure_ascii=False) + "\n")
        except Exception:
            pass


class Handler(BaseHTTPRequestHandler):
    server_version = "CapsuleLocal/1.0"

    def log_message(self, fmt, *args):
        pass

    def _send(self, code, body, ctype="application/json; charset=utf-8"):
        data = body if isinstance(body, bytes) else body.encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        try:
            self.wfile.write(data)
        except Exception:
            pass

    def _json(self, code, obj):
        self._send(code, json.dumps(obj, ensure_ascii=False))

    def _serve_index(self):
        try:
            with open(INDEX, "rb") as f:
                data = f.read()
        except FileNotFoundError:
            return self._send(500, "index.html 不存在：请先在文件夹里运行 node build.mjs", "text/plain; charset=utf-8")
        self._send(200, data, "text/html; charset=utf-8")

    def do_GET(self):
        path = self.path.split("?", 1)[0]
        if path in ("/", "/index.html"):
            return self._serve_index()
        if path == "/favicon.ico":
            return self._send(204, b"", "image/x-icon")
        if path == "/api/health":
            port = self.server.server_address[1]
            ip = lan_ip() or "127.0.0.1"
            base = "http://%s:%d" % (ip, port)
            return self._json(200, {"ok": True, "lan": ip, "port": port, "base": base})
        if path == "/api/events":
            items = []
            with LOCK:
                try:
                    with open(EVENTS, encoding="utf-8") as f:
                        lines = f.read().splitlines()[-200:]
                    for ln in lines:
                        try:
                            items.append(json.loads(ln))
                        except Exception:
                            pass
                except FileNotFoundError:
                    pass
            return self._json(200, {"ok": True, "events": items})
        m = ID_RE.match(path[len("/api/capsules/"):]) if path.startswith("/api/capsules/") else None
        if m:
            p = os.path.join(CAPS, m.group(0) + ".json")
            with LOCK:
                try:
                    with open(p, encoding="utf-8") as f:
                        obj = json.load(f)
                except FileNotFoundError:
                    return self._json(404, {"ok": False, "error": "not found"})
                except Exception:
                    return self._json(500, {"ok": False, "error": "bad file"})
            return self._json(200, obj)
        if re.match(r"^/c/[a-z0-9]{8}/?$", path):
            return self._serve_index()
        self._json(404, {"ok": False, "error": "not found"})

    def do_POST(self):
        path = self.path.split("?", 1)[0]
        if path not in ("/api/capsules", "/api/events"):
            return self._json(404, {"ok": False, "error": "not found"})
        try:
            n = int(self.headers.get("Content-Length") or 0)
        except ValueError:
            n = 0
        if n <= 0 or n > MAX_BODY:
            return self._json(400, {"ok": False, "error": "bad length"})
        try:
            obj = json.loads(self.rfile.read(n).decode("utf-8"))
        except Exception:
            return self._json(400, {"ok": False, "error": "bad json"})
        if not isinstance(obj, dict):
            return self._json(400, {"ok": False, "error": "bad json"})

        if path == "/api/events":
            kind = str(obj.get("kind") or "")[:60]
            note = str(obj.get("note") or "")[:80]
            t = str(obj.get("t") or "")
            append_event({"t": t or datetime.now(timezone.utc).isoformat(), "kind": kind, "note": note})
            return self._json(200, {"ok": True})

        # /api/capsules —— 只接收密文：v / iv / ct / createdAt；多余字段一律丢弃
        iv = str(obj.get("iv") or "")
        ct = str(obj.get("ct") or "")
        created = str(obj.get("createdAt") or "")[:32]
        if (obj.get("v") != 1 or not iv or not ct or len(iv) > 80 or len(ct) > 40000
                or not B64U_RE.match(iv) or not B64U_RE.match(ct)):
            return self._json(400, {"ok": False, "error": "payload 只接收 v=1 与 base64url 的 iv/ct 密文"})
        cid = gen_id()
        if not cid:
            return self._json(500, {"ok": False, "error": "could not allocate id"})
        rec = {"v": 1, "iv": iv, "ct": ct, "createdAt": created,
               "storedAt": datetime.now(timezone.utc).isoformat()}
        with LOCK:
            os.makedirs(CAPS, exist_ok=True)
            tmp = os.path.join(CAPS, cid + ".tmp")
            with open(tmp, "w", encoding="utf-8") as f:
                json.dump(rec, f, ensure_ascii=False)
            os.replace(tmp, os.path.join(CAPS, cid + ".json"))
        append_event({"t": datetime.now(timezone.utc).isoformat(), "kind": "封存", "note": "id=" + cid})
        return self._json(200, {"ok": True, "id": cid, "path": "/c/" + cid})


def main():
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8766
    os.makedirs(CAPS, exist_ok=True)
    try:
        httpd = ThreadingHTTPServer(("0.0.0.0", port), Handler)
    except OSError as e:
        print("端口 %d 被占用或无法监听：%s" % (port, e))
        print("可以换一个端口：python server.py 8777")
        return
    ip = lan_ip() or "127.0.0.1"
    print("Mark印 · 时间胶囊 本机服务已启动")
    print("  本机：   http://127.0.0.1:%d/" % port)
    print("  局域网： http://%s:%d/   （同一 Wi-Fi 的手机用这个）" % (ip, port))
    print("  只存密文；密钥在链接 #k= 之后，不经过服务器。按 Ctrl+C 停止。")
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\n已停止。")
    finally:
        httpd.server_close()


if __name__ == "__main__":
    main()
