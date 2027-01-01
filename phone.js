// phone.js - the phone layout: round top bar, bottom pill, bottom tabs, and the writing-area gestures.
//
// WHAT: on a phone (screen narrower than 700px) Beyond shows
//         - a top bar: menu button, the page title with its book and volume, and a group of buttons (New, Atmosphere, More)
//         - the page as one large rounded card, with the writing prompt as a chip at the top of it
//         - a bottom pill: + (New), your words today with the goal bar, a greyed-out mic (Dictate is coming), and a Focus button
//         - bottom tabs: Notes and Me; each opens an arc (Write / Streak and Profile)
//       Laptops and tablets keep the layout they had. Nothing here changes how notes are saved.
// HOW:  most buttons here simply press an existing button (Sprint, Focus, the atmosphere button, Delete...), so each feature still lives in one place.
//
// GESTURES in the blank part of the writing area (the empty space below your last line):
//       TAP         puts the cursor at the end of your writing (or at the very beginning of the page when it is empty)
//       DOUBLE TAP  hides or shows the menus (top bar, pill and tabs)
//       LONG PRESS  goes full screen (focus mode); a long press again comes back
//       On your words a long press and a double tap keep doing what the phone normally does (select a word).
//       The title in the top bar does the same double tap and long press, so a full page (no blank space) still has a way.

import { openNewMenu, newScriptNearby } from './library.js';
import { showPage, hidePage, currentPage } from './pages.js';      // Profile, Streak and Homework For Life pages
import { listLibrary } from './storage.js';
import { backupNow } from './backup.js';

const phone = window.matchMedia('(max-width: 699px)');
const root = document.documentElement;
const app = document.getElementById('app');
const main = document.querySelector('main.main');
const editor = document.querySelector('.editor');
const body = document.getElementById('note-body');
const titleInput = document.getElementById('note-title');
const promptBar = document.getElementById('prompt-bar');
const sprintButton = document.getElementById('strip-sprint');
const sprintText = document.getElementById('strip-sprint-text');
const focusButton = document.getElementById('strip-focus');
const focusExit = document.getElementById('focus-exit');
const deleteButton = document.getElementById('delete-note');
const saveStatus = document.getElementById('save-status');

const phTitle = document.getElementById('ph-title');
const phSub = document.getElementById('ph-sub');
const phMenu = document.getElementById('ph-menu');
const phNew = document.getElementById('ph-new');
const phAtmo = document.getElementById('ph-atmo');
const phMore = document.getElementById('ph-more');
const phPlus = document.getElementById('ph-plus');
const phFocus = document.getElementById('ph-focus');
const phHandle = document.getElementById('ph-handle');
const tabs = document.getElementById('phone-tabs');

let currentNote = null;                                            // the note on screen (we only need its holder, to show "Saga > Part One")
let pathText = '';

// ---- 1. Top bar: the title, and where the page lives ----
function showTitle() {
  phTitle.textContent = titleInput.value.trim() || 'Untitled';
}

async function findPath() {
  pathText = '';
  if (currentNote && currentNote.parentId) {
    try {
      const all = await listLibrary();
      const byId = new Map(all.map(function (record) { return [record.id, record]; }));
      const names = [];
      let holder = byId.get(currentNote.parentId);
      let guard = 0;
      while (holder && guard++ < 5) {
        names.unshift(holder.title.trim() || (holder.kind === 'book' ? 'Untitled book' : 'Untitled volume'));
        holder = holder.parentId ? byId.get(holder.parentId) : null;
      }
      pathText = names.join(' \u203A ');
    } catch (error) {
      pathText = '';
    }
  }
  showSub();
}

function showSub() {
  let text = pathText || 'Beyond';
  if (sprintButton.getAttribute('aria-pressed') === 'true') {
    text = 'Sprint ' + sprintText.textContent;                     // the running countdown
  } else {
    const status = saveStatus.textContent.trim();
    if (status && !/^saved/i.test(status)) {
      text += ' \u00b7 ' + status;                                 // "Saving..." or a save problem
    }
  }
  phSub.textContent = text;
}

