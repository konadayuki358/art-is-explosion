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

  return { InkBoard, size, palette, clipStroke };
})();
