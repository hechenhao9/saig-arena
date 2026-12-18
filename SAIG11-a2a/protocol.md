# 豚豚 A2A 互助单协议 · dun-dun-a2a/1.0

> 一句话：一句话发起，四个豚豚在线；每一次花钱、每一次见面，都先由主人点头。  
> 本文件既是交付文档，也是演示台「协议文档」页的内置正文；同目录提供 `protocol.schema.json` 与 `sample-messages.json`。

## 1. 协议定位

`dun-dun-a2a/1.0` 是「武汉市青年卡·豚豚」校园互助带饭场景的**离线演示协议**，覆盖发现、任务广播、规则筛选、条款协商、主人授权、履约状态、模拟结算与互评。

- **参考而非官方兼容**：本 profile 借鉴开放 A2A 的 Agent Card、Task、Message/Part、状态更新与 `input-required` 思想；它不是 Google A2A 某个官方版本的逐字段实现，**兼容目标待确认**。文档第 11 节逐项说明对应关系与差异。
- **只做协作演示**：不接真实支付、不扣款、不认证真实身份、不提供真实校园地图、不做公网多设备部署或机器人配送。真实支付、餐费代付、实名、隐私规则、跨设备传输均为「待确认」。
- **所有人和数字都是虚拟的**：同学、楼栋、空闲时间与金额均为虚拟演示数据。
- **授权是状态机前提，不是界面装饰**：任何跨过花钱或见面承诺的迁移，只能通过 `advanceTask(task, transition, context)`；它先验票据，再改状态。

### 1.1 角色

| 角色 | 说明 |
| --- | --- |
| 需求方主人 `requester` | 小满，虚拟同学 `owner:u01`；对自己的豚豚说话、确认任务卡、最终条款、收货与互评。 |
| 帮手主人 `helper` | 阿澄，虚拟同学 `owner:u02`；主人预设规则，由豚豚筛选并向主人请求接单确认。 |
| 豚豚 Agent | `agent:u01` 等，每位同学独立一个，有独立 Agent Card、规则、在线状态与当前角色。 |
| 总线观察台 | 演示台的可视化与日志层；只读取/记录消息，不替代状态机。 |

### 1.2 快速开始（五分钟读懂）

1. **发布自己**：用 `AGENT_PRESENCE` 发布 Agent Card，声明 `ownerConsentRequired: true` 与离线可复现的 endpoint。
2. **取得需求方票据**：主人核对任务卡与初始跑腿费，签发 `TASK_CARD_AND_FEE` 的 `APPROVED` 票；票绑定当前 `termsHash`。
3. **广播**：向附近在线候选逐个发 `TASK_PROPOSE`；每个候选先按主人规则筛，失败就回 `TASK_FILTER_RESULT(filtered_out)` 并附原因，不打扰主人。
4. **协商与确认**：通过者请自己的主人签 `HELPER_ACCEPT`；双方豚豚可协商新条款（新 `termsHash`），然后两位主人各自签 `FINAL_TERMS`；票据齐后状态机才发 `TASK_ACCEPT`。
5. **履约与结算**：取餐、出发、到达、交付用 `TASK_STATUS` 报告；需求方主人签 `RECEIPT_AND_PAYMENT` 确认收货后才记模拟跑腿费；双方各自提交 `RATING_SUBMIT`，订单到 `RATED` 完成。

## 2. 对象模型

### 2.1 Agent Card

```json
{
  "agentId": "agent:u02",
  "ownerId": "owner:u02",
  "ownerAlias": "虚拟同学·阿澄",
  "displayName": "澄澄",
  "protocolVersion": "dun-dun-a2a/1.0",
  "endpoint": "in-page-event-bus://agent/u02",
  "transport": "in-page-event-bus",
  "capabilities": {
    "ownerConsentRequired": true,
    "humanInTheLoop": true,
    "supportedMessageTypes": ["AGENT_PRESENCE","TASK_PROPOSE","TASK_FILTER_RESULT","TASK_COUNTER","TASK_ACCEPT","TASK_STATUS","TASK_COMPLETE","RATING_SUBMIT","TASK_CANCEL","ERROR"],
    "streaming": false,
    "payment": "simulated-only"
  },
  "skills": [{"id":"errand.fetch-meal","name":"食堂带饭","description":"按主人规则筛选、协商并履约。"}],
  "presence": {"online": true, "updatedAt": "2026-12-18T12:00:00+08:00"},
  "rulesSummary": "步行≤10分钟 · 跑腿费≥5.00元 · 仅公开地点 · 不代付餐费",
  "publicKey": null,
  "virtual": true
}
```

字段说明：

| 字段 | 必填 | 说明 |
| --- | --- | --- |
| `agentId` | 是 | `agent:<id>`，全局唯一。 |
| `ownerId` | 是 | `owner:<id>`，票据必须绑定到具体主人。 |
| `ownerAlias` / `displayName` | 是 | 主人别名（虚拟）与豚豚名字。 |
| `protocolVersion` | 是 | 固定 `dun-dun-a2a/1.0`。 |
| `endpoint` / `transport` | 是 | 演示为 `in-page-event-bus`；生产绑定占位见第 11 节。 |
| `capabilities` | 是 | 必须含 `ownerConsentRequired: true`；`humanInTheLoop` 表示需要主人决定。 |
| `skills` | 是 | 能力清单；本场景为 `errand.fetch-meal`。 |
| `presence` | 是 | `online` 布尔值与 `updatedAt`。 |
| `rulesSummary` | 是 | 主人规则的简短摘要。 |
| `publicKey` | 否 | 演示不用真实签名，固定 `null`；生产密钥方案待确认。 |

### 2.2 消息信封

每条协议消息都是如下信封；`from`、`to` 均包含 `agentId` 与 `ownerId`。广播的 `to` 使用 `{"agentId":"broadcast","ownerId":"all"}`。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `protocol` | string | 必须是 `dun-dun-a2a/1.0`。 |
| `messageId` | string | 消息唯一 ID，如 `msg:0007`。 |
| `traceId` | string | 同一任务的追踪 ID，如 `trace:1:u01`。 |
| `taskId` | string | 任务 ID；在线广播使用 `task:presence`。 |
| `from` / `to` | object | `{agentId, ownerId}`。 |
| `type` | string | 见第 3 节 10 类消息。 |
| `sentAt` | string | 带时区的 ISO 8601（演示统一 `+08:00`，虚拟日期 `2026-12-18`）。 |
| `idempotencyKey` | string | 幂等键；同一键重复到达只保留首次副作用。 |
| `payload` | object | 消息类型相关的结构载荷；不另包 `Part` 数组（对照见第 13 节）。 |