document.addEventListener('beyond:note-shown', function (event) {
  currentNote = event.detail && event.detail.note ? event.detail.note : null;
  showTitle();
  findPath();
});
titleInput.addEventListener('input', showTitle);
new MutationObserver(showSub).observe(saveStatus, { childList: true, characterData: true, subtree: true });
new MutationObserver(showSub).observe(sprintText, { childList: true, characterData: true, subtree: true });
new MutationObserver(showSub).observe(sprintButton, { attributes: true, attributeFilter: ['aria-pressed'] });
showTitle();
showSub();

// ---- 2. The buttons: each one presses an existing button or menu ----
phMenu.addEventListener('click', function () { setTab('notes'); });
phNew.addEventListener('click', function () { openNewMenu(phNew); });
phPlus.addEventListener('click', function () { newScriptNearby(); });   // the + in the bottom bar makes a new script and nothing else
phAtmo.addEventListener('click', function () { document.getElementById('atmosphere-toggle').click(); });
phFocus.addEventListener('click', function () { enterFocus(); });

// The "More" menu (it reuses the look of the notes menus)
let moreMenu = null;
function closeMore() {
  if (moreMenu) {
    moreMenu.remove();
    moreMenu = null;
    document.removeEventListener('pointerdown', outsideMore, true);
    document.removeEventListener('keydown', keysMore, true);
    phMore.setAttribute('aria-expanded', 'false');
  }
}
function outsideMore(event) {
  if (moreMenu && !moreMenu.contains(event.target) && event.target !== phMore && !phMore.contains(event.target)) {
    closeMore();
  }
}
function keysMore(event) {
  if (event.key === 'Escape') {
    closeMore();
    phMore.focus();
  }
}
function openMore() {
  closeMore();
  const sprinting = sprintButton.getAttribute('aria-pressed') === 'true';
  const entries = [
    { label: sprinting ? 'Stop the sprint' : 'Start a sprint', run: function () { sprintButton.click(); } },
    { label: 'Focus mode', run: function () { enterFocus(); } },
    { label: root.dataset.bars === 'off' ? 'Show the menus' : 'Hide the menus', run: function () { setBars(root.dataset.bars === 'off'); } },
    { label: 'Save a backup now', run: function () { return backupNow(); } },
    deleteButton.hidden ? null : { label: 'Delete this page', danger: true, run: function () { deleteButton.click(); } }
  ].filter(Boolean);
  moreMenu = document.createElement('div');
  moreMenu.className = 'lib-menu ph-more-menu';
  moreMenu.setAttribute('role', 'menu');
  entries.forEach(function (entry) {
    const item = document.createElement('button');
    item.type = 'button';
    item.className = 'lib-menu-item' + (entry.danger ? ' is-danger' : '');
    item.setAttribute('role', 'menuitem');
    item.textContent = entry.label;
    item.addEventListener('click', function () {
      closeMore();
      Promise.resolve(entry.run()).catch(function (error) { console.error('Menu action failed:', error); });
    });
    moreMenu.appendChild(item);
  });
  document.body.appendChild(moreMenu);
  const rect = phMore.getBoundingClientRect();
  moreMenu.style.top = (rect.bottom + 6) + 'px';
  moreMenu.style.left = Math.max(8, Math.min(rect.right - moreMenu.offsetWidth, window.innerWidth - moreMenu.offsetWidth - 8)) + 'px';
  phMore.setAttribute('aria-expanded', 'true');
  document.addEventListener('pointerdown', outsideMore, true);
  document.addEventListener('keydown', keysMore, true);
  moreMenu.querySelector('.lib-menu-item').focus();
}
phMore.addEventListener('click', function () { moreMenu ? closeMore() : openMore(); });

