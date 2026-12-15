'use strict';
/* PARTIE 4 : espace administrateur (valider, suspendre, supprimer les boutiques et leurs produits). */
const AD = { shops: [], f: 'pending', q: '', open: null, prods: [] };

async function adLoad() {
  const q = await db.collection(COL.shops).get();
  AD.shops = q.docs.map(d => Object.assign({ id: d.id }, d.data())).sort((a, b) => tsOf(b) - tsOf(a));
}
App.render.admin = async () => {
  const el = $('#v-admin');
  if (!App.admin) { el.innerHTML = '<div class="empty">Réservé à l\'administrateur.</div>'; return; }
  el.innerHTML = '<div class="empty">Chargement…</div>';
  try { await adLoad(); adDraw(); } catch (e) { el.innerHTML = '<div class="empty">Lecture impossible : ' + esc(e.message) + '</div>'; }
};
function adDraw() {
  const el = $('#v-admin');
  const cnt = s => AD.shops.filter(x => s === 'all' || x.status === s).length;
  const chips = [['pending', 'En attente'], ['approved', 'Visibles'], ['suspended', 'Suspendues'], ['all', 'Toutes']];
  const w = nrm(AD.q).split(/\s+/).filter(Boolean);
  const list = AD.shops.filter(s => (AD.f === 'all' || s.status === AD.f) && w.every(x => nrm([s.name, s.owner, s.phone, s.email, s.city].join(' ')).indexOf(x) > -1));
  el.innerHTML = '<div class="card"><h2>Administration</h2><div class="meta">' + cnt('all') + ' boutique' + (cnt('all') > 1 ? 's' : '') + ' · ' + cnt('pending') + ' en attente</div>' +
    '<input id="ad-q" type="search" placeholder="Chercher (nom, téléphone, e-mail, ville)" value="' + esc(AD.q) + '">' +
    '<div class="actions" id="ad-f">' + chips.map(c => '<button class="btn small' + (AD.f === c[0] ? '' : ' alt') + '" data-f="' + c[0] + '">' + c[1] + ' (' + cnt(c[0]) + ')</button>').join('') + '</div></div>' +
    (list.length ? list.map(s => '<div class="card" data-id="' + esc(s.id) + '"><h2>' + esc(s.name) + '</h2>' +
      '<div><span class="pill' + (s.status === 'approved' ? '' : ' wait') + '">' + esc(STATUS[s.status] || s.status) + '</span></div>' +
      '<div class="meta">' + [s.owner, s.phone, s.email].filter(Boolean).map(esc).join(' · ') + '</div>' +
      '<div class="meta">' + [s.city, s.address].filter(Boolean).map(esc).join(' · ') + '</div>' +
      (s.desc ? '<div class="meta">' + esc(s.desc) + '</div>' : '') +
      '<div class="actions">' + (s.status !== 'approved' ? '<button class="btn small" data-a="approved">Valider</button>' : '') +
      (s.status !== 'suspended' ? '<button class="btn small alt" data-a="suspended">Suspendre</button>' : '') +
      '<button class="btn small alt" data-a="prods">Produits</button><button class="btn small danger" data-a="del">Supprimer</button></div>' +
      (AD.open === s.id ? '<div id="ad-prods"></div>' : '') + '</div>').join('') : '<div class="empty">Aucune boutique ici.</div>');
  $('#ad-q').addEventListener('input', e => { AD.q = e.target.value; adDraw(); const i = $('#ad-q'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); });
  $('#ad-f').addEventListener('click', e => { const b = e.target.closest('button[data-f]'); if (b) { AD.f = b.dataset.f; adDraw(); } });
  if (AD.open) adProds(AD.open);
}
async function adSetStatus(id, status) {
  await db.collection(COL.shops).doc(id).update({ status });
  const sd = (await db.collection(COL.shops).doc(id).get()).data() || {};
  const vis = shopVisible(Object.assign({}, sd, { status }));
  const q = await db.collection(COL.prods).where('merchantId', '==', id).get();
  await chunked(q.docs, 400, async part => { const b = db.batch(); part.forEach(x => b.update(x.ref, { shopOk: vis })); await b.commit(); });
  const s = AD.shops.find(x => x.id === id); if (s) s.status = status;
  PUB.shops = null; PUB.prods = null;
}
async function adDelete(id) {
  const q = await db.collection(COL.prods).where('merchantId', '==', id).get();
  await chunked(q.docs, 400, async part => { const b = db.batch(); part.forEach(x => b.delete(x.ref)); await b.commit(); });
  await db.collection(COL.shops).doc(id).delete();
  AD.shops = AD.shops.filter(x => x.id !== id); PUB.shops = null; PUB.prods = null;
}
async function adProds(id) {
  const box = $('#ad-prods'); if (!box) return;
  box.innerHTML = '<div class="meta">Chargement…</div>';
  try {
    const q = await db.collection(COL.prods).where('merchantId', '==', id).get();
    AD.prods = q.docs.map(d => Object.assign({ id: d.id }, d.data())).sort((a, b) => nrm(a.name).localeCompare(nrm(b.name)));
    box.innerHTML = '<div class="meta">' + AD.prods.length + ' produit' + (AD.prods.length > 1 ? 's' : '') + '</div>' +
      AD.prods.slice(0, 100).map(p => '<div class="card" style="margin-top:6px"><b>' + esc(p.name) + '</b>' + pricesHtml(p.prices) + '<div class="actions"><button class="btn small danger" data-pd="' + esc(p.id) + '">Retirer</button></div></div>').join('');
  } catch (e) { box.innerHTML = '<div class="meta">' + esc(e.message) + '</div>'; }
}
document.addEventListener('click', async e => {
  if (!App.admin || App.tab !== 'admin') return;
  const pd = e.target.closest('button[data-pd]');
  if (pd) {
    try { await db.collection(COL.prods).doc(pd.dataset.pd).delete(); PUB.prods = null; toast('Produit retiré'); adProds(AD.open); } catch (err) { toast(err.message); }
    return;
  }
  const b = e.target.closest('.card[data-id] button[data-a]'); if (!b) return;
  const id = b.closest('.card').dataset.id, a = b.dataset.a;
  try {
    if (a === 'approved' || a === 'suspended') { await adSetStatus(id, a); toast(a === 'approved' ? 'Boutique validée' : 'Boutique suspendue'); adDraw(); }
    else if (a === 'prods') { AD.open = AD.open === id ? null : id; adDraw(); }
    else if (a === 'del') {
      if (b.dataset.armed !== '1') { b.dataset.armed = '1'; b.textContent = 'Confirmer ?'; setTimeout(() => { b.dataset.armed = ''; b.textContent = 'Supprimer'; }, 3000); return; }
      await adDelete(id); toast('Boutique supprimée'); adDraw();
    }
  } catch (err) { toast('Action impossible : ' + err.message); }
});
