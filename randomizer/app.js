'use strict';

const $ = id => document.getElementById(id);
const ui = Object.fromEntries(
  ['home', 'ticket', 'rangeBox', 'listBox', 'from', 'to', 'list', 'count', 'less', 'more', 'repeats', 'repeatsRow', 'multi', 'multiRow', 'sort', 'note', 'pick', 'file', 'fileNote',
    'color', 'results', 'resultsTitle', 'numbers', 'actions', 'meta', 'time', 'logoPick', 'logoDrop', 'logoNote', 'logoFile', 'next', 'skip', 'total', 'prizes', 'again', 'copy', 'back', 'announce'].map(id => [id, $(id)]));
const STORE = 'randomizer-settings';
const wait = ms => new Promise(r => setTimeout(r, ms));
const fmt = n => n.toLocaleString('ru-RU');
const show = n => String(n).replace(/^-(?=\d+$)/, '−');
const plural = (n, one, few, many) => {
  const a = n % 10, b = n % 100;
  return a === 1 && b !== 11 ? one : a >= 2 && a <= 4 && (b < 12 || b > 14) ? few : many;
};

let running = false;
let last = [];
let rounds = [], stage = 0;        // призы по порядку розыгрыша; без призов — один выход
let sorted = false, summary = '';
let lastText = false;             // в последнем розыгрыше были не только числа

// Билетов больше, чем клиентов, когда кто-то записан в списке несколько раз
const people = (pool, forms) => pool.clients < pool.size
  ? `${fmt(pool.size)} ${plural(pool.size, ...forms[2])}, клиентов: ${fmt(pool.clients)}`
  : fmt(pool.size) + ' ' + plural(pool.size, ...forms[pool.text ? 1 : 0]);
const WHO = [['число', 'числа', 'чисел'], ['участник', 'участника', 'участников'], ['билет', 'билета', 'билетов']];
const OF = [['числа', 'чисел', 'чисел'], ['участника', 'участников', 'участников'], ['билета', 'билетов', 'билетов']];

/* ---------- Настройки ---------- */

const mode = () => ui.ticket.elements.mode.value;

function readPool() {
  if (mode() === 'list') {
    const pool = Rand.parseList(ui.list.value);
    return pool.size ? { pool } : { error: 'Вставьте список участников или загрузите файл' };
  }
  const from = ui.from.valueAsNumber, to = ui.to.valueAsNumber;
  if (!Number.isInteger(from) || !Number.isInteger(to)) return { error: 'Укажите целые числа в полях «От» и «До»' };
  if (Math.max(Math.abs(from), Math.abs(to)) > Rand.LIMIT) return { error: 'Числа могут быть не длиннее 9 цифр' };
  if (from > to) return { error: '«От» должно быть не больше, чем «До»' };
  return { pool: Rand.range(from, to) };
}

function readSettings() {
  const { pool, error } = readPool();
  if (error) return { error };
  const prizes = Prizes.on ? Prizes.queue() : null;
  if (prizes?.some(p => !Number.isInteger(p.count) || p.count < 1)) return { pool, prizes, error: 'Укажите, сколько разыграть каждого приза' };
  const count = prizes ? prizes.reduce((sum, p) => sum + p.count, 0) : ui.count.valueAsNumber, list = mode() === 'list';
  const rule = list ? (ui.multi.checked ? 'ticket' : 'client') : ui.repeats.checked ? 'any' : 'ticket';
  if (!Number.isInteger(count) || count < 1) return { pool, error: 'Выбрать нужно хотя бы одного победителя' };
  if (count > Rand.MAX_COUNT) return { pool, count, prizes, error: `За один раз можно выбрать до ${Rand.MAX_COUNT}` };
  if (rule === 'client' && count > pool.clients && pool.clients < pool.size) {
    return { pool, count, prizes, error: `Клиентов только ${fmt(pool.clients)}. ${prizes ? 'Уменьшите число призов' : 'Выберите меньше'} или разрешите выигрывать несколько раз` };
  }
  if (rule !== 'any' && count > pool.size) {
    return { pool, count, prizes, error: `В розыгрыше только ${people(pool, WHO)}. ${prizes ? 'Уменьшите число призов' : 'Выберите меньше'}${list ? '' : ' или включите повторы'}` };
  }
  return { pool, count, prizes, rule, sort: ui.sort.checked };
}

