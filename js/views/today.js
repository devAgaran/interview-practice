// Home: the tree above ground, today's question below it.
import { h, icon, clock, plural, niceDate, bigness } from '../ui.js';
import { content, tagName, topicLink } from '../content.js';
import { state } from '../store.js';
import { localDay, addDays, todaysQuestion, doneToday, practiceDays, lineFor, pool, counts, TAGS } from '../rules.js';
import { tree } from '../tree.js';
import { helpLink } from '../shell.js';

/** A couplet has two lines, of four words and three. Set it a little smaller to keep each on one line. If that would make it hard to read, let the line run over with an indent, as printed verse does. */
function keepLines(el) {
  const SMALLEST = 15;
  const fit = () => {
    el.style.fontSize = ''; el.classList.remove('turn'); const room = el.clientWidth, need = Math.max(...[...el.children].map(x => x.scrollWidth)); if (!room || need <= room) return;
    const size = Math.floor(parseFloat(getComputedStyle(el).fontSize) * room / need * 10) / 10; if (size >= SMALLEST) el.style.fontSize = `${size}px`; else el.classList.add('turn');
  };
  let w = 0; new ResizeObserver(() => { if (el.clientWidth !== w) { w = el.clientWidth; fit(); } }).observe(el); document.fonts?.load('16px "Tiro Tamil"', el.textContent).then(fit, () => {});
}

export function dailyLine(line) {
  const ta = line.ta && h('p', { lang: 'ta', class: 'ta' }, line.ta.map(x => h('span', {}, x)));
  if (ta) keepLines(ta);
  return h('figure', { class: 'line' }, ta, h('p', { class: line.ta ? 'en' : 'en only' }, line.en), h('figcaption', {}, line.from));
}

export async function today() {
  const day = localDay(), mine = pool(content.bank, state.me), n = counts(state.sessions), q = todaysQuestion(content.bank, state, day), done = doneToday(state, day), days = practiceDays(state);
  const said = tag => mine.filter(x => x.tag === tag && n[x.id]).length, of = tag => mine.filter(x => x.tag === tag).length, total = mine.filter(x => n[x.id]).length;
  const t = tree({ questions: mine, sessions: state.sessions, day, label: `The trust tree. ${total} of ${mine.length} questions answered aloud so far.` });
  const firstVisit = !state.sessions.length && !state.baselines.length;   // until the first answer, the guide gets a button of its own
  const run = state.baselines[0], next = content.topics.find(x => !state.sessions.some(y => y.kind === 'topic' && y.topic === x.id)) || content.topics.at(-1);   // the first topic whose drill is not done yet
  const el = h('div', { class: 'home' },
    h('div', { class: 'land' },
      h('header', { class: 'home-bar' }, h('span', { class: 'site' }, 'Interview Practice'), h('span', { class: 'home-links' }, days > 0 && h('a', { href: '#progress' }, plural(days, 'day'), ' practised'), helpLink())),
      h('nav', { class: 'three', 'aria-label': 'The three trust questions' }, TAGS.map(tag => h('a', { href: `#practise-${tag.toLowerCase()}` }, h('b', {}, tagName(tag)), h('span', {}, `${said(tag)} of ${of(tag)} spoken`)))),
      t.svg),
    h('section', { class: 'soil', 'aria-labelledby': 'q-title' },
      h('h2', { id: 'q-title' }, done ? 'Done for today' : 'Today’s question'),
      h('p', { class: `question ${bigness(q.text)}` }, q.text),
      done ? h('p', { class: 'fine' }, done.mode === 'typed' ? 'You typed your answer.' : `You spoke for ${clock(done.seconds)}.`, ' A new question comes tomorrow.') : null,
      done ? h('a', { class: 'btn big quiet', href: '#practise' }, 'Practise another') : h('a', { class: 'btn big', href: '#drill' }, icon('mic', 22), 'Speak your answer'),
      firstVisit && h('a', { class: 'btn quiet', href: '#guide' }, 'New here? How to use this site'),
      dailyLine(lineFor(content.lines, state, day))),
    h('div', { class: 'below' },
      !run?.finished && h('section', {}, h('h2', {}, run ? 'Your day 1 is not finished' : 'Record your day 1'),
        h('p', {}, run ? 'Pick up where you stopped.' : 'Answer six questions once now and once on day 30, and hear the change. Do it before you practise much. It takes about 20 minutes.'),
        h('a', { class: 'btn quiet', href: '#baseline' }, run ? 'Go on with day 1' : 'Record day 1')),
      run?.finished && h('section', {}, h('h2', {}, `Day 30 is ${niceDate(addDays(localDay(new Date(run.started)), 30), true)}`), h('p', {}, 'You answer the same six questions again on that day. Until then, don’t practise them.'), h('a', { class: 'btn quiet', href: '#baseline' }, 'See your day 1 scores')),
      h('section', {}, h('h2', {}, 'Learn one topic properly'), h('p', {}, h('b', {}, next.title), h('br'), next.summary, ` The drill takes ${next.minutes} minutes.`), h('a', { class: 'btn quiet', href: topicLink(next.id) }, 'Open the topic')),
      h('section', { class: 'explain' }, h('h2', {}, 'What the tree means'),
        h('p', {}, 'Every interviewer is deciding one thing: can I trust this person? That is the trunk. It splits into three questions, and every answer you give is evidence for one of them. The root is seeing it from their side.'),
        h('p', {}, 'Each shoot is a question. It opens when you have answered aloud. New shoots are copper, like a mango tree’s, and turn green after a week.'),
        h('p', { class: 'fine' }, 'The tree is a teaching model, not a research finding. ', h('a', { href: '#about' }, 'About this site')))));
  return { el, ground: 'sky', tab: 'today' };
}
