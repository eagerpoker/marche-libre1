'use strict';
/* PARTIE 12 : le vendeur choisit si ses produits sont publics ou privés.
   Public : visibles par tous les membres (onglets Boutiques et Produits).
   Privé : visibles seulement par le vendeur (pour sa prise de commande). */
(function () {
  const prevMe = App.render.me;
  function pubNow() { return App.shop && (App.shop.isPublic !== undefined ? App.shop.isPublic === true : App.shop.method !== 'table'); }

  function card() {
    const el = $('#v-me'); if (!el || !App.user || !App.shop || App.shop.status !== 'approved') return;
    const old = $('#vis-card'); if (old) old.remove();
    const on = pubNow(), d = document.createElement('div');
    d.className = 'card'; d.id = 'vis-card';
    d.innerHTML = '<h2>Mes produits : public ou privé ?</h2>' +
      '<div class="meta">Actuellement : <b>' + (on ? 'public' : 'privé') + '</b></div>' +
      '<p class="hint">' + (on ? 'Tous les membres voient votre boutique et vos produits.' : 'Seul vous voyez vos produits. Ils servent à votre prise de commande, personne d\'autre ne les voit.') + '</p>' +
      '<div class="actions"><button class="btn small' + (on ? '' : ' alt') + '" data-v="1">Public</button><button class="btn small' + (on ? ' alt' : '') + '" data-v="0">Privé</button></div>';
    el.appendChild(d);
    d.onclick = async e => {
      const b = e.target.closest('button[data-v]'); if (!b) return;
      const v = b.dataset.v === '1'; if (v === pubNow()) return;
      try {
        await db.collection(COL.shops).doc(App.user.uid).update({ isPublic: v });
        App.shop.isPublic = v;
        const q = await db.collection(COL.prods).where('merchantId', '==', App.user.uid).get(), vis = shopVisible(App.shop);
        await chunked(q.docs, 400, async part => { const bt = db.batch(); part.forEach(x => bt.update(x.ref, { shopOk: vis })); await bt.commit(); });
        PUB.shops = null; PUB.prods = null;
        toast(v ? 'Vos produits sont publics' : 'Vos produits sont privés'); card();
      } catch (err) { toast('Changement impossible : ' + err.message); }
    };
  }
  App.render.me = function () {
    const r = prevMe.apply(this, arguments);
    Promise.resolve(r).then(() => setTimeout(card, 0)).catch(() => {});
    return r;
  };
})();
