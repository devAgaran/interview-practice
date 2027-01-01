// The frame around every page: ground colour, bottom bar, moving between pages.
import { h, icon } from './ui.js';

const THEME = { sky: ['#F4B223', '#17382B'], earth: ['#14432F', '#0A1712'], sheet: ['#FFFFFF', '#0E1D16'] };

/** Colours the whole screen, and the phone's own bars with it. */
export function setGround(name) {
  document.documentElement.dataset.ground = name;
  document.querySelectorAll('meta[name="theme-color"]').forEach((m, i) => m.setAttribute('content', THEME[name][i]));
}

let guard = null;
/** While an answer is being spoken, leaving needs a yes. `fn` resolves to true when it is all right to go. */
export const setGuard = fn => { guard = fn; };
export const getGuard = () => guard;

export const go = hash => { location.hash = hash; };

export const TABS = [['today', 'Today'], ['practise', 'Practise'], ['topics', 'Topics'], ['progress', 'Progress']];
export function tabs(current) {
  return h('nav', { class: 'tabs', 'aria-label': 'Main' }, TABS.map(([id, label]) => h('a', { href: `#${id}`, 'aria-current': id === current ? 'page' : null }, icon(id), h('span', {}, label))));
}

/** A plain white page with a title. */
export const page = (title, ...kids) => h('div', { class: 'page' }, h('h1', { tabindex: -1 }, title), ...kids);
/** The way to the guide. It stands in the same corner on all four main pages. */
export const helpLink = () => h('a', { class: 'help', href: '#guide', 'aria-label': 'Help: how to use this site' }, 'Help');
/** One of the main pages: its title, with Help beside it. */
export const mainPage = (title, ...kids) => h('div', { class: 'page' }, h('header', { class: 'page-head' }, h('h1', { tabindex: -1 }, title), helpLink()), ...kids);
export const backLink = (href, label) => h('a', { class: 'back', href }, icon('back', 20), label);
