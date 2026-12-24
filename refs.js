// refs.js - references on words: extra detail that pops up when you press a word.
//
// TWO KINDS (you choose when you add one):
//   "Everywhere" (a glossary word): write it once, and the reference shows wherever that word appears, in every note.
//        Kept in the database in its own store ("glossary"). Good for names, places, terms: "Aldric", "the Iron Keep".
//   "Only here": a note attached to ONE spot in ONE note. Kept inside the note itself (note.refs), and the words carry a small marker.
// HOW YOU USE IT: select a word or phrase, tap "Ref" in the floating bar, write the reference, Save. Press the word later to read it.

import { editorElement, sanitizeHtml } from './editor.js';
import { fold } from './search.js';
import { listGlossary, saveGlossaryEntry, deleteGlossaryEntry } from './storage.js';

const editor = editorElement;
const MAX_TEXT = 2000;                                             // longest reference
const MAX_TERM = 120;                                              // longest word or phrase that can carry a reference
const BLOCK_TAGS = 'DIV,P,LI,UL,OL,H1,H2,BLOCKQUOTE';

let placeRefs = {};                                                // "only here" references of the open note: { id: text }
let glossary = {};                                                 // glossary entries, found by key: { key: entry }
let glossaryHits = [];                                             // where glossary words sit in the open note: [{ range, key }]
let card = null;                                                   // what the reference card shows right now (null = closed)
let decorateTimer = null;

// ---- 1. What app.js needs: the "only here" references that are still used in the note ----
export function getPlaceRefs() {
  const used = {};
  editor.querySelectorAll('span[data-ref]').forEach(function (span) {
    const id = span.getAttribute('data-ref');
    if (placeRefs[id] !== undefined) {
      used[id] = placeRefs[id];                                    // a reference whose words were deleted is simply not kept
    }
  });
  return used;
}

function cleanRefs(raw) {
  const clean = {};
  if (raw && typeof raw === 'object') {
    Object.keys(raw).forEach(function (id) {
      if (/^[A-Za-z0-9-]{8,64}$/.test(id) && typeof raw[id] === 'string') {
        clean[id] = raw[id].slice(0, MAX_TEXT);
      }
    });
  }
  return clean;
}

// ---- 2. Finding glossary words in the open note (whole words only, capitals and accents ignored) ----
function isLetter(character) {
  return character !== undefined && /[\p{L}\p{N}]/u.test(character);
}

function matchesInText(text, keys) {
  const f = fold(text);
  const found = [];
  keys.forEach(function (key) {
    let from = 0;
    while (true) {
      const at = f.folded.indexOf(key, from);
      if (at === -1) {
        break;
      }
      from = at + key.length;
      if (isLetter(f.folded[at - 1]) || isLetter(f.folded[at + key.length])) {
        continue;                                                  // inside a longer word ("Al" in "Aldric"): not a match
      }
      found.push({ start: f.map[at], end: f.map[at + key.length - 1] + 1, key: key });
    }
  });
  found.sort(function (a, b) { return a.start - b.start || b.end - a.end; });
  const kept = [];
  found.forEach(function (match) {                                 // when two overlap, the first (longer) one wins
    if (!kept.length || match.start >= kept[kept.length - 1].end) {
      kept.push(match);
    }
  });
  return kept;
}

function decorate() {
  glossaryHits = [];
  const keys = Object.keys(glossary).sort(function (a, b) { return b.length - a.length; });   // longer phrases first
  if (keys.length) {
    const walker = document.createTreeWalker(editor, NodeFilter.SHOW_TEXT);
    let node = walker.nextNode();
    while (node) {
      matchesInText(node.nodeValue, keys).forEach(function (match) {
        const range = document.createRange();
        range.setStart(node, match.start);
        range.setEnd(node, match.end);
        glossaryHits.push({ range: range, key: match.key });
      });
      node = walker.nextNode();
    }
  }
  if (window.CSS && CSS.highlights && typeof Highlight === 'function') {
    if (glossaryHits.length) {
      CSS.highlights.set('glossary-term', new Highlight(...glossaryHits.map(function (hit) { return hit.range; })));
    } else {
      CSS.highlights.delete('glossary-term');
    }
  }
}

