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

  /* ---------- Carte : clients autour de moi ---------- */
  let LL = null;
  function leaflet() {
    if (window.L) return Promise.resolve();
    if (LL) return LL;
    LL = new Promise((ok2, ko) => {
      const c = document.createElement('link'); c.rel = 'stylesheet'; c.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css'; document.head.appendChild(c);
      const j = document.createElement('script'); j.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js'; j.onload = ok2; j.onerror = () => { LL = null; ko(new Error('Carte indisponible : vérifiez la connexion')); };
      document.head.appendChild(j);
    });
    return LL;
  }
  function openMap(from) {
    const A = window.PO_API; if (!A) return;
    const cl = A.PO.clients.filter(c => ok(c.loc)).map(c => ({ c, d: from ? dist(from, c.loc) : 0 }));
    if (from) cl.sort((a, b) => a.d - b.d);
    if (!cl.length && !from) { toast('Aucun client avec position, et votre position est introuvable'); return; }
    const ov = document.createElement('div');
    ov.style.cssText = 'position:fixed;inset:0;z-index:9999;background:#fff;display:flex;flex-direction:column';
    ov.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;padding:10px 12px;border-bottom:1px solid #ddd"><b>Clients autour de moi</b><button class="btn small alt" id="pm-x">Fermer</button></div>' +
      '<div id="pm-map" style="flex:1 1 55%;min-height:260px"></div>' +
      (from ? '<div style="padding:8px 12px;border-top:1px solid #ddd"><button class="btn" id="pm-new" style="width:100%">＋ Nouveau client ici</button></div>' : '') + '<div id="pm-list" style="flex:0 0 auto;max-height:38%;overflow:auto;padding:8px 12px"></div>';
    document.body.appendChild(ov);
    document.getElementById('pm-x').onclick = () => ov.remove();
    const nb = document.getElementById('pm-new');
    if (nb) nb.onclick = () => {
      A.setLoc({ lat: +from.lat.toFixed(6), lng: +from.lng.toFixed(6), acc: from.acc || 0, url: '' });
      ov.remove(); toast('Position enregistrée : écrivez le nom du client');
      setTimeout(() => { const i = document.getElementById('pf-client'); if (i) { i.value = ''; i.focus(); } }, 150);
    };
    const use = id => { const c = A.PO.clients.find(z => z.id === id); if (c) { ov.remove(); A.useClient(c); } };
    const near = cl.slice(0, 8);
    document.getElementById('pm-list').innerHTML = !cl.length ? '<div class="meta">Aucun client enregistré n\'a de position avec des coordonnées.</div>' :
      '<div class="meta">' + (from ? 'Le plus proche en premier :' : 'Clients avec position :') + '</div>' + near.map((x, i) =>
        '<div class="po-line"><div><b>' + (i === 0 && from ? '★ ' : '') + esc(x.c.n) + '</b><div class="meta">' + esc([from ? fmtD(x.d) : '', x.c.s, x.c.tel, x.c.adr].filter(Boolean).join(' · ')) + '</div></div>' +
        '<button class="btn small" data-mu="' + esc(x.c.id) + '">Utiliser</button></div>').join('');
    document.getElementById('pm-list').onclick = e => { const b = e.target.closest('button[data-mu]'); if (b) use(b.dataset.mu); };
    leaflet().then(() => {
      const L = window.L, m = L.map('pm-map');
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(m);
      const pts = [];
      if (from) { L.circleMarker([from.lat, from.lng], { radius: 9, color: '#1a73e8', fillColor: '#1a73e8', fillOpacity: .9 }).addTo(m).bindTooltip('Vous êtes ici'); pts.push([from.lat, from.lng]); }
      cl.forEach((x, i) => {
        const mk = L.marker([x.c.loc.lat, x.c.loc.lng]).addTo(m);
        const pop = document.createElement('div');
        pop.innerHTML = '<b>' + esc(x.c.n) + '</b><br>' + esc([from ? fmtD(x.d) : '', x.c.s, x.c.tel].filter(Boolean).join(' · ')) + '<br><button class="btn small" style="margin-top:6px">Utiliser</button>';
        pop.querySelector('button').onclick = () => use(x.c.id);
        mk.bindPopup(pop);
        if (i === 0 && from) mk.openPopup();
        if (!from || i < 8) pts.push([x.c.loc.lat, x.c.loc.lng]);
      });
      if (pts.length > 1) m.fitBounds(pts, { padding: [30, 30] }); else m.setView(pts[0], 16);
      setTimeout(() => m.invalidateSize(), 200);
    }).catch(e => toast(e.message));
  }
  function gpsThen(fn) {
    if (!navigator.geolocation) { fn(null); return; }
    toast('Recherche de la position…');
    navigator.geolocation.getCurrentPosition(p => fn({ lat: p.coords.latitude, lng: p.coords.longitude, acc: Math.round(p.coords.accuracy || 0) }), () => { toast('Position refusée : la carte s\'ouvre sans vous'); fn(null); }, { enableHighAccuracy: true, timeout: 20000 });
  }

  function inject() {
    const loc = document.getElementById('po-loc');
    if (!loc || document.getElementById('pl-go')) return;
    const card = loc.parentNode;
    const box = document.createElement('div');
    box.innerHTML = '<div class="actions"><button class="btn small" id="pl-map">Ouvrir la carte des clients</button><button class="btn small alt" id="pl-go">Liste près de cette position</button></div><div id="pl-res"></div>';
    card.appendChild(box);
    document.getElementById('pl-map').onclick = () => {
      const A = window.PO_API;
      if (A && ok(A.PO.loc)) openMap(A.PO.loc); else gpsThen(openMap);
    };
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
