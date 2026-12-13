'use strict';
/* PARTIE 2 : compte (connexion) et fiche de la boutique du commerçant. */
const AUTH_ERR = {
  'auth/invalid-credential': 'E-mail ou mot de passe incorrect',
  'auth/wrong-password': 'E-mail ou mot de passe incorrect',
  'auth/user-not-found': 'E-mail ou mot de passe incorrect',
  'auth/email-already-in-use': 'Cet e-mail a déjà un compte',
  'auth/weak-password': 'Mot de passe trop court (6 caractères minimum)',
  'auth/invalid-email': 'E-mail invalide',
  'auth/too-many-requests': 'Trop d\'essais, réessayez plus tard',
  'auth/network-request-failed': 'Pas de connexion'
};
const errMsg = e => AUTH_ERR[e && e.code] || ('Erreur : ' + ((e && e.message) || e));

App.render.account = () => {
  const el = $('#v-account');
  if (App.user) {
    el.innerHTML = '<div class="card"><h2>Mon compte</h2><div class="meta">' + esc(App.user.email) + '</div>' +
      (App.admin ? '<div><span class="pill">Administrateur</span></div>' : '') +
      '<div class="actions"><button class="btn alt" id="a-out">Se déconnecter</button></div></div>';
    $('#a-out').onclick = () => auth.signOut().then(() => { show('shops'); toast('Déconnecté'); });
    return;
  }
  el.innerHTML = '<div class="card"><h2>Connexion</h2>' +
    '<p class="hint">Les acheteurs n\'ont pas besoin de compte. Un compte sert aux commerçants qui veulent vendre.</p>' +
    '<label>E-mail<input id="a-mail" type="email" autocomplete="username"></label>' +
    '<label>Mot de passe<input id="a-pw" type="password" autocomplete="current-password"></label>' +
    '<div class="actions"><button class="btn" id="a-in">Se connecter</button><button class="btn alt" id="a-up">Créer un compte</button></div>' +
    '<div class="actions"><button class="btn small alt" id="a-forgot">Mot de passe oublié</button></div></div>';
  const val = () => ({ m: $('#a-mail').value.trim(), p: $('#a-pw').value });
  $('#a-in').onclick = async () => {
    const v = val(); if (!v.m || !v.p) { toast('Écrivez l\'e-mail et le mot de passe'); return; }
    try { await auth.signInWithEmailAndPassword(v.m, v.p); toast('Connecté'); } catch (e) { toast(errMsg(e)); }
  };
  $('#a-up').onclick = async () => {
    const v = val(); if (!v.m || !v.p) { toast('Écrivez l\'e-mail et le mot de passe'); return; }
    try { await auth.createUserWithEmailAndPassword(v.m, v.p); toast('Compte créé'); show('me'); } catch (e) { toast(errMsg(e)); }
  };
  $('#a-forgot').onclick = async () => {
    const v = val(); if (!v.m) { toast('Écrivez d\'abord votre e-mail'); return; }
    try { await auth.sendPasswordResetEmail(v.m); toast('E-mail envoyé. Vérifiez votre boîte.'); } catch (e) { toast(errMsg(e)); }
  };
};

function shopFormHtml(s) {
  s = s || {};
  return '<label>Nom de la boutique ou de la société<input id="s-name" maxlength="80" value="' + esc(s.name) + '"></label>' +
    '<label>Nom du responsable<input id="s-owner" maxlength="80" value="' + esc(s.owner) + '"></label>' +
    '<div class="row2"><label>Téléphone WhatsApp<input id="s-phone" type="tel" maxlength="30" placeholder="034 00 000 00" value="' + esc(s.phone) + '"></label>' +
    '<label>Ville ou secteur<input id="s-city" maxlength="60" value="' + esc(s.city) + '"></label></div>' +
    '<label>Adresse<input id="s-addr" maxlength="120" value="' + esc(s.address) + '"></label>' +
    '<label>Description<textarea id="s-desc" rows="3" maxlength="400" placeholder="Ce que vous vendez, gros ou détail…">' + esc(s.desc) + '</textarea></label>';
}
function readShopForm() {
  return { name: $('#s-name').value.trim(), owner: $('#s-owner').value.trim(), phone: $('#s-phone').value.trim(),
    city: $('#s-city').value.trim(), address: $('#s-addr').value.trim(), desc: $('#s-desc').value.trim() };
}

App.render.me = () => {
  const el = $('#v-me');
  if (!App.user) {
    el.innerHTML = '<div class="empty">Connectez-vous pour créer votre boutique et ajouter vos produits.<br><br><button class="btn" id="go-acc">Connexion ou création de compte</button></div>';
    $('#go-acc').onclick = () => show('account');
    return;
  }
  if (!App.shop) {
    el.innerHTML = '<div class="card"><h2>Créer ma boutique</h2><p class="hint">Votre boutique sera visible après validation par l\'administrateur.</p>' + shopFormHtml() +
      '<div class="actions"><button class="btn" id="s-create">Envoyer pour validation</button></div></div>';
    $('#s-create').onclick = async () => {
      const d = readShopForm();
      if (!d.name || !d.phone) { toast('Le nom et le téléphone sont obligatoires'); return; }
      try {
        await db.collection(COL.shops).doc(App.user.uid).set(Object.assign(d, { status: 'pending', email: App.user.email, t: stamp() }));
        App.shop = Object.assign({ id: App.user.uid, status: 'pending', email: App.user.email }, d);
        nav(); App.render.me(); toast('Boutique envoyée. En attente de validation.');
      } catch (e) { toast('Enregistrement impossible : ' + e.message); }
    };
    return;
  }
  const s = App.shop;
  el.innerHTML = '<div class="card"><h2>' + esc(s.name) + '</h2><div><span class="pill' + (s.status === 'approved' ? '' : ' wait') + '">' + esc(STATUS[s.status] || s.status) + '</span></div>' +
    (s.status !== 'approved' ? '<p class="hint">Vous pouvez déjà ajouter vos produits. Ils seront visibles dès la validation.</p>' : '') +
    '<div class="actions"><button class="btn small alt" id="s-edit">Modifier ma fiche</button></div><div id="s-form" hidden>' + shopFormHtml(s) +
    '<div class="actions"><button class="btn" id="s-save">Enregistrer</button></div></div></div><div id="prod-mgr"></div>';
  $('#s-edit').onclick = () => { $('#s-form').hidden = !$('#s-form').hidden; };
  $('#s-save').onclick = async () => {
    const d = readShopForm();
    if (!d.name || !d.phone) { toast('Le nom et le téléphone sont obligatoires'); return; }
    try {
      await db.collection(COL.shops).doc(App.user.uid).update(d);
      Object.assign(App.shop, d);
      const q = await db.collection(COL.prods).where('merchantId', '==', App.user.uid).get();
      await chunked(q.docs, 400, async part => {
        const b = db.batch();
        part.forEach(x => b.update(x.ref, { shopName: d.name, phone: d.phone, city: d.city }));
        await b.commit();
      });
      nav(); App.render.me(); toast('Fiche enregistrée');
    } catch (e) { toast('Enregistrement impossible : ' + e.message); }
  };
  if (App.productManager) App.productManager($('#prod-mgr'));
};
