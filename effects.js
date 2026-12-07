"use strict";

const StudioEffects = (() => {
  const { size, palette } = InkGame;
  const turn = Math.PI * 2;
  const backgroundNames = {
    paper: "白地", grass: "草原", wood: "板", concrete: "コンクリの壁", night: "夜空", image: "画像"
  };
  const backgroundCache = new Map();

  function seededRandom(seed) {
    return () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }

  function line(ctx, x, y, toX, toY) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(toX, toY);
    ctx.stroke();
  }

  function vignette(ctx, center, edge) {
    const shade = ctx.createRadialGradient(218, 196, 25, 244, 240, 340);
    shade.addColorStop(0, center);
    shade.addColorStop(1, edge);
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, size, size);
  }

  function makeBackground(material) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext("2d");
    const random = seededRandom(9817);
    if (material === "paper") {
      vignette(ctx, "#fffdf6", "#f7efde");
      ctx.fillStyle = "#7b6a5340";
      for (let dot = 0; dot < 2200; dot++) ctx.fillRect(random() * size, random() * size, .6, .6);
      ctx.strokeStyle = "#5b495343";
      for (const x of [14, size - 14]) {
        for (const y of [14, size - 14]) {
          line(ctx, x, y, x + (x < size / 2 ? 12 : -12), y);
          line(ctx, x, y, x, y + (y < size / 2 ? 12 : -12));
        }
      }
    } else if (material === "grass") {
      vignette(ctx, "#d6dea1", "#a5b56c");
      for (let tuft = 0; tuft < 1870; tuft++) {
        const x = random() * size;
        const y = random() * size;
        ctx.strokeStyle = tuft % 4 === 0 ? "#f6eeb0a8" : "#5676454a";
        ctx.lineWidth = 0.8;
        line(ctx, x, y, x + random() * 6 - 3, y - 1 - random() * 5);
      }
      for (let seed = 0; seed < 95; seed++) {
        ctx.fillStyle = seed % 3 === 0 ? "#e4ca69" : "#f6edb6";
        const radius = .7 + random() * 1.2;
        ctx.fillRect(random() * size, random() * size, radius, radius);
      }
    } else if (material === "wood") {
      const plankColors = ["#e8b787", "#efc294", "#e2ad7e", "#efc397", "#e8b78a", "#e5b183"];
      for (let row = 0; row < plankColors.length; row++) {
        const y = row * 80;
        ctx.fillStyle = plankColors[row];
        ctx.fillRect(0, y, size, 80);
        ctx.strokeStyle = "#8f503e80";
        line(ctx, 0, y + 1, size, y + 1);
        ctx.strokeStyle = "#fff2c288";
        line(ctx, 0, y + 3, size, y + 3);
        for (let grain = 0; grain < 52; grain++) {
          const x = random() * size;
          const height = y + 5 + random() * 70;
          const length = 16 + random() * 105;
          ctx.strokeStyle = grain % 3 ? "#a758422d" : "#fff0c45e";
          ctx.beginPath();
          ctx.moveTo(x, height);
          ctx.quadraticCurveTo(x + length * .5, height + random() * 10 - 5, x + length, height + random() * 2 - 1);
          ctx.stroke();
        }
        const knotX = 40 + random() * 400;
        const knotY = y + 18 + random() * 44;
        ctx.strokeStyle = "#9a5b474f";
        for (let ring = 1; ring <= 4; ring++) {
          ctx.beginPath();
          ctx.ellipse(knotX, knotY, 5 * ring + 1, 2 * ring, -.12, 0, turn);
          ctx.stroke();
        }
      }
      vignette(ctx, "#fff7b000", "#572d2b22");
    } else if (material === "night") {
      vignette(ctx, "#1a2448", "#080e24");
      for (let star = 0; star < 38; star++) {
        const x = 9 + random() * (size - 18);
        const y = 9 + random() * (size - 18);
        const radius = .55 + random() * .56;
        ctx.globalAlpha = .24 + random() * .30;
        ctx.fillStyle = star % 6 === 0 ? "#e3d7bd" : "#c2cdeb";
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, turn);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    } else {
      vignette(ctx, "#dedde2", "#b3b4bf");
      for (let grain = 0; grain < 4200; grain++) {
        ctx.fillStyle = grain % 3 ? "#56526935" : "#fef7e5b0";
        const diameter = 0.5 + random() * 1.5;
        ctx.fillRect(random() * size, random() * size, diameter, diameter);
      }
      for (let pit = 0; pit < 20; pit++) {
        const x = random() * size;
        const y = random() * size;
        const radius = 1.3 + random() * 1.3;
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, turn);
        ctx.fillStyle = "#62627138";
        ctx.fill();
      }
      ctx.strokeStyle = "#5c5d7140";
      ctx.lineWidth = 1.5;
      line(ctx, 0, 284, size, 284);
      line(ctx, 173, 0, 173, 284);
      line(ctx, 322, 284, 322, size);
    }
    return canvas;
  }

  function getBackground(material) {
    if (!backgroundCache.has(material)) backgroundCache.set(material, makeBackground(material));
    return backgroundCache.get(material);
  }

  function drawHint(ctx) {
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(23, 54);
    ctx.bezierCurveTo(37, 18, 55, 15, 53, 34);
    ctx.bezierCurveTo(51, 51, 35, 58, 42, 62);
    ctx.bezierCurveTo(48, 66, 67, 48, 78, 37);
    ctx.strokeStyle = "#9859b6";
    ctx.stroke();
    const sparks = [
      [91, 27, 96, 15, "#c73830"], [96, 31, 109, 28, "#dc912c"],
      [95, 37, 107, 45, "#c73830"], [88, 36, 87, 49, "#9859b6"],
      [86, 26, 80, 17, "#4c8b75"], [84, 35, 75, 38, "#dc912c"]
    ];
    for (const [x, y, toX, toY, color] of sparks) {
      ctx.strokeStyle = color;
      line(ctx, x, y, toX, toY);
    }
    ctx.fillStyle = "#c73830";
    ctx.beginPath();
    ctx.arc(90, 32, 2.1, 0, turn);
    ctx.fill();
  }

  const levels = {
    small: { size: .7, reach: .71, particles: .72, budget: 470, shake: 0 },
    medium: { size: 1, reach: 1, particles: 1, budget: 730, shake: 2 },
    large: { size: 1.38, reach: 1.28, particles: 1.3, budget: 940, shake: 4 }
  };
  const densityOffsets = [[-3, 0], [3, 0], [0, 3], [0, -3], [-6, -6], [6, 6], [-6, 6], [6, -6]];
  const scatterDelay = 42;
  const flashLength = 224;
  const shortestSpark = 520;
  const longestSpark = 1240;
  const scatterLength = scatterDelay + longestSpark + 48;

  function makeFlash(ink) {
    const flash = document.createElement("canvas");
    flash.width = flash.height = size;
    const ctx = flash.getContext("2d");
    ctx.drawImage(ink, 0, 0);
    ctx.globalCompositeOperation = "source-atop";
    ctx.fillStyle = "#ffffff5c";
    ctx.fillRect(0, 0, size, size);
    return flash;
  }

  function sparkOrigins({ colors, visible }, limit) {
    if (visible <= limit) {
      const all = [];
      for (let index = 0; index < colors.length; index++) {
        if (colors[index]) all.push(index);
      }
      return all;
    }

    // Sample across the drawing instead of spending the particle budget on one edge.
    const tileSize = 12;
    const tilesWide = Math.ceil(size / tileSize);
    const tileSlots = new Int32Array(tilesWide * tilesWide * palette.length).fill(-1);
    const populations = new Uint16Array(tileSlots.length);
    const colorsPresent = new Int32Array(palette.length).fill(-1);
    for (let index = 0; index < colors.length; index++) {
      const color = colors[index];
      if (!color) continue;
      const x = Math.floor((index % size) / tileSize);
      const y = Math.floor(index / (size * tileSize));
      const slot = (y * tilesWide + x) * palette.length + color - 1;
      if (Math.random() * ++populations[slot] < 1) tileSlots[slot] = index;
      if (colorsPresent[color - 1] === -1) colorsPresent[color - 1] = index;
    }
    const candidates = tileSlots.filter(index => index >= 0);
    const count = Math.min(limit - palette.length, candidates.length);
    const selected = [];
    const represented = new Uint8Array(palette.length);
    for (let n = 0; n < count; n++) {
      const origin = candidates[Math.floor((n + .5) * candidates.length / count)];
      selected.push(origin);
      represented[colors[origin] - 1] = 1;
    }
    colorsPresent.forEach((index, color) => {
      if (index >= 0 && !represented[color]) selected.push(index);
    });
    return selected;
  }

  function densityAt(colors, column, row) {
    let neighbors = 0;
    for (const [dx, dy] of densityOffsets) {
      const x = column + dx;
      const y = row + dy;
      if (x >= 0 && x < size && y >= 0 && y < size && colors[y * size + x]) neighbors++;
    }
    return neighbors;
  }

  function makeFragments(material) {
    const random = seededRandom(4217);
    const [columns, rows] = {
      paper: [8, 9], grass: [8, 8], wood: [5, 12], concrete: [7, 7], night: [7, 7], image: [7, 7]
    }[material];
    const nodes = Array.from({ length: rows + 1 }, (_, row) =>
      Array.from({ length: columns + 1 }, (_, col) => [
        size * col / columns + (col && col < columns ? (random() - .5) * size / columns * .6 : 0),
        size * row / rows + (row && row < rows ? (random() - .5) * size / rows * (material === "wood" ? .12 : .55) : 0)
      ])
    );
    const shapes = [];
    function fragment(points) {
      const x = points.reduce((sum, point) => sum + point[0], 0) / points.length;
      const y = points.reduce((sum, point) => sum + point[1], 0) / points.length;
      const angle = Math.atan2(y - size / 2, x - size / 2) + (random() - .5) * .9;
      const speed = material === "wood" ? 165 : 112;
      const left = Math.floor(Math.min(...points.map(point => point[0])));
      const top = Math.floor(Math.min(...points.map(point => point[1])));
      const width = Math.ceil(Math.max(...points.map(point => point[0]))) - left;
      const height = Math.ceil(Math.max(...points.map(point => point[1]))) - top;
      shapes.push({
        points, x, y, left, top, width, height, vx: Math.cos(angle) * speed * (.6 + random()),
        vy: Math.sin(angle) * speed * (.55 + random()) - 60,
        spin: (random() - .5) * (material === "concrete" ? 2.3 : 5),
        pause: random() * .24,
        phase: random() * turn
      });
    }
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < columns; col++) {
        const a = nodes[row][col], b = nodes[row][col + 1];
        const c = nodes[row + 1][col + 1], d = nodes[row + 1][col];
        if (material === "concrete" || ((material === "paper" || material === "image") && random() < .34)) {
          if ((row + col) % 2) {
            fragment([a, b, d]);
            fragment([b, c, d]);
          } else {
            fragment([a, b, c]);
            fragment([a, c, d]);
          }
        } else {
          fragment([a, b, c, d]);
        }
      }
    }
    return shapes;
  }

  function fragmentPath(ctx, points) {
    ctx.beginPath();
    ctx.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
    ctx.closePath();
  }

  class BlastEffects {
    constructor(context, surface, material, level, reducedMotion, board) {
      this.ctx = context;
      this.surface = surface;
      this.material = material;
      this.level = levels[level];
      this.motion = reducedMotion ? .48 : 1;
      this.sparks = [];
      this.fragments = null;
      this.collapseLength = 860;
      this.collapseAt = board.visible ? scatterLength : 0;
      this.flash = board.visible ? makeFlash(board.context.canvas) : null;
      if (!this.flash) return;

      const origins = sparkOrigins(board, Math.floor(this.level.budget / 2));
      const perOrigin = Math.floor(this.level.budget / origins.length);
      for (const origin of origins) this.emit(origin, board, perOrigin);
    }

    emit(index, { colors, sprayed }, limit) {
      const x = index % size + .5;
      const y = Math.floor(index / size) + .5;
      const pigment = palette[colors[index] - 1];
      const spray = sprayed[index];
      const mass = densityAt(colors, x | 0, y | 0) / 8;
      const tight = spray ? .67 : 1;
      const shine = pigment.rgb.map(value => Math.round(value + (255 - value) * .5));
      const tipColor = "rgb(" + shine.join(",") + ")";
      const amount = Math.min(limit, Math.ceil((3.4 + mass * 4) * this.level.particles));
      const rotation = Math.random() * turn;
      for (let i = 0; i < amount; i++) {
        const angle = rotation + i / amount * turn + Math.random() * .34;
        const speed = (54 + Math.random() * 105 + mass * 80) * this.level.reach * tight * this.motion;
        this.sparks.push({
          x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 21 * this.motion,
          life: (shortestSpark + Math.random() * (longestSpark - shortestSpark)) * (spray ? .85 : 1),
          size: (1 + Math.random() * 1.3 + mass * 1.25) * this.level.size * tight,
          color: pigment.hex, tipColor
        });
      }
    }

    draw(age, collapseAge) {
      const ctx = this.ctx;
      ctx.clearRect(0, 0, size, size);
      if (collapseAge >= 0) {
        this.drawCollapse(collapseAge);
        return;
      }

      ctx.globalAlpha = .24 * Math.min(1, (this.collapseAt - age) / 410);
      ctx.fillStyle = "#211a37";
      ctx.fillRect(0, 0, size, size);

      if (age < flashLength) {
        const opacity = Math.min(1, (flashLength - age) / (flashLength - scatterDelay));
        ctx.globalAlpha = opacity ** 1.75;
        ctx.drawImage(this.flash, 0, 0);
      }

      const elapsed = age - scatterDelay;
      if (elapsed > 0) this.drawSparks(elapsed);
      ctx.globalAlpha = 1;
    }

    drawSparks(elapsed) {
      const ctx = this.ctx;
      const time = elapsed / 1000;
      const travel = time / (1 + 1.24 * time);
      const gravity = 44 * this.motion;
      const fall = gravity * time ** 2;
      ctx.lineCap = "round";
      for (const spark of this.sparks) {
        if (elapsed >= spark.life) continue;
        const remaining = 1 - elapsed / spark.life;
        const x = spark.x + spark.vx * travel;
        const y = spark.y + spark.vy * travel + fall;
        const trailTime = Math.max(0, time - .025 - .050 * remaining);
        const trail = trailTime / (1 + 1.24 * trailTime);
        ctx.globalAlpha = remaining ** 1.55;
        ctx.strokeStyle = spark.color;
        ctx.lineWidth = spark.size * (.65 + remaining * .7);
        line(ctx, spark.x + spark.vx * trail, spark.y + spark.vy * trail + gravity * trailTime ** 2, x, y);
        ctx.fillStyle = spark.tipColor;
        ctx.beginPath();
        ctx.arc(x, y, spark.size * (.32 + remaining * .31), 0, turn);
        ctx.fill();
      }
    }

    drawCollapse(age) {
      this.fragments ??= makeFragments(this.material);
      const ctx = this.ctx;
      const progress = Math.min(1, age / this.collapseLength);
      const source = this.surface;
      const crackDelay = this.material === "concrete" ? .13 : .025;
      ctx.fillStyle = "#332942";
      ctx.fillRect(0, 0, size, size);
      const reveal = Math.max(0, (progress - .43) / .57);
      ctx.globalAlpha = reveal;
      ctx.drawImage(source, 0, 0);
      ctx.globalAlpha = 1;

      for (const piece of this.fragments) {
        const movement = Math.max(0, progress - crackDelay - piece.pause * .6);
        const drift = movement * 1.15 * this.motion;
        const drop = movement ** 2 * (this.material === "grass" ? 340 : 280) * this.motion;
        const fading = Math.min(1, (1 - progress) * 4.4);
        ctx.save();
        ctx.globalAlpha = fading;
        ctx.translate(piece.x + piece.vx * drift, piece.y + piece.vy * drift + drop);
        ctx.rotate(piece.spin * drift);
        if (this.material === "paper") ctx.scale(1, 1 - .72 * Math.abs(Math.sin(drift * 6 + piece.phase) - Math.sin(piece.phase)) / 2);
        if (this.material === "grass") ctx.scale(1 - movement * .46, 1 - movement * .54);
        ctx.translate(-piece.x, -piece.y);
        fragmentPath(ctx, piece.points);
        ctx.clip();
        const { left, top, width, height } = piece;
        ctx.drawImage(source, left, top, width, height, left, top, width, height);
        if (this.material === "concrete" || this.material === "grass" || this.material === "wood") {
          ctx.strokeStyle = this.material === "grass" ? "#674b38" : this.material === "wood" ? "#874f3b" : "#5a5163";
          ctx.lineWidth = this.material === "grass" ? 4 + drift * 9 : 1 + drift * 7;
          ctx.globalAlpha = Math.min(1, progress * 9) * fading;
          ctx.stroke();
        }
        ctx.restore();
      }

      if (this.material === "grass" || this.material === "concrete") {
        const dust = this.material === "grass" ? "#c1a16b" : "#ddd5d2";
        ctx.fillStyle = dust;
        ctx.globalAlpha = Math.sin(progress * Math.PI) * .7;
        for (const piece of this.fragments) {
          const travel = progress * this.motion * .85;
          const radius = 1.3 + Math.abs(piece.spin) * .38;
          ctx.fillRect(piece.x + piece.vx * travel, piece.y + (piece.vy - 37) * travel + 190 * travel ** 2, radius, radius);
        }
        ctx.globalAlpha = 1;
      }
    }
  }

  class StudioAudio {
    constructor() {
      this.context = null;
      this.buffer = null;
      this.enabled = false;
    }

    setEnabled(value) {
      this.enabled = value;
      if (!value && this.context?.state === "running") this.context.suspend().catch(() => {});
    }

    unlock() {
      if (!this.enabled) return;
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) return;
      try {
        if (!this.context) {
          this.context = new Audio();
          const frames = Math.ceil(this.context.sampleRate * .55);
          this.buffer = this.context.createBuffer(1, frames, this.context.sampleRate);
          const data = this.buffer.getChannelData(0);
          for (let sample = 0; sample < frames; sample++) data[sample] = Math.random() * 2 - 1;
        }
        if (this.context.state !== "running") return this.context.resume().catch(() => {});
      } catch {
        this.context = null;
      }
    }

    noise(type, frequency, volume, duration, delay = 0) {
      const context = this.context;
      if (!this.enabled || context?.state !== "running" || document.hidden) return;
      const now = context.currentTime + delay;
      const source = context.createBufferSource();
      const filter = context.createBiquadFilter();
      const gain = context.createGain();
      source.buffer = this.buffer;
      filter.type = type;
      filter.frequency.value = frequency;
      gain.gain.setValueAtTime(.0001, now);
      gain.gain.exponentialRampToValueAtTime(volume, now + .008);
      gain.gain.exponentialRampToValueAtTime(.0001, now + duration);
      source.connect(filter).connect(gain).connect(context.destination);
      source.start(now, 0, duration + .015);
    }

    ignite() {
      this.noise("bandpass", 1650, .18, .09);
      this.noise("lowpass", 380, .19, .21, .02);
      this.noise("bandpass", 2600, .055, .10, .13);
    }

    collapse(material) {
      const band = { paper: 2300, grass: 780, wood: 1100, concrete: 430, night: 950, image: 1650 }[material];
      this.noise("lowpass", band, .22, .32);
      this.noise("bandpass", band * 2, .09, .27, .04);
      if (material === "wood" || material === "concrete") this.noise("lowpass", band * .7, .14, .22, .11);
    }
  }

  return { backgroundNames, getBackground, drawHint, BlastEffects, StudioAudio };
})();
