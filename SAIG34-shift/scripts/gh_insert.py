# -*- coding: utf-8 -*-
import io

p = "github-site/index.html"
s = io.open(p, encoding="utf-8").read()

if "SAIG34-shift/" in s:
    print("already inserted")
    raise SystemExit(0)

card = """    <article class="card">
      <a href="SAIG34-shift/" target="_blank" rel="noopener">
        <img class="thumb" src="SAIG34-shift/screenshots/01-schedule.png" alt="SAIG34 同频远程上岗台排班表截图">
      </a>
      <div class="body">
        <div class="tagrow">
          <span class="tag">B60 · 自测通过</span>
          <span class="tag">本地优先 · 单文件 HTML</span>
          <span class="tag">读屏 / 大字 / 语音</span>
          <span class="tag">DIY · 一键整包</span>
        </div>
        <h2>#34 同频 · 远程上岗台：助残机器人咖啡厅排班、培训与计时结算</h2>
        <p>数命SPU社区 · B60：20 位虚拟员工、63 个岗位自动排班，0 冲突；岗前培训打卡、上岗计时按分钟向上取整、按分四舍五入结算（上周 63 条 11,322 分钟 ¥5,074.93）。界面支持读屏语义、16/18/20 三档大字、语音与文字指令；站内「设置」不改代码就能换单位名、主色、名册与规则，点一次「一键整包」导出本周排班、上周结算与使用记录。</p>
        <div class="links">
          <a class="btn primary" href="SAIG34-shift/" target="_blank" rel="noopener">打开上岗台</a>
          <a class="btn" href="SAIG34-shift/?date=2026-12-18&amp;reset=1" target="_blank" rel="noopener">演示入口</a>
          <a class="btn" href="SAIG34-shift/%E4%BD%BF%E7%94%A8%E8%AF%B4%E6%98%8E.html" target="_blank" rel="noopener">一页使用说明</a>
        </div>
      </div>
    </article>

"""

anchor = """    <article class="card">
      <a href="SAIG10-dashboard/?reset=1&demo=1" """
i = s.find(anchor)
assert i > 0, "card anchor missing"
# insert card right before SAIG10 card (i.e. after #33 card)
s = s[:i] + card + s[i:]

shots = """  <section class="shots">
    <h3>#34 关键截图（5 张）</h3>
    <div class="shotgrid">
      <a class="shot" href="SAIG34-shift/screenshots/01-schedule.png" target="_blank" rel="noopener">
        <img src="SAIG34-shift/screenshots/01-schedule.png" alt="01 · 本周排班：63/63 岗位、0 冲突，7 天 × 3 班段 × 3 岗位，顶部是「今天的新发现」与一键整包" loading="lazy">
        <span>01 · 本周排班：63/63 岗位、0 冲突，顶部「今天的新发现」+ 一键整包</span>
      </a>
      <a class="shot" href="SAIG34-shift/screenshots/03-clock-live.png" target="_blank" rel="noopener">
        <img src="SAIG34-shift/screenshots/03-clock-live.png" alt="03 · 上岗计时：按秒计时、分钟向上取整，结束后自动生成出勤记录与金额" loading="lazy">
        <span>03 · 上岗计时：按秒走表、分钟向上取整，结束自动生成记录</span>
      </a>
      <a class="shot" href="SAIG34-shift/screenshots/05-settle.png" target="_blank" rel="noopener">
        <img src="SAIG34-shift/screenshots/05-settle.png" alt="05 · 计时结算：上周 63 条 11,322 分钟应结 ¥5,074.93，培训 840 分钟不计薪" loading="lazy">
        <span>05 · 计时结算：63 条 11,322 分钟 ¥5,074.93，培训不计薪</span>
      </a>
      <a class="shot" href="SAIG34-shift/screenshots/08-voice.png" target="_blank" rel="noopener">
        <img src="SAIG34-shift/screenshots/08-voice.png" alt="08 · 语音与文字指令：说一句「打开排班 / 开始上岗 / 大字」即可执行，不能说话时打字等效" loading="lazy">
        <span>08 · 语音与文字指令：说一句就到，打字等效，读屏同步播报</span>
      </a>
      <a class="shot" href="SAIG34-shift/screenshots/13-diy.png" target="_blank" rel="noopener">
        <img src="SAIG34-shift/screenshots/13-diy.png" alt="13 · 设置（DIY）：不改代码换单位名、Logo 字、主色、名册 CSV 与规则，刷新仍在" loading="lazy">
        <span>13 · 设置（DIY）：换单位名/主色/名册与规则，刷新仍在</span>
      </a>
    </div>
  </section>

"""

anchor2 = """  <section class="shots">
    <h3>#26 关键截图（5 张）</h3>"""
j = s.find(anchor2)
assert j > 0, "shots anchor missing"
s = s[:j] + shots + s[j:]

io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("inserted, size", len(s))
