const landing = document.querySelector('.landing');
const pointerGrid = landing.querySelector('.landing-pointer-grid');
const cellSize = parseFloat(getComputedStyle(landing).getPropertyValue('--grid-cell'));
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const radius = 4.5;
const fadeDuration = 787.5;
const cells = new Map();
const heldCells = new Set();
let lastPosition;
let frame;

function trailStrength(cell, now) {
	return cell.strength * Math.max(0, 1 - (now - cell.touched) / fadeDuration);
}

function draw(now) {
	let fading = false;
	for (const [key, cell] of cells) {
		const trail = trailStrength(cell, now);
		const strength = Math.max(trail, cell.heldStrength);
		if (strength === 0) {
			cell.element.remove();
			cells.delete(key);
			continue;
		}

		const glyph = strength > 0.62 ? '#' : strength > 0.28 ? '|' : '/';
		if (cell.element.textContent !== glyph) cell.element.textContent = glyph;
		cell.element.style.opacity = strength * 0.82;
		fading ||= trail > cell.heldStrength;
	}

	frame = fading ? requestAnimationFrame(draw) : undefined;
}

function releaseHeldCells(now) {
	for (const cell of heldCells) {
		cell.strength = Math.max(trailStrength(cell, now), cell.heldStrength);
		cell.touched = now;
		cell.heldStrength = 0;
	}
	heldCells.clear();
}

function reveal(x, y, now, hold = false) {
	for (let row = Math.floor(y - radius); row <= Math.floor(y + radius); row++) {
		for (let column = Math.floor(x - radius); column <= Math.floor(x + radius); column++) {
			const distance = Math.hypot(column + 0.5 - x, row + 0.5 - y);
			if (distance >= radius || column < 0 || row < 0) continue;

			const proximity = 1 - distance / radius;
			const strength = proximity * proximity * (3 - 2 * proximity);
			const key = `${column},${row}`;
			let cell = cells.get(key);
			if (!cell) {
				const element = document.createElement('span');
				element.style.transform = `translate(${column * cellSize}px, ${row * cellSize}px)`;
				pointerGrid.append(element);
				cell = { element, touched: now, strength: 0, heldStrength: 0 };
				cells.set(key, cell);
			}

			if (hold) {
				cell.heldStrength = strength;
				heldCells.add(cell);
			} else if (strength >= trailStrength(cell, now)) {
				cell.strength = strength;
				cell.touched = now;
			}
		}
	}
}

landing.addEventListener('pointermove', (event) => {
	if (event.pointerType !== 'mouse' || reducedMotion.matches) return;

	const bounds = landing.getBoundingClientRect();
	const x = (event.clientX - bounds.left) / cellSize;
	const y = (event.clientY - bounds.top) / cellSize;
	const previous = lastPosition ?? { x, y };
	const dx = x - previous.x;
	const dy = y - previous.y;
	const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy)));
	const now = performance.now();

	releaseHeldCells(now);
	for (let step = 1; step < steps; step++) {
		reveal(previous.x + dx * step / steps, previous.y + dy * step / steps, now);
	}
	reveal(x, y, now, true);

	lastPosition = { x, y };
	if (frame === undefined) frame = requestAnimationFrame(draw);
});

landing.addEventListener('pointerleave', () => {
	lastPosition = undefined;
	if (!heldCells.size) return;

	releaseHeldCells(performance.now());
	if (frame === undefined) frame = requestAnimationFrame(draw);
});