function refresh() {
  ui.rangeBox.hidden = mode() !== 'range';
  ui.listBox.hidden = ui.multiRow.hidden = mode() !== 'list';
  ui.repeatsRow.hidden = mode() === 'list';
  for (const input of [ui.from, ui.to]) {
    input.style.fontSize = Math.min(48, 215 / Math.max(1, input.value.length)) + 'px';
  }
  const s = readSettings();
  ui.prizes.hidden = ui.total.hidden = !Prizes.on;
  ui.count.parentElement.hidden = Prizes.on;
  ui.ticket.classList.toggle('with-prizes', Prizes.on);
  document.querySelector('.amount label span').textContent = Prizes.on ? 'Всего призов' : 'Сколько выбрать';
  ui.total.textContent = s.count ? fmt(s.count) : '—';
  ui.note.classList.toggle('bad', !!s.error);
  ui.note.textContent = s.error ||
    `В розыгрыше ${people(s.pool, WHO)}` +
    (s.pool.ranges ? ' с учётом диапазонов' : '');
  return s;
}

function save() {
  try {
    localStorage.setItem(STORE, JSON.stringify({
      mode: mode(), from: ui.from.value, to: ui.to.value, list: ui.list.value,
      count: ui.count.value, repeats: ui.repeats.checked, multi: ui.multi.checked, sort: ui.sort.checked,
    }));
  } catch { /* приватный режим: просто не запоминаем */ }
}

function restore() {
  try {
    const s = JSON.parse(localStorage.getItem(STORE));
    if (!s) return;
    ui.ticket.elements.mode.value = s.mode;
    for (const k of ['from', 'to', 'list', 'count']) ui[k].value = s[k];
    for (const k of ['repeats', 'multi', 'sort']) ui[k].checked = !!s[k];
  } catch { /* повреждённые настройки: остаются значения по умолчанию */ }
}

function nudge(delta) {
  const n = ui.count.valueAsNumber || 0;
  ui.count.value = Math.min(Rand.MAX_COUNT, Math.max(1, n + delta));
  refresh(); save();
}

/* ---------- Карты победителей ---------- */

const pen = document.createElement('canvas').getContext('2d');
let dealt = [];                   // [{ el, value }]

// Форма карт и размер текста, при которых победители видны крупнее всего
function measure(texts, W, H) {
  pen.font = '600 100px Commissioner';
  const em = list => Math.max(...list.map(t => pen.measureText(t).width)) / 100;
  const one = em(texts), two = em(texts.flatMap(t => Rand.halves(t).map(s => s.trim())));
  const long = Math.max(...texts.map(t => t.length));
  const shapes = long <= 3 ? [.72] : long <= 6 ? [.72, 1.4] : [1.4, 2.2, 3.4, 5];
  const size = (w, h) => Math.max(...[[one, 1], [two, 2]].map(([e, lines]) => Math.min(w * .84 / e, h * .56 / lines / (lines > 1 ? .92 : 1))));
  let best = { size: 0 };
  for (const shape of shapes) {
    for (let cols = 1; cols <= texts.length; cols++) {
      const gap = Math.max(8, Math.min(28, W / cols * .07));
      const rows = Math.ceil(texts.length / cols);
      const w = Math.min((W - gap * (cols - 1)) / cols, (H - gap * (rows - 1)) / rows * shape);
      if (w < 24) continue;
      const s = size(w, w / shape);
      // Больше колонок — только ради заметного выигрыша, иначе последний ряд остаётся почти пустым
      if (s > best.size * 1.05) best = { size: s, w, h: w / shape, cols, gap, scroll: false };
    }
  }
  // Слишком мелко: пусть лучше список прокручивается
  if (best.size < 15) {
    const w = Math.min(W, Math.max(56, one * 17 / .84)), gap = 8;
    best = { size: Math.min(17, w * .84 / one), w, h: 44, cols: Math.max(1, Math.floor((W + gap) / (w + gap))), gap, scroll: true };
    if (best.size < 13) { best.size = Math.min(17, w * .84 / two); best.h = 62; }
  }
  best.lines = one * best.size > best.w * .9 ? 2 : 1;
  return best;
}

