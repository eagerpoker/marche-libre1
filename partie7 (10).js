'use strict';
/* PARTIE 7 : méthode 1 = prise de commande (comme la page « Commande articles »), à l'intérieur du site.
   Onglets : Client, Articles, Commande, Feuilles. Les articles viennent du tableau du vendeur (partie 5).
   Tout est enregistré automatiquement dans des tableaux (Firebase) : le tableau d'articles, les commandes et les clients.
   Seule la vidéo reste sur le téléphone du vendeur. Cette partie s'ajoute sans modifier les autres. */
(function () {
  const OC = 'marche_orders', CC = 'marche_clients', IC = 'marche_infos';
  const LABEL = { client: 'Client', articles: 'Articles', commande: 'Commande', feuilles: 'Feuilles' };
  const SUBS = ['client', 'articles', 'commande', 'feuilles'];
  const PO = { uid: null, tab: 'client', prods: [], orders: [], clients: [], qty: {}, form: {}, loc: null, video: null,
    box: null, edit: false, hq: '', d1: '', d2: '', hf: 'last', stale: false, loaded: false, msg: '' };

  (function () {
    const st = document.createElement('style');
    st.textContent = '.po-tabs{display:flex;gap:2px;border-bottom:1px solid var(--line);margin-bottom:10px}' +
      '.po-tabs button{flex:1;padding:10px 2px;border:0;border-bottom:3px solid transparent;background:none;font:inherit;font-weight:600;color:var(--muted);cursor:pointer}' +
      '.po-tabs button[aria-selected=true]{color:var(--accent);border-color:var(--accent)}' +
      '.po-top{display:flex;justify-content:space-between;align-items:baseline;gap:8px}.po-total{font-weight:700;font-variant-numeric:tabular-nums}' +
      '.po-item{background:var(--surface);border:1px solid var(--line);border-radius:10px;padding:10px;display:flex;flex-direction:column;gap:8px}' +
      '.po-item.on{border-color:var(--accent);background:var(--accent-soft)}' +
      '.po-qtys{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:8px}' +
      '.po-step{display:flex;border:1px solid var(--line);border-radius:8px;overflow:hidden;background:var(--surface)}' +
      '.po-step button{width:42px;border:0;background:var(--accent-soft);color:var(--accent);font-size:20px;font-weight:700;cursor:pointer}' +
      '.po-step input{border:0;border-radius:0;text-align:center;min-width:0;padding:8px 2px}' +
      '.po-line{display:flex;justify-content:space-between;gap:8px;padding:6px 0;border-bottom:1px solid var(--line)}' +
      '.po-sum{display:flex;justify-content:space-between;font-weight:700;padding-top:8px}' +
      '#po-tb #tb-save{display:none}.po-auto{font-size:13px;color:var(--accent)}.po-auto.warn{color:var(--warn)}';
    document.head.appendChild(st);
  })();

  /* ---------- Outils ---------- */
  const todayISO = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); };
  const p2 = n => String(n).padStart(2, '0');
  const hm = d => p2(d.getHours()) + ':' + p2(d.getMinutes());
  const heureOf = s => (s && s.heure) || ((s && s.tt) ? hm(new Date(s.tt)) : '');
  const dateHeure = s => shortDate(s.date) + (heureOf(s) ? ' ' + heureOf(s) : '');
  const shortDate = iso => { const p = String(iso || '').slice(0, 10).split('-'); return p.length === 3 ? (+p[2]) + '/' + (+p[1]) + '/' + p[0].slice(2) : ''; };
  const sp = n => (n == null || n === '') ? '' : fmt(n).replace(/[  ]/g, ' ');
  const rowAmt = r => (r.pr == null ? 0 : r.pr) * r.q;
  const sumRows = rs => rs.reduce((a, r) => a + rowAmt(r), 0);
  const mapsLink = l => !l ? '' : (l.url || ('https://maps.google.com/?q=' + l.lat + ',' + l.lng));
  const key = () => 'mk-cur-' + PO.uid;
  function lsave() { try { localStorage.setItem(key(), JSON.stringify({ qty: PO.qty, form: PO.form, loc: PO.loc })); } catch (e) {} }
  function lload() {
    try { const o = JSON.parse(localStorage.getItem(key())) || {}; PO.qty = o.qty || {}; PO.form = o.form || {}; PO.loc = o.loc || null; } catch (e) { PO.qty = {}; PO.form = {}; PO.loc = null; }
    if (!PO.form.date) PO.form.date = todayISO();
  }
  const F = () => PO.form;
  function rows() {
    const out = [];
    PO.prods.forEach(p => {
      const q = PO.qty[p.name] || {};
      Object.keys(p.prices || {}).forEach(c => { const n = q[c] | 0; if (n > 0) out.push({ n: p.name, u: c, q: n, pr: p.prices[c] }); });
    });
    return out;
  }
  const abr = u => { const k = nrm(String(u || '')).trim(); return k === 'carton' ? 'crt' : (k === 'paquet' ? 'pqt' : String(u || '')); };
  const forMessage = rs => rs.map(r => r.n + ' ' + r.q + ' ' + abr(r.u) + (r.pr == null ? '' : ' ' + String(r.pr).replace(/\.0+$/, '') + ' ar')).join('\n');
  const infoCells = m => [String(m.date || '').slice(0, 10), m.client || '', m.secteur || '', m.tel || '', m.mail || '', m.adr || '', mapsLink(m.loc), m.note || ''];
  const forSheet = (rs, m) => rs.map(r => infoCells(m).concat([r.n, r.pr == null ? '' : r.pr, r.u, r.q, rowAmt(r)]).join('\t')).join('\n');
  const clientText = m => ['Client : ' + m.client, m.secteur && 'Secteur : ' + m.secteur, m.tel && 'Tél : ' + m.tel, m.mail && 'E-mail : ' + m.mail,
    m.adr && 'Adresse : ' + m.adr, m.loc && 'Position : ' + mapsLink(m.loc), m.note && 'Commentaire : ' + m.note].filter(Boolean).join('\n');
  const orderText = (rs, m) => clientText(m) + '\n\n' + forMessage(rs) + '\n\nTotal : ' + sp(sumRows(rs)) + ' Ar';
  function waOpen(text, to) {
    const link = 'https://wa.me/' + (to ? waDigits(to) : '') + (text ? '?text=' + encodeURIComponent(text) : '');
    if (!window.open(link, '_blank')) location.href = link;
  }
  function parseLoc(s) {
    s = String(s || '').trim(); if (!s) return null;
    const m = s.match(/(-?\d{1,3}\.\d+)\s*[,; ]\s*(-?\d{1,3}\.\d+)/);
    if (m) return { lat: +m[1], lng: +m[2], url: /^https?:/i.test(s) ? s : '' };
    if (/^https?:\/\//i.test(s)) return { lat: null, lng: null, url: s };
    return null;
  }

  /* Vidéo : gardée sur le téléphone (IndexedDB), jamais envoyée au site */
  const vdb = {
    open() { return new Promise((ok, ko) => { const r = indexedDB.open('marche-video', 1); r.onupgradeneeded = () => r.result.createObjectStore('v'); r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); }); },
    async put(k, v) { try { const d = await this.open(); d.transaction('v', 'readwrite').objectStore('v').put(v, k); } catch (e) {} },
    async get(k) { try { const d = await this.open(); return await new Promise(ok => { const q = d.transaction('v').objectStore('v').get(k); q.onsuccess = () => ok(q.result); q.onerror = () => ok(null); }); } catch (e) { return null; } },
    async del(k) { try { const d = await this.open(); d.transaction('v', 'readwrite').objectStore('v').delete(k); } catch (e) {} }
  };
  async function shareVideo(blob, text) {
    try {
      const f = new File([blob], 'commande.' + ((blob.type || '').indexOf('webm') > -1 ? 'webm' : 'mp4'), { type: blob.type || 'video/mp4' });
      if (navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f], text }); return; }
    } catch (e) { if (e && e.name === 'AbortError') return; }
    toast('Partage de la vidéo impossible sur cet appareil');
  }

  /* ---------- Chargement ---------- */
  async function loadProds() {
    const q = await db.collection(COL.prods).where('merchantId', '==', PO.uid).get();
    PO.prods = q.docs.map(d => Object.assign({ id: d.id }, d.data())).sort((a, b) => nrm(a.name).localeCompare(nrm(b.name)));
    PO.stale = false;
  }
  const byDate = (a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : (b.tt || 0) - (a.tt || 0));
  async function loadAll() {
    await loadProds();
    const o = await db.collection(OC).where('sellerId', '==', PO.uid).get();
    PO.orders = o.docs.map(d => { const x = d.data(); return Object.assign({ id: d.id, tt: tsOf(x) }, x); }).sort(byDate);
    const c = await db.collection(CC).where('sellerId', '==', PO.uid).get();
    PO.clients = c.docs.map(d => Object.assign({ id: d.id }, d.data()));
    try { const f = await db.collection(IC).where('sellerId', '==', PO.uid).get(); PO.infos = f.docs.map(d => Object.assign({ id: d.id }, d.data())).sort((a, b) => (String(b.date) + String(b.heure)).localeCompare(String(a.date) + String(a.heure))); } catch (e) { PO.infos = PO.infos || []; }
    PO.loaded = true;
    try { await dedupeOrders(); } catch (e) {}
  }

  /* ---------- Doublons : une commande identique (même jour, même client et secteur, mêmes articles, unités, quantités et prix) n'est gardée qu'une fois ---------- */
  const dupKey = o => {
    const L = (o.lines || []).map(l => nn(l.n) + '|' + canon(l.u) + '|' + l.q + '|' + l.pr).sort().join('#');
    return L ? [String(o.date || '').slice(0, 10), nn(o.client), nn(o.secteur), L].join('~') : '';
  };
  async function dedupeOrders() {
    const seen = {}, del = [];
    PO.orders.slice().sort((a, b) => ((a.num || 1e9) - (b.num || 1e9)) || ((a.tt || 0) - (b.tt || 0))).forEach(o => {
      const k = dupKey(o); if (!k) return;
      if (seen[k]) del.push(o); else seen[k] = o;
    });
    if (!del.length) return 0;
    for (let i = 0; i < del.length; i += 400) {
      const b = db.batch(); del.slice(i, i + 400).forEach(o => b.delete(db.collection(OC).doc(o.id))); await b.commit();
    }
    const ids = new Set(del.map(o => o.id)); PO.orders = PO.orders.filter(o => !ids.has(o.id));
    toast(del.length + ' commande(s) en double supprimée(s)');
    return del.length;
  }

  /* ---------- Cadre : onglets ---------- */
  function start(box) {
    PO.uid = App.user.uid; PO.box = box; PO.edit = false; lload();
    box.innerHTML = '<div class="meta">Chargement…</div>';
    loadAll().then(() => { draw(); ensureNums(); }).catch(e => { box.innerHTML = '<div class="empty">Lecture impossible : ' + esc(e.message) + '</div>'; });
  }
  function draw() {
    const b = PO.box;
    b.innerHTML = '<div class="card"><div class="po-top"><h2>Prise de commande</h2><span class="po-total" id="po-total"></span></div>' +
      '<div class="meta" id="po-who"></div>' +
      '<div class="po-tabs" role="tablist">' + SUBS.map(s => '<button data-s="' + s + '" aria-selected="' + (PO.tab === s) + '">' + LABEL[s] + '</button>').join('') + '</div>' +
      '<div id="po-body"></div></div>';
    b.querySelector('.po-tabs').onclick = e => { const x = e.target.closest('button[data-s]'); if (x) go(x.dataset.s); };
    head(); body();
  }
  function go(s) { PO.tab = s; PO.edit = false; draw(); window.scrollTo(0, 0); }
  function head() {
    const t = $('#po-total'); if (t) t.textContent = sp(sumRows(rows())) + ' Ar';
    const w = $('#po-who'); if (w) w.textContent = (F().client || 'Client non renseigné') + (F().secteur ? ' · ' + F().secteur : '');
  }
  function body() {
    const el = $('#po-body'); if (!el) return;
    ({ client: tClient, articles: tArticles, commande: tOrder, feuilles: tSheets })[PO.tab](el);
  }

  /* ---------- Onglet Client ---------- */
  function lists() {
    const sec = [...new Set(PO.clients.map(c => c.s).concat(PO.orders.map(o => o.secteur)).filter(Boolean))].sort();
    const cur = nrm(F().secteur || '');
    const pool = cur && PO.clients.some(c => nrm(c.s || '') === cur) ? PO.clients.filter(c => nrm(c.s || '') === cur) : PO.clients;
    const names = [...new Set(pool.map(c => c.n).concat(PO.orders.filter(o => !cur || nrm(o.secteur || '') === cur).map(o => o.client)).filter(Boolean))].sort();
    const a = $('#po-dl-s'), b = $('#po-dl-c');
    if (a) a.innerHTML = sec.map(s => '<option value="' + esc(s) + '">').join('');
    if (b) b.innerHTML = names.map(s => '<option value="' + esc(s) + '">').join('');
  }
  function locState() {
    const l = PO.loc, e = $('#po-loc'); if (!e) return;
    e.textContent = !l ? 'Aucune position enregistrée.' : (l.url ? 'Lien enregistré : ' + l.url : 'Position enregistrée : ' + l.lat + ', ' + l.lng + (l.acc ? ' (précision environ ' + l.acc + ' m)' : ''));
  }
  function tClient(el) {
    const f = F();
    el.innerHTML = '<div class="po-sticky2"><div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><input id="po-cs" type="search" placeholder="Chercher un client…" style="padding:8px 10px;min-width:0">' +
      '<select id="po-csel" style="padding:8px 6px;min-width:0"><option value="">Liste des clients ▾</option>' +
      PO.clients.slice().sort((a, b) => nrm(a.n).localeCompare(nrm(b.n))).map(c => '<option value="' + esc(c.id) + '">' + esc(c.n + (c.s ? ' · ' + c.s : '')) + '</option>').join('') + '</select></div>' +
      '<div class="actions" style="gap:8px"><button class="btn small" id="po-next">Passer aux articles</button><button class="btn small alt" id="po-newc">Enregistrer ce client</button></div></div>' +
      '<div id="po-cr"></div>' +
      '<p class="hint">Commencez ici : le secteur, puis le client. Passez ensuite aux articles, ou enregistrez seulement le client s\'il ne commande pas encore.</p>' +
      '<label>Secteur<input id="pf-secteur" data-f="secteur" list="po-dl-s" autocomplete="off" value="' + esc(f.secteur) + '"></label>' +
      '<label>Client<input id="pf-client" data-f="client" list="po-dl-c" autocomplete="off" value="' + esc(f.client) + '"></label>' +
      '<div class="row2"><label>Téléphone<input data-f="tel" type="tel" value="' + esc(f.tel) + '"></label><label>E-mail<input data-f="mail" type="email" placeholder="nom@exemple.com" value="' + esc(f.mail) + '"></label></div>' +
      '<label>Adresse<input data-f="adr" value="' + esc(f.adr) + '"></label>' +
      '<label>Date de la commande<input data-f="date" type="date" value="' + esc(f.date) + '"></label>' +
      '<datalist id="po-dl-s"></datalist><datalist id="po-dl-c"></datalist>' +
      '<div class="card" style="margin-top:6px"><h2>Localisation</h2><div class="meta" id="po-loc"></div>' +
      '<div class="actions"><button class="btn small" id="po-gps">Enregistrer ma position</button><button class="btn small alt" id="po-locclr">Effacer</button></div>' +
      '<label>Ou collez un lien Google Maps ou des coordonnées<input id="po-locin" placeholder="https://maps.app.goo.gl/… ou -18.91, 47.52"></label></div>' +
      '<div class="card"><h2>Commentaire</h2><textarea data-f="note" rows="3" placeholder="Ce qu\'il faut savoir sur ce client ou cette commande…">' + esc(f.note) + '</textarea></div>' +
      '<div class="card"><h2>Vidéo</h2><div class="meta" id="po-vs">' + (PO.video ? 'Vidéo prête : elle reste sur votre téléphone.' : 'Aucune vidéo.') + '</div>' +
      '<label>Filmer ou choisir une vidéo<input id="po-vid" type="file" accept="video/*" capture="environment"></label>' +
      '<p class="hint">La vidéo reste sur votre téléphone. Elle n\'est pas envoyée au site : partagez-la par WhatsApp depuis l\'onglet Feuilles.</p></div>';
    lists(); locState(); csDraw();
    el.oninput = e => {
      const t = e.target;
      if (t.id === 'po-cs') { csDraw(); return; }
      if (!t.dataset.f) return;
      F()[t.dataset.f] = t.value; lsave(); head();
      if (t.dataset.f === 'secteur') lists();
    };
    el.onchange = e => {
      const t = e.target;
      if (t.id === 'po-csel') { const c = PO.clients.find(x => x.id === t.value); if (c) useClient(c); return; }
      if (t.dataset.f === 'client') {
        const c = PO.clients.find(x => nrm(x.n) === nrm(t.value) && (!F().secteur || !x.s || nrm(x.s) === nrm(F().secteur)));
        if (c && !F().tel && !F().adr && !F().mail) useClient(c);
      }
      if (t.id === 'po-locin') { const l = parseLoc(t.value); if (!l) { toast('Lien ou coordonnées non reconnus'); return; } PO.loc = l; lsave(); locState(); t.value = ''; }
      if (t.id === 'po-vid' && t.files && t.files[0]) { PO.video = t.files[0]; $('#po-vs').textContent = 'Vidéo prête : elle reste sur votre téléphone.'; }
    };
    $('#po-gps').onclick = () => {
      toast('Recherche de la position…');
      window.precisePos(window.GPS_MAX, 60000, window.gpsSay()).then(p => {
        PO.loc = { lat: +p.coords.latitude.toFixed(6), lng: +p.coords.longitude.toFixed(6), acc: Math.round(p.coords.accuracy || 0), url: '' };
        lsave(); locState(); toast('Position enregistrée (précision ' + PO.loc.acc + ' m)');
      }).catch(window.gpsFail);
    };
    $('#po-locclr').onclick = () => { PO.loc = null; lsave(); locState(); };
    $('#po-next').onclick = () => go('articles');
    $('#po-newc').onclick = saveClientOnly;
  }
  /* Enregistre seulement le client (sans commande) */
  let busyC = false;
  async function saveClientOnly() {
    if (busyC) return;
    const f = F(), n = String(f.client || '').trim(), s = String(f.secteur || '').trim();
    if (!n) { toast('Écrivez le nom du client'); return; }
    busyC = true;
    try {
      const cid = PO.uid + '_' + (slug(n + '-' + s) || 'c');
      const old = PO.clients.find(x => x.id === cid);
      const cdoc = { sellerId: PO.uid, n: n, s: s, tel: String(f.tel || '').trim(), mail: String(f.mail || '').trim(), adr: String(f.adr || '').trim(), loc: PO.loc || null, t: stamp() };
      if (old) { ['tel', 'mail', 'adr'].forEach(k => { if (!cdoc[k]) cdoc[k] = old[k] || ''; }); if (!cdoc.loc) cdoc.loc = old.loc || null; }
      await db.collection(CC).doc(cid).set(cdoc);
      const nc = Object.assign({ id: cid }, cdoc), i = PO.clients.findIndex(x => x.id === cid);
      if (i > -1) PO.clients[i] = nc; else PO.clients.push(nc);
      PO.form = { secteur: s, date: todayISO() }; PO.loc = null; lsave();
      toast(old ? 'Client mis à jour' : 'Client enregistré'); head(); body();
    } catch (e) { toast('Enregistrement impossible : ' + e.message); }
    busyC = false;
  }
  function useClient(c) {
    Object.assign(F(), { client: c.n, secteur: c.s || '', tel: c.tel || '', mail: c.mail || '', adr: c.adr || '' });
    PO.loc = c.loc || null; lsave(); head(); body(); toast('Client rempli');
  }
  window.PO_API = { PO: PO, useClient: useClient, setLoc: function (l) { PO.loc = l; lsave(); locState(); } };
  let delC = null, delCT;
  function csDraw() {
    const q = $('#po-cs'), r = $('#po-cr'); if (!r) return;
    const w = nrm(q ? q.value : '').split(/\s+/).filter(Boolean);
    if (!w.length) { r.innerHTML = PO.clients.length ? '<div class="meta">' + PO.clients.length + ' client(s) enregistré(s). Écrivez pour chercher : la liste apparaît ici.</div>' : '<div class="meta">Aucun client enregistré. Les clients sont enregistrés automatiquement avec chaque commande.</div>'; return; }
    const list = PO.clients.filter(c => { const t = nrm([c.n, c.s, c.tel, c.mail, c.adr].join(' | ')); return w.every(x => t.indexOf(x) > -1); })
      .sort((a, b) => nrm(a.n).localeCompare(nrm(b.n))).slice(0, 30);
    r.innerHTML = !PO.clients.length ? '<div class="meta">Aucun client enregistré. Les clients sont enregistrés automatiquement avec chaque commande.</div>'
      : list.length ? list.map(c => '<div class="po-line"><div><b>' + esc(c.n) + '</b><div class="meta">' + esc([c.s, c.tel, c.mail, c.adr, c.loc ? 'Position' : ''].filter(Boolean).join(' · ')) + '</div></div>' +
        '<div style="display:flex;flex-direction:column;gap:6px"><button class="btn small alt" data-use="' + esc(c.id) + '">Utiliser</button><button class="btn small danger" data-delc="' + esc(c.id) + '">Supprimer</button></div></div>').join('')
      : '<div class="meta">Aucun client trouvé.</div>';
    r.onclick = async e => {
      const d = e.target.closest('button[data-delc]');
      if (d) {
        const id = d.dataset.delc;
        if (delC !== id) { delC = id; d.textContent = 'Confirmer ?'; clearTimeout(delCT); delCT = setTimeout(() => { delC = null; d.textContent = 'Supprimer'; }, 3000); return; }
        try { await db.collection(CC).doc(id).delete(); PO.clients = PO.clients.filter(x => x.id !== id); delC = null; csDraw(); lists(); toast('Client supprimé'); }
        catch (err) { toast('Suppression impossible : ' + err.message); }
        return;
      }
      const b = e.target.closest('button[data-use]'); if (!b) return; const c = PO.clients.find(x => x.id === b.dataset.use); if (c) useClient(c); };
  }

  /* ---------- Onglet Articles ---------- */
  function setQty(name, cond, v) {
    v = Math.max(0, Math.min(99999, Math.floor(v) || 0));
    (PO.qty[name] = PO.qty[name] || {})[cond] = v; lsave(); head();
    return v;
  }
  function itemHtml(p, i) {
    const conds = Object.keys(p.prices || {});
    const q = PO.qty[p.name] || {};
    const on = conds.some(c => (q[c] | 0) > 0);
    return '<div class="po-item' + (on ? ' on' : '') + '" data-i="' + i + '"><div>' + (p.filiere ? '<span class="pill">' + esc(p.filiere) + '</span> ' : '') + '<b>' + esc(p.name) + '</b>' + (p.category ? ' <span class="meta">· ' + esc(p.category) + '</span>' : '') +
      '<div class="meta">' + conds.map(c => esc(c) + ' ' + fmt(p.prices[c])).join(' · ') + '</div>' +
      '<div style="margin-top:6px"><button type="button" class="btn small alt" data-ph="' + i + '">' + (p.photoId ? '🖼 Voir la photo' : '📷 Ajouter une photo') + '</button></div></div><div class="po-qtys">' +
      conds.map(c => '<label>' + esc(c) + '<div class="po-step"><button type="button" data-a="-" data-c="' + esc(c) + '">−</button><input data-c="' + esc(c) + '" inputmode="numeric" value="' + (q[c] | 0) + '"><button type="button" data-a="+" data-c="' + esc(c) + '">+</button></div></label>').join('') + '</div></div>';
  }
  function filSelect() {
    const fs = [...new Set(PO.prods.map(p => p.filiere).filter(Boolean))].sort();
    return fs.length ? '<select id="po-ff"><option value="">Toutes les filières</option>' + fs.map(f => '<option value="' + esc(f) + '"' + (PO.ff === f ? ' selected' : '') + '>' + esc(f) + '</option>').join('') + '</select>' : '';
  }
  function tArticles(el) {
    if (PO.edit) {
      el.innerHTML = '<div class="actions"><button class="btn small alt" id="po-back">← Retour aux articles</button></div><div id="po-tb"></div>';
      $('#po-back').onclick = () => { PO.edit = false; const go2 = () => body(); PO.stale ? loadProds().then(go2) : go2(); };
      _tbOpen($('#po-tb'), PO.uid);
      return;
    }
    if (PO.stale) { el.innerHTML = '<div class="meta">Chargement…</div>'; loadProds().then(body).catch(e => toast(e.message)); return; }
    el.innerHTML = '<div class="actions"><button class="btn small" id="po-edit">Modifier mon tableau d\'articles</button></div>' +
      (PO.prods.length ? filSelect() + '<input id="po-q" type="search" placeholder="Chercher un article…"><div id="po-items" style="display:flex;flex-direction:column;gap:8px"></div>'
        : '<div class="empty">Votre tableau d\'articles est vide.<br>Appuyez sur « Modifier mon tableau d\'articles » pour ajouter vos produits.</div>');
    $('#po-edit').onclick = () => { PO.edit = true; body(); };
    if (!PO.prods.length) return;
    const draw2 = () => {
      const f = nrm($('#po-q').value.trim()), ff = PO.ff || '';
      $('#po-items').innerHTML = PO.prods.map((p, i) => ((!f || nrm(p.name + ' ' + (p.category || '') + ' ' + (p.filiere || '')).indexOf(f) > -1) && (!ff || p.filiere === ff)) ? itemHtml(p, i) : '').join('') || '<div class="empty">Aucun article ne correspond.</div>';
    };
    $('#po-q').oninput = draw2;
    const sf = $('#po-ff'); if (sf) sf.onchange = () => { PO.ff = sf.value; draw2(); };
    draw2();
    const it = $('#po-items');
    const apply = (li, c, v) => {
      const p = PO.prods[+li.dataset.i]; v = setQty(p.name, c, v);
      li.querySelector('input[data-c="' + c.replace(/"/g, '\\"') + '"]').value = v;
      li.classList.toggle('on', Object.keys(p.prices).some(k => (PO.qty[p.name][k] | 0) > 0));
    };
    it.onclick = e => {
      const ph = e.target.closest('button[data-ph]');
      if (ph) { if (window.photoOpen) window.photoOpen(PO.prods[+ph.dataset.ph], draw2); return; }
      const b = e.target.closest('button[data-a]'); if (!b) return;
      const li = b.closest('.po-item'), p = PO.prods[+li.dataset.i];
      apply(li, b.dataset.c, ((PO.qty[p.name] || {})[b.dataset.c] | 0) + (b.dataset.a === '+' ? 1 : -1));
    };
    it.onchange = e => { const i = e.target.closest('input[data-c]'); if (i) apply(i.closest('.po-item'), i.dataset.c, parseInt(i.value, 10)); };
    it.onfocusin = e => { if (e.target.matches('input[data-c]')) e.target.select(); };
  }

  /* ---------- Onglet Commande ---------- */
  function tOrder(el) {
    if (IMP) { renderReview(el); return; }
    if (WA && WA.msgs && WA.msgs.length) { renderWa(el); return; }
    const rs = rows(), f = F();
    if (!rs.length) { el.innerHTML = '<div class="empty">Aucun article dans la commande.<br>Saisissez des quantités dans l\'onglet Articles, ou collez une commande reçue.</div>' + pasteCard() + waCard(); bindPaste(el); return; }
    const info = esc([f.secteur, f.tel, f.mail, f.adr, PO.loc ? 'Position enregistrée' : '', f.note ? 'Commentaire' : '', PO.video ? 'Vidéo' : ''].filter(Boolean).join(' · '));
    el.innerHTML = '<div class="po-sticky2"><div><b>' + (f.client ? esc(f.client) : 'Client non renseigné') + '</b>' + (info ? '<div class="meta">' + info + '</div>' : '') + '</div>' +
      '<div class="actions"><button class="btn" id="po-ok">Valider la commande</button><button class="btn small alt" id="po-ed">Modifier le client</button></div></div>' +
      rs.map(r => '<div class="po-line"><div><b>' + esc(r.n) + '</b><div class="meta">' + r.q + ' ' + esc(r.u) + (r.q > 1 ? 's' : '') + ' · ' + fmt(r.pr) + ' Ar</div></div><div><b>' + fmt(rowAmt(r)) + ' Ar</b></div></div>').join('') +
      '<div class="po-sum"><span>Total</span><span>' + fmt(sumRows(rs)) + ' Ar</span></div>' +
      '<div class="actions"><button class="btn alt" id="po-cm">Copier pour message</button><button class="btn alt" id="po-wa">Envoyer sur WhatsApp</button></div>' +
      '<p class="hint">« Valider la commande » l\'enregistre automatiquement. Utilisez « Copier pour message » pour l\'envoyer au client.</p>' +
      '<div class="actions"><button class="btn danger" id="po-clr">Vider la commande</button></div>' + pasteCard() + waCard();
    bindPaste(el);
    $('#po-cm').onclick = () => copyText(forMessage(rows()), 'Message copié. Collez-le dans la discussion.');
    $('#po-ed').onclick = () => go('client');
    $('#po-wa').onclick = () => { if (!F().client.trim()) { toast('Remplissez d\'abord le client'); go('client'); return; } waOpen(orderText(rows(), orderMeta())); };
    $('#po-ok').onclick = validate;
    let armed = false, tm;
    $('#po-clr').onclick = function () {
      if (!armed) { armed = true; this.textContent = 'Confirmer ?'; tm = setTimeout(() => { armed = false; this.textContent = 'Vider la commande'; }, 3000); return; }
      clearTimeout(tm); PO.qty = {}; lsave(); head(); body(); toast('Commande vidée');
    };
  }
  /* ---------- Coller une commande reçue par message ---------- */
  let impRes = '';
  function pasteCard() {
    return '<div class="card"><h2>Coller une commande reçue</h2>' +
      '<p class="hint">Collez ici un message au même format que « Copier pour message » (Client, Secteur, Tél, puis une ligne par article). Si tout est reconnu, la commande est enregistrée tout de suite et le client est créé s\'il est nouveau. Sinon, le message devient un tableau où vous corrigez les lignes introuvables.</p>' +
      '<textarea id="po-paste" rows="6" placeholder="Client : …&#10;Secteur : …&#10;Tél : …&#10;&#10;Farine 1 sac 156000 ar"></textarea>' +
      '<div class="actions"><button class="btn small" id="po-imp">Importer en tableau</button></div>' +
      (impRes ? '<div class="meta" id="po-impres">' + impRes + '</div>' : '') + '</div>';
  }
  const nn = x => nrm(String(x || '')).replace(/\s+/g, ' ').trim();
  const canon = u => {
    let k = nn(u).replace(/[.\s]/g, '');
    const M = { crt: 'carton', ctn: 'carton', cartons: 'carton', pqt: 'paquet', ptq: 'paquet', pqts: 'paquet', pkt: 'paquet', paquets: 'paquet', cart: 'carton', cartn: 'carton' };
    if (M[k]) return M[k];
    if (k.length > 3 && k.slice(-1) === 's') k = k.slice(0, -1);
    return k;
  };
  function lev(a, b) {
    const d = [];
    for (let i = 0; i <= a.length; i++) { d[i] = [i]; }
    for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return d[a.length][b.length];
  }
  function findProd(name, u, pr, q) {
    const k = nn(name);
    const ex = PO.prods.filter(x => nn(x.name) === k);
    let c = ex.length ? ex : PO.prods.filter(x => { const y = nn(x.name); return y.length >= 3 && k.length >= 3 && (y.indexOf(k) > -1 || k.indexOf(y) > -1); });
    const fz = !ex.length;
    const hasU = x => Object.keys(x.prices || {}).some(z => canon(z) === canon(u));
    if (c.length > 1) {
      const h = c.filter(hasU); if (h.length) c = h;
      if (c.length > 1) {
        const bp = c.filter(x => Object.keys(x.prices || {}).some(z => canon(z) === canon(u) && (x.prices[z] === pr || x.prices[z] * q === pr)));
        if (bp.length) c = bp;
      }
    }
    if (c.length === 1) return { p: c[0], fz: fz };
    if (c.length > 1) return { amb: c.map(x => x.name) };
    let best = null, bd = 99, tie = false;
    PO.prods.forEach(x => { const d = lev(nn(x.name), k); if (d < bd) { bd = d; best = x; tie = false; } else if (d === bd) tie = true; });
    if (best && !tie && bd <= Math.max(1, Math.floor(k.length * 0.2))) return { p: best, fz: true };
    return null;
  }
  const priceOf = t => { let v = String(t).replace(/\s/g, ''); if (/^\d{1,3}([.,]\d{3})+$/.test(v)) v = v.replace(/[.,]/g, ''); return parseFloat(v.replace(',', '.')); };
  function parseMessage(txt) {
    const info = {}, lines = [], free = []; let g;
    const raw = String(txt || '').replace(/\r/g, '').split('\n').map(x => x.replace(/\s+/g, ' ').trim()).filter(Boolean);
    const joined = [];
    raw.forEach(l => {
      if (/^\d[\d. ]*\s*ar$/i.test(l) && joined.length && !/ar$/i.test(joined[joined.length - 1])) joined[joined.length - 1] += ' ' + l; else joined.push(l);
    });
    joined.forEach(l => {
      const m = l.match(/^(client|secteur|t[ée]l(?:[ée]phone)?|e-?mail|adresse|commentaire|position)\s*:\s*(.*)$/i);
      if (m) { const k = nn(m[1]); info[k.indexOf('tel') === 0 ? 'tel' : (k.indexOf('mail') > -1 ? 'mail' : k)] = m[2].trim(); return; }
      if (/^total\s*:/i.test(l)) return;
      const q = l.match(/^(.+)\s+(\d+)\s*([^\d\s]+)\s+(\d(?:[\d .,]*\d)?)\s*(?:ar(?:iary)?\.?)?$/i);
      /* format 2 : « Allumette 46 200 crt 1 » = nom, prix, unité, quantité */
      const b = l.match(/^(.+?)\s+(\d{1,3}(?:\s\d{3})+|\d+)\s+([^\d\s]+)\s+(\d+)$/);
      const endsAr = /ar(?:iary)?\.?$/i.test(l);
      if (b && !endsAr && (!q || priceOf(q[4]) < 100)) lines.push({ n: b[1].trim(), q: parseInt(b[4], 10), u: b[3], pr: priceOf(b[2]), raw: l });
      else if (q) lines.push({ n: q[1].trim(), q: parseInt(q[2], 10), u: q[3], pr: priceOf(q[4]), raw: l });
      else if ((g = l.match(/^(.*?[^\d\s])\s*(\d+)\s*(pqts?|ptq|pkt|crt|ctn|paquets?|cartons?|sacs?|balles?)\.?\s+(\d(?:[\d .,]*\d)?)\s*(?:ar(?:iary)?\.?)?$/i))) lines.push({ n: g[1].trim(), q: parseInt(g[2], 10), u: g[3], pr: priceOf(g[4]), raw: l });
      else if ((g = l.match(/^(.*?[^\d\s])\s*(\d+)\s*(pqts?|ptq|pkt|crt|ctn|paquets?|cartons?|sacs?|balles?)\.?$/i))) lines.push({ n: g[1].trim(), q: parseInt(g[2], 10), u: g[3], pr: null, raw: l });
      else if (endsAr && /\d/.test(l)) lines.push({ raw: l, bad: true });
      else if (/\d/.test(l) && /\b(pqt|ptq|pkt|paquets?|crt|ctn|cartons?|sacs?|pcs?|kg)\b/i.test(l)) lines.push({ raw: l, bad: true });
      else free.push(l);
    });
    /* lignes libres : téléphone, puis « client secteur » */
    const secs = [...new Set(PO.clients.map(c => c.s).concat(PO.orders.map(o => o.secteur)).filter(Boolean))];
    free.forEach(l => {
      if (/^\+?\d[\d .]{7,}$/.test(l)) { if (!info.tel) info.tel = l; return; }
      if (!info.client) {
        const w = l.split(' '), wn = w.map(nn);
        let best = null;
        secs.forEach(sc => {
          const sw = nn(sc).split(' ');
          if (sw.length < w.length && sw.every((x, i) => x === wn[wn.length - sw.length + i]) && (!best || sw.length > best.n)) best = { n: sw.length, s: sc };
        });
        if (best) { info.client = w.slice(0, w.length - best.n).join(' '); if (!info.secteur) info.secteur = best.s; return; }
        const parts = l.split(/\s*[,;|–-]\s*/).filter(Boolean);
        if (parts.length === 2) { info.client = parts[0]; if (!info.secteur) info.secteur = parts[1]; return; }
        info.client = l; return;
      }
      info.commentaire = (info.commentaire ? info.commentaire + ' ' : '') + l;
    });
    return { info: info, lines: lines };
  }
  /* Le message collé devient un tableau de lignes et de colonnes : les lignes reconnues sont prêtes,
     les autres sont à corriger par vous (choisir l'article et l'unité de votre tableau, ou supprimer la ligne). */
  let IMP = null;
  const TYPES = [['client', 'Client'], ['secteur', 'Secteur'], ['tel', 'Téléphone'], ['adr', 'Adresse'], ['mail', 'E-mail'], ['pos', 'Position'], ['note', 'Commentaire'], ['art', 'Article'], ['skip', 'Ignorer']];
  /* Une ligne d'article ? Renvoie {n, q, u, pr} ou null. Formats : « Farine 1 sac 156000 ar », « Allumette 46 200 crt 1 », « Verre raha5pqt 1900 », « Premium tofees 3pqt » */
  function artOf(l) {
    let g;
    const q = l.match(/^(.+)\s+(\d+)\s*([^\d\s]+)\s+(\d(?:[\d .,]*\d)?)\s*(?:ar(?:iary)?\.?)?$/i);
    const b = l.match(/^(.+?)\s+(\d{1,3}(?:\s\d{3})+|\d+)\s+([^\d\s]+)\s+(\d+)$/);
    const endsAr = /ar(?:iary)?\.?$/i.test(l);
    if (b && !endsAr && (!q || priceOf(q[4]) < 100)) return { n: b[1].trim(), q: parseInt(b[4], 10), u: b[3], pr: priceOf(b[2]) };
    if (q) return { n: q[1].trim(), q: parseInt(q[2], 10), u: q[3], pr: priceOf(q[4]) };
    if ((g = l.match(/^(.*?[^\d\s])\s*(\d+)\s*(pqts?|ptq|pkt|crt|ctn|paquets?|cartons?|sacs?|balles?)\.?\s+(\d(?:[\d .,]*\d)?)\s*(?:ar(?:iary)?\.?)?$/i))) return { n: g[1].trim(), q: parseInt(g[2], 10), u: g[3], pr: priceOf(g[4]) };
    if ((g = l.match(/^(.*?[^\d\s])\s*(\d+)\s*(pqts?|ptq|pkt|crt|ctn|paquets?|cartons?|sacs?|balles?)\.?$/i))) return { n: g[1].trim(), q: parseInt(g[2], 10), u: g[3], pr: null };
    if ((g = l.match(/^(.+?)\s+(\d(?:[\d .,]*\d)?)\s+(\d+)\s*(pqts?|ptq|pkt|crt|ctn|cart\w*|paquets?|cartons?|sacs?|balles?)\.?$/i))) return { n: g[1].trim(), q: parseInt(g[3], 10), u: g[4], pr: priceOf(g[2]) };
    if ((g = l.match(/^(.+?)\s+(pqts?|ptq|pkt|crt|ctn|cart\w*|paquets?|cartons?|sacs?|balles?)\s*(\d+)\s+(\d(?:[\d .,]*\d)?)$/i))) return { n: g[1].trim(), q: parseInt(g[3], 10), u: g[2], pr: priceOf(g[4]) };
    return null;
  }
  /* Le message est gardé ligne par ligne, dans l'ordre, sans rien changer au texte. Chaque ligne reçoit seulement un type proposé (modifiable). */
  function parseLines(txt) {
    const raw = String(txt || '').replace(/\r/g, '').split('\n').map(x => x.replace(/\s+/g, ' ').trim()).filter(Boolean);
    const joined = [];
    raw.forEach(l => { if (/^\d[\d. ]*\s*ar$/i.test(l) && joined.length && !/ar$/i.test(joined[joined.length - 1])) joined[joined.length - 1] += ' ' + l; else joined.push(l); });
    const out = []; let hasClient = false;
    joined.forEach(l => {
      const m = l.match(/^(client|secteur|t[ée]l(?:[ée]phone)?|e-?mail|adresse|commentaire|position)\s*:\s*(.*)$/i);
      if (m) {
        const k = nn(m[1]), t = k.indexOf('tel') === 0 ? 'tel' : (k.indexOf('mail') > -1 ? 'mail' : { client: 'client', secteur: 'secteur', adresse: 'adr', commentaire: 'note', position: 'pos' }[k]);
        if (t === 'client') hasClient = true;
        out.push({ txt: l, t: t }); return;
      }
      if (/^total\s*:/i.test(l)) { out.push({ txt: l, t: 'skip' }); return; }
      const a = artOf(l);
      if (a) { out.push(Object.assign({ txt: l, t: 'art' }, a)); return; }
      if (/\d/.test(l) && (/ar(?:iary)?\.?$/i.test(l) || /\b(pqt|ptq|pkt|paquets?|crt|ctn|cartons?|sacs?|pcs?|kg)\b/i.test(l))) { out.push({ txt: l, t: 'art', n: l, q: 1, u: '', pr: null }); return; }
      if (/^\+?\d[\d .]{7,}$/.test(l)) { out.push({ txt: l, t: 'tel' }); return; }
      if (/^https?:\/\//i.test(l)) { out.push({ txt: l, t: 'pos' }); return; }
      if (!hasClient) { hasClient = true; out.push({ txt: l, t: 'client' }); return; }
      out.push({ txt: l, t: 'note' });
    });
    return out;
  }
  function matchLine(l) {
    if (l.t !== 'art') return l;
    l.pi = -1; l.c = ''; l.fz = false;
    if (l.u && l.n) {
      const f = findProd(l.n, l.u, l.pr, l.q);
      if (f && f.p) { l.pi = PO.prods.indexOf(f.p); l.c = Object.keys(f.p.prices || {}).find(k => canon(k) === canon(l.u)) || ''; l.fz = !!f.fz; }
    }
    return l;
  }
  function buildImport(txt) { const lines = parseLines(txt).map(matchLine); return { lines: lines, rows: lines.filter(l => l.t === 'art') }; }
  const impStat = r => r.t !== 'art' ? 'ok' : ((r.pi < 0 || !r.c || !(r.q > 0)) ? 'bad' : (r.fz ? 'warn' : 'ok'));
  const lval = l => String(l.txt || '').replace(/^(client|secteur|t[ée]l(?:[ée]phone)?|e-?mail|adresse|commentaire|position)\s*:\s*/i, '').trim();
  function impInfo(d) {
    const i = {};
    d.lines.forEach(l => { if (l.t === 'art' || l.t === 'skip') return; const v = lval(l); if (!v) return; i[l.t] = (l.t === 'note' && i.note) ? i.note + ' ' + v : (i[l.t] || v); });
    return i;
  }
  const impClean = d => { const a = d.lines.filter(l => l.t === 'art'), i = impInfo(d); return a.length && a.every(r => impStat(r) === 'ok') && i.client && i.secteur; };
  function applyImport() {
    const qty = {}, i = impInfo(IMP);
    IMP.lines.forEach(r => { if (r.t !== 'art') return; const p = PO.prods[r.pi]; if (p && r.c && r.q > 0) { (qty[p.name] = qty[p.name] || {})[r.c] = ((qty[p.name][r.c]) | 0) + r.q; } });
    PO.qty = qty;
    const f = F(), keep = IMP.date || f.date || todayISO();
    Object.keys(f).forEach(k => { delete f[k]; });
    f.date = keep; PO.loc = null;
    ['client', 'secteur', 'tel', 'mail', 'adr', 'note'].forEach(k => { if (i[k]) f[k] = i[k]; });
    if (i.pos) { const l = parseLoc(i.pos); if (l) PO.loc = l; }
    lsave(); head(); IMP = null;
  }
  async function saveInfo() {
    const txt = IMP.lines.map(l => String(l.txt || '').trim()).filter(Boolean).join('\n');
    if (!txt) { toast('Message vide'); return false; }
    return pushInfo(txt, IMP.date, IMP.heure, PO.srcKey);
  }
  async function pushInfo(txt, date, heure, src) {
    const doc = { sellerId: PO.uid, shopName: (App.shop && App.shop.name) || '', date: date || todayISO(), heure: heure || hm(new Date()), texte: txt, src: src || '', t: stamp() };
    try {
      const ref = await db.collection(IC).add(doc);
      (PO.infos = PO.infos || []).unshift(Object.assign({ id: ref.id }, doc));
      return true;
    } catch (e) { toast('Impossible de garder l\'info : ' + e.message); return false; }
  }
  const impDrop = () => { IMP = null; PO.imHeure = null; PO.srcKey = null; PO.srcFrom = null; };
  const newLine = () => ({ txt: '', t: 'art', n: '', q: 1, u: '', pr: null, pi: -1, c: '', fz: false });
  function renderReview(el) {
    const d = IMP, nbad = d.lines.filter(r => impStat(r) === 'bad').length;
    const bgs = { bad: 'rgba(200,70,40,.13)', warn: 'rgba(230,170,0,.16)', ok: '' };
    const cls = PO.clients.slice().sort((a, b) => String(a.n || '').localeCompare(String(b.n || ''), 'fr'));
    const secs = [...new Set(PO.clients.map(c => c.s).concat(PO.orders.map(o => o.secteur)).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'fr'));
    const td = 'padding:4px;vertical-align:top';
    const rowsHtml = d.lines.map((r, k) => {
      const art = r.t === 'art', p = art ? PO.prods[r.pi] : null, conds = p ? Object.keys(p.prices || {}) : [];
      let corr = '';
      if (art) corr = '<select data-k="p" style="min-width:190px"><option value="-1">— choisir un article —</option>' + PO.prods.map((x, j) => '<option value="' + j + '"' + (j === r.pi ? ' selected' : '') + '>' + esc(x.name) + '</option>').join('') + '</select>';
      else if (r.t === 'client') corr = '<select data-k="cl" style="min-width:190px"><option value="">— clients connus —</option>' + cls.map((c, j) => '<option value="' + j + '">' + esc((c.n || '') + (c.s ? ' · ' + c.s : '')) + '</option>').join('') + '</select>';
      else if (r.t === 'secteur') corr = '<select data-k="sc" style="min-width:190px"><option value="">— secteurs connus —</option>' + secs.map(s => '<option value="' + esc(s) + '">' + esc(s) + '</option>').join('') + '</select>';
      return '<tr data-i="' + k + '" style="border-bottom:1px solid var(--line);background:' + bgs[impStat(r)] + (r.t === 'skip' ? ';opacity:.55' : '') + '">' +
        '<td style="' + td + '"><input data-k="txt" value="' + esc(r.txt) + '" style="min-width:190px;width:100%" placeholder="(ligne vide : écrivez ici)"></td>' +
        '<td style="' + td + '"><select data-k="t">' + TYPES.map(t => '<option value="' + t[0] + '"' + (t[0] === r.t ? ' selected' : '') + '>' + t[1] + '</option>').join('') + '</select></td>' +
        '<td style="' + td + '">' + corr + '</td>' +
        '<td style="' + td + '">' + (art ? '<select data-k="c"><option value="">—</option>' + conds.map(c => '<option' + (c === r.c ? ' selected' : '') + '>' + esc(c) + '</option>').join('') + '</select>' : '') + '</td>' +
        '<td style="' + td + '">' + (art ? '<input data-k="q" type="number" min="1" value="' + r.q + '" style="width:64px">' : '') + '</td>' +
        '<td style="' + td + ';font-size:13px">' + (art && p && r.c ? fmt(p.prices[r.c]) + ' Ar' : '') + ((art && r.pr != null && p && r.c && p.prices[r.c] !== r.pr) ? '<div class="meta">message : ' + fmt(r.pr) + '</div>' : '') + '</td>' +
        '<td style="' + td + ';white-space:nowrap"><button type="button" class="btn small alt" data-k="ins" title="Insérer une ligne dessous">＋</button> <button type="button" class="btn small danger" data-k="x" title="Supprimer la ligne">✕</button></td></tr>';
    }).join('');
    el.innerHTML = '<div class="po-sticky2"><b>Importation à vérifier</b><div class="meta">' + d.lines.length + ' ligne(s)' + (nbad ? ' · ' + nbad + ' à corriger' : ' · tout est prêt') + '</div>' +
      (QUEUE ? '<div class="meta">Commande ' + (QUEUE.i + 1) + ' sur ' + QUEUE.items.length + ' · du ' + shortDate(d.date) + ' à ' + (d.heure || '') + ' · ' + QUEUE.saved + ' enregistrée(s)</div>' : '') +
      '<div class="actions" style="gap:8px"><button class="btn small" id="im-ok">Enregistrer la commande</button><button class="btn small alt" id="im-no">' + (QUEUE ? 'Passer' : 'Annuler') + '</button>' + (QUEUE ? '<button class="btn small alt" id="im-stop">Arrêter</button>' : '') + '<button class="btn small alt" id="im-info">Garder comme info</button></div></div>' +
      '<div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;min-width:760px"><thead><tr style="text-align:left;font-size:13px"><th>Ligne (texte reçu)</th><th>Type</th><th>Correction</th><th>Unité</th><th>Qté</th><th>Prix</th><th></th></tr></thead><tbody>' + rowsHtml + '</tbody></table></div>' +
      '<div class="actions"><button class="btn small alt" id="im-add">+ Ajouter une ligne</button></div>' +
      '<p class="hint">Chaque ligne du message est gardée telle quelle : vous pouvez la modifier. « Type » dit à quoi sert la ligne (client, secteur, article…). « Correction » propose les clients, secteurs ou articles connus. Rouge : article à choisir. ＋ insère une ligne, ✕ la supprime.</p>';
    const redraw = () => { const y = window.scrollY; renderReview(el); window.scrollTo(0, y); };
    const idx = t => { const tr = t.closest('tr[data-i]'); return tr ? +tr.dataset.i : -1; };
    el.oninput = e => {
      if (!IMP) return;
      const t = e.target, i = idx(t); if (i < 0) return;
      if (t.dataset.k === 'txt') IMP.lines[i].txt = t.value;
      else if (t.dataset.k === 'q') IMP.lines[i].q = Math.max(1, parseInt(t.value, 10) || 1);
    };
    el.onchange = e => {
      if (!IMP) return;
      const t = e.target, i = idx(t); if (i < 0) return;
      const r = IMP.lines[i], k = t.dataset.k;
      if (k === 'txt') { if (r.t === 'art' && r.pi < 0) { const a = artOf(r.txt); if (a) { Object.assign(r, a); matchLine(r); redraw(); } } }
      else if (k === 't') {
        r.t = t.value;
        if (r.t === 'art') { const a = r.txt ? artOf(r.txt) : null; Object.assign(r, a || { n: r.txt, q: 1, u: '', pr: null }); matchLine(r); }
        redraw();
      } else if (k === 'p') {
        r.pi = +t.value; const p = PO.prods[r.pi];
        if (p) { const cs = Object.keys(p.prices || {}); r.c = cs.find(z => canon(z) === canon(r.u)) || (cs.length === 1 ? cs[0] : ''); r.fz = false; } else r.c = '';
        redraw();
      } else if (k === 'c') { r.c = t.value; r.fz = false; redraw(); }
      else if (k === 'cl') {
        const c = cls[+t.value]; if (!c) return;
        r.txt = c.n || '';
        const add = (ty, v) => { if (v && !IMP.lines.some(z => z.t === ty && lval(z))) IMP.lines.splice(i + 1, 0, { txt: v, t: ty }); };
        add('tel', c.tel); add('secteur', c.s);
        redraw();
      } else if (k === 'sc') { if (t.value) { r.txt = t.value; redraw(); } }
    };
    el.onclick = e => {
      if (!IMP) return;
      const bt = e.target.closest('button[data-k]');
      if (bt && bt.dataset.k === 'x') {
        IMP.lines.splice(idx(bt), 1);
        if (!IMP.lines.length) { if (QUEUE) qSkip(); else { impDrop(); body(); } } else redraw();
        return;
      }
      if (bt && bt.dataset.k === 'ins') { IMP.lines.splice(idx(bt) + 1, 0, newLine()); redraw(); return; }
      if (e.target.closest('#im-add')) { IMP.lines.push(newLine()); redraw(); return; }
      if (e.target.closest('#im-stop')) { qStop(); return; }
      if (e.target.closest('#im-info')) { saveInfo().then(ok => { if (!ok) return; if (QUEUE) { QUEUE.infos = (QUEUE.infos || 0) + 1; QUEUE.i++; IMP = null; PO.imHeure = null; PO.srcKey = null; qNext(); } else { impDrop(); toast('Gardé dans Feuilles, « Informations reçues »'); body(); } }); return; }
      if (e.target.closest('#im-no')) { if (QUEUE) { qSkip(); return; } impDrop(); body(); return; }
      if (e.target.closest('#im-ok')) {
        const bad = IMP.lines.filter(r => impStat(r) === 'bad').length;
        if (bad) { toast(bad + ' ligne(s) à corriger (article) ou à supprimer (✕)'); return; }
        if (!IMP.lines.some(r => r.t === 'art')) { toast('Aucun article dans cette commande'); return; }
        const i = impInfo(IMP);
        if (!i.client || !i.secteur) { toast('Il faut une ligne de type Client et une de type Secteur (menu « Type »)'); return; }
        applyImport(); validate().then(ok => { if (QUEUE) { if (ok) qNext(); else qStop(); } });
      }
    };
  }
  function bindPaste(el) {
    bindWa();
    const b = $('#po-imp'); if (!b) return;
    b.onclick = () => {
      const t = $('#po-paste').value;
      if (!t.trim()) { toast('Collez d\'abord le message'); return; }
      const d = buildImport(t);
      if (!d.rows.length) { impRes = 'Aucune ligne d\'article trouvée dans ce message.'; body(); const ta = $('#po-paste'); if (ta) ta.value = t; return; }
      impRes = ''; IMP = d;
      if (impClean(d)) { applyImport(); validate(); return; }
      body();
    };
  }

  /* ---------- Importer un fichier « Exporter la discussion » de WhatsApp ---------- */
  let QUEUE = null, WA = null;
  function waCard() {
    return '<div class="card"><h2>Importer une discussion WhatsApp</h2>' +
      '<p class="hint">Dans WhatsApp : ⋮ → Plus → Exporter la discussion → Sans médias, puis choisissez ici le ou les fichiers. Vous voyez alors tous les messages, avec la même recherche et les mêmes menus que le registre de l\'administratrice. Chaque message peut être modifié, puis devenir une commande ou une info.</p>' +
      '<input type="file" id="wa-file" multiple accept=".zip,.txt,application/zip,application/x-zip-compressed,text/plain,application/octet-stream">' +
      (WA && WA.msg ? '<div class="meta">' + esc(WA.msg) + '</div>' : '') + '</div>';
  }
  /* Déjà traité : commande enregistrée (même clé, ou ancienne commande de même date et heure), ou info gardée */
  const sigOf = (list, nameOf, unitOf, qOf) => { const m = {}; list.forEach(l => { const k = nn(nameOf(l)) + '|' + canon(unitOf(l)); m[k] = (m[k] || 0) + qOf(l); }); return Object.keys(m).sort().map(k => k + '|' + m[k]).join('#'); };
  function itemSig(it) {
    if (it._sig === undefined) {
      const a = buildImport(it.text).lines.filter(l => l.t === 'art');
      it._sig = (a.length && a.every(l => l.pi >= 0 && l.c)) ? sigOf(a, l => PO.prods[l.pi].name, l => l.c, l => l.q) : '';
    }
    return it._sig;
  }
  /* Une commande déjà enregistrée est reconnue par sa clé, ou par son contenu (mêmes articles, unités et quantités le même jour), même si le message a été modifié depuis */
  const isDone = it => PO.orders.some(o => o.src === it.key || (!o.src && o.date === it.date && o.heure === it.heure)) || (PO.infos || []).some(x => x.src === it.key) ||
    (!!itemSig(it) && PO.orders.some(o => o.date === it.date && (o.lines || []).length && sigOf(o.lines, l => l.n, l => l.u, l => l.q) === itemSig(it)));
  /* ----- Les messages importés : liste, filtres et cartes modifiables (comme chez l'administratrice) ----- */
  const MOIS_ = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Aoû', 'Sep', 'Oct', 'Nov', 'Déc'];
  const dmy = d => { const p = String(d || '').split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : ''; };
  const moisT = k => { const m = /^(\d{4})-(\d{2})$/.exec(k); return m ? MOIS_[+m[2] - 1] + ' ' + m[1] : k; };
  const WAKIND = m => { if (!m._k) m._k = { cmd: buildImport(m.text).rows.length > 0, pos: /https?:\/\/\S+/.test(m.text) }; return m._k; };
  function waList() {
    const w = nn(WA.q).split(' ').filter(Boolean);
    return WA.msgs.map((m, i) => ({ m: m, i: i })).filter(o => {
      const m = o.m, k = WAKIND(m);
      if (WA.per && m.from !== WA.per) return false;
      if (WA.grp && m.g !== WA.grp) return false;
      if (WA.mois && m.date.slice(0, 7) !== WA.mois) return false;
      if (WA.jour && m.date !== WA.jour) return false;
      if (WA.typ === 'cmd' && !k.cmd) return false;
      if (WA.typ === 'pos' && !k.pos) return false;
      if (WA.typ === 'aut' && (k.cmd || k.pos)) return false;
      const dn = isDone(m); if (WA.st === 'todo' && dn) return false; if (WA.st === 'done' && !dn) return false;
      if (w.length) { const t = nn(m.text + ' ' + m.from + ' ' + m.g + ' ' + dmy(m.date) + ' ' + m.heure); if (!w.every(x => t.indexOf(x) > -1)) return false; }
      return true;
    }).sort((a, b) => (b.m.date + b.m.heure).localeCompare(a.m.date + a.m.heure));
  }
  function waCardMsg(o) {
    const m = o.m, k = WAKIND(m), dn = isDone(m), nl = Math.min(10, m.text.split('\n').length + 1);
    const links = (m.text.match(/https?:\/\/\S+/g) || []).filter((x, i, a) => a.indexOf(x) === i).map((u, i) => '<a class="btn small alt" target="_blank" rel="noopener" href="' + esc(u) + '">📍 Lien ' + (i + 1) + '</a>').join(' ');
    return '<div class="card" style="margin:6px 0;' + (k.cmd ? 'background:rgba(60,160,80,.12);border-color:rgba(60,160,80,.5)' : '') + '">' +
      '<div class="meta"><b>' + esc(m.from) + '</b> · ' + dmy(m.date) + ' ' + esc(m.heure) + ' · ' + esc(m.g) + (k.cmd ? ' · <b>Commande</b>' : '') + (dn ? ' · <b>déjà traité</b>' : '') + '</div>' +
      '<textarea data-k="tx" data-i="' + o.i + '" rows="' + nl + '" style="width:100%;margin-top:4px">' + esc(m.text) + '</textarea>' +
      '<div class="actions" style="margin-top:6px">' + (dn ? '' : '<button class="btn small" data-a="cmd" data-i="' + o.i + '">Faire la commande</button><button class="btn small alt" data-a="info" data-i="' + o.i + '">Garder comme info</button>') + ' ' + links + '</div></div>';
  }
  function renderWa(el) {
    const cnt = f => { const c = {}; WA.msgs.forEach(m => { const v = f(m); if (v) c[v] = (c[v] || 0) + 1; }); return c; };
    const sel = (id, label, c, cur, fm, byCount) => { const ks = Object.keys(c).sort((a, b) => byCount ? (c[b] - c[a] || a.localeCompare(b, 'fr')) : b.localeCompare(a)); return '<select id="' + id + '"><option value="">' + label + '</option>' + ks.map(k => '<option value="' + esc(k) + '"' + (k === cur ? ' selected' : '') + '>' + esc(fm ? fm(k) : k) + ' (' + c[k] + ')</option>').join('') + '</select>'; };
    const opt = (id, list, cur) => '<select id="' + id + '">' + list.map(o => '<option value="' + o[0] + '"' + (o[0] === cur ? ' selected' : '') + '>' + o[1] + '</option>').join('') + '</select>';
    el.innerHTML = '<div class="po-sticky2"><b>Discussion importée</b><div class="meta" id="wa-cnt"></div>' +
      '<div class="actions" style="gap:8px"><button class="btn small" data-a="run" id="wa-run">Importer les commandes affichées</button><button class="btn small alt" data-a="close">Fermer</button></div></div>' +
      '<input id="wa-q" type="search" placeholder="Chercher : Mme Prisca, pizza, lalana…" value="' + esc(WA.q) + '" style="margin-top:6px">' +
      '<div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:6px">' +
      sel('wa-per', 'Toutes les personnes', cnt(m => m.from), WA.per, null, true) + sel('wa-grp', 'Tous les groupes', cnt(m => m.g), WA.grp, null, true) +
      sel('wa-mois', 'Tous les mois', cnt(m => m.date.slice(0, 7)), WA.mois, moisT, false) +
      opt('wa-typ', [['', 'Tous les types'], ['cmd', 'Commandes'], ['pos', 'Positions'], ['aut', 'Autres messages']], WA.typ) +
      sel('wa-jsel', 'Toutes les dates', cnt(m => m.date), WA.jour, dmy, false) +
      '<input id="wa-jour" type="date" value="' + esc(WA.jour) + '" title="Choisir un jour dans le calendrier">' +
      opt('wa-st', [['todo', 'À traiter'], ['done', 'Déjà traitées'], ['all', 'Toutes']], WA.st) +
      '<label class="btn small alt" style="text-align:center">Ajouter un fichier<input type="file" id="wa-add" multiple style="display:none" accept=".zip,.txt,application/zip,application/x-zip-compressed,text/plain,application/octet-stream"></label></div>' +
      '<div id="wa-list" style="margin-top:6px"></div>';
    const drawList = () => {
      const L = waList(), shown = L.slice(0, WA.n), run = L.filter(o => WAKIND(o.m).cmd && !isDone(o.m)).length;
      $('#wa-cnt').textContent = L.length + ' message(s) sur ' + WA.msgs.length;
      const rb = $('#wa-run'); rb.textContent = 'Importer les ' + run + ' commande(s) affichée(s)'; rb.disabled = !run;
      $('#wa-list').innerHTML = shown.map(waCardMsg).join('') + (L.length > shown.length ? '<div class="actions"><button class="btn small alt" data-a="more">Afficher plus (' + (L.length - shown.length) + ')</button></div>' : '') || '<div class="empty">Aucun message avec ces choix.</div>';
    };
    drawList();
    el.oninput = e => {
      const t = e.target;
      if (t.id === 'wa-q') { WA.q = t.value; WA.n = 100; drawList(); return; }
      if (t.dataset.k === 'tx') WA.msgs[+t.dataset.i].text = t.value;
    };
    el.onchange = e => {
      const t = e.target, k = { 'wa-per': 'per', 'wa-grp': 'grp', 'wa-mois': 'mois', 'wa-typ': 'typ', 'wa-st': 'st', 'wa-jour': 'jour', 'wa-jsel': 'jour' }[t.id];
      if (k) { WA[k] = t.value; WA.n = 100; if (k === 'jour') { const a = $('#wa-jour'), b = $('#wa-jsel'); if (a) a.value = WA.jour; if (b) b.value = WA.jour; } drawList(); return; }
      if (t.id === 'wa-add') { waLoad([...(t.files || [])]).then(() => body()).catch(err => toast('Fichier illisible : ' + err.message)); return; }
      if (t.dataset.k === 'tx') { const m = WA.msgs[+t.dataset.i]; m._k = null; m._sig = undefined; drawList(); }
    };
    el.onclick = e => {
      const b = e.target.closest('button[data-a]'); if (!b) return;
      const a = b.dataset.a, m = WA.msgs[+b.dataset.i];
      if (a === 'close') { WA = null; body(); return; }
      if (a === 'more') { WA.n += 100; drawList(); return; }
      if (a === 'info') { pushInfo(m.text.trim(), m.date, m.heure, m.key).then(ok => { if (ok) { toast('Gardé dans Feuilles, « Informations reçues »'); drawList(); } }); return; }
      if (a === 'cmd') {
        const d = buildImport(m.text); d.date = m.date; d.heure = m.heure; if (!d.lines.length) d.lines.push(newLine());
        QUEUE = null; IMP = d; PO.imHeure = m.heure; PO.srcKey = m.key; PO.srcFrom = m.from; body(); window.scrollTo(0, 0); return;
      }
      if (a === 'run') {
        const items = waList().filter(o => WAKIND(o.m).cmd && !isDone(o.m)).map(o => ({ key: o.m.key, date: o.m.date, heure: o.m.heure, text: o.m.text, from: o.m.from })).sort((x, y) => (x.date + x.heure).localeCompare(y.date + y.heure));
        if (!items.length) return;
        QUEUE = { items: items, i: 0, saved: 0, skipped: 0 }; qNext();
      }
    };
  }
  async function waLoad(files) {
    if (!WA || !WA.msgs) WA = { msgs: [], q: '', per: '', grp: '', mois: '', typ: '', jour: '', st: 'todo', n: 100, msg: '' };
    const seen = new Set(WA.msgs.map(m => m.key + '|' + m.from + '|' + m.g)); let lus = 0, neufs = 0;
    for (const f of files) {
      const buf = await f.arrayBuffer(), u = new Uint8Array(buf);
      const txt = (u[0] === 0x50 && u[1] === 0x4b) ? await unzipText(buf) : new TextDecoder('utf-8').decode(buf);
      const g = String(f.name).replace(/\.(zip|txt)$/i, '').replace(/\s*\(\d+\)\s*$/, '').replace(/^Discussion WhatsApp avec\s*/i, '').replace(/^WhatsApp Chat with\s*/i, '').trim() || 'WhatsApp';
      parseChat(txt).forEach(m => {
        lus++; const text = String(m.text || '').trim(); if (!text) return;
        const x = { key: 'wa:' + m.date + ' ' + m.heure + ' ' + hash(m.text), date: m.date, heure: m.heure, from: String(m.from || '').replace(/^~\s*/, '').trim() || '(inconnu)', g: g, text: text };
        const sk = x.key + '|' + x.from + '|' + x.g; if (seen.has(sk)) return; seen.add(sk); WA.msgs.push(x); neufs++;
      });
    }
    WA.msg = lus + ' message(s) lus · ' + neufs + ' nouveau(x)' + (WA.msgs.length ? '' : ' — aucun message trouvé dans ce fichier');
  }
  async function unzipText(buf) {
    const v = new DataView(buf), u = new Uint8Array(buf); let e = -1;
    for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 70000); i--) if (v.getUint32(i, true) === 0x06054b50) { e = i; break; }
    if (e < 0) throw new Error('fichier zip illisible');
    const n = v.getUint16(e + 10, true); let p = v.getUint32(e + 16, true);
    for (let k = 0; k < n; k++) {
      if (v.getUint32(p, true) !== 0x02014b50) break;
      const meth = v.getUint16(p + 10, true), csz = v.getUint32(p + 20, true), nl = v.getUint16(p + 28, true), xl = v.getUint16(p + 30, true), cl = v.getUint16(p + 32, true), lo = v.getUint32(p + 42, true);
      const name = new TextDecoder().decode(u.subarray(p + 46, p + 46 + nl));
      p += 46 + nl + xl + cl;
      if (!/\.txt$/i.test(name)) continue;
      const ds = lo + 30 + v.getUint16(lo + 26, true) + v.getUint16(lo + 28, true), data = u.subarray(ds, ds + csz);
      if (meth === 0) return new TextDecoder('utf-8').decode(data);
      const st = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
      return new TextDecoder('utf-8').decode(await new Response(st).arrayBuffer());
    }
    throw new Error('aucun texte dans le zip');
  }
  function hash(t) { let h = 5381; for (let i = 0; i < t.length; i++) h = ((h * 33) ^ t.charCodeAt(i)) >>> 0; return h.toString(36); }
  function parseChat(txt) {
    const re = /^\[?(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?,?\s+(\d{1,2})[:h.](\d{2})(?::\d{2})?\]?\s*(?:-\s*)?([^:\n]{1,60}?):\s?(.*)$/;
    const out = []; let cur = null; const now = new Date();
    String(txt || '').replace(/\r/g, '').replace(/[\u200e\u200f\u202f]/g, ' ').split('\n').forEach(l => {
      const m = l.match(re);
      if (m) {
        let y = m[3] ? +m[3] : now.getFullYear(); if (y < 100) y += 2000;
        let dt = new Date(y, +m[2] - 1, +m[1]); if (!m[3] && dt > new Date(now.getTime() + 86400000)) { y--; dt = new Date(y, +m[2] - 1, +m[1]); }
        cur = { date: y + '-' + p2(+m[2]) + '-' + p2(+m[1]), heure: p2(+m[4]) + ':' + m[5], from: m[6].trim(), text: m[7] };
        out.push(cur);
      } else if (cur) cur.text += '\n' + l;
    });
    return out;
  }
  function bindWa() {
    const fi = $('#wa-file'); if (!fi) return;
    fi.onchange = () => {
      const fs_ = [...(fi.files || [])]; if (!fs_.length) return;
      waLoad(fs_).then(() => body()).catch(e => { WA = { msgs: [], msg: 'Fichier illisible : ' + e.message }; body(); });
    };
  }
  function qStop() { const q = QUEUE; QUEUE = null; IMP = null; PO.imHeure = null; PO.srcKey = null; PO.srcFrom = null; if (q) toast(q.saved + ' commande(s) enregistrée(s), ' + (q.items.length - q.i) + ' non faite(s)'); body(); }
  function qSkip() { QUEUE.i++; QUEUE.skipped++; IMP = null; qNext(); }
  async function qNext() {
    while (QUEUE && QUEUE.i < QUEUE.items.length) {
      const it = QUEUE.items[QUEUE.i];
      if (isDone(it)) { QUEUE.i++; continue; }
      const d = buildImport(it.text); d.date = it.date; d.heure = it.heure;
      if (!d.rows.length) { QUEUE.i++; continue; }
      IMP = d; PO.imHeure = it.heure; PO.srcKey = it.key; PO.srcFrom = it.from || '';
      PO.tab = 'commande'; draw(); window.scrollTo(0, 0); return;
    }
    if (QUEUE) { const q = QUEUE; QUEUE = null; IMP = null; PO.imHeure = null; PO.srcKey = null; PO.hq = ''; PO.hf = 'all'; toast(q.saved + ' commande(s) importée(s)' + (q.infos ? ', ' + q.infos + ' info(s) gardée(s)' : '') + (q.skipped ? ', ' + q.skipped + ' passée(s)' : '')); go('feuilles'); }
  }
  function orderMeta() {
    const f = F();
    return { date: f.date || todayISO(), client: (f.client || '').trim(), secteur: (f.secteur || '').trim(), tel: (f.tel || '').trim(), mail: (f.mail || '').trim(), adr: (f.adr || '').trim(), note: (f.note || '').trim(), loc: PO.loc };
  }
  let busy = false;
  async function validate() {
    if (busy) return false;
    const m = orderMeta(), rs = rows();
    if (!m.client || !m.secteur) { toast('Remplissez le secteur et le client'); go('client'); return false; }
    if (!rs.length) { toast('Aucun article'); return false; }
    busy = true;
    try {
      if (PO.orders.some(o => dupKey(o) && dupKey(o) === dupKey({ date: m.date, client: m.client, secteur: m.secteur, lines: rs }))) {
        PO.imHeure = null; PO.srcKey = null; PO.qty = {}; PO.video = null; PO.loc = null; PO.form = { secteur: m.secteur, date: todayISO() }; lsave(); busy = false;
        toast('Commande identique déjà enregistrée : pas de doublon');
        if (QUEUE) { QUEUE.i++; QUEUE.skipped++; return true; }
        go(WA && WA.msgs && WA.msgs.length ? 'commande' : 'feuilles'); return true;
      }
      const num = await nextNum();
      const doc = Object.assign({}, m, { num: num, heure: PO.imHeure || hm(new Date()), src: PO.srcKey || '', vendeur: PO.srcFrom || '', loc: m.loc || null, sellerId: PO.uid, shopName: (App.shop && App.shop.name) || '', lines: rs, total: sumRows(rs), hasVideo: !!PO.video, t: stamp() });
      const ref = await db.collection(OC).add(doc);
      const cid = PO.uid + '_' + (slug(m.client + '-' + m.secteur) || 'c');
      const cdoc = { sellerId: PO.uid, n: m.client, s: m.secteur, tel: m.tel, mail: m.mail, adr: m.adr, loc: m.loc || null, t: stamp() };
      const oldc = PO.clients.find(x => x.id === cid);
      if (oldc) { ['tel', 'mail', 'adr'].forEach(k => { if (!cdoc[k]) cdoc[k] = oldc[k] || ''; }); if (!cdoc.loc) cdoc.loc = oldc.loc || null; }
      await db.collection(CC).doc(cid).set(cdoc);
      const i = PO.clients.findIndex(x => x.id === cid); const nc = Object.assign({ id: cid }, cdoc);
      if (i > -1) PO.clients[i] = nc; else PO.clients.push(nc);
      PO.orders.unshift(Object.assign({ id: ref.id, tt: Date.now() }, doc));
      try { if (window.sheetPush) window.sheetPush('Commandes', window.sheetOrderRows(Object.assign({}, doc, { id: ref.id }))); } catch (e) {}
      if (PO.video) vdb.put(ref.id, PO.video);
      PO.qty = {}; PO.video = null; PO.loc = null; PO.form = { secteur: m.secteur, date: todayISO() }; lsave();
      PO.imHeure = null; PO.srcKey = null; PO.srcFrom = null; busy = false;
      if (QUEUE) { QUEUE.saved++; QUEUE.i++; toast('Commande enregistrée (' + QUEUE.saved + ')'); return true; }
      toast('Commande enregistrée'); PO.hq = ''; PO.hf = 'last'; if (WA && WA.msgs && WA.msgs.length) go('commande'); else go('feuilles');
      return true;
    } catch (e) { toast('Enregistrement impossible : ' + e.message); }
    busy = false; return false;
  }

  /* ---------- Onglet Feuilles : historique ---------- */
  const words = () => nrm(PO.hq).split(/\s+/).filter(Boolean);
  function hit(s) {
    let lo = PO.d1 || PO.d2, hi = PO.d2 || PO.d1;
    if (lo) { if (lo > hi) { const t = lo; lo = hi; hi = t; } const d = String(s.date || '').slice(0, 10); if (d < lo || d > hi) return false; }
    if (!PO.hq) return true;
    const pool = [s.client, s.vendeur, s.secteur, s.tel, s.mail, s.adr, s.note, s.date, shortDate(s.date), s.heure || ''].concat((s.lines || []).map(l => l.n));
    const t = nrm(pool.join(' | ')); return words().every(w => t.indexOf(w) > -1);
  }
  const matchLines = s => { const w = words(); return w.length ? s.lines.filter(l => { const t = nrm(l.n); return w.some(x => t.indexOf(x) > -1); }) : []; };
  const ks = o => Object.keys(o);
  const qtxt = o => ks(o).map(u => o[u] + ' ' + u + (o[u] > 1 ? 's' : '')).join(', ');
  const addQ = (o, l) => { o[l.u] = (o[l.u] || 0) + l.q; };
  function groups(list) {
    const g = {}, get = (k, init) => g[k] || (g[k] = Object.assign({ key: k, n: 0, total: 0, last: '' }, init()));
    list.forEach(s => {
      const tot = sumRows(s.lines), d = String(s.date).slice(0, 10);
      if (PO.hf === 'client') {
        const x = get(s.client || '(sans client)', () => ({ sect: {}, tel: {}, mail: {}, adr: {}, prod: {} }));
        x.n++; x.total += tot; if (d > x.last) x.last = d;
        [['sect', s.secteur], ['tel', s.tel], ['mail', s.mail], ['adr', s.adr]].forEach(p => { if (p[1]) x[p[0]][p[1]] = 1; });
        matchLines(s).forEach(l => addQ(x.prod[l.n] = x.prod[l.n] || {}, l));
      } else if (PO.hf === 'secteur') {
        const x = get(s.secteur || '(sans secteur)', () => ({ cl: {}, prod: {} }));
        x.n++; x.total += tot; if (d > x.last) x.last = d; x.cl[s.client || '(sans client)'] = 1;
        matchLines(s).forEach(l => addQ(x.prod[l.n] = x.prod[l.n] || {}, l));
      } else if (PO.hf === 'vendeur') {
        const x = get(s.vendeur || '(sans vendeur)', () => ({ cl: {}, sect: {}, prod: {} }));
        x.n++; x.total += tot; if (d > x.last) x.last = d; x.cl[s.client || '(sans client)'] = 1; if (s.secteur) x.sect[s.secteur] = 1;
        matchLines(s).forEach(l => addQ(x.prod[l.n] = x.prod[l.n] || {}, l));
      } else if (PO.hf === 'produit') {
        const ml = matchLines(s);
        (ml.length ? ml : s.lines).forEach(l => {
          const x = get(l.n, () => ({ q: {}, cl: {}, sect: {} }));
          x.n++; x.total += rowAmt(l); if (d > x.last) x.last = d; addQ(x.q, l); x.cl[s.client || '(sans client)'] = 1; if (s.secteur) x.sect[s.secteur] = 1;
        });
      } else get(s.id, () => ({ s }));
    });
    return Object.keys(g).map(k => g[k]).sort((a, b) => PO.hf === 'infos' ? byDate(a.s, b.s) : (b.n - a.n) || a.key.localeCompare(b.key));
  }
  let HG = [];
  function tSheets(el) {
    el.innerHTML = '<p class="hint">Chaque commande validée est enregistrée automatiquement.</p>' +
      '<input id="ph-q" type="search" placeholder="Rechercher : produit, client, secteur, téléphone, adresse…" value="' + esc(PO.hq) + '">' +
      '<select id="ph-sel" style="margin-top:8px">' + [['last', 'Dernière commande'], ['all', 'Toutes les commandes'], ['client', 'Par client'], ['secteur', 'Par secteur'], ['vendeur', 'Par vendeur'], ['produit', 'Par produit'], ['infos', 'Infos des commandes'], ['infomsg', 'Informations reçues']]
        .map(a => '<option value="' + a[0] + '"' + (PO.hf === a[0] ? ' selected' : '') + '>' + a[1] + '</option>').join('') + '</select>' +
      '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px"><label>Date du<input type="date" id="ph-d1" value="' + esc(PO.d1) + '"></label><label>au<input type="date" id="ph-d2" value="' + esc(PO.d2) + '"></label></div>' +
      ((PO.d1 || PO.d2) ? '<div class="actions"><button class="btn small alt" id="ph-dclr">Effacer les dates</button></div>' : '') +
      '<div class="meta" id="ph-sum"></div><div id="ph-list" style="display:flex;flex-direction:column;gap:8px"></div>' +
      '<div class="actions"><button class="btn small alt" id="ph-ref">Actualiser</button></div>';
    $('#ph-q').oninput = e => { PO.hq = e.target.value.trim(); list(); };
    $('#ph-sel').onchange = e => { PO.hf = e.target.value; tSheets(el); };
    $('#ph-d1').onchange = e => { PO.d1 = e.target.value; tSheets(el); };
    $('#ph-d2').onchange = e => { PO.d2 = e.target.value; tSheets(el); };
    const dc = $('#ph-dclr'); if (dc) dc.onclick = () => { PO.d1 = ''; PO.d2 = ''; tSheets(el); };
    $('#ph-ref').onclick = () => { toast('Actualisation…'); loadAll().then(() => { tSheets(el); toast('À jour'); }).catch(e => toast(e.message)); };
    $('#ph-list').onclick = onCard;
    list();
  }
  /* Numéro fixe d'une commande : 1, 2, 3… enregistré avec la commande (ne change jamais, même après une suppression) */
  const numOf = s => (s && s.num) ? s.num : '…';
  async function nextNum() {
    const ref = db.collection(COL.shops).doc(PO.uid);
    return db.runTransaction(async t => {
      const sn = await t.get(ref), d = sn.data() || {};
      const mx = PO.orders.reduce((a, o) => Math.max(a, o.num | 0), 0);
      const n = Math.max(d.orderSeq | 0, mx) + 1;
      t.update(ref, { orderSeq: n });
      return n;
    });
  }
  /* Anciennes commandes sans numéro : on leur en donne un une seule fois, dans l'ordre d'enregistrement */
  async function ensureNums() {
    const miss = PO.orders.filter(o => !o.num);
    if (!miss.length) return;
    try {
      miss.sort((x, y) => ((x.tt || 0) - (y.tt || 0)) || String(x.id).localeCompare(String(y.id)));
      let n = PO.orders.reduce((a, o) => Math.max(a, o.num | 0), 0);
      for (let i = 0; i < miss.length; i += 8) {
        const bt = db.batch();
        miss.slice(i, i + 8).forEach(o => { n++; o.num = n; bt.update(db.collection(OC).doc(o.id), { num: n }); });
        await bt.commit();
      }
      await db.collection(COL.shops).doc(PO.uid).update({ orderSeq: n });
      if (PO.tab === 'feuilles') body();
    } catch (e) { miss.forEach(o => { delete o.num; }); }
  }
  function list() {
    const base = PO.orders, ls = base.filter(hit), tot = ls.reduce((a, s) => a + sumRows(s.lines), 0);
    const sum = $('#ph-sum'), out = $('#ph-list'); if (!out) return;
    if (PO.hf === 'infomsg') {
      let lo = PO.d1 || PO.d2, hi = PO.d2 || PO.d1; if (lo && lo > hi) { const t = lo; lo = hi; hi = t; }
      const w = words(), li = (PO.infos || []).filter(x => (!lo || (x.date >= lo && x.date <= hi)) && (!w.length || w.every(z => nrm(x.texte + ' ' + x.date + ' ' + shortDate(x.date)).indexOf(z) > -1)));
      sum.textContent = li.length + ' information(s)' + ((PO.infos || []).length !== li.length ? ' sur ' + PO.infos.length : '');
      out.innerHTML = !(PO.infos || []).length ? '<div class="empty">Aucune information gardée.<br>Dans le tableau d\'importation, « Garder comme info » met un message ici.</div>' : !li.length ? '<div class="empty">Aucun résultat.</div>' :
        li.map(x => '<div class="card"><div class="meta"><b>' + shortDate(x.date) + ' ' + esc(x.heure || '') + '</b> <button class="btn small danger" data-infdel="' + esc(x.id) + '" style="float:right">×</button></div><div style="white-space:pre-wrap;word-break:break-word;margin-top:4px">' + esc(x.texte) + '</div></div>').join('');
      return;
    }
    if (PO.hf === 'last') {
      const lo = ls.slice().sort((x, y) => (y.tt || 0) - (x.tt || 0))[0];
      sum.textContent = lo ? 'Dernière commande enregistrée' + ((PO.hq || PO.d1 || PO.d2) ? ' (parmi les résultats)' : '') : '';
      out.innerHTML = !base.length ? '<div class="empty">Aucune commande enregistrée.<br>Validez une commande depuis l\'onglet Commande.</div>' : !lo ? '<div class="empty">Aucun résultat.</div>' : cardOrder(lo);
      return;
    }
    if (PO.hf === 'all') {
      sum.textContent = (PO.hq || PO.d1 || PO.d2) ? ls.length + ' commande' + (ls.length > 1 ? 's' : '') + ' trouvée' + (ls.length > 1 ? 's' : '') + ' · ' + fmt(tot) + ' Ar' : base.length + ' commande' + (base.length > 1 ? 's' : '') + ' en tout';
      out.innerHTML = !base.length ? '<div class="empty">Aucune commande enregistrée.<br>Validez une commande depuis l\'onglet Commande.</div>' : !ls.length ? '<div class="empty">Aucun résultat.</div>' : ls.map(cardOrder).join('');
      return;
    }
    HG = groups(ls);
    const unit = { client: 'client', secteur: 'secteur', vendeur: 'vendeur', produit: 'produit', infos: 'commande' }[PO.hf];
    sum.textContent = HG.length + ' ' + unit + (HG.length > 1 ? 's' : '') + ' · ' + ls.length + ' commande' + (ls.length > 1 ? 's' : '') + ' · ' + fmt(tot) + ' Ar';
    if (!HG.length) { out.innerHTML = '<div class="empty">Aucun résultat.</div>'; return; }
    out.innerHTML = HG.map((x, i) => {
      let t = '<h2>' + esc(x.key) + '</h2>';
      if (PO.hf === 'client') {
        t += '<div class="meta">' + esc([ks(x.sect).join(', '), ks(x.tel).join(' / '), ks(x.mail).join(' / '), ks(x.adr).join(' / ')].filter(Boolean).join(' · ')) + '</div><div class="meta">' + x.n + ' commande' + (x.n > 1 ? 's' : '') + ' · ' + fmt(x.total) + ' Ar · dernière : ' + shortDate(x.last) + '</div>';
        ks(x.prod).forEach(p => { t += '<div class="meta"><b>' + esc(p) + '</b> : ' + esc(qtxt(x.prod[p])) + '</div>'; });
      } else if (PO.hf === 'secteur') {
        t += '<div class="meta">' + ks(x.cl).length + ' client' + (ks(x.cl).length > 1 ? 's' : '') + ' : ' + esc(ks(x.cl).join(', ')) + '</div><div class="meta">' + x.n + ' commande' + (x.n > 1 ? 's' : '') + ' · ' + fmt(x.total) + ' Ar · dernière : ' + shortDate(x.last) + '</div>';
        ks(x.prod).forEach(p => { t += '<div class="meta"><b>' + esc(p) + '</b> : ' + esc(qtxt(x.prod[p])) + '</div>'; });
      } else if (PO.hf === 'vendeur') {
        t += '<div class="meta">' + ks(x.cl).length + ' client' + (ks(x.cl).length > 1 ? 's' : '') + ' : ' + esc(ks(x.cl).join(', ')) + '</div>' + (ks(x.sect).length ? '<div class="meta">Secteurs : ' + esc(ks(x.sect).join(', ')) + '</div>' : '') + '<div class="meta">' + x.n + ' commande' + (x.n > 1 ? 's' : '') + ' · ' + fmt(x.total) + ' Ar · dernière : ' + shortDate(x.last) + '</div>';
        ks(x.prod).forEach(p => { t += '<div class="meta"><b>' + esc(p) + '</b> : ' + esc(qtxt(x.prod[p])) + '</div>'; });
      } else if (PO.hf === 'produit') {
        t += '<div class="meta">Total commandé : ' + esc(qtxt(x.q)) + ' · ' + fmt(x.total) + ' Ar</div><div class="meta">' + ks(x.cl).length + ' client' + (ks(x.cl).length > 1 ? 's' : '') + ' : ' + esc(ks(x.cl).join(', ')) + '</div>' + (ks(x.sect).length ? '<div class="meta">Secteurs : ' + esc(ks(x.sect).join(', ')) + '</div>' : '');
      } else {
        const o = x.s;
        t = '<h2>N° ' + numOf(o) + ' · ' + esc(o.client || '(sans client)') + ' · ' + esc(dateHeure(o)) + '</h2>' + [['Secteur', o.secteur], ['Tél', o.tel], ['E-mail', o.mail], ['Adresse', o.adr], ['Position', o.loc ? mapsLink(o.loc) : ''], ['Commentaire', o.note]]
          .filter(r => r[1]).map(r => '<div class="meta"><b>' + r[0] + '</b> : ' + esc(r[1]) + '</div>').join('') + '<div class="meta">' + o.lines.length + ' ligne' + (o.lines.length > 1 ? 's' : '') + ' · ' + fmt(sumRows(o.lines)) + ' Ar</div>';
      }
      return '<div class="card">' + t + '<div class="actions"><button class="btn small alt" data-g="' + i + '">Voir les commandes</button></div></div>';
    }).join('');
  }
  function cardOrder(s) {
    return '<div class="card" data-id="' + esc(s.id) + '"><h2>N° ' + numOf(s) + ' · ' + esc(s.client) + ' (' + esc(dateHeure(s)) + ')</h2><div class="meta">' + esc(s.secteur || '') + (s.vendeur ? ' · vendeur : ' + esc(s.vendeur) : '') + ' · ' + s.lines.length + ' ligne' + (s.lines.length > 1 ? 's' : '') + ' · ' + fmt(sumRows(s.lines)) + ' Ar</div>' +
      '<div class="meta">' + esc(s.lines.map(l => l.n + ' ' + l.q + ' ' + l.u).join(' · ')) + '</div>' +
      '<div class="actions"><button class="btn small alt" data-a="msg">Message</button><button class="btn small alt" data-a="wa">WhatsApp</button>' +
      (s.hasVideo ? '<button class="btn small alt" data-a="vid">Vidéo</button>' : '') + '<button class="btn small alt" data-a="load">Rouvrir</button><button class="btn small danger" data-a="del">Supprimer</button></div></div>';
  }
  let delId = null, delT;
  async function onCard(e) {
    const di = e.target.closest('button[data-infdel]');
    if (di) {
      if (di.dataset.sure !== '1') { di.dataset.sure = '1'; di.textContent = 'Sûr ?'; setTimeout(() => { di.dataset.sure = ''; di.textContent = '×'; }, 3000); return; }
      try { await db.collection(IC).doc(di.dataset.infdel).delete(); PO.infos = PO.infos.filter(x => x.id !== di.dataset.infdel); list(); } catch (err) { toast('Suppression impossible : ' + err.message); }
      return;
    }
    const g = e.target.closest('button[data-g]');
    if (g) { const x = HG[+g.dataset.g]; if (!x) return; PO.hq = x.s ? (x.s.client || '') : x.key; PO.hf = 'all'; tSheets($('#po-body')); return; }
    const b = e.target.closest('button[data-a]'); if (!b) return;
    const id = b.closest('.card').dataset.id, s = PO.orders.find(x => x.id === id); if (!s) return;
    if (b.dataset.a === 'msg') copyText(forMessage(s.lines), 'Message copié. Collez-le dans la discussion.');
    if (b.dataset.a === 'sheet') copyText(forSheet(s.lines, s), 'Copié. Collez dans la feuille, à partir de la colonne Date.');
    if (b.dataset.a === 'wa') waOpen(orderText(s.lines, s));
    if (b.dataset.a === 'vid') { const v = await vdb.get(id); v ? shareVideo(v, orderText(s.lines, s)) : toast('Vidéo introuvable sur ce téléphone'); }
    if (b.dataset.a === 'load') {
      PO.qty = {}; s.lines.forEach(l => { (PO.qty[l.n] = PO.qty[l.n] || {})[l.u] = l.q; });
      PO.form = { client: s.client, secteur: s.secteur || '', tel: s.tel || '', mail: s.mail || '', adr: s.adr || '', note: s.note || '', date: todayISO() };
      PO.loc = s.loc || null; lsave(); toast('Commande rouverte'); go('commande');
    }
    if (b.dataset.a === 'del') {
      if (delId !== id) { delId = id; b.textContent = 'Confirmer ?'; clearTimeout(delT); delT = setTimeout(() => { delId = null; b.textContent = 'Supprimer'; }, 3000); return; }
      try { await db.collection(OC).doc(id).delete(); PO.orders = PO.orders.filter(x => x.id !== id); vdb.del(id); delId = null; list(); toast('Commande supprimée'); }
      catch (err) { toast('Suppression impossible : ' + err.message); }
    }
  }

  /* ---------- Tableau d'articles : enregistrement automatique ---------- */
  const _tbOpen = tbOpen, _tbDraw = tbDraw, _tbPaste = tbPaste;
  tbOpen = function (box, shopId, cb) {
    if (box && box.id === 'mm-body' && App.user && shopId === App.user.uid) { start(box); return Promise.resolve(); }
    return _tbOpen(box, shopId, cb);
  };
  let autoMsg = '', autoWarn = false, at = null, saving = false, again = false;
  function status(t, warn) { autoMsg = t; autoWarn = !!warn; const e = $('#po-auto'); if (e) { e.textContent = t; e.className = 'po-auto' + (warn ? ' warn' : ''); } }
  tbDraw = function () {
    _tbDraw();
    const box = TB.box; if (!box || box.id !== 'po-tb') return;
    const h = box.querySelector('.hint');
    if (h) h.textContent = h.textContent.replace('puis appuyez sur « Enregistrer »', '(tout est enregistré automatiquement)');
    const a = box.querySelector('.actions:last-of-type');
    if (a) a.insertAdjacentHTML('beforebegin', '<div id="po-auto" class="po-auto' + (autoWarn ? ' warn' : '') + '">' + esc(autoMsg || 'Enregistré automatiquement') + '</div>');
    if (!box._auto) {
      box._auto = true;
      box.addEventListener('input', e => { if (e.target.dataset && e.target.dataset.k) plan(); });
      box.addEventListener('click', e => { if (e.target.closest('button[data-x],#tb-add,#tb-col,#tb-rows')) plan(); });
    }
  };
  tbPaste = function () { _tbPaste(); if (TB.box && TB.box.id === 'po-tb') { plan(); toast('Produits ajoutés : enregistrement automatique'); } };
  function plan() { clearTimeout(at); status('Modification en cours…'); at = setTimeout(autoSave, 1200); }
  async function autoSave() {
    if (saving) { again = true; return; }
    if (!TB.box || TB.box.id !== 'po-tb') return;
    saving = true;
    const r = await saveTable();
    saving = false;
    status(r.msg, r.warn);
    if (again) { again = false; plan(); }
  }
  /* Enregistre le tableau dans les produits de la boutique (partagé avec le bouton de l'administrateur) */
  async function saveTable() {
    const names = TB.conds.map(normCond);
    const used = names.map((c, j) => TB.rows.some(r => r.n.trim() && num(r.p[j]) !== null));
    for (let j = 0; j < names.length; j++) {
      if (used[j] && !names[j]) return { warn: true, msg: 'Donnez un nom à la condition de la colonne ' + (j + 1) + ' pour enregistrer' };
      if (names[j] && names.indexOf(names[j]) !== j) return { warn: true, msg: 'Deux colonnes ont le même nom : ' + names[j] };
    }
    const named = TB.rows.filter(r => r.n.trim());
    if (named.length > MAX_ROWS) return { warn: true, msg: 'Maximum ' + MAX_ROWS + ' produits' };
    try {
      const sref = db.collection(COL.shops).doc(TB.shopId), snap = await sref.get();
      if (!snap.exists) throw new Error('Compte vendeur introuvable');
      const shop = snap.data(), ok = shopVisible(shop), want = {};
      TB.rows.forEach((r, i) => {
        const name = r.n.trim().slice(0, 120); if (!name) return;
        const prices = {};
        names.forEach((k, j) => { const v = num(r.p[j]); if (k && v !== null && v >= 0) prices[k] = v; });
        want[TB.shopId + '_' + (slug(name) || 'p' + i)] = { merchantId: TB.shopId, shopName: shop.name, phone: shop.phone || '', city: shop.city || '', name, nameLower: nrm(name),
          filiere: String(r.f || '').trim().slice(0, 60), category: r.c.trim().slice(0, 60), desc: '', prices, imageUrl: '', shopOk: ok, src: 'tableau', t: stamp() };
      });
      const ex = await db.collection(COL.prods).where('merchantId', '==', TB.shopId).get();
      if (!named.length && ex.docs.length) return { msg: 'Tableau vide : rien n\'est supprimé' };
      const ops = [];
      Object.keys(want).forEach(id => {
        const old = ex.docs.find(d => d.id === id);
        if (old) { const o = old.data(); want[id].desc = o.desc || ''; want[id].imageUrl = o.imageUrl || ''; if (o.photoId) want[id].photoId = o.photoId; }
        ops.push(bt => bt.set(db.collection(COL.prods).doc(id), want[id]));
      });
      ex.docs.forEach(d => { if (!want[d.id]) ops.push(bt => bt.delete(d.ref)); });
      await chunked(ops, 400, async part => { const bt = db.batch(); part.forEach(f => f(bt)); await bt.commit(); });
      PUB.prods = null; PO.stale = true;
      const d = new Date(), p2 = n => String(n).padStart(2, '0');
      return { ok: true, msg: 'Enregistré automatiquement à ' + p2(d.getHours()) + ':' + p2(d.getMinutes()) + ' · ' + Object.keys(want).length + ' produit(s)' };
    } catch (e) { return { warn: true, msg: 'Enregistrement impossible : ' + e.message }; }
  }
  /* Bouton « Enregistrer » du tableau côté administrateur : même enregistrement, avec la filière */
  tbSave = async function () {
    const r = await saveTable(); toast(r.msg);
    if (r.ok) { await tbLoad(TB.shopId); tbDraw(); if (TB.onSaved) TB.onSaved(); }
  };
})();
