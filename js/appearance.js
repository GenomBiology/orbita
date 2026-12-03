(() => {
  const page = document.documentElement;
  const themeColor = document.querySelector('meta[name="theme-color"]');
  const storageKey = 'orbita.motyw';
  function applyTheme(evening) {
    page.dataset.theme = evening ? 'evening' : 'day';
    themeColor.setAttribute('content', evening ? '#192b29' : '#f7f5ee');
    const control = document.getElementById('themeSwitch');
    if (control) {
      control.setAttribute('aria-pressed', String(evening));
      control.title = evening ? 'Włącz tryb jasny' : 'Włącz tryb wieczorny';
    }
  }
  let evening = true;
  try { const v = localStorage.getItem(storageKey); if (v) evening = v === 'evening' } catch {}
  applyTheme(evening);
  window.addEventListener('DOMContentLoaded', () => {
    applyTheme(page.dataset.theme === 'evening');
    document.getElementById('themeSwitch').addEventListener('click', () => {
      applyTheme(page.dataset.theme !== 'evening');
      try { localStorage.setItem(storageKey, page.dataset.theme) } catch {}
    });
  });
  window.addEventListener('storage', event => {
    if (event.key === storageKey || event.key === null) applyTheme(event.newValue === 'evening');
  });
})();
