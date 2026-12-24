// library.js - books, volumes and scripts: the tree in the notes panel, the "New" menu, moving things around.
//
// WORDS: a SCRIPT is one page you write on (what used to be called a note).
//        a VOLUME is a collection of related scripts.   a BOOK is a collection of volumes.
// RULES: Book > Volume > Script. A script or a volume may also stand on its own (loose). A book never goes inside anything.
// WHERE THE DATA LIVES: in the same database store as the notes (storage.js). Every record has a "kind" and a "parentId".
// This file draws the tree and runs the actions. app.js gives it a few helper functions when it starts (see initLibrary).

import { createContainer, moveItems, shiftOrder, trashContainer, saveNote } from './storage.js';
import { countWords } from './today.js';

const EXPANDED_KEY = 'beyond-expanded';                              // which volumes and books are open in the list (kept in this browser)

let hooks = null;                                                    // functions from app.js: { refresh, startNewScript, flush, changed, openNote }
let records = [];                                                    // everything in the last drawing of the list (not in the trash)
let byId = new Map();
let selecting = false;                                               // "Select" mode: tick several rows
const selected = new Set();
let revealNext = false;                                              // open the volume and book that hold the open script, next time

// ---- 1. Small helpers ----
export function kindOf(record) {
  return record.kind === 'volume' || record.kind === 'book' ? record.kind : 'script';
}

function loadExpanded() {
  try {
    const list = JSON.parse(localStorage.getItem(EXPANDED_KEY) || '[]');
    return new Set(Array.isArray(list) ? list : []);
  } catch (error) {
    return new Set();
  }
}
const expanded = loadExpanded();

function saveExpanded() {
  try {
    localStorage.setItem(EXPANDED_KEY, JSON.stringify(Array.from(expanded)));
  } catch (error) {
    // storage blocked: the list still works, it just forgets what was open
  }
}

function plural(count, one, many) {
  return count + ' ' + (count === 1 ? one : many);
}

function titleOf(record) {
  const kind = kindOf(record);
  return record.title.trim() || (kind === 'script' ? 'Untitled' : kind === 'volume' ? 'Untitled volume' : 'Untitled book');
}

// Who holds this record? (null when it stands alone, or when its holder is missing)
function holderOf(record) {
  const holder = record.parentId ? byId.get(record.parentId) : null;
  return holder && holder.id !== record.id ? holder : null;
}

// "Book › Volume" for a script or volume (empty text when it stands alone)
export function pathOf(record) {
  const names = [];
  let holder = holderOf(record);
  let guard = 0;
  while (holder && guard++ < 5) {
    names.unshift(titleOf(holder));
    holder = holderOf(holder);
  }
  return names.join(' \u203A ');
}

function byOrder(a, b) {
  return (a.order || 0) - (b.order || 0) || a.createdAt - b.createdAt;
}

function childrenOf(id) {
  return records.filter(function (record) { return record.parentId === id; }).sort(byOrder);
}

function descendantScripts(id) {
  let found = [];
  childrenOf(id).forEach(function (child) {
    if (kindOf(child) === 'script') {
      found.push(child);
    } else {
      found = found.concat(descendantScripts(child.id));
    }
  });
  return found;
}

// The next "order" number inside a holder (new scripts go to the end)
export function nextOrderIn(parentId) {
  let highest = 0;
  records.forEach(function (record) {
    if (record.parentId === parentId && Number.isFinite(record.order) && record.order > highest) {
      highest = record.order;
    }
  });
  return highest + 1;
}

// ---- 2. Start-up and the list of records ----
export function initLibrary(functions) {
  hooks = functions;
}

export function setRecords(list) {
  records = list;
  byId = new Map(list.map(function (record) { return [record.id, record]; }));
  // Drop selections for things that no longer exist
  Array.from(selected).forEach(function (id) { if (!byId.has(id)) { selected.delete(id); } });
  if (revealNext && hooks && hooks.currentId) {
    revealNext = false;
    let holder = byId.get(hooks.currentId());
    holder = holder ? holderOf(holder) : null;
    let guard = 0;
    while (holder && guard++ < 5) {
      expanded.add(holder.id);                                       // open every volume and book above the open script
      holder = holderOf(holder);
    }
    saveExpanded();
  }
  updateSelectBar();
}

