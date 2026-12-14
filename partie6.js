'use strict';
/* PARTIE 6 : inscription simple (compte neutre, comme sur un réseau social) puis choix « client » ou « commerçant ».
   Un compte neutre voit les boutiques et les produits. Pour vendre, la personne choisit « Je veux vendre »,
   fait une demande ; après la confirmation de l'administrateur, il devient vendeur et choisit sa méthode (tableau ou formulaire). Cette partie s'ajoute sans modifier les autres. */
(function () {
  const prevAccount = App.render.account;
  const prevMe = App.render.me;
  const prevNav = nav;
  App.sell = false;

  /* Onglet « Vendre » tant que la personne n'a pas de boutique */
  nav = function () {
    prevNav();
    const t = $('#t-me');
    if (t) t.textContent = (App.user && !App.shop) ? 'Vendre' : 'Mon espace';
    const w = $('#who');
    if (w && App.user && !App.shop && App.user.displayName) w.textContent = App.user.displayName;
  };

  /* Compte : inscription / connexion */
  let mode = 'in';
  App.render.account = () => {
    if (App.user) {
      prevAccount();
      const m = $('#v-account .meta');
      if (m && App.user.displayName) m.insertAdjacentHTML('beforebegin', '<div><b>' + esc(App.user.displayName) + '</b></div>');
      return;
    }
    const up = mode === 'up';
    const el = $('#v-account');
    el.innerHTML = '<div class="card"><h2>' + (up ? 'Créer un compte' : 'Connexion') + '</h2>' +
      '<p class="hint">' + (up
        ? 'Gratuit. Avec un compte, vous parcourez tous les produits et contactez les boutiques. Si un jour vous voulez vendre, vous pourrez créer votre boutique.'
        : 'Entrez votre e-mail et votre mot de passe.') + '</p>' +
      (up ? '<label>Votre nom<input id="a-name" maxlength="60" autocomplete="name"></label>' : '') +
      '<label>E-mail<input id="a-mail" type="email" autocomplete="username"></label>' +
      '<label>Mot de passe' + (up ? ' (6 caractères minimum)' : '') + '<input id="a-pw" type="password" autocomplete="' + (up ? 'new-password' : 'current-password') + '"></label>' +
      '<div class="actions"><button class="btn" id="a-go">' + (up ? 'Créer mon compte' : 'Se connecter') + '</button>' +
      '<button class="btn alt" id="a-sw">' + (up ? 'J\'ai déjà un compte' : 'Créer un compte') + '</button></div>' +
      (up ? '' : '<div class="actions"><button class="btn small alt" id="a-forgot">Mot de passe oublié</button></div>') + '</div>';
    $('#a-sw').onclick = () => { mode = up ? 'in' : 'up'; App.render.account(); };
    $('#a-go').onclick = async () => {
      const m = $('#a-mail').value.trim(), p = $('#a-pw').value;
      if (!m || !p) { toast('Écrivez l\'e-mail et le mot de passe'); return; }
      try {
        if (up) {
          const name = $('#a-name').value.trim();
          if (!name) { toast('Écrivez votre nom'); return; }
          const c = await auth.createUserWithEmailAndPassword(m, p);
          try { await c.user.updateProfile({ displayName: name }); } catch (e) {}
          App.sell = false; mode = 'in';
          toast('Bienvenue ' + name); show('products');
        } else {
          await auth.signInWithEmailAndPassword(m, p); mode = 'in'; toast('Connecté'); show('products');
        }
      } catch (e) { toast(errMsg(e)); }
    };
    const f = $('#a-forgot');
    if (f) f.onclick = async () => {
      const m = $('#a-mail').value.trim(); if (!m) { toast('Écrivez d\'abord votre e-mail'); return; }
      try { await auth.sendPasswordResetEmail(m); toast('E-mail envoyé. Vérifiez votre boîte.'); } catch (e) { toast(errMsg(e)); }
    };
  };

  /* Vendre : le membre fait une demande ; après la confirmation de l'administrateur, il choisit sa méthode */
  App.render.me = () => {
    if (!App.user) { prevMe(); return; }
    const el = $('#v-me'), sh = App.shop;
    if (!sh) {
      if (!App.sell) {
        el.innerHTML = '<div class="card"><h2>Que voulez-vous faire ?</h2>' +
          '<p class="hint">Votre compte de membre est prêt. Vous pouvez parcourir le site sans rien d\'autre. Pour vendre, faites une demande : l\'administrateur la confirme.</p>' +
          '<div class="actions"><button class="btn alt" id="c-buy">Je regarde les produits</button>' +
          '<button class="btn" id="c-sell">Je veux vendre</button></div></div>';
        $('#c-buy').onclick = () => show('products');
        $('#c-sell').onclick = () => { App.sell = true; App.render.me(); };
        return;
      }
      prevMe();
      const h = $('#v-me h2'); if (h) h.textContent = 'Demande pour vendre';
      const p = $('#v-me .hint'); if (p) p.textContent = 'Décrivez votre boutique. Après la confirmation de l\'administrateur, vous deviendrez vendeur et vous choisirez votre méthode.';
      const btn = $('#s-create');
      if (btn) {
        btn.textContent = 'Envoyer ma demande';
        const bk = document.createElement('div');
        bk.className = 'actions';
        bk.innerHTML = '<button class="btn small alt" id="c-back">Retour</button>';
        btn.parentNode.parentNode.appendChild(bk);
        $('#c-back').onclick = () => { App.sell = false; App.render.me(); };
      }
      return;
    }
    if (sh.status !== 'approved') {
      el.innerHTML = '<div class="card"><h2>' + esc(sh.name) + '</h2><div><span class="pill wait">' + esc(STATUS[sh.status] || sh.status) + '</span></div>' +
        '<p class="hint">' + (sh.status === 'suspended'
          ? 'Votre boutique est suspendue. Contactez l\'administrateur.'
          : 'Votre demande est envoyée. Dès que l\'administrateur la confirme, vous devenez vendeur et vous choisissez votre méthode.') + '</p></div>';
      return;
    }
    if (!sh.method) {
      el.innerHTML = '<div class="card"><h2>Vous êtes vendeur</h2>' +
        '<p class="hint">Votre boutique « ' + esc(sh.name) + ' » est confirmée. Choisissez comment vous voulez gérer vos produits. Vous pourrez changer à tout moment.</p>' +
        '<div class="actions"><button class="btn" data-m="table">' + METHODS.table + '</button></div>' +
        '<p class="hint">Un tableau dans le site, comme un Sheet, pour vos prix et vos commandes.</p>' +
        '<div class="actions"><button class="btn alt" data-m="form">' + METHODS.form + '</button></div></div>';
      el.querySelectorAll('[data-m]').forEach(b => {
        b.onclick = async () => {
          const m = b.getAttribute('data-m');
          try {
            await db.collection(COL.shops).doc(App.user.uid).update({ method: m });
            sh.method = m; App.render.me(); toast(METHODS[m]);
          } catch (e) { toast('Impossible : ' + e.message); }
        };
      });
      return;
    }
    prevMe();
  };
})();
