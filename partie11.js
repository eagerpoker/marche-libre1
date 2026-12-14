'use strict';
/* PARTIE 11 : chercher un client à partir d'une position.
   Dans « Client » > « Localisation », un bouton cherche les clients déjà enregistrés qui ont une position proche
   (position GPS du moment, ou position déjà enregistrée / collée dans la commande). */
(function () {
  const R = 6371000, RAYON = 1500;
  const dist = (a, b) => {
    const r = x => x * Math.PI / 180, dl = r(b.lat - a.lat), dg = r(b.lng - a.lng);
    const h = Math.sin(dl / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dg / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  };
  const fmtD = m => m < 1000 ? Math.round(m / 10) * 10 + ' m' : (m / 1000).toFixed(1).replace('.', ',') + ' km';
  const ok = l => l && typeof l.lat === 'number' && typeof l.lng === 'number';

  function show(from) {
    const A = window.PO_API, r = document.getElementById('pl-res'); if (!A || !r) return;
    const list = A.PO.clients.filter(c => ok(c.loc)).map(c => ({ c, d: dist(from, c.loc) })).sort((a, b) => a.d - b.d);
    if (!list.length) { r.innerHTML = '<div class="meta">Aucun client enregistré n\'a de position avec des coordonnées. Les liens Maps raccourcis ne suffisent pas : utilisez « Enregistrer ma position » chez le client.</div>'; return; }
    const near = list.filter(x => x.d <= RAYON).slice(0, 10), shown = near.length ? near : list.slice(0, 3);
    r.innerHTML = '<div class="meta">' + (near.length ? near.length + ' client(s) à moins de ' + fmtD(RAYON) + ' :' : 'Aucun client à moins de ' + fmtD(RAYON) + '. Les plus proches :') + '</div>' +
      shown.map(x => '<div class="po-line"><div><b>' + esc(x.c.n) + '</b><div class="meta">' + esc([fmtD(x.d), x.c.s, x.c.tel, x.c.adr].filter(Boolean).join(' · ')) + '</div></div>' +
        '<button class="btn small alt" data-plu="' + esc(x.c.id) + '">Utiliser</button></div>').join('');
    r.onclick = e => { const b = e.target.closest('button[data-plu]'); if (!b) return; const c = A.PO.clients.find(z => z.id === b.dataset.plu); if (c) A.useClient(c); };
  }

  function inject() {
    const loc = document.getElementById('po-loc');
    if (!loc || document.getElementById('pl-go')) return;
    const card = loc.parentNode;
    const box = document.createElement('div');
    box.innerHTML = '<div class="actions"><button class="btn small" id="pl-go">Chercher un client près de cette position</button></div><div id="pl-res"></div>';
    card.appendChild(box);
    document.getElementById('pl-go').onclick = () => {
      const A = window.PO_API;
      if (A && ok(A.PO.loc)) { show(A.PO.loc); return; }
      if (!navigator.geolocation) { toast('Position non disponible sur cet appareil'); return; }
      toast('Recherche de la position…');
      navigator.geolocation.getCurrentPosition(p => show({ lat: p.coords.latitude, lng: p.coords.longitude }),
        () => toast('Position refusée : autorisez la localisation pour ce site dans Chrome'), { enableHighAccuracy: true, timeout: 20000 });
    };
  }
  new MutationObserver(inject).observe(document.body, { childList: true, subtree: true });
})();
