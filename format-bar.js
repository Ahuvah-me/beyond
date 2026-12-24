// format-bar.js - the small floating bar that appears above selected text (bold, italic, headings, lists, quote).
//
// WHAT: a bar with buttons. It shows only while words are selected in the writing box, so nothing extra sits on the screen while you write.
// WHY: you asked for no third strip. A floating bar costs no space.
// HOW: every button runs document.execCommand(), the browser's built-in formatting. Using it keeps Ctrl+Z (undo) working.

import { editorElement } from './editor.js';
import { openReferenceEditor, selectionHasReference } from './refs.js';

const editor = editorElement;

// Each button: a label, the words for screen readers, and what it does.
const BUTTONS = [
  { id: 'bold',   label: 'B',  title: 'Bold (Ctrl+B)',          run: function () { document.execCommand('bold'); },          active: function () { return document.queryCommandState('bold'); },          style: 'font-weight:700' },
  { id: 'italic', label: 'I',  title: 'Italic (Ctrl+I)',        run: function () { document.execCommand('italic'); },        active: function () { return document.queryCommandState('italic'); },        style: 'font-style:italic' },
  { id: 'under',  label: 'U',  title: 'Underline (Ctrl+U)',     run: function () { document.execCommand('underline'); },     active: function () { return document.queryCommandState('underline'); },     style: 'text-decoration:underline' },
  { id: 'strike', label: 'S',  title: 'Strikethrough',          run: function () { document.execCommand('strikeThrough'); }, active: function () { return document.queryCommandState('strikeThrough'); }, style: 'text-decoration:line-through' },
  'sep',
  { id: 'h1',     label: 'H1', title: 'Large heading',          run: function () { toggleBlock('h1'); },                     active: function () { return inside('h1'); } },
  { id: 'h2',     label: 'H2', title: 'Medium heading',         run: function () { toggleBlock('h2'); },                     active: function () { return inside('h2'); } },
  'sep',
  { id: 'ul',     label: '\u2022', title: 'Bullet list',        run: function () { toggleList('insertUnorderedList', 'ul'); }, active: function () { return inside('ul'); } },
  { id: 'ol',     label: '1.', title: 'Numbered list',          run: function () { toggleList('insertOrderedList', 'ol'); },   active: function () { return inside('ol'); } },
  'sep',
  { id: 'quote',  label: '\u201C', title: 'Quote',              run: function () { toggleBlock('blockquote'); },             active: function () { return inside('blockquote'); } },
  'sep',
  { id: 'ref',    label: 'Ref', title: 'Add or open a reference', run: function () { openReferenceEditor(); },                 active: function () { return selectionHasReference(); } }
];

// ---- Helpers ----
function selectionRange() {
  const selection = window.getSelection();
  if (!selection.rangeCount) {
    return null;
  }
  return selection.getRangeAt(0);
}

function startElement() {
  const range = selectionRange();
  if (!range) {
    return null;
  }
  const node = range.startContainer;
  return node.nodeType === 1 ? node : node.parentElement;
}

// Is the start of the selection inside this tag (and inside the writing box)?
function inside(tag) {
  const element = startElement();
  if (!element || !editor.contains(element)) {
    return false;
  }
  const found = element.closest(tag);
  return !!found && editor.contains(found);
}

// Headings and quote: tap once to apply, tap again to go back to a normal line.
function toggleBlock(tag) {
  if (inside(tag)) {
    if (tag === 'blockquote') {
      document.execCommand('outdent');                              // takes the line out of the quote
      if (inside('blockquote')) {
        document.execCommand('formatBlock', false, 'div');          // a stubborn browser: fall back to a plain line
      }
    } else {
      document.execCommand('formatBlock', false, 'div');
    }
  } else {
    document.execCommand('formatBlock', false, tag);
  }
}

// Lists: the browser's own command already switches a list on and off.
function toggleList() {
  document.execCommand(arguments[0]);
}

// ---- Build the bar ----
const bar = document.createElement('div');
bar.className = 'format-bar';
bar.setAttribute('role', 'toolbar');
bar.setAttribute('aria-label', 'Text formatting');
bar.hidden = true;

const buttonByid = {};
BUTTONS.forEach(function (item) {
  if (item === 'sep') {
    const sep = document.createElement('span');
    sep.className = 'format-sep';
    sep.setAttribute('aria-hidden', 'true');
    bar.appendChild(sep);
    return;
  }
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'format-button';
  button.textContent = item.label;
  button.title = item.title;
  button.setAttribute('aria-label', item.title);
  button.setAttribute('aria-pressed', 'false');
  if (item.style) {
    button.setAttribute('style', item.style);
  }
  // mousedown would move focus out of the writing box and lose the selection: stop that.
  button.addEventListener('mousedown', function (event) { event.preventDefault(); });
  button.addEventListener('click', function () {
    editor.focus();
    item.run();
    if (item.id === 'ref') {
      return;                                                      // the reference card opens instead; it saves by itself
    }
    editor.dispatchEvent(new Event('input', { bubbles: true }));   // so the note saves and the words recount
    refresh();
  });
  buttonByid[item.id] = button;
  bar.appendChild(button);
});
document.body.appendChild(bar);

// ---- Show, hide and position ----
let dragging = false;                                               // true while the pointer is held down (selecting)

function hasSelectionInEditor() {
  const range = selectionRange();
  return !!range && !range.collapsed && editor.contains(range.commonAncestorContainer) && editor.contentEditable === 'true';
}

function refresh() {
  if (dragging || !hasSelectionInEditor()) {
    bar.hidden = true;
    return;
  }
  BUTTONS.forEach(function (item) {                                 // mark the buttons that are on for this text
    if (item === 'sep') {
      return;
    }
    let on = false;
    try { on = item.active(); } catch (error) { on = false; }
    buttonByid[item.id].setAttribute('aria-pressed', on ? 'true' : 'false');
  });
  bar.hidden = false;
  position();
}

function position() {
  const rect = selectionRange().getBoundingClientRect();
  const touch = window.matchMedia('(pointer: coarse)').matches;
  const barWidth = bar.offsetWidth;
  const barHeight = bar.offsetHeight;
  const margin = 8;
  let left = rect.left + rect.width / 2 - barWidth / 2;             // centred over the selection
  left = Math.max(margin, Math.min(left, window.innerWidth - barWidth - margin));
  let top;
  if (touch) {
    top = rect.bottom + 12;                                         // phones: below, the system menu uses the space above
    if (top + barHeight > window.innerHeight - margin) {
      top = Math.max(margin, rect.top - barHeight - 12);
    }
  } else {
    top = rect.top - barHeight - 8;                                 // laptops: above
    if (top < margin) {
      top = rect.bottom + 8;                                        // no room above: go below
    }
  }
  bar.style.left = left + 'px';
  bar.style.top = top + 'px';
}

document.addEventListener('selectionchange', refresh);
editor.addEventListener('scroll', refresh);
window.addEventListener('resize', refresh);
editor.addEventListener('pointerdown', function () { dragging = true; bar.hidden = true; });
document.addEventListener('pointerup', function () { dragging = false; refresh(); });
document.addEventListener('pointercancel', function () { dragging = false; refresh(); });