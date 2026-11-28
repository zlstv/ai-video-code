// Phase 1 exporter. Renders stills and a short preview from preview.html.
// Does not encode the full 180 s 1080p film.
import puppeteer from "puppeteer-core";
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync, rmSync, existsSync, readdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { homedir } from "node:os";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const args = new Set(process.argv.slice(2));
const wantStills = args.has("--stills") || args.has("--phase1");
const wantPreview = args.has("--preview") || args.has("--phase1");
const auditOnly = args.has("--audit") || (!wantStills && !wantPreview);

function findChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    "/usr/bin/google-chrome-stable",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
  ].filter(Boolean);
  const dir = `${homedir()}/.cache/ms-playwright`;
  if (existsSync(dir)) {
    for (const n of readdirSync(dir).filter((name) => /^chromium-\d+$/.test(name)).sort().reverse()) {
      candidates.push(`${dir}/${n}/chrome-linux64/chrome`);
    }
  }
  return candidates.find((p) => existsSync(p));
}

function startServer(port) {
  const child = spawn("python3", ["-m", "http.server", String(port), "--bind", "127.0.0.1"], {
    cwd: ROOT,
    stdio: ["ignore", "pipe", "pipe"],
  });
  return child;
}

async function waitFor(url) {
  for (let i = 0; i < 80; i++) {
    try {
      const r = await fetch(url);
      if (r.ok || r.status === 304) return;
    } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error("preview server did not start");
}

function decodeDataUrl(url) {
  const i = url.indexOf(",");
  return Buffer.from(url.slice(i + 1), "base64");
}

const run = (cmd, cmdArgs) => new Promise((ok, bad) => {
  const p = spawn(cmd, cmdArgs, { stdio: "inherit" });
  p.on("close", (c) => (c ? bad(new Error(cmd + " exited " + c)) : ok()));
});

const chrome = findChrome();
if (!chrome) {
  console.error("Chrome not found. Set CHROME_PATH.");
  process.exit(1);
}

const port = 8741;
const server = startServer(port);
let browser;
try {
  await waitFor(`http://127.0.0.1:${port}/preview.html`);
  browser = await puppeteer.launch({
    executablePath: chrome,
    headless: true,
    protocolTimeout: 0,
    args: [
      "--no-sandbox",
      "--disable-dev-shm-usage",
      "--force-device-scale-factor=1",
      "--hide-scrollbars",
      "--font-render-hinting=none",
      "--disable-lcd-text",
    ],
  });
  const page = await browser.newPage();
  page.on("pageerror", (e) => console.log("[pageerror]", e.message));
  page.on("console", (m) => {
    if (m.type() === "error") console.log("[console]", m.text());
  });
  await page.setViewport({ width: 1400, height: 900, deviceScaleFactor: 1 });
  await page.goto(`http://127.0.0.1:${port}/preview.html?render=1`, { waitUntil: "load" });
  await page.waitForFunction("window.ATQ && window.ATQ.booted === true", { timeout: 60000 });

  const problems = await page.evaluate(() => window.ATQ.problems);
  if (problems.length) {
    console.error("glyph audit failed:\n" + problems.join("\n"));
    process.exit(1);
  }
  console.log("fonts ready, glyph audit passed");

  const deterministic = await page.evaluate(async () => {
    const a = window.ATQ.renderAt(44, 960, 540);
    window.ATQ.renderAt(11.5, 960, 540);
    const b = window.ATQ.renderAt(44, 960, 540);
    window.ATQ.renderAt(176, 960, 540);
    const c = window.ATQ.renderAt(44, 960, 540);
    return a === b && b === c && a.length > 1000;
  });
  if (!deterministic) {
    console.error("determinism check failed: same t produced different frames");
    process.exit(1);
  }
  console.log("determinism check passed (t=44, seek away, return)");

  function assertFrame(stats, file) {
    if (stats.w !== 1920 || stats.h !== 1080) {
      throw new Error(file + " is " + stats.w + "x" + stats.h);
    }
    if (stats.stdev < 2) {
      throw new Error(file + " is nearly flat (stdev " + stats.stdev.toFixed(2) + ")");
    }
    const bad = [];
    for (const box of stats.boxes) {
      if (box.kind !== "text") continue;
      const r = box.x + box.w;
      const b = box.y + box.h;
      if (box.x < 36 || box.y < 24 || r > 1884 || b > 1052) {
        bad.push(box.name + " [" + [box.x, box.y, r, b].map((n) => Math.round(n)).join(",") + "]");
      }
    }
    if (bad.length) throw new Error(file + " text overflow: " + bad.join("; "));
  }

  if (auditOnly && !wantStills) {
    const times = [6.5, 19.5, 44, 62, 77, 90, 106, 126, 146, 176];
    for (const t of times) {
      const stats = await page.evaluate((time) => {
        window.ATQ.renderAt(time, 1920, 1080);
        return window.ATQ.frameStats();
      }, t);
      assertFrame(stats, "t=" + t);
      console.log("t=" + t.toFixed(1), "mean", stats.mean.toFixed(1), "stdev", stats.stdev.toFixed(1), "boxes", stats.boxes.length);
    }
    console.log("audit ok");
  }

  if (wantStills) {
    const stills = await page.evaluate(() => window.ATQ.STILLS);
    mkdirSync(resolve(ROOT, "stills"), { recursive: true });
    for (const still of stills) {
      const t0 = Date.now();
      const result = await page.evaluate((time) => {
        const url = window.ATQ.renderAt(time, 1920, 1080);
        return { url, stats: window.ATQ.frameStats() };
      }, still.t);
      assertFrame(result.stats, still.file);
      const buf = decodeDataUrl(result.url);
      const out = resolve(ROOT, "stills", still.file);
      writeFileSync(out, buf);
      console.log(still.file, "t=" + still.t, result.stats.w + "x" + result.stats.h, "mean", result.stats.mean.toFixed(1), "stdev", result.stats.stdev.toFixed(1), buf.length, "B", (Date.now() - t0) + "ms");
    }
  }

  if (wantPreview) {
    const sequences = await page.evaluate(() => window.ATQ.PREVIEW);
    const fps = 30;
    const pw = 1280;
    const ph = 720;
    const framesDir = resolve(ROOT, "preview", "frames");
    rmSync(framesDir, { recursive: true, force: true });
    mkdirSync(framesDir, { recursive: true });
    let n = 0;
    const writeJpeg = async (t, veil, caption, captionAlpha) => {
      const url = await page.evaluate((time, v, cap, ca) => window.ATQ.renderAt(time, 1280, 720, {
        jpeg: true,
        quality: 0.93,
        veil: v,
        caption: cap,
        captionAlpha: ca,
      }), t, veil, caption, captionAlpha);
      const name = "f" + String(n).padStart(4, "0") + ".jpg";
      writeFileSync(resolve(framesDir, name), decodeDataUrl(url));
      n++;
    };
    for (let s = 0; s < sequences.length; s++) {
      const seq = sequences[s];
      const count = Math.round((seq.t1 - seq.t0) * fps);
      for (let i = 0; i < count; i++) {
        const t = seq.t0 + i / fps;
        const local = i / fps;
        const tail = (count - 1 - i) / fps;
        const captionAlpha = local < 1.6 ? Math.min(1, local / 0.3) * (1 - Math.max(0, (local - 1.1) / 0.5)) * 0.62 : 0;
        const veil = tail < 0.35 ? (0.35 - tail) / 0.35 : 0;
        await writeJpeg(t, veil, seq.label, captionAlpha);
        if (n % 60 === 0) console.log("preview frames", n);
      }
      if (s < sequences.length - 1) {
        for (let g = 0; g < 8; g++) await writeJpeg(-1, 0, "", 0);
      }
    }
    const out = resolve(ROOT, "preview", "after-the-question-preview.mp4");
    mkdirSync(dirname(out), { recursive: true });
    await run("ffmpeg", [
      "-y", "-loglevel", "error", "-stats",
      "-framerate", String(fps),
      "-i", resolve(framesDir, "f%04d.jpg"),
      "-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo",
      "-shortest",
      "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p",
      "-c:a", "aac", "-b:a", "128k",
      "-movflags", "+faststart",
      out,
    ]);
    rmSync(framesDir, { recursive: true, force: true });
    console.log("preview frames", n, "→", out);
  }
} finally {
  if (browser) await browser.close();
  server.kill("SIGTERM");
}
