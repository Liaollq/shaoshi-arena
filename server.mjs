// server.mjs
import http from "node:http";
import { randomInt } from "node:crypto";
import { spawn } from "node:child_process";
import { networkInterfaces } from "node:os";
import { readFileSync } from "node:fs";
import { WebSocketServer } from "ws";

// roles.mjs
var roles = [
  { name: "\u96F7\u9707\u5DDD", job: "\u7834\u9635 \xB7 \u638C\u6CD5", color: "#ffbf56", robe: 7749922, hp: 440, skills: [
    ["\u88C2\u5CA9\u638C", 0.82, 3.7, 24, "wave", "\u638C\u98CE\u9707\u51FB\u8EAB\u524D\u4E00\u7247\u654C\u4EBA"],
    ["\u5954\u96F7\u8E0F", 5, 8, 32, "rush", "\u7A81\u8FDB\u81F3\u654C\u4EBA\u9762\u524D\uFF0C\u9707\u6655 0.7 \u79D2"],
    ["\u5929\u9706\u7834", 14, 5.4, 65, "blast", "\u91CD\u521B\u5468\u56F4\u654C\u4EBA\u5E76\u5C06\u5176\u51FB\u9000"]
  ] },
  { name: "\u6C88\u971C\u767D", job: "\u63A7\u573A \xB7 \u5BD2\u6C14", color: "#8de7ff", robe: 7380403, hp: 340, skills: [
    ["\u51DD\u971C", 0.93, 7, 18, "frost", "\u8FDC\u7A0B\u5BD2\u6C14\u4EE4\u5BF9\u624B\u51CF\u901F"],
    ["\u51B0\u5C01\u9635", 7, 4.8, 25, "ice", "\u51BB\u7ED3\u5468\u56F4\u654C\u4EBA 1.5 \u79D2"],
    ["\u6625\u56DE\u96EA", 16, 7, 78, "heal", "\u4E3A\u81EA\u8EAB\u548C\u9644\u8FD1\u961F\u53CB\u6062\u590D\u6C14\u8840"]
  ] },
  { name: "\u9646\u98DE\u661F", job: "\u8FDC\u653B \xB7 \u6307\u52B2", color: "#6effd1", robe: 1468e3, hp: 300, skills: [
    ["\u6458\u661F\u6307", 0.72, 9, 16, "ray", "\u4EE5\u6307\u52B2\u8FDC\u8DDD\u79BB\u6253\u51FB\u6700\u8FD1\u654C\u4EBA"],
    ["\u6D41\u5149\u6B65", 5, 5, 0, "blink", "\u5411\u79FB\u52A8\u65B9\u5411\u77AC\u79FB\u5E76\u77ED\u6682\u65E0\u654C"],
    ["\u8D2F\u65E5", 13, 12, 67, "line", "\u6307\u52B2\u8D2F\u7A7F\u76F4\u7EBF\u4E0A\u6240\u6709\u654C\u4EBA"]
  ] },
  { name: "\u8C22\u7167\u5F71", job: "\u53CD\u5236 \xB7 \u5316\u52B2", color: "#ff8270", robe: 8661547, hp: 385, skills: [
    ["\u6298\u67F3", 0.75, 3.6, 21, "wave", "\u6A2A\u626B\u8EAB\u524D\u4E00\u7247\u654C\u4EBA"],
    ["\u955C\u5FC3\u8BC0", 7, 0, 0, "reflect", "2 \u79D2\u5185\u5316\u89E3\u5E76\u53CD\u5F39\u4E03\u6210\u4F24\u5BB3"],
    ["\u9006\u6F6E", 14, 6, 43, "pull", "\u7275\u5F15\u5468\u56F4\u654C\u4EBA\u5E76\u4F7F\u5176\u77ED\u6682\u7729\u6655"]
  ] },
  { name: "\u536B\u6C89\u821F", job: "\u524D\u950B \xB7 \u51B0\u6BD2", color: "#b39bff", robe: 4799873, hp: 420, skills: [
    ["\u8680\u9AA8\u62F3", 0.88, 3.5, 20, "venom", "\u8FD1\u8EAB\u5BD2\u6BD2\u6301\u7EED\u4FB5\u8680\u6C14\u8840"],
    ["\u5BD2\u6F6E\u88AD", 6, 8, 32, "rush", "\u7A81\u8FDB\u81F3\u654C\u4EBA\u9762\u524D\uFF0C\u9707\u6655 0.7 \u79D2"],
    ["\u7384\u51B0\u7532", 14, 4.5, 35, "armor", "\u51BB\u7ED3\u8FD1\u654C\uFF0C\u81EA\u8EAB\u51CF\u4F24\u516D\u6210 5 \u79D2"]
  ] },
  { name: "\u82CF\u665A\u68E0", job: "\u8FDC\u653B \xB7 \u6BD2\u96FE", color: "#c7ec77", robe: 4351267, hp: 315, skills: [
    ["\u98DE\u8424", 0.98, 8, 14, "venom", "\u8FDC\u8DDD\u79BB\u65BD\u6BD2\uFF0C\u6301\u7EED 3 \u79D2"],
    ["\u7634\u4E91", 7, 8, 12, "cloud", "\u5728\u654C\u4EBA\u811A\u4E0B\u7559\u4E0B 5 \u79D2\u6BD2\u96FE"],
    ["\u767E\u82B1\u6B92", 15, 8, 39, "drain", "\u6C72\u53D6\u5468\u56F4\u654C\u4EBA\u7684\u6C14\u8840\u6CBB\u7597\u81EA\u5DF1"]
  ] }
], dash = ["\u95EA\u907F", 3, 3.4, 0, "dash", "\u5411\u79FB\u52A8\u65B9\u5411\u95EA\u907F\uFF0C\u77ED\u6682\u514D\u4F24"];
var skill = (i, s) => s === 3 ? dash : roles[i].skills[s];

