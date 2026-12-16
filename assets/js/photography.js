'use strict';

const heroPhotos = [
	'amber-installation.jpg',
	'americana-crowd.jpg',
	'americana-fountain.jpg',
	'americana.jpg',
	'atlanta-airfield.jpg',
	'atlanta-tower.jpg',
	'car-interior.jpg',
	'classic-car.jpg',
	'cruise-night.jpg',
	'dodgers-batter.jpg',
	'dodgers-pitcher.jpg',
	'hood-ornament.jpg',
	'japan-car.jpg',
	'japan-night.jpg',
	'japan-portrait.jpg',
	'japan-street.jpg',
	'museum-car.jpg',
	'museum.jpg',
	'neon-sign.jpg',
	'newport-clouds.jpg',
	'newport-evening.jpg',
	'newport-pier.jpg',
	'newport-sunset.jpg',
	'piano.jpg',
	'showcase-car.jpg',
	'showcase-interior.jpg',
	'station.jpg',
	'water.jpg',
];

const tilesPerStrip = 4;
const strips = document.querySelectorAll('.photo-strip');
const tileCount = strips.length * tilesPerStrip;
const selections = heroPhotos.slice();

// Shuffle the visible portion so each selected photo is unique within the backdrop.
for (let index = 0; index < tileCount; index++) {
	const pick = index + Math.floor(Math.random() * (selections.length - index));
	[selections[index], selections[pick]] = [selections[pick], selections[index]];
}

strips.forEach((strip, index) => {
	const tileSet = document.createElement('div');
	tileSet.className = 'photo-strip-set';

	const start = index * tilesPerStrip;
	for (const filename of selections.slice(start, start + tilesPerStrip)) {
		const photo = document.createElement('img');
		photo.src = 'images/photo_portfolio/landing/' + filename;
		photo.alt = '';
		photo.decoding = 'async';
		tileSet.append(photo);
	}

	// The second copy takes over at the loop boundary.
	strip.append(tileSet, tileSet.cloneNode(true));
});

const navLinks = [...document.querySelectorAll('.photo-nav a')];
const sections = navLinks.map(link => document.querySelector(link.hash));

function updateNavigation() {
	const midpoint = window.innerHeight / 2;
	const index = sections.findIndex(section => section.getBoundingClientRect().bottom > midpoint);
	const active = navLinks[index];
	if (!active || active.hasAttribute('aria-current')) return;
	navLinks.forEach(link => link.removeAttribute('aria-current'));
	active.setAttribute('aria-current', 'location');
}

window.addEventListener('scroll', updateNavigation, { passive: true });
window.addEventListener('resize', updateNavigation);
updateNavigation();

const galleryReveal = new IntersectionObserver((entries, observer) => {
	for (const entry of entries) {
		if (!entry.isIntersecting) continue;
		entry.target.classList.remove('awaiting-reveal');
		observer.unobserve(entry.target);
	}
}, { threshold: 0.12 });

document.querySelectorAll('.photo-gallery-card').forEach(card => {
	card.classList.add('awaiting-reveal');
	galleryReveal.observe(card);
});
