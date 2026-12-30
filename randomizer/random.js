'use strict';

// Честная случайность: криптографический генератор без смещения к отдельным числам.
const Rand = {
  LIMIT: 999999999,
  MAX_RANGE: 1000000,
  MAX_COUNT: 500,

  // Целое от 0 до n-1, n <= 2^32
  below(n) {
    const edge = 2 ** 32 - (2 ** 32 % n);
    const buf = new Uint32Array(1);
    do crypto.getRandomValues(buf); while (buf[0] >= edge);
    return buf[0] % n;
  },

  // Номера билетов в случайном порядке. Перемешивание Фишера — Йетса,
  // которое хранит только переставленные места
  *shuffle(size) {
    const moved = new Map();
    for (let i = 0; i < size; i++) {
      const j = i + this.below(size - i);
      yield moved.has(j) ? moved.get(j) : j;
      moved.set(j, moved.has(i) ? moved.get(i) : i);
    }
  },

  // pool: { size, at(i), client(i) }
  // rule: 'any' — число возвращается в барабан, 'ticket' — каждый билет играет один раз,
  // 'client' — после победы клиента остальные его билеты не участвуют
  draw(pool, count, rule) {
    if (rule === 'any') return Array.from({ length: count }, () => pool.at(this.below(pool.size)));
    const out = [], won = new Set();
    for (const i of this.shuffle(pool.size)) {
      if (rule === 'client') {
        if (won.has(pool.client(i))) continue;
        won.add(pool.client(i));
      }
      out.push(pool.at(i));
      if (out.length === count) break;
    }
    return out;
  },

  range(from, to) {
    return { size: to - from + 1, at: i => from + i };
  },

  // Любой список: числа, телефоны, почты, имена.
  // Каждая строка — билет, одинаковые строки — билеты одного клиента.
  // text — есть нечисловые строки, clients — сколько разных клиентов, ranges — были диапазоны вида 100-120
  parseList(source) {
    const range = /^(-?\d+)(?:\s+[-–—]\s+|[-–—])(-?\d+)$/;
    const number = s => /^-?\d+$/.test(s) || range.test(s);
    const contact = s => number(s) || s.includes('@') || (/\d/.test(s) && /^[\d\s()+*•xXхХ._–-]+$/.test(s));

    const lines = source.replace(/−/g, '-').split(/\r?\n/)
      .map(l => l.replace(/\t+/g, ' · ').replace(/^[\s,;]+|[\s,;]+$/g, '')).filter(Boolean);
    let items = [];
    for (const line of lines) {
      const parts = line.split(/[,;]/).map(s => s.trim()).filter(Boolean);
      // Запятая внутри обычной строки («Иванов, Пётр») участника не делит
      if (parts.length > 1 && (lines.length === 1 || parts.every(contact))) { for (const p of parts) items.push(p); }
      else items.push(line);
    }
    // Одна строка без запятых: «7 15 42» или почты через пробел
    if (items.length === 1 && !range.test(items[0])) {
      const words = items[0].split(/\s+/);
      if (words.every(number) || words.every(w => w.includes('@'))) items = words;
    }

    let ranges = false;
    const text = !items.every(number);
    if (!text) {
      const all = [];
      for (const item of items) {
        const m = range.exec(item);
        const a = m && Number(m[1]), b = m && Number(m[2]);
        if (m && a < b && b - a < this.MAX_RANGE && Number.isSafeInteger(a) && Number.isSafeInteger(b)) {
          ranges = true;
          for (let n = a; n <= b; n++) all.push(String(n));
        } else all.push(item);
      }
      items = all;
    }
    const keys = items.map(this.clientKey);
    return { size: items.length, at: i => items[i], client: i => keys[i], clients: new Set(keys).size, text, ranges };
  },

  // Один и тот же клиент бывает записан по-разному: Anna@mail.ru и anna@mail.ru, +7 903… и 8(903)…, +40 722… и 0722…
  clientKey(s) {
    // ş и ţ с седилью — те же румынские ș и ț из старых кодировок
    const key = s.normalize('NFC').toLowerCase().replace(/ş/g, 'ș').replace(/ţ/g, 'ț').replace(/\s+/g, ' ');
    if (!/^[\d\s()+*•xх._–-]+$/.test(key)) return key;
    const phone = key.replace(/[•xх]/g, '*').replace(/[^\d*]/g, '');
    if (phone.length < 10 || phone.length > 15) return key;
    if (phone.length === 10 && phone.startsWith('07')) return '4' + phone;
    return phone.length === 11 || phone.includes('*') ? phone.replace(/^8(?=9)/, '7') : phone;
  },

  // Числа по величине, остальное по алфавиту
  compare(a, b) {
    return (Number(a) - Number(b)) || Rand.collator.compare(a, b);
  },
  collator: new Intl.Collator('ru', { numeric: true }),

  // Где длинную строку лучше перенести: почту перед @, имя по пробелу ближе к середине
  halves(s) {
    if (s.includes('@')) return s.split(/(?=@)/);
    if (s.length < 13 || !/\p{L}/u.test(s)) return [s];
    let cut = -1;
    for (let i = s.indexOf(' '); i > 0; i = s.indexOf(' ', i + 1)) {
      if (cut < 0 || Math.abs(i - s.length / 2) < Math.abs(cut - s.length / 2)) cut = i;
    }
    return cut < 0 ? [s] : [s.slice(0, cut + 1), s.slice(cut + 1)];
  },

  // Короткая подпись для шара
  short(value) {
    const s = String(value).split(' · ')[0];
    if (s.length <= 6) return s.replace(/^-(?=\d+$)/, '−');
    if (s.includes('@')) return s.slice(0, 2);
    const tail = /\d{1,4}$/.exec(s);
    return tail ? tail[0] : s.split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase();
  },
};
