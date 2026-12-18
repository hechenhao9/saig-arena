# 模板字体（fonts/）

模板的 `@font-face` 按这个顺序找字体：`fonts/title.woff2` → `title.otf` → `title.ttf`（正文 `body.*` 同理）。
本目录已放入两份开源字体（SIL Open Font License 1.1，可商用）：

| 文件 | 来源 | 用途 |
|---|---|---|
| `title.ttf` | Noto Sans SC 可变字体（从本机 `C:\Windows\Fonts\NotoSansSC-VF.ttf` 复制） | 标题（font-family "T"） |
| `body.ttf` | Noto Serif SC 可变字体（从本机 `C:\Windows\Fonts\NotoSerifSC-VF.ttf` 复制） | 正文（font-family "B"） |

说明：
- 两份都是可变字体，模板的 `font-weight:100 900` 生效。
- 想换字体：把想用的字体更名为 `title.ttf` / `body.ttf` 覆盖即可（或放 `.woff2`/`.otf`，优先级更高）。
- 比赛若要求只用主办方字体清单里的字体，以主办方清单为准；确认授权后再替换。
- 复制模板到 `订单/<订单号>/` 时，**连 fonts 文件夹一起复制**，否则模板取不到字体。
