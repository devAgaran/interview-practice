// Looking back at an answer: the three checks, and the score sheet.
// The sheet follows a real interviewer's rating form: "choose only one", with 1, 3 and 5 described
// and 2 and 4 left for "in between".
import { h, icon } from '../ui.js';
import { content } from '../content.js';

export const CHECKS = {
  daily: ['Did I start speaking within five seconds?', 'Did I finish every sentence I started?', 'When I lost the thread, did I pause in silence instead of filling or restarting?'],
  file: ['Did I start speaking by 0:20 on the recording?', 'Did I finish every sentence I started?', 'When I lost the thread, did I pause in silence instead of filling or restarting?'],
};

let n = 0;
/** Yes or no boxes for a list of questions. `answers` is changed in place. */
export function yesNo(questions, answers, onChange) {
  return h('ol', { class: 'checks' }, questions.map((q, i) => {
    const name = `check-${++n}`, last = i === questions.length - 1 && q.startsWith('When I lost');
    return h('li', {}, h('fieldset', {}, h('legend', {}, q, last && h('small', {}, 'If you never lost it, choose yes.')),
      h('div', { class: 'yesno' }, [[true, 'Yes', 'tick'], [false, 'No', 'cross']].map(([v, label, pic]) => h('label', {}, h('input', { type: 'radio', name, checked: answers[i] === v, onchange: () => { answers[i] = v; onChange?.(answers); } }), h('span', {}, h('span', { class: 'box' }, icon(`pen-${pic}`)), label))))));
  }));
}

/** One box to tick, with a label and an optional line below it. */
export const tickBox = (label, on, onChange, more) => h('label', { class: 'tick-box' }, h('input', { type: 'checkbox', checked: on, onchange: e => onChange(e.target.checked) }), h('span', { class: 'box' }, icon('pen-tick')), h('span', {}, more ? h('b', {}, label) : label, more && h('small', {}, more)));

/** The score sheet for one answer. @param {{tag: string, future?: boolean, value?: number, onPick: (n: number) => void}} o */
export function scoreSheet({ tag, future, value, onPick }) {
  const { scale, questions, all } = content.rubric, about = tag === 'All' ? all : questions[tag], name = `score-${++n}`, answers = future ? about.future : about.answers;
  const row = (score, label, body) => h('label', { class: `mark${body ? '' : ' between'}` }, h('input', { type: 'radio', name, value: score, checked: value === score, onchange: () => onPick(score) }), h('span', { class: 'box' }, icon('pen-tick')), h('span', { class: 'mark-no' }, String(score)), h('span', { class: 'mark-text' }, h('b', {}, label), body));
  const rows = [];
  scale.forEach((step, i) => {
    rows.push(row(step.score, step.name, h('span', {}, step.text)));
    if (answers) rows.push(h('details', { class: 'mark-example' }, h('summary', {}, icon('open', 16), `Hear what a ${step.score} says`), h('blockquote', {}, answers[step.score])));
    if (i < scale.length - 1) rows.push(row(step.score + 1, 'In between'));
  });
  return h('section', { class: 'sheet' }, h('dl', { class: 'sheet-head' }, h('dt', {}, 'Question'), h('dd', {}, about.name), h('dt', {}, 'Listening for'), h('dd', {}, about.listens), answers && !future && [h('dt', {}, 'Examples'), h('dd', {}, `${about.speaker}, answering “${about.example}”`)]),
    h('fieldset', { class: 'marks' }, h('legend', {}, h('b', {}, 'Score'), ' Choose only one: the closest to your answer.'), rows),
    h('p', { class: 'fine' }, 'Score the evidence, not your English. A small grammar slip does not lower it.'));
}

export const checkMarks = checks => h('span', { class: 'ticks', role: 'img', 'aria-label': checks?.some(c => c !== null) ? `Checks: ${checks.map(c => c === null ? 'not answered' : c ? 'yes' : 'no').join(', ')}` : 'Checks not answered' }, (checks || []).map(c => h('i', { class: c === null ? 'none' : c ? 'yes' : 'no' }, c === null ? null : icon(c ? 'tick' : 'cross', 15))));
