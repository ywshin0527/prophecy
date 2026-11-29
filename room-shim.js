// Claude 밖(GitHub Pages)에서도 같이하기가 되도록 room 기능을 Render 서버로 연결
(function () {
  if (window.claude && typeof window.claude.use === 'function') return; // Claude 안에서는 원래 기능 사용
  var SERVER = 'https://prophecy-server.onrender.com'; // Render 주소가 다르면 여기만 바꾸세요
  var IO_URL = 'https://cdn.jsdelivr.net/npm/socket.io-client@4.7.5/dist/socket.io.min.js';

  try { fetch(SERVER, { mode: 'no-cors' }).catch(function () {}); } catch (e) {} // 잠든 서버 미리 깨우기

  function loadIO() {
    if (typeof io !== 'undefined') return Promise.resolve();
    return new Promise(function (res, rej) {
      var el = document.createElement('script');
      el.src = IO_URL; el.onload = res; el.onerror = function () { rej(new Error('socket.io load failed')); };
      document.head.appendChild(el);
    });
  }

  function join(name) {
    return loadIO().then(function () { return new Promise(function (resolve, reject) {
      var s = io(SERVER, { transports: ['websocket', 'polling'] });
      var list = [], cbs = [], mine = {}, done = false;
      var t = setTimeout(function () { if (!done) { done = true; s.close(); reject(new Error('timeout')); } }, 70000);

      var room = {
        peers: function () { return list.slice(); },
        onPeers: function (cb) { cbs.push(cb); return function () { cbs = cbs.filter(function (c) { return c !== cb; }); }; },
        presence: function (p) {
          Object.assign(mine, p || {});
          list.forEach(function (q) { if (q.isMe) q.presence = Object.assign({}, mine); });
          s.emit('presence', p || {});
          return Promise.resolve();
        },
        leave: function () { s.close(); list = []; cbs = []; }
      };

      s.on('connect', function () { s.emit('join', { room: name, presence: mine }); });
      s.on('peers', function (arr) {
        list = arr.map(function (p) {
          var me = p.peer === s.id;
          return { peer: p.peer, kind: 'viewer', presence: me ? Object.assign({}, p.presence, mine) : p.presence, isMe: me, sameTab: me };
        });
        if (!done) { done = true; clearTimeout(t); resolve(room); }
        cbs.forEach(function (cb) { try { cb(list); } catch (e) { console.error(e); } });
      });
    }); });
  }

  window.claude = window.claude || {};
  window.claude.use = function (n) {
    return n === 'room' ? Promise.resolve({ join: join }) : Promise.reject(new Error('unsupported: ' + n));
  };
})();
