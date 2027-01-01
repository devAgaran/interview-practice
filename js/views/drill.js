// The daily two-minute drill, and practice on one chosen question. Both end the same way:
// listen once, answer three checks, see the shoot come out on the tree.
import { h, icon, clock, plural, saveFile, fileSafe, times, say } from '../ui.js';
import { content, findQuestion, findTopic, topicLink, tagName } from '../content.js';
import { state, update, newId, recordings, protect, canSave } from '../store.js';
import { localDay, todaysQuestion, practiceDays, ladderAdvice, pool, counts } from '../rules.js';
import { extension } from '../recorder.js';
import { player } from '../player.js';
import { speakFlow } from './speak.js';
import { CHECKS, yesNo, scoreSheet } from './marking.js';
import { setGround, go, page, backLink } from '../shell.js';
import { tree, growShoot } from '../tree.js';

export const recordingName = (rec, q) => rec.name || `${rec.day}_${fileSafe(q?.text || 'answer')}.${extension(rec.type)}`;
export function downloadButton(rec, q, label = 'Download the recording') {
  const b = h('button', { type: 'button', class: 'btn quiet with-icon', onclick: async () => { const ok = await saveFile(recordingName(rec, q), rec.blob); if (ok !== false) { b.lastChild.textContent = 'Downloaded'; } } }, icon('save', 20), h('span', {}, label));
  return b;
}

/** Saves the answer the moment it ends, so closing the page afterwards loses nothing. */
export async function keep(kind, q, r, extra = {}) {
  const day = localDay(), id = newId(), now = new Date().toISOString();
  const session = { id, kind, q: q.id, tag: q.tag, at: now, day, mode: r.mode, seconds: Math.round(r.seconds * 10) / 10, checks: [null, null, null], score: null, rec: r.blob ? id : null, ...(r.typed ? { typed: r.typed } : {}), ...(r.interrupted ? { interrupted: true } : {}), ...extra };
  update(st => { st.sessions.push(session); });
  let rec = null, kept = true;
  if (r.blob) { rec = { id, at: now, day, q: q.id, kind, type: r.type, blob: r.blob, seconds: r.seconds, levels: r.levels }; kept = await recordings.put(rec); }
  return { session, rec, kept };
}

export const touch = (session, change) => update(st => { const s = st.sessions.find(x => x.id === session.id); if (s) { Object.assign(s, change, { edited: new Date().toISOString() }); Object.assign(session, s); } });

/** Day 1 has to come before practice, or there is nothing true to compare day 30 with. Asked once. */
function offerDayOne(root) {
  setGround('sheet');
  return new Promise(ok => {
    root.replaceChildren(page('Record your day 1 first?',
      h('p', { class: 'lead' }, 'Six questions, one take each. It takes about 20 minutes. On day 30 you answer the same six again and hear the difference.'),
      h('p', {}, 'If you practise first, your day 1 is no longer a true “before”.'),
      h('div', { class: 'stack' }, h('a', { class: 'btn big', href: '#baseline' }, 'Record day 1 now'),
        h('button', { type: 'button', class: 'btn quiet', onclick: () => { update(st => { st.told.dayOne = localDay(); }); ok(); } }, 'Practise without it'))));
    root.querySelector('.page').prepend(backLink('#today', 'Today')); root.querySelector('h1').focus({ preventScroll: true });
  });
}

export async function daily({ root }) {
  const day = localDay();
  if (!state.baselines.length && !state.told.dayOne && !state.sessions.length) await offerDayOne(root);
  const q = todaysQuestion(content.bank, state, day);
  update(st => { st.today = { day, q: q.id }; });
  const flow = speakFlow(root, {
    question: q, title: 'Today’s question', mode: state.me.video ? 'video' : 'audio', choose: true, think: 15, target: q.seconds,
    onMode: m => update(st => { st.me.video = m === 'video'; }),
    onLeave: () => go('today'), onDone: r => afterAnswer(root, 'daily', q, r),
  });
  return { leave: flow.cleanUp };
}

export async function askOne({ root, params }) {
  const id = pool(content.bank, { switching: true, fields: content.bank.fields.map(f => f.id) }).find(q => q.id.replaceAll('.', '-') === params[0])?.id, q = id && findQuestion(id);
  if (!q) { go('practise'); return {}; }
  const step = content.ladder.steps.find(x => x.step === state.step);
  const flow = speakFlow(root, {
    question: q, title: 'Practise', mode: step.mode, think: 15, target: q.seconds, stepNote: `Step ${step.step} of the ladder: ${step.name.toLowerCase()}`,
    onLeave: () => go('practise'), onDone: r => afterAnswer(root, 'practice', q, r, { step: step.step }),
  });
  return { leave: flow.cleanUp };
}

async function afterAnswer(root, kind, q, r, extra) {
  const isNew = !counts(state.sessions)[q.id];
  const { session, rec, kept } = await keep(kind, q, r, extra);
  protect();
  review(root, { kind, q, r, session, rec, kept, isNew });
}

