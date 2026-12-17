'use strict';
/* PARTIE 16 : mise en page de « Mon espace ».
   1) L'en-tête de la prise de commande (titre, total, client, onglets) reste figé sous le haut du site.
   2) Les cartes du nom de la boutique et « Ma méthode » passent tout en bas. */
(function () {
  const st = document.createElement('style');
  st.textContent = '#prod-mgr{display:contents}' +
    '#mm-body{order:1}#vis-card{order:2}#me-name{order:3}#me-meth{order:4}' +
    '.po-sticky{position:sticky;top:var(--hh,84px);z-index:4;background:var(--surface);padding-top:8px}' +
    '.po-sticky .po-tabs{margin-bottom:0}.po-sticky+#po-body{padding-top:10px}';
  document.head.appendChild(st);

  function setHH() {
    const h = document.querySelector('header');
    if (h) document.documentElement.style.setProperty('--hh', h.offsetHeight + 'px');
  }
  function tag() {
    const me = document.getElementById('v-me'); if (!me) return;
    setHH();
    const e = document.getElementById('s-edit');
    if (e) { const c = e.closest('.card'); if (c && c.id !== 'me-name') c.id = 'me-name'; }
    const m = document.getElementById('mm-btns');
    if (m) { const c = m.closest('.card'); if (c && c.id !== 'me-meth') c.id = 'me-meth'; }
    const top = me.querySelector('.po-top');
    if (top && !top.parentNode.classList.contains('po-sticky')) {
      const par = top.parentNode, w = document.createElement('div'); w.className = 'po-sticky';
      par.insertBefore(w, top);
      [top, par.querySelector('#po-who'), par.querySelector('.po-tabs')].forEach(x => { if (x) w.appendChild(x); });
    }
  }
  window.addEventListener('resize', setHH);
  const me = document.getElementById('v-me');
  if (me) new MutationObserver(tag).observe(me, { childList: true, subtree: true });
  tag();
})();
