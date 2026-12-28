// Light and dark on every page. The device decides until someone presses the sun or moon.
// The choice stays in this browser, so the next page opens the same way. Nothing is sent anywhere.
(() => {
const root = document.documentElement, device = matchMedia('(prefers-color-scheme: dark)');
let chosen = null;
try { chosen = localStorage.getItem('theme'); } catch { /* Private windows may refuse. */ }
if (chosen === 'light' || chosen === 'dark') root.dataset.theme = chosen;
const now = () => root.dataset.theme || (device.matches ? 'dark' : 'light');
document.addEventListener('DOMContentLoaded', () => {
  const button = document.querySelector('.theme');
  const label = () => button.setAttribute('aria-label', now() === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
  button.hidden = false; label();
  device.addEventListener('change', label);
  button.addEventListener('click', () => {
    root.dataset.theme = now() === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem('theme', root.dataset.theme); } catch { /* It still changes this page. */ }
    label();
  });
});
})();
