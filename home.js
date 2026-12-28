// The landing page only. Nothing is sent anywhere.
(() => {
const $ = (selector, from = document) => from.querySelector(selector);
const root = document.documentElement;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
if (!still) root.classList.add('live');

// Eyes follow the pointer, and shut for a moment when it reaches the phone.
const eyes = [...document.querySelectorAll('.eyes')];
const look = (x, y) => eyes.forEach(eye => {
  const box = eye.getBoundingClientRect();
  if (box.bottom < 0 || box.top > innerHeight) return;
  const dx = x - (box.left + box.width / 2), dy = y - (box.top + box.height / 2), far = Math.hypot(dx, dy) || 1, reach = Math.min(1, far / 260);
  $('.pupils', eye).style.transform = `translate(${dx / far * 36 * reach - 36}px, ${dy / far * 30 * reach}px)`;
});
if (!still) {
  addEventListener('pointermove', event => look(event.clientX, event.clientY), { passive: true });
  const peek = $('.peek'), shy = $('.eyes', peek);
  $('.phone', peek).addEventListener('pointerenter', () => { shy.classList.add('closed'); setTimeout(() => shy.classList.remove('closed'), 700); });
}

// Try two seconds glides down to the next section: quick at first, then easing out. Scrolling by hand takes over at once.
if (!still) $('a[href="#try"]').addEventListener('click', event => {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  const from = scrollY, began = performance.now(), hand = new AbortController();
  for (const name of ['wheel', 'touchstart', 'pointerdown', 'keydown']) addEventListener(name, () => hand.abort(), { passive: true, signal: hand.signal });
  const step = now => {
    if (hand.signal.aborted) return;
    const part = Math.min(1, Math.max(0, now - began) / 1100), to = $('#try').getBoundingClientRect().top + scrollY;
    scrollTo(0, from + (to - from) * (1 - (1 - part) ** 4));
    if (part < 1) return requestAnimationFrame(step);
    hand.abort();
    // The ordinary jump, now without any distance left: it sets the address and where the keyboard carries on from.
    location.hash = 'try';
  };
  requestAnimationFrame(step);
});

// A video is fetched only once someone is near it.
const near = (video, then) => new IntersectionObserver(([entry], watch) => { if (entry.isIntersecting) { watch.disconnect(); video.preload = 'auto'; video.load(); then?.(); } }, { rootMargin: '100%' }).observe(video);

// Choose two seconds: the video is made of two-second clips, so the strip rests on one whole clip, which repeats above it.
const CLIPS = 13;
const section = $('.try'), strip = $('.strip'), frames = $('.frames'), marker = $('.frame'), chosen = $('.chosen'), pause = $('.pause'), words = $('.hold-words');
let start = 18, locked = false, stopped = still, onScreen = false, settle = 0;
frames.innerHTML = Array.from({ length: CLIPS }, (_, clip) => `<i style="--clip:${clip}"></i>`).join('');
const place = () => start / 2 * frames.firstChild.offsetWidth;
const loop = () => { if (chosen.currentTime < start - 0.1 || chosen.currentTime >= start + 1.95) chosen.currentTime = start; };
const run = () => {
  if (locked || !onScreen || stopped || settle || chosen.readyState < 1) return;
  loop(); chosen.play().catch(() => {});
};
const mark = () => {
  if (locked) return;
  if (!chosen.paused) loop();
  marker.style.setProperty('--at', Math.max(0, Math.min(1, (chosen.currentTime - start) / 2)));
  if (!chosen.paused || settle) requestAnimationFrame(mark);
};
const choose = () => {
  if (locked) return;
  const at = 2 * Math.max(0, Math.min(CLIPS - 1, Math.round(strip.scrollLeft / frames.firstChild.offsetWidth)));
  if (at === start) return;
  start = at; chosen.pause();
  if (!chosen.seeking) chosen.currentTime = start;
  clearTimeout(settle); settle = setTimeout(() => { settle = 0; chosen.currentTime = start; mark(); run(); }, 160);
};
chosen.muted = true;
const label = () => pause.setAttribute('aria-label', stopped ? 'Play the two seconds' : 'Pause the two seconds');
label();
chosen.addEventListener('loadedmetadata', () => { chosen.currentTime = start; run(); });
chosen.addEventListener('play', mark);
chosen.addEventListener('ended', run);
near(chosen);
new IntersectionObserver(([entry]) => { onScreen = entry.isIntersecting; if (onScreen) run(); else chosen.pause(); }).observe(chosen);
pause.addEventListener('click', () => { stopped = !stopped; if (stopped) chosen.pause(); else run(); label(); });
strip.scrollLeft = place();
strip.addEventListener('scroll', choose, { passive: true });
// Turning a phone or changing the window keeps the same two seconds.
addEventListener('resize', () => { if (!locked) strip.scrollLeft = place(); });
strip.addEventListener('keydown', event => {
  const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
  if (!step || locked) return;
  event.preventDefault(); strip.scrollTo({ left: place() + step * frames.firstChild.offsetWidth, behavior: still ? 'auto' : 'smooth' });
});
// A mouse drags freely, then the strip slides to the nearest clip. Fingers and trackpads get the browser's own snapping.
let drag = null, resting = 0;
strip.addEventListener('pointerdown', event => { if (event.pointerType === 'mouse') { clearTimeout(resting); strip.style.scrollSnapType = 'none'; drag = event.clientX + strip.scrollLeft; strip.setPointerCapture(event.pointerId); } });
strip.addEventListener('pointermove', event => { if (drag !== null) strip.scrollLeft = drag - event.clientX; });
['pointerup', 'pointercancel'].forEach(type => strip.addEventListener(type, () => {
  if (drag === null) return;
  drag = null; strip.scrollTo({ left: place(), behavior: still ? 'auto' : 'smooth' });
  resting = setTimeout(() => { strip.style.scrollSnapType = ''; }, 600);
}));

// Hold to secure, 900 ms as in the app. Letting go early does nothing.
const button = $('.hold-button');
let timer = 0, hint = 0;
const secure = () => {
  if (locked) return;
  locked = true; clearTimeout(timer); clearTimeout(hint);
  section.classList.remove('holding'); section.classList.add('locked');
  strip.tabIndex = -1; $('.before').hidden = true; $('.after').hidden = false;
  words.textContent = 'Locked'; button.setAttribute('aria-label', 'Locked'); button.setAttribute('aria-disabled', 'true');
  clearTimeout(settle); settle = 0; chosen.pause(); chosen.hidden = pause.hidden = true;
  $('.film-note').textContent = 'Made in No Peeking. Watch out for the two seconds you locked.';
};
const press = () => { if (locked || section.classList.contains('holding')) return; clearTimeout(hint); words.textContent = 'Keep holding'; section.classList.add('holding'); timer = setTimeout(secure, 900); };
const release = () => {
  if (!section.classList.contains('holding')) return;
  clearTimeout(timer); section.classList.remove('holding');
  words.textContent = 'Press and hold to lock'; hint = setTimeout(() => { words.textContent = 'Hold to secure'; }, 2000);
};
button.addEventListener('pointerdown', event => { if (event.button === 0) press(); });
['pointerup', 'pointercancel', 'pointerleave'].forEach(type => button.addEventListener(type, release));
button.addEventListener('contextmenu', event => event.preventDefault());
button.addEventListener('keydown', event => { if (event.key === ' ' || event.key === 'Enter') { event.preventDefault(); if (!event.repeat) press(); } });
button.addEventListener('keyup', event => { if (event.key === ' ' || event.key === 'Enter') { event.preventDefault(); release(); } });
button.addEventListener('blur', release);
// VoiceOver and Switch Control send a click without a press.
button.addEventListener('click', event => { if (event.detail === 0) secure(); });

// The year: 23 across and 16 down, with the film in the last three spaces, as on Home in the app.
const DAYS = 365, ACROSS = 23, DOWN = 16;
const wait = $('.wait'), stage = $('.stage'), sky = $('.sky'), block = $('.block'), pen = sky.getContext('2d');
const count = $('.count b'), unit = $('.count span'), opens = $('.opens'), steps = [...document.querySelectorAll('.step')];
let seed = 7;
const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
const missed = new Set();
while (missed.size < 31) missed.add(8 + Math.floor(random() * 350));
const refill = [...missed].sort((a, b) => a - b);
const pieces = Array.from({ length: DAYS }, (_, day) => {
  const x = (day % ACROSS + 0.5) / ACROSS, y = (Math.floor(day / ACROSS) + 0.5) / ACROSS;
  const angle = Math.atan2(y - 0.42, x - 0.5) + (random() - 0.5) * 0.9, speed = 0.25 + random() * 0.6;
  return { x, y, dx: Math.cos(angle) * speed, dy: Math.sin(angle) * speed * 0.8 - 0.25, size: 1.1 + random() * 1.6, accent: random() < 0.6 };
});
const part = (value, from, to) => Math.max(0, Math.min(1, (value - from) / (to - from)));
let colours, size = {};
const measure = () => {
  const style = getComputedStyle(wait);
  colours = { ink: style.getPropertyValue('--ink'), red: '#d92b22', line: style.getPropertyValue('--line'), missed: '#85858e' };
  const a = sky.getBoundingClientRect(), b = block.getBoundingClientRect(), ratio = Math.min(2, devicePixelRatio || 1);
  size = { width: a.width, height: a.height, left: b.left - a.left, top: b.top - a.top, block: b.width };
  sky.width = a.width * ratio; sky.height = a.height * ratio; pen.setTransform(ratio, 0, 0, ratio, 0, 0);
};
const disc = (x, y, radius, fill) => { pen.beginPath(); pen.arc(x, y, radius, 0, 7); pen.fillStyle = fill; pen.fill(); };
const draw = () => {
  const box = wait.getBoundingClientRect(), view = innerHeight, length = box.height - view * 2;
  if (!still && (box.top > view || box.bottom < 0)) return;
  const at = still ? 0.5 : -box.top / length;
  const today = Math.floor(part(at, 0, 0.52) * (DAYS - 1)), done = at >= 0.52;
  const filled = Math.round(part(at, 0.57, 0.68) * refill.length), later = new Set(refill.slice(filled));
  const reddened = part(at, 0.72, 0.86), red = Math.floor(reddened * DAYS);
  const burst = still ? 0 : part(-box.top, length * 0.93, length + view * 0.55);
  let saved = 0;
  pen.clearRect(0, 0, size.width, size.height);
  const pitch = size.block / (ACROSS - 0.4), radius = pitch * 0.3;
  for (let day = 0; day < DAYS; day += 1) {
    const x = size.left + (day % ACROSS + 0.3) * pitch, y = size.top + (Math.floor(day / ACROSS) + 0.3) * pitch;
    const out = !later.has(day), past = done || day <= today;
    if (past && out) saved += 1;
    if (burst > 0) {
      const piece = pieces[day], go = (1 - Math.exp(-7 * burst)) / (1 - Math.exp(-7)), width = Math.min(size.block, 620);
      const px = x + piece.dx * go * width * 1.2, py = y + (piece.dy * go + 2.4 * burst * burst) * width;
      pen.globalAlpha = Math.max(0, Math.min(1, (1 - burst) * 3));
      disc(px, py, radius * (1 + (piece.size - 1) * go), piece.accent ? colours.red : colours.ink);
      pen.globalAlpha = 1;
    } else if (!past) disc(x, y, radius, colours.line);
    else if (!out) { pen.beginPath(); pen.arc(x, y, radius - 0.75, 0, 7); pen.lineWidth = 1.5; pen.strokeStyle = colours.missed; pen.stroke(); }
    else disc(x, y, radius, day < red || (!done && day === today) ? colours.red : colours.ink);
  }
  const barAlpha = 1 - part(burst, 0, 0.12);
  if (barAlpha) {
    const y = size.top + (DOWN - 1) * pitch, x = size.left + (DAYS % ACROSS) * pitch;
    pen.globalAlpha = barAlpha; pen.beginPath(); pen.roundRect(x, y, size.left + size.block - x, radius * 2, radius);
    pen.fillStyle = reddened === 1 ? colours.red : colours.line; pen.fill(); pen.globalAlpha = 1;
  }
  count.textContent = saved; unit.textContent = saved === 1 ? 'day saved' : 'days saved';
  const left = DAYS - 1 - today;
  opens.textContent = reddened > 0 ? 'Your film is ready.' : left > 0 && !done ? `Opens in ${left} ${left === 1 ? 'day' : 'days'}.` : 'Opens today.';
  $('.wait-words').style.opacity = 1 - part(burst, 0.02, 0.2); $('.count').style.opacity = opens.style.opacity = 1 - part(burst, 0, 0.15);
  const step = at < 0.54 ? 0 : at < 0.72 ? 1 : 2;
  steps.forEach((element, index) => element.classList.toggle('on', index === step));
};
let waiting = false;
const redraw = () => { if (!waiting) { waiting = true; requestAnimationFrame(() => { waiting = false; draw(); }); } };
const reset = () => { measure(); draw(); };
reset();
if (!still) addEventListener('scroll', redraw, { passive: true });
new ResizeObserver(reset).observe(stage);
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', reset);
new MutationObserver(reset).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
document.fonts?.ready.then(reset);

// Reminders: the top one fades out, the rest move up, and a new one fades in below. All are lines the app can send.
const list = $('.nudge ul'), lines = [['Today won’t film itself', 'Two seconds will do it.'], ['Your film is hungry', 'Feed it two seconds.'], ['We’re not looking', 'Nobody is, until the film opens.'], ['Big red button', 'You know you want to.'], ['Boring is allowed', 'Boring gets better with age.'], ['Behind you!', 'There may be a video there.'], ['Point. Film. Forget', 'We’ll keep it safe until the big day.'], ['Future you is nosy', 'Give them something to look at.'], ['Take one', 'There is no take two hundred.']];
let nextLine = 3, inView = false, held = false;
const advance = async () => {
  if (!inView || held || document.hidden) return;
  const first = list.firstElementChild, pitch = first.nextElementSibling.offsetTop - first.offsetTop, fresh = first.cloneNode(true);
  $('b', fresh).textContent = lines[nextLine][0]; $('b', fresh).nextSibling.textContent = lines[nextLine][1];
  nextLine = (nextLine + 1) % lines.length;
  // The new one takes no room until the old one has gone, so the page never changes height.
  Object.assign(fresh.style, { position: 'absolute', left: 0, right: 0, top: `${pitch * 3}px` });
  list.append(fresh);
  const timing = { duration: 700, easing: 'cubic-bezier(0.3, 0, 0.1, 1)', fill: 'both' };
  const moves = [...list.children].map(item => item.animate(item === first ? { opacity: [1, 0, 0], transform: ['none', `translateY(${-pitch}px)`] } : item === fresh ? { opacity: [0, 0, 1], transform: ['none', `translateY(${-pitch}px)`] } : { transform: ['none', `translateY(${-pitch}px)`] }, timing));
  await Promise.all(moves.map(move => move.finished));
  first.remove(); fresh.removeAttribute('style'); moves.forEach(move => move.cancel());
};
if (!still) {
  new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; }).observe(list);
  list.addEventListener('pointerenter', () => { held = true; }); list.addEventListener('pointerleave', () => { held = false; });
  setInterval(advance, 2600);
  // The last pair of eyes is open until someone gets there.
  const closing = $('.closing');
  closing.classList.add('open');
  new IntersectionObserver(([entry], watch) => { if (entry.isIntersecting) { watch.disconnect(); setTimeout(() => closing.classList.remove('open'), 700); } }, { threshold: 1 }).observe(closing);
}

// The film. The ending is part of it: the last second or so is the logo on white.
const screen = $('.screen'), film = $('.reel video'), credit = $('.credit'), progress = $('.bar i'), play = $('.play');
const FILM = 28, WHITE = 27.35;
film.muted = true;
near(film);
const follow = () => {
  const at = film.currentTime;
  progress.style.transform = `scaleX(${Math.min(1, at / FILM)})`;
  screen.classList.toggle('ended', at >= WHITE);
  credit.classList.toggle('on', locked && at >= start && at < start + 2);
  if (!film.paused) requestAnimationFrame(follow);
};
const state = () => { const playing = !film.paused && !film.ended; screen.classList.toggle('playing', playing); play.setAttribute('aria-label', playing ? 'Pause the film' : 'Play the film'); follow(); };
['play', 'pause', 'ended', 'seeked'].forEach(type => film.addEventListener(type, state));
// The controls hide while it plays, so a tap anywhere on the film pauses it and brings them back.
screen.addEventListener('click', () => { if (film.paused) film.play().catch(() => {}); else film.pause(); });
new IntersectionObserver(([entry]) => { if (!entry.isIntersecting) film.pause(); }).observe(screen);
})();