function decorateSoon() {
  clearTimeout(decorateTimer);
  decorateTimer = setTimeout(decorate, 150);                       // wait for a pause in typing
}

// ---- 3. The reference card ----
const cardElement = document.createElement('div');
cardElement.className = 'ref-card';
cardElement.setAttribute('role', 'dialog');
cardElement.setAttribute('aria-label', 'Reference');
cardElement.hidden = true;
document.body.append(cardElement);

function closeCard() {
  cardElement.hidden = true;
  cardElement.replaceChildren();
  card = null;
}

function place(rect) {
  const touch = window.matchMedia('(pointer: coarse)').matches;
  cardElement.style.maxHeight = '';
  if (touch) {
    cardElement.style.left = '8px';                                // phones: along the top, clear of the keyboard
    cardElement.style.right = '8px';
    cardElement.style.top = '4rem';
    cardElement.style.width = 'auto';
    return;
  }
  cardElement.style.right = 'auto';
  cardElement.style.width = '';
  const width = Math.min(360, window.innerWidth - 16);
  cardElement.style.width = width + 'px';
  let left = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8));
  let top = rect.bottom + 8;
  const height = cardElement.offsetHeight || 160;
  if (top + height > window.innerHeight - 8) {
    top = Math.max(8, rect.top - height - 8);                      // no room below: go above
  }
  cardElement.style.left = left + 'px';
  cardElement.style.top = top + 'px';
}

function addButton(parent, label, className, onClick) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'ref-button ' + className;
  button.textContent = label;
  button.addEventListener('click', onClick);
  parent.append(button);
  return button;
}

// Show a reference that already exists
function openView(info) {
  card = Object.assign({ mode: 'view' }, info);
  cardElement.replaceChildren();
  const title = document.createElement('h4');
  title.className = 'ref-title';
  title.textContent = info.term;                                   // textContent: shown as plain text, never as code
  const kind = document.createElement('p');
  kind.className = 'ref-kind-label';
  kind.textContent = info.readOnlyCard ? '' : (info.kind === 'word' ? 'Glossary: shows wherever this word appears' : 'Only here');
  const body = document.createElement('p');
  body.className = 'ref-text';
  body.textContent = info.text;
  cardElement.append(title, kind, body);

  const actions = document.createElement('div');
  actions.className = 'ref-actions';
  if (!editor.readOnly && !info.readOnlyCard) {
    addButton(actions, 'Edit', '', function () { openEdit(info); });
    addButton(actions, info.kind === 'word' ? 'Remove from glossary' : 'Remove', 'ref-danger', function () { removeReference(info); });
  }
  addButton(actions, 'Close', '', closeCard);
  cardElement.append(actions);
  cardElement.hidden = false;
  place(info.rect);
}

// Write a new reference, or change one
function openEdit(info) {
  const isNew = !info.id && !info.existing;
  card = Object.assign({ mode: 'edit' }, info);
  cardElement.replaceChildren();
  const title = document.createElement('h4');
  title.className = 'ref-title';
  title.textContent = (isNew ? 'Add a reference to “' : 'Edit the reference for “') + info.term + '”';
  cardElement.append(title);

  let kindInputs = null;
  if (isNew) {
    const group = document.createElement('div');
    group.className = 'ref-kinds';
    group.setAttribute('role', 'radiogroup');
    group.setAttribute('aria-label', 'Where should it show?');
    kindInputs = {};
    [['word', 'Everywhere', 'Shows wherever this word appears, in every note.'], ['place', 'Only here', 'Attached to these words in this note.']].forEach(function (option) {
      const label = document.createElement('label');
      label.className = 'ref-kind';
      const input = document.createElement('input');
      input.type = 'radio';
      input.name = 'ref-kind';
      input.value = option[0];
      input.checked = option[0] === info.defaultKind;
      input.disabled = option[0] === 'place' && !info.canPlace;     // a selection over several lines cannot be marked
      kindInputs[option[0]] = input;
      const text = document.createElement('span');
      const strong = document.createElement('strong');
      strong.textContent = option[1];
      text.append(strong, document.createElement('br'), document.createTextNode(option[2]));
      label.append(input, text);
      group.append(label);
    });
    cardElement.append(group);
  }

  const area = document.createElement('textarea');
  area.className = 'ref-area';
  area.rows = 5;
  area.maxLength = MAX_TEXT;
  area.placeholder = 'Write the extra detail here...';
  area.value = info.text || '';
  area.setAttribute('aria-label', 'Reference text');
  cardElement.append(area);

  const problem = document.createElement('p');
  problem.className = 'ref-problem';
  problem.setAttribute('role', 'alert');
  cardElement.append(problem);

  const actions = document.createElement('div');
  actions.className = 'ref-actions';
  addButton(actions, 'Save', 'ref-primary', function () {
    const text = area.value.trim();
    if (text === '') {
      problem.textContent = 'Write something first.';
      area.focus();
      return;
    }
    const kind = isNew ? (kindInputs.place.checked ? 'place' : 'word') : info.kind;
    saveReference(info, kind, text, isNew);
  });
  addButton(actions, 'Cancel', '', function () { closeCard(); editor.focus(); });
  cardElement.append(actions);
  cardElement.hidden = false;
  place(info.rect);
  area.focus();
}