信封**不允许未声明字段**；所有金额一律用**整数分**（`feeCents`、`mealAdvanceCents`、`releasedFeeCents`），避免浮点误差。时间 `HH:MM` 在虚拟时钟语境下表示演示当天的本地时间；`sentAt`/`decidedAt`/`expiresAt` 必须带时区。

### 2.3 Task 与任务卡 `taskCard`

任务对象在演示台内部保存 `taskId`、`state`、`requester`、`helper`、`taskCard`、`terms`、`termsHash`、`receipts`、`statusHistory`、`filterResults`、`ratings`、`payment` 等字段。跨消息传递的任务卡为：

```json
{
  "cardId": "card:1",
  "sourceText": "谁能帮我带份饭",
  "dish": "番茄鸡蛋饭",
  "quantity": 1,
  "pickup": "二食堂",
  "dropoff": "3号楼大厅",
  "deadline": "12:20",
  "feeCents": 600,
  "mealAdvanceCents": 0,
  "note": "",
  "requester": {"ownerId":"owner:u01","agentId":"agent:u01","name":"小满","agentName":"团团","building":"3号楼","virtual":true},
  "defaults": [
    {"field":"dish","label":"要什么","value":"番茄鸡蛋饭","source":"来自默认设置"},
    {"field":"dropoff","label":"送到哪","value":"3号楼大厅","source":"来自默认设置"},
    {"field":"deadline","label":"几点前","value":"12:20","source":"来自默认设置"},
    {"field":"feeCents","label":"跑腿费","value":"6.00 元","source":"来自默认设置"}
  ],
  "virtual": true
}
```

- `defaults` 只记录缺失字段的来源；任务卡上的「来自默认设置」必须由主人确认后才可广播。
- 解析器是确定性规则解析，不声称接入外部大模型；以后替换模型也必须走同一校验、票据与 `advanceTask`。

### 2.4 条款对象 `terms`

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `requesterId` | `owner:<id>` | 需求方主人。 |
| `helperId` | `owner:<id>` 或 `null` | 帮手主人；选定前为 `null`。 |
| `dish` | string | 餐品。 |
| `quantity` | integer ≥ 1 | 份数。 |
| `note` | string | 备注，可为空串。 |
| `pickup` | string | 取餐点（如二食堂）。 |
| `dropoff` | string | 任务卡上的送达点。 |
| `deadline` | `HH:MM` | 截止时间。 |
| `meetTime` | `HH:MM` 或 `null` | 最终/初步见面时间。 |
| `meetPlace` | string 或 `null` | 最终/初步见面地点。 |
| `feeCents` | integer（分） | 跑腿费。 |
| `mealAdvanceCents` | integer（分） | 需代付餐费；默认 0，代付功能默认关闭并标「待确认」。 |

**条款摘要 `termsHash`**：对 `terms` 做规范序列化（对象键按 UTF-16 码元升序、数组保持顺序、无多余空白、字符串按 JSON 规则转义且非 ASCII 字符不转成 `\u`），以 UTF-8 编码后计算 SHA-256，写成 `sha256:<64 位小写十六进制>`。示例条款的摘要为 `sha256:3aeedf53c0052410a7ee964ce38379cca866e6034a8b567e14889e42f8a57c1c`。它覆盖餐品、取餐点、送达点、截止时间、见面时间、见面地点、跑腿费、代付餐费、帮手与需求方，任何一项变化都要重算。

> **演示阶段边界**：`termsHash` 是校验摘要，用于发现「条款变了但旧同意还在复用」，**不是生产级电子签名**。它不证明主人身份，也不防拥有本地存储写权限的人篡改。

### 2.5 授权票据 `ownerConsentReceipt`

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `receiptId` | string | 票据唯一 ID，如 `rcpt:0001`。 |
| `ownerId` | string | 签发决定的具体主人。 |
| `agentId` | string | 该主人当前任务角色对应的豚豚；票据必须由它签发。 |
| `taskId` | string | 所属任务。 |
| `gate` | enum | `TASK_CARD_AND_FEE`、`HELPER_ACCEPT`、`FINAL_TERMS`、`RECEIPT_AND_PAYMENT`、`RATING`；可选 `MEAL_ADVANCE`。 |
| `termsHash` | string | 票据批准时绑定的条款摘要。 |
| `decision` | enum | `APPROVED` 或 `DECLINED`。 |
| `decidedAt` | ISO 8601 带时区 | 决定时间。 |
| `expiresAt` | ISO 8601 带时区 | 到期时间；默认虚拟时钟 +10 分钟。 |
| `reason` | string（可选） | `DECLINED` 时必填说明，界面也写入审计日志。 |
| `termsSnapshot` / `virtual` | 可选 | 本实现保存快照以便证据回放。 |

**复用规则**：如果帮手主人的 `HELPER_ACCEPT` 票据针对的条款与最终条款**完全相同**（同一 `termsHash`），`FINAL_TERMS` 可复用这张 `APPROVED` 票据；任何字段变化（例如把见面点从 3 号楼大厅改到 3 号楼东门）都会改变 `termsHash`，旧票立即失配，必须重新确认。

### 2.6 其他核心对象

- **`filterCheck`**：`{rule,label,passed,code,detail}`。`rule` 覆盖 `route`、`availability`、`fee`、`publicPlace`、`mealAdvance`、`activeOrders`，每项都给出通过与否和可读说明。
- **`statusHistory`**：`{seq,from,to,transition,at,realAt,gate,owners,termsHash,actor,label}`，仅由 `advanceTask` 追加。
- **`rating`**：`{ratingId,taskId,raterOwnerId,raterAgentId,rateeOwnerId,rateeAgentId,stars,tags,comment,createdAt,receiptId}`；`stars` 为 1–5 的整数，双方各自提交，不存在自动五星。
- **`payment`**：`{released,amountCents,mealAdvanceCents,simulated:true,note,releasedAt,receiptId}`；只有 `CONFIRM_RECEIPT` 门通过后写入。

## 3. 消息类型

10 类消息的最小合法 JSON 如下（均已包含完整信封；`sample-messages.json` 提供同样 10 条可导入样例）。所有示例均为虚拟数据。

### 3.1 `AGENT_PRESENCE`（上线与 Agent Card 公告）

载荷：`agentCard`（完整 Agent Card）。用于总线与发现，不推进任务状态。

