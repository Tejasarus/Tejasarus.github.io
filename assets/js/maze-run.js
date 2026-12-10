'use strict';

const field = document.querySelector('.field');
const canvas = document.querySelector('canvas');
const context = canvas.getContext('2d');
const levelSelect = document.querySelector('#level');
const clock = document.querySelector('#time');
const statusMessage = document.querySelector('#status');
const instructions = document.querySelector('#instructions');
const finalScore = document.querySelector('#final-score');
const overlay = document.querySelector('#overlay');
const startButton = document.querySelector('#start');
const keys = new Set();
const pointers = new Map();
const directions = {
  arrowup: [0, -1], w: [0, -1],
  arrowdown: [0, 1], s: [0, 1],
  arrowleft: [-1, 0], a: [-1, 0],
  arrowright: [1, 0], d: [1, 0]
};
let level;
let levelIndex = 0;
let player;
let enemies;
let distances;
let blockedByWalls;
let wallOffsets;
let elapsed;
let previousTime;
let nextRouteUpdate;
let playing = false;
let won = false;

for (const index of mazeRunLevels.keys()) {
  const option = document.createElement('option');
  option.value = index;
  option.textContent = 'Maze ' + (index + 1);
  levelSelect.append(option);
}

function center(cell) {
  const [x, y] = level.origin;
  return { x: x + (cell % level.width + .5) * level.step,
    y: y + (Math.floor(cell / level.width) + .5) * level.step };
}

function cellAt(x, y) {
  const col = Math.floor((x - level.origin[0]) / level.step);
  const row = Math.floor((y - level.origin[1]) / level.step);
  return openCell(col, row) ? row * level.width + col : -1;
}

function openCell(col, row) {
  return level.grid[row]?.[col] === '.' && !blockedByWalls[row * level.width + col];
}

function neighbors(cell) {
  const col = cell % level.width;
  const row = Math.floor(cell / level.width);
  const cells = [];
  if (openCell(col - 1, row)) cells.push(cell - 1);
  if (openCell(col + 1, row)) cells.push(cell + 1);
  if (openCell(col, row - 1)) cells.push(cell - level.width);
  if (openCell(col, row + 1)) cells.push(cell + level.width);
  return cells;
}

function updateMovingWalls() {
  if (!level.movingWalls) return;
  blockedByWalls.fill(0);
  const [originX, originY] = level.origin;
  for (const [index, wall] of level.walls.entries()) {
    const xs = wall.map(([x]) => x);
    const ys = wall.map(([, y]) => y);
    const centerY = (Math.min(...ys) + Math.max(...ys)) / 2;
    const travel = 15 + index % 3;
    const offset = -Math.sign(centerY) * travel * (1 - Math.cos(elapsed * (0.78 + index % 4 * .13))) / 2;
    wallOffsets[index] = offset;
    const colStart = Math.max(0, Math.floor((Math.min(...xs) - .26 - originX) / level.step));
    const colEnd = Math.min(level.width - 1, Math.floor((Math.max(...xs) + .26 - originX) / level.step));
    const rowStart = Math.max(0, Math.floor((Math.min(...ys) + offset - .26 - originY) / level.step));
    const rowEnd = Math.min(level.height - 1, Math.floor((Math.max(...ys) + offset + .26 - originY) / level.step));
    for (let row = rowStart; row <= rowEnd; row++) {
      for (let col = colStart; col <= colEnd; col++) {
        blockedByWalls[row * level.width + col] = 1;
      }
    }
  }

  for (const actor of [player, ...enemies]) {
    if (cellAt(actor.x, actor.y) >= 0) continue;
    let best = -1;
    let distance = Infinity;
    for (let row = 0; row < level.height; row++) {
      for (let col = 0; col < level.width; col++) {
        if (!openCell(col, row)) continue;
        const cell = row * level.width + col;
        const point = center(cell);
        const squared = (point.x - actor.x) ** 2 + (point.y - actor.y) ** 2;
        if (squared < distance) {
          distance = squared;
          best = cell;
        }
      }
    }
    if (best === -1) continue;
    Object.assign(actor, center(best));
    if ('target' in actor) actor.cell = actor.target = best;
    nextRouteUpdate = 0;
  }
}

function routeEnemies() {
  distances.fill(-1);
  const cell = cellAt(player.x, player.y);
  distances[cell] = 0;
  const queue = [cell];
  for (let i = 0; i < queue.length; i++) {
    for (const next of neighbors(queue[i])) {
      if (distances[next] !== -1) continue;
      distances[next] = distances[queue[i]] + 1;
      queue.push(next);
    }
  }
}

function polygon(points, color, lift = 0) {
  context.fillStyle = color;
  context.beginPath();
  points.forEach(([x, y], i) => {
    if (i === 0) context.moveTo(x, y - lift);
    else context.lineTo(x, y - lift);
  });
  context.closePath();
  context.fill();
}

function marker({ x, y }, radius, color, rim) {
  context.beginPath();
  context.arc(x, y, radius, 0, Math.PI * 2);
  context.fillStyle = color;
  context.fill();
  context.strokeStyle = rim;
  context.lineWidth = .11;
  context.stroke();
}

