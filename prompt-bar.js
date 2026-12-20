// prompt-bar.js - the writing prompt above the paper: show it, shuffle it, use it, hide it.

import { PROMPTS, promptIndexForToday, shuffledIndex } from './prompts.js';
import { loadLayout, setLayout } from './layout.js';
import { markBaseline } from './today.js';                       // so an inserted prompt does not count as words you wrote

const textElement = document.getElementById('prompt-text');         // where the prompt appears
const shuffleButton = document.getElementById('prompt-shuffle');
const useButton = document.getElementById('prompt-use');
const hideButton = document.getElementById('prompt-hide');
const titleInput = document.getElementById('note-title');           // the note's title box
const bodyInput = document.getElementById('note-body');             // the note's writing box

const PROMPT_KEY = 'beyond-prompt';                                 // remembers today's prompt
let index = 0;                                                      // which prompt is showing

// ---- 1. Work out which prompt to show first ----
function startIndex() {
  const today = new Date().toDateString();                          // e.g. "Thu Dec 17 2026"
  try {
    const saved = JSON.parse(localStorage.getItem(PROMPT_KEY));
    if (saved && saved.day === today && saved.index >= 0 && saved.index < PROMPTS.length) {
      return saved.index;                                           // the prompt chosen earlier today (even if shuffled)
    }
  } catch (error) {
    // nothing saved, or damaged: fall through to the daily prompt
  }
  return promptIndexForToday();
}

// ---- 2. Show a prompt and remember it for the rest of the day ----
function showPrompt(newIndex) {
  index = newIndex;
  textElement.textContent = PROMPTS[index];
  try {
    localStorage.setItem(PROMPT_KEY, JSON.stringify({ day: new Date().toDateString(), index: index }));
  } catch (error) {
    // Storage blocked: the prompt still works for this visit.
  }
}

// ---- 3. Use the prompt: as the title if the title is empty, otherwise at the cursor in the writing ----
function usePrompt() {
  const prompt = PROMPTS[index];
  if (titleInput.value.trim() === '') {
    titleInput.value = prompt;                                      // an empty title takes the prompt
    titleInput.dispatchEvent(new Event('input', { bubbles: true })); // tell app.js something changed, so it saves and counts
    bodyInput.focus();                                              // and the person can start writing at once
    return;
  }
  const start = bodyInput.selectionStart;                           // where the cursor is in the writing
  const end = bodyInput.selectionEnd;
  const before = bodyInput.value.slice(0, start);                   // everything before the cursor
  const after = bodyInput.value.slice(end);                         // everything after it
  const lead = before === '' || before.endsWith('\n') ? '' : '\n\n'; // start on a fresh line unless we are already on one
  const inserted = lead + prompt + '\n\n';
  bodyInput.value = before + inserted + after;
  const cursor = start + inserted.length;                           // put the cursor after the inserted prompt
  bodyInput.setSelectionRange(cursor, cursor);
  markBaseline();                                                   // the prompt's words are not your words
  bodyInput.dispatchEvent(new Event('input', { bubbles: true }));  // so app.js saves and recounts the words
  bodyInput.focus();
}

// ---- 4. Buttons ----
shuffleButton.addEventListener('click', function () {
  showPrompt(shuffledIndex(index));
});

useButton.addEventListener('click', usePrompt);

hideButton.addEventListener('click', function () {
  setLayout({ ...loadLayout(), prompt: 'off' });                    // the layout change hides the bar and is remembered
});

// ---- 5. Start ----
showPrompt(startIndex());