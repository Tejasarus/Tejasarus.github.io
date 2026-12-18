'use strict';

const boards = [
  {name: 'Rainy75 v1', switches: 'Creampaca Frankenswitches', keycaps: 'Drop MT3 Jasmine', photos: ['03292', '03281'], top: 0},
  {name: 'Rainy75 v1', switches: 'Kailh Cocoa', keycaps: 'Drop MT3 Solarized Dark', photos: ['03285', '03289'], top: 1},
  {name: 'RK61', switches: 'Kailh Cocoa', keycaps: 'Drop + Matt3o MT3 /dev/tty', photos: ['03295', '03300'], top: 1}
];
const dialog = document.querySelector('dialog');
const content = document.querySelector('#content');
const title = document.querySelector('#panel-title');

function viewName(board, angle) {
  return angle === board.top ? 'Top-down view' : 'Angled view';
}

function photo(board, angle, className = '') {
  return `<img class="${className}" src="images/keyboards/DSC${board.photos[angle]}.jpg" alt="${board.name}, ${viewName(board, angle)}">`;
}

function specs(board) {
  return `<small>Switches: ${board.switches}</small>
    <small>Keycaps: ${board.keycaps}</small>`;
}

document.querySelector('.cards').innerHTML = boards.map((board, i) => `
  <button class="card" data-board="${i}">
    ${photo(board, 0)}
    <span class="caption"><strong>${board.name}</strong>
      ${specs(board)}
    </span>
  </button>`).join('');

document.querySelector('.cards').addEventListener('click', event => {
  const card = event.target.closest('[data-board]');
  if (!card) return;
  const board = boards[card.dataset.board];
  let angle = 0;
  title.textContent = board.name;
  content.innerHTML = `
    <div class="detail-actions">
      <button aria-label="Previous photo">&larr;</button>
      <div class="viewer" aria-live="polite"></div>
      <button aria-label="Next photo">&rarr;</button>
      <div class="photo-dots" aria-hidden="true">
        ${board.photos.map(() => '<span></span>').join('')}
      </div>
    </div>
    ${specs(board)}`;
  const dots = content.querySelectorAll('.photo-dots span');
  function showPhoto(step) {
    const count = board.photos.length;
    angle = (angle + step + count) % count;
    content.querySelector('.viewer').innerHTML = photo(board, angle, 'detail');
    dots.forEach((dot, index) => dot.classList.toggle('active', index === angle));
  }
  const [previous, next] = content.querySelectorAll('button');
  previous.onclick = () => showPhoto(-1);
  next.onclick = () => showPhoto(1);
  dialog.onkeydown = event => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    showPhoto(event.key === 'ArrowLeft' ? -1 : 1);
  };
  showPhoto(0);
  dialog.showModal();
  dialog.scrollTop = 0;
});
document.querySelector('#close').onclick = () => dialog.close();
dialog.onclick = event => {
  if (event.target === dialog) {
    const box = dialog.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dialog.close();
  }
};
function highlightSection() {
  for (const link of document.querySelectorAll('nav a')) {
    if (link.hash === (location.hash || '#home')) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  }
}
window.addEventListener('hashchange', highlightSection);
highlightSection();
