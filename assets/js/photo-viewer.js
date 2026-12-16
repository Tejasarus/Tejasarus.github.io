(() => {
	const photos = [...document.querySelectorAll('.photo-album-grid a')];
	if (!photos.length) return;

	if ('IntersectionObserver' in window && matchMedia('(prefers-reduced-motion: no-preference)').matches) {
		const reveal = new IntersectionObserver((entries, observer) => {
			for (const { target, isIntersecting } of entries) {
				if (!isIntersecting) continue;
				observer.unobserve(target);
				const image = target.querySelector('img');
				const showPhoto = () => target.classList.remove('awaiting-reveal');
				if (image.complete) {
					showPhoto();
				} else {
					image.addEventListener('load', showPhoto, { once: true });
					image.addEventListener('error', showPhoto, { once: true });
				}
			}
		});

		for (const photo of photos) {
			photo.classList.add('awaiting-reveal');
			reveal.observe(photo);
		}
	}

	if (!window.HTMLDialogElement) return;

	const viewer = document.createElement('dialog');
	viewer.className = 'photo-viewer';
	viewer.setAttribute('aria-label', 'Photo viewer');
	viewer.innerHTML = `
		<button type="button" aria-label="Close" autofocus>&times;</button>
		<button type="button" aria-label="Previous photo"></button>
		<img alt="">
		<button type="button" aria-label="Next photo"></button>
		<p aria-live="polite"></p>`;
	document.body.append(viewer);

	const [close, previous, next] = viewer.querySelectorAll('button');
	const image = viewer.querySelector('img');
	const caption = viewer.querySelector('p');
	let index = 0;

	function show(position) {
		index = (position + photos.length) % photos.length;
		const photo = photos[index];
		image.src = photo.href;
		image.alt = photo.getAttribute('aria-label').replace(/^Open /, '');
		caption.textContent = photo.dataset.settings.split(' · ').join('\n') || 'Camera settings unavailable';
	}

	photos.forEach((photo, position) => {
		photo.addEventListener('click', event => {
			if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
			event.preventDefault();
			show(position);
			viewer.showModal();
		});
	});

	close.onclick = () => viewer.close();
	previous.onclick = () => show(index - 1);
	next.onclick = () => show(index + 1);
	viewer.addEventListener('keydown', event => {
		if (event.key === 'ArrowLeft') show(index - 1);
		if (event.key === 'ArrowRight') show(index + 1);
	});
})();
