// Bring in the storage functions from storage.js
import { createNote, saveNote, getNote, listNotes, getLatestNote, requestPersistentStorage } from './storage.js';

// app.js - the behaviour of Beyond (feature 1: the retractable side panel)

// ---- 1. Grab the elements we need, once, and give them names ----
const app = document.getElementById('app');                       // the big container
const toggleButton = document.getElementById('sidebar-toggle');   // the menu button
const backdrop = document.getElementById('backdrop');             // the dark sheet on phones

// matchMedia asks the browser "does this CSS media query match right now?"
// It is the JavaScript twin of the @media rule in style.css.
const phoneQuery = window.matchMedia('(max-width: 699px)');

// The name under which we save the choice in the browser's small storage
const STORAGE_KEY = 'beyond-sidebar-open';

// ---- 2. One function that opens or closes the panel ----
function setSidebarOpen(isOpen) {
  // classList.toggle(name, true) adds the class, toggle(name, false) removes it.
  // The panel is CLOSED when the class "sidebar-closed" is present, so we pass the opposite of isOpen.
  app.classList.toggle('sidebar-closed', !isOpen);

  // Tell screen readers whether the panel is open, and what the button will do next
  toggleButton.setAttribute('aria-expanded', String(isOpen));
  toggleButton.setAttribute('aria-label', isOpen ? 'Hide notes panel' : 'Show notes panel');

  // Remember the choice, but only on bigger screens.
  // On a phone the panel always starts closed so the writing is the first thing you see.
  if (!phoneQuery.matches) {
    try {
      localStorage.setItem(STORAGE_KEY, String(isOpen));
    } catch (error) {
      // Storage can be blocked (private windows, strict settings). The app must still work, so we ignore it.
    }
  }
}

// ---- 3. Decide how the page should start ----
function getStartingState() {
  if (phoneQuery.matches) {
    return false;                                  // phone: start closed
  }
  try {
    // Everything except an explicit "false" counts as open (so a first visit is open).
    return localStorage.getItem(STORAGE_KEY) !== 'false';
  } catch (error) {
    return true;
  }
}

// ---- 4. React to the user ----
// Clicking the menu button flips the current state
toggleButton.addEventListener('click', function () {
  const isClosedNow = app.classList.contains('sidebar-closed');
  setSidebarOpen(isClosedNow);                     // closed -> open, open -> closed
});

// On a phone, tapping the dark sheet closes the panel
backdrop.addEventListener('click', function () {
  setSidebarOpen(false);
});

// On a phone, the Escape key closes the panel too
document.addEventListener('keydown', function (event) {
  if (event.key === 'Escape' && phoneQuery.matches) {
    setSidebarOpen(false);
  }
});

// If the window is resized across the 700px line (rotating a tablet, say), reset to the right start
phoneQuery.addEventListener('change', function () {
  setSidebarOpen(getStartingState());
});

// ---- 5. Start up ----
setSidebarOpen(getStartingState());                // set the starting state with no animation...
requestAnimationFrame(function () {
  app.classList.add('animated');                   // ...then switch animations on for later clicks
});
// =====================================================================
// FEATURE 2: notes that stay (autosave, word count, save status)
// =====================================================================

// ---- 1. The things on the page we need ----
const titleInput = document.getElementById('note-title');
const bodyInput = document.getElementById('note-body');
const statusElement = document.getElementById('save-status');
const wordCountElement = document.getElementById('word-count');

// ---- 2. Settings and memory (variables that change while the app runs) ----
const SAVE_DELAY_MS = 800;       // wait this long after the last keystroke before saving

let currentNote = null;          // the note being written (an object made by createNote or loaded from the database)
let saveTimer = null;            // the id of the waiting timer, so we can cancel it
let hasUnsavedChanges = false;   // true when the screen holds words the database does not have yet
let editCount = 0;               // goes up by one on every edit, so we can tell if you typed during a save

// ---- 3. Small helpers ----

// Show a message next to the word count. isError makes it red and announces it to screen readers.
function setStatus(message, isError) {
  statusElement.textContent = message;
  statusElement.classList.toggle('is-error', Boolean(isError));
  if (isError) {
    statusElement.setAttribute('role', 'alert');      // screen readers read it out at once
  } else {
    statusElement.removeAttribute('role');            // normal status stays silent so it does not chatter
  }
}

// Count the words in a piece of text
function countWords(text) {
  const trimmed = text.trim();                         // remove spaces and line breaks at both ends
  if (trimmed === '') {
    return 0;                                          // splitting an empty string would wrongly give 1
  }
  return trimmed.split(/\s+/).length;                  // /\s+/ = "one or more whitespace characters in a row"
}

