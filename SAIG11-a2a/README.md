# 豚豚 A2A 互助单演示台 · 武汉市青年卡 · 豚豚

**一句话发起，四个豚豚在线；每一次花钱、每一次见面，都先由主人点头。**

离线单文件网页工具：双击 [`index.html`](index.html) 即可运行，不依赖 CDN、字体、图片、构建步骤或网络。默认有 20 位虚拟同学（其中 4 位同时在线）、3 个附近候选、5 类主人确认票据与双方互评。所有姓名、楼栋、时间、餐品、评分、跑腿费均为**虚拟演示数据**；跑腿费为**模拟金额，无真实扣款**。

## 交付文件

| 文件 | 用途 |
|---|---|
| [`index.html`](index.html) | 可离线运行的单文件演示台（HTML/CSS/JS/文档/Schema/样例全部内联） |
| [`protocol.md`](protocol.md) | `dun-dun-a2a/1.0` 协议文档（对象、10 类消息、状态机、票据、错误码、接入五步） |
| [`protocol.schema.json`](protocol.schema.json) | JSON Schema 2020-12，约束消息信封与 10 类有效载荷 |
| [`sample-messages.json`](sample-messages.json) | 10 条合法消息 + 3 条错误消息（字段路径与原因已核对） |
| [`demo-script.md`](demo-script.md) | 5 分钟逐段演示脚本与现场应急 |
| [`一页使用说明.md`](一页使用说明.md) / [`使用说明.html`](使用说明.html) | 一页上手说明与可打印版本 |
| [`验收自查.md`](验收自查.md) | 验收标准逐项证据、90/90 自动化结果、边界与待确认项 |
| [`规格.md`](规格.md) | 规格、数据流、架构档位与 API 说明 |
| [`screenshots/`](screenshots/) | 5 张 1600×1000 关键截图 |
| `_src/`、`tests/` | 可编辑源码、构建脚本、CDP 端到端与核心协议测试 |

## 可直接演示的两步入口

1. **打开**：[`index.html`](index.html)。首屏输入框已填好「谁能帮我带份饭」，直接点「发起互助单」→ 核对带「来自默认设置」的任务卡 →「确认并广播」。之后不管等谁确认，右上角绿色按钮会写「去确认：某某」，点它就会切到那位主人并定位确认卡（只带路，仍由主人自己点同意）。
2. **验证硬闸门**：打开「协议文档」→「模拟无授权推进」；真实订单、金额与票据列表保持不变，返回 `E_OWNER_CONSENT_REQUIRED`。在「订单与证据」可看到每张票据的 `已签 / 待主人确认 / 旧票失效`。

## 五个别人没有的点

| 差异点 | 谁的问题 | 两步内触发 | 实现 / 实测证据 | 默认答案为什么漏 |
|---|---|---|---|---|
| 一句话任务卡，默认来源逐项标注 | 同学不想在群里反复解释 | ① 输入「谁能帮我带份饭」② 看任务卡与「确认并广播」 | 元素 `.task-card .src-tag` / 函数 `parseUtterance`；默认 5 项均标「来自默认设置 · 请确认」；E2E C1–C4 通过 | 常见做法是预设按钮或静默补全，用户不知道哪些是猜的 |
| 四豚豚 A2A 观察台 | 多只豚豚协商过程不可见 | ① 完成确认并广播 ② 打开「A2A 总线」逐条点开 JSON | 元素 `.bus-item` / 函数 `renderBusTab`、`sendMessage`；3 条 `TASK_PROPOSE`、2 条 `TASK_FILTER_RESULT` 具体规则原因；E2E C5–C11、E1–E2 通过 | 只做一个聊天壳，看不到独立 Agent Card 与按规则驳回 |
| 授权票据硬闸门 | 豚豚会替主人答应价格或见面 | ① 进入任一确认门 ② 在「协议文档」点「模拟无授权推进」 | 函数 `advanceTask` → `checkOwnerGate`；缺票返回 `E_OWNER_CONSENT_REQUIRED`，真实订单零变化；E2E C23–C28、D10–D12 通过 | 界面有确认按钮就以为有授权，状态机入口不校验票据 |
| 条款变更旧同意自动失效 | 改地点 / 改价后旧同意被复用 | ① 阿澄确认接单后查看条款 ② 见面点由 3号楼大厅 改 3号楼东门 | 函数 `computeTermsHash`、`reviseTerms`；旧票据保留并标「旧票失效」；新 `termsHash` 需双方重新确认；E2E C17–C20、D13 通过 | 把授权做成一次性按钮，不与精确条款绑定 |
| 可接入协议 + 自检器 + 一键证据包 | 别的学校 / 团队接不上，证据散落 | ① 打开「协议文档」测 4 条样例 ② 点「一键导出证据包」 | 函数 `getValidatorPreset`、`validateMessage`、`buildEvidenceHtml`；10 条合法样例全通过、3 条错误均定位字段路径；E2E D1–D9、D14、F3–F4 通过 | 只给一段样例 JSON，没有 Schema、字段错误定位与导出回放 |

更多说明见页内「演示帮助」页；五张关键截图见 `screenshots/01-overview.png` 至 `05-protocol-validator.png`。

## 协议速览（`dun-dun-a2a/1.0`）

