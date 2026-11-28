# 字体与素材许可

《提问之后》画面里没有照片、没有生成式图像、没有视频素材、没有第三方音乐。尘埃、颗粒、光、格子、问号轨迹、手与坐姿轮廓都由 `src/film.js` 绘制。随机只来自固定种子 `20261130`。

字体文件已放在 `fonts/`，许可全文在 `fonts/licenses/`。构建静帧和预览不需要再联网下载字体。

## 用到的字体

| 画面家族 | 上游字体 | 版本 / 来源 | 许可 | 本片用法 |
|---|---|---|---|---|
| `ATQ Serif` | Noto Serif SC | Google Fonts，字重 500。2026-11-28 取 CSS API 中覆盖所用汉字的 woff2 分片 | SIL Open Font License 1.1。版权见 `fonts/licenses/OFL-NotoSerifSC.txt`（Adobe，保留名 Source） | 你还在想、提问之后、张裕民 |
| `ATQ Sans` | Noto Sans SC | Google Fonts，字重 400。同上，只取覆盖所用汉字与标点的分片 | SIL OFL 1.1。`fonts/licenses/OFL-NotoSansSC.txt` | 标准答案及其回声 |
| `ATQ Kai` | 霞鹜文楷 LXGW WenKai | [v1.530](https://github.com/lxgw/LxgwWenKai/releases/tag/v1.530) Regular | SIL OFL 1.1，并含上游附加许可。`fonts/licenses/OFL-LXGWWenKai.txt` | 仅「先别答」 |
| `ATQ Mono` | JetBrains Mono | [v2.304](https://github.com/JetBrains/JetBrainsMono/releases/tag/v2.304) Regular | SIL OFL 1.1。`fonts/licenses/OFL-JetBrainsMono.txt` | 仅数字 0–9 与小数点，画面上只用 0–4 |

CSS 里的家族名（`ATQ Serif` 等）是页面别名，不是新的字体商品名。名称表仍保留上游字体名。

## 霞鹜文楷的子集

上游 OFL 附加许可允许：在不修改字体源码的前提下，为**网页字体投送**做子集或格式转换（例如 WOFF2），只要不把该子集当作可安装的桌面字体再发布。

本仓库只提交 `fonts/LXGWWenKai-subset.woff2`。子集字符仅为「先别答」，由 `pyftsubset --flavor=woff2` 从 v1.530 Regular 生成，供 `preview.html` 的 `@font-face` 使用，不作为桌面字体分发。

JetBrains Mono 同样只提交数字子集的 WOFF2。Noto 文件是 Google Fonts 按 unicode-range 切好的 WOFF2，只保留了覆盖本片用字的那些分片。

## 画面实际用字

导出前会等 `document.fonts.ready`，并按家族预加载这些字，再逐字检查是否落到指定字体、是否有墨：

- 宋体：你还在想提问之后张裕民
- 黑体：思考是对信息的加工与输出。正确。已理解。下一步：
- 文楷：先别答
- 等宽：0123456789

问号不走字体，由曲线印章画出，因此不依赖「？」的字形。汉字逐字定位，不做自动换行，避免折行和溢出。导出脚本会拒绝越出安全边距的文字盒。

## 重新生成子集（可选）

已提交的 WOFF2 就是渲染所用文件。若要核对来源，可重新下载上游字体再子集，不要改画面里的家族名：

```bash
# 霞鹜文楷 v1.530
curl -fsSL -L -o /tmp/LXGWWenKai-Regular.ttf \
  https://github.com/lxgw/LxgwWenKai/releases/download/v1.530/LXGWWenKai-Regular.ttf
pyftsubset /tmp/LXGWWenKai-Regular.ttf --text="先别答" --flavor=woff2 \
  --output-file=fonts/LXGWWenKai-subset.woff2 \
  --layout-features='*' --glyph-names --symbol-cmap --legacy-cmap \
  --notdef-glyph --notdef-outline --recommended-glyphs \
  --name-IDs='*' --drop-tables+=DSIG

# JetBrains Mono v2.304
curl -fsSL -L -o /tmp/JetBrainsMono-Regular.ttf \
  https://raw.githubusercontent.com/JetBrains/JetBrainsMono/v2.304/fonts/ttf/JetBrainsMono-Regular.ttf
pyftsubset /tmp/JetBrainsMono-Regular.ttf --text="0123456789." --flavor=woff2 \
  --output-file=fonts/JetBrainsMono-subset.woff2 \
  --layout-features='*' --glyph-names --symbol-cmap --legacy-cmap \
  --notdef-glyph --notdef-outline --recommended-glyphs \
  --name-IDs='*' --drop-tables+=DSIG
```

Noto 分片来自：

```text
https://fonts.googleapis.com/css2?family=Noto+Serif+SC:wght@500&family=Noto+Sans+SC:wght@400&display=swap
```

只下载 unicode-range 覆盖上述用字的那些 `@font-face`，保存为 `fonts/sans-*.woff2` 与 `fonts/serif-*.woff2`，并写入 `fonts/faces.css`。

## 声音

本期没有音乐文件。预览里的 AAC 是 FFmpeg `anullsrc` 生成的静音，48 kHz，立体声，用来走通封装。二期若加声音，只用程序合成或已获授权的录音。
