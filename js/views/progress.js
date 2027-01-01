// What you have done, and your saved data.
import { h, s, icon, clock, niceDate, plural, megabytes, saveFile, ask, device } from '../ui.js';
import { content, findQuestion, tagName } from '../content.js';
import { state, update, recordings, exportText, readExport, addExport, eraseAll, protect, isProtected, canSave } from '../store.js';
import { localDay, practiceDays, scoresByQuestion, baselineTotals, TAGS } from '../rules.js';
import { mainPage } from '../shell.js';
import { player } from '../player.js';
import { checkMarks, scoreSheet, yesNo, CHECKS } from './marking.js';
import { recordingName, downloadButton, touch } from './drill.js';
import { VERSION, VERSION_DATE } from '../version.js';

/** Self-scores for one trust question, oldest to newest. One small chart each, same scale, so they can be compared. The caption reads the marked dot: the latest one, or the one that was tapped. */
function chart(tag, list) {
  const box = h('div', { class: 'chart' }), says = h('span', { role: 'status' }), n = list.length; let at = n - 1;
  const draw = () => {
    const w = Math.max(200, box.clientWidth), H = 88, L = 18, R = 10, T = 8, B = 8, y = v => T + (5 - v) / 4 * (H - T - B), x = i => n === 1 ? L + 14 : L + 10 + i / (n - 1) * (w - L - R - 20);
    const show = i => { at = i; says.replaceChildren(h('b', {}, String(list[i].score)), ` on ${niceDate(list[i].day)}`); svg.querySelectorAll('.dot').forEach((d, k) => d.setAttribute('r', k === i ? 6.5 : 4)); };
    const svg = s('svg', { width: w, height: H, viewBox: `0 0 ${w} ${H}`, role: 'img', 'aria-label': `${tagName(tag)} ${plural(n, 'score')}, from ${list[0].score} to ${list[n - 1].score}` },
      [1, 3, 5].map(v => [s('line', { x1: L, x2: w - R, y1: y(v), y2: y(v), class: 'grid' }), s('text', { x: 0, y: y(v) + 4, class: 'axis' }, String(v))]),
      n > 1 && s('polyline', { points: list.map((a, i) => `${x(i)},${y(a.score)}`).join(' '), class: 'run' }),
      list.map((a, i) => s('circle', { cx: x(i), cy: y(a.score), r: 4, class: 'dot' })),
      list.map((a, i) => { const c = s('rect', { x: x(i) - Math.max(8, (w - L - R) / n / 2), y: 0, width: Math.max(16, (w - L - R) / n), height: H, class: 'hit' }); c.addEventListener('pointerenter', () => show(i)); c.addEventListener('click', () => show(i)); return c; }));
    show(at); box.replaceChildren(svg);
  };
  new ResizeObserver(draw).observe(box);
  return h('figure', { class: 'score-chart' }, h('figcaption', {}, h('b', {}, tagName(tag)), says), box);
}

function entry(x) {
  const q = findQuestion(x.q), body = h('div', { class: 'entry-body' });
  const d = h('details', { class: 'entry' }, h('summary', {}, h('span', { class: 'entry-main' }, h('b', {}, q?.text || 'A question that is no longer here'), h('small', {}, `${niceDate(x.day)}, ${x.mode === 'typed' ? 'typed' : clock(x.seconds)}${x.score ? `, score ${x.score}` : ''}`)), checkMarks(x.checks)), body);
  d.addEventListener('toggle', async () => {
    if (!d.open) { body.querySelector('.player')?.stop(); body.replaceChildren(); return; }
    const rec = await recordings.get(x.rec), pl = rec && player(rec);
    body.replaceChildren(...[pl || (x.typed ? h('blockquote', { class: 'typed-answer' }, x.typed) : h('p', { class: 'fine' }, x.rec ? 'The recording is no longer in this browser. The score is kept.' : 'This answer was not recorded.')),
      h('details', { class: 'mark-example' }, h('summary', {}, icon('open', 16), x.score ? 'Change the score' : 'Score it'), scoreSheet({ tag: x.tag, value: x.score, onPick: v => touch(x, { score: v }) })),
      x.kind !== 'topic' && x.checks.some(c => c === null) && yesNo(CHECKS.daily, x.checks, c => touch(x, { checks: [...c] })),
      rec && h('div', { class: 'pair' }, downloadButton(rec, q, 'Download'), h('button', { type: 'button', class: 'btn quiet with-icon', onclick: async () => {
        if (!await ask({ title: 'Delete this recording?', text: 'The score and the checks stay. The recording cannot be brought back.', choices: [{ label: 'Keep it', value: '', main: true }, { label: 'Delete', value: 'yes' }] })) return;
        pl.stop(); await recordings.remove(x.rec); update(st => { const y = st.sessions.find(k => k.id === x.id); if (y) y.rec = null; }); x.rec = null; d.open = false; } }, icon('bin', 20), h('span', {}, 'Delete')))].filter(Boolean));
  });
  return d;
}

