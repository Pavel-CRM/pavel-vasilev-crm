'use strict';

// Логотип бренда: обрезает пустые поля, уменьшает и решает, нужна ли светлая подложка.
// Картинка остаётся в браузере и никуда не отправляется
const Logo = {
  STORE: 'randomizer-logo',

  async read(file) {
    const url = await new Promise((ok, fail) => {
      const reader = new FileReader();
      reader.onload = () => ok(reader.result);
      reader.onerror = () => fail(reader.error);
      reader.readAsDataURL(file);
    });
    const img = new Image();
    img.src = url;
    await img.decode();

    const w = img.naturalWidth || 300, h = img.naturalHeight || 300;
    const fit = Math.min(1600 / w, 1600 / h);
    const scale = /svg/.test(file.type) ? fit : Math.min(1, fit);
    const full = this.canvas(w * scale, h * scale);
    full.ctx.drawImage(img, 0, 0, full.width, full.height);
    const { box, look } = this.inspect(full);

    const k = Math.min(1, 640 / box.w, 320 / box.h);
    const out = this.canvas(box.w * k, box.h * k);
    out.ctx.drawImage(full, box.x, box.y, box.w, box.h, 0, 0, out.width, out.height);
    return { src: out.toDataURL('image/png'), look };
  },

  canvas(w, h) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w));
    c.height = Math.max(1, Math.round(h));
    c.ctx = c.getContext('2d', { willReadFrequently: true });
    c.ctx.imageSmoothingQuality = 'high';
    return c;
  },

  // look: 'solid' — свой фон, 'plate' — тёмный знак на прозрачном фоне, 'clear' — читается на ночном небе
  inspect({ ctx, width, height }) {
    const { data } = ctx.getImageData(0, 0, width, height);
    const linear = Float32Array.from({ length: 256 }, (_, i) => (i / 255) ** 2.2);
    let x0 = width, y0 = height, x1 = -1, y1 = -1, seen = 0, dark = 0, light = 0;
    for (let y = 0, i = 0; y < height; y++) {
      for (let x = 0; x < width; x++, i += 4) {
        if (data[i + 3] < 12) continue;
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        y1 = y;
        if (data[i + 3] < 128) continue;
        seen++;
        const lum = .2126 * linear[data[i]] + .7152 * linear[data[i + 1]] + .0722 * linear[data[i + 2]];
        if (lum < .15) dark++; else if (lum > .7) light++;
      }
    }
    if (x1 < 0) throw new Error('empty');
    const box = { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
    const look = seen > box.w * box.h * .97 ? 'solid' : dark > seen * .08 && dark > light ? 'plate' : 'clear';
    return { box, look };
  },

  // false, если браузер не дал запомнить
  save(logo) {
    try {
      if (logo) localStorage.setItem(this.STORE, JSON.stringify(logo));
      else localStorage.removeItem(this.STORE);
      return true;
    } catch { return false; }
  },

  restore() {
    try {
      const logo = JSON.parse(localStorage.getItem(this.STORE));
      return logo?.src?.startsWith('data:image/png') ? logo : null;
    } catch { return null; }
  },
};
