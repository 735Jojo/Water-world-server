/* Ergänzt den Multiplayer beim Ausliefern. Deine Spiel-Datei selbst bleibt unverändert. */
'use strict';
const PATCHES = [
 [
  "</style></head><body>",
  "/* ---------- Multiplayer ---------- */\n#mpName{width:min(340px,80vw);padding:10px 14px;border-radius:14px;border:2px solid rgba(255,255,255,.55);background:rgba(5,30,65,.6);color:#fff;font:700 18px inherit;font-family:inherit;text-align:center;user-select:text;-webkit-user-select:text;touch-action:manipulation}\n#mpName::placeholder{color:rgba(255,255,255,.65)}\n#mpMenu{font-size:13px;font-weight:700;text-shadow:0 1px 3px rgba(0,0,0,.7)}\n#mpHud{position:absolute;left:max(10px,env(safe-area-inset-left));top:calc(max(8px,env(safe-area-inset-top)) + clamp(62px,10vmin,80px));font-size:13px;font-weight:800;max-width:45vw}\n#mpHud:empty{display:none}\n</style></head><body>"
 ],
 [
  "    <button class=\"btn gold\" id=\"mPlay\">",
  "    <input id=\"mpName\" maxlength=\"14\" placeholder=\"Dein Spielername\" autocomplete=\"off\" autocorrect=\"off\" spellcheck=\"false\">\n    <div id=\"mpMenu\">Offline</div>\n    <button class=\"btn gold\" id=\"mPlay\">"
 ],
 [
  "  <div class=\"hud-btns\">\n    <button",
  "  <div class=\"hud-box\" id=\"mpHud\"></div>\n  <div class=\"hud-btns\">\n    <button"
 ],
 [
  "function makeCharacter() {",
  "function makeCharacter(shirtColor) {"
 ],
 [
  "shirt = mat(0xff5a36)",
  "shirt = mat(shirtColor === undefined ? 0xff5a36 : shirtColor)"
 ],
 [
  "window.addEventListener('keydown', (e) => {\n  if (['Space',",
  "window.addEventListener('keydown', (e) => {\n  if (e.target && e.target.tagName === 'INPUT') { if (e.code === 'Enter') e.target.blur(); return; }\n  if (['Space',"
 ],
 [
  "/* ---------------- Start ---------------- */",
  "/* ---------------- Multiplayer ---------------- */\nconst NET = {\n  ws: null, id: 0, roster: new Map(), remotes: new Map(), sentKey: '', retry: 1000, timer: 0, name: '',\n\n  init() {\n    const input = $('mpName');\n    try { this.name = localStorage.getItem('waterworld.name') || ''; } catch (e) { }\n    input.value = this.name;\n    input.addEventListener('change', () => {\n      this.name = input.value.trim();\n      try { localStorage.setItem('waterworld.name', this.name); } catch (e) { }\n      this.join();\n    });\n    if (location.protocol !== 'http:' && location.protocol !== 'https:') { this.status(); return; } // als Datei geöffnet: offline\n    this.connect();\n    setInterval(() => this.sendPos(), 80);\n    document.addEventListener('visibilitychange', () => { if (!document.hidden && !this.ws) this.connect(); });\n  },\n\n  connect() {\n    clearTimeout(this.timer);\n    if (this.ws) return;\n    const ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws');\n    this.ws = ws; this.status();\n    ws.onopen = () => { this.retry = 1000; this.sentKey = ''; this.join(); };\n    ws.onmessage = (e) => { let m; try { m = JSON.parse(e.data); } catch (x) { return; } this.receive(m); };\n    ws.onclose = () => {\n      this.ws = null; this.id = 0; this.roster.clear(); this.clear(); this.status();\n      this.timer = setTimeout(() => this.connect(), this.retry);\n      this.retry = Math.min(this.retry * 2, 8000);\n    };\n  },\n\n  send(obj) { if (this.ws && this.ws.readyState === 1) this.ws.send(JSON.stringify(obj)); },\n  level() { return S.mode === 'menu' ? -1 : S.lvl; },\n\n  join() {\n    if (!this.ws || this.ws.readyState !== 1) return;\n    const level = this.level(), key = level + '|' + this.name;\n    if (key === this.sentKey) return;\n    this.sentKey = key; this.clear();\n    this.send({ t: 'join', name: this.name, level: level });\n    this.status();\n  },\n\n  sendPos() {\n    this.join(); // meldet Levelwechsel\n    const p = S.p;\n    if (!p || this.level() < 0) return;\n    let x = p.x, y = p.y, z = p.z, f = p.face, gi = -1;\n    const q = p.ground;\n    // Auf bewegten/drehenden Plattformen relativ zur Plattform senden,\n    // weil jedes Gerät seine eigene Plattform-Uhr hat.\n    if (q && (q.kind === 'move' || q.kind === 'rotate')) {\n      const dx = p.x - q.x, dz = p.z - q.z;\n      x = dx * q.c - dz * q.s; z = dx * q.s + dz * q.c; y = p.y - q.y; f = p.face - q.yaw; gi = q.id;\n    }\n    const a = (p.grounded ? 1 : 0) | (p.vy > 0 ? 2 : 0) | (S.dead > 0 ? 4 : 0);\n    this.send({ t: 'pos', l: S.lvl, x: x, y: y, z: z, f: f, p: gi, a: a });\n  },\n\n  receive(m) {\n    if (m.t === 'welcome') this.id = m.id;\n    else if (m.t === 'roster') {\n      this.roster = new Map(m.list.map((r) => [r.id, r]));\n      for (const [id, o] of this.remotes) {\n        const r = this.roster.get(id);\n        if (!r || r.level !== this.level() || r.name !== o.name) this.remove(id); // gegangen oder gewechselt\n      }\n      this.status();\n    } else if (m.t === 's' && m.l === this.level()) {\n      const now = performance.now(), seen = new Set();\n      for (const s of m.p) {\n        const id = s[0], info = this.roster.get(id);\n        if (id === this.id || !info) continue;\n        seen.add(id);\n        const o = this.remotes.get(id) || this.add(info);\n        o.buf.push({ t: now, x: s[1], y: s[2], z: s[3], f: s[4], p: s[5], a: s[6] });\n        if (o.buf.length > 20) o.buf.shift();\n      }\n      for (const id of this.remotes.keys()) if (!seen.has(id)) this.remove(id);\n    }\n  },\n\n  add(info) {\n    const c = makeCharacter(info.color);\n    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64;\n    const g = cv.getContext('2d');\n    g.font = 'bold 34px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';\n    g.lineWidth = 7; g.strokeStyle = 'rgba(0,30,60,.85)'; g.strokeText(info.name, 128, 32, 248);\n    g.fillStyle = '#fff'; g.fillText(info.name, 128, 32, 248);\n    const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false }));\n    tag.scale.set(2.4, 0.6, 1); tag.position.y = 2.35; c.root.add(tag);\n    c.root.visible = false; scene.add(c.root);\n    const o = { c: c, tag: tag, name: info.name, buf: [], last: null };\n    this.remotes.set(info.id, o);\n    return o;\n  },\n\n  remove(id) {\n    const o = this.remotes.get(id); if (!o) return;\n    scene.remove(o.c.root);\n    o.c.root.traverse((n) => { if (n.material) { if (n.material.map) n.material.map.dispose(); n.material.dispose(); } });\n    this.remotes.delete(id);\n  },\n  clear() { for (const id of [...this.remotes.keys()]) this.remove(id); },\n\n  world(s) { // gesendete Werte -> Weltkoordinaten\n    const v = s.p >= 0 && S.L.plats[s.p];\n    if (!v) return { x: s.x, y: s.y, z: s.z, f: s.f };\n    return { x: v.x + s.x * v.c + s.z * v.s, y: v.y + s.y, z: v.z - s.x * v.s + s.z * v.c, f: s.f + v.yaw };\n  },\n\n  /* pro Frame: andere Spieler weich bewegen (ca. 150 ms Puffer gegen Ruckeln) */\n  update(dt) {\n    const when = performance.now() - 150;\n    for (const o of this.remotes.values()) {\n      const b = o.buf; if (!b.length) continue;\n      while (b.length > 2 && b[1].t <= when) b.shift();\n      const s0 = b[0], s1 = b[1] || b[0];\n      const k = s1.t > s0.t ? clamp((when - s0.t) / (s1.t - s0.t), 0, 1) : 1;\n      const A = this.world(s0), B = this.world(s1), h = o.c;\n      // große Sprünge (Neustart/Checkpoint) nicht überblenden\n      const jump = Math.hypot(B.x - A.x, B.y - A.y, B.z - A.z) > 8, t = jump ? 1 : k;\n      const x = A.x + (B.x - A.x) * t, y = A.y + (B.y - A.y) * t, z = A.z + (B.z - A.z) * t;\n      h.root.visible = !(s1.a & 4);\n      const speed = o.last && dt > 0 ? Math.min(Math.hypot(x - o.last.x, z - o.last.z) / dt, PH.run) : 0;\n      o.last = { x: x, z: z };\n      h.root.position.set(x, y, z);\n      h.root.rotation.y = A.f + angDiff(A.f, B.f) * t;\n      let la, ra, ll, rl;\n      if (!(s1.a & 1)) {\n        const up = s1.a & 2;\n        la = up ? -2.7 : -1.6; ra = up ? -2.5 : -1.9; ll = up ? 0.55 : 0.25; rl = up ? -0.45 : -0.15;\n      } else {\n        h.phase += speed * dt * 1.35;\n        const sw = Math.sin(h.phase) * 0.95 * Math.min(speed / 6.5, 1);\n        ll = sw; rl = -sw; la = -sw * 0.8; ra = sw * 0.8;\n      }\n      const f = 1 - Math.exp(-dt * 20);\n      h.lArm.rotation.x += (la - h.lArm.rotation.x) * f; h.rArm.rotation.x += (ra - h.rArm.rotation.x) * f;\n      h.lLeg.rotation.x += (ll - h.lLeg.rotation.x) * f; h.rLeg.rotation.x += (rl - h.rLeg.rotation.x) * f;\n    }\n  },\n\n  status() {\n    let menu = 'Offline – nur über den Server spielst du online', hud = '';\n    if (this.ws && this.ws.readyState === 1) {\n      const all = [...this.roster.values()];\n      const here = all.filter((r) => r.level === this.level()).length;\n      menu = '🟢 Online – ' + all.length + ' Spieler verbunden';\n      hud = '👥 ' + here + ' im Level · ' + all.length + ' online';\n    } else if (this.ws || (this.timer && location.protocol.startsWith('http'))) {\n      menu = '🟡 Verbinde mit dem Server …'; hud = '🟡 Verbinde …';\n    }\n    $('mpMenu').textContent = menu; $('mpHud').textContent = hud;\n  }\n};\n\n/* ---------------- Start ---------------- */"
 ],
 [
  "    syncScene(L, S.t, dt);\n    updateParticles",
  "    syncScene(L, S.t, dt);\n    NET.update(dt);\n    updateParticles"
 ],
 [
  "  requestAnimationFrame((t) => { lastT = t; frame(t); });\n}",
  "  NET.init();\n  requestAnimationFrame((t) => { lastT = t; frame(t); });\n}"
 ],
 [
  "window.__wp = { S: S,",
  "window.__wp = { NET: NET, S: S,"
 ]
];

module.exports = function addMultiplayer(original) {
  let html = original.replace(/\r\n/g, '\n');
  for (const [find, replacement] of PATCHES) {
    const parts = html.split(find);
    if (parts.length !== 2) throw new Error('Stelle im Spiel nicht gefunden: ' + find.slice(0, 60));
    html = parts[0] + replacement + parts[1];
  }
  return html;
};
