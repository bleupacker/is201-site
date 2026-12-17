// Sheep Roundup: ride near the sheep to push them into the pen.
const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const countText = document.getElementById("count");
const timeText = document.getElementById("time");
const bestText = document.getElementById("best");
const message = document.getElementById("message");
const button = document.getElementById("start");

const W = canvas.width, H = canvas.height;
const SKY = 120;                                       // top of the field
const PEN = { x: 690, y: 215, w: 110, h: 170 };        // open on its left side
const FLOCK = 8;

let rider, target, sheep, seconds, playing = false, lastFrame = 0;
const keys = {};

function reset() {
  rider = { x: 90, y: 300, left: false };
  target = { x: 90, y: 300 };
  sheep = [];
  for (let i = 0; i < FLOCK; i++) {
    sheep.push({ x: 260 + Math.random() * 280, y: 190 + Math.random() * 240, vx: 0, vy: 0, angle: Math.random() * 6.28, penned: false });
  }
  seconds = 0;
}

function penned() { return sheep.filter(function (s) { return s.penned; }).length; }

function getBest() { try { return Number(localStorage.getItem("roundupBest")) || 0; } catch (e) { return 0; } }
function saveBest(t) { try { localStorage.setItem("roundupBest", t); } catch (e) { /* storage is off */ } }

function showStats() {
  countText.textContent = penned() + " of " + FLOCK;
  timeText.textContent = seconds.toFixed(1) + " s";
  bestText.textContent = getBest() ? getBest().toFixed(1) + " s" : "None yet";
}

function moveRider(dt) {
  let dx = (keys.ArrowRight ? 1 : 0) - (keys.ArrowLeft ? 1 : 0);
  let dy = (keys.ArrowDown ? 1 : 0) - (keys.ArrowUp ? 1 : 0);
  if (dx || dy) { target.x = rider.x + dx * 40; target.y = rider.y + dy * 40; }
  dx = target.x - rider.x;
  dy = target.y - rider.y;
  const distance = Math.hypot(dx, dy);
  if (distance > 3) {
    const step = Math.min(distance, 260 * dt);
    rider.x += dx / distance * step;
    rider.y += dy / distance * step;
    if (Math.abs(dx) > 2) rider.left = dx < 0;
  }
  rider.x = Math.max(25, Math.min(PEN.x - 25, rider.x));
  rider.y = Math.max(SKY + 30, Math.min(H - 20, rider.y));
}

function moveSheep(s, dt) {
  if (s.penned) {
    // Drift to the back of the pen and stay there.
    s.x += (s.spotX - s.x) * 2 * dt;
    s.y += (s.spotY - s.y) * 2 * dt;
    return;
  }
  let ax = 0, ay = 0;

  // Run away from the rider.
  const rx = s.x - rider.x, ry = s.y - rider.y, near = Math.hypot(rx, ry) || 1;
  if (near < 120) { ax += rx / near * (120 - near) * 9; ay += ry / near * (120 - near) * 9; }

  // Wander a little.
  s.angle += (Math.random() - 0.5) * 4 * dt;
  ax += Math.cos(s.angle) * 14;
  ay += Math.sin(s.angle) * 14;

  // Keep some space from other sheep.
  sheep.forEach(function (o) {
    const ox = s.x - o.x, oy = s.y - o.y, gap = Math.hypot(ox, oy);
    if (o !== s && !o.penned && gap > 0 && gap < 34) { ax += ox / gap * 160; ay += oy / gap * 160; }
  });

  // Turn back from the edges so nobody gets stuck in a corner.
  if (s.x < 70) ax += (70 - s.x) * 16;
  if (s.y < SKY + 60) ay += (SKY + 60 - s.y) * 16;
  if (s.y > H - 50) ay -= (s.y - H + 50) * 16;

  // Close to the gate, sheep head in.
  const middle = PEN.y + PEN.h / 2;
  if (s.x > PEN.x - 110 && Math.abs(s.y - middle) < PEN.h / 2 + 20) { ax += 130; ay += (middle - s.y) * 3; }

  s.vx = (s.vx + ax * dt) * Math.pow(0.12, dt);
  s.vy = (s.vy + ay * dt) * Math.pow(0.12, dt);
  const speed = Math.hypot(s.vx, s.vy), top = 175;
  if (speed > top) { s.vx *= top / speed; s.vy *= top / speed; }
  s.x += s.vx * dt;
  s.y += s.vy * dt;

  const atGate = s.y > PEN.y + 12 && s.y < PEN.y + PEN.h - 12;
  if (!atGate && s.x > PEN.x - 18) { s.x = PEN.x - 18; s.vx = -Math.abs(s.vx) * 0.4; s.vy += s.y < middle ? 40 : -40; }
  s.x = Math.max(20, s.x);
  s.y = Math.max(SKY + 25, Math.min(H - 18, s.y));

  if (atGate && s.x > PEN.x + 14) {
    const spot = penned();
    s.penned = true;
    s.spotX = PEN.x + 35 + (spot % 2) * 42;
    s.spotY = PEN.y + 32 + Math.floor(spot / 2) * 36;
  }
}