export async function progress() {
  const days = practiceDays(state), all = [...state.sessions].reverse(), scores = scoresByQuestion(state), some = TAGS.filter(t => scores[t].length), run = state.baselines[0], step = content.ladder.steps.find(x => x.step === state.step);
  const recs = await recordings.all(), size = recs.reduce((n, r) => n + (r.blob?.size || 0), 0), safe = await isProtected(), brave = await navigator.brave?.isBrave?.().catch(() => false);
  const list = h('div', { class: 'log' }, all.slice(0, 12).map(entry)), more = all.length > 12 && h('button', { type: 'button', class: 'btn quiet', onclick: e => { list.append(...all.slice(12).map(entry)); e.target.remove(); } }, `Show ${all.length - 12} older`);

  const message = h('p', { class: 'fine', role: 'status' });
  const load = h('input', { type: 'file', accept: '.json,application/json', class: 'hidden', id: 'load', tabindex: -1, 'aria-hidden': 'true', onchange: async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return; const x = readExport(await f.text());
    if (!x) { message.textContent = 'That is not a copy saved by this site. Look for a file named interview-practice, ending in .json.'; return; }
    const extra = x.sessions.filter(a => !state.sessions.some(b => b.id === a.id)).length;
    if (!await ask({ title: `Add ${plural(extra, 'new answer')}?`, text: `The copy holds ${plural(x.sessions.length, 'answer')}${x.baselines.length ? ' and a day 1' : ''}. Nothing already here is removed.`, choices: [{ label: 'Add', value: 'yes', main: true }, { label: 'Cancel', value: '' }] })) return;
    addExport(x); dispatchEvent(new Event('progress-changed')); } });
  const guard = h('p', {}, safe ? 'This browser has agreed not to clear this site by itself.' : `This browser may clear this site if the ${device} runs very low on space. ${device === 'phone' ? 'Adding the site to your Home Screen helps.' : 'Installing the site helps.'}`);

  const t = run?.finished ? baselineTotals(content.baseline.questions, run) : null;
  return { el: mainPage('Progress',
    !canSave && h('p', { class: 'note bad' }, 'This browser is not letting the site save. Your progress will be lost when you close it.'),
    days ? h('p', { class: 'days' }, h('b', {}, String(days)), h('span', {}, days === 1 ? 'day practised' : 'days practised', h('small', {}, `${plural(all.length, 'answer')} given. Missed days take nothing away.`)))
      : h('div', { class: 'stack' }, h('p', { class: 'lead' }, 'Nothing here yet. Your first answer starts the count.'), h('a', { class: 'btn big', href: '#drill' }, icon('mic', 22), 'Speak today’s answer')),
    some.length > 0 && h('section', {}, h('h2', {}, 'Your scores'), some.map(x => chart(x, scores[x])), some.length < 3 && h('p', { class: 'fine' }, `No scores yet for ${TAGS.filter(x => !scores[x].length).map(x => `“${tagName(x)}”`).join(' or ')}`)),
    days > 0 && !some.length && h('section', {}, h('h2', {}, 'Your scores'), h('p', {}, 'Score an answer against the examples and it shows here, one line for each trust question.')),
    h('section', {}, h('h2', {}, 'Pressure ladder'), h('p', {}, `You are on step ${step.step}: ${step.name.toLowerCase()}. `, h('a', { href: '#practise' }, 'Change it'))),
    h('section', {}, h('h2', {}, 'Day 1'), t ? h('p', {}, `${TAGS.map(x => `${tagName(x)} ${t.by[x].toFixed(1)}`).join('  ')} `, h('br'), h('a', { href: '#baseline' }, 'See the whole sheet')) : h('p', {}, run ? 'Started, not finished. ' : 'Not recorded yet. ', h('a', { href: '#baseline' }, run ? 'Go on' : 'Record it'))),
    all.length > 0 && h('section', {}, h('h2', {}, 'Every answer'), list, more),
    h('section', { class: 'data' }, h('h2', {}, 'Your data'), h('p', {}, `Everything is saved in this browser only${recs.length ? `, with ${plural(recs.length, 'recording')} taking ${megabytes(size)}` : ''}. Another browser on the same ${device} starts empty. To move, save a copy here and open it there.`),
      h('div', { class: 'stack' }, h('button', { type: 'button', class: 'btn quiet with-icon', onclick: async () => { const ok = await saveFile(`interview-practice-${localDay()}.json`, new Blob([exportText()], { type: 'application/json' })); if (ok !== false) message.textContent = 'Saved a copy. It holds your scores and notes, not your recordings.'; } }, icon('save', 20), h('span', {}, 'Save a copy of my progress')),
        h('button', { type: 'button', class: 'btn quiet', onclick: () => load.click() }, 'Open a saved copy'), load), message,
      guard, !safe && navigator.storage?.persist && h('button', { type: 'button', class: 'link', onclick: async e => { const ok = await protect(); guard.textContent = ok ? 'Done. This browser has agreed not to clear this site by itself.' : 'The browser said not yet. It usually agrees after you add the site to your Home Screen.'; if (ok) e.target.remove(); } }, 'Ask the browser to keep it'),
      brave && h('p', { class: 'note' }, 'You are using Brave. In Shields, keep “Forget me when I close this site” off, or your progress is wiped each time.'),
      installPart(),
      h('button', { type: 'button', class: 'link danger', onclick: async () => { if (await ask({ title: 'Erase everything?', text: 'Every score, note and recording in this browser is deleted. This cannot be undone.', choices: [{ label: 'Keep it all', value: '', main: true }, { label: 'Erase', value: 'yes' }] })) { await eraseAll(); location.hash = 'today'; dispatchEvent(new Event('progress-changed')); } } }, 'Erase everything')),
    h('p', { class: 'fine version' }, `Version ${VERSION}, ${VERSION_DATE}. New versions arrive by themselves. `, h('a', { href: '#guide' }, 'How to use this site'), ' · ', h('a', { href: '#about' }, 'About this site'))), ground: 'sheet', tab: 'progress' };
}

let offer = null; addEventListener('beforeinstallprompt', e => { e.preventDefault(); offer = e; dispatchEvent(new Event('can-install')); });
function installPart() {
  if (matchMedia('(display-mode: standalone)').matches || navigator.standalone) return null;
  const iphone = /iP(hone|ad|od)/.test(navigator.userAgent), box = h('div', { class: 'install' });
  const fill = () => { box.replaceChildren(...(offer ? [h('button', { type: 'button', class: 'btn quiet', onclick: async () => { offer.prompt(); await offer.userChoice; offer = null; fill(); } }, device === 'phone' ? 'Add to Home Screen' : 'Install the site')]
    : iphone ? [h('p', { class: 'note' }, 'On an iPhone, add this site to your Home Screen: tap Share, then Add to Home Screen. Otherwise Safari deletes your progress after seven days without a visit.')] : [])); };
  addEventListener('can-install', fill); fill(); return box;
}