function updateWordCount() {
  const count = countWords(bodyInput.value);
  // toLocaleString puts thousands separators in (1,234); the word is "word" only for exactly 1
  wordCountElement.textContent = count.toLocaleString() + (count === 1 ? ' word' : ' words');
}

// ---- 4. Saving ----
async function saveNow() {
  clearTimeout(saveTimer);                             // a save is happening now, so cancel any waiting timer
  if (!hasUnsavedChanges || !currentNote) {
    return;                                            // nothing new to save
  }

  const editsWhenSaveStarted = editCount;
    const noteBeingSaved = currentNote;                  // remember WHICH note this save belongs to              // remember how many edits existed at this moment

  // Copy what is on the screen into the note object
  currentNote.title = titleInput.value;
  currentNote.body = bodyInput.value;
  currentNote.updatedAt = Date.now();

  try {
    await saveNote(currentNote);
        renderNoteList();                                  // the list shows the new title, word count and time                    // wait until the database confirms
    // Only call it "Saved" if you did NOT type more while we were saving
        if (currentNote === noteBeingSaved && editsWhenSaveStarted === editCount)  {
      hasUnsavedChanges = false;
      setStatus('Saved', false);
    }
  } catch (error) {
    console.error('Save failed:', error);
    setStatus("Couldn't save. Your words are still on the screen.", true);
  }
}

// Called every time the title or the body changes
function onEdit() {
  editCount += 1;
  hasUnsavedChanges = true;
  updateWordCount();
  setStatus('Saving…', false);
  clearTimeout(saveTimer);                             // restart the countdown: this is the "debounce"
  saveTimer = setTimeout(saveNow, SAVE_DELAY_MS);
}

titleInput.addEventListener('input', onEdit);          // 'input' fires on every change, including paste and delete
bodyInput.addEventListener('input', onEdit);

// Save at once when the tab is hidden (switching tabs or apps, or closing). Waiting 800 ms might be too late then.
document.addEventListener('visibilitychange', function () {
  if (document.visibilityState === 'hidden') {
    saveNow();
  }
});
window.addEventListener('pagehide', saveNow);          // a second safety net for page close

// ---- 5. Starting up: load the latest note, or begin a fresh one ----
async function startUp() {
  // Block typing until the note has loaded, so loading cannot overwrite words you just typed
  titleInput.readOnly = true;
  bodyInput.readOnly = true;

  try {
    currentNote = await getLatestNote();               // the most recently edited note, or null
    if (currentNote) {
      setStatus('Saved', false);
    } else {
      currentNote = createNote();                      // a fresh note, NOT saved until you type something
      setStatus('', false);
    }
    requestPersistentStorage();                        // ask the browser to protect our data (we do not need to wait for it)
  } catch (error) {
    console.error('Could not open storage:', error);
    currentNote = createNote();                        // still let the person write
    setStatus("Saving isn't available here. Your writing won't be kept.", true);
  }

    showNote(currentNote);                               // put the note on the page and fill the list                                  // fill the list in the aside

  titleInput.readOnly = false;
  bodyInput.readOnly = false;
  bodyInput.focus();                                   // put the cursor in the writing box
}
// =====================================================================
// FEATURE 3, PART A: the note list in the aside
// =====================================================================

const noteListElement = document.getElementById('note-list');
const listEmptyElement = document.getElementById('list-empty');

// Turn a timestamp (a number) into text like "21 Nov, 09:18", or "21 Nov 2025" for an older year
function formatEditedDate(timestamp) {
  const date = new Date(timestamp);
  const thisYear = new Date().getFullYear();

  if (date.getFullYear() !== thisYear) {
    // 'en-GB' puts the day before the month ("21 Nov") on every device
    return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  const dayAndMonth = date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  const time = date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false });
  return dayAndMonth + ', ' + time;
}