function build() {
  const box = ui.numbers, texts = last.map(show);
  const m = measure(texts, box.clientWidth - 8, box.clientHeight - 24);
  for (const [k, v] of [['--w', m.w], ['--h', m.h], ['--gap', m.gap], ['--size', m.size]]) box.style.setProperty(k, v + 'px');
  const cols = Math.min(m.cols, texts.length), rest = texts.length % cols;
  box.style.setProperty('--cols', cols * 2);
  // Неполный последний ряд встаёт по центру
  box.style.setProperty('--last', rest && !m.scroll ? cols - rest + 1 : 'auto');
  box.classList.toggle('scroll', m.scroll);
  dealt = texts.map((text, i) => {
    const el = document.createElement('div'), front = document.createElement('div');
    el.className = 'num';
    front.className = 'front';
    const span = document.createElement('span');
    (m.lines > 1 ? Rand.halves(text) : [text]).forEach((part, k) => {
      if (k) span.append(document.createElement('br'));
      span.append(part.trim());
    });
    front.append(span);
    el.append(front);
    return { el, value: last[i], lead: rest > 0 && i === texts.length - rest };
  });
  dealt.forEach(d => d.el.classList.toggle('lead', !!d.lead));
  box.replaceChildren(...dealt.map(d => d.el));
  return m;
}

// Карта выходит из веера, поднимается и переворачивается лицом
async function deal(card, m, flight) {
  const { el } = card;
  if (CALM) { el.classList.add('on'); return; }
  if (!flight) {
    el.classList.add('on');
    await el.animate([{ opacity: 0, transform: 'translateY(26px) rotate(-3deg)' }, { opacity: 1, transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.16, 1, .3, 1)' }).finished;
    return;
  }
  const back = document.createElement('div'), from = Fan.take();
  back.className = from.look + (m.w > m.h * 1.1 ? ' wide' : '');
  back.style.setProperty('--tone', from.tone);
  el.append(back);
  const to = el.getBoundingClientRect();
  const wide = m.w > m.h * 1.1;
  // В полёте карта меняет пропорции: из веера выходит обычной, ложится нужной формы
  const k = wide ? `${from.h / m.w}, ${from.h * .69 / m.h}` : `${from.h * .69 / m.w}, ${from.h / m.h}`;
  const turn = from.r - (wide ? 90 : 0);
  const dx = from.x - to.left - to.width / 2, dy = from.y - to.top - to.height / 2;
  const a = from.r * Math.PI / 180, up = from.h * .62;
  const at = (x, y, z, flip, s) => `translate(${x}px, ${y}px) rotateZ(${z}deg) rotateY(${flip}deg) scale(${s})`;
  el.classList.add('on', 'fly');
  await el.animate([
    { transform: at(dx, dy, turn, 180, k), easing: 'cubic-bezier(.3, 0, .3, 1)' },
    { transform: at(dx + Math.sin(a) * up, dy - Math.cos(a) * up, turn, 180, k), offset: .34, easing: 'cubic-bezier(.5, 0, .15, 1)' },
    { transform: at(0, 0, 0, 0, 1) },
  ], { duration: 1350 }).finished;
  el.classList.remove('fly');
  back.remove();
}

// Карты плавно меняются местами и встают по порядку
async function arrange() {
  const cells = dealt.map(d => d.el);
  const order = cells.map((el, i) => ({ el, n: last[i] })).sort((a, b) => Rand.compare(a.n, b.n));
  last = order.map(o => o.n);
  const before = cells.map(el => el.getBoundingClientRect());
  const lead = cells.findIndex(el => el.classList.contains('lead'));
  order.forEach((o, i) => o.el.classList.toggle('lead', i === lead));
  ui.numbers.append(...order.map(o => o.el));
  if (CALM) return;
  await Promise.all(cells.map((el, i) => {
    const r = el.getBoundingClientRect();
    return el.animate([{ transform: `translate(${before[i].left - r.left}px, ${before[i].top - r.top}px)` }, { transform: 'none' }],
      { duration: 850, easing: 'cubic-bezier(.65, 0, .2, 1)' }).finished;
  }));
}

/* ---------- Розыгрыш ---------- */

// Время по часам устройства, с часовым поясом
function stamp(date) {
  const day = date.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });
  const zone = new Intl.DateTimeFormat('ru-RU', { timeZoneName: 'shortOffset' }).formatToParts(date)
    .find(p => p.type === 'timeZoneName').value;
  return `${day} в ${date.toLocaleTimeString('ru-RU')} (${zone})`;
}