function review(root, c) {
  const { kind, q, r, session, rec, kept } = c; setGround('sheet');
  const pl = rec && player(rec, { mark: 5, markText: 'Red line: five seconds' });
  const score = kind === 'practice' && [h('h2', {}, 'Score it'), scoreSheet({ tag: q.tag, onPick: v => touch(session, { score: v }) })];
  const finish = () => { pl?.stop(); done(root, c); };
  root.replaceChildren(h('div', { class: 'page review' },
    h('h1', { tabindex: -1 }, rec ? 'Listen once' : r.typed ? 'Read it once' : 'How did it go?'),
    h('p', { class: 'asked' }, q.text),
    pl || (r.typed ? h('blockquote', { class: 'typed-answer' }, r.typed) : h('p', { class: 'spoke' }, `You spoke for ${clock(r.seconds)}.`)),
    r.interrupted && h('p', { class: 'note' }, 'The recording stopped early, perhaps because of a call. What you said before that is saved.'),
    !kept && h('p', { class: 'note bad' }, 'This browser would not keep the recording. Download it now if you want it.'),
    !canSave && h('p', { class: 'note bad' }, 'This browser is not letting the site save your progress. In Brave, check that “Forget me when I close this site” is off.'),
    q.seconds && rec && lengthLine(r.seconds, q.seconds),
    h('h2', {}, 'Now be honest'),
    yesNo(CHECKS.daily, session.checks, checks => touch(session, { checks: [...checks] })),
    score,
    q.approach && h('p', { class: 'approach' }, h('b', {}, 'What a good answer does: '), q.approach, ' ', findTopic(q.topic) && h('a', { href: topicLink(q.topic) }, 'See the method')),
    h('button', { type: 'button', class: 'btn big', onclick: finish }, 'Finish')));
  root.querySelector('h1').focus({ preventScroll: true }); scrollTo(0, 0);
}

export const lengthLine = (sec, [from, to]) => h('p', { class: 'length' }, `You spoke for ${clock(sec)}. `, sec < from ? `Aim for ${clock(from)} to ${clock(to)}.` : sec > to ? `That is over ${clock(to)}. Cut one thing.` : `That is inside ${clock(from)} to ${clock(to)}.`);

function done(root, c) {
  const { kind, q, session, rec, isNew } = c, day = localDay(), days = practiceDays(state); setGround('sky');
  const mine = pool(content.bank, state.me), shown = mine.some(x => x.id === q.id) ? mine : [...mine, q];
  const t = tree({ questions: shown, sessions: state.sessions, day, links: false, hide: isNew ? q.id : null, label: 'The trust tree' });
  const grows = isNew && t.spots.some(x => x.q.id === q.id);   // a limb with all its twigs taken has no place for another shoot
  if (grows) t.svg.setAttribute('aria-label', 'The trust tree, with a new shoot for the answer you just gave');
  const said = counts(state.sessions)[q.id], first = state.sessions.filter(s => s.day === day).length === 1;
  const advice = kind === 'practice' ? ladderAdvice(state) : null, to = advice && content.ladder.steps.find(x => x.step === state.step + (advice === 'up' ? 1 : -1));
  const move = to && h('div', { class: 'note move' }, h('p', {}, advice === 'up' ? `Two steady answers in a row. Ready for step ${to.step}: ${to.name.toLowerCase()}?` : `That one was rough. Go back to step ${to.step} for a while?`),
    h('div', { class: 'pair' }, h('button', { type: 'button', class: 'btn', onclick: e => { update(st => { st.step = to.step; st.stepSince = new Date().toISOString(); }); e.target.closest('.move').replaceChildren(h('p', {}, `You are on step ${to.step} now.`)); } }, advice === 'up' ? 'Move up' : 'Go back a step'), h('button', { type: 'button', class: 'btn quiet', onclick: e => e.target.closest('.move').remove() }, 'Stay here')));
  root.replaceChildren(h('div', { class: 'done' },
    h('div', { class: 'land' }, h('h1', { tabindex: -1, class: first ? 'days' : null }, first ? [h('b', {}, String(days)), ' ', h('span', {}, days === 1 ? 'day practised' : 'days practised')] : 'Saved'),
      h('p', { class: 'done-line' }, grows ? (q.tag === 'All' ? 'A new shoot on the trunk. This question asks for all three kinds of trust.' : `A new shoot on “${tagName(q.tag)}”`) : isNew ? `Your first answer to this one. It counts for “${tagName(q.tag)}”, but that limb of the tree is full.` : `You have answered this one ${times(said)} now.`), t.svg),
    h('div', { class: 'done-end' }, move,
      h('a', { class: `btn big${move ? ' quiet' : ''}`, href: kind === 'practice' ? '#practise' : '#today' }, kind === 'practice' ? 'Choose another question' : 'Back to today'),
      kind === 'daily' && h('button', { type: 'button', class: 'btn quiet', onclick: () => scoreLater(root, c) }, 'Score this answer against examples'),
      rec && downloadButton(rec, q))));
  root.querySelector('h1').focus({ preventScroll: true }); scrollTo(0, 0); say(`${first ? `${plural(days, 'day')} practised.` : ''} Saved.`);
  if (grows) setTimeout(() => growShoot(t, q.id), 350);
}

function scoreLater(root, c) {
  setGround('sheet'); const pl = c.rec && player(c.rec);
  root.replaceChildren(h('div', { class: 'page' }, h('h1', { tabindex: -1 }, 'Score this answer'), h('p', { class: 'asked' }, c.q.text), pl,
    scoreSheet({ tag: c.q.tag, value: c.session.score, onPick: v => touch(c.session, { score: v }) }),
    h('a', { class: 'btn big', href: '#today', onclick: () => pl?.stop() }, 'Finish')));
  root.querySelector('h1').focus({ preventScroll: true }); scrollTo(0, 0);
}

