'use strict';

// Чтение списков из TXT, CSV и Excel прямо в браузере: файл никуда не отправляется.
const Files = (() => {
  // Excel в Windows часто сохраняет CSV не в UTF-8, а в кодировке страны
  function decode(buffer) {
    const b = new Uint8Array(buffer);
    if (b[0] === 0xff && b[1] === 0xfe) return new TextDecoder('utf-16le').decode(b);
    try { return new TextDecoder('utf-8', { fatal: true }).decode(b); }
    catch { return new TextDecoder(I18n.t.encoding).decode(b); }
  }

  function parseCsv(text) {
    const first = text.split(/\r?\n/, 1)[0];
    const sep = [';', '\t', ','].reduce((a, b) => first.split(b).length > first.split(a).length ? b : a);
    const rows = [[]];
    let cell = '', quoted = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (quoted) {
        if (c !== '"') cell += c;
        else if (text[i + 1] === '"') { cell += '"'; i++; }
        else quoted = false;
      } else if (c === '"' && !cell) quoted = true;
      else if (c === sep) { rows.at(-1).push(cell); cell = ''; }
      else if (c === '\n') { rows.at(-1).push(cell); cell = ''; rows.push([]); }
      else if (c !== '\r') cell += c;
    }
    rows.at(-1).push(cell);
    return rows;
  }

  // XLSX — это zip-архив с XML внутри
  async function unzip(buffer) {
    const view = new DataView(buffer), text = new TextDecoder();
    let end = buffer.byteLength - 22;
    while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) end--;
    if (end < 0) throw new Error('not a zip');
    const entries = new Map();
    let p = view.getUint32(end + 16, true);
    for (let i = view.getUint16(end + 10, true); i > 0; i--) {
      const nameLen = view.getUint16(p + 28, true);
      entries.set(text.decode(new Uint8Array(buffer, p + 46, nameLen)), {
        method: view.getUint16(p + 10, true), size: view.getUint32(p + 20, true), at: view.getUint32(p + 42, true),
      });
      p += 46 + nameLen + view.getUint16(p + 30, true) + view.getUint16(p + 32, true);
    }
    return async name => {
      const e = entries.get(name);
      if (!e) return null;
      const start = e.at + 30 + view.getUint16(e.at + 26, true) + view.getUint16(e.at + 28, true);
      const data = new Blob([new Uint8Array(buffer, start, e.size)]);
      const xml = e.method ? await new Response(data.stream().pipeThrough(new DecompressionStream('deflate-raw'))).text() : await data.text();
      return new DOMParser().parseFromString(xml, 'application/xml');
    };
  }

  async function parseXlsx(buffer) {
    const open = await unzip(buffer);
    const all = (node, tag) => [...node.getElementsByTagNameNS('*', tag)];
    // rPh — фонетические подсказки, в текст ячейки они не входят
    const textOf = node => all(node, 't').filter(t => t.parentNode.localName !== 'rPh').map(t => t.textContent).join('');

    const book = await open('xl/workbook.xml'), rels = await open('xl/_rels/workbook.xml.rels');
    const sheet = all(book, 'sheet')[0];
    const id = [...sheet.attributes].find(a => a.localName === 'id' && a.prefix).value;
    const target = all(rels, 'Relationship').find(r => r.getAttribute('Id') === id).getAttribute('Target');
    const page = await open(target.startsWith('/') ? target.slice(1) : 'xl/' + target);
    const strings = await open('xl/sharedStrings.xml');
    const shared = strings ? all(strings, 'si').map(textOf) : [];

    return all(page, 'row').map(row => all(row, 'c').map(c => {
      const type = c.getAttribute('t');
      if (type === 'inlineStr') return textOf(c);
      const v = all(c, 'v')[0]?.textContent ?? '';
      if (type === 's') return shared[v] ?? '';
      return /^-?[\d.]+E[+-]?\d+$/i.test(v) ? String(Number(v)) : v;   // 7.9E10 -> 79000000000
    }));
  }

  // Возвращает { text, header, columns }: по билету на строку
  async function read(file) {
    const buffer = await file.arrayBuffer();
    const magic = buffer.byteLength > 3 ? new DataView(buffer).getUint32(0) : 0;
    let rows;
    if (magic === 0x504b0304) rows = await parseXlsx(buffer);
    else if (magic === 0xd0cf11e0) throw new Error('old excel');
    else {
      const text = decode(buffer);
      if (text.includes('\0')) throw new Error('binary');
      if (!/\.(csv|tsv)$/i.test(file.name)) return { text: text.trim() };
      rows = parseCsv(text);
    }
    const lines = rows
      .map(r => r.map(c => c.replace(/\s+/g, ' ').trim()).filter(Boolean).join(' · '))
      .filter(Boolean);
    // «Телефон» над столбцом номеров — это заголовок, а не участник
    const data = /[\d@*]/;
    const header = lines.length > 2 && !data.test(lines[0]) && lines.slice(1).every(l => data.test(l)) ? lines.shift() : '';
    return { text: lines.join('\n'), header, columns: Math.max(1, ...lines.slice(0, 1000).map(l => l.split(' · ').length)) };
  }

  return { read };
})();
