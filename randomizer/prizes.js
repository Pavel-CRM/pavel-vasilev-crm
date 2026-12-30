'use strict';

// Призы: названия, количество, главный приз и его место в порядке розыгрыша
const Prizes = (() => {
  const STORE = 'randomizer-prizes';
  const on = document.getElementById('prizesOn'), box = document.getElementById('prizeList');
  const order = document.getElementById('prizeOrder');
  let changed = () => {};

  function row({ name = '', count = 1, main = false } = {}) {
    const li = document.createElement('li');
    li.className = 'prize';
    li.innerHTML = `
      <input class="prize-name" type="text" maxlength="80" autocomplete="off">
      <div class="stepper">
        <button type="button" data-step="-1">−</button>
        <input type="number" min="1" max="500" step="1">
        <button type="button" data-step="1">+</button>
      </div>
      <button type="button" class="prize-main"></button>
      <button type="button" class="prize-drop">×</button>`;
    li.querySelector('.prize-name').value = name;
    li.querySelector('[type=number]').value = count;
    li.querySelector('.prize-main').setAttribute('aria-pressed', main);
    for (const b of li.querySelectorAll('[data-step]')) {
      hold(b, () => {
        const input = li.querySelector('[type=number]');
        input.value = Math.min(Rand.MAX_COUNT, Math.max(1, (input.valueAsNumber || 0) + Number(b.dataset.step)));
        update();
      });
    }
    return li;
  }

  // Призы в том порядке, в каком записаны. Без названия — «Приз 1», «Главный приз»
  function read() {
    let n = 0;
    return [...box.children].map(li => {
      const main = li.querySelector('.prize-main').getAttribute('aria-pressed') === 'true';
      const typed = li.querySelector('.prize-name').value.trim();
      const plain = main ? I18n.t.mainPrize : I18n.t.prizeN(++n);
      return { li, typed, plain, main, name: typed || plain, count: li.querySelector('[type=number]').valueAsNumber };
    });
  }

  // Призы в порядке розыгрыша
  function queue() {
    const all = read(), main = all.filter(p => p.main), rest = all.filter(p => !p.main);
    return first() ? [...main, ...rest] : [...rest, ...main];
  }
  const first = () => order.querySelector('input:checked').value === 'first';

  function update() {
    const all = read(), t = I18n.t;
    for (const p of all) {
      const q = s => p.li.querySelector(s);
      q('.prize-name').placeholder = p.plain;
      q('.prize-name').setAttribute('aria-label', t.prizeName);
      q('[type=number]').setAttribute('aria-label', t.howMany(p.name));
      q('[data-step="-1"]').setAttribute('aria-label', t.lessOf(p.name));
      q('[data-step="1"]').setAttribute('aria-label', t.moreOf(p.name));
      q('.prize-main').textContent = t.main;
      q('.prize-main').setAttribute('aria-label', p.main && !p.typed ? t.mainPrize : t.mainTitle(p.name));
      q('.prize-drop').setAttribute('aria-label', t.dropOf(p.name));
      q('.prize-drop').disabled = all.length === 1;
    }
    order.disabled = !all.some(p => p.main) || all.length < 2;
    try {
      localStorage.setItem(STORE, JSON.stringify({
        on: on.checked, first: first(), list: all.map(p => ({ name: p.typed, count: p.count || 1, main: p.main })),
      }));
    } catch { /* не запомнится */ }
    changed();
  }

  function restore() {
    let s = null;
    try { s = JSON.parse(localStorage.getItem(STORE)); } catch { /* повреждено: начнём заново */ }
    const list = Array.isArray(s?.list) && s.list.length ? s.list : [{ count: 10 }, { count: 3 }, { count: 1, main: true }];
    box.replaceChildren(...list.map(row));
    on.checked = !!s?.on;
    order.querySelector(`[value=${s?.first ? 'first' : 'last'}]`).checked = true;
    update();
  }

  box.addEventListener('click', e => {
    const li = e.target.closest('.prize');
    if (e.target.matches('.prize-main')) {
      const was = e.target.getAttribute('aria-pressed') === 'true';
      for (const b of box.querySelectorAll('.prize-main')) b.setAttribute('aria-pressed', b === e.target && !was);
      update();
    } else if (e.target.matches('.prize-drop')) {
      const next = li.nextElementSibling || li.previousElementSibling;
      li.remove();
      next?.querySelector('.prize-name').focus();
      update();
    }
  });
  // Enter в списке призов не должен случайно запускать розыгрыш
  box.addEventListener('keydown', e => {
    if (e.key !== 'Enter' || !e.target.matches('input')) return;
    e.preventDefault();
    const li = e.target.closest('.prize');
    (e.target.matches('.prize-name') ? li.querySelector('[type=number]') : li.nextElementSibling?.querySelector('.prize-name') || document.getElementById('prizeAdd')).focus();
  });
  document.getElementById('prizeAdd').addEventListener('click', () => {
    // Новый приз встаёт перед главным, если тот записан последним
    const tail = box.lastElementChild, li = row();
    if (tail?.querySelector('.prize-main').getAttribute('aria-pressed') === 'true') tail.before(li); else box.append(li);
    update();
    li.querySelector('.prize-name').focus();
  });

  return {
    restore, update, read, queue,
    get on() { return on.checked; },
    onchange(fn) { changed = fn; },
  };
})();
