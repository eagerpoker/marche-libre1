'use strict';
/* PARTIE 9 : fiche membre.
   À l'inscription, le membre donne son nom, son e-mail, son téléphone WhatsApp et sa ville, et accepte que l'administrateur les lise.
   Plus tard, dans « Compte », il peut compléter sa fiche : adresse et position (facultatives).
   La fiche est enregistrée dans Firebase (collection marche_members) pour être envoyée ensuite vers le Sheet de l'administrateur.
   Elle n'est affichée nulle part dans le site, sauf au membre lui-même. Cette partie s'ajoute sans modifier les autres. */
(function () {
  const MC = 'marche_members';
  const PEND = { v: null };
  const prevAccount = App.render.account;

  /* ---------- Inscription : champs en plus et accord ---------- */
  function decorateSignup() {
    const go = $('#a-go');
    if (!go || !$('#a-name') || $('#m-ok')) return;
    go.parentNode.insertAdjacentHTML('beforebegin',
      '<label>Téléphone WhatsApp<input id="m-phone" type="tel" maxlength="30" placeholder="034 00 000 00" autocomplete="tel"></label>' +
      '<label>Ville ou secteur<input id="m-city" maxlength="60" autocomplete="address-level2"></label>' +
      '<label style="flex-direction:row;align-items:flex-start;gap:8px"><input id="m-ok" type="checkbox" style="width:auto;margin-top:3px">' +
      '<span>J\'accepte que mon nom, mon e-mail, mon téléphone et ma ville soient enregistrés et lus par l\'administrateur pour gérer le site.</span></label>');
    const orig = go.onclick;
    go.onclick = async () => {
      if (!$('#m-ok').checked) { toast('Cochez l\'accord pour créer le compte'); return; }
      PEND.v = { mail: $('#a-mail').value.trim().toLowerCase(), name: $('#a-name').value.trim(), phone: $('#m-phone').value.trim(), city: $('#m-city').value.trim() };
      await orig();
    };
  }

  /* ---------- Création et mise à jour de la fiche à la connexion ---------- */
  async function ensure(u) {
    const ref = db.collection(MC).doc(u.uid), s = await ref.get();
    if (!s.exists) {
      const p = PEND.v && PEND.v.mail === String(u.email || '').toLowerCase() ? PEND.v : null;
      await ref.set({ name: (p && p.name) || u.displayName || '', email: u.email || '', phone: (p && p.phone) || '', city: (p && p.city) || '', address: '', loc: null,
        consentAt: p ? stamp() : null, createdAt: stamp(), lastLogin: stamp(), blocked: false, note: '' });
      PEND.v = null;
      try { if (window.sheetPush) window.sheetPush('Membres', [[(p && p.name) || u.displayName || '', u.email || '', new Date().toLocaleString('fr-FR'), (p && p.phone) || '', (p && p.city) || '', '', '', 'membre', new Date().toLocaleString('fr-FR'), p ? new Date().toLocaleString('fr-FR') : '', '', u.uid]]); } catch (e) {}
    } else {
      await ref.update({ lastLogin: stamp() });
    }
  }
  window.addEventListener('DOMContentLoaded', () => {
    if (typeof auth === 'undefined' || !auth) return;
    auth.onAuthStateChanged(async u => { if (u) { try { await ensure(u); } catch (e) {} } });
  });

  /* ---------- Compte : ma fiche ---------- */
  async function ficheCard() {
    const el = $('#v-account'); if (!el || !App.user) return;
    const box = document.createElement('div');
    box.className = 'card'; box.id = 'm-fiche'; box.innerHTML = '<h2>Ma fiche</h2><div class="meta">Chargement…</div>';
    el.appendChild(box);
    let cur = {};
    try { const s = await db.collection(MC).doc(App.user.uid).get(); cur = s.exists ? s.data() : {}; } catch (e) { box.innerHTML = '<h2>Ma fiche</h2><div class="meta">Lecture impossible : ' + esc(e.message) + '</div>'; return; }
    let loc = cur.loc || null;
    const locTxt = () => !loc ? 'Aucune position enregistrée.' : 'Position enregistrée : ' + loc.lat + ', ' + loc.lng + (loc.acc ? ' (précision environ ' + loc.acc + ' m)' : '');
    box.innerHTML = '<h2>Ma fiche</h2><p class="hint">Ces informations sont lues par l\'administrateur du site. Elles ne sont pas affichées aux autres membres.</p>' +
      '<label>Nom<input id="mf-name" maxlength="60" value="' + esc(cur.name || App.user.displayName || '') + '"></label>' +
      '<div class="row2"><label>Téléphone WhatsApp<input id="mf-phone" type="tel" maxlength="30" value="' + esc(cur.phone) + '"></label><label>Ville ou secteur<input id="mf-city" maxlength="60" value="' + esc(cur.city) + '"></label></div>' +
      '<label>Adresse (facultatif)<input id="mf-addr" maxlength="120" value="' + esc(cur.address) + '"></label>' +
      '<div class="meta" id="mf-loc">' + esc(locTxt()) + '</div>' +
      '<div class="actions"><button class="btn small alt" id="mf-gps">Enregistrer ma position</button><button class="btn small alt" id="mf-clr">Effacer</button></div>' +
      '<label style="flex-direction:row;align-items:flex-start;gap:8px"><input id="mf-ok" type="checkbox" style="width:auto;margin-top:3px"' + (cur.consentAt ? ' checked' : '') + '>' +
      '<span>J\'accepte que ces informations soient enregistrées et lues par l\'administrateur pour gérer le site.</span></label>' +
      '<div class="actions"><button class="btn" id="mf-save">Enregistrer ma fiche</button></div>';
    $('#mf-gps').onclick = () => {
      if (!navigator.geolocation) { toast('Position non disponible sur cet appareil'); return; }
      toast('Recherche de la position…');
      navigator.geolocation.getCurrentPosition(p => {
        loc = { lat: +p.coords.latitude.toFixed(6), lng: +p.coords.longitude.toFixed(6), acc: Math.round(p.coords.accuracy || 0) };
        $('#mf-loc').textContent = locTxt(); toast('Position prête : appuyez sur Enregistrer ma fiche');
      }, () => toast('Position refusée : autorisez la localisation pour ce site dans Chrome'), { enableHighAccuracy: true, timeout: 20000 });
    };
    $('#mf-clr').onclick = () => { loc = null; $('#mf-loc').textContent = locTxt(); };
    $('#mf-save').onclick = async () => {
      if (!$('#mf-ok').checked) { toast('Cochez l\'accord pour enregistrer votre fiche'); return; }
      const name = $('#mf-name').value.trim(); if (!name) { toast('Écrivez votre nom'); return; }
      try {
        const d = { name: name.slice(0, 60), phone: $('#mf-phone').value.trim(), city: $('#mf-city').value.trim(), address: $('#mf-addr').value.trim(), loc: loc || null };
        if (!cur.consentAt) d.consentAt = stamp();
        await db.collection(MC).doc(App.user.uid).set(d, { merge: true });
        try { await App.user.updateProfile({ displayName: d.name }); } catch (e) {}
        cur.consentAt = cur.consentAt || true; nav(); toast('Fiche enregistrée');
      } catch (e) { toast('Enregistrement impossible : ' + e.message); }
    };
  }

  App.render.account = function () {
    prevAccount();
    if (App.user) ficheCard(); else decorateSignup();
  };
})();