```json
{"protocol":"dun-dun-a2a/1.0","messageId":"msg:0001","traceId":"trace:presence","taskId":"task:presence","from":{"agentId":"agent:u01","ownerId":"owner:u01"},"to":{"agentId":"broadcast","ownerId":"all"},"type":"AGENT_PRESENCE","sentAt":"2026-12-18T12:00:00+08:00","idempotencyKey":"presence:1:u01","payload":{"agentCard":{"agentId":"agent:u01","ownerId":"owner:u01","ownerAlias":"虚拟同学·小满","displayName":"团团","protocolVersion":"dun-dun-a2a/1.0","endpoint":"in-page-event-bus://agent/u01","transport":"in-page-event-bus","capabilities":{"ownerConsentRequired":true,"humanInTheLoop":true,"supportedMessageTypes":["AGENT_PRESENCE","TASK_PROPOSE","TASK_FILTER_RESULT","TASK_COUNTER","TASK_ACCEPT","TASK_STATUS","TASK_COMPLETE","RATING_SUBMIT","TASK_CANCEL","ERROR"],"streaming":false,"payment":"simulated-only"},"skills":[{"id":"errand.fetch-meal","name":"食堂带饭","description":"按主人规则筛选、协商并履约。"}],"presence":{"online":true,"updatedAt":"2026-12-18T12:00:00+08:00"},"rulesSummary":"步行≤8分钟 · 跑腿费≥0.00元 · 仅公开地点 · 不代付餐费","publicKey":null,"virtual":true}}}
```

### 3.2 `TASK_PROPOSE`（需求方发出任务卡）

载荷：`taskCard`、`requesterReceiptId`、`requesterReceiptGate:"TASK_CARD_AND_FEE"`、`hopLimit:1`。只有需求方主人已签发 `TASK_CARD_AND_FEE` 票据后，状态机才允许广播。

```json
{"protocol":"dun-dun-a2a/1.0","messageId":"msg:0002","traceId":"trace:1:u01","taskId":"task:20261218:001","from":{"agentId":"agent:u01","ownerId":"owner:u01"},"to":{"agentId":"agent:u03","ownerId":"owner:u03"},"type":"TASK_PROPOSE","sentAt":"2026-12-18T12:00:00+08:00","idempotencyKey":"propose:task:20261218:001:u03","payload":{"taskCard":{"cardId":"card:1","sourceText":"谁能帮我带份饭","dish":"番茄鸡蛋饭","quantity":1,"pickup":"二食堂","dropoff":"3号楼大厅","deadline":"12:20","feeCents":600,"mealAdvanceCents":0,"note":"","requester":{"ownerId":"owner:u01","agentId":"agent:u01","name":"小满","agentName":"团团","building":"3号楼","virtual":true},"defaults":[{"field":"dish","label":"要什么","value":"番茄鸡蛋饭","source":"来自默认设置"}],"virtual":true},"requesterReceiptId":"rcpt:0001","requesterReceiptGate":"TASK_CARD_AND_FEE","hopLimit":1}}
```

### 3.3 `TASK_FILTER_RESULT`（候选筛选结果，含拒绝原因）

载荷：`taskId`、`candidate`、`decision`（`passed` 或 `filtered_out`）、`checks`、`reasons`（拒绝时至少一条）、`routeMinutes`、`evaluatedAt`。硬规则失败时候选豚豚直接回此消息，**不打扰主人**。

```json
{"protocol":"dun-dun-a2a/1.0","messageId":"msg:0006","traceId":"trace:1:u01","taskId":"task:20261218:001","from":{"agentId":"agent:u04","ownerId":"owner:u04"},"to":{"agentId":"agent:u01","ownerId":"owner:u01"},"type":"TASK_FILTER_RESULT","sentAt":"2026-12-18T12:00:00+08:00","idempotencyKey":"filter:task:20261218:001:u04","payload":{"taskId":"task:20261218:001","candidate":{"ownerId":"owner:u04","agentId":"agent:u04"},"decision":"filtered_out","checks":[{"rule":"availability","label":"空闲时间与截止时间","passed":true,"code":null,"detail":"你 12:00–12:30 有空，能赶上 12:20 前"},{"rule":"fee","label":"跑腿费下限","passed":false,"code":"E_FILTER_FEE_TOO_LOW","detail":"跑腿费 6.00 元，低于你的 8.00 元下限"}],"reasons":[{"code":"E_FILTER_FEE_TOO_LOW","detail":"跑腿费 6.00 元，低于你的 8.00 元下限"}],"routeMinutes":12,"evaluatedAt":"2026-12-18T12:00:00+08:00"}}
```

### 3.4 `TASK_COUNTER`（协商/改条款）

载荷：`terms`、`termsHash`、`proposedBy`、`reason`、`changes:[{field,from,to}]`。任何条款变化都会产生新 `termsHash`；该消息本身不意味着任何主人同意。

```json
{"protocol":"dun-dun-a2a/1.0","messageId":"msg:0011","traceId":"trace:1:u01","taskId":"task:20261218:001","from":{"agentId":"agent:u02","ownerId":"owner:u02"},"to":{"agentId":"agent:u01","ownerId":"owner:u01"},"type":"TASK_COUNTER","sentAt":"2026-12-18T12:00:00+08:00","idempotencyKey":"counter:task:20261218:001:3aeedf53c0052410a7ee96","payload":{"terms":{"requesterId":"owner:u01","helperId":"owner:u02","dish":"番茄鸡蛋饭","quantity":1,"note":"不要辣","pickup":"二食堂","dropoff":"3号楼大厅","deadline":"12:20","meetTime":"12:15","meetPlace":"3号楼东门","feeCents":600,"mealAdvanceCents":0},"termsHash":"sha256:3aeedf53c0052410a7ee964ce38379cca866e6034a8b567e14889e42f8a57c1c","proposedBy":"agent:u02","reason":"3 号楼东门离二食堂更近，12:15 留出 5 分钟余量。","changes":[{"field":"meetPlace","from":"3号楼大厅","to":"3号楼东门"},{"field":"meetTime","from":null,"to":"12:15"}]}}
```

### 3.5 `TASK_ACCEPT`（最终条款确认后成立）

载荷：`terms`、`termsHash`、`helper`、`receipts`（引用授权票据 ID）。必须在需求方与帮手主人各自针对**同一** `termsHash` 签发票据后，由状态机发送。

