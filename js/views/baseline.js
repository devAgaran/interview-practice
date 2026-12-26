// Day 1: six answers, one take each. Recorded here or brought in from the phone's own recorder,
// then scored. The score sheet stays out of sight until all six are recorded.
import { h, icon, clock, niceDate, saveFile, times, say, device } from '../ui.js';
import { content, tagName } from '../content.js';
import { state, update, newId, recordings, protect } from '../store.js';
import { localDay, addDays, baselineTotals, TAGS } from '../rules.js';
import { extension, readFile } from '../recorder.js';
import { player } from '../player.js';
import { zip } from '../zip.js';
import { page, setGround, go, backLink } from '../shell.js';
import { speakFlow } from './speak.js';
import { CHECKS, yesNo, scoreSheet, checkMarks, tickBox } from './marking.js';

const Q = () => content.baseline.questions;
const words = ['none', 'one', 'two', 'three', 'four', 'five', 'six'];

export async function baseline({ root }) {
  let flow = null, pl = null;
  const run = () => state.baselines[0], day1 = () => localDay(new Date(run().started));
  const has = q => !!run()?.answers[q.id], scored = a => a && a.score && a.checks.every(c => c !== null) && a.restarts !== null;
  const save = (q, change) => update(st => { Object.assign(st.baselines[0].answers[q.id], change); });
  const begin = () => { if (!run()) update(st => { st.baselines.push({ id: newId(), started: new Date().toISOString(), finished: null, answers: {} }); }); };
  const show = (...kids) => { pl?.stop?.(); pl = null; setGround('sheet'); root.replaceChildren(page(...kids)); root.querySelector('.page').prepend(backLink('#today', 'Today')); root.querySelector('h1').focus({ preventScroll: true }); scrollTo(0, 0); };
  const button = (label, fn, quiet) => h('button', { type: 'button', class: `btn ${quiet ? 'quiet' : 'big'}`, onclick: fn }, label);
  const fileName = (q, a) => `baseline-${Q().indexOf(q) + 1}-${a.day}.${extension(a.type)}`;

  function next() {
    if (!run()) return intro();
    const missing = Q().find(q => !has(q)); if (missing) return Object.keys(run().answers).length ? between() : intro();
    if (Q().some(q => !scored(run().answers[q.id]))) return run().kept ? score() : keepCopy();
    results();
  }

  function intro() {
    show('Record your day 1',
      h('p', { class: 'lead' }, 'Six questions now, the same six on day 30. The difference is your progress, in your own voice.'),
      h('ul', { class: 'plain' }, h('li', {}, 'Find a quiet place. It takes about 20 minutes with the scoring.'), h('li', {}, 'Each question: 15 seconds to think, then one take of up to two minutes.'), h('li', {}, 'If you lose the thread, pause in silence and carry on. Do not start again.'), h('li', {}, 'You see one question at a time. Don’t plan answers, and don’t practise these six later.')),
      h('p', { class: 'note' }, 'It will not feel good, and that is fine. This is only the “before”.'),
      h('div', { class: 'stack' }, button('Start with question 1', () => { begin(); record(); }), button('I already recorded them on my phone', () => { begin(); bring(); }, true)));
  }

  function record() {
    const q = Q().find(x => !has(x)); if (!q) return next();
    flow = speakFlow(root, { question: q, title: `Question ${Q().indexOf(q) + 1} of 6`, mode: 'audio', think: content.baseline.think, most: content.baseline.most, plain: true,
      onLeave: () => go('today'), onDone: async r => {
        const id = newId(), day = localDay(), now = new Date().toISOString(); let kept = true;
        if (r.blob) kept = await recordings.put({ id, at: now, day, q: q.id, kind: 'baseline', type: r.type, blob: r.blob, seconds: r.seconds, levels: r.levels });
        update(st => { st.baselines[0].answers[q.id] = { at: now, day, seconds: Math.round(r.seconds * 10) / 10, rec: r.blob ? id : null, type: r.type || null, source: 'app', score: null, checks: [null, null, null], restarts: null, note: '', ...(r.typed ? { typed: r.typed } : {}) }; });
        protect(); between(!kept);
      } });
  }

  function between(lost) {
    const left = Q().filter(q => !has(q)).length; if (!left) return next();
    show('Saved', h('p', { class: 'lead' }, `${words[left][0].toUpperCase()}${words[left].slice(1)} to go. Don’t listen back yet.`), lost && h('p', { class: 'note bad' }, 'This browser would not keep the recording after you close the page. Finish all six now and download them.'),
      h('div', { class: 'stack' }, button(`Go to question ${6 - left + 1}`, record), h('a', { class: 'btn quiet', href: '#today' }, 'Stop here and finish later')));
    say('Saved.');
  }

  function bring() {
    const rows = Q().map((q, i) => {
      const status = h('small', {}, has(q) ? `Added, ${clock(run().answers[q.id].seconds || 0)}` : 'M4A, MP3 or WebM');
      const input = h('input', { type: 'file', accept: 'audio/*,.m4a,.mp3,.webm,.ogg,.wav,.aac', 'aria-label': `Recording for question ${i + 1}`, onchange: async e => {
        const file = e.target.files[0]; if (!file) return; status.textContent = 'Reading…';
        const info = await readFile(file), id = newId(), day = localDay(new Date(file.lastModified || Date.now()));
        if (info) await recordings.put({ id, at: new Date().toISOString(), day, q: q.id, kind: 'baseline', type: file.type || 'audio/mp4', blob: file, seconds: info.seconds, levels: info.levels, name: file.name });
        update(st => { st.baselines[0].answers[q.id] = { at: new Date().toISOString(), day, seconds: info ? Math.round(info.seconds * 10) / 10 : null, rec: info ? id : null, type: file.type || null, source: 'file', name: file.name, score: null, checks: [null, null, null], restarts: null, note: '' }; const days = Object.values(st.baselines[0].answers).map(a => a.day).sort(); st.baselines[0].started = new Date(`${days[0]}T09:00`).toISOString(); });
        status.textContent = info ? `Added, ${clock(info.seconds)}` : 'This browser cannot play that file. You can still listen in your recorder app and score it here.'; status.classList.toggle('bad', !info); check();
      } });
      return h('li', {}, h('label', { class: 'pick' }, h('span', {}, h('b', {}, `${i + 1}. ${q.text}`), status), h('span', { class: 'btn quiet small' }, 'Choose file'), input));
    });
    const on = button('Next', next), check = () => { on.disabled = Q().some(q => !has(q)); };
    show('Bring in your recordings', h('p', { class: 'lead' }, `Choose one file for each question. The files are opened on this ${device}. They are not uploaded.`), h('ol', { class: 'files' }, rows), on, h('p', { class: 'fine' }, 'Missing one? ', h('button', { type: 'button', class: 'link', onclick: record }, 'Record the rest here'))); check();
  }

  const allFiles = async () => { const out = []; for (const q of Q()) { const a = run().answers[q.id], rec = await recordings.get(a?.rec); if (rec) out.push({ name: fileName(q, a), blob: rec.blob, when: new Date(rec.at) }); } return out; };
  const downloadAll = (label, after) => h('button', { type: 'button', class: 'btn big with-icon', onclick: async e => {
    const b = e.currentTarget; b.disabled = true; const files = await allFiles(); const ok = files.length ? await saveFile(`baseline-${day1()}.zip`, await zip(files)) : false; b.disabled = false; if (ok !== false) after?.(); } }, icon('save', 20), h('span', {}, label));

  function keepCopy() {
    const on = () => { update(st => { st.baselines[0].kept = true; }); score(); };
    show('All six are recorded', h('p', { class: 'lead' }, 'Download them now and keep the file for 30 days. If the browser’s data is cleared, the copy here is gone.'),
      h('div', { class: 'stack' }, downloadAll('Download all six', () => { update(st => { st.baselines[0].kept = true; }); }), button('Next: score them', on, true)));
  }

  function score(from) {
    const q = from || Q().find(x => !scored(run().answers[x.id])); if (!q) { update(st => { st.baselines[0].finished ||= new Date().toISOString(); }); return results(); }
    const i = Q().indexOf(q), a = run().answers[q.id], file = a.source === 'file';
    setGround('sheet');
    recordings.get(a.rec).then(rec => {
      if (!root.isConnected) return;
      const n = h('output', {}, String(a.restarts ?? 0)), ready = () => { on.disabled = !scored(run().answers[q.id]); };
      const count = d => { const v = Math.max(0, (run().answers[q.id].restarts ?? 0) + d); save(q, { restarts: v }); n.textContent = v; none.checked = false; ready(); };
      const never = tickBox('Never', a.restarts === 0, on => { save(q, { restarts: on ? 0 : null }); n.textContent = '0'; ready(); }), none = never.querySelector('input');
      const on = button(i < 5 ? `Next: question ${i + 2}` : 'See your day 1', () => { const rest = Q().slice(i + 1).find(x => !scored(run().answers[x.id])); if (rest) score(rest); else score(); });
      const plr = rec && player(rec, file ? { mark: 20, markText: 'Red line: 0:20' } : { mark: 5, markText: 'Red line: five seconds' });
      show(`Score ${i + 1} of 6`, h('p', { class: 'asked' }, q.text),
        plr || (a.typed ? h('blockquote', { class: 'typed-answer' }, a.typed) : h('p', { class: 'note' }, a.source === 'file' ? `Listen to ${a.name || 'the file'} in your recorder app, then score it here.` : 'The recording is no longer in this browser. Listen to your own copy.')),
        h('p', { class: 'fine' }, 'Listen all the way through, once. Then mark it.'),
        scoreSheet({ tag: q.tag, future: q.future, value: a.score, onPick: v => { save(q, { score: v }); ready(); } }),
        h('h2', {}, 'How did it sound?'), yesNo(file ? CHECKS.file : CHECKS.daily, a.checks, c => { save(q, { checks: [...c] }); ready(); }),
        h('fieldset', { class: 'restarts' }, h('legend', {}, 'How many times did you start the answer again?'), h('div', { class: 'stepper' }, h('button', { type: 'button', 'aria-label': 'One less', onclick: () => count(-1) }, '−'), n, h('button', { type: 'button', 'aria-label': 'One more', onclick: () => count(1) }, '+')), never),
        h('label', { class: 'field' }, h('span', {}, 'Where did you get stuck? ', h('small', {}, 'Optional')), h('input', { type: 'text', value: a.note, maxLength: 160, oninput: e => save(q, { note: e.target.value }) })), on);
      pl = plr; ready();
    });
  }

  function report() {
    const t = baselineTotals(Q(), run()), yn = c => c.map(x => x === null ? '-' : x ? 'yes' : 'no').join(', ');
    return [`Day 1 baseline, ${niceDate(run().started, true)}`, '', ...Q().map((q, i) => { const a = run().answers[q.id]; return `B${i + 1} (${tagName(q.tag)}) score ${a.score}. Started on time, finished sentences, paused: ${yn(a.checks)}. Restarts: ${a.restarts}. Length: ${a.seconds ? clock(file(a)) : 'not known'}.${a.note ? ` Stuck: ${a.note}` : ''}`; }), '',
      ...TAGS.map(x => `${tagName(x)} ${t.by[x]?.toFixed(1)}`), `Yes answers: ${t.yes} of ${t.checked}. Restarts: ${t.restarts}.`].join('\n');
  }
  const file = a => a.source === 'file' ? Math.max(0, a.seconds - 15) : a.seconds;   // files from the phone include the thinking time

  function results() {
    const r = run(), t = baselineTotals(Q(), r), day30 = addDays(day1(), 30); if (!r.finished) update(st => { st.baselines[0].finished = new Date().toISOString(); });
    const copied = h('span', {}, 'Copy this report');
    show('Your day 1', h('p', { class: 'lead' }, t.lowest.length ? `Work on “${t.lowest.map(tagName).join('” and “')}” first. It is your lowest score today.` : 'All three questions came out the same. Start with whichever you find hardest to say aloud.'),
      h('table', { class: 'three-scores' }, h('caption', { class: 'hidden' }, 'Average score for each trust question'), h('tbody', {}, TAGS.map(x => h('tr', { class: t.lowest.includes(x) ? 'low' : null }, h('th', { scope: 'row' }, tagName(x)), h('td', {}, h('span', { class: 'gauge', 'aria-hidden': 'true' }, [1, 2, 3, 4, 5].map(k => h('i', { class: t.by[x] >= k ? 'full' : t.by[x] >= k - .5 ? 'half' : null })))), h('td', { class: 'num' }, t.by[x]?.toFixed(1)))))),
      h('p', {}, `${t.yes} of ${t.checked} checks were a yes. ${t.restarts ? `You restarted an answer ${times(t.restarts)}.` : 'You never restarted an answer.'}`),
      h('ol', { class: 'result-list' }, Q().map((q, i) => { const a = r.answers[q.id]; return h('li', {}, h('button', { type: 'button', class: 'link', onclick: () => score(q) }, `${i + 1}. ${q.text}`),
        h('dl', {}, [['Score', String(a.score)], ['Checks', checkMarks(a.checks)], ['Restarts', String(a.restarts)], ['Length', a.seconds ? clock(file(a)) : 'Not known']].map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, v)))), a.note && h('p', { class: 'fine' }, `Stuck: ${a.note}`)); })),
      h('h2', {}, `Day 30 is ${niceDate(day30, true)}`), h('p', {}, 'Answer the same six then, in the same way. Until that day, don’t practise them. The day 30 page is not built yet.'),
      h('div', { class: 'stack' }, h('button', { type: 'button', class: 'btn big', onclick: async () => { try { await navigator.clipboard.writeText(report()); copied.textContent = 'Copied'; } catch { copied.textContent = 'Could not copy'; } } }, copied), Q().some(q => r.answers[q.id].rec) && downloadAll('Download the recordings again'), h('a', { class: 'btn quiet', href: '#today' }, 'Back to today')));
    root.querySelector('.stack .with-icon')?.classList.replace('big', 'quiet');
  }

  next();
  return { leave: () => { flow?.cleanUp(); pl?.stop?.(); } };
}
