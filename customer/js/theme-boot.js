(function () {
  var KEY = 'layartix_theme_preset';
  var bg = { crimson_noir: '#F8F0E5', vintage: '#FFF9F4', amber_terracotta: '#FBF2E6' };
  var theme = localStorage.getItem(KEY) || 'crimson_noir';
  if (theme === 'emerald_noir') theme = 'crimson_noir';
  if (!bg[theme]) theme = 'vintage';
  localStorage.setItem(KEY, theme);

  var root = document.documentElement;
  root.setAttribute('data-lt-theme', theme);
  root.style.backgroundColor = bg[theme];
  root.classList.add('lt-booting');

  var style = document.createElement('style');
  style.textContent =
    'html.lt-booting body{visibility:hidden!important}' +
    'html.lt-booting *{transition:none!important}';
  document.head.appendChild(style);

  function show() { root.classList.remove('lt-booting'); }
  document.addEventListener('DOMContentLoaded', function () {
    requestAnimationFrame(function () {
      requestAnimationFrame(function () { setTimeout(show, 30); });
    });
  });
  setTimeout(show, 3000);
})();
