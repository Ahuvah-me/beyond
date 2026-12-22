// search.js - the rules of searching: what counts as a match, and how to show it.
//
// WHAT: helpers only. They know nothing about the page; app.js uses them.
// RULES: capitals and accents do not matter ("cafe" finds "Café"). Every word you type must appear somewhere in the
//        note (title or writing), in any order. "sea blue" finds a note that has both words.

// ---- 1. Folding: lower-case the text and remove accents, character by character ----
// We go one character at a time so every folded character still points back to its place in the original text.
// (That is how we can highlight the right letters afterwards.)
export function fold(text) {
  let folded = '';
  const map = [];                                                   // map[i] = where folded character i sits in the original text
  const source = String(text || '');
  for (let i = 0; i < source.length; i++) {
    const piece = source[i].normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();   // "É" -> "e"
    for (let j = 0; j < piece.length; j++) {
      folded += piece[j];
      map.push(i);
    }
  }
  map.push(source.length);                                          // one extra entry so "the end" can be looked up too
  return { folded: folded, map: map };
}

// "Sea  Blue" -> ["sea", "blue"]   (no words -> an empty list, which means "not searching")
export function parseQuery(query) {
  const folded = fold(query).folded.trim();
  return folded === '' ? [] : folded.split(/\s+/);
}

// ---- 2. Does a note match? Every word must be somewhere in the title or the writing ----
export function noteMatches(note, terms) {
  if (terms.length === 0) {
    return true;
  }
  const haystack = fold((note.title || '') + '\n' + (note.body || '')).folded;
  return terms.every(function (term) { return haystack.indexOf(term) !== -1; });
}

// ---- 3. Where are the matches inside a piece of text? Returns [[start, end], ...] in the ORIGINAL text, sorted and merged ----
export function findRanges(text, terms) {
  if (terms.length === 0) {
    return [];
  }
  const f = fold(text);
  const found = [];
  terms.forEach(function (term) {
    let from = 0;
    while (true) {
      const at = f.folded.indexOf(term, from);
      if (at === -1) {
        break;
      }
      found.push([f.map[at], f.map[at + term.length - 1] + 1]);
      from = at + term.length;
    }
  });
  found.sort(function (a, b) { return a[0] - b[0]; });
  const merged = [];                                                // join ranges that touch or overlap, so we never highlight twice
  found.forEach(function (range) {
    const last = merged[merged.length - 1];
    if (last && range[0] <= last[1]) {
      last[1] = Math.max(last[1], range[1]);
    } else {
      merged.push(range.slice());
    }
  });
  return merged;
}

// ---- 4. A short piece of the writing around the first match, for the notes list ----
// Gives back { text, ranges } where ranges are the places to highlight INSIDE text. With no match, the start of the writing.
export function makeSnippet(body, terms, width) {
  const flat = String(body || '').replace(/\s+/g, ' ').trim();     // one line, single spaces
  const ranges = findRanges(flat, terms);
  if (ranges.length === 0) {
    return { text: flat.slice(0, width), ranges: [] };
  }
  const first = ranges[0][0];
  let start = Math.max(0, first - Math.floor(width / 3));          // show a little before the match, more after
  if (start > 0) {
    const space = flat.indexOf(' ', start);                         // begin at a word, not in the middle of one
    if (space !== -1 && space < first) {
      start = space + 1;
    }
  }
  const end = Math.min(flat.length, start + width);
  let text = flat.slice(start, end);
  let shift = -start;
  if (start > 0) {
    text = '\u2026' + text;                                         // "…" tells the reader the text continues before
    shift += 1;
  }
  if (end < flat.length) {
    text = text + '\u2026';
  }
  const shown = ranges
    .map(function (r) { return [r[0] + shift, r[1] + shift]; })
    .filter(function (r) { return r[1] > 0 && r[0] < text.length; })
    .map(function (r) { return [Math.max(0, r[0]), Math.min(text.length, r[1])]; });
  return { text: text, ranges: shown };
}

// ---- 5. Write text into an element with <mark> around the matches (built from text nodes, never from HTML) ----
export function appendHighlighted(parent, text, ranges) {
  let position = 0;
  ranges.forEach(function (range) {
    if (range[0] > position) {
      parent.appendChild(document.createTextNode(text.slice(position, range[0])));
    }
    const mark = document.createElement('mark');
    mark.className = 'search-hit';
    mark.textContent = text.slice(range[0], range[1]);
    parent.appendChild(mark);
    position = range[1];
  });
  if (position < text.length) {
    parent.appendChild(document.createTextNode(text.slice(position)));
  }
}

// ---- 6. In the open note: put the cursor at the first match, scroll to it, and (where supported) highlight every match ----
const HIGHLIGHT_NAME = 'search-match';

export function clearMatchHighlight() {
  if (window.CSS && CSS.highlights) {
    CSS.highlights.delete(HIGHLIGHT_NAME);
  }
}

export function showMatchesIn(root, terms) {
  clearMatchHighlight();
  if (terms.length === 0) {
    return false;
  }
  const ranges = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let node = walker.nextNode();
  while (node) {
    findRanges(node.nodeValue, terms).forEach(function (r) {        // matches that sit inside ONE piece of text
      const range = document.createRange();
      range.setStart(node, r[0]);
      range.setEnd(node, r[1]);
      ranges.push(range);
    });
    node = walker.nextNode();
  }
  if (ranges.length === 0) {
    return false;
  }
  if (window.CSS && CSS.highlights && typeof Highlight === 'function') {
    CSS.highlights.set(HIGHLIGHT_NAME, new Highlight(...ranges));
  }
  const caret = document.createRange();                             // put the cursor (not a selection) at the first match,
  caret.setStart(ranges[0].startContainer, ranges[0].startOffset);   // so focusing the box later does not jump back to the top
  caret.collapse(true);
  const selection = window.getSelection();
  selection.removeAllRanges();
  selection.addRange(caret);
  const rect = ranges[0].getBoundingClientRect();
  const box = root.getBoundingClientRect();
  root.scrollTop = Math.max(0, root.scrollTop + rect.top - box.top - box.height / 3);   // the first match sits a third of the way down
  return true;
}