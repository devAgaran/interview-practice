// How to use the site, for someone who has just arrived. The words are in content/guide.md.
import { h, icon } from '../ui.js';
import { loadGuide, render } from '../content.js';
import { page, backLink, TABS } from '../shell.js';

/** "**Today:** what it is for" becomes a row with the same picture as in the bottom bar. */
function tabRows(text) {
  const says = Object.fromEntries([...text.matchAll(/^- \*\*(.+?):\*\* (.+)$/gm)].map(([, name, what]) => [name, what.charAt(0).toUpperCase() + what.slice(1)]));
  return h('ul', { class: 'tab-rows' }, TABS.map(([id, name]) => h('li', {}, h('a', { href: `#${id}` }, icon(id, 28), h('span', {}, h('b', {}, name), says[name]), icon('open', 20)))));
}

export async function guide() {
  const g = await loadGuide();
  return { el: page(g.title, h('p', { class: 'lead' }, g.summary),
    g.sections.map(x => h('section', {}, h('h2', {}, x.title), x.title === 'The four tabs' ? tabRows(x.text) : render(x.text))),
    h('a', { class: 'btn big', href: '#drill' }, icon('mic', 22), 'Speak today’s answer'), backLink('#today', 'Back to today')), ground: 'sheet', tab: null };
}
