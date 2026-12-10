'use strict';

const canvas = document.querySelector('canvas');
let renderScene;
const scoreDisplay = document.querySelector('#score');
const bestDisplay = document.querySelector('#best');
const overlay = document.querySelector('#overlay');
const statusMessage = document.querySelector('#status');
const finalScore = document.querySelector('#final-score');
const instructions = document.querySelector('#instructions');
const livesDisplay = document.querySelector('#lives');
const lifeLostSound = new Audio('assets/shoo/life-lost.wav');
const gameOverSound = new Audio('assets/shoo/game-over.wav');
const startButton = document.querySelector('#start');
const lanes = [-1.45, 0, 1.45];
const playerZ = treeDodgeScene.player.position[2];
const trees = [];

let lane = 1;
let tankX = lanes[lane];
let score = 0;
const startingLives = 3;
let lives = startingLives;
let best = 0;
let elapsed = 0;
let spawnIn = 0;
let previousTime = 0;
let playing = false;

try {
  best = Number(localStorage.getItem('tree-dodge-best')) || 0;
} catch {
  // Keep the score in memory when browser storage is unavailable.
}
bestDisplay.textContent = best;

function draw() {
  renderScene(tankX, trees, elapsed);
}

function updateLives() {
  livesDisplay.dataset.lives = lives;
  livesDisplay.setAttribute('aria-label', lives + (lives === 1 ? ' life remaining' : ' lives remaining'));
}

function playSound(sound) {
  sound.currentTime = 0;
  sound.play().catch(() => {});
}

function finish() {
  playing = false;
  if (score > best) {
    best = score;
    bestDisplay.textContent = best;
    try {
      localStorage.setItem('tree-dodge-best', String(best));
    } catch {
      // The current session still retains the best score.
    }
  }
  overlay.classList.add('game-over');
  statusMessage.textContent = 'GAME OVER';
  finalScore.textContent = 'Score: ' + score;
  finalScore.hidden = false;
  instructions.hidden = true;
  playSound(gameOverSound);
  startButton.textContent = 'Play again';
  overlay.hidden = false;
  startButton.focus({ preventScroll: true });
}

function frame(time) {
  const dt = Math.min((time - previousTime) / 1000, 0.04);
  previousTime = time;
  elapsed += dt;
  tankX += (lanes[lane] - tankX) * Math.min(1, 15 * dt);
  spawnIn -= dt;
  if (spawnIn <= 0) {
    trees.push({ x: lanes[Math.floor(Math.random() * lanes.length)], z: playerZ + 60 });
    spawnIn = Math.max(0.38, 0.95 - elapsed * 0.009);
  }

  const speed = Math.min(82, 29 + elapsed * 1.2);
  for (const tree of trees) tree.z -= speed * dt;
  draw();

  const collision = trees.findIndex(tree => Math.abs(tree.x - tankX) < 0.82 && Math.abs(tree.z - playerZ) < 0.85);
  if (collision !== -1) {
    trees.splice(collision, 1);
    lives--;
    updateLives();
    if (lives === 0) {
      finish();
      return;
    }
    playSound(lifeLostSound);
  }

  for (const tree of trees) {
    if (!tree.passed && tree.z < playerZ - 0.85) {
      tree.passed = true;
      scoreDisplay.textContent = ++score;
    }
  }
  if (trees.length && trees[0].z < playerZ - 4) trees.shift();
  requestAnimationFrame(frame);
}

function start() {
  if (playing) return;
  trees.length = 0;
  lane = 1;
  tankX = lanes[lane];
  elapsed = 0;
  score = 0;
  spawnIn = 0.35;
  lives = startingLives;
  updateLives();
  overlay.classList.remove('game-over');
  statusMessage.textContent = 'Steer the tank around the trees.';
  finalScore.hidden = true;
  instructions.hidden = false;
  scoreDisplay.textContent = score;
  overlay.hidden = true;
  playing = true;
  document.querySelector('#left').focus({ preventScroll: true });
  previousTime = performance.now();
  requestAnimationFrame(frame);
}

function steer(direction) {
  if (playing) lane = Math.max(0, Math.min(lanes.length - 1, lane + direction));
}

startButton.addEventListener('click', start);
for (const [id, direction] of [['left', -1], ['right', 1]]) {
  const button = document.getElementById(id);
  let highlightTimer;
  button.addEventListener('click', () => {
    steer(direction);
    button.classList.add('is-pressed');
    clearTimeout(highlightTimer);
    highlightTimer = setTimeout(() => button.classList.remove('is-pressed'), 160);
  });
}
document.addEventListener('keydown', event => {
  if (!playing || event.altKey || event.ctrlKey || event.metaKey) return;
  const key = event.key.toLowerCase();
  if (key === 'arrowleft' || key === 'a') {
    event.preventDefault();
    if (!event.repeat) steer(-1);
  }
  if (key === 'arrowright' || key === 'd') {
    event.preventDefault();
    if (!event.repeat) steer(1);
  }
});

try {
  renderScene = createTreeDodgeRenderer(canvas, draw);
  draw();
  window.addEventListener('resize', draw);
} catch (error) {
  console.error(error);
  statusMessage.textContent = 'Tree Dodge needs WebGL to display the 3D scene.';
  startButton.disabled = true;
}