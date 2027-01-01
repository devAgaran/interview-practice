// Choose a ladder step and a question.
import { h, icon, times, niceDate } from '../ui.js';
import { content, tagName } from '../content.js';
import { state, update } from '../store.js';
import { pool, counts } from '../rules.js';
import { mainPage, go, backLink } from '../shell.js';
import { tickBox } from './marking.js';

const lower = x => x.charAt(0).toLowerCase() + x.slice(1);

export async function practise({ params }) {
  const only = params[0], n = counts(state.sessions), mine = pool(content.bank, state.me);
  const last = {}; for (const x of state.sessions) last[x.q] = x.day;
  const ready = content.ladder.steps.filter(x => x.ready), later = content.ladder.steps.filter(x => !x.ready);

  const ladder = h('fieldset', { class: 'ladder' }, h('legend', {}, 'How much pressure?'),
    ready.map(x => h('label', {}, h('input', { type: 'radio', name: 'step', checked: x.step === state.step, onchange: () => update(st => { st.step = x.step; st.stepSince = new Date().toISOString(); }) }), h('span', { class: 'rung' }, String(x.step)), h('span', {}, h('b', {}, x.name), h('small', {}, x.text)))),
    h('details', {}, h('summary', {}, icon('open', 16), 'How the ladder works'), h('p', {}, content.ladder.rule), h('p', {}, `Steps ${later[0].step} to ${later.at(-1).step} are not built yet: ${later.map(x => lower(x.name)).join('; ')}.`)));

  const row = q => h('li', {}, h('a', { href: `#ask-${q.id.replaceAll('.', '-')}` }, h('span', {}, q.text, h('small', {}, n[q.id] ? `Spoken ${times(n[q.id])}, last on ${niceDate(last[q.id])}` : 'Not spoken yet')), icon('open', 20)));
  const pick = from => h('button', { type: 'button', class: 'btn big', onclick: () => {
    const least = Math.min(...from.map(q => n[q.id] || 0)), few = from.filter(q => (n[q.id] || 0) === least);
    go(`ask-${few[Math.floor(Math.random() * few.length)].id.replaceAll('.', '-')}`);
  } }, 'Pick one for me');

  // One bough of the tree: what the interviewer is listening for, and its questions.
  if (only) {
    const tag = only.toUpperCase(), some = mine.filter(q => q.tag === tag), step = content.ladder.steps.find(x => x.step === state.step);
    return { el: h('div', { class: 'page' }, backLink('#practise', 'Every question'), h('h1', { tabindex: -1 }, tagName(tag)), h('p', { class: 'lead' }, `The interviewer listens for ${lower(content.rubric.questions[tag].listens)}`),
      pick(some), h('p', { class: 'fine' }, `You are on step ${step.step} of the ladder: ${lower(step.name)}. `, h('a', { href: '#practise' }, 'Change it')), h('ul', { class: 'questions' }, some.map(row))), ground: 'sheet', tab: 'practise' };
  }

  const el = mainPage('Practise', ladder, pick(mine),
    ['All', 'Q1', 'Q2', 'Q3'].map(tag => { const some = mine.filter(q => q.tag === tag); return some.length ? h('section', { class: 'group' }, h('h2', {}, tagName(tag)), h('ul', { class: 'questions' }, some.map(row))) : null; }),
    h('fieldset', { class: 'mine' }, h('legend', {}, 'Questions for you'),
      tickBox('I’m changing careers', state.me.switching, on => { update(st => { st.me.switching = on; }); redraw(); }, 'Adds the question about why.'),
      content.bank.fields.map(f => tickBox(`${f.name} jobs`, state.me.fields.includes(f.id), on => { update(st => { st.me.fields = on ? [...st.me.fields, f.id] : st.me.fields.filter(x => x !== f.id); }); redraw(); }, f.note)),
      h('p', { class: 'fine' }, 'Everything else here suits any job. More fields will be added.')));
  const redraw = async () => { const y = scrollY, fresh = await practise({ params }); el.replaceWith(fresh.el); scrollTo(0, y); };
  return { el, ground: 'sheet', tab: 'practise' };
}