export function requestReveal() {
  revealNext = true;
}

// ---- 3. Drawing the tree ----
// The roots: books first, then loose volumes, then loose scripts (newest edit first)
function rootsInOrder() {
  const roots = records.filter(function (record) { return !holderOf(record); });
  const books = roots.filter(function (r) { return kindOf(r) === 'book'; }).sort(byOrder);
  const volumes = roots.filter(function (r) { return kindOf(r) === 'volume'; }).sort(byOrder);
  const scripts = roots.filter(function (r) { return kindOf(r) === 'script'; }).sort(function (a, b) { return b.updatedAt - a.updatedAt; });
  return books.concat(volumes, scripts);
}

export function renderTree(listElement, makeScriptItem) {
  function build(record, depth) {
    if (kindOf(record) === 'script') {
      const item = makeScriptItem(record, { depth: depth });
      item.style.setProperty('--depth', String(depth));
      return item;
    }
    return buildContainer(record, depth, build);
  }
  rootsInOrder().forEach(function (record) {
    listElement.appendChild(build(record, 0));
  });
}

function buildContainer(record, depth, build) {
  const kind = kindOf(record);
  const open = expanded.has(record.id);
  const item = document.createElement('li');
  item.className = 'lib-item lib-' + kind;
  item.style.setProperty('--depth', String(depth));

  const main = document.createElement('button');
  main.type = 'button';
  main.className = 'container-main';
  main.dataset.containerId = record.id;
  main.setAttribute('aria-expanded', open ? 'true' : 'false');
  main.title = titleOf(record);

  const caret = document.createElement('span');
  caret.className = 'container-caret';
  caret.setAttribute('aria-hidden', 'true');

  const badge = document.createElement('span');
  badge.className = 'container-badge';
  badge.textContent = kind === 'book' ? 'Book' : 'Volume';
  badge.setAttribute('aria-hidden', 'true');

  const initial = document.createElement('span');                    // the one-letter label the slim rail shows
  initial.className = 'note-item-initial container-initial';
  initial.setAttribute('aria-hidden', 'true');
  initial.textContent = kind === 'book' ? 'B' : 'V';

  const title = document.createElement('span');
  title.className = 'container-title';
  title.textContent = titleOf(record);                               // textContent: shown as plain text, never as code

  const meta = document.createElement('span');
  meta.className = 'container-meta';
  const scripts = descendantScripts(record.id);
  const words = scripts.reduce(function (sum, script) { return sum + countWords(script.body); }, 0);
  meta.textContent = kind === 'book'
    ? plural(childrenOf(record.id).length, 'volume', 'volumes') + ' \u00B7 ' + plural(scripts.length, 'script', 'scripts') + ' \u00B7 ' + words.toLocaleString() + ' words'
    : plural(scripts.length, 'script', 'scripts') + ' \u00B7 ' + words.toLocaleString() + ' words';

  main.append(caret, initial, badge, title, meta);
  item.appendChild(main);

  const menu = document.createElement('button');
  menu.type = 'button';
  menu.className = 'row-menu';
  menu.dataset.menuFor = record.id;
  menu.setAttribute('aria-haspopup', 'menu');
  menu.setAttribute('aria-label', 'Options for ' + titleOf(record));
  menu.textContent = '\u22EF';
  item.appendChild(menu);

  if (selecting && kind === 'volume') {
    addCheckbox(item, record);
  }

  if (open) {
    const list = document.createElement('ul');
    list.className = 'lib-children';
    const kids = childrenOf(record.id);
    if (kids.length === 0) {
      const empty = document.createElement('li');
      empty.className = 'lib-empty';
      empty.style.setProperty('--depth', String(depth + 1));
      empty.textContent = kind === 'book' ? 'No volumes yet. Use \u22EF to add one.' : 'No scripts yet. Use \u22EF to add one.';
      list.appendChild(empty);
    }
    kids.forEach(function (child) { list.appendChild(build(child, depth + 1)); });
    item.appendChild(list);
  }
  return item;
}