// match.mjs
var clamp = (x) => Math.max(-9.4, Math.min(9.4, x)), distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
function aim(a, b) {
  let d = distance(a, b) || 1;
  return [(b.x - a.x) / d, (b.z - a.z) / d];
}
function move(a, x, z, n) {
  a.x = clamp(a.x + x * n), a.z = clamp(a.z + z * n);
}
function newMatch() {
  return { actors: roles.map((role, i) => ({
    i,
    side: i < 3 ? 0 : 1,
    x: (i % 3 - 1) * 4,
    z: i < 3 ? 6 : -6,
    yaw: i < 3 ? 0 : Math.PI,
    hp: role.hp,
    cd: [0, 0, 0, 0],
    stun: 0,
    slow: 0,
    shield: 0,
    mirror: 0,
    inv: 0,
    toxin: 0,
    heal: 0,
    damage: 0,
    busy: 0,
    run: !1,
    hit: 0
  })), events: [], zones: [], time: 123, winner: null };
}
function deal(g, a, b, n, reflectable = !0) {
  if (!a.hp || !b.hp || b.inv > 0) return 0;
  let reflect = reflectable && b.mirror > 0, loss = Math.min(b.hp, Math.round(n * (b.shield > 0 ? 0.4 : 1) * (reflect ? 0.3 : 1)));
  return b.hp -= loss, a.damage += loss, b.hit = 0.15, reflect && (g.events.push({ i: b.i, s: 1, k: "ray", x: b.x, z: b.z, X: a.x, Z: a.z, r: 1 }), deal(g, b, a, n * 0.7, !1)), loss;
}
function restore(a, b, n) {
  if (!b.hp) return;
  let amount = Math.min(roles[b.i].hp - b.hp, n);
  b.hp += amount, a.heal += amount;
}
var targeted = ["wave", "ray", "frost", "venom", "line", "rush", "cloud"];
function cast(g, a, s, targets, dx, dz) {
  let [, cd, r, n, k] = skill(a.i, s);
  if (a.cd[s] > 0 || a.busy > 0 || a.stun > 0 || !a.hp) return !1;
  let t = targets[0];
  if (targeted.includes(k) && (!t || distance(a, t) > r)) return !1;
  let [ux, uz] = t ? aim(a, t) : [0, -1];
  t && (a.yaw = Math.atan2(-ux, -uz)), a.cd[s] = cd, a.busy = s === 3 ? 0.2 : 0.32;
  let event = { i: a.i, s, k, x: a.x, z: a.z, X: t?.x ?? a.x, Z: t?.z ?? a.z, r };
  if (k === "dash" || k === "blink")
    !dx && !dz && (dx = -ux, dz = -uz), move(a, dx, dz, r), a.inv = k === "blink" ? 0.75 : 0.42, event.X = a.x, event.Z = a.z;
  else if (k === "rush")
    move(a, ux, uz, Math.max(0, distance(a, t) - 1.35)), deal(g, a, t, n) && (t.stun = 0.7);
  else if (k === "cloud")
    g.zones.push({ x: t.x, z: t.z, i: a.i, life: 5, tick: 0 });
  else if (k === "heal")
    for (let ally of g.actors) ally.side === a.side && distance(a, ally) <= r && restore(a, ally, n);
  else if (k === "reflect") a.mirror = 2;
  else {
    k === "armor" && (a.shield = 5), k === "line" && (event.X = a.x + ux * r, event.Z = a.z + uz * r);
    for (let b of targets) {
      let d = distance(a, b);
      if (d > r || !a.hp) continue;
      let [x, z] = aim(a, b);
      if (k === "wave" && ux * x + uz * z < 0.05 || k === "line" && (ux * x + uz * z < 0 || Math.abs(ux * z - uz * x) * d > 1.2) || ["frost", "ray", "venom"].includes(k) && b !== t) continue;
      let loss = deal(g, a, b, n);
      loss && (k === "frost" && (b.slow = 1.35), k === "venom" && (b.toxin || (b.tick = 1), b.toxin = 3, b.source = a.i), k === "blast" && move(b, x, z, 3.4), (k === "ice" || k === "armor") && (b.stun = k === "ice" ? 1.5 : 1), k === "pull" && (move(b, x, z, Math.min(0, 1.4 - d)), b.stun = 0.75), k === "drain" && restore(a, a, Math.round(loss * 0.62)));
    }
  }
  return g.events.push(event), !0;
}
function bot(g, a, t) {
  let d = distance(a, t), [x, z] = aim(a, t), r = skill(a.i, 0)[2], pace = d > r * 0.86 ? 1 : r > 5 && d < 4 ? -0.75 : 0, use = [], needHeal = g.actors.some((b) => b.hp && b.side === a.side && roles[b.i].hp - b.hp > 60 && distance(a, b) < 7);
  return (a.i === 1 ? needHeal : d < skill(a.i, 2)[2] - 0.25) && use.push(2), (a.i === 2 ? d < 2.5 : a.i === 3 ? d < 4 : d < skill(a.i, 1)[2]) && use.push(1), d < r && use.push(0), { x: x * pace, z: z * pace, use };
}
function advance(g, inputs, dt) {
  if (g.winner !== null || (g.time = Math.max(0, g.time - dt), g.time > 120)) return;
  for (let z of g.zones)
    if (z.life -= dt, z.tick -= dt, z.tick <= 0) {
      z.tick += 1;
      let a = g.actors[z.i];
      for (let b of g.actors) a.side !== b.side && distance(z, b) < 3.2 && deal(g, a, b, 12);
    }
  g.zones = g.zones.filter((z) => z.life > 0);
  let order = Math.floor(g.time * 30) % 2 ? [0, 3, 1, 4, 2, 5] : [5, 2, 4, 1, 3, 0];
  for (let i of order) {
    let a = g.actors[i];
    if (!a.hp) continue;
    a.run = !1;
    for (let key of ["stun", "slow", "inv", "busy", "mirror", "shield", "hit"]) a[key] = Math.max(0, a[key] - dt);
    if (a.cd = a.cd.map((t) => Math.max(0, t - dt)), a.toxin > 0 && (a.tick -= dt, a.toxin = Math.max(0, a.toxin - dt), a.tick <= 1e-3 && (a.tick += 1, deal(g, g.actors[a.source], a, 4))), a.stun || !a.hp) continue;
    let targets = g.actors.filter((b) => b.hp && a.side !== b.side).sort((b, c) => distance(a, b) - distance(a, c));
    if (!targets.length) break;
    let cmd = inputs[i] || bot(g, a, targets[0]), { x, z, use } = cmd;
    if ((x || z) && (a.run = !0, a.busy || (a.yaw = Math.atan2(-x, -z)), move(a, x, z, dt * (inputs[i] ? 5.75 : 3.55) * (a.slow ? 0.5 : 1))), !a.busy) {
      for (let s of use) if (cast(g, a, s, targets, x, z)) break;
    }
    for (let b of g.actors) if (a !== b && b.hp) {
      let d = distance(a, b);
      if (d < 1.18) {
        let [u, v] = d ? aim(b, a) : [1, 0];
        move(a, u, v, (1.18 - d) * 0.5);
      }
    }
  }
  let health = [0, 0];
  for (let a of g.actors) health[a.side] += a.hp;
  (!g.time || !health[0] || !health[1]) && (g.winner = health[0] === health[1] ? 2 : health[0] > health[1] ? 0 : 1);
}

