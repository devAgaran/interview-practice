// The sound picture. Every bar is a real loudness reading from the microphone.
import { TICK } from './recorder.js';

function fit(canvas) {
  const r = canvas.getBoundingClientRect(), d = Math.min(3, devicePixelRatio || 1), w = Math.round(r.width * d), hh = Math.round(r.height * d);
  if (canvas.width !== w || canvas.height !== hh) { canvas.width = w; canvas.height = hh; }
  const c = canvas.getContext('2d'); c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, r.width, r.height);
  return [c, r.width, r.height];
}
const colour = (el, name) => getComputedStyle(el).getPropertyValue(name).trim();
function bar(c, x, mid, height, w) { c.beginPath(); c.roundRect(x - w / 2, mid - height / 2, w, height, w / 2); c.fill(); }
// A quiet room still shows as a row of dots, as it does on a phone's own recorder.
const tall = (v, full, w) => Math.max(w, (v / 255) ** 1.7 * full);

/** While recording: new sound comes in at a fixed line and moves left. */
export function liveWave(canvas, take) {
  const PITCH = 4.5, W = 2.5; let raf, on = true;
  const ink = colour(canvas, '--wave'), faint = colour(canvas, '--wave-faint'), head = colour(canvas, '--live');
  const draw = () => {
    if (!on) return;
    const [c, w, hh] = fit(canvas), x0 = Math.round(w * .74), mid = hh / 2, exact = take.seconds * 1000 / TICK, n = take.levels.length;
    c.fillStyle = faint; for (let x = x0 + PITCH * 1.6; x < w + 4; x += PITCH) bar(c, x, mid, W, W);
    c.fillStyle = ink;
    for (let i = n - 1; i >= 0; i--) { const x = x0 - (exact - i - .5) * PITCH; if (x < -4) break; if (x > x0 - 1) continue; bar(c, x, mid, tall(take.levels[i], hh * .94, W), W); }
    c.fillStyle = head; c.fillRect(x0 - .75, 0, 1.5, hh);
    raf = requestAnimationFrame(draw);
  };
  draw();
  return () => { on = false; cancelAnimationFrame(raf); };
}

/** A finished recording, squeezed to the width of the screen. `mark` is a time in seconds to point out. */
export function stillWave(canvas, { levels, seconds, at = 0, mark = null }) {
  const [c, w, hh] = fit(canvas); if (!w) return;
  const PITCH = 4, W = 2.4, n = Math.max(1, Math.floor(w / PITCH)), mid = hh / 2, L = levels?.length || 0;
  const ink = colour(canvas, '--wave'), faint = colour(canvas, '--wave-faint'), top = Math.max(90, ...(L ? levels : [90]));
  for (let i = 0; i < n; i++) {
    const a = Math.floor(i / n * L), b = Math.max(a + 1, Math.floor((i + 1) / n * L)); let v = 0;
    for (let j = a; j < b && j < L; j++) v += levels[j]; v /= b - a;
    c.fillStyle = seconds && (i + .5) / n <= at / seconds ? ink : faint;
    bar(c, i * PITCH + PITCH / 2, mid, tall(Math.min(255, v / top * 235), hh, W), W);
  }
  if (mark !== null && mark < seconds) { const x = Math.round(mark / seconds * w) + .5; c.fillStyle = colour(canvas, '--live'); c.fillRect(x - .75, 0, 1.5, hh); }
}
