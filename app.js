"use strict";

(() => {
  const { InkBoard, size, palette, clipStroke, planIgnition } = InkGame;
  const { backgroundNames, getBackground, drawHint, BlastEffects, StudioAudio } = StudioEffects;
  const byId = id => document.getElementById(id);
  const stage = byId("stage");
  const canvas = byId("ink");
  const board = new InkBoard(canvas.getContext("2d"));
  const surface = byId("surface").getContext("2d");
  const fx = byId("fx").getContext("2d");
  const blast = byId("blast");
  const status = byId("status");
  const widthInput = byId("width");
  const controls = byId("drawing-controls");
  const statsDialog = byId("stats");
  const settingsDialog = byId("settings");
  const storageKey = "art-is-explosion.jp.prototype.v1";
  const statNames = ["distance", "pixels", "visibleMs", "broken"];
  const number = new Intl.NumberFormat("ja-JP", { maximumFractionDigits: 2 });
  const integer = new Intl.NumberFormat("ja-JP", { maximumFractionDigits: 0 });
  const units = [["mm", 1], ["cm", 10], ["m", 1000], ["km", 1000000]];
  const audio = new StudioAudio();
  const lessMotion = matchMedia("(prefers-reduced-motion: reduce)");

  function emptyStats() {
    return { distance: 0, pixels: 0, visibleMs: 0, broken: 0 };
  }

  let saved = { stats: emptyStats(), sound: false, intensity: "medium" };
  let pending = emptyStats();
  let activeSince = document.hidden ? null : performance.now();
  let distanceUnit = "mm";

  function load() {
    try {
      const source = JSON.parse(localStorage.getItem(storageKey));
      if (!source || typeof source !== "object") return saved;
      const stats = emptyStats();
      for (const key of statNames) {
        const value = source.stats?.[key];
        if (Number.isFinite(value) && value >= 0) stats[key] = value;
      }
      return {
        stats,
        sound: source.sound === true,
        intensity: ["small", "medium", "large"].includes(source.intensity) ? source.intensity : "medium"
      };
    } catch {
      return saved;
    }
  }

  function checkpoint(setting = {}) {
    const now = performance.now();
    if (activeSince !== null) {
      pending.visibleMs += now - activeSince;
      activeSince = document.hidden ? null : now;
    }
    const latest = load();
    for (const key of statNames) latest.stats[key] += pending[key];
    saved = { ...latest, ...setting };
    pending = emptyStats();
    try {
      localStorage.setItem(storageKey, JSON.stringify(saved));
    } catch {
      // Keep the current session playable when the browser blocks local storage.
    }
  }

  function renderSettings() {
    audio.setEnabled(saved.sound);
    document.querySelector('input[name="sound"][value="' + (saved.sound ? "on" : "off") + '"]').checked = true;
    document.querySelector('input[name="intensity"][value="' + saved.intensity + '"]').checked = true;
  }

  function elapsedLabel(milliseconds) {
    const seconds = Math.floor(milliseconds / 1000);
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor(seconds % 3600 / 60);
    return (hours ? hours + "時間" : "") + (hours || minutes ? minutes + "分" : "") + seconds % 60 + "秒";
  }

  function renderStats() {
    const total = key => saved.stats[key] + pending[key];
    const distance = total("distance");
    const select = byId("distance-unit");
    const available = units.filter(([, scale]) => distance >= scale || scale === 1);
    if (available.length !== select.options.length) {
      select.replaceChildren(...available.map(([unit]) => new Option(unit, unit)));
    }
    select.value = distanceUnit;
    const scale = available.find(([unit]) => unit === select.value)?.[1] ?? 1;
    const shownDistance = Math.trunc(distance / scale * 100) / 100;
    byId("distance").value = number.format(shownDistance);
    byId("pixels").value = integer.format(total("pixels"));
    byId("broken").value = integer.format(total("broken"));
    byId("play-time").value = elapsedLabel(total("visibleMs") + (activeSince === null ? 0 : performance.now() - activeSince));
  }

  saved = load();
  renderSettings();

  byId("settings-open").addEventListener("click", () => {
    saved = load();
    renderSettings();
    settingsDialog.showModal();
  });
  settingsDialog.addEventListener("change", event => {
    const { name, value } = event.target;
    if (name === "sound") {
      checkpoint({ sound: value === "on" });
      renderSettings();
      audio.unlock();
    }
    if (name === "intensity") checkpoint({ intensity: value });
  });
  byId("stats-open").addEventListener("click", () => {
    saved = load();
    renderStats();
    statsDialog.showModal();
  });
  byId("distance-unit").addEventListener("change", event => {
    distanceUnit = event.target.value;
    renderStats();
  });
  window.addEventListener("storage", event => {
    if (event.key !== storageKey) return;
    saved = load();
    renderSettings();
    if (statsDialog.open) renderStats();
  });

  let tool = "pen";
  let material = "paper";
  let materialRevision = 0;
  let photo = null;
  let activeColor = 1;
  let stroke = null;
  let animation = null;
  let frame = 0;

  // Keep toolbar taps responsive immediately after a captured drawing gesture.
  const app = document.querySelector(".app");
  let buttonTouch = null;
  app.addEventListener("touchstart", event => {
    const button = event.target.closest("button");
    const touch = event.changedTouches[0];
    buttonTouch = button && event.touches.length === 1
      ? { button, id: touch.identifier, x: touch.clientX, y: touch.clientY }
      : null;
  }, { passive: true });
  app.addEventListener("touchend", event => {
    const start = buttonTouch;
    buttonTouch = null;
    if (!start) return;
    const touch = Array.from(event.changedTouches).find(contact => contact.identifier === start.id);
    if (!touch || Math.hypot(touch.clientX - start.x, touch.clientY - start.y) > 12) return;
    if (document.elementFromPoint(touch.clientX, touch.clientY)?.closest("button") !== start.button) return;
    event.preventDefault();
    start.button.click();
  }, { passive: false });

  function strokeWidth() {
    return Math.round(160 ** (Number(widthInput.value) / 100));
  }

  function updateWidth() {
    const width = strokeWidth();
    const preview = byId("width-preview");
    preview.style.setProperty("--dot", Math.min(18, Math.max(3, Math.round(1.6 * Math.sqrt(width)))) + "px");
    preview.style.setProperty("--dot-color", tool === "eraser" ? "#fffdf2" : palette[activeColor - 1].hex);
    widthInput.setAttribute("aria-valuetext", width + "ピクセル");
    byId("width-value").value = width + " px";
  }

  function selectTool(previous, next) {
    document.querySelector('[data-tool="' + previous + '"]').setAttribute("aria-pressed", "false");
    document.querySelector('[data-tool="' + next + '"]').setAttribute("aria-pressed", "true");
    tool = next;
    updateWidth();
  }

  for (const button of document.querySelectorAll("[data-tool]")) {
    button.addEventListener("click", () => selectTool(tool, button.dataset.tool));
  }
  palette.forEach(({ name, hex }, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "swatch";
    button.setAttribute("aria-label", name);
    button.setAttribute("aria-pressed", String(index + 1 === activeColor));
    button.style.setProperty("--swatch", hex);
    button.addEventListener("click", () => {
      byId("palette").children[activeColor - 1].setAttribute("aria-pressed", "false");
      activeColor = index + 1;
      button.setAttribute("aria-pressed", "true");
      if (tool === "eraser") selectTool(tool, "pen");
      else updateWidth();
    });
    byId("palette").append(button);
  });
  widthInput.addEventListener("input", updateWidth);
  updateWidth();

  const materialButtons = document.querySelectorAll(".controls button[data-material]");
  const photoPick = byId("photo-pick");
  const photoSelect = byId("photo-select");
  const photoFile = byId("photo-file");
  const photoNote = byId("photo-note");

  function backgroundTexture() {
    return material === "image" ? photo.frame : getBackground(material);
  }

  function paintBackground() {
    surface.drawImage(backgroundTexture(), 0, 0);
    const label = byId("material-label");
    label.textContent = backgroundNames[material];
    label.dataset.material = material;
  }

  function showMaterial(next) {
    material = next;
    photoSelect.hidden = !photo;
    for (const button of materialButtons) {
      button.setAttribute("aria-pressed", String(button.dataset.material === material));
    }
    if (!animation) paintBackground();
  }

  async function restoreBackground() {
    try {
      const record = await PhotoBackground.read();
      if (!(record?.image instanceof Blob)) return;
      photo = await PhotoBackground.restore(record.image);
      showMaterial(materialRevision === 0 && Object.hasOwn(backgroundNames, record.material) ? record.material : material);
    } catch {
      // Preset backgrounds still work if the browser cannot restore an image.
    }
  }

  async function saveBackground() {
    await backgroundsReady;
    if (!photo) return;
    try {
      await PhotoBackground.write({ image: photo.blob, material });
    } catch {
      photoNote.textContent = "画像を端末に保存できませんでした。この画面では使えます。";
    }
  }

  const backgroundsReady = restoreBackground();
  for (const button of materialButtons) {
    button.addEventListener("click", () => {
      if (button.dataset.material === "image" && !photo) return;
      materialRevision++;
      showMaterial(button.dataset.material);
      void saveBackground();
    });
  }
  photoPick.addEventListener("click", () => {
    photoFile.value = "";
    photoFile.click();
  });
  photoFile.addEventListener("change", async () => {
    const file = photoFile.files[0];
    if (!file) return;
    const revision = ++materialRevision;
    photoPick.disabled = true;
    photoPick.textContent = "読み込み中…";
    photoNote.textContent = "";
    try {
      const replacement = await PhotoBackground.prepare(file);
      await backgroundsReady;
      photo = replacement;
      showMaterial(revision === materialRevision ? "image" : material);
      await saveBackground();
    } catch {
      photoNote.textContent = "画像を読み込めませんでした。JPEG・PNG・WebPを選んでください。";
    } finally {
      photoFile.value = "";
      photoPick.disabled = false;
      photoPick.textContent = "画像を選ぶ";
    }
  });
  paintBackground();
  drawHint(byId("hint-art").getContext("2d"));

  function pixelPoint(event, rect) {
    return { x: (event.clientX - rect.left) / rect.width * size, y: (event.clientY - rect.top) / rect.height * size };
  }

  function advanceStroke(point) {
    const previous = stroke.point;
    stroke.point = point;
    if (!inside(previous)) {
      if (inside(point)) {
        board.mark(point.x, point.y, stroke);
        stroke.lastSpray = performance.now();
      }
      return;
    }

    const clipped = clipStroke(previous, point);
    if (!clipped) return;
    const [fromX, fromY, toX, toY] = clipped;
    const dx = toX - fromX;
    const dy = toY - fromY;
    const length = Math.hypot(dx, dy);
    if (!length) return;
    if (stroke.tool !== "eraser") pending.distance += length;

    const step = stroke.tool === "spray" ? Math.max(3, stroke.width / 12) : Math.max(.58, stroke.width * .15);
    const samples = Math.ceil(length / step);
    for (let n = 1; n <= samples; n++) {
      stroke.arc += length / samples;
      board.mark(fromX + dx * n / samples, fromY + dy * n / samples, stroke);
    }
    stroke.lastSpray = performance.now();
  }

  function inside({ x, y }) {
    return x >= 0 && y >= 0 && x < size && y < size;
  }

  function updateReady() {
    if (!board.unique) return;
    byId("canvas-hint").hidden = true;
    blast.setAttribute("aria-disabled", "false");
    status.textContent = "";
  }

  function scheduleFrame() {
    if (!frame) frame = requestAnimationFrame(drawFrame);
  }

  function stopStroke() {
    if (!stroke) return;
    const pointer = stroke.pointer;
    stroke = null;
    if (stage.hasPointerCapture(pointer)) stage.releasePointerCapture(pointer);
  }

  stage.addEventListener("pointerdown", event => {
    if (event.button !== 0 || animation || stroke) return;
    const point = pixelPoint(event, stage.getBoundingClientRect());
    stroke = {
      pointer: event.pointerId, point, tool, color: activeColor, width: strokeWidth(), arc: 0,
      lastSpray: performance.now()
    };
    stage.setPointerCapture(event.pointerId);
    board.mark(point.x, point.y, stroke);
    if (!byId("canvas-hint").hidden) updateReady();
    scheduleFrame();
  });

  function moveStroke(event) {
    if (stroke?.pointer !== event.pointerId) return;
    const rect = stage.getBoundingClientRect();
    const samples = event.getCoalescedEvents?.() ?? [];
    for (const sample of samples) advanceStroke(pixelPoint(sample, rect));
    advanceStroke(pixelPoint(event, rect));
    if (!byId("canvas-hint").hidden) updateReady();
    scheduleFrame();
  }

  stage.addEventListener("pointermove", moveStroke);
  stage.addEventListener("pointerup", event => {
    if (stroke?.pointer !== event.pointerId) return;
    moveStroke(event);
    stopStroke();
  });
  for (const name of ["pointercancel", "lostpointercapture"]) {
    stage.addEventListener(name, event => {
      if (stroke?.pointer === event.pointerId) stopStroke();
    });
  }
  stage.addEventListener("contextmenu", event => event.preventDefault());

  function commitCollapse() {
    if (animation.committed) return;
    animation.committed = true;
    pending.pixels += animation.unique;
    pending.broken++;
    checkpoint();
    if (statsDialog.open) renderStats();
  }

  function finishBlast() {
    commitCollapse();
    const counted = animation.unique;
    animation = null;
    fx.clearRect(0, 0, size, size);
    stage.style.transform = "";
    board.reset();
    byId("canvas-hint").hidden = false;
    paintBackground();
    controls.inert = false;
    byId("blast-label").textContent = "爆発！";
    status.textContent = integer.format(counted) + " pxを記録　·　背景を1枚破壊";
  }

  function burnBin(run, bin, time) {
    const stride = Math.max(1, Math.ceil(bin.count / 16));
    const phase = Math.floor(Math.random() * stride);
    for (const root of bin.starts) run.effects.ignite(root, board.colors, board.sprayed, time, true);
    if (bin.starts.length) audio.ignite();
    else if (bin.count) audio.crackle();

    let ordinal = 0;
    for (let index = bin.first; index !== -1; index = run.plan.next[index]) {
      if (ordinal % stride === phase && !bin.starts.includes(index)) {
        run.effects.ignite(index, board.colors, board.sprayed, time, false);
      }
      board.burn(index);
      ordinal++;
    }
  }

  function drawFrame(now) {
    frame = 0;
    if (animation) {
      const run = animation;
      const age = now - run.started;
      const collapseAge = age - run.plan.collapseAt;
      if (collapseAge >= run.effects.collapseLength) {
        finishBlast();
        return;
      }
      while (run.bin < run.plan.bins.length && run.bin * run.plan.stepMs <= age) {
        const time = run.bin * run.plan.stepMs;
        burnBin(run, run.plan.bins[run.bin++], time);
      }
      if (collapseAge >= 0 && !run.committed) {
        commitCollapse();
        audio.collapse(run.material);
      }
      const shake = Math.max(0, 1 - Math.abs(collapseAge - 33) / 116);
      const shift = run.effects.level.shake * shake * (lessMotion.matches ? 0 : 1);
      stage.style.transform = shift ? "translate(" + Math.sin(age * .18) * shift + "px, 0)" : "";
      run.effects.draw(age, collapseAge);
      scheduleFrame();
    } else if (stroke?.tool === "spray" && inside(stroke.point)) {
      if (now - stroke.lastSpray > 76) {
        board.mark(stroke.point.x, stroke.point.y, stroke);
        stroke.lastSpray = now;
        if (!byId("canvas-hint").hidden) updateReady();
      }
      scheduleFrame();
    }
    board.flush();
  }

  blast.addEventListener("click", () => {
    if (animation || !board.unique) return;
    stopStroke();
    saved = load();
    audio.setEnabled(saved.sound);
    audio.unlock();
    controls.inert = true;
    byId("canvas-hint").hidden = true;
    blast.setAttribute("aria-disabled", "true");
    byId("blast-label").textContent = "爆発中…";
    status.textContent = "";
    const plan = planIgnition(board.colors);
    animation = {
      plan, material, unique: board.unique, committed: false, bin: 0, started: performance.now(),
      effects: new BlastEffects(fx, backgroundTexture(), material, saved.intensity, lessMotion.matches)
    };
    board.flush();
    scheduleFrame();
  });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      stopStroke();
      checkpoint();
    } else if (activeSince === null) {
      activeSince = performance.now();
    }
  });
  window.addEventListener("pagehide", () => {
    if (animation) finishBlast();
    checkpoint();
    activeSince = null;
  });
  window.addEventListener("pageshow", () => {
    if (!document.hidden && activeSince === null) activeSince = performance.now();
  });
  setInterval(() => {
    if (activeSince !== null) checkpoint();
  }, 2000);
  setInterval(() => {
    if (statsDialog.open && !document.hidden) renderStats();
  }, 250);

  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1")) {
    navigator.serviceWorker.register("./sw.js").catch(error => console.warn("Offline setup failed", error));
  }
})();
