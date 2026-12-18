#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""一句话开店 · 本地服务（Python 3.12 标准库，零依赖）

用法:  python server.py [port]
提供:
  GET  /                 单文件工具 index.html
  GET  /s/<id>           分享短链（同一 Wi-Fi 手机扫码可开）
  GET  /api/health       服务信息（局域网地址、端口）
  POST /api/publish      保存店铺 -> {id, short, url}
  GET  /api/shops/<id>   读取店铺
  POST /api/events       追加使用记录（data/events.jsonl）
  GET  /api/events       最近 200 条使用记录
数据只落本机 data/ 目录，不收集任何个人信息，不访问外网。
"""
import json
import os
import re
import secrets
import socket
import string
import sys
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse, unquote

HERE = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(HERE, "data")
SHOP_DIR = os.path.join(DATA_DIR, "shops")
EVENTS_FILE = os.path.join(DATA_DIR, "events.jsonl")
INDEX_FILE = os.path.join(HERE, "index.html")
LOCK = threading.RLock()
MAX_BODY = 2 * 1024 * 1024
ALPHABET = string.ascii_lowercase + string.digits


def lan_ip() -> str:
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.settimeout(0.4)
        s.connect(("8.8.8.8", 80))
        ip = s.getsockname()[0]
        s.close()
        if ip and not ip.startswith("127."):
            return ip
    except OSError:
        pass
    try:
        ip = socket.gethostbyname(socket.gethostname())
        return ip if ip and not ip.startswith("127.") else ""
    except OSError:
        return ""


def ensure_dirs() -> None:
    os.makedirs(SHOP_DIR, exist_ok=True)


def clean_shop(raw) -> dict:
    """只保存需要的字段，截断超长文本，防止异常输入撑爆数据文件。"""
    if not isinstance(raw, dict):
        raise ValueError("shop 必须是对象")
    def s(key, n=200):
        v = raw.get(key, "")
        return str(v)[:n] if v is not None else ""
    products = []
    for p in (raw.get("products") or [])[:20]:
        if not isinstance(p, dict):
            continue
        price = p.get("price")
        try:
            price = float(price) if price is not None else None
        except (TypeError, ValueError):
            price = None
        products.append({
            "name": str(p.get("name", ""))[:40],
            "price": price,
            "unit": str(p.get("unit", ""))[:4],
            "desc": str(p.get("desc", ""))[:200],
        })
    shop = {
        "id": s("id", 80),
        "isSample": False,
        "name": s("name", 40) or "市集小摊",
        "owner": s("owner", 20),
        "tagline": s("tagline", 40),
        "category": s("category", 20) if re.fullmatch(r"[a-z]{2,12}", s("category", 20) or "general") else "general",
        "products": products,
        "location": s("location", 80),
        "hours": s("hours", 80),
        "hoursRaw": s("hoursRaw", 120),
        "contact": s("contact", 120),
        "contactValue": s("contactValue", 80),
        "notes": [str(x)[:80] for x in (raw.get("notes") or [])[:15]],
        "sentences": [str(x)[:300] for x in (raw.get("sentences") or [])[:3]],
        "elapsedSec": int(raw.get("elapsedSec") or 0),
        "createdAt": int(raw.get("createdAt") or int(time.time() * 1000)),
    }
    return shop


class Handler(BaseHTTPRequestHandler):
    server_version = "YiJuHuaKaiDian/1.0"
    protocol_version = "HTTP/1.1"

    def log_message(self, fmt, *args):  # 安静一点，只打印关键信息
        pass

    # ── 响应工具 ──
    def _send(self, code: int, body: bytes, ctype: str, extra=None):
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        if extra:
            for k, v in extra.items():
                self.send_header(k, v)
        self.end_headers()
        try:
            self.wfile.write(body)
        except (BrokenPipeError, ConnectionResetError):
            pass

    def _json(self, code: int, obj):
        self._send(code, json.dumps(obj, ensure_ascii=False).encode("utf-8"), "application/json; charset=utf-8")

    def _read_json(self):
        try:
            n = int(self.headers.get("Content-Length") or 0)
        except ValueError:
            n = 0
        if n > MAX_BODY:
            raise ValueError("内容过长")
        raw = self.rfile.read(n) if n > 0 else b"{}"
        try:
            return json.loads(raw.decode("utf-8"))
        except (UnicodeDecodeError, json.JSONDecodeError):
            raise ValueError("请求不是合法 JSON")

    def _base_url(self) -> str:
        ip = getattr(self.server, "lan_ip", "") or "127.0.0.1"
        return "http://%s:%d" % (ip, self.server.server_port)

    # ── GET ──
    def do_GET(self):
        path = urlparse(self.path).path
        if path in ("/", "/index.html"):
            return self._index()
        if re.fullmatch(r"/s/[A-Za-z0-9_-]{1,32}", path):
            return self._index()
        if path == "/api/health":
            return self._json(200, {"ok": True, "lan": getattr(self.server, "lan_ip", ""), "port": self.server.server_port, "time": int(time.time() * 1000)})
        m = re.fullmatch(r"/api/shops/([A-Za-z0-9_-]{1,32})", path)
        if m:
            fp = os.path.join(SHOP_DIR, m.group(1) + ".json")
            try:
                with open(fp, "r", encoding="utf-8") as f:
                    data = json.load(f)
                return self._json(200, {"ok": True, "id": m.group(1), "shop": data})
            except (OSError, json.JSONDecodeError):
                return self._json(404, {"ok": False, "error": "shop not found"})
        if path == "/api/events":
            return self._json(200, {"ok": True, "events": read_events(200)})
        return self._json(404, {"ok": False, "error": "not found"})

    def _index(self):
        try:
            with open(INDEX_FILE, "rb") as f:
                body = f.read()
        except OSError:
            return self._send(500, b"index.html not found. Run: node build.mjs", "text/plain; charset=utf-8")
        return self._send(200, body, "text/html; charset=utf-8")

    # ── POST ──
    def do_POST(self):
        path = urlparse(self.path).path
        try:
            data = self._read_json()
        except ValueError as e:
            return self._json(400, {"ok": False, "error": str(e)})
        if path == "/api/publish":
            try:
                shop = clean_shop(data.get("shop") if isinstance(data, dict) else None)
            except ValueError as e:
                return self._json(400, {"ok": False, "error": str(e)})
            with LOCK:
                ensure_dirs()
                sid = "".join(secrets.choice(ALPHABET) for _ in range(8))
                while os.path.exists(os.path.join(SHOP_DIR, sid + ".json")):
                    sid = "".join(secrets.choice(ALPHABET) for _ in range(8))
                shop["id"] = sid
                with open(os.path.join(SHOP_DIR, sid + ".json"), "w", encoding="utf-8") as f:
                    json.dump(shop, f, ensure_ascii=False, indent=2)
                append_event({"t": int(time.time() * 1000), "type": "发布", "detail": "「%s」%d 款商品 → /s/%s" % (shop["name"], len(shop["products"]), sid)})
            return self._json(200, {"ok": True, "id": sid, "short": "/s/" + sid, "url": self._base_url() + "/s/" + sid})
        if path == "/api/events":
            if not isinstance(data, dict):
                return self._json(400, {"ok": False, "error": "bad event"})
            ev = {"t": int(data.get("t") or int(time.time() * 1000)), "type": str(data.get("type", ""))[:20], "detail": str(data.get("detail", ""))[:300]}
            append_event(ev)
            return self._json(200, {"ok": True})
        return self._json(404, {"ok": False, "error": "not found"})


def append_event(ev: dict) -> None:
    try:
        ensure_dirs()
        with LOCK:
            with open(EVENTS_FILE, "a", encoding="utf-8") as f:
                f.write(json.dumps(ev, ensure_ascii=False) + "\n")
    except OSError:
        pass


def read_events(limit: int = 200) -> list:
    try:
        with open(EVENTS_FILE, "r", encoding="utf-8") as f:
            lines = f.readlines()[-limit:]
    except OSError:
        return []
    out = []
    for ln in lines:
        try:
            out.append(json.loads(ln))
        except json.JSONDecodeError:
            continue
    return out


class Server(ThreadingHTTPServer):
    daemon_threads = True
    allow_reuse_address = True


def main() -> None:
    port = 8765
    if len(sys.argv) > 1:
        try:
            port = int(sys.argv[1])
        except ValueError:
            pass
    ensure_dirs()
    srv = Server(("0.0.0.0", port), Handler)
    ip = lan_ip()
    srv.lan_ip = ip
    local = "http://127.0.0.1:%d/" % port
    print("=" * 54)
    print("  一句话开店 · 本地服务已启动")
    print("  电脑打开: %s" % local)
    if ip:
        print("  手机扫码: http://%s:%d/  (同一 Wi-Fi)" % (ip, port))
    else:
        print("  手机扫码: 没检测到局域网 IP，仅本机可用")
    print("  数据目录: %s" % DATA_DIR)
    print("  按 Ctrl+C 停止")
    print("=" * 54)
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        print("\n已停止")
    finally:
        srv.server_close()


if __name__ == "__main__":
    main()