```json
{"protocol":"dun-dun-a2a/1.0","messageId":"msg:0015","traceId":"trace:1:u01","taskId":"task:20261218:001","from":{"agentId":"agent:u01","ownerId":"owner:u01"},"to":{"agentId":"agent:u02","ownerId":"owner:u02"},"type":"TASK_ACCEPT","sentAt":"2026-12-18T12:00:00+08:00","idempotencyKey":"accept:task:20261218:001","payload":{"terms":{"requesterId":"owner:u01","helperId":"owner:u02","dish":"番茄鸡蛋饭","quantity":1,"note":"不要辣","pickup":"二食堂","dropoff":"3号楼大厅","deadline":"12:20","meetTime":"12:15","meetPlace":"3号楼东门","feeCents":600,"mealAdvanceCents":0},"termsHash":"sha256:3aeedf53c0052410a7ee964ce38379cca866e6034a8b567e14889e42f8a57c1c","helper":{"ownerId":"owner:u02","agentId":"agent:u02","name":"阿澄","agentName":"澄澄","building":"2号楼","virtual":true},"receipts":["rcpt:0003","rcpt:0004","rcpt:0005"]}}
```

### 3.6 `TASK_STATUS`（履约与阶段更新）

载荷：`state`（状态机中的状态）、`event`、`detail`、`termsHash`。仅用于广播进度，不替代任何主人授权。

```json
{"protocol":"dun-dun-a2a/1.0","messageId":"msg:0020","traceId":"trace:1:u01","taskId":"task:20261218:001","from":{"agentId":"agent:u02","ownerId":"owner:u02"},"to":{"agentId":"agent:u01","ownerId":"owner:u01"},"type":"TASK_STATUS","sentAt":"2026-12-18T12:00:00+08:00","idempotencyKey":"status:task:20261218:001:delivering","payload":{"state":"DELIVERING","event":"PICKED_UP","detail":"已取到番茄鸡蛋饭 ×1，正在送往 3号楼东门","termsHash":"sha256:3aeedf53c0052410a7ee964ce38379cca866e6034a8b567e14889e42f8a57c1c"}}
```

### 3.7 `TASK_COMPLETE`（确认收货与模拟释放）

载荷：`state:"RATING"`、`summary:{mealReceived,releasedFeeCents,simulatedPayment,note}`、`termsHash`、`receipts`。只有需求方主人签发 `RECEIPT_AND_PAYMENT` 并确认收货后，才允许把状态从 `AWAITING_RECEIPT_CONFIRM` 改为 `COMPLETED` 并记录模拟跑腿费。

```json
{"protocol":"dun-dun-a2a/1.0","messageId":"msg:0024","traceId":"trace:1:u01","taskId":"task:20261218:001","from":{"agentId":"agent:u01","ownerId":"owner:u01"},"to":{"agentId":"agent:u02","ownerId":"owner:u02"},"type":"TASK_COMPLETE","sentAt":"2026-12-18T12:00:00+08:00","idempotencyKey":"complete:task:20261218:001","payload":{"state":"RATING","summary":{"mealReceived":true,"releasedFeeCents":600,"simulatedPayment":true,"note":"演示，不会真实扣款"},"termsHash":"sha256:3aeedf53c0052410a7ee964ce38379cca866e6034a8b567e14889e42f8a57c1c","receipts":["rcpt:0006"]}}
```

### 3.8 `RATING_SUBMIT`（双方各自互评）

载荷：`rating` 与 `receiptId`。主人自己选 1–5 星、标签与可选短评；对方豚豚不能代打五星。

```json
{"protocol":"dun-dun-a2a/1.0","messageId":"msg:0027","traceId":"trace:1:u01","taskId":"task:20261218:001","from":{"agentId":"agent:u01","ownerId":"owner:u01"},"to":{"agentId":"agent:u02","ownerId":"owner:u02"},"type":"RATING_SUBMIT","sentAt":"2026-12-18T12:00:00+08:00","idempotencyKey":"rating:task:20261218:001:u01","payload":{"rating":{"ratingId":"rating:task:20261218:001:u01","taskId":"task:20261218:001","raterOwnerId":"owner:u01","raterAgentId":"agent:u01","rateeOwnerId":"owner:u02","rateeAgentId":"agent:u02","stars":5,"tags":["准时","好沟通"],"comment":"东门见面很清楚，饭还是热的。","createdAt":"2026-12-18T12:00:00+08:00","receiptId":"rcpt:0007"},"receiptId":"rcpt:0007"}}
```

### 3.9 `TASK_CANCEL`（取消/驳回通知）

载荷：`reason`、`cancelledBy`、`receipts`。在 `AWAITING_FINAL_TERMS` 及之后的取消必须带 `FINAL_TERMS` 门、当前条款的 `DECLINED` 票据；早期驳回使用各自门（`TASK_CARD_AND_FEE` 或 `HELPER_ACCEPT`）的 `DECLINED` 票据，并写入历史。

```json
{"protocol":"dun-dun-a2a/1.0","messageId":"msg:0031","traceId":"trace:1:u01","taskId":"task:20261218:001","from":{"agentId":"agent:u02","ownerId":"owner:u02"},"to":{"agentId":"agent:u01","ownerId":"owner:u01"},"type":"TASK_CANCEL","sentAt":"2026-12-18T12:00:00+08:00","idempotencyKey":"cancel:task:20261218:001","payload":{"reason":"临时有事，改天再约","cancelledBy":"owner:u02","receipts":["rcpt:0008"]}}
```

### 3.10 `ERROR`（结构化错误）

载荷：`code`（第 6 节错误码）、`message`、`retriable`、`relatedMessageId`。错误不得改变任务状态、模拟金额或既有消息。

```json
{"protocol":"dun-dun-a2a/1.0","messageId":"msg:0032","traceId":"trace:1:u01","taskId":"task:20261218:001","from":{"agentId":"agent:u01","ownerId":"owner:u01"},"to":{"agentId":"agent:u02","ownerId":"owner:u02"},"type":"ERROR","sentAt":"2026-12-18T12:00:00+08:00","idempotencyKey":"error:task:20261218:001:0032","payload":{"code":"E_OWNER_CONSENT_REQUIRED","message":"缺少对应主人针对当前条款签发的有效授权票据","retriable":false,"relatedMessageId":"msg:0015"}}
```

## 4. 状态机

### 4.1 状态列表（18 个）

`DRAFT`、`AWAITING_TASK_CONSENT`、`BROADCASTING`、`FILTERING`、`AWAITING_HELPER_CONSENT`、`NEGOTIATING`、`AWAITING_FINAL_TERMS`、`ACCEPTED`、`PICKING_UP`、`DELIVERING`、`ARRIVED`、`AWAITING_RECEIPT_CONFIRM`、`COMPLETED`、`RATING`、`RATED`、`HELPER_DECLINED`、`CANCELLED`、`EXPIRED`。

主链：

