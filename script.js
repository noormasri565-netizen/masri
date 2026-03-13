const game = document.getElementById('game');
const scene = document.getElementById('scene');
const plane = document.getElementById('plane');
const scoreEl = document.getElementById('score');
const highScoreEl = document.getElementById('highScore');
const fuelEl = document.getElementById('fuel');
const moneyEl = document.getElementById('money');
const startScreen = document.getElementById('startScreen');
const gameOver = document.getElementById('gameOver');
const finalScore = document.getElementById('finalScore');
const finalHighScore = document.getElementById('finalHighScore');
const startBtn = document.getElementById('startBtn');
const restartBtn = document.getElementById('restartBtn');
const shopGrid = document.getElementById('shopGrid');
const shopMoney = document.getElementById('shopMoney');

const state = {
  running: false,
  score: 0,
  money: 0,
  fuel: 100,
  highScore: Number(localStorage.getItem('highScore') || 0),
  sceneWidth: game.clientWidth,
  sceneHeight: game.clientHeight,
  planeX: 160,
  planeY: 240,
  speed: 6,
  difficulty: 1,
  difficultyTimer: 0,
  spawnTimer: 0,
  elapsedTime: 0,
  maxTime: 300000,
  touchX: 160,
  touchY: 240,
  mouseX: 160,
  mouseY: 240,
  lastTime: 0,
  items: [],
  clouds: [],
  selectedPlane: 'default',
  flyCooldown: 0,
};

const planes = [
  { id: 'default', name: 'طائرة تدريب', price: 0, speed: 6, className: '', icon: '✈️' },
  { id: 'fast', name: 'مقاتلة سريعة', price: 180, speed: 10, className: 'fast', icon: '🚀' },
  { id: 'storm', name: 'شبح الجو', price: 350, speed: 12, className: 'cool', icon: '🛩️' },
  { id: 'heavy', name: 'ناقلة وقود', price: 260, speed: 8, className: 'slow', icon: '🛫' },
];

const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
function playSound(type) {
  if (!audioCtx) return;
  if (audioCtx.state === 'suspended') audioCtx.resume();

  const now = audioCtx.currentTime;
  const o = audioCtx.createOscillator();
  const g = audioCtx.createGain();
  o.type = 'square';
  switch (type) {
    case 'coin': o.frequency.setValueAtTime(1120, now); g.gain.setValueAtTime(0.16, now); break;
    case 'fuel': o.frequency.setValueAtTime(700, now); g.gain.setValueAtTime(0.16, now); break;
    case 'hit': o.frequency.setValueAtTime(160, now); g.gain.setValueAtTime(0.2, now); break;
    case 'explosion': o.frequency.setValueAtTime(180, now); g.gain.setValueAtTime(0.35, now); break;
    case 'start': o.frequency.setValueAtTime(520, now); g.gain.setValueAtTime(0.2, now); break;
    case 'gameover': o.frequency.setValueAtTime(180, now); g.gain.setValueAtTime(0.2, now); break;
    case 'fly': o.frequency.setValueAtTime(420, now); g.gain.setValueAtTime(0.08, now); break;
    default: o.frequency.setValueAtTime(400, now); g.gain.setValueAtTime(0.16, now); break;
  }
  o.connect(g);
  g.connect(audioCtx.destination);
  o.start(now);
  o.stop(now + (type === 'fly' ? 0.08 : 0.12));
}

function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }

function setHud() {
  scoreEl.textContent = state.score;
  highScoreEl.textContent = state.highScore;
  fuelEl.textContent = Math.max(0, Math.floor(state.fuel));
  document.getElementById('timer').textContent = Math.floor(state.elapsedTime / 1000);
  moneyEl.textContent = state.money;
  shopMoney.textContent = `نقودك: ${state.money}`;
}

function spawnCloud() {
  const c = document.createElement('div');
  c.className = 'cloud';
  const top = Math.random() * (state.sceneHeight - 80);
  const left = -90;
  c.style.top = `${top}px`;
  c.style.left = `${left}px`;
  c.dataset.speed = (1 + Math.random() * 1.3).toString();
  scene.appendChild(c);
  state.clouds.push(c);
}

function changeBackgroundColor(timeElapsed, maxTime) {
  const ratio = Math.min(1, timeElapsed / maxTime);
  if (ratio < 0.4) {
    game.style.background = 'linear-gradient(to bottom, #a8ddff, #6bb7ff, #2c83d7)';
  } else if (ratio < 0.7) {
    game.style.background = 'linear-gradient(to bottom, #f7b560, #f18f45, #4b6db6)';
  } else {
    const hue = 200 + Math.floor((ratio - 0.7) * 250);
    game.style.background = `linear-gradient(to bottom, hsl(${hue}, 85%, 70%), hsl(${(hue + 20) % 360}, 90%, 60%), hsl(${(hue + 40) % 360}, 95%, 55%))`;
  }
}

