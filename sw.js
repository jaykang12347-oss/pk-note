var C = 'pk-v3';
var API = 'https://script.google.com/macros/s/AKfycbyjOHDtpNW5p9RyWA5qmTxxOLuljZx-QaqwG7Yfi7BKqG0P8FnrrbKtsKQ4BK1oQ1fj/exec';
var FILES = ['./', 'index.html', 'manifest.json', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(C).then(function (c) { return c.addAll(FILES); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k !== C && k !== 'pk-tok'; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== self.location.origin) return;   // API tidak di-cache
  e.respondWith(caches.open(C).then(function (c) { return c.match(e.request, { ignoreSearch: true }); }).then(function (hit) {
    var net = fetch(e.request).then(function (r) {
      if (r && r.ok) { var cp = r.clone(); caches.open(C).then(function (c) { c.put(e.request, cp); }); }
      return r;
    }).catch(function () { return hit; });
    return hit || net;
  }));
});

/* ---- notifikasi pesan ---- */
function ambilTok() {
  return caches.open('pk-tok').then(function (c) { return c.match('./__tok'); }).then(function (r) { return r ? r.text() : ''; }).catch(function () { return ''; });
}
self.addEventListener('push', function (e) {
  // iPhone / Safari (push.apple.com): notifikasi WAJIB selalu tampil, kalau tidak izin notifikasi bisa dicabut
  var apple = self.registration.pushManager.getSubscription().then(function (s) { return !!(s && /push\.apple\.com/.test(s.endpoint)); }).catch(function () { return false; });
  e.waitUntil(Promise.all([self.clients.matchAll({ type: 'window', includeUncontrolled: true }), apple]).then(function (x) {
    var cs = x[0], wajib = x[1];
    var aktif = cs.filter(function (c) { return c.visibilityState === 'visible' && c.focused; });
    if (aktif.length) { cs.forEach(function (c) { c.postMessage({ t: 'pk-chat' }); }); if (!wajib) return; }   // aplikasi sedang dibuka → cukup segarkan
    return ambilTok().then(function (t) {
      if (!t) return null;
      return fetch(API, { method: 'POST', body: JSON.stringify({ a: 'push_isi', token: t }), headers: { 'Content-Type': 'text/plain;charset=utf-8' } })
        .then(function (r) { return r.json(); }).then(function (j) { return j && j.ok ? j.data : null; });
    }).catch(function () { return null; }).then(function (d) {
      var judul = (d && d.judul) || 'Pink Note', isi = (d && d.isi) || 'Ada pesan baru';
      if (d && d.n > 1) isi += '  (+' + (d.n - 1) + ' pesan lain)';
      return self.registration.showNotification(judul, { body: isi, icon: 'icon-192.png', tag: 'pk-chat', renotify: true, vibrate: [120, 60, 120], data: { room: (d && d.room) || '' } });
    });
  }));
});
self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  var room = (e.notification.data || {}).room || '';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (cs) {
    for (var i = 0; i < cs.length; i++) {
      if (cs[i].url.indexOf('/pk-note/') >= 0) { if (room) cs[i].postMessage({ t: 'pk-buka', room: room }); return cs[i].focus(); }
    }
    return self.clients.openWindow('./' + (room ? '?chat=' + encodeURIComponent(room) : ''));
  }));
});