// server.mjs
import { fileURLToPath } from "node:url";
var root = fileURLToPath(new URL(".", import.meta.url)), cloud = !0, js = cloud ? readFileSync(root + "app.js") : (await import("./bundle.mjs")).bundleClient(), assets = {
  "/": ["text/html; charset=utf-8", readFileSync(root + "index.html")],
  "/app.js": ["text/javascript", js],
  "/title.ttf": ["font/ttf", readFileSync(root + "title.ttf")],
  "/OFL.txt": ["text/plain", readFileSync(root + (cloud ? "OFL.txt" : "../ink/OFL.txt"))]
}, port = Number(process.env.PORT || 8787), ips = Object.values(networkInterfaces()).flat().filter((a) => a.family === "IPv4" && !a.internal).map((a) => a.address), server = http.createServer((req, res) => {
  let url = new URL("http://localhost" + req.url);
  if (url.pathname === "/lan") {
    res.setHeader("Content-Type", "application/json");
    let local = req.socket.remoteAddress === "127.0.0.1" && /^(127\.0\.0\.1|localhost)(:\d+)?$/.test(req.headers.host) && !req.headers["x-forwarded-for"] && !req.headers["cf-ray"];
    return res.end(JSON.stringify(!cloud && local ? ips : []));
  }
  let asset = assets[url.pathname];
  if (!asset)
    return res.writeHead(404), res.end();
  res.writeHead(200, { "Content-Type": asset[0], "Cache-Control": "no-cache" }), res.end(asset[1]);
}), wss = new WebSocketServer({ server, maxPayload: 1024, path: "/play" }), rooms = /* @__PURE__ */ new Map();
function send(ws, data) {
  ws.readyState === 1 && ws.bufferedAmount < 15e4 && ws.send(JSON.stringify(data));
}
function roster(room) {
  let seats = room.slots.map((ws) => ws?.nick || "");
  for (let ws of room.slots) ws && send(ws, { type: "room", seats, code: room.code, me: ws.i, host: room.host.i });
}
function leave(ws) {
  let room = ws.room;
  room && (room.slots[ws.i] = null, ws.room = null, room.host === ws && (room.host = room.slots.find(Boolean)), room.host ? roster(room) : rooms.delete(room.code));
}
function clear(ws) {
  ws.cmd = { x: 0, z: 0, use: [] }, ws.last = Date.now(), ws.buffer = [];
}
function handle(ws, m) {
  let error = (text) => send(ws, { type: "error", text }), room = ws.room, slot = Number.isInteger(m.i) && m.i >= 0 && m.i < 6 ? m.i : 0;
  if (!room) {
    if (m.type === "create") {
      if (rooms.size >= 150) return error("\u623F\u95F4\u5DF2\u6EE1");
      let code;
      do
        code = String(randomInt(1e5, 1e6));
      while (rooms.has(code));
      room = { code, slots: Array(6).fill(null), host: ws, game: null }, rooms.set(code, room);
    } else if (m.type === "join") {
      if (room = rooms.get(m.code), !room) return error("\u672A\u627E\u5230\u623F\u95F4\uFF0C\u8BF7\u68C0\u67E5\u623F\u95F4\u53F7");
      if (room.game) return error("\u672C\u5C40\u5DF2\u5F00\u59CB\uFF0C\u8BF7\u7B49\u5019\u4E0B\u4E00\u5C40");
      if (room.slots.every(Boolean)) return error("\u516D\u4F4D\u4FA0\u5BA2\u5747\u5DF2\u5165\u5E2D");
    } else return;
    ws.nick = (typeof m.nick == "string" ? m.nick.trim() : "").replace(/[^\p{L}\p{N}_-]/gu, "").slice(0, 8) || "\u4FA0\u5BA2" + randomInt(100, 999), ws.i = room.slots[slot] ? room.slots.indexOf(null) : slot, ws.room = room, room.slots[ws.i] = ws, roster(room);
    return;
  }
  if (m.type === "leave") {
    leave(ws), send(ws, { type: "left" });
    return;
  }
  if (m.type === "pick" && !room.game) {
    if (room.slots[slot]) return error("\u8BE5\u4FA0\u5BA2\u5DF2\u88AB\u9009\u62E9");
    room.slots[ws.i] = null, ws.i = slot, room.slots[slot] = ws, roster(room);
  }
  if (m.type === "start" && ws === room.host && !room.game) {
    room.game = newMatch();
    for (let p of room.slots) p && (clear(p), send(p, { type: "start" }));
  }
  if (m.type === "lobby" && room.game?.winner != null && ws === room.host) {
    room.game = null;
    for (let p of room.slots) p && send(p, { type: "lobby" });
    roster(room);
  }
  if (m.type === "input" && room.game && Number.isFinite(m.x) && Number.isFinite(m.z) && Array.isArray(m.use)) {
    let d = Math.max(1, Math.hypot(m.x, m.z)), use = m.use.filter((v) => Number.isInteger(v) && v >= 0 && v <= 3).slice(0, 4);
    ws.buffer = [.../* @__PURE__ */ new Set([...use, ...ws.buffer])], ws.cmd = { x: m.x / d, z: m.z / d, use }, ws.last = Date.now();
  }
}
wss.on("connection", (ws) => {
  ws.on("error", () => ws.terminate()), ws.live = !0, ws.on("pong", () => ws.live = !0), ws.on("close", () => leave(ws)), ws.on("message", (raw) => {
    let m;
    try {
      m = JSON.parse(raw);
    } catch {
      return;
    }
    m && typeof m.type == "string" && handle(ws, m);
  });
});
setInterval(() => {
  for (let ws of wss.clients)
    ws.live ? (ws.live = !1, ws.ping()) : ws.terminate();
}, 15e3);
var counter = 0;
setInterval(() => {
  counter++;
  for (let room of rooms.values()) {
    let g = room.game;
    if (!(!g || g.winner !== null) && (advance(g, room.slots.map((p) => {
      if (!p) return null;
      Date.now() - p.last > 600 && clear(p);
      let input = { ...p.cmd, use: p.buffer.length ? p.buffer : p.cmd.use };
      return p.buffer = [], input;
    }), 1 / 30), counter % 2 === 0 || g.winner !== null)) {
      for (let p of room.slots) p && send(p, { type: "tick", g });
      g.events = [];
    }
  }
}, 1e3 / 30);
server.listen(port, "0.0.0.0", () => {
  for (let host of ["127.0.0.1", ...ips]) console.log(`http://${host}:${port}`);
  process.argv.includes("--open") && spawn("explorer.exe", [`http://127.0.0.1:${port}/`]);
});