// ---- 3. Bottom tabs and the two arcs ----
// Only two tabs are left: Notes and Me. Tapping one fans an ARC of round buttons out of it.
//   Notes arc: Write            (open while the notes page is open, so you can always get back to your page)
//   Me arc:    Streak, Profile  (open until you pick one, tap outside, or press Escape)
// If an older index.html is still in use (no arcs in it), the arcs are simply skipped and everything else keeps working.
const arcs = {};
['notes', 'me'].forEach(function (name) { const found = document.getElementById('arc-' + name); if (found) { arcs[name] = found; } });
const scrim = document.getElementById('tab-scrim') || document.createElement('div');
const ARC_RADIUS = 92;                                             // distance from the tab to the buttons, in px
const ARC_STEP = 50;                                               // angle between two buttons, in degrees
let notesArcFolded = false;                                        // the person tapped Notes again to fold the arc away
let meArcWanted = false;

function setTab(name) {
  closeMore();
  if (name === 'write') {
    hidePage();                                                    // closes a Profile, Streak or Homework page
    document.getElementById('backdrop').click();                   // closes the notes page
    body.focus({ preventScroll: true });
  } else if (name === 'notes') {
    if (app.classList.contains('sidebar-closed')) {
      document.getElementById('aside-tab').click();                // opens the notes page
    }
  } else if (name === 'streak') {
    showPage('streak');                                            // its own page (a placeholder for now)
  } else if (name === 'homework' || name === 'hub') {
    document.getElementById('backdrop').click();                   // leave the notes page if it was open
    showPage(name);                                                // its own page (a placeholder for now)
  } else if (name === 'profile') {
    document.getElementById('profile-button').click();
  }
}

// Place one arc: the buttons sit on a circle around the middle of their tab, and a soft band is drawn behind them.
function layoutArc(arc) {
  const tab = tabs.querySelector('[data-tab="' + arc.dataset.for + '"]');
  if (!tab) { return; }
  const rect = tab.getBoundingClientRect();
  if (!rect.width) { return; }
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const items = Array.from(arc.querySelectorAll('.arc-item'));
  const left = arc.dataset.side === 'left';
  // Buttons lean towards the middle of the screen, away from the nearest edge: Notes fans up and to the right, Me up and to the left.
  const first = left ? 75 : 105;
  const angles = items.map(function (item, i) { return left ? first - i * ARC_STEP : first + i * ARC_STEP; });
  items.forEach(function (item, i) {
    const rad = angles[i] * Math.PI / 180;
    const x = cx + ARC_RADIUS * Math.cos(rad);
    const y = cy - ARC_RADIUS * Math.sin(rad);
    item.style.left = x + 'px';
    item.style.top = y + 'px';
    item.style.setProperty('--fx', (cx - x) + 'px');                // where each button starts: inside its tab
    item.style.setProperty('--fy', (cy - y) + 'px');
  });
  // The arc behind the buttons: a thin SVG line a little longer than the buttons on both ends
  const pad = 24;
  const a0 = Math.max(Math.min.apply(null, angles) - pad, 6);      // never dip below the tab or off the screen edge
  const a1 = Math.min(Math.max.apply(null, angles) + pad, 174);
  const point = function (deg) { const r = deg * Math.PI / 180; return [cx + ARC_RADIUS * Math.cos(r), cy - ARC_RADIUS * Math.sin(r)]; };
  const from = point(a1);                                          // draw from the larger angle (the left end) to the smaller one
  const to = point(a0);
  const ring = arc.querySelector('.arc-ring');
  ring.setAttribute('viewBox', '0 0 ' + window.innerWidth + ' ' + window.innerHeight);
  ring.querySelector('path').setAttribute('d', 'M ' + from[0].toFixed(1) + ' ' + from[1].toFixed(1) + ' A ' + ARC_RADIUS + ' ' + ARC_RADIUS + ' 0 0 1 ' + to[0].toFixed(1) + ' ' + to[1].toFixed(1));
}

