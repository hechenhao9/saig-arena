# QA P1 复测记录（#30 · extractHours 出摊时间解析）

> 触发：`团队\验收\SAIG30-验收报告.md` §五 P1（QA 抽查 23 问，20 对 3 错，均在同一缺陷面）。
> 复测时间：2026-12-18（本地，Edge headless）。构建：`node build.mjs` → `index.html` 165,799 字节。

## 一、P1 修复前后（QA 原用例，逐字输入）

| 用例 | 第 3 句（原文） | 修复前（QA 报告） | 修复后（实测） |
|---|---|---|---|
| 甲 | 每周六周日早上十点到晚上六点在市集东口第二摊，电话 13800001234。 | 只有「每周六、日」，时段丢失 | 店铺信息「出摊时间 每周六、日 10:00–18:00」；问「几点出摊？」→「出摊时间：每周六、日 10:00–18:00。」（依据 · 第 3 句） |
| 乙 | 市集东口第二摊，周一休息，平时从早十点到晚六点，电话 13800005678。 | 显示「出摊时间：周一」 | 店铺信息「出摊时间 10:00–18:00」；问答「出摊时间：10:00–18:00。另：周一休息。」（依据 · 第 3 句）；「周一休息」进 notes，不进 hours |
| 丙 | 市集南门，周末在，早上九点到下午五点，微信 ayout_coffee。 | 答“没有写到出摊时间” | 店铺信息「出摊时间 每周六、日 09:00–17:00」；问答「出摊时间：每周六、日 09:00–17:00。」（依据 · 第 3 句） |

补充实测：
- 「工作日早上9点到下午6点在A区1号摊」→ `周一至周五 09:00–18:00`。
- 「每天十点到六点在A区1号摊」→ `每天 10:00–18:00`。
- 「周六休息，周日早上十点到下午四点」→ `周日 10:00–16:00` + notes「周六休息」。
- 兜底：第 3 句「我在市集A区1号摊，什么时候出摊看天气，微信 abc」→ `hours=""`、`hoursRaw="我在市集A区1号摊，什么时候出摊看天气"`；问「几点出摊？」→「摊主原话：我在市集A区1号摊，什么时候出摊看天气。去之前可以先问一句：微信 abc。」（依据 · 第 3 句）。
- 天气问法：「今天天气怎么样」→「摊主的三句话里没写到这个，我不乱猜。可以联系摊主：…」（basis 三句话里没写到），不再走口味模板。
- 序列化：`slimShop`/`expandShop` 增加 `hr` / `hoursRaw`；`server.py clean_shop` 保留 `hoursRaw`（截 120）。

## 二、QA 场景回放（`scripts\qa-replay.mjs`，跳过 `shot` 动作）

| 场景 | 命令 | 结果 |
|---|---|---|
| core（含甲/乙/丙、夸大拦截、样例库、质检台、说明） | `node scripts\qa-replay.mjs 团队\scenarios\SAIG30-core.json` | **25 pass / 0 fail**（跳过截图 4） |
| samples | `node scripts\qa-replay.mjs 团队\scenarios\SAIG30-samples.json` | 22 pass / 0 fail |
| mobile（390×844） | `node scripts\qa-replay.mjs 团队\scenarios\SAIG30-mobile.json` | 2 pass / 0 fail |
| edge（空输入/夸大拦截/超长/file） | `node scripts\qa-replay.mjs 团队\scenarios\SAIG30-edge.json` | 2 pass / 0 fail |
| doubleclick | `node scripts\qa-replay.mjs 团队\scenarios\SAIG30-doubleclick.json` | 1 pass / 0 fail |
| serverpub（服务模式发布） | `$env:QA_BASE='http://127.0.0.1:8765/'; node scripts\qa-replay.mjs 团队\scenarios\SAIG30-serverpub.json` | 4 pass / 0 fail（跳过截图 1） |
| server（/s/<id> 短链，店铺 ovf6abaj） | `$env:QA_BASE='http://127.0.0.1:8765/s/ovf6abaj'; node scripts\qa-replay.mjs 团队\scenarios\SAIG30-server.json` | 5 pass / 0 fail（跳过截图 1） |

场景回放器说明：`page` 字段存在时用 `file://` 打开；server 场景（无 page）用环境变量 `QA_BASE`。`shot` 动作跳过，不覆盖 QA 证据目录。`scripts\qa-replay-result.json` 为最后一次运行（server）的结果。

## 三、原回归套件

- `node src\test-engine.mjs` → 五家 `selftest 20/20`、`ALL_OK=true`。
- `node scripts\e2e.mjs` → 24 pass / 0 fail（B2 138 ms；C7 收摊 18:00；B5 三格齐全）。
- `node scripts\e2e-edge.mjs` → 12 pass / 0 fail（O4 老陈手工皂 出摊时间 每周六、日 11:00–18:00）。
- `node scripts\test-doubleclick.mjs` → `posts:1`（单次发布）。
- `node scripts\test-poster.mjs` → `pass:true`，立牌 192,447 字节 PNG。
- 服务：`python server.py 8765` 重启后 `/api/health` → `{"ok": true, "lan": "172.249.0.1", "port": 8765, ...}`。

## 四、改动文件

- `src\engine.js`：`periodAdd`、`cnNum/cnTimeToDigits`、`isRestClause/restNotesOf/extractWeek`、`extractHours`、`extractS3Notes`、`parseThree`（`hoursRaw` + rest notes）、`answerQuestion`（时间分支 + 天气守卫）、`slimShop/expandShop`。
- `src\app.js`：店铺信息格在无 `hours` 但有 `hoursRaw` 时显示「原话：…」。
- `src\index.template.html`：页脚文案「虚构样例与演示数据已标注」。
- `server.py`：`clean_shop` 保留 `hoursRaw`。
- `index.html`：重建，165,799 字节。
- 新增 `scripts\qa-replay.mjs`（QA 场景回放器）与本文件。
- 文档更新：`README.md`、`demo-script.md`、`验收自查.md`、`规格.md`、`检查标准.md`、`一页使用说明.md`、`交付说明.md`（字节数 165,799、上线 138ms；验收自查 v8 与风险/证据更新）。
