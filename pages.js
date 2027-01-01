// pages.js - full pages that sit over the writing area: Profile, Streak and Homework For Life.
//
// WHY: a pop-up box (dialog) is for a quick question. Profile, Streak and Homework For Life are places you visit,
// so each is a page of its own, with a back arrow, like the notes page. One shared frame holds them, one at a time.
//
// HOW OTHER FILES USE IT:
//   showPage('streak')      open a page (it replaces the one showing, if any)
//   hidePage()              go back to writing
//   registerPage(name, { title, element, onShow })     add a page (profile.js adds the Profile page this way)
// While a page is open, <html data-page="name"> is set, and the event "beyond:page" is sent (detail.name = '' when closed).

import { getLogoInfo, getDaysData, repaintMarks } from './mini-logo.js';
import { getTodayWords } from './today.js';

const root = document.documentElement;
const pages = {};                                                   // name -> { title, element, onShow }
let showing = '';

// ---- 1. The frame: a header with a back arrow and the page's name, and a scrolling body ----
const view = document.createElement('section');
view.className = 'page-view';
view.id = 'page-view';
view.hidden = true;
view.setAttribute('aria-labelledby', 'page-heading');

const head = document.createElement('header');
head.className = 'page-head';
const back = document.createElement('button');
back.type = 'button';
back.className = 'page-back';
back.id = 'page-back';
back.setAttribute('aria-label', 'Back to writing');
back.title = 'Back to writing';
back.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></path></svg>';
const heading = document.createElement('h2');
heading.className = 'page-heading';
heading.id = 'page-heading';
heading.tabIndex = -1;
head.append(back, heading);

const scroller = document.createElement('div');
scroller.className = 'page-scroll';
const inner = document.createElement('div');
inner.className = 'page-inner';
scroller.appendChild(inner);
view.append(head, scroller);
(document.querySelector('.main') || document.body).appendChild(view);

back.addEventListener('click', function () { hidePage(); });

// ---- 2. Showing and hiding ----
export function registerPage(name, page) {
  pages[name] = page;
}

export function currentPage() {
  return showing;
}

export function showPage(name) {
  const page = pages[name];
  if (!page) {
    return;
  }
  Object.keys(pages).forEach(function (other) { pages[other].element.hidden = other !== name; });
  if (!inner.contains(page.element)) {
    inner.appendChild(page.element);
  }
  page.element.hidden = false;
  heading.textContent = page.title;
  showing = name;
  root.dataset.page = name;
  view.hidden = false;
  scroller.scrollTop = 0;
  if (page.onShow) {
    page.onShow();
  }
  document.dispatchEvent(new CustomEvent('beyond:page', { detail: { name: name } }));
}

export function hidePage() {
  if (!showing) {
    return;
  }
  showing = '';
  view.hidden = true;
  delete root.dataset.page;
  document.dispatchEvent(new CustomEvent('beyond:page', { detail: { name: '' } }));
}

document.addEventListener('keydown', function (event) {
  if (event.key === 'Escape' && showing && !document.querySelector('dialog[open]') && !event.defaultPrevented) {
    hidePage();
  }
});

// On a phone the notes page is a full screen of its own: opening it leaves whatever page was showing.
const app = document.getElementById('app');
const phoneQuery = window.matchMedia('(max-width: 699px)');
if (app) {
  new MutationObserver(function () {
    if (phoneQuery.matches && !app.classList.contains('sidebar-closed')) {
      hidePage();
    }
  }).observe(app, { attributes: true, attributeFilter: ['class'] });
}

// ---- 3. Placeholder pages: Streak, Homework For Life and the Hub (the real features come later; these say what is planned) ----
function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) { node.className = className; }
  if (text) { node.textContent = text; }
  return node;
}

function placeholderShell(iconNode, line) {
  const page = element('div', 'placeholder-page');
  const top = element('div', 'placeholder-top');
  top.appendChild(iconNode);
  const text = element('div', 'placeholder-intro');
  text.append(element('span', 'soon-badge', 'Coming soon'), element('p', 'placeholder-line', line));
  top.appendChild(text);
  page.appendChild(top);
  return page;
}

function statRow(label, value) {
  const row = element('div', 'stat-row');
  row.append(element('span', 'stat-label', label), element('strong', 'stat-value', value));
  return row;
}