// One place decides which arcs are open, from the state of the page.
function refreshArcs() {
  const root = document.documentElement;
  const notesOpen = !app.classList.contains('sidebar-closed');
  const hidden = root.dataset.keyboard === 'on' || root.dataset.bars === 'off' || root.dataset.focus === 'on';   // tabs are not on screen
  const open = {
    notes: notesOpen && !notesArcFolded && !hidden,
    me: meArcWanted && !hidden
  };
  Object.keys(arcs).forEach(function (name) {
    const arc = arcs[name];
    if (open[name]) { layoutArc(arc); }
    arc.classList.toggle('is-open', open[name]);
    arc.querySelectorAll('.arc-item').forEach(function (item) { item.tabIndex = open[name] ? 0 : -1; });
  });
  scrim.classList.toggle('is-open', open.me);
  const notesTab = tabs.querySelector('[data-tab="notes"]');
  const meTab = tabs.querySelector('[data-tab="me"]');
  const homeworkTab = tabs.querySelector('[data-tab="homework"]');
  const hubTab = tabs.querySelector('[data-tab="hub"]');
  const page = currentPage();
  if (notesTab) { notesTab.classList.toggle('is-on', notesOpen); notesTab.setAttribute('aria-expanded', String(open.notes)); }
  if (meTab) { meTab.classList.toggle('is-on', open.me || page === 'streak' || page === 'profile'); meTab.setAttribute('aria-expanded', String(open.me)); }
  if (homeworkTab) { homeworkTab.classList.toggle('is-on', page === 'homework'); }
  if (hubTab) { hubTab.classList.toggle('is-on', page === 'hub'); }
}

tabs.addEventListener('click', function (event) {
  const button = event.target.closest('[data-tab]');
  if (!button) { return; }
  closeMore();
  if (button.dataset.tab === 'write' || button.dataset.tab === 'streak') {
    setTab(button.dataset.tab);                                    // an older index.html still has these as tabs
    return;
  }
  if (button.dataset.tab === 'homework' || button.dataset.tab === 'hub') {
    meArcWanted = false;
    if (currentPage() === button.dataset.tab) { hidePage(); } else { setTab(button.dataset.tab); }   // tap again to go back to writing
    refreshArcs();
    return;
  }
  if (button.dataset.tab === 'me' && !arcs.me) {
    setTab('profile');                                             // an older index.html has no arc: Me opens the profile as before
    return;
  }
  if (button.dataset.tab === 'notes') {
    meArcWanted = false;
    if (app.classList.contains('sidebar-closed')) {
      notesArcFolded = false;
      setTab('notes');                                             // opens the notes page; the arc comes out with it
    } else {
      notesArcFolded = !notesArcFolded;                            // the page is already open: tap again to fold or unfold the arc
    }
  } else if (button.dataset.tab === 'me') {
    meArcWanted = !meArcWanted;
  }
  refreshArcs();
});

Object.keys(arcs).forEach(function (name) {
  arcs[name].addEventListener('click', function (event) {
    const item = event.target.closest('[data-go]');
    if (!item) { return; }
    meArcWanted = false;
    if (item.dataset.go === 'write') { notesArcFolded = false; }
    setTab(item.dataset.go);
    refreshArcs();
  });
});
scrim.addEventListener('pointerdown', function () { meArcWanted = false; refreshArcs(); });
document.addEventListener('keydown', function (event) {
  if (event.key === 'Escape' && meArcWanted) { meArcWanted = false; refreshArcs(); }
});
// Whatever opens a page (Streak, Profile, Homework, Hub) on a phone, the notes page steps aside first,
// so a page can never open hidden underneath it.
document.addEventListener('beyond:page', function (event) {
  if (event.detail && event.detail.name && window.matchMedia('(max-width: 699px)').matches &&
      !app.classList.contains('sidebar-closed')) {
    document.getElementById('backdrop').click();                   // closes the notes page
  }
});
new MutationObserver(function () {
  if (app.classList.contains('sidebar-closed')) { notesArcFolded = false; }   // next time the notes page opens, the arc comes out again
  refreshArcs();
}).observe(app, { attributes: true, attributeFilter: ['class'] });
new MutationObserver(refreshArcs).observe(document.documentElement, { attributes: true, attributeFilter: ['data-keyboard', 'data-bars', 'data-focus', 'data-page'] });
window.addEventListener('resize', refreshArcs);
refreshArcs();

