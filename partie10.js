'use strict';
/* PARTIE 10 : envoi vers le Sheet de l'administrateur (onglets Produits, Commandes, Membres).
   L'adresse du script reste dans le navigateur de l'administrateur, jamais dans le site public. */
(function () {
  const K = 'mk-sheet-cfg';
  const load = () => { try { return JSON.parse(localStorage.getItem(K)) || {}; } catch (e) { return {}; } };
  const save = c => { try { localStorage.setItem(K, JSON.stringify(c)); } catch (e) {} };
  const dt = t => { try { const d = t && t.toDate ? t.toDate() : null; return d ? d.toLocaleString('fr-FR') : ''; } catch (e) { return ''; } };
  const pos = l => l && l.lat ? l.lat + ',' + l.lng : '';

  async function collect(msg) {
    msg('Lecture des produits…');
    const P = await db.collection('marche_products').get();
    const prods = [['Boutique', 'Désignation', 'Filière', 'Catégorie', 'Conditions et prix', 'Ville', 'Téléphone']];
    P.forEach(s => { const d = s.data(); prods.push([d.shopName || '', d.name || '', d.filiere || '', d.category || '',
      Object.keys(d.prices || {}).map(k => k + ' : ' + d.prices[k]).join(' | '), d.city || '', d.phone || '']); });
    msg('Lecture des commandes…');
    const O = await db.collection('marche_orders').get();
    const cmds = [['Date', 'Boutique', 'Client', 'Secteur', 'Téléphone', 'E-mail', 'Adresse', 'Position', 'Article', 'Unité', 'Quantité', 'Prix', 'Total ligne', 'Total commande', 'Commentaire']];
    O.forEach(s => { const d = s.data(); (d.lines && d.lines.length ? d.lines : [{}]).forEach(l => cmds.push([d.date || dt(d.t), d.shopName || '', d.client || '', d.secteur || '', d.tel || '', d.mail || '', d.adr || '', pos(d.loc),
      l.n || '', l.u || '', l.q || '', l.pr || '', (l.q || 0) * (l.pr || 0), d.total || '', d.note || ''])); });
    msg('Lecture des membres…');
    const M = await db.collection('marche_members').get();
    const S = await db.collection('marche_merchants').get(), st = {};
    S.forEach(s => { st[s.id] = s.data().status; });
    const mem = [['Nom', 'E-mail', 'Date d\'inscription', 'Téléphone WhatsApp', 'Ville ou secteur', 'Adresse', 'Position GPS', 'Statut', 'Dernière connexion', 'Accord le', 'Note', 'Identifiant']];
    M.forEach(s => { const d = s.data(), v = st[s.id];
      mem.push([d.name || '', d.email || '', dt(d.createdAt), d.phone || '', d.city || '', d.address || '', pos(d.loc),
        d.blocked ? 'suspendu' : (v === 'approved' ? 'vendeur' : (v === 'suspended' ? 'suspendu' : 'membre')), dt(d.lastLogin), dt(d.consentAt), d.note || '', s.id]); });
    return { Produits: prods, Commandes: cmds, Membres: mem };
  }

  function card() {
    const el = $('#v-admin'); if (!el || !App.admin) return;
    const c = load(), d = document.createElement('div');
    d.className = 'card'; d.id = 'sh-card';
    d.innerHTML = '<h2>Mon Sheet</h2><p class="hint">Envoie les produits, les commandes et les membres vers votre Google Sheet (3 onglets). Ces deux champs restent sur votre téléphone.</p>' +
      '<label>Adresse du script<input id="sh-url" value="' + esc(c.url || '') + '" placeholder="https://script.google.com/macros/s/…/exec"></label>' +
      '<label>Mot secret<input id="sh-code" value="' + esc(c.code || '') + '"></label>' +
      '<div class="actions"><button class="btn" id="sh-go">Envoyer vers mon Sheet</button></div><div class="meta" id="sh-msg"></div>';
    el.insertBefore(d, el.firstChild);
    const msg = t => { $('#sh-msg').textContent = t; };
    $('#sh-go').onclick = async () => {
      const url = $('#sh-url').value.trim(), code = $('#sh-code').value.trim();
      if (!/^https:\/\/script\.google\.com\//.test(url) || !code) { msg('Collez l\'adresse du script et le mot secret.'); return; }
      save({ url, code });
      try {
        const data = await collect(msg); msg('Envoi…');
        await fetch(url, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ code, data }) });
        msg('Envoyé à ' + new Date().toLocaleTimeString('fr-FR') + ' : ' + (data.Produits.length - 1) + ' produit(s), ' + (data.Commandes.length - 1) + ' ligne(s) de commande, ' + (data.Membres.length - 1) + ' membre(s). Ouvrez le Sheet pour vérifier.');
      } catch (e) { msg('Échec : ' + e.message); }
    };
  }
  const _ad = adDraw;
  adDraw = function () { _ad(); card(); };
})();
