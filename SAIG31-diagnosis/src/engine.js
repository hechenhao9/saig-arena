/*
 * SAIG #31 企业 AI 转型快速诊断 · 规则引擎 (UMD)
 * 纯本地、零依赖：10 题对话 → 现状 / 3 个智能体建议 / 工期 / 价格区间 / 可下载报告
 * 价格口径与来源见 PRICE_BASIS；所有企业样例均为虚构演示数据。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DiagEngine = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var VERSION = '1.1.0';

  /* ============================== 1. 问题（固定 10 问，顺序即对话顺序） ============================== */
  var QUESTIONS = [
    {
      id: 'industry', group: '业务', q: '贵司属于哪个行业？', why: '不同行业先做的场景不一样，后面的建议会按行业筛选。',
      options: [
        { v: 'manufacturing', label: '制造业', kw: ['制造', '工厂', '生产', '零部件', '机械', '设备', '化工', '材料', '电子', '汽车'] },
        { v: 'retail', label: '零售 / 连锁门店', kw: ['零售', '连锁', '便利店', '商超', '超市', '百货', '专卖店'] },
        { v: 'food', label: '餐饮门店', kw: ['餐饮', '餐厅', '饭店', '咖啡', '奶茶', '小吃', '火锅', '烘焙', '面馆'] },
        { v: 'service', label: '专业服务（财税 / 咨询 / 律所等）', kw: ['财税', '会计', '咨询', '律师', '律所', '设计', '代理', '培训', '人力', '专业服务'] },
        { v: 'other', label: '其他行业', kw: ['其他', '其它', '物流', '农业', '建筑', '贸易', '电商'] }
      ]
    },
    {
      id: 'size', group: '业务', q: '贵司大概多少人？', why: '规模决定入口数量、维护人手和交付节奏。',
      options: [
        { v: 's50', label: '50 人以内', kw: ['50', '几十', '十来个', '十几', '小团队', '不到50'] },
        { v: 's200', label: '51–200 人', kw: ['51', '100', '一百', '五十多', '100多', '一百多'] },
        { v: 's1000', label: '201–1000 人', kw: ['201', '200', '300', '500', '八百', '几百', '两百', '200多', '三百'] },
        { v: 'sbig', label: '1000 人以上', kw: ['1000', '一千', '两千', '上万', '上千', '5000', '万人'] }
      ]
    },
    {
      id: 'pain', group: '业务', q: '你现在最想先解决哪一个问题？', why: '只选一个最想先解决的；报告只把它排第一，其他留到后面。',
      options: [
        { v: 'service', label: '客服 / 售前重复回答多', kw: ['客服', '售前', '咨询多', '重复回答', '重复问题', '问得多', '售后咨询'] },
        { v: 'quote', label: '报价、方案书做得慢', kw: ['报价', '方案书', '投标', '标书', '算价', '出方案'] },
        { v: 'knowledge', label: '内部知识找不到，新人上手慢', kw: ['知识', '找不到', '新人', '上手', '培训', '文档', '制度', '查资料'] },
        { v: 'ticket', label: '售后工单分派、跟进乱', kw: ['工单', '派单', '维修', '报修', '售后跟进', '跟进乱'] },
        { v: 'lead', label: '销售线索跟进容易漏', kw: ['线索', '销售跟进', '客户跟进', '漏跟', '商机'] },
        { v: 'report', label: '经营数据汇总慢（日报 / 周报）', kw: ['日报', '周报', '报表', '数据汇总', '月度报表', '经营数据', '汇总慢'] }
      ]
    },
    {
      id: 'volume', group: '业务', q: '这类事情每月大概发生多少次？', why: '量级用来算月运行成本，也决定首版要不要做批处理。',
      options: [
        { v: 'v100', label: '100 次以内', kw: ['100以内', '100 以内', '不到100', '不到 100', '很少', '几十次', '50次'] },
        { v: 'v500', label: '100–500 次', kw: ['100-500', '100–500', '100到500', '300', '200', '三百', '两百'] },
        { v: 'v2000', label: '500–2000 次', kw: ['500-2000', '500–2000', '500到2000', '1000', '一千', '八百', '一千五', '1500'] },
        { v: 'vbig', label: '2000 次以上', kw: ['2000以上', '2000 以上', '每天很多', '几千', '上万', '3000', '5000'] },
        { v: 'vunk', label: '不清楚', kw: ['不清楚', '不知道', '没统计', '说不清', '没算过'] }
      ]
    },
    {
      id: 'data', group: '数据', q: '相关的资料、问答、历史记录现在在哪？', why: '资料在哪，决定人天里“资料整理”占多少。',
      options: [
        { v: 'kb', label: '已经整理成文档 / 知识库', kw: ['知识库', '整理好', '已整理', '文档库', 'faq', '成册', '规范', '手册'] },
        { v: 'scattered', label: '散落在群聊、网盘、个人电脑', kw: ['散落', '群聊', '网盘', '个人电脑', '电脑里', '到处', '分布', '聊天记录'] },
        { v: 'systems', label: '在业务系统里（ERP / CRM / 工单等）', kw: ['erp', 'crm', '工单系统', '系统里', '数据库', '业务系统'] },
        { v: 'none', label: '基本没有归档', kw: ['没有归档', '没归档', '没有整理', '基本没有', '没有资料', '空白'] },
        { v: 'unk', label: '不清楚', kw: ['不清楚', '不知道', '说不清'] }
      ]
    },
    {
      id: 'platform', group: '数据', q: '员工日常在哪个平台上协作？', why: '入口放在员工每天用的地方，才会有人用。',
      options: [
        { v: 'wecom', label: '企业微信', kw: ['企业微信', '企微', 'wecom'] },
        { v: 'dingtalk', label: '钉钉', kw: ['钉钉', 'dingtalk'] },
        { v: 'feishu', label: '飞书', kw: ['飞书', 'lark', 'feishu'] },
        { v: 'web', label: '有自己的网站 / 小程序', kw: ['网站', '小程序', '官网', '公众号', '自有平台', 'app'] },
        { v: 'none', label: '没有统一平台', kw: ['没有统一', '没有平台', '微信群', '个人微信', '不统一', '都没有', '没有'] }
      ]
    },
    {
      id: 'systems', group: '数据', q: '业务系统（ERP / CRM / 工单等）能对接吗？', why: '有没有接口，直接决定要不要人工导表、以及对接人天。',
      options: [
        { v: 'readonly', label: '有系统，可提供只读接口', kw: ['只读', '查询接口', '读接口', '能查询', '接口查询'] },
        { v: 'readwrite', label: '有系统，读写都要走审批', kw: ['读写', '写入', '审批', '回写', '能下单', '能修改'] },
        { v: 'noapi', label: '有系统，但没有接口', kw: ['没有接口', '没接口', '无接口', '不能对接', '导表', '导出', 'excel', '表格导出'] },
        { v: 'nosys', label: '基本没有业务系统', kw: ['没有系统', '没系统', '无系统', '没有业务系统', '基本没系统', '手工记账'] },
        { v: 'unk', label: '不清楚', kw: ['不清楚', '不知道'] }
      ]
    },
    {
      id: 'boundary', group: '边界', q: '数据能不能出内网？', why: '数据边界决定部署方式、工期，也直接影响价格。',
      options: [
        { v: 'cloud', label: '可以用公有云大模型 API', kw: ['公有云', '可以出网', '能出网', '可以上云', 'saas', '云端', '上云'] },
        { v: 'private', label: '必须私有化部署', kw: ['私有化', '本地部署', '本地化', '内网部署', '不出网', '不能出网', '不能出内网', '离线', '必须内网'] },
        { v: 'hybrid', label: '混合：脱敏后可出内网', kw: ['混合', '脱敏'] },
        { v: 'unk', label: '不清楚，需要建议', kw: ['不清楚', '不知道', '不确定', '没定'] }
      ]
    },
    {
      id: 'budget', group: '预算', q: '预算和启动节奏大概是哪一种？', why: '预算闸门会直接告诉你：现在能启动几个，哪一个需要收窄。',
      options: [
        { v: 'b5', label: '≤ 5 万，1 个月内先试点', kw: ['5万', '五万', '5 万', '5万以内', '试点', '一个月', '1个月'] },
        { v: 'b15', label: '5–15 万，1–3 个月', kw: ['5-15', '5–15', '5到15', '10万', '十万', '15万', '8万'] },
        { v: 'b30', label: '15–30 万，3 个月内', kw: ['15-30', '15–30', '15到30', '20万', '二十万', '30万', '三十万'] },
        { v: 'b40', label: '30 万以上，系统改造', kw: ['30万以上', '30 万以上', '50万', '五十万', '100万', '百万', '系统改造'] },
        { v: 'b0', label: '预算未定，先看方案', kw: ['未定', '不确定', '没定', '先看方案', '不知道', '不清楚', '没有预算'] }
      ]
    },
    {
      id: 'team', group: '协作', q: '谁可以配合这个项目？', why: '谁配合，决定能不能按期联调和验收。',
      options: [
        { v: 'both', label: '业务负责人 + IT 都有人', kw: ['都有人', '都有', '业务和it', '业务+it', 'it和业务', '业务负责人和it', '两边都有'] },
        { v: 'biz', label: '只有业务负责人', kw: ['只有业务', '只有业务负责人', '业务负责人', '业务一个人'] },
        { v: 'it', label: '只有 IT', kw: ['只有it', '只有 it', '只有技术', '只有it人员'] },
        { v: 'boss', label: '暂时只有老板 / 还不确定', kw: ['老板', '不确定', '还不确定', '只有我', '暂时', '没人'] }
      ]
    }
  ];

  // 打字回答里的中文数字 → 阿拉伯数字（常见口语，够用即可）
  function cn2num(t) {
    var map = [
      ['一千多', ' 1200 '], ['一千', ' 1000 '], ['两千多', ' 2500 '], ['两千', ' 2000 '],
      ['两百多', ' 250 '], ['二百多', ' 250 '], ['一百多', ' 150 '], ['一百', ' 100 '],
      ['两百', ' 200 '], ['二百', ' 200 '], ['五百', ' 500 '], ['三百', ' 300 '],
      ['五十', ' 50 '], ['四十', ' 40 '], ['三十', ' 30 '], ['二十', ' 20 '],
      ['几十', ' 30 '], ['十来个', ' 12 '], ['十几', ' 15 '], ['上千', ' 1500 '], ['上万', ' 10000 ']
    ];
    var s = t;
    for (var i = 0; i < map.length; i++) s = s.split(map[i][0]).join(map[i][1]);
    return s;
  }
  function numbers(t) {
    var m = String(t).match(/\d+(?:\.\d+)?/g) || [];
    return m.map(Number).filter(function (n) { return isFinite(n); });
  }

  function norm(t) { return String(t == null ? '' : t).trim().toLowerCase().replace(/\s+/g, ' '); }
  function qById(id) { for (var i = 0; i < QUESTIONS.length; i++) if (QUESTIONS[i].id === id) return QUESTIONS[i]; return null; }
  function optOf(id, v) {
    var q = qById(id); if (!q) return null;
    for (var i = 0; i < q.options.length; i++) if (q.options[i].v === v) return q.options[i];
    return null;
  }
  function labelOf(id, v) { var o = optOf(id, v); return o ? o.label : '—'; }

  // 把一句自然语言映射到一个选项；匹配不上返回 null（界面提示改选按钮）
  function parseAnswer(id, text) {
    var t = norm(text); if (!t) return null;
    var q = qById(id); if (!q) return null;
    var o, i;

    if (id === 'size') {
      if (/201\s*[–\-~到]\s*1000|51\s*[–\-~到]\s*200|50\s*(?:人)?\s*以内|不到\s*50/.test(t)) {
        if (/201\s*[–\-~到]\s*1000/.test(t)) o = optOf(id, 's1000');
        else if (/51\s*[–\-~到]\s*200/.test(t)) o = optOf(id, 's200');
        else o = optOf(id, 's50');
        return { value: o.v, label: o.label };
      }
      var ns = numbers(cn2num(t));
      if (ns.length) {
        var n = Math.max.apply(null, ns);
        if (n > 1000 || /(?:1000|一千)\s*(?:多|人)?\s*(?:以上|\+)/.test(t)) o = optOf(id, 'sbig');
        else if (n > 200) o = optOf(id, 's1000');
        else if (n > 50) o = optOf(id, 's200');
        else o = optOf(id, 's50');
        return { value: o.v, label: o.label };
      }
    }
    if (id === 'volume') {
      if (/不清楚|不知道|没统计|说不清|没算过/.test(t)) { o = optOf(id, 'vunk'); return { value: o.v, label: o.label }; }
      if (/500\s*[–\-~到]\s*2000|100\s*[–\-~到]\s*500/.test(t)) {
        if (/500\s*[–\-~到]\s*2000/.test(t)) o = optOf(id, 'v2000');
        else o = optOf(id, 'v500');
        return { value: o.v, label: o.label };
      }
      if (/2000\s*(?:次)?\s*以上|2000\s*多|超过\s*2000|几千|上万/.test(t)) { o = optOf(id, 'vbig'); return { value: o.v, label: o.label }; }
      var nv = numbers(cn2num(t));
      if (nv.length) {
        var n2 = Math.max.apply(null, nv);
        if (n2 > 2000) o = optOf(id, 'vbig');
        else if (n2 > 500) o = optOf(id, 'v2000');
        else if (n2 > 100) o = optOf(id, 'v500');
        else o = optOf(id, 'v100');
        return { value: o.v, label: o.label };
      }
    }
    if (id === 'budget') {
      if (/未定|不确定|没定|先看方案|不知道|不清楚|没有预算/.test(t)) { o = optOf(id, 'b0'); return { value: o.v, label: o.label }; }
      if (/30\s*万以上|三十万以上|五十万|50万|百万|100万/.test(t)) { o = optOf(id, 'b40'); return { value: o.v, label: o.label }; }
      var nb = numbers(cn2num(t));
      if (nb.length) {
        var n3 = Math.max.apply(null, nb);
        if (n3 <= 5) o = optOf(id, 'b5');
        else if (n3 <= 15) o = optOf(id, 'b15');
        else if (n3 <= 30) o = optOf(id, 'b30');
        else o = optOf(id, 'b40');
        return { value: o.v, label: o.label };
      }
    }
    for (i = 0; i < q.options.length; i++) {
      var ops = q.options[i];
      for (var k = 0; k < ops.kw.length; k++) {
        if (t.indexOf(ops.kw[k]) !== -1) return { value: ops.v, label: ops.label };
      }
    }
    return null;
  }

  /* ============================== 2. 价格口径（可复核） ============================== */
  var PRICE_BASIS = {
    unitLow: 2000, unitHigh: 3200,              // 元 / 人天（综合单价假设，含税与项目管理需询价确认）
    taskLow: 0.02, taskHigh: 0.08,              // 元 / 次（模型 + 工具调用；0.08 来自公开示例）
    baseLow: 200, baseHigh: 800,                // 元 / 月（基础服务/服务器）
    parLow: 2, parHigh: 1.5, eff: 0.8,          // 并行人数 2 → 1.5，有效系数 0.8
    waitLow: 2, waitHigh: 5,                    // 客户配合等待（工作日）
    pilot: [10, 15],                             // 预算装不下时的收窄试点人天
    discovery: [2, 4],                           // 预算未定时的澄清会人天
    sources: [
      {
        n: 1,
        title: 'AI 智能体怎么开发？开发报价和上线费用怎么算？',
        site: '腾讯云开发者社区',
        date: '2026-12-03',
        url: 'https://cloud.tencent.com/developer/article/2800705',
        fetched: '已读取全文（2026-12-18）',
        points: [
          '文中用算账示例给出：项目估算 40 人天 × 综合单价 2,000 元/人天 = 8 万元；并强调这组数字只用于说明计算方法，实际询价还要确认税费、第三方服务、源码与运维。',
          '文中示例：单次任务模型与工具成本 0.08 元，每月 3 万次 → 调用月费约 2,400 元；服务器和人工运维另计。',
          '文中建议报价按“需求与原型、知识与流程、系统对接、评测与部署”拆分并标注预计人天。'
        ]
      },
      {
        n: 2,
        title: 'AI 代开发项目怎么报价？人天成本核算与边界条款实战指南',
        site: 'CSDN',
        date: '未标注',
        url: 'https://www.csdn.net/detail/weixin_28729331/162193',
        fetched: '仅搜索摘要（未核实全文）',
        points: [
          '摘要给出的报价公式：对外报价 = 预估人天 × 单日成本 × 报价系数（把风险和售后摊进去）。本报告采用同方向的“人天 × 单价”口径。'
        ]
      }
    ]
  };

  /* ============================== 2.1 品牌与可配置计算口径（DIY） ============================== */
  var DEFAULT_BRANDING = {
    brandName: '企业 AI 诊断',
    logoText: '诊',
    primary: '#1c4a3b',
    orgName: '数命 SPU 社区',
    brandSub: '数命 SPU 社区 · OPC 市集 · T06',
    tagline: 'SAIG T06 赛席',
    heroLead: '不聊概念。说清你的业务、资料、系统与预算，20 分钟内拿到一份能带走、能打印的诊断：10 项现状、3 个可落地的智能体建议、工期与价格区间，以及每个该由人把关的地方。',
    footNote: '本地规则引擎 · 无外部接口 · 样例均为虚构演示 · 不承诺收益数字',
    dataSource: '企业自填 10 题问卷（可导入 CSV / JSON，全部只在本机）'
  };
  function defaultBranding() { return JSON.parse(JSON.stringify(DEFAULT_BRANDING)); }
  function mergeBranding(b) {
    var out = defaultBranding(); b = b || {};
    Object.keys(out).forEach(function (k) {
      if (k === 'primary') return;
      if (typeof b[k] === 'string' && b[k].trim() !== '') out[k] = b[k].trim().slice(0, k === 'heroLead' ? 240 : 80);
    });
    if (typeof b.primary === 'string' && /^#[0-9a-fA-F]{6}$/.test(b.primary)) out.primary = b.primary.toLowerCase();
    return out;
  }

  var DEFAULT_PRICING = {
    unitLow: 2000, unitHigh: 3200,
    taskLow: 0.02, taskHigh: 0.08,
    baseLow: 200, baseHigh: 800,
    parLow: 2, parHigh: 1.5, eff: 0.8,
    waitLow: 2, waitHigh: 5
  };
  var PRICING_RULES = {
    unitLow: { label: '综合单价低位（元/人天）', min: 500, max: 20000 },
    unitHigh: { label: '综合单价高位（元/人天）', min: 500, max: 20000 },
    taskLow: { label: '单次调用成本低位（元）', min: 0, max: 100 },
    taskHigh: { label: '单次调用成本高位（元）', min: 0, max: 100 },
    baseLow: { label: '基础服务费低位（元/月）', min: 0, max: 100000 },
    baseHigh: { label: '基础服务费高位（元/月）', min: 0, max: 100000 },
    parLow: { label: '低位并行人数', min: 0.5, max: 20 },
    parHigh: { label: '高位并行人数', min: 0.5, max: 20 },
    eff: { label: '有效工时系数', min: 0.3, max: 1.2 },
    waitLow: { label: '低位等待工作日', min: 0, max: 60 },
    waitHigh: { label: '高位等待工作日', min: 0, max: 60 }
  };
  var PAIRS = [['unitLow', 'unitHigh', '综合单价'], ['taskLow', 'taskHigh', '单次调用成本'], ['baseLow', 'baseHigh', '基础服务费'], ['waitLow', 'waitHigh', '等待工作日']];
  function getPricing() {
    var out = {};
    Object.keys(DEFAULT_PRICING).forEach(function (k) { out[k] = PRICE_BASIS[k]; });
    return out;
  }
  function configurePricing(input) {
    input = input || {};
    var candidate = getPricing();
    var errors = [];
    Object.keys(PRICING_RULES).forEach(function (k) {
      if (input[k] == null || input[k] === '') return;
      var n = Number(input[k]);
      var rule = PRICING_RULES[k];
      if (!isFinite(n)) { errors.push(rule.label + '必须是数字'); return; }
      if (n < rule.min || n > rule.max) { errors.push(rule.label + '需在 ' + rule.min + '–' + rule.max + ' 之间'); return; }
      candidate[k] = n;
    });
    PAIRS.forEach(function (p) {
      if (candidate[p[0]] > candidate[p[1]]) errors.push(p[2] + '：高位不能小于低位');
    });
    if (errors.length) return { ok: false, errors: errors };
    Object.keys(candidate).forEach(function (k) { PRICE_BASIS[k] = candidate[k]; });
    return { ok: true, pricing: getPricing() };
  }
  function resetPricing() {
    Object.keys(DEFAULT_PRICING).forEach(function (k) { PRICE_BASIS[k] = DEFAULT_PRICING[k]; });
    return getPricing();
  }

  /* ============================== 2.2 企业数据导入（CSV / JSON，本地校验） ============================== */
  var IMPORT_HEADERS = {
    industry: ['行业', 'industry'], size: ['规模', 'size'], pain: ['最想先解决', '最想先解决的痛点', '痛点', 'pain'],
    volume: ['发生频次', '月频次', '每月发生次数', 'volume'], data: ['资料在哪', '资料', '资料位置', 'data'],
    platform: ['协作平台', '平台', 'platform'], systems: ['业务系统', '系统', 'systems'], boundary: ['数据边界', '数据能否出内网', 'boundary'],
    budget: ['预算', '预算与节奏', 'budget'], team: ['协作', '配合角色', '谁可以配合', 'team']
  };
  var QIDS = QUESTIONS.map(function (q) { return q.id; });
  var QUESTIONS_BY_ID = {};
  QUESTIONS.forEach(function (q) { QUESTIONS_BY_ID[q.id] = q; });

  function shortLabel(id) {
    var m = { industry: '行业', size: '规模', pain: '最想先解决', volume: '发生频次', data: '资料在哪', platform: '协作平台', systems: '业务系统', boundary: '数据边界', budget: '预算', team: '协作', name: '企业称呼', elapsedSec: '用时秒' };
    return m[id] || id;
  }
  function headerKey(cell) {
    var h = String(cell == null ? '' : cell).trim().toLowerCase().replace(/[\s_\-（）()]/g, '');
    if (['企业称呼', '企业名称', '公司名称', '企业', 'name', 'company', 'companyname'].indexOf(h) >= 0) return 'name';
    if (['用时秒', '用时', 'elapsed', 'elapsedsec', '用时（秒）', '用时(秒)'].indexOf(h) >= 0) return 'elapsedSec';
    for (var i = 0; i < QIDS.length; i++) {
      var id = QIDS[i];
      if (h === id.toLowerCase()) return id;
      var hs = IMPORT_HEADERS[id];
      for (var j = 0; j < hs.length; j++) if (h === hs[j].toLowerCase()) return id;
    }
    return null;
  }
  function coerceAnswer(id, raw) {
    var s = String(raw == null ? '' : raw).trim();
    if (!s) return null;
    if (optOf(id, s)) return { value: s, label: labelOf(id, s) };
    var q = QUESTIONS_BY_ID[id]; if (!q) return null;
    var n = norm(s).replace(/[\s（）()\/\-–—、，,]/g, '');
    for (var i = 0; i < q.options.length; i++) {
      var o = q.options[i];
      if (norm(o.label) === norm(s) || norm(o.label).replace(/[\s（）()\/\-–—、，,]/g, '') === n) return { value: o.v, label: o.label };
    }
    var r = parseAnswer(id, s);
    return r ? { value: r.value, label: r.label } : null;
  }
  function parseDelimited(text, delim) {
    var s = String(text == null ? '' : text).replace(/^\uFEFF/, '');
    var rows = [], row = [], cur = '', inQ = false;
    for (var i = 0; i < s.length; i++) {
      var ch = s[i];
      if (inQ) {
        if (ch === '"') { if (s[i + 1] === '"') { cur += '"'; i++; } else inQ = false; }
        else cur += ch;
      } else if (ch === '"') inQ = true;
      else if (ch === delim) { row.push(cur); cur = ''; }
      else if (ch === '\n') { row.push(cur); rows.push(row); row = []; cur = ''; }
      else if (ch !== '\r') cur += ch;
    }
    if (inQ) return { ok: false, error: 'CSV 引号未闭合，请检查第 ' + (rows.length + 1) + ' 行附近' };
    if (cur !== '' || row.length) { row.push(cur); rows.push(row); }
    rows = rows.filter(function (r) { return r.some(function (c) { return String(c).trim() !== ''; }); });
    return { ok: true, rows: rows };
  }
  function readField(rec, key) {
    if (!rec || typeof rec !== 'object') return undefined;
    if (key === 'elapsedSec') {
      var ek = ['用时秒', '用时', 'elapsed', 'elapsedSec', 'elapsedsec', '用时（秒）', '用时(秒)'];
      for (var e = 0; e < ek.length; e++) if (rec[ek[e]] != null && rec[ek[e]] !== '') return rec[ek[e]];
      return undefined;
    }
    var hs = [key, shortLabel(key)].concat(IMPORT_HEADERS[key] || [], [key.toUpperCase()]);
    if (key === 'name') hs = ['企业称呼', '企业名称', '公司名称', '企业', 'name', 'company', 'companyName'];
    for (var i = 0; i < hs.length; i++) if (rec[hs[i]] != null && rec[hs[i]] !== '') return rec[hs[i]];
    if (rec.answers && typeof rec.answers === 'object' && rec.answers[key] != null && rec.answers[key] !== '') return rec.answers[key];
    // 忽略大小写 / 空格后匹配
    var want = norm(key);
    for (var k in rec) if (Object.prototype.hasOwnProperty.call(rec, k) && norm(k) === want && rec[k] != null && rec[k] !== '') return rec[k];
    return undefined;
  }
  function validateRecords(records, locFn) {
    var errors = [], out = [];
    if (!Array.isArray(records)) return { ok: false, errors: ['数据结构应为数组，或包含 enterprises 数组的对象'] };
    if (records.length === 0) return { ok: false, errors: ['没有可导入的企业数据'] };
    if (records.length > 100) return { ok: false, errors: ['一次最多导入 100 家企业，请拆分后再导入'] };
    records.forEach(function (rec, idx) {
      var loc = locFn(idx);
      if (!rec || typeof rec !== 'object' || Array.isArray(rec)) { errors.push(loc + '：应为一条企业对象'); return; }
      var name = readField(rec, 'name');
      name = String(name == null ? '' : name).trim();
      if (!name) errors.push(loc + ' · 字段「企业称呼」：不能为空');
      else if (name.length > 40) errors.push(loc + ' · 字段「企业称呼」：最多 40 个字（当前 ' + name.length + ' 个）');
      var answers = {}, rowErr = [];
      QIDS.forEach(function (id) {
        var raw = readField(rec, id);
        if (raw == null || String(raw).trim() === '') { rowErr.push('字段「' + shortLabel(id) + '」不能为空'); return; }
        var got = coerceAnswer(id, raw);
        if (!got) {
          var opts = QUESTIONS_BY_ID[id].options.map(function (o) { return o.label; });
          rowErr.push('字段「' + shortLabel(id) + '」无法识别“' + String(raw).slice(0, 24) + '”（可选：' + opts.join(' / ') + '）');
          return;
        }
        answers[id] = got.value;
      });
      var elapsedRaw = readField(rec, 'elapsedSec');
      var elapsedSec = 0;
      if (elapsedRaw != null && String(elapsedRaw).trim() !== '') {
        var en = Number(elapsedRaw);
        if (!isFinite(en) || en < 0 || en > 7200) rowErr.push('字段「用时秒」需在 0–7200 之间');
        else elapsedSec = Math.round(en);
      }
      if (rowErr.length) rowErr.forEach(function (e) { errors.push(loc + ' · ' + e); });
      else out.push({ name: name, answers: answers, elapsedSec: elapsedSec, imported: true });
    });
    if (errors.length) {
      var shown = errors.slice(0, 20);
      if (errors.length > shown.length) shown.push('…另有 ' + (errors.length - shown.length) + ' 条错误，已停止导入，原有数据未改动');
      return { ok: false, errors: shown };
    }
    return { ok: true, enterprises: out };
  }
  function parseImportCSV(text) {
    var raw = String(text == null ? '' : text).replace(/^\uFEFF/, '');
    if (!raw.trim()) return { ok: false, errors: ['文件是空的，请先下载样表填写'] };
    var firstLine = raw.split(/\r?\n/)[0] || '';
    var tabs = (firstLine.match(/\t/g) || []).length, commas = (firstLine.match(/,/g) || []).length;
    var par = parseDelimited(raw, tabs > commas ? '\t' : ',');
    if (!par.ok) return { ok: false, errors: [par.error] };
    if (par.rows.length < 2) return { ok: false, errors: ['只有表头，没有企业数据行'] };
    var header = par.rows[0], cols = {}, missing = [], seen = {};
    header.forEach(function (cell, i) { var k = headerKey(cell); if (k && !seen[k]) { cols[k] = i; seen[k] = 1; } });
    if (cols.name == null) missing.push('企业称呼（name）');
    QIDS.forEach(function (id) { if (cols[id] == null) missing.push(shortLabel(id) + '（' + id + '）'); });
    if (missing.length) return { ok: false, errors: ['表头缺少列：' + missing.join('、')] };
    var records = par.rows.slice(1).map(function (r) {
      var o = {};
      o.name = cols.name != null ? r[cols.name] : '';
      QIDS.forEach(function (id) { o[id] = cols[id] != null ? r[cols[id]] : ''; });
      o.elapsedSec = cols.elapsedSec != null ? r[cols.elapsedSec] : '';
      return o;
    });
    return validateRecords(records, function (i) { return '第 ' + (i + 2) + ' 行'; });
  }
  function parseImportJSON(text) {
    var data;
    try { data = JSON.parse(String(text == null ? '' : text).replace(/^\uFEFF/, '')); }
    catch (e) { return { ok: false, errors: ['JSON 解析失败：' + (e && e.message ? e.message : '格式有误')] }; }
    var records;
    if (Array.isArray(data)) records = data;
    else if (data && Array.isArray(data.enterprises)) records = data.enterprises;
    else if (data && typeof data === 'object') records = [data];
    else return { ok: false, errors: ['JSON 应为单家企业对象、企业数组，或 {"enterprises":[...]}'] };
    var res = validateRecords(records, function (i) { return '第 ' + (i + 1) + ' 条'; });
    return res;
  }
  function csvCell(v) {
    var s = String(v == null ? '' : v);
    if (/[",\n\r]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
    return s;
  }
  function makeCSV(rows) {
    return '\uFEFF' + rows.map(function (r) { return r.map(csvCell).join(','); }).join('\r\n') + '\r\n';
  }
  function importSampleCSV() {
    var s = SAMPLES[0];
    var row = ['示例企业（请替换）', labelOf('industry', s.answers.industry), labelOf('size', s.answers.size), labelOf('pain', s.answers.pain), labelOf('volume', s.answers.volume), labelOf('data', s.answers.data), labelOf('platform', s.answers.platform), labelOf('systems', s.answers.systems), labelOf('boundary', s.answers.boundary), labelOf('budget', s.answers.budget), labelOf('team', s.answers.team), String(s.demoElapsed || 0)];
    return makeCSV([['企业称呼', '行业', '规模', '最想先解决', '发生频次', '资料在哪', '协作平台', '业务系统', '数据边界', '预算', '协作', '用时秒'], row]);
  }
  function importSampleJSON() {
    var s = SAMPLES[0];
    return JSON.stringify({
      enterprises: [{
        企业称呼: '示例企业（请替换）',
        行业: labelOf('industry', s.answers.industry), 规模: labelOf('size', s.answers.size), 最想先解决: labelOf('pain', s.answers.pain),
        发生频次: labelOf('volume', s.answers.volume), 资料在哪: labelOf('data', s.answers.data), 协作平台: labelOf('platform', s.answers.platform),
        业务系统: labelOf('systems', s.answers.systems), 数据边界: labelOf('boundary', s.answers.boundary), 预算: labelOf('budget', s.answers.budget),
        协作: labelOf('team', s.answers.team), 用时秒: s.demoElapsed || 0
      }]
    }, null, 2);
  }

  /* ============================== 3. 工作量模型 ============================== */
  var EFFORT = {
    data: { kb: [1, 2], systems: [2, 4], scattered: [3, 6], none: [4, 8], unk: [3, 6] },
    platform: { wecom: [2, 4], dingtalk: [2, 4], feishu: [2, 4], web: [2, 4], none: [3, 6] },
    systems: { readonly: [2, 4], readwrite: [4, 7], noapi: [5, 8], nosys: [0, 1], unk: [3, 6] },
    boundary: { cloud: [0, 1], private: [4, 8], hybrid: [1, 3], unk: [2, 4] },
    volume: { v100: [1, 2], v500: [2, 3], v2000: [3, 5], vbig: [4, 6], vunk: [2, 4] },
    team: { both: [0, 0], biz: [1, 2], it: [1, 2], boss: [2, 3] }
  };
  var BUDGET_CAP = { b5: 50000, b15: 150000, b30: 300000, b40: null, b0: null };

  function scalePair(p, w) {
    var lo = Math.round(p[0] * w), hi = Math.round(p[1] * w);
    if (hi < lo) hi = lo;
    return [lo, hi];
  }

  /* ============================== 4. 智能体目录（建议库） ============================== */
  var AGENTS = {
    faq: {
      id: 'faq', name: '客服 / 售前问答智能体', short: '客服问答', base: [6, 10], sysW: 0.6, dataW: 1, platW: 1,
      who: '一线客服、门店店员、售前',
      entryTpl: '放在 {platform} 的客服群或帮助台里；首版只开 1 个入口。',
      why: '先接住重复、答案已在资料里的咨询；答不了就转人工，不让它猜。',
      workflow: [
        '客户提问 → 识别意图（产品、价格、营业时间、售后政策、投诉）。',
        '从已审核的 FAQ / 商品资料中检索，回答末尾附上资料出处。',
        '低置信、投诉、退款、价格例外，立即转人工并带上对话摘要。',
        '每周汇总“没答上”的问题，交业务负责人补进知识库。'
      ],
      inputs: '已审核的商品资料、价目表、服务政策、50 条脱敏历史问答。',
      outputs: '带出处的答复、转人工记录、未答问题周报。',
      human: '价格例外、库存承诺、赔付、投诉处理必须由人确认或接管；首版不让 AI 直接发券或改价。',
      mvp: '只做 1 个入口 + 只读问答；先跑通 50 条真实问题。',
      notdo: '不做自动赔付、不主动承诺库存、不替客户下单、不自动改价。',
      metrics: ['50 条真实问题离线评测答对率 ≥85%（内部验收阈值，不是对外效果承诺）。', '价格/政策类没有出处时，必须答“不确定并转人工”，不得编造。', '上线后记录：人工接管率、平均响应时间、未答问题清单。'],
      deps: '至少 50 条已审核 FAQ + 1 名能拍板的业务负责人。'
    },
    quote: {
      id: 'quote', name: '报价 / 方案书助手', short: '报价方案', base: [8, 13], sysW: 0.8, dataW: 1, platW: 1,
      who: '销售、售前、报价员',
      entryTpl: '放在 {platform} 的报价群，或接在现有报价单模板旁；输出草稿，不直接外发。',
      why: '把产品目录、成本规则和历史报价变成可检索的依据，先生成草稿，再由销售改价、负责人拍板。',
      workflow: [
        '收集客户需求：型号、数量、交期、特殊材料、税率等。',
        '从经批准的产品表/成本规则里取数，列出还缺的参数。',
        '生成报价草稿 + 成本拆分表，每一条价格都标明来源和规则。',
        '销售复核折扣与条款，负责人按权限审批后才可对外发出。',
        '把签单/丢单原因记回知识库，每季度重审一次价格规则。'
      ],
      inputs: '产品目录、BOM/成本表、折扣权限、历史报价与合同条款（脱敏）。',
      outputs: '带计算依据的报价草稿（表格或文档）、待确认参数清单、审批记录。',
      human: '所有对外报价必须人工复核；折扣、账期、交期承诺只能由授权人确认；AI 不发送最终报价。',
      mvp: '先做 1–2 类标准产品的报价草稿；不做非标产品的自动定价。',
      notdo: '不自动改价、不自动发报价、不代人签合同、不使用未授权的历史客户信息。',
      metrics: ['30 条历史需求回放：草稿一次通过人工审核的比例（只记录，不设对外承诺值）。', '每条报价可追溯到产品表或价格规则。', '缺参数时必须先问清，不得猜价格。'],
      deps: '一份可用的产品价目表/BOM + 明确的折扣审批人。'
    },
    kb: {
      id: 'kb', name: '内部知识库助手', short: '内部知识库', base: [5, 8], sysW: 0.5, dataW: 0.7, platW: 1,
      who: '全体员工（首版先给 1 个部门）',
      entryTpl: '放在 {platform} 的机器人或一个网页入口；按部门授权。',
      why: '把散落的制度、流程、产品资料集中成可检索的来源，回答附出处；找不到就明说，并告诉员工该问谁。',
      workflow: [
        '先限定 1 个部门、1 个高频主题（如新人入职、报销、产品、SOP）。',
        '把文档切成段、建立目录与负责人，标注保密等级和有效期。',
        '员工提问 → 检索并给出带出处的回答；不知道就列出缺哪份资料。',
        '低置信、人事、合同类问题转给对应负责人，不让 AI 作答。'
      ],
      inputs: 'SOP、产品文档、制度、常见问答、文档负责人名单。',
      outputs: '带出处的回答、未覆盖问题清单、过期资料提醒。',
      human: '人事、合同、客户数据类问题只允许人工答复；文档负责人每周确认过期内容。',
      mvp: '选 1 个部门、50 条真实问题做样板；不接所有系统。',
      notdo: '不自动修改文档、不把部门资料开放给全公司、不输出没有出处的承诺。',
      metrics: ['50 条真实问题离线评测正确率（内部验收阈值 ≥85%）。', '每条回答必须带文档出处。', '记录：周活跃提问人数、未回答问题被补充的条数。'],
      deps: '1 位部门文档负责人 + 50 条真实问题。'
    },
    ticket: {
      id: 'ticket', name: '售后工单分派助手', short: '工单分派', base: [7, 11], sysW: 1, dataW: 1, platW: 1,
      who: '售后客服、维修调度、区域服务商',
      entryTpl: '接在现有工单系统或 {platform} 的售后群里；首版只给分派建议和摘要。',
      why: '先把报修描述分类、补全、匹配知识，再分派给合适的人，减少来回追问。',
      workflow: [
        '客户报修 → 抽取产品、故障现象、地址、时间等要素；缺的自动追问。',
        '查已有工单避免重复，按规则匹配服务人员与 SLA。',
        '生成处理建议（只引用已审核的知识）和一页工单摘要。',
        '涉及安全、在保争议、超权限赔付的转主管；人可一键改派。',
        '关单前记录原因与是否一次解决。'
      ],
      inputs: '服务政策、产品型号、常见故障库、服务人员表、已授权工单接口。',
      outputs: '结构化工单、派单建议、客户回复草稿、工单摘要。',
      human: '改派、升级、费用与赔付须由人确认；首版不自动下单、不自动结案。',
      mvp: '只接 1 个既有工单系统（只读/单向），只做分派建议与摘要。',
      notdo: '不自动判断是否人为损坏、不自动承诺免费维修、不绕过权限读工单。',
      metrics: ['30 条历史工单回放：分派建议正确率、摘要完整率（记录）。', '每条派单都有人工确认/改派入口。', '上线后记录：首次响应时间、一次解决率、重复派单次数。'],
      deps: '可用的工单/维修规则 + 服务人员名单 + 接口权限。'
    },
    lead: {
      id: 'lead', name: '销售线索跟进助手', short: '线索跟进', base: [7, 11], sysW: 1, dataW: 1, platW: 1,
      who: '销售代表、渠道经理',
      entryTpl: '放在 {platform} 的销售群，或接现有 CRM 的线索列表；首版只读 + 生成草稿。',
      why: '把线索补全、分级、生成下一步话术和提醒，防止漏跟；最终判断和报价仍由销售做。',
      workflow: [
        '线索进来 → 去重、补全来源与需求关键词。',
        '按“行业 / 规模 / 需求 / 时间”规则分级 A/B/C，并写出依据。',
        '为每条线索生成下一步动作草稿与 3 句开场话术。',
        '同步到现有 CRM 或跟进表并设提醒；销售可以改级或搁置。',
        '每周复盘无效线索原因，调整分级规则。'
      ],
      inputs: '线索表、CRM 只读权限、销售话术、合规授权记录。',
      outputs: '线索摘要、分级、跟进草稿、提醒清单。',
      human: '销售确认分级与对外发送内容；不自动群发、不购买未知来源线索。',
      mvp: '只读 CRM + 生成摘要/提醒；不做自动发邮件或短信。',
      notdo: '不自动对外群发、不编造客户需求、不绕过“退订/勿扰”标记。',
      metrics: ['记录：线索字段完整率、按时跟进率、无效线索占比（上线后按周）。', '每条分级都能打开判定依据。', '所有外发动作必须由人确认。'],
      deps: '线索表 + CRM 只读权限（或手工导入）+ 销售负责人。'
    },
    brief: {
      id: 'brief', name: '经营简报助手', short: '经营简报', base: [6, 9], sysW: 0.8, dataW: 0.8, platW: 0.5,
      who: '店长、运营、老板',
      entryTpl: '每天在 {platform} 的店长群/经营群推送一页简报，数据可来自导出表或只读接口。',
      why: '把每天的销售、库存、工单导出表整理成一页摘要，标出异常；不预测收益，不替人拍板。',
      workflow: [
        '每天固定时间读取导出的 POS / 库存表（或由人上传文件）。',
        '按事先确认的口径计算：销售额、客单、库存周转、缺货、异常波动。',
        '生成一页简报：先结论，再三条异常，再明细链接。',
        '负责人核对口径后在群内发布；异常由人查原因。',
        '每周确认口径与缺失数据。'
      ],
      inputs: '每日销售/库存/排班导出表、指标口径说明。',
      outputs: '一页图文简报、异常清单、口径变更记录。',
      human: '经营决策与归因由人做；数据缺失或口径冲突时标注“不确定”，不补数。',
      mvp: '只接 1 个数据来源 + 1 张固定模板；不做预测、不做自动下单。',
      notdo: '不预测业绩、不推算“多赚多少”、不自动改价或补货。',
      metrics: ['记录：简报按时产出率、口径核对通过率、异常被采纳并处理的条数。', '每个数字都能追溯到源表。', '首版只做一个数据源和一张模板。'],
      deps: '可导出的源表 + 一份经确认的指标口径。'
    },
    doc: {
      id: 'doc', name: '资料整理与 FAQ 提炼助手', short: '资料整理', base: [5, 9], sysW: 0.2, dataW: 0.6, platW: 0.5,
      who: '业务骨干 + 资料管理员',
      entryTpl: '一个共享文件夹或知识库的“待审核区”；不直接对客户。',
      why: '资料散、没有统一口径时，先把文档归类、去重、提炼成待审核 FAQ；它是后续所有智能体的地基。',
      workflow: [
        '导入 1 个主题的文档（先 20–50 份）。',
        '自动抽取主题、问题、答案草稿、有效期与来源。',
        '按规则标出冲突、过期、缺负责人，生成待办。',
        '业务负责人逐条勾选“通过 / 修改 / 作废”，只有通过的进入正式知识库。',
        '每周产出未解决问题与文档负责人名单。'
      ],
      inputs: '现有文档、历史问答、业务术语表。',
      outputs: '待审核 FAQ 表、冲突/过期清单、知识库目录。',
      human: '每条 FAQ 必须由业务负责人确认后才能入库；AI 不直接对外发布。',
      mvp: '只做一个主题（比如售后政策），目标 50 条已审核 FAQ。',
      notdo: '不修改原始文档、不代替负责人拍板、不把未审核草稿直接给客户用。',
      metrics: ['已审核 FAQ 条数（首期 50 条）、重复/过期条目识别数。', '每条 FAQ 有来源、负责人、有效期。', '未解决冲突清单每周清零或升级。'],
      deps: '一个主题的 20–50 份文档 + 一位愿意审核的业务负责人。'
    }
  };

  function pickAgentIds(pain, industry) {
    switch (pain) {
      case 'service':
        if (industry === 'manufacturing') return ['faq', 'kb', 'ticket'];
        if (industry === 'service') return ['faq', 'kb', 'lead'];
        return ['faq', 'kb', 'brief'];
      case 'quote':
        if (industry === 'service') return ['quote', 'kb', 'lead'];
        if (industry === 'manufacturing') return ['quote', 'kb', 'ticket'];
        return ['quote', 'kb', 'brief'];
      case 'knowledge':
        return ['kb', 'doc', industry === 'service' ? 'quote' : 'faq'];
      case 'ticket':
        return ['ticket', 'kb', 'faq'];
      case 'lead':
        if (industry === 'manufacturing') return ['lead', 'quote', 'kb'];
        if (industry === 'service') return ['lead', 'kb', 'quote'];
        return ['lead', 'kb', 'faq'];
      case 'report':
        if (industry === 'manufacturing') return ['brief', 'kb', 'quote'];
        if (industry === 'service') return ['brief', 'kb', 'lead'];
        return ['brief', 'kb', 'ticket'];
      default:
        return ['kb', 'doc', 'faq'];
    }
  }

  /* ============================== 5. 工作量 / 价格 / 工期 ============================== */
  function effortFor(profile, agent, index) {
    var A = profile.answers;
    var parts = [
      { name: '需求、工作流与交付', low: agent.base[0], high: agent.base[1] },
      { name: '资料整理与知识切片', pair: scalePair(EFFORT.data[A.data] || [3, 6], agent.dataW) },
      { name: '平台入口', pair: scalePair(EFFORT.platform[A.platform] || [3, 6], agent.platW) },
      { name: '系统对接', pair: scalePair(EFFORT.systems[A.systems] || [3, 6], agent.sysW) },
      { name: '安全与部署', pair: scalePair(EFFORT.boundary[A.boundary] || [2, 4], 1) },
      { name: '评测集与回归', pair: scalePair(EFFORT.volume[A.volume] || [2, 4], 1) },
      { name: '协作补位', pair: scalePair(EFFORT.team[A.team] || [1, 2], 1) }
    ];
    var daysLow = 0, daysHigh = 0;
    var out = parts.map(function (p) {
      var lo = p.low != null ? p.low : p.pair[0];
      var hi = p.high != null ? p.high : p.pair[1];
      daysLow += lo; daysHigh += hi;
      return { name: p.name, low: lo, high: hi };
    });
    var priceLow = daysLow * PRICE_BASIS.unitLow;
    var priceHigh = daysHigh * PRICE_BASIS.unitHigh;
    var workLow = Math.ceil(daysLow / (PRICE_BASIS.parLow * PRICE_BASIS.eff)) + PRICE_BASIS.waitLow;
    var workHigh = Math.ceil(daysHigh / (PRICE_BASIS.parHigh * PRICE_BASIS.eff)) + PRICE_BASIS.waitHigh;
    if (workHigh < workLow) workHigh = workLow;

    var advice = ['先做', '接着做', '最后做'][index] || '后续';
    return {
      advice: advice,
      parts: out,
      daysLow: daysLow, daysHigh: daysHigh,
      priceLow: priceLow, priceHigh: priceHigh,
      priceText: fmtRangeMoney(priceLow, priceHigh),
      workLow: workLow, workHigh: workHigh,
      workText: workLow + '–' + workHigh + ' 个工作日',
      workWeeksLow: Math.ceil(workLow / 5), workWeeksHigh: Math.ceil(workHigh / 5),
      phaseLabel: ''
    };
  }

  function fmtMoney(y) {
    if (y >= 10000) {
      var w = y / 10000;
      return '¥' + (Math.abs(w - Math.round(w)) < 0.05 ? String(Math.round(w)) : w.toFixed(1)) + ' 万';
    }
    return '¥' + Math.round(y).toLocaleString('en-US');
  }
  function fmtRangeMoney(lo, hi) {
    var a = fmtMoney(lo), b = fmtMoney(hi);
    return a + '–' + b.replace('¥', '');
  }
  function fmtYuan(y) { return '¥' + Math.round(y).toLocaleString('en-US'); }

  function budgetFit(profile, agents, totals) {
    var A = profile.answers;
    var cap = BUDGET_CAP[A.budget];
    var label = labelOf('budget', A.budget);
    var res = { label: label, cap: cap, fitLow: 0, fitHigh: 0, level: 'ok', text: '', conflict: false };
    if (A.budget === 'b0') {
      var d = PRICE_BASIS.discovery;
      res.level = 'unknown';
      res.text = '预算未定：先做 ' + d[0] + '–' + d[1] + ' 人天的范围澄清会（按本报告单价约 ' + fmtRangeMoney(d[0] * PRICE_BASIS.unitLow, d[1] * PRICE_BASIS.unitHigh) + '），把第一个场景、接口清单和资料量定死，再决定是否立项。';
      return res;
    }
    if (A.budget === 'b40') {
      res.level = 'ok';
      res.text = '预算 30 万以上：按顺序做这三个都在范围内；如果选私有化部署，算力硬件与模型许可通常另计，需要单独询价。';
      return res;
    }
    var cum = 0, i;
    for (i = 0; i < agents.length; i++) { cum += agents[i].priceLow; if (cum <= cap) res.fitLow = i + 1; }
    cum = 0;
    for (i = 0; i < agents.length; i++) { cum += agents[i].priceHigh; if (cum <= cap) res.fitHigh = i + 1; }
    var budgetText = fmtMoney(cap);
    if (res.fitLow === 0) {
      res.level = 'conflict'; res.conflict = true;
      var p = PRICE_BASIS.pilot;
      res.text = '预算闸门：按当前范围，第 1 个的低位估算（' + agents[0].priceText + '）已经超过预算上限 ' + budgetText + '。两条路：A. 把首版收窄成“单入口、只读、不接业务系统”的试点（约 ' + p[0] + '–' + p[1] + ' 人天，按现单价约 ' + fmtRangeMoney(p[0] * PRICE_BASIS.unitLow, p[1] * PRICE_BASIS.unitHigh) + '）；B. 先做 2–4 人天范围澄清，再决定是否立项。不要硬塞三个。';
    } else if (res.fitHigh === 0) {
      res.level = 'tight';
      res.text = '预算闸门：按低位估算，预算内可启动 ' + res.fitLow + ' 个（低位约 ' + fmtMoney(agents[0].priceLow) + '）；按高位（约 ' + fmtMoney(agents[0].priceHigh) + '）会超过 ' + budgetText + '。建议只签第 1 个的阶段合同，并把首版做减法：单入口、只读、不接系统；第 2、3 个等验收后再谈。';
    } else if (res.fitHigh < agents.length) {
      res.level = 'partial';
      res.text = '预算闸门：在 ' + budgetText + '内，按高位可先做 ' + res.fitHigh + ' 个，按低位可覆盖 ' + res.fitLow + ' 个。建议分阶段签合同：先做第 1 个，验收通过再启动下一个；不要一次把三个都发包。';
    } else {
      res.level = 'ok';
      res.text = '预算闸门：在 ' + budgetText + '内，按高位估算这三个都能按顺序做完（低位到高位 ' + fmtRangeMoney(totals.priceLow, totals.priceHigh) + '）。仍建议按顺序上线，先拿第 1 个的验收结果再继续。';
    }
    if (A.boundary === 'private') {
      res.text += ' 另：你选了“必须私有化部署”，本模型只含部署人天，不含 GPU/服务器硬件与模型许可，这两项要单独询价。';
    }
    return res;
  }

  function runCost(profile) {
    var A = profile.answers;
    var map = { v100: [50, 100], v500: [100, 500], v2000: [500, 2000], vbig: [2000, 5000], vunk: [300, 1000] };
    var tasks = map[A.volume] || [300, 1000];
    var low = Math.round(tasks[0] * PRICE_BASIS.taskLow + PRICE_BASIS.baseLow);
    var high = Math.round(tasks[1] * PRICE_BASIS.taskHigh + PRICE_BASIS.baseHigh);
    var note = '月运行成本 = 月任务量 × 单次模型/工具调用（' + PRICE_BASIS.taskLow + '–' + PRICE_BASIS.taskHigh + ' 元）+ 基础服务（' + PRICE_BASIS.baseLow + '–' + PRICE_BASIS.baseHigh + ' 元/月）；不含人工运维。';
    if (A.volume === 'vunk') note += ' 因为你选了“不清楚”，任务量暂按 300–1000 次/月假设，需上线前实测。';
    if (A.boundary === 'private') note += ' 私有化部署的算力/模型许可不在此表内。';
    return { tasksLow: tasks[0], tasksHigh: tasks[1], low: low, high: high, text: fmtYuan(low) + '–' + fmtYuan(high) + ' / 月', note: note };
  }

  function maturity(profile) {
    var A = profile.answers;
    var dataMap = { kb: 4, systems: 3, scattered: 2, none: 1, unk: 1 };
    var sysMap = { readonly: 4, readwrite: 4, noapi: 2, nosys: 1, unk: 1 };
    var teamMap = { both: 5, biz: 2, it: 2, boss: 1 };
    function word(s) { return s >= 4 ? '较成熟' : (s >= 2 ? '起步中' : '待补'); }
    return [
      { key: 'data', name: '数据就绪度', score: dataMap[A.data] || 1, word: word(dataMap[A.data] || 1), note: '资料是否集中、有负责人、能检索。' },
      { key: 'sys', name: '系统就绪度', score: sysMap[A.systems] || 1, word: word(sysMap[A.systems] || 1), note: '有没有系统、能不能拿到接口。' },
      { key: 'team', name: '组织就绪度', score: teamMap[A.team] || 1, word: word(teamMap[A.team] || 1), note: '业务与 IT 是否都有人参与。' }
    ];
  }

  function constraintsFor(profile) {
    var A = profile.answers, out = [];
    if (A.data === 'scattered') out.push('资料没集中：先挑 50 条真实问答做样板；不要一上来整理全部文档。');
    if (A.data === 'none') out.push('几乎没有归档：第 2 个建议要先做资料整理与 FAQ 审核，否则问答没有依据。');
    if (A.data === 'unk') out.push('不清楚资料在哪：先用 1 天做一次资料盘点，再决定首版范围。');
    if (A.systems === 'noapi') out.push('有系统但没接口：首版用导表/人工上传兜底，不要承诺自动实时取数。');
    if (A.systems === 'nosys') out.push('基本没有业务系统：首版只做知识问答或导表分析，系统对接先不做。');
    if (A.systems === 'unk') out.push('接口情况不清楚：请在澄清会前让 IT 给出“能读什么、要谁审批”的清单。');
    if (A.boundary === 'private') out.push('必须私有化：算力硬件与模型许可另算，工期和首版成本都会更高。');
    if (A.boundary === 'unk') out.push('数据边界待确认：先用 1 天让 IT 明确“能否用公有云 API”，再定部署。');
    if (A.team === 'biz' || A.team === 'it') out.push('协作角色不齐：指定 1 名业务负责人 + 1 名 IT / 供应商接口人，否则评审与联调会拖期。');
    if (A.team === 'boss') out.push('暂时只有老板牵头：先指定日常对接人和验收人，不要由老板一个人兼需求、接口和验收。');
    if (A.budget === 'b0') out.push('预算未定：先用 2–4 人天澄清会锁范围，再决定是否立项。');
    if (A.budget === 'b5') out.push('预算 ≤5 万：只够做一个收窄的试点，三个建议不要同时启动。');
    if (A.volume === 'vbig') out.push('每月 2000 次以上：先在一个渠道做评测和转人工兜底，再逐步放量。');
    if (!out.length) out.push('主要前置条件基本齐：可以按顺序推进，仍建议先做 1 个智能体验收。');
    return out.slice(0, 4);
  }

  function judgeText(profile, mats) {
    var A = profile.answers;
    var d = mats[0].score, s = mats[1].score;
    var t = '';
    if (d <= 2 || s <= 2) t = '先把地基补上再放量。首版智能体要窄、要有人工确认，先在一个渠道用 50 条真实问题跑通，不要同时接多个系统。';
    else t = '具备起步条件。入口可以放在现有平台上，不需要重做系统；首版先选一个高频场景，8–12 周内拿第一份验收结果。';
    if (A.boundary === 'private') t += ' 私有化会让部署和安全的人天明显增加，首版尽量只做一个场景。';
    if (A.budget === 'b5') t += ' 预算 ≤5 万时只做一个收窄试点，不要三个一起上。';
    t += ' 本报告不承诺节省多少人、或多赚多少钱；验收只看答对率、转人工记录、响应时间等行为指标。';
    return t;
  }

  /* ============================== 6. 样例企业（全部虚构） ============================== */
  var SAMPLES = [
    {
      id: 'huachen', name: '华辰精密部件', label: '华辰精密部件（虚构）',
      meta: '制造业 · 201–1000 人 · 虚构', painText: '报价、方案书做得慢',
      blurb: '销售报价靠翻 Excel 和历史邮件，方案书每次重写；资料散落在群聊/网盘；ERP 可只读查询；混合边界；预算 5–15 万；业务和 IT 都有人。',
      answers: { industry: 'manufacturing', size: 's1000', pain: 'quote', volume: 'v500', data: 'scattered', platform: 'wecom', systems: 'readonly', boundary: 'hybrid', budget: 'b15', team: 'both' },
      demoElapsed: 84
    },
    {
      id: 'qian', name: '栖岸便利', label: '栖岸便利（虚构）',
      meta: '零售连锁 · 51–200 人 · 12 家便利店 · 虚构', painText: '客服 / 售前重复回答多',
      blurb: '12 家便利店的加盟咨询与门店问答重复；FAQ 已经整理；钉钉协作；POS/会员系统没有接口；混合边界；预算 ≤5 万先试点；只有业务负责人。',
      answers: { industry: 'retail', size: 's200', pain: 'service', volume: 'v2000', data: 'kb', platform: 'dingtalk', systems: 'noapi', boundary: 'hybrid', budget: 'b5', team: 'biz' },
      demoElapsed: 67
    },
    {
      id: 'qinghe', name: '清禾财税咨询', label: '清禾财税咨询（虚构）',
      meta: '专业服务 · 50 人以内 · 虚构', painText: '内部知识找不到，新人上手慢',
      blurb: '政策、案例和底稿在个人电脑里；飞书协作；税控/CRM 没有接口；客户数据必须私有化部署；预算 15–30 万；只有业务负责人。',
      answers: { industry: 'service', size: 's50', pain: 'knowledge', volume: 'v500', data: 'scattered', platform: 'feishu', systems: 'noapi', boundary: 'private', budget: 'b30', team: 'biz' },
      demoElapsed: 92
    }
  ];

  function getSample(id) {
    for (var i = 0; i < SAMPLES.length; i++) if (SAMPLES[i].id === id) return SAMPLES[i];
    return null;
  }

  function sampleProfile(id) {
    var s = getSample(id); if (!s) return null;
    return { name: s.name, answers: JSON.parse(JSON.stringify(s.answers)) };
  }

  /* ============================== 7. 生成报告 ============================== */
  function fmtTime(sec) {
    sec = Math.max(0, Math.round(sec || 0));
    var m = Math.floor(sec / 60), s = sec % 60;
    return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
  }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function dateStr(d) { d = d || new Date(); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
  function dateTimeStr(d) { d = d || new Date(); return dateStr(d) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes()); }
  function hash4(str) {
    var h = 5381;
    for (var i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) >>> 0;
    return ('0000' + h.toString(16)).slice(-4).toUpperCase();
  }

  function generateReport(profile, meta) {
    meta = meta || {};
    var branding = mergeBranding(meta.branding);
    var A = profile.answers || {};
    var name = (profile.name || '').trim() || '贵司';
    var missing = [];
    for (var i = 0; i < QUESTIONS.length; i++) if (!A[QUESTIONS[i].id]) missing.push(QUESTIONS[i].id);

    var snap = {};
    for (var j = 0; j < QUESTIONS.length; j++) snap[QUESTIONS[j].id] = labelOf(QUESTIONS[j].id, A[QUESTIONS[j].id]);
    var ind = A.industry, pain = A.pain, platformLabel = labelOf('platform', A.platform);

    var ids = pickAgentIds(pain, ind);
    var agents = ids.map(function (id, idx) {
      var a = AGENTS[id];
      var eff = effortFor(profile, a, idx);
      var adv = {
        advice: eff.advice,
        purpose: idx === 0 ? '它直接对应你最想解决的「' + snap.pain + '」；首版范围可控，先拿它的验收结果。'
          : idx === 1 ? '把第 1 个用到的资料、入口和权限复用起来，减少第二次接入的成本。'
            : '前面两个跑顺后再扩这一块，避免一次改太多流程。',
        entry: a.entryTpl.replace('{platform}', platformLabel)
      };
      var res = {};
      for (var k in a) if (Object.prototype.hasOwnProperty.call(a, k)) res[k] = a[k];
      for (var k2 in eff) if (Object.prototype.hasOwnProperty.call(eff, k2)) res[k2] = eff[k2];
      for (var k3 in adv) if (Object.prototype.hasOwnProperty.call(adv, k3)) res[k3] = adv[k3];
      return res;
    });

    // 阶段（按上限工期串行；累计周次向上取整，末段与总周数一致）
    var wk1 = Math.ceil(agents[0].workHigh / 5);
    var wk2 = Math.max(wk1 + 1, Math.ceil((agents[0].workHigh + agents[1].workHigh) / 5));
    var wk3 = Math.max(wk2 + 1, Math.ceil((agents[0].workHigh + agents[1].workHigh + agents[2].workHigh) / 5));
    agents[0].phaseLabel = '第 1–' + wk1 + ' 周';
    agents[1].phaseLabel = '第 ' + (wk1 + 1) + '–' + wk2 + ' 周';
    agents[2].phaseLabel = '第 ' + (wk2 + 1) + '–' + wk3 + ' 周';

    var totals = { daysLow: 0, daysHigh: 0, priceLow: 0, priceHigh: 0, workLow: 0, workHigh: 0 };
    agents.forEach(function (a) {
      totals.daysLow += a.daysLow; totals.daysHigh += a.daysHigh;
      totals.priceLow += a.priceLow; totals.priceHigh += a.priceHigh;
      totals.workLow += a.workLow; totals.workHigh += a.workHigh;
    });
    totals.priceText = fmtRangeMoney(totals.priceLow, totals.priceHigh);
    totals.daysText = totals.daysLow + '–' + totals.daysHigh + ' 人天';
    totals.workText = totals.workLow + '–' + totals.workHigh + ' 个工作日';
    totals.workWeeksLow = Math.ceil(totals.workLow / 5); totals.workWeeksHigh = wk3;

    var budget = budgetFit(profile, agents, totals);
    var run = runCost(profile);
    var mats = maturity(profile);
    var constraints = constraintsFor(profile);
    var a1 = agents[0];

    var elapsedSec = meta.elapsedSec != null ? meta.elapsedSec : 0;
    var twentyPass = elapsedSec <= 1200;
    var gd = meta.date ? new Date(meta.date) : new Date();
    var id = meta.id || ('DX-' + dateStr(gd).replace(/-/g, '') + '-' + hash4(JSON.stringify(profile.answers) + name));

    var headline = '先做「' + a1.name + '」：' + a1.daysLow + '–' + a1.daysHigh + ' 人天，参考 ' + a1.priceText + '，约 ' + a1.workLow + '–' + a1.workHigh + ' 个工作日出首版。';
    if (budget.conflict) headline += ' 但按当前预算，标准范围装不下，先看“预算闸门”的收窄方案。';

    var judge = judgeText(profile, mats);

    var phases = [
      { label: agents[0].phaseLabel, title: agents[0].advice + ' · ' + agents[0].name, goal: '先花 1–2 周确认范围与接口，按“' + agents[0].mvp + '”上线试点；验收看：' + agents[0].metrics[0] },
      { label: agents[1].phaseLabel, title: agents[1].advice + ' · ' + agents[1].name, goal: '复用第 1 个的入口、权限和资料；交付后看：' + agents[1].metrics[0] },
      { label: agents[2].phaseLabel, title: agents[2].advice + ' · ' + agents[2].name, goal: '前两个稳定后再扩；交付后看：' + agents[2].metrics[0] }
    ];

    var redlines = [
      '不承诺收益数字：本报告不写“省多少人、省多少钱、多赚多少”，也没有任何效果保证。',
      '不替人做决定：价格、合同、付款、用工、赔付、客户个人信息等，必须由授权人确认。',
      '不编造数据：资料不够时，智能体应回答“不确定/没写到”并转人工；验收看真实记录。',
      '最小权限：只给完成当前任务需要的系统权限；对外发送、写入类动作必须有人工确认。',
      '数据边界：未确认能否出内网前，先按私有化/本地处理；所有样例企业均为虚构演示。',
      '价格是参考区间：基于公开口径与本模型假设，不是供应商报价，签约前需按真实接口与资料量重新询价。'
    ];

    var nextSteps = [
      '把这份报告转给业务负责人和 IT，请每人标出“不同意的一条”，澄清会上先吵这个。',
      '约一次 45 分钟澄清会，带 3 样东西：50 条真实问答、现有系统接口清单、预算与验收拍板人。',
      '先签第 1 个的阶段合同（按人天和验收指标），验收通过后再决定第 2 个是否启动。'
    ];

    var snapCards = {
      industry: snap.industry, size: snap.size, pain: snap.pain, volume: snap.volume,
      data: snap.data, platform: snap.platform, systems: snap.systems, boundary: snap.boundary,
      budget: snap.budget, team: snap.team
    };

    var report = {
      version: VERSION, id: id, name: name, sample: !!meta.sample, imported: !!meta.imported,
      branding: branding, dataSource: branding.dataSource,
      generatedAt: dateTimeStr(gd), generatedDate: dateStr(gd),
      answerCount: QUESTIONS.length, missing: missing,
      elapsedSec: elapsedSec, elapsedLabel: fmtTime(elapsedSec), twentyPass: twentyPass, generateMs: meta.generateMs != null ? meta.generateMs : null,
      title: '给「' + name + '」的 AI 转型快速诊断',
      headline: headline, judge: judge,
      snapshot: snapCards, maturity: mats, constraints: constraints,
      agents: agents, totals: totals, budget: budget, runCost: run,
      priceBasis: JSON.parse(JSON.stringify(PRICE_BASIS)), phases: phases, nextSteps: nextSteps, redlines: redlines,
      sources: PRICE_BASIS.sources
    };
    report.markdown = buildMarkdown(report);
    return report;
  }

  /* ============================== 8. Markdown 报告 ============================== */
  function buildMarkdown(r) {
    var L = [];
    var push = function (s) { L.push(s == null ? '' : s); };
    push('# ' + r.title);
    push('');
    push('> 诊断编号：' + r.id + ' ｜ 生成时间：' + r.generatedAt + ' ｜ 作答 ' + r.answerCount + ' 题 ｜ 用时 ' + r.elapsedLabel + '（20 分钟目标：' + (r.twentyPass ? '达成' : '超出') + '）');
    if (r.sample) push('> 样例说明：本报告为虚构企业「' + r.name + '」的演示数据，由本地规则引擎生成，不代表任何真实企业。');
    var b = r.branding || defaultBranding();
    push('> 诊断品牌：' + b.brandName + '（' + b.orgName + '） ｜ 数据来源：' + (r.dataSource || b.dataSource));
    push('> 本报告为参考版：不构成审计、供应商报价或收益承诺；价格区间为估算，签约前需重新询价。');
    push('');
    push('## 一句话结论');
    push('');
    push(r.headline);
    push('');
    push('## 一、现状');
    push('');
    push('| 维度 | 你的回答 |');
    push('| --- | --- |');
    push('| 行业 | ' + r.snapshot.industry + ' |');
    push('| 规模 | ' + r.snapshot.size + ' |');
    push('| 最想先解决 | ' + r.snapshot.pain + ' |');
    push('| 发生频次 | ' + r.snapshot.volume + ' |');
    push('| 资料在哪 | ' + r.snapshot.data + ' |');
    push('| 协作平台 | ' + r.snapshot.platform + ' |');
    push('| 业务系统 | ' + r.snapshot.systems + ' |');
    push('| 数据边界 | ' + r.snapshot.boundary + ' |');
    push('| 预算与节奏 | ' + r.snapshot.budget + ' |');
    push('| 配合角色 | ' + r.snapshot.team + ' |');
    push('');
    push('**起步条件（基于 10 个回答的规则评分，不是审计结论）**');
    push('');
    r.maturity.forEach(function (m) { push('- ' + m.name + '：' + m.score + ' / 5 · ' + m.word + '（' + m.note + '）'); });
    push('');
    push('**诊断判断**：' + r.judge);
    push('');
    push('**三个约束**');
    push('');
    r.constraints.forEach(function (c, i) { push((i + 1) + '. ' + c); });
    push('');
    push('## 二、3 个可落地的智能体建议');
    push('');
    push('> 按“先做 → 接着做 → 最后做”排序；每个都能单独验收，不要求一次全做。');
    push('');
    r.agents.forEach(function (a, i) {
      push('### ' + pad2(i + 1) + '｜' + a.name + '（' + a.advice + '）');
      push('');
      push('- **为什么是它**：' + a.purpose);
      push('- **给谁用**：' + a.who);
      push('- **入口**：' + a.entry);
      push('- **工作流**：');
      a.workflow.forEach(function (w, k) { push('  ' + (k + 1) + '. ' + w); });
      push('- **需要的数据**：' + a.inputs);
      push('- **产出**：' + a.outputs);
      push('- **人工确认 / 转人工**：' + a.human);
      push('- **首版范围**：' + a.mvp);
      push('- **首版不做**：' + a.notdo);
      push('- **验收建议（行为指标，不是收益承诺）**：' + a.metrics.join(' '));
      push('- **估算**：' + a.daysLow + '–' + a.daysHigh + ' 人天 ｜ 参考 ' + a.priceText + ' ｜ ' + a.workLow + '–' + a.workHigh + ' 个工作日 ｜ 稳妥节奏 ' + a.phaseLabel);
      push('- **前置条件**：' + a.deps);
      push('- **人天拆分**：' + a.parts.map(function (p) { return p.name + ' ' + p.low + '–' + p.high; }).join('；'));
      push('');
    });
    push('## 三、工期与价格区间');
    push('');
    push('| 顺序 | 智能体 | 人天 | 参考价格 | 工期（工作日） |');
    push('| --- | --- | --- | --- | --- |');
    r.agents.forEach(function (a, i) {
      push('| ' + (i + 1) + ' | ' + a.short + '（' + a.advice + '） | ' + a.daysLow + '–' + a.daysHigh + ' | ' + a.priceText + ' | ' + a.workLow + '–' + a.workHigh + ' |');
    });
    push('| 合计 | 按顺序串行 | ' + r.totals.daysText + ' | ' + r.totals.priceText + ' | ' + r.totals.workText + ' |');
    push('');
    push('**' + r.budget.text + '**');
    push('');
    push('**上线后每月参考运行成本**：' + r.runCost.text + '（假设月任务量 ' + r.runCost.tasksLow + '–' + r.runCost.tasksHigh + ' 次）。' + r.runCost.note);
    push('');
    push('### 价格怎么算的');
    push('');
    push('- **人天**：由 7 块相加——需求/工作流与交付、资料整理、平台入口、系统对接、安全与部署、评测集与回归、协作补位；每块随你的 10 个回答查表取值。');
    var pb = r.priceBasis || PRICE_BASIS;
    var ratio = Math.round((pb.unitHigh / pb.unitLow - 1) * 100);
    push('- **单价**：取 ' + fmtYuan(pb.unitLow) + '–' + fmtYuan(pb.unitHigh) + ' / 人天（综合单价假设，含税与项目管理需询价确认）。' + ((pb.unitLow === 2000 && pb.unitHigh === 3200) ? '低位对齐公开文章中的 2,000 元/人天算账示例；高位为本模型加的 60% 风险/驻场系数。' : '当前为企业在 DIY 设置中自定义的口径（高位比低位高 ' + ratio + '%）；不是供应商报价。'));
    push('- **价格**：参考价 = 人天 × 单价；不是供应商报价。');
    push('- **工期**：工作日 = 人天 ÷ 并行人数（低位按 ' + PRICE_BASIS.parLow + ' 人、高位按 ' + PRICE_BASIS.parHigh + ' 人）÷ 有效系数 ' + PRICE_BASIS.eff + '，再加 ' + PRICE_BASIS.waitLow + '–' + PRICE_BASIS.waitHigh + ' 天资料/账号等待。');
    push('- **运行成本**：' + r.runCost.note);
    push('- **不含**：算力硬件、模型许可、第三方 API 费用、长期驻场、企业内部人力成本、正式税费差异（以供应商报价为准）。');
    push('');
    push('### 依据（公开资料，只作口径校验，不是报价承诺）');
    push('');
    PRICE_BASIS.sources.forEach(function (s) {
      push(s.n + '. ' + s.title + '（' + s.site + (s.date && s.date !== '未标注' ? '，' + s.date : '') + '）' + s.url + '  — ' + s.fetched);
      s.points.forEach(function (p) { push('   - ' + p); });
    });
    push('');
    push('## 四、落地节奏（按每个智能体的上限工期串行，稳妥版）');
    push('');
    r.phases.forEach(function (p) { push('- **' + p.label + '｜' + p.title + '**：' + p.goal); });
    push('- 合计：' + r.totals.workLow + '–' + r.totals.workHigh + ' 个工作日（约 ' + r.totals.workWeeksLow + '–' + r.totals.workWeeksHigh + ' 周，串行）；并行需要额外人手，总人天不变。');
    push('');
    push('## 五、边界与人工确认（红线）');
    push('');
    r.redlines.forEach(function (x) { push('- ' + x); });
    push('');
    push('## 下一步（只需三件事）');
    push('');
    r.nextSteps.forEach(function (x, i) { push((i + 1) + '. ' + x); });
    push('');
    push('---');
    push(b.orgName + ' · ' + b.tagline + ' · 本报告由本地规则引擎生成，未调用外部接口、未上传任何数据。' + (r.sample ? '样例企业均为虚构演示。' : '') + ' 数据来源：' + (r.dataSource || b.dataSource) + '。');
    return L.join('\n') + '\n';
  }

  /* ============================== 9. 自检 ============================== */
  function checkReport(rep) {
    var errs = [];
    if (!rep) return ['report is empty'];
    if (!rep.agents || rep.agents.length !== 3) errs.push('必须正好 3 个智能体建议');
    var ids = {};
    (rep.agents || []).forEach(function (a) { if (ids[a.id]) errs.push('智能体重复: ' + a.id); ids[a.id] = 1; });
    if (!(rep.totals.priceLow > 0) || !(rep.totals.priceHigh >= rep.totals.priceLow)) errs.push('价格区间不合法');
    if (!(rep.totals.workLow > 0)) errs.push('工期不合法');
    if (!rep.snapshot || Object.keys(rep.snapshot).length !== 10) errs.push('现状快照必须 10 项');
    if (rep.missing && rep.missing.length) errs.push('缺答案: ' + rep.missing.join(','));
    if (!rep.priceBasis || !rep.priceBasis.sources || !rep.priceBasis.sources.length) errs.push('缺价格依据来源');
    if (!rep.markdown || rep.markdown.length < 2000) errs.push('Markdown 报告过短');
    // 红线：不能出现收益承诺类措辞
    var bad = [/提升\s*\d+%/, /提高\s*\d+%/, /节省\s*\d+/, /多赚\s*\d+/, /增收\s*\d+/, /降本\s*\d+/, /保证收益/, /回报率/];
    bad.forEach(function (re) { if (re.test(rep.markdown)) errs.push('疑似收益承诺: ' + re); });
    if (!/不承诺收益数字/.test(rep.markdown)) errs.push('缺少“不承诺收益数字”红线声明');
    return errs;
  }

  return {
    VERSION: VERSION,
    QUESTIONS: QUESTIONS,
    AGENTS: AGENTS,
    SAMPLES: SAMPLES,
    PRICE_BASIS: PRICE_BASIS,
    BUDGET_CAP: BUDGET_CAP,
    DEFAULT_BRANDING: DEFAULT_BRANDING,
    DEFAULT_PRICING: DEFAULT_PRICING,
    PRICING_RULES: PRICING_RULES,
    defaultBranding: defaultBranding,
    mergeBranding: mergeBranding,
    getPricing: getPricing,
    configurePricing: configurePricing,
    resetPricing: resetPricing,
    parseImportCSV: parseImportCSV,
    parseImportJSON: parseImportJSON,
    importSampleCSV: importSampleCSV,
    importSampleJSON: importSampleJSON,
    coerceAnswer: coerceAnswer,
    parseAnswer: parseAnswer,
    qById: qById,
    labelOf: labelOf,
    optOf: optOf,
    fmtTime: fmtTime,
    fmtMoney: fmtMoney,
    fmtRangeMoney: fmtRangeMoney,
    generateReport: generateReport,
    buildMarkdown: buildMarkdown,
    checkReport: checkReport,
    getSample: getSample,
    sampleProfile: sampleProfile,
    effortFor: effortFor
  };
});
