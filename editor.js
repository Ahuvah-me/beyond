// editor.js - turns the writing box into a small rich-text editor (bold, headings, lists...).
//
// WHAT: the writing box is now a <div contenteditable>, not a <textarea>. A div can show bold and headings; a textarea cannot.
// WHY a "compatibility layer": the rest of the app (app.js, today.js, prompt-bar.js) was written for a textarea and asks it for
//      .value, .readOnly and .setSelectionRange(). Instead of rewriting all of them, this file teaches the div to answer those.
// HOW notes are kept: every note keeps TWO copies of its writing:
//      note.body = plain text   (used for search, word count, backup, the notes list)
//      note.html = simple HTML  (used to show bold, headings, lists again). It only ever holds the tags listed in TAG_MAP.

const editor = document.getElementById('note-body');               // the writing box
export const editorElement = editor;                               // format-bar.js needs it too

const EMPTY = '<div><br></div>';                                   // one empty line: the editor always has at least one line
const REF_ID = /^[A-Za-z0-9-]{8,64}$/;                             // what a reference id looks like (a random code)

// ---- 1. The only tags a note may contain. Everything else is thrown away (this is the safety rule). ----
const TAG_MAP = {
  B: 'b', STRONG: 'b',                                             // bold
  I: 'i', EM: 'i',                                                 // italic
  U: 'u',                                                          // underline
  S: 's', STRIKE: 's', DEL: 's',                                   // strikethrough
  H1: 'h1', H2: 'h2', H3: 'h2', H4: 'h2', H5: 'h2', H6: 'h2',     // two heading sizes: large and medium
  UL: 'ul', OL: 'ol', LI: 'li',                                    // lists
  BLOCKQUOTE: 'blockquote',                                        // quote
  DIV: 'div', P: 'div',                                            // a line (paragraph)
  BR: 'br'                                                         // a line break
};
const DROP = new Set(['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'TEMPLATE', 'NOSCRIPT', 'HEAD', 'TITLE', 'META', 'LINK', 'SVG', 'MATH', 'TEXTAREA', 'SELECT', 'INPUT', 'BUTTON']);   // thrown away WITH their content
const BLOCKS = new Set(['DIV', 'P', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'LI', 'UL', 'OL', 'BLOCKQUOTE']);   // tags that start a new line

// ---- 2. Cleaning HTML: build a brand-new copy from the allowed tags only ----
function cleanChildren(from, into) {
  from.childNodes.forEach(function (child) {
    if (child.nodeType === 3) {                                    // 3 = a piece of text
      into.appendChild(document.createTextNode(child.nodeValue));  // text is copied as TEXT, so it can never become code
    } else if (child.nodeType === 1) {                             // 1 = an element (a tag)
      const tag = child.tagName.toUpperCase();
      if (DROP.has(tag)) {
        return;                                                    // dangerous or useless: skip it and everything inside
      }
      if (tag === 'SPAN' && REF_ID.test(child.getAttribute('data-ref') || '')) {
        const mark = document.createElement('span');               // a reference marker: the ONLY attribute allowed is data-ref, and only a plain id
        mark.setAttribute('data-ref', child.getAttribute('data-ref'));
        cleanChildren(child, mark);
        into.appendChild(mark);
        return;
      }
      const allowed = TAG_MAP[tag];
      if (allowed) {
        const copy = document.createElement(allowed);             // a new tag with NO attributes (no style, no onclick...)
        cleanChildren(child, copy);
        into.appendChild(copy);
      } else {
        cleanChildren(child, into);                                // an unknown tag (like <span>): keep its words, drop the tag
      }
    }
  });
}

// DOMParser reads HTML into an inert document: scripts inside it never run and pictures never load.
export function sanitizeHtml(html) {
  const doc = new DOMParser().parseFromString(String(html || ''), 'text/html');
  const box = document.createElement('div');
  cleanChildren(doc.body, box);
  return box.innerHTML;
}

// ---- 3. HTML (or the live editor) -> plain text ----
// Each block (line, heading, list item) ends with a line break. <br> is a line break too.
function textFromNode(root) {
  let out = '';
  const atLineStart = function () { return out === '' || out.endsWith('\n'); };
  function walk(node) {
    if (node.nodeType === 3) {
      out += node.nodeValue;
      return;
    }
    if (node.nodeType !== 1) {
      return;
    }
    const tag = node.tagName.toUpperCase();
    if (DROP.has(tag)) {
      return;
    }
    if (tag === 'BR') {
      out += '\n';
      return;
    }
    const isBlock = BLOCKS.has(tag);
    if (isBlock && !atLineStart()) {
      out += '\n';                                                 // a block always starts on a fresh line
    }
    node.childNodes.forEach(walk);
    if (isBlock && !atLineStart()) {
      out += '\n';                                                 // ...and ends its line
    }
  }
  root.childNodes.forEach(walk);
  return out.replace(/\u00a0/g, ' ').replace(/\n$/, '');           // a non-breaking space becomes a normal one; drop the last line break
}

export function htmlToText(html) {
  const doc = new DOMParser().parseFromString(String(html || ''), 'text/html');
  return textFromNode(doc.body);
}

// ---- 4. Plain text -> HTML (for notes written before formatting existed): one line per <div> ----
export function textToHtml(text) {
  const box = document.createElement('div');
  String(text || '').split('\n').forEach(function (line) {
    const row = document.createElement('div');
    if (line === '') {
      row.appendChild(document.createElement('br'));               // an empty line needs a <br>, or it would have no height
    } else {
      row.textContent = line;                                      // textContent: the line is shown as plain text, never as code
    }
    box.appendChild(row);
  });
  return box.innerHTML;
}

function escapeHtml(text) {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

// ---- 5. What the rest of the app asks for ----
export function getText() {
  return textFromNode(editor);
}

export function getHtml() {
  return sanitizeHtml(editor.innerHTML);                           // always cleaned before it is saved
}

function updateEmptyFlag() {
  // The CSS shows the "Engage your mind" hint when data-empty is "true"
  editor.dataset.empty = getText().trim() === '' && !editor.querySelector('li') ? 'true' : 'false';
}

function placeCaretAtStart() {
  const range = document.createRange();
  range.selectNodeContents(editor);
  range.collapse(true);                                            // true = collapse to the start
  const selection = window.getSelection();
  selection.removeAllRanges();
  selection.addRange(range);
}

// Put a note's writing into the box. Uses note.html when it has one, otherwise the plain note.body (an older note).
export function setContent(note) {
  const hasHtml = note && typeof note.html === 'string' && note.html.trim() !== '';
  const html = hasHtml ? sanitizeHtml(note.html) : textToHtml(note ? note.body : '');
  editor.innerHTML = html || EMPTY;
  updateEmptyFlag();
}

// Put plain text at the cursor (used by the prompt bar). The inserted words are one new line.
export function insertLineAtCaret(text) {
  editor.focus();
  const selection = window.getSelection();
  if (!selection.rangeCount || !editor.contains(selection.anchorNode)) {
    const range = document.createRange();                          // the cursor is not in the box: go to the end
    range.selectNodeContents(editor);
    range.collapse(false);
    selection.removeAllRanges();
    selection.addRange(range);
  }
  // execCommand keeps the browser's undo history working (Ctrl+Z removes the line)
  document.execCommand('insertHTML', false, '<div>' + escapeHtml(text) + '</div><div><br></div>');
}

// ---- 6. Teach the div to answer like the old textarea ----
Object.defineProperty(editor, 'value', {
  get: getText,                                                    // bodyInput.value  -> the plain text
  set: function (text) { setContent({ body: String(text) }); },
  configurable: true
});
Object.defineProperty(editor, 'html', { get: getHtml, configurable: true });   // bodyInput.html -> the cleaned HTML
// A box that is locked cannot take the cursor. app.js locks the box while it switches notes and asks for focus in the middle of
// that. So a focus request made while locked is remembered, and granted the moment the box unlocks.
let pendingFocus = false;
const nativeFocus = editor.focus.bind(editor);
editor.focus = function (options) {
  if (editor.contentEditable !== 'true') {
    pendingFocus = true;                                           // locked: ask again when it unlocks
    return;
  }
  pendingFocus = false;
  nativeFocus(options);
};
Object.defineProperty(editor, 'readOnly', {                        // bodyInput.readOnly = true  -> typing is blocked
  get: function () { return editor.contentEditable !== 'true'; },
  set: function (locked) {
    editor.contentEditable = locked ? 'false' : 'true';
    if (!locked && pendingFocus) {
      pendingFocus = false;
      nativeFocus();                                               // the cursor lands in the box now
    }
  },
  configurable: true
});
editor.setContent = setContent;                                    // bodyInput.setContent(note)
editor.setSelectionRange = placeCaretAtStart;                      // old code asks for "cursor at the start"

// ---- 7. Behaviour of the box itself ----
try {
  document.execCommand('defaultParagraphSeparator', false, 'div'); // Enter makes a <div> line in every browser
  document.execCommand('styleWithCSS', false, false);              // bold becomes <b>, not style="font-weight..."
} catch (error) {
  // An old browser: the editor still works, only with its own habits.
}

editor.addEventListener('input', function () {
  if (!editor.firstChild) {                                        // everything was deleted: keep one empty line
    editor.innerHTML = EMPTY;
    placeCaretAtStart();
  }
  updateEmptyFlag();
});

// Paste as PLAIN text only. Web pages carry hidden code and odd styling that we never want in a note.
editor.addEventListener('paste', function (event) {
  event.preventDefault();
  const text = (event.clipboardData || window.clipboardData).getData('text/plain').replace(/\r\n?/g, '\n');
  if (text === '') {
    return;
  }
  const lines = text.split('\n');
  const html = lines.length === 1
    ? escapeHtml(text)                                             // one line: just the words
    : lines.map(function (line) { return '<div>' + (line === '' ? '<br>' : escapeHtml(line)) + '</div>'; }).join('');   // several lines: one <div> each
  document.execCommand('insertHTML', false, html);
});

// Dropping things into the box (files, web page pieces) is blocked, for the same reason
editor.addEventListener('beforeinput', function (event) {
  if (event.inputType === 'insertFromDrop') {
    event.preventDefault();
  }
});
editor.addEventListener('drop', function (event) {
  event.preventDefault();
});

setContent({ body: '' });                                          // start with one empty line


// ---- 8. Enter inside a quote ends the quote ----
// A quote is a short pull-out. Pressing Enter in it starts a normal line below it. (Shift+Enter keeps a line break INSIDE the quote.)
editor.addEventListener('beforeinput', function (event) {
  if (event.inputType !== 'insertParagraph') {
    return;
  }
  const selection = window.getSelection();
  if (!selection.rangeCount) {
    return;
  }
  const start = selection.anchorNode;
  const element = start && start.nodeType === 1 ? start : start && start.parentElement;
  const quote = element ? element.closest('blockquote') : null;
  if (!quote || !editor.contains(quote)) {
    return;                                                        // not in a quote: Enter works as usual
  }
  event.preventDefault();
  document.execCommand('insertParagraph');                         // make the new line (it starts inside the quote)...
  document.execCommand('outdent');                                 // ...then lift it out of the quote
});