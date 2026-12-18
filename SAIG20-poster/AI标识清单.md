# AI 生成标识清单 · #20

> 订单要求「所有 AI 生成的图片加 AI 生成标识」。本单 9 张成品图**逐张带标**（画面内可见），文案另有声明。校验脚本：`tests/check_outputs.py` 对 9 个页面逐个断言「含 `AI 生成` 文本 + `.ai-badge`」。

## 一、逐张位置与文案

| # | 成品文件 | 源文件 | 标识位置 | 图上标识文字 |
|---|---|---|---|---|
| 1 | `export/poster-01-signature.png` / `.pdf` | `posters/poster-01-signature.html` | 页底、深色页脚上方左侧（`.airow`，距底 92 mm） | `＋AI 生成` 深底圆角角标 + 「AI 生成标识：本图的插画与排版由 AI 辅助生成 · 演示物料，菜品、价格与营业时间为示例，以店内实际为准。」 |
| 2 | `export/poster-02-lunch-set.png` / `.pdf` | `posters/poster-02-lunch-set.html` | 同上 | 同上 |
| 3 | `export/menu-01.png` / `.pdf` | `posters/menu-01.html` | 同上 | `＋AI 生成` + 「AI 生成标识：本菜单图的插画与排版由 AI 辅助生成 · 示例菜单，菜品、价格与营业时间为示例，以店内公示为准。」 |
| 4 | `xiaohongshu/xhs-01.png` | `xiaohongshu/xhs-01-cover.html` | 图底左（`.ft`，84px 页边内） | `＋AI 生成` 角标 + 「AI 辅助生成 · 示例菜单与价格为演示，以店内实际为准」 |
| 5 | `xiaohongshu/xhs-02.png` | `xiaohongshu/xhs-02-ingredients.html` | 同上 | 同上 |
| 6 | `xiaohongshu/xhs-03.png` | `xiaohongshu/xhs-03-lunch-combo.html` | 同上 | 同上 |
| 7 | `xiaohongshu/xhs-04.png` | `xiaohongshu/xhs-04-noodles.html` | 同上 | 同上 |
| 8 | `xiaohongshu/xhs-05.png` | `xiaohongshu/xhs-05-snacks-drinks.html` | 同上 | 同上 |
| 9 | `xiaohongshu/xhs-06.png` | `xiaohongshu/xhs-06-visit.html` | 同上 | 同上 |

## 二、画面外声明

- `小红书文案.md` 正文末段：「说明：本组图与文案为演示物料；插画与排版由 AI 辅助生成，图上均有「AI 生成」标识；菜品、价格与营业时间为示例，以店内实际为准。」
- `index.html` 页头、规格表「AI 标识」行、页脚均有「AI 辅助生成 / 每张图带 AI 生成标识」说明。
- `README.md`、`规格.md`、`验收自查.md`、`来源与许可.md` 均写明 AI 辅助生成与标识方式。

## 三、发布/印刷时注意

1. 小红书、大众点评等平台若在发布页提供「AI 生成」声明开关，请按平台要求勾选（图上的角标与文案声明不替代平台声明）。
2. 印刷送印保持页面 426×600 mm 不动，底部 `airow` 位于安全区内（距裁切线 14 mm），裁切后标识不会被裁掉。
3. 平台若做九宫格自动裁切，裁切比例 1:1 时请检查图底角标是否被裁：把 `assets/xhs.css` 的 `.ft { bottom: 44px }` 改 70px 后重导即可。
4. 若后续替换为门店实拍照片，请从画面中移除「AI 生成」角标与「AI 辅助生成」字样，只保留「示例价格」说明；若同时改了文案，请一并删掉文案里的 AI 声明段。

## 四、机器校验

```
python tests\check_outputs.py
→ PASS posters\poster-01-signature.html 含 AI 生成标识
→ PASS posters\poster-02-lunch-set.html 含 AI 生成标识
→ PASS posters\menu-01.html 含 AI 生成标识
→ PASS xiaohongshu\xhs-01-cover.html 含 AI 生成标识
→ …（6 张图文逐个 PASS）
→ PASS 文案含 AI 辅助生成声明
```