function draw() {
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  const width = Math.max(1, Math.round(canvas.clientWidth * ratio));
  const height = Math.max(1, Math.round(canvas.clientHeight * ratio));
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  const spanX = level.width * level.step;
  const spanY = level.height * level.step;
  const scale = Math.min(width / (spanX + 4), height / (spanY + 4));
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.fillStyle = '#ffc366';
  context.fillRect(0, 0, width, height);
  context.setTransform(scale, 0, 0, scale,
    (width - spanX * scale) / 2 - level.origin[0] * scale,
    (height - spanY * scale) / 2 - level.origin[1] * scale);
  for (const ground of level.ground) polygon(ground, '#ead6b4');
  level.walls.forEach((wall, index) => polygon(wall, '#595959', -.24 - wallOffsets[index]));
  level.walls.forEach((wall, index) => polygon(wall, '#353535', -wallOffsets[index]));
  marker(center(level.end), .63, '#3c8050', '#173f27');
  for (const enemy of enemies) marker(enemy, .39, '#dc393d', '#721f24');
  marker(player, .44, '#ffe097', '#59391f');
}

function prepare() {
  level = mazeRunLevels[levelIndex];
  player = center(level.start);
  enemies = level.enemies.map(cell => ({ ...center(cell), cell, target: cell }));
  distances = new Int32Array(level.width * level.height);
  blockedByWalls = new Uint8Array(distances.length);
  wallOffsets = new Array(level.walls.length).fill(0);
  elapsed = 0;
  nextRouteUpdate = 0;
  won = false;
  updateMovingWalls();
  clock.textContent = '0.0s';
  overlay.classList.remove('game-over');
  instructions.hidden = false;
  finalScore.hidden = true;
  statusMessage.textContent = 'Reach the green exit before the enemies catch you.';
  startButton.textContent = 'Play';
  draw();
}

function finish(success) {
  playing = false;
  won = success;
  keys.clear();
  pointers.clear();
  levelSelect.disabled = false;
  overlay.hidden = false;
  overlay.classList.add('game-over');
  instructions.hidden = true;
  finalScore.hidden = false;
  finalScore.textContent = 'Time: ' + elapsed.toFixed(1) + 's';
  statusMessage.textContent = success ? 'MAZE CLEARED' : 'GAME OVER';
  startButton.textContent = success && levelIndex + 1 < mazeRunLevels.length ? 'Next maze' : 'Play again';
  startButton.focus({ preventScroll: true });
}

function frame(time) {
  if (!playing) return;
  const dt = Math.min(.04, Math.max(0, (time - previousTime) / 1000));
  previousTime = time;
  elapsed += dt;
  updateMovingWalls();
  let dx = 0;
  let dy = 0;
  for (const key of new Set([...keys, ...pointers.values()])) {
    const [x, y] = directions[key];
    dx += x;
    dy += y;
  }
  const speed = 7 * dt / (Math.hypot(dx, dy) || 1);
  if (cellAt(player.x + dx * speed, player.y) >= 0) player.x += dx * speed;
  if (cellAt(player.x, player.y + dy * speed) >= 0) player.y += dy * speed;

  if (elapsed >= nextRouteUpdate) {
    routeEnemies();
    nextRouteUpdate = elapsed + .18;
  }
  for (const enemy of enemies) {
    const targetPosition = center(enemy.target);
    if (cellAt(targetPosition.x, targetPosition.y) === -1) enemy.cell = enemy.target = cellAt(enemy.x, enemy.y);
    if (enemy.target === enemy.cell) {
      const distance = distances[enemy.cell];
      enemy.target = neighbors(enemy.cell).find(cell =>
        distances[cell] >= 0 && distances[cell] < distance) ?? enemy.cell;
    }
    const target = center(enemy.target);
    const distance = Math.hypot(target.x - enemy.x, target.y - enemy.y);
    const advance = Math.min(1, 3.4 * dt / (distance || 1));
    const x = enemy.x + (target.x - enemy.x) * advance;
    const y = enemy.y + (target.y - enemy.y) * advance;
    if (cellAt(x, y) === -1) continue;
    enemy.x = x;
    enemy.y = y;
    if (advance === 1) enemy.cell = enemy.target;
  }

  clock.textContent = elapsed.toFixed(1) + 's';
  draw();
  const exit = center(level.end);
  if (Math.hypot(exit.x - player.x, exit.y - player.y) < .65) finish(true);
  else if (enemies.some(enemy => Math.hypot(enemy.x - player.x, enemy.y - player.y) < .62)) finish(false);
  else requestAnimationFrame(frame);
}

startButton.addEventListener('click', () => {
  if (won && levelIndex + 1 < mazeRunLevels.length) levelIndex++;
  levelSelect.value = levelIndex;
  prepare();
  playing = true;
  levelSelect.disabled = true;
  overlay.hidden = true;
  field.focus({ preventScroll: true });
  previousTime = performance.now();
  requestAnimationFrame(frame);
});
levelSelect.addEventListener('change', () => {
  levelIndex = Number(levelSelect.value);
  prepare();
});
document.addEventListener('keydown', event => {
  const key = event.key.toLowerCase();
  if (!playing || !Object.hasOwn(directions, key) || event.ctrlKey || event.metaKey || event.altKey) return;
  event.preventDefault();
  keys.add(key);
});
document.addEventListener('keyup', event => keys.delete(event.key.toLowerCase()));
window.addEventListener('blur', () => { keys.clear(); pointers.clear(); });
for (const button of document.querySelectorAll('.directions button')) {
  button.addEventListener('pointerdown', event => {
    if (!playing || event.button !== 0) return;
    button.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, button.dataset.key);
  });
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    button.addEventListener(name, event => pointers.delete(event.pointerId));
  }
}
window.addEventListener('resize', draw);
prepare();
