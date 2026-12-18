/* L1 客户端助手（可选）：把 /api/* 封装成 Promise。
   用法：<script src="client.js"></script>
   页面加载时先 L1.health()；成功就读写走服务端，失败就退回 localStorage 模式并提示怎么启动服务。 */
(function (global) {
  var L1 = {
    base: "",
    _fetch: function (method, path, body, headers) {
      var opt = { method: method, headers: Object.assign({ Accept: "application/json" }, headers || {}) };
      if (body !== undefined) {
        opt.headers["Content-Type"] = "application/json";
        opt.body = JSON.stringify(body);
      }
      return fetch(this.base + path, opt).then(function (res) {
        return res.text().then(function (t) {
          var data = null;
          try { data = JSON.parse(t); } catch (e) { data = null; }
          if (!res.ok) {
            var err = new Error((data && data.error && data.error.message) || ("HTTP " + res.status));
            err.status = res.status;
            err.code = data && data.error && data.error.code;
            throw err;
          }
          return data;
        });
      });
    },
    health: function () { return this._fetch("GET", "/api/health"); },
    list: function (kind, opts) {
      opts = opts || {};
      var p = new URLSearchParams();
      if (kind) p.set("kind", kind);
      if (opts.owner) p.set("owner", opts.owner);
      if (opts.q) p.set("q", opts.q);
      p.set("page", opts.page || 1);
      p.set("limit", opts.limit || 50);
      return this._fetch("GET", "/api/records?" + p.toString());
    },
    get: function (id) { return this._fetch("GET", "/api/records/" + encodeURIComponent(id)); },
    create: function (kind, data, opts) {
      opts = opts || {};
      var headers = {};
      if (opts.idem) headers["Idempotency-Key"] = opts.idem;
      return this._fetch("POST", "/api/records", { kind: kind, owner: opts.owner || "", data: data }, headers);
    },
    update: function (id, data) { return this._fetch("PUT", "/api/records/" + encodeURIComponent(id), { data: data }); },
    remove: function (id) { return this._fetch("DELETE", "/api/records/" + encodeURIComponent(id)); },
    summary: function () { return this._fetch("GET", "/api/stats/summary"); },
    event: function (action, count) {
      return this._fetch("POST", "/api/events", { action: action, sid: this.sid(), count: count || 1 }).catch(function () {});
    },
    sid: function () {
      try {
        var k = "l1_sid", v = localStorage.getItem(k);
        if (!v) { v = "s-" + Math.random().toString(36).slice(2, 10) + Date.now().toString(36); localStorage.setItem(k, v); }
        return v;
      } catch (e) { return "anon"; }
    }
  };
  global.L1 = L1;
})(window);