// ---- 4. Saving and removing ----
function keyOf(text) {
  return fold(text).folded.replace(/\s+/g, ' ').trim();
}

async function saveReference(info, kind, text, isNew) {
  try {
    if (kind === 'word') {
      const key = keyOf(info.term);
      const existing = glossary[key];
      const now = Date.now();
      const entry = { id: 'w:' + key, key: key, term: existing ? existing.term : info.term, text: text, createdAt: existing ? existing.createdAt : now, updatedAt: now };
      await saveGlossaryEntry(entry);
      glossary[key] = entry;
      decorate();
      closeCard();
      editor.focus();
      return;
    }
    // "only here"
    if (isNew) {
      const id = crypto.randomUUID();
      placeRefs[id] = text;
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(info.savedRange);                          // the selection was lost when the card took the cursor: put it back
      editor.focus();
      const holder = document.createElement('div');
      holder.append(info.savedRange.cloneContents());
      const inner = sanitizeHtml(holder.innerHTML);
      const worked = document.execCommand('insertHTML', false, '<span data-ref="' + id + '">' + inner + '</span>');   // one undo step
      if (!worked) {
        delete placeRefs[id];
        throw new Error('insert failed');
      }
    } else {
      placeRefs[info.id] = text;
      editor.dispatchEvent(new Event('input', { bubbles: true }));  // the words did not change, but the note must be saved
    }
    decorate();
    closeCard();
    editor.focus();
  } catch (error) {
    console.error('Could not save the reference:', error);
    const problem = cardElement.querySelector('.ref-problem');
    if (problem) {
      problem.textContent = "Couldn't save that reference. Please try again.";
    }
  }
}

async function removeReference(info) {
  try {
    if (info.kind === 'word') {
      await deleteGlossaryEntry('w:' + info.key);
      delete glossary[info.key];
      decorate();
    } else {
      const spans = Array.from(editor.querySelectorAll('span[data-ref="' + info.id + '"]'));
      spans.forEach(function (span) {
        span.replaceWith(...span.childNodes);                       // take the marker away and leave the plain words where they were
      });
      editor.normalize();                                          // join the loose pieces of text back together
      delete placeRefs[info.id];
      editor.dispatchEvent(new Event('input', { bubbles: true }));
      decorate();
    }
    closeCard();
    editor.focus();
  } catch (error) {
    console.error('Could not remove the reference:', error);
  }
}

// ---- 5. Starting from the "Ref" button in the floating bar ----
function selectedRange() {
  const selection = window.getSelection();
  if (!selection.rangeCount) {
    return null;
  }
  const range = selection.getRangeAt(0);
  return !range.collapsed && editor.contains(range.commonAncestorContainer) ? range : null;
}

function startElementOf(range) {
  const node = range.startContainer;
  return node.nodeType === 1 ? node : node.parentElement;
}

