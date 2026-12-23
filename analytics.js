(() => {
  const counter = 115434027;
  const preferenceKey = 'site-analytics-consent-v1';
  const notice = document.getElementById('analytics-notice');
  const settings = document.getElementById('analytics-settings');
  const error = document.getElementById('analytics-error');
  let preference;
  let script;
  let active = false;
  try { preference = localStorage.getItem(preferenceKey); } catch {}

  function startAnalytics() {
    if (active) return;
    active = true;
    window.ym = window.ym || function () {
      (window.ym.a = window.ym.a || []).push(arguments);
    };
    window.ym.l = Date.now();
    script = document.createElement('script');
    script.async = true;
    script.src = 'https://mc.yandex.ru/metrika/tag.js?id=' + counter;
    document.head.append(script);
    window.ym(counter, 'init', {
      ssr: true,
      webvisor: true,
      clickmap: true,
      trackLinks: true,
      accurateTrackBounce: true,
      referrer: document.referrer,
      url: location.href
    });
  }

  function stopAnalytics(saved) {
    if (!active) return;
    if (Array.isArray(window.ym.a)) {
      window.ym.a.length = 0;
      script.remove();
    } else {
      window.ym(counter, 'destruct');
    }
    active = false;
    if (saved) location.reload();
  }

  function setPreference(value) {
    preference = value;
    let saved = false;
    try {
      localStorage.setItem(preferenceKey, value);
      saved = localStorage.getItem(preferenceKey) === value;
    } catch {}
    error.hidden = saved;
    notice.hidden = saved;
    if (!saved) {
      error.textContent = value === 'deny'
        ? 'Аналитика отключена на этой странице. Не удалось сохранить выбор для следующих посещений.'
        : 'Не удалось сохранить согласие. Аналитика не будет включена.';
    }
    if (value === 'deny') stopAnalytics(saved);
    else if (saved) startAnalytics();
  }

  settings.hidden = false;
  settings.addEventListener('click', () => {
    notice.hidden = false;
    document.getElementById('analytics-allow').focus();
  });
  document.getElementById('analytics-allow').addEventListener('click', () => setPreference('allow'));
  document.getElementById('analytics-deny').addEventListener('click', () => setPreference('deny'));
  window.addEventListener('storage', event => {
    if (event.key !== preferenceKey && event.key !== null) return;
    if (event.newValue === 'allow' && preference !== 'deny') {
      preference = 'allow';
      notice.hidden = true;
      startAnalytics();
    } else if (event.newValue !== 'allow') {
      preference = 'deny';
      notice.hidden = event.newValue === 'deny';
      stopAnalytics(event.newValue === 'deny');
    }
  });
  if (preference === 'allow') startAnalytics();
  else if (preference !== 'deny') notice.hidden = false;
})();
