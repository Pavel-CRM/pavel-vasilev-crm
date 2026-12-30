'use strict';

// Тексты на трёх языках. Язык: из ссылки (?lang=ro), прошлый выбор или язык браузера
const I18n = (() => {
  const STORE = 'randomizer-lang';

  // Форма слова после числа: { one, few, many, other }
  const counter = (locale, rules = new Intl.PluralRules(locale)) => (n, forms) =>
    `${n.toLocaleString(locale)} ${forms[rules.select(n)] ?? forms.other}`;
  const ruN = counter('ru-RU'), enN = counter('en-GB'), roN = counter('ro-RO');

  const RU = {
    in: {
      number: { one: 'число', few: 'числа', other: 'чисел' },
      person: { one: 'участник', few: 'участника', other: 'участников' },
      ticket: { one: 'билет', few: 'билета', other: 'билетов' },
    },
    of: {
      number: { one: 'числа', other: 'чисел' },
      person: { one: 'участника', other: 'участников' },
      ticket: { one: 'билета', other: 'билетов' },
    },
  };
  const ruPool = (p, forms) => ruN(p.size, forms[p.kind]) + (p.clients ? `, клиентов: ${p.clients.toLocaleString('ru-RU')}` : '');

  const EN = {
    number: { one: 'number', other: 'numbers' },
    person: { one: 'entrant', other: 'entrants' },
    ticket: { one: 'ticket', other: 'tickets' },
    customer: { one: 'customer', other: 'customers' },
  };
  const enPool = p => enN(p.size, EN[p.kind]) + (p.clients ? ` from ${enN(p.clients, EN.customer)}` : '');

  const RO = {
    number: { one: 'număr', few: 'numere', other: 'de numere' },
    person: { one: 'participant', few: 'participanți', other: 'de participanți' },
    ticket: { one: 'bilet', few: 'bilete', other: 'de bilete' },
    customer: { one: 'client', few: 'clienți', other: 'de clienți' },
  };
  const roPool = p => roN(p.size, RO[p.kind]) + (p.clients ? ` de la ${roN(p.clients, RO.customer)}` : '');

  // p — { size, kind: number | person | ticket, clients: число или 0 }
  const texts = {
    ru: {
      locale: 'ru-RU', encoding: 'windows-1251',
      title: 'Кому повезёт? Розыгрыш чисел',
      description: 'Рандомайзер для розыгрышей: веер карт и крупные победившие номера.',
      language: 'Язык', logo: 'Логотип', addLogo: 'Добавить логотип', replaceLogo: 'Заменить', removeLogo: 'Убрать',
      logoLost: 'После обновления страницы логотип придётся загрузить снова',
      logoBad: 'Не получилось открыть. Подойдут PNG, SVG, WebP и JPG',
      how: 'Как выбираются победители', look: 'Оформление карт', lookShort: 'Карты',
      pattern: 'Рисунок', backTicket: 'Билет', backRibbon: 'Подарок', backTone: 'Палитра', backRipple: 'Волны', backShape: 'Фигуры', color: 'Цвет',
      heading: 'Кому повезёт?',
      source: 'Откуда брать числа', range: 'Диапазон', list: 'Свой список', from: 'От', to: 'До',
      listLabel: 'Одна строка — один билет клиента', listExample: '7(903)8****394\nma***@mail.ru', upload: 'Загрузить файл',
      count: 'Сколько выбрать', total: 'Всего призов', less: 'Меньше', more: 'Больше',
      prizesOn: 'Разные призы', repeats: 'Разрешить повторы', multi: 'Клиент может выиграть несколько раз', sort: 'Расставить по порядку',
      prizes: 'Призы', addPrize: 'Добавить приз', mainWhen: 'Главный приз разыграть', atStart: 'В начале', atEnd: 'В конце',
      main: 'Главный', mainPrize: 'Главный приз', prizeN: n => `Приз ${n}`, prizeName: 'Название приза',
      mainTitle: name => `Главный приз: ${name}`, howMany: name => `Сколько: ${name}`, lessOf: name => `Меньше: ${name}`, moreOf: name => `Больше: ${name}`, dropOf: name => `Убрать: ${name}`,
      go: 'Разыграть',
      about: '<b>Как выбираются победители.</b> Случайно, с помощью криптографического генератора случайных чисел, встроенного в браузер (crypto.getRandomValues). У каждого билета или числа в розыгрыше равный шанс. Настроек, которые дают кому-то преимущество, нет. Списки обрабатываются на вашем устройстве и никуда не отправляются.',
      legal: 'Сервис только определяет победителей: он не принимает ставки и платежи, не продаёт билеты и не выдаёт призы. Условия розыгрыша, вручение призов и связанные с ними налоги — ответственность организатора.',
      author: 'Павел Васильев',
      held: 'Розыгрыш проведён', skip: 'Сразу все итоги', again: 'Ещё раз', copy: 'Скопировать', copied: 'Скопировано', copyFailed: 'Не удалось', back: 'К настройкам',
      nextPrize: 'Следующий приз', nextMain: 'Разыграть главный приз', all: 'Все победители', allByPrize: 'Все победители по призам',
      choosing: one => one ? 'Выбираем победителя' : 'Выбираем победителей',
      won: (one, text) => text ? (one ? 'Победитель' : 'Победители') : one ? 'Победивший номер' : 'Победившие номера',
      winners: n => ruN(n, { one: 'победитель', few: 'победителя', other: 'победителей' }),
      round: (i, n, winners) => `Приз ${i} из ${n}, ${winners}`,
      pool: (p, ranges) => `В розыгрыше ${ruPool(p, RU.in)}${ranges ? ' с учётом диапазонов' : ''}`,
      outOf: p => `Из ${ruPool(p, RU.of)}`,
      ruleAny: 'Числа могли повторяться', ruleRange: 'Без повторов', ruleTicket: 'Клиент мог выиграть несколько раз', ruleClient: 'Один выигрыш на клиента',
      errList: 'Вставьте список участников или загрузите файл',
      errWhole: 'Укажите целые числа в полях «От» и «До»', errLong: 'Числа могут быть не длиннее 9 цифр', errOrder: '«От» должно быть не больше, чем «До»',
      errPrize: 'Укажите, сколько разыграть каждого приза', errNone: 'Выбрать нужно хотя бы одного победителя', errMax: n => `За один раз можно выбрать до ${n}`,
      errClients: (n, prizes) => `Клиентов только ${n.toLocaleString('ru-RU')}. ${prizes ? 'Уменьшите число призов' : 'Выберите меньше'} или разрешите выигрывать несколько раз`,
      errPool: (p, prizes, list) => `В розыгрыше только ${ruPool(p, RU.in)}. ${prizes ? 'Уменьшите число призов' : 'Выберите меньше'}${list ? '' : ' или включите повторы'}`,
      fileColumns: 'Несколько колонок: клиент — вся строка целиком', fileHeader: h => `Заголовок «${h}» убран`, fileBad: 'Не получилось прочитать. Подойдут TXT, CSV и XLSX',
      stamp: (day, time) => `${day} в ${time}`,
    },

    en: {
      locale: 'en-GB', encoding: 'windows-1252',
      title: 'Who will win? Random prize draw',
      description: 'A random picker for giveaways: a fan of cards and the winning numbers shown large.',
      language: 'Language', logo: 'Logo', addLogo: 'Add logo', replaceLogo: 'Replace', removeLogo: 'Remove',
      logoLost: 'You will need to upload the logo again after reloading the page',
      logoBad: 'Could not open the file. Use PNG, SVG, WebP or JPG',
      how: 'How winners are chosen', look: 'Card design', lookShort: 'Cards',
      pattern: 'Pattern', backTicket: 'Ticket', backRibbon: 'Gift', backTone: 'Palette', backRipple: 'Waves', backShape: 'Shapes', color: 'Colour',
      heading: 'Who will win?',
      source: 'What to draw from', range: 'Range', list: 'My list', from: 'From', to: 'To',
      listLabel: 'One line is one ticket', listExample: '+44 7700 ***123\nan***@gmail.com', upload: 'Upload file',
      count: 'Winners', total: 'Total prizes', less: 'Fewer', more: 'More',
      prizesOn: 'Different prizes', repeats: 'Allow repeats', multi: 'A customer can win more than once', sort: 'Sort the winners',
      prizes: 'Prizes', addPrize: 'Add prize', mainWhen: 'Draw the main prize', atStart: 'First', atEnd: 'Last',
      main: 'Main', mainPrize: 'Main prize', prizeN: n => `Prize ${n}`, prizeName: 'Prize name',
      mainTitle: name => `Main prize: ${name}`, howMany: name => `How many: ${name}`, lessOf: name => `Fewer: ${name}`, moreOf: name => `More: ${name}`, dropOf: name => `Remove: ${name}`,
      go: 'Start the draw',
      about: '<b>How winners are chosen.</b> At random, using the cryptographic random number generator built into your browser (crypto.getRandomValues). Every ticket or number in the draw has an equal chance. There are no settings that give anyone an advantage. Lists are processed on your device and are never sent anywhere.',
      legal: 'This service only picks the winners: it does not take bets or payments, sell tickets or hand out prizes. The rules of the draw, the delivery of prizes and any related taxes are the organiser’s responsibility.',
      author: 'Pavel Vasilev',
      held: 'Draw held on', skip: 'Show all results', again: 'Draw again', copy: 'Copy', copied: 'Copied', copyFailed: 'Could not copy', back: 'Settings',
      nextPrize: 'Next prize', nextMain: 'Draw the main prize', all: 'All winners', allByPrize: 'All winners by prize',
      choosing: one => one ? 'Choosing the winner' : 'Choosing the winners',
      won: (one, text) => text ? (one ? 'Winner' : 'Winners') : one ? 'Winning number' : 'Winning numbers',
      winners: n => enN(n, { one: 'winner', other: 'winners' }),
      round: (i, n, winners) => `Prize ${i} of ${n}, ${winners}`,
      pool: (p, ranges) => `${enPool(p)} in the draw${ranges ? ', ranges included' : ''}`,
      outOf: p => `Out of ${enPool(p)}`,
      ruleAny: 'Numbers could repeat', ruleRange: 'No repeats', ruleTicket: 'A customer could win more than once', ruleClient: 'One win per customer',
      errList: 'Paste a list of entrants or upload a file',
      errWhole: 'Enter whole numbers in “From” and “To”', errLong: 'Numbers can have up to 9 digits', errOrder: '“From” must not be greater than “To”',
      errPrize: 'Enter how many of each prize to draw', errNone: 'Choose at least one winner', errMax: n => `You can draw up to ${n} winners at a time`,
      errClients: (n, prizes) => `Only ${enN(n, EN.customer)} in the draw. ${prizes ? 'Reduce the number of prizes' : 'Choose fewer winners'} or allow more than one win`,
      errPool: (p, prizes, list) => `Only ${enPool(p)} in the draw. ${prizes ? 'Reduce the number of prizes' : 'Choose fewer winners'}${list ? '' : ' or allow repeats'}`,
      fileColumns: 'Several columns: each whole row is one customer', fileHeader: h => `Header “${h}” removed`, fileBad: 'Could not read the file. Use TXT, CSV or XLSX',
      stamp: (day, time) => `${day} at ${time}`,
    },

    ro: {
      locale: 'ro-RO', encoding: 'windows-1250',
      title: 'Cine va câștiga? Tragere la sorți',
      description: 'Trageri la sorți online: un evantai de cartonașe și numerele câștigătoare afișate mare.',
      language: 'Limba', logo: 'Logo', addLogo: 'Adaugă logo', replaceLogo: 'Schimbă', removeLogo: 'Elimină',
      logoLost: 'După reîncărcarea paginii va trebui să adaugi din nou logoul',
      logoBad: 'Fișierul nu a putut fi deschis. Folosește PNG, SVG, WebP sau JPG',
      how: 'Cum sunt aleși câștigătorii', look: 'Aspectul cartonașelor', lookShort: 'Aspect',
      pattern: 'Model', backTicket: 'Bilet', backRibbon: 'Cadou', backTone: 'Paletă', backRipple: 'Valuri', backShape: 'Forme', color: 'Culoare',
      heading: 'Cine va câștiga?',
      source: 'De unde se extrag numerele', range: 'Interval', list: 'Lista mea', from: 'De la', to: 'Până la',
      listLabel: 'Un rând = un bilet', listExample: '0722***394\nan***@gmail.com', upload: 'Încarcă fișierul',
      count: 'Câți câștigători', total: 'Total premii', less: 'Mai puțin', more: 'Mai mult',
      prizesOn: 'Premii diferite', repeats: 'Permite repetarea', multi: 'Un client poate câștiga de mai multe ori', sort: 'Afișează în ordine',
      prizes: 'Premii', addPrize: 'Adaugă un premiu', mainWhen: 'Premiul principal se extrage', atStart: 'Primul', atEnd: 'Ultimul',
      main: 'Principal', mainPrize: 'Premiul principal', prizeN: n => `Premiul ${n}`, prizeName: 'Numele premiului',
      mainTitle: name => `Premiul principal: ${name}`, howMany: name => `Câte: ${name}`, lessOf: name => `Mai puține: ${name}`, moreOf: name => `Mai multe: ${name}`, dropOf: name => `Elimină: ${name}`,
      go: 'Începe tragerea',
      about: '<b>Cum sunt aleși câștigătorii.</b> La întâmplare, cu generatorul criptografic de numere aleatorii integrat în browser (crypto.getRandomValues). Fiecare bilet sau număr are șanse egale. Nu există setări care să avantajeze pe cineva. Listele sunt prelucrate pe dispozitivul tău și nu sunt trimise nicăieri.',
      legal: 'Serviciul doar stabilește câștigătorii: nu acceptă pariuri sau plăți, nu vinde bilete și nu acordă premii. Regulile tragerii la sorți, acordarea premiilor și impozitele aferente sunt responsabilitatea organizatorului.',
      author: 'Pavel Vasilev',
      held: 'Tragerea a avut loc pe', skip: 'Arată toate rezultatele', again: 'Încă o dată', copy: 'Copiază', copied: 'Copiat', copyFailed: 'Nu s-a putut copia', back: 'Înapoi la setări',
      nextPrize: 'Următorul premiu', nextMain: 'Extrage premiul principal', all: 'Toți câștigătorii', allByPrize: 'Toți câștigătorii, pe premii',
      choosing: one => one ? 'Alegem câștigătorul' : 'Alegem câștigătorii',
      won: (one, text) => text ? (one ? 'Câștigător' : 'Câștigători') : one ? 'Numărul câștigător' : 'Numerele câștigătoare',
      winners: n => roN(n, { one: 'câștigător', few: 'câștigători', other: 'de câștigători' }),
      round: (i, n, winners) => `Premiul ${i} din ${n}, ${winners}`,
      pool: (p, ranges) => `În tragere: ${roPool(p)}${ranges ? ', inclusiv intervalele' : ''}`,
      outOf: p => `Din ${roPool(p)}`,
      ruleAny: 'Numerele se puteau repeta', ruleRange: 'Fără repetări', ruleTicket: 'Un client putea câștiga de mai multe ori', ruleClient: 'Un singur câștig per client',
      errList: 'Lipește lista participanților sau încarcă un fișier',
      errWhole: 'Introdu numere întregi în „De la” și „Până la”', errLong: 'Numerele pot avea cel mult 9 cifre', errOrder: '„De la” nu poate fi mai mare decât „Până la”',
      errPrize: 'Indică numărul de bucăți pentru fiecare premiu', errNone: 'Alege cel puțin un câștigător', errMax: n => `Poți alege cel mult ${n} de câștigători odată`,
      errClients: (n, prizes) => `În tragere: doar ${roN(n, RO.customer)}. ${prizes ? 'Redu numărul de premii' : 'Alege mai puțini câștigători'} sau permite mai multe câștiguri`,
      errPool: (p, prizes, list) => `În tragere: doar ${roPool(p)}. ${prizes ? 'Redu numărul de premii' : 'Alege mai puțini câștigători'}${list ? '' : ' sau permite repetarea'}`,
      fileColumns: 'Mai multe coloane: fiecare rând întreg este un client', fileHeader: h => `Antetul „${h}” a fost eliminat`, fileBad: 'Fișierul nu a putut fi citit. Folosește TXT, CSV sau XLSX',
      stamp: (day, time) => `${day}, ${time}`,
    },
  };

  function pick() {
    const asked = new URLSearchParams(location.search).get('lang')?.toLowerCase().slice(0, 2);
    if (Object.hasOwn(texts, asked ?? '')) return asked;
    try { const s = localStorage.getItem(STORE); if (Object.hasOwn(texts, s ?? '')) return s; } catch { /* не запомнилось */ }
    for (const l of navigator.languages || [navigator.language]) {
      const code = l.toLowerCase().split('-')[0];
      if (Object.hasOwn(texts, code)) return code;
      if (code === 'be' || code === 'kk') return 'ru';
      if (code === 'mo') return 'ro';
    }
    return 'en';
  }

  let lang = pick(), changed = () => {};
  // Пока русская страница не переведена, её не показываем
  if (lang !== 'ru') document.documentElement.classList.add('translating');

  function apply() {
    const t = texts[lang], root = document.documentElement;
    root.lang = lang;
    document.title = t.title;
    document.querySelector('meta[name=description]').content = t.description;
    for (const el of document.querySelectorAll('[data-t]')) el.textContent = t[el.dataset.t];
    for (const el of document.querySelectorAll('[data-t-html]')) el.innerHTML = t[el.dataset.tHtml];
    for (const el of document.querySelectorAll('[data-t-label]')) el.setAttribute('aria-label', t[el.dataset.tLabel]);
    for (const el of document.querySelectorAll('[data-t-alt]')) el.alt = t[el.dataset.tAlt];
    for (const el of document.querySelectorAll('[data-t-hint]')) el.placeholder = t[el.dataset.tHint];
    document.getElementById('lang').value = lang;
    document.getElementById('langCode').textContent = lang.toUpperCase();
    changed();
    root.classList.remove('translating');
  }

  function set(code) {
    if (!Object.hasOwn(texts, code)) return;
    lang = code;
    try { localStorage.setItem(STORE, code); } catch { /* не запомнится */ }
    // Ссылку можно скопировать: она откроется на том же языке
    const url = new URL(location.href);
    url.searchParams.set('lang', code);
    try { history.replaceState(null, '', url); } catch { /* открыто из файла */ }
    apply();
  }

  return { apply, set, texts, get t() { return texts[lang]; }, get lang() { return lang; }, onchange(fn) { changed = fn; } };
})();