function spanAt(range) {
  const span = startElementOf(range).closest('span[data-ref]');
  return span && editor.contains(span) && placeRefs[span.getAttribute('data-ref')] !== undefined ? span : null;
}

// Is the selection on a word that already has a reference? (the "Ref" button lights up)
export function selectionHasReference() {
  const range = selectedRange();
  if (!range) {
    return false;
  }
  return Boolean(spanAt(range)) || Boolean(glossary[keyOf(range.toString())]);
}

export function openReferenceEditor() {
  const range = selectedRange();
  if (!range) {
    return;
  }
  const rect = range.getBoundingClientRect();
  const term = range.toString().replace(/\s+/g, ' ').trim();
  if (term === '') {
    return;
  }
  const span = spanAt(range);
  if (span) {
    const id = span.getAttribute('data-ref');
    openView({ kind: 'place', id: id, term: span.textContent, text: placeRefs[id], rect: rect });
    return;
  }
  const key = keyOf(term);
  if (glossary[key]) {
    const entry = glossary[key];
    openView({ kind: 'word', key: key, term: entry.term, text: entry.text, rect: rect });
    return;
  }
  if (term.length > MAX_TERM) {
    openView({ kind: 'word', key: '', term: 'Too long', text: 'Select a shorter word or phrase (up to ' + MAX_TERM + ' characters).', rect: rect, readOnlyCard: true });
    return;
  }
  const holder = document.createElement('div');
  holder.append(range.cloneContents());
  const canPlace = holder.querySelector(BLOCK_TAGS.toLowerCase()) === null;   // the selection stays inside one line
  openEdit({ term: term, rect: rect, savedRange: range.cloneRange(), canPlace: canPlace, defaultKind: term.split(' ').length <= 3 ? 'word' : (canPlace ? 'place' : 'word') });
}

// ---- 6. Pressing a word that has a reference ----
editor.addEventListener('click', function (event) {
  if (card && card.mode === 'edit') {
    return;                                                        // never throw away what is being written
  }
  if (!window.getSelection().isCollapsed) {
    return;                                                        // the person is selecting words, not pressing one
  }
  const target = event.target.nodeType === 1 ? event.target : event.target.parentElement;
  const span = target ? target.closest('span[data-ref]') : null;
  if (span && editor.contains(span) && placeRefs[span.getAttribute('data-ref')] !== undefined) {
    const id = span.getAttribute('data-ref');
    openView({ kind: 'place', id: id, term: span.textContent, text: placeRefs[id], rect: span.getBoundingClientRect() });
    return;
  }
  for (const hit of glossaryHits) {
    const inside = Array.from(hit.range.getClientRects()).some(function (box) {
      return event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom;
    });
    if (inside && glossary[hit.key]) {
      const entry = glossary[hit.key];
      openView({ kind: 'word', key: hit.key, term: entry.term, text: entry.text, rect: hit.range.getBoundingClientRect() });
      return;
    }
  }
  closeCard();
});

// The card closes by itself when you start typing, press Escape, or press somewhere else (but never while you are writing a reference)
editor.addEventListener('input', function () {
  if (card && card.mode === 'view') {
    closeCard();
  }
  decorateSoon();
});
document.addEventListener('keydown', function (event) {
  if (event.key === 'Escape' && card) {
    closeCard();
    editor.focus();
  }
});
document.addEventListener('pointerdown', function (event) {
  if (card && card.mode === 'view' && !cardElement.contains(event.target) && !editor.contains(event.target)) {
    closeCard();
  }
});
editor.addEventListener('scroll', function () {
  if (card && card.mode === 'view') {
    closeCard();
  }
});

// ---- 7. Start-up and switching notes ----
document.addEventListener('beyond:note-shown', function (event) {
  closeCard();
  placeRefs = cleanRefs(event.detail && event.detail.note ? event.detail.note.refs : null);
  decorate();
});

listGlossary().then(function (entries) {
  entries.forEach(function (entry) {
    if (entry && typeof entry.key === 'string' && typeof entry.text === 'string') {
      glossary[entry.key] = entry;
    }
  });
  decorate();
}).catch(function (error) {
  console.error('Could not read the glossary:', error);
});