`DRAFT → AWAITING_TASK_CONSENT → BROADCASTING → FILTERING → AWAITING_HELPER_CONSENT → NEGOTIATING → AWAITING_FINAL_TERMS → ACCEPTED → PICKING_UP → DELIVERING → ARRIVED → AWAITING_RECEIPT_CONFIRM → COMPLETED → RATING → RATED`

旁路：`HELPER_DECLINED`（帮手不接或无候选通过）、`CANCELLED`（任一阶段主人驳回/取消）、`EXPIRED`（超过截止时间且尚未接单或确认最终条款）。

### 4.2 允许的迁移、门与票据

| 当前状态 | transition | 去向 | 所需门与票据 | 说明 / 主要错误码 |
| --- | --- | --- | --- | --- |
| `DRAFT` | `PRESENT_TASK_CARD` | `AWAITING_TASK_CONSENT` | 无 | 一句解析成功后只展示任务卡，不广播。 |
| `AWAITING_TASK_CONSENT` | `CONFIRM_TASK_CARD` | `BROADCASTING` | `TASK_CARD_AND_FEE`，需求方 `APPROVED`，绑定当前哈希 | 无票 `E_OWNER_CONSENT_REQUIRED`；改卡 `E_TERMS_CHANGED`。 |
| `AWAITING_TASK_CONSENT` | `DECLINE_TASK_CARD` | `CANCELLED` | `TASK_CARD_AND_FEE`，需求方 `DECLINED` | 写入驳回票；`E_OWNER_DECLINED`。 |
| `BROADCASTING` | `START_FILTERING` | `FILTERING` | 无 | 向附近在线的 3 位候选并发发 `TASK_PROPOSE` 后进入。 |
| `FILTERING` | `FINISH_FILTERING` | `AWAITING_HELPER_CONSENT` | 无 | 至少一位候选通过；条款更新为初步条款并新哈希。 |
| `FILTERING` | `NO_HELPER` | `HELPER_DECLINED` | 无 | 全部候选被规则筛掉，不打扰任何主人。 |
| `AWAITING_HELPER_CONSENT` | `ACCEPT_HELPER` | `NEGOTIATING` | `HELPER_ACCEPT`，帮手主人 `APPROVED` | 无票/错主人/过期分别返回对应错误码。 |
| `AWAITING_HELPER_CONSENT` | `DECLINE_HELPER` | `HELPER_DECLINED` | `HELPER_ACCEPT`，帮手主人 `DECLINED` | 驳回记录保留。 |
| `NEGOTIATING` | `PROPOSE_TERMS` | `AWAITING_FINAL_TERMS` | 无（由豚豚协商后重算） | 不会跨越主人确认。 |
| `AWAITING_FINAL_TERMS` | `ACCEPT_TASK` | `ACCEPTED` | `FINAL_TERMS`，双方主人各一张 `APPROVED` 且同一 `termsHash`；如 `mealAdvanceCents>0` 另需双方 `MEAL_ADVANCE` | 任一缺票/过期/变更即失败；`HELPER_ACCEPT` 可复用当且仅当哈希完全相同。 |
| `AWAITING_FINAL_TERMS` 及之后（`ACCEPTED`、`PICKING_UP`、`DELIVERING`、`ARRIVED`、`AWAITING_RECEIPT_CONFIRM`） | `CANCEL_TASK` | `CANCELLED` | `FINAL_TERMS`，任一参与主人 `DECLINED`（当前哈希） | 保留取消票与历史。 |
| `ACCEPTED` | `START_PICKING_UP` | `PICKING_UP` | 无 | 帮手主人主动让豚豚出发。 |
| `PICKING_UP` | `START_DELIVERING` | `DELIVERING` | 无 | 豚豚报告取到餐。 |
| `DELIVERING` | `ARRIVE` | `ARRIVED` | 无 | 豚豚到达见面地点。 |
| `ARRIVED` | `DELIVERED` | `AWAITING_RECEIPT_CONFIRM` | 无 | 交付报告，随后必须停。 |
| `AWAITING_RECEIPT_CONFIRM` | `CONFIRM_RECEIPT` | `COMPLETED` | `RECEIPT_AND_PAYMENT`，需求方 `APPROVED` | 无票不能 `COMPLETED`，不能记模拟结算；成功后立即 `OPEN_RATING` 到 `RATING`。 |
| `COMPLETED` | `OPEN_RATING` | `RATING` | 无 | 立即开启双方互评。 |
| `RATING` | `FINISH_RATING` | `RATED` | `RATING`，需求方与帮手主人各一张 `APPROVED`，1–5 星 | 未双方提交前保持 `RATING`。 |
| 任一「可过期」状态 | `EXPIRE_TASK` | `EXPIRED` | 无 | 虚拟时钟严格晚于任务截止时间；保留历史。 |
| 任意 | 其他未列迁移 | 不变 | — | `E_INVALID_TRANSITION`，零副作用。 |

**可过期状态**：`DRAFT`、`AWAITING_TASK_CONSENT`、`BROADCASTING`、`FILTERING`、`AWAITING_HELPER_CONSENT`、`NEGOTIATING`、`AWAITING_FINAL_TERMS`。终态：`RATED`、`HELPER_DECLINED`、`CANCELLED`、`EXPIRED`。

**延迟执行**：`advanceTask` 在除 `EXPIRE_TASK` 外的迁移前检查虚拟时钟是否已超过截止时间；超过则返回 `E_TASK_EXPIRED`，不迁移。界面定时器会调用 `checkTaskExpiry` 把已过期待处理任务落成 `EXPIRED` 并记录消息。

### 4.3 统一入口（伪代码，准确执行顺序）

```text
advanceTask(task, transition, context):
  1. 查迁移表；from 不包含当前 state → E_INVALID_TRANSITION（零副作用）
  2. 若当前可过期且虚拟时钟 > deadline → E_TASK_EXPIRED（零副作用）
  3. 若迁移有 gate：
       a. 重算 computeTermsHash(task.terms) 必须等于 task.termsHash，否则 E_TERMS_CHANGED
       b. 按门主人规则得到 ownerIds；按 decision 检查每张票：
          - 无对应票据 → E_OWNER_CONSENT_REQUIRED
          - 票据 ownerId/agentId 非对应主人 → E_OWNER_CONSENT_REQUIRED
          - 票据 gate 不匹配 → 同上（不跨门复用，HELPER_ACCEPT→FINAL_TERMS 的明示例外除外）
          - 票据 termsHash ≠ 当前 → E_TERMS_CHANGED
          - 票据过期（虚拟时钟 > expiresAt）→ E_CONSENT_EXPIRED
          - 相反决定（DECLINED）→ E_OWNER_DECLINED
       c. 任一失败立即返回，不写 task/state/余额/消息
  4. 写入新状态与 statusHistory（老票据不删除，留着用于「失配」展示与审计）
```

