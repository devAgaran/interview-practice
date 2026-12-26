// The list of topics, one topic page, and the guided drill at the heart of a topic.
import { h, icon, clock, times, device } from '../ui.js';
import { content, loadTopic, render, phraseBank, drillSteps, tagName, blanks } from '../content.js';
import { state, update } from '../store.js';
import { page, backLink, setGround, go } from '../shell.js';
import { speakFlow } from './speak.js';
import { yesNo } from './marking.js';
import { keep, touch, downloadButton, lengthLine } from './drill.js';
import { player } from '../player.js';

const slug = id => id.replaceAll('.', '-'), unslug = x => content.topics.find(t => slug(t.id) === x)?.id;

export async function topics() {
  const all = await Promise.all(content.topics.map(t => loadTopic(t.id)));
  return { el: page('Topics', h('p', { class: 'lead' }, 'Each topic takes one interview question apart, then gets you to say your own answer.'),
    h('ul', { class: 'topic-list' }, all.map(t => h('li', {}, h('a', { href: `#topic-${slug(t.id)}` }, h('h2', {}, t.title), h('p', {}, t.summary), h('small', {}, `${tagName(t.tag)}. Drill: ${t.minutes} minutes.`))))),
    h('p', { class: 'fine' }, 'This is the first topic. The next ones are about speaking under pressure in a second language, and about recovering when your mind goes blank.')), ground: 'sheet', tab: 'topics' };
}

const withBlanks = box => { for (const li of box.querySelectorAll('li')) if (li.textContent.includes('…')) li.replaceChildren(...blanks(li.textContent)); return box; };

export async function topic({ params }) {
  const id = unslug(params[0]); if (!id) { go('topics'); return {}; }
  const t = await loadTopic(id), hide = ['Drill', 'Self-check', 'Connected'];
  const done = state.sessions.filter(s => s.kind === 'topic' && s.topic === id).length;
  const folds = t.sections.filter(x => !hide.some(k => x.title.startsWith(k))).map(x => h('details', { class: 'fold' }, h('summary', {}, h('span', {}, x.title), icon('plus', 22)), x.title.startsWith('Phrases') ? withBlanks(render(x.text)) : render(x.text)));
  return { el: h('article', { class: 'page topic' }, backLink('#topics', 'Topics'), h('h1', { tabindex: -1 }, t.title), h('p', { class: 'lead' }, t.summary),
    h('a', { class: 'btn big', href: `#topic-${slug(id)}-drill` }, icon('mic', 22), `Start the drill: ${t.minutes} minutes`),
    done > 0 && h('p', { class: 'fine' }, `You have done this drill ${times(done)}.`),
    h('div', { class: 'folds' }, folds),
    h('section', { class: 'links' }, h('h2', {}, 'Connected topics'), render(t.section('Connected').text.replace(/\*\*\d+\.\d+ /g, '**')), h('p', { class: 'fine' }, 'These are being written.'))), ground: 'sheet', tab: 'topics' };
}

