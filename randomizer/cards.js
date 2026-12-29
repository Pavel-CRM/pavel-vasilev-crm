'use strict';

const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Веер карт: дышит на главном экране, тасуется перед розыгрышем и отдаёт карты победителей
const Fan = (() => {
  const layer = document.getElementById('fan'), hero = document.getElementById('home');
  const N = 33, cards = [];
  let count = N, W = 0, H = 0, ch = 0, cw = 0;
  let mode = 'home', offset = 0, blend = 0, time = 0, px = -9999, py = -9999;

  for (let i = 0; i < N; i++) {
    const el = document.createElement('div');
    layer.append(el);
    cards.push({ el, x: 0, y: 0, r: 0, up: 0, gone: false, fresh: true });
  }

  function resize() {
    W = innerWidth; H = innerHeight;
    ch = Math.min(H * .43, W * .52, 400); cw = ch * .69;
    document.documentElement.style.setProperty('--ch', ch + 'px');
    // На узком экране карт меньше, иначе от каждой видна только полоска
    count = W < 600 ? 13 : W < 1000 ? 23 : N;
    cards.forEach((c, i) => { c.el.hidden = i >= count; c.el.style.setProperty('--tone', Math.min(1, i / (count - 1)).toFixed(3)); });
  }

  // Место карты относительно нижнего края экрана
  function place(i, n, lift) {
    const mid = i - (n - 1) / 2;
    if (mode === 'deck') return { x: W / 2 + mid * .5, y: -H * .5 - mid * .7, r: 0 };
    if (mode === 'split') return { x: W / 2 + (i % 2 ? 1 : -1) * cw * .6, y: -H * .5 - mid * .7, r: i % 2 ? 7 : -7 };
    const R = Math.max(W * .82, 620), edge = Math.asin(Math.min(.86, (W / 2 + cw * .2) / R));
    const a = n > 1 ? mid / ((n - 1) / 2) * edge : 0;
    const sink = mode === 'home' ? ch * .22 : mode === 'low' ? -ch * .02 : -ch * .75;
    const reach = R + sink + lift;
    return { x: W / 2 + Math.sin(a) * reach, y: R - Math.cos(a) * reach, r: a * 180 / Math.PI };
  }

  function step(dt) {
    time += dt;
    const stage = mode !== 'home';
    blend = CALM ? +stage : blend + (stage - blend) * (1 - Math.exp(-dt * 9));
    offset = hero.getBoundingClientRect().bottom * (1 - blend) + H * blend;
    const deck = cards.filter((c, i) => i < count && !c.gone), n = deck.length;
    deck.forEach((c, i) => {
      // Карты приподнимаются волной и под указателем
      let up = 0;
      if (!stage && !CALM) {
        const near = Math.exp(-(((c.x - px) / (cw * .34)) ** 2)) * (py > offset - ch && py < offset ? 1 : 0);
        up = 9 * Math.sin(time * 1.1 - i * .42) + near * ch * .13;
      }
      const to = place(i, n, up);
      const k = c.fresh || CALM ? 1 : 1 - Math.exp(-dt * (stage ? 11 - (i % 5) * .7 : 8));
      c.x += (to.x - c.x) * k; c.y += (to.y - c.y) * k; c.r += (to.r - c.r) * k;
      c.fresh = false;
      c.el.style.transform = `translate(${c.x - cw / 2}px, ${c.y + offset - ch / 2}px) rotate(${c.r}deg)`;
    });
  }

  const wait = ms => new Promise(r => setTimeout(r, CALM ? 0 : ms));
  async function shuffle(quick) {
    reset();
    for (const [m, ms] of quick ? [['deck', 480], ['split', 260], ['deck', 340], ['low', 620]] : [['deck', 520], ['split', 300], ['deck', 300], ['split', 300], ['deck', 420], ['low', 720]]) { mode = m; await wait(ms); }
  }

  // Вынимает карту и сообщает, откуда она вылетает
  function take() {
    const deck = cards.filter((c, i) => i < count && !c.gone);
    const third = Math.floor(deck.length / 3);
    const c = deck[third + Math.floor(Math.random() * Math.max(1, deck.length - third * 2))];
    if (deck.length > count / 2) { c.gone = true; c.el.style.opacity = 0; }
    return { x: c.x, y: c.y + offset, r: c.r, h: ch, look: c.el.className, tone: c.el.style.getPropertyValue('--tone') };
  }

  // Рисунок на картах
  const BACK = 'randomizer-back';
  function dress(name, keep = true) {
    const radio = document.querySelector(`#backs input[value="${name}"]`);
    if (!radio) return;
    radio.checked = true;
    for (const c of cards) c.el.className = `card back b-${name}`;
    if (keep) try { localStorage.setItem(BACK, name); } catch { /* не запомнится */ }
  }
  dress('ticket', false);
  try { dress(localStorage.getItem(BACK), false); } catch { /* рисунок по умолчанию */ }

  function reset() { for (const c of cards) { c.gone = false; c.el.style.opacity = ''; } }

  addEventListener('resize', resize);
  addEventListener('pointermove', e => { px = e.clientX; py = e.clientY; });
  document.addEventListener('pointerleave', () => { py = -9999; });
  resize();
  return { step, shuffle, take, dress, hide: () => { mode = 'away'; }, home: () => { reset(); mode = 'home'; } };
})();

