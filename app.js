// Bring in the storage functions from storage.js
import './editor.js';                                           // the rich-text writing box (must load first)
import './format-bar.js';                                       // the floating bold/italic/heading bar
import './autoclose.js';                                        // closes brackets and quotes as you type
import { getPlaceRefs } from './refs.js';                        // references on words
import { parseQuery, noteMatches, findRanges, makeSnippet, appendHighlighted, showMatchesIn, clearMatchHighlight } from './search.js';   // searching
import { createNote, saveNote, getNote, getLatestNote, requestPersistentStorage, trashNote, restoreItem, purgeItem, listTrash, listLibrary } from './storage.js';
import { initLibrary, wireList, setRecords, renderTree, decorateScriptItem, openNewMenu, requestReveal, nextOrderIn, pathOf, kindOf, isSelecting, toggleSelect, setToolsVisible, setBrowsing } from './library.js';   // books, volumes and scripts
// Bring in the atmosphere tools, and apply the saved atmosphere straight away
import { startAtmosphere } from './apply-atmosphere.js';
startAtmosphere();
import { startLayout } from './layout.js';                       // the page size (full, centred, narrow, compact)
startLayout();                                                    // apply the saved page size as soon as the app starts
import './today.js';                                              // counts the words written today
import './pages.js';                                            // full pages over the writing area (Profile, Streak, Homework For Life)
import './prompt-bar.js';                                          // the writing prompt above the paper
import './strip.js';                                               // the strip above the prompt
import './mini-logo.js';                                           // which little quill drawing is your mini logo
import './homework.js';                                          // the Homework For Life page
import './phone.js';                                             // the phone layout and the writing-area gestures
import './install.js';                                           // install as an app, offline use, backup reminder
import './profile.js';                                             // your profile, and the handwritten imprint on the page
// Load the atmosphere picker (it sets itself up when it loads)
import './atmosphere-picker.js';                                                // runs as soon as this file loads

// app.js - the behaviour of Beyond (feature 1: the retractable side panel)

// ---- 1. Grab the elements we need, once, and give them names ----
const app = document.getElementById('app');                       // the big container
const toggleButton = document.getElementById('sidebar-toggle');   // the collapse arrow inside the aside
const asideTab = document.getElementById('aside-tab');           // the slim tab on the left edge (shown while the aside is closed)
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
  toggleButton.title = isOpen ? 'Hide notes' : 'Show notes';
  asideTab.setAttribute('aria-expanded', String(isOpen));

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
// The arrow at the top of the aside. On a laptop the aside withdraws into a slim rail (and the same arrow opens it again).
// On a phone it hides completely, and the slim tab on the left edge brings it back.
toggleButton.addEventListener('click', function () {
  const willOpen = app.classList.contains('sidebar-closed');
  if (!willOpen && viewMode === 'trash') {
    setView('notes');                              // the slim rail cannot show the trash, so go back to the notes first
  }
  setSidebarOpen(willOpen);
  if (!willOpen && phoneQuery.matches) {
    asideTab.focus();                              // on a phone the arrow is gone now, so the focus moves to the edge tab
  }
});

