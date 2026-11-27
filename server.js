const http = require('http');
const fs = require('fs');
const path = require('path');
const { WebSocketServer } = require('ws');

const server = http.createServer((req, res) => {
  let url = (req.url || '/').split('?')[0];
  if (url === '/') url = '/index.html';
  const file = path.join(__dirname, url);
  
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); res.end('Not found'); return; }
    res.writeHead(200, { 'Content-Type': file.endsWith('.html') ? 'text/html; charset=utf-8' : 'text/plain' });
    res.end(data);
  });
});

const wss = new WebSocketServer({ server });
const players = new Map();
let nextId = 1;

wss.on('connection', (ws) => {
  const id = nextId++;
  players.set(id, { ws, state: { id, x: 0, y: 0, z: 0, yaw: 0 } });
  
  ws.send(JSON.stringify({ t: 'welcome', id }));

  ws.on('message', (raw) => {
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (m.t === 'p') {
      const p = players.get(id);
      if (p) {
        p.state.x = +m.x || 0; 
        p.state.y = +m.y || 0; 
        p.state.z = +m.z || 0; 
        p.state.yaw = +m.yaw || 0;
      }
    }
  });

  ws.on('close', () => {
    players.delete(id);
    const msg = JSON.stringify({ t: 'leave', id });
    for (const p of players.values()) if (p.ws.readyState === 1) p.ws.send(msg);
  });
  
  ws.on('error', () => {});
});

setInterval(() => {
  if (!players.size) return;
  const allPlayers = [...players.values()];

  for (let i = 0; i < allPlayers.length; i++) {
    const p1 = allPlayers[i];
    if (p1.ws.readyState !== 1) continue;

    const nearby = allPlayers
      .filter(p2 => {
        if (p1.state.id === p2.state.id) return false;
        const dx = p1.state.x - p2.state.x;
        const dz = p1.state.z - p2.state.z;
        return (dx * dx + dz * dz) < 2500; 
      })
      .map(p => p.state);

    p1.ws.send(JSON.stringify({ t: 'state', players: nearby }));
  }
}, 100);

const PORT = process.env.PORT || 3000;
server.listen(PORT, '0.0.0.0', () => console.log('Server running on port ' + PORT));
