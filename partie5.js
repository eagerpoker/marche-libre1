'use strict';
/* PARTIE 5 : choix de la méthode du commerçant.
   Méthode 1 = « Mon tableau » : un tableau modifiable dans le site, comme l'onglet Tableau d'un Sheet (aucun script).
   Méthode 2 = formulaire et collage (partie 3).
   L'administrateur peut changer la méthode d'une boutique et modifier son tableau à tout moment.
   Cette partie s'ajoute aux autres sans les modifier. */
const METHODS = { table: 'Méthode 1 : mon tableau', form: 'Méthode 2 : formulaire et collage' };
const methodOf = s => (s && s.method === 'table') ? 'table' : 'form';
const MAX_CONDS = 8, MAX_ROWS = 500;
(function () {
  const st = document.createElement('style');
  st.textContent = '#tb{border-collapse:collapse;min-width:100%}#tb th,#tb td{padding:2px;vertical-align:top}#tb input{min-width:86px;padding:8px;font-size:14px}#tb .tb-n{min-width:170px}#tb .tb-c{min-width:110px}#tb th input{font-weight:700;background:var(--accent-soft)}#tb .tb-x{border:0;background:none;color:var(--warn);font-size:18px;padding:6px;cursor:pointer}';
  document.head.appendChild(st);
})();

/* ---------- Éditeur de tableau ---------- */
const TB = { shopId: null, conds: [], rows: [], box: null, onSaved: null };
const normCond = c => nrm(c).replace(/\s+/g, ' ').trim().slice(0, 20);

