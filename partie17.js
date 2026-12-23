'use strict';
/* PARTIE 17 : les nouvelles inscriptions doivent être confirmées par l'administrateur.
   - Un nouveau membre voit « Inscription en attente » tant que l'administrateur n'a pas confirmé.
   - L'administrateur confirme ou refuse dans Administration > « Inscriptions à confirmer ». */
(function () {
  const MC = 'marche_members';
  let unsub = null, gate = null, wasGated = false;

  function hideGate() { if (gate) { gate.remove(); gate = null; } }
  function showGate(refused, u) {
    hideGate();
    gate = document.createElement('div');
    gate.style.cssText = 'position:fixed;inset:0;z-index:9999;background:var(--bg,#f2f4f1);display:flex;align-items:center;justify-content:center;padding:18px;overflow:auto';
    gate.innerHTML = '<div class="card" style="max-width:420px;width:100%"><h2>' + (refused ? 'Inscription non acceptée' : 'Inscription en attente') + '</h2>' +
      '<p class="hint" style="font-size:15px">' + (refused
        ? 'L\'administrateur n\'a pas accepté cette inscription. Si c\'est une erreur, contactez-le directement.'
        : 'Votre compte est créé. L\'administrateur doit le confirmer avant que vous puissiez utiliser le site. Cette page se met à jour toute seule dès la confirmation.') + '</p>' +
      '<div class="meta">' + esc(u.email || '') + '</div>' +
      '<div class="actions"><button class="btn alt" id="gt-out">Se déconnecter</button></div></div>';
    document.body.appendChild(gate);
    gate.querySelector('#gt-out').onclick = () => { auth.signOut(); };
    wasGated = true;
  }
  async function watch(u) {
    try { if ((await db.collection(COL.admins).doc(u.uid).get()).exists) return; } catch (e) {}
    unsub = db.collection(MC).doc(u.uid).onSnapshot(s => {
      if (!s.exists) return;
      const d = s.data();
      if (d.blocked === true) showGate(true, u);
      else if (d.approved === false) showGate(false, u);
      else { hideGate(); if (wasGated) { wasGated = false; location.reload(); } }
    }, () => {});
  }
  window.addEventListener('DOMContentLoaded', () => {
    if (typeof auth === 'undefined' || !auth) return;
    auth.onAuthStateChanged(u => {
      if (unsub) { unsub(); unsub = null; }
      hideGate(); wasGated = false;
      if (u) watch(u);
    });
  });

  /* ---------- Administration : inscriptions à confirmer ---------- */
  async function card() {
    const el = $('#v-admin'); if (!el || !App.admin || $('#in-card')) return;
    const d = document.createElement('div'); d.className = 'card'; d.id = 'in-card';
    d.innerHTML = '<h2>Inscriptions à confirmer</h2><div id="in-list" class="meta">Chargement…</div>';
    el.insertBefore(d, el.firstChild);
    async function load() {
      const box = $('#in-list'); if (!box) return;
      try {
        const q = await db.collection(MC).where('approved', '==', false).get();
        const rows = q.docs.map(x => Object.assign({ id: x.id }, x.data())).filter(x => !App.user || x.id !== App.user.uid).sort((a, b) => tsOf({ t: b.createdAt }) - tsOf({ t: a.createdAt }));
        $('#in-card h2').textContent = 'Inscriptions à confirmer' + (rows.filter(r => !r.blocked).length ? ' (' + rows.filter(r => !r.blocked).length + ')' : '');
        if (!rows.length) { box.innerHTML = 'Aucune inscription en attente.'; return; }
        box.innerHTML = rows.map(r => '<div style="padding:8px 0;border-bottom:1px solid var(--line)"><b>' + esc(r.name || '(sans nom)') + '</b>' + (r.blocked ? ' <span class="pill">refusée</span>' : '') +
          '<div class="meta">' + esc([r.email, r.phone, r.city].filter(Boolean).join(' · ')) + '</div>' +
          '<div class="actions"><button class="btn small" data-ok="' + esc(r.id) + '">Confirmer</button>' + (r.blocked ? '' : '<button class="btn small danger" data-no="' + esc(r.id) + '">Refuser</button>') + '</div></div>').join('');
      } catch (e) { box.textContent = 'Lecture impossible : ' + e.message; }
    }
    d.onclick = async e => {
      const ok = e.target.closest('button[data-ok]'), no = e.target.closest('button[data-no]');
      if (!ok && !no) return;
      try {
        if (ok) await db.collection(MC).doc(ok.dataset.ok).update({ approved: true, blocked: false, approvedAt: stamp() });
        else await db.collection(MC).doc(no.dataset.no).update({ blocked: true });
        toast(ok ? 'Inscription confirmée' : 'Inscription refusée'); load();
      } catch (err) { toast('Impossible : ' + err.message); }
    };
    load();
  }
  const _ad = adDraw;
  adDraw = function () { _ad(); card(); };
})();
