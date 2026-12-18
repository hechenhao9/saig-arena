# #06 管制刀具类物品识别（提示版）· 本地复核台

**一句话**：把一张图片拖进本机页面，≤1 秒给出「疑似刀具」提示框 + 置信度 + 局部放大图；值班员逐条确认/排除后一键导出整包。本机离线运行，只作提示、须人工复核，不做人脸识别、不输出身份信息。

- 发单方：江岸区公安分局 ｜ 验收席：T01 公共安全视觉 AI ｜ 分值：A·80
- 形态：本地服务（Python 3.12 标准库 HTTP + 浏览器单页），默认 `http://127.0.0.1:8022/`
- 模型：YOLO11n 单类 `knife`（`models/knife_best.pt`，微调自 Ultralytics `yolo11n.pt`，AGPL-3.0）+ CLIP ViT-B/32 语义复核（`models/clip/`，OpenAI CLIP，MIT，量化 ONNX），仅 CPU 推理

## 一、怎么打开（约 10 秒）
```powershell
cd 订单\SAIG06-knife
powershell -NoProfile -ExecutionPolicy Bypass -File run.ps1   # 或双击 start.cmd
# 浏览器打开 http://127.0.0.1:8022/
```
- 依赖：`python -m pip install -r requirements.txt`（ultralytics / pillow / numpy / onnxruntime / tokenizers，仅首次需要；模型权重已随包）。
- 硬件：Windows 10/11，Python 3.12，CPU 4 核起（推荐 8 核+），内存 8GB 起，无需 GPU、无需联网。
- 本机只监听 `127.0.0.1`；要同网段手机访问可 `python app.py --port 8022 --host 0.0.0.0`（仍不出局域网）。

## 二、三步上手
1. 左列点「一键演示（4 张样例）」或拖图/选图/Ctrl+V 粘贴 → 中间画布出现标注框，右列出现提示卡片。
2. 点卡片里的局部放大图看大图；点「确认提示」或「排除误报」（键盘 1 / 2，J/K 切换，Ctrl+Z 撤销）。
3. 右下「一键导出整包（报告+图+记录 ZIP）」；或「查看使用记录」「导出记录 CSV」。

## 三、五个别人没有的点
| # | 名字 | 谁的什么痛点 | 触发（≤2 步） | 文件 / 函数 | 实测证据 | 为什么别人没有 |
|---|---|---|---|---|---|---|
| 1 | **置信度分层双区提示 + CLIP 语义复核** | 值班员被低置信/长条物误报刷屏，误报超 5% | 上传任意图 → 看中列「已拦下的候选」；拖阈值滑块立即重算 | `core.py` `Engine.detect`（detections / suppressed）；`clip_verify.py` `ClipVerifier.score_box`；`index.html` `renderSuppressed()` | 一键演示 4 张：雨伞、香蕉 0 条提示；全量负样本误报 2.5%（3/121，`eval_final.json`） | 别人只给一个阈值数字，我们加本地 CLIP 复核并写明拦截原因 + 可调即时重算 |
| 2 | **放大复核卡 + 一键复核/撤销 + 全键盘** | 小目标看不清、复核点鼠标慢 | 点放大图 → 放大；按 `1/2` 确认/排除，`Ctrl+Z` 撤销 | `core.py` `_crop()`；`index.html` `openZoom()` / `setReview()` / `undoReview()` | `ui_test.mjs` T3/T4；截图 03-zoom.png | 别人一个框就完事，没有复核状态机与撤销 |
| 3 | **一键导出整包 ZIP** | 交接下一班要凑报告、标注图、记录三样 | 点右下「一键导出整包」→ 自动下载 | `index.html` `buildReport()` / `buildAnnotatedPng()`；`app.py` `/api/zip` | `ui_test.mjs` T11（PK 头 + 大小） | 别人只有截图；我们把报告+图+记录+说明打成一个包 |
| 4 | **今天的新发现 + 功能地图 + 成就连续天数** | 新用户不知道有哪些能力、用完就忘 | 打开即见首屏「今天的新发现」；按 `?` 看功能地图 | `index.html` `TIPS` / `renderTip()` / `openHelp()` / `ACH` | `ui_test.mjs` T8；截图 06-diy.png 首屏条 | 别人没有轮换发现与成就反馈 |
| 5 | **DIY 面板 + 换数据导入复核台账** | 换单位/换台账就要改代码；Excel 台账导错一行就覆盖旧数据 | 右上「DIY 设置」改单位名/主色/阈值 → 刷新仍在；「下载样表」→「选择文件导入」 | `index.html` `applyDiy()` / `parseLedgerText()`；localStorage `saig06.diy.v1`、`saig06.ledger.v1` | `ui_test.mjs` T9；`tools/ledger_test.mjs` L1–L6 全过 | 别人写死单位名，导入不做行级校验、失败还覆盖旧数据 |

## 四、红线（页面横幅常驻 + 代码注释 + 验收自评）
- 不做人脸识别 / 身份比对 / 不输出身份信息；
- 所有结果只作提示，必须人工复核，不自动定性、不自动处置；
- 本机离线运行，图片不上传第三方云端；
- 不使用任何真实监控图片（Simuletic 为 AI 合成 CCTV 风格图，COCO 为公开生活照片）。

## 五、目录
- 入口：`run.ps1`、`start.cmd`、`app.py`、`core.py`、`clip_verify.py`、`index.html`；模型 `models/knife_best.pt` + `models/clip/`；样例 `samples/`（6 张）。
- 数据与脚本：`prepare_data.py`、`train.py`、`eval.py`、`eval_final.py`、`tools/selftest.py`、`tools/ui_test.mjs`、`tools/ledger_test.mjs`、`screenshots/`（8 张：01-home、02-result、03-zoom、04-review、05-onekey、06-diy、07-pack、08-mobile）。
- 文档：`一页使用说明.md`、`使用说明.html`、`demo-script.md`（5 分钟演示）、`规格.md`、`检查标准.md`、`验收自查.md`、`来源与许可.md`、`交付说明.md`。
