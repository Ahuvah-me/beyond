// mini-logo.js - decides which little drawing is your "mini logo" and keeps it up to date.
//
// THE STORY:  you start with a quill resting in an ink pot ("inkwell").
//   After you have written on 10 different days, it becomes the Beyond logo (the quill with the ink drop): you earned it. It stays earned.
//   If you are away for a long while (7 days without writing), it goes back to the ink pot, as if the quill had been put down.
//   The moment you write again, your earned logo comes back.
// "A writing day" = a day when you wrote at least MIN_WORDS words. Streak rules (step 11) may replace this simple rule later.
// Everything is stored in this browser only (localStorage). The drawings themselves live in marks.js.

import { drawMark } from './marks.js';
import { getTodayWords } from './today.js';

export const EARN_DAYS = 10;                                        // writing days needed to earn the Beyond logo
export const AWAY_DAYS = 7;                                         // days without writing before it returns to the ink pot
const MIN_WORDS = 1;                                                // words in a day for it to count as a writing day
const DAYS_KEY = 'beyond-days';
const KEEP_DAYS = 400;                                              // how many past days to remember (plenty, and it stays small)

// A day as text like "2026-12-25", in the person's own time zone
export function dayKey(date) {
  const d = date || new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

function dayNumber(key) {                                           // "2026-12-25" -> a whole number of days, so we can subtract
  const parts = key.split('-').map(Number);
  return Math.round(Date.UTC(parts[0], parts[1] - 1, parts[2]) / 86400000);
}

// Make any saved or restored value safe: a list of valid day texts, and a yes/no
export function normaliseDays(raw) {
  const clean = { days: [], earned: false };
  if (raw && typeof raw === 'object') {
    const seen = new Set();
    (Array.isArray(raw.days) ? raw.days : []).forEach(function (day) {
      if (typeof day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day) && !seen.has(day)) {
        seen.add(day);
        clean.days.push(day);
      }
    });
    clean.days.sort();
    clean.days = clean.days.slice(-KEEP_DAYS);
    clean.earned = raw.earned === true || clean.days.length >= EARN_DAYS;
  }
  return clean;
}

function load() {
  try {
    return normaliseDays(JSON.parse(localStorage.getItem(DAYS_KEY)));
  } catch (error) {
    return normaliseDays(null);
  }
}

export function getDaysData() {
  return load();
}

export function setDaysData(raw) {                                  // used by "restore from a backup"
  save(normaliseDays(raw));
}

function save(data) {
  try {
    localStorage.setItem(DAYS_KEY, JSON.stringify(data));
  } catch (error) {
    // storage blocked: the logo simply stays as it is until the page closes
  }
}

// Everything the rest of the app needs to know right now
export function getLogoInfo(now) {
  const data = load();
  const today = dayKey(now);
  const last = data.days.length ? data.days[data.days.length - 1] : null;
  const wroteToday = last === today;
  const away = Boolean(last) && !wroteToday && dayNumber(today) - dayNumber(last) >= AWAY_DAYS;
  return {
    mark: data.earned && !away ? 'logo' : 'inkwell',                // what to show
    earned: data.earned,
    away: away,
    daysWritten: data.days.length,
    needed: EARN_DAYS
  };
}

// ---- keeping the screen in step ----
let lastMark = null;

function paint() {
  const info = getLogoInfo();
  document.querySelectorAll('.mini-mark').forEach(function (element) {
    drawMark(element, info.mark);
  });
  if (info.mark !== lastMark) {
    lastMark = info.mark;
    document.dispatchEvent(new CustomEvent('beyond:mark', { detail: info }));
  }
}

// Called whenever words were written: remember today as a writing day
function noteWriting() {
  if (getTodayWords() < MIN_WORDS) {
    return;
  }
  const data = load();
  const today = dayKey();
  if (!data.days.includes(today)) {
    data.days.push(today);
    data.days = data.days.slice(-KEEP_DAYS);
    if (data.days.length >= EARN_DAYS) {
      data.earned = true;                                           // earned for good
    }
    save(data);
  }
  paint();
}

export function repaintMarks() {
  lastMark = null;
  paint();
}

document.addEventListener('beyond:today', noteWriting);
document.addEventListener('visibilitychange', function () {         // coming back to the app after days away
  if (!document.hidden) {
    paint();
  }
});
paint();