function addCheckbox(item, record) {
  const box = document.createElement('input');
  box.type = 'checkbox';
  box.className = 'row-check';
  box.dataset.selectId = record.id;
  box.checked = selected.has(record.id);
  box.setAttribute('aria-label', 'Select ' + titleOf(record));
  item.appendChild(box);
  item.classList.add('is-selecting');
  if (box.checked) {
    item.classList.add('is-selected');
  }
}

// app.js calls this for every script row it makes: adds the options button (and the tick box in Select mode)
export function decorateScriptItem(item, note) {
  item.classList.add('lib-item', 'lib-script');
  const menu = document.createElement('button');
  menu.type = 'button';
  menu.className = 'row-menu';
  menu.dataset.menuFor = note.id;
  menu.setAttribute('aria-haspopup', 'menu');
  menu.setAttribute('aria-label', 'Options for ' + titleOf(note));
  menu.textContent = '\u22EF';
  item.appendChild(menu);
  if (selecting) {
    addCheckbox(item, note);
  }
}

// ---- 4. Menus and question boxes ----
let openMenu = null;

function closeMenu() {
  if (openMenu) {
    openMenu.element.remove();
    openMenu.anchor.setAttribute('aria-expanded', 'false');
    document.removeEventListener('pointerdown', openMenu.outside, true);
    document.removeEventListener('keydown', openMenu.keys, true);
    const anchor = openMenu.anchor;
    openMenu = null;
    return anchor;
  }
  return null;
}

function showMenu(anchor, entries) {
  closeMenu();
  const element = document.createElement('div');
  element.className = 'lib-menu';
  element.setAttribute('role', 'menu');
  entries.filter(Boolean).forEach(function (entry) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'lib-menu-item' + (entry.danger ? ' is-danger' : '');
    button.setAttribute('role', 'menuitem');
    button.textContent = entry.label;
    button.addEventListener('click', function () {
      const trigger = closeMenu();
      Promise.resolve(entry.run()).catch(function (error) {
        console.error('Library action failed:', error);
      });
      return trigger;
    });
    element.appendChild(button);
  });
  document.body.appendChild(element);

  const rect = anchor.getBoundingClientRect();
  const width = element.offsetWidth;
  const height = element.offsetHeight;
  let left = Math.min(Math.max(8, rect.right - width), window.innerWidth - width - 8);
  let top = rect.bottom + 4;
  if (top + height > window.innerHeight - 8) {
    top = Math.max(8, rect.top - height - 4);
  }
  element.style.left = left + 'px';
  element.style.top = top + 'px';
  anchor.setAttribute('aria-expanded', 'true');

  const items = Array.from(element.querySelectorAll('.lib-menu-item'));
  const state = {
    element: element,
    anchor: anchor,
    outside: function (event) {
      if (!element.contains(event.target)) {
        closeMenu();
      }
    },
    keys: function (event) {
      const at = items.indexOf(document.activeElement);
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        closeMenu();
        anchor.focus();
      } else if (event.key === 'ArrowDown') {
        event.preventDefault();
        items[(at + 1) % items.length].focus();
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        items[(at - 1 + items.length) % items.length].focus();
      } else if (event.key === 'Tab') {
        closeMenu();
      }
    }
  };
  openMenu = state;
  document.addEventListener('pointerdown', state.outside, true);
  document.addEventListener('keydown', state.keys, true);
  if (items.length) {
    items[0].focus();
  }
}

// A question box. spec: { title, message, input: { label, value } | null, options: [{ label, value, kind: 'primary'|'danger'|'quiet' }] }
// Gives back { value, text } for the chosen button, or null when cancelled.
let dialog = null;

