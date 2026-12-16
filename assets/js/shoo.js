'use strict';

const assetPath = 'assets/shoo/';
const levels = {
  eggs: {
    prompt: 'Eagles are trying to take the dino’s eggs!',
    targets: [['dino-1', 'dino', 37, 78], ['egg', 'egg', 47, 82], ['egg', 'egg', 54, 82], ['egg', 'egg', 61, 82]],
    enemies: [{ name: 'Eagle', frames: ['eagle-1', 'eagle-2', 'eagle-3'] }]
  },
  earth: {
    prompt: 'Meteors are heading toward Earth!',
    targets: [['earth', 'earth', 50, 61]],
    enemies: [{ name: 'Meteor', frames: ['meteor-1'] }, { name: 'Meteor', frames: ['meteor-2'] }]
  },
  mall: {
    prompt: 'Protect the shopping mall!',
    targets: [['mall', 'mall', 50, 72]],
    enemies: [{ name: 'Dragon', frames: ['dragon-1', 'dragon-2', 'dragon-3'] }]
  }
};

const field = document.querySelector('#field');
const levelSelect = document.querySelector('#level');
const targets = document.querySelector('#targets');
const enemyLayer = document.querySelector('#enemies');
const overlay = document.querySelector('#overlay');
const statusMessage = document.querySelector('#status');
const finalScore = document.querySelector('#final-score');
const instructions = document.querySelector('#instructions');
const startButton = document.querySelector('#start');
const scoreDisplay = document.querySelector('#score');
const bestDisplay = document.querySelector('#best');
const livesDisplay = document.querySelector('#lives');
const hitSound = new Audio(assetPath + 'shoo.wav');
const lifeLostSound = new Audio(assetPath + 'life-lost.wav');
const gameOverSound = new Audio(assetPath + 'game-over.wav');
const enemies = [];
const startingLives = 3;
let level;
let score;
let best;
let lives;
let elapsed;
let spawnIn;
let previousTime;
let playing = false;

function storageKey() {
  return 'shoo-best-' + levelSelect.value;
}

function playSound(sound) {
  sound.currentTime = 0;
  sound.play().catch(() => {});
}

function place(element, x, y) {
  element.style.left = x + '%';
  element.style.top = y + '%';
}

function updateLives() {
  livesDisplay.dataset.lives = lives;
  livesDisplay.setAttribute('aria-label', lives + (lives === 1 ? ' life remaining' : ' lives remaining'));
}

function prepare() {
  level = levels[levelSelect.value];
  field.dataset.level = levelSelect.value;
  score = 0;
  lives = startingLives;
  best = 0;
  try {
    best = Number(localStorage.getItem(storageKey())) || 0;
  } catch {
    // Storage may be disabled.
  }
  scoreDisplay.textContent = score;
  bestDisplay.textContent = best;
  updateLives();
  targets.replaceChildren(...level.targets.map(([asset, role, x, y]) => {
    const image = new Image();
    image.src = assetPath + asset + '.png';
    image.alt = '';
    image.className = 'target ' + role;
    place(image, x, y);
    return image;
  }));
  overlay.classList.remove('game-over');
  finalScore.hidden = true;
  instructions.hidden = false;
  statusMessage.textContent = level.prompt;
  startButton.textContent = 'Play';
}

function removeEnemy(index) {
  const [enemy] = enemies.splice(index, 1);
  enemy.button.remove();
}

function spawnEnemy() {
  const type = level.enemies[Math.floor(Math.random() * level.enemies.length)];
  const side = Math.floor(Math.random() * 3);
  const x = side === 0 ? -5 : side === 1 ? 105 : Math.random() * 100;
  const y = side === 2 ? -5 : 12 + Math.random() * 53;
  const [, , destinationX, destinationY] = level.targets.find(([, role]) => role !== 'dino');
  const button = document.createElement('button');
  button.className = 'enemy';
  button.type = 'button';
  button.tabIndex = -1;
  button.setAttribute('aria-label', 'Shoo ' + type.name);
  const sprite = new Image();
  sprite.alt = '';
  sprite.draggable = false;
  if (x > destinationX && type.name !== 'Meteor') sprite.style.transform = 'scaleX(-1)';
  button.append(sprite);
  const eggOffset = levelSelect.value === 'eggs' ? Math.max(lives - 1, 0) * 7 : 0;
  const enemy = { button, sprite, type, x, y, destinationX: destinationX + eggOffset, destinationY, progress: 0, frame: -1 };
  button.addEventListener('click', event => {
    if (event.detail === 0) return;
    const index = enemies.indexOf(enemy);
    if (!playing || index < 0) return;
    removeEnemy(index);
    scoreDisplay.textContent = ++score;
    if (score > best) {
      bestDisplay.textContent = best = score;
      try {
        localStorage.setItem(storageKey(), String(best));
      } catch {
        // Keep the best score in the current round.
      }
    }
    playSound(hitSound);
  });
  place(button, x, y);
  enemyLayer.append(button);
  enemies.push(enemy);
}

function finish() {
  playing = false;
  enemies.length = 0;
  enemyLayer.replaceChildren();
  levelSelect.disabled = false;
  overlay.classList.add('game-over');
  statusMessage.textContent = 'GAME OVER';
  finalScore.textContent = 'Score: ' + score;
  finalScore.hidden = false;
  instructions.hidden = true;
  startButton.textContent = 'Play again';
  overlay.hidden = false;
  startButton.focus({ preventScroll: true });
  playSound(gameOverSound);
}

function frame(time) {
  const dt = Math.min((time - previousTime) / 1000, 0.05);
  previousTime = time;
  elapsed += dt;
  spawnIn -= dt;
  if (spawnIn <= 0) {
    spawnEnemy();
    spawnIn = Math.max(0.55, 1.45 - elapsed * 0.022);
  }

  for (let i = enemies.length - 1; i >= 0; i--) {
    const enemy = enemies[i];
    enemy.progress += dt / Math.max(1.8, 3.8 - elapsed * 0.025);
    if (enemy.progress >= 1) {
      removeEnemy(i);
      lives--;
      updateLives();
      if (levelSelect.value === 'eggs') targets.lastElementChild.remove();
      if (lives === 0) {
        finish();
        return;
      }
      playSound(lifeLostSound);
      continue;
    }
    place(enemy.button, enemy.x + (enemy.destinationX - enemy.x) * enemy.progress,
      enemy.y + (enemy.destinationY - enemy.y) * enemy.progress);
    const spriteFrame = Math.floor(elapsed * 9) % enemy.type.frames.length;
    if (spriteFrame !== enemy.frame) {
      enemy.frame = spriteFrame;
      enemy.sprite.src = assetPath + enemy.type.frames[spriteFrame] + '.png';
    }
  }

  requestAnimationFrame(frame);
}

startButton.addEventListener('click', () => {
  if (playing) return;
  prepare();
  overlay.hidden = true;
  levelSelect.disabled = true;
  playing = true;
  elapsed = 0;
  spawnIn = 0.25;
  previousTime = performance.now();
  field.focus({ preventScroll: true });
  requestAnimationFrame(frame);
});
levelSelect.addEventListener('change', prepare);
prepare();