function oval(x, y, rx, ry, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawField() {
  ctx.fillStyle = "#c9dcec"; ctx.fillRect(0, 0, W, SKY);
  ctx.fillStyle = "#7f9fbd";
  ctx.beginPath(); ctx.moveTo(0, SKY);
  [[90, 70], [170, 95], [280, 35], [350, 70], [420, 22], [520, 85], [610, 50], [700, 92], [800, 60]].forEach(function (p) { ctx.lineTo(p[0], p[1]); });
  ctx.lineTo(W, SKY); ctx.fill();
  ctx.fillStyle = "#9fb88a"; ctx.fillRect(0, SKY, W, H - SKY);
  ctx.strokeStyle = "#86a271"; ctx.lineWidth = 2;
  for (let i = 0; i < 60; i++) {
    const x = (i * 137) % 680 + 10, y = SKY + 20 + (i * 89) % (H - SKY - 30);
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 3, y - 8); ctx.moveTo(x + 5, y); ctx.lineTo(x + 8, y - 6); ctx.stroke();
  }
  // Pen
  ctx.fillStyle = "#c8b48a"; ctx.fillRect(PEN.x, PEN.y, PEN.w, PEN.h);
  ctx.strokeStyle = "#5f4630"; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(PEN.x - 22, PEN.y - 12); ctx.lineTo(PEN.x, PEN.y); ctx.lineTo(W, PEN.y);
  ctx.moveTo(PEN.x - 22, PEN.y + PEN.h + 12); ctx.lineTo(PEN.x, PEN.y + PEN.h); ctx.lineTo(W, PEN.y + PEN.h); ctx.stroke();
}

function drawSheep(s) {
  const d = s.vx < 0 && !s.penned ? -1 : 1;
  ctx.fillStyle = "#3a3a3a"; ctx.fillRect(s.x - 8, s.y + 5, 3, 9); ctx.fillRect(s.x + 5, s.y + 5, 3, 9);
  oval(s.x, s.y, 15, 10, "#ffffff"); oval(s.x - 7, s.y - 4, 8, 7, "#ffffff"); oval(s.x + 6, s.y - 5, 8, 7, "#ffffff");
  oval(s.x + 15 * d, s.y - 4, 6, 5, "#3a3a3a");
}

function drawRider() {
  ctx.save();
  ctx.translate(rider.x, rider.y);
  if (rider.left) ctx.scale(-1, 1);
  ctx.fillStyle = "#5d3a22";
  [-17, -10, 9, 16].forEach(function (x) { ctx.fillRect(x, 4, 4, 18); });
  oval(0, 0, 24, 11, "#7a4c2c");
  ctx.fillStyle = "#7a4c2c";
  ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(28, -22); ctx.lineTo(36, -16); ctx.lineTo(24, 5); ctx.fill();
  oval(35, -18, 9, 5, "#7a4c2c");
  ctx.strokeStyle = "#3d2514"; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(-23, -3); ctx.quadraticCurveTo(-34, 2, -31, 14); ctx.stroke();
  ctx.fillStyle = "#1f5f95"; ctx.fillRect(-6, -30, 12, 22);
  oval(0, -36, 6, 6, "#e3b38f");
  oval(0, -40, 12, 3, "#4a3524"); ctx.fillStyle = "#4a3524"; ctx.fillRect(-6, -48, 12, 8);
  ctx.restore();
}

function draw() {
  drawField();
  sheep.concat([rider]).sort(function (a, b) { return a.y - b.y; }).forEach(function (thing) {
    if (thing === rider) drawRider(); else drawSheep(thing);
  });
}

function frame(now) {
  if (!playing) return;
  const dt = Math.min(0.04, (now - lastFrame) / 1000);
  lastFrame = now;
  seconds += dt;
  moveRider(dt);
  sheep.forEach(function (s) { moveSheep(s, dt); });
  draw();
  if (penned() === FLOCK) finish();
  showStats();
  if (playing) requestAnimationFrame(frame);
}

function finish() {
  playing = false;
  const best = getBest(), record = !best || seconds < best;
  if (record) saveBest(seconds);
  message.textContent = "All " + FLOCK + " sheep are in. You took " + seconds.toFixed(1) + " seconds" + (record ? ", your best time yet." : ".");
  button.textContent = "Play again";
}

function start() {
  reset();
  playing = true;
  lastFrame = performance.now();
  message.textContent = "Get behind the sheep and push them toward the pen on the right.";
  button.textContent = "Start over";
  canvas.focus({ preventScroll: true });
  showStats();
}

function point(event) {
  const box = canvas.getBoundingClientRect();
  target.x = (event.clientX - box.left) * W / box.width;
  target.y = (event.clientY - box.top) * H / box.height;
}

button.addEventListener("click", function () { const wasPlaying = playing; start(); if (!wasPlaying) requestAnimationFrame(frame); });
canvas.addEventListener("pointermove", point);
canvas.addEventListener("pointerdown", point);
canvas.addEventListener("keydown", function (e) { if (e.key.startsWith("Arrow")) { keys[e.key] = true; e.preventDefault(); } });
window.addEventListener("keyup", function (e) { keys[e.key] = false; });

reset();
draw();
showStats();