- 这是一份**参考开放 A2A 的 Agent Card、Task、Message/Part、状态更新和 `input-required` 思想**定义的场景协议，不声称与任何官方版本逐字段兼容；兼容目标待确认。
- 传输映射：本演示为 `in-page-event-bus`，仅本机内存事件总线 + `localStorage`；生产 HTTP/SSE 或 WebSocket 绑定只是文档占位，未部署。
- 10 类消息：`AGENT_PRESENCE`、`TASK_PROPOSE`、`TASK_FILTER_RESULT`、`TASK_COUNTER`、`TASK_ACCEPT`、`TASK_STATUS`、`TASK_COMPLETE`、`RATING_SUBMIT`、`TASK_CANCEL`、`ERROR`。
- 18 个状态、19 条迁移；唯一迁移入口 `advanceTask(task, transition, context)`。
- 6 个门：`TASK_CARD_AND_FEE`、`HELPER_ACCEPT`、`FINAL_TERMS`、`RECEIPT_AND_PAYMENT`、`RATING`，以及默认关闭、待确认的 `MEAL_ADVANCE`。
- 金额一律整数分；`termsHash` 是规范条款对象（餐品、取餐点、送达点、截止时间、见面时间、见面地点、跑腿费、帮手、需求方）的 SHA-256 校验摘要，**不是生产级电子签名**。
- 票据字段：`receiptId`、`ownerId`、`agentId`、`taskId`、`gate`、`termsHash`、`decision`（`APPROVED` / `DECLINED`）、`decidedAt`、`expiresAt`；默认有效期 10 分钟，按虚拟时钟计算。
- 完整字段、每类消息的最小合法 JSON、状态表、错误码（17 个）与接入五步见 [`protocol.md`](protocol.md)；机器可读约束见 [`protocol.schema.json`](protocol.schema.json)。

## 三分钟改成你自己的（DIY）

1. 打开「设置与数据」页；改品牌只需改单位 / 品牌名、演示台标题、主色，点「保存设置」后即时预览并写入 `localStorage`（刷新仍在）。
2. 管理员口令默认 **2468**；输入后可改虚拟时钟、默认截止与跑腿费、餐费垫付开关、每位同学的空闲时间 / 在线状态 / 最低跑腿费 / 最大步行分钟 / 公开地点 / 代付规则。
3. 改同学数据：在「数据导入」粘贴 CSV / TSV / JSON 或选文件；先「下载 CSV 样表」按 14 个必需列填写；任何一行出错会指出行号、字段、原因，**旧数据整份保留**，不会半截替换。
4. 改规则后点「一键准备演示」回到小满初始场景；需要发给别人就点「一键导出证据包」（同时导出独立 HTML 与 JSON）。
5. 想改代码：编辑 `_src/js/00-data.js`（虚拟同学、默认配置）、`10-core.js`（解析、状态机、票据、协议）、`20-ui.js` / `25-pages.js` / `26-pages.js` / `30-app.js`，然后运行 `node _src/build.mjs` 重建单文件。

## 已知限制与边界

- 这是**单机离线演示台**：不做真实支付扣款、真实身份认证、真实校园地图、餐费代付、跨设备同步或机器人配送。
- 没有后端；统计只记本机 `localStorage`。真实多用户使用量、日活与留存需要后续部署与埋点，标「待确认」。
- 虚拟时钟固定在演示日的 `12:00`，避免真实时钟让筛选结果漂移；票据过期可用虚拟时钟前进来演示。
- 票据与 `termsHash` 是本地授权证据与条款校验摘要，不能替代生产环境的身份认证、传输加密、防重放、隐私最小化和支付规则。
- 本单按用户原话采用 **L0 单文件离线** 架构：无真实多人协作与跨设备数据，后端 API 与部署未实现，详见 [`规格.md`](规格.md)。

## 验收与自动化

- 端到端（真实无头 Chrome，`file://` 离线打开）：`node tests/e2e.mjs` → **90/90 通过，`pageErrors: 0`**。
- 协议核心与样例：`node tests/probe-core.mjs`、`node tests/make_samples.mjs`；Schema 样例校验：10 条合法全部通过、3 条错误全部拒绝。
- 逐项证据、五组输入、授权门、DIY 三测、九个自查问题见 [`验收自查.md`](验收自查.md)。
- 重新构建：`node _src/build.mjs`；构建结果 `index.html` 约 532 KB，全部 CSS/JS/文档/Schema/样例内联。

## 截图索引

1. [`screenshots/01-overview.png`](screenshots/01-overview.png) — 首屏与一句话任务卡（默认来源标注）
2. [`screenshots/02-bus.png`](screenshots/02-bus.png) — 四豚豚在线与 A2A 总线、广播扇出 / 筛掉原因
3. [`screenshots/03-consent.png`](screenshots/03-consent.png) — 主人确认卡、旧票失效与票据栏
4. [`screenshots/04-settlement.png`](screenshots/04-settlement.png) — 互评门、模拟跑腿费与完成状态
5. [`screenshots/05-protocol-validator.png`](screenshots/05-protocol-validator.png) — 协议 Schema、字段级校验器与无授权探针

---

协议版本：`dun-dun-a2a/1.0` ｜ 交付日期：2026-12-18 ｜ 本机数据键：`dun-dun-a2a-demo-v1`
