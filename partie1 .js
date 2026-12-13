'use strict';
/* PARTIE 1 : base du site (outils, onglets, connexion à Firebase). Ne plus la modifier. */
const CFG = window.MARCHE_CONFIG || {};
const $ = s => document.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nrm = x => String(x == null ? '' : x).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const fmt = n => (n == null || n === '') ? '' : Number(n).toLocaleString('fr-FR');
const num = x => {
  if (x === '' || x == null) return null;
  const n = Number(String(x).replace(/[\s  ]/g, '').replace(',', '.'));
  return isNaN(n) ? null : n;
};
function waDigits(t) {
  let d = String(t || '').replace(/\D/g, '');
  if (d.indexOf('00') === 0) d = d.slice(2);
  if (d.charAt(0) === '0') d = '261' + d.slice(1);
  return d;
}
let _tm;
function toast(m) {
  const t = $('#toast'); t.textContent = m; t.classList.add('on');
  clearTimeout(_tm); _tm = setTimeout(() => t.classList.remove('on'), 3200);
}
async function copyText(text, okMsg) {
  try { await navigator.clipboard.writeText(text); toast(okMsg || 'Copié'); return; } catch (e) {}
  const ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
  document.body.appendChild(ta); ta.select();
  try { document.execCommand('copy'); toast(okMsg || 'Copié'); } catch (e) { toast('Copie impossible'); }
  ta.remove();
}
const COL = { shops: 'marche_merchants', prods: 'marche_products', admins: 'marche_admins' };
const STATUS = { pending: 'En attente de validation', approved: 'Boutique visible', suspended: 'Suspendue' };
const App = { user: null, admin: false, shop: null, render: {}, tab: 'shops', filterShop: null };
let auth = null, db = null;
const TABS = ['shops', 'products', 'me', 'admin', 'account'];

function show(name) {
  if (name === 'admin' && !App.admin) name = 'shops';
  App.tab = name;
  TABS.forEach(t => {
    const on = t === name;
    $('#t-' + t).setAttribute('aria-selected', on);
    $('#v-' + t).hidden = !on;
  });
  if (App.render[name]) App.render[name]();
  window.scrollTo(0, 0);
}
function nav() {
  $('#t-admin').hidden = !App.admin;
  $('#who').textContent = App.user ? (App.shop ? App.shop.name : App.user.email) : '';
  $('#t-account').textContent = App.user ? 'Compte' : 'Connexion';
}
function configured() {
  return !!(window.firebase && CFG.firebase && CFG.firebase.apiKey && !/COLLEZ/i.test(CFG.firebase.apiKey));
}
async function chunked(items, size, fn) {
  for (let i = 0; i < items.length; i += size) await fn(items.slice(i, i + size));
}
const stamp = () => firebase.firestore.FieldValue.serverTimestamp();
const tsOf = d => (d && d.t && d.t.toMillis) ? d.t.toMillis() : 0;

function init() {
  $('#site-nom').textContent = CFG.nom || 'Marché libre';
  document.title = CFG.nom || 'Marché libre';
  TABS.forEach(t => $('#t-' + t).addEventListener('click', () => show(t)));
  if (!configured()) {
    $('#v-shops').innerHTML = '<div class="empty">Le site n\'est pas encore relié à Firebase.<br>Ouvrez le fichier config.js et collez-y vos codes.</div>';
    return;
  }
  firebase.initializeApp(CFG.firebase);
  auth = firebase.auth(); db = firebase.firestore();
  auth.onAuthStateChanged(async u => {
    App.user = u; App.admin = false; App.shop = null;
    if (u) {
      try { App.admin = (await db.collection(COL.admins).doc(u.uid).get()).exists; } catch (e) {}
      try { const s = await db.collection(COL.shops).doc(u.uid).get(); App.shop = s.exists ? Object.assign({ id: s.id }, s.data()) : null; } catch (e) {}
    }
    nav(); show(App.tab);
  });
}
window.addEventListener('DOMContentLoaded', init);
