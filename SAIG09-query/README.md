# 一句话查抓拍（SAIG #09）· 本地离线

**输入一句中文描述，找回那张抓拍。** 例：`下午3点后，穿黄色上衣的人`。支持时间段 / 摄像头筛选，勾选结果后一键导出 ZIP；全程本机运行，不上传任何图片。

## 怎么跑（Windows，Python 3.12 实测）
1. 依赖（一次）：
   ```
   python -m pip install torch torchvision --index-url https://download.pytorch.org/whl/cpu
   python -m pip install -r requirements.txt
   python -m pip install --no-deps cn-clip==1.6.0
   ```
   （cn_clip 必须 `--no-deps`：它的 lmdb 依赖在 Windows 会尝试编译 py-lmdb 而失败；推理用不到 lmdb。）
2. 模型权重（一次，约 760 MB；本目录 `models\` 已带则跳过）：`python tools\fetch_models.py`
3. 启动：`powershell -ExecutionPolicy Bypass -File run.ps1`（或双击 `start.cmd`）→ 打开 `http://127.0.0.1:8019/`
4. 自测：`python tools\selftest.py`（10 条有答案描述、筛选、导出、红线；结果写 `selftest_report.txt`）

## 硬件要求
- x86-64 CPU ≥4 核、内存 ≥8 GB（推荐 16 GB）、磁盘 ≥1.2 GB、Python 3.12；**不需要 GPU**。
- 实测：Intel Core Ultra 9 285H / 32 GB / 无 CUDA —— 启动 4.7 s（已有索引）；49 张全量建索引 16.3 s；自测 10 条查询 44–114 ms。

## 模型、许可证、准确率（一页说明）
- **Chinese-CLIP ViT-B/16**（`OFA-Sys/Chinese-CLIP`，MIT；权重 `AI-ModelScope/chinese-clip-vit-base-patch16` 的 `clip_cn_vit-b-16.pt`，753,196,934 字节）：中文文本 ↔ 图片向量相似度，CPU 推理。
- **YOLO11n**（`ultralytics`，**AGPL-3.0**；5.6 MB）：只取「人」这一类框做裁切；无框时整图。裁切相似度 0.70 + 整图 0.30 加权。
- **规则层**：把颜色/衣物/物件词（红黄蓝…上衣/裤子/双肩包）与 `下午3点后 / 9点到11点 / 2号摄像头` 解析成筛选与加分（最多 +0.12）；键点见 `core.py` 的 `parse_query` / `extract_hints` / `_attr_boost`。
- **准确率自测**（`python tools\selftest.py`，结果文件 `selftest_report.txt`）：10 条有标准答案的中文描述 **hit@1 = 10/10、hit@5 = 10/10**（验收门槛：前 5 ≥7）；一次查询最慢 **114 ms**（门槛 30 s）；12 条扩展查询 hit@1 10/12（未命中：灰色 1 条、黑色上衣无标准答案 1 条）。

## 演示数据
`data\images` 共 49 张 1280×720：本赛 `#07` 订单同一套**程序向量绘制合成插画**（每张带「合成演示画面」水印），非真实监控、无人脸与个人身份信息；`data\labels.json` 为生成器标签。无网络依赖、页头常驻「演示数据：程序合成插画」。

## 红线（代码与页面都在执行）
- 不做人脸识别、不做身份比对、不输出任何人的身份信息；结果仅为线索提示，**须值班人员人工复核**，系统不自动定性、不自动处置。
- 天然离线：无 CDN、无网络字体、无第三方接口；`qa-run` 记录的 60 个请求全部发往 `127.0.0.1:8019`。

## 目录与可改点
- `index.html`：单页（内联 CSS/JS）。示例 chip、文案、主题色在 `<script>` 顶部；结果数 12/24/50。
- `core.py`：模型文件名/路径（`find_clip_dir` / `find_yolo_path`）、`_attr_boost` 权重、`parse_query` 时间与摄像头词表、`classify_color_name` 阈值。
- `data\metadata.json`：摄像头名/别名/时间；**换图**：右侧「换图 / 导入抓拍」上传（自动登记、增量重建），或把图放进 `data\images` 后点「重建索引」——文件名带 `20261218_153000` 会识别时间，带 `C1`–`C4` 会识别摄像头。CLI：`python tools\selftest.py`。
- `screenshots\`：6 张真实运行截图（首页 / 查询 / 详情 / 纯颜色 / 摄像头筛选 / 手机 390×844）。

## 已知限制（如实）
- 演示图是插画；换真实监控/照片时语义排序仍可用，但 HSV 颜色规则在光照差异下命中率会降。
- 时间解析支持常见说法（几点、几点到几点、几点后/前、上午/下午/晚上、N号摄像头或摄像头名）；不认识的写法保留给 CLIP。
- 当前规模 49 张；上千张按 0.2–0.5 s/张建索引，查询为毫秒级向量内积。
