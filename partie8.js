'use strict';
/* PARTIE 8 : filières et catégories des produits.
   L'administrateur crée la liste des filières (grands domaines : alimentation, papeterie…).
   Chaque vendeur range chaque produit dans une filière (choisie dans la liste) et une catégorie (écrite librement).
   Les membres filtrent les produits par filière. Cette partie s'ajoute sans modifier les autres. */
const FIL = { list: null };
const FIL_EXEMPLES = ['Alimentation', 'Boissons', 'Confiserie et biscuits', 'Papeterie et emballages', 'Hygiène et entretien', 'Vêtements et chaussures', 'Électronique', 'Maison et décoration', 'Agriculture', 'Services'];
async function loadFil(force) {
  if (FIL.list && !force) return FIL.list;
  const q = await db.collection('marche_filieres').get();
  FIL.list = q.docs.map(d => ({ id: d.id, name: d.data().name || d.id })).sort((a, b) => nrm(a.name).localeCompare(nrm(b.name)));
  return FIL.list;
}
(function () {
  const filOpts = cur => '<option value="">— Filière —</option>' + (FIL.list || []).map(f => '<option value="' + esc(f.name) + '"' + (f.name === cur ? ' selected' : '') + '>' + esc(f.name) + '</option>').join('') +
    (cur && !(FIL.list || []).some(f => f.name === cur) ? '<option value="' + esc(cur) + '" selected>' + esc(cur) + ' (hors liste)</option>' : '');

  (function () {
    const st = document.createElement('style');
    st.textContent = '#tb .tb-f{min-width:140px;padding:8px;font-size:14px}';
    document.head.appendChild(st);
  })();

  /* ---------- Administrateur : liste des filières ---------- */
  function filDraw() {
    const c = document.getElementById('fil-card'); if (!c) return;
    const l = FIL.list;
    c.innerHTML = '<h2>Filières</h2><p class="hint">Les grands domaines du site. Chaque vendeur range ses produits dans une filière de cette liste.</p>' +
      (l === null ? '<div class="meta">Chargement…</div>' : !l.length ? '<div class="meta">Aucune filière pour le moment.</div><div class="actions"><button class="btn small alt" data-fx="demo">Ajouter des filières d\'exemple</button></div>'
        : '<div class="actions">' + l.map(f => '<span class="pill">' + esc(f.name) + ' <button class="btn small danger" style="padding:0 6px;margin-left:4px" data-fx="del" data-id="' + esc(f.id) + '">✕</button></span>').join('') + '</div>') +
      '<label>Nouvelle filière<input id="fil-new" maxlength="60" placeholder="Ex : Alimentation"></label><div class="actions"><button class="btn small" data-fx="add">Ajouter</button></div>';
  }
  let delArm = null, delT;
  async function filClick(e) {
    const b = e.target.closest('[data-fx]'); if (!b) return;
    try {
      if (b.dataset.fx === 'add') {
        const n = $('#fil-new').value.trim(); if (!n) { toast('Écrivez le nom de la filière'); return; }
        await db.collection('marche_filieres').doc(slug(n) || String(Date.now())).set({ name: n.slice(0, 60), t: stamp() });
        await loadFil(true); filDraw(); toast('Filière ajoutée');
      } else if (b.dataset.fx === 'demo') {
        const bt = db.batch(); FIL_EXEMPLES.forEach(n => bt.set(db.collection('marche_filieres').doc(slug(n)), { name: n, t: stamp() }));
        await bt.commit(); await loadFil(true); filDraw(); toast('Filières ajoutées');
      } else if (b.dataset.fx === 'del') {
        if (delArm !== b.dataset.id) { delArm = b.dataset.id; b.textContent = '?'; clearTimeout(delT); delT = setTimeout(() => { delArm = null; filDraw(); }, 3000); return; }
        await db.collection('marche_filieres').doc(b.dataset.id).delete(); delArm = null;
        await loadFil(true); filDraw(); toast('Filière supprimée. Les produits gardent leur filière écrite.');
      }
    } catch (err) { toast('Impossible : ' + err.message); }
  }
  const _adDraw = adDraw;
  adDraw = function () {
    _adDraw();
    const el = $('#v-admin'); if (!el || !App.admin) return;
    const d = document.createElement('div');
    d.className = 'card'; d.id = 'fil-card'; d.onclick = filClick;
    el.insertBefore(d, el.firstChild);
    filDraw();
    if (FIL.list === null) loadFil().then(filDraw).catch(e => { FIL.list = []; filDraw(); });
  };

  /* ---------- Tableau d'articles : colonne Filière ---------- */
  const _tbLoad = tbLoad;
  tbLoad = async function (shopId) {
    await _tbLoad(shopId);
    const q = await db.collection(COL.prods).where('merchantId', '==', shopId).get();
    const m = {}; q.docs.forEach(d => { const p = d.data(); m[slug(p.name)] = p.filiere || ''; });
    TB.rows.forEach(r => { r.f = m[slug(r.n)] || ''; });
    try { await loadFil(); } catch (e) { FIL.list = FIL.list || []; }
  };
  const _tbDraw = tbDraw;
  tbDraw = function () {
    _tbDraw();
    const t = document.getElementById('tb'); if (!t) return;
    const hr = t.querySelector('thead tr');
    if (hr && !t.dataset.fil) {
      t.dataset.fil = '1';
      hr.children[0].insertAdjacentHTML('afterend', '<th><span class="meta">Filière</span></th>');
      Array.from(t.querySelectorAll('tbody tr')).forEach((tr, i) => tr.children[0].insertAdjacentHTML('afterend', '<td><select class="tb-f" data-k="f" data-r="' + i + '"></select></td>'));
    }
    const fill = () => {
      t.querySelectorAll('select.tb-f').forEach(s => { const r = TB.rows[+s.dataset.r]; s.innerHTML = filOpts(r ? r.f : ''); });
    };
    fill();
    if (FIL.list === null) loadFil().then(fill).catch(() => {});
    const cats = [...new Set(TB.rows.map(r => (r.c || '').trim()).filter(Boolean))].sort();
    if (!document.getElementById('mk-cats')) document.body.insertAdjacentHTML('beforeend', '<datalist id="mk-cats"></datalist>');
    document.getElementById('mk-cats').innerHTML = cats.map(c => '<option value="' + esc(c) + '">').join('');
    t.querySelectorAll('input.tb-c').forEach(i => i.setAttribute('list', 'mk-cats'));
  };

  /* ---------- Méthode 2 (formulaire) : filière du produit ---------- */
  const _pmForm = pmForm;
  pmForm = function (body) {
    _pmForm(body);
    const cat = document.getElementById('pf-cat'); if (!cat || document.getElementById('pf-fil')) return;
    cat.parentNode.insertAdjacentHTML('beforebegin', '<label>Filière<select id="pf-fil"></select></label>');
    const cur = (PM.edit && PM.edit.filiere) || '';
    const fill = () => { const s = document.getElementById('pf-fil'); if (s) s.innerHTML = filOpts(s.value || cur); };
    fill();
    if (FIL.list === null) loadFil().then(fill).catch(() => {});
  };
  const _prodDoc = prodDoc;
  prodDoc = function () {
    const d = _prodDoc.apply(null, arguments), s = document.getElementById('pf-fil');
    d.filiere = s ? s.value : '';
    return d;
  };

  /* ---------- Public : filière sur les produits, avec filtre ---------- */
  const _prodCard = prodCard;
  prodCard = function (p, w) {
    const h = _prodCard(p, w);
    return p.filiere ? h.replace('<h2>', '<div><span class="pill">' + esc(p.filiere) + '</span></div><h2>') : h;
  };
  PUB.ff = '';
  drawProds = function () {
    const w = nrm(PUB.qp).split(/\s+/).filter(Boolean);
    const list = (PUB.prods || []).filter(p => {
      if (App.filterShop && p.merchantId !== App.filterShop.id) return false;
      if (PUB.ff && p.filiere !== PUB.ff) return false;
      const t = nrm([p.name, p.filiere, p.category, p.desc, p.shopName, p.city].join(' '));
      return w.every(x => t.indexOf(x) > -1);
    });
    $('#n-prods').textContent = list.length + ' produit' + (list.length > 1 ? 's' : '');
    $('#l-prods').innerHTML = !list.length ? '<div class="empty">Aucun produit.</div>' : list.slice(0, 60).map(p => '<div style="margin-bottom:10px">' + prodCard(p, true) + '</div>').join('') +
      (list.length > 60 ? '<div class="hint">Affichage des 60 premiers. Précisez la recherche.</div>' : '');
  };
  const _rp = App.render.products;
  App.render.products = function () {
    const r = _rp();
    const q = document.getElementById('q-prods');
    if (q && !document.getElementById('f-fil')) {
      q.insertAdjacentHTML('afterend', '<select id="f-fil"></select>');
      const s = document.getElementById('f-fil');
      const fill = () => {
        const used = [...new Set((PUB.prods || []).map(p => p.filiere).filter(Boolean))];
        const names = (FIL.list || []).map(f => f.name).filter(n => !used.length || used.indexOf(n) > -1).concat(used.filter(n => !(FIL.list || []).some(f => f.name === n)));
        s.innerHTML = '<option value="">Toutes les filières</option>' + names.sort().map(n => '<option value="' + esc(n) + '"' + (PUB.ff === n ? ' selected' : '') + '>' + esc(n) + '</option>').join('');
      };
      s.onchange = () => { PUB.ff = s.value; drawProds(); };
      fill();
      Promise.resolve(r).then(() => loadFil()).then(fill).catch(() => {});
    }
    return r;
  };
})();
