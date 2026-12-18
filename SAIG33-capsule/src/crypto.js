/* Mark印 时间胶囊 · crypto.js — WebCrypto AES-GCM 256（UMD: window.CapsuleCrypto / module.exports） */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.CapsuleCrypto = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function b64uEncode(bytes) {
    var s = '', i, chunk = 0x8000;
    for (i = 0; i < bytes.length; i += chunk) s += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function b64uDecode(str) {
    str = String(str || '').replace(/-/g, '+').replace(/_/g, '/');
    while (str.length % 4) str += '=';
    var bin = atob(str), a = new Uint8Array(bin.length), i;
    for (i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
    return a;
  }

  function subtle() {
    var c = (typeof crypto !== 'undefined') ? crypto : (typeof globalThis !== 'undefined' ? globalThis.crypto : null);
    if (!c || !c.subtle) throw new Error('这个浏览器不支持本地加密（WebCrypto）；请用较新的 Chrome / Edge / Safari 打开。');
    return c;
  }

  function randomKey() {
    var c = subtle();
    var raw = new Uint8Array(32);
    c.getRandomValues(raw);
    return b64uEncode(raw);
  }

  async function importKey(keyB64u, usage) {
    var c = subtle();
    var raw;
    try { raw = b64uDecode(keyB64u); } catch (e) { throw new Error('密钥格式不对'); }
    if (raw.length !== 32) throw new Error('密钥长度不对');
    return c.subtle.importKey('raw', raw, { name: 'AES-GCM' }, false, [usage]);
  }

  /* 明文 → {v:1, iv, ct}（全部 base64url；服务器只看到这一段） */
  async function encryptText(text, keyB64u) {
    var c = subtle();
    var key = await importKey(keyB64u, 'encrypt');
    var iv = new Uint8Array(12);
    c.getRandomValues(iv);
    var data = new TextEncoder().encode(String(text == null ? '' : text));
    var buf = await c.subtle.encrypt({ name: 'AES-GCM', iv: iv }, key, data);
    return { v: 1, iv: b64uEncode(iv), ct: b64uEncode(new Uint8Array(buf)) };
  }

  /* {iv, ct} + key → 明文；密钥不对会抛错（AES-GCM 认证失败） */
  async function decryptText(pack, keyB64u) {
    if (!pack || !pack.iv || !pack.ct) throw new Error('密文格式不对');
    var key = await importKey(keyB64u, 'decrypt');
    var iv, ct;
    try { iv = b64uDecode(pack.iv); ct = b64uDecode(pack.ct); } catch (e) { throw new Error('密文格式不对'); }
    var buf, c2 = subtle();
    try { buf = await c2.subtle.decrypt({ name: 'AES-GCM', iv: iv }, key, ct); }
    catch (e) { throw new Error('打不开：密钥不对，或内容被改过'); }
    return new TextDecoder().decode(buf);
  }

  /* 加密任意对象（JSON） */
  async function encryptJSON(obj, keyB64u) { return encryptText(JSON.stringify(obj), keyB64u); }
  async function decryptJSON(pack, keyB64u) {
    var text = await decryptText(pack, keyB64u);
    try { return JSON.parse(text); } catch (e) { throw new Error('内容格式不对'); }
  }

  return {
    b64uEncode: b64uEncode, b64uDecode: b64uDecode,
    randomKey: randomKey, encryptText: encryptText, decryptText: decryptText,
    encryptJSON: encryptJSON, decryptJSON: decryptJSON
  };
});