// ---- 4. Hide or show the menus; focus (full screen) ----
function setBars(show) {
  root.dataset.bars = show ? 'on' : 'off';
  closeMore();
}
phHandle.addEventListener('click', function () { setBars(true); });

function enterFocus() {
  if (root.dataset.focus !== 'on') {
    focusButton.click();
    const request = root.requestFullscreen || root.webkitRequestFullscreen;
    if (request && !document.fullscreenElement) {
      try { Promise.resolve(request.call(root)).catch(function () { /* the phone refused: focus mode still works */ }); } catch (error) { /* same */ }
    }
  }
}
function leaveFocus() {
  if (root.dataset.focus === 'on') {
    focusExit.click();
  }
  if (document.fullscreenElement && document.exitFullscreen) {
    document.exitFullscreen().catch(function () { /* already out */ });
  }
}
document.addEventListener('fullscreenchange', function () {
  if (!document.fullscreenElement && root.dataset.focus === 'on') {
    focusExit.click();                                             // left full screen with the phone's own gesture: leave focus too
  }
});
new MutationObserver(function () {
  if (root.dataset.focus !== 'on' && document.fullscreenElement && document.exitFullscreen) {
    document.exitFullscreen().catch(function () { /* already out */ });   // focus ended (Escape, exit button): leave full screen too
  }
}).observe(root, { attributes: true, attributeFilter: ['data-focus'] });

// ---- 5. The prompt chip lives inside the card on a phone ----
function placePrompt() {
  if (phone.matches) {
    if (promptBar.parentElement !== editor) {
      editor.insertBefore(promptBar, editor.firstChild);
    }
  } else if (promptBar.parentElement === editor) {
    main.insertBefore(promptBar, editor);                          // back above the paper on bigger screens
  }
}
phone.addEventListener('change', function () { placePrompt(); setBars(true); });
placePrompt();

// ---- 6. The keyboard: hide the tabs while it is open, so the pill sits just above it ----
let baseHeight = window.innerHeight;
function checkKeyboard() {
  const typing = document.activeElement === body || document.activeElement === titleInput || document.activeElement === document.getElementById('search');
  if (!typing) {
    baseHeight = Math.max(baseHeight, window.innerHeight);
    if (Math.abs(window.innerHeight - baseHeight) > 200) { baseHeight = window.innerHeight; }   // rotated
  }
  const open = typing && window.innerHeight < baseHeight - 150;
  root.dataset.keyboard = open ? 'on' : 'off';
}
window.addEventListener('resize', checkKeyboard);
document.addEventListener('focusin', checkKeyboard);
document.addEventListener('focusout', function () { setTimeout(checkKeyboard, 50); });

// ---- 7. Gestures in the blank part of the writing area ----
function lastContentBottom() {
  const range = document.createRange();
  range.selectNodeContents(body);
  const rects = range.getClientRects();
  let bottom = body.getBoundingClientRect().top;
  for (let i = 0; i < rects.length; i += 1) {
    bottom = Math.max(bottom, rects[i].bottom);
  }
  if (body.textContent.length || body.querySelector('img, hr')) {
    return bottom;
  }
  return body.getBoundingClientRect().top + 48;                    // an empty page: the first line (with its hint) is yours; the space below is blank
}
function isBlank(event) {
  const target = event.target;
  if (target === editor) {
    return true;                                                   // the paper's own margin
  }
  if (target !== body) {
    return false;                                                  // a word, a button, the title, the prompt...
  }
  return event.clientY > lastContentBottom() + 4;                  // below the last line
}
function putCursor() {
  const title = titleInput.value.trim();
  const empty = body.textContent.trim() === '' && !body.querySelector('img');
  if (empty && title === '') {
    titleInput.focus();
    titleInput.setSelectionRange(0, 0);                            // the very beginning of the page
    return;
  }
  body.focus();
  const selection = window.getSelection();
  const range = document.createRange();
  range.selectNodeContents(body);
  range.collapse(empty);                                           // empty body: the start; otherwise the end of the last character
  selection.removeAllRanges();
  selection.addRange(range);
  body.scrollTop = empty ? 0 : body.scrollHeight;
}

