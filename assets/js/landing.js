// Local static previews require the filename, while production serves /keyboards.
if (['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)) {
	document.querySelectorAll('a[href="keyboards"]').forEach(link => {
		link.href = 'keyboards.html';
	});
}

const landing = document.querySelector('.landing');
const board = landing.closest('.board-scene');
const pointerGrid = board.querySelector('.landing-pointer-grid');
const cellSize = parseFloat(getComputedStyle(board).getPropertyValue('--grid-cell'));
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const radius = 4.5;
const fadeDuration = 787.5;
const cells = new Map();
const heldCells = new Set();
let lastPosition;
let pointerPosition;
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

function moveTrail(interpolate) {
	if (!pointerPosition || reducedMotion.matches) return;

	const bounds = board.getBoundingClientRect();
	const x = (pointerPosition.x - bounds.left) / cellSize;
	const y = (pointerPosition.y - bounds.top) / cellSize;
	const previous = (interpolate && lastPosition) || { x, y };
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
}

board.addEventListener('pointermove', (event) => {
	if (event.pointerType !== 'mouse' || reducedMotion.matches) return;
	pointerPosition = { x: event.clientX, y: event.clientY };
	moveTrail(true);
});

function clearPointer() {
	pointerPosition = undefined;
	lastPosition = undefined;
	if (!heldCells.size) return;

	releaseHeldCells(performance.now());
	if (frame === undefined) frame = requestAnimationFrame(draw);
}

board.addEventListener('pointerleave', clearPointer);
reducedMotion.addEventListener('change', clearPointer);
window.addEventListener('scroll', () => moveTrail(false), { passive: true });

const projects = board.querySelector('.projects-board');
const projectList = projects?.querySelector('#main');
const heading = projects?.querySelector('.projects-heading');
const lowerArtwork = landing.querySelectorAll('.landing-board-lower');
const footerArtwork = projects?.querySelectorAll('.footer-circuits');
const sideTraces = board.querySelector('.side-traces');
const sideRoutes = sideTraces?.querySelector('.side-trace-routes');
const sidePulses = sideTraces?.querySelector('.side-trace-pulses');
const sideComponents = sideTraces?.querySelector('.side-trace-components');

// Starts use the lower landing circuit's local coordinates. The footer contacts
// use coordinates in the rotated artwork, measured in from each page edge.
const sideLayouts = [
	{
		starts: [14, 202, 262],
		contacts: [[84, 74.72], [154, 156.605], [224, 124.01]],
		contactDirections: [-1, -1, 1],
		current: [[108, 405], [173, 405], [202, 434]],
		currentLane: 1,
	},
	{
		starts: [1460, 1375, 1327],
		contacts: [[45, 98.8], [110, 113.34], [185, 237.18]],
		contactDirections: [-1, -1, -1],
		current: [[1430, 406], [1430, 422], [1425, 427], [1361, 427], [1327, 461]],
		currentLane: 2,
	},
];

// Shift between vertical runs using equal horizontal and vertical offsets.
function chamferedShift(fromX, toX, startY, endY, lane) {
	const distance = Math.abs(toX - fromX);
	const direction = Math.sign(toX - fromX);
	const step = (endY - startY) / 5;
	const chamfer = Math.min(distance / 2, step);
	const bendY = startY + (direction > 0 ? 2 - lane : lane) * step;
	return `V${bendY} L${fromX + direction * chamfer} ${bendY + chamfer} H${toX - direction * chamfer} L${toX} ${bendY + 2 * chamfer} V${endY}`;
}

function drawSideTraces() {
	const bounds = board.getBoundingClientRect();
	const projectBounds = projectList.getBoundingClientRect();
	const hero = landing.getBoundingClientRect();
	const footer = footerArtwork[0].getBoundingClientRect();
	const gutter = projectBounds.left - bounds.left;
	const heroEnd = hero.bottom - bounds.top;
	const entryEnd = heroEnd + heading.getBoundingClientRect().height * 0.43;
	const footerTop = footer.top - bounds.top;
	const footerReachesUnderCards = sideLayouts.some(({ contacts }) =>
		contacts.some(([x]) => x * footer.width / 1260 + 12 > gutter)
	);
	const footerBendStart = footerReachesUnderCards
		? Math.max(footerTop - 64, projectBounds.bottom - bounds.top + 6)
		: footerTop - 64;
	const footerBendEnd = footerTop + footer.height * 0.13;
	const railSpacing = Math.min(64, gutter * 0.35);
	const routes = [];
	const pulses = [];
	const components = [];

	for (const [side, layout] of sideLayouts.entries()) {
		const fromEdge = (x) => side === 0 ? x : bounds.width - x;
		const lowerCircuit = lowerArtwork[side].getBoundingClientRect();
		const heroX = (x) => lowerCircuit.left - bounds.left + x * 0.804 * lowerCircuit.width / 1260;
		for (const [lane, start] of layout.starts.entries()) {
			const rail = gutter / 2 + (lane - 1) * railSpacing;
			const railX = fromEdge(rail);
			const [contactX, contactY] = layout.contacts[lane];
			const footX = fromEdge(contactX * footer.width / 1260);
			const footY = footerTop + contactY * footer.height / 380;
			const startX = heroX(start);
			const laneFromLeft = side === 0 ? lane : layout.starts.length - 1 - lane;
			const corners = [chamferedShift(startX, railX, heroEnd + 17, entryEnd, laneFromLeft)];

			let section = side;
			for (let y = projectBounds.top - bounds.top + 135 + side * 77; y + 132 < footerBendStart; y += 375, section++) {
				const shifted = fromEdge(rail + (lane === 1 ? 1 : -1) * Math.min(6, railSpacing * 0.22));
				const jog = Math.abs(shifted - railX);
				const bend = y + lane * 8;
				corners.push(`V${bend} L${shifted} ${bend + jog} V${bend + 48} L${railX} ${bend + 48 + jog}`);

				if (lane === section % layout.starts.length) {
					const resistorWidth = Math.min(13, railSpacing * 0.72);
					components.push(`<rect x="${railX - resistorWidth / 2}" y="${bend + 72}" width="${resistorWidth}" height="23" rx="2" />`);
				}

				const branchLane = section % 2 === 0 ? 0 : 2;
				if (lane === branchLane) {
					const clearance = lane === 0 ? rail : gutter - rail;
					const offset = Math.min(27, clearance * 0.7);
					const padX = fromEdge(rail + offset * (lane === 0 ? -1 : 1));
					const padRadius = Math.min(4, clearance * 0.22);
					const branchY = bend + 97;
					const branchChamfer = Math.min(11, offset / 2);
					const padY = branchY + branchChamfer;
					const branchX = railX + Math.sign(padX - railX) * branchChamfer;
					routes.push(`<path class="side-trace-branch" d="M${railX} ${branchY} L${branchX} ${padY} H${padX}" />`);
					components.push(`<circle cx="${padX}" cy="${padY}" r="${padRadius}" />`);
				}
			}

			const contactChamfer = Math.min(12, footer.height / 20);
			const approachX = footX - layout.contactDirections[lane] * contactChamfer;
			corners.push(chamferedShift(railX, approachX, footerBendStart, footerBendEnd, laneFromLeft));
			corners.push(`V${footY - contactChamfer} L${footX} ${footY}`);
			const path = corners.join(' ');
			routes.push(`<path d="M${startX} ${heroEnd - 1} ${path}" />`);
			if (lane === layout.currentLane) {
				const upstream = layout.current.map(([x, y]) => {
					const artworkY = (326 + 0.804 * y) * lowerCircuit.height / 713;
					return `${heroX(x)} ${lowerCircuit.top - bounds.top + artworkY}`;
				});
				pulses.push(`M${upstream.join(' L')} L${startX} ${heroEnd} ${path}`);
			}
		}
	}

	sideTraces.setAttribute('viewBox', `0 0 ${bounds.width} ${bounds.height}`);
	sideRoutes.innerHTML = routes.join('');
	sideComponents.innerHTML = components.join('');
	for (const [index, path] of pulses.entries()) {
		const pulse = sidePulses.children[index] ?? sidePulses.appendChild(document.createElementNS(sideTraces.namespaceURI, 'path'));
		pulse.setAttribute('d', path);
	}
}

if (projects) {
	const circuitLayout = new ResizeObserver(drawSideTraces);
	circuitLayout.observe(landing);
	circuitLayout.observe(projects);
	circuitLayout.observe(heading);
	circuitLayout.observe(projectList);
}
