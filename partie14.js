'use strict';
/* PARTIE 14 : photo d'un article.
   Le vendeur ajoute une photo depuis la liste des articles ; la photo est réduite sur le téléphone puis enregistrée
   dans le dossier Drive « photo des articles » de l'administrateur (par le script Apps Script).
   Le bouton affiche ensuite la photo enregistrée. */
(function () {
  const DOSSIER = 'photo des articles';
  const url = id => 'https://drive.google.com/thumbnail?id=' + encodeURIComponent(id) + '&sz=w1000';

  function reduire(file, max) {
    return new Promise((ok, ko) => {
      const im = new Image(), u = URL.createObjectURL(file);
      im.onload = () => {
        const k = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement('canvas');
        c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
        URL.revokeObjectURL(u);
        ok(c.toDataURL('image/jpeg', 0.8).split(',')[1]);
      };
      im.onerror = () => { URL.revokeObjectURL(u); ko(new Error('Image illisible')); };
      im.src = u;
    });
  }

  async function envoyer(prod, file) {
    const base = window.sheetUrlGet ? await window.sheetUrlGet() : '';
    if (!base) throw new Error('Le script n\'est pas encore relié : demandez à l\'administrateur d\'appuyer sur « Envoyer vers mon Sheet »');
    const data = await reduire(file, 900), idToken = await auth.currentUser.getIdToken();
    const r = await fetch(base, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: 'photo', idToken, name: prod.name, data, old: prod.photoId || '' }) });
    const j = await r.json();
    if (!j.ok) throw new Error(j.err || 'Envoi refusé');
    await db.collection(COL.prods).doc(prod.id).update({ photoId: j.id });
    prod.photoId = j.id;
  }

  window.photoOpen = function (prod, refresh) {
    if (!prod) return;
    const ov = document.createElement('div');
    ov.style.cssText = 'position:fixed;inset:0;z-index:9999;background:#fff;display:flex;flex-direction:column';
    const draw = () => {
      ov.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;padding:10px 12px;border-bottom:1px solid #ddd"><b>' + esc(prod.name) + '</b><button class="btn small alt" id="ph-x">Fermer</button></div>' +
        '<div style="flex:1;display:flex;align-items:center;justify-content:center;overflow:auto;padding:8px;background:#f3f4f2">' +
        (prod.photoId ? '<img id="ph-img" src="' + url(prod.photoId) + '" alt="" style="max-width:100%;max-height:100%;object-fit:contain">' : '<div class="meta">Aucune photo pour cet article.</div>') + '</div>' +
        '<div style="padding:10px 12px;border-top:1px solid #ddd"><div class="meta" id="ph-msg">Dossier Drive : ' + esc(DOSSIER) + '</div>' +
        '<label class="btn" style="display:block;text-align:center;margin-top:6px">' + (prod.photoId ? 'Changer la photo' : 'Ajouter une photo') + '<input id="ph-f" type="file" accept="image/*" style="display:none"></label></div>';
      ov.querySelector('#ph-x').onclick = () => { ov.remove(); if (refresh) refresh(); };
      const img = ov.querySelector('#ph-img');
      if (img) img.onerror = () => { ov.querySelector('#ph-msg').textContent = 'La photo ne se charge pas : vérifiez la connexion.'; };
      ov.querySelector('#ph-f').onchange = async e => {
        const f = e.target.files && e.target.files[0]; if (!f) return;
        const m = ov.querySelector('#ph-msg'); m.textContent = 'Envoi de la photo…';
        try { await envoyer(prod, f); toast('Photo enregistrée'); draw(); }
        catch (err) { m.textContent = 'Échec : ' + err.message; }
      };
    };
    draw(); document.body.appendChild(ov);
  };
})();
