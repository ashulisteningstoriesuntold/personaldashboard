// Helpers for the greeting widget. Text you type is saved only in this browser.
export const $ = id => document.getElementById(id);
export const param = k => new URLSearchParams(location.search).get(k) || '';
let timer;
export function remember(input, key, fallback = '') {
  let kept = null;
  try { kept = localStorage.getItem(key()); } catch {}
  input.value = kept ?? fallback;
  input.addEventListener('change', () => {
    let ok = true;
    try { localStorage.setItem(key(), input.value.trim()); } catch { ok = false; }
    $('saved').textContent = ok ? 'Saved on this device' : 'Your browser blocked saving here';
    clearTimeout(timer);
    timer = setTimeout(() => { $('saved').textContent = ''; }, 2000);
  });
}