实现位于 `10-core.js` 的 `advanceTask`；票据验证在 `checkOwnerGate`。状态、余额、消息历史的写入都发生在验证之后。界面层与探针都不能绕过它。

## 5. 授权票据硬闸门

### 5.1 六个确认门

| 门 `gate` | 谁确认 | 触发时机 | 通过后的下一步 | 拒绝/失败 |
| --- | --- | --- | --- | --- |
| `TASK_CARD_AND_FEE` | 需求方主人 | 任务卡与初始跑腿费生成后 | 广播 `TASK_PROPOSE` | 不广播；`DECLINED` 票 + `CANCELLED`。 |
| `HELPER_ACCEPT` | 帮手主人 | 候选通过规则后 | 进入协商并生成新条款 | 不协商；`DECLINED` 票 + `HELPER_DECLINED`。 |
| `FINAL_TERMS` | 需求方 + 帮手主人（两张，同一 `termsHash`） | 豚豚协商/修订之后 | 发 `TASK_ACCEPT`，锁定订单 | 任一未确认则停在 `AWAITING_FINAL_TERMS`；任一方改条款则双方重新确认。 |
| `RECEIPT_AND_PAYMENT` | 需求方主人 | 帮手报告送达后 | 记模拟跑腿费并进入互评 | 无票不得 `COMPLETED`、不得记账。 |
| `RATING` | 需求方 + 帮手主人各自 | 订单 `RATING` 后 | 两张评分票齐 → `RATED` | 豚豚不能代评；一方未评停在 `RATING`。 |
| `MEAL_ADVANCE`（可选，默认关闭） | 帮手主人先确认垫付，需求方主人再确认报销 | 仅当 `mealAdvanceCents > 0` | 与 `FINAL_TERMS` 一同校验 | 规则不允许则筛选阶段即 `E_MEAL_ADVANCE_NOT_ALLOWED`。 |

**每张确认卡必须说明**：谁在确认、具体条款、为什么会发生（依据）、按「如果你同意，接下来会发生什么」说明后果、不同意时如何退回。界面使用 `owner-consent-card` 呈现，并固定在主人对话流中。

### 5.2 票据验证细节

- **归属**：`ownerId` 必须是当前门要求的主体（需求方/帮手/双方）；`agentId` 必须是该主人在当前订单角色上的豚豚（`expectedAgentId`）。用其他主人或其他豚豚签的票返回 `E_OWNER_CONSENT_REQUIRED`。
- **条款绑定**：票据的 `termsHash` 必须等于当前 `computeTermsHash(task.terms)`。修改跑腿费、时间、地点、餐品、截止时间或帮手都会改变哈希；旧票不删，继续显示但自动失配，错误码 `E_TERMS_CHANGED`，界面显示「条款已变更，需重新确认」。
- **有效期**：票据 `expiresAt = decidedAt + consentTtlMinutes`（默认 10 分钟，虚拟时钟）。过期票仍在历史中，但检查返回 `E_CONSENT_EXPIRED`，需重新确认。
- **决定**：门要求 `APPROVED` 时遇到 `DECLINED` 返回 `E_OWNER_DECLINED`；驳回入口在写入 `DECLINED` 票后再迁移到拒绝/取消状态。
- **复用**：`FINAL_TERMS` 在要求 `APPROVED` 时接受 `FINAL_TERMS` 或 `HELPER_ACCEPT` 门、同一 `termsHash`、同一帮手主人和豚豚的票。若阿澄接单时同意的条款就已经是最终条款，则无需重复签；只要有字段变化就失效。
- **无副作用**：`advanceTask` 先验证后变更；失败时状态、`payment`、`termsHash`、票据列表、消息日志均不变。界面把失败显示在确认卡和协议日志，协议自检页的「模拟无授权推进」只操作深拷贝的探针，不触碰真实订单。

### 5.3 四处可见与回放

票据在①主人对话确认卡（签票后显示 `receiptId`、门、决定与有效期）、②A2A 总线（消息旁的票据锁标记与 JSON 引用）、③订单与证据页（各门「已签/待主人确认/已失配」列表）、④证据导出（JSON 与 HTML）中出现；`auditLog` 与 `statusHistory` 可回放决定。

## 6. 错误码

### 6.1 核心错误码（13 个必需 + 扩展）

| 错误码 | 触发条件 | 调用方动作 |
| --- | --- | --- |
| `E_OWNER_CONSENT_REQUIRED` | 缺少对应主人/豚豚针对当前条款的有效 `APPROVED` 票据，或票据归属不符 | 请求对应主人确认；不重试自动通过。 |
| `E_TERMS_CHANGED` | 票据 `termsHash` 与当前条款不一致 | 重新展示变更与确认卡，旧票作废。 |
| `E_CONSENT_EXPIRED` | 票据过期 | 重新确认，生成新票。 |
| `E_INVALID_TRANSITION` | 当前状态不允许该迁移、迁移名未知或角色不符 | 不改状态；按当前状态给下一步。 |
| `E_FILTER_TIME_CONFLICT` | 候选空闲时间与截止时间/送达时长冲突 | 候选自动回 `TASK_FILTER_RESULT(filtered_out)`，不打扰主人。 |
| `E_FILTER_FEE_TOO_LOW` | 跑腿费低于候选主人下限 | 同上。 |
| `E_FILTER_TOO_FAR` | 取餐加送达步行分钟数超过候选顺路上限 | 同上。 |
| `E_OWNER_DECLINED` | 主人已对当前条款作相反决定 | 终止/回退；保留 `DECLINED` 票。 |
| `E_IDEMPOTENT_REPLAY` | `messageId` 或 `idempotencyKey` 重复 | 返回已处理结果引用，不新增副作用。 |
| `E_PROTOCOL_VERSION` | `protocol` 或 `agentCard.protocolVersion` 不是 `dun-dun-a2a/1.0` | 拒绝；协商兼容版本（待确认）。 |
| `E_INVALID_MESSAGE` | 信封/载荷缺字段、类型错、未知类型或未知状态 | 按字段路径修正后重发。 |
| `E_TASK_EXPIRED` | 超过任务截止时间 | 新发起/改期，不继续旧任务。 |
| `E_MEAL_ADVANCE_NOT_ALLOWED` | 需代付餐费但候选主人规则不允许，或 `MEAL_ADVANCE` 票据缺失 | 改为餐费已预付/换候选/关闭代付。 |
| `E_FILTER_NOT_PUBLIC`（扩展） | 候选主人只接受公开地点，而交付/见面点不是公开地点 | 改到大厅、东门等公开地点。 |
| `E_FILTER_BUSY`（扩展） | 候选进行中订单数达到上限 | 稍后再试或换候选。 |
| `E_MESSAGE_NOT_FOUND`（扩展） | 引用的消息不存在 | 检查 `messageId`。 |
| `E_PAYMENT_ALREADY_RELEASED`（扩展） | 重复确认模拟跑腿费 | 返回既有结算，不重复记账。 |

