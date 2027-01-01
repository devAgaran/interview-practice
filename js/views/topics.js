// The list of topics, one topic page, and the guided drill at the heart of a topic.
// Everything a topic needs comes from its own file in content/topics. Adding one takes no change here.
import { h, icon, clock, times, niceDate, device } from '../ui.js';
import { content, loadTopic, render, phraseBank, drillSteps, tagName, blanks, findTopic, findQuestion, topicLink } from '../content.js';
import { state, update } from '../store.js';
import { pool, counts } from '../rules.js';
import { mainPage, backLink, setGround, go } from '../shell.js';
import { speakFlow } from './speak.js';
import { yesNo } from './marking.js';
import { keep, touch, downloadButton, lengthLine } from './drill.js';
import { player } from '../player.js';

const unslug = x => content.topics.find(t => t.id.replaceAll('.', '-') === x)?.id;
const drills = id => state.sessions.filter(s => s.kind === 'topic' && s.topic === id).length;

export async function topics() {
  const areas = [...new Set(content.topics.map(t => t.area))];
  const row = t => h('li', {}, h('a', { href: topicLink(t.id) }, areas.length > 1 ? h('h3', {}, t.title) : h('h2', {}, t.title), h('p', {}, t.summary),
    h('small', {}, `${tagName(t.tag)}. Drill: ${t.minutes} minutes${drills(t.id) ? `, done ${times(drills(t.id))}` : ''}. Added ${niceDate(t.added)}.`)));
  return { el: mainPage('Topics', h('p', { class: 'lead' }, 'Each topic takes one part of the interview apart, then gets you to say your own answer.'),
    areas.map(a => h('section', {}, areas.length > 1 && h('h2', {}, a), h('ul', { class: 'topic-list' }, content.topics.filter(t => t.area === a).map(row)))),
    h('p', { class: 'fine' }, content.coming ? `More topics are being written. Next: ${content.coming}.` : 'More topics are being written.')), ground: 'sheet', tab: 'topics' };
}

const withBlanks = box => { for (const li of box.querySelectorAll('li')) if (li.textContent.includes('…')) li.replaceChildren(...blanks(li.textContent)); return box; };

/** "**2.3 Your story bank:** why it helps" becomes a link once topic 2.3 is on the site. */
function connected(text) {
  let waiting = 0;
  const items = text.split('\n').map(x => x.match(/^- \*\*(\d+\.\d+) (.+?):?\*\*:? ?(.*)$/)).filter(Boolean).map(([, id, name, why]) => { const live = findTopic(id); if (!live) waiting++; return h('li', {}, live ? h('a', { href: topicLink(id) }, h('strong', {}, name)) : h('strong', {}, name), why && `: ${why}`); });
  return [h('div', { class: 'prose' }, h('ul', {}, items)), waiting > 0 && h('p', { class: 'fine' }, waiting < items.length ? 'The ones without a link are being written.' : waiting > 1 ? 'These are being written.' : 'It is being written.')];
}

export async function topic({ params }) {
  const id = unslug(params[0]); if (!id) { go('topics'); return {}; }
  const t = await loadTopic(id), hide = ['Drill', 'Self-check', 'Connected'], done = drills(id);
  const folds = t.sections.filter(x => !hide.some(k => x.title.startsWith(k))).map(x => h('details', { class: 'fold' }, h('summary', {}, h('span', {}, x.title), icon('plus', 22)), x.title.startsWith('Phrases') ? withBlanks(render(x.text)) : render(x.text)));
  return { el: h('article', { class: 'page topic' }, backLink('#topics', 'Topics'), h('h1', { tabindex: -1 }, t.title), h('p', { class: 'lead' }, t.summary),
    h('a', { class: 'btn big', href: `${topicLink(id)}-drill` }, icon('mic', 22), `Start the drill: ${t.minutes} minutes`),
    done > 0 && h('p', { class: 'fine' }, `You have done this drill ${times(done)}.`),
    h('div', { class: 'folds' }, folds),
    h('section', { class: 'links' }, h('h2', {}, 'Connected topics'), connected(t.section('Connected').text))), ground: 'sheet', tab: 'topics' };
}

/** `ask` at the top of a topic file: the id of a question, or "any" for the one this person has answered least. */
function questionFor(t) {
  if (t.ask !== 'any') return findQuestion(t.ask);
  const n = counts(state.sessions), mine = pool(content.bank, state.me).filter(q => q.topic !== t.id); return mine.reduce((a, b) => (n[b.id] || 0) < (n[a.id] || 0) ? b : a, mine[0]);
}