const RULES = {
  any: 'Числа могли повторяться', range: 'Без повторов',
  ticket: 'Клиент мог выиграть несколько раз', client: 'Один выигрыш на клиента',
};

async function run() {
  if (running) return;
  const s = refresh();
  if (s.error) {
    ui.ticket.classList.remove('shake');
    void ui.ticket.offsetWidth;
    ui.ticket.classList.add('shake');
    return;
  }
  save();
  // Все победители выбираются сразу, одним розыгрышем, и раздаются призам по очереди
  const winners = Rand.draw(s.pool, s.count, s.rule);
  let at = 0;
  rounds = (s.prizes || [{ name: '', count: s.count }]).map(({ name, main, typed, count }) =>
    ({ name, main, title: main && typed ? `Главный приз: ${name}` : name, values: winners.slice(at, at += count) }));
  sorted = s.sort;
  stage = 0;
  const now = new Date();
  ui.time.dateTime = now.toISOString();
  ui.time.textContent = stamp(now);
  lastText = !!s.pool.text;
  summary = `Из ${people(s.pool, OF)}` + (s.count === 1 ? '' : '. ' + RULES[mode() === 'range' && s.rule === 'ticket' ? 'range' : s.rule]);

  ui.home.inert = true;
  document.body.classList.add('busy');
  ui.results.hidden = false;
  await play();
}

const WINNERS = ['победитель', 'победителя', 'победителей'];

// Кнопки: между призами — «дальше», в конце — «ещё раз», «скопировать», «к настройкам»
function buttons(more) {
  ui.next.hidden = !more;
  ui.skip.hidden = !more || stage === rounds.length - 1;
  ui.again.hidden = ui.copy.hidden = ui.back.hidden = !!more;
  if (more) ui.next.textContent = stage === rounds.length - 1 ? 'Все победители' : rounds[stage + 1].main ? 'Разыграть главный приз' : 'Следующий приз';
}

// Один выход карт: весь розыгрыш или очередной приз
async function play() {
  running = true;
  const round = rounds[stage], many = rounds.length > 1;
  last = round.values;
  const one = last.length === 1;
  ui.actions.classList.remove('on');
  ui.announce.textContent = '';
  ui.numbers.classList.remove('totals');
  ui.resultsTitle.textContent = round.title || (one ? 'Выбираем победителя' : 'Выбираем победителей');
  ui.meta.textContent = many ? `Приз ${stage + 1} из ${rounds.length}, ${fmt(last.length)} ${plural(last.length, ...WINNERS)}` : summary;
  buttons(many);
  ui.numbers.replaceChildren();
  await Promise.all([Fan.shuffle(stage > 0), document.fonts.load('600 40px Commissioner', last.map(show).join('').slice(0, 400))]);

  const m = build();
  ui.numbers.scrollTop = 0;
  const flight = dealt.length <= 12 && !m.scroll;
  const pause = CALM ? 0 : flight ? Math.min(950, 6000 / dealt.length) : 3600 / dealt.length;
  const start = performance.now();
  const jobs = [];
  for (let i = 0; i < dealt.length; i++) {
    // Отсчёт от начала, чтобы короткие паузы не накапливали задержку
    const late = start + i * pause - performance.now();
    if (late > 4) await wait(late);
    jobs.push(deal(dealt[i], m, flight));
  }
  await Promise.all(jobs);
  Fan.hide();
  if (!round.title) ui.resultsTitle.textContent = lastText ? (one ? 'Победитель' : 'Победители') : one ? 'Победивший номер' : 'Победившие номера';

  if (sorted && last.some((n, i) => i && Rand.compare(n, last[i - 1]) < 0)) {
    await wait(CALM ? 0 : 500);
    await arrange();
    round.values = last;
  }

  ui.actions.classList.add('on');
  ui.announce.textContent = `${ui.resultsTitle.textContent}: ${last.join(', ')}. Розыгрыш проведён ${ui.time.textContent}`;
  (many ? ui.next : ui.again).focus({ preventScroll: true, focusVisible: false });
  running = false;
}