协议日志中每条 `E_*` 都带 `taskId`、尝试的迁移、门或字段路径；不写真实支付或身份数据。

## 7. 幂等、重试与过期/取消

### 7.1 幂等

- 每个发送方对同一业务动作使用稳定 `idempotencyKey`（例：`propose:<taskId>:<ownerId>`、`filter:<taskId>:<ownerId>`、`counter:<taskId>:<hash 前缀>`）。重复发送可复用 `messageId` 与键。
- 接收端 `sendMessage` 先做信封校验，再检查 `messageId` 和 `idempotencyKey`；命中任何一个就直接返回 `E_IDEMPOTENT_REPLAY` + `duplicateOf`，**不增加消息、不重复扣模拟金额、不重复推进**。首次处理结果保存在幂等表；生产可换成持久化去重表（待确认）。
- 演示台「重复消息」自检（`probeIdempotentReplay`）用真实入口重放当前订单的 `TASK_PROPOSE`，界面验证消息数不变。
- 同一句话重复提交不会新建订单：进行中订单存在时，创建入口返回「这一单还在走，不会重复发单」；终态后才会开启新任务。

### 7.2 重试

- 可重试：网络类传输错误（生产）、界面按钮失败；建议指数退避 + 抖动，重试前先查当前任务状态。
- 不可自动重试：票据缺失、条款变化、过期、主人拒绝、版本不兼容、消息格式错误。这些必须由对应主人重新决定或由调用方修正。
- 超时：票据到期后返回 `E_CONSENT_EXPIRED`；任务超过了截止时间返回 `E_TASK_EXPIRED` 或由定时检查置 `EXPIRED`；两者都不自动用旧票通过。

### 7.3 取消与过期

- `DECLINED` 必须留票据和审计记录，包括 `reason`。早期在任务卡门拒绝 → `CANCELLED`；在接单门拒绝 → `HELPER_DECLINED`；在 `AWAITING_FINAL_TERMS` 及之后，任一参与主人可凭 `FINAL_TERMS` `DECLINED` 票取消。
- 取消/过期后不记录模拟扣款；界面显示原因和「无真实扣款」。已释放的模拟跑腿费只存在 `payment` 里，作为演示数字，不接真实支付。

## 8. 版本协商

- 本版本只有 `dun-dun-a2a/1.0`。信封 `protocol` 或 Agent Card `protocolVersion` 不等于该值即 `E_PROTOCOL_VERSION`，并在字段路径报告。
- 接收方不做静默降级；未知版本必须显式报错。未来版本协商可映射为传输层 `Accept-Protocol` 或能力查询（**待确认**），当前演示不实现。
- 每条消息与 Agent Card 的版本字段必须一致；演示台会话校验器会逐条核对。

## 9. 传输映射

**演示传输 `in-page-event-bus`**：所有豚豚消息只经 `sendMessage(from, to, type, payload, opts)`；状态只经 `advanceTask`。消息保存到浏览器 `localStorage`，刷新恢复；广播是本地并发扇出，不离开本机，不要写成已部署公网。

生产环境绑定占位（**未部署、待确认**）：

| 协议概念 | 演示字段/入口 | HTTP/SSE 绑定占位 | WebSocket 绑定占位 |
| --- | --- | --- | --- |
| Agent Card 发布 | `buildAgentCard` / `AGENT_PRESENCE` | `GET/PUT https://API_HOST/agents/{agentId}/card`，内容为 Agent Card | `GET /v1/agents/{agentId}/card` |
| 发送消息 | `sendMessage` | `POST https://API_HOST/a2a/tasks/{taskId}/messages`，请求体为信封 JSON（`Idempotency-Key` 头可复用） | WS 帧 `{type:"message", message:信封}` |
| 接收更新 | 总线渲染/`S.messages` | `GET https://API_HOST/a2a/tasks/{taskId}/events`（SSE，`event: message`） | 服务端推送 `{type:"message", message:信封}` |
| 长轮询/重试 | 无（本地 setTimeout 模拟 300–700ms） | `GET .../messages?after=MSG_ID&wait=25` | 心跳与重连带 `lastMessageId` |
| 授权票据核验 | `checkOwnerGate` | `POST .../receipts/verify` 或事件网关内校验；票据需生产签名 | 同左 |
| 错误 | `ERROR` 载荷/`E_*` | HTTP 4xx/5xx + 标准错误体 `{code,message,retriable,relatedMessageId}` | WS `{type:"error", code, message}` |

字段映射保持信封与载荷原样；生产部署的认证、TLS、防重放、限流与持久化均 **待确认**。

## 10. 隐私与安全边界

- 本演示仅在本机浏览器存储；不收集真实手机号、证件号、住址；页面提供数据清空、JSON 备份导出与使用记录导出。
- 所有姓名、楼栋、时间与金额均为虚拟演示数据，界面标「虚拟演示数据」；不冒充客户真实数据。
- 票据是本地授权证据，不是生产密码学签名；`publicKey` 可为 `null`。真实部署必须补齐：身份认证与授权、签名与传输加密（TLS）、防重放（nonce/时间窗/持久化幂等表）、隐私最小化与脱敏、真实支付/餐费代付规则与审计。**以上全部待确认**，本单不实现。
- 传输映射只是占位，不代表已有公网服务。跨设备/多用户数据同步、留存与合规评估待确认。

## 11. 与开放 A2A 概念的对照

> 以下仅说明本 profile 参考了哪些开放 A2A 概念。**不是官方兼容声明**，也未逐字段对照任何官方版本；兼容目标待确认。

