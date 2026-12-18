# #20 鱼籽炸酱面门店海报和图文（陶仙居 · C·40）

**一页说明**：给「陶仙居鱼籽炸酱面」的一套门店物料——2 张 A2 竖版海报、1 张 A2 新菜单图、6 张小红书图文（1242×1656）+ 发布文案；全部由 AI 辅助生成，**每张图都带「AI 生成」标识**。演示数据：价格、营业时间均为示例，地址与电话是【待店主填写】。

## 打开看（10 秒）

双击 `index.html`（或在本目录 `python -m http.server 8031` 后开 `http://127.0.0.1:8031/`）：一页看完 9 张图、下载 PDF/PNG、看印刷规格与价格核对。

## 目录

| 路径 | 是什么 |
|---|---|
| `posters/poster-01-signature.html` | 招牌海报源文件（A2，426×600 mm 含 3 mm 出血） |
| `posters/poster-02-lunch-set.html` | 午饭搭配海报源文件（18+2+3=23） |
| `posters/menu-01.html` | 菜单图源文件（四类 13 样；与 #17 点单页同价） |
| `xiaohongshu/xhs-01..06-*.html` | 6 张小红书图文源文件（1242×1656） |
| `xiaohongshu/xhs-01..06.png` | 6 张图文成品（直接上传） |
| `export/*.pdf` / `export/*.png` | 3 份印刷 PDF（矢量、426×600 mm、1 页）+ 3 张 PNG 预览（1610×2268） |
| `小红书文案.md` | 3 个标题、正文、7 个标签、评论区首条、发布检查清单 |
| `assets/` | `base.css`、`xhs.css`、`art/bowl.svg`（自绘矢量碗）、`fonts/`（OFL 字体） |
| `index.html` | 交付预览页（作品集 + 规格核对 + 价格表） |
| `screenshots/` | 11 张真实运行截图（1440×900） |
| `tests/` | `check_outputs.py`、`shots.mjs` 与两份实测报告 |
| `规格.md` `检查标准.md` `验收自查.md` `demo-script.md` `来源与许可.md` `AI标识清单.md` `交付说明.md` | 过程与交付文档 |

## 改字 / 改价（30 秒）

所有文字都在 HTML 里，直接改：海报 01 的 `¥18`、海报 02 三格与 `.total`、菜单 `menu-01.html` 的 13 个 `<span class="pr">`、图文 `xhs-03/04/05` 的对应价格；店名在 `.shop` / `.brand`，地址在 `xhs-06` 的 `.info` 与 `index.html`。改完按下面重导。

## 导出（在工作区根目录执行）

```powershell
# 印刷 PDF（矢量、1 页、426×600mm；建议送印用这个）
powershell -NoProfile -ExecutionPolicy Bypass -File tools\export.ps1 -Html 订单\SAIG20-poster\posters\poster-01-signature.html -Out 订单\SAIG20-poster\export\poster-01-signature.pdf -Pdf
powershell -NoProfile -ExecutionPolicy Bypass -File tools\export.ps1 -Html 订单\SAIG20-poster\posters\poster-02-lunch-set.html -Out 订单\SAIG20-poster\export\poster-02-lunch-set.pdf -Pdf
powershell -NoProfile -ExecutionPolicy Bypass -File tools\export.ps1 -Html 订单\SAIG20-poster\posters\menu-01.html          -Out 订单\SAIG20-poster\export\menu-01.pdf -Pdf
# PNG 预览（1610×2268）
powershell -NoProfile -ExecutionPolicy Bypass -File tools\export.ps1 -Html 订单\SAIG20-poster\posters\poster-01-signature.html -Out 订单\SAIG20-poster\export\poster-01-signature.png -Width 1610 -Height 2268
powershell -NoProfile -ExecutionPolicy Bypass -File tools\export.ps1 -Html 订单\SAIG20-poster\posters\poster-02-lunch-set.html -Out 订单\SAIG20-poster\export\poster-02-lunch-set.png -Width 1610 -Height 2268
powershell -NoProfile -ExecutionPolicy Bypass -File tools\export.ps1 -Html 订单\SAIG20-poster\posters\menu-01.html          -Out 订单\SAIG20-poster\export\menu-01.png -Width 1610 -Height 2268
# 小红书 6 张（1242×1656；把 NAME 换成 xhs-01-cover / xhs-02-ingredients / xhs-03-lunch-combo / xhs-04-noodles / xhs-05-snacks-drinks / xhs-06-visit）
powershell -NoProfile -ExecutionPolicy Bypass -File tools\export.ps1 -Html 订单\SAIG20-poster\xiaohongshu\NAME.html -Out 订单\SAIG20-poster\xiaohongshu\NAME.png -Width 1242 -Height 1656
```

## 自测（在 `订单/SAIG20-poster/` 执行）

```
python tests\check_outputs.py   → 42/42 PASSED（尺寸、PDF 页框、无外链、AI 标识、13 项同价、红线词）
node   tests\shots.mjs         → SHOTS OK，11 张 1440×900 截图，pageErrors 0、无溢出
```

## 限制与假设

1. 插画是**矢量示意**（自绘 SVG 碗），不是门店实拍或 AI 位图（本机图像生成通道 429 限流，改用 SVG/CSS 矢量手绘，效果见截图 06–11）。
2. 菜单与价格为**自拟示例**（订单允许）；营业时间也是示例；地址、电话原话未给 → 标【待店主填写】，不编造。
3. PDF 为 RGB，印厂按设备转 CMYK；暖红 `#c2452a` 建议先打 A3 小样。
4. 所有图无外链，断网可打开；字体为 Noto Sans/Serif SC（OFL）。
