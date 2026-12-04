function showInvitationCover() {
  const cover = document.getElementById('invitation-cover');
  if (location.hash || history.state?.soireeScrollSkipped || !cover.show) return;

  const root = document.documentElement;
  const viewport = document.querySelector('.sheet-viewport');
  const surface = viewport.querySelector('.site-surface');
  const masthead = document.querySelector('.masthead');
  const hero = surface.querySelector('.hero');
  const opener = cover.querySelector('.letter-hit');
  const cue = cover.querySelector('.pull-cue');
  const photo = cover.querySelector('.cover-photo');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const listeners = new AbortController();
  const options = { signal: listeners.signal };
  let armed = false;
  let released = false;
  let needsMeasure = true;
  let frame = 0;
  let startTime = 0;
  let distance = 0;
  let sleeveDrop = 0;
  let envelope, width, height, mastHeight, maxPaperDepth;

  function saveState(values) {
    try { history.replaceState({ ...history.state, ...values }, ''); }
    catch { /* The offline invitation also works without history storage. */ }
  }
  function directEntry() {
    const offset = distance ? Math.max(0, scrollY - distance) : 0;
    listeners.abort();
    cancelAnimationFrame(frame);
    surface.inert = false;
    cover.close();
    root.classList.remove('cover-active', 'pull-started', 'pulling');
    if (!location.hash) {
      window.scrollTo({ top: offset, behavior: 'instant' });
      document.getElementById('hero-title').focus({ preventScroll: true });
    } else {
      document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: 'instant' });
    }
    saveState({ soireeScrollSkipped: true });
  }

  const clamp = value => Math.max(0, Math.min(1, value));
  const mix = (a, b, t) => a + (b - a) * t;
  function ease(value, from, to) {
    const t = clamp((value - from) / (to - from));
    return t * t * (3 - 2 * t);
  }

  function measure() {
    const previousWidth = width;
    const oldDistance = distance;
    const oldProgress = oldDistance ? clamp(scrollY / oldDistance) : 0;
    width = root.clientWidth;
    height = cover.clientHeight;
    const bounds = opener.getBoundingClientRect();
    envelope = { left: bounds.left, top: bounds.top - sleeveDrop, width: bounds.width, height: bounds.height };
    mastHeight = masthead.offsetHeight;
    // Keep enough printed material for the first card and the following section.
    maxPaperDepth = Math.max(height, mastHeight + hero.offsetHeight) + Math.min(height / 2, 384);
    if (!distance || previousWidth !== width) {
      distance = Math.round(Math.max(520, Math.min(height * 1.15, 1100)));
      root.style.setProperty('--pull-distance', distance + 'px');
      if (oldDistance && !released && oldProgress > 0 && oldProgress < 1) {
        window.scrollTo({ top: oldProgress * distance, behavior: 'instant' });
      }
    }
    needsMeasure = false;
  }

  function render(now) {
    frame = 0;
    if (!armed) return;
    if (released && scrollY >= distance - 0.5) return;
    if (released) {
      released = false;
      cover.hidden = false;
      surface.inert = true;
      root.classList.add('pulling');
      needsMeasure = true;
    }
    if (needsMeasure) measure();
    const progress = clamp(scrollY / distance);
    if (scrollY >= distance - 0.5) {
      released = true;
      cover.hidden = true;
      root.classList.remove('pulling');
      surface.inert = false;
      document.getElementById('hero-title').focus({ preventScroll: true });
      return;
    }

    // The top opens first. The two lower corners track the physical sleeve
    // until its opening has passed below the viewport.
    const peek = ease(now - startTime, 90, 570);
    const fan = ease(progress, 0, .5);
    const rise = ease(progress, 0, .57);
    const withdraw = ease(progress, .56, .84);
    const flatten = ease(progress, .84, 1);
    const neck = envelope.width * .93;
    const center = envelope.left + envelope.width / 2;
    const mouth = envelope.top + envelope.height * .075;
    const pocketDepth = envelope.height * .57;
    sleeveDrop = (height - mouth + 6) * withdraw;
    cover.style.setProperty('--sleeve-drop', sleeveDrop + 'px');

    const topWidth = mix(neck, width, fan);
    const topCenter = mix(center, width / 2, fan);
    const bottomWidth = mix(neck, width, flatten);
    const bottomCenter = mix(center, width / 2, flatten);
    const edgeY = mix(mouth + sleeveDrop, height, flatten);
    const tipY = edgeY + pocketDepth * (1 - flatten);
    const peekTop = mix(mouth + pocketDepth - .1, envelope.top - envelope.height * .37, peek);
    const topY = Math.min(tipY - .1, mix(peekTop, 0, rise));

    // While the first sliver is still inside the V, show only the portion
    // that actually clears the front of the envelope.
    const insideV = clamp((topY - edgeY) / Math.max(.1, tipY - edgeY));
    const visibleTop = mix(topWidth, bottomWidth * .02, insideV);
    const visibleBase = bottomWidth * (1 - .98 * insideV);
    const shoulderY = Math.max(topY, edgeY);
    const point = (x, y) => x.toFixed(2) + 'px ' + y.toFixed(2) + 'px';
    const outline = [
      point(topCenter - visibleTop / 2, topY), point(topCenter + visibleTop / 2, topY),
      point(bottomCenter + visibleBase / 2, shoulderY), point(bottomCenter + bottomWidth * .01, tipY),
      point(bottomCenter - bottomWidth * .01, tipY), point(bottomCenter - visibleBase / 2, shoulderY)
    ];

    // Project the live page all the way to the deepest visible point of the V.
    // The envelope outline crops the sides; the source ends below the tip.
    const depth = Math.max(1, tipY - topY);
    const span = Math.min(depth * width / bottomWidth, maxPaperDepth);
    const printBase = Math.min(topWidth, Math.max(bottomWidth, depth * width / span));
    const topLeft = topCenter - topWidth / 2;
    const bottomLeft = bottomCenter - printBase / 2;
    const ratio = topWidth / printBase;
    const map = [
      topWidth / width, 0, 0, 0,
      (ratio * bottomLeft - topLeft) / span, (ratio * (topY + depth) - topY) / span, 0, (ratio - 1) / span,
      0, 0, 1, 0, topLeft, topY, 0, 1
    ];
    viewport.style.setProperty('--paper-outline', outline.join(','));
    viewport.style.setProperty('--paper-depth', Math.ceil(span) + 2 + 'px');
    viewport.style.setProperty('--paper-projection', 'matrix3d(' + map.join(',') + ')');
    viewport.style.setProperty('--mast-offset', -mastHeight * (1 - ease(progress, .69, .98)) + 'px');
    if (peek < 1) requestFrame();
  }
  function requestFrame() {
    if (!frame) frame = requestAnimationFrame(render);
  }

  function unseal(restoring) {
    if (armed) return;
    if (reducedMotion.matches) { directEntry(); return; }
    armed = true;
    startTime = restoring ? -1000 : performance.now();
    root.classList.remove('cover-active');
    root.classList.add('pull-started', 'pulling');
    cover.classList.add('is-unsealed');
    opener.disabled = true;
    cue.hidden = false;
    if (!restoring) cue.focus({ preventScroll: true });
    saveState({ soireePullStarted: true });
    render(performance.now());
  }

  opener.addEventListener('click', () => unseal(false), options);
  cover.querySelector('.cover-print').addEventListener('keydown', event => {
    if (event.target === event.currentTarget && event.key === 'Enter') unseal(false);
  }, options);
  cue.addEventListener('click', () => {
    window.scrollBy({ top: distance * .35, behavior: 'smooth' });
  }, options);
  window.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !released) directEntry();
  }, options);
  window.addEventListener('scroll', requestFrame, { ...options, passive: true });
  window.addEventListener('resize', () => { needsMeasure = true; requestFrame(); }, options);
  window.addEventListener('hashchange', () => { if (!released) directEntry(); }, options);
  reducedMotion.addEventListener('change', () => { if (armed && reducedMotion.matches) directEntry(); }, options);
  photo.addEventListener('error', () => cover.classList.add('cover-photo-failed'), { once: true });
  photo.src = photo.dataset.coverSrc;
  surface.inert = true;
  cover.show();
  if (history.state?.soireePullStarted) unseal(true);
  else root.classList.add('cover-active');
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

