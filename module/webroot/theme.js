(function () {
  var colors = ['orange', 'blue', 'green', 'purple', 'pink', 'teal', 'monet'];
  var backgrounds = ['default', 'neutral', 'blue', 'green', 'purple', 'pink'];
  var color = 'monet';
  var bg = 'default';
  try {
    var storedColor = localStorage.getItem('bp.color');
    if (storedColor && colors.indexOf(storedColor) !== -1) color = storedColor;
    var storedBg = localStorage.getItem('bp.bg');
    if (storedBg && backgrounds.indexOf(storedBg) !== -1) bg = storedBg;
  } catch (e) {
    /* storage unavailable; keep defaults */
  }
  var root = document.documentElement;
  root.dataset.color = color;
  if (bg === 'default') delete root.dataset.bg;
  else root.dataset.bg = bg;
})();
