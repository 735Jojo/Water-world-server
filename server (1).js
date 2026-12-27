/* WATER WORLD – Multiplayer-Server (Node.js + WebSockets)
   Liefert dein Spiel aus und verbindet die Spieler. */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { WebSocketServer } = require('ws');
const addMultiplayer = require('./multiplayer');

const PORT = process.env.PORT || 3000;   // Render setzt PORT automatisch
const MAX_PLAYERS = 40;                  // gleichzeitig auf dem Server
const MAX_LEVEL = 99;
const TICK_MS = 66;                      // ca. 15 Updates pro Sekunde
const COLORS = [0xff5a36, 0x2ecc71, 0xf1c40f, 0x9b59b6, 0x1abc9c, 0xe84393, 0x3498db, 0xecf0f1];

/* ---------- Webseite ---------- */
// Deine Spiel-Datei (unverändert hochladen)
const files = fs.readdirSync(__dirname).filter((f) => f.toLowerCase().endsWith('.html'));
const gameFile = files.find((f) => f.startsWith('water-parkour-upgraded')) || files[0];
if (!gameFile) throw new Error('Keine Spiel-Datei (.html) gefunden');
const page = Buffer.from(addMultiplayer(fs.readFileSync(path.join(__dirname, gameFile), 'utf8')));
console.log('Spiel-Datei: ' + gameFile);
const pageGz = zlib.gzipSync(page);

const server = http.createServer((req, res) => {
  const url = (req.url || '/').split('?')[0];
  if (url === '/' || url === '/index.html') {
    const gz = /\bgzip\b/.test(req.headers['accept-encoding'] || '');
    const head = { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache', 'Vary': 'Accept-Encoding' };
    if (gz) head['Content-Encoding'] = 'gzip';
    res.writeHead(200, head);
    return res.end(gz ? pageGz : page);
  }
  if (url === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ ok: true, players: players.size }));
  }
  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('Nicht gefunden');
});

/* ---------- Spieler ---------- */
const players = new Map();   // id -> Spieler
const dirty = new Set();     // Level, für die neue Daten vorliegen
let nextId = 1;

const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 512 });

function send(ws, data) {
  // Bei sehr langsamer Verbindung Nachrichten auslassen statt stauen
  if (ws.readyState === 1 && ws.bufferedAmount < 64 * 1024) ws.send(data);
}
function sendRoster() {
  const list = [];
  for (const p of players.values()) if (p.name) list.push({ id: p.id, name: p.name, color: p.color, level: p.level });
  const msg = JSON.stringify({ t: 'roster', list });
  for (const p of players.values()) send(p.ws, msg);
}
function cleanName(v) {
  const s = String(v || '').replace(/[\u0000-\u001f\u007f<>\u202a-\u202e\u2066-\u2069]/g, '').trim();
  return Array.from(s).slice(0, 14).join('');
}
const num = (v, limit) => (typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= limit);
const int = (v, min, max) => (Number.isInteger(v) && v >= min && v <= max);
const r2 = (v) => Math.round(v * 100) / 100;

function removePlayer(p) {
  if (!players.delete(p.id)) return;
  dirty.add(p.level);
  sendRoster();
  console.log(`- Spieler ${p.id} weg (${players.size} online)`);
}

wss.on('connection', (ws) => {
  ws.on('error', () => {});
  if (players.size >= MAX_PLAYERS) return ws.close(1013, 'Server voll');

  const id = nextId++;
  const p = { id, ws, name: '', color: COLORS[(id - 1) % COLORS.length], level: -1, state: null, alive: true, count: 0 };
  players.set(id, p);
  send(ws, JSON.stringify({ t: 'welcome', id }));
  console.log(`+ Spieler ${id} verbunden (${players.size} online)`);

  ws.on('pong', () => { p.alive = true; });
  ws.on('message', (raw) => {
    if (++p.count > 60) return;            // Schutz vor Nachrichtenflut (pro Sekunde)
    let m;
    try { m = JSON.parse(raw); } catch (e) { return; }
    if (!m || typeof m !== 'object') return;

    if (m.t === 'join') {                  // Name und Level melden
      const name = cleanName(m.name) || 'Spieler ' + id;
      const level = int(m.level, -1, MAX_LEVEL) ? m.level : -1;
      if (name === p.name && level === p.level) return;
      if (level !== p.level) { dirty.add(p.level); p.state = null; }
      p.name = name;
      p.level = level;
      dirty.add(level);
      sendRoster();
    } else if (m.t === 'pos') {            // Position melden
      if (p.level < 0 || m.l !== p.level) return;
      if (!num(m.x, 5000) || !num(m.y, 5000) || !num(m.z, 5000) || !num(m.f, 1e6)) return;
      p.state = [id, r2(m.x), r2(m.y), r2(m.z), r2(m.f), int(m.p, -1, 9999) ? m.p : -1, int(m.a, 0, 7) ? m.a : 0];
      dirty.add(p.level);
    }
  });
  ws.on('close', () => removePlayer(p));
});

/* Positionen gesammelt an alle im selben Level schicken */
const tick = setInterval(() => {
  for (const level of dirty) {
    if (level < 0) continue;
    const here = [...players.values()].filter((p) => p.level === level);
    const msg = JSON.stringify({ t: 's', l: level, p: here.filter((p) => p.state).map((p) => p.state) });
    for (const p of here) send(p.ws, msg);
  }
  dirty.clear();
}, TICK_MS);

const flood = setInterval(() => { for (const p of players.values()) p.count = 0; }, 1000);

/* Tote Verbindungen erkennen (z. B. iPad zugeklappt) */
const heartbeat = setInterval(() => {
  for (const p of players.values()) {
    if (!p.alive) { p.ws.terminate(); removePlayer(p); continue; }
    p.alive = false;
    p.ws.ping();
  }
}, 15000);

process.on('SIGTERM', () => {
  clearInterval(tick); clearInterval(flood); clearInterval(heartbeat);
  for (const p of players.values()) p.ws.close(1001, 'Server startet neu');
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 3000).unref();
});

server.listen(PORT, '0.0.0.0', () => console.log(`WATER WORLD läuft auf Port ${PORT}`));