asideTab.addEventListener('click', function () {
  setSidebarOpen(true);                            // the slim tab on the left edge opens it
  toggleButton.focus();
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
let currentNoteIsSaved = false;  // true once this note exists in the database (controls the Delete button)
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
  currentNote.body = bodyInput.value;                  // plain text (search, word count, backup)
  currentNote.html = bodyInput.html;                   // the formatted copy
  currentNote.format = 'html';
  currentNote.refs = getPlaceRefs();                   // the references that belong to this note only
  currentNote.updatedAt = Date.now();

  try {
    await saveNote(currentNote); // wait until the database confirms
        renderNoteList();                                  // the list shows the new title, word count and time
            if (currentNote === noteBeingSaved) {
              currentNoteIsSaved = true;                       // now the note exists in the database
              updateDeleteButton();
    }                    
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
  let noteWasSaved = false; // did the note come from the datbase?

  try {
    currentNote = await getLatestNote();               // the most recently edited note, or null
    if (currentNote) {
      setStatus('Saved', false);
      noteWasSaved = true;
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

  showNote(currentNote, noteWasSaved);                 // put the note on the page and fill the list
  updateTrashButton();                                 // show how many notes are in the trash
  titleInput.readOnly = false;
  bodyInput.readOnly = false;
  bodyInput.focus();                                   // put the cursor in the writing box
}
// =====================================================================
// FEATURE 3, PART A: the note list in the aside
// =====================================================================

const noteListElement = document.getElementById('note-list');
const listEmptyElement = document.getElementById('list-empty');

// ---- Search: the words typed in the search box (empty list = not searching) ----
const searchInput = document.getElementById('search');
const goalLive = document.getElementById('goal-live');             // a hidden line that screen readers read out
let searchTerms = [];
let searchTimer = null;

// Say how many notes matched (screen readers only)
function announceResults(count) {
  if (searchTerms.length === 0) {
    return;
  }
  goalLive.textContent = count === 1 ? '1 note found' : count + ' notes found';
}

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

// One script row: the button that opens it, plus the options button (and the tick box in Select mode)
function makeScriptItem(note, options) {
  const item = document.createElement('li');
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'note-item';
  button.dataset.noteId = note.id;                 // remember which note this row belongs to (used in Part B)
  button.title = note.title.trim() || 'Untitled';  // the tooltip, useful when the aside is a slim rail

  // A one-letter label that only the slim rail shows
  const initial = document.createElement('span');
  initial.className = 'note-item-initial';
  initial.setAttribute('aria-hidden', 'true');
  initial.textContent = Array.from(note.title.trim() || 'Untitled')[0].toUpperCase();

  // Mark the row of the note that is open right now
  if (currentNote && note.id === currentNote.id) {
    button.classList.add('is-active');
    button.setAttribute('aria-current', 'true');
  }

  const title = document.createElement('span');
  title.className = 'note-item-title';
  const titleText = note.title.trim() || 'Untitled';
  appendHighlighted(title, titleText, note.title.trim() ? findRanges(titleText, searchTerms) : []);   // text nodes + <mark>, never as code

  const words = countWords(note.body);
  const meta = document.createElement('span');
  meta.className = 'note-item-meta';
  meta.textContent = words.toLocaleString() + (words === 1 ? ' word' : ' words') + ' · ' + formatEditedDate(note.updatedAt);

  button.appendChild(initial);
  button.appendChild(title);
  button.appendChild(meta);

  // While searching, say where the script lives ("Book › Volume")
  if (options && options.showPath) {
    const path = pathOf(note);
    if (path !== '') {
      const where = document.createElement('span');
      where.className = 'note-item-path';
      where.textContent = path;
      button.appendChild(where);
    }
  }

  // A short preview: squash all whitespace to single spaces, then keep the first 80 characters
  // While searching, the preview is a snippet around the first match, with the matching words highlighted
  const snippet = makeSnippet(note.body, searchTerms, 80);
  if (snippet.text !== '') {
    const preview = document.createElement('span');
    preview.className = 'note-item-preview';
    appendHighlighted(preview, snippet.text, snippet.ranges);
    button.appendChild(preview);
  }

  item.appendChild(button);
  decorateScriptItem(item, note);                  // library.js: the "..." options button, and the tick box in Select mode
  return item;
}

// Build the list from the database. It never throws, so a list problem can never look like a failed save.
async function renderNoteList() {
  try {
        if (viewMode === 'trash') {                        // the aside is showing the trash, so draw that list instead
      await renderTrashList();
      return;
    }

    const records = await listLibrary();               // scripts, volumes and books (trash left out)
    setRecords(records);                               // library.js keeps its own copy to draw the tree
    const allScripts = records.filter(function (record) { return kindOf(record) === 'script'; });
    const searching = searchTerms.length > 0;
    const notes = allScripts
      .filter(function (note) { return noteMatches(note, searchTerms); })   // while searching, only the matching scripts
      .sort(function (a, b) { return b.updatedAt - a.updatedAt; });
    listEmptyElement.textContent = searching && allScripts.length > 0
      ? 'No notes match what you typed.'
      : 'Nothing here yet. Start writing.';
    announceResults(notes.length);
    setBrowsing(!searching);                           // the folder bar (where you are) steps aside while searching

    noteListElement.textContent = '';                  // empty the list before rebuilding it
    listEmptyElement.hidden = searching ? notes.length > 0 : records.length > 0;

    // NOTE: no "await" from here to the end of the drawing, so two quick redraws can never mix their rows
    if (searching) {
      for (const note of notes) {                      // a flat list of matches, each with the book and volume it lives in
        noteListElement.appendChild(makeScriptItem(note, { showPath: true }));
      }
    } else {
      renderTree(noteListElement, makeScriptItem);     // books, then volumes, then loose scripts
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
function showNote(note, isSaved) {
  clearTimeout(saveTimer);                             // no waiting save from the previous note
  currentNote = note;
  currentNoteIsSaved = isSaved;                        // is this note already in the database?
  updateDeleteButton();                                // the Delete button shows only for saved notes

  titleInput.value = note.title;
  bodyInput.setContent(note);                          // shows the formatted copy (or the plain text of an older note)
  bodyInput.scrollTop = 0;                             // show the top of the note

  updateWordCount();
  document.dispatchEvent(new CustomEvent('beyond:note-shown', { detail: { note: note } }));   // today.js: the words on screen changed without typing
  requestReveal();                                     // open the volume and book that hold this script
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
    showSearchMatch();                                 // already open: still jump to the match
    closeAsideOnPhone();                               // and get out of the way
    return;
  }

  await switchNotes(async function () {
    const note = await getNote(noteId);                // read it from the database
    if (!note || note.deleted) {
      renderNoteList();                                // it vanished (or was trashed): refresh the list
      return;
    }
    showNote(note);
    showNote(note, true);
    showSearchMatch();                                 // searching? put the cursor at the first match
    setStatus('Saved', false);
    closeAsideOnPhone();
    if (!phoneQuery.matches) {
      bodyInput.focus();                               // laptop: cursor in the writing box. Phone: no keyboard pop-up
    }
  });
}

// Start a fresh script. parentId = the volume it should live in (or nothing, for a loose script).
async function startNewNote(parentId) {
  const holderId = typeof parentId === 'string' ? parentId : null;   // the click on the old button passed an Event, not an id
  setView('notes');                                    // if the trash was showing, go back to your notes

  const makeFresh = function () {
    const fresh = createNote();
    if (holderId) {
      fresh.parentId = holderId;
      fresh.order = nextOrderIn(holderId);             // at the end of that volume
    }
    return fresh;
  };

  const pageIsEmpty = titleInput.value.trim() === '' && bodyInput.value.trim() === '';
  if (pageIsEmpty && !currentNoteIsSaved && !isSwitching) {
    // The page on screen is already a blank, unsaved script: use it, but put it where it was asked to go
    currentNote.parentId = holderId;
    currentNote.order = holderId ? nextOrderIn(holderId) : 0;
    requestReveal();
    renderNoteList();
    closeAsideOnPhone();
    bodyInput.focus();
    return;
  }

  await switchNotes(async function () {
    showNote(makeFresh(), false);                      // a new script that is NOT saved until you type
    setStatus('', false);
    closeAsideOnPhone();
    bodyInput.focus();
  });
}

// ONE click listener on the whole list handles every row (this is "event delegation")
noteListElement.addEventListener('click', function (event) {
  const row = event.target.closest('.note-item');      // climb from whatever was clicked up to its row button
  if (row) {
    if (isSelecting()) {
      toggleSelect(row.dataset.noteId);                // Select mode: a click ticks the row
      return;
    }
    openNote(row.dataset.noteId);                      // the id we stored in data-note-id in Part A
  }
});

newNoteButton.addEventListener('click', function () {
  openNewMenu(newNoteButton);                          // script, volume or book
});
// =====================================================================
// FEATURE 3, PART C: delete, trash, restore, delete forever
// =====================================================================

const deleteButton = document.getElementById('delete-note');
const trashToggle = document.getElementById('trash-toggle');
const listHeading = document.getElementById('list-heading');
const confirmDialog = document.getElementById('confirm-dialog');
const confirmTitle = document.getElementById('confirm-title');
const confirmMessage = document.getElementById('confirm-message');
const confirmOk = document.getElementById('confirm-ok');

let viewMode = 'notes';          // which list the aside shows: 'notes' or 'trash'

// The Delete button shows only when the open note exists in the database
function updateDeleteButton() {
  deleteButton.hidden = !currentNoteIsSaved;
}

// The label of the button at the bottom of the aside: "Trash (2)" or "Back to notes"
// What the trash view shows: things that went to the trash together with a book or volume are folded into it ("+N inside")
function foldTrash(all) {
  const ids = new Set(all.map(function (record) { return record.id; }));
  const inside = new Map();
  all.forEach(function (record) {
    if (record.trashedWith && ids.has(record.trashedWith)) {
      inside.set(record.trashedWith, (inside.get(record.trashedWith) || 0) + 1);
    }
  });
  const shown = all.filter(function (record) { return !(record.trashedWith && ids.has(record.trashedWith)); });
  return { shown: shown, inside: inside };
}

async function updateTrashButton() {
  if (viewMode === 'trash') {
    trashToggle.textContent = '← Back to notes';
    return;
  }
  try {
    const trashed = foldTrash(await listTrash()).shown;
    trashToggle.textContent = trashed.length > 0 ? 'Trash (' + trashed.length + ')' : 'Trash';
  } catch (error) {
    console.error('Could not count the trash:', error);
  }
}

// Switch the aside between 'notes' and 'trash'
function setView(mode) {
  viewMode = mode;
  if (mode === 'trash') {
    setSidebarOpen(true);                              // the trash needs the full panel, not the slim rail
  }
  listHeading.hidden = mode !== 'trash';               // the "Trash" heading shows only in the trash view
  setToolsVisible(mode !== 'trash');                   // the Select tools belong to your scripts, not the trash
  renderNoteList();                                    // draws the list that matches viewMode
  updateTrashButton();
}

// Draw the trash list. Each row has Restore and Delete forever buttons.
async function renderTrashList() {
  const folded = foldTrash(await listTrash());
  const allTrash = folded.shown;
  const notes = allTrash.filter(function (note) { return noteMatches(note, searchTerms); });   // search works in the trash too

  noteListElement.textContent = '';
  listEmptyElement.textContent = searchTerms.length > 0 && allTrash.length > 0 ? 'No deleted notes match what you typed.' : 'The trash is empty.';
  announceResults(notes.length);
  listEmptyElement.hidden = notes.length > 0;

  for (const note of notes) {
    const item = document.createElement('li');
    const box = document.createElement('div');
    box.className = 'trash-item';

    const kind = kindOf(note);
    const title = document.createElement('span');
    title.className = 'note-item-title';
    const trashTitle = note.title.trim() || (kind === 'script' ? 'Untitled' : kind === 'volume' ? 'Untitled volume' : 'Untitled book');
    appendHighlighted(title, trashTitle, note.title.trim() ? findRanges(trashTitle, searchTerms) : []);

    const meta = document.createElement('span');
    meta.className = 'note-item-meta';
    const insideCount = folded.inside.get(note.id) || 0;
    meta.textContent = (kind === 'script' ? '' : (kind === 'book' ? 'Book' : 'Volume') + ' \u00B7 ')
      + 'Deleted ' + formatEditedDate(note.deletedAt || note.updatedAt)
      + (insideCount > 0 ? ' \u00B7 +' + insideCount + ' inside' : '');

    const actions = document.createElement('div');
    actions.className = 'trash-actions';

    const restoreButton = document.createElement('button');
    restoreButton.type = 'button';
    restoreButton.className = 'trash-action';
    restoreButton.textContent = 'Restore';
    restoreButton.dataset.action = 'restore';
    restoreButton.dataset.noteId = note.id;

    const purgeButton = document.createElement('button');
    purgeButton.type = 'button';
    purgeButton.className = 'trash-action trash-action-danger';
    purgeButton.textContent = 'Delete forever';
    purgeButton.dataset.action = 'purge';
    purgeButton.dataset.noteId = note.id;

    actions.appendChild(restoreButton);
    actions.appendChild(purgeButton);
    box.appendChild(title);
    box.appendChild(meta);
    box.appendChild(actions);
    item.appendChild(box);
    noteListElement.appendChild(item);
  }
}

// Ask a yes/no question in the dialog box. Gives back a promise of true (confirmed) or false (cancelled).
function askToConfirm(title, message, confirmLabel, isDangerous) {
  return new Promise(function (resolve) {
    confirmTitle.textContent = title;
    confirmMessage.textContent = message;
    confirmOk.textContent = confirmLabel;
    confirmOk.className = isDangerous ? 'button button-danger' : 'button button-primary';

    confirmDialog.returnValue = '';                    // forget the answer from last time
    // The 'close' event fires on a button, on Escape, anything. { once: true } removes the listener after one use.
    confirmDialog.addEventListener('close', function () {
      resolve(confirmDialog.returnValue === 'ok');     // only the "ok" button counts as yes
    }, { once: true });

    confirmDialog.showModal();                         // dims the page and puts the box on top
  });
}

// The Delete button: ask, then move the open note to the trash
async function moveCurrentNoteToTrash() {
  if (!currentNote || !currentNoteIsSaved || isSwitching) {
    return;
  }

  const name = titleInput.value.trim() || 'Untitled';
  const sure = await askToConfirm(
    'Move to trash?',
    '"' + name + '" will move to the trash. You can restore it from there.',
    'Move to trash',
    false
  );
  if (!sure) {
    return;                                            // cancelled: nothing changes
  }

  // switchNotes saves any waiting words FIRST, so the trashed copy holds your latest text
  await switchNotes(async function () {
    try {
      await trashNote(currentNote.id);
      const next = await getLatestNote();              // open the most recently edited remaining note...
      if (next) {
        showNote(next, true);
      } else {
        showNote(createNote(), false);                 // ...or a blank page if that was the last one
      }
      setStatus('Moved to trash', false);
      updateTrashButton();
    } catch (error) {
      console.error('Could not move to trash:', error);
      setStatus("Couldn't move it to the trash.", true);
    }
  });
}

// Restore and Delete forever (one listener for the whole list again: event delegation)
noteListElement.addEventListener('click', async function (event) {
  const actionButton = event.target.closest('.trash-action');
  if (!actionButton) {
    return;
  }

  const noteId = actionButton.dataset.noteId;

  try {
    if (actionButton.dataset.action === 'restore') {
      await restoreItem(noteId);                       // a volume or book also brings back what went to the trash with it
    } else if (actionButton.dataset.action === 'purge') {
      const name = actionButton.closest('.trash-item').querySelector('.note-item-title').textContent;
      const sure = await askToConfirm(
        'Delete forever?',
        '"' + name + '" will be erased for good. This cannot be undone.',
        'Delete forever',
        true
      );
      if (!sure) {
        return;
      }
      await purgeItem(noteId);                         // erases it and whatever went to the trash with it
    }
    renderNoteList();                                  // redraw the trash list (the note is gone from it)
    updateTrashButton();
  } catch (error) {
    console.error('Trash action failed:', error);
    setStatus("Couldn't do that. Please try again.", true);
  }
});

// Called by library.js after it changed something in the database (made, moved, renamed or deleted a volume or book)
async function afterLibraryChange() {
  try {
    if (currentNote && currentNoteIsSaved) {
      const fresh = await getNote(currentNote.id);
      if (!fresh || fresh.deleted) {
        // the open script went to the trash together with its volume: open another one
        const next = await getLatestNote();
        showNote(next || createNote(), Boolean(next));
        setStatus('', false);
      } else {
        // saveNow writes the WHOLE record, so keep the place in the tree up to date or the next save would undo the move
        currentNote.parentId = fresh.parentId || null;
        currentNote.order = fresh.order || 0;
      }
    }
  } catch (error) {
    console.error('Could not refresh after a change:', error);
  }
  await renderNoteList();
  await updateTrashButton();
}

initLibrary({
  refresh: renderNoteList,
  startNewScript: startNewNote,
  openNote: openNote,                                                 // lets the library open the empty script it just made
  flush: saveNow,
  changed: afterLibraryChange,
  currentParentId: function () { return currentNote ? currentNote.parentId || null : null; },   // the volume that holds the open script
  currentNoteId: function () { return currentNote ? currentNote.id : null; }                   // so the library can remember the last script opened in each book
});
wireList(noteListElement);

deleteButton.addEventListener('click', moveCurrentNoteToTrash);

trashToggle.addEventListener('click', function () {
  setView(viewMode === 'trash' ? 'notes' : 'trash');
});
// =====================================================================
// FEATURE 6: search
// =====================================================================

// In the open note: highlight the matches and bring the first one into view
function showSearchMatch() {
  if (searchTerms.length === 0) {
    return;
  }
  showMatchesIn(bodyInput, searchTerms);
}

// Typing in the search box: wait a moment after the last key, then narrow the list
searchInput.addEventListener('input', function () {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(function () {
    searchTerms = parseQuery(searchInput.value);
    if (searchTerms.length === 0) {
      clearMatchHighlight();                           // the box was emptied: the highlights go too
    }
    renderNoteList();
  }, 150);
});

// Escape inside the search box clears it (and does not also close the aside)
searchInput.addEventListener('keydown', function (event) {
  if (event.key === 'Escape' && searchInput.value !== '') {
    event.stopPropagation();
    searchInput.value = '';
    searchInput.dispatchEvent(new Event('input'));
  }
});

// Typing in the note ends the highlighting (it would be wrong once the words change)
bodyInput.addEventListener('input', clearMatchHighlight);

// =====================================================================
// SWIPE TO CLOSE: on a phone, drag the open aside to the left to close it
// =====================================================================

const sidebarElement = document.getElementById('sidebar');

const SWIPE_MIN_MOVE = 10;          // pixels the finger must move before we decide what it is doing
const SWIPE_CLOSE_FRACTION = 0.3;   // dragged past 30% of the panel's width = close
const SWIPE_FLICK_SPEED = 0.5;      // pixels per millisecond: a quick flick closes even when short
const SWIPE_FLICK_MIN_DISTANCE = 30;

let swipe = null;                   // null when no finger is down; otherwise an object describing the gesture
let swipeJustEnded = false;         // used to ignore the click that can follow a drag

// 1. A finger touches the panel: remember where and when
sidebarElement.addEventListener('pointerdown', function (event) {
  const isFinger = event.pointerType === 'touch' || event.pointerType === 'pen';   // not the mouse: dragging with a mouse selects text
  if (!isFinger || !phoneQuery.matches || app.classList.contains('sidebar-closed')) {
    return;
  }
  swipe = {
    pointerId: event.pointerId,     // which finger (there can be several)
    startX: event.clientX,
    startY: event.clientY,
    startTime: event.timeStamp,
    dx: 0,                          // how far it has moved sideways
    dragging: false                 // becomes true once we know it is a sideways drag
  };
});

// 2. The finger moves: decide if it is scrolling or swiping, then follow it
sidebarElement.addEventListener('pointermove', function (event) {
  if (!swipe || event.pointerId !== swipe.pointerId) {
    return;
  }

  const dx = event.clientX - swipe.startX;
  const dy = event.clientY - swipe.startY;

  if (!swipe.dragging) {
    if (Math.abs(dx) < SWIPE_MIN_MOVE && Math.abs(dy) < SWIPE_MIN_MOVE) {
      return;                       // still too small to tell
    }
    if (Math.abs(dy) > Math.abs(dx)) {
      swipe = null;                 // mostly up-down: this is scrolling the list, so we leave it alone
      return;
    }
    swipe.dragging = true;          // mostly sideways: it is a swipe
    sidebarElement.setPointerCapture(event.pointerId);   // keep receiving this finger's events even if it leaves the panel
    sidebarElement.style.transition = 'none';            // no animation while the panel follows the finger
  }

  swipe.dx = Math.min(0, dx);       // only leftward movement counts (left is negative)
  sidebarElement.style.transform = 'translateX(' + swipe.dx + 'px)';
  backdrop.style.opacity = String(1 - Math.min(1, Math.abs(swipe.dx) / sidebarElement.offsetWidth));   // the dark sheet fades as you pull
});

// 3. The finger lifts (or the browser takes the gesture over): close, or spring back
function endSwipe(event) {
  if (!swipe || event.pointerId !== swipe.pointerId) {
    return;
  }

  const finished = swipe;
  swipe = null;
  if (!finished.dragging) {
    return;                         // it was only a tap: the normal click handlers deal with it
  }

  const width = sidebarElement.offsetWidth;
  const elapsed = Math.max(1, event.timeStamp - finished.startTime);
  const speed = finished.dx / elapsed;                   // negative when moving left

  const draggedFarEnough = finished.dx < -width * SWIPE_CLOSE_FRACTION;
  const flicked = finished.dx < -SWIPE_FLICK_MIN_DISTANCE && speed < -SWIPE_FLICK_SPEED;
  const shouldClose = event.type !== 'pointercancel' && (draggedFarEnough || flicked);

  // Give control back to the CSS: remove our temporary styles, then change the class.
  // The CSS transition then carries the panel the rest of the way from where the finger left it.
  sidebarElement.style.transition = '';
  sidebarElement.style.transform = '';
  backdrop.style.opacity = '';
  if (shouldClose) {
    setSidebarOpen(false);
  }

  swipeJustEnded = true;
  setTimeout(function () { swipeJustEnded = false; }, 100);
}

sidebarElement.addEventListener('pointerup', endSwipe);
sidebarElement.addEventListener('pointercancel', endSwipe);

// A drag can end with a click on whatever was under the finger. Stop that click so a swipe never opens a note.
// The "true" makes this listener run first, in the capture phase, before the list's own click listener.
sidebarElement.addEventListener('click', function (event) {
  if (swipeJustEnded) {
    event.stopPropagation();
    event.preventDefault();
  }
}, true);
startUp();