async function tbLoad(shopId) {
  const q = await db.collection(COL.prods).where('merchantId', '==', shopId).get();
  const list = q.docs.map(d => d.data()).sort((a, b) => nrm(a.name).localeCompare(nrm(b.name)));
  const conds = [];
  list.forEach(p => Object.keys(p.prices || {}).forEach(k => { if (conds.indexOf(k) < 0) conds.push(k); }));
  TB.conds = conds.length ? conds : ['carton', 'paquet', 'sac'];
  TB.rows = list.map(p => ({ n: p.name, c: p.category || '', p: TB.conds.map(k => p.prices && p.prices[k] != null ? String(p.prices[k]) : '') }));
  while (TB.rows.length < 5) TB.rows.push({ n: '', c: '', p: TB.conds.map(() => '') });
}
async function tbOpen(box, shopId, onSaved) {
  TB.shopId = shopId; TB.box = box; TB.onSaved = onSaved || null;
  box.innerHTML = '<div class="meta">Chargement…</div>';
  try { await tbLoad(shopId); tbDraw(); } catch (e) { box.innerHTML = '<div class="empty">Lecture impossible : ' + esc(e.message) + '</div>'; }
}
function tbDraw() {
  const n = TB.conds.length;
  TB.box.innerHTML = '<div class="card"><h2>Mon tableau</h2>' +
    '<p class="hint">Une ligne par produit, une colonne par condition (carton, paquet, sac…). Écrivez le nom de chaque condition dans la case grise du haut. Laissez vide un prix qui n\'existe pas. Changez ce que vous voulez à tout moment, puis appuyez sur « Enregistrer ». Un produit retiré du tableau est supprimé du site.</p>' +
    '<div style="overflow-x:auto"><table id="tb"><thead><tr><th><span class="meta">Désignation</span></th><th><span class="meta">Catégorie</span></th>' +
    TB.conds.map((c, i) => '<th><input data-k="h" data-c="' + i + '" maxlength="20" value="' + esc(c) + '" placeholder="condition"></th>').join('') + '<th></th></tr></thead><tbody>' +
    TB.rows.map((r, i) => '<tr><td><input class="tb-n" data-k="n" data-r="' + i + '" maxlength="120" value="' + esc(r.n) + '"></td><td><input class="tb-c" data-k="c" data-r="' + i + '" maxlength="60" value="' + esc(r.c) + '"></td>' +
      TB.conds.map((c, j) => '<td><input data-k="p" data-r="' + i + '" data-c="' + j + '" inputmode="decimal" value="' + esc(r.p[j]) + '"></td>').join('') +
      '<td><button class="tb-x" data-x="' + i + '" aria-label="Retirer la ligne">✕</button></td></tr>').join('') +
    '</tbody></table></div>' +
    '<div class="meta" id="tb-n">' + TB.rows.filter(r => r.n.trim()).length + ' produit(s)</div>' +
    '<div class="actions"><button class="btn small alt" id="tb-rows">+ 5 lignes</button><button class="btn small alt" id="tb-col"' + (n >= MAX_CONDS ? ' disabled' : '') + '>+ une condition</button></div>' +
    '<details><summary class="meta">Coller depuis un Sheet ou Excel</summary><p class="hint">Copiez votre tableau (première ligne : Désignation, carton, paquet…), collez-le ici, puis « Ajouter au tableau ».</p>' +
    '<textarea id="tb-paste" rows="5"></textarea><div class="actions"><button class="btn small alt" id="tb-add">Ajouter au tableau</button></div></details>' +
    '<div class="actions"><button class="btn" id="tb-save">Enregistrer</button><button class="btn small alt" id="tb-copy">Copier pour Sheet</button></div></div>';
  const b = TB.box;
  b.oninput = e => {
    const t = e.target, k = t.dataset.k; if (!k) return;
    if (k === 'h') TB.conds[+t.dataset.c] = t.value;
    else { const r = TB.rows[+t.dataset.r]; if (!r) return; if (k === 'p') r.p[+t.dataset.c] = t.value; else r[k] = t.value; }
    const c = $('#tb-n'); if (c) c.textContent = TB.rows.filter(r => r.n.trim()).length + ' produit(s)';
  };
  b.onclick = e => {
    const x = e.target.closest('button[data-x]');
    if (x) { TB.rows.splice(+x.dataset.x, 1); if (!TB.rows.length) tbMore(); tbDraw(); }
  };
  $('#tb-rows').onclick = () => { tbMore(); tbDraw(); };
  $('#tb-col').onclick = () => { if (TB.conds.length >= MAX_CONDS) return; TB.conds.push(''); TB.rows.forEach(r => r.p.push('')); tbDraw(); };
  $('#tb-add').onclick = tbPaste;
  $('#tb-save').onclick = tbSave;
  $('#tb-copy').onclick = () => copyText(['Désignation\tCatégorie\t' + TB.conds.join('\t')].concat(TB.rows.filter(r => r.n.trim()).map(r => [r.n, r.c].concat(r.p).join('\t'))).join('\n'), 'Copié. Collez dans votre Sheet.');
}
function tbMore() { for (let i = 0; i < 5; i++) TB.rows.push({ n: '', c: '', p: TB.conds.map(() => '') }); }
function tbPaste() {
  const r = parsePaste($('#tb-paste').value);
  if (!r.items.length) { toast('Aucun produit reconnu. Vérifiez la première ligne (titres).'); return; }
  r.conds.forEach(c => {
    if (TB.conds.map(normCond).indexOf(normCond(c)) < 0) {
      const empty = TB.conds.findIndex(x => !x.trim());
      if (empty > -1) TB.conds[empty] = c;
      else if (TB.conds.length < MAX_CONDS) { TB.conds.push(c); TB.rows.forEach(x => x.p.push('')); }
    }
  });
  const names = TB.conds.map(normCond);
  r.items.forEach(it => {
    let row = TB.rows.find(x => slug(x.n) && slug(x.n) === slug(it.name));
    if (!row) { row = TB.rows.find(x => !x.n.trim() && x.p.every(v => !v)); if (!row) { row = { n: '', c: '', p: TB.conds.map(() => '') }; TB.rows.push(row); } }
    row.n = it.name; if (it.category) row.c = it.category;
    Object.keys(it.prices).forEach(k => { const j = names.indexOf(normCond(k)); if (j > -1) row.p[j] = String(it.prices[k]); });
  });
  tbDraw(); toast(r.items.length + ' produit(s) ajouté(s). N\'oubliez pas d\'enregistrer.');
}
async function tbSave() {
  const names = TB.conds.map(normCond);
  const used = names.map((c, j) => TB.rows.some(r => r.n.trim() && num(r.p[j]) !== null));
  for (let j = 0; j < names.length; j++) {
    if (used[j] && !names[j]) { toast('Donnez un nom à la condition de la colonne ' + (j + 1)); return; }
    if (names[j] && names.indexOf(names[j]) !== j) { toast('Deux colonnes ont le même nom : ' + names[j]); return; }
  }
  if (TB.rows.filter(r => r.n.trim()).length > MAX_ROWS) { toast('Maximum ' + MAX_ROWS + ' produits'); return; }
  try {
    const sref = db.collection(COL.shops).doc(TB.shopId), snap = await sref.get();
    if (!snap.exists) throw new Error('Boutique introuvable');
    const shop = snap.data(), ok = shop.status === 'approved', want = {};
    TB.rows.forEach((r, i) => {
      const name = r.n.trim().slice(0, 120); if (!name) return;
      const prices = {};
      names.forEach((k, j) => { const v = num(r.p[j]); if (k && v !== null && v >= 0) prices[k] = v; });
      want[TB.shopId + '_' + (slug(name) || 'p' + i)] = { merchantId: TB.shopId, shopName: shop.name, phone: shop.phone, city: shop.city || '', name, nameLower: nrm(name),
        category: r.c.trim().slice(0, 60), desc: '', prices, imageUrl: '', shopOk: ok, src: 'tableau', t: stamp() };
    });
    const ex = await db.collection(COL.prods).where('merchantId', '==', TB.shopId).get();
    const ops = [];
    Object.keys(want).forEach(id => {
      const old = ex.docs.find(d => d.id === id);
      if (old) { const o = old.data(); want[id].desc = o.desc || ''; want[id].imageUrl = o.imageUrl || ''; }
      ops.push(bt => bt.set(db.collection(COL.prods).doc(id), want[id]));
    });
    ex.docs.forEach(d => { if (!want[d.id]) ops.push(bt => bt.delete(d.ref)); });
    await chunked(ops, 400, async part => { const bt = db.batch(); part.forEach(f => f(bt)); await bt.commit(); });
    PUB.prods = null;
    toast(Object.keys(want).length + ' produit(s) enregistré(s)');
    await tbLoad(TB.shopId); tbDraw();
    if (TB.onSaved) TB.onSaved();
  } catch (e) { toast('Enregistrement impossible : ' + e.message); }
}

