'use strict';
/* PARTIE 18 : discussions WhatsApp dans le Registre libre (administratrice seulement).
   Depuis le Registre libre, le bouton « Discussions » ouvre toutes les discussions importées : une carte par message
   (date, heure, personne, texte), avec recherche, menus déroulants (personne, groupe, mois, type) et un jour précis.
   Import : le fichier « Exporter la discussion » de WhatsApp (zip ou texte). Toute la discussion est gardée, pas seulement les commandes.
   Les liens de position sont cliquables ; les photos du zip peuvent être envoyées dans le dossier Drive « photo des articles »
   (par le script déjà installé) et chaque message garde le lien de sa photo.
   Collection marche_registre_msg : lisible et modifiable par l'administratrice seule. S'ajoute sans modifier les autres parties. */
(function () {
  const MC = 'marche_registre_msg';
  const M = { rows: null, q: '', per: '', grp: '', mois: '', typ: '', jour: '', n: 150 };
  const MOIS = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Aoû', 'Sep', 'Oct', 'Nov', 'Déc'];
  const p2 = n => String(n).padStart(2, '0');
  const LIEN = /https?:\/\/(?:maps\.app\.goo\.gl|goo\.gl\/maps|(?:www\.)?google\.[a-z.]+\/maps|maps\.google\.[a-z.]+|maps\.apple\.com|goo\.gl)\/\S+/gi;
  const IMGX = /\.(jpe?g|png|webp|gif)$/i;
  const moisDe = d => { const m = /^(\d{4})-(\d{2})-/.exec(d || ''); return m ? m[1] + '-' + m[2] : ''; };
  const moisTxt = k => { const m = /^(\d{4})-(\d{2})$/.exec(k); return m ? MOIS[+m[2] - 1] + ' ' + m[1] : k; };
  const dm = d => { const p = String(d || '').split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : ''; };
  const hash = t => { let h = 5381; for (let i = 0; i < t.length; i++) h = ((h * 33) ^ t.charCodeAt(i)) >>> 0; return h.toString(36); };
  /* Commande ? « Client : … » ou au moins une ligne « quantité + unité + prix » (ex. 1crt 18500, 3 pqt 1300 ar). Recalculé à l'affichage : les anciens messages en profitent aussi. */
  const UNI = 'pqts?|ptq|pkt|crt|ctn|cart\\w*|paquets?|cartons?|sacs?|balles?';
  const cmdOf = r => { if (r._c === undefined) { const tx = String(r.tx || ''); r._c = /^client\s*:/im.test(tx) || tx.split('\n').some(l => new RegExp('\\d\\s*(' + UNI + ')\\b', 'i').test(l) && /\d{3,}/.test(l.replace(/(\d)\s+(\d{3})/g, '$1$2'))); } return r._c; };
  const driveLink = id => 'https://drive.google.com/file/d/' + encodeURIComponent(id) + '/view';

  /* ---------- Lecture du fichier (zip ou texte) ---------- */
  function zipList(buf) {
    const v = new DataView(buf), u = new Uint8Array(buf); let e = -1;
    for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 70000); i--) if (v.getUint32(i, true) === 0x06054b50) { e = i; break; }
    if (e < 0) throw new Error('fichier zip illisible');
    const n = v.getUint16(e + 10, true); let p = v.getUint32(e + 16, true); const out = [];
    for (let k = 0; k < n; k++) {
      if (v.getUint32(p, true) !== 0x02014b50) break;
      const nl = v.getUint16(p + 28, true), xl = v.getUint16(p + 30, true), cl = v.getUint16(p + 32, true);
      const lo = v.getUint32(p + 42, true);
      out.push({ name: new TextDecoder().decode(u.subarray(p + 46, p + 46 + nl)), meth: v.getUint16(p + 10, true), csz: v.getUint32(p + 20, true), lo: lo,
        ds: lo + 30 + v.getUint16(lo + 26, true) + v.getUint16(lo + 28, true) });
      p += 46 + nl + xl + cl;
    }
    return out;
  }
  async function zipData(buf, en) {
    const data = new Uint8Array(buf).subarray(en.ds, en.ds + en.csz);
    if (en.meth === 0) return data;
    const st = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return new Uint8Array(await new Response(st).arrayBuffer());
  }

  /* ---------- Découpage de la discussion en messages ---------- */
  function parseChat(txt, grp) {
    const re = /^\[?(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?,?\s+(\d{1,2})[:h.](\d{2})(?::\d{2})?\]?\s*(?:-\s*)?([^:\n]{1,60}?):\s?(.*)$/;
    const out = []; let cur = null; const now = new Date(), seen = {};
    String(txt || '').replace(/\r/g, '').replace(/[\u200e\u200f\u202f]/g, ' ').split('\n').forEach(l => {
      const m = l.match(re);
      if (m) {
        let y = m[3] ? +m[3] : now.getFullYear(); if (y < 100) y += 2000;
        let dt = new Date(y, +m[2] - 1, +m[1]); if (!m[3] && dt > new Date(now.getTime() + 86400000)) y--;
        cur = { d: y + '-' + p2(+m[2]) + '-' + p2(+m[1]), h: p2(+m[4]) + ':' + m[5], de: m[6].trim().replace(/^~\s*/, ''), tx: m[7], g: grp };
        out.push(cur);
      } else if (cur) cur.tx += '\n' + l;
      else if (l.trim()) { cur = { d: '', h: '', de: '', tx: l, g: grp }; }
    });
    return out.filter(m => m.d).map(m => {
      let tx = m.tx.trim(), photo = '';
      const mm = tx.match(/(?:^|\s)([\w-]+\.(?:jpe?g|png|webp|gif|mp4|opus|pdf|vcf))\s*(?:\((?:fichier joint|file attached)\)|<attached:[^>]*>)?/i) || null;
      if (mm && /\(fichier joint\)|\(file attached\)|<attached:/i.test(tx)) photo = mm[1];
      tx = tx.replace(/[\w-]+\.\w{2,4}\s*\((?:fichier joint|file attached)\)\s*/gi, '').replace(/<attached:[^>]*>/gi, '').replace(/<(?:Médias omis|Media omitted)>/gi, '[média non exporté]').trim();
      const liens = (tx.match(LIEN) || []).filter((x, i, a) => a.indexOf(x) === i);
      const cmd = /^client\s*:/im.test(tx) || (tx.split('\n').filter(l => /\d/.test(l) && /\b(pqt|pkt|crt|ctn|paquets?|cartons?|sacs?)\b/i.test(l)).length >= 2);
      const base = hash(m.g + '|' + m.d + ' ' + m.h + '|' + m.de + '|' + tx);
      seen[base] = (seen[base] || 0) + 1;
      return { id: 'm' + base + (seen[base] > 1 ? '_' + seen[base] : ''), d: m.d, h: m.h, de: m.de, tx: tx, g: m.g, cmd: cmd, liens: liens, pn: photo };
    });
  }
  const grpOf = name => String(name || '').replace(/\.(zip|txt)$/i, '').replace(/\s*\(\d+\)\s*$/, '').replace(/^Discussion WhatsApp avec\s*/i, '').replace(/^WhatsApp Chat with\s*/i, '').trim() || 'WhatsApp';

  /* ---------- Photos : réduction puis envoi dans Drive par le script ---------- */
  function reduire(blob, max) {
    return new Promise((ok, ko) => {
      const im = new Image(), u = URL.createObjectURL(blob);
      im.onload = () => {
        const k = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement('canvas');
        c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u);
        ok(c.toDataURL('image/jpeg', 0.8).split(',')[1]);
      };
      im.onerror = () => { URL.revokeObjectURL(u); ko(new Error('Image illisible')); };
      im.src = u;
    });
  }
  async function envoyerPhoto(bytes, name, fname) {
    const base = window.sheetUrlGet ? await window.sheetUrlGet() : '';
    if (!base) throw new Error('script Google non relié');
    const blob = new Blob([bytes], { type: /\.png$/i.test(fname) ? 'image/png' : 'image/jpeg' });
    const data = await reduire(blob, 1200), idToken = await auth.currentUser.getIdToken();
    const r = await fetch(base, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'photo', idToken, name, data, old: '' }) });
    const j = JSON.parse(await r.text());
    if (!j.ok) throw new Error(j.err || 'refusé');
    return j.id;
  }

  /* ---------- Base de données ---------- */
  async function load() {
    const q = await db.collection(MC).get();
    M.rows = q.docs.map(d => Object.assign({ id: d.id }, d.data()));
    M.rows.sort((a, b) => (b.d + b.h).localeCompare(a.d + a.h));
  }
  function opts(key) { return [...new Set(M.rows.map(r => r[key]).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'fr')); }
  function filtre() {
    const w = nrm(M.q).split(/\s+/).filter(Boolean);
    return M.rows.filter(r => {
      if (M.per && r.de !== M.per) return false;
      if (M.grp && r.g !== M.grp) return false;
      if (M.mois && moisDe(r.d) !== M.mois) return false;
      if (M.jour && r.d !== M.jour) return false;
      if (M.typ === 'cmd' && !cmdOf(r)) return false;
      if (M.typ === 'pos' && !(r.liens && r.liens.length)) return false;
      if (M.typ === 'pho' && !(r.pn || r.ph)) return false;
      if (M.typ === 'aut' && (cmdOf(r) || (r.liens && r.liens.length) || r.pn || r.ph)) return false;
      if (w.length) { const t = nrm([r.tx, r.de, r.g, dm(r.d), r.h].join(' | ')); if (!w.every(x => t.indexOf(x) > -1)) return false; }
      return true;
    });
  }

  /* ---------- Écran ---------- */
  function card(r) {
    const liens = (r.liens || []).map((u, i) => '<a class="btn small alt" target="_blank" rel="noopener" href="' + esc(u) + '">📍 Position' + (r.liens.length > 1 ? ' ' + (i + 1) : '') + '</a>').join(' ');
    const ph = r.ph ? '<a class="btn small alt" target="_blank" rel="noopener" href="' + esc(driveLink(r.ph)) + '">🖼 Photo</a>' : (r.pn ? '<span class="meta">Photo : ' + esc(r.pn) + ' (non envoyée)</span>' : '');
    return '<div class="card" style="margin:6px 0;' + (cmdOf(r) ? 'background:rgba(60,160,80,.12);border-color:rgba(60,160,80,.5)' : '') + '">' +
      '<div class="meta"><b>' + esc(r.de || '—') + '</b> · ' + dm(r.d) + ' ' + esc(r.h) + ' · ' + esc(r.g || '') + (cmdOf(r) ? ' · <b>Commande</b>' : '') +
      ' <button class="btn small danger" data-del="' + esc(r.id) + '" style="float:right">×</button></div>' +
      '<div style="white-space:pre-wrap;word-break:break-word;margin-top:4px">' + esc(r.tx) + '</div>' +
      ((liens || ph) ? '<div class="actions" style="margin-top:6px">' + liens + ' ' + ph + '</div>' : '') + '</div>';
  }
  const sel = (id, label, list, cur, fmt) => '<select id="' + id + '"><option value="">' + label + '</option>' + list.map(v => '<option value="' + esc(v) + '"' + (v === cur ? ' selected' : '') + '>' + esc(fmt ? fmt(v) : v) + '</option>').join('') + '</select>';
  function liste(ov) {
    const L = filtre(), shown = L.slice(0, M.n);
    ov.querySelector('#ms-cnt').textContent = L.length + ' message(s)' + (L.length !== M.rows.length ? ' sur ' + M.rows.length : '');
    ov.querySelector('#ms-list').innerHTML = shown.map(card).join('') + (L.length > shown.length ? '<div class="actions"><button class="btn small alt" id="ms-more">Afficher plus (' + (L.length - shown.length) + ')</button></div>' : '') || '<div class="empty">Aucun message. Importez une discussion avec le bouton « Importer ».</div>';
  }
  function filtres(ov) {
    ov.querySelector('#ms-flt').innerHTML =
      sel('ms-per', 'Toutes les personnes', opts('de'), M.per) + sel('ms-grp', 'Tous les groupes', opts('g'), M.grp) +
      sel('ms-mois', 'Tous les mois', [...new Set(M.rows.map(r => moisDe(r.d)))].filter(Boolean).sort().reverse(), M.mois, moisTxt) +
      '<select id="ms-typ">' + [['', 'Tous les types'], ['cmd', 'Commandes'], ['pos', 'Positions'], ['pho', 'Photos'], ['aut', 'Autres messages']].map(o => '<option value="' + o[0] + '"' + (o[0] === M.typ ? ' selected' : '') + '>' + o[1] + '</option>').join('') + '</select>' +
      (() => { const c = {}; M.rows.forEach(r => { if (r.d) c[r.d] = (c[r.d] || 0) + 1; }); const ds = Object.keys(c).sort().reverse();
        return '<select id="ms-jsel"><option value="">Toutes les dates</option>' + ds.map(d => '<option value="' + d + '"' + (d === M.jour ? ' selected' : '') + '>' + dm(d) + ' (' + c[d] + ')</option>').join('') + '</select>'; })() +
      '<input id="ms-jour" type="date" value="' + esc(M.jour) + '" title="Choisir un jour dans le calendrier">';
  }
  function ouvrir() {
    const ov = document.createElement('div');
    ov.style.cssText = 'position:fixed;top:0;left:0;width:100vw;height:100%;max-width:100%;overflow:hidden;z-index:10001;background:#fff;display:flex;flex-direction:column';
    ov.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;padding:10px 12px;border-bottom:1px solid #ddd"><b>Discussions WhatsApp</b><span><button class="btn small" id="ms-imp">Importer</button> <button class="btn small alt" id="ms-x">Fermer</button></span></div>' +
      '<input type="file" id="ms-file" multiple accept=".zip,.txt,application/zip,application/x-zip-compressed,text/plain,application/octet-stream" style="display:none">' +
      '<div style="padding:8px 12px;border-bottom:1px solid #eee"><input id="ms-q" type="search" placeholder="Chercher : Mme Prisca, pizza, lalana…" value="' + esc(M.q) + '">' +
      '<div id="ms-flt" style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:6px"></div><div class="meta" id="ms-cnt" style="margin-top:4px"></div><div class="meta" id="ms-st"></div></div>' +
      '<div id="ms-list" style="flex:1;min-height:0;overflow:auto;padding:6px 12px"><div class="meta">Chargement…</div></div>';
    document.body.appendChild(ov);
    const st = t => { ov.querySelector('#ms-st').textContent = t; };
    const refresh = () => { filtres(ov); liste(ov); };
    load().then(refresh).catch(e => { ov.querySelector('#ms-list').innerHTML = '<div class="empty">Lecture impossible : ' + esc(e.message) + '<br>Les règles Firestore doivent contenir marche_registre_msg.</div>'; });
    ov.querySelector('#ms-x').onclick = () => ov.remove();
    ov.querySelector('#ms-q').oninput = e => { M.q = e.target.value; M.n = 150; if (M.rows) liste(ov); };
    ov.onchange = e => {
      const k = { 'ms-per': 'per', 'ms-grp': 'grp', 'ms-mois': 'mois', 'ms-typ': 'typ', 'ms-jour': 'jour', 'ms-jsel': 'jour' }[e.target.id];
      if (k) { M[k] = e.target.value; M.n = 150; if (k === 'jour') filtres(ov); liste(ov); }
    };
    ov.onclick = async e => {
      if (e.target.closest('#ms-more')) { M.n += 200; liste(ov); return; }
      const b = e.target.closest('button[data-del]');
      if (b) {
        if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Sûr ?'; setTimeout(() => { b.dataset.sure = ''; b.textContent = '×'; }, 3000); return; }
        try { await db.collection(MC).doc(b.dataset.del).delete(); M.rows = M.rows.filter(x => x.id !== b.dataset.del); liste(ov); } catch (err) { st('Suppression impossible : ' + err.message); }
        return;
      }
      if (e.target.closest('#ms-imp')) ov.querySelector('#ms-file').click();
    };
    ov.querySelector('#ms-file').onchange = async e => {
      const files = [...(e.target.files || [])]; e.target.value = ''; if (!files.length) return;
      try { if (!M.rows) await load(); await importer(files, st); await load(); refresh(); }
      catch (err) { st('Import impossible : ' + err.message); }
    };
  }

  /* ---------- Import ---------- */
  async function importer(files, st) {
    let tot = 0, neufs = 0, phs = 0, echecs = 0;
    for (const f of files) {
      const buf = await f.arrayBuffer(), u = new Uint8Array(buf), isZip = u[0] === 0x50 && u[1] === 0x4b;
      let txt = '', images = {}, entries = [];
      if (isZip) {
        entries = zipList(buf);
        const te = entries.find(x => /\.txt$/i.test(x.name)); if (!te) throw new Error('aucun texte dans le zip');
        txt = new TextDecoder('utf-8').decode(await zipData(buf, te));
        entries.forEach(x => { if (IMGX.test(x.name)) images[x.name.split('/').pop()] = x; });
      } else txt = new TextDecoder('utf-8').decode(buf);
      const g = grpOf(f.name), msgs = parseChat(txt, g);
      if (!msgs.length) { st('Aucun message lu dans ' + f.name); continue; }
      tot += msgs.length;
      const have = {}; M.rows.forEach(r => { have[r.id] = r; });
      const nouveaux = msgs.filter(m => !have[m.id]);
      for (let i = 0; i < nouveaux.length; i += 400) {
        const b = db.batch();
        nouveaux.slice(i, i + 400).forEach(m => { const d = { d: m.d, h: m.h, de: m.de, tx: m.tx, g: m.g, cmd: m.cmd, liens: m.liens, pn: m.pn, t: stamp() }; b.set(db.collection(MC).doc(m.id), d); });
        await b.commit(); st(Math.min(i + 400, nouveaux.length) + ' / ' + nouveaux.length + ' messages enregistrés…');
      }
      neufs += nouveaux.length;
      /* photos du zip : envoyées dans Drive seulement si le script Google est relié */
      const avecPhoto = msgs.filter(m => m.pn && images[m.pn] && !(have[m.id] && have[m.id].ph));
      if (avecPhoto.length && window.sheetUrlGet && await window.sheetUrlGet()) {
        for (let i = 0; i < avecPhoto.length; i++) {
          const m = avecPhoto[i]; st('Photo ' + (i + 1) + ' / ' + avecPhoto.length + ' envoyée dans Drive…');
          try {
            const id = await envoyerPhoto(await zipData(buf, images[m.pn]), 'WA ' + g + ' ' + m.d + ' ' + m.pn, m.pn);
            await db.collection(MC).doc(m.id).set({ ph: id }, { merge: true }); phs++;
          } catch (err) { echecs++; if (echecs === 1) st('Photo non envoyée : ' + err.message); }
        }
      }
    }
    st(tot + ' message(s) lus · ' + neufs + ' nouveau(x) · ' + phs + ' photo(s) envoyée(s)' + (echecs ? ' · ' + echecs + ' photo(s) en échec' : '') + '.');
  }

  /* ---------- Bouton « Discussions » dans le Registre libre ---------- */
  new MutationObserver(() => {
    const a = document.getElementById('rg-add');
    if (a && !document.getElementById('rg-msg')) {
      const b = document.createElement('button'); b.className = 'btn small alt'; b.id = 'rg-msg'; b.textContent = 'Discussions';
      b.onclick = ouvrir; a.parentNode.insertBefore(b, a.nextSibling);
    }
  }).observe(document.body, { childList: true, subtree: true });
})();
