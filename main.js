const canvas = document.getElementById('space');
const ctx = canvas.getContext('2d');
const energyEl = document.getElementById('energy');
const chainEl = document.getElementById('chain');
const startBtn = document.getElementById('start');
const pulseBtn = document.getElementById('pulse');
const saveForm = document.getElementById('save');
const aliasInput = document.getElementById('alias');
const scoresList = document.getElementById('scores');

let w, h;
const resize = () => {
  w = canvas.width = window.innerWidth;
  h = canvas.height = window.innerHeight;
};
window.addEventListener('resize', resize);
resize();

const state = {
  playing: false,
  energy: 0,
  chain: 1,
  satellite: { angle: 0, radius: 0.25, speed: 0, target: 0 },
  touch: null,
  beams: [],
  disturbances: [],
};

const spawnBeam = () => {
  state.beams.push({ angle: Math.random() * Math.PI * 2, value: 15 + Math.random() * 20, pulse: 0 });
};

const spawnDisturbance = () => {
  state.disturbances.push({ angle: Math.random() * Math.PI * 2, width: 0.3, life: 6 });
};

const reset = () => {
  state.playing = true;
  state.energy = 0;
  state.chain = 1;
  state.satellite = { angle: 0, radius: 0.3, speed: 0, target: 0 };
  state.beams = [];
  state.disturbances = [];
  for (let i = 0; i < 5; i++) spawnBeam();
};

const update = (dt) => {
  if (state.touch) {
    state.satellite.target = state.touch;
  }
  const diff = normalizeAngle(state.satellite.target - state.satellite.angle);
  state.satellite.speed += diff * 2 * dt;
  state.satellite.speed *= 0.96;
  state.satellite.angle += state.satellite.speed * dt;

  state.beams.forEach((beam) => {
    beam.pulse += dt;
    const d = Math.abs(normalizeAngle(beam.angle - state.satellite.angle));
    if (d < 0.2) {
      state.energy += beam.value * state.chain;
      state.chain = Math.min(5, state.chain + 0.2);
      beam.angle = Math.random() * Math.PI * 2;
      beam.value = 10 + Math.random() * 20;
    }
  });

  state.disturbances.forEach((dis) => {
    dis.life -= dt;
    const d = Math.abs(normalizeAngle(dis.angle - state.satellite.angle));
    if (d < dis.width / 2) {
      state.energy = Math.max(0, state.energy - 40);
      state.chain = 1;
      dis.life = 0;
    }
  });

  state.disturbances = state.disturbances.filter((d) => d.life > 0);
  if (Math.random() < 0.003) spawnDisturbance();

  energyEl.textContent = Math.floor(state.energy);
  chainEl.textContent = `x${state.chain.toFixed(1)}`;
};

const draw = () => {
  ctx.clearRect(0, 0, w, h);
  ctx.translate(w / 2, h / 2);

  ctx.beginPath();
  ctx.strokeStyle = 'rgba(123, 241, 168, 0.4)';
  ctx.lineWidth = 2;
  ctx.arc(0, 0, Math.min(w, h) * 0.3, 0, Math.PI * 2);
  ctx.stroke();

  state.beams.forEach((beam) => {
    ctx.save();
    ctx.rotate(beam.angle);
    ctx.beginPath();
    ctx.strokeStyle = `hsla(${beam.pulse * 90}, 80%, 60%, 0.8)`;
    ctx.lineWidth = 5;
    ctx.moveTo(Math.min(w, h) * 0.3, -10);
    ctx.lineTo(Math.min(w, h) * 0.3 + 40, 10);
    ctx.stroke();
    ctx.restore();
  });

  state.disturbances.forEach((dis) => {
    ctx.save();
    ctx.rotate(dis.angle);
    ctx.strokeStyle = `rgba(255,95,109,${dis.life / 6})`;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(0, 0, Math.min(w, h) * 0.3, -dis.width / 2, dis.width / 2);
    ctx.stroke();
    ctx.restore();
  });

  ctx.save();
  ctx.rotate(state.satellite.angle);
  ctx.beginPath();
  ctx.fillStyle = '#7bf1a8';
  const radius = Math.min(w, h) * state.satellite.radius;
  ctx.arc(radius, 0, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.setTransform(1, 0, 0, 1, 0, 0);
};

const normalizeAngle = (angle) => {
  while (angle > Math.PI) angle -= Math.PI * 2;
  while (angle < -Math.PI) angle += Math.PI * 2;
  return angle;
};

let last = 0;
const loop = (ts) => {
  const dt = (ts - last) / 1000 || 0;
  last = ts;
  if (state.playing) {
    update(Math.min(0.1, dt));
    draw();
  } else {
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.fillRect(0, 0, w, h);
  }
  requestAnimationFrame(loop);
};
requestAnimationFrame(loop);

const touchHandler = (e) => {
  const touch = e.touches ? e.touches[0] : e;
  const x = (touch.clientX - w / 2) / Math.min(w, h);
  const y = (touch.clientY - h / 2) / Math.min(w, h);
  state.touch = Math.atan2(y, x);
};

['touchstart', 'touchmove'].forEach((ev) => canvas.addEventListener(ev, touchHandler));
canvas.addEventListener('mousedown', (e) => {
  touchHandler(e);
  window.addEventListener('mousemove', touchHandler);
});
window.addEventListener('mouseup', () => {
  state.touch = null;
  window.removeEventListener('mousemove', touchHandler);
});

const stabilize = () => {
  state.disturbances.forEach((d) => (d.life -= 3));
  state.chain = Math.min(5, state.chain + 0.3);
};

pulseBtn.addEventListener('click', stabilize);
startBtn.addEventListener('click', reset);

const SCORE_KEY = 'orbit-relay-scores';
const loadScores = () => JSON.parse(localStorage.getItem(SCORE_KEY) || '[]');
const saveScores = (scores) => localStorage.setItem(SCORE_KEY, JSON.stringify(scores.slice(0, 10)));

const renderScores = () => {
  const scores = loadScores().sort((a, b) => b.energy - a.energy).slice(0, 10);
  scoresList.innerHTML = '';
  scores.forEach((entry, idx) => {
    const li = document.createElement('li');
    li.textContent = `${idx + 1}. ${entry.name} – ${entry.energy}`;
    scoresList.appendChild(li);
  });
};

saveForm.addEventListener('submit', (e) => {
  e.preventDefault();
  if (!state.playing) return;
  const name = aliasInput.value.trim();
  if (!name) return;
  const scores = loadScores();
  scores.push({ name, energy: Math.floor(state.energy), date: new Date().toISOString() });
  saveScores(scores);
  renderScores();
});

renderScores();
