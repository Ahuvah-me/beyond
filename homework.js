// homework.js - Homework For Life: one story-worthy moment a day.
//
// WHAT: a page with a box for TODAY's moment (the day, date and time are recorded for you), a count of the days you
//       have written a moment, a search box, and a list of earlier days, newest first, that you can open and edit.
// WHY:  the practice comes from Matthew Dicks's book Story Worthy: each day you note the one thing that felt
//       story-worthy. Over time the list becomes a record of your life you can turn into stories.
// HOW:  each day is one record in its own IndexedDB store ("moments"), kept apart from your scripts, so it never
//       shows in the notes list or in the words-today count. It autosaves while you type. Emptying a day's box
//       removes that day's moment. The moments are part of the backup file.
// WHEN: this file runs once when the app starts. It registers the page; the page itself loads when you open it.

import { registerPage } from './pages.js';
import { listMoments, saveMoment, deleteMoment } from './storage.js';
import { el, dayKeyOf, longDate, timeOf, plain, plural } from './hw-util.js';
import { createReflections } from './reflections.js';

const SAVE_DELAY_MS = 600;              // how long after you stop typing the moment is saved
const MAX_LENGTH = 20000;               // the longest a moment can be, in characters

// ---- 2. The data in memory ----
let moments = [];                        // every moment, newest day first
let todayKey = dayKeyOf(new Date());
let query = '';
let openKey = '';                        // the past day that is open for editing ('' = none)
let armedDelete = '';                    // the day whose Delete button is waiting for a second tap
let armedTimer = 0;
const timers = {};                       // one save timer per day

function byDay(key) {
  return moments.find(function (moment) { return moment.day === key; }) || null;
}

function sortMoments() {
  moments.sort(function (a, b) { return a.day < b.day ? 1 : a.day > b.day ? -1 : 0; });
}

// ---- 3. Building the page ----
const page = el('div', 'hw-page');
page.hidden = true;

const todayCard = el('section', 'placeholder-card hw-today');
const todayLabel = el('h3', 'placeholder-subtitle', 'Today');
const todayDate = el('p', 'hw-date');
const todayTime = el('p', 'hw-time');
const todayBox = document.createElement('textarea');
todayBox.className = 'hw-box';
todayBox.rows = 5;
todayBox.maxLength = MAX_LENGTH;
todayBox.placeholder = 'What felt story-worthy today?';
todayBox.setAttribute('aria-label', "Today's story-worthy moment");
const todayStatus = el('p', 'hw-status');
todayStatus.setAttribute('role', 'status');
todayStatus.setAttribute('aria-live', 'polite');
todayCard.append(todayLabel, todayDate, todayTime, todayBox, todayStatus);

const countCard = el('section', 'placeholder-card hw-count');
const countNumber = el('strong', 'hw-count-number', '0');
const countLabel = el('span', 'hw-count-label', 'days with a moment');
const countNote = el('p', 'hw-count-note');
countCard.append(el('div', 'hw-count-row'), countNote);
countCard.firstChild.append(countNumber, countLabel);

const listCard = el('section', 'placeholder-card hw-list-card');
const search = document.createElement('input');
search.type = 'search';
search.className = 'hw-search';
search.placeholder = 'Search your moments';
search.setAttribute('aria-label', 'Search your Homework For Life moments');
const list = el('ul', 'hw-list');
const empty = el('p', 'placeholder-note hw-empty');
listCard.append(el('h3', 'placeholder-subtitle', 'Earlier days'), search, list, empty);

// The weekly, monthly and yearly reflections (see reflections.js). "baseline" is the first day the feature was used,
// so a brand-new user is not asked about weeks that happened before they began.
const START_KEY = 'beyond-hw-start';
function baseline() {
  let stored = '';
  try { stored = localStorage.getItem(START_KEY) || ''; } catch (error) { /* storage blocked: use today */ }
  if (!stored) {
    stored = dayKeyOf(new Date());
    try { localStorage.setItem(START_KEY, stored); } catch (error) { /* ignore */ }
  }
  const first = moments.length ? moments[moments.length - 1].day : stored;      // moments are newest first
  return first < stored ? first : stored;
}
const reflections = createReflections({
  getMoments: function () { return moments; },
  baseline: baseline,
  onChange: markDue
});

// A small dot on the Homework tab while a reflection is waiting.
function markDue() {
  const tab = document.querySelector('[data-tab="homework"]');
  if (!tab) { return; }
  const waiting = reflections.dueCount();
  tab.dataset.due = waiting > 0 ? '1' : '0';
  tab.title = waiting > 0 ? 'Homework For Life: a reflection is waiting' : '';
}

