// Starts the site and moves between pages. Every page has a plain #name, so Back works as people expect.
import { h } from './ui.js';
import { load } from './store.js';
import { loadContent } from './content.js';
import { setGround, setGuard, getGuard, tabs } from './shell.js';
import { today } from './views/today.js';
import { daily, askOne } from './views/drill.js';
import { practise } from './views/practise.js';
import { topics, topic, topicDrill } from './views/topics.js';
import { baseline } from './views/baseline.js';
import { progress } from './views/progress.js';
import { about } from './views/about.js';

const ROUTES = [[/^(?:today)?$/, today], [/^practise(?:-(q[123]))?$/, practise], [/^topics$/, topics], [/^topic-(\d+-\d+)$/, topic], [/^progress$/, progress], [/^about$/, about],
  // These four fill the screen themselves and change it as they go.
  [/^drill$/, daily, true], [/^ask-([\w-]+)$/, askOne, true], [/^topic-(\d+-\d+)-drill$/, topicDrill, true], [/^baseline$/, baseline, true]];

const root = document.getElementById('app'); let leave = null, here = null, turn = 0;
const name = () => decodeURIComponent(location.hash.slice(1));

async function show() {
  const to = name(), mine = ++turn; try { leave?.(); } catch (e) { console.error(e); } leave = null; setGuard(null); here = to;   // tidying up the old page must never block the new one
  const [match, view, fills] = ROUTES.map(([r, v, full]) => [to.match(r), v, full]).find(([m]) => m) || [[''], today];
  const main = h('main', { id: 'main' });
  try {
    if (fills) { root.replaceChildren(main); root.classList.remove('with-tabs'); }
    const v = await view({ root: main, params: match.slice(1) }); if (mine !== turn) { v?.leave?.(); return; }
    leave = v.leave || null;
    if (v.el) { main.append(v.el); setGround(v.ground); root.replaceChildren(main, tabs(v.tab)); root.classList.add('with-tabs'); }
  } catch (e) { console.error(e); if (mine === turn) trouble(); return; }
  if (!main.contains(document.activeElement)) main.querySelector('h1')?.focus({ preventScroll: true });
  scrollTo(0, 0); document.title = titleFor(main, to);
}
const titleFor = (main, to) => { const t = main.querySelector('h1')?.textContent; return t && to && to !== 'today' ? `${t} – Interview Practice` : 'Interview Practice'; };

function trouble() {
  setGround('sheet');
  root.replaceChildren(h('main', { class: 'page' }, h('h1', { tabindex: -1 }, 'The questions did not load'), h('p', { class: 'lead' }, 'Check your connection, then try again. Your saved progress is safe.'), h('button', { type: 'button', class: 'btn big', onclick: start }, 'Try again')));
}

addEventListener('hashchange', async () => {
  if (name() === here) return;
  const guard = getGuard(); if (!guard) return show();
  const to = location.hash; history.pushState(null, '', `#${here}`);   // stay here until the answer is known
  if (await guard()) { history.replaceState(null, '', to || '#today'); show(); }
});
// Closing the tab in the middle of an answer: let the browser ask first.
addEventListener('beforeunload', e => { if (getGuard()) e.preventDefault(); });
addEventListener('progress-changed', () => { if (!getGuard()) show(); });

async function start() {
  root.replaceChildren(); load();
  try { await loadContent(); } catch (e) { console.error(e); trouble(); return; }
  show();
}
start();

try { if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('sw.js').catch(() => { /* not offered here; the site works without it */ }); }
catch { /* some frames refuse even the question */ }
