function showInvitationCover() {
  const cover = document.getElementById('invitation-cover');
  if (location.hash || history.state?.invitationOpened || history.state?.soireeScrollSkipped || !cover.showModal) return;

  const opener = cover.querySelector('.letter-hit');
  const photo = cover.querySelector('.cover-photo');
  const title = document.getElementById('hero-title');
  function finish() {
    if (!cover.open) return;
    cover.close();
    document.documentElement.classList.remove('cover-active');
    if (!location.hash) {
      window.scrollTo({ top: 0, behavior: 'instant' });
      title.focus({ preventScroll: true });
    }
    try { history.replaceState({ ...history.state, invitationOpened: true }, ''); } catch { /* Optional on restricted browsers. */ }
    window.removeEventListener('hashchange', finish);
  }
  opener.addEventListener('click', () => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { finish(); return; }
    cover.classList.add('is-unsealed');
    window.setTimeout(finish, 450);
  }, { once: true });
  cover.addEventListener('cancel', event => { event.preventDefault(); finish(); });
  window.addEventListener('hashchange', finish);
  photo.addEventListener('error', () => cover.classList.add('cover-photo-failed'), { once: true });
  photo.src = photo.dataset.coverSrc;
  document.documentElement.classList.add('cover-active');
  cover.showModal();
}
showInvitationCover();

const menuToggle = document.querySelector('.hamburger');
const mobileLinks = document.getElementById('mobile-links');
function setMenu(open) {
  mobileLinks.hidden = !open;
  menuToggle.setAttribute('aria-expanded', String(open));
  menuToggle.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
}
menuToggle.addEventListener('click', () => setMenu(mobileLinks.hidden));
mobileLinks.querySelectorAll('a').forEach(link => link.addEventListener('click', () => setMenu(false)));
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !mobileLinks.hidden) { setMenu(false); menuToggle.focus(); }
});
window.matchMedia('(min-width:801px)').addEventListener('change', event => { if (event.matches) setMenu(false); });

const board = document.getElementById('board');
const boardImage = board.querySelector('img');
const boardViewport = board.querySelector('.board-content');
const boardZoom = board.querySelector('.board-zoom');
function zoomBoard(zoomed, focalX = 0.5, focalY = 0.5) {
  boardViewport.classList.toggle('is-zoomed', zoomed);
  boardZoom.setAttribute('aria-pressed', String(zoomed));
  boardZoom.textContent = zoomed ? 'Целиком' : 'Приблизить';
  if (zoomed) {
    boardViewport.scrollLeft = boardImage.offsetWidth * focalX - boardViewport.clientWidth / 2;
    boardViewport.scrollTop = boardImage.offsetHeight * focalY - boardViewport.clientHeight / 2;
  } else {
    boardViewport.scrollTo(0, 0);
  }
}
boardZoom.addEventListener('click', () => zoomBoard(!boardViewport.classList.contains('is-zoomed')));
boardImage.addEventListener('click', event => {
  const bounds = boardImage.getBoundingClientRect();
  zoomBoard(!boardViewport.classList.contains('is-zoomed'),
    (event.clientX - bounds.left) / bounds.width, (event.clientY - bounds.top) / bounds.height);
});
board.addEventListener('close', () => zoomBoard(false));
function openDialog(dialog) {
  dialog.showModal();
  document.body.classList.add('modal-open');
}
document.querySelectorAll('.open-board').forEach(button => button.addEventListener('click', () => {
  if (!boardImage.getAttribute('src')) boardImage.src = boardImage.dataset.src;
  openDialog(board);
}));
{
  const dialog = board;
  dialog.querySelector('.close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const bounds = dialog.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
  });
  dialog.addEventListener('close', () => document.body.classList.remove('modal-open'));
}

const form = document.getElementById('rsvp-form');
const visitQuestions = [document.getElementById('transfer-question'), document.getElementById('days-question')];
const submitButton = form.querySelector('button[type="submit"]');
function updateVisitQuestions() {
  const declined = form.elements.namedItem('entry.759437463').value === 'Не приду';
  for (const question of visitQuestions) {
    question.hidden = declined;
    question.disabled = declined;
  }
}
form.addEventListener('change', updateVisitQuestions);
window.addEventListener('pageshow', () => {
  submitButton.disabled = false;
  updateVisitQuestions();
});
form.addEventListener('submit', event => {
  if (submitButton.disabled) { event.preventDefault(); return; }
  const guestName = document.getElementById('guest-name');
  guestName.value = guestName.value.trim();
  submitButton.disabled = true;
});
updateVisitQuestions();