// Итог по всем призам, главный — первым
const ranked = () => [...rounds].sort((a, b) => !!b.main - !!a.main);

function totals() {
  if (running) return;
  if (sorted) for (const r of rounds) r.values = [...r.values].sort(Rand.compare.bind(Rand));
  dealt = [];
  Fan.hide();
  ui.resultsTitle.textContent = 'Все победители';
  ui.meta.textContent = summary;
  ui.numbers.classList.remove('scroll');
  ui.numbers.classList.add('totals');
  ui.numbers.replaceChildren(...ranked().map(r => {
    const group = document.createElement('section'), head = document.createElement('h3'), list = document.createElement('ul');
    group.classList.toggle('main', !!r.main);
    head.textContent = r.title;
    if (r.values.length > 1) {
      const n = document.createElement('span');
      n.textContent = `, ${fmt(r.values.length)} ${plural(r.values.length, ...WINNERS)}`;
      head.append(n);
    }
    list.append(...r.values.map(v => { const li = document.createElement('li'); li.textContent = show(v); return li; }));
    group.append(head, list);
    return group;
  }));
  ui.numbers.scrollTop = 0;
  buttons(false);
  ui.announce.textContent = 'Все победители по призам';
  ui.again.focus({ preventScroll: true, focusVisible: false });
}

function next() {
  if (running) return;
  if (stage === rounds.length - 1) return totals();
  stage++;
  play();
}

function close() {
  // Пока разыграны не все призы, случайно выйти нельзя
  if (running || !ui.next.hidden) return;
  Fan.home();
  ui.results.hidden = true;
  ui.home.inert = false;
  document.body.classList.remove('busy');
  ui.ticket.querySelector('.go').focus({ preventScroll: true, focusVisible: false });
}

async function copy() {
  const text = rounds[0].title
    ? ranked().map(r => `${r.title}\n${r.values.join('\n')}`).join('\n\n')
    : last.join(lastText ? '\n' : ', ');
  let ok = true;
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const area = document.createElement('textarea');
    area.value = text;
    ui.results.append(area);
    area.select();
    ok = document.execCommand('copy');
    area.remove();
  }
  ui.copy.textContent = ok ? 'Скопировано' : 'Не удалось';
  setTimeout(() => { ui.copy.textContent = 'Скопировать'; }, 1600);
}

ui.ticket.addEventListener('submit', e => { e.preventDefault(); run(); });
ui.ticket.addEventListener('input', () => { Prizes.update(); save(); });

async function load(file) {
  if (!file || running) return;
  let message, ok = true;
  try {
    const { text, header, columns } = await Files.read(file);
    ui.list.value = text;
    ui.ticket.elements.mode.value = 'list';
    message = file.name + (columns > 1 ? '. Несколько колонок: клиент — вся строка целиком' : header ? `. Заголовок «${header}» убран` : '');
  } catch {
    ok = false;
    message = 'Не получилось прочитать. Подойдут TXT, CSV и XLSX';
  }
  refresh(); save();
  ui.fileNote.textContent = message;
  ui.fileNote.title = message;
  ui.fileNote.classList.toggle('bad', !ok);
}
ui.pick.addEventListener('click', () => ui.file.click());
ui.file.addEventListener('change', e => { e.stopPropagation(); load(ui.file.files[0]); ui.file.value = ''; });
ui.list.addEventListener('input', () => { ui.fileNote.textContent = ''; });