// Streak
(function buildStreak() {
  const mark = element('span', 'placeholder-mark mini-mark');
  mark.setAttribute('aria-hidden', 'true');
  const page = placeholderShell(mark, 'Your streak will count the days you write.');
  page.hidden = true;
  const about = element('div', 'placeholder-card');
  about.append(
    element('h3', 'placeholder-subtitle', 'How it will work'),
    element('p', null, 'A missed day does not wipe your streak: it only takes that many days off the count.'),
    element('p', null, 'At certain counts you earn a title, shown with an animated write-up of your own words.')
  );
  const stats = element('div', 'placeholder-card');
  const statsTitle = element('h3', 'placeholder-subtitle', 'So far');
  const days = statRow('Writing days', '0');
  const today = statRow('Words today', '0');
  const quill = element('p', 'placeholder-note');
  stats.append(statsTitle, days, today, quill);
  page.append(about, stats);

  registerPage('streak', {
    title: 'Streak',
    element: page,
    onShow: function () {
      const info = getLogoInfo();
      days.querySelector('.stat-value').textContent = String(getDaysData().days.length);
      today.querySelector('.stat-value').textContent = String(getTodayWords());
      const left = Math.max(info.needed - info.daysWritten, 0);
      quill.textContent = info.mark === 'logo'
        ? 'You have earned the Beyond quill as your mini logo.'
        : info.earned && info.away
          ? 'Your Beyond quill is resting in its ink pot. Write today and it comes back.'
          : 'Write on ' + left + ' more ' + (left === 1 ? 'day' : 'days') + ' and your mini logo becomes the Beyond quill.';
      repaintMarks();                                               // the big quill on this page is drawn like every other mini logo
    }
  });
})();

// Homework For Life
(function buildHomework() {
  const icon = element('span', 'placeholder-mark');
  icon.setAttribute('aria-hidden', 'true');
  icon.innerHTML = '<svg viewBox="0 0 24 24" width="44" height="44" focusable="false"><path d="M5 5h14v15H5zM5 10h14M9 3v4M15 3v4M9 14.5l2 2 4-4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"></path></svg>';
  const page = placeholderShell(icon, 'A page of its own for the moments worth keeping.');
  page.hidden = true;
  const about = element('div', 'placeholder-card');
  about.append(
    element('h3', 'placeholder-subtitle', 'How it will work'),
    element('p', null, 'Each day you write down what felt story-worthy or notable. The day, date and time are recorded for you.'),
    element('p', null, 'It comes from the Homework For Life practice in Matthew Dicks\u2019s book Story Worthy.')
  );
  const sample = element('div', 'placeholder-card');
  const when = element('p', 'placeholder-when');
  const entry = document.createElement('textarea');
  entry.className = 'placeholder-entry';
  entry.rows = 3;
  entry.disabled = true;
  entry.placeholder = 'What felt story-worthy today?';
  entry.setAttribute('aria-label', 'Preview of a daily entry (not available yet)');
  sample.append(element('h3', 'placeholder-subtitle', 'A preview'), when, entry);
  page.append(about, sample);

  registerPage('homework', {
    title: 'Homework For Life',
    element: page,
    onShow: function () {
      when.textContent = new Date().toLocaleString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit' });
    }
  });
})();

// Hub: a community of writers (not a gallery of write-ups)
(function buildHub() {
  const icon = element('span', 'placeholder-mark');
  icon.setAttribute('aria-hidden', 'true');
  icon.innerHTML = '<svg viewBox="0 0 24 24" width="44" height="44" focusable="false"><path d="M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 19c.6-3 3-4.5 6-4.5s5.4 1.5 6 4.5M16.5 10a2.5 2.5 0 1 0 0-5M17.5 14.7c1.8.4 3.1 1.7 3.5 4.3" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"></path></svg>';
  const page = placeholderShell(icon, 'A place where writers come together.');
  page.hidden = true;
  const about = element('div', 'placeholder-card');
  about.append(
    element('h3', 'placeholder-subtitle', 'What it is for'),
    element('p', null, 'The Hub is a community of Beyond writers: a place to share work, discuss it, think on it together, and more.'),
    element('p', null, 'It needs accounts, so it arrives in a later version. Until then, your writing stays on this device.')
  );
  const planned = element('div', 'placeholder-card');
  const list = element('ul', 'placeholder-list');
  ['Share your work', 'Discuss and respond to other writers', 'Think on works together', 'More activities to come'].forEach(function (line) {
    list.appendChild(element('li', null, line));
  });
  planned.append(element('h3', 'placeholder-subtitle', 'What you will be able to do'), list);
  page.append(about, planned);
  registerPage('hub', { title: 'Hub', element: page });
})();