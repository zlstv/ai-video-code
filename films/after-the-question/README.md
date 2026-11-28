# 《提问之后》

Phase 1。给「智感——中国美术家协会第二届数字艺术展览暨 CAFAM 数智艺术展 2026」的代码短片。作者张裕民。本期是分镜、可寻址的确定性渲染器、12 张 1920×1080 静帧，以及约 31 秒的节奏预览。**不要在这一期渲染完整的 3 分钟 1080p 成片。**

论点：当机器要把答案立刻补完，教室里最珍贵的是提问之后、还没被计算的沉默。

## 先看哪里

| 文件 | 内容 |
|---|---|
| [STORYBOARD.md](STORYBOARD.md) | 统一时间轴：每镜入出点、文字、运动、转场、声音设计 |
| [stills/](stills/) | 12 张静帧，按叙事顺序命名 |
| [preview/after-the-question-preview.mp4](preview/after-the-question-preview.mp4) | 三段原速摘录，约 31 秒 |
| [EXHIBITION.md](EXHIBITION.md) | 作品阐释、技术说明、展陈要求、版权与人工智能使用声明（草稿） |
| [LICENSES.md](LICENSES.md) | 字体与素材许可 |
| [preview.html](preview.html) | 可拖动时间的工作台 |

## 预览

在这个目录启动静态服务再打开页面。直接用 `file://` 时，浏览器可能拒绝加载旁边的字体。

```bash
cd films/after-the-question
python3 -m http.server 8765 --bind 127.0.0.1
```

浏览器打开 `http://127.0.0.1:8765/preview.html`。拖动时间轴即可寻址。空格播放，左右方向键逐帧，按住 Shift 为 1 秒。

工作台底部的说明和按钮不是影片的一部分。成片导出调用的是画布上的 `ATQ.render(t)`，不截工作台。

## 导出静帧与预览

需要本机的 Chrome / Chromium，以及 FFmpeg。脚本使用已安装的 `puppeteer-core`，不会另下一份浏览器。

```bash
cd films/after-the-question
npm install
npm run audit      # 字体、确定性、边距、有没有空帧
npm run stills     # stills/*.png ，1920×1080
npm run preview    # preview/after-the-question-preview.mp4
```

`npm run phase1` 会连着做静帧和预览。

导出前会等待 `document.fonts.ready`，并预加载宋体、黑体、文楷、等宽数字。缺字、文字越出安全边距、或整帧几乎没有变化，脚本会失败。确定性检查会在 `t = 44` 画一帧，跳到别的时间，再画 `t = 44`，两帧必须相同。

预览的编码（已经跑通）：

```bash
ffmpeg -y -framerate 30 -i preview/frames/f%04d.jpg \
  -f lavfi -i anullsrc=r=48000:cl=stereo -shortest \
  -c:v libx264 -preset medium -crf 18 -pix_fmt yuv420p \
  -c:a aac -b:a 128k -movflags +faststart \
  preview/after-the-question-preview.mp4
```

预览是 1280×720。左下角「沉默 / 补全 / 呼吸」只属于样片。正片时间见 STORYBOARD。音轨是静音，不是配乐。

## 二期成片（本期不要跑）

目标：1920×1080，30 fps，约 180 秒，H.264，`yuv420p`，AAC，48 kHz，`-movflags +faststart`，体积不超过 500MB。画面仍由 `ATQ.renderAt(t, 1920, 1080)` 逐帧生成，`t = frameIndex / 30`。建议编码：

```bash
ffmpeg -y -framerate 30 -i frames/f%05d.png \
  -i score.wav \
  -c:v libx264 -preset slow -crf 17 -pix_fmt yuv420p \
  -c:a aac -b:a 192k -ar 48000 \
  -movflags +faststart \
  out/after-the-question.mp4
```

5400 帧。声音若有，只能是程序合成或已获授权的录音。作者看过静帧之后再开这一步。

## 渲染约定

- 设计坐标永远是 1920×1080。`render(t)` 再缩放到画布。
- 不使用墙钟、`Math.random`、CSS 动画。尘埃和颗粒来自种子 `20261130`。
- 播放键只推动工作台的时间读数。画的内容仍然只取决于 `t`。
