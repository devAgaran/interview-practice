// Loads the content files. No question, topic or proverb is written in the page code.
import { marked } from './vendor/marked.esm.js';

async function file(path, as) {
  // no-cache: always check for a newer copy first. The service worker steps in when there is no connection.
  const r = await fetch(path, { cache: 'no-cache' }); if (!r.ok) throw new Error(`${path}: ${r.status}`); return r[as]();
}

// Straight quotes are easy to type in the content files. On the page they are set properly.
const curl = x => x.replace(/(^|[\s([{—–/>*])"/g, '$1“').replace(/"/g, '”').replace(/(^|[\s([{“])'/g, '$1‘').replace(/'/g, '’');
const curlAll = (x, key) => typeof x === 'string' ? (key === 'src' || key === 'id' ? x : curl(x)) : Array.isArray(x) ? x.map(y => curlAll(y)) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, curlAll(v, k)])) : x;

export const content = {};
export async function loadContent() {
  const [bank, baseline, rubric, ladder, lines, topics] = await Promise.all(['questions', 'baseline', 'rubric', 'ladder', 'daily-lines', 'topics'].map(n => file(`content/${n}.json`, 'json')));
  Object.assign(content, curlAll({ bank, baseline, rubric, ladder, lines: lines.lines, topics: topics.topics, coming: topics.next }));
}

export const tagName = tag => (tag === 'All' ? content.rubric.all : tag === 'Root' ? content.rubric.root : content.rubric.questions[tag]).name;
export const findTopic = id => content.topics.find(t => t.id === id);
export const topicLink = id => `#topic-${id.replaceAll('.', '-')}`;
export const findQuestion = id => content.bank.questions.find(q => q.id === id) || content.baseline.questions.find(q => q.id === id);

/** The fields at the top of a topic file. Only the simple forms the topic files use. */
function fields(text) {
  const out = {};
  for (const line of text.split('\n')) {
    const m = line.match(/^([a-z]+):\s*(.*)$/i); if (!m) continue; const v = m[2].trim();
    out[m[1]] = v.startsWith('[') ? v.slice(1, -1).split(',').map(x => x.trim().replace(/^"|"$/g, '')).filter(Boolean) : v.replace(/^"|"$/g, '');
  }
  return out;
}

/** One topic file: the fields at the top, then its sections. Straight quotes in the file become proper ones. */
export function parseTopic(text) {
  const [, head, raw] = text.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/), body = curl(raw);
  const sections = body.split(/^## /m).slice(1).map(part => { const cut = part.indexOf('\n'); return { title: part.slice(0, cut).trim(), text: part.slice(cut + 1).trim() }; });
  return { ...curlAll(fields(head)), sections, section: t => sections.find(x => x.title.startsWith(t)) };
}
const cache = new Map();
export async function loadTopic(id) {
  if (!cache.has(id)) cache.set(id, parseTopic(await file(`content/topics/${findTopic(id).file}`, 'text')));
  return cache.get(id);
}

let guideText = null;
/** How to use the site: a title, a summary and a few short sections. */
export async function loadGuide() { return guideText ||= parseTopic(await file('content/guide.md', 'text')); }

/** Markdown from our own content files to HTML. Wide tables become stacked rows on a phone. */
export function render(md) {
  const box = document.createElement('div'); box.className = 'prose'; box.innerHTML = marked.parse(md, { gfm: true });
  for (const t of box.querySelectorAll('table')) {
    const heads = [...t.querySelectorAll('thead th')].map(x => x.textContent);
    if (heads.length > 3) { t.classList.add('stack'); for (const row of t.querySelectorAll('tbody tr')) [...row.cells].forEach((c, i) => { c.dataset.label = heads[i]; if (!c.textContent.trim()) c.classList.add('empty'); }); }
    const wrap = document.createElement('div'); wrap.className = 'table'; t.replaceWith(wrap); wrap.append(t);
  }
  for (const a of box.querySelectorAll('a[href^="http"]')) { a.target = '_blank'; a.rel = 'noopener'; }
  return box;
}

/** Dots in a phrase stand for the user's own words. Show them as blanks, like a printed form. */
export function blanks(text) {
  const out = []; text.split('…').forEach((x, i) => { if (i) { const b = document.createElement('span'); b.className = 'blank'; b.setAttribute('role', 'img'); b.setAttribute('aria-label', 'blank'); out.push(b); } if (x) out.push(x); }); return out;
}

/** Three phrases for each part, read from the "Phrases to borrow" section: ### who (left out when the phrases suit everyone), **part**, - phrase. */
export function phraseBank(topic) {
  const out = []; let who, part;
  for (const line of (topic.section('Phrases')?.text || '').split('\n')) {
    let m; if ((m = line.match(/^### (.+)/))) { who = { name: m[1], parts: [] }; out.push(who); part = null; }
    else if ((m = line.match(/^\*\*(.+?)\*\*$/))) { if (!who) { who = { name: null, parts: [] }; out.push(who); } part = { name: m[1], phrases: [] }; who.parts.push(part); }
    else if (part && (m = line.match(/^- (.+)/))) part.phrases.push(m[1]);
    else if (/^\*\*Is it/.test(line)) break;
  }
  return out;
}

/** The numbered steps of a topic's drill: what kind of step it is (from `steps` at the top of the file), minutes, name and what to do. */
export function drillSteps(topic) {
  return [...topic.section('Drill').text.matchAll(/^\d+\. \*\*(\d+) minutes?\. (.+?)\*\* (.+)$/gm)].map((m, i) => ({ kind: topic.steps[i], minutes: +m[1], name: m[2].replace(/\.$/, ''), text: m[3] }));
}