function spawnItem(type) {
  const item = document.createElement('div');
  item.className = `item ${type}`;
  const x = Math.random() * (state.sceneWidth - 40) + 20;
  const y = state.sceneHeight + 40;
  item.style.left = `${x}px`;
  item.style.top = `${y}px`;
  item.dataset.type = type;
  item.dataset.osc = (Math.random() * 0.02 + 0.02).toString();
  const baseSpeed = type === 'enemy' || type === 'missile' || type === 'storm' ? 3.5 : 2;
  item.dataset.speed = (baseSpeed + Math.random() * 2 + state.difficulty * 0.4).toString();
  scene.appendChild(item);
  state.items.push(item);
}

function updateShop() {
  shopGrid.innerHTML = '';
  planes.forEach(p => {
    const card = document.createElement('div');
    card.className = 'shop-card';
    const imgNode = document.createElement('div');
    imgNode.className = 'plane-icon';
    imgNode.textContent = p.icon;
    const info = document.createElement('div');
    info.innerHTML = `<strong>${p.name}</strong><br>سرعة: ${p.speed}<br>سعر: ${p.price}`;
    const btn = document.createElement('button');
    if (state.selectedPlane === p.id) {
      btn.textContent = 'ممتاز';
      btn.disabled = true;
    } else if (state.money >= p.price) {
      btn.textContent = 'اشتري';
      btn.onclick = () => {
        if (state.money < p.price) return;
        state.money -= p.price;
        state.selectedPlane = p.id;
        state.speed = p.speed;
        plane.className = `plane ${p.className}`;
        plane.style.backgroundImage = '';
        updateShop();
        setHud();
      };
    } else {
      btn.textContent = 'غير كافي';
      btn.disabled = true;
    }
    card.appendChild(imgNode);
    card.appendChild(info);
    card.appendChild(btn);
    shopGrid.appendChild(card);
  });
}

function startGame() {
  state.running = true;
  state.score = 0;
  state.fuel = 100;
  state.difficulty = 1;
  const selected = planes.find(p => p.id === state.selectedPlane);
  state.speed = selected.speed;
  plane.style.backgroundImage = '';
  state.items.forEach(i => i.remove());
  state.items = [];
  state.clouds.forEach(c => c.remove());
  state.clouds = [];
  state.difficultyTimer = 0;
  state.spawnTimer = 0;
  state.elapsedTime = 0;
  startScreen.classList.add('hidden');
  gameOver.classList.add('hidden');
  changeBackgroundColor(0, state.maxTime);
  setHud();
  playSound('start');
  state.lastTime = performance.now();
  state.flyCooldown = 0;
  for (let i = 0; i < 5; i++) spawnCloud();
  requestAnimationFrame(loop);
}

function spawnInterval(delta) {
  state.spawnTimer += delta;
  const spawnThreshold = Math.max(200, 500 - state.elapsedTime * 0.02 - state.difficulty * 6);
  if (state.spawnTimer > spawnThreshold) {
    const kind = Math.random();
    if (kind < 0.45) spawnItem('coin');
    else if (kind < 0.72) spawnItem('fuel');
    else if (kind < 0.89) spawnItem('enemy');
    else if (kind < 0.97) spawnItem('missile');
    else spawnItem('storm');
    state.spawnTimer = 0;
  }
  state.difficultyTimer += delta;
  if (state.difficultyTimer > 2500) {
    state.difficulty += 0.3;
    state.difficultyTimer = 0;
  }
}

function holdPosition() {
  const targetX = (('ontouchstart' in window) ? state.touchX : state.mouseX) || state.planeX;
  const targetY = (('ontouchstart' in window) ? state.touchY : state.mouseY) || state.planeY;
  state.planeX += (targetX - state.planeX) * 0.12;
  state.planeY += (targetY - state.planeY) * 0.12;
  state.planeX = clamp(state.planeX, 25, state.sceneWidth - 25);
  state.planeY = clamp(state.planeY, 25, state.sceneHeight - 25);
  plane.style.left = `${state.planeX}px`;
  plane.style.top = `${state.planeY}px`;
}

function intersects(a, b) {
  const ar = a.getBoundingClientRect();
  const br = b.getBoundingClientRect();
  return !(ar.right < br.left || ar.left > br.right || ar.bottom < br.top || ar.top > br.bottom);
}