function ask(spec) {
  if (!dialog) {
    dialog = document.createElement('dialog');
    dialog.className = 'dialog lib-dialog';
    document.body.appendChild(dialog);
  }
  return new Promise(function (resolve) {
    let result = null;
    dialog.replaceChildren();
    const form = document.createElement('form');
    form.method = 'dialog';

    const title = document.createElement('h2');
    title.className = 'dialog-title';
    title.textContent = spec.title;
    form.appendChild(title);
    if (spec.message) {
      const message = document.createElement('p');
      message.className = 'dialog-message';
      message.textContent = spec.message;
      form.appendChild(message);
    }

    let input = null;
    const problem = document.createElement('p');
    problem.className = 'lib-problem';
    problem.setAttribute('role', 'alert');
    if (spec.input) {
      const label = document.createElement('label');
      label.className = 'lib-label';
      label.textContent = spec.input.label;
      input = document.createElement('input');
      input.type = 'text';
      input.className = 'lib-input';
      input.maxLength = 200;
      input.value = spec.input.value || '';
      input.autocomplete = 'off';
      label.appendChild(input);
      form.append(label, problem);
    }

    const buttons = document.createElement('div');
    buttons.className = 'dialog-buttons' + (spec.stacked ? ' is-stacked' : '');
    const choose = function (option) {
      if (input && option.needsText !== false && input.value.trim() === '') {
        problem.textContent = 'Give it a name first.';
        input.focus();
        return;
      }
      result = { value: option.value, text: input ? input.value.trim() : '' };
      dialog.close();
    };
    const cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.className = 'button button-quiet';
    cancel.textContent = 'Cancel';
    cancel.addEventListener('click', function () { dialog.close(); });
    spec.options.forEach(function (option) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'button ' + (option.kind === 'danger' ? 'button-danger' : option.kind === 'quiet' ? 'button-quiet' : 'button-primary');
      button.textContent = option.label;
      button.addEventListener('click', function () { choose(option); });
      buttons.appendChild(button);
    });
    buttons.appendChild(cancel);
    form.appendChild(buttons);
    form.addEventListener('submit', function (event) {                // Enter in the name box
      event.preventDefault();
      choose(spec.options[0]);
    });
    dialog.appendChild(form);
    dialog.addEventListener('close', function () { resolve(result); }, { once: true });
    dialog.showModal();
    (input || buttons.firstChild).focus();
  });
}

// ---- 5. Actions ----
async function changed() {
  await hooks.changed();
}

async function askName(title, label, value, confirmLabel) {
  const answer = await ask({ title: title, input: { label: label, value: value || '' }, options: [{ label: confirmLabel, value: 'ok', kind: 'primary' }] });
  return answer ? answer.text : null;
}

async function makeContainer(kind, parentId) {
  const name = await askName(kind === 'book' ? 'New book' : 'New volume', 'Name', '', 'Create');
  if (name === null) {
    return null;
  }
  await hooks.flush();
  const made = await createContainer(kind, name, parentId || null);
  expanded.add(made.id);
  if (parentId) {
    expanded.add(parentId);
  }
  saveExpanded();
  await changed();
  return made;
}

async function addScriptTo(volumeId) {
  expanded.add(volumeId);
  saveExpanded();
  await hooks.startNewScript(volumeId);
}

async function renameContainer(record) {
  const name = await askName('Rename ' + kindOf(record), 'Name', record.title, 'Save');
  if (name === null) {
    return;
  }
  await hooks.flush();
  await saveNote(Object.assign({}, record, { title: name, updatedAt: Date.now() }));
  await changed();
}

// Choose a volume (for scripts) or a book (for volumes) from a list, or make a new one
async function chooseHolder(ids, holderKind) {
  const holders = records.filter(function (record) { return kindOf(record) === holderKind; }).sort(byOrder);
  const options = holders.map(function (holder) {
    const path = pathOf(holder);
    return { label: titleOf(holder) + (path ? '  (' + path + ')' : ''), value: holder.id, kind: 'quiet' };
  });
  options.push({ label: 'New ' + holderKind + '...', value: '__new__', kind: 'primary' });
  const answer = await ask({
    title: holderKind === 'volume' ? 'Add to a volume' : 'Add to a book',
    message: ids.length === 1 ? 'Choose where it should go.' : 'Choose where these ' + ids.length + ' should go.',
    options: options,
    stacked: true
  });
  if (!answer) {
    return false;
  }
  let targetId = answer.value;
  if (targetId === '__new__') {
    const made = await makeContainer(holderKind, null);
    if (!made) {
      return false;
    }
    targetId = made.id;
  }
  await hooks.flush();
  await moveItems(ids, targetId);
  expanded.add(targetId);
  saveExpanded();
  await changed();
  return true;
}

async function takeOut(ids) {
  await hooks.flush();
  await moveItems(ids, null);
  await changed();
}