/** Five steps: the advert, the phrases, take 1, takes 2 and 3, listen. */
export async function topicDrill({ root, params }) {
  const id = unslug(params[0]); if (!id) { go('topics'); return {}; }
  const t = await loadTopic(id), steps = drillSteps(t), bank = phraseBank(t), question = content.bank.questions.find(q => q.topic === id), back = () => go(`topic-${slug(id)}`);
  const saved = () => state.topics[id] ||= { group: null, picks: [], endings: ['', '', ''], prove: null };
  let flow = null, timer = null, last = null; const stopTimer = () => clearInterval(timer);

  const frame = (n, kids, next) => {
    setGround('sheet'); stopTimer(); flow = null; const s = steps[n], left = h('span', { class: 'left', role: 'timer' }, clock(s.minutes * 60)), end = performance.now() + s.minutes * 60000;
    timer = setInterval(() => { const x = (end - performance.now()) / 1000; left.textContent = x > 0 ? clock(Math.ceil(x)) : 'Time to move on'; }, 250);
    root.replaceChildren(h('div', { class: 'page drill-step' }, h('header', { class: 'phase-bar' }, h('span', { class: 'phase-title' }, `Step ${n + 1} of ${steps.length}`), left, h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Leave the drill', onclick: back }, icon('close'))),
      h('h1', { tabindex: -1 }, s.name), h('p', { class: 'lead' }, s.text), ...kids, next)); root.querySelector('h1').focus({ preventScroll: true }); scrollTo(0, 0);
  };
  const nextButton = (label, fn) => h('button', { type: 'button', class: 'btn big', onclick: fn }, label);

  function advert() {
    const mine = saved();
    const rows = mine.endings.map((v, i) => h('div', { class: 'ending' }, h('input', { type: 'radio', name: 'prove', id: `prove-${i}`, checked: mine.prove === i, 'aria-label': `I can prove ending ${i + 1} best`, onchange: () => update(() => { saved().prove = i; }) }),
      h('input', { type: 'text', value: v, 'aria-label': `Ending ${i + 1}`, autocomplete: 'off', oninput: e => update(() => { saved().endings[i] = e.target.value; }) })));
    frame(0, [h('fieldset', { class: 'endings' }, h('legend', {}, 'They are looking for someone who…'), rows, h('p', { class: 'fine' }, `Mark the circle beside the one you can prove best. This stays on your ${device}.`))], nextButton('Next: your phrases', phrases));
  }

  function phrases() {
    const box = h('div', {}), draw = () => {
      const mine = saved(); mine.group ??= state.me.switching ? 1 : 0; const g = bank[mine.group];
      box.replaceChildren(h('fieldset', { class: 'switch' }, h('legend', { class: 'hidden' }, 'Which fits you?'), bank.map((b, i) => h('label', {}, h('input', { type: 'radio', name: 'group', checked: mine.group === i, onchange: () => { update(() => { Object.assign(saved(), { group: i, picks: [] }); }); draw(); } }), h('span', {}, b.name)))),
        ...g.parts.map((p, i) => h('fieldset', { class: 'phrases' }, h('legend', {}, p.name), p.phrases.map(x => h('label', {}, h('input', { type: 'radio', name: `part-${i}`, checked: mine.picks[i] === x, onchange: () => { update(() => { saved().picks[i] = x; }); ready(); } }), h('span', {}, blanks(x)))))));
    };
    const go2 = nextButton('Next: take 1', take1), ready = () => { const m = saved(); go2.disabled = bank[m.group ?? 0].parts.some((_, i) => !m.picks[i]); };
    draw(); frame(1, [box], go2); ready(); update(() => {});
  }

  const openers = () => saved().picks;
  const say = (title, mode, note, then, showOpeners) => { stopTimer(); flow = speakFlow(root, { question, title, mode, think: 0, target: question.seconds, openers: openers(), showOpeners, note, onLeave: back, onDone: then }); };
  const count = (n, r, then) => { setGround('sheet'); const [from, to] = question.seconds;
    root.replaceChildren(h('div', { class: 'page drill-step' }, h('header', { class: 'phase-bar' }, h('span', { class: 'phase-title' }, `Take ${n} of 3 done`), h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Leave the drill', onclick: back }, icon('close'))),
      h('h1', { tabindex: -1 }, clock(r.seconds)), h('p', { class: 'lead' }, r.seconds < from ? `Short. Aim for ${clock(from)} to ${clock(to)}. What else proves you fit?` : r.seconds > to ? `Long. Aim for ${clock(from)} to ${clock(to)}. What can go?` : `Good length. It is inside ${clock(from)} to ${clock(to)}.`),
      nextButton(n === 1 ? 'Next: take 2' : 'Next: take 3, recorded', then))); root.querySelector('h1').focus({ preventScroll: true }); };
  const take1 = () => say('Take 1 of 3', 'none', 'Stand up. Your three starts stay on the screen this time.', r => count(1, r, take2), true);
  const take2 = () => say('Take 2 of 3', 'none', 'Same three starts, but they will not be on the screen. Say the middle in fresh words.', r => count(2, r, take3), false);
  const take3 = () => say('Take 3 of 3', 'audio', 'This one is recorded. It is the last take.', async r => { last = { r, ...await keep('topic', question, r, { topic: id, step: r.blob ? 2 : 1, checks: [null, null, null], self: true }) }; listen(); }, false);

  function listen() {
    const { r, session, rec } = last, pl = rec && player(rec), checks = t.section('Self-check').text.split('\n').filter(x => x.startsWith('- ')).map(x => x.slice(2));
    if (question.seconds) session.checks[0] = r.seconds >= question.seconds[0] && r.seconds <= question.seconds[1];
    touch(session, { checks: [...session.checks] });
    frame(4, [pl || (r.typed ? h('blockquote', { class: 'typed-answer' }, r.typed) : null), lengthLine(r.seconds, question.seconds), yesNo(checks, session.checks, c => touch(session, { checks: [...c] })), rec && downloadButton(rec, question)],
      nextButton('Finish', () => { pl?.stop(); finish(); }));
  }
  function finish() {
    stopTimer(); setGround('sky'); const stop = t.section('Drill').text.match(/\*\*Stop here\.\*\* (.+)/)?.[1];
    root.replaceChildren(h('div', { class: 'phase ready' }, h('div', { class: 'phase-mid' }, h('h1', { class: 'question', tabindex: -1 }, 'Stop here.'), h('p', { class: 'lead' }, stop), h('p', { class: 'lead' }, 'Tomorrow, do one take on video with the timer showing. That is step 3 of the ladder.')),
      h('div', { class: 'phase-end' }, h('a', { class: 'btn big', href: '#today' }, 'Back to today')))); root.querySelector('h1').focus({ preventScroll: true });
  }
  advert();
  return { leave: () => { stopTimer(); flow?.cleanUp(); } };
}