// Build the list from the database. It never throws, so a list problem can never look like a failed save.
async function renderNoteList() {
  try {
    const notes = await listNotes();                   // newest edit first, trash left out

    noteListElement.textContent = '';                  // empty the list before rebuilding it
    listEmptyElement.hidden = notes.length > 0;        // show "Nothing here yet" only when there are no notes

    for (const note of notes) {
      const item = document.createElement('li');
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'note-item';
      button.dataset.noteId = note.id;                 // remember which note this row belongs to (used in Part B)

      // Mark the row of the note that is open right now
      if (currentNote && note.id === currentNote.id) {
        button.classList.add('is-active');
        button.setAttribute('aria-current', 'true');
      }

      const title = document.createElement('span');
      title.className = 'note-item-title';
      title.textContent = note.title.trim() || 'Untitled';   // textContent: shows the text as plain text, never as code

      const words = countWords(note.body);
      const meta = document.createElement('span');
      meta.className = 'note-item-meta';
      meta.textContent = words.toLocaleString() + (words === 1 ? ' word' : ' words') + ' · ' + formatEditedDate(note.updatedAt);

      button.appendChild(title);
      button.appendChild(meta);

      // A short preview: squash all whitespace to single spaces, then keep the first 80 characters
      const previewText = note.body.replace(/\s+/g, ' ').trim().slice(0, 80);
      if (previewText !== '') {
        const preview = document.createElement('span');
        preview.className = 'note-item-preview';
        preview.textContent = previewText;
        button.appendChild(preview);
      }

      item.appendChild(button);
      noteListElement.appendChild(item);
    }
  } catch (error) {
    console.error('Could not build the note list:', error);
  }
}
// =====================================================================
// FEATURE 3, PART B: starting a new note and opening a saved one
// =====================================================================

const newNoteButton = document.getElementById('new-note');

let isSwitching = false;         // true while we are in the middle of changing notes (prevents double clicks)

// Put a note on the page. It does not save anything and does not decide the status message.
function showNote(note) {
  clearTimeout(saveTimer);                             // no waiting save from the previous note
  currentNote = note;
  hasUnsavedChanges = false;                           // the screen will match the note exactly

  titleInput.value = note.title;
  bodyInput.value = note.body;
  bodyInput.setSelectionRange(0, 0);                   // cursor at the start of the text
  bodyInput.scrollTop = 0;                             // show the top of the note

  updateWordCount();
  renderNoteList();                                    // moves the highlight to this note's row
}

// On a phone the aside covers the writing, so close it after the person has chosen
function closeAsideOnPhone() {
  if (phoneQuery.matches) {
    setSidebarOpen(false);
  }
}

// Save what is on screen, then run `doSwitch` to change notes.
// If the save fails we do NOT switch, so the person's words are never thrown away.
async function switchNotes(doSwitch) {
  if (isSwitching) {
    return;                                            // already changing notes: ignore extra clicks
  }
  isSwitching = true;
  titleInput.readOnly = true;                          // freeze typing while we switch
  bodyInput.readOnly = true;

  try {
    await saveNow();                                   // STEP 1: save the note on screen first

    if (hasUnsavedChanges) {                           // the save failed, so stay where we are
      setStatus("Couldn't save, so we stayed on this note.", true);
      return;
    }

    await doSwitch();                                  // STEP 2: only now change notes
  } catch (error) {
    console.error('Could not switch notes:', error);
    setStatus("Couldn't open that note.", true);
  } finally {
    titleInput.readOnly = false;                       // always unfreeze, whatever happened
    bodyInput.readOnly = false;
    isSwitching = false;
  }
}

// Open a saved note
async function openNote(noteId) {
  if (currentNote && noteId === currentNote.id) {
    closeAsideOnPhone();                               // already open: just get out of the way
    return;
  }

  await switchNotes(async function () {
    const note = await getNote(noteId);                // read it from the database
    if (!note || note.deleted) {
      renderNoteList();                                // it vanished (or was trashed): refresh the list
      return;
    }
    showNote(note);
    setStatus('Saved', false);
    closeAsideOnPhone();
    if (!phoneQuery.matches) {
      bodyInput.focus();                               // laptop: cursor in the writing box. Phone: no keyboard pop-up
    }
  });
}

// Start a fresh page
async function startNewNote() {
  const pageIsEmpty = titleInput.value.trim() === '' && bodyInput.value.trim() === '';

  if (pageIsEmpty) {
    closeAsideOnPhone();                               // already a blank page: stay on it
    bodyInput.focus();
    return;
  }

  await switchNotes(async function () {
    showNote(createNote());                            // a new note that is NOT saved until you type
    setStatus('', false);
    closeAsideOnPhone();
    bodyInput.focus();
  });
}

// ONE click listener on the whole list handles every row (this is "event delegation")
noteListElement.addEventListener('click', function (event) {
  const row = event.target.closest('.note-item');      // climb from whatever was clicked up to its row button
  if (row) {
    openNote(row.dataset.noteId);                      // the id we stored in data-note-id in Part A
  }
});

newNoteButton.addEventListener('click', startNewNote);
startUp();