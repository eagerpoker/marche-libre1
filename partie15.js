'use strict';
/* PARTIE 15 : registre libre (administratrice seulement).
   Un tableau comme le registre de gestion : une ligne = une opération.
   Colonnes FIXES : Date, Mois, Code 1 (V/A/D), Code 2 (E/S). Les autres colonnes (Action, Entre/achat, Vente, Reste, Prix, Cours euro,
   Commentaire, Nom client…) sont modifiables depuis le bouton « Colonnes » : renommer, ajouter, supprimer, avec menus déroulants.
   Enregistrement automatique dans Firebase (collection marche_registre, lisible et modifiable par l'administratrice seule).
   Une zone « Analyser » donne les totaux à partir de quelques mots. */
(function () {
  const RC = 'marche_registre', CFG = 'marche_registre_cfg';
  const MOIS = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Aoû', 'Sep', 'Oct', 'Nov', 'Déc'];
  /* Colonnes fixes (ne changent jamais) */
  const FIXES = [
    { k: 'date', t: 'Date', w: 130, kind: 'date', fixe: true },
    { k: 'mois', t: 'Moi', w: 80, kind: 'list', seed: () => MOIS, fixe: true },
    { k: 'c1', t: 'V/A/D', w: 90, kind: 'list', fixe: true },
    { k: 'c2', t: 'E/S', w: 90, kind: 'list', fixe: true }
  ];
  /* Colonnes modifiables : kind = list (déroulant + saisie libre) | num (nombre ou texte libre, déroulant) | text */
  const DEFAUT = [
    { k: 'act', t: 'Action', kind: 'list' }, { k: 'ach', t: 'Entre/achat', kind: 'num' }, { k: 'ven', t: 'Vente', kind: 'num' },
    { k: 'res', t: 'Reste', kind: 'num' }, { k: 'prix', t: 'Prix (ar)', kind: 'num' }, { k: 'euro', t: 'Cours euro', kind: 'num' },
    { k: 'com', t: 'Commentaire', kind: 'list' }, { k: 'cli', t: 'Nom client', kind: 'list' }
  ];
  let COLS = FIXES.concat(DEFAUT.map(c => Object.assign({ w: c.kind === 'list' ? 150 : 95 }, c)));
  const setCols = list => { COLS = FIXES.concat(list.map(c => Object.assign({ w: c.kind === 'num' ? 95 : 150 }, c))); };
  const R = { rows: null, syn: {}, q: '', open: false, cols: DEFAUT.map(c => Object.assign({}, c)) };
  const toN = v => { const n = parseFloat(String(v == null ? '' : v).replace(/\s/g, '').replace(',', '.')); return isNaN(n) ? null : n; };
  const fN = n => (Math.round(n * 10000) / 10000).toString().replace('.', ',');
  const mois = d => { const m = /^(\d{4})-(\d{2})-/.exec(d || ''); return m ? MOIS[+m[2] - 1] + m[1].slice(2) : ''; };
  const norm = s => nrm(String(s || ''));

  async function load() {
    const q = await db.collection(RC).get();
    R.rows = q.docs.map(d => Object.assign({ id: d.id }, d.data())).sort((a, b) => (a.date || '').localeCompare(b.date || '') || (a.n || 0) - (b.n || 0));
    try { const s = await db.collection(CFG).doc('syn').get(); R.syn = s.exists ? (s.data().map || {}) : {}; } catch (e) { R.syn = {}; }
    try { const s = await db.collection(CFG).doc('cols').get(); if (s.exists && Array.isArray(s.data().list) && s.data().list.length) R.cols = s.data().list; } catch (e) {}
    setCols(R.cols);
    R.rows.forEach(r => { if (r.act === undefined && r.des !== undefined) r.act = r.des; });
  }
  function synText() { return Object.keys(R.syn).map(a => a + ' = ' + R.syn[a]).join('\n'); }
  function applySyn(v) { const k = norm(v); return Object.keys(R.syn).some(a => norm(a) === k) ? R.syn[Object.keys(R.syn).find(a => norm(a) === k)] : v; }
  function opts(c) {
    const set = new Set(c.seed ? c.seed() : []);
    R.rows.forEach(r => { if (r[c.k]) set.add(String(r[c.k])); });
    if (c.k === 'act') Object.keys(R.syn).forEach(a => set.add(R.syn[a]));
    return [...set].sort((a, b) => a.localeCompare(b, 'fr'));
  }

  /* ---------- Enregistrement automatique ---------- */
  const timers = {};
  function plan(r) {
    clearTimeout(timers[r.id]);
    timers[r.id] = setTimeout(async () => {
      const d = {}; COLS.forEach(c => { d[c.k] = r[c.k] == null ? '' : r[c.k]; }); d.n = r.n || Date.now(); d.t = stamp();
      try { await db.collection(RC).doc(r.id).set(d); status('Enregistré à ' + new Date().toLocaleTimeString('fr-FR')); }
      catch (e) { status('Enregistrement impossible : ' + e.message); }
    }, 700);
  }
  function status(t) { const e = document.getElementById('rg-st'); if (e) e.textContent = t; }

  /* ---------- Analyse ---------- */
  function analyse(txt) {
    const w = norm(txt).split(/\s+/).filter(Boolean);
    if (!w.length) return 'Écrivez quelques mots : une désignation, un mois, un code… Exemple : « farine Nov ».';
    const list = R.rows.filter(r => { const t = norm(COLS.map(c => r[c.k]).join(' | ')); return w.every(x => t.indexOf(x) > -1); });
    if (!list.length) return 'Aucune ligne ne correspond.';
    let a = 0, v = 0, rs = 0, ra = false;
    list.forEach(r => { const x = toN(r.ach), y = toN(r.ven), z = toN(r.res); if (x != null) a += x; if (y != null) v += y; if (z != null) { rs += z; ra = true; } });
    return list.length + ' ligne(s) · Entre/achat : ' + fN(a) + ' · Vente : ' + fN(v) + ' · Reste : ' + fN(ra ? rs : a - v);
  }

  /* ---------- Écran ---------- */
  function cell(c, r) {
    const v = r[c.k] == null ? '' : r[c.k], base = 'style="width:' + c.w + 'px" data-k="' + c.k + '"';
    if (c.kind === 'date') return '<input type="date" ' + base + ' value="' + esc(v) + '">';
    if (c.kind === 'list') return '<input ' + base + ' list="rg-dl-' + c.k + '" value="' + esc(v) + '" autocomplete="off">';
    if (c.kind === 'text') return '<input ' + base + ' value="' + esc(v) + '" autocomplete="off">';
    return '<input ' + base + ' inputmode="decimal" list="rg-dl-' + c.k + '" value="' + esc(v) + '" autocomplete="off">';
  }
  function draw(ov) {
    const body = ov.querySelector('#rg-body');
    body.innerHTML = COLS.filter(c => c.kind === 'list' || c.kind === 'num').map(c => '<datalist id="rg-dl-' + c.k + '"></datalist>').join('') +
      '<div style="overflow:auto;max-width:100%"><table style="border-collapse:collapse"><thead><tr>' + COLS.map(c => '<th style="position:sticky;top:0;background:#d9ead3;padding:6px;text-align:left;font-size:13px;min-width:' + c.w + 'px">' + esc(c.t) + '</th>').join('') + '<th style="position:sticky;top:0;background:#d9ead3"></th></tr></thead><tbody>' +
      R.rows.map(r => '<tr data-id="' + esc(r.id) + '">' + COLS.map(c => '<td style="padding:2px">' + cell(c, r) + '</td>').join('') + '<td><button class="btn small danger" data-del="' + esc(r.id) + '">×</button></td></tr>').join('') +
      '</tbody></table></div>';
    COLS.filter(c => c.kind === 'list' || c.kind === 'num').forEach(c => { const dl = body.querySelector('#rg-dl-' + c.k); if (dl) dl.innerHTML = opts(c).map(o => '<option value="' + esc(o) + '">').join(''); });
  }
  function recalcRes(r) { const a = toN(r.ach), v = toN(r.ven); if ((r.res === '' || r.res == null) && (a != null || v != null)) r.res = fN((a || 0) - (v || 0)); }

  function open() {
    const ov = document.createElement('div');
    ov.style.cssText = 'position:fixed;top:0;left:0;width:100vw;height:100%;max-width:100%;overflow:hidden;z-index:9999;background:#fff;display:flex;flex-direction:column';
    ov.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;padding:10px 12px;border-bottom:1px solid #ddd"><b>Registre libre</b><button class="btn small alt" id="rg-x">Fermer</button></div>' +
      '<div style="padding:8px 12px;border-bottom:1px solid #eee"><input id="rg-q" type="search" placeholder="Analyser : farine Nov, vente Déc, code E…"><div class="meta" id="rg-an" style="margin-top:4px"></div></div>' +
      '<div id="rg-body" style="flex:1;min-width:0;min-height:0;overflow:auto;padding:6px"><div class="meta">Chargement…</div></div>' +
      '<div style="padding:8px 12px;border-top:1px solid #ddd"><div class="meta" id="rg-st"></div><div class="actions"><button class="btn small" id="rg-add">+ Ligne</button><button class="btn small alt" id="rg-syn">Synonymes</button><button class="btn small alt" id="rg-cols">Colonnes</button></div></div>';
    document.body.appendChild(ov);
    ov.querySelector('#rg-x').onclick = () => ov.remove();
    ov.querySelector('#rg-q').oninput = e => { ov.querySelector('#rg-an').textContent = e.target.value.trim() ? analyse(e.target.value) : ''; };
    load().then(() => draw(ov)).catch(e => { ov.querySelector('#rg-body').innerHTML = '<div class="empty">Lecture impossible : ' + esc(e.message) + '</div>'; });
    const body = ov.querySelector('#rg-body');
    const rowOf = el => { const tr = el.closest('tr'); return tr ? R.rows.find(x => x.id === tr.dataset.id) : null; };
    body.onchange = e => {
      const t = e.target, r = rowOf(t); if (!r || !t.dataset.k) return;
      let v = t.value.trim();
      if (t.dataset.k === 'act') { v = applySyn(v); t.value = v; }
      r[t.dataset.k] = v;
      if (t.dataset.k === 'date' && !r.mois) { r.mois = mois(v); t.closest('tr').querySelector('[data-k="mois"]').value = r.mois; }
      if (t.dataset.k === 'ach' || t.dataset.k === 'ven') { r.res = ''; recalcRes(r); const rc = t.closest('tr').querySelector('[data-k="res"]'); if (rc) rc.value = r.res; }
      plan(r);
      const dl = ov.querySelector('#rg-dl-' + t.dataset.k); const c = COLS.find(z => z.k === t.dataset.k);
      if (dl && c) dl.innerHTML = opts(c).map(o => '<option value="' + esc(o) + '">').join('');
    };
    body.onclick = async e => {
      const b = e.target.closest('button[data-del]'); if (!b) return;
      if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Sûr ?'; setTimeout(() => { b.dataset.sure = ''; b.textContent = '×'; }, 3000); return; }
      try { await db.collection(RC).doc(b.dataset.del).delete(); R.rows = R.rows.filter(x => x.id !== b.dataset.del); draw(ov); status('Ligne supprimée'); } catch (err) { status('Suppression impossible : ' + err.message); }
    };
    ov.querySelector('#rg-add').onclick = () => {
      if (!R.rows) return;
      const last = R.rows[R.rows.length - 1] || {}, today = new Date().toISOString().slice(0, 10);
      const r = { id: db.collection(RC).doc().id, n: Date.now(), date: today, mois: mois(today), c1: last.c1 || '', c2: '' }; COLS.forEach(c => { if (r[c.k] === undefined) r[c.k] = ''; });
      R.rows.push(r); plan(r); draw(ov);
      const last2 = body.querySelector('tr:last-child [data-k="act"]'); if (last2) { last2.focus(); last2.scrollIntoView({ block: 'center' }); }
    };
    ov.querySelector('#rg-cols').onclick = () => colonnes(ov);
    ov.querySelector('#rg-syn').onclick = () => {
      const t = prompt('Synonymes : une ligne par synonyme, au format  alias = désignation\nExemple :  sac farine = Farine', synText());
      if (t === null) return;
      const map = {}; t.split('\n').forEach(l => { const p = l.split('='); if (p.length === 2 && p[0].trim() && p[1].trim()) map[p[0].trim()] = p[1].trim(); });
      R.syn = map; db.collection(CFG).doc('syn').set({ map }).then(() => status('Synonymes enregistrés')).catch(e => status('Échec : ' + e.message));
    };
  }

  /* ---------- Gérer les colonnes modifiables ---------- */
  function colonnes(ov) {
    const w = document.createElement('div');
    w.style.cssText = 'position:fixed;inset:0;z-index:10000;background:#fff;display:flex;flex-direction:column';
    let list = R.cols.map(c => Object.assign({}, c));
    const KIND = [['list', 'Liste déroulante'], ['num', 'Nombre (ou libre)'], ['text', 'Texte libre']];
    const dr = () => {
      w.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;padding:10px 12px;border-bottom:1px solid #ddd"><b>Colonnes</b><button class="btn small alt" id="cl-x">Fermer</button></div>' +
        '<div style="flex:1;overflow:auto;padding:10px 12px"><p class="hint">Date, Moi, V/A/D et E/S sont fixes. Les autres colonnes se modifient : renommer, changer le type, ajouter, supprimer. Les données déjà saisies restent.</p>' +
        list.map((c, i) => '<div class="card" data-i="' + i + '"><label>Titre<input data-t value="' + esc(c.t) + '"></label>' +
          '<label>Type<select data-kd>' + KIND.map(k => '<option value="' + k[0] + '"' + (c.kind === k[0] ? ' selected' : '') + '>' + k[1] + '</option>').join('') + '</select></label>' +
          '<div class="actions"><button class="btn small alt" data-up>↑</button><button class="btn small alt" data-dn>↓</button><button class="btn small danger" data-rm>Supprimer</button></div></div>').join('') +
        '<div class="actions"><button class="btn small" id="cl-add">+ Colonne</button></div></div>' +
        '<div style="padding:8px 12px;border-top:1px solid #ddd"><button class="btn" id="cl-ok" style="width:100%">Enregistrer les colonnes</button></div>';
      w.querySelector('#cl-x').onclick = () => w.remove();
      w.querySelector('#cl-add').onclick = () => { list.push({ k: 'x' + Date.now().toString(36), t: 'Nouvelle colonne', kind: 'list' }); dr(); };
      w.querySelector('#cl-ok').onclick = async () => {
        const ok = list.every(c => c.t.trim());
        if (!ok) { toast('Chaque colonne doit avoir un titre'); return; }
        try {
          await db.collection(CFG).doc('cols').set({ list: list.map(c => ({ k: c.k, t: c.t.trim().slice(0, 30), kind: c.kind })) });
          R.cols = list; setCols(list); w.remove(); draw(ov); toast('Colonnes enregistrées');
        } catch (e) { toast('Échec : ' + e.message); }
      };
      w.onchange = e => { const card = e.target.closest('[data-i]'); if (!card) return; const c = list[+card.dataset.i]; if (e.target.matches('[data-t]')) c.t = e.target.value; if (e.target.matches('[data-kd]')) c.kind = e.target.value; };
      w.onclick = e => {
        const card = e.target.closest('[data-i]'); if (!card) return; const i = +card.dataset.i;
        if (e.target.matches('[data-up]') && i > 0) { list.splice(i - 1, 0, list.splice(i, 1)[0]); dr(); }
        if (e.target.matches('[data-dn]') && i < list.length - 1) { list.splice(i + 1, 0, list.splice(i, 1)[0]); dr(); }
        if (e.target.matches('[data-rm]')) { const b = e.target; if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Sûr ? Appuyez encore'; return; } list.splice(i, 1); dr(); }
      };
    };
    dr(); document.body.appendChild(w);
  }

  /* ---------- Carte dans le menu Administration ---------- */
  const _ad = adDraw;
  adDraw = function () {
    _ad();
    const el = $('#v-admin'); if (!el || !App.admin || $('#rg-card')) return;
    const d = document.createElement('div'); d.className = 'card'; d.id = 'rg-card';
    d.innerHTML = '<h2>Registre libre</h2><p class="hint">Votre tableau de gestion : comme votre feuille de calcul : date, moi, codes fixes ; les autres colonnes se modifient. Visible par vous seule.</p><div class="actions"><button class="btn" id="rg-open">Ouvrir le registre</button></div>';
    const after = $('#sh-card'); if (after && after.nextSibling) el.insertBefore(d, after.nextSibling); else el.insertBefore(d, el.firstChild);
    $('#rg-open').onclick = open;
  };
})();
