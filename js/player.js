// Plays one recording on the device. Shows our own measured length, because some browsers
// leave the length out of the file and their built-in player then shows a wrong one.
import { h, icon, clock } from './ui.js';
import { stillWave } from './wave.js';

let playing = null;   // only one at a time

export function player(rec, { mark = null, markText = null } = {}) {
  const video = rec.type?.startsWith('video/'), url = URL.createObjectURL(rec.blob);
  const media = h(video ? 'video' : 'audio', { src: url, preload: 'metadata', playsinline: true, class: video ? 'film' : null });
  let total = rec.seconds || 0, raf; if (mark >= total) mark = markText = null;
  const canvas = h('canvas', { class: 'wave', 'aria-hidden': 'true' });
  const range = h('input', { type: 'range', min: 0, max: total || 1, step: .1, value: 0, 'aria-label': 'Position in the recording' });
  const face = icon('play', 26), button = h('button', { type: 'button', class: 'play', 'aria-label': 'Play the recording' }, face);
  const now = h('span', {}, '0:00'), end = h('span', {}, clock(total));
  const at = () => Math.min(total, Number.isFinite(media.currentTime) ? media.currentTime : 0);
  const draw = () => stillWave(canvas, { levels: rec.levels, seconds: total, at: media.paused && at() === 0 ? 0 : at(), mark });
  const show = () => { now.textContent = clock(at()); range.value = at(); range.setAttribute('aria-valuetext', `${clock(at())} of ${clock(total)}`); draw(); };
  const look = on => { button.replaceChildren(icon(on ? 'pause' : 'play', 26)); button.setAttribute('aria-label', on ? 'Pause' : 'Play the recording'); };
  const loop = () => { show(); if (!media.paused) raf = requestAnimationFrame(loop); };
  const el = h('div', { class: `player${video ? ' has-film' : ''}` }, video && media, h('div', { class: 'player-row' }, button, h('div', { class: 'track' }, canvas, range)),
    h('div', { class: 'player-times' }, now, markText && h('span', { class: 'mark-note' }, markText), end));
  const problem = h('p', { class: 'note bad', hidden: true }, 'This browser cannot play this file. Recordings in M4A, MP3 or WebM work.');
  el.append(problem);

  // Older Chrome gives recordings no length and will not jump to a point until it has seen the end once.
  let settling = false;
  media.addEventListener('loadedmetadata', () => { if (media.duration === Infinity) { settling = true; media.currentTime = 1e101; } });
  media.addEventListener('timeupdate', () => { if (settling) { settling = false; media.currentTime = 0; } });
  media.addEventListener('error', () => { if (media.src) problem.hidden = false; });
  media.addEventListener('play', () => { if (playing && playing !== media) playing.pause(); playing = media; look(true); cancelAnimationFrame(raf); loop(); });
  media.addEventListener('pause', () => { look(false); show(); });
  media.addEventListener('ended', () => { media.currentTime = 0; look(false); show(); });
  button.addEventListener('click', () => { if (media.paused) media.play().catch(() => { problem.hidden = false; }); else media.pause(); });
  range.addEventListener('input', () => { media.currentTime = +range.value; now.textContent = clock(+range.value); draw(); });

  const ro = new ResizeObserver(() => { if (!settling) draw(); }); ro.observe(canvas);
  const scheme = matchMedia('(prefers-color-scheme: dark)'); scheme.addEventListener('change', draw);
  el.stop = () => { cancelAnimationFrame(raf); media.pause(); ro.disconnect(); scheme.removeEventListener('change', draw); media.removeAttribute('src'); media.load(); URL.revokeObjectURL(url); };
  return el;
}