async function shift(id, direction) {
  await hooks.flush();
  await shiftOrder(id, direction);
  await changed();
}

async function deleteContainer(record) {
  const kind = kindOf(record);
  const inside = childrenOf(record.id);
  const scripts = descendantScripts(record.id);
  let mode = 'keep';
  if (inside.length === 0) {
    const sure = await ask({ title: 'Move to trash?', message: '"' + titleOf(record) + '" is empty and will move to the trash.', options: [{ label: 'Move to trash', value: 'keep', kind: 'danger' }] });
    if (!sure) {
      return;
    }
  } else {
    const holds = kind === 'book' ? plural(inside.length, 'volume', 'volumes') + ' and ' + plural(scripts.length, 'script', 'scripts') : plural(scripts.length, 'script', 'scripts');
    const answer = await ask({
      title: 'Delete "' + titleOf(record) + '"?',
      message: 'It holds ' + holds + '. What should happen to ' + (kind === 'book' ? 'the volumes' : 'the scripts') + ' inside?',
      options: [
        { label: kind === 'book' ? 'Keep the volumes' : 'Keep the scripts', value: 'keep', kind: 'primary' },
        { label: 'Delete everything inside too', value: 'all', kind: 'danger' }
      ],
      stacked: true
    });
    if (!answer) {
      return;
    }
    mode = answer.value;
  }
  await hooks.flush();
  await trashContainer(record.id, mode);
  await changed();
}

// ---- 6. The "New" menu and the row menus ----
export function openNewMenu(anchor) {
  showMenu(anchor, [
    { label: 'New script', run: function () { return hooks.startNewScript(null); } },
    { label: 'New volume', run: function () { return makeContainer('volume', null); } },
    { label: 'New book', run: function () { return makeContainer('book', null); } }
  ]);
}

function menuForRecord(anchor, record) {
  const kind = kindOf(record);
  const holder = holderOf(record);
  const entries = [];
  if (kind === 'script') {
    entries.push({ label: holder ? 'Move to another volume...' : 'Add to a volume...', run: function () { return chooseHolder([record.id], 'volume'); } });
    if (holder) {
      entries.push({ label: 'Take out of the volume', run: function () { return takeOut([record.id]); } });
      entries.push({ label: 'Move up', run: function () { return shift(record.id, -1); } });
      entries.push({ label: 'Move down', run: function () { return shift(record.id, 1); } });
    }
  } else if (kind === 'volume') {
    entries.push({ label: 'Add a script here', run: function () { return addScriptTo(record.id); } });
    entries.push({ label: 'Rename', run: function () { return renameContainer(record); } });
    entries.push({ label: holder ? 'Move to another book...' : 'Add to a book...', run: function () { return chooseHolder([record.id], 'book'); } });
    if (holder) {
      entries.push({ label: 'Take out of the book', run: function () { return takeOut([record.id]); } });
      entries.push({ label: 'Move up', run: function () { return shift(record.id, -1); } });
      entries.push({ label: 'Move down', run: function () { return shift(record.id, 1); } });
    }
    entries.push({ label: 'Delete...', danger: true, run: function () { return deleteContainer(record); } });
  } else {
    entries.push({ label: 'Add a volume here', run: function () { return makeContainer('volume', record.id); } });
    entries.push({ label: 'Rename', run: function () { return renameContainer(record); } });
    entries.push({ label: 'Delete...', danger: true, run: function () { return deleteContainer(record); } });
  }
  showMenu(anchor, entries);
}

// ---- 7. Select mode ----
export function isSelecting() {
  return selecting;
}

export function toggleSelect(id) {
  if (selected.has(id)) {
    selected.delete(id);
  } else {
    selected.add(id);
  }
  hooks.refresh();
}

function setSelecting(on) {
  selecting = on;
  selected.clear();
  hooks.refresh();
}

let tools = null;                                                    // the "Select" button row, above the list
let bar = null;                                                      // the bar of actions, below the list

