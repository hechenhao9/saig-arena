# 豚豚带饭 · PIG-A2A v1.0（SAIG #11 · S100 · T02 豚豚 A2A）

小满对豚豚「团团」说一句话 → 拆任务卡 → 按协议发给附近 6 只在线豚豚 → 对方按主人预设规则先筛、再问主人 → 双方确认价格/时间/地点 → 送餐 → 放款 → 互评。**24 位虚构同学、虚拟积分 PIG（单笔 ≤50）、不接真实支付**；单文件、无外链，`file://` 直接打开。

## 怎么打开 / 怎么用
- 双击 `index.html`（Chrome / Edge）。顶栏常驻：「演示数据 · 24 位虚构同学」「虚拟积分 PIG · 单笔 ≤50」「不接真实支付」「协议 1.0」。
- **直接看状态**：地址后加 `?demo=N` —— 1 草稿·待冻结｜2 预筛·待接单确认｜3 议价 7 分｜4 送餐确认｜5 取餐确认｜6 位置确认｜7 送达·待放款｜8 互评｜9 完成｜10 协议报文｜11 名册｜12 审计自检｜13 拒单·取消退款｜14 拒放款·争议冻结。
- **自己走一遍**：底部输入框说一句话 → 发送（或点「▶ 用示例句开始（一步步确认）」）。每次花钱/接单/见面/公开位置，右侧「主人确认台」点 **同意** 或 **拒绝**；「主人确认台账」按时间记 7 条。点「重置演示」可重来。
- **看协议**：顶部「协议报文」分页可逐条看 32 条消息 / 14 种类型 / 7 条 owner.consent / 3 条 settlement；「导出 wire-jsonl」下载当前 JSONL。
- **看审计**：「审计与自检」分页一键跑 10 项自检（含单笔 50 上限、隐私字段 0 命中、账本守恒 90、≥20 同学、≥3 豚豚在线）。

## 哪里可以自己改
- `index.html` 顶部数据区：`CLASSMATES`（24 位同学）、`AGENTS`（6 只在线豚豚：主人、楼栋、距离、风格、**主人预设规则**）、`OWNERS`、`DISHES`、`EXAMPLE`（示例句）。
- 规则：`feeCap()`（单笔 50 上限）、`initEngine()`（初始余额、模拟时钟 11:44）、`parseSentence()`（一句话→四格）。
- 协议：`protocol/pig-a2a-v1.md`（说明）+ `protocol/pig-a2a-v1.schema.json`（机器校验）。

## 自测（可选；Python 3.12，`schema_check.py` 需 `jsonschema`）
```powershell
python protocol/validate.py wire/happy.jsonl          # OK: 32 messages, 14 types, 7 owner.consent, 3 settlement
python protocol/schema_check.py                       # 31 份全 OK
python protocol/conformance_test.py                   # RESULT: PASS 13/13
python protocol/mock_peer.py --agent agent:chen/xiaoyou --inbox wire/happy.jsonl --owner approve --out wire/mock_peer_replies.jsonl   # 9 条回复
```

## 限制与假设（页面已标注「演示 / 模拟」）
- 全部为虚构数据：同学只以「称呼 + 楼栋 + 空闲时间 + 性格」出现，没有手机号/学号/宿舍号/课表；位置只公开到楼栋 + 公共取餐点。
- 支付是虚拟积分 PIG 的记账（冻结 → 放款/退回），没有任何真实支付入口。
- 时间是模拟时钟（11:44 → 12:00，16 分钟走完），不是真实时间。
- 6 只在线豚豚是**脚本化的规则与话术**（预筛理由、报价、送餐进度都是预置规则），不是 6 个真实大模型；「别人接进来」的路径是协议文档 + `mock_peer.py`，不是在线联机。
- 微信内置浏览器未测；桌面 Chrome/Edge 为正式演示环境（390×844 手机视口经 CDP 模拟实测单列、无横向溢出）。

## 文件
`screenshots/`（15 张：14×1440×900 + 1×390×844）· `protocol/`（规格、schema、校验器、模拟对端、一致性测试、26 个样例）· `wire/`（5 份 JSONL）· `verification/`（15 份实测输出）· `tools/`（截图与统计脚本）· `规格.md` · `检查标准.md` · `验收自查.md` · `demo-script.md` · `来源与许可.md`
