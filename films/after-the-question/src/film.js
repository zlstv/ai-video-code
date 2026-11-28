/* 《提问之后》
   Every frame is a pure function of t (seconds). Same t → same pixels.
   No wall clock, no Math.random, no CSS animation on the export path.
   Design space is always 1920×1080. render() scales to the canvas.
   Seed 20261130. Phase 1 does not encode the full three minutes. */
(function () {
  const DUR = 180;
  const FPS = 30;
  const SEED = 20261130;
  const W = 1920;
  const H = 1080;

  const COPY = {
    question: "你还在想",
    title: "提问之后",
    author: "张裕民",
    answer: "思考是对信息的加工与输出。",
    echo: ["正确。", "已理解。", "下一步：输出。"],
    kai: "先别答",
    digits: "0123456789.",
  };

  const SHOTS = [
    { id: "01", t0: 0, t1: 8, name: "空教室 · 光" },
    { id: "02", t0: 8, t1: 14, name: "粉笔灰" },
    { id: "03", t0: 14, t1: 22, name: "未完成的板书" },
    { id: "04", t0: 22, t1: 32, name: "字悬在空中" },
    { id: "05", t0: 32, t1: 50, name: "问号落下 · 沉默" },
    { id: "06", t0: 50, t1: 66, name: "词元" },
    { id: "07", t0: 66, t1: 80, name: "标准答案" },
    { id: "08", t0: 80, t1: 94, name: "网格在看" },
    { id: "09", t0: 94, t1: 114, name: "手 · 停顿" },
    { id: "10", t0: 114, t1: 132, name: "笔迹与呼吸" },
    { id: "11", t0: 132, t1: 160, name: "叠合" },
    { id: "12", t0: 160, t1: 180.01, name: "问号留下 · 片名" },
  ];

  const STILLS = [
    { file: "01-empty-classroom.png", t: 6.5, shot: "01" },
    { file: "02-chalk-dust.png", t: 11.5, shot: "02" },
    { file: "03-unfinished-writing.png", t: 19.5, shot: "03" },
    { file: "04-characters-hang.png", t: 30, shot: "04" },
    { file: "05-stretched-silence.png", t: 44, shot: "05" },
    { file: "06-tokens.png", t: 62, shot: "06" },
    { file: "07-autocomplete.png", t: 77, shot: "07" },
    { file: "08-seeing.png", t: 90, shot: "08" },
    { file: "09-hand.png", t: 106, shot: "09" },
    { file: "10-handwriting.png", t: 126, shot: "10" },
    { file: "11-overlay.png", t: 146, shot: "11" },
    { file: "12-remains-title.png", t: 176, shot: "12" },
  ];

  /* Preview excerpts. Labels are burned only by the exporter, never by render(). */
  const PREVIEW = [
    { label: "沉默", t0: 34, t1: 41 },
    { label: "补全", t0: 69, t1: 76 },
    { label: "呼吸", t0: 101, t1: 117.2 },
  ];

  const CHALK = [231, 225, 214];
  const AMBER = [226, 164, 92];
  const CYAN = [142, 212, 207];
  const SANS = [214, 226, 224];

  const APPEAR = [13.2, 14.6, 16.0, 17.4];
  const HANG_X = [168, 430, 708, 986];
  const HANG_DY = [-10, -46, 32, -18];
  const Q_BASE = 508;
  const Q_SIZE = 120;
  const BOARD_BASE = 678;

  /* Seated profile, facing left, no face. Local coordinates, y up negative. */
  const FIG = { ox: 1588, oy: 688 };

  const KAI_START = [114, 116.5, 119];
  const KAI_ROT = [-0.055, 0.032, -0.02];
  const KAI_DY = [9, -8, 11];
  const KAI_SIZE = 118;
  const KAI_BASE = 858;
  const KAI_X = 588;

  let boxes = [];
  let grain = null;

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function smoother(t) { t = clamp(t, 0, 1); return t * t * t * (t * (t * 6 - 15) + 10); }
  function lin(t, a, b) {
    if (b <= a) return t >= b ? 1 : 0;
    return clamp((t - a) / (b - a), 0, 1);
  }
  function env(t, a, b) { return smoother(lin(t, a, b)); }
  function easeInCubic(t) { t = clamp(t, 0, 1); return t * t * t; }
  function rgba(rgb, a) { return "rgba(" + rgb[0] + "," + rgb[1] + "," + rgb[2] + "," + a + ")"; }
  function mix(a, b, t) { return a.map(function (v, i) { return Math.round(v + (b[i] - v) * t); }); }

  function hash(i, n) {
    let a = (Math.imul(i >>> 0, 0x9E3779B1) ^ Math.imul((n >>> 0), 0x85EBCA6B) ^ SEED) >>> 0;
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  function track(name, x, y, w, h, kind) {
    boxes.push({ name: name, x: x, y: y, w: w, h: h, kind: kind || "text" });
  }

  function lightShift(t) { return (t / DUR) * 28; }

  function breathAmt(t) {
    if (t < 108 || t > 136) return 0;
    const s = 0.5 - 0.5 * Math.cos((2 * Math.PI * (t - 108)) / 5.2);
    const gate = env(t, 108, 110.4) * (1 - env(t, 128, 136));
    return s * gate;
  }

  function grainCanvas() {
    if (grain) return grain;
    grain = document.createElement("canvas");
    grain.width = 512;
    grain.height = 512;
    const g = grain.getContext("2d");
    const img = g.createImageData(512, 512);
    for (let i = 0; i < 512 * 512; i++) {
      const n = hash(i, 4);
      const a = n > 0.84 ? Math.floor(18 + n * 50) : 0;
      const v = 190 + Math.floor(hash(i, 5) * 50);
      img.data[i * 4] = v;
      img.data[i * 4 + 1] = v;
      img.data[i * 4 + 2] = v - 8;
      img.data[i * 4 + 3] = a;
    }
    g.putImageData(img, 0, 0);
    return grain;
  }

  function scratch() {
    if (!ATQ._scratch) {
      const c = document.createElement("canvas");
      c.width = W;
      c.height = H;
      ATQ._scratch = c;
      ATQ._sctx = c.getContext("2d");
    }
    const g = ATQ._sctx;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.filter = "none";
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
    g.clearRect(0, 0, W, H);
    return g;
  }

  function cubic(p0, p1, p2, p3, t) {
    const u = 1 - t;
    return [
      u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
      u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1],
    ];
  }

  function distPointSeg(px, py, a, b) {
    const vx = b[0] - a[0];
    const vy = b[1] - a[1];
    const l2 = vx * vx + vy * vy || 1;
    let u = ((px - a[0]) * vx + (py - a[1]) * vy) / l2;
    u = clamp(u, 0, 1);
    return Math.hypot(px - (a[0] + u * vx), py - (a[1] + u * vy));
  }

  function pointInPoly(x, y, pts) {
    let inside = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const yi = pts[i][1];
      const yj = pts[j][1];
      const xi = pts[i][0];
      const xj = pts[j][0];
      if (((yi > y) !== (yj > y)) && (x < ((xj - xi) * (y - yi)) / ((yj - yi) || 1e-9) + xi)) inside = !inside;
    }
    return inside;
  }

  function figP(x, y) { return [FIG.ox + x, FIG.oy + y]; }

  function figureModel() {
    return {
      head: { c: figP(-8, -198), rx: 30, ry: 36 },
      chains: [
        [figP(-8, -162), figP(-2, -118), figP(20, -36), figP(12, 22)],
        [figP(-12, -150), figP(-46, -64), figP(-16, 10), figP(12, 22)],
        [figP(12, 22), figP(-64, 36), figP(-142, 54), figP(-132, 154), figP(-176, 162)],
      ],
    };
  }

  function smoothClosed(ctx, pts) {
    const n = pts.length;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const p0 = pts[(i - 1 + n) % n];
      const p1 = pts[i];
      const p2 = pts[(i + 1) % n];
      const p3 = pts[(i + 2) % n];
      if (i === 0) ctx.moveTo(p1[0], p1[1]);
      ctx.bezierCurveTo(
        p1[0] + (p2[0] - p0[0]) / 6,
        p1[1] + (p2[1] - p0[1]) / 6,
        p2[0] - (p3[0] - p1[0]) / 6,
        p2[1] - (p3[1] - p1[1]) / 6,
        p2[0],
        p2[1]
      );
    }
    ctx.closePath();
  }

  function chalkLine(ctx, x0, y0, x1, y1, amp, alpha, width, seed) {
    if (alpha < 0.004) return;
    const vertical = Math.abs(x1 - x0) < Math.abs(y1 - y0);
    const len = Math.hypot(x1 - x0, y1 - y0);
    const steps = Math.max(2, Math.ceil(len / 7));
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const x = lerp(x0, x1, u);
      const y = lerp(y0, y1, u);
      const n = (hash(seed * 17 + i, 8) - 0.5) * amp;
      const px = vertical ? x + n : x;
      const py = vertical ? y : y + n;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.strokeStyle = rgba(CHALK, alpha);
    ctx.lineWidth = width;
    ctx.stroke();
  }

  function layout(ctx, t) {
    ctx.save();
    ctx.font = "500 " + Q_SIZE + "px \"ATQ Serif\"";
    const chars = COPY.question.split("");
    let x = 188;
    const board = chars.map(function (ch) {
      const w = ctx.measureText(ch).width;
      const item = { ch: ch, x: x, w: w };
      x += w + 36;
      return item;
    });
    const lift = env(t, 22, 30.5);
    const snap = env(t, 50, 58);
    const glyphs = chars.map(function (ch, i) {
      return {
        ch: ch,
        i: i,
        x: lerp(board[i].x, HANG_X[i], lift),
        y: lerp(BOARD_BASE, Q_BASE + HANG_DY[i] * (1 - snap), lift),
        w: board[i].w,
        size: Q_SIZE,
        alpha: env(t, APPEAR[i], APPEAR[i] + 1.15) * (1 - env(t, 160, 168)),
      };
    });
    const mv = env(t, 162, 172);
    const mark = {
      cx: lerp(1236, 960, mv),
      cy: lerp(Q_BASE - 54, 318, mv),
      size: lerp(136, 112, mv),
      progress: env(t, 32, 40.4),
      alpha: env(t, 32, 33.6),
    };
    ctx.font = "400 " + KAI_SIZE + "px \"ATQ Kai\"";
    const kaiChars = COPY.kai.split("");
    let kx = KAI_X;
    const kai = kaiChars.map(function (ch, i) {
      const w = ctx.measureText(ch).width;
      const item = {
        ch: ch,
        i: i,
        x: kx,
        y: KAI_BASE + KAI_DY[i],
        w: w,
        rot: KAI_ROT[i],
        alpha: env(t, KAI_START[i], KAI_START[i] + 1.35) * (1 - env(t, 158, 167)),
      };
      kx += w + 20;
      return item;
    });
    const kaiBox = {
      x: KAI_X - 18,
      y: KAI_BASE - KAI_SIZE * 0.92,
      w: kx - KAI_X + 28,
      h: KAI_SIZE * 1.15,
    };
    ctx.restore();
    return {
      glyphs: glyphs,
      mark: mark,
      kai: kai,
      kaiBox: kaiBox,
      dot: { x: x + 48, y: BOARD_BASE - 22 },
      dotA: env(t, 17.8, 19.05) * (1 - env(t, 22, 29)) * 0.72,
    };
  }

  function drawRoom(ctx, t) {
    ctx.fillStyle = "#070605";
    ctx.fillRect(0, 0, W, H);
    const s = lightShift(t);
    const g = ctx.createRadialGradient(390 + s, 140, 30, 480 + s, 560, 860);
    g.addColorStop(0, "#17140f");
    g.addColorStop(0.5, "#0d0c0a");
    g.addColorStop(1, "#070605");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }

  function drawLight(ctx, t, breath) {
    const k = env(t, 0.35, 6.8) * lerp(1, 0.8, env(t, 168, 176));
    const a = k * (1 + 0.18 * breath);
    if (a < 0.004) return;
    const s = lightShift(t);
    const g = scratch();
    g.filter = "blur(46px)";
    const beam = g.createLinearGradient(250 + s, 0, 520 + s, 1040);
    beam.addColorStop(0, "rgba(236, 186, 122, " + (0.55 * a) + ")");
    beam.addColorStop(0.45, "rgba(226, 164, 92, " + (0.22 * a) + ")");
    beam.addColorStop(1, "rgba(226, 164, 92, 0)");
    g.fillStyle = beam;
    g.beginPath();
    g.moveTo(120 + s, -40);
    g.lineTo(500 + s, -40);
    g.lineTo(820 + s * 0.4, H + 40);
    g.lineTo(210 + s, H + 40);
    g.closePath();
    g.fill();
    const core = g.createLinearGradient(200 + s, 0, 360 + s, 900);
    core.addColorStop(0, "rgba(248, 224, 186, " + (0.42 * a) + ")");
    core.addColorStop(1, "rgba(248, 224, 186, 0)");
    g.fillStyle = core;
    g.beginPath();
    g.moveTo(190 + s, -20);
    g.lineTo(360 + s, -20);
    g.lineTo(500 + s * 0.35, H);
    g.lineTo(250 + s, H);
    g.closePath();
    g.fill();
    g.filter = "none";
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    ctx.drawImage(ATQ._scratch, 0, 0);
    ctx.restore();
  }

  function beamFactor(x, y, t) {
    const yn = clamp(y / H, 0, 1);
    const s = lightShift(t);
    const left = lerp(120, 210, yn) + s;
    const right = lerp(500, 820, yn) + s * 0.4;
    const mid = (left + right) / 2;
    const half = (right - left) / 2;
    const d = Math.abs(x - mid) - half;
    if (d > 140) return 0;
    if (d > 0) return (1 - d / 140) * 0.45;
    const u = 1 - Math.abs(x - mid) / half;
    return 0.35 + 0.65 * u;
  }

  function drawVignette(ctx) {
    const g = ctx.createRadialGradient(980, 520, 260, 980, 540, 1180);
    g.addColorStop(0, "rgba(0,0,0,0)");
    g.addColorStop(0.72, "rgba(0,0,0,0.18)");
    g.addColorStop(1, "rgba(0,0,0,0.62)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }

  function drawBoard(ctx, t) {
    const inn = env(t, 3.6, 9.5);
    const arch = inn * lerp(1, 0.22, env(t, 24, 38));
    const horizon = inn * lerp(1, 0.32, env(t, 168, 176));
    chalkLine(ctx, 150, 1008, 1788, 1008, 1.6, horizon * 0.55, 1.25, 3);
    chalkLine(ctx, 168, 156, 1240, 156, 1.3, arch * 0.32, 1.05, 4);
    chalkLine(ctx, 168, 156, 168, 1008, 1.3, arch * 0.26, 1.05, 5);
  }

  function drawBreath(ctx, t) {
    const b = breathAmt(t);
    if (b < 0.01) return;
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    const r = 160 + b * 340;
    const g = ctx.createRadialGradient(760, 790, 16, 760, 790, r);
    g.addColorStop(0, "rgba(226,164,92," + (0.20 * b) + ")");
    g.addColorStop(1, "rgba(226,164,92,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(760, 790, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawChain(ctx, pts) {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.stroke();
  }

  function drawFigure(ctx, t) {
    const a = env(t, 82, 88) * (1 - env(t, 98, 106));
    if (a < 0.01) return;
    const model = figureModel();
    const glow = ctx.createRadialGradient(FIG.ox - 20, FIG.oy - 80, 12, FIG.ox - 10, FIG.oy - 20, 210);
    glow.addColorStop(0, "rgba(226,164,92," + (0.16 * a) + ")");
    glow.addColorStop(1, "rgba(226,164,92,0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(FIG.ox - 16, FIG.oy - 40, 220, 0, Math.PI * 2);
    ctx.fill();
    drawSeeingGrid(ctx, t, model, a);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.strokeStyle = rgba(CHALK, 0.9);
    ctx.lineWidth = 2.6;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    const head = model.head;
    ctx.beginPath();
    ctx.ellipse(head.c[0], head.c[1], head.rx, head.ry, 0, 0, Math.PI * 2);
    ctx.stroke();
    for (const chain of model.chains) drawChain(ctx, chain);
    ctx.restore();
  }

  function heatAt(x, y, model) {
    const head = model.head;
    const ex = (x - head.c[0]) / head.rx;
    const ey = (y - head.c[1]) / head.ry;
    const e = Math.hypot(ex, ey);
    let d = Math.abs(e - 1) * ((head.rx + head.ry) / 2);
    if (e < 1) d = Math.min(d, 6);
    for (const chain of model.chains) {
      for (let i = 0; i < chain.length - 1; i++) d = Math.min(d, distPointSeg(x, y, chain[i], chain[i + 1]));
    }
    return Math.exp((-d * d) / (2 * 36 * 36));
  }

  function drawSeeingGrid(ctx, t, model, figA) {
    const gridA = env(t, 80, 86.5) * (1 - env(t, 98, 106));
    const a = Math.max(gridA, figA * 0.85);
    if (a < 0.02) return;
    const pts = [model.head.c];
    for (const chain of model.chains) for (const p of chain) pts.push(p);
    let minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9;
    for (const p of pts) {
      minX = Math.min(minX, p[0]); minY = Math.min(minY, p[1]);
      maxX = Math.max(maxX, p[0]); maxY = Math.max(maxY, p[1]);
    }
    minX -= 78; minY -= 70; maxX += 64; maxY += 48;
    const cw = 26, ch = 26;
    const cols = Math.ceil((maxX - minX) / cw);
    const rows = Math.ceil((maxY - minY) / ch);
    ctx.save();
    ctx.lineWidth = 1;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = minX + c * cw;
        const y = minY + r * ch;
        const h = heatAt(x + cw / 2, y + ch / 2, model);
        if (h < 0.08) continue;
        ctx.fillStyle = rgba(CYAN, h * 0.20 * a);
        ctx.fillRect(x + 1, y + 1, cw - 2, ch - 2);
        ctx.strokeStyle = rgba(CYAN, h * 0.42 * a);
        ctx.strokeRect(x + 0.5, y + 0.5, cw - 1, ch - 1);
      }
    }
    ctx.restore();
  }

  function rectHit(cell, box) {
    return cell.x < box.x + box.w && cell.x + cell.w > box.x && cell.y < box.y + box.h && cell.y + cell.h > box.y;
  }

  function drawOverlayGrid(ctx, t, kaiBox) {
    const a = env(t, 132, 142) * (1 - env(t, 156, 166));
    if (a < 0.01) return;
    const gx = kaiBox.x + kaiBox.w * 0.5;
    const gy = kaiBox.y + kaiBox.h * 0.55;
    const glow = ctx.createRadialGradient(gx, gy, 10, gx, gy, Math.max(kaiBox.w, 280));
    glow.addColorStop(0, "rgba(226,164,92," + (0.16 * a) + ")");
    glow.addColorStop(1, "rgba(226,164,92,0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(gx, gy, Math.max(kaiBox.w, 280), 0, Math.PI * 2);
    ctx.fill();
    const x0 = 150, y0 = 188, gw = 1620, gh = 760;
    const cols = 36, rows = 18;
    const cw = gw / cols, ch = gh / rows;
    ctx.save();
    ctx.lineWidth = 1;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = x0 + c * cw;
        const y = y0 + r * ch;
        const edge = Math.min(c / 3, (cols - 1 - c) / 3, r / 2.2, (rows - 1 - r) / 2.2, 1);
        const cell = { x: x, y: y, w: cw, h: ch };
        const warm = rectHit(cell, kaiBox);
        if (!warm && edge > 0.02) {
          ctx.fillStyle = rgba(CYAN, 0.018 * edge * a);
          ctx.fillRect(x, y, cw, ch);
        }
        ctx.strokeStyle = rgba(warm ? AMBER : CYAN, (warm ? 0.16 : 0.11 * edge) * a);
        ctx.strokeRect(x + 0.5, y + 0.5, cw, ch);
      }
    }
    ctx.restore();
  }

  function drawGlyphs(ctx, t, L) {
    ctx.save();
    ctx.font = "500 " + Q_SIZE + "px \"ATQ Serif\"";
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    const dustK = 1 - env(t, 50, 58);
    for (const g of L.glyphs) {
      if (g.alpha < 0.004) continue;
      ctx.save();
      ctx.beginPath();
      ctx.rect(g.x - 12, g.y - Q_SIZE - 8, g.w + 24, Q_SIZE + 28);
      ctx.clip();
      ctx.globalAlpha = g.alpha;
      ctx.fillStyle = rgba(CHALK, 1);
      ctx.fillText(g.ch, g.x, g.y);
      ctx.globalAlpha = g.alpha * 0.28;
      ctx.fillText(g.ch, g.x + 0.7, g.y + 0.35);
      ctx.restore();
      if (dustK > 0.02 && g.alpha > 0.4) {
        for (let k = 0; k < 10; k++) {
          const px = g.x + hash(g.i * 20 + k, 21) * g.w;
          const py = g.y - hash(g.i * 20 + k, 22) * Q_SIZE * 0.92;
          ctx.beginPath();
          ctx.fillStyle = rgba(CHALK, g.alpha * dustK * 0.28 * hash(k + 3, 23));
          ctx.arc(px, py, 0.4 + hash(k + g.i, 24) * 1.15, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      track("q:" + g.ch, g.x - 4, g.y - Q_SIZE * 0.92, g.w + 8, Q_SIZE, "text");
    }
    ctx.restore();
  }

  function qStamps(size) {
    const s = size;
    const p0 = [-0.04 * s, -0.30 * s];
    const p1 = [-0.28 * s, -0.52 * s];
    const p2 = [0.36 * s, -0.50 * s];
    const p3 = [0.18 * s, -0.12 * s];
    const q0 = p3;
    const q1 = [0.04 * s, 0.06 * s];
    const q2 = [0.02 * s, 0.12 * s];
    const q3 = [0.0, 0.18 * s];
    const pts = [];
    const n = 42;
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      const p = u < 0.64 ? cubic(p0, p1, p2, p3, u / 0.64) : cubic(q0, q1, q2, q3, (u - 0.64) / 0.36);
      const w = u < 0.64 ? lerp(0.072, 0.046, u / 0.64) : lerp(0.046, 0.030, (u - 0.64) / 0.36);
      pts.push({ x: p[0], y: p[1], r: w * s, u: u, part: "hook" });
    }
    pts.push({ x: 0, y: 0.38 * s, r: 0.058 * s, u: 1, part: "dot" });
    return pts;
  }

  function drawMark(ctx, t, mark) {
    if (mark.alpha < 0.004 || mark.progress < 0.004) return;
    const warm = env(t, 160, 172);
    const col = mix(CHALK, AMBER, warm * 0.22);
    const pts = qStamps(mark.size);
    ctx.save();
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      let a = mark.alpha;
      if (p.part === "hook") {
        const reveal = mark.progress / 0.8;
        if (p.u > reveal) continue;
        a *= clamp((reveal - p.u) / 0.045, 0, 1);
      } else {
        const d = clamp((mark.progress - 0.8) / 0.2, 0, 1);
        if (d <= 0) continue;
        a *= d;
      }
      const jx = (hash(i, 61) - 0.5) * 1.3;
      const jy = (hash(i, 62) - 0.5) * 1.3;
      ctx.beginPath();
      ctx.fillStyle = rgba(col, a * (0.72 + 0.28 * hash(i, 63)));
      ctx.arc(mark.cx + p.x + jx, mark.cy + p.y + jy, p.r * (0.92 + hash(i, 64) * 0.16), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    const top = mark.cy - mark.size * 0.56;
    const left = mark.cx - mark.size * 0.36;
    track("mark", left, top, mark.size * 0.78, mark.size * 1.05, "text");

    const twin = env(t, 132, 142) * (1 - env(t, 160, 168));
    if (twin < 0.01) return;
    ctx.save();
    ctx.translate(8, 6);
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      ctx.beginPath();
      ctx.fillStyle = rgba(CYAN, twin * 0.55 * (p.part === "dot" ? 0.9 : 0.7));
      ctx.arc(mark.cx + p.x, mark.cy + p.y, Math.max(0.8, p.r * 0.42), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawTokens(ctx, t, L) {
    let a = env(t, 50, 60) * (1 - env(t, 150, 162));
    if (t > 130) a *= lerp(1, 0.38, env(t, 132, 142));
    if (a < 0.02) return;
    ctx.save();
    ctx.lineWidth = 1;
    ctx.font = "400 13px \"ATQ Mono\"";
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.strokeStyle = rgba(CYAN, a * 0.9);
    ctx.fillStyle = rgba(CYAN, a * 0.8);
    for (const g of L.glyphs) {
      if (g.alpha < 0.05) continue;
      const x = g.x - 16;
      const y = g.y - Q_SIZE * 0.96;
      const w = g.w + 32;
      const h = Q_SIZE * 1.08;
      ctx.strokeRect(x + 0.5, y + 0.5, w, h);
      ctx.fillText(String(g.i), x + w / 2, y + h + 8);
      track("idx" + g.i, x + w / 2 - 8, y + h + 6, 16, 16, "text");
    }
    if (L.mark.progress > 0.92) {
      const m = L.mark;
      const x = m.cx - m.size * 0.40;
      const y = m.cy - m.size * 0.58;
      const w = m.size * 0.86;
      const h = m.size * 1.12;
      ctx.strokeRect(x + 0.5, y + 0.5, w, h);
      ctx.fillText("4", x + w / 2, y + h + 8);
      track("idx4", x + w / 2 - 8, y + h + 6, 16, 18, "text");
    }
    ctx.restore();
  }

  function drawAnswer(ctx, t) {
    const inn = env(t, 66, 68.5);
    const baseA = inn * (1 - env(t, 138, 150));
    const typed = easeInCubic(lin(t, 66, 76)) * COPY.answer.length;
    const trackGrow = env(t, 112, 126) * 16;
    const breakU = env(t, 112, 124);
    ctx.save();
    ctx.font = "400 36px \"ATQ Sans\"";
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    const chars = COPY.answer.split("");
    const widths = chars.map(function (ch) { return ctx.measureText(ch).width; });
    let x = 188;
    const y = 646;
    const n = chars.length;
    if (baseA > 0.01) {
      for (let i = 0; i < n; i++) {
        const vis = typed - i;
        if (vis <= 0) break;
        const reveal = clamp(vis, 0, 1);
        const tail = i / (n - 1);
        const a = baseA * (1 - breakU * tail * 0.88) * (0.35 + 0.65 * reveal);
        ctx.save();
        ctx.beginPath();
        ctx.rect(x - 2, y - 40, (widths[i] + 4) * reveal, 52);
        ctx.clip();
        ctx.globalAlpha = a;
        ctx.fillStyle = rgba(SANS, 1);
        ctx.fillText(chars[i], x, y);
        ctx.restore();
        if (reveal > 0.85) track("ans:" + i, x, y - 36, widths[i], 44, "text");
        x += widths[i] + trackGrow;
      }
      const caretA = inn * (0.38 + 0.62 * (0.5 + 0.5 * Math.sin(t * 2.2))) * (1 - env(t, 100, 108));
      if (caretA > 0.03 && typed > 0.2) {
        const cx = Math.min(x + 8, 1680);
        ctx.fillStyle = rgba(CYAN, caretA);
        ctx.fillRect(cx, y - 30, 2, 34);
      }
    }
    const echoes = [
      { text: COPY.answer, size: 28, y: 708, t0: 79, dim: 0.40 },
      { text: COPY.echo[0], size: 26, y: 756, t0: 82.2, dim: 0.48 },
      { text: COPY.echo[1], size: 24, y: 800, t0: 84.6, dim: 0.40 },
      { text: COPY.echo[2], size: 22, y: 842, t0: 86.6, dim: 0.34 },
    ];
    for (let e = 0; e < echoes.length; e++) {
      const echo = echoes[e];
      const a = env(t, echo.t0, echo.t0 + 1.25) * (1 - env(t, 96, 103)) * echo.dim;
      if (a < 0.02) continue;
      ctx.globalAlpha = a;
      ctx.font = "400 " + echo.size + "px \"ATQ Sans\"";
      ctx.fillStyle = rgba(SANS, 1);
      ctx.fillText(echo.text, 188, echo.y);
      const w = ctx.measureText(echo.text).width;
      track("echo" + e, 188, echo.y - echo.size, w, echo.size + 6, "text");
    }
    ctx.restore();
  }

  function brush(g, x0, y0, x1, y1, r0, r1) {
    const steps = 16;
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      g.beginPath();
      g.arc(lerp(x0, x1, u), lerp(y0, y1, u), Math.max(0.5, lerp(r0, r1, u)), 0, Math.PI * 2);
      g.fill();
    }
  }

  function drawHand(ctx, t, mark) {
    const a = env(t, 94, 101.5) * (1 - env(t, 116, 124));
    if (a < 0.01) return;
    const approach = 1 - Math.pow(1 - lin(t, 94, 101.2), 3);
    const k = clamp(approach - env(t, 101.4, 106.2) * 0.065, 0, 1);
    const stopX = mark.cx + 132;
    const stopY = mark.cy + 108;
    const tipX = lerp(stopX + 520, stopX, k);
    const tipY = lerp(stopY + 360, stopY, k);
    const ang = Math.atan2(mark.cy - stopY, mark.cx - stopX);
    const local = [
      [0, -8], [24, 2], [12, 16], [34, 18], [22, 34], [48, 40],
      [-36, 46], [-150, 34], [-178, 8], [-178, -22], [-142, -34],
      [-24, -38], [6, -28], [36, -102], [58, -64], [22, -22],
    ];
    const g = scratch();
    g.filter = "blur(6px)";
    g.fillStyle = "rgb(224, 154, 82)";
    g.save();
    g.translate(tipX, tipY);
    g.rotate(ang);
    g.scale(1.42, 1.42);
    g.beginPath();
    g.moveTo(local[0][0], local[0][1]);
    for (let i = 1; i < local.length; i++) g.lineTo(local[i][0], local[i][1]);
    g.closePath();
    g.fill();
    g.restore();
    g.filter = "none";
    ctx.save();
    ctx.globalAlpha = a * 0.88;
    ctx.drawImage(ATQ._scratch, 0, 0);
    ctx.restore();
  }

  function drawKai(ctx, L) {
    ctx.save();
    ctx.font = "400 " + KAI_SIZE + "px \"ATQ Kai\"";
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = "#F0CBA6";
    for (const g of L.kai) {
      if (g.alpha < 0.004) continue;
      ctx.save();
      ctx.translate(g.x, g.y);
      ctx.rotate(g.rot);
      ctx.globalAlpha = g.alpha;
      ctx.fillText(g.ch, 0, 0);
      ctx.restore();
      track("kai:" + g.ch, g.x - 4, g.y - KAI_SIZE * 0.9, g.w + 8, KAI_SIZE, "text");
    }
    ctx.restore();
  }

  function drawScan(ctx, t, kaiBox) {
    const a = env(t, 134, 141) * (1 - env(t, 156, 164));
    if (a < 0.02) return;
    const y = kaiBox.y + kaiBox.h * 0.46 + Math.sin(t * 0.45) * 5;
    ctx.save();
    const g = ctx.createLinearGradient(kaiBox.x - 36, y, kaiBox.x + kaiBox.w + 36, y);
    g.addColorStop(0, rgba(CYAN, 0));
    g.addColorStop(0.12, rgba(CYAN, 0.9 * a));
    g.addColorStop(0.88, rgba(CYAN, 0.9 * a));
    g.addColorStop(1, rgba(CYAN, 0));
    ctx.strokeStyle = g;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(kaiBox.x - 30, y);
    ctx.lineTo(kaiBox.x + kaiBox.w + 30, y);
    ctx.stroke();
    ctx.restore();
  }

  function drawDust(ctx, t) {
    const appear = env(t, 5.5, 12.5);
    if (appear < 0.01) return;
    const n = 200;
    for (let i = 0; i < n; i++) {
      const rx = hash(i, 1);
      const sp = 7 + hash(i, 3) * 26;
      const phase = hash(i, 5) * Math.PI * 2;
      const sway = Math.sin(t * (0.08 + hash(i, 4) * 0.16) + phase) * (6 + hash(i, 6) * 16);
      let x = rx * (W + 80) - 40 + sway;
      let y = ((hash(i, 2) * (H + 160) - 80) + sp * t) % (H + 160) - 80;
      const beam = beamFactor(x, y, t);
      const twinkle = 0.62 + 0.38 * Math.sin(t * (0.35 + hash(i, 8)) + hash(i, 9) * 6.2);
      const big = hash(i, 11) > 0.78;
      const rad = big ? 1.6 + hash(i, 7) * 2.4 : 0.35 + hash(i, 7) * 1.35;
      const a = appear * twinkle * (0.04 + beam * (big ? 0.85 : 1.05)) * (0.45 + hash(i, 10) * 0.55);
      if (a < 0.02) continue;
      const amber = hash(i, 12) > 0.86 && beam > 0.35;
      ctx.beginPath();
      ctx.fillStyle = rgba(amber ? AMBER : CHALK, Math.min(0.85, a));
      ctx.arc(x, y, rad * (beam > 0.5 ? 1.35 : 1), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawGrain(ctx, t) {
    const g = grainCanvas();
    const ox = Math.floor(t * 11) % 512;
    const oy = Math.floor(t * 7) % 512;
    ctx.save();
    ctx.globalAlpha = 0.22;
    for (let y = -512; y < H; y += 512) {
      for (let x = -512; x < W; x += 512) ctx.drawImage(g, x + ox, y + oy);
    }
    ctx.restore();
  }

  function drawTitle(ctx, t) {
    const a = env(t, 168.5, 174.2);
    if (a < 0.004) return;
    const chars = COPY.title.split("");
    const size = 64;
    const cell = 72;
    const gap = 28;
    const total = chars.length * cell + (chars.length - 1) * gap;
    let x = (W - total) / 2;
    const y = 608;
    ctx.save();
    ctx.font = "500 " + size + "px \"ATQ Serif\"";
    ctx.fillStyle = rgba(CHALK, 1);
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.globalAlpha = a;
    for (let i = 0; i < chars.length; i++) {
      ctx.fillText(chars[i], x + cell / 2, y);
      track("title:" + chars[i], x, y - size * 0.86, cell, size, "text");
      x += cell + gap;
    }
    ctx.globalAlpha = a * 0.7;
    ctx.strokeStyle = rgba(CHALK, 1);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(960 - 20, y + 40);
    ctx.lineTo(960 + 20, y + 40);
    ctx.stroke();
    const name = COPY.author.split("");
    const nSize = 28;
    const nCell = 36;
    const nGap = 14;
    const nTotal = name.length * nCell + (name.length - 1) * nGap;
    let nx = (W - nTotal) / 2;
    const ny = y + 108;
    ctx.globalAlpha = a * 0.84;
    ctx.font = "500 " + nSize + "px \"ATQ Serif\"";
    for (let i = 0; i < name.length; i++) {
      ctx.fillText(name[i], nx + nCell / 2, ny);
      track("author:" + name[i], nx, ny - nSize * 0.86, nCell, nSize, "text");
      nx += nCell + nGap;
    }
    ctx.restore();
  }

  function render(ctx, t, w, h, opt) {
    opt = opt || {};
    boxes = [];
    const sx = w / W;
    const sy = h / H;
    ctx.setTransform(sx, 0, 0, sy, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    ctx.filter = "none";
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    if (t < 0) {
      ctx.fillStyle = "#070605";
      ctx.fillRect(0, 0, W, H);
      drawGrain(ctx, 0);
      ATQ._boxes = boxes;
      return;
    }
    const breath = breathAmt(t);
    const L = layout(ctx, t);
    drawRoom(ctx, t);
    drawLight(ctx, t, breath);
    drawBreath(ctx, t);
    drawVignette(ctx);
    drawBoard(ctx, t);
    drawFigure(ctx, t);
    drawOverlayGrid(ctx, t, L.kaiBox);
    drawGlyphs(ctx, t, L);
    drawMark(ctx, t, L.mark);
    drawTokens(ctx, t, L);
    drawAnswer(ctx, t);
    drawHand(ctx, t, L.mark);
    drawKai(ctx, L);
    drawScan(ctx, t, L.kaiBox);
    drawDust(ctx, t);
    drawTitle(ctx, t);
    drawGrain(ctx, t);
    if (opt.caption && opt.captionAlpha > 0.004) {
      ctx.save();
      ctx.globalAlpha = opt.captionAlpha;
      ctx.font = "500 20px \"ATQ Serif\"";
      ctx.fillStyle = rgba(CHALK, 1);
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      ctx.fillText(opt.caption, 76, 1056);
      ctx.restore();
    }
    if (opt.veil > 0.004) {
      ctx.globalAlpha = clamp(opt.veil, 0, 1);
      ctx.fillStyle = "#070605";
      ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = 1;
    }
    ATQ._boxes = boxes;
  }

  function shotAt(t) {
    for (let i = 0; i < SHOTS.length; i++) {
      if (t >= SHOTS[i].t0 && t < SHOTS[i].t1) return SHOTS[i];
    }
    return SHOTS[SHOTS.length - 1];
  }

  function audit() {
    const problems = [];
    const tests = [
      ["500 120px \"ATQ Serif\"", COPY.question + COPY.title + COPY.author],
      ["400 40px \"ATQ Sans\"", COPY.answer + COPY.echo.join("")],
      ["400 112px \"ATQ Kai\"", COPY.kai],
      ["400 64px \"ATQ Mono\"", COPY.digits],
    ];
    const c = document.createElement("canvas");
    c.width = 220;
    c.height = 220;
    const g = c.getContext("2d", { willReadFrequently: true });
    for (let i = 0; i < tests.length; i++) {
      const font = tests[i][0];
      const str = tests[i][1];
      const seen = {};
      for (const ch of str) {
        if (seen[ch]) continue;
        seen[ch] = true;
        if (!document.fonts.check(font, ch)) problems.push("未加载 " + font + "「" + ch + "」");
        g.clearRect(0, 0, 220, 220);
        g.font = font;
        g.fillStyle = "#fff";
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.fillText(ch, 110, 110);
        const width = g.measureText(ch).width;
        const data = g.getImageData(40, 30, 140, 160).data;
        let ink = 0;
        for (let p = 3; p < data.length; p += 4) if (data[p] > 24) ink++;
        const minInk = "。．.：:，、".includes(ch) ? 4 : 18;
        if (width < 0.5 || ink < minInk) problems.push("字形无墨 " + font + "「" + ch + "」 w=" + width.toFixed(1) + " ink=" + ink);
      }
    }
    return problems;
  }

  async function boot() {
    await Promise.all([
      document.fonts.load("500 132px \"ATQ Serif\"", COPY.question + COPY.title + COPY.author),
      document.fonts.load("400 40px \"ATQ Sans\"", COPY.answer + COPY.echo.join("")),
      document.fonts.load("400 120px \"ATQ Kai\"", COPY.kai),
      document.fonts.load("400 20px \"ATQ Mono\"", COPY.digits),
    ]);
    await document.fonts.ready;
    const problems = audit();
    ATQ.problems = problems;
    ATQ.ready = problems.length === 0;
    ATQ.booted = true;
    return ATQ.ready;
  }

  function renderAt(t, w, h, opt) {
    const c = document.getElementById("stage");
    w = w || c.width;
    h = h || c.height;
    if (c.width !== w || c.height !== h) {
      c.width = w;
      c.height = h;
    }
    const ctx = c.getContext("2d", { alpha: false, desynchronized: false });
    render(ctx, t, w, h, opt || {});
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.getImageData(0, 0, 1, 1);
    if (opt && opt.jpeg) return c.toDataURL("image/jpeg", opt.quality || 0.92);
    return c.toDataURL("image/png");
  }

  function frameStats() {
    const c = document.getElementById("stage");
    const ctx = c.getContext("2d");
    const data = ctx.getImageData(0, 0, c.width, c.height).data;
    let sum = 0;
    let sum2 = 0;
    let n = 0;
    for (let i = 0; i < data.length; i += 32) {
      const luma = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
      sum += luma;
      sum2 += luma * luma;
      n++;
    }
    const mean = sum / n;
    const variance = Math.max(0, sum2 / n - mean * mean);
    return { mean: mean, stdev: Math.sqrt(variance), w: c.width, h: c.height, boxes: ATQ._boxes };
  }

  const ATQ = {
    DUR: DUR,
    FPS: FPS,
    SEED: SEED,
    COPY: COPY,
    SHOTS: SHOTS,
    STILLS: STILLS,
    PREVIEW: PREVIEW,
    ready: false,
    booted: false,
    problems: [],
    render: render,
    shotAt: shotAt,
    audit: audit,
    boot: boot,
    renderAt: renderAt,
    frameStats: frameStats,
  };
  window.ATQ = ATQ;
})();