// One small helper gives an element tap / double-tap / long-press using real touch events.
// (A phone treats a long press and a double tap on text as "select a word", and may cancel the touch to do it,
//  so we handle the touch ourselves, and only where it is safe: blank space, and the title in the top bar.)
let lastTouchTime = 0;
function gestures(element, options) {
  let touch = null;                                                // the finger that is down right now
  let longFired = false;
  let last = { time: 0, x: 0, y: 0 };

  function startLong() {
    if (touch && !longFired) {
      longFired = true;
      clearTimeout(touch.timer);
      options.onLong();
      if (navigator.vibrate) { navigator.vibrate(15); }
    }
  }
  element.addEventListener('touchstart', function (event) {
    lastTouchTime = Date.now();
    longFired = false;
    if (event.touches.length !== 1 || !options.accept(event)) {
      if (touch) { clearTimeout(touch.timer); }
      touch = null;
      return;
    }
    const point = event.touches[0];
    touch = { x: point.clientX, y: point.clientY };
    touch.timer = setTimeout(startLong, 420);                      // a little before the phone's own long press (about 500 ms)
  }, { passive: true });
  element.addEventListener('touchmove', function (event) {
    if (touch && Math.hypot(event.touches[0].clientX - touch.x, event.touches[0].clientY - touch.y) > 10) {
      clearTimeout(touch.timer);
      touch = null;                                                // it is a scroll or a drag
    }
  }, { passive: true });
  element.addEventListener('touchcancel', function () {
    if (touch) { clearTimeout(touch.timer); }
    touch = null;
  }, { passive: true });
  element.addEventListener('touchend', function (event) {
    if (!touch) {
      return;
    }
    clearTimeout(touch.timer);
    const spot = touch;
    touch = null;
    if (event.cancelable) {
      event.preventDefault();                                      // we handled this touch: no word selection, no second click
    }
    if (longFired) {
      return;
    }
    const now = Date.now();
    if (options.onDouble && now - last.time < 350 && Math.hypot(spot.x - last.x, spot.y - last.y) < 40) {
      last = { time: 0, x: 0, y: 0 };
      options.onDouble();
      return;
    }
    last = { time: now, x: spot.x, y: spot.y };
    options.onTap();
  }, { passive: false });
  // The phone's long-press menu: it is ours, so no word selection and no menu. If it arrives first, it counts as the long press.
  element.addEventListener('contextmenu', function (event) {
    if (touch || longFired || Date.now() - lastTouchTime < 1500) {
      event.preventDefault();
      if (touch) { startLong(); }
    }
  });
}

function toggleFocus() {
  if (root.dataset.focus === 'on') { leaveFocus(); } else { enterFocus(); }
}
function toggleBars() {
  setBars(root.dataset.bars === 'off');
}

// the blank part of the writing area
gestures(editor, {
  accept: function (event) { return isBlank({ target: event.target, clientY: event.touches[0].clientY }); },
  onTap: putCursor,                                                // the cursor goes to the end (or the start of an empty page)
  onDouble: function () { if (phone.matches) { toggleBars(); } },
  onLong: function () { if (phone.matches) { toggleFocus(); } }
});
// the title in the top bar (a full page has no blank space, so the title works too)
gestures(document.querySelector('.ph-title'), {
  accept: function () { return true; },
  onTap: function () { /* a single tap does nothing here */ },
  onDouble: toggleBars,
  onLong: toggleFocus
});

// a mouse click on blank space (laptop): the cursor goes to the end
editor.addEventListener('click', function (event) {
  if (event.pointerType === 'touch' || !isBlank(event) || !window.getSelection().isCollapsed) {
    return;
  }
  putCursor();
});

root.dataset.bars = 'on';
root.dataset.keyboard = 'off';