import { h, device } from '../ui.js';
import { content } from '../content.js';
import { page, backLink } from '../shell.js';

export async function about() {
  return { el: page('About this site',
    h('p', { class: 'lead' }, 'A place to practise interview answers aloud, a little every day, until they come without panic.'),
    h('h2', {}, 'Your privacy'), h('p', {}, `There is no account. Your recordings, scores and notes stay in this browser on this ${device}. They are never uploaded. If you clear the browser’s data they are gone, so save a copy from the Progress page now and then.`),
    h('h2', {}, 'What it is based on'), h('p', {}, 'The trust tree is a teaching model. The 1, 3 and 5 examples on the score sheet follow how structured interviews are marked: written examples show what each score looks like. The pressure ladder and the three checks are our own design and are still being checked against research. Topic pages list their sources and say which parts are only our reasoning.'),
    h('h2', {}, 'What it is not'), h('p', {}, 'It is not a treatment. If you also get stuck on sounds or words when you are relaxed, or if fear stops you going to interviews at all, a speech therapist or a doctor will help more than this site.'),
    h('h2', {}, 'The daily lines'), h('p', {}, 'The English is our own wording. Each line was checked against the page linked here.'),
    h('ul', { class: 'sources' }, content.lines.map(l => h('li', {}, h('a', { href: encodeURI(l.src), target: '_blank', rel: 'noopener' }, l.from), l.ta && [': ', h('span', { lang: 'ta', class: 'ta' }, l.ta.join(' '))]))),
    h('h2', {}, 'Made with'), h('p', {}, 'Typefaces: Anek Latin by Ek Type and Tiro Tamil by Tiro Typeworks, both under the SIL Open Font License. Text files are read with Marked, under the MIT licence.'),
    backLink('#today', 'Back to today')), ground: 'sheet', tab: null };
}
