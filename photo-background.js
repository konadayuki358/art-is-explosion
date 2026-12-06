"use strict";

const PhotoBackground = (() => {
  const { size } = InkGame;
  const databaseName = "art-is-explosion.jp.prototype.background.v1";
  const storeName = "background";
  const recordKey = "current";
  let connection;

  function open() {
    if (connection) return connection;
    connection = new Promise((resolve, reject) => {
      const request = indexedDB.open(databaseName, 1);
      request.onupgradeneeded = () => request.result.createObjectStore(storeName);
      request.onsuccess = () => {
        const database = request.result;
        database.onversionchange = () => {
          database.close();
          connection = undefined;
        };
        resolve(database);
      };
      request.onerror = () => reject(request.error);
    }).catch(error => {
      connection = undefined;
      throw error;
    });
    return connection;
  }

  async function read() {
    const database = await open();
    return new Promise((resolve, reject) => {
      const request = database.transaction(storeName).objectStore(storeName).get(recordKey);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async function write(record) {
    const database = await open();
    return new Promise((resolve, reject) => {
      const transaction = database.transaction(storeName, "readwrite");
      transaction.oncomplete = () => resolve();
      transaction.onabort = () => reject(transaction.error);
      transaction.objectStore(storeName).put(record, recordKey);
    });
  }

  async function checkFormat(file) {
    const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
    const jpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
    const png = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((byte, index) => bytes[index] === byte);
    const webp = String.fromCharCode(...bytes.subarray(0, 4)) === "RIFF"
      && String.fromCharCode(...bytes.subarray(8, 12)) === "WEBP";
    if (!jpeg && !png && !webp) throw new Error("Unsupported image format");
  }

  async function render(blob) {
    const url = URL.createObjectURL(blob);
    try {
      const image = new Image();
      image.decoding = "async";
      await new Promise((resolve, reject) => {
        image.onload = resolve;
        image.onerror = () => reject(new Error("Image decoding failed"));
        image.src = url;
      });
      if (image.decode) await image.decode();
      const scale = Math.min(size / image.naturalWidth, size / image.naturalHeight);
      const width = Math.max(1, image.naturalWidth * scale);
      const height = Math.max(1, image.naturalHeight * scale);
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const context = canvas.getContext("2d");
      context.fillStyle = "#f7efde";
      context.fillRect(0, 0, size, size);
      context.imageSmoothingQuality = "high";
      context.drawImage(image, (size - width) / 2, (size - height) / 2, width, height);
      return canvas;
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  async function prepare(file) {
    await checkFormat(file);
    const frame = await render(file);
    const blob = await new Promise((resolve, reject) => {
      frame.toBlob(image => {
        if (image) resolve(image);
        else reject(new Error("Image encoding failed"));
      }, "image/png");
    });
    return { frame, blob };
  }

  async function restore(blob) {
    return { frame: await render(blob), blob };
  }

  return { read, write, prepare, restore };
})();
