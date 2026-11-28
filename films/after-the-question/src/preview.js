/* Studio chrome only. Playback advances a clock; the picture is always ATQ.render(t). */
(function () {
  const stage = document.getElementById("stage");
  const ctx = stage.getContext("2d", { alpha: false, desynchronized: false });
  const scrub = document.getElementById("scrub");
  const meta = document.getElementById("meta");
  const playBtn = document.getElementById("play");
  const note = document.querySelector(".note");
  if (new URLSearchParams(location.search).has("render")) {
    document.body.classList.add("render");
    if (note) note.style.display = "none";
  }

  let t = 0;
  let playing = false;
  let last = 0;

  function fmt(sec) {
    const s = Math.max(0, sec);
    const m = Math.floor(s / 60);
    const r = s - m * 60;
    return m + ":" + r.toFixed(2).padStart(5, "0");
  }

  function paint() {
    window.ATQ.render(ctx, t, stage.width, stage.height);
    const shot = window.ATQ.shotAt(t);
    meta.textContent = fmt(t) + " / " + fmt(window.ATQ.DUR) + "   f" + Math.round(t * window.ATQ.FPS) + "   " + shot.name;
    scrub.value = String(Math.min(t, window.ATQ.DUR));
  }

  function tick(now) {
    if (playing) {
      if (!last) last = now;
      t += (now - last) / 1000;
      last = now;
      if (t >= window.ATQ.DUR) {
        t = window.ATQ.DUR;
        playing = false;
        playBtn.textContent = "播放";
        last = 0;
      }
      paint();
    }
    requestAnimationFrame(tick);
  }

  scrub.addEventListener("input", () => {
    t = Number(scrub.value);
    last = 0;
    paint();
  });
  playBtn.addEventListener("click", () => {
    playing = !playing;
    playBtn.textContent = playing ? "暂停" : "播放";
    if (!playing) last = 0;
  });
  window.addEventListener("keydown", (e) => {
    if (e.target && e.target.tagName === "INPUT" && e.key !== " " && !e.key.startsWith("Arrow")) return;
    const frame = 1 / window.ATQ.FPS;
    if (e.code === "Space") {
      e.preventDefault();
      playing = !playing;
      playBtn.textContent = playing ? "暂停" : "播放";
      if (!playing) last = 0;
    } else if (e.code === "ArrowRight") {
      e.preventDefault();
      playing = false;
      playBtn.textContent = "播放";
      t = Math.min(window.ATQ.DUR, t + (e.shiftKey ? 1 : frame));
      paint();
    } else if (e.code === "ArrowLeft") {
      e.preventDefault();
      playing = false;
      playBtn.textContent = "播放";
      t = Math.max(0, t - (e.shiftKey ? 1 : frame));
      paint();
    } else if (e.code === "Home") {
      t = 0;
      playing = false;
      paint();
    } else if (e.code === "End") {
      t = window.ATQ.DUR;
      playing = false;
      paint();
    }
  });

  const q = new URLSearchParams(location.search);
  if (q.has("t")) t = Math.max(0, Math.min(window.ATQ.DUR, Number(q.get("t")) || 0));

  window.ATQ.boot().then((ok) => {
    if (!ok) {
      meta.textContent = "字体未就绪：" + window.ATQ.problems.join("；");
      return;
    }
    paint();
    requestAnimationFrame(tick);
  });
})();
