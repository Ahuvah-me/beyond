// strip.js - the top strip (streak, sprint timer, focus mode) and the words-today block in the bottom strip.
// The words chip IS the daily-goal progress bar: it fills from your first word to your goal, then congratulates you.

import { getTodayWords } from './today.js';
import { loadLayout } from './layout.js';

const wordsChip = document.getElementById('strip-words');
const wordsNumber = document.getElementById('words-number');       // the bold number
const wordsLabel = document.getElementById('words-label');         // "words today"
const goalText = document.getElementById('words-goal-text');       // "Goal: 250" or the congratulation
const wordsBar = document.getElementById('words-bar');             // the thin bar inside the chip
const goalLive = document.getElementById('goal-live');             // a hidden line that screen readers hear when the goal is reached
const sprintChip = document.getElementById('strip-sprint');
const sprintText = document.getElementById('strip-sprint-text');
const focusChip = document.getElementById('strip-focus');
const streakChip = document.getElementById('strip-streak');
const messageLine = document.getElementById('strip-message');
const focusExit = document.getElementById('focus-exit');
const bodyInput = document.getElementById('note-body');
const root = document.documentElement;                              // the <html> element, where the CSS reads data-focus

const CELEBRATE_MS = 8000;                                          // how long the chip shows its congratulation

let messageTimer = null;                                            // hides the floating message after a few seconds
let lastWords = getTodayWords();                                    // to notice the moment the goal is crossed
let lastGoal = loadLayout().goal;                                   // ...but only when the goal itself did not change
let celebrating = false;                                            // true while the chip shows "Goal reached!"
let celebrateTimer = null;

// ---- 1. A short floating message (sprint finished, streak). It floats, so it never adds a second strip. ----
function showMessage(text) {
  messageLine.textContent = text;
  messageLine.hidden = false;
  clearTimeout(messageTimer);
  messageTimer = setTimeout(function () { messageLine.hidden = true; }, 6000);
}

// ---- 2. Words today, with the goal bar ----
function startCelebration() {
  celebrating = true;
  goalLive.textContent = 'Daily goal reached. Well done.';          // the one announcement for screen readers
  wordsChip.dataset.celebrate = 'true';                              // the CSS plays a small pop
  clearTimeout(celebrateTimer);
  celebrateTimer = setTimeout(function () {
    celebrating = false;
    wordsChip.dataset.celebrate = 'false';
    drawWords();                                                     // settle into the quiet "goal reached" look
  }, CELEBRATE_MS);
}

function drawWords() {
  const words = getTodayWords();
  const goal = loadLayout().goal;                                   // 0 means no goal
  wordsNumber.textContent = words.toLocaleString();
  wordsLabel.textContent = words === 1 ? 'word today' : 'words today';

  if (goal > 0) {
    const reached = words >= goal;
    const percent = Math.min(100, Math.round(words / goal * 100));  // 0% at the first word, 100% at the goal
    if (reached && lastGoal === goal && lastWords < goal) {
      startCelebration();                                           // the moment it is crossed, once
    }
    if (!reached) {
      celebrating = false;                                          // a new, higher goal: back to filling up
      clearTimeout(celebrateTimer);
      wordsChip.dataset.celebrate = 'false';
    }
    if (reached) {
      goalText.textContent = celebrating ? 'Goal reached! Well done. \u{1F389}' : 'Daily goal reached \u{1F389}';
    } else {
      goalText.textContent = 'Goal: ' + goal.toLocaleString();
    }
    wordsChip.dataset.goal = 'on';
    wordsChip.dataset.state = reached ? 'reached' : (words > 0 ? 'progress' : 'idle');
    wordsChip.title = words.toLocaleString() + ' of ' + goal.toLocaleString() + ' words today';
    wordsChip.style.setProperty('--progress', percent + '%');       // how much of the bar is filled
    wordsBar.hidden = false;
    wordsBar.setAttribute('aria-valuemax', String(goal));
    wordsBar.setAttribute('aria-valuenow', String(Math.min(words, goal)));
  } else {
    celebrating = false;
    clearTimeout(celebrateTimer);
    wordsChip.dataset.celebrate = 'false';
    goalText.textContent = '';
    wordsChip.dataset.goal = 'off';
    wordsChip.dataset.state = 'idle';
    wordsChip.title = 'Words you have written today';
    wordsChip.style.setProperty('--progress', '0%');
    wordsBar.hidden = true;                                         // no goal, no bar: just the count
  }
  lastWords = words;
  lastGoal = goal;
}

// ---- 3. Sprint timer ----
let sprintEnd = null;                                               // the moment (in milliseconds) the sprint ends, or null when none is running
let sprintStartWords = 0;
let sprintTick = null;                                              // the repeating one-second timer

function drawSprint() {
  if (sprintEnd === null) {
    sprintText.textContent = 'Sprint \u00b7 ' + loadLayout().sprint + ' min';
    sprintChip.setAttribute('aria-pressed', 'false');
    return;
  }
  const left = Math.max(0, Math.ceil((sprintEnd - Date.now()) / 1000));   // seconds remaining
  const minutes = Math.floor(left / 60);
  const seconds = String(left % 60).padStart(2, '0');                // 5 becomes "05"
  sprintText.textContent = minutes + ':' + seconds;
  sprintChip.setAttribute('aria-pressed', 'true');
}

function stopSprint() {
  clearInterval(sprintTick);
  sprintTick = null;
  sprintEnd = null;
  drawSprint();
}

function startSprint() {
  const minutes = loadLayout().sprint;
  sprintEnd = Date.now() + minutes * 60 * 1000;                     // comparing with the clock keeps it accurate even if the tab sleeps
  sprintStartWords = getTodayWords();
  drawSprint();
  sprintTick = setInterval(function () {
    drawSprint();
    if (Date.now() >= sprintEnd) {                                  // time is up
      const written = getTodayWords() - sprintStartWords;
      stopSprint();
      showMessage('Sprint complete: ' + written + (written === 1 ? ' word' : ' words') + ' in ' + minutes + ' minutes. Well done.');
      if (navigator.vibrate) {
        navigator.vibrate(200);                                     // a short buzz on phones that allow it
      }
    }
  }, 1000);
  bodyInput.focus();                                                // ready to write
}

sprintChip.addEventListener('click', function () {
  if (sprintEnd === null) {
    startSprint();
  } else {
    stopSprint();
    showMessage('Sprint stopped.');
  }
});

// ---- 4. Focus mode: only the paper is left ----
function setFocus(on) {
  root.dataset.focus = on ? 'on' : 'off';
  bodyInput.focus();                                                // the button that was pressed may be hidden now, so put the cursor in the writing
}

focusChip.addEventListener('click', function () { setFocus(true); });
focusExit.addEventListener('click', function () { setFocus(false); });
document.addEventListener('keydown', function (event) {
  if (event.key === 'Escape' && root.dataset.focus === 'on') {
    setFocus(false);                                                // Escape leaves focus mode
  }
});

// ---- 5. Streak (a placeholder until the streak feature is built) ----
streakChip.addEventListener('click', function () {
  showMessage('Streaks are coming: they count the days you write, and a missed day takes one off instead of wiping everything.');
});

// ---- 6. Keep everything fresh ----
document.addEventListener('beyond:today', drawWords);
document.addEventListener('beyond:layout', function () {
  drawWords();                                                      // the goal may have changed
  if (sprintEnd === null) {
    drawSprint();                                                   // the sprint length may have changed
  }
});

drawWords();
drawSprint();