function updateEntities(delta) {
  state.clouds.forEach(c => {
    const s = Number(c.dataset.speed);
    const x = c.offsetLeft + s;
    if (x > state.sceneWidth + 120) {
      c.style.left = '-120px';
      c.style.top = `${Math.random() * (state.sceneHeight - 80)}px`;
    } else c.style.left = `${x}px`;
  });
  for (let i = state.items.length - 1; i >= 0; i--) {
    const item = state.items[i];
    const speed = Number(item.dataset.speed);
    const osc = Number(item.dataset.osc || 0);
    let x = item.offsetLeft;
    if (item.dataset.type === 'missile' || item.dataset.type === 'enemy') {
      x += Math.sin(performance.now() * 0.005 + i) * 1.8;
      item.style.left = `${x}px`;
    }
    const y = item.offsetTop - speed - state.difficulty * 0.3;
    item.style.top = `${y}px`;
    if (y < -60 || x < -30 || x > state.sceneWidth + 30) { item.remove(); state.items.splice(i, 1); continue; }
    if (intersects(plane, item)) {
      const type = item.dataset.type;
      if (type === 'coin') { state.score += 12; state.money += 6; playSound('coin'); }
      else if (type === 'fuel') { state.fuel = clamp(state.fuel + 22, 0, 100); playSound('fuel'); }
      else if (type === 'enemy') { state.fuel -= 28; state.score = Math.max(0, state.score - 8); playSound('hit'); createExplosion(state.planeX, state.planeY); }
      else if (type === 'missile') { state.fuel -= 40; state.score = Math.max(0, state.score - 10); playSound('hit'); createExplosion(state.planeX, state.planeY); }
      else if (type === 'storm') { state.fuel -= 45; state.score = Math.max(0, state.score - 15); playSound('hit'); createExplosion(state.planeX, state.planeY); }
      if (type === 'enemy' || type === 'missile' || type === 'storm') createExplosion(item.offsetLeft + 12, item.offsetTop + 12);
      item.remove(); state.items.splice(i, 1);
      setHud();
    }
  }
  state.fuel -= delta * 0.01;
  if (state.fuel <= 0) state.fuel = 0;
  setHud();
}

function createExplosion(x, y) {
  playSound('explosion');
  const e = document.createElement('div');
  e.className = 'explosion';
  e.style.left = `${x}px`;
  e.style.top = `${y}px`;
  scene.appendChild(e);
  setTimeout(() => e.remove(), 500);
}

function gameOverState() {
  state.running = false;
  if (state.score > state.highScore) {
    state.highScore = state.score;
    localStorage.setItem('highScore', state.highScore);
  }
  finalScore.textContent = state.score;
  finalHighScore.textContent = state.highScore;
  scoreEl.textContent = state.score;
  highScoreEl.textContent = state.highScore;
  playSound('gameover');
  gameOver.classList.remove('hidden');
  updateShop();
}

function increaseDifficulty(timeElapsed) {
  state.difficulty = 1 + timeElapsed / 15000;
}

function changeBackgroundColor(timeElapsed, maxTime) {
  const ratio = Math.min(1, timeElapsed / maxTime);
  if (ratio < 0.4) {
    game.style.background = 'linear-gradient(to bottom, #a8ddff, #6bb7ff, #2c83d7)';
  } else if (ratio < 0.7) {
    game.style.background = 'linear-gradient(to bottom, #f7b560, #f18f45, #4b6db6)';
  } else {
    const hue = 200 + Math.floor((ratio - 0.7) * 250);
    game.style.background = `linear-gradient(to bottom, hsl(${hue}, 85%, 70%), hsl(${(hue + 20) % 360}, 90%, 60%), hsl(${(hue + 40) % 360}, 95%, 55%))`;
  }
}

function loop(timestamp) {
  if (!state.running) return;
  const delta = Math.min(40, timestamp - state.lastTime);
  state.lastTime = timestamp;
  state.elapsedTime += delta;
  state.score += Math.floor(delta * 0.02);
  holdPosition();
  increaseDifficulty(state.elapsedTime);
  spawnInterval(delta);
  updateEntities(delta);
  changeBackgroundColor(state.elapsedTime, state.maxTime);
  setHud();

  if (state.elapsedTime >= state.maxTime) {
    gameOverState();
    return;
  }
  if (state.fuel <= 0 || state.score < 0) {
    gameOverState();
    return;
  }
  if (state.flyCooldown > 120) { playSound('fly'); state.flyCooldown = 0; }
  state.flyCooldown += delta;
  if (Math.random() < 0.08 && state.clouds.length < 16) spawnCloud();
  requestAnimationFrame(loop);
}

function onPointerMove(e) {
  const rect = game.getBoundingClientRect();
  if (e.touches && e.touches.length) {
    state.touchX = e.touches[0].clientX - rect.left;
    state.touchY = e.touches[0].clientY - rect.top;
  } else {
    state.mouseX = e.clientX - rect.left;
    state.mouseY = e.clientY - rect.top;
  }
}

startBtn.addEventListener('click', () => { startGame(); });
restartBtn.addEventListener('click', () => { startGame(); });
window.addEventListener('mousemove', onPointerMove);
window.addEventListener('touchmove', e => { e.preventDefault(); onPointerMove(e); }, { passive: false });
window.addEventListener('resize', () => {
  state.sceneWidth = game.clientWidth;
  state.sceneHeight = game.clientHeight;
});

state.highScore = Number(localStorage.getItem('highScore') || 0);
setHud();
updateShop();

for (let i = 0; i < 4; i++) spawnCloud();
