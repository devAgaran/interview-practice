// Small helpers for building pages. Text always goes in as text, never as markup.
export function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'style') el.style.cssText = v;
    else if (k in el && typeof v !== 'string' && k !== 'list') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat(9).filter(k => k != null && k !== false));
  return el;
}

const SVG = 'http://www.w3.org/2000/svg';
export function s(tag, props, ...kids) {
  const el = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(props || {})) if (v != null && v !== false) el.setAttribute(k, v);
  el.append(...kids.flat(9).filter(Boolean));
  return el;
}

// One hand for every icon: 24 grid, 1.8 line, round ends. Play, pause and stop are solid, as on any recorder.
const ICON = {
  play: ['f', 'M8 5.2v13.6a.6.6 0 0 0 .92.5l10.6-6.8a.6.6 0 0 0 0-1L8.92 4.7A.6.6 0 0 0 8 5.2Z'],
  pause: ['f', 'M7 5h3.4v14H7zM13.6 5H17v14h-3.4z'],
  stop: ['f', 'M6 7a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1z'],
  mic: ['l', 'M12 3.5a2.8 2.8 0 0 1 2.8 2.8v5.4a2.8 2.8 0 0 1-5.6 0V6.3A2.8 2.8 0 0 1 12 3.5ZM5.8 11.3a6.2 6.2 0 0 0 12.4 0M12 17.5v3'],
  video: ['l', 'M4.5 7h9a1.5 1.5 0 0 1 1.5 1.5v7a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 3 15.5v-7A1.5 1.5 0 0 1 4.5 7ZM15 10.7l5.2-2.9v8.4L15 13.3'],
  mute: ['l', 'M4 4l16 16M9.2 9.2v2.5a2.8 2.8 0 0 0 4.5 2.2M14.8 11.3V6.3a2.8 2.8 0 0 0-5.3-1.3M5.8 11.3a6.2 6.2 0 0 0 9.8 5M18.2 11.3c0 .9-.2 1.8-.6 2.6M12 17.5v3'],
  save: ['l', 'M12 4v10.5M7.5 10.5 12 15l4.5-4.5M4.5 19.5h15'],
  bin: ['l', 'M4.5 6.5h15M9.5 6.5V4.3h5v2.2M6.5 6.5l.9 13.2h9.2l.9-13.2M10.3 10v6.2M13.7 10v6.2'],
  close: ['l', 'M6 6l12 12M18 6 6 18'],
  back: ['l', 'M14.5 5 7.5 12l7 7'],
  open: ['l', 'M9.5 5l7 7-7 7'],
  plus: ['l', 'M12 5v14M5 12h14'],
  tick: ['l', 'M5 12.5l4.7 4.7L19.2 7'],
  cross: ['l', 'M6.5 6.5l11 11M17.5 6.5l-11 11'],
  'pen-tick': ['l', 'M4.2 12.6c1.7 1.3 3.1 3 4.3 5.2C10.7 12.3 14.3 7.7 20 4.200'],
  'pen-cross': ['l', 'M5.6 6.2c4 3.3 8 7.3 12.2 12.1M18.2 5.4C13.5 9 9.3 13.3 6 18.6'],
  today: ['l', 'M12 20.5V11M12 11C12 7 9.5 4.5 5 4c.2 4.6 2.8 7 7 7ZM12 14.5c0-3.3 2.3-5.7 7-6.2-.2 4.2-2.9 6.3-7 6.2Z'],
  practise: ['l', 'M4 5.5h16v10.3h-8.3L7.5 19.5v-3.7H4zM8.3 9.2h7.4M8.3 12.2h4.7'],
  topics: ['l', 'M12 6.5C10 5 7.3 4.5 4 4.7v13.1c3.3-.2 6 .3 8 1.7 2-1.4 4.7-1.9 8-1.7V4.7c-3.3-.2-6 .3-8 1.8ZM12 6.5v13'],
  progress: ['l', 'M5 4h14v16H5zM8 8.7l1.2 1.2L11.4 7.6M8 15l1.2 1.2 2.2-2.3M14 9h2.5M14 15.3h2.5'],
};
export function icon(name, size = 24) {
  const [kind, d] = ICON[name];
  return s('svg', { viewBox: '0 0 24 24', width: size, height: size, 'aria-hidden': 'true', class: `icon${name === 'pen-cross' ? ' x' : ''}`, ...(kind === 'f' ? { fill: 'currentColor' } : { fill: 'none', stroke: 'currentColor', 'stroke-width': 1.8, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }) }, s('path', { d }));
}

export const clock = sec => { const n = Math.max(0, Math.floor(sec + 1e-6)); return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`; };
export const niceDate = (d, long) => new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: long ? 'long' : 'short', year: 'numeric' }).format(typeof d === 'string' ? new Date(d.length === 10 ? d + 'T00:00' : d) : d);
export const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
export const times = n => n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`;
export const megabytes = b => b < 1e5 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / 1048576).toFixed(1)} MB`;

/** A question inside the page. Works where the browser's own confirm box does not. Resolves to the value of the button pressed. */
export function ask({ title, text, choices }) {
  return new Promise(ok => {
    const d = h('dialog', { class: 'ask', 'aria-labelledby': 'ask-title' }, h('h2', { id: 'ask-title' }, title), text && h('p', {}, text),
      h('div', { class: 'ask-buttons' }, choices.map(c => h('button', { type: 'button', class: c.main ? 'btn' : 'btn quiet', onclick: () => { d.close(c.value); } }, c.label))));
    d.addEventListener('close', () => { const v = d.returnValue; d.remove(); ok(v || null); });
    document.body.append(d); d.showModal();
  });
}

/** The word for what the user is holding, so the site never says “this phone” on a laptop. */
export const device = matchMedia('(hover: hover) and (pointer: fine)').matches ? 'computer' : 'phone';

/** Tell people who use a screen reader what just changed. */
export function say(text) { const r = document.getElementById('spoken'); if (r) { r.textContent = ''; setTimeout(() => { r.textContent = text; }, 60); } }

/** Save a file to the phone. A host page may provide its own way through window.saveFile. */
export async function saveFile(name, blob) {
  if (typeof window.saveFile === 'function') return window.saveFile(name, blob);
  const url = URL.createObjectURL(blob), a = h('a', { href: url, download: name });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000);
  return true;
}
export const fileSafe = text => text.toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48);

/** Short questions are set larger, the way a poster would. */
export const bigness = text => text.length <= 26 ? 'short' : text.length <= 48 ? 'middle' : 'long';
