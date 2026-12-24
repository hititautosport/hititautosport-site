/* Hit It Autosport — first-open example for the rear suspension calculator. Hand-written, not from build.py.
   The page opens on Report with the factory SN95 4-link in 3D, labeled as an example, and the Setup tab
   pulses with "Start Here" until it's opened (or a saved file is loaded).
   Needs UI.tab to start as 'report' in rear-calc.js. If build.py is rerun, set that again. */
(function () {
  var H = window.HIARear, root = document.documentElement, EX = 'Example: factory SN95';
  if (!H || H.tab !== 'report') return;
  H.S.name = EX;
  root.classList.add('rear-example');
  function sync() {
    if (H.tab === 'setup' || H.S.name !== EX) {
      document.removeEventListener('rearcalc:render', sync);
      root.classList.remove('rear-example');
      if (H.S.name === EX) { H.S.name = 'My car'; H.render(); }
      return;
    }
    var stage = document.querySelector('#app .stage');
    if (H.tab === 'report' && stage && !document.getElementById('exnote')) {
      var d = document.createElement('div'); d.id = 'exnote'; d.className = 'exnote';
      d.innerHTML = '<b>Example: factory SN95 4-link</b><span>Spin it, or drag a wheel up and down. Tap Setup to start on your car.</span>';
      stage.before(d);
    }
  }
  document.addEventListener('rearcalc:render', sync);
  H.render();
})();
