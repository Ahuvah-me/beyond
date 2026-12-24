// today.js - counts the words written today. Nothing is sent anywhere; the count is kept in this browser.
// "Written" means words ADDED while typing or pasting. Opening a note does not count, and deleting never subtracts.
import './editor.js';                                          // make sure the writing box answers like a text box before we read it
const TODAY_KEY = 'beyond-today';                                   // the name under which today's count is saved
const MAX_JUMP = 2000;                                              // ignore a single change bigger than this (a safety net against mistakes)
const bodyInput = document.getElementById('note-body');             // the writing box

// The same rule as the word count under the paper: split on whitespace
export function countWords(text) {
  const trimmed = text.trim();
  return trimmed === '' ? 0 : trimmed.split(/\s+/).length;
}

let baseline = countWords(bodyInput.value);                         // how many words the box held at the last check
let state = { day: new Date().toDateString(), words: 0 };           // today's date as text, and the words so far

// Read the saved count (only if it belongs to today)
try {
  const saved = JSON.parse(localStorage.getItem(TODAY_KEY));
  if (saved && saved.day === state.day && saved.words >= 0) {
    state = saved;
  }
} catch (error) {
  // nothing saved, or damaged: start from zero
}

// If midnight passed while the app was open, start a fresh day
function ensureToday() {
  const today = new Date().toDateString();
  if (state.day !== today) {
    state = { day: today, words: 0 };
  }
}

function save() {
  try {
    localStorage.setItem(TODAY_KEY, JSON.stringify(state));
  } catch (error) {
    // Storage blocked: the count still works until the page closes.
  }
}

export function getTodayWords() {
  ensureToday();
  return state.words;
}

// Call this whenever the writing box changes WITHOUT the person typing (a note opens, a prompt is inserted)
export function markBaseline(extraWords) {
  baseline = countWords(bodyInput.value) + (typeof extraWords === 'number' ? extraWords : 0);   // extraWords: words about to be inserted that are not yours
}

// Every real edit: add the new words to today's total
bodyInput.addEventListener('input', function () {
  const now = countWords(bodyInput.value);
  const change = now - baseline;                                    // positive = words added
  baseline = now;
  if (change > 0 && change <= MAX_JUMP) {
    ensureToday();
    state.words += change;
    save();
    document.dispatchEvent(new CustomEvent('beyond:today'));       // tells the top strip to redraw
  }
});

// app.js announces this when it puts a different note on the page
document.addEventListener('beyond:note-shown', markBaseline);