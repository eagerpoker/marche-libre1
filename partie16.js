'use strict';
/* PARTIE 16 : mise en page de « Mon espace ».
   1) L'en-tête de la prise de commande (titre, total, client, onglets) reste figé sous le haut du site.
   2) Les cartes du nom de la boutique et « Ma méthode » passent tout en bas. */
(function () {
  const st = document.createElement('style');
  st.textContent = '#prod-mgr{display:contents}' +
    '#mm-body{order:1}#vis-card{order:2}#me-name{order:3}#me-meth{order:4}' +
    ['client', 'articles', 'commande'].map(t => '#v-me[data-pt="' + t + '"] #vis-card,#v-me[data-pt="' + t + '"] #me-name,#v-me[data-pt="' + t + '"] #me-meth').join(',') + '{display:none}' +
    '.po-sticky{position:sticky;top:var(--hh,84px);z-index:4;background:var(--surface);padding-top:8px}' +
    '.po-sticky .po-tabs{margin-bottom:0}.po-sticky+#po-body{padding-top:10px}.po-sticky2{position:sticky;z-index:3;background:var(--surface);padding-bottom:8px;display:flex;flex-direction:column;gap:8px}';
  document.head.appendChild(st);

  function setHH() {
    const h = document.querySelector('header');
    if (h) document.documentElement.style.setProperty('--hh', h.offsetHeight + 'px');
  }
  let tag = function () {
    const me = document.getElementById('v-me'); if (!me) return;
    setHH();
    const cur = me.querySelector('.po-tabs button[aria-selected="true"]');
    me.dataset.pt = cur ? cur.dataset.s : '';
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
  };
  /* Onglet Articles : le bouton, la filière et la recherche restent figés sous l'en-tête de la commande */
  function tag2() {
    const body = document.getElementById('po-body'); if (!body) return;
    const items = body.querySelector('#po-items'), q = body.querySelector('#po-q');
    let w = body.querySelector('.po-sticky2');
    if (!w && items && q) {
      w = document.createElement('div'); w.className = 'po-sticky2';
      const mv = [];
      for (let n = body.firstChild; n && n !== items; n = n.nextSibling) mv.push(n);
      body.insertBefore(w, body.firstChild);
      mv.forEach(x => w.appendChild(x));
    }
    if (!w) return;
    const s1 = document.querySelector('.po-sticky'), h = document.querySelector('header');
    w.style.top = ((h ? h.offsetHeight : 84) + (s1 ? s1.offsetHeight : 0)) + 'px';
  }
  const tag1 = tag;
  tag = function () { tag1(); tag2(); };
  window.addEventListener('resize', setHH);
  const me = document.getElementById('v-me');
  if (me) new MutationObserver(() => tag()).observe(me, { childList: true, subtree: true });
  tag();
  /* Petit repère de version en bas de la page, pour vérifier que les nouveaux fichiers sont bien chargés */
  try {
    const sc = document.querySelector('script[src*="partie7.js"]'), v = sc && (sc.getAttribute('src').split('v=')[1] || '');
    const m = document.querySelector('main');
    if (m && v) { const d = document.createElement('div'); d.style.cssText = 'text-align:center;font-size:11px;color:#8a948e;padding:8px'; d.textContent = 'Version ' + v; m.appendChild(d); }
  } catch (e) {}
})();