const about = el('p', 'placeholder-note hw-about', 'From the Homework For Life practice in Matthew Dicks\u2019s book Story Worthy. One moment a day, kept on this device and included in your backup.');
page.append(reflections.dueBox, todayCard, countCard, listCard, reflections.listCard, about);

// ---- 4. Saving ----
function setStatus(text) {
  todayStatus.textContent = text;
}

async function persist(key, text) {
  const clean = text.trim();
  const existing = byDay(key);
  if (clean === '') {
    if (existing) {
      moments = moments.filter(function (moment) { return moment.day !== key; });
      await deleteMoment(existing.id);
    }
    return;
  }
  if (existing && existing.text === text) {
    return;
  }
  const now = Date.now();
  const record = existing
    ? { id: existing.id, day: key, text: text, createdAt: existing.createdAt, updatedAt: now }
    : { id: 'm:' + key, day: key, text: text, createdAt: now, updatedAt: now };
  if (existing) {
    moments[moments.indexOf(existing)] = record;
  } else {
    moments.push(record);
    sortMoments();
  }
  await saveMoment(record);
}

function scheduleSave(key, box) {
  clearTimeout(timers[key]);
  if (key === todayKey) { setStatus('Saving...'); }
  timers[key] = setTimeout(function () { flush(key, box); }, SAVE_DELAY_MS);
}

async function flush(key, box) {
  clearTimeout(timers[key]);
  delete timers[key];
  try {
    await persist(key, box.value);
    if (key === todayKey) { setStatus(box.value.trim() === '' ? '' : 'Saved'); }
    paintToday(false);
    paintCount();
    if (key !== todayKey) { paintList(false); }
  } catch (error) {
    console.error('Homework For Life could not save:', error);
    if (key === todayKey) { setStatus('Could not save. Your device storage may be full.'); }
  }
}

function flushAll() {
  reflections.flush();
  Object.keys(timers).forEach(function (key) {
    const box = key === todayKey ? todayBox : list.querySelector('textarea[data-day="' + key + '"]');
    if (box) { flush(key, box); }
  });
}

todayBox.addEventListener('input', function () { scheduleSave(todayKey, todayBox); });
todayBox.addEventListener('blur', function () { if (timers[todayKey]) { flush(todayKey, todayBox); } });

// A person who switches tabs or closes the app must not lose the last few words.
document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') { flushAll(); } });
window.addEventListener('pagehide', flushAll);
document.addEventListener('beyond:page', function (event) {
  if (!event.detail || event.detail.name !== 'homework') { flushAll(); }
});

// ---- 5. Painting ----
function paintToday(setBox) {
  todayKey = dayKeyOf(new Date());
  todayDate.textContent = longDate(todayKey);
  const mine = byDay(todayKey);
  todayTime.textContent = mine ? 'First written at ' + timeOf(mine.createdAt) : 'The time is recorded when you save your first words.';
  if (setBox) {
    todayBox.value = mine ? mine.text : '';
    setStatus('');
  }
}

function paintCount() {
  const total = moments.length;
  countNumber.textContent = String(total);
  countLabel.textContent = total === 1 ? 'day with a moment' : 'days with a moment';
  const month = dayKeyOf(new Date()).slice(0, 7);
  const thisMonth = moments.filter(function (moment) { return moment.day.slice(0, 7) === month; }).length;
  countNote.textContent = total === 0 ? 'Write today\u2019s moment to start your count.' : plural(thisMonth, 'moment', 'moments') + ' this month.';
}

function snippetFor(text, needle) {
  const flat = text.replace(/\s+/g, ' ').trim();
  if (!needle) { return flat.length > 140 ? flat.slice(0, 140).trimEnd() + '\u2026' : flat; }
  const at = plain(flat).indexOf(needle);
  if (at < 0) { return flat.slice(0, 140); }
  const start = Math.max(0, at - 40);
  return (start > 0 ? '\u2026' : '') + flat.slice(start, at + needle.length + 90).trim() + '\u2026';
}

// Puts the matching words in <mark> without ever writing text into innerHTML.
function highlightInto(node, text, needle) {
  if (!needle) { node.textContent = text; return; }
  const lower = plain(text);
  let from = 0;
  let at = lower.indexOf(needle, from);
  while (at >= 0) {
    node.append(document.createTextNode(text.slice(from, at)));
    node.append(el('mark', 'hw-hit', text.slice(at, at + needle.length)));
    from = at + needle.length;
    at = lower.indexOf(needle, from);
  }
  node.append(document.createTextNode(text.slice(from)));
}