function buildTools() {
  const search = document.getElementById('search');
  tools = document.createElement('div');
  tools.className = 'list-tools';
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'list-tool';
  toggle.id = 'select-toggle';
  toggle.textContent = 'Select';
  toggle.setAttribute('aria-pressed', 'false');
  toggle.title = 'Tick several scripts to put them in a volume';
  toggle.addEventListener('click', function () {
    setSelecting(!selecting);
    toggle.textContent = selecting ? 'Done' : 'Select';
    toggle.setAttribute('aria-pressed', selecting ? 'true' : 'false');
    updateSelectBar();
  });
  tools.appendChild(toggle);
  search.insertAdjacentElement('afterend', tools);

  bar = document.createElement('div');
  bar.className = 'select-bar';
  bar.hidden = true;
  const trash = document.getElementById('trash-toggle');
  trash.insertAdjacentElement('beforebegin', bar);
}

function updateSelectBar() {
  if (!bar) {
    return;
  }
  bar.hidden = !selecting;
  if (!selecting) {
    return;
  }
  bar.replaceChildren();
  const chosen = Array.from(selected).map(function (id) { return byId.get(id); }).filter(Boolean);
  const scripts = chosen.filter(function (r) { return kindOf(r) === 'script'; });
  const volumes = chosen.filter(function (r) { return kindOf(r) === 'volume'; });
  const count = document.createElement('span');
  count.className = 'select-count';
  count.setAttribute('aria-live', 'polite');
  count.textContent = chosen.length === 0 ? 'Tick the scripts you want to group.' : chosen.length + ' selected';
  bar.appendChild(count);
  const buttons = document.createElement('div');
  buttons.className = 'select-actions';
  const add = function (label, run, disabled) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'list-tool';
    button.textContent = label;
    button.disabled = Boolean(disabled);
    button.addEventListener('click', run);
    buttons.appendChild(button);
  };
  const onlyScripts = scripts.length > 0 && volumes.length === 0;
  const onlyVolumes = volumes.length > 0 && scripts.length === 0;
  add('Add to a volume...', function () { finishSelection(chooseHolder(scripts.map(idOf), 'volume')); }, !onlyScripts);
  add('Add to a book...', function () { finishSelection(chooseHolder(volumes.map(idOf), 'book')); }, !onlyVolumes);
  add('Take out', function () { finishSelection(takeOut(chosen.map(idOf))); }, chosen.length === 0 || !chosen.some(function (r) { return holderOf(r); }));
  bar.appendChild(buttons);
}

function idOf(record) {
  return record.id;
}

async function finishSelection(promise) {
  const done = await promise;
  if (done !== false) {
    const toggle = document.getElementById('select-toggle');
    selecting = false;
    selected.clear();
    toggle.textContent = 'Select';
    toggle.setAttribute('aria-pressed', 'false');
    updateSelectBar();
    hooks.refresh();
  }
}

// The trash view hides the Select tools (they only make sense for your scripts)
export function setToolsVisible(visible) {
  if (tools) {
    tools.hidden = !visible;
  }
  if (!visible && selecting) {
    selecting = false;
    selected.clear();
    const toggle = document.getElementById('select-toggle');
    toggle.textContent = 'Select';
    toggle.setAttribute('aria-pressed', 'false');
  }
  if (bar) {
    bar.hidden = !visible || !selecting;
  }
}

// ---- 8. One listener on the list for everything this file adds ----
export function wireList(listElement) {
  buildTools();
  listElement.addEventListener('click', function (event) {
    const menuButton = event.target.closest('.row-menu');
    if (menuButton) {
      event.stopPropagation();
      const record = byId.get(menuButton.dataset.menuFor);
      if (record) {
        menuForRecord(menuButton, record);
      }
      return;
    }
    const check = event.target.closest('.row-check');
    if (check) {
      event.stopPropagation();
      toggleSelect(check.dataset.selectId);
      return;
    }
    const main = event.target.closest('.container-main');
    if (main) {
      event.stopPropagation();
      const id = main.dataset.containerId;
      if (selecting && kindOf(byId.get(id) || {}) === 'volume') {
        toggleSelect(id);
        return;
      }
      if (expanded.has(id)) {
        expanded.delete(id);
      } else {
        expanded.add(id);
      }
      saveExpanded();
      hooks.refresh();
    }
  }, true);                                                          // "true": runs before app.js's own click listener on the list
}
