// autoclose.js - closes brackets and quotes for the writer.
//
// WHAT: type ( [ { " ' (or the curly “ ‘) after a space, at the start of a line, or right after another opening mark,
//       and the matching closing mark appears too, with your cursor between the two.
// RULES: it does NOT fire in the middle of a word ("don't", "abc(") or right before a word you are editing.
//        Typing the closing mark when it is already next to the cursor just steps over it (so you never get "))").
//        Backspace inside an empty pair, like (|), removes both marks.
// HOW: the browser tells us about each key a moment BEFORE it changes the text ("beforeinput"). We can cancel that and do our own insert.

import { editorElement } from './editor.js';

const editor = editorElement;

const PAIRS = { '(': ')', '[': ']', '{': '}', '"': '"', "'": "'", '\u201C': '\u201D', '\u2018': '\u2019' };   // opener -> closer
const CLOSERS = new Set([')', ']', '}', '"', "'", '\u201D', '\u2019']);
const OPENERS_BEFORE = /[(\[{\u201C\u2018]/;                                  // marks after which another opener may follow
const BLOCK_SELECTOR = 'div, li, h1, h2, blockquote';

// The line (block) the cursor is in
function blockOf(range) {
  const start = range.startContainer;
  const element = start.nodeType === 1 ? start : start.parentElement;
  const block = element ? element.closest(BLOCK_SELECTOR) : null;
  return block && editor.contains(block) ? block : editor;
}

// The text on this line before the cursor, and after it
function textBefore(range) {
  const part = document.createRange();
  part.selectNodeContents(blockOf(range));
  part.setEnd(range.startContainer, range.startOffset);
  return part.toString();
}

function textAfter(range) {
  const part = document.createRange();
  part.selectNodeContents(blockOf(range));
  part.setStart(range.endContainer, range.endOffset);
  return part.toString();
}

function moveCaret(direction) {
  window.getSelection().modify('move', direction, 'character');
}

let working = false;                                                           // true while we insert, so our own insert is not handled again

editor.addEventListener('beforeinput', function (event) {
  if (working || event.isComposing) {
    return;
  }
  const selection = window.getSelection();
  if (!selection.rangeCount) {
    return;
  }
  const range = selection.getRangeAt(0);
  if (!range.collapsed || !editor.contains(range.startContainer)) {
    return;                                                                    // a selection is being replaced: leave it to the browser
  }

  // ---- Backspace inside an empty pair: remove both marks ----
  if (event.inputType === 'deleteContentBackward') {
    const before = textBefore(range).slice(-1);
    const after = textAfter(range).charAt(0);
    if (before && PAIRS[before] && PAIRS[before] === after) {
      event.preventDefault();
      working = true;
      document.execCommand('forwardDelete');
      document.execCommand('delete');
      working = false;
    }
    return;
  }

  if (event.inputType !== 'insertText' || !event.data || event.data.length !== 1) {
    return;
  }
  const typed = event.data;
  const after = textAfter(range).charAt(0);                                    // '' at the end of the line

  // ---- Typing a closing mark that is already next to the cursor: step over it ----
  if (CLOSERS.has(typed) && after === typed) {
    event.preventDefault();
    moveCaret('forward');
    return;
  }

  // ---- Typing an opening mark: add its partner ----
  const closer = PAIRS[typed];
  if (!closer) {
    return;
  }
  const before = textBefore(range).slice(-1);                                  // '' at the start of a line
  const startsWord = before === '' || /\s/.test(before) || OPENERS_BEFORE.test(before);   // after a space, a line start or another opener
  const endsWord = after === '' || /\s/.test(after) || CLOSERS.has(after) || /[.,;:!?]/.test(after);   // not right before a word
  if (!startsWord || !endsWord) {
    return;                                                                    // in the middle of a word: just type the character
  }
  event.preventDefault();
  working = true;
  document.execCommand('insertText', false, typed + closer);                   // one undo step (Ctrl+Z removes both)
  working = false;
  moveCaret('backward');                                                       // the cursor goes between the two
});