const musicButton = document.querySelector('.music');
const soundtrack = document.getElementById('soundtrack');
const musicStatus = document.getElementById('music-status');
function showPlayback(playing) {
  musicButton.setAttribute('aria-pressed', String(playing));
  musicButton.querySelector('span').textContent = playing ? 'Выключить' : 'Музыка';
}
function stopMusic() {
  soundtrack.pause();
  if (soundtrack.readyState > 0) soundtrack.currentTime = 0;
  showPlayback(false);
}
musicButton.addEventListener('click', async () => {
  musicStatus.hidden = true;
  if (!soundtrack.paused) {
    stopMusic();
    return;
  }
  setMenu(false);
  try {
    await soundtrack.play();
  } catch (error) {
    if (error.name === 'AbortError') return;
    showPlayback(false);
    musicStatus.hidden = false;
  }
});
soundtrack.addEventListener('playing', () => showPlayback(true));
soundtrack.addEventListener('pause', () => showPlayback(false));
soundtrack.addEventListener('ended', stopMusic);
window.addEventListener('pagehide', stopMusic);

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
document.querySelectorAll('#board, #answer, #personal-note').forEach(dialog => {
  dialog.querySelector('.close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const bounds = dialog.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
  });
  dialog.addEventListener('close', () => document.body.classList.remove('modal-open'));
});

function setUpPersonalNote() {
  const note = document.getElementById('personal-note');
  const trigger = document.getElementById('dress-title');
  const page = document.querySelector('.site-surface');
  const seenKey = 'soiree.personal-note.seen';
  if (!note.showModal || !('IntersectionObserver' in window)) return;
  try { if (sessionStorage.getItem(seenKey)) return; } catch { /* In-memory dismissal still works. */ }

  let timer;
  const observer = new IntersectionObserver(([entry]) => {
    clearTimeout(timer);
    if (entry.isIntersecting) timer = setTimeout(showIfReading, 320);
  }, { rootMargin: '0px 0px -12% 0px' });
  function showIfReading() {
    const title = trigger.getBoundingClientRect();
    if (document.hidden || page.inert || document.body.classList.contains('modal-open') ||
        title.bottom <= 0 || title.top >= window.innerHeight * .88) return;
    observer.disconnect();
    const picture = note.querySelector('picture');
    picture.querySelectorAll('source').forEach(source => { source.srcset = source.dataset.srcset; });
    const image = picture.querySelector('img');
    image.src = image.dataset.src;
    openDialog(note);
    try { sessionStorage.setItem(seenKey, '1'); } catch { /* The observer is already disconnected. */ }
    note.addEventListener('close', () => {
      picture.remove();
      trigger.focus({ preventScroll: true });
    }, { once: true });
  }
  observer.observe(trigger);
}
setUpPersonalNote();

const form = document.getElementById('rsvp-form');
const answerDialog = document.getElementById('answer');
const responseText = document.getElementById('response-text');
const copyButton = document.querySelector('.copy-answer');
const shareButton = document.querySelector('.share-answer');
const statusText = document.querySelector('.feedback');
const canShare = typeof navigator.share === 'function';
shareButton.hidden = !canShare;
if (!canShare) { copyButton.classList.replace('outline', 'primary'); }
const visitQuestions = [document.getElementById('transfer-question'), document.getElementById('days-question')];
function updateVisitQuestions() {
  const declined = form.elements.attendance.value === 'no';
  for (const question of visitQuestions) {
    question.hidden = declined;
    question.disabled = declined;
  }
}
form.addEventListener('change', updateVisitQuestions);
window.addEventListener('pageshow', updateVisitQuestions);
updateVisitQuestions();
form.addEventListener('submit', event => {
  event.preventDefault();
  const data = new FormData(form);
  const attending = data.get('attendance') === 'yes';
  const lines = ['Анкета для гостя', 'Имя и фамилия: ' + data.get('guestName').trim(), 'Присутствие: ' + (attending ? 'Приду' : 'Не приду')];
  if (attending) {
    lines.push('Нужен ли трансфер? ' + data.get('transfer'), 'Какие дни: ' + data.get('days'));
  }
  responseText.value = lines.join('\n');
  statusText.textContent = '';
  openDialog(answerDialog);
});
copyButton.addEventListener('click', async () => {
  if (!responseText.value.trim()) { responseText.focus(); return; }
  let copied = false;
  try { await navigator.clipboard.writeText(responseText.value); copied = true; }
  catch {
    responseText.focus(); responseText.select();
    try { copied = document.execCommand('copy'); } catch { /* Keep selection for manual copy. */ }
  }
  statusText.textContent = copied ? 'Скопировано. Вставь ответ в чат с приглашением.' : 'Выдели текст, скопируй его и отправь в чат с приглашением.';
});
shareButton.addEventListener('click', async () => {
  if (!responseText.value.trim()) { responseText.focus(); return; }
  try { await navigator.share({text:responseText.value}); }
  catch (error) { if (error.name !== 'AbortError') statusText.textContent = 'Скопируй ответ и отправь его в чат с приглашением.'; }
});
