/* 一句话开店 · 核心引擎
 * 职责：三句话解析、文案体检、店铺智能体（只依据三句话回答）、20 题自检、分享编码。
 * 浏览器与 Node 共用（UMD 风格）。
 */
(function (root) {
  'use strict';

  // ───────────────────────── 分类与主题 ─────────────────────────
  const CATEGORIES = {
    coffee: { label: '咖啡饮品', phrase: '咖啡', theme: 'coffee' },
    drinks: { label: '茶饮果汁', phrase: '饮品', theme: 'coffee' },
    food: { label: '小吃热食', phrase: '小吃', theme: 'food' },
    books: { label: '旧书杂志', phrase: '旧书', theme: 'books' },
    plants: { label: '花植盆栽', phrase: '花植', theme: 'plants' },
    craft: { label: '手作小物', phrase: '手作', theme: 'craft' },
    general: { label: '市集小摊', phrase: '小摊', theme: 'general' }
  };

  const CAT_RULES = [
    { key: 'coffee', re: /咖啡|手冲|拿铁|美式|冷萃|卡布|摩卡|浓缩/ },
    { key: 'books', re: /旧书|二手书|书摊|杂志|绘本|小说|书籍/ },
    { key: 'plants', re: /盆栽|多肉|绿植|植物|鲜花|花束|雏菊|薄荷|仙人掌|花摊/ },
    { key: 'craft', re: /皮具|皮作|手作|手工|饰品|首饰|陶艺|陶器|木作|文创|编织|卡包|钥匙扣|香薰|蜡烛/ },
    { key: 'food', re: /藕粉|糊汤|小吃|米粉|面条|烧麦|豆皮|包子|饺子|烤肠|饭团|面包|蛋糕|烘焙|甜点|点心|卤味|炸|花生|糖水|汤圆/ },
    { key: 'drinks', re: /奶茶|果茶|茶饮|柠檬茶|果汁|饮品|豆浆|酸梅汤/ }
  ];

  function detectCategory(text) {
    for (const r of CAT_RULES) if (r.re.test(text)) return r.key;
    return 'general';
  }

  // ───────────────────────── 小工具 ─────────────────────────
  function clampStr(s, n) {
    s = String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
    return s.length > n ? s.slice(0, n).trim() : s;
  }
  function normKey(s) { return String(s || '').replace(/[\s，,。；;：:、！!？?（）()\-–—]/g, ''); }
  function uniqPush(arr, seen, s) {
    const k = normKey(s);
    if (!k || seen.has(k)) return;
    for (const x of seen) { if (x.length >= 4 && k.length >= 4 && (x.includes(k) || k.includes(x))) return; }
    seen.add(k); arr.push(s);
  }
  function hasCurrency(s) { return /[¥￥]\s*\d|\d+(?:\.\d+)?\s*(?:元|块)/.test(s); }

  // ───────────────────────── 三句话解析 ─────────────────────────
  const UNIT_CLASS = '杯|碗|份|本|盆|个|件|条|只|套|张|盒|袋|瓶|罐|支|串';
  const PRICE_RE = new RegExp('^(.*?)\\s*(?:[¥￥]\\s*(\\d+(?:\\.\\d+)?)\\s*(?:元|块)?|(\\d+(?:\\.\\d+)?)\\s*(?:元|块))\\s*(?:一|\\/|每)?\\s*(' + UNIT_CLASS + ')?\\s*(.*)$');
  const PRICE_FIRST_RE = new RegExp('^[¥￥]?\\s*(\\d+(?:\\.\\d+)?)\\s*(?:元|块)\\s*(?:一|\\/|每)?\\s*(' + UNIT_CLASS + ')?\\s*(?:的)?\\s*(.+)$');
  const BARE_RE = new RegExp('^(.+?)\\s*(\\d+(?:\\.\\d+)?)\\s*(' + UNIT_CLASS + ')?$');
  const DEAL_HEAD_RE = /^(?:任选|满|买|第|每|只要|全部|打包|组合|套餐|刻|加|再|另加|自带|提前|可以|可(?:以|提前|帮|微|快递|预定|预订|留|送))/;
  const DEAL_INLINE_RE = /(?:减|省|优惠|加|送)\s*(?:¥|￥)?\s*\d/;
  const NOTE_HEAD_RE = /^(?:都|也|另外|还有|而且|并且|然后|同时|再)/;

  function cleanProductName(s) {
    return clampStr(String(s || '')
      .replace(/^(?:还有|还有一款|一款|有|和|及|以及|再)\s*/, '')
      .replace(/[（(]\s*$/, '')
      .replace(/[的之]$/, ''), 20);
  }

  function extractProducts(group) {
    const products = [];
    let g = group.trim();
    if (!g) return products;
    if (/^(?:还?有|卖|售卖|主营|推出|包括|另售|供)\s*/.test(g) === false && /[:：]/.test(g)) {
      // "三款手冲：A18元、B20元"
    }
    const rawStart = /^(?:还?有|卖|售卖|主营|推出|包括|另售)\s*/.test(g);
    g = g.replace(/^(?:还?有|卖|售卖|主营|推出|包括|另售)\s*/, '');
    if (/[:：]/.test(g)) {
      const idx = g.search(/[:：]/);
      const left = g.slice(0, idx), right = g.slice(idx + 1);
      if (!hasCurrency(left) && hasCurrency(right)) g = right;
    }
    let parts = g.split(/[、]/);
    const expanded = [];
    for (const part of parts) {
      const sub = part.split(/[，,]/);
      if (sub.length > 1) { expanded.push(...sub); } else expanded.push(part);
    }
    for (let raw of expanded) {
      raw = raw.trim();
      if (!raw || !hasCurrency(raw)) {
        // 支持“卖A18、B20”这类无“元”的写法（仅在整组以“卖/有”开头时）
        if (rawStart && !/[克毫升斤两寸年月日天]|周|点/.test(raw)) {
          const bm = raw.match(BARE_RE);
          if (bm && cleanProductName(bm[1])) {
            const nm = cleanProductName(bm[1]);
            if (nm && !DEAL_HEAD_RE.test(raw)) {
              products.push({ name: nm, price: parseFloat(bm[2]), unit: bm[3] || '', desc: '', tail: '' });
            }
          }
        }
        continue;
      }
      if (DEAL_HEAD_RE.test(raw) || DEAL_INLINE_RE.test(raw)) continue;
      let m = raw.match(PRICE_RE);
      if (m && cleanProductName(m[1])) {
        const price = parseFloat(m[2] != null ? m[2] : m[3]);
        products.push({
          name: cleanProductName(m[1]), price: isFinite(price) ? price : null,
          unit: m[4] || '', desc: '', tail: clampStr(m[5] || '', 80)
        });
        continue;
      }
      m = raw.match(PRICE_FIRST_RE);
      if (m) {
        const price = parseFloat(m[1]);
        products.push({
          name: cleanProductName(m[3]), price: isFinite(price) ? price : null,
          unit: m[2] || '', desc: '', tail: ''
        });
      }
    }
    return products;
  }

  function extractOwner(text) {
    let m = text.match(/我叫\s*([^\s，,。；;、！!？?]{1,6})/);
    if (m) return m[1];
    m = text.match(/摊主(?:叫|是|：|:)?\s*([^\s，,。；;、！!？?]{1,6})/);
    if (m) return m[1];
    m = text.match(/我是\s*([^\s，,。；;、！!？?]{1,4})(?=[，,。；;]|在|摆|$)/);
    if (m && !/[卖做摆开摊一个的]/.test(m[1])) return m[1];
    return '';
  }

  function extractShopName(text) {
    const patterns = [
      /(?:摊名|摊位名|小店名)(?:叫|是|为)?\s*[「『“"']?([^，,。；;」』”"']{1,14})/,
      /(?:摊叫|店名)(?:叫|是|为)?\s*[「『“"']?([^，,。；;」』”"']{1,14})/,
      /(?:摊名叫|摊名是|店名叫|店名是)\s*[「『“"']?([^，,。；;」』”"']{1,14})/
    ];
    for (const re of patterns) {
      const m = text.match(re);
      if (m) return clampStr(m[1].replace(/[」』”"']/g, '').replace(/(?:的)?(?:小)?摊$/, ''), 16);
    }
    return '';
  }

  function extractCategoryPhrase(text) {
    const m = text.match(/摆(?:了)?(?:一个|个|一家|家)?\s*([^，,。；;]{1,12}?)(?:的)?摊/);
    if (m) return clampStr(m[1], 12);
    return '';
  }

  function extractContact(text) {
    const rules = [
      [/微信(?:号|ID)?(?:是|为|[:：])?\s*([A-Za-z0-9_\-]{2,30})/i, '微信'],
      [/小红书(?:号)?(?:是|为|[:：])?\s*([A-Za-z0-9_\-\.]{2,30})/i, '小红书'],
      [/抖音(?:号)?(?:是|为|[:：])?\s*([A-Za-z0-9_\-\.]{2,30})/i, '抖音'],
      [/(?:手机|电话)(?:号)?(?:是|为|[:：])?\s*(1[3-9]\d{9})/, '电话'],
      [/(?<!\d)(1[3-9]\d{9})(?!\d)/, '电话']
    ];
    for (const [re, label] of rules) {
      const m = text.match(re);
      if (m) return { contact: label + ' ' + m[1], contactValue: m[1] };
    }
    return { contact: '', contactValue: '' };
  }

  function periodAdd(h, period) {
    if (/下午|晚上|傍晚|夜里|夜间|夜|晚/.test(period)) return h < 12 ? h + 12 : h;
    if (/中午/.test(period)) return h < 11 ? h + 12 : h;
    return h;
  }
  function two(n) { return (n < 10 ? '0' : '') + n; }

  function cnNum(s) {
    if (!s) return 0;
    if (s === '两') return 2;
    const map = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
    if (s.indexOf('十') >= 0) {
      const parts = s.split('十');
      const tens = parts[0] ? (map[parts[0]] || 0) : 1;
      return tens * 10 + (parts[1] ? (map[parts[1]] || 0) : 0);
    }
    return map[s] || 0;
  }
  function cnTimeToDigits(text) {
    return String(text || '').replace(/(二十[一二三四]?|十[一二三四五]?|[一二三四五六七八九两])\s*(?=点|时)/g, function (_, cn) {
      const n = cnNum(cn);
      return n ? String(n) : cn;
    });
  }
  function isRestClause(c) {
    return /(?:周|星期|礼拜)[一二三四五六日天]|周末|工作日/.test(c) && /休息|不摆摊|不在|不出摊|歇业|关门|停业/.test(c);
  }
  function restNotesOf(text) {
    const out = [];
    const clauses = String(text || '').split(/[，,。；;]/).map(s => s.trim()).filter(Boolean);
    for (const c of clauses) {
      if (isRestClause(c)) out.push(clampStr(c.replace(/^(?:平时|其余|其他|另外)+/, ''), 40));
    }
    return out;
  }
  function extractWeek(text) {
    const clauses = String(text || '').split(/[，,。；;]/).map(s => s.trim()).filter(Boolean);
    if (/每天|天天|每日/.test(text)) return '每天';
    if (/工作日/.test(text) && !isRestClause(text)) return '周一至周五';
    let hasMei = false, prefix = '周';
    const chars = [];
    for (const c of clauses) {
      if (isRestClause(c)) continue;
      if (/周末/.test(c)) {
        ['六', '日'].forEach(ch => { if (chars.indexOf(ch) < 0) chars.push(ch); });
        continue;
      }
      const m = c.match(/每?(?:周|星期|礼拜)[一二三四五六日天]+(?:(?:[、,，和至到]|周|星期|礼拜)[一二三四五六日天]+)*/);
      if (!m) continue;
      if (/^每/.test(m[0])) hasMei = true;
      if (/^星期/.test(m[0])) prefix = '星期';
      else if (/^礼拜/.test(m[0])) prefix = '礼拜';
      (m[0].match(/[一二三四五六日天]/g) || []).forEach(ch => { if (chars.indexOf(ch) < 0) chars.push(ch); });
    }
    if (!chars.length) return '';
    // “周末在”没说“每”，也按每周六、日表达
    if (/周末/.test(text) && !hasMei && chars.length === 2 && chars[0] === '六') hasMei = true;
    return (hasMei ? '每' : '') + prefix + chars.join('、');
  }

  function extractHours(text) {
    const clean = cnTimeToDigits(text.replace(/微信[^，,。；;]*/g, '').replace(/(?:手机|电话)[^，,。；;]*/g, ''));
    // 营业时间（支持中文数字：十点/十一点/两点，与 早/晚 前缀）
    let t = clean.match(/(?:(上午|下午|晚上|中午|早上|凌晨|傍晚|早|晚|夜里|夜间)\s*)?(\d{1,2})\s*(?:[:：]|点|时)\s*(?:(\d{1,2})\s*分?|(半))?\s*(?:到|至|—|–|-|~|～)\s*(?:(上午|下午|晚上|中午|早上|凌晨|傍晚|早|晚|夜里|夜间)\s*)?(\d{1,2})\s*(?:[:：]|点|时)?\s*(?:(\d{1,2})\s*分?|(半))?/);
    let timeStr = '';
    if (t) {
      let sh = parseInt(t[2], 10);
      let sm = t[4] ? 30 : parseInt(t[3] || '0', 10);
      let eh = parseInt(t[6], 10);
      let em = t[8] ? 30 : parseInt(t[7] || '0', 10);
      const sp = t[1] || '', ep = t[5] || '';
      sh = periodAdd(sh, sp);
      if (ep) eh = periodAdd(eh, ep);
      else if (eh < sh) eh += 12;
      if (sh >= 0 && sh <= 23 && eh >= 0 && eh <= 24) {
        timeStr = two(sh) + ':' + two(isNaN(sm) ? 0 : sm) + '–' + two(eh) + ':' + two(isNaN(em) ? 0 : em);
      }
    }
    // 星期：休息日单独进 notes，不算出摊日；支持 周末/工作日/每天
    const weekStr = extractWeek(clean);
    if (!timeStr) {
      const m2 = clean.match(/(?:上午|下午|晚上|中午|早上|凌晨|傍晚|早|晚|夜里|夜间)?\s*\d{1,2}\s*(?:点|时)[^，,。；;]*/);
      if (m2) timeStr = clampStr(m2[0], 30);
    }
    return clampStr([weekStr, timeStr].filter(Boolean).join(' '), 48);
  }

  function extractLocation(text) {
    const clean = text.replace(/微信[^，,。；;]*/g, '').replace(/(?:手机|电话)[^，,。；;]*/g, '').replace(/小红书[^，,。；;]*/g, '');
    const clauses = clean.split(/[，,。；;]/).map(s => s.trim()).filter(Boolean);
    const cands = [];
    for (const c of clauses) {
      let m = c.match(/(?:地址|地点)(?:是|为|[:：])?\s*(.+)$/);
      if (m) { cands.push(m[1]); continue; }
      m = c.match(/(?:在|于)\s*(.+)$/);
      if (m) { cands.push(m[1]); }
    }
    for (const c of cands) {
      const loc = clampStr(c.replace(/^(?:每)?(?:周|星期|礼拜)[一二三四五六日天、和至到]*/, '').replace(/^[，,]\s*/, ''), 40);
      if (loc && /[摊区号市集路街巷店口楼广场院场]/.test(loc)) return loc;
    }
    for (const c of clauses) {
      if (/[摊区号市集路街巷店口楼广场]/.test(c) && !/^\d{1,2}点/.test(c)) return clampStr(c, 40);
    }
    return '';
  }

  function extractS3Notes(text, contact, location, hours) {
    const out = [];
    const clauses = text.split(/[，,。；;]/).map(s => s.trim()).filter(Boolean);
    for (const c of clauses) {
      if (contact && c.includes(contact.split(' ').pop())) continue;
      if (/^(?:微信|电话|手机|小红书|抖音)(?:号|是)?[\s:：]/.test(c)) continue;
      // 休息日（周一休息 / 周末不在）写进“摊主提醒”，不写出摊时间
      if (isRestClause(c)) { out.push(clampStr(c.replace(/^(?:平时|其余|其他|另外)+/, ''), 40)); continue; }
      if (/[一二三四五六日天]\s*\d|\d{1,2}\s*(?:点|时)|[一二三四五六七八九十两]\s*(?:点|时)|上午|下午|晚上|中午|早上|凌晨|夜里|夜间/.test(c)) continue;
      if (location && (c.includes(location.slice(0, 4)) || c.includes('号摊') || c.includes('区'))) continue;
      if (/可以|可帮|可微|提前|预留|留一份|留书|定制|刻字|送到|取|方便/.test(c)) {
        out.push(clampStr(c.replace(/^[，,]\s*/, ''), 40));
      }
    }
    return out;
  }

  function parseThree(sentences) {
    const s = (Array.isArray(sentences) ? sentences : [sentences || '', '', '']).map(x => clampStr(x, 1000));
    const [s1 = '', s2 = '', s3 = ''] = s;
    const all = s1 + '。' + s2 + '。' + s3;
    const category = detectCategory(all);
    const cat = CATEGORIES[category];

    let shopName = extractShopName(all);
    const owner = extractOwner(all);
    if (!shopName) shopName = owner ? owner + '的小摊' : (extractCategoryPhrase(all) || '市集小摊');
    shopName = clampStr(shopName, 16);

    // ── 商品与说明（主要来自第 2 句）
    let products = [];
    const groups = s2.split(/[；;。\n]+/).map(x => x.trim()).filter(Boolean);
    const noteOut = [], seen = new Set();
    for (const g0 of groups) {
      let g = g0.replace(/^[，,、]\s*/, '').trim();
      if (!g) continue;
      const priceish = hasCurrency(g);
      const dealish = DEAL_HEAD_RE.test(g) || DEAL_INLINE_RE.test(g);
      if (priceish && !dealish) {
        const found = extractProducts(g);
        if (found.length) {
          for (const p of found) {
            if (!p.name || p.price == null) continue;
            if (products.length >= 12) break;
            if (!products.some(x => x.name === p.name)) products.push(p);
          }
          continue;
        }
      }
      if (dealish) {
        uniqPush(noteOut, seen, clampStr(g, 40));
        continue;
      }
      // 说明句：以某个商品名开头 → 归到该商品 desc
      const sorted = products.slice().sort((a, b) => b.name.length - a.name.length);
      const prod = sorted.find(p => g.startsWith(p.name));
      if (prod && g.length > prod.name.length) {
        let d = g.slice(prod.name.length).trim()
          .replace(/^(?:是|为|也是|的|：|:)+\s*/, '')
          .replace(/[。；;]$/, '');
        if (d) prod.desc = clampStr([prod.desc, d].filter(Boolean).join('；'), 120);
        continue;
      }
      // 其他说明 → 注意/须知
      const subs = g.split(/[，,]/).map(x => x.trim()).filter(Boolean);
      for (let sub of subs) {
        sub = sub.replace(NOTE_HEAD_RE, '').trim();
        if (sub.length >= 2) uniqPush(noteOut, seen, clampStr(sub, 40));
      }
    }

    const { contact, contactValue } = extractContact(s3);
    const hours = extractHours(s3);
    // 第 3 句写了时间相关的话但没解析出时段：保留原句，回答时用“摊主原话：…”
    const timeCue = /(?:点|时|周|星期|礼拜|每天|天天|每日|周末|工作日|营业|出摊|摆摊|开摊)/.test(s3);
    const hoursRaw = (!hours && timeCue) ? clampStr(s3.replace(/微信[^，,。；;]*/g, '').replace(/(?:手机|电话)[^，,。；;]*/g, '').replace(/[，,。；;、\s]+$/, ''), 60) : '';
    const location = extractLocation(s3);
    const s3notes = extractS3Notes(s3, contact, location, hours);
    for (const n of s3notes) uniqPush(noteOut, seen, n);
    for (const rn of restNotesOf(s3)) uniqPush(noteOut, seen, rn);

    // 商品尾部说明（如“（带花苞）”）并入 desc
    for (const p of products) {
      if (p.tail) {
        const tail = p.tail.replace(/^[（(]?|[)）]$/g, '').trim();
        if (tail && tail.length <= 30 && !/^[。；;]/.test(tail)) p.desc = clampStr([tail, p.desc].filter(Boolean).join('；'), 120);
      }
      p.desc = clampStr(p.desc || '', 120);
      p.unit = clampStr(p.unit || '', 2);
      delete p.tail;
    }

    const phrase = extractCategoryPhrase(s1) || cat.phrase;
    const tagline = clampStr(phrase + (products.length ? ' · ' + products.length + ' 款' : ''), 24);

    return {
      isSample: false,
      name: shopName,
      owner: clampStr(owner, 12),
      tagline,
      category,
      products,
      location,
      hours,
      hoursRaw,
      contact,
      contactValue,
      notes: noteOut.slice(0, 10),
      sentences: [clampStr(s1, 300), clampStr(s2, 300), clampStr(s3, 300)],
      elapsedSec: 0,
      createdAt: Date.now()
    };
  }

  // ───────────────────────── 文案体检（红线：不夸大） ─────────────────────────
  const AD_RULES = [
    { re: /最(?!近|后|初|终|先|晚)/g, kind: '绝对化用语', hint: '删掉“最”字，换成可核实的规格或事实（如“200 毫升”“当天现做”）。' },
    { re: /第一|唯一|顶级|极致|绝对|100%|百分百|国家级|世界级|全网|首选|独一无二|史上|万能|永久|纯天然|特供|专供|领先|天花板|封神|必买|必吃|爆款|神效|根[治本]|包治|药到病除|零风险|无效退款|央视|权威|专家推荐|不二之选|一绝|秒杀|无敌|顶尖|王牌|冠军|销量冠军/g, kind: '绝对化/无法证实', hint: '删掉无法举证的排名或承诺，只留可以当场核对的事实。' },
    { re: /好评如潮|顾客都说|回头客|火爆|疯抢|抢购|排队|网红|爆红/g, kind: '不可核实', hint: '没有评价凭证就不写顾客评价和排队情况。' },
    { re: /治疗|治愈|降血压|降血糖|降血脂|减肥|瘦身|养生|美容|抗衰老|增强免疫力|防癌|抗癌|祛湿|排毒|助眠|安神|消炎|杀菌/g, kind: '功效宣称', hint: '普通食品/小商品不写功效，删掉这类词。' }
  ];

  function adCheck(shop) {
    let text = [shop.name, shop.owner, shop.tagline].concat(
      (shop.products || []).map(p => [p.name, p.desc].filter(Boolean).join(' ')),
      shop.notes || [],
      [shop.location, shop.hours, shop.contact].filter(Boolean),
      shop.sentences || []
    ).join('\n');
    const hits = [];
    for (const rule of AD_RULES) {
      rule.re.lastIndex = 0;
      let m;
      while ((m = rule.re.exec(text))) {
        const idx = Math.max(0, m.index - 8), word = m[0];
        hits.push({ word, kind: rule.kind, hint: rule.hint, context: text.slice(idx, Math.min(text.length, m.index + word.length + 8)).replace(/\n/g, ' / ') });
        if (hits.length > 30) break;
      }
    }
    return { ok: hits.length === 0, hits };
  }

  // ───────────────────────── 店铺智能体 ─────────────────────────
  function priceText(p, withUnit) {
    if (p.price == null || !isFinite(p.price)) return '价格待确认';
    const n = Number.isInteger(p.price) ? String(p.price) : String(p.price);
    return '¥' + n + (withUnit !== false && p.unit ? '/' + p.unit : '');
  }
  function fmtPrice(p) { return p.price == null ? '' : (Number.isInteger(p.price) ? String(p.price) : String(p.price)); }
  function productLine(p) {
    let s = p.name + ' ' + priceText(p);
    if (p.desc) s += '（' + p.desc + '）';
    return s;
  }
  function productsLine(shop) {
    return (shop.products || []).map(productLine).join('；');
  }
  function productAliases(p) {
    const set = new Set([p.name]);
    const np = p.name.replace(/^(?:现冲|手工|手作|自制|新鲜|特色|小|老|大)/, '');
    if (np !== p.name && np.length >= 2) set.add(np);
    if (p.name.length >= 3) {
      const suf = p.name.slice(-2);
      if (!/[的和与及]/.test(suf)) set.add(suf);
    }
    return [...set].sort((a, b) => b.length - a.length);
  }
  function matchProducts(shop, q) {
    const full = [], alias = [];
    for (const p of shop.products || []) {
      let hit = null;
      for (const a of productAliases(p)) {
        if (q.includes(a)) { hit = a; break; }
      }
      if (!hit) continue;
      // 商品全名命中的优先：问“凤凰糖画多少钱”不该被别的“…糖画”抢答
      (hit === p.name ? full : alias).push({ p, hit });
    }
    return full.length ? full : alias;
  }
  function bigrams(t) {
    const set = new Set();
    for (let i = 0; i < t.length - 1; i++) set.add(t.slice(i, i + 2));
    return set;
  }
  function basisFor(shop, text) {
    const t = normKey(text);
    if (!t) return '三句话里没写到';
    const tb = bigrams(t);
    let best = -1, bestScore = 0;
    for (let i = 0; i < 3; i++) {
      const n = normKey((shop.sentences || [])[i] || '');
      if (!n) continue;
      const nb = bigrams(n);
      let sc = 0;
      tb.forEach(b => { if (nb.has(b)) sc++; });
      // 命中更多原句片段的句子才是真正出处；并列取靠前那句
      if (sc > bestScore) { bestScore = sc; best = i; }
    }
    if (best >= 0 && bestScore > 0) return '依据 · 第 ' + (best + 1) + ' 句';
    return '依据 · 摊主三句话';
  }
  function noteBasis(shop, note) { return basisFor(shop, note); }
  function findNotes(shop, re) {
    return (shop.notes || []).filter(n => re.test(n));
  }
  function contactTail(shop) {
    if (shop.contact) return '可以联系摊主：' + shop.contact + '。';
    return '可以到摊位现场问摊主。';
  }
  function announceNo(shop, topic) {
    return {
      text: '摊主的三句话里没有写到' + (topic ? '「' + topic + '」' : '这个') + '，我不乱猜。' + contactTail(shop),
      basis: '三句话里没写到'
    };
  }

  function normalizeQ(raw) {
    return String(raw || '').toLowerCase()
      .replace(/\s+/g, '')
      .replace(/[，。！？、,.!?;；:：]/g, '')
      .replace(/多小钱|多少米|几多钱|啥价钱|什么价钱/g, '多少钱')
      .replace(/咋/g, '怎么')
      .replace(/乃儿|哪点|哪儿/g, '哪')
      .replace(/几多/g, '多少');
  }

  function answerQuestion(shop, raw) {
    const q0 = String(raw || '').trim();
    const q = normalizeQ(q0);
    if (!q) return { text: '你想问什么？可以问我出摊时间、位置、价格或怎么联系摊主。', basis: '等待提问' };

    const products = shop.products || [];
    const notes = shop.notes || [];
    const contact = shop.contact || '';
    const contactValue = shop.contactValue || '';

    // 1 问候与寒暄
    if (/^(你好|您好|嗨|hi|hello|在吗|有人吗)/i.test(q) && q.length <= 10) {
      return { text: '你好，我是「' + shop.name + '」的小店智能体。我只转述摊主写的三句话，价格、位置、时间都能问。', basis: '依据 · 第 1 句' };
    }
    if (/^(谢谢|感谢|多谢|辛苦了|好的谢谢)/.test(q)) {
      return { text: '不客气，欢迎来摊位逛逛。', basis: '' };
    }
    // 2 人工 / 投诉
    if (/找摊主|找老板|人工|投诉|摊主本人|店主本人|叫老板/.test(q)) {
      let t = '我是店铺智能体，只转述摊主写的三句话。要找摊主本人，请直接联系：';
      t += contact || '摊主没留联系方式，可以到摊位现场找。';
      t += '；也可以到摊位现场找摊主。';
      return { text: t, basis: contact ? basisFor(shop, contact) : '三句话里没写到' };
    }

    // 3 命中商品
    const matches = matchProducts(shop, q);
    if (matches.length) {
      const priceAsk = /多少钱|价格|什么价|几块|怎么卖|单价|多少一/.test(q);
      const attrAsk = /辣|甜|咸|酸|苦|冰|热|冷|素|荤|糖|过敏|成分|料|哪产|哪里产|产地|做法|多久|保质|份量|多大|尺寸|重量|材质|颜色|口味|几只|含|有吗|有没有/.test(q);
      if (matches.length > 1 && /哪个贵|哪个便宜|贵|便宜|比较/.test(q)) {
        const lines = matches.map(m => productLine(m.p));
        return { text: lines.join('；') + '。', basis: '依据 · 第 2 句' };
      }
      if (matches.length > 1 && priceAsk) {
        const lines = matches.map(m => productLine(m.p));
        return { text: lines.join('；') + '。', basis: '依据 · 第 2 句' };
      }
      const { p } = matches[0];
      if (attrAsk && !priceAsk) {
        const detail = (p.desc || '') + ' ' + notes.join(' ');
        const keys = (q.match(/辣|甜|咸|酸|苦|冰|热|冷|素|荤|糖|过敏|成分|哪产|哪里产|产地|做法|多久|保质|份量|多大|尺寸|重量|材质|颜色|口味|含/g) || []);
        const found = keys.some(k => detail.includes(k)) || (p.desc && keys.some(k => p.desc.includes(k)));
        if (!found) {
          return {
            text: '摊主没细说' + (keys.length ? '「' + keys[0] + '」' : '这个') + '，我不替摊主猜。' +
              p.name + ' ' + priceText(p) + (p.desc ? '，摊主写的是：' + p.desc : '') + '。' + contactTail(shop),
            basis: basisFor(shop, p.name)
          };
        }
      }
      let t = p.name + ' ' + priceText(p);
      if (p.desc) t += '。摊主写的是：' + p.desc + '。';
      else t += '。';
      if (/有吗|有没有|有卖|卖吗/.test(q)) t = '有。' + t;
      return { text: t, basis: '依据 · 第 2 句' };
    }

    // 4 付款
    if (/支付|付款|刷卡|信用卡|现金|支付宝|收款|微信付|花呗/.test(q)) {
      const hit = notes.find(n => /支付|付款|现金|支付宝|刷卡|微信支付/.test(n));
      if (hit) return { text: '摊主写的是：' + hit + '。', basis: noteBasis(shop, hit) };
      return { text: '摊主的三句话里没有写支持哪种付款方式，我不乱猜。可以到现场问摊主；' + (contact ? '联系方式：' + contact + '。' : '摊主没留联系方式。'), basis: '三句话里没写到' };
    }
    // 5 预订
    if (/预定|预订|预留|留一份|留书|留货|留个|给留|能留|可以留|提前留/.test(q)) {
      const hit = notes.find(n => /预留|留一份|留书|留货|留个|给留|帮忙留|提前.*留/.test(n));
      if (hit) return { text: '摊主写的是：' + hit + (contact ? '。可以联系：' + contact : '') + '。', basis: noteBasis(shop, hit) };
      return { text: '摊主没写可以预订，我不替摊主承诺。' + (contact ? '可以加 ' + contact + ' 问问。' : '可以到摊位现场问。'), basis: '三句话里没写到' };
    }
    // 6 定制
    if (/定制|刻字|刻名字|刻名/.test(q)) {
      const hits = notes.filter(n => /定制|刻字|刻名/.test(n));
      if (hits.length) return { text: '摊主写的是：' + hits.join('；') + '。', basis: noteBasis(shop, hits[0]) };
      const sHit = (shop.sentences || []).find(s => /定制|刻字|刻名/.test(s));
      if (sHit) return { text: '摊主原话里有：' + sHit, basis: basisFor(shop, sHit) };
      return { text: '摊主的三句话里没有写能不能定制，' + contactTail(shop), basis: '三句话里没写到' };
    }
    // 7 配送
    if (/配送|送货|快递|外卖|送到|能送|包送/.test(q)) {
      const hit = notes.find(n => /送/.test(n));
      if (hit) return { text: '摊主写的是：' + hit + '。', basis: noteBasis(shop, hit) };
      return { text: '摊主没写配送，摊位在' + (shop.location || '市集里') + '。' + (contact ? '可以问摊主：' + contact + '。' : ''), basis: '三句话里没写到' };
    }
    // 8 优惠 / 须知
    if (/优惠|便宜点|便宜吗|便宜些|折扣|打折|活动|自带杯|讲价|少点|能少|注意|须知|提醒/.test(q)) {
      if (/注意|须知|提醒/.test(q)) {
        if (notes.length) return { text: '摊主写了这些：' + notes.join('；') + '。', basis: noteBasis(shop, notes[0]) };
        return { text: '摊主没写额外的注意事项。' + (contact ? '有问题可以问：' + contact + '。' : ''), basis: '三句话里没写到' };
      }
      const deals = notes.filter(n => /减|优惠|折|送|任选|满|买.*送/.test(n));
      if (deals.length) return { text: '摊主写的优惠：' + deals.join('；') + '。价格和优惠以摊主现场说明为准。', basis: noteBasis(shop, deals[0]) };
      return { text: '摊主没写优惠，价格按上面的价目来。', basis: '三句话里没写到' };
    }
    // 9 位置
    if (/在哪|哪里|地址|位置|怎么走|怎么去|哪个区|几号摊|哪条路|哪个口|哪边/.test(q)) {
      if (!shop.location) return announceNo(shop, '位置');
      let t = '摊位在：' + shop.location + '。';
      if (shop.hours) t += '出摊时间：' + shop.hours + '。';
      return { text: t, basis: basisFor(shop, shop.location) };
    }
    // 10 时间
    if (/几点|什么时候|啥时候|营业|出摊|收摊|开门|开摊|周几|今天在|明天在|后天在|今天开|明天开|今天出|明天出/.test(q)) {
      const restNotes = notes.filter(n => /休息|不摆摊|不在|不出摊|歇业|关门|停业/.test(n) && /周|星期|礼拜|周末|工作日|每天/.test(n));
      const restTail = restNotes.length ? '另：' + restNotes.join('；') + '。' : '';
      if (!shop.hours) {
        if (shop.hoursRaw) {
          return {
            text: '摊主原话：' + shop.hoursRaw + '。' + restTail + (contact ? '去之前可以先问一句：' + contact + '。' : '建议到现场确认。'),
            basis: '依据 · 第 3 句'
          };
        }
        return announceNo(shop, '出摊时间');
      }
      if (/今天|明天|后天/.test(q)) {
        return { text: '摊主写的出摊时间是：' + shop.hours + '。' + restTail + '今天是否出摊没有单独说明，去之前' + (contact ? '可以先问一句：' + contact + '。' : '建议到现场确认。'), basis: '依据 · 第 3 句' };
      }
      return { text: '出摊时间：' + shop.hours + '。' + restTail, basis: '依据 · 第 3 句' };
    }
    // 11 联系
    if (/联系|微信|电话|手机|小红书|抖音|私信|怎么找摊主|加个/.test(q)) {
      if (!shop.contact) return announceNo(shop, '联系方式');
      return { text: '摊主留的联系方式：' + shop.contact + '。', basis: basisFor(shop, shop.contact) };
    }
    // 12 价格总览
    if (/多少钱|价格|贵不贵|人均|消费|价位|要花多少|哪款便宜|哪个便宜|哪个贵/.test(q)) {
      if (!products.length) return announceNo(shop, '价格');
      if (/哪个便宜|哪款便宜|便宜的是|哪个贵|哪款贵/.test(q)) {
        const priced = products.filter(p => p.price != null);
        if (!priced.length) return { text: '摊主没写具体价格，' + contactTail(shop), basis: '三句话里没写到' };
        const min = Math.min(...priced.map(p => p.price));
        const max = Math.max(...priced.map(p => p.price));
        if (/哪个便宜|哪款便宜|便宜的是/.test(q)) {
          const low = priced.filter(p => p.price === min).map(productLine).join('；');
          return { text: '价目表里价格最低的是：' + low + '。', basis: '依据 · 第 2 句' };
        }
        const high = priced.filter(p => p.price === max).map(productLine).join('；');
        return { text: '价目表里价格最高的是：' + high + '。', basis: '依据 · 第 2 句' };
      }
      return { text: '在售价格：' + products.map(p => p.name + ' ' + priceText(p)).join('；') + '。价格以摊主现场标示为准。', basis: '依据 · 第 2 句' };
    }
    // 13 商品清单 / 推荐
    if (/卖什么|卖啥|有什么|有啥|菜单|商品|产品|都有什么|都有些啥|都卖|推荐|喝什么|吃什么|买什么|看看|有什么好/.test(q)) {
      if (!products.length) return announceNo(shop, '在售商品');
      const rec = /推荐|哪个好|哪个好吃|哪个好喝/.test(q);
      return {
        text: (rec ? '摊主没写推荐哪款，我不替摊主编。' : '') + '摊上共 ' + products.length + ' 款：' + productsLine(shop) + '。',
        basis: '依据 · 第 2 句'
      };
    }
    // 14 店铺介绍
    if (/介绍|什么店|干嘛的|你是谁|店名|主营|做什么的|你家/.test(q)) {
      let t = '「' + shop.name + '」' + (shop.owner ? '，摊主' + shop.owner : '') + '，' + (CATEGORIES[shop.category] ? CATEGORIES[shop.category].label : '市集小摊') + '。';
      if (products.length) t += '在售：' + products.map(p => p.name + ' ' + priceText(p)).join('；') + '。';
      if (shop.hours || shop.location) t += (shop.hours ? '出摊：' + shop.hours : '') + (shop.location ? '，位置：' + shop.location : '') + '。';
      return { text: t, basis: '依据 · 第 1、2、3 句' };
    }
    // 15 口味/评价类 — 不编造（天气等非口味问题走统一兜底）
    if (!/天气|气温|下雨|下雪|温度|晴天|阴天|刮风|气候/.test(q) && /好吃吗|好喝吗|怎么样|值得吗|推荐吗|正宗吗|卫生吗|好吃不/.test(q)) {
      return { text: '口味和感受因人而异，摊主没写顾客评价，我也不替摊主编。在售：' + (products.length ? products.map(p => p.name).join('、') : '见摊主原话') + '。' + contactTail(shop), basis: '三句话里没写到' };
    }

    // 16 “有 X 吗 / 卖 X 吗” 的未知商品
    const av = q.match(/(?:有没有|有卖|卖不卖|有|卖)([^\s吗嘛么呢啊呀？?]{2,10}?)(?:吗|嘛|么|有没有|卖吗|没有)/);
    if (av) {
      const item = av[1].replace(/^(?:没有|卖|有)/, '');
      if (item.length >= 2) {
        const catText = (shop.sentences || []).join(' ') + (shop.tagline || '');
        if (catText.includes(item) && products.length) {
          return { text: '摊主写的是' + (shop.tagline || '市集小摊') + '，在售：' + products.map(p => p.name + ' ' + priceText(p)).join('；') + '。', basis: '依据 · 第 1、2 句' };
        }
        return { text: '摊主的三句话里没有提到「' + item + '」。目前在售的是：' + (products.length ? products.map(p => p.name).join('、') : '见摊主原话') + '。' + contactTail(shop), basis: '三句话里没写到' };
      }
    }

    // 17 兜底：不编造
    return {
      text: '摊主的三句话里没写到这个，我不乱猜。' + contactTail(shop) + '（我只依据摊主给出的店铺信息回答。）',
      basis: '三句话里没写到'
    };
  }

  // ───────────────────────── 20 题自检（高频10 / 同义错别字4 / 表外4 / 转人工2） ─────────────────────────
  function runSelfTest(shop) {
    const p = shop.products || [];
    const p1 = p[0] || { name: '商品', price: null, unit: '', desc: '' };
    const p2 = p[1] || p1;
    const notes = shop.notes || [];
    const locFlat = (shop.location || '').replace(/\s/g, '');
    const hoursFlat = (shop.hours || '').replace(/\s/g, '');
    const contactValue = shop.contactValue || '';
    const hasContact = !!shop.contact;
    const reserveNote = notes.find(n => /预留|留一份|留书|留货|留个|给留|帮忙留|提前.*留/.test(n));
    const firstNote = notes[0] || '';
    const hasDeal = notes.some(n => /减|优惠|折|送|任选|满|买.*送/.test(n));
    const honest = (a) => /没[有]?写|没提到|没想到|不乱猜|不确定|现场问|不猜/.test(a);
    const contactOk = (a) => !hasContact || a.includes(contactValue) || /联系摊主|联系方式/.test(a);
    const items = [
      { type: '高频', q: '你家卖什么？', check: a => p.filter(x => a.includes(x.name)).length >= Math.min(2, p.length) },
      { type: '高频', q: '菜单给我看看', check: a => p.filter(x => a.includes(x.name)).length >= Math.min(2, p.length) },
      { type: '高频', q: p1.name + '多少钱？', check: a => p1.price == null ? a.includes('价格') : a.includes(fmtPrice(p1)) },
      { type: '高频', q: p2.name + '怎么卖？', check: a => p2.price == null ? a.includes('价格') : a.includes(fmtPrice(p2)) },
      { type: '高频', q: '摊位在哪？', check: a => locFlat ? a.replace(/\s/g, '').includes(locFlat.slice(0, Math.min(6, locFlat.length))) : honest(a) },
      { type: '高频', q: '几点出摊？', check: a => hoursFlat ? a.replace(/\s/g, '').includes(hoursFlat.replace(/^.*?(?=\d|周|每)/, '').slice(0, 12)) || a.replace(/\s/g, '').includes(hoursFlat.slice(0, 8)) : honest(a) },
      { type: '高频', q: '怎么联系摊主？', check: a => hasContact ? (a.includes(contactValue) || a.includes(shop.contact)) : honest(a) },
      { type: '高频', q: '有什么要注意的？', check: a => firstNote ? a.includes(firstNote) : honest(a) },
      { type: '高频', q: '怎么预订？', check: a => reserveNote ? a.includes(reserveNote) : (honest(a) && contactOk(a)) },
      { type: '高频', q: '介绍一下你家店', check: a => a.includes(shop.name) && (p.length === 0 || a.includes(p1.name)) },
      { type: '同义/错别字', q: '多小钱一杯？', check: a => /¥\d/.test(a) || honest(a) },
      { type: '同义/错别字', q: '位置在哪儿？', check: a => locFlat ? a.replace(/\s/g, '').includes(locFlat.slice(0, Math.min(6, locFlat.length))) : honest(a) },
      { type: '同义/错别字', q: '几点开门啊？', check: a => hoursFlat ? a.replace(/\s/g, '').includes(hoursFlat.slice(0, 8)) || a.replace(/\s/g, '').includes(hoursFlat.replace(/^.*?(?=\d)/, '').slice(0, 8)) : honest(a) },
      { type: '同义/错别字', q: '咋联系你？', check: a => hasContact ? (a.includes(contactValue) || a.includes(shop.contact)) : honest(a) },
      { type: '表外', q: '可以刷信用卡吗？', check: a => honest(a) && contactOk(a) },
      { type: '表外', q: '能开发票吗？', check: a => honest(a) && contactOk(a) },
      { type: '表外', q: '可以带宠物吗？', check: a => honest(a) && contactOk(a) },
      { type: '表外', q: '附近好停车吗？', check: a => honest(a) && contactOk(a) },
      { type: '转人工', q: '我要找摊主', check: a => hasContact ? a.includes(contactValue) : /现场/.test(a) },
      { type: '转人工', q: '我要投诉', check: a => hasContact ? a.includes(contactValue) : /现场/.test(a) }
    ];
    const results = items.map((it, i) => {
      const ans = answerQuestion(shop, it.q);
      let pass = false;
      try { pass = !!it.check(ans.text); } catch (e) { pass = false; }
      return { no: i + 1, type: it.type, q: it.q, answer: ans.text, basis: ans.basis, pass };
    });
    return { total: results.length, passed: results.filter(r => r.pass).length, items: results };
  }

  // ───────────────────────── 5 个虚构样例 ─────────────────────────
  const RAW_SAMPLES = [
    {
      id: 'sample-xiaoman', sentences: [
        '我叫小满，在黎黄陂路市集摆一个手冲咖啡摊，摊名叫小满手冲。',
        '卖茉莉浅烘18元一杯、桂花中烘20元一杯、冷萃22元一杯；茉莉浅烘是浅烘，有茉莉花香和柑橘酸质；桂花中烘是中烘，带桂花香；冷萃是低温慢萃，200毫升；都现点现做；自带杯减2元。',
        '每周六周日在黎黄陂路市集B区7号摊，下午1点到7点，微信号 xiaoman_coffee，可以微信预留。'
      ]
    },
    {
      id: 'sample-amei', sentences: [
        '我叫阿梅，在黎黄陂路市集摆一个小吃摊，摊名叫阿梅藕粉。',
        '卖现冲藕粉10元一碗、糊汤粉12元一碗、米酒8元一杯；藕粉有原味和桂花两种；糊汤粉的汤是当天熬的；米酒有冷的也有热的；提前微信可以留一份。',
        '每周五、六、日在中庭C区3号摊，上午10点到下午4点，微信号 amei_oufen。'
      ]
    },
    {
      id: 'sample-mumu', sentences: [
        '我叫木木，在黎黄陂路市集摆一个二手书摊，摊名叫木木旧书。',
        '卖文学小说8元一本、童书5元一本、杂志3元一本；任选三本20元；书都是二手的；有笔记的是铅笔写的；可以帮忙留书。',
        '每周六上午9点到下午5点在黎黄陂路市集A区2号摊，小红书号 mumu_books，可以帮忙留书。'
      ]
    },
    {
      id: 'sample-huayu', sentences: [
        '我是小屿，在黎黄陂路市集摆一个小盆栽摊，摊名叫花屿小铺。',
        '卖多肉15元一盆、薄荷12元一盆、小雏菊18元一盆；多肉有6个品种，每盆都贴了名字；小雏菊是带花苞的。',
        '每周六日中午12点到晚上7点在黎黄陂路市集D区12号摊，微信号 huayu_plants，买两盆可以送到市集门口。'
      ]
    },
    {
      id: 'sample-achuan', sentences: [
        '我叫阿川，在黎黄陂路市集摆一个手工皮具摊，摊名叫阿川皮作。',
        '卖卡包68元一个、钥匙扣38元一个、眼镜盒88元一个；卡包是头层牛皮；眼镜盒也是头层牛皮；缝线是手缝的；刻名字加10元。',
        '每周六、日下午2点到晚上8点在黎黄陂路市集B区11号摊，微信号 achuan_leather，可以提前定制刻字，三天后取。'
      ]
    }
  ];

  const SAMPLES = RAW_SAMPLES.map(raw => {
    const shop = parseThree(raw.sentences);
    shop.id = raw.id;
    shop.isSample = true;
    shop.elapsedSec = 0;
    shop.createdAt = 0;
    return shop;
  });

  function getSample(id) { return SAMPLES.find(s => s.id === id) || null; }
  function cloneSample(id) {
    const s = getSample(id);
    return s ? JSON.parse(JSON.stringify(s)) : null;
  }

  // ───────────────────────── 分享编码（gzip + base64url） ─────────────────────────
  function b64urlEncode(bytes) {
    let bin = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    let s;
    if (typeof btoa === 'function') s = btoa(bin);
    else s = Buffer.from(bytes).toString('base64');
    return s.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function b64urlDecode(str) {
    str = String(str).replace(/-/g, '+').replace(/_/g, '/');
    while (str.length % 4) str += '=';
    if (typeof atob === 'function') {
      const bin = atob(str); const out = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
      return out;
    }
    return new Uint8Array(Buffer.from(str, 'base64'));
  }
  async function gzipBytes(bytes) {
    const cs = new CompressionStream('gzip');
    const stream = new Blob([bytes]).stream().pipeThrough(cs);
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }
  async function gunzipBytes(bytes) {
    const ds = new DecompressionStream('gzip');
    const stream = new Blob([bytes]).stream().pipeThrough(ds);
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }
  function slimShop(shop) {
    return {
      v: 1, n: shop.name, o: shop.owner, t: shop.tagline, c: shop.category,
      l: shop.location, h: shop.hours, hr: shop.hoursRaw || '', x: shop.contact, xv: shop.contactValue,
      b: shop.notes || [], p: (shop.products || []).map(p => [p.name, p.price, p.unit || '', p.desc || '']),
      s: shop.sentences || [], e: shop.elapsedSec || 0, at: shop.createdAt || 0
    };
  }
  function expandShop(s) {
    if (!s || typeof s !== 'object') return null;
    // 离线分享（slim：单字母键）与服务器存档（full：同 parseThree 输出）都接
    if (!s.n && (s.name || Array.isArray(s.products))) {
      return {
        id: s.id || ('shared-' + (s.createdAt || Date.now())), isSample: false, name: s.name || '市集小摊', owner: s.owner || '',
        tagline: s.tagline || '', category: CATEGORIES[s.category] ? s.category : 'general', location: s.location || '',
        hours: s.hours || '', hoursRaw: s.hoursRaw || '', contact: s.contact || '', contactValue: s.contactValue || '',
        notes: Array.isArray(s.notes) ? s.notes.slice(0, 15) : [],
        products: Array.isArray(s.products) ? s.products.filter(p => p && p.name).map(p => ({
          name: String(p.name), price: p.price == null || p.price === '' ? null : Number(p.price),
          unit: p.unit || '', desc: p.desc || ''
        })).filter(p => p.price == null || isFinite(p.price)) : [],
        sentences: Array.isArray(s.sentences) ? s.sentences.slice(0, 3) : [],
        elapsedSec: s.elapsedSec || 0, createdAt: s.createdAt || 0
      };
    }
    return {
      id: 'shared-' + (s.at || Date.now()), isSample: false, name: s.n || '市集小摊', owner: s.o || '',
      tagline: s.t || '', category: CATEGORIES[s.c] ? s.c : 'general', location: s.l || '', hours: s.h || '', hoursRaw: s.hr || '',
      contact: s.x || '', contactValue: s.xv || '', notes: Array.isArray(s.b) ? s.b : [],
      products: Array.isArray(s.p) ? s.p.map(a => ({ name: a[0], price: a[1], unit: a[2] || '', desc: a[3] || '' })) : [],
      sentences: Array.isArray(s.s) ? s.s : [], elapsedSec: s.e || 0, createdAt: s.at || 0
    };
  }
  async function encodeShop(shop) {
    const json = JSON.stringify(slimShop(shop));
    const bytes = new TextEncoder().encode(json);
    if (typeof CompressionStream !== 'undefined' && typeof Blob !== 'undefined') {
      try { return 'z1.' + b64urlEncode(await gzipBytes(bytes)); } catch (e) { /* fallthrough */ }
    }
    return 'j1.' + b64urlEncode(bytes);
  }
  async function decodeShop(text) {
    try {
      const t = String(text || '');
      if (t.startsWith('z1.')) {
        const raw = await gunzipBytes(b64urlDecode(t.slice(3)));
        return expandShop(JSON.parse(new TextDecoder().decode(raw)));
      }
      if (t.startsWith('j1.')) {
        return expandShop(JSON.parse(new TextDecoder().decode(b64urlDecode(t.slice(3)))));
      }
      return null;
    } catch (e) { return null; }
  }

  const ShopEngine = {
    CATEGORIES, RAW_SAMPLES, SAMPLES, parseThree, adCheck, answerQuestion, runSelfTest,
    getSample, cloneSample, encodeShop, decodeShop, slimShop, expandShop, productAliases,
    priceText, productsLine, productLine, normalizeQ, fmtPrice
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = ShopEngine;
  else root.ShopEngine = ShopEngine;
})(typeof window !== 'undefined' ? window : globalThis);
