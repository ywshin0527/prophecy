// FORBIDDEN PROPHECY 같이하기 중계 서버 (Render용)
const http = require('http');
const { Server } = require('socket.io');

const PORT = process.env.PORT || 3000;
const srv = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('prophecy server ok');
});
const io = new Server(srv, { cors: { origin: '*' }, maxHttpBufferSize: 1e5 });

const rooms = new Map(); // 방 이름 -> Map(플레이어 id -> presence)
const dirty = new Set();

function send(room) {
  const r = rooms.get(room);
  if (!r) return;
  io.to(room).emit('peers', [...r].map(([peer, presence]) => ({ peer, presence })));
}

io.on('connection', (sock) => {
  let room = null;

  function leave() {
    const r = rooms.get(room);
    if (r) {
      r.delete(sock.id);
      if (r.size === 0) rooms.delete(room); else dirty.add(room);
    }
    sock.leave(room);
    room = null;
  }

  sock.on('join', (d) => {
    if (!d || typeof d.room !== 'string' || d.room.length > 64) return;
    if (room) leave();
    room = d.room;
    sock.join(room);
    if (!rooms.has(room)) rooms.set(room, new Map());
    const p = d.presence && typeof d.presence === 'object' ? d.presence : {};
    rooms.get(room).set(sock.id, { ...p });
    send(room);
  });

  sock.on('presence', (p) => {
    if (!room || !p || typeof p !== 'object') return;
    const cur = rooms.get(room) && rooms.get(room).get(sock.id);
    if (!cur) return;
    Object.assign(cur, p);
    dirty.add(room);
  });

  sock.on('disconnect', () => { if (room) leave(); });
});

// 0.05초마다 바뀐 방만 모아서 전송
setInterval(() => { for (const room of dirty) send(room); dirty.clear(); }, 50);

srv.listen(PORT, () => console.log('listening on ' + PORT));