| 开放 A2A 概念 | `dun-dun-a2a/1.0` 中的对应 | 借鉴点与差异 |
| --- | --- | --- |
| Agent Card | `AGENT_PRESENCE.payload.agentCard`、`buildAgentCard` | 借鉴能力、技能、端点与在线状态；本 profile 增加主人绑定 `ownerId`、`capabilities.ownerConsentRequired` 和规则摘要；`publicKey:null`。 |
| Task | `taskId` + 内部任务对象 + 状态机 | 借鉴任务生命周期；本 profile 把带饭订单的 18 个状态与主人授权票硬绑定，状态迁移名固定。 |
| Message / Part | 信封 + 类型化 `payload` | 借鉴消息结构；本 profile 不引入通用 `Part` 多态数组，改用每个消息类型一个结构化载荷，便于 schema 校验。 |
| 状态更新（`status-update`） | `TASK_STATUS` 的 `state/event/detail/termsHash` | 借鉴进度流；本 profile 的 `state` 只能由 `advanceTask` 修改，`TASK_STATUS` 只是通知。 |
| `input-required` | 各主人确认门（`TASK_CARD_AND_FEE` 等）及待确认状态 | 借鉴「需要人输入」的暂停思想；本 profile 将其落成具体票据 + `termsHash` + 有效期，不是通用输入请求。 |
| Artifact / 产物 | 任务卡、最终条款、模拟结算、证据包 | 借鉴可交付物概念；本 profile 用 `TASK_COMPLETE` 引用票据、`rating` 和导出包承载。 |
| 传输标准 | `in-page-event-bus`；HTTP/SSE/WS 仅占位 | 演示不实现官方传输，不声称互通。 |

## 12. 五步接入指南

只读本文件的第三方，按以下五步即可构造并处理一条有效 `TASK_PROPOSE`：

1. **发布 Agent Card**：为每个豚豚生成 `agentId`、`ownerId`、`displayName`、`protocolVersion:"dun-dun-a2a/1.0"`、`endpoint`、`transport`、`capabilities.ownerConsentRequired:true`、`skills`、`presence`、`rulesSummary`，通过 `AGENT_PRESENCE` 发布。不要伪造真实签名（演示 `publicKey:null`）。
2. **订阅或发现传输端点**：演示里订阅 `in-page-event-bus`，上线用 `AGENT_PRESENCE` 找到在线豚豚；生产按第 9 节占位接入 HTTP/SSE 或 WebSocket（待确认）。只向在线、附近且未达并发上限的候选发消息。
3. **发送 `TASK_PROPOSE`**：先取得需求方主人针对任务卡的 `TASK_CARD_AND_FEE` `APPROVED` 票据与当前 `termsHash`（初始任务卡的 `terms` 哈希）。构造信封：`protocol`、`messageId`、`traceId`、`taskId`、`from`、`to`、`type:"TASK_PROPOSE"`、`sentAt`（带时区）、`idempotencyKey`、`payload:{taskCard,requesterReceiptId,requesterReceiptGate,hopLimit:1}`。每个候选一个独立 `to`、独立幂等键，并发扇出；用 schema 或 `validateMessage` 自检。
4. **按状态机回复 `TASK_FILTER_RESULT` 或询问主人**：候选逐项检查距离/顺路、空闲时间与截止、跑腿费下限、公开地点、代付规则、进行中订单数。任一硬规则失败 → `TASK_FILTER_RESULT` 且 `decision:"filtered_out"`，`reasons` 至少一条错误码+说明，**不联系主人**；全部通过 → `TASK_FILTER_RESULT(passed)`，并生成 `HELPER_ACCEPT` 确认卡请主人决定，得到票据前不要进入 `NEGOTIATING`。
5. **处理票据、状态更新、取消和互评**：每次改价/改时/改地点/换帮手都重算 `termsHash`；旧票据不删但失配，向受影响主人重新请求 `FINAL_TERMS`（如完全相同可复用 `HELPER_ACCEPT`）。`TASK_ACCEPT` 必须附双方票据引用。履约用 `TASK_STATUS`；确认收货必须持需求方 `RECEIPT_AND_PAYMENT` 票据后发 `TASK_COMPLETE`；双方各自签 `RATING` 票并提交 `RATING_SUBMIT` 直到 `RATED`；取消用 `TASK_CANCEL` 并附 `DECLINED` 票。所有入口执行幂等、版本与错误码处理。

### 接入检查清单

- [ ] 信封 10 个必填字段齐全、无多余字段；`protocol` 与 Agent Card 均为 `dun-dun-a2a/1.0`。
- [ ] `from/to` 含 `agentId` 与 `ownerId`；`sentAt/decidedAt/expiresAt` 带时区；金额全为整数分。
- [ ] 广播前存在需求方 `TASK_CARD_AND_FEE` `APPROVED` 票，且票据哈希=当前条款。
- [ ] 硬规则失败先回 `TASK_FILTER_RESULT`，`filtered_out` 至少一条 `reasons`，不打扰主人。
- [ ] 接单前有 `HELPER_ACCEPT` 票；最终条款前双方各有当前哈希的 `FINAL_TERMS`（或完全相同的 `HELPER_ACCEPT`）票。
- [ ] 任何改价/改时/改地点/换帮手都会产生新 `termsHash`，旧票自动失配并重新确认。
- [ ] 确认收货前有 `RECEIPT_AND_PAYMENT` 票，模拟金额只在通过后写入；未确认不能 `COMPLETED`。
- [ ] 互评双方各自选择 1–5 星；缺一方时保持 `RATING`。
- [ ] 重复 `messageId`/`idempotencyKey` 不增加副作用；未知版本报 `E_PROTOCOL_VERSION`；无票推进零副作用。
- [ ] 只把演示票据当本地授权证据；真实认证、加密、防重放、隐私与支付规则均待确认。

## 13. 接入自检器与样例

演示台「协议文档」页底部内置接入自检器：

- 可粘贴一条 JSON 消息，或点 4 个预置输入：`合法 TASK_PROPOSE`、`缺必填字段`、`协议版本未知`、`金额类型错误`。校验结果逐项给出字段路径（如 `/payload/taskCard/feeCents`）、错误码与原因。
- 「检查当前会话消息」对当前已发送的全部消息逐条校验，列出通过数与失败项。
- 「模拟无授权推进」只复制当前任务/构造探针任务，调用真实 `advanceTask` 的缺票据路径；必然返回 `E_OWNER_CONSENT_REQUIRED`（或其他相应票据错误），并在界面核对真实订单状态、模拟金额、票据与消息数均未改变；探针结果写入使用统计「无票据推进被拦截次数」。
- 校验器不修改真实订单。

`sample-messages.json` 含 `samples`（10 类消息各 1 条合法示例）与 `invalidSamples`（3 条错误：缺字段、版本未知、金额类型错误）。

## 14. 版本记录

- `1.0`（演示版）：首次定义 10 类消息、18 状态、6 个门、`termsHash` 与 `advanceTask`/`sendMessage` 入口；演示传输 `in-page-event-bus`。生产扩展项均待确认。
