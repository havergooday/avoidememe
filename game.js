const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const overlay = document.getElementById('overlay');
const resultText = document.getElementById('result');
const retryBtn = document.getElementById('retryBtn');
const timerEl = document.getElementById('timer');

const W = window.innerWidth;
const H = window.innerHeight;
canvas.width = W;
canvas.height = H;

// 기준 해상도(600) 대비 현재 화면 높이 비율로 전체 스케일 결정
const SCALE = H / 600;

const FLOOR_H_PX = Math.round(80 * SCALE);
const FLOOR_Y = H - FLOOR_H_PX;

const PLAYER_W = Math.round(40 * SCALE);
const PLAYER_H = Math.round(40 * SCALE);
const WARD_SIZE = Math.round(44 * SCALE);

// 난이도 설정
const DIFFICULTY = {
  warningDuration: 1200,
  spawnInterval: 2600,
  minInterval: 800,
};

// 플레이어
const player = {
  x: W / 2 - PLAYER_W / 2,
  y: FLOOR_Y - PLAYER_H,
  w: PLAYER_W,
  h: PLAYER_H,
  vx: 0,
  vy: 0,
  speed: Math.round(4 * SCALE),
  jumpForce: -(12 * SCALE),
  gravity: 0.40 * SCALE,
  onGround: false,
  jumpsLeft: 2,

  reset() {
    this.x = W / 2 - this.w / 2;
    this.y = FLOOR_Y - this.h;
    this.vx = 0;
    this.vy = 0;
    this.onGround = false;
    this.jumpsLeft = 2;
  },

  update() {
    this.vy += this.gravity;
    this.y += this.vy;

    if (this.y + this.h >= FLOOR_Y) {
      this.y = FLOOR_Y - this.h;
      this.vy = 0;
      this.onGround = true;
      this.jumpsLeft = 2;
    } else {
      this.onGround = false;
    }

    this.x += this.vx;
    this.x = Math.max(0, Math.min(W - this.w, this.x));
  },

  draw() {
    ctx.fillStyle = '#3498db';
    ctx.fillRect(this.x, this.y, this.w, this.h);
  },
};

// 와드 장애물
const wards = [];

function spawnWard() {
  const x = Math.random() * (W - WARD_SIZE);
  const y = FLOOR_Y - WARD_SIZE;

  wards.push({
    x, y,
    w: WARD_SIZE,
    h: WARD_SIZE,
    phase: 'warning',
    timer: 0,
    warningDuration: DIFFICULTY.warningDuration,
  });
}

function updateWards(dt) {
  for (let i = wards.length - 1; i >= 0; i--) {
    const ward = wards[i];
    ward.timer += dt;

    if (ward.phase === 'warning' && ward.timer >= ward.warningDuration) {
      ward.phase = 'active';
      ward.timer = 0;
    }

    if (ward.phase === 'active' && ward.timer >= 2000) {
      wards.splice(i, 1);
    }
  }
}

function drawWards() {
  for (const ward of wards) {
    if (ward.phase === 'warning') {
      ctx.save();
      ctx.globalAlpha = 0.45 + 0.35 * Math.sin(ward.timer / 100);
      ctx.fillStyle = '#e74c3c';
      ctx.strokeStyle = '#ff0000';
      ctx.lineWidth = Math.round(2 * SCALE);
      ctx.fillRect(ward.x, ward.y, ward.w, ward.h);
      ctx.strokeRect(ward.x, ward.y, ward.w, ward.h);
      ctx.restore();
    } else {
      ctx.save();
      ctx.fillStyle = '#2ecc71';
      ctx.strokeStyle = '#27ae60';
      ctx.lineWidth = Math.round(2 * SCALE);
      const cx = ward.x + ward.w / 2;
      const cy = ward.y + ward.h / 2;
      ctx.beginPath();
      ctx.moveTo(cx, ward.y);
      ctx.lineTo(ward.x + ward.w, cy);
      ctx.lineTo(cx, ward.y + ward.h);
      ctx.lineTo(ward.x, cy);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }
}

function checkCollision() {
  for (const ward of wards) {
    if (ward.phase !== 'active') continue;
    if (
      player.x < ward.x + ward.w &&
      player.x + player.w > ward.x &&
      player.y < ward.y + ward.h &&
      player.y + player.h > ward.y
    ) {
      return true;
    }
  }
  return false;
}

// 입력
const keys = {};
window.addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (e.code === 'Space' || e.code === 'ArrowUp') {
    if (player.jumpsLeft > 0) {
      player.vy = player.jumpForce;
      player.jumpsLeft--;
    }
  }
});
window.addEventListener('keyup', (e) => { keys[e.code] = false; });

// 게임 상태
let state = 'playing';
let survivalTime = 0;
let lastTime = null;
let spawnTimer = 0;
let currentInterval = DIFFICULTY.spawnInterval;

function reset() {
  player.reset();
  wards.length = 0;
  state = 'playing';
  survivalTime = 0;
  lastTime = null;
  spawnTimer = 0;
  currentInterval = DIFFICULTY.spawnInterval;
  DIFFICULTY.warningDuration = 1200;
  overlay.classList.add('hidden');
}

retryBtn.addEventListener('click', reset);

function updateDifficulty(time) {
  const level = Math.floor(time / 30000);
  currentInterval = Math.max(
    DIFFICULTY.minInterval,
    DIFFICULTY.spawnInterval - level * 250
  );
  DIFFICULTY.warningDuration = Math.max(500, 1200 - level * 100);
}

function gameLoop(timestamp) {
  if (!lastTime) lastTime = timestamp;
  const dt = timestamp - lastTime;
  lastTime = timestamp;

  if (state === 'playing') {
    survivalTime += dt;
    updateDifficulty(survivalTime);

    if (keys['ArrowLeft'] || keys['KeyA']) player.vx = -player.speed;
    else if (keys['ArrowRight'] || keys['KeyD']) player.vx = player.speed;
    else player.vx = 0;

    player.update();

    spawnTimer += dt;
    if (spawnTimer >= currentInterval) {
      spawnWard();
      spawnTimer = 0;
    }

    updateWards(dt);

    if (checkCollision()) {
      state = 'dead';
      const sec = (survivalTime / 1000).toFixed(2);
      resultText.textContent = `생존시간: ${sec}초`;
      overlay.classList.remove('hidden');
    }
  }

  ctx.clearRect(0, 0, W, H);

  ctx.fillStyle = '#1a1a2e';
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = '#2c3e50';
  ctx.fillRect(0, FLOOR_Y, W, FLOOR_H_PX);
  ctx.fillStyle = '#34495e';
  ctx.fillRect(0, FLOOR_Y, W, Math.round(4 * SCALE));

  drawWards();
  player.draw();

  timerEl.textContent = `생존시간: ${(survivalTime / 1000).toFixed(2)}s`;

  requestAnimationFrame(gameLoop);
}

requestAnimationFrame(gameLoop);
