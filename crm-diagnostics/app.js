const inquiry = document.querySelector('#inquiry');
const draft = document.querySelector('#email-draft');
const status = document.querySelector('#form-status');

inquiry.addEventListener('submit', (event) => {
  event.preventDefault();

  const fields = new FormData(inquiry);
  const name = fields.get('name').trim();
  const reply = fields.get('reply').trim();
  const question = fields.get('question').trim();
  const emptyField = [
    [inquiry.elements.name, name],
    [inquiry.elements.reply, reply],
    [inquiry.elements.question, question],
  ].find(([, value]) => !value);

  if (emptyField) {
    const [field] = emptyField;
    field.setCustomValidity('Заполните это поле');
    field.reportValidity();
    return;
  }

  const sourceValue = new URLSearchParams(window.location.search).get('utm_source');
  const source = sourceValue && /^[a-z0-9_-]{1,32}$/i.test(sourceValue) ? sourceValue : '';
  const lines = [
    `Имя: ${name}`,
    `Контакт: ${reply}`,
    '',
    question,
  ];

  if (source) {
    lines.push('', `Источник: ${source}`);
  }

  const subject = encodeURIComponent('Запрос на CRM-консультацию');
  const body = encodeURIComponent(lines.join('\r\n'));

  draft.href = `mailto:i@pvasilev.ru?subject=${subject}&body=${body}`;
  status.hidden = false;
  draft.focus();
});

inquiry.addEventListener('input', (event) => {
  event.target.setCustomValidity('');
  status.hidden = true;
});

inquiry.hidden = false;