/* ---------- Логотип ---------- */

async function setLogo(logo, recolor) {
  for (const img of document.querySelectorAll('.logo')) {
    img.hidden = !logo;
    if (logo) img.src = logo.src; else img.removeAttribute('src');
  }
  document.body.classList.toggle('branded', !!logo);
  ui.logoPick.textContent = logo ? 'Заменить' : 'Добавить логотип';
  ui.logoDrop.hidden = !logo;
  document.documentElement.style.setProperty('--logo', logo ? `url("${logo.src}")` : 'none');
  if (!logo) return;
  const { light, color, picture, ratio } = await Brand.read(logo.src);
  // Размер знака в долях места на рубашке, чтобы он не искажался вместе с картой
  const room = .52 / (.14 * .69);
  document.documentElement.style.setProperty('--fit', `${Math.min(1, ratio / room) * 100}% ${Math.min(1, room / ratio) * 100}%`);
  document.body.classList.toggle('light-logo', light);
  document.body.classList.toggle('picture-logo', picture);
  if (recolor && color) Brand.set(color);
}
ui.color.addEventListener('input', () => Brand.set(ui.color.value));

async function loadLogo(file) {
  if (!file || running) return;
  try {
    const logo = await Logo.read(file);
    await setLogo(logo, true);
    ui.logoNote.textContent = Logo.save(logo) ? '' : 'После обновления страницы логотип придётся загрузить снова';
  } catch {
    ui.logoNote.textContent = 'Не получилось открыть. Подойдут PNG, SVG, WebP и JPG';
  }
}
ui.logoPick.addEventListener('click', () => ui.logoFile.click());
ui.logoFile.addEventListener('change', () => { loadLogo(ui.logoFile.files[0]); ui.logoFile.value = ''; });
ui.logoDrop.addEventListener('click', () => {
  setLogo(null); Logo.save(null);
  ui.logoNote.textContent = '';
  ui.logoPick.focus();
});

// Файл можно бросить в любое место страницы: картинка станет логотипом, остальное — списком
const hasFile = e => e.dataTransfer?.types.includes('Files');
addEventListener('dragover', e => { if (hasFile(e)) { e.preventDefault(); ui.ticket.classList.add('drop'); } });
addEventListener('dragleave', e => { if (!e.relatedTarget) ui.ticket.classList.remove('drop'); });
addEventListener('drop', e => {
  ui.ticket.classList.remove('drop');
  if (!hasFile(e)) return;
  e.preventDefault();
  const file = e.dataTransfer.files[0];
  if (ui.results.hidden) (file?.type.startsWith('image/') ? loadLogo : load)(file);
});

hold(ui.less, () => nudge(-1));
hold(ui.more, () => nudge(1));
$('backs').addEventListener('change', e => Fan.dress(e.target.value));
ui.again.addEventListener('click', run);
ui.next.addEventListener('click', next);
ui.skip.addEventListener('click', totals);
ui.back.addEventListener('click', close);
ui.copy.addEventListener('click', copy);
addEventListener('keydown', e => { if (e.key === 'Escape' && !ui.results.hidden) close(); });
addEventListener('resize', () => {
  if (!ui.results.hidden && !running && dealt.length) { build(); dealt.forEach(d => d.el.classList.add('on')); }
});
restore();
Prizes.onchange(refresh);
Prizes.restore();
Brand.restore();
setLogo(Logo.restore()).catch(() => setLogo(null));

let prev = performance.now();
(function frame() {
  const now = performance.now();
  Fan.step(Math.min(.033, Math.max(0, (now - prev) / 1000)));
  prev = now;
  requestAnimationFrame(frame);
})();