/* ---------- Côté commerçant : choix de la méthode ---------- */
const _pm = App.productManager;
App.productManager = el => {
  const m = methodOf(App.shop);
  el.innerHTML = '<div class="card"><h2>Ma méthode</h2><div class="actions" id="mm-btns">' +
    ['table', 'form'].map(k => '<button class="btn small' + (m === k ? '' : ' alt') + '" data-m="' + k + '">' + METHODS[k] + '</button>').join('') + '</div>' +
    '<p class="hint">' + (m === 'table' ? 'Vous gérez tous vos produits dans un tableau, comme dans un Sheet.' : 'Vous ajoutez vos produits un par un, ou en collant un tableau.') +
    ' Vous pouvez changer de méthode quand vous voulez : vos produits restent.</p></div><div id="mm-body"></div>';
  $('#mm-btns').addEventListener('click', async e => {
    const b = e.target.closest('button[data-m]'); if (!b || b.dataset.m === m) return;
    try { await db.collection(COL.shops).doc(App.user.uid).update({ method: b.dataset.m }); App.shop.method = b.dataset.m; App.productManager(el); }
    catch (err) { toast('Changement impossible : ' + err.message); }
  });
  if (m === 'table') tbOpen($('#mm-body'), App.user.uid); else _pm($('#mm-body'));
};

/* ---------- Côté administrateur : méthode et tableau de chaque boutique ---------- */
const _adDraw = adDraw;
adDraw = function () {
  _adDraw();
  document.querySelectorAll('#v-admin .card[data-id]').forEach(c => {
    const s = AD.shops.find(x => x.id === c.dataset.id); if (!s) return;
    const d = document.createElement('div');
    d.innerHTML = '<div class="meta">' + esc(METHODS[methodOf(s)]) + '</div>' +
      '<div class="actions"><button class="btn small alt" data-x="method">Changer la méthode</button><button class="btn small" data-x="table">Modifier son tableau</button></div>';
    c.appendChild(d);
  });
};
document.addEventListener('click', async e => {
  if (!App.admin || App.tab !== 'admin') return;
  const b = e.target.closest('.card[data-id] button[data-x]'); if (!b) return;
  const id = b.closest('.card').dataset.id, s = AD.shops.find(x => x.id === id); if (!s) return;
  try {
    if (b.dataset.x === 'method') {
      const m = methodOf(s) === 'table' ? 'form' : 'table';
      await db.collection(COL.shops).doc(id).update({ method: m }); s.method = m; toast(METHODS[m]); adDraw();
    } else if (b.dataset.x === 'table') {
      const el = $('#v-admin');
      el.innerHTML = '<div class="actions"><button class="btn small alt" id="tb-back">← Retour aux boutiques</button></div><div class="meta">Tableau de : <b>' + esc(s.name) + '</b></div><div id="tb-box"></div>';
      $('#tb-back').onclick = () => App.render.admin();
      tbOpen($('#tb-box'), id);
    }
  } catch (err) { toast(err.message); }
});