// Цвет бренда: из логотипа или выбранный вручную
const Brand = {
  STORE: 'randomizer-color',
  INK: '#1c2226',

  light(hex) {
    const [r, g, b] = [1, 3, 5].map(i => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2);
    return .2126 * r + .7152 * g + .0722 * b;
  },

  set(hex, keep = true) {
    if (!/^#[0-9a-f]{6}$/i.test(hex)) return;
    const root = document.documentElement.style;
    root.setProperty('--brand', hex);
    // Тёмный или белый текст: что контрастнее
    const l = this.light(hex);
    root.setProperty('--on', 1.05 / (l + .05) >= (l + .05) / .066 ? '#ffffff' : this.INK);
    // Куда уводить оттенки, чтобы знак на карте оставался виден
    root.setProperty('--away', l < .03 || l >= .18 && 1.05 / (l + .05) < (l + .05) / .066 ? '#fff' : '#000');
    document.getElementById('color').value = hex;
    if (keep) try { localStorage.setItem(this.STORE, hex); } catch { /* не запомнится */ }
  },

  restore() { try { this.set(localStorage.getItem(this.STORE) || '', false); } catch { /* цвет по умолчанию */ } },

  // light — знак светлый, на светлой странице ему нужна тёмная подложка; color — главный цвет знака
  async read(src) {
    const img = new Image();
    img.src = src;
    await img.decode();
    const c = Logo.canvas(Math.min(160, img.naturalWidth), Math.min(160, img.naturalWidth) * img.naturalHeight / img.naturalWidth);
    c.ctx.drawImage(img, 0, 0, c.width, c.height);
    const { data } = c.ctx.getImageData(0, 0, c.width, c.height);
    const bins = Array.from({ length: 24 }, () => [0, 0, 0, 0]);
    let seen = 0, light = 0, dark = 0;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] < 128) continue;
      const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
      const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
      seen++;
      if (min > 205) light++; else if (max < 90) dark++;
      if (d < 60 || d / max < .35) continue;
      const hue = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
      const bin = bins[Math.floor(hue * 4) % 24];
      bin[0]++; bin[1] += r; bin[2] += g; bin[3] += b;
    }
    const top = bins.reduce((a, b) => b[0] > a[0] ? b : a);
    const hex = v => Math.round(v).toString(16).padStart(2, '0');
    const color = top[0] > seen * .04 ? '#' + top.slice(1).map(v => hex(v / top[0])).join('') : dark > seen * .3 ? this.INK : null;
    // Знак почти сплошь закрашен: это картинка с фоном, силуэтом её не показать
    return { light: light > seen * .08 && light > dark, color, picture: seen > c.width * c.height * .62, ratio: c.width / c.height };
  },
};
