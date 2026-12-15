'use strict';
/* PARTIE 3 : boutiques et produits visibles par tous, et gestion des produits par le commerçant. */

/* ---------- Outils produits ---------- */
const slug = n => nrm(n).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
const isHttps = u => /^https:\/\/[^\s"'<>]+$/i.test(String(u || ''));
function pricesHtml(p) {
  const k = Object.keys(p || {});
  return k.length ? '<div class="prices">' + k.map(c => '<span class="price">' + esc(c) + ' : ' + fmt(p[c]) + ' Ar</span>').join('') + '</div>'
    : '<div class="meta">Prix sur demande</div>';
}
function waLink(phone, text) {
  const d = waDigits(phone);
  return d ? 'https://wa.me/' + d + '?text=' + encodeURIComponent(text) : '';
}
function prodCard(p, withShop) {
  const wa = waLink(p.phone, 'Bonjour, je suis intéressé par « ' + p.name + ' » vu sur ' + (CFG.nom || 'Marché libre') + '.');
  return '<div class="card">' + (isHttps(p.imageUrl) ? '<img class="prod-img" loading="lazy" alt="" src="' + esc(p.imageUrl) + '">' : '') +
    '<h2>' + esc(p.name) + '</h2>' +
    (withShop ? '<div class="meta">' + esc(p.shopName) + (p.city ? ' · ' + esc(p.city) : '') + '</div>' : '') +
    (p.category ? '<div class="meta">' + esc(p.category) + '</div>' : '') +
    pricesHtml(p.prices) + (p.desc ? '<div class="meta">' + esc(p.desc) + '</div>' : '') +
    (withShop ? '<div class="actions">' + (wa ? '<a class="btn small" target="_blank" rel="noopener" href="' + esc(wa) + '">WhatsApp</a>' : '') +
      '<button class="btn small alt" data-shop="' + esc(p.merchantId) + '" data-name="' + esc(p.shopName) + '">Voir la boutique</button></div>' : '') + '</div>';
}

/* Une boutique est visible du public si elle est validée ET publique (par défaut : publique, sauf méthode 1 = privée) */
function shopVisible(s) { return !!s && s.status === 'approved' && (s.isPublic !== undefined ? s.isPublic === true : s.method !== 'table'); }

/* ---------- Boutiques (public) ---------- */
const PUB = { shops: null, prods: null, qs: '', qp: '' };
async function loadShops(force) {
  if (PUB.shops && !force) return PUB.shops;
  const q = await db.collection(COL.shops).where('status', '==', 'approved').limit(300).get();
  PUB.shops = q.docs.map(d => Object.assign({ id: d.id }, d.data())).filter(shopVisible).sort((a, b) => nrm(a.name).localeCompare(nrm(b.name)));
  return PUB.shops;
}
async function loadProds(force) {
  if (PUB.prods && !force) return PUB.prods;
  const q = await db.collection(COL.prods).where('shopOk', '==', true).limit(500).get();
  PUB.prods = q.docs.map(d => Object.assign({ id: d.id }, d.data())).sort((a, b) => tsOf(b) - tsOf(a));
  return PUB.prods;
}
App.render.shops = async () => {
  const el = $('#v-shops');
  el.innerHTML = '<input id="q-shops" type="search" placeholder="Chercher une boutique, un secteur, une ville…" value="' + esc(PUB.qs) + '"><div class="meta" id="n-shops"></div><div id="l-shops"></div>';
  $('#q-shops').addEventListener('input', e => { PUB.qs = e.target.value; drawShops(); });
  $('#l-shops').innerHTML = '<div class="empty">Chargement…</div>';
  try { await loadShops(); drawShops(); } catch (e) { $('#l-shops').innerHTML = '<div class="empty">Lecture impossible : ' + esc(e.message) + '</div>'; }
};
function drawShops() {
  const w = nrm(PUB.qs).split(/\s+/).filter(Boolean);
  const list = (PUB.shops || []).filter(s => { const t = nrm([s.name, s.owner, s.city, s.address, s.desc].join(' ')); return w.every(x => t.indexOf(x) > -1); });
  $('#n-shops').textContent = list.length + ' boutique' + (list.length > 1 ? 's' : '');
  $('#l-shops').innerHTML = !list.length ? '<div class="empty">Aucune boutique pour le moment.</div>' : list.slice(0, 60).map(s => {
    const wa = waLink(s.phone, 'Bonjour, je vous contacte depuis ' + (CFG.nom || 'Marché libre') + '.');
    return '<div class="card" style="margin-bottom:10px"><h2>' + esc(s.name) + '</h2><div class="meta">' + [s.city, s.address].filter(Boolean).map(esc).join(' · ') + '</div>' +
      (s.desc ? '<div class="meta">' + esc(s.desc) + '</div>' : '') +
      '<div class="actions"><button class="btn small" data-shop="' + esc(s.id) + '" data-name="' + esc(s.name) + '">Voir les produits</button>' +
      (wa ? '<a class="btn small alt" target="_blank" rel="noopener" href="' + esc(wa) + '">WhatsApp</a>' : '') + '</div></div>';
  }).join('');
}
document.addEventListener('click', e => {
  const b = e.target.closest('button[data-shop]'); if (!b) return;
  App.filterShop = { id: b.dataset.shop, name: b.dataset.name }; PUB.qp = ''; show('products');
});

/* ---------- Produits (public) ---------- */
App.render.products = async () => {
  const el = $('#v-products');
  el.innerHTML = '<input id="q-prods" type="search" placeholder="Chercher un produit, une catégorie, une boutique…" value="' + esc(PUB.qp) + '">' +
    (App.filterShop ? '<div class="actions"><span class="pill">Boutique : ' + esc(App.filterShop.name) + '</span><button class="btn small alt" id="no-filter">Voir toutes les boutiques</button></div>' : '') +
    '<div class="meta" id="n-prods"></div><div id="l-prods"></div><div class="actions"><button class="btn small alt" id="r-prods">Actualiser</button></div>';
  $('#q-prods').addEventListener('input', e => { PUB.qp = e.target.value; drawProds(); });
  if (App.filterShop) $('#no-filter').onclick = () => { App.filterShop = null; App.render.products(); };
  $('#r-prods').onclick = async () => { try { await loadProds(true); drawProds(); toast('Actualisé'); } catch (e) { toast(e.message); } };
  $('#l-prods').innerHTML = '<div class="empty">Chargement…</div>';
  try { await loadProds(); drawProds(); } catch (e) { $('#l-prods').innerHTML = '<div class="empty">Lecture impossible : ' + esc(e.message) + '</div>'; }
};
function drawProds() {
  const w = nrm(PUB.qp).split(/\s+/).filter(Boolean);
  const list = (PUB.prods || []).filter(p => {
    if (App.filterShop && p.merchantId !== App.filterShop.id) return false;
    const t = nrm([p.name, p.category, p.desc, p.shopName, p.city].join(' '));
    return w.every(x => t.indexOf(x) > -1);
  });
  $('#n-prods').textContent = list.length + ' produit' + (list.length > 1 ? 's' : '');
  $('#l-prods').innerHTML = !list.length ? '<div class="empty">Aucun produit.</div>' : list.slice(0, 60).map(p => '<div style="margin-bottom:10px">' + prodCard(p, true) + '</div>').join('') +
    (list.length > 60 ? '<div class="hint">Affichage des 60 premiers. Précisez la recherche.</div>' : '');
}

/* ---------- Gestion des produits par le commerçant ---------- */
const PM = { tab: 'list', list: [], q: '', edit: null };

// Lecture d'un tableau collé depuis un Sheet, Excel ou un fichier CSV.
// 1re ligne = titres : Désignation, puis une colonne par condition (carton, paquet, sac…), et au besoin Catégorie, Description.
function parsePaste(txt) {
  const lines = String(txt || '').replace(/\r/g, '').split('\n').filter(l => l.trim());
  if (!lines.length) return { items: [], conds: [], error: 'Rien à lire' };
  const sep = lines[0].indexOf('\t') > -1 ? '\t' : (lines[0].indexOf(';') > -1 ? ';' : ',');
  const rows = lines.map(l => l.split(sep).map(c => c.trim().replace(/^"|"$/g, '').trim()));
  const first = rows[0];
  const hasHeader = first.slice(1).some(c => c && num(c) === null);
  const head = hasHeader ? first.map(c => nrm(c)) : first.map((c, i) => i === 0 ? 'designation' : (i === 1 ? 'prix' : 'prix ' + i));
  const body = hasHeader ? rows.slice(1) : rows;
  const iCat = head.findIndex(h => /^categ/.test(h)), iDesc = head.findIndex(h => /^desc/.test(h));
  const iName = 0;
  const condCols = [];
  head.forEach((h, i) => { if (i !== iName && i !== iCat && i !== iDesc && h) condCols.push({ i, name: h.replace(/\s+/g, ' ') }); });
  const items = [];
  body.forEach(r => {
    const name = (r[iName] || '').trim(); if (!name) return;
    const prices = {};
    condCols.forEach(c => { const v = num(r[c.i]); if (v !== null && v >= 0) prices[c.name] = v; });
    items.push({ name: name.slice(0, 120), category: iCat > -1 ? (r[iCat] || '').slice(0, 60) : '', desc: iDesc > -1 ? (r[iDesc] || '').slice(0, 300) : '', prices });
  });
  return { items, conds: condCols.map(c => c.name) };
}
function prodDoc(name, category, desc, prices, img) {
  return { merchantId: App.user.uid, shopName: App.shop.name, phone: App.shop.phone, city: App.shop.city || '',
    name, nameLower: nrm(name), category: category || '', desc: desc || '', prices, imageUrl: isHttps(img) ? img : '',
    shopOk: shopVisible(App.shop), t: stamp() };
}
const pid = name => App.user.uid + '_' + (slug(name) || String(Date.now()));

async function pmLoad() {
  const q = await db.collection(COL.prods).where('merchantId', '==', App.user.uid).get();
  PM.list = q.docs.map(d => Object.assign({ id: d.id }, d.data())).sort((a, b) => nrm(a.name).localeCompare(nrm(b.name)));
}
App.productManager = el => {
  el.innerHTML = '<div class="card"><h2>Mes produits</h2><div class="actions" id="pm-tabs">' +
    ['list:Ma liste', 'add:Ajouter un produit', 'import:Importer depuis un Sheet'].map(x => { const [k, l] = x.split(':'); return '<button class="btn small' + (PM.tab === k ? '' : ' alt') + '" data-k="' + k + '">' + l + '</button>'; }).join('') +
    '</div><div id="pm-body"></div></div>';
  $('#pm-tabs').addEventListener('click', e => { const b = e.target.closest('button[data-k]'); if (!b) return; PM.tab = b.dataset.k; if (PM.tab !== 'add') PM.edit = null; App.productManager(el); });
  const body = $('#pm-body');
  if (PM.tab === 'add') pmForm(body);
  else if (PM.tab === 'import') pmImport(body);
  else pmList(body);
};
function pmForm(body) {
  const p = PM.edit || { prices: {} };
  const ks = Object.keys(p.prices || {});
  const rows = [0, 1, 2].map(i => {
    const k = ks[i] || ['carton', 'paquet', 'sac'][i];
    return '<div class="row2"><label>Condition<input class="pf-c" maxlength="20" value="' + esc(k) + '"></label><label>Prix (Ar)<input class="pf-p" inputmode="decimal" value="' + esc(ks[i] ? p.prices[ks[i]] : '') + '"></label></div>';
  }).join('');
  body.innerHTML = '<label>Désignation<input id="pf-name" maxlength="120" value="' + esc(p.name) + '"></label>' +
    '<label>Catégorie<input id="pf-cat" maxlength="60" value="' + esc(p.category) + '"></label>' + rows +
    '<p class="hint">Remplissez seulement les prix qui existent. Changez le nom de la condition si besoin (ex. « pièce »).</p>' +
    '<label>Description<textarea id="pf-desc" rows="2" maxlength="300">' + esc(p.desc) + '</textarea></label>' +
    '<label>Lien d\'une photo (facultatif, commence par https://)<input id="pf-img" value="' + esc(p.imageUrl) + '"></label>' +
    '<div class="actions"><button class="btn" id="pf-save">' + (PM.edit ? 'Enregistrer les changements' : 'Ajouter le produit') + '</button></div>';
  $('#pf-save').onclick = async () => {
    const name = $('#pf-name').value.trim();
    if (!name) { toast('Écrivez le nom du produit'); return; }
    const prices = {}, cs = document.querySelectorAll('.pf-c'), ps = document.querySelectorAll('.pf-p');
    cs.forEach((c, i) => { const k = nrm(c.value.trim()).replace(/\s+/g, ' '), v = num(ps[i].value); if (k && v !== null && v >= 0) prices[k] = v; });
    const img = $('#pf-img').value.trim();
    if (img && !isHttps(img)) { toast('Le lien de la photo doit commencer par https://'); return; }
    try {
      const id = PM.edit ? PM.edit.id : pid(name);
      await db.collection(COL.prods).doc(id).set(prodDoc(name, $('#pf-cat').value.trim(), $('#pf-desc').value.trim(), prices, img));
      toast(PM.edit ? 'Produit modifié' : 'Produit ajouté'); PM.edit = null; PM.tab = 'list';
      await pmLoad(); App.productManager($('#prod-mgr'));
    } catch (e) { toast('Enregistrement impossible : ' + e.message); }
  };
}
function pmImport(body) {
  body.innerHTML = '<p class="hint">Dans votre Google Sheet ou Excel, la première ligne contient les titres : <b>Désignation</b>, puis une colonne par condition (<b>carton</b>, <b>paquet</b>, <b>sac</b>…). Vous pouvez ajouter les colonnes <b>Catégorie</b> et <b>Description</b>. Sélectionnez le tableau, copiez-le, puis collez-le ici. Le même produit réimporté est mis à jour, sans doublon.</p>' +
    '<textarea id="im-txt" rows="7" placeholder="Désignation\tcarton\tpaquet\nAllumette\t46200\t4800"></textarea>' +
    '<label>Ou choisissez un fichier .csv<input id="im-file" type="file" accept=".csv,.tsv,.txt,text/csv,text/plain"></label>' +
    '<div class="meta" id="im-sum"></div><div class="actions"><button class="btn" id="im-go">Importer</button></div>';
  const sum = () => { const r = parsePaste($('#im-txt').value); $('#im-sum').textContent = r.error ? '' : r.items.length + ' produit' + (r.items.length > 1 ? 's' : '') + ' reconnu' + (r.items.length > 1 ? 's' : '') + (r.conds.length ? ' · conditions : ' + r.conds.join(', ') : ''); return r; };
  $('#im-txt').addEventListener('input', sum);
  $('#im-file').addEventListener('change', e => { const f = e.target.files && e.target.files[0]; if (!f) return; const rd = new FileReader(); rd.onload = () => { $('#im-txt').value = String(rd.result); sum(); }; rd.readAsText(f); });
  $('#im-go').onclick = async () => {
    const r = sum();
    if (!r.items.length) { toast('Aucun produit reconnu. Vérifiez la première ligne (titres).'); return; }
    if (r.items.length > 500) { toast('Maximum 500 produits à la fois'); return; }
    try {
      await chunked(r.items, 400, async part => {
        const b = db.batch();
        part.forEach(it => b.set(db.collection(COL.prods).doc(pid(it.name)), prodDoc(it.name, it.category, it.desc, it.prices, '')));
        await b.commit();
      });
      toast(r.items.length + ' produit' + (r.items.length > 1 ? 's' : '') + ' importé' + (r.items.length > 1 ? 's' : ''));
      PM.tab = 'list'; await pmLoad(); App.productManager($('#prod-mgr'));
    } catch (e) { toast('Import impossible : ' + e.message); }
  };
}
function pmList(body) {
  body.innerHTML = '<div class="meta">Chargement…</div>';
  pmLoad().then(() => pmDraw(body)).catch(e => { body.innerHTML = '<div class="empty">Lecture impossible : ' + esc(e.message) + '</div>'; });
}
function pmDraw(body) {
  {
    const w = nrm(PM.q).split(/\s+/).filter(Boolean);
    const list = PM.list.filter(p => { const t = nrm(p.name + ' ' + p.category); return w.every(x => t.indexOf(x) > -1); });
    body.innerHTML = '<input id="pl-q" type="search" placeholder="Chercher dans mes produits" value="' + esc(PM.q) + '">' +
      '<div class="meta">' + list.length + ' sur ' + PM.list.length + ' produit' + (PM.list.length > 1 ? 's' : '') + '</div>' +
      '<div class="actions"><button class="btn small alt" id="pl-copy">Copier pour Sheet</button></div>' +
      (list.length ? list.slice(0, 80).map((p, i) => '<div class="card" style="margin-top:8px"><div class="name"><b>' + esc(p.name) + '</b></div>' + (p.category ? '<div class="meta">' + esc(p.category) + '</div>' : '') + pricesHtml(p.prices) +
        '<div class="actions"><button class="btn small alt" data-e="' + esc(p.id) + '">Modifier</button><button class="btn small danger" data-d="' + esc(p.id) + '">Supprimer</button></div></div>').join('') : '<div class="empty">Aucun produit. Ajoutez-en un ou importez votre Sheet.</div>');
    $('#pl-q').addEventListener('input', e => { PM.q = e.target.value; pmDraw(body); const i = $('#pl-q'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); });
    $('#pl-copy').onclick = () => {
      const conds = [...new Set([].concat(...PM.list.map(p => Object.keys(p.prices || {}))))];
      copyText(['Désignation\tCatégorie\tDescription\t' + conds.join('\t')].concat(PM.list.map(p => [p.name, p.category, p.desc].concat(conds.map(c => p.prices && p.prices[c] != null ? p.prices[c] : '')).join('\t'))).join('\n'), 'Copié. Collez dans votre Sheet.');
    };
    let armed = null, tm;
    body.onclick = async e => {
      const be = e.target.closest('button[data-e]'), bd = e.target.closest('button[data-d]');
      if (be) { PM.edit = PM.list.find(p => p.id === be.dataset.e); PM.tab = 'add'; App.productManager($('#prod-mgr')); return; }
      if (bd) {
        if (armed !== bd.dataset.d) { armed = bd.dataset.d; bd.textContent = 'Confirmer ?'; clearTimeout(tm); tm = setTimeout(() => { armed = null; bd.textContent = 'Supprimer'; }, 3000); return; }
        try { await db.collection(COL.prods).doc(bd.dataset.d).delete(); toast('Produit supprimé'); pmList(body); } catch (err) { toast(err.message); }
      }
    };
  }
}