function disarm() {
  clearTimeout(armedTimer);
  armedDelete = '';
}

function paintList(keepFocus) {
  const needle = plain(query.trim());
  const past = moments.filter(function (moment) {
    return moment.day !== todayKey && (!needle || plain(moment.text).indexOf(needle) >= 0 || plain(longDate(moment.day)).indexOf(needle) >= 0);
  });
  const focused = keepFocus && document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.day : '';
  list.textContent = '';

  past.forEach(function (moment) {
    const item = el('li', 'hw-item');
    const isOpen = openKey === moment.day;
    const head = el('button', 'hw-item-head');
    head.type = 'button';
    head.setAttribute('aria-expanded', String(isOpen));
    head.append(el('span', 'hw-item-date', longDate(moment.day)), el('span', 'hw-item-time', timeOf(moment.createdAt)));
    head.addEventListener('click', function () {
      flushAll();
      openKey = isOpen ? '' : moment.day;
      disarm();
      paintList(false);
    });
    item.appendChild(head);

    if (isOpen) {
      const box = document.createElement('textarea');
      box.className = 'hw-box';
      box.rows = 5;
      box.maxLength = MAX_LENGTH;
      box.value = moment.text;
      box.dataset.day = moment.day;
      box.setAttribute('aria-label', 'Moment for ' + longDate(moment.day));
      box.addEventListener('input', function () { scheduleSave(moment.day, box); });
      box.addEventListener('blur', function () { if (timers[moment.day]) { flush(moment.day, box); } });
      const row = el('div', 'hw-item-actions');
      const del = el('button', 'hw-delete', armedDelete === moment.day ? 'Tap again to delete' : 'Delete');
      del.type = 'button';
      del.classList.toggle('is-armed', armedDelete === moment.day);
      del.addEventListener('click', async function () {
        if (armedDelete !== moment.day) {
          disarm();
          armedDelete = moment.day;
          armedTimer = setTimeout(function () { disarm(); paintList(false); }, 3000);
          paintList(false);
          return;
        }
        disarm();
        clearTimeout(timers[moment.day]);
        delete timers[moment.day];
        moments = moments.filter(function (entry) { return entry.day !== moment.day; });
        openKey = '';
        try { await deleteMoment(moment.id); } catch (error) { console.error('Could not delete the moment:', error); }
        paintCount();
        paintList(false);
      });
      row.append(el('span', 'hw-item-edited', 'Edited ' + new Date(moment.updatedAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) + ', ' + timeOf(moment.updatedAt)), del);
      item.append(box, row);
    } else {
      const snippet = el('p', 'hw-snippet');
      highlightInto(snippet, snippetFor(moment.text, needle), needle);
      item.appendChild(snippet);
    }
    list.appendChild(item);
  });

  if (past.length === 0) {
    empty.hidden = false;
    empty.textContent = needle ? 'No moments match what you typed.' : (moments.some(function (m) { return m.day !== todayKey; }) ? '' : 'Your earlier days will appear here.');
    empty.hidden = empty.textContent === '';
  } else {
    empty.hidden = true;
  }
  if (focused) {
    const back = list.querySelector('textarea[data-day="' + focused + '"]');
    if (back) { back.focus(); }
  }
}

search.addEventListener('input', function () {
  query = search.value;
  openKey = '';
  disarm();
  paintList(false);
});
search.addEventListener('keydown', function (event) {
  if (event.key === 'Escape' && search.value !== '') {
    search.value = '';
    query = '';
    paintList(false);
    event.stopPropagation();
  }
});

// ---- 6. Registering the page ----
async function load() {
  try {
    moments = await listMoments();
    sortMoments();
  } catch (error) {
    console.error('Homework For Life could not read its moments:', error);
    moments = [];
  }
  paintToday(true);
  paintCount();
  paintList(false);
  await reflections.refresh();
  markDue();
}

registerPage('homework', {
  title: 'Homework For Life',
  element: page,
  onShow: function () {
    load().then(function () {
      if (!document.body.classList.contains('is-touch') && !window.matchMedia('(pointer: coarse)').matches) {
        todayBox.focus({ preventScroll: true });            // a phone keeps its keyboard closed until you tap
      }
    });
  }
});

// At startup, read the data once so the tab's dot is right before the page is ever opened.
// (If the start day is not stored yet, baseline() stores today, so this also marks the first day of use.)
function startUp() {
  load().catch(function (error) { console.error('Homework For Life could not start:', error); });
}
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', startUp);
} else {
  startUp();
}
document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') { markDue(); } });