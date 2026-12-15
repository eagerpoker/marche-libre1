'use strict';
/* PARTIE 13 : position GPS précise (4 mètres au maximum).
   Le téléphone cherche la meilleure position pendant jusqu'à 60 secondes et s'arrête dès que la précision est de 4 m ou moins. */
window.GPS_MAX = 4;
window.precisePos = function (max, ms, say) {
  max = max || window.GPS_MAX; ms = ms || 60000;
  return new Promise(function (res, rej) {
    if (!navigator.geolocation) { rej({ none: true }); return; }
    let best = null, done = false, id = null, t = null;
    const fin = ok => {
      if (done) return; done = true;
      try { navigator.geolocation.clearWatch(id); } catch (e) {} clearTimeout(t);
      if (ok) res(best); else rej({ best });
    };
    id = navigator.geolocation.watchPosition(p => {
      if (!best || p.coords.accuracy < best.coords.accuracy) best = p;
      if (say) say(Math.round(p.coords.accuracy));
      if (p.coords.accuracy <= max) fin(true);
    }, err => { if (!best) { done = true; clearTimeout(t); rej({ denied: true }); } else fin(false); }, { enableHighAccuracy: true, maximumAge: 0, timeout: 30000 });
    t = setTimeout(() => fin(!!best && best.coords.accuracy <= max), ms);
  });
};
/* petit message de progression */
window.gpsSay = function (m) { return a => toast('Précision : ' + a + ' m (il faut ' + window.GPS_MAX + ' m ou moins). Restez à l\'air libre…'); };
window.gpsFail = function (e) {
  if (e && e.denied) toast('Position refusée : autorisez la localisation pour ce site dans Chrome');
  else if (e && e.none) toast('Position non disponible sur cet appareil');
  else toast('Précision trop faible' + (e && e.best ? ' (' + Math.round(e.best.coords.accuracy) + ' m)' : '') + ' : allez à l\'air libre, activez la localisation précise et réessayez');
};