/**
 * The guided drill. The kinds of step, listed in `steps` at the top of a topic file, one for each numbered line of its Drill section:
 *   do       read it and do it, with a timer
 *   write    finish the sentence in `write` three times; `pick`, if given, asks for the best of the three
 *   phrases  choose one phrase for each part, from "Phrases to borrow"
 *   take     one spoken take, not recorded, with the chosen phrases on the screen
 *   takes    two takes: one not recorded and without the phrases, then one recorded
 *   record   one recorded take
 *   listen   play back the recorded take and do the self-check
 */
export async function topicDrill({ root, params }) {
  const id = unslug(params[0]); if (!id) { go('topics'); return {}; }
  const t = await loadTopic(id), steps = drillSteps(t), bank = phraseBank(t), question = questionFor(t), back = () => { location.hash = topicLink(id).slice(1); };
  const saved = () => state.topics[id] ||= { group: null, picks: [], endings: ['', '', ''], prove: null };
  const all = steps.reduce((n, s) => n + ({ take: 1, record: 1, takes: 2 }[s.kind] || 0), 0);
  let flow = null, timer = null, last = null, said = 0; const stopTimer = () => clearInterval(timer);

  const frame = (n, kids, next) => {
    setGround('sheet'); stopTimer(); flow = null; const s = steps[n], left = h('span', { class: 'left', role: 'timer' }, clock(s.minutes * 60)), end = performance.now() + s.minutes * 60000;
    timer = setInterval(() => { const x = (end - performance.now()) / 1000; left.textContent = x > 0 ? clock(Math.ceil(x)) : 'Time to move on'; }, 250);
    root.replaceChildren(h('div', { class: 'page drill-step' }, h('header', { class: 'phase-bar' }, h('span', { class: 'phase-title' }, `Step ${n + 1} of ${steps.length}`), left, h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Leave the drill', onclick: back }, icon('close'))),
      h('h1', { tabindex: -1 }, s.name), h('p', { class: 'lead' }, s.text), ...kids, next)); root.querySelector('h1').focus({ preventScroll: true }); scrollTo(0, 0);
  };
  const nextButton = (label, fn) => h('button', { type: 'button', class: 'btn big', onclick: fn }, label);
  const label = n => { const s = steps[n]; return !s ? 'Finish' : `Next: ${/^takes?$|^record$/.test(s.kind) ? `${all === 1 ? 'your take' : `take ${said + 1}`}${s.kind === 'record' ? ', recorded' : ''}` : s.name.charAt(0).toLowerCase() + s.name.slice(1)}`; };
  const run = n => { const s = steps[n]; if (!s) return finish(); KIND[s.kind](n); };
  const on = n => nextButton(label(n + 1), () => run(n + 1));

  function write(n) {
    const mine = saved();
    const rows = mine.endings.map((v, i) => h('div', { class: `ending${t.pick ? '' : ' alone'}` }, t.pick && h('input', { type: 'radio', name: 'prove', id: `prove-${i}`, checked: mine.prove === i, 'aria-label': `Choose ending ${i + 1}`, onchange: () => update(() => { saved().prove = i; }) }),
      h('input', { type: 'text', value: v, 'aria-label': `Ending ${i + 1}`, autocomplete: 'off', oninput: e => update(() => { saved().endings[i] = e.target.value; }) })));
    frame(n, [h('fieldset', { class: 'endings' }, h('legend', {}, t.write), rows, h('p', { class: 'fine' }, t.pick ? `${t.pick} ` : '', `This stays on your ${device}.`))], on(n));
  }

  function phrases(n) {
    const box = h('div', {}), group = () => bank[saved().group] || bank[0], draw = () => {
      const mine = saved(); mine.group ??= bank.length > 1 && state.me.switching ? 1 : 0; const g = group();
      box.replaceChildren(...[bank.length > 1 && h('fieldset', { class: 'switch' }, h('legend', { class: 'hidden' }, 'Which fits you?'), bank.map((b, i) => h('label', {}, h('input', { type: 'radio', name: 'group', checked: mine.group === i, onchange: () => { update(() => { Object.assign(saved(), { group: i, picks: [] }); }); draw(); ready(); } }), h('span', {}, b.name)))),
        ...g.parts.map((p, i) => h('fieldset', { class: 'phrases' }, h('legend', {}, p.name), p.phrases.map(x => h('label', {}, h('input', { type: 'radio', name: `part-${i}`, checked: mine.picks[i] === x, onchange: () => { update(() => { saved().picks[i] = x; }); ready(); } }), h('span', {}, blanks(x))))))].filter(Boolean));
    };
    const next = on(n), ready = () => { next.disabled = group().parts.some((_, i) => !saved().picks[i]); };
    draw(); frame(n, [box], next); ready(); update(() => {});
  }

  // ---------- speaking ----------
  const openers = () => steps.some(s => s.kind === 'phrases') && saved().picks.length ? saved().picks : null;
  const speak = (mode, note, showOpeners, then) => { stopTimer(); said++; flow = speakFlow(root, { question, title: all === 1 ? 'Your take' : `Take ${said} of ${all}`, mode, think: 0, target: question.seconds, openers: openers(), showOpeners, note, onLeave: back, onDone: then }); };
  const after = (r, words, then) => { setGround('sheet'); const [from, to] = question.seconds || [];
    root.replaceChildren(h('div', { class: 'page drill-step' }, h('header', { class: 'phase-bar' }, h('span', { class: 'phase-title' }, all === 1 ? 'Done' : `Take ${said} of ${all} done`), h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Leave the drill', onclick: back }, icon('close'))),
      h('h1', { tabindex: -1 }, clock(r.seconds)), h('p', { class: 'lead' }, !from ? 'Good. Breathe out, then go again.' : r.seconds < from ? `Short. Aim for ${clock(from)} to ${clock(to)}. What else proves you fit?` : r.seconds > to ? `Long. Aim for ${clock(from)} to ${clock(to)}. What can go?` : `Good length. It is inside ${clock(from)} to ${clock(to)}.`),
      nextButton(words, then))); root.querySelector('h1').focus({ preventScroll: true }); };
  const recorded = then => speak('audio', said + 1 === all && all > 1 ? 'This one is recorded. It is the last take.' : 'This one is recorded.', false, async r => { last = { r, ...await keep('topic', question, r, { topic: id, step: r.blob ? 2 : 1, checks: selfCheck().map(() => null), self: true }) }; then(); });
  const take = n => speak('none', openers() ? 'Stand up. Your phrases stay on the screen this time.' : 'Stand up. This one is not recorded.', true, r => after(r, label(n + 1), () => run(n + 1)));
  const takes = n => speak('none', openers() ? 'Same phrases, but they will not be on the screen. Say the middle in fresh words.' : 'Say it in fresh words.', false, r => after(r, `Next: take ${said + 1}, recorded`, () => recorded(() => run(n + 1))));

  // ---------- looking back ----------
  const selfCheck = () => t.section('Self-check').text.split('\n').filter(x => x.startsWith('- ')).map(x => x.slice(2));
  function listen(n) {
    if (!last) return run(n + 1); const { r, session, rec } = last, pl = rec && player(rec), checks = selfCheck();
    if (question.seconds && /^Did I finish between/.test(checks[0])) session.checks[0] = r.seconds >= question.seconds[0] && r.seconds <= question.seconds[1];
    touch(session, { checks: [...session.checks] });
    frame(n, [pl || (r.typed ? h('blockquote', { class: 'typed-answer' }, r.typed) : null), question.seconds && lengthLine(r.seconds, question.seconds), yesNo(checks, session.checks, c => touch(session, { checks: [...c] })), rec && downloadButton(rec, question)].filter(Boolean),
      nextButton(label(n + 1), () => { pl?.stop(); run(n + 1); }));
  }
  function finish() {
    stopTimer(); setGround('sky'); const drill = t.section('Drill').text, line = name => { const x = drill.match(new RegExp(`\\*\\*${name}[.:]\\*\\* (.+)`))?.[1]; return x && x.charAt(0).toUpperCase() + x.slice(1); }, stop = line('Stop here'), tomorrow = line('Tomorrow');
    root.replaceChildren(h('div', { class: 'phase ready' }, h('div', { class: 'phase-mid' }, h('h1', { class: 'question', tabindex: -1 }, 'Stop here.'), stop && h('p', { class: 'lead' }, stop), tomorrow && h('p', { class: 'lead' }, h('b', {}, 'Tomorrow: '), tomorrow.charAt(0).toLowerCase() + tomorrow.slice(1))),
      h('div', { class: 'phase-end' }, h('a', { class: 'btn big', href: '#today' }, 'Back to today')))); root.querySelector('h1').focus({ preventScroll: true });
  }

  const KIND = { do: n => frame(n, [], on(n)), write, phrases, take, takes, record: n => recorded(() => run(n + 1)), listen };
  run(0);
  return { leave: () => { stopTimer(); flow?.cleanUp(); } };
}
