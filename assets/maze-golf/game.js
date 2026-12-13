'use strict';

const canvas = document.querySelector('canvas');
const ctx = canvas.getContext('2d');
const board = canvas.parentElement;
const select = document.querySelector('select');
const shots = document.querySelector('#shots');
const result = document.querySelector('#result');
const next = document.querySelector('#start');
const hit = new Audio('assets/maze-golf/hit.wav');
hit.volume = 0.35;
const radius = 0.25;
let course, walls, left, topEdge, width, height, x, y, vx, vy, remaining, drag, frame;

courses.forEach((_, i) => select.add(new Option('Level ' + (i + 1), i)));
select.onchange = reset;
document.querySelector('#restart').onclick = reset;

function reset() {
  cancelAnimationFrame(frame);
  result.hidden = true;
  drag = null;
  course = courses[select.selectedIndex];
  remaining = course.shots;
  shots.value = remaining + ' shots left';
  [x, y] = course.ball;
  vx = vy = 0;

  // Fit the complete course, including the endpoints of rotated walls.
  let right = -Infinity, bottom = Infinity;
  left = Infinity;
  topEdge = -Infinity;
  walls = course.walls.map(([cx, cy, w, h, angle]) => {
    const c = Math.cos(angle), s = Math.sin(angle);
    const dx = (Math.abs(c*w) + Math.abs(s*h))/2 + 0.25;
    const dy = (Math.abs(s*w) + Math.abs(c*h))/2 + 0.25;
    left = Math.min(left, cx-dx);
    right = Math.max(right, cx+dx);
    bottom = Math.min(bottom, cy-dy);
    topEdge = Math.max(topEdge, cy+dy);
    return {cx, cy, w, h, c, s};
  });
  width = right-left;
  height = topEdge-bottom;
  board.style.aspectRatio = width + ' / ' + height;
  board.style.width = 'min(100%, max(' + (360*width/height) + 'px, ' + (65*width/height) + 'svh))';
  resize();
}

function resize() {
  canvas.width = Math.round(board.clientWidth * devicePixelRatio);
  canvas.height = Math.round(board.clientHeight * devicePixelRatio);
  draw();
}

function circle(cx, cy, r, color) {
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, 2*Math.PI);
  ctx.fillStyle = color;
  ctx.fill();
}

function draw() {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.scale(canvas.width/width, -canvas.height/height);
  ctx.translate(-left, -topEdge);
  ctx.fillStyle = '#fff';
  for (const {cx, cy, w, h, c, s} of walls) {
    ctx.save();
    ctx.transform(c, s, -s, c, cx, cy);
    ctx.fillRect(-w/2, -h/2, w, h);
    ctx.restore();
  }
  for (const [hx, hy] of course.holes) {
    circle(hx, hy, .48, '#ffe00044');
    circle(hx, hy, radius, '#ffe000');
  }
  if (drag) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x+drag.dx, y+drag.dy);
    ctx.lineWidth = .07;
    ctx.setLineDash([.13, .1]);
    ctx.strokeStyle = '#92e9de';
    ctx.stroke();
    ctx.restore();
    circle(x+drag.dx, y+drag.dy, .1, '#92e9de');
  }
  circle(x, y, radius, 'white');
  circle(x-.08, y+.05, .034, '#111');
  circle(x+.08, y+.05, .034, '#111');
  ctx.fillStyle = '#111';
  ctx.fillRect(x-.1, y-.09, .2, .02);
}

function finish(won) {
  const last = select.selectedIndex === courses.length-1;
  result.hidden = false;
  result.querySelector('strong').textContent = won ? (last ? 'Final hole complete!' : 'Hole complete!') : 'Out of shots';
  next.textContent = won ? (last ? 'Play again' : 'Next level') : 'Try again';
  next.onclick = () => {
    if (won) select.selectedIndex = last ? 0 : select.selectedIndex+1;
    reset();
  };
  next.focus({preventScroll: true});
}

const clamp = (v, limit) => Math.max(-limit, Math.min(limit, v));

// Resolve the ball against the nearest point in the wall's local coordinates.
function bounce({cx, cy, w, h, c, s}) {
  const u = (x-cx)*c + (y-cy)*s;
  const v = (y-cy)*c - (x-cx)*s;
  const du = u-clamp(u, w/2), dv = v-clamp(v, h/2);
  const distance = Math.hypot(du, dv);
  if (distance >= radius || !distance) return;
  const nx = (du*c-dv*s)/distance, ny = (du*s+dv*c)/distance;
  x += nx*(radius-distance);
  y += ny*(radius-distance);
  const speed = vx*nx + vy*ny;
  if (speed < 0) {
    vx -= 1.8*speed*nx;
    vy -= 1.8*speed*ny;
  }
}

function step(dt) {
  vx /= 1+dt;
  vy /= 1+dt;
  x += vx*dt;
  y += vy*dt;
  walls.forEach(bounce);
  if (course.holes.some(([hx, hy]) => Math.hypot(x-hx, y-hy) < 2*radius)) {
    finish(true);
    return false;
  }
  if (x < left || x > left+width || y > topEdge || y < topEdge-height) {
    [x, y] = course.ball;
    vx = vy = 0;
  }
  if (Math.hypot(vx, vy) < .15) {
    vx = vy = 0;
    if (!remaining) finish(false);
    return false;
  }
  return true;
}

function shoot() {
  remaining--;
  shots.value = remaining + (remaining === 1 ? ' shot left' : ' shots left');
  hit.currentTime = 0;
  hit.play().catch(() => {});
  let previous = performance.now();
  function animate(now) {
    let elapsed = Math.min(.05, (now-previous)/1000);
    previous = now;
    // Small substeps keep maximum-power shots from passing through thin walls.
    while (elapsed > 0) {
      const dt = Math.min(elapsed, 1/480);
      if (!step(dt)) {
        draw();
        return;
      }
      elapsed -= dt;
    }
    draw();
    frame = requestAnimationFrame(animate);
  }
  frame = requestAnimationFrame(animate);
}

canvas.onpointerdown = e => {
  if (drag || vx || vy || !result.hidden || e.button !== 0) return;
  canvas.setPointerCapture(e.pointerId);
  drag = {id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0};
};

function aim(e) {
  const limit = select.selectedIndex < 2 ? 7 : 9;
  const scale = width/canvas.getBoundingClientRect().width;
  drag.dx = clamp((drag.x-e.clientX)*scale, limit);
  drag.dy = clamp((e.clientY-drag.y)*scale, limit);
}
canvas.onpointermove = e => {
  if (drag?.id !== e.pointerId) return;
  aim(e);
  draw();
};
canvas.onlostpointercapture = e => {
  if (drag?.id !== e.pointerId) return;
  drag = null;
  draw();
};
canvas.onpointerup = e => {
  if (drag?.id !== e.pointerId) return;
  aim(e);
  const power = select.selectedIndex === 0 ? 3 : 5;
  if (Math.hypot(drag.dx, drag.dy) > .08) {
    vx = drag.dx*power;
    vy = drag.dy*power;
    shoot();
  }
  drag = null;
  draw();
};

reset();
new ResizeObserver(resize).observe(board);
