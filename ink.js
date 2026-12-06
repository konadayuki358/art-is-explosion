"use strict";

const InkGame = (() => {
  const size = 480;
  const pixelCount = size * size;
  const palette = [
    ["墨", "#2d2440"], ["赤", "#e63d40"], ["橙", "#ed7225"],
    ["黄", "#f0bd27"], ["緑", "#44a356"], ["水色", "#25aebf"],
    ["青", "#4664dc"], ["紫", "#894bd2"], ["ピンク", "#e84490"]
  ].map(([name, hex]) => ({
    name,
    hex,
    rgb: [1, 3, 5].map(start => parseInt(hex.slice(start, start + 2), 16))
  }));

  class InkBoard {
    constructor(context) {
      this.context = context;
      this.image = context.createImageData(size, size);
      this.colors = new Uint8Array(pixelCount);
      this.sprayed = new Uint8Array(pixelCount);
      this.history = new Uint8Array(pixelCount);
      this.unique = 0;
      this.visible = 0;
      this.dirty = false;
    }

    write(index, color, spray) {
      const previous = this.colors[index];
      if (color) {
        if (!this.history[index]) {
          this.history[index] = 1;
          this.unique++;
        }
        if (!previous) this.visible++;
      } else if (previous) {
        this.visible--;
      }
      this.sprayed[index] = spray ? 1 : 0;
      if (previous === color) return;
      this.colors[index] = color;
      const offset = index * 4;
      const data = this.image.data;
      if (color) {
        const [red, green, blue] = palette[color - 1].rgb;
        data[offset] = red;
        data[offset + 1] = green;
        data[offset + 2] = blue;
        data[offset + 3] = 255;
      } else {
        data[offset + 3] = 0;
      }
      this.dirty = true;
    }

    stamp(x, y, radius, color, spray = false, flatten = 1) {
      if (radius <= 0.75) {
        const column = Math.floor(x);
        const row = Math.floor(y);
        if (column >= 0 && column < size && row >= 0 && row < size) {
          this.write(row * size + column, color, spray);
        }
        return;
      }
      const height = radius * flatten;
      const top = Math.max(0, Math.ceil(y - height - 0.5));
      const bottom = Math.min(size - 1, Math.floor(y + height - 0.5));
      for (let row = top; row <= bottom; row++) {
        const ratio = (row + 0.5 - y) / height;
        const span = radius * Math.sqrt(Math.max(0, 1 - ratio * ratio));
        const left = Math.max(0, Math.ceil(x - span - 0.5));
        const right = Math.min(size - 1, Math.floor(x + span - 0.5));
        for (let column = left; column <= right; column++) {
          this.write(row * size + column, color, spray);
        }
      }
    }

    mark(x, y, stroke) {
      const { tool, width, color, arc } = stroke;
      if (tool === "spray") {
        const reach = width / 2;
        const grains = Math.min(40, Math.max(4, Math.round(width * 0.42)));
        for (let grain = 0; grain < grains; grain++) {
          const angle = Math.random() * Math.PI * 2;
          const distance = Math.pow(Math.random(), 0.7) * reach;
          const radius = 0.5 + Math.random() * Math.min(1.4, width / 22);
          this.stamp(x + Math.cos(angle) * distance, y + Math.sin(angle) * distance, radius, color, true);
        }
        return;
      }
      if (tool === "brush") {
        const wave = 0.54 + 0.33 * Math.sin(arc / 29) + 0.10 * Math.sin(arc / 11);
        this.stamp(x, y, Math.max(0.5, width * wave / 2), color, false, 0.83);
        return;
      }
      this.stamp(x, y, width / 2, tool === "eraser" ? 0 : color);
    }

    burn(index) {
      this.image.data[index * 4 + 3] = 0;
      this.dirty = true;
    }

    flush() {
      if (!this.dirty) return;
      this.context.putImageData(this.image, 0, 0);
      this.dirty = false;
    }

    reset() {
      this.colors.fill(0);
      this.sprayed.fill(0);
      this.history.fill(0);
      this.image.data.fill(0);
      this.context.clearRect(0, 0, size, size);
      this.unique = 0;
      this.visible = 0;
      this.dirty = false;
    }
  }

  function clipStroke(from, to) {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const limit = size - 0.001;
    let start = 0;
    let end = 1;
    for (const [direction, edge] of [[-dx, from.x], [dx, limit - from.x], [-dy, from.y], [dy, limit - from.y]]) {
      if (!direction) {
        if (edge < 0) return null;
        continue;
      }
      const time = edge / direction;
      if (direction < 0) start = Math.max(start, time);
      else end = Math.min(end, time);
      if (start > end) return null;
    }
    return [from.x + dx * start, from.y + dy * start, from.x + dx * end, from.y + dy * end];
  }

  // Distances are measured through occupied pixels within each connected component.
  // Empty pixels are never enqueued, even when they were painted earlier.
  function planIgnition(colors) {
    const visited = new Uint8Array(pixelCount);
    const ordered = new Int32Array(pixelCount);
    const distances = new Uint32Array(pixelCount);
    const offsets = [0];
    const furthest = [];
    let tail = 0;

    for (let seed = 0; seed < pixelCount; seed++) {
      if (!colors[seed] || visited[seed]) continue;
      let head = tail;
      ordered[tail++] = seed;
      visited[seed] = 1;
      let maxDistance = 0;
      while (head < tail) {
        const index = ordered[head];
        const distance = distances[head++] + 1;
        maxDistance = distance - 1;
        const column = index % size;
        const row = (index / size) | 0;
        const top = Math.max(0, row - 1);
        const bottom = Math.min(size - 1, row + 1);
        const left = Math.max(0, column - 1);
        const right = Math.min(size - 1, column + 1);
        for (let y = top; y <= bottom; y++) {
          for (let x = left; x <= right; x++) {
            const neighbor = y * size + x;
            if (!colors[neighbor] || visited[neighbor]) continue;
            visited[neighbor] = 1;
            distances[tail] = distance;
            ordered[tail++] = neighbor;
          }
        }
      }
      offsets.push(tail);
      furthest.push(maxDistance);
    }

    const stepMs = 24;
    const bins = Array.from({ length: 76 }, () => ({ first: -1, count: 0, starts: [] }));
    const next = new Int32Array(pixelCount);
    const componentCount = furthest.length;
    let lastBin = 0;
    for (let component = 0; component < componentCount; component++) {
      const start = 110 + component * Math.min(240, 860 / Math.max(1, componentCount - 1));
      const maxDistance = furthest[component];
      const tick = maxDistance ? Math.min(5, 740 / maxDistance) : 0;
      const startBin = Math.floor(start / stepMs);
      const root = ordered[offsets[component]];
      const roots = bins[startBin].starts;
      if (roots.length < 3) roots.push(root);
      for (let n = offsets[component]; n < offsets[component + 1]; n++) {
        const binIndex = Math.floor((start + distances[n] * tick) / stepMs);
        const bin = bins[binIndex];
        const index = ordered[n];
        next[index] = bin.first;
        bin.first = index;
        bin.count++;
        lastBin = Math.max(lastBin, binIndex);
      }
    }
    return {
      bins: bins.slice(0, componentCount ? lastBin + 1 : 0),
      next,
      stepMs,
      collapseAt: componentCount ? Math.max(710, lastBin * stepMs + 435) : 185
    };
  }

  return { InkBoard, size, palette, clipStroke, planIgnition };